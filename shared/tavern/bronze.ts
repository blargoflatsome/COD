// Bronze Horde rules (Mini-Games page and Tavern Games spec "Bronze Horde details").
// Pure functions: the game room on Cloudflare runs them, and Vitest checks them with fixed dice.
import { BRONZE_NUMBERS, clampInt, cleanCharacter, type Character } from './character'
import type { Dice } from './dice'
import { addLog, asRecord, inGame, joinTable, listNames, noticedBy, pushAlert, seatEveryone, tellCaught, type Actor, type Alert, type LogEntry, type Phase, type TableSeat } from './table'

/** Villages on the coast: the most an outing can raid. */
export const VILLAGES = 18
export const TARGET = 100
export const TRIPLE_SIX_BONUS = 10
export const MAX_DICE = 3
/** The total an NPC banks at, unless the DM changes it. */
export const BANK_AT = { min: 3, max: VILLAGES, start: 14 }
export const STAKE_MAX = 100_000
export const POT_TEXT_MAX = 60
const MAX_POT = 50

export const BRONZE_CHEATS = [
  { id: 'advantage', label: 'Throw twice', when: 'before', description: 'Advantage: make your next throw twice and keep the one you want.', caught: 'palming a second set of dice' },
  { id: 'extra', label: 'Slip in a die', when: 'before', description: 'Throw one more die than you pick, then drop one.', caught: 'slipping in an extra die' },
  { id: 'reroll', label: 'Reroll', when: 'after', description: 'Pick up your last throw and make it again. It can undo a bust.', caught: 'throwing their dice again' },
  { id: 'nudge', label: 'Turn a die', when: 'after', description: 'Change one die in your last throw by up to your Proficiency Bonus. It can undo a bust.', caught: 'turning a die over' },
] as const
export type BronzeCheat = typeof BRONZE_CHEATS[number]
export type BronzeCheatId = BronzeCheat['id']

export interface Raid {
  total: number
  /** Throws made this outing. Cheating with a reroll doesn't add one, so the table can't tell. */
  throws: number
  /** Three sixes in one throw. */
  bonus: boolean
  /** Over the limit, but a cheat could still save it. */
  bust: boolean
  done: boolean
  skipped: boolean
  cheated: boolean
  /** A cheat waiting for the next throw. */
  next: 'advantage' | 'extra' | null
  /** What a cheat lets them keep: either of two throws, or a throw less one die. */
  choice: number[][] | null
}
export interface RaidResult { round: number, points: number, how: 'banked' | 'bust' | 'skipped', bonus: boolean }

export interface BronzeSeat extends TableSeat {
  score: number
  raid: Raid
  last: RaidResult | null
  /** The latest throw, kept on show into the next outing. */
  dice: number[]
  /** Goes up with every throw, so a phone knows to tumble the dice. */
  rolls: number
  /** NPCs bank at this total or more. */
  bankAt: number
}

/** Something a player added to the pot: gold, or an item in words. */
export interface PotEntry { id: number, by: string, gold: number, text: string }
export interface BronzeResult { winners: string[], ended: boolean }

export interface BronzeState {
  game: 'bronze'
  title: string
  /** Gold everyone in the game puts in. */
  stake: number
  pot: PotEntry[]
  phase: Phase
  round: number
  seats: BronzeSeat[]
  dmAlerts: Alert[]
  log: LogEntry[]
  feed: LogEntry[]
  /** The biggest outing of the last finished round, for the coast on the shared screen. */
  best: { names: string, points: number } | null
  result: BronzeResult | null
  nextId: number
}

export type BronzeOutcome = { state: BronzeState, error?: undefined } | { error: string, state?: undefined }

/** The most this outing can score: 18, or whatever reaches exactly 100. */
export const raidLimit = (score: number) => Math.min(VILLAGES, TARGET - score)
const sum = (dice: number[]) => dice.reduce((a, b) => a + b, 0)
const newRaid = (): Raid => ({ total: 0, throws: 0, bonus: false, bust: false, done: false, skipped: false, cheated: false, next: null, choice: null })
export const cleanBankAt = (v: unknown) => clampInt(v ?? undefined, BANK_AT.min, BANK_AT.max, BANK_AT.start)
export const cleanStake = (v: unknown) => clampInt(v, 0, STAKE_MAX, 0)

const newSeat = (id: string, character: Character, npc: boolean, partyId: string | null, raw: Record<string, unknown>): BronzeSeat => ({
  id, token: null, partyId, character, npc, claimed: false, alerts: [],
  score: 0, raid: newRaid(), last: null, dice: [], rolls: 0, bankAt: cleanBankAt(raw.bankAt),
})

/** A new game from the DM's setup (sent by the COD site). Null if it can't be played. */
export function startBronze(input: unknown): BronzeState | null {
  const raw = asRecord(input)
  const state: BronzeState = {
    game: 'bronze',
    title: String(raw.title ?? '').trim().slice(0, 80) || 'Bronze Horde',
    stake: cleanStake(raw.stake),
    pot: [],
    phase: 'lobby',
    round: 0,
    seats: [],
    dmAlerts: [],
    log: [],
    feed: [],
    best: null,
    result: null,
    nextId: 1,
  }
  seatEveryone(state, raw, newSeat)
  return state.seats.length ? state : null
}

/** A phone joins. Someone joining mid-round sets sail straight away. */
export function joinBronze(prev: BronzeState, input: unknown, token: string): BronzeOutcome {
  const state = structuredClone(prev)
  const { seat, error } = joinTable(state, input, token, newSeat)
  if (error !== undefined) return { error }
  addLog(state, `${seat.character.name} joined.`, true)
  return { state }
}

/** Applies one tap from the DM's or a player's phone. Returns the new state, or why it isn't allowed. */
export function applyBronze(prev: BronzeState, actor: Actor, action: unknown, dice: Dice): BronzeOutcome {
  const state = structuredClone(prev)
  const a = asRecord(action)
  const error = actor.role === 'dm' ? dmAction(state, a, dice) : playerAction(state, actor.seat, a, dice)
  if (error) return { error }
  finishRounds(state, dice)
  return { state }
}

function dmAction(state: BronzeState, a: Record<string, unknown>, dice: Dice) {
  const seat = state.seats.find(s => s.id === a.seat)
  switch (a.type) {
    case 'dismiss':
      state.dmAlerts = state.dmAlerts.filter(x => x.id !== a.alert)
      return
    case 'remove-pot': {
      const entry = state.pot.find(p => p.id === a.entry)
      if (!entry) return 'That isn\'t in the pot.'
      state.pot = state.pot.filter(p => p !== entry)
      addLog(state, `${potText(entry)} is taken out of the pot.`, true)
      return
    }
  }
  if (state.phase === 'over') return 'The game is over.'
  switch (a.type) {
    case 'start-round':
      if (state.phase === 'round') return 'This round isn\'t over yet.'
      if (state.seats.filter(inGame).length < 2) return 'You need at least two raiders.'
      newRound(state)
      return
    case 'skip':
      if (state.phase !== 'round' || !seat || !inGame(seat) || seat.raid.done) return 'They can\'t be skipped now.'
      skip(state, seat)
      return
    case 'end':
      finish(state, [], true)
      return
    // The DM cheats for NPCs, and settles their busts
    case 'npc-cheat':
    case 'npc-accept-bust':
      if (!seat?.npc) return 'That isn\'t one of your NPCs.'
      if (state.phase !== 'round' || seat.raid.done) return 'Their outing is over.'
      if (a.type === 'npc-cheat') return cheat(state, seat, a, dice)
      if (!seat.raid.bust) return 'They haven\'t bust.'
      endRaid(state, seat, 'bust')
      return
    case 'edit-seat':
      if (!seat) return 'That character isn\'t in this game.'
      editSeat(state, seat, a)
      return
  }
  return 'Unknown action.'
}

function playerAction(state: BronzeState, seatId: string, a: Record<string, unknown>, dice: Dice) {
  const seat = state.seats.find(s => s.id === seatId && s.claimed)
  if (!seat) return 'You\'re not in this game.'
  if (a.type === 'dismiss') {
    seat.alerts = seat.alerts.filter(x => x.id !== a.alert)
    return
  }
  if (state.phase === 'over') return 'The game is over.'
  if (a.type === 'pot') return addToPot(state, seat, a)
  if (state.phase !== 'round') return 'Wait for the DM to start the raid.'
  const raid = seat.raid
  if (raid.done) return 'Your outing is over. Wait for the others.'
  if (a.type === 'pick') {
    const picked = raid.choice?.[a.index as number]
    if (!picked) return 'There\'s nothing to pick.'
    raid.choice = null
    addLog(state, `${seat.character.name} keeps ${picked.join(', ')}.`)
    land(state, seat, picked)
    return
  }
  if (raid.choice) return 'Pick which dice to keep first.'
  if (a.type === 'cheat') return cheat(state, seat, a, dice)
  if (raid.bust) {
    if (a.type !== 'accept-bust') return `You raided too many villages. Cheat, or take the 0.`
    endRaid(state, seat, 'bust')
    return
  }
  switch (a.type) {
    case 'throw':
      if (a.dice !== 1 && a.dice !== 2 && a.dice !== 3) return `Throw 1 to ${MAX_DICE} dice.`
      throwDice(state, seat, a.dice, dice)
      return
    case 'bank':
      if (!raid.throws) return 'Throw at least once first.'
      endRaid(state, seat, 'banked')
      return
  }
  return 'Unknown action.'
}

const rollMany = (n: number, dice: Dice) => Array.from({ length: n }, () => dice(6))

function throwDice(state: BronzeState, seat: BronzeSeat, count: number, dice: Dice) {
  const raid = seat.raid
  const cheat = raid.next
  raid.next = null
  raid.throws++
  if (cheat === 'advantage') {
    raid.choice = [rollMany(count, dice), rollMany(count, dice)]
    addLog(state, `${seat.character.name} threw twice: ${raid.choice.map(c => c.join(', ')).join(' or ')}.`)
    return
  }
  if (cheat === 'extra') {
    const thrown = rollMany(count + 1, dice)
    // Dropping either of two matching dice leaves the same throw, so offer it once
    raid.choice = thrown.flatMap((d, i) => thrown.indexOf(d) === i ? [thrown.filter((_, j) => j !== i)] : [])
    addLog(state, `${seat.character.name} threw ${thrown.join(', ')} and drops one.`)
    return
  }
  land(state, seat, rollMany(count, dice))
}

/** Adds a throw to the outing, which may end it: a bust, or the most it can score. */
function land(state: BronzeState, seat: BronzeSeat, thrown: number[]) {
  const raid = seat.raid
  const limit = raidLimit(seat.score)
  seat.dice = thrown
  seat.rolls++
  raid.total += sum(thrown)
  raid.bonus = thrown.filter(d => d === 6).length === 3 && raid.total === VILLAGES
  addLog(state, `${seat.character.name} threw ${thrown.join(', ')}: ${raid.total}${raid.total > limit ? `, over ${limit}` : ''}.`)
  settle(state, seat)
}

function settle(state: BronzeState, seat: BronzeSeat) {
  const raid = seat.raid
  const limit = raidLimit(seat.score)
  raid.bust = raid.total > limit
  if (raid.bust && raid.cheated) endRaid(state, seat, 'bust')
  // Nothing left to gain, so bank it for them
  else if (raid.total === limit) endRaid(state, seat, 'banked')
}

function endRaid(state: BronzeState, seat: BronzeSeat, how: RaidResult['how']) {
  const raid = seat.raid
  const name = seat.character.name
  // The DM can change a score mid-outing, so check the limit again
  if (raid.total > raidLimit(seat.score)) how = 'bust'
  const bonus = how === 'banked' && raid.bonus && seat.score + raid.total + TRIPLE_SIX_BONUS <= TARGET
  const points = how === 'bust' ? 0 : raid.total + (bonus ? TRIPLE_SIX_BONUS : 0)
  seat.score += points
  seat.last = { round: state.round, points, how, bonus }
  raid.done = true
  raid.bust = false
  raid.next = null
  raid.choice = null
  addLog(state, how === 'bust'
    ? `${name} is driven back to sea with nothing.`
    : how === 'skipped'
      ? `${name} sits this round out${points ? ` and keeps ${points}` : ''}.`
      : `${name} raids ${raid.total} village${raid.total === 1 ? '' : 's'}${bonus ? `, and three sixes add ${TRIPLE_SIX_BONUS}` : ''}: ${seat.score} of ${TARGET}.`, true)
}

/** The DM moves the round on without someone. They keep what they'd raided so far. */
function skip(state: BronzeState, seat: BronzeSeat) {
  if (seat.raid.bust) seat.raid.total = 0
  seat.raid.skipped = true
  endRaid(state, seat, 'skipped')
}

function newRound(state: BronzeState) {
  state.phase = 'round'
  state.round++
  for (const s of state.seats) s.raid = newRaid()
}

/**
 * NPCs keep pace with whichever player has thrown most, so the DM has time to cheat for them, and
 * finish once every player is done. Then the next round starts by itself (spec "Rounds").
 */
function finishRounds(state: BronzeState, dice: Dice) {
  if (state.phase !== 'round') return
  const raiders = state.seats.filter(inGame)
  const players = raiders.filter(s => !s.npc)
  const pace = players.every(s => s.raid.done) ? Infinity : Math.max(...players.map(s => s.raid.throws))
  // An NPC that busts waits for the DM to cheat or take the 0, like a player does
  for (const s of raiders) while (s.npc && !s.raid.done && !s.raid.bust && s.raid.throws < pace) npcStep(state, s, dice)
  if (raiders.some(s => !s.raid.done)) return
  const points = Math.max(...raiders.map(s => s.last?.points ?? 0))
  state.best = points ? { points, names: listNames(raiders.filter(s => s.last?.points === points)) } : null
  const winners = raiders.filter(s => s.score === TARGET)
  if (winners.length) finish(state, winners.map(s => s.id), false)
  // With only NPCs in, wait for the DM, or a whole game would go by at once
  else if (raiders.every(s => s.npc)) state.phase = 'between'
  else newRound(state)
}

/**
 * One step of an NPC's outing: bank if they've reached the total they bank at, or throw as many
 * dice as can't bust (at least one).
 */
function npcStep(state: BronzeState, seat: BronzeSeat, dice: Dice) {
  const { raid } = seat
  const limit = raidLimit(seat.score)
  if (raid.throws && raid.total >= Math.min(seat.bankAt, limit)) {
    endRaid(state, seat, 'banked')
    return
  }
  throwDice(state, seat, Math.min(MAX_DICE, Math.max(1, Math.floor((limit - raid.total) / 6))), dice)
  if (!raid.choice) return
  // A cheat gave them a choice: the most that fits, or the least if nothing does
  const byTotal = [...raid.choice].sort((a, b) => sum(b) - sum(a))
  const best = byTotal.find(c => raid.total + sum(c) <= limit) ?? byTotal.at(-1)!
  raid.choice = null
  addLog(state, `${seat.character.name} keeps ${best.join(', ')}.`)
  land(state, seat, best)
}

function finish(state: BronzeState, winners: string[], ended: boolean) {
  state.phase = 'over'
  state.result = { winners, ended }
  const names = listNames(state.seats.filter(s => winners.includes(s.id)))
  addLog(state, ended ? 'The DM ended the game.' : winners.length > 1 ? `${names} reach ${TARGET} together and split the pot!` : `${names} wins the pot!`, true)
}

/** An entry in words: "50 gold" or "My magic axe". */
export const potText = (p: Pick<PotEntry, 'gold' | 'text'>) => p.gold ? `${p.gold.toLocaleString('en')} gold` : p.text

function addToPot(state: BronzeState, seat: BronzeSeat, a: Record<string, unknown>) {
  if (state.pot.length >= MAX_POT) return 'The pot is full.'
  const gold = cleanStake(a.gold)
  const text = gold ? '' : String(a.text ?? '').trim().replace(/\s+/g, ' ').slice(0, POT_TEXT_MAX)
  if (!gold && !text) return 'Type some gold or an item.'
  const entry = { id: state.nextId++, by: seat.id, gold, text }
  state.pot.push(entry)
  addLog(state, `${seat.character.name} adds to the pot: ${potText(entry)}.`, true)
}

/** Why a phone greys out a cheat now, or null. The room checks the same. */
export function bronzeCheatBlocked(c: BronzeCheat, raid: Raid, dice: number[], prof: number, playing: boolean) {
  if (!playing || raid.done) return 'Only during an outing'
  if (raid.cheated) return 'Cheated already this outing'
  if (raid.choice) return 'Pick your dice first'
  if (c.when === 'before') return raid.bust ? 'Too late: over the limit' : null
  if (!raid.throws || !dice.length) return 'Throw first'
  if (c.id === 'nudge' && !prof) return 'Needs a Proficiency Bonus'
  return null
}

/** What turning a die makes the outing's total, or null if it can't be turned to that. */
export function nudgeTotal(raid: Raid, dice: number[], die: number, to: number, prof: number, limit: number) {
  const from = dice[die]
  if (from === undefined || !Number.isInteger(to) || to < 1 || to > 6 || to === from || Math.abs(to - from) > prof) return null
  const total = raid.total - from + to
  return total <= limit ? total : null
}

/** One cheat an outing. It works whether or not anyone notices (spec "Cheats"). */
function cheat(state: BronzeState, seat: BronzeSeat, a: Record<string, unknown>, dice: Dice) {
  const def = BRONZE_CHEATS.find(c => c.id === a.cheat)
  if (!def) return 'Unknown cheat.'
  const { raid, character } = seat
  const why = bronzeCheatBlocked(def, raid, seat.dice, character.prof, true)
  if (why) return `${why}.`
  const die = Number(a.die)
  const to = Number(a.to)
  const turned = def.id === 'nudge' ? nudgeTotal(raid, seat.dice, die, to, character.prof, raidLimit(seat.score)) : null
  if (def.id === 'nudge' && turned === null) return 'You can\'t turn that die that far.'

  const total = dice(20) + character.sleight
  raid.cheated = true
  const caught = noticedBy(state.seats.filter(s => s !== seat && inGame(s)), total, 'passivePerception')
  // An NPC's result goes to the DM, who played the cheat for them
  if (seat.npc) pushAlert(state, state.dmAlerts, `${character.name}, ${def.label}: done. (Sleight of Hand: ${total})`)
  else pushAlert(state, seat.alerts, `${def.label}: done. (Sleight of Hand: ${total})`)
  tellCaught(state, caught, `${character.name} ${def.caught}`)
  addLog(state, `${character.name} cheated: “${def.label}” (Sleight of Hand ${total}). ${caught.length ? `Caught by ${listNames(caught)}.` : 'Nobody noticed.'}`)

  if (def.when === 'before') raid.next = def.id
  else if (def.id === 'reroll') {
    raid.total -= sum(seat.dice)
    land(state, seat, rollMany(seat.dice.length, dice))
  }
  else {
    seat.dice[die] = to
    raid.total = turned!
    // Only sixes that were thrown count for the bonus
    raid.bonus = false
    addLog(state, `${character.name} turned a die to ${to}: ${raid.total}.`)
    settle(state, seat)
  }
}

/** The DM corrects a character mid-game: score, numbers and when an NPC banks. */
function editSeat(state: BronzeState, seat: BronzeSeat, a: Record<string, unknown>) {
  const numbers = asRecord(a.numbers)
  const picked = Object.fromEntries(BRONZE_NUMBERS.map(k => [k, numbers[k] ?? seat.character[k]]))
  seat.character = cleanCharacter({ ...seat.character, ...picked }, seat.id) ?? seat.character
  const before = seat.score
  // Reaching 100 is what wins, so the DM can't type it in
  seat.score = clampInt(a.score ?? undefined, 0, TARGET - 1, seat.score)
  if (seat.npc) seat.bankAt = clampInt(a.bankAt ?? undefined, BANK_AT.min, BANK_AT.max, seat.bankAt)
  addLog(state, `You changed ${seat.character.name}${before === seat.score ? '' : `: score ${before} to ${seat.score}`}.`)
}
