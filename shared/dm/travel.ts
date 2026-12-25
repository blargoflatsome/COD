// Shadow Walking: the walk, its Road Checks, making camp, and the places and trips that are remembered.
// Source: the vault's Travel Rules, with the decisions in README "Shadow Walk tracker".
// Players roll at the table; the DM taps what happened.
import type { SheetSkill } from '../dndbeyond/sheet'
import { DmError } from './error'
import { HOPE_MAX, ROAD_CHECKS, type RoadCheckId } from './roadChecks'

export type Stability = 'anchored' | 'fading' | 'wild'
export const STABILITY: Record<Stability, { name: string, dc: number, about: string }> = {
  anchored: { name: 'Anchored', dc: 10, about: 'a major city, trade hub or well-traveled highway' },
  fading: { name: 'Fading', dc: 15, about: 'a distant town, a ruin few visit or a hidden valley' },
  wild: { name: 'Wild', dc: 20, about: 'a forgotten realm, or somewhere no living mortal has seen' },
}
export const ANCHORED_ROUTE_DC = 5
/** Successes to reach somewhere: a Threshold on the way, then the destination past it. */
export const SHIFTS_NEEDED = 3
export const SCOUT_BONUS = 2
/** Exhaustion that kills, and when to warn about it. */
export const DEADLY = 6
export const WARN_AT = 4

/** What the Lead Walker can roll, the likely ones first. */
export const SKILLS: SheetSkill[] = [
  'survival', 'arcana', 'perception',
  'acrobatics', 'animal-handling', 'athletics', 'deception', 'history', 'insight', 'intimidation', 'investigation', 'medicine',
  'nature', 'performance', 'persuasion', 'religion', 'sleight-of-hand', 'stealth',
]

export const NAME_MAX = 60
export const NOTE_MAX = 500
const MAX_PLACES = 300
/** Removed trips kept for Undo, as many as it has steps. */
const BIN_MAX = 20
const DC_MIN = 1
const DC_MAX = 40

export type PlaceKind = 'location' | 'haven' | 'threshold' | 'pathway'
export const PLACE_KINDS: Record<PlaceKind, string> = { location: 'Location', haven: 'Haven', threshold: 'Threshold', pathway: 'Pathway' }
export interface Place {
  id: string
  name: string
  tier: number | null
  kind: PlaceKind
  /** Ids of the characters who have been there. */
  visited: string[]
}
export type PlaceInput = Omit<Place, 'id'> & { id?: string }

export type Vision = 'none' | 'shared' | 'conflict'
/** What the DM fills in before the party sets out. */
export interface Plan {
  /** Place ids, or empty. */
  from: string
  to: string
  method: string
  stability: Stability
  /** Players see where they're going on their page. */
  show: boolean
  /** There's a Threshold on the way, which makes two legs of the walk. */
  threshold: boolean
  anchor: boolean
  /** Null goes by who has been there. */
  firsthand: boolean | null
  records: boolean
  vision: Vision
  blind: boolean
  /** Characters who aren't coming. */
  away: string[]
}

export interface WalkEvent { id: string, shift: number, kind: 'haven' | 'encounter' | 'dc' | 'threshold', text: string }
export interface Shift {
  lead: string
  skill: string
  passed: boolean
  /** What changed on the road, or what manifested. */
  note: string
}
export interface RoadCheckDone { id: RoadCheckId, shift: number, passed: boolean | null, roll: number | null }
export type Camp = 'search' | 'wrong' | 'watch' | 'trouble' | 'over'
export type Rest = 'safe' | 'watched' | 'attack' | 'nightmare' | 'none'

export interface Walk {
  plan: Plan
  cohesion: number
  dc: number
  exhaustion: number
  /** The travelers' names, in case one is deleted later. */
  names: Record<string, string>
  /** Each traveler's hope as the DM settled it, and in the player's own words. */
  hopes: Record<string, string>
  sent: Record<string, string>
  shifts: Shift[]
  checks: RoadCheckDone[]
  events: WalkEvent[]
  /** Where making camp has got to. Null while walking. */
  camp: Camp | null
  rest: Rest | null
  /** The place id of the Threshold they've gone through. Missing until then, and on walks without one. */
  crossed?: string
}

export type Outcome = 'true' | 'shifted' | 'drift'
export const OUTCOMES: Record<Outcome, string> = { true: 'True Arrival', shifted: 'Shifted Arrival', drift: 'Drift' }
export interface Trip extends Walk {
  id: string
  /** YYYY-MM-DD, the DM's day. */
  date: string
  outcome: Outcome
  /** Where they ended up. Null if the DM left it open. */
  end: string | null
  /** What was different there. */
  change: string
}

/** What the DM typed for a player's hope, and which of the player's versions they had seen. */
export interface DmHope { text: string, seen: string | null }
/** What a player sent from their link. */
export interface SentHope { text: string, at: string }

export interface TravelState {
  /** Goes up when a trip is over. Hopes belong to one round, so they clear by themselves. */
  round: number
  plan: Plan
  hopes: Record<string, DmHope>
  walk: Walk | null
  /** Every campaign shares these (places.ts). */
  places: Place[]
  /** Routes the DM anchored, by `routeKey`. */
  anchors: string[]
  trips: Trip[]
  /** Trips taken out of the log, newest last, so Undo can put them back. */
  binned?: Trip[]
}

export type TravelAction =
  | { type: 'plan', plan: Partial<Plan> }
  | { type: 'hope', person: string, text: string, seen: string | null }
  | { type: 'useSent', person: string }
  | { type: 'setOut' }
  | { type: 'dc', dc: number, why: string }
  | { type: 'check', check: RoadCheckId, passed?: boolean, roll?: number }
  | { type: 'shift', lead: string, skill: string, passed: boolean }
  | { type: 'note', shift: number, text: string }
  | { type: 'event', kind: 'haven' | 'encounter', text: string }
  | { type: 'cross', place: string, tier: number | null }
  | { type: 'endWalk' }
  | { type: 'camp', step: 'found' | 'nothing' | 'again' | 'rest' | 'dontRest' | 'quiet' | 'disturbed' | 'attack' | 'nightmare' }
  | { type: 'finish', date: string, place: string, tier: number | null, change: string }
  | { type: 'savePlace', place: PlaceInput }
  | { type: 'removePlace', place: string }
  | { type: 'anchor', route: string, on: boolean }
  | { type: 'cancel' }
  | { type: 'removeTrip', trip: string }

export interface Traveler { id: string, name: string }
export interface Around {
  party: Traveler[]
  /** This round's hopes from the players' links. */
  sent: Record<string, SentHope>
  /** Places in other campaigns' trips, which can't be removed. */
  usedElsewhere: Set<string>
  newId: () => string
}

const emptyPlan = (): Plan => ({ from: '', to: '', method: 'On foot', stability: 'fading', show: false, threshold: false, anchor: false, firsthand: null, records: false, vision: 'none', blind: false, away: [] })
export const emptyTravel = (): TravelState => ({ round: 1, plan: emptyPlan(), hopes: {}, walk: null, places: [], anchors: [], trips: [] })

// ---- Reading the state ----

export const placeOf = (state: TravelState, id: string | null) => state.places.find(p => p.id === id)
/** Whether a plan, walk or trip goes by this place. */
export const usesPlace = ({ plan, walk, trips }: TravelState, id: string) =>
  [plan, ...(walk ? [walk.plan] : []), ...trips.map(t => t.plan)].some(p => p.from === id || p.to === id) || walk?.crossed === id || trips.some(t => t.end === id || t.crossed === id)
export const travelers = (plan: Plan, party: Traveler[]) => party.filter(p => !plan.away.includes(p.id))
export const successes = (walk: Walk) => walk.shifts.filter(s => s.passed).length
/** The successes on the leg they're on, out of `SHIFTS_NEEDED`. */
export const legSuccesses = (walk: Walk) => successes(walk) - (walk.crossed ? SHIFTS_NEEDED : 0)
/** Whether they're at the Threshold and haven't gone through yet. */
export const atThreshold = (walk: Walk) => walk.plan.threshold && !walk.crossed && !walk.camp && legSuccesses(walk) >= SHIFTS_NEEDED
export const arrived = (walk: Walk) => legSuccesses(walk) >= SHIFTS_NEEDED && (!walk.plan.threshold || !!walk.crossed)
/** Whether they're between places, with Shifts still to make. */
export const onTheRoad = (walk: Walk) => !walk.camp && !arrived(walk) && !atThreshold(walk)
/** The Tier they're walking through. */
export const tierOf = (state: TravelState, walk: Walk) => placeOf(state, walk.crossed ? walk.plan.to : walk.plan.from)?.tier ?? null
/** The Shift they're on, from 1. */
export const shiftNumber = (walk: Walk) => walk.shifts.length + 1
/** The Road Check that stops this one being made now: the same one this Shift, or this walk if it's once a walk. */
export const checkTried = (walk: Walk, id: RoadCheckId) => walk.checks.findLast(c => c.id === id && (c.shift === shiftNumber(walk) || ROAD_CHECKS.find(r => r.id === id)?.once))
/** A Road Check that's been made, in words. */
export const checkText = ({ id, passed, roll }: RoadCheckDone) => `${ROAD_CHECKS.find(c => c.id === id)?.name}, ${roll === null ? passed ? 'passed' : 'failed' : `Stealth ${roll}`}`
/** The party's Stealth: their latest roll. */
export const stealth = (walk: Walk) => walk.checks.findLast(c => c.id === 'trace')?.roll ?? null
export const outcomeOf = (walk: Walk): Outcome => !arrived(walk) ? 'drift' : walk.shifts.every(s => s.passed) ? 'true' : 'shifted'

/** The same both ways, by how they travel. */
export const routeKey = (a: string, b: string, method: string) => [...[a, b].sort(), method.trim().toLowerCase()].join('|')

/** Whether anyone coming along has been there. */
export const beenThere = (state: TravelState, plan: Plan, party: Traveler[]) =>
  travelers(plan, party).some(p => placeOf(state, plan.to)?.visited.includes(p.id))

/** What each part of the plan adds to the Lead Walker's roll. */
export function cohesionOf(state: TravelState, plan: Plan, party: Traveler[]): number {
  return (plan.anchor ? 3 : 0)
    + (plan.firsthand ?? beenThere(state, plan, party) ? 2 : 0)
    + (plan.records ? 2 : 0)
    + (plan.vision === 'shared' ? 2 : plan.vision === 'conflict' ? -2 : 0)
}

export const isAnchored = (state: TravelState, plan: Plan) => !!plan.from && !!plan.to && state.anchors.includes(routeKey(plan.from, plan.to, plan.method))
export const startingDc = (state: TravelState, plan: Plan) => isAnchored(state, plan) ? ANCHORED_ROUTE_DC : STABILITY[plan.stability].dc

/** A character's hope: what the DM typed wins, and `clash` is a newer one from the player. */
export function hopeOf(state: TravelState, sent: Record<string, SentHope>, id: string): { text: string, clash: SentHope | null } {
  const [mine, theirs] = [state.hopes[id], sent[id]]
  if (!mine) return { text: theirs?.text ?? '', clash: null }
  return { text: mine.text, clash: theirs && theirs.at !== mine.seen && theirs.text !== mine.text ? theirs : null }
}

export interface Route { key: string, a: string, b: string, method: string, trips: number, anchored: boolean }
/** Every pair of places they've gone between, most traveled first. Drifting somewhere isn't a route. */
export function routes(state: TravelState): Route[] {
  const found = new Map<string, Route>()
  for (const { plan: { from, method }, end, outcome } of state.trips) {
    if (outcome === 'drift' || !from || !end || from === end || !placeOf(state, from) || !placeOf(state, end)) continue
    const key = routeKey(from, end, method)
    const route = found.get(key) ?? { key, a: from, b: end, method, trips: 0, anchored: state.anchors.includes(key) }
    found.set(key, { ...route, trips: route.trips + 1 })
  }
  return [...found.values()].sort((x, y) => y.trips - x.trips)
}

/** Travelers with no visit to a Tier on record, who may be due a Heart Gift. */
export const newToTier = (state: TravelState, people: Traveler[], tier: number) =>
  people.filter(p => !state.places.some(x => x.tier === tier && x.visited.includes(p.id)))

// ---- Checking what was sent ----

const line = (v: unknown, max = NAME_MAX) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max)
export const cleanText = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max)
const oneOf = <T extends string>(v: unknown, from: Record<T, unknown>): v is T => typeof v === 'string' && Object.hasOwn(from, v)
const cleanTier = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 4 ? v : null
export const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

function cleanPlan(state: TravelState, change: Partial<Plan>): Plan {
  const old = state.plan
  const plan: Plan = { ...old, ...change }
  const place = (id: unknown) => placeOf(state, String(id))?.id ?? ''
  const next: Plan = {
    from: place(plan.from),
    to: place(plan.to),
    method: line(plan.method, 40) || 'On foot',
    stability: oneOf(plan.stability, STABILITY) ? plan.stability : old.stability,
    show: !!plan.show,
    threshold: !!plan.threshold,
    anchor: !!plan.anchor,
    firsthand: typeof plan.firsthand === 'boolean' ? plan.firsthand : null,
    records: !!plan.records,
    vision: plan.vision === 'shared' || plan.vision === 'conflict' ? plan.vision : 'none',
    blind: !!plan.blind,
    away: Array.isArray(plan.away) ? plan.away.filter(x => typeof x === 'string').slice(0, 30) : [],
  }
  if (next.to && next.to === next.from) throw new DmError('They\'re already there. Pick somewhere else to go.')
  // A new destination is a new picture of it, and another Tier means a Threshold on the way
  if (next.to !== old.to) next.firsthand = null
  if ((next.to !== old.to || next.from !== old.from) && change.threshold === undefined) {
    const [from, to] = [placeOf(state, next.from), placeOf(state, next.to)]
    next.threshold = !!from?.tier && !!to?.tier && from.tier !== to.tier && from.kind !== 'threshold'
  }
  return next
}

function addPlace(state: TravelState, place: Place): TravelState {
  if (state.places.length >= MAX_PLACES) throw new DmError(`That's the most places it can keep (${MAX_PLACES}). Remove one first.`)
  return { ...state, places: [...state.places, place] }
}

/** Marks a place as visited, adding it if it's new. */
function visit(state: TravelState, name: string, fresh: Omit<Place, 'id' | 'name' | 'visited'>, who: string[], newId: () => string): { state: TravelState, id: string } {
  const old = state.places.find(p => sameName(p.name, name))
  if (!old) {
    const id = newId()
    return { state: addPlace(state, { ...fresh, id, name, visited: who }), id }
  }
  const visited = [...new Set([...old.visited, ...who])]
  return { state: { ...state, places: state.places.map(p => p === old ? { ...p, visited } : p) }, id: old.id }
}

// ---- Doing things ----

/** What each step of making camp leads to, and from where it can be taken. */
const CAMP: Record<Extract<TravelAction, { type: 'camp' }>['step'], { at: Camp, to: Camp, rest?: Rest, exhaustion?: number, said: string }> = {
  found: { at: 'search', to: 'over', rest: 'safe', said: 'They found a safe camp' },
  nothing: { at: 'search', to: 'wrong', said: 'Something is wrong with the camp they found' },
  again: { at: 'wrong', to: 'search', exhaustion: 1, said: 'They kept looking' },
  rest: { at: 'wrong', to: 'watch', said: 'They rest there anyway' },
  dontRest: { at: 'wrong', to: 'over', rest: 'none', said: 'They didn\'t rest' },
  quiet: { at: 'watch', to: 'over', rest: 'watched', said: 'The watch held and they rested' },
  disturbed: { at: 'watch', to: 'trouble', said: 'The watch failed' },
  attack: { at: 'trouble', to: 'over', rest: 'attack', said: 'The camp was attacked' },
  nightmare: { at: 'trouble', to: 'over', rest: 'nightmare', exhaustion: 1, said: 'Nightmares kept them from resting' },
}

/** Whether they got a Long Rest, which takes off 1 Exhaustion. An attack leaves that to the table. */
export const rested = (walk: Pick<Walk, 'rest'>) => walk.rest === 'safe' || walk.rest === 'watched'

/** Does one thing. Answers with how things are now, and what happened in a few words. */
export function travel(state: TravelState, action: TravelAction, { party, sent, usedElsewhere, newId }: Around): { state: TravelState, said: string } {
  const name = (id: string) => party.find(p => p.id === id)?.name
  const planning = () => {
    if (state.walk) throw new DmError('They\'ve already set out.')
  }
  /** The walk, if it's still going. */
  const walking = (): Walk => {
    if (!state.walk) throw new DmError('Nobody is walking right now.')
    if (atThreshold(state.walk)) throw new DmError('They\'re at the Threshold. Name it and go through first.')
    if (!onTheRoad(state.walk)) throw new DmError('This walk is over.')
    return state.walk
  }
  const withWalk = (walk: Walk, said: string) => ({ state: { ...state, walk }, said })

  switch (action.type) {
    case 'plan':
      planning()
      return { state: { ...state, plan: cleanPlan(state, action.plan ?? {}) }, said: 'Changed the plan' }

    case 'hope': {
      planning()
      const who = name(action.person)
      if (!who) throw new DmError('That character isn\'t in this campaign.')
      const text = cleanText(action.text, HOPE_MAX)
      return { state: { ...state, hopes: { ...state.hopes, [action.person]: { text, seen: typeof action.seen === 'string' ? action.seen : null } } }, said: `Saved ${who}'s hope` }
    }

    case 'useSent': {
      planning()
      const { [action.person]: _, ...hopes } = state.hopes
      return { state: { ...state, hopes }, said: `Using what ${name(action.person) ?? 'they'} sent` }
    }

    case 'setOut': {
      planning()
      const { plan } = state
      const to = placeOf(state, plan.to)
      if (!to) throw new DmError('Pick where they\'re going.')
      const going = travelers(plan, party)
      if (!going.length) throw new DmError('Nobody is going. Tick who is.')
      const walk: Walk = {
        plan: { ...plan, firsthand: plan.firsthand ?? beenThere(state, plan, party) },
        cohesion: cohesionOf(state, plan, party),
        dc: startingDc(state, plan),
        // Walking costs a level unless a Road Check wins it back
        exhaustion: 1,
        names: Object.fromEntries(going.map(p => [p.id, p.name])),
        hopes: Object.fromEntries(going.map(p => [p.id, hopeOf(state, sent, p.id).text])),
        sent: Object.fromEntries(going.flatMap(p => sent[p.id]?.text ? [[p.id, sent[p.id]!.text]] : [])),
        shifts: [],
        checks: [],
        events: [],
        camp: null,
        rest: null,
      }
      return withWalk(walk, `Set out for ${to.name}`)
    }

    case 'dc': {
      const walk = walking()
      const dc = Number(action.dc)
      if (!Number.isInteger(dc) || dc < DC_MIN || dc > DC_MAX) throw new DmError(`The DC has to be from ${DC_MIN} to ${DC_MAX}.`)
      const why = cleanText(action.why, NOTE_MAX)
      const events = why ? [...walk.events, { id: newId(), shift: shiftNumber(walk), kind: 'dc' as const, text: `DC ${walk.dc} to ${dc}: ${why}` }] : walk.events
      return withWalk({ ...walk, dc, events }, `The DC is now ${dc}`)
    }

    case 'check': {
      const walk = walking()
      const check = ROAD_CHECKS.find(c => c.id === action.check)
      if (!check) throw new DmError('That isn\'t a Road Check.')
      if (checkTried(walk, check.id)) throw new DmError(`${check.name} is once a ${check.once ? 'walk' : 'Shift'}.`)
      const shift = shiftNumber(walk)
      if (check.id === 'trace') {
        const roll = Number(action.roll)
        if (!Number.isInteger(roll) || roll < -10 || roll > 60) throw new DmError('Type their Stealth total.')
        return withWalk({ ...walk, checks: [...walk.checks, { id: 'trace', shift, passed: null, roll }] }, `The party's Stealth is ${roll}`)
      }
      const passed = action.passed === true
      return withWalk({
        ...walk,
        checks: [...walk.checks, { id: check.id, shift, passed, roll: null }],
        dc: passed && check.id === 'scout' ? Math.max(DC_MIN, walk.dc - SCOUT_BONUS) : walk.dc,
        exhaustion: passed && check.id !== 'scout' ? Math.max(0, walk.exhaustion - 1) : walk.exhaustion,
      }, `${check.name} ${passed ? 'passed' : 'failed'}`)
    }

    case 'shift': {
      const walk = walking()
      if (!name(action.lead) || walk.plan.away.includes(action.lead)) throw new DmError('Pick who is leading.')
      const passed = action.passed === true
      const shifts = [...walk.shifts, { lead: action.lead, skill: line(action.skill, 40), passed, note: '' }]
      return withWalk({ ...walk, shifts, exhaustion: walk.exhaustion + (passed ? 0 : 1) }, `Shift ${shifts.length} ${passed ? 'succeeded' : 'failed'}`)
    }

    case 'note': {
      if (!state.walk?.shifts[action.shift]) throw new DmError('That Shift isn\'t there any more.')
      const text = cleanText(action.text, NOTE_MAX)
      return withWalk({ ...state.walk, shifts: state.walk.shifts.map((s, i) => i === action.shift ? { ...s, note: text } : s) }, `Saved the note on Shift ${action.shift + 1}`)
    }

    case 'event': {
      const { walk } = state
      if (!walk) throw new DmError('Nobody is walking right now.')
      const haven = action.kind === 'haven'
      const text = haven ? line(action.text) : cleanText(action.text, NOTE_MAX)
      if (!text) throw new DmError(haven ? 'Give the Haven a name.' : 'Say what they ran into.')
      const events = [...walk.events, { id: newId(), shift: Math.max(1, walk.shifts.length), kind: haven ? 'haven' as const : 'encounter' as const, text }]
      const going = travelers(walk.plan, party).map(p => p.id)
      const base = haven ? visit(state, text, { tier: tierOf(state, walk), kind: 'haven' }, going, newId).state : state
      return { state: { ...base, walk: { ...walk, events } }, said: haven ? `They came to ${text}` : 'Added an encounter' }
    }

    case 'cross': {
      const { walk } = state
      if (!walk || !atThreshold(walk)) throw new DmError('They aren\'t at a Threshold.')
      const text = line(action.place)
      if (!text) throw new DmError('Give the Threshold a name.')
      const going = travelers(walk.plan, party).map(p => p.id)
      const { state: next, id } = visit(state, text, { tier: cleanTier(action.tier), kind: 'threshold' }, going, newId)
      if (id === walk.plan.from || id === walk.plan.to) throw new DmError(`${text} is where they ${id === walk.plan.to ? 'are going' : 'started'}. Give the Threshold its own name.`)
      const events = [...walk.events, { id: newId(), shift: walk.shifts.length, kind: 'threshold' as const, text }]
      return { state: { ...next, walk: { ...walk, events, crossed: id } }, said: `They went through ${text}` }
    }

    case 'endWalk':
      return withWalk({ ...walking(), camp: 'search' }, 'They ended the walk')

    case 'camp': {
      const { walk } = state
      const step = Object.hasOwn(CAMP, action.step) ? CAMP[action.step] : undefined
      if (!walk || !step || walk.camp !== step.at) throw new DmError('Camp has moved on from that.')
      return withWalk({ ...walk, camp: step.to, rest: step.rest ?? null, exhaustion: walk.exhaustion + (step.exhaustion ?? 0) }, step.said)
    }

    case 'finish': {
      const { walk } = state
      if (!walk || !(arrived(walk) || walk.camp === 'over')) throw new DmError('This walk isn\'t over yet.')
      if (!/^\d{4}-\d{2}-\d{2}$/.test(action.date)) throw new DmError('Pick the date.')
      const outcome = outcomeOf(walk)
      const going = travelers(walk.plan, party).map(p => p.id)
      const target = placeOf(state, walk.plan.to)
      const typed = line(action.place)
      // A true or shifted arrival is where they were headed. Anything else is what the DM typed
      const place = outcome === 'drift' ? typed : target?.name ?? typed
      let next = state
      let end: string | null = null
      if (place) {
        const seen = visit(state, place, { tier: cleanTier(action.tier) ?? tierOf(state, walk), kind: 'location' }, going, newId)
        next = seen.state
        end = seen.id
      }
      const trip: Trip = { ...walk, id: newId(), date: action.date, outcome, end, change: cleanText(action.change, NOTE_MAX) }
      const plan: Plan = { ...emptyPlan(), method: walk.plan.method, away: walk.plan.away, from: end ?? '' }
      return {
        state: { ...next, walk: null, plan, trips: [...state.trips, trip], round: state.round + 1, hopes: {} },
        said: place ? `They reached ${place}` : 'The trip is over',
      }
    }

    case 'savePlace': {
      const input = action.place ?? {}
      const placeName = line(input.name)
      if (!placeName) throw new DmError('Give the place a name.')
      if (state.places.some(p => p.id !== input.id && sameName(p.name, placeName))) throw new DmError(`You already have a place called ${placeName}.`)
      // The form only shows this campaign's characters, so the others' visits stay as they are
      const ours = (id: unknown): id is string => party.some(p => p.id === id)
      const others = placeOf(state, input.id ?? null)?.visited.filter(id => !ours(id)) ?? []
      const fields = {
        name: placeName,
        tier: cleanTier(input.tier),
        kind: oneOf(input.kind, PLACE_KINDS) ? input.kind : 'location' as const,
        visited: [...others, ...Array.isArray(input.visited) ? new Set(input.visited.filter(ours)) : []],
      }
      if (!input.id) return { state: addPlace(state, { ...fields, id: newId() }), said: `Added ${placeName}` }
      if (!placeOf(state, input.id)) throw new DmError('That place was removed.', 404)
      return { state: { ...state, places: state.places.map(p => p.id === input.id ? { ...fields, id: p.id } : p) }, said: `Saved ${placeName}` }
    }

    case 'removePlace': {
      const place = placeOf(state, action.place)
      if (!place) throw new DmError('That place was removed.', 404)
      if (usesPlace(state, place.id)) throw new DmError(`${place.name} is part of a trip, so it has to stay.`)
      if (usedElsewhere.has(place.id)) throw new DmError(`${place.name} is part of a trip in another campaign, so it has to stay.`)
      return { state: { ...state, places: state.places.filter(p => p !== place) }, said: `Removed ${place.name}` }
    }

    case 'cancel': {
      const { walk } = state
      if (!walk) throw new DmError('Nobody is walking right now.')
      // Back to the plan as it was, hopes and all. Nothing goes in the Trip log
      return { state: { ...state, walk: null }, said: `Canceled the walk to ${placeOf(state, walk.plan.to)?.name ?? 'somewhere'}` }
    }

    case 'removeTrip': {
      const trip = state.trips.find(t => t.id === action.trip)
      if (!trip) throw new DmError('That trip was already removed.', 404)
      return {
        state: { ...state, trips: state.trips.filter(t => t !== trip), binned: [...state.binned ?? [], trip].slice(-BIN_MAX) },
        said: `Removed the trip to ${placeOf(state, trip.end)?.name ?? 'somewhere unknown'} from the log`,
      }
    }

    case 'anchor': {
      const route = routes(state).find(r => r.key === action.route)
      if (!route) throw new DmError('They haven\'t traveled that route.')
      const others = state.anchors.filter(a => a !== route.key)
      return { state: { ...state, anchors: action.on ? [...others, route.key] : others }, said: action.on ? 'Anchored the route' : 'The route isn\'t anchored any more' }
    }

    default:
      throw new DmError('The tracker doesn\'t know that one.')
  }
}
