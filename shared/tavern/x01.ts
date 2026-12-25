// 301 rules (Mini-Games page, "Darts: 301").
// Pure functions: the game room on Cloudflare runs them, and Vitest checks them with fixed dice.
import { clampInt, type Character } from './character'
import { canLean, dartPoints, DARTS, dartsDmAction, dartText, editDartsSeat, finishDarts, heckle, isDouble, isNumber, lean, newDarts, newDartsSeat, numbersNear, rivalOf, wedgesApart, type Dart, type DartsCheatId, type DartsSeat, type DartsState } from './darts'
import type { Dice } from './dice'
import { addToPot } from './pot'
import { addLog, asRecord, inGame, joinTable, listNames, seatEveryone, type Actor } from './table'

export const START = 301
/** Simulated with four players: 2 plus the whole Dex modifier let one high Dex win about 70% of games. */
export const x01Nudges = (dex: number) => Math.max(0, 3 + Math.floor(dex / 2))

export interface X01Seat extends DartsSeat {
  left: number
  /** What was left when this turn started. A bust goes back to it. */
  turnStart: number
  /** This turn's darts, kept on show until their next turn. */
  darts: Dart[]
  /** Thrown, but not settled yet: it can still be nudged. */
  thrown: Dart | null
  /** Heckled: can't nudge the dart in `thrown`, or the next one. */
  noNudge: boolean
  heckled: boolean
  bust: boolean
  /** Goes up with every throw, so a phone knows to tumble the dice. */
  rolls: number
}

export interface X01State extends DartsState<X01Seat> {
  game: 'x01'
  /** Seat ids in throwing order. */
  order: string[]
  turn: string | null
  /** Whose darts are in the board: the last person to land one. */
  shown: string | null
}

export type X01Outcome = { state: X01State, error?: undefined } | { error: string, state?: undefined }

const newSeat = (id: string, character: Character, npc: boolean, partyId: string | null, raw: Record<string, unknown>): X01Seat => ({
  ...newDartsSeat(id, character, npc, partyId, raw, x01Nudges(character.dex)),
  left: START, turnStart: START, darts: [], thrown: null, noNudge: false, heckled: false, bust: false, rolls: 0,
})

/** A new game from the DM's setup (sent by the COD site). Null if it can't be played. */
export function startX01(input: unknown): X01State | null {
  const raw = asRecord(input)
  const state: X01State = { game: 'x01', ...newDarts(raw, 'Darts: 301'), order: [], turn: null, shown: null }
  seatEveryone(state, raw, newSeat)
  return state.seats.length ? state : null
}

/** A phone joins. Once the game has started they throw last. */
export function joinX01(prev: X01State, input: unknown, token: string): X01Outcome {
  const state = structuredClone(prev)
  const { seat, error } = joinTable(state, input, token, newSeat)
  if (error !== undefined) return { error }
  seat.nudges = x01Nudges(seat.character.dex)
  if (state.phase !== 'lobby') state.order.push(seat.id)
  addLog(state, `${seat.character.name} joined.`, true)
  return { state }
}

/** Applies one tap from the DM's or a player's phone. Returns the new state, or why it isn't allowed. */
export function applyX01(prev: X01State, actor: Actor, action: unknown, dice: Dice): X01Outcome {
  const state = structuredClone(prev)
  const a = asRecord(action)
  const error = actor.role === 'dm' ? dmAction(state, a, dice) : playerAction(state, actor.seat, a, dice)
  if (error) return { error }
  while (state.phase === 'round' && seatOf(state, state.turn).npc) npcTurn(state, seatOf(state, state.turn), dice)
  return { state }
}

const seatOf = (state: X01State, id: string | null) => state.seats.find(s => s.id === id)!

function dmAction(state: X01State, a: Record<string, unknown>, dice: Dice) {
  const shared = dartsDmAction(state, a)
  if (shared) return shared.error
  const seat = state.seats.find(s => s.id === a.seat)
  switch (a.type) {
    case 'start-round':
      if (state.phase === 'round') return 'The game is already on.'
      if (state.seats.filter(inGame).length < 2) return 'You need at least two players.'
      if (!state.order.length) drawOrder(state, dice)
      startRound(state)
      return
    case 'skip':
      if (state.phase !== 'round' || !seat || state.turn !== seat.id) return 'It isn\'t their turn.'
      addLog(state, `${seat.character.name}'s turn is skipped.`, true)
      endTurn(state, seat)
      return
    case 'edit-seat': {
      if (!seat) return 'That character isn\'t in this game.'
      editDartsSeat(state, seat, a, x01Nudges)
      // Reaching 0 is what wins, so the DM can't type it in
      const left = clampInt(a.left ?? undefined, 1, START, seat.left)
      if (left !== seat.left) seat.left = seat.turnStart = left
      return
    }
  }
  return 'Unknown action.'
}

function playerAction(state: X01State, seatId: string, a: Record<string, unknown>, dice: Dice) {
  const seat = state.seats.find(s => s.id === seatId && s.claimed)
  if (!seat) return 'You\'re not in this game.'
  if (a.type === 'dismiss') {
    seat.alerts = seat.alerts.filter(x => x.id !== a.alert)
    return
  }
  if (state.phase === 'over') return 'The game is over.'
  if (a.type === 'pot') return addToPot(state, seat, a)
  if (a.type === 'cheat') return cheat(state, seat, a, dice)
  if (state.phase !== 'round' || state.turn !== seat.id) return 'It\'s not your turn.'
  switch (a.type) {
    case 'throw':
      if (seat.thrown) return 'Keep your last dart first.'
      throwDart(state, seat, dice)
      return
    case 'keep': {
      if (!seat.thrown) return 'Throw a dart first.'
      const { number, ring } = a
      if (!isNumber(number) || !Number.isInteger(ring) || (ring as number) < 1 || (ring as number) > 6) return 'That isn\'t on the board.'
      const to = { number, ring: ring as number }
      if (nudgeCost(seat.thrown, to) > nudgesNow(seat)) return seat.noNudge ? 'You were heckled: you can\'t nudge this dart.' : 'You don\'t have that many nudges.'
      land(state, seat, to)
      return
    }
  }
  return 'Unknown action.'
}

/** Nudges it takes to move a dart: one for each wedge and each ring. */
export const nudgeCost = (from: Dart, to: Dart) => wedgesApart(from.number, to.number) + Math.abs(from.ring - to.ring)
/** Nudges they can spend on the dart in play. */
export const nudgesNow = (s: Pick<X01Seat, 'nudges' | 'noNudge'>) => s.noNudge ? 0 : s.nudges

/** What keeping this dart does to the turn. */
export function outcome(left: number, dart: Dart): 'win' | 'bust' | 'score' {
  if (dartPoints(dart) < left) return 'score'
  return isDouble(dart) ? 'win' : 'bust'
}

function drawOrder(state: X01State, dice: Dice) {
  const ids = state.seats.filter(inGame).map(s => s.id)
  for (let i = ids.length - 1; i > 0; i--) {
    const j = dice(i + 1) - 1;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!]
  }
  state.order = ids
  addLog(state, `Throwing order: ${listNames(ids.map(id => seatOf(state, id)))}.`, true)
}

function startRound(state: X01State) {
  state.phase = 'round'
  state.round++
  startTurn(state, state.order[0]!)
}

function startTurn(state: X01State, id: string) {
  state.turn = id
  Object.assign(seatOf(state, id), { darts: [], bust: false, turnStart: seatOf(state, id).left })
}

function endTurn(state: X01State, seat: X01Seat) {
  seat.thrown = null
  const next = state.order[state.order.indexOf(seat.id) + 1]
  if (next) return startTurn(state, next)
  // With only NPCs in, wait for the DM, or a whole game would go by at once
  if (state.order.every(id => seatOf(state, id).npc)) {
    state.phase = 'between'
    state.turn = null
  }
  else startRound(state)
}

function throwDart(state: X01State, seat: X01Seat, dice: Dice) {
  seat.thrown = { number: dice(20), ring: dice(6) }
  seat.noNudge = seat.heckled
  seat.heckled = false
  seat.rolls++
  addLog(state, `${seat.character.name} threw ${dartText(seat.thrown)}.`)
}

/** The dart stays where it is now: score it, and see if that wins, busts or ends the turn. */
function land(state: X01State, seat: X01Seat, dart: Dart) {
  const { name } = seat.character
  const points = dartPoints(dart)
  const how = outcome(seat.left, dart)
  seat.nudges -= nudgeCost(seat.thrown!, dart)
  seat.thrown = null
  seat.darts.push(dart)
  state.shown = seat.id
  if (how === 'win') {
    seat.left = 0
    addLog(state, `${name} finishes on ${dartText(dart)}!`, true)
    finishDarts(state, seat)
    return
  }
  if (how === 'bust') {
    seat.left = seat.turnStart
    seat.bust = true
    addLog(state, `${name} hits ${dartText(dart)} and busts: back to ${seat.left}.`, true)
    return endTurn(state, seat)
  }
  seat.left -= points
  addLog(state, `${name} hits ${dartText(dart)} for ${points}: ${seat.left} left.`, true)
  if (seat.darts.length === DARTS) endTurn(state, seat)
}

/** Why a cheat is greyed out now, or null. The room checks the same. */
export function x01CheatBlocked(id: DartsCheatId, s: Pick<X01Seat, 'used' | 'thrown'>, prof: number, playing: boolean) {
  if (!playing) return 'Only during the game'
  if (s.used.includes(id)) return 'Used this game'
  if (id === 'heckle') return null
  if (!s.thrown) return 'Only after you throw a dart'
  return prof ? null : 'Needs a Proficiency Bonus'
}

function cheat(state: X01State, seat: X01Seat, a: Record<string, unknown>, dice: Dice) {
  if (a.cheat !== 'heckle' && a.cheat !== 'lean') return 'Unknown cheat.'
  const why = x01CheatBlocked(a.cheat, seat, seat.character.prof, state.phase === 'round')
  if (why) return `${why}.`
  if (a.cheat === 'heckle') {
    const target = rivalOf(state.seats, seat, a.target)
    if (!target) return 'Pick someone to heckle.'
    if (heckle(state, seat, target, dice)) target.heckled = true
    return
  }
  if (!canLean(seat.thrown!.number, a.number, seat.character.prof)) return 'You can\'t lean that far.'
  leanTo(state, seat, a.number, dice)
}

function leanTo(state: X01State, seat: X01Seat, number: number, dice: Dice) {
  lean(state, seat, dice)
  seat.thrown!.number = number
  addLog(state, `${seat.character.name} moved the dart to ${dartText(seat.thrown!)}.`)
}

/** Points an NPC wants from each nudge, or it saves them. */
const WORTH = 22
/** Everywhere a dart could end up, and how much an NPC would like that. */
function bestSpot(dart: Dart, left: number, nudges: number) {
  let best = { to: dart, value: -Infinity }
  for (const number of [dart.number, ...numbersNear(dart.number, nudges)]) {
    for (let ring = 1; ring <= 6; ring++) {
      const to = { number, ring }
      const cost = nudgeCost(dart, to)
      if (cost > nudges) continue
      const how = outcome(left, to)
      // Keeps one back for the finish: a 2 or a 5 on the d6 is one nudge from a double or the bull
      const value = how === 'win' ? 10_000 - cost : how === 'bust' ? -10_000 - cost : dartPoints(to) - cost * WORTH - (cost && cost === nudges ? 1000 : 0)
      if (value > best.value) best = { to, value }
    }
  }
  return best
}

function npcTurn(state: X01State, seat: X01Seat, dice: Dice) {
  const { prof } = seat.character
  if (seat.wouldCheat && !x01CheatBlocked('heckle', seat, prof, true)) {
    // Saved for whoever is about to finish
    const leader = state.seats.filter(s => s !== seat && inGame(s) && s.left <= 100 && s.nudges).sort((a, b) => a.left - b.left)[0]
    if (leader && heckle(state, seat, leader, dice)) leader.heckled = true
  }
  while (state.phase === 'round' && state.turn === seat.id) {
    throwDart(state, seat, dice)
    const dart = seat.thrown!
    const spot = (d: Dart) => bestSpot(d, seat.left, nudgesNow(seat))
    if (seat.wouldCheat && !x01CheatBlocked('lean', seat, prof, true)) {
      const [leaned] = numbersNear(dart.number, prof).map(number => ({ number, value: spot({ ...dart, number }).value })).sort((a, b) => b.value - a.value)
      if (leaned && leaned.value >= spot(dart).value + WORTH) leanTo(state, seat, leaned.number, dice)
    }
    land(state, seat, spot(seat.thrown!).to)
    // A turn that comes straight round again is the next pass of the loop in applyX01
    if (!seat.darts.length) return
  }
}
