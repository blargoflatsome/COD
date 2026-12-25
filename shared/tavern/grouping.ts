// Closest Grouping rules (Mini-Games page, "Darts: Closest Grouping").
// Pure functions: the game room on Cloudflare runs them, and Vitest checks them with fixed dice.
import { clampInt, type Character } from './character'
import { BOARD, canLean, DARTS, dartsDmAction, editDartsSeat, finishDarts, heckle, lean, newDarts, newDartsSeat, numbersNear, rivalOf, type DartsCheatId, type DartsSeat, type DartsState } from './darts'
import { rollMany, type Dice } from './dice'
import { addToPot } from './pot'
import { addLog, asRecord, inGame, joinTable, listNames, seatEveryone, type Actor } from './table'

/** Rounds that win the game. */
export const ROUNDS_TO_WIN = 2
export const groupingNudges = (dex: number) => Math.max(0, 4 + dex)

/** Wedges from the first dart to the last, the short way round the board. */
export function groupSize(numbers: number[]) {
  const spots = numbers.map(n => BOARD.indexOf(n)).sort((a, b) => a - b)
  // The widest gap between neighbours is the part of the board the group doesn't cover
  const gaps = spots.map((s, i) => i ? s - spots[i - 1]! : s + BOARD.length - spots.at(-1)!)
  return BOARD.length - Math.max(...gaps)
}
export const wedgesText = (n: number) => `${n} wedge${n === 1 ? '' : 's'}`

export interface GroupResult { round: number, darts: number[], size: number, spent: number, won: boolean }

export interface GroupingSeat extends DartsSeat {
  wins: number
  /** This round's three numbers, secret until everyone's darts are in. */
  darts: number[]
  /** Done throwing: no more leaning. */
  ready: boolean
  /** Nudges they're spending, secret until everyone has picked. */
  spend: number | null
  heckled: boolean
  skipped: boolean
  last: GroupResult | null
  rolls: number
}

export interface GroupingState extends DartsState<GroupingSeat> {
  game: 'grouping'
  /** `throw` until everyone's darts are in, then `spend` until everyone has picked. */
  stage: 'throw' | 'spend'
}

export type GroupingOutcome = { state: GroupingState, error?: undefined } | { error: string, state?: undefined }

const newTurn = () => ({ darts: [] as number[], ready: false, spend: null, heckled: false, skipped: false })
const newSeat = (id: string, character: Character, npc: boolean, partyId: string | null, raw: Record<string, unknown>): GroupingSeat => ({
  ...newDartsSeat(id, character, npc, partyId, raw, groupingNudges(character.dex)),
  ...newTurn(), wins: 0, last: null, rolls: 0,
})

/** A new game from the DM's setup (sent by the COD site). Null if it can't be played. */
export function startGrouping(input: unknown): GroupingState | null {
  const raw = asRecord(input)
  const state: GroupingState = { game: 'grouping', ...newDarts(raw, 'Darts: Closest Grouping'), stage: 'throw' }
  seatEveryone(state, raw, newSeat)
  return state.seats.length ? state : null
}

/** A phone joins. Once the groups are showing they wait for the next round. */
export function joinGrouping(prev: GroupingState, input: unknown, token: string): GroupingOutcome {
  const state = structuredClone(prev)
  const { seat, error } = joinTable(state, input, token, newSeat)
  if (error !== undefined) return { error }
  seat.nudges = groupingNudges(seat.character.dex)
  if (state.phase === 'round' && state.stage === 'spend') seat.skipped = true
  addLog(state, `${seat.character.name} joined.`, true)
  return { state }
}

/** Applies one tap from the DM's or a player's phone. Returns the new state, or why it isn't allowed. */
export function applyGrouping(prev: GroupingState, actor: Actor, action: unknown, dice: Dice): GroupingOutcome {
  const state = structuredClone(prev)
  const a = asRecord(action)
  const error = actor.role === 'dm' ? dmAction(state, a) : playerAction(state, actor.seat, a, dice)
  if (error) return { error }
  advance(state, dice)
  return { state }
}

/** Everyone throwing this round. */
const throwing = (state: GroupingState) => state.seats.filter(s => inGame(s) && !s.skipped)

function dmAction(state: GroupingState, a: Record<string, unknown>) {
  const shared = dartsDmAction(state, a)
  if (shared) return shared.error
  const seat = state.seats.find(s => s.id === a.seat)
  switch (a.type) {
    case 'start-round':
      if (state.phase === 'round') return 'This round isn\'t over yet.'
      if (state.seats.filter(inGame).length < 2) return 'You need at least two players.'
      newRound(state)
      return
    case 'skip':
      if (state.phase !== 'round' || !seat || !holdingUp(state, seat)) return 'They can\'t be skipped now.'
      seat.skipped = true
      addLog(state, `${seat.character.name} sits this round out.`, true)
      return
    case 'edit-seat':
      if (!seat) return 'That character isn\'t in this game.'
      editDartsSeat(state, seat, a, groupingNudges)
      // The last win ends the game, so the DM can't type it in
      seat.wins = clampInt(a.wins ?? undefined, 0, ROUNDS_TO_WIN - 1, seat.wins)
      return
  }
  return 'Unknown action.'
}

/** Whether the round is waiting for them. */
export const holdingUp = (state: Pick<GroupingState, 'stage'>, s: Pick<GroupingSeat, 'npc' | 'claimed' | 'skipped' | 'ready' | 'spend'>) =>
  (s.npc || s.claimed) && !s.skipped && (state.stage === 'throw' ? !s.ready : s.spend === null)

/** The most nudges they can use: a group can't get tighter than 0 wedges. */
export const mostSpend = (s: Pick<GroupingSeat, 'nudges' | 'darts' | 'heckled'>) => s.heckled ? 0 : Math.min(s.nudges, groupSize(s.darts))

function playerAction(state: GroupingState, seatId: string, a: Record<string, unknown>, dice: Dice) {
  const seat = state.seats.find(s => s.id === seatId && s.claimed)
  if (!seat) return 'You\'re not in this game.'
  if (a.type === 'dismiss') {
    seat.alerts = seat.alerts.filter(x => x.id !== a.alert)
    return
  }
  if (state.phase === 'over') return 'The game is over.'
  if (a.type === 'pot') return addToPot(state, seat, a)
  if (state.phase !== 'round') return 'Wait for the DM to start the round.'
  if (seat.skipped) return 'You\'re sitting this round out.'
  switch (a.type) {
    case 'throw':
      if (state.stage !== 'throw' || seat.darts.length) return 'You\'ve thrown this round.'
      throwDarts(state, seat, dice)
      return
    case 'ready':
      if (state.stage !== 'throw' || !seat.darts.length) return 'Throw your darts first.'
      seat.ready = true
      return
    case 'spend': {
      if (state.stage !== 'spend') return 'Wait for everyone\'s darts.'
      if (seat.spend !== null) return 'You\'ve already picked.'
      const n = a.nudges
      if (!Number.isInteger(n) || (n as number) < 0 || (n as number) > mostSpend(seat)) return 'You can\'t spend that many nudges.'
      seat.spend = n as number
      return
    }
    case 'cheat':
      return cheat(state, seat, a, dice)
  }
  return 'Unknown action.'
}

function newRound(state: GroupingState) {
  state.phase = 'round'
  state.stage = 'throw'
  state.round++
  for (const s of state.seats) Object.assign(s, newTurn())
}

function throwDarts(state: GroupingState, seat: GroupingSeat, dice: Dice) {
  seat.darts = rollMany(DARTS, 20, dice)
  seat.rolls++
  addLog(state, `${seat.character.name} threw ${seat.darts.join(', ')}: ${wedgesText(groupSize(seat.darts))}.`)
}

/** Why a cheat is greyed out now, or null. The room checks the same. */
export function groupingCheatBlocked(id: DartsCheatId, s: Pick<GroupingSeat, 'used' | 'darts' | 'ready' | 'skipped'>, prof: number, playing: boolean) {
  if (!playing || s.skipped) return 'Only during a round'
  if (s.used.includes(id)) return 'Used this game'
  if (id === 'heckle') return null
  if (!s.darts.length || s.ready) return 'Only after you throw, before you show your group'
  return prof ? null : 'Needs a Proficiency Bonus'
}
/** Whether heckling them could still do anything this round. */
export const canHeckle = (s: Pick<GroupingSeat, 'skipped' | 'spend' | 'heckled'>) => !s.skipped && !s.heckled && s.spend === null

function cheat(state: GroupingState, seat: GroupingSeat, a: Record<string, unknown>, dice: Dice) {
  if (a.cheat !== 'heckle' && a.cheat !== 'lean') return 'Unknown cheat.'
  const why = groupingCheatBlocked(a.cheat, seat, seat.character.prof, true)
  if (why) return `${why}.`
  if (a.cheat === 'heckle') {
    const target = rivalOf(state.seats, seat, a.target)
    if (!target) return 'Pick someone to heckle.'
    if (!canHeckle(target)) return 'It\'s too late to heckle them this round.'
    target.heckled = heckle(state, seat, target, dice)
    return
  }
  const die = Number(a.dart)
  if (!canLean(seat.darts[die], a.number, seat.character.prof)) return 'You can\'t lean that far.'
  leanTo(state, seat, die, a.number, dice)
}

function leanTo(state: GroupingState, seat: GroupingSeat, dart: number, number: number, dice: Dice) {
  lean(state, seat, dice)
  addLog(state, `${seat.character.name} moved a dart from ${seat.darts[dart]} to ${number}.`)
  seat.darts[dart] = number
}

/** NPCs act, and the round moves on, until it's waiting for a player or the DM. */
function advance(state: GroupingState, dice: Dice) {
  while (state.phase === 'round') {
    const playing = throwing(state)
    if (state.stage === 'throw') {
      for (const s of playing) if (s.npc && !s.ready) npcThrow(state, s, dice)
      if (playing.some(s => !s.ready)) return
      state.stage = 'spend'
      if (playing.length) addLog(state, `The darts are in: ${playing.map(s => `${s.character.name} ${groupSize(s.darts)}`).join(', ')}.`, true)
      for (const s of playing) if (s.npc) npcHeckle(state, s, playing, dice)
    }
    // Nothing to decide
    for (const s of playing) if (s.spend === null && !mostSpend(s)) s.spend = 0
    for (const s of playing) if (s.npc && s.spend === null) s.spend = npcSpend(s, playing, dice)
    if (playing.some(s => s.spend === null)) return
    settle(state, playing)
  }
}

/** Everyone has picked: spend the nudges and see whose group is tightest. */
function settle(state: GroupingState, playing: GroupingSeat[]) {
  for (const s of playing) {
    // The DM can change nudges after they pick
    const spent = Math.min(s.spend!, s.nudges)
    s.nudges -= spent
    s.last = { round: state.round, darts: s.darts, size: groupSize(s.darts) - spent, spent, won: false }
    addLog(state, `${s.character.name} spends ${spent}: ${wedgesText(s.last.size)}.`)
  }
  const size = Math.min(...playing.map(s => s.last!.size))
  const tightest = playing.filter(s => s.last!.size === size)
  const [winner] = tightest
  if (winner && tightest.length === 1) {
    winner.wins++
    winner.last!.won = true
    addLog(state, `${winner.character.name} wins round ${state.round} with ${wedgesText(size)}.`, true)
    if (winner.wins >= ROUNDS_TO_WIN) return finishDarts(state, winner)
  }
  else addLog(state, winner ? `${listNames(tightest)} tie on ${wedgesText(size)}. Nobody wins round ${state.round}.` : `Nobody wins round ${state.round}.`, true)
  // With only NPCs in, wait for the DM, or a whole game would go by at once
  if (state.seats.filter(inGame).every(s => s.npc)) state.phase = 'between'
  else newRound(state)
}

function npcThrow(state: GroupingState, seat: GroupingSeat, dice: Dice) {
  throwDarts(state, seat, dice)
  seat.ready = true
  const { prof } = seat.character
  if (!seat.wouldCheat || seat.used.includes('lean') || !prof) return
  const [best] = seat.darts
    .flatMap((from, dart) => numbersNear(from, prof).map(number => ({ dart, number, size: groupSize(seat.darts.map((d, i) => i === dart ? number : d)) })))
    .sort((a, b) => a.size - b.size)
  // Only when it's worth being caught
  if (best && best.size <= groupSize(seat.darts) - 2) leanTo(state, seat, best.dart, best.number, dice)
}

function npcHeckle(state: GroupingState, seat: GroupingSeat, playing: GroupingSeat[], dice: Dice) {
  if (!seat.wouldCheat || seat.used.includes('heckle')) return
  const [richest] = playing.filter(s => s !== seat && canHeckle(s) && mostSpend(s)).sort((a, b) => mostSpend(b) - mostSpend(a))
  // About one round in three, so it isn't always the first
  if (richest && dice(3) === 1) richest.heckled = heckle(state, seat, richest, dice)
}

/** Enough to beat the tightest rival and a little more, if that isn't most of what's left. */
function npcSpend(seat: GroupingSeat, playing: GroupingSeat[], dice: Dice) {
  const lead = Math.min(BOARD.length, ...playing.filter(s => s !== seat).map(s => groupSize(s.darts)))
  const need = groupSize(seat.darts) - lead + dice(3)
  const spend = need <= 0 ? dice(2) - 1 : need <= Math.ceil(seat.nudges * 0.7) ? need : 0
  return Math.min(spend, mostSpend(seat))
}
