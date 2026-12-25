// Saves the Shadow Walk tracker, the players' links and what they hope for.
// Hopes have their own keys, so a player sending one never gets in the way of the DM.
// The places have one key for every campaign, so each is only typed once.
import { DmError } from './error'
import { applyChanges, changesBetween, mergePlaces, pointTo, reversed, type PlaceChange } from './places'
import { HOPE_MAX, ROAD_CHECKS, type RoadCheckId } from './roadChecks'
import { arrived, atThreshold, checkTried, cleanText, emptyTravel, legSuccesses, placeOf, shiftNumber, stealth, travel, usesPlace, type Place, type SentHope, type TravelAction, type Traveler, type TravelState } from './travel'
import { createUndoStore, type Tracked, type TrackerRequest, type VersionedStorage } from './undoStore'

/** A character as the DM's page needs them. */
export interface PartyMember extends Traveler {
  /** Bonuses by skill. Null without a D&D Beyond sheet. */
  skills: Record<string, number> | null
}

/** Whose link it is. Kept with the token, so a player's page doesn't have to read every character. */
interface Link { token: string, campaign: string, name: string }
type Links = Record<string, Link>
/** A hope counts for one round, which ends with the trip. */
interface SavedHope extends SentHope { round: number }

/** The places, and which campaigns use them. */
interface SharedPlaces { places: Place[], campaigns: string[] }
/**
 * `moved` is what the last step did to the shared places, for Undo. A tracker without it still has places of its own.
 * `places` is only a copy from the last save, so a site from before they were shared can still read it.
 */
type SavedTravel = TravelState & { moved?: PlaceChange[] }

/**
 * A step for Undo. Trips are kept by id: a removed one waits in `binned`.
 * A number is how many there were, from before trips could be removed.
 */
type Before = Omit<SavedTravel, 'trips' | 'binned'> & { trips: number | string[] }

export interface TravelView {
  rev: number
  state: TravelState
  party: PartyMember[]
  sent: Record<string, SentHope>
  last: string | null
}

export type Stage = 'planning' | 'walking' | 'threshold' | 'camp' | 'arrived' | 'away'
/** What a player sees. Never the DC, the Cohesion, other players' hopes or who's following. */
export interface PlayerTravel {
  name: string
  stage: Stage
  /** Null if the DM hasn't shown it. */
  destination: string | null
  hope: string
  walk: {
    shift: number
    /** On this leg: to the Threshold if there is one, then past it. */
    successes: number
    /** They've gone through a Threshold. */
    crossed: boolean
    exhaustion: number
    stealth: number | null
    /** Road Checks they can't make right now, and how they went. Null for one without a pass or fail. */
    used: { id: RoadCheckId, passed: boolean | null }[]
  } | null
  past: { id: string, date: string, destination: string | null, hope: string }[]
}

interface Setup {
  storage: VersionedStorage
  party: (campaign: string) => Promise<PartyMember[]>
  newId: () => string
  now: () => string
}

const LINKS = 'travel-links'
const PLACES = 'travel-places'
const TRIES = 3

/** Reads and changes the travel trackers in `storage`. */
export function createTravel({ storage, party, newId, now }: Setup) {
  const store = createUndoStore<SavedTravel, TravelAction, Before>({
    storage,
    prefix: 'travel',
    empty: emptyTravel,
    pack: ({ binned: _, ...state }) => ({ ...state, trips: state.trips.map(t => t.id) }),
    unpack: (before, { trips, binned = [] }) => {
      if (typeof before.trips === 'number') return { ...before, trips: trips.slice(0, before.trips), binned }
      const ids = before.trips
      const all = [...trips, ...binned]
      return { ...before, trips: ids.flatMap(id => all.find(t => t.id === id) ?? []), binned: binned.filter(t => !ids.includes(t.id)) }
    },
  })

  /** Changes something kept apart from the tracker, again if another save got in first. */
  async function update<T extends object>(key: string, run: (old: T | null) => T | null): Promise<void> {
    for (let i = 0; i < TRIES; i++) {
      const { value, tag } = await storage.read(key)
      const next = run(value as T | null)
      if (!next || await storage.write(key, next, tag)) return
    }
    throw new DmError('Someone else was saving too. Try again.', 409)
  }

  const readPlaces = async () => (await storage.read(PLACES)).value as SharedPlaces | null ?? { places: [], campaigns: [] }

  /** A campaign's tracker with the shared places. The first time, its own places join them. */
  async function open(campaign: string): Promise<Tracked<SavedTravel, Before>> {
    const [saved, shared] = await Promise.all([store.read(campaign), readPlaces()])
    const own = saved.state.moved ? [] : saved.state.places
    if (!own.length && shared.campaigns.includes(campaign)) return { ...saved, state: { ...saved.state, places: shared.places } }
    let merged = mergePlaces(shared.places, own)
    await update<SharedPlaces>(PLACES, (old) => {
      merged = mergePlaces(old?.places ?? [], own)
      return { places: merged.places, campaigns: [...new Set([...old?.campaigns ?? [], campaign])] }
    })
    let opened = saved
    await update<Tracked<SavedTravel, Before>>(`travel:${campaign}`, (old) => {
      opened = old ?? saved
      if (!old || old.state.moved) return null
      // Undo starts over: its older steps know the places by ids that may be gone
      opened = { rev: old.rev + 1, state: { ...pointTo(old.state, merged.ids), places: merged.places, moved: [] }, history: [] }
      return opened
    })
    return { ...opened, state: { ...opened.state, places: merged.places } }
  }

  /** Places in the other campaigns' plans and trips. */
  async function usedOutside(campaign: string): Promise<Set<string>> {
    const { places, campaigns } = await readPlaces()
    const others = await Promise.all(campaigns.filter(c => c !== campaign).map(async c => (await store.read(c)).state))
    return new Set(places.flatMap(({ id }) => others.some(s => usesPlace(s, id)) ? [id] : []))
  }

  const readHope = async (id: string) => (await storage.read(`travel-hope:${id}`)).value as SavedHope | null

  /** Each character's link. Makes the missing ones and keeps names and campaigns up to date. */
  async function linksFor(campaign: string, people: PartyMember[]): Promise<Links> {
    let links: Links = {}
    await update<Links>(LINKS, (old) => {
      links = { ...old }
      const stale = people.filter(({ id, name }) => links[id]?.name !== name || links[id].campaign !== campaign)
      for (const { id, name } of stale) links[id] = { token: links[id]?.token ?? newId(), campaign, name }
      return stale.length ? links : null
    })
    return links
  }

  async function show({ rev, state: { moved: _, binned: __, ...state }, history }: Tracked<SavedTravel, Before>, campaign: string, people: PartyMember[]): Promise<TravelView> {
    const [sent] = await Promise.all([sentBy(people, state.round), linksFor(campaign, people)])
    return { rev, state, party: people, sent, last: history.at(-1)?.said ?? null }
  }

  async function sentBy(people: PartyMember[], round: number) {
    const hopes = await Promise.all(people.map(async p => [p.id, await readHope(p.id)] as const))
    return Object.fromEntries(hopes.flatMap(([id, h]) => h?.round === round && h.text ? [[id, { text: h.text, at: h.at }]] : []))
  }

  async function view(campaign: string) {
    const [saved, people] = await Promise.all([open(campaign), party(campaign)])
    return show(saved, campaign, people)
  }

  async function change(campaign: string, request: TrackerRequest<TravelAction>) {
    const [people, { state: { places, round } }] = await Promise.all([party(campaign), open(campaign)])
    const type = request.action?.type
    const sent = type === 'setOut' ? await sentBy(people, round) : {}
    const usedElsewhere = type === 'removePlace' || type === 'undo' ? await usedOutside(campaign) : new Set<string>()

    let now = places
    const movePlaces = (changes: PlaceChange[]) => update<SharedPlaces>(PLACES, (old) => {
      now = applyChanges(old?.places ?? [], changes, usedElsewhere)
      return { places: now, campaigns: old?.campaigns ?? [campaign] }
    })
    const saved = await store.change(campaign, request, (state, action) => {
      const { state: next, said } = travel({ ...state, places }, action, { party: people, sent, usedElsewhere, newId })
      return { state: { ...next, moved: changesBetween(places, next.places) }, said }
    }, async (before, next, undone) => {
      const changes = undone ? reversed(before.moved ?? []) : next.moved ?? []
      if (changes.length) await movePlaces(changes)
      return async () => { if (changes.length) await movePlaces(reversed(changes)) }
    })
    return show({ ...saved, state: { ...saved.state, places: now } }, campaign, people)
  }

  /** A character's token, or '' if they have none yet: `viewOf` makes it. */
  const tokenOf = async (id: string) => ((await storage.read(LINKS)).value as Links | null)?.[id]?.token ?? ''

  /** A new token for a character. The old one stops working. */
  const renewToken = (id: string) => update<Links>(LINKS, old => old?.[id] ? { ...old, [id]: { ...old[id], token: newId() } } : null)

  /** What a character's player sees, by their id. */
  async function viewOf(campaign: string, id: string) {
    await linksFor(campaign, await party(campaign))
    return playerView(await tokenOf(id))
  }

  // ---- A player's link: only ever their own character ----

  async function player(token: unknown) {
    const links = (await storage.read(LINKS)).value as Links | null ?? {}
    const found = Object.entries(links).find(([, l]) => l.token === token)
    if (!found) throw new DmError('This link isn\'t valid any more. Ask your DM for a new one.', 404)
    const [id, { campaign, name }] = found
    const [{ state }, hope] = await Promise.all([open(campaign), readHope(id)])
    return { id, name, state, hope: hope?.round === state.round ? hope.text : '' }
  }

  function stageOf({ walk }: TravelState, id: string): Stage {
    if (!walk) return 'planning'
    if (!(id in walk.names)) return 'away'
    return walk.camp ? 'camp' : atThreshold(walk) ? 'threshold' : arrived(walk) ? 'arrived' : 'walking'
  }

  async function playerView(token: unknown): Promise<PlayerTravel> {
    const { id, name, state, hope } = await player(token)
    const stage = stageOf(state, id)
    const { walk } = state
    const plan = walk?.plan ?? state.plan
    const shown = (p: typeof plan) => p.show ? placeOf(state, p.to)?.name ?? null : null
    return {
      name,
      stage,
      destination: shown(plan),
      hope: walk ? walk.sent[id] ?? '' : hope,
      walk: walk && stage !== 'away'
        ? {
            shift: shiftNumber(walk),
            successes: legSuccesses(walk),
            crossed: !!walk.crossed,
            exhaustion: walk.exhaustion,
            stealth: stealth(walk),
            used: ROAD_CHECKS.map(({ id }) => checkTried(walk, id)).filter(c => !!c).map(({ id, passed }) => ({ id, passed })),
          }
        : null,
      past: state.trips.flatMap(t => t.sent[id] ? [{ id: t.id, date: t.date, destination: shown(t.plan), hope: t.sent[id] }] : []).reverse(),
    }
  }

  async function sendHope(token: unknown, input: { hope?: unknown }) {
    const { id, state } = await player(token)
    if (state.walk) throw new DmError('Your party has set out, so this trip\'s hopes are locked.', 409)
    const text = cleanText(input.hope, HOPE_MAX)
    await update<SavedHope>(`travel-hope:${id}`, () => ({ text, at: now(), round: state.round }))
    return playerView(token)
  }

  return { view, change, tokenOf, renewToken, viewOf, playerView, sendHope }
}
