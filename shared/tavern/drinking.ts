// Drinking contest rules (Mini-Games page and Tavern Games spec "Drinking contest details").
// Pure functions: the game room on Cloudflare runs them, and Vitest checks them with fixed dice.
import { cleanCharacter, SKILL_LABELS, type Character, type Skill } from './character'
import { CHEATS } from './cheats'
import { cleanPrompts } from './prompts'
import { rollD20, type Dice, type Edge } from './dice'

export const DRINKS = [
  { id: 'ale', name: 'Ale', dc: 10, points: 1 },
  { id: 'liquor', name: 'Liquor', dc: 14, points: 2 },
  { id: 'moonshine', name: 'Moonshine', dc: 17, points: 3 },
  { id: 'dwarven-ale', name: 'Dwarven Ale', dc: 20, points: 4 },
  { id: 'goblins-hootch', name: 'Goblin\'s Hootch', dc: 23, points: 5 },
] as const
export type Drink = typeof DRINKS[number]
export type DrinkId = Drink['id']
/** The drink with this id, or Ale. */
export const drinkById = (id: unknown): Drink => DRINKS.find(d => d.id === id) ?? DRINKS[0]

// Each stage starts at a Drunk Score. Thresholds are cumulative, so Poisoned keeps the −2.
export const STAGES = [
  { min: 0, penalty: 0, effect: 'No effects yet', look: 'Steady' },
  { min: 2, penalty: -1, effect: '−1 to saves', look: 'Red in the cheeks' },
  { min: 5, penalty: -2, effect: '−2 to saves', look: 'Sways and burps' },
  { min: 8, penalty: -2, effect: 'Poisoned: disadvantage on the Con save', look: 'Turns green' },
  { min: 10, penalty: -2, effect: 'Vomits: out', look: 'Vomits' },
  { min: 11, penalty: -2, effect: 'Passes out: out', look: 'Vomits, then falls over' },
] as const
export const POISONED = 3
export const VOMITED = 4
export const PASSED_OUT = 5
/** Highest stage a cheater can fake: the stages past it mean leaving the game. */
export const MAX_FAKE_STAGE = POISONED

/** The stage (index into STAGES) for a Drunk Score. */
export function stageFor(ds: number) {
  let stage = 0
  STAGES.forEach((s, i) => {
    if (ds >= s.min) stage = i
  })
  return stage
}

export interface SaveResult {
  round: number
  rolls: number[]
  natural: number
  edge: Edge
  bonus: number
  penalty: number
  total: number
  dc: number
  passed: boolean
  fumble: boolean
  points: number
}
export interface Alert { id: number, text: string }
export interface LogEntry { id: number, round: number, text: string }

export interface Seat {
  id: string
  /** The phone holding this seat. Never sent to any phone except in the `joined` message. */
  token: string | null
  character: Character
  npc: boolean
  claimed: boolean
  ds: number
  drank: boolean
  skipped: boolean
  lastSave: SaveResult | null
  advantageNext: boolean
  cheatsThisRound: Record<string, number>
  /** The stage everyone else sees while a Deception or Performance lie holds. */
  lie: number | null
  lieSlipped: boolean
  prompt: string | null
  alerts: Alert[]
}

export type Phase = 'lobby' | 'round' | 'between' | 'over'
export interface GameResult { winners: string[], allLost: boolean, ended: boolean }

export interface DrinkingState {
  game: 'drinking'
  title: string
  drink: DrinkId
  phase: Phase
  round: number
  seats: Seat[]
  prompts: string[]
  dmAlerts: Alert[]
  log: LogEntry[]
  result: GameResult | null
  nextId: number
}

export type Actor = { role: 'dm' } | { role: 'player', seat: string }
export type Outcome = { state: DrinkingState, error?: undefined } | { error: string, state?: undefined }

const MAX_SEATS = 20
const MAX_ALERTS = 20
const MAX_LOG = 300

export const inGame = (s: Seat) => s.npc || s.claimed
export const isOut = (s: Seat) => stageFor(s.ds) >= VOMITED

/** A new game from the DM's setup (sent by the COD site). Null if it can't be played. */
export function startDrinking(input: unknown): DrinkingState | null {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const state: DrinkingState = {
    game: 'drinking',
    title: String(raw.title ?? '').trim().slice(0, 80) || 'Drinking contest',
    drink: drinkById(raw.drink).id,
    phase: 'lobby',
    round: 0,
    seats: [],
    prompts: cleanPrompts(raw.prompts),
    dmAlerts: [],
    log: [],
    result: null,
    nextId: 1,
  }
  const add = (list: unknown, npc: boolean) => {
    for (const c of Array.isArray(list) ? list : []) {
      const id = `s${state.nextId++}`
      const character = cleanCharacter(c, id)
      if (character && state.seats.length < MAX_SEATS) state.seats.push(newSeat(id, character, npc))
    }
  }
  add(raw.characters, false)
  add(raw.npcs, true)
  return state.seats.length ? state : null
}

function newSeat(id: string, character: Character, npc: boolean): Seat {
  return {
    id, token: null, character, npc, claimed: false, ds: 0, drank: false, skipped: false, lastSave: null,
    advantageNext: false, cheatsThisRound: {}, lie: null, lieSlipped: false, prompt: null, alerts: [],
  }
}

/** A phone joins as a character from the setup (`seat`) or as someone new. Numbers can be corrected. */
export function joinDrinking(prev: DrinkingState, input: unknown, token: string): Outcome & { seat?: string } {
  const state = structuredClone(prev)
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  if (state.phase === 'over') return { error: 'This game is over.' }
  let seat = state.seats.find(s => s.id === raw.seat)
  if (raw.seat !== undefined && (!seat || seat.npc || seat.claimed))
    return { error: 'Someone has already taken that character.' }
  if (!seat) {
    if (state.seats.length >= MAX_SEATS) return { error: 'This table is full.' }
    const id = `s${state.nextId++}`
    const character = cleanCharacter(raw.character, id)
    if (!character) return { error: 'Type your character\'s name.' }
    seat = newSeat(id, character, false)
    state.seats.push(seat)
  }
  else {
    // Players may fix an out-of-date number, but the DM's name for the character stays
    const fixed = cleanCharacter({ ...(raw.character as object), name: seat.character.name }, seat.id)
    if (fixed) seat.character = fixed
  }
  seat.claimed = true
  seat.token = token
  // Someone joining mid-round sits this round out
  seat.drank = state.phase === 'round'
  addLog(state, `${seat.character.name} joined.`)
  return { state, seat: seat.id }
}

/** Applies one tap from the DM's or a player's phone. Returns the new state, or why it isn't allowed. */
export function applyDrinking(prev: DrinkingState, actor: Actor, action: unknown, dice: Dice): Outcome {
  const state = structuredClone(prev)
  const a = (action && typeof action === 'object' ? action : {}) as Record<string, unknown>
  const done = (error?: string): Outcome => error ? { error } : { state }

  if (actor.role === 'dm') {
    switch (a.type) {
      case 'start-round': return done(startRound(state, dice))
      case 'skip': return done(skip(state, a.seat))
      case 'end':
        if (state.phase === 'over') return done('The game is already over.')
        finish(state, [], false, true)
        return done()
      case 'dismiss':
        state.dmAlerts = state.dmAlerts.filter(x => x.id !== a.alert)
        return done()
    }
    return done('Unknown action.')
  }

  const seat = state.seats.find(s => s.id === actor.seat && s.claimed)
  if (!seat) return done('You\'re not in this game.')
  switch (a.type) {
    case 'drink':
      if (state.phase !== 'round') return done('Wait for the DM to start the round.')
      if (isOut(seat)) return done('You\'re out of the contest.')
      if (seat.drank) return done(seat.skipped ? 'The DM skipped you this round.' : 'You\'ve already drunk this round.')
      drink(state, seat, dice)
      endRoundIfDone(state)
      return done()
    case 'cheat': return done(cheat(state, seat, a, dice))
    case 'drop-lie':
      seat.lie = null
      seat.lieSlipped = false
      return done()
    case 'dismiss':
      if (a.prompt) seat.prompt = null
      else seat.alerts = seat.alerts.filter(x => x.id !== a.alert)
      return done()
  }
  return done('Unknown action.')
}

function startRound(state: DrinkingState, dice: Dice) {
  if (state.phase === 'round') return 'This round isn\'t over yet.'
  if (state.phase === 'over') return 'The game is over.'
  const drinkers = state.seats.filter(inGame)
  if (drinkers.filter(s => !isOut(s)).length < 2) return 'You need at least two drinkers.'
  state.round++
  state.phase = 'round'
  for (const s of drinkers) {
    s.cheatsThisRound = {}
    if (!isOut(s)) {
      s.drank = false
      s.skipped = false
    }
  }
  addLog(state, `Round ${state.round} starts.`)
  // NPCs drink on their own (Tavern Games spec: NPCs roll on their own each round)
  for (const s of drinkers) if (s.npc && !isOut(s)) drink(state, s, dice)
  endRoundIfDone(state)
}

function skip(state: DrinkingState, seatId: unknown) {
  const seat = state.seats.find(s => s.id === seatId)
  if (state.phase !== 'round') return 'There\'s no round going.'
  if (!seat || !inGame(seat) || seat.drank) return 'They can\'t be skipped now.'
  seat.drank = true
  seat.skipped = true
  addLog(state, `${seat.character.name} sits this round out.`)
  endRoundIfDone(state)
}

function drink(state: DrinkingState, seat: Seat, dice: Dice) {
  const d = drinkById(state.drink)
  const before = stageFor(seat.ds)
  const penalty = STAGES[before]!.penalty
  const roll = rollD20(dice, seat.advantageNext, before >= POISONED)
  seat.advantageNext = false
  const bonus = seat.character.con
  const total = roll.natural + bonus + penalty
  // A fumble is a natural 1: it always fails and scores double (Mini-Games page)
  const fumble = roll.natural === 1
  const passed = !fumble && total >= d.dc
  const points = passed ? 0 : d.points * (fumble ? 2 : 1)
  seat.ds += points
  seat.drank = true
  seat.lastSave = { round: state.round, ...roll, bonus, penalty, total, dc: d.dc, passed, fumble, points }
  const after = stageFor(seat.ds)
  const rolled = roll.edge === 'normal' ? `${roll.natural}` : `${roll.rolls.join(' and ')} (${roll.edge})`
  addLog(state, `${seat.character.name} rolled ${rolled}, total ${total} against DC ${d.dc}: ${passed ? 'kept it down' : `failed${fumble ? ' (fumble)' : ''}, +${points} to ${seat.ds}`}.`)
  if (after > before) reachStage(state, seat, after, dice)
}

function reachStage(state: DrinkingState, seat: Seat, stage: number, dice: Dice) {
  // A lie has to be made again or dropped at each new stage (spec "Cheats")
  if (seat.lie !== null) {
    seat.lie = null
    seat.lieSlipped = true
  }
  if (stage >= VOMITED) addLog(state, `${seat.character.name} ${stage === PASSED_OUT ? 'vomits and passes out' : 'vomits'}. Out!`)
  else if (!seat.npc && state.prompts.length) seat.prompt = state.prompts[dice(state.prompts.length) - 1]!
}

function endRoundIfDone(state: DrinkingState) {
  const drinkers = state.seats.filter(inGame)
  if (state.phase !== 'round' || drinkers.some(s => !s.drank)) return
  const standing = drinkers.filter(s => !isOut(s))
  if (standing.length === 1) finish(state, [standing[0]!.id], false)
  // Everyone still in went out in the same round: they all lose (spec)
  else if (!standing.length) finish(state, [], true)
  else state.phase = 'between'
}

function finish(state: DrinkingState, winners: string[], allLost: boolean, ended = false) {
  state.phase = 'over'
  state.result = { winners, allLost, ended }
  const names = winners.map(id => state.seats.find(s => s.id === id)?.character.name).join(', ')
  addLog(state, ended ? 'The DM ended the game.' : allLost ? 'Everyone left went down together. They all lose.' : `${names} wins!`)
}

function cheat(state: DrinkingState, seat: Seat, a: Record<string, unknown>, dice: Dice) {
  const def = CHEATS.find(c => c.id === a.cheat)
  if (!def) return 'Unknown cheat.'
  if (state.phase === 'over' || isOut(seat)) return 'You can\'t cheat now.'
  const used = seat.cheatsThisRound[def.id] ?? 0
  if (def.perRound && used >= def.perRound) return `You can only try that ${def.perRound === 1 ? 'once' : `${def.perRound} times`} a round.`
  const skill = def.skills.includes(a.skill as Skill) ? a.skill as Skill : def.skills[0]!
  const input = { skill, stage: typeof a.stage === 'number' ? a.stage : undefined }
  const why = def.check?.(input)
  if (why) return why

  const natural = dice(20)
  const total = natural + seat.character[skill]
  seat.cheatsThisRound[def.id] = used + 1
  const told = def.effect(seat, input, dice)
  pushAlert(state, seat.alerts, `${told} (${SKILL_LABELS[skill]}: ${total})`)

  // Everyone else at the table checks with their passive score, unless they've passed out
  const watchers = state.seats.filter(s => s !== seat && inGame(s) && stageFor(s.ds) < PASSED_OUT)
  const caught = watchers.filter(w => total < w.character[def.against])
  const name = seat.character.name
  for (const w of caught) {
    if (w.npc) pushAlert(state, state.dmAlerts, `${w.character.name} caught ${name} ${def.caught}.`)
    else pushAlert(state, w.alerts, `You caught ${name} ${def.caught}.`)
  }
  addLog(state, `${name} tried “${def.label}” (${SKILL_LABELS[skill]} ${total}). ${caught.length ? `Caught by ${caught.map(w => w.character.name).join(', ')}.` : 'Nobody noticed.'}`)
}

function pushAlert(state: DrinkingState, list: Alert[], text: string) {
  list.push({ id: state.nextId++, text })
  if (list.length > MAX_ALERTS) list.shift()
}

function addLog(state: DrinkingState, text: string) {
  state.log.push({ id: state.nextId++, round: state.round, text })
  if (state.log.length > MAX_LOG) state.log.shift()
}
