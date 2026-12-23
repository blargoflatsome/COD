// Threes Away rules (Mini-Games page and Tavern Games spec "Threes Away details").
// Pure functions: the game room on Cloudflare runs them, and Vitest checks them with fixed dice.
import { DICE_NUMBERS, editNumbers, type Character } from './character'
import { canTurnDie, rollMany, type Dice } from './dice'
import { addToPot, cleanStake, potLine, removeFromPot, type PotEntry } from './pot'
import { addLog, asRecord, inGame, joinTable, listNames, seatEveryone, sleightCheck, type Actor, type Alert, type LogEntry, type Phase, type TableSeat } from './table'

/** Dice each player throws. */
export const THREES_DICE = 5
export const TURN_CHEAT = { label: 'Turn a die', description: 'Change one die in your last throw by up to your Proficiency Bonus. Turned to a 3, it\'s worth 0.', caught: 'turning a die over' }

/** Three counts as 0; everything else is what it shows. */
export const threesScore = (dice: number[]) => dice.reduce((a, d) => a + (d === 3 ? 0 : d), 0)

export interface Turn {
  /** Dice set aside. They stay as they are. */
  kept: number[]
  /** The throw on the table, before any of it is kept. */
  thrown: number[]
  throws: number
  done: boolean
  /** Still playing for the pot: false if skipped, out of a roll-off, or waiting for the next round. */
  in: boolean
  skipped: boolean
  /** One cheat a round, roll-offs included. */
  cheated: boolean
}
export interface ThreesSeat extends TableSeat {
  turn: Turn
  /** Goes up with every throw, so a phone knows to tumble the dice. */
  rolls: number
}

export const TIE_CHOICES = [
  { id: 'rolloff', label: 'Roll-off' },
  { id: 'carry', label: 'Carry the pot over' },
] as const
export type TieChoice = typeof TIE_CHOICES[number]['id']

/** The latest round anyone won, and what they took. */
export interface ThreesWin { round: number, seat: string, name: string, score: number, took: string }

export interface ThreesState {
  game: 'threes'
  title: string
  /** Gold each person puts in this round. The DM types it before every round. */
  stake: number
  /** All the gold from stakes in the pot, any carried over included. */
  staked: number
  pot: PotEntry[]
  phase: Phase
  round: number
  seats: ThreesSeat[]
  /** The tied players' votes, by seat, while they choose how to settle it. */
  tie: Record<string, TieChoice | null> | null
  rolloff: boolean
  won: ThreesWin | null
  dmAlerts: Alert[]
  log: LogEntry[]
  feed: LogEntry[]
  result: { winners: string[], ended: boolean } | null
  nextId: number
}

export type ThreesOutcome = { state: ThreesState, error?: undefined } | { error: string, state?: undefined }

const newTurn = (over: Partial<Turn> = {}): Turn => ({ kept: [], thrown: [], throws: 0, done: false, in: true, skipped: false, cheated: false, ...over })
const newSeat = (id: string, character: Character, npc: boolean, partyId: string | null): ThreesSeat => ({
  id, token: null, partyId, character, npc, claimed: false, alerts: [], turn: newTurn(), rolls: 0,
})

/** A new game from the DM's setup (sent by the COD site). Null if it can't be played. */
export function startThrees(input: unknown): ThreesState | null {
  const raw = asRecord(input)
  const state: ThreesState = {
    game: 'threes',
    title: String(raw.title ?? '').trim().slice(0, 80) || 'Threes Away',
    stake: 0,
    staked: 0,
    pot: [],
    phase: 'lobby',
    round: 0,
    seats: [],
    tie: null,
    rolloff: false,
    won: null,
    dmAlerts: [],
    log: [],
    feed: [],
    result: null,
    nextId: 1,
  }
  seatEveryone(state, raw, newSeat)
  return state.seats.length ? state : null
}

/** A phone joins. Mid-round they play straight away and owe the stake, unless a tie is being settled. */
export function joinThrees(prev: ThreesState, input: unknown, token: string): ThreesOutcome {
  const state = structuredClone(prev)
  const { seat, error } = joinTable(state, input, token, newSeat)
  if (error !== undefined) return { error }
  addLog(state, `${seat.character.name} joined.`, true)
  if (state.phase === 'round' && !state.tie && !state.rolloff) state.staked += state.stake
  else if (state.phase !== 'lobby') seat.turn = newTurn({ done: true, in: false })
  return { state }
}

/** Applies one tap from the DM's or a player's phone. Returns the new state, or why it isn't allowed. */
export function applyThrees(prev: ThreesState, actor: Actor, action: unknown, dice: Dice): ThreesOutcome {
  const state = structuredClone(prev)
  const a = asRecord(action)
  const error = actor.role === 'dm' ? dmAction(state, a, dice) : playerAction(state, actor.seat, a, dice)
  if (error) return { error }
  advance(state, dice)
  return { state }
}

function dmAction(state: ThreesState, a: Record<string, unknown>, dice: Dice) {
  const seat = state.seats.find(s => s.id === a.seat)
  switch (a.type) {
    case 'dismiss':
      state.dmAlerts = state.dmAlerts.filter(x => x.id !== a.alert)
      return
    case 'remove-pot':
      return removeFromPot(state, a.entry)
  }
  if (state.phase === 'over') return 'The game is over.'
  switch (a.type) {
    case 'start-round':
      if (state.phase === 'round') return 'This round isn\'t over yet.'
      if (state.seats.filter(inGame).length < 2) return 'You need at least two players.'
      newRound(state, cleanStake(a.stake))
      return
    case 'skip':
      if (state.phase !== 'round' || !seat || !inGame(seat) || seat.turn.done) return 'They can\'t be skipped now.'
      Object.assign(seat.turn, { thrown: [], done: true, in: false, skipped: true })
      addLog(state, `${seat.character.name} sits this round out.`, true)
      return
    case 'close-vote':
      if (!state.tie) return 'There\'s no vote to close.'
      settleTie(state)
      return
    case 'end':
      state.phase = 'over'
      state.tie = null
      state.result = { winners: [], ended: true }
      addLog(state, 'The DM ended the game.', true)
      return
    // The DM cheats and votes for NPCs
    case 'npc-cheat':
    case 'npc-vote':
      if (!seat?.npc) return 'That isn\'t one of your NPCs.'
      return a.type === 'npc-vote' ? vote(state, seat, a.choice) : turnDie(state, seat, a, dice)
    case 'edit-seat':
      if (!seat) return 'That character isn\'t in this game.'
      seat.character = editNumbers(seat.character, a.numbers, DICE_NUMBERS)
      addLog(state, `You changed ${seat.character.name}.`)
      return
  }
  return 'Unknown action.'
}

function playerAction(state: ThreesState, seatId: string, a: Record<string, unknown>, dice: Dice) {
  const seat = state.seats.find(s => s.id === seatId && s.claimed)
  if (!seat) return 'You\'re not in this game.'
  if (a.type === 'dismiss') {
    seat.alerts = seat.alerts.filter(x => x.id !== a.alert)
    return
  }
  if (state.phase === 'over') return 'The game is over.'
  if (a.type === 'pot') return addToPot(state, seat, a)
  if (state.phase !== 'round') return 'Wait for the DM to start the round.'
  if (a.type === 'vote') return vote(state, seat, a.choice)
  if (seat.turn.done) return 'Your turn is over. Wait for the others.'
  switch (a.type) {
    case 'throw':
      if (seat.turn.thrown.length) return 'Keep at least one die first.'
      throwDice(state, seat, dice)
      return
    case 'keep': {
      const picked = new Set(Array.isArray(a.dice) ? a.dice : [])
      if (!picked.size || [...picked].some(i => !Number.isInteger(i) || seat.turn.thrown[i as number] === undefined)) return 'Pick at least one die to keep.'
      keep(state, seat, i => picked.has(i))
      return
    }
    case 'cheat':
      return turnDie(state, seat, a, dice)
  }
  return 'Unknown action.'
}

function newRound(state: ThreesState, stake: number) {
  state.phase = 'round'
  state.round++
  state.stake = stake
  state.staked += stake * state.seats.filter(inGame).length
  state.rolloff = false
  for (const s of state.seats) s.turn = newTurn()
}

function throwDice(state: ThreesState, seat: ThreesSeat, dice: Dice) {
  const { turn } = seat
  turn.thrown = rollMany(THREES_DICE - turn.kept.length, 6, dice)
  turn.throws++
  seat.rolls++
  addLog(state, `${seat.character.name} threw ${turn.thrown.join(', ')}.`)
}

/** Sets some of the throw aside. With all five kept, the turn is over. */
function keep(state: ThreesState, seat: ThreesSeat, picked: (index: number) => boolean) {
  const { turn, character } = seat
  const dice = turn.thrown.filter((_, i) => picked(i))
  turn.kept.push(...dice)
  turn.thrown = []
  addLog(state, `${character.name} keeps ${dice.join(', ')}.`)
  if (turn.kept.length < THREES_DICE) return
  turn.done = true
  addLog(state, `${character.name} finishes with ${threesScore(turn.kept)}.`, true)
}

/** Why the cheat is greyed out now, or null. The room checks the same. */
export function turnBlocked(turn: Turn, prof: number, playing: boolean) {
  if (!playing || turn.done) return 'Only during your turn'
  if (turn.cheated) return 'Cheated already this round'
  if (!turn.thrown.length) return 'Throw first'
  return prof ? null : 'Needs a Proficiency Bonus'
}

function turnDie(state: ThreesState, seat: ThreesSeat, a: Record<string, unknown>, dice: Dice) {
  const { turn, character } = seat
  const why = turnBlocked(turn, character.prof, state.phase === 'round')
  if (why) return `${why}.`
  const die = Number(a.die)
  const to = Number(a.to)
  if (!canTurnDie(turn.thrown[die], to, character.prof)) return 'You can\'t turn that die that far.'
  turn.cheated = true
  sleightCheck(state, seat, TURN_CHEAT, dice)
  addLog(state, `${character.name} turned a ${turn.thrown[die]} to a ${to}.`)
  turn.thrown[die] = to
}

function vote(state: ThreesState, seat: ThreesSeat, choice: unknown) {
  if (!state.tie || !(seat.id in state.tie)) return 'You have no vote now.'
  const picked = TIE_CHOICES.find(c => c.id === choice)
  if (!picked) return 'Pick a roll-off or carrying the pot over.'
  state.tie[seat.id] = picked.id
  addLog(state, `${seat.character.name} votes: ${picked.label}.`)
  if (Object.values(state.tie).every(Boolean)) settleTie(state)
}

/** Most votes wins. A split vote, or none at all, is a roll-off (spec "Ties"). */
function settleTie(state: ThreesState) {
  const votes = Object.values(state.tie!)
  const count = (c: TieChoice) => votes.filter(v => v === c).length
  state.tie = null
  if (count('carry') > count('rolloff')) return carryOver(state)
  state.rolloff = true
  const tied = state.seats.filter(s => s.turn.in)
  for (const s of tied) s.turn = newTurn({ cheated: s.turn.cheated })
  addLog(state, `Roll-off: ${listNames(tied)}.`, true)
}

function carryOver(state: ThreesState) {
  state.phase = 'between'
  const pot = potLine(state)
  addLog(state, pot ? `Nobody wins. The pot carries over: ${pot}.` : 'Nobody wins this round.', true)
}

/**
 * NPCs keep pace with whichever player has thrown most, so the DM has time to cheat for them, and
 * finish once every player is done. Then the lowest score wins, or a tie goes to a vote.
 */
function advance(state: ThreesState, dice: Dice) {
  if (state.phase !== 'round' || state.tie) return
  const playing = state.seats.filter(s => inGame(s) && s.turn.in)
  const players = playing.filter(s => !s.npc)
  const pace = players.every(s => s.turn.done) ? Infinity : Math.max(...players.map(s => s.turn.throws))
  for (const s of playing) while (s.npc && !s.turn.done && s.turn.throws < pace) npcStep(state, s, dice)
  if (playing.some(s => !s.turn.done)) return
  if (!playing.length) return carryOver(state)

  const score = Math.min(...playing.map(s => threesScore(s.turn.kept)))
  const lowest = playing.filter(s => threesScore(s.turn.kept) === score)
  if (lowest.length > 1) {
    for (const s of playing) s.turn.in = lowest.includes(s)
    state.tie = Object.fromEntries(lowest.map(s => [s.id, null]))
    addLog(state, `${listNames(lowest)} tie on ${score}.`, true)
    return
  }
  const [winner] = lowest
  const name = winner!.character.name
  const took = potLine(state)
  state.won = { round: state.round, seat: winner!.id, name, score, took }
  state.staked = 0
  state.pot = []
  state.phase = 'between'
  addLog(state, `${name} wins round ${state.round} with ${score}${took ? ` and takes the pot: ${took}` : ''}.`, true)
}

/** An NPC keeps every 3 and 1, or their lowest die if they have neither, then throws the rest. */
function npcStep(state: ThreesState, seat: ThreesSeat, dice: Dice) {
  const { thrown } = seat.turn
  if (thrown.length) {
    const good = thrown.some(d => d === 3 || d === 1)
    const lowest = thrown.indexOf(Math.min(...thrown))
    keep(state, seat, i => good ? thrown[i] === 3 || thrown[i] === 1 : i === lowest)
  }
  if (!seat.turn.done) throwDice(state, seat, dice)
}
