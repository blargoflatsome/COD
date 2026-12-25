// What both darts games share: the board, nudges and cheats (Mini-Games page, "Darts").
import { clampInt, DARTS_NUMBERS, editNumbers, type Character } from './character'
import type { Dice } from './dice'
import { cleanStake, removeFromPot, type PotEntry } from './pot'
import { addLog, inGame, noticedBy, pushAlert, sleightCheck, type Alert, type LogEntry, type Phase, type TableSeat, type TableState } from './table'

/** The numbers clockwise from the top, as on a real board. */
export const BOARD = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]
export const DARTS = 3
export const NUDGES_MAX = 30

/** What each face of the d6 hits, from the outside of the board in. */
export const RINGS = [
  { face: 1, label: 'double' },
  { face: 2, label: 'single' },
  { face: 3, label: 'triple' },
  { face: 4, label: 'single' },
  { face: 5, label: 'outer bull' },
  { face: 6, label: 'bull' },
] as const

/** Where a dart is: the d20's number and the d6's ring. */
export interface Dart { number: number, ring: number }

export function dartPoints({ number, ring }: Dart) {
  if (ring === 6) return 50
  if (ring === 5) return 25
  return number * (ring === 1 ? 2 : ring === 3 ? 3 : 1)
}
/** A dart that may finish a game of 301. The bull counts as a double, as on a real board. */
export const isDouble = (d: Dart) => d.ring === 1 || d.ring === 6
export function dartText({ number, ring }: Dart) {
  const { label } = RINGS[ring - 1]!
  return ring >= 5 ? label : `${label} ${number}`
}

/** Wedges from one number to another, the short way round. */
export function wedgesApart(a: number, b: number) {
  const d = Math.abs(BOARD.indexOf(a) - BOARD.indexOf(b))
  return Math.min(d, BOARD.length - d)
}
/** The number `by` wedges clockwise. */
export const wedgeFrom = (number: number, by: number) => BOARD.at((BOARD.indexOf(number) + by) % BOARD.length)!
export const isNumber = (n: unknown): n is number => BOARD.includes(n as number)
/** Everywhere within `reach` wedges, closest first, not counting where it is now. */
export const numbersNear = (number: number, reach: number) =>
  BOARD.filter(n => n !== number && wedgesApart(n, number) <= reach).sort((a, b) => wedgesApart(a, number) - wedgesApart(b, number))

export const DARTS_CHEATS = [
  { id: 'heckle', label: 'Heckle', skill: 'performance', skillLabel: 'Performance', against: 'their Passive Insight', caught: '' },
  { id: 'lean', label: 'Lean over the line', skill: 'sleight', skillLabel: 'Sleight of Hand', against: 'everyone else\'s Passive Perception', caught: 'leaning over the line' },
] as const
export type DartsCheat = typeof DARTS_CHEATS[number]
export type DartsCheatId = DartsCheat['id']
const LEAN = DARTS_CHEATS[1]

export interface DartsSeat extends TableSeat {
  /** Left for the whole game. */
  nudges: number
  /** Cheats used. Each works once a game. */
  used: DartsCheatId[]
  /** NPCs only: whether they cheat by themselves. */
  wouldCheat: boolean
}

export interface DartsState<S extends DartsSeat = DartsSeat> extends TableState<S> {
  title: string
  /** Gold everyone in the game puts in. */
  stake: number
  pot: PotEntry[]
  phase: Phase
  dmAlerts: Alert[]
  log: LogEntry[]
  feed: LogEntry[]
  result: { winners: string[], ended: boolean } | null
}

/** The parts of a new game that are the same in both. */
export const newDarts = (raw: Record<string, unknown>, name: string) => ({
  title: String(raw.title ?? '').trim().slice(0, 80) || name,
  stake: cleanStake(raw.stake),
  pot: [],
  phase: 'lobby' as Phase,
  round: 0,
  seats: [],
  dmAlerts: [],
  log: [],
  feed: [],
  result: null,
  nextId: 1,
})

export const newDartsSeat = (id: string, character: Character, npc: boolean, partyId: string | null, raw: Record<string, unknown>, nudges: number): DartsSeat => ({
  id, token: null, partyId, character, npc, claimed: false, alerts: [], nudges, used: [], wouldCheat: raw.wouldCheat === true,
})

export function finishDarts(state: DartsState, winner: DartsSeat | null) {
  state.phase = 'over'
  state.result = { winners: winner ? [winner.id] : [], ended: !winner }
  addLog(state, winner ? `${winner.character.name} wins the pot!` : 'The DM ended the game.', true)
}

/** The DM's taps that work the same in both games. Undefined if it isn't one of them; otherwise what went wrong, if anything. */
export function dartsDmAction(state: DartsState, a: Record<string, unknown>): { error?: string } | undefined {
  switch (a.type) {
    case 'dismiss':
      state.dmAlerts = state.dmAlerts.filter(x => x.id !== a.alert)
      return {}
    case 'remove-pot':
      return { error: removeFromPot(state, a.entry) }
  }
  if (state.phase === 'over') return { error: 'The game is over.' }
  if (a.type !== 'end') return
  finishDarts(state, null)
  return {}
}

/** The DM corrects someone's numbers and nudges. Changing Dex before the game starts changes their nudges too. */
export function editDartsSeat(state: DartsState, seat: DartsSeat, a: Record<string, unknown>, startNudges: (dex: number) => number) {
  const { dex } = seat.character
  seat.character = editNumbers(seat.character, a.numbers, DARTS_NUMBERS)
  const typed = clampInt(a.nudges ?? undefined, 0, NUDGES_MAX, seat.nudges)
  const recount = state.phase === 'lobby' && typed === seat.nudges && dex !== seat.character.dex
  seat.nudges = recount ? startNudges(seat.character.dex) : typed
  addLog(state, `You changed ${seat.character.name}.`)
}

/** Heckle: Performance against the target's Passive Insight, out loud. Returns whether it worked. */
export function heckle(state: DartsState, seat: DartsSeat, target: DartsSeat, dice: Dice) {
  seat.used.push('heckle')
  const total = dice(20) + seat.character.performance
  const works = !noticedBy([target], total, 'passiveInsight').length
  const [me, them] = [seat.character.name, target.character.name]
  addLog(state, works ? `${me} heckles ${them}, and it gets to them.` : `${me} heckles ${them}, who isn't bothered.`, true)
  addLog(state, `${me}'s Performance: ${total}.`)
  return works
}

/** Lean over the line: the dart moves whether or not anyone notices, but being caught costs a nudge. */
export function lean(state: DartsState, seat: DartsSeat, dice: Dice) {
  seat.used.push('lean')
  if (!sleightCheck(state, seat, LEAN, dice).length) return
  if (!seat.nudges) return
  seat.nudges--
  if (!seat.npc) pushAlert(state, seat.alerts, 'Someone saw you lean. You lose a nudge.')
}
/** Whether leaning can move a dart from one number to the other. */
export const canLean = (from: number | undefined, to: unknown, prof: number): to is number =>
  from !== undefined && isNumber(to) && to !== from && wedgesApart(from, to) <= prof

/** Everyone a player could heckle: the others in the game. */
export const rivalOf = <S extends TableSeat>(seats: S[], seat: S, id: unknown) => seats.find(s => s.id === id && s !== seat && inGame(s))
