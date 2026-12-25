// Arm Wrestle rules (Mini-Games page and Tavern Games spec "Arm Wrestle details").
// Pure functions: the game room on Cloudflare runs them, and Vitest checks them with fixed dice.
import { fillFreePass, makeBracket, matchName, nextMatch, winMatch, type Bracket, type MatchSpot } from './bracket'
import { beforeClash, clashLines, clashPush, elbowCaught } from './armLog'
import { ARM_NUMBERS, editNumbers, type Character } from './character'
import { rollD20, type D20Roll, type Dice } from './dice'
import { addFeed, addLog, asRecord, inGame, joinTable, listNames, noticedBy, seatEveryone, type Actor, type Alert, type CheatSeen, type LogEntry, type Phase, type TableSeat } from './table'

/** Notches your way that pin the rival. The balance was simulated with this: don't change it alone. */
export const PIN = 3
export const MAX_GRIP = 3
export const BIG_WIN = 10

/** `beats`: the move this one counters. `notches`: how far winning with it moves the arm. */
export const MOVES = {
  push: { label: 'Push', beats: 'hold', notches: 1, note: 'Win: the arm moves 1. Counters Hold.' },
  slam: { label: 'Slam', beats: 'push', notches: 2, note: 'Costs 1 Grip. Win: the arm moves 2. Lose: it moves 1 more against you. Counters Push.' },
  hold: { label: 'Hold', beats: 'slam', notches: 0, note: 'Get 1 Grip back. Win: the arm stays put. Counters Slam.' },
} as const
export type Move = keyof typeof MOVES
export const MOVE_IDS = Object.keys(MOVES) as Move[]

export const ARM_CHEATS = [
  { id: 'read', label: 'Read their eyes', skill: 'insight', skillLabel: 'Insight', against: 'your rival\'s Deception check', description: 'Learn one move your rival won\'t pick this clash. If they haven\'t picked yet, you find out once they do.' },
  { id: 'trash', label: 'Trash talk', skill: 'performance', skillLabel: 'Performance', against: 'your rival\'s Passive Insight', description: 'Your rival can\'t pick Hold next clash.' },
  { id: 'elbow', label: 'Elbow off the table', skill: 'sleight', skillLabel: 'Sleight of Hand', against: 'everyone else\'s Passive Perception', description: 'Add your Proficiency Bonus to your roll this clash. If anyone catches you, the arm moves 1 against you.' },
] as const
export type ArmCheat = typeof ARM_CHEATS[number]
export type ArmCheatId = ArmCheat['id']

/** How an NPC picks (Jordan, 2026-12-23). */
export const ARM_STYLES = [
  { id: 'mixed', label: 'Mixes it up' },
  { id: 'aggressive', label: 'Aggressive' },
  { id: 'defensive', label: 'Defensive' },
] as const
export type ArmStyle = typeof ARM_STYLES[number]['id']
export const cleanStyle = (v: unknown): ArmStyle => ARM_STYLES.find(s => s.id === v)?.id ?? 'mixed'

export interface ArmSeat extends TableSeat {
  /** NPCs only: how they pick, and whether they'd cheat. */
  style: ArmStyle
  wouldCheat: boolean
}

/** One of the two people in the match. */
export interface Wrestler {
  seat: string
  grip: number
  /** This clash's move, locked in. Secret until both have picked. */
  pick: Move | null
  /** Cheats used this match, and the one used this clash. */
  used: ArmCheatId[]
  cheat: ArmCheatId | null
  /** What this clash's cheat did, for the cheater's phone. */
  note: string
  /** Trash talked: can't Hold in this clash, or the next one. */
  noHold: boolean
  noHoldNext: boolean
  /** A read that worked: waiting for the rival to pick, then a move they didn't. */
  read: 'waiting' | Move | null
  elbow: { caughtBy: string[] } | null
  /** An NPC decides once a clash whether to cheat. */
  decided: boolean
}

export interface ClashSide {
  move: Move
  roll: D20Roll
  total: number
  /** Proficiency Bonus from the elbow, already in the total. */
  bonus: number
  /** Who caught the elbow, by name. */
  caughtBy: string[]
}
export interface Clash {
  n: number
  sides: [ClashSide, ClashSide]
  /** Which side won, or null for a tie. */
  winner: 0 | 1 | null
  /** Where the arm ended up. */
  arm: number
  grip: [number, number]
}

export interface ArmMatch extends MatchSpot {
  sides: [Wrestler, Wrestler]
  /** Notches the first wrestler's way; below 0 is the second's. */
  arm: number
  clashes: Clash[]
  winner: 0 | 1 | null
  /** Won because the DM skipped the rival. */
  forfeit: boolean
}

export interface ArmFeedEntry extends LogEntry {
  /** The same news by seat, with that wrestler's own dice in it. Only ever sent to them. */
  own?: Record<string, string>
}

export interface ArmState {
  game: 'arm'
  title: string
  phase: Phase
  /** Matches started so far. */
  round: number
  seats: ArmSeat[]
  bracket: Bracket | null
  /** The match on now, or the last one until the DM starts another. */
  match: ArmMatch | null
  dmAlerts: Alert[]
  log: LogEntry[]
  feed: ArmFeedEntry[]
  /** Matches each seat has won, when it's just two wrestlers and rematches. Unset in rooms opened before that. */
  wins?: Record<string, number>
  result: { winners: string[], ended: boolean } | null
  nextId: number
}

export type ArmOutcome = { state: ArmState, error?: undefined } | { error: string, state?: undefined }

const newSeat = (id: string, character: Character, npc: boolean, partyId: string | null, raw: Record<string, unknown>): ArmSeat => ({
  id, token: null, partyId, character, npc, claimed: false, alerts: [], style: cleanStyle(raw.style), wouldCheat: raw.wouldCheat === true,
})
const newWrestler = (seat: string): Wrestler => ({
  seat, grip: MAX_GRIP, pick: null, used: [], cheat: null, note: '', noHold: false, noHoldNext: false, read: null, elbow: null, decided: false,
})

/** A new game from the DM's setup (sent by the COD site). Null if it can't be played. */
export function startArm(input: unknown): ArmState | null {
  const raw = asRecord(input)
  const state: ArmState = {
    game: 'arm',
    title: String(raw.title ?? '').trim().slice(0, 80) || 'Arm Wrestle',
    phase: 'lobby',
    round: 0,
    seats: [],
    bracket: null,
    match: null,
    dmAlerts: [],
    log: [],
    feed: [],
    result: null,
    nextId: 1,
  }
  seatEveryone(state, raw, newSeat)
  return state.seats.length ? state : null
}

/** A phone joins. During the first round they take on someone with a free pass; otherwise they watch. */
export function joinArm(prev: ArmState, input: unknown, token: string): ArmOutcome {
  const state = structuredClone(prev)
  const { seat, error } = joinTable(state, input, token, newSeat)
  if (error !== undefined) return { error }
  const placed = state.bracket && (state.match?.level ?? 0) === 0 && fillFreePass(state.bracket, seat.id)
  const where = placed ? ' and takes a free pass spot' : isDuel(state) ? '. The next match starts a tournament' : state.bracket ? ' to watch' : ''
  addLog(state, `${seat.character.name} joined${where}.`)
  return { state }
}

/** Applies one tap from the DM's or a player's phone. Returns the new state, or why it isn't allowed. */
export function applyArm(prev: ArmState, actor: Actor, action: unknown, dice: Dice): ArmOutcome {
  const state = structuredClone(prev)
  const a = asRecord(action)
  const error = actor.role === 'dm' ? dmAction(state, a) : playerAction(state, actor.seat, a, dice)
  if (error) return { error }
  advance(state, dice)
  return { state }
}

/** Just two wrestlers: no bracket to show, and they can go again. */
export const isDuel = (state: ArmState) => state.bracket?.length === 1
/** Whether the same two can go again. Once someone else has joined, the next match starts a tournament. */
export const canRematch = (state: ArmState) => state.phase === 'between' && isDuel(state) && state.seats.filter(inGame).length === 2

const seatOf = (state: ArmState, id: string) => state.seats.find(s => s.id === id)!
const nameOf = (state: ArmState, id: string) => seatOf(state, id).character.name

function dmAction(state: ArmState, a: Record<string, unknown>) {
  if (state.phase === 'over') return 'The game is over.'
  const seat = state.seats.find(s => s.id === a.seat)
  switch (a.type) {
    case 'start-match':
      return startMatch(state)
    case 'rematch':
      return rematch(state)
    case 'skip': {
      const side = state.match?.sides.findIndex(w => w.seat === a.seat) ?? -1
      if (state.phase !== 'round' || side < 0) return 'They can\'t be skipped now.'
      state.match!.forfeit = true
      addLog(state, `You skipped ${seat!.character.name}.`)
      endMatch(state, side === 0 ? 1 : 0)
      return
    }
    case 'end':
      state.phase = 'over'
      state.result = { winners: [], ended: true }
      addLog(state, 'The DM ended the game.')
      return
    case 'edit-seat':
      if (!seat) return 'That character isn\'t in this game.'
      seat.character = editNumbers(seat.character, a.numbers, ARM_NUMBERS)
      addLog(state, `You changed ${seat.character.name}.`)
      return
  }
  return 'Unknown action.'
}

function playerAction(state: ArmState, seatId: string, a: Record<string, unknown>, dice: Dice) {
  if (!state.seats.some(s => s.id === seatId && s.claimed)) return 'You\'re not in this game.'
  if (state.phase === 'over') return 'The game is over.'
  const match = state.match
  const side = match?.sides.findIndex(w => w.seat === seatId) ?? -1
  if (a.type === 'rematch') return side < 0 ? 'Only the two wrestlers can ask for a rematch.' : rematch(state)
  if (state.phase !== 'round' || !match || side < 0) return 'It\'s not your match.'
  // The second tap of a double tap: that clash has gone, and it mustn't pick for the next one
  if (a.clash !== match.clashes.length + 1) return
  if (a.type === 'pick') return pick(state, side as 0 | 1, a.move, dice)
  if (a.type === 'cheat') return cheat(state, side as 0 | 1, a.cheat, dice)
  return 'Unknown action.'
}

function rematch(state: ArmState) {
  // Both of them tapped it, or one tapped twice: it's already on
  if (state.phase === 'round') return
  return canRematch(state) ? startMatch(state) : 'There\'s no rematch now.'
}

function startMatch(state: ArmState) {
  if (state.phase === 'round') return 'This match isn\'t over yet.'
  // Two wrestlers have finished: the next match is a new start, for everyone who's here by now
  if (isDuel(state) && !nextMatch(state.bracket!)) state.bracket = null
  if (!state.bracket) {
    const playing = state.seats.filter(inGame)
    if (playing.length < 2) return 'You need at least two wrestlers.'
    // The party, then NPCs, then anyone new: seats are already in that order but for the last
    state.bracket = makeBracket([...playing.filter(s => !s.npc), ...playing.filter(s => s.npc)].map(s => s.id))
  }
  const spot = nextMatch(state.bracket)!
  const { a, b } = state.bracket[spot.level]![spot.index]!
  state.phase = 'round'
  state.round++
  state.match = { ...spot, sides: [newWrestler(a!), newWrestler(b!)], arm: 0, clashes: [], winner: null, forfeit: false }
  const name = isDuel(state) ? `Match ${state.round}` : matchName(state.bracket.length, spot)
  addLog(state, `${name}: ${nameOf(state, a!)} against ${nameOf(state, b!)}.`, true)
}

function endMatch(state: ArmState, winner: 0 | 1) {
  const match = state.match!
  const id = match.sides[winner].seat
  match.winner = winner
  winMatch(state.bracket!, match, id)
  addLog(state, `${nameOf(state, id)} beats ${nameOf(state, match.sides[winner ? 0 : 1].seat)}.`, true)
  if (isDuel(state)) {
    state.wins = { ...state.wins, [id]: (state.wins?.[id] ?? 0) + 1 }
    state.phase = 'between'
    return
  }
  if (nextMatch(state.bracket!)) {
    state.phase = 'between'
    return
  }
  state.phase = 'over'
  state.result = { winners: [id], ended: false }
  addLog(state, `${nameOf(state, id)} is the champion!`, true)
}

/** Why a move can't be picked this clash, or null. The room checks the same. */
export function moveBlocked(move: Move, w: Pick<Wrestler, 'grip' | 'noHold'>) {
  if (move === 'slam' && !w.grip) return 'No Grip left'
  if (move === 'hold' && w.noHold) return 'Trash talked: you can\'t Hold this clash'
  return null
}
const allowed = (w: Wrestler) => MOVE_IDS.filter(m => !moveBlocked(m, w))

function pick(state: ArmState, side: 0 | 1, move: unknown, dice: Dice) {
  const w = state.match!.sides[side]
  const picked = MOVE_IDS.find(m => m === move)
  if (!picked) return 'Pick Push, Slam or Hold.'
  if (w.pick) return 'You\'ve already picked.'
  const why = moveBlocked(picked, w)
  if (why) return `${why}.`
  w.pick = picked
  const rival = state.match!.sides[side ? 0 : 1]
  if (rival.read === 'waiting') rival.read = unpicked(w, dice)
}

/** A move they didn't pick. One they could have picked, if there is one, or it's no news. */
function unpicked(w: Wrestler, dice: Dice): Move {
  const could = allowed(w).filter(m => m !== w.pick)
  const moves = could.length ? could : MOVE_IDS.filter(m => m !== w.pick)
  return moves[moves.length > 1 ? dice(moves.length) - 1 : 0]!
}

/** Why a cheat is greyed out now, or null. The room checks the same. */
export function armCheatBlocked(id: ArmCheatId, w: Pick<Wrestler, 'pick' | 'used' | 'cheat'> | null, prof: number) {
  if (!w) return 'Only during your match'
  if (w.used.includes(id)) return 'Used this match'
  if (w.cheat) return 'Cheated already this clash'
  if (w.pick) return 'Only before you pick a move'
  return id === 'elbow' && !prof ? 'Needs a Proficiency Bonus' : null
}

/** At most one cheat a clash, and each once a match (spec "Cheats"). */
function cheat(state: ArmState, side: 0 | 1, id: unknown, dice: Dice) {
  const def = ARM_CHEATS.find(c => c.id === id)
  if (!def) return 'Unknown cheat.'
  const w = state.match!.sides[side]
  const rival = state.match!.sides[side ? 0 : 1]
  const me = seatOf(state, w.seat)
  const them = seatOf(state, rival.seat)
  const why = armCheatBlocked(def.id, w, me.character.prof)
  if (why) return `${why}.`

  w.used.push(def.id)
  w.cheat = def.id
  const total = dice(20) + me.character[def.skill]
  let outcome: string
  let cheats: CheatSeen[] | undefined
  switch (def.id) {
    case 'read': {
      const deception = dice(20) + them.character.deception
      // A tied contest changes nothing (Player's Handbook)
      const works = total > deception
      if (works) w.read = rival.pick ? unpicked(rival, dice) : 'waiting'
      w.note = works ? '' : 'You can\'t read them.'
      outcome = `against Deception ${deception}: ${works ? 'it works' : 'it fails'}`
      break
    }
    case 'trash': {
      const works = !noticedBy([them], total, 'passiveInsight').length
      rival.noHoldNext = works
      w.note = works ? `It got to ${them.character.name}. They can't Hold next clash.` : `${them.character.name} isn't bothered.`
      outcome = works ? 'it works' : 'it fails'
      break
    }
    case 'elbow': {
      const caught = noticedBy(state.seats.filter(s => s !== me && inGame(s)), total, 'passivePerception')
      w.elbow = { caughtBy: caught.map(s => s.character.name) }
      w.note = `+${me.character.prof} to your roll this clash. You'll find out then if anyone saw.`
      outcome = caught.length ? `caught by ${listNames(caught)}` : 'nobody noticed'
      cheats = [{ text: outcome, caught: !!caught.length }]
      break
    }
  }
  w.note = `${w.note} (${def.skillLabel}: ${total})`.trim()
  addLog(state, `${me.character.name} cheats: “${def.label}” (${def.skillLabel} ${total}), ${outcome}.`, false, cheats)
}

/** Both have picked: roll, move the arm, and set up the next clash. */
function resolve(state: ArmState, dice: Dice) {
  const match = state.match!
  const [a, b] = match.sides
  const roll = (w: Wrestler, rival: Wrestler): ClashSide => {
    const { str, prof } = seatOf(state, w.seat).character
    const d20 = rollD20(dice, MOVES[w.pick!].beats === rival.pick, MOVES[rival.pick!].beats === w.pick)
    const bonus = w.elbow ? prof : 0
    return { move: w.pick!, roll: d20, bonus, total: d20.natural + str + bonus, caughtBy: w.elbow?.caughtBy ?? [] }
  }
  const sides: [ClashSide, ClashSide] = [roll(a, b), roll(b, a)]
  const { winner, by } = clashPush(sides)
  let moved = winner === 1 ? -by : by
  // A caught elbow counts along with the clash
  if (sides[0].caughtBy.length) moved--
  if (sides[1].caughtBy.length) moved++
  match.arm = Math.min(PIN, Math.max(-PIN, match.arm + moved))

  for (const w of match.sides) {
    if (w.pick === 'slam') w.grip--
    if (w.pick === 'hold') w.grip = Math.min(MAX_GRIP, w.grip + 1)
    Object.assign(w, { pick: null, cheat: null, note: '', read: null, elbow: null, decided: false, noHold: w.noHoldNext, noHoldNext: false })
  }
  const clash: Clash = { n: match.clashes.length + 1, sides, winner, arm: match.arm, grip: [a.grip, b.grip] }
  match.clashes.push(clash)
  logClash(state, clash)
  if (Math.abs(match.arm) === PIN) endMatch(state, match.arm > 0 ? 0 : 1)
}

/** The DM's log gets every die. The table's gets none, except each wrestler their own. */
function logClash(state: ArmState, clash: Clash) {
  const { sides, clashes } = state.match!
  const names = sides.map(w => nameOf(state, w.seat))
  const tell = (sees: (side: 0 | 1) => boolean) =>
    clashLines(names, clash, beforeClash(clashes, clash.n), i => sees(i) ? clash.sides[i] : null).join('\n')
  // Everyone hears about a caught elbow. One nobody noticed adds nothing, or the table would know
  const caught = clash.sides.map((side, i) => elbowCaught(names[i]!, side)).filter(Boolean)
  const cheats = caught.length ? caught.map(text => ({ text, caught: true })) : undefined
  addLog(state, tell(() => true), false, cheats)
  addFeed(state, tell(() => false), undefined, cheats)
  const own = [0, 1].filter(i => !seatOf(state, sides[i as 0 | 1].seat).npc)
  const entry: ArmFeedEntry = state.feed.at(-1)!
  entry.own = Object.fromEntries(own.map(i => [sides[i as 0 | 1].seat, tell(side => side === i)]))
}

/** NPCs act, and clashes resolve, until the match ends or it's waiting for a player. */
function advance(state: ArmState, dice: Dice) {
  while (state.phase === 'round') {
    for (const side of [0, 1] as const) npcTurn(state, side, dice)
    const [a, b] = state.match!.sides
    if (a.pick && b.pick) resolve(state, dice)
    else if (![a, b].some(w => !w.pick && seatOf(state, w.seat).npc && !mustWait(state, w))) return
  }
}

/** An NPC reading their rival waits for them to pick, unless the rival is waiting for the same thing. */
function mustWait(state: ArmState, w: Wrestler) {
  const rival = state.match!.sides.find(x => x !== w)!
  return w.read === 'waiting' && !rival.pick && rival.read !== 'waiting'
}

function npcTurn(state: ArmState, side: 0 | 1, dice: Dice) {
  const w = state.match!.sides[side]
  const seat = seatOf(state, w.seat)
  if (!seat.npc || w.pick) return
  if (!w.decided) {
    w.decided = true
    const could = seat.wouldCheat ? ARM_CHEATS.filter(c => !armCheatBlocked(c.id, w, seat.character.prof)) : []
    // About one clash in three, so it isn't always the first ones
    if (could.length && dice(3) === 1) cheat(state, side, could[dice(could.length) - 1]!.id, dice)
  }
  if (!mustWait(state, w)) pick(state, side, npcMove(w, state.match!.sides[side ? 0 : 1], seat.style, dice), dice)
}

/** How often each style picks each move. Defensive holds until the rival is out of Grip, then pushes. */
function weights(style: ArmStyle, rivalGrip: number): Record<Move, number> {
  if (style === 'aggressive') return { push: 5, slam: 4, hold: 1 }
  if (style === 'defensive') return rivalGrip ? { push: 3, slam: 1, hold: 6 } : { push: 8, slam: 1, hold: 1 }
  return { push: 1, slam: 1, hold: 1 }
}

function npcMove(w: Wrestler, rival: Wrestler, style: ArmStyle, dice: Dice): Move {
  const moves = allowed(w)
  if (w.read && w.read !== 'waiting') {
    // Of the two moves left to the rival, the one that counters the other can't be countered
    const safe = moves.find(m => m !== w.read && MOVES[m].beats !== w.read)
    if (safe) return safe
  }
  const odds = weights(style, rival.grip)
  let n = dice(moves.reduce((sum, m) => sum + odds[m], 0))
  return moves.find(m => (n -= odds[m]) <= 0)!
}
