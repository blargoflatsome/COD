// Saves the Shadow Walk tracker, the players' links and what they hope for.
// Hopes have their own keys, so a player sending one never gets in the way of the DM.
import { DmError } from './error'
import { HOPE_MAX, type RoadCheckId } from './roadChecks'
import { arrived, checkNow, cleanText, emptyTravel, isUsedUp, placeOf, shiftNumber, stealth, successes, travel, type SentHope, type TravelAction, type Traveler, type TravelState } from './travel'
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

/** A step for Undo. Trips are only ever added, so how many there were is enough. */
type Before = Omit<TravelState, 'trips'> & { trips: number }

export interface TravelView {
  rev: number
  state: TravelState
  party: PartyMember[]
  sent: Record<string, SentHope>
  /** Each character's private link token. */
  tokens: Record<string, string>
  last: string | null
}

export type Stage = 'planning' | 'walking' | 'camp' | 'arrived' | 'away'
/** What a player sees. Never the DC, the Cohesion, other players' hopes or who's following. */
export interface PlayerTravel {
  name: string
  stage: Stage
  /** Null if the DM hasn't shown it. */
  destination: string | null
  hope: string
  walk: {
    shift: number
    successes: number
    exhaustion: number
    stealth: number | null
    /** They've made this Shift's Road Check. */
    checked: boolean
    used: { id: RoadCheckId, passed: boolean }[]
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
const TRIES = 3

/** Reads and changes the travel trackers in `storage`. */
export function createTravel({ storage, party, newId, now }: Setup) {
  const store = createUndoStore<TravelState, TravelAction, Before>({
    storage,
    prefix: 'travel',
    empty: emptyTravel,
    pack: state => ({ ...state, trips: state.trips.length }),
    unpack: (before, state) => ({ ...before, trips: state.trips.slice(0, before.trips) }),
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

  async function show({ rev, state, history }: Tracked<TravelState, Before>, campaign: string, people: PartyMember[]): Promise<TravelView> {
    const [links, sent] = await Promise.all([linksFor(campaign, people), sentBy(people, state.round)])
    return { rev, state, party: people, sent, tokens: Object.fromEntries(people.map(p => [p.id, links[p.id]!.token])), last: history.at(-1)?.said ?? null }
  }

  async function sentBy(people: PartyMember[], round: number) {
    const hopes = await Promise.all(people.map(async p => [p.id, await readHope(p.id)] as const))
    return Object.fromEntries(hopes.flatMap(([id, h]) => h?.round === round && h.text ? [[id, { text: h.text, at: h.at }]] : []))
  }

  async function view(campaign: string) {
    const [saved, people] = await Promise.all([store.read(campaign), party(campaign)])
    return show(saved, campaign, people)
  }

  async function change(campaign: string, request: TrackerRequest<TravelAction>) {
    const people = await party(campaign)
    const sent = request.action?.type === 'setOut' ? await sentBy(people, (await store.read(campaign)).state.round) : {}
    return show(await store.change(campaign, request, (state, action) => travel(state, action, { party: people, sent, newId })), campaign, people)
  }

  /** A new link for a character. The old one stops working. */
  async function newLink(campaign: string, id: unknown) {
    const person = (await party(campaign)).find(p => p.id === id)
    if (!person) throw new DmError('That character isn\'t in this campaign.', 404)
    await update<Links>(LINKS, old => ({ ...old, [person.id]: { token: newId(), campaign, name: person.name } }))
    return view(campaign)
  }

  // ---- A player's link: only ever their own character ----

  async function player(token: unknown) {
    const links = (await storage.read(LINKS)).value as Links | null ?? {}
    const found = Object.entries(links).find(([, l]) => l.token === token)
    if (!found) throw new DmError('This link isn\'t valid any more. Ask your DM for a new one.', 404)
    const [id, { campaign, name }] = found
    const [{ state }, hope] = await Promise.all([store.read(campaign), readHope(id)])
    return { id, name, state, hope: hope?.round === state.round ? hope.text : '' }
  }

  function stageOf({ walk }: TravelState, id: string): Stage {
    if (!walk) return 'planning'
    if (!(id in walk.names)) return 'away'
    return walk.camp ? 'camp' : arrived(walk) ? 'arrived' : 'walking'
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
            successes: successes(walk),
            exhaustion: walk.exhaustion,
            stealth: stealth(walk),
            checked: !!checkNow(walk),
            used: walk.checks.flatMap(c => isUsedUp(walk, c.id) ? [{ id: c.id, passed: !!c.passed }] : []),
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

  return { view, change, newLink, playerView, sendHope }
}
