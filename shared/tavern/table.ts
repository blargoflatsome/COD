// What every tavern game shares: seats, joining, alerts and the log. Each game adds its own rules.
import { cleanCharacter, type Character, type Passive } from './character'
import type { Dice } from './dice'

export interface Alert { id: number, text: string }
/** The part of a log line that says whether anyone noticed a cheat, word for word, so it can be coloured. */
export interface CheatSeen { text: string, caught: boolean }
export interface LogEntry { id: number, round: number, text: string, cheats?: CheatSeen[] }
export type Phase = 'lobby' | 'round' | 'between' | 'over'
export type Actor = { role: 'dm' } | { role: 'player', seat: string }

export interface TableSeat {
  id: string
  /** The phone holding this seat. Never sent to any phone except in the `joined` message. */
  token: string | null
  /** The DM's saved party member this seat plays, so a new look can be saved back. */
  partyId: string | null
  character: Character
  npc: boolean
  claimed: boolean
  alerts: Alert[]
}

export interface TableState<S extends TableSeat = TableSeat> {
  phase: Phase
  round: number
  seats: S[]
  /** Everything, for the DM. */
  log: LogEntry[]
  /** What the whole table saw happen, for every phone. */
  feed: LogEntry[]
  dmAlerts: Alert[]
  nextId: number
}

/** Makes a game's own seat. `raw` is the NPC or character as the setup sent it. */
export type MakeSeat<S> = (id: string, character: Character, npc: boolean, partyId: string | null, raw: Record<string, unknown>) => S

const MAX_SEATS = 20
const MAX_ALERTS = 20
const MAX_LOG = 300
const MAX_FEED = 40

/** Anything sent over the network, as an object to pick from. */
export const asRecord = (v: unknown) => (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
export const inGame = (s: TableSeat) => s.npc || s.claimed
export const listNames = (seats: TableSeat[]) => seats.map(s => s.character.name).join(', ')

/** Seats the characters and NPCs from the DM's setup. */
export function seatEveryone<S extends TableSeat>(state: TableState<S>, raw: Record<string, unknown>, make: MakeSeat<S>) {
  const add = (list: unknown, npc: boolean) => {
    for (const c of Array.isArray(list) ? list : []) {
      const id = `s${state.nextId++}`
      const character = cleanCharacter(c, id)
      const partyId = !npc && typeof c?.id === 'string' ? c.id.slice(0, 40) : null
      if (character && state.seats.length < MAX_SEATS) state.seats.push(make(id, character, npc, partyId, asRecord(c)))
    }
  }
  add(raw.characters, false)
  add(raw.npcs, true)
}

/** A phone takes a character from the setup (`seat`) or adds someone new. Numbers and look can be corrected. */
export function joinTable<S extends TableSeat>(state: TableState<S>, input: unknown, token: string, make: MakeSeat<S>): { seat: S, error?: undefined } | { error: string, seat?: undefined } {
  const raw = asRecord(input)
  if (state.phase === 'over') return { error: 'This game is over.' }
  let seat = state.seats.find(s => s.id === raw.seat)
  if (raw.seat !== undefined && (!seat || seat.npc || seat.claimed))
    return { error: 'Someone has already taken that character.' }
  if (!seat) {
    if (state.seats.length >= MAX_SEATS) return { error: 'This table is full.' }
    const id = `s${state.nextId++}`
    const character = cleanCharacter(raw.character, id)
    if (!character) return { error: 'Type your character\'s name.' }
    seat = make(id, character, false, null, {})
    state.seats.push(seat)
  }
  else {
    // Players may fix an out-of-date number or their look, but the DM's name for the character stays
    const fixed = cleanCharacter({ ...(raw.character as object), name: seat.character.name }, seat.id)
    if (fixed) seat.character = fixed
  }
  seat.claimed = true
  seat.token = token
  return { seat }
}

/** Everyone watching whose passive score beats a cheat's check. */
export const noticedBy = <S extends TableSeat>(watchers: S[], total: number, against: Passive) => watchers.filter(w => total < w.character[against])

/** Tells whoever caught a cheat, NPCs through the DM. `what` finishes "You caught …". */
export function tellCaught(state: TableState, caught: TableSeat[], what: string) {
  for (const w of caught) {
    if (w.npc) pushAlert(state, state.dmAlerts, `${w.character.name} caught ${what}.`)
    else pushAlert(state, w.alerts, `You caught ${what}.`)
  }
}

/** Logs a cheat for the DM, ending with who caught it, if anyone. `lead` is the rest of the line. */
export function logCheat(state: TableState, lead: string, caught: TableSeat[]) {
  const text = caught.length ? `Caught by ${listNames(caught)}.` : 'Nobody noticed.'
  addLog(state, `${lead} ${text}`, false, [{ text, caught: !!caught.length }])
}

/**
 * A dice cheat: Sleight of Hand against everyone else's Passive Perception. It works whether or not
 * anyone notices, so this only tells the cheat how it went and whoever caught them. Returns who did.
 */
export function sleightCheck(state: TableState, seat: TableSeat, def: { label: string, caught: string }, dice: Dice) {
  const { character } = seat
  const total = dice(20) + character.sleight
  const caught = noticedBy(state.seats.filter(s => s !== seat && inGame(s)), total, 'passivePerception')
  // An NPC's result goes to the DM, who played the cheat for them
  if (seat.npc) pushAlert(state, state.dmAlerts, `${character.name}, ${def.label}: done. (Sleight of Hand: ${total})`)
  else pushAlert(state, seat.alerts, `${def.label}: done. (Sleight of Hand: ${total})`)
  tellCaught(state, caught, `${character.name} ${def.caught}`)
  logCheat(state, `${character.name} cheated: “${def.label}” (Sleight of Hand ${total}).`, caught)
  return caught
}

export function pushAlert(state: TableState, list: Alert[], text: string) {
  list.push({ id: state.nextId++, text })
  if (list.length > MAX_ALERTS) list.shift()
}

/** Adds to the DM's log; `table` also shows it to everyone. */
export function addLog(state: TableState, text: string, table = false, cheats?: CheatSeen[]) {
  const entry: LogEntry = { id: state.nextId++, round: state.round, text, cheats }
  state.log.push(entry)
  if (state.log.length > MAX_LOG) state.log.shift()
  if (table) addFeed(state, text, entry.id)
}

export function addFeed(state: TableState, text: string, id = state.nextId++, cheats?: CheatSeen[]) {
  state.feed.push({ id, round: state.round, text, cheats })
  if (state.feed.length > MAX_FEED) state.feed.shift()
}
