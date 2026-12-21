// Drinking contest rules (Mini-Games page and Tavern Games spec "Drinking contest details").
// Pure functions: the game room on Cloudflare runs them, and Vitest checks them with fixed dice.
import { CHARACTER_FIELDS, cleanCharacter, SKILL_LABELS, type Character, type Skill } from './character'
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
/** The drink one step weaker on the list (Ale stays Ale), for a watered-down mug. */
export const weaker = (d: Drink): Drink => DRINKS[Math.max(0, DRINKS.indexOf(d) - 1)]!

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
/** Performance check to call a toast (spec "Call a toast"). */
export const TOAST_DC = 12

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
  drink: DrinkId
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
/** Chug it's two saves together, so the phone can say what came of it (spec "Chug it"). */
export interface ChugResult { round: number, saves: SaveResult[], keptBoth: boolean, buyer: string | null }
export interface Alert { id: number, text: string }
export interface LogEntry { id: number, round: number, text: string }
/** Anything done to a mug goes with it when mugs are swapped (spec "Swap mugs"). */
export interface Mug { spiked: boolean, watered: boolean }
/** Drink first after a failed toast, last after a good one (spec "Call a toast"). */
export type Order = 'first' | 'last' | null

export interface Seat {
  id: string
  /** The phone holding this seat. Never sent to any phone except in the `joined` message. */
  token: string | null
  /** The DM's saved party member this seat plays, so a new look can be saved back. */
  partyId: string | null
  character: Character
  npc: boolean
  claimed: boolean
  ds: number
  drank: boolean
  skipped: boolean
  distracted: boolean
  lastSave: SaveResult | null
  /** Set when the last drink was a chug (their own or a bought round). */
  lastChug: ChugResult | null
  advantageNext: boolean
  disadvantageNext: boolean
  ignorePenaltyNext: boolean
  mug: Mug
  cheatsThisRound: Record<string, number>
  /** Chug it, once per game (a bought round doesn't use it). */
  chugged: boolean
  /** Call a toast, once per game. */
  toasted: boolean
  order: Order
  boughtThisRound: boolean
  /** Who has bought this seat a round that it hasn't answered yet. */
  offers: string[]
  /** Saves made this game: a phone animates the avatar when it goes up. */
  sips: number
  /** This round's saves, kept down or not, shown at the table. */
  results: boolean[]
  /** The stage everyone else sees while a Deception or Performance lie holds. */
  lie: number | null
  lieSlipped: boolean
  prompt: string | null
  alerts: Alert[]
}

export interface Vote { by: string, drink: DrinkId, votes: Record<string, boolean> }
export interface VoteResult { drink: DrinkId, yes: number, no: number, passed: boolean }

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
  vote: Vote | null
  lastVote: VoteResult | null
  dmAlerts: Alert[]
  /** Everything, for the DM. */
  log: LogEntry[]
  /** What the whole table saw happen, for every phone. */
  feed: LogEntry[]
  result: GameResult | null
  nextId: number
}

export type Actor = { role: 'dm' } | { role: 'player', seat: string }
export type Outcome = { state: DrinkingState, error?: undefined } | { error: string, state?: undefined }

const MAX_SEATS = 20
const MAX_ALERTS = 20
const MAX_LOG = 300
const MAX_FEED = 40

export const inGame = (s: Seat) => s.npc || s.claimed
export const isOut = (s: Seat) => stageFor(s.ds) >= VOMITED
export const passedOut = (s: Seat) => stageFor(s.ds) >= PASSED_OUT
/** Still drinking: in the game and not out. */
export const standing = (s: Seat) => inGame(s) && !isOut(s)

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
    vote: null,
    lastVote: null,
    dmAlerts: [],
    log: [],
    feed: [],
    result: null,
    nextId: 1,
  }
  const add = (list: unknown, npc: boolean) => {
    for (const c of Array.isArray(list) ? list : []) {
      const id = `s${state.nextId++}`
      const character = cleanCharacter(c, id)
      const partyId = !npc && typeof c?.id === 'string' ? c.id.slice(0, 40) : null
      if (character && state.seats.length < MAX_SEATS) state.seats.push(newSeat(id, character, npc, partyId))
    }
  }
  add(raw.characters, false)
  add(raw.npcs, true)
  return state.seats.length ? state : null
}

function newSeat(id: string, character: Character, npc: boolean, partyId: string | null = null): Seat {
  return {
    id, token: null, partyId, character, npc, claimed: false, ds: 0, drank: false, skipped: false, distracted: false,
    lastSave: null, lastChug: null, advantageNext: false, disadvantageNext: false, ignorePenaltyNext: false, mug: { spiked: false, watered: false },
    cheatsThisRound: {}, chugged: false, toasted: false, order: null, boughtThisRound: false, offers: [], sips: 0, results: [],
    lie: null, lieSlipped: false, prompt: null, alerts: [],
  }
}

/** A phone joins as a character from the setup (`seat`) or as someone new. Numbers and look can be corrected. */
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
    // Players may fix an out-of-date number or their look, but the DM's name for the character stays
    const fixed = cleanCharacter({ ...(raw.character as object), name: seat.character.name }, seat.id)
    if (fixed) seat.character = fixed
  }
  seat.claimed = true
  seat.token = token
  // Someone joining mid-round sits this round out
  seat.drank = state.phase === 'round'
  addLog(state, `${seat.character.name} joined.`, true)
  return { state, seat: seat.id }
}

/** Applies one tap from the DM's or a player's phone. Returns the new state, or why it isn't allowed. */
export function applyDrinking(prev: DrinkingState, actor: Actor, action: unknown, dice: Dice): Outcome {
  const state = structuredClone(prev)
  const a = (action && typeof action === 'object' ? action : {}) as Record<string, unknown>
  const done = (error?: string | null): Outcome => {
    if (error) return { error }
    npcsDrink(state, dice)
    endRoundIfDone(state)
    return { state }
  }

  if (actor.role === 'dm') {
    const npc = state.seats.find(s => s.id === a.seat && s.npc)
    switch (a.type) {
      case 'start-round': return done(startRound(state))
      case 'skip': return done(skip(state, a.seat))
      case 'end':
        if (state.phase === 'over') return done('The game is already over.')
        finish(state, [], false, true)
        return done()
      case 'dismiss':
        state.dmAlerts = state.dmAlerts.filter(x => x.id !== a.alert)
        return done()
      case 'close-vote':
        if (!state.vote) return done('There\'s no vote going.')
        closeVote(state)
        return done()
      // The DM answers for NPCs: bought rounds and drink votes
      case 'npc-answer': return done(npc ? answerOffer(state, npc, a, dice) : 'That isn\'t one of your NPCs.')
      case 'npc-vote': return done(npc ? castVote(state, npc, a.yes) : 'That isn\'t one of your NPCs.')
      // The DM cheats for NPCs too (Jordan, 2026-12-21)
      case 'npc-cheat':
        if (!npc) return done('That isn\'t one of your NPCs.')
        if (state.phase === 'over') return done('The game is over.')
        if (passedOut(npc)) return done(`${npc.character.name} has passed out.`)
        return done(cheat(state, npc, a, dice))
      case 'npc-drop-lie':
        if (!npc) return done('That isn\'t one of your NPCs.')
        dropLie(npc)
        return done()
      case 'edit-seat': return done(editSeat(state, a))
    }
    return done('Unknown action.')
  }

  const seat = state.seats.find(s => s.id === actor.seat && s.claimed)
  if (!seat) return done('You\'re not in this game.')
  if (a.type === 'dismiss') {
    if (a.prompt) seat.prompt = null
    else seat.alerts = seat.alerts.filter(x => x.id !== a.alert)
    return done()
  }
  // Passed out: no more actions (spec "Out")
  if (passedOut(seat)) return done('You\'ve passed out.')
  if (state.phase === 'over') return done('The game is over.')
  switch (a.type) {
    case 'drink': return done(drinkTurn(state, seat, a.chug === true, dice))
    case 'answer': return done(answerOffer(state, seat, a, dice))
    case 'buy': return done(buyRound(state, seat, a.targets))
    case 'toast': return done(toast(state, seat, dice))
    case 'call-vote': return done(callVote(state, seat, a.drink))
    case 'vote': return done(castVote(state, seat, a.yes))
    case 'cheat': return done(cheat(state, seat, a, dice))
    case 'drop-lie':
      dropLie(seat)
      return done()
  }
  return done('Unknown action.')
}

function dropLie(seat: Seat) {
  seat.lie = null
  seat.lieSlipped = false
}

function startRound(state: DrinkingState) {
  if (state.phase === 'round') return 'This round isn\'t over yet.'
  if (state.phase === 'over') return 'The game is over.'
  if (state.vote) return 'Finish the drink vote first.'
  const drinkers = state.seats.filter(inGame)
  if (drinkers.filter(s => !isOut(s)).length < 2) return 'You need at least two drinkers.'
  state.round++
  state.phase = 'round'
  state.lastVote = null
  for (const s of drinkers) {
    s.cheatsThisRound = {}
    s.order = null
    s.boughtThisRound = false
    s.offers = []
    s.results = []
    s.distracted = false
    if (!isOut(s)) {
      s.drank = false
      s.skipped = false
    }
  }
  addLog(state, `Round ${state.round}: ${drinkById(state.drink).name}.`, true)
}

/**
 * NPCs roll on their own once every player has drunk or been let off, except a player whose
 * toast went well: they still drink last of all (Jordan, 2026-12-21).
 */
function npcsDrink(state: DrinkingState, dice: Dice) {
  if (state.phase !== 'round') return
  const npcs = state.seats.filter(s => s.npc && standing(s) && !s.drank)
  if (!npcs.length || state.seats.some(s => !s.npc && standing(s) && !s.drank && s.order !== 'last')) return
  for (const s of npcs) drinkOnce(state, s, dice)
}

function skip(state: DrinkingState, seatId: unknown) {
  const seat = state.seats.find(s => s.id === seatId)
  if (state.phase !== 'round') return 'There\'s no round going.'
  if (!seat || !inGame(seat) || (seat.drank && !seat.offers.length)) return 'They can\'t be skipped now.'
  seat.drank = true
  seat.skipped = true
  seat.offers = []
  addLog(state, `${seat.character.name} sits this round out.`, true)
}

/** Who must drink before this seat may (spec "Call a toast"). */
function waitingOn(state: DrinkingState, seat: Seat) {
  const left = state.seats.filter(s => s !== seat && standing(s) && !s.drank)
  if (seat.order !== 'first') {
    const first = left.find(s => s.order === 'first')
    if (first) return `${first.character.name} drinks first (their toast fell flat).`
  }
  if (seat.order === 'last' && left.some(s => s.order !== 'last')) return 'Your toast went well: you drink last.'
  return null
}

function drinkTurn(state: DrinkingState, seat: Seat, chug: boolean, dice: Dice) {
  if (state.phase !== 'round') return 'Wait for the DM to start the round.'
  if (isOut(seat)) return 'You\'re out of the contest.'
  if (seat.drank) return seat.skipped ? 'The DM skipped you this round.' : seat.distracted ? 'You were let off this round.' : 'You\'ve already drunk this round.'
  if (chug && seat.chugged) return 'You can only chug once a game.'
  const wait = waitingOn(state, seat)
  if (wait) return wait
  if (chug) {
    seat.chugged = true
    chugTwo(state, seat, dice, null)
  }
  else drinkOnce(state, seat, dice)
}

/** One Con save against this round's drink, with everything that's waiting on the next save. */
function drinkOnce(state: DrinkingState, seat: Seat, dice: Dice) {
  const base = drinkById(state.drink)
  const d = seat.mug.watered ? weaker(base) : base
  const before = stageFor(seat.ds)
  // Chug it: "ignore any Drunk Score penalties on your next roll", which includes Poisoned's disadvantage
  const ignore = seat.ignorePenaltyNext
  const penalty = ignore ? 0 : STAGES[before]!.penalty
  const disadvantage = (!ignore && before >= POISONED) || seat.disadvantageNext || seat.mug.spiked
  // Immune to poison: no roll, it always stays down. Advantage against poison: every drink save.
  const immune = seat.character.poisonImmune
  const roll = immune ? { rolls: [], natural: 20, edge: 'normal' as const } : rollD20(dice, seat.advantageNext || seat.character.poisonAdvantage, disadvantage)
  seat.advantageNext = false
  seat.disadvantageNext = false
  seat.ignorePenaltyNext = false
  seat.mug = { spiked: false, watered: false }
  seat.lastChug = null
  const bonus = seat.character.con
  const total = roll.natural + bonus + penalty
  // A fumble is a natural 1: it always fails and scores double (Mini-Games page)
  const fumble = !immune && roll.natural === 1
  const passed = immune || (!fumble && total >= d.dc)
  const points = passed ? 0 : d.points * (fumble ? 2 : 1)
  seat.ds += points
  seat.drank = true
  seat.sips++
  seat.results.push(passed)
  seat.lastSave = { round: state.round, drink: d.id, ...roll, bonus, penalty, total, dc: d.dc, passed, fumble, points }
  const after = stageFor(seat.ds)
  const name = seat.character.name
  const rolled = immune ? 'nothing (immune to poison)' : roll.edge === 'normal' ? `${roll.natural}` : `${roll.rolls.join(' and ')} (${roll.edge})`
  addLog(state, `${name} rolled ${rolled}, total ${total} against DC ${d.dc}${d !== base ? ' (watered down)' : ''}: ${passed ? 'kept it down' : `failed${fumble ? ' (fumble)' : ''}, +${points} to ${seat.ds}`}.`)
  addFeed(state, passed ? `${name} drinks and keeps it down.` : `${name} drinks and gags.`)
  if (after > before) reachStage(state, seat, after, dice)
  return passed
}

/**
 * Chug it: two saves at once (spec "Chug it"). Both kept down: no Drunk Score penalties on your
 * next save, and everyone else has disadvantage on theirs. `buyer` bought the round: they get
 * advantage on their next save if either save fails.
 */
function chugTwo(state: DrinkingState, seat: Seat, dice: Dice, buyer: Seat | null) {
  const name = seat.character.name
  addLog(state, `${name} chugs two at once!`, true)
  const first = drinkOnce(state, seat, dice)
  const saves = [seat.lastSave!]
  const second = isOut(seat) ? false : drinkOnce(state, seat, dice)
  if (saves[0] !== seat.lastSave) saves.push(seat.lastSave!)
  seat.lastChug = { round: state.round, saves, keptBoth: first && second, buyer: buyer?.id ?? null }
  if (first && second) {
    seat.ignorePenaltyNext = true
    for (const s of state.seats) if (s !== seat && standing(s)) s.disadvantageNext = true
    addLog(state, `${name} kept both down! Everyone else is shaken: disadvantage on their next save.`, true)
  }
  else if (buyer) {
    buyer.advantageNext = true
    pushAlert(state, buyer.alerts, `${name} couldn't handle the round you bought. Advantage on your next Con save.`)
  }
}

function buyRound(state: DrinkingState, seat: Seat, targets: unknown) {
  if (state.phase !== 'round') return 'You can only buy a round during a round.'
  if (seat.boughtThisRound) return 'You\'ve already bought a round this round.'
  const ids = new Set(Array.isArray(targets) ? targets : [])
  const picked = state.seats.filter(s => ids.has(s.id) && s !== seat && standing(s) && !s.offers.includes(seat.id))
  if (!picked.length) return 'Pick who to buy a round for.'
  seat.boughtThisRound = true
  for (const t of picked) {
    t.offers.push(seat.id)
    if (t.npc) pushAlert(state, state.dmAlerts, `${seat.character.name} bought ${t.character.name} a round. Accept or refuse for them.`)
  }
  addLog(state, `${seat.character.name} buys a round for ${listNames(picked)}!`, true)
}

function answerOffer(state: DrinkingState, seat: Seat, a: Record<string, unknown>, dice: Dice) {
  if (state.phase !== 'round' || !seat.offers.includes(a.from as string)) return 'There\'s no round waiting for you.'
  if (isOut(seat)) return 'You\'re out of the contest.'
  const buyer = state.seats.find(s => s.id === a.from)!
  seat.offers = seat.offers.filter(id => id !== buyer.id)
  if (a.accept !== true) addLog(state, `${seat.character.name} turns down ${buyer.character.name}'s round.`, true)
  else chugTwo(state, seat, dice, buyer)
}

function toast(state: DrinkingState, seat: Seat, dice: Dice) {
  if (state.phase !== 'round') return 'You can only toast during a round.'
  if (isOut(seat)) return 'You\'re out of the contest.'
  if (seat.toasted) return 'You can only toast once a game.'
  if (seat.drank) return 'Toast before you drink.'
  seat.toasted = true
  const natural = dice(20)
  const total = natural + seat.character.performance
  const good = total >= TOAST_DC
  seat.order = good ? 'last' : 'first'
  addLog(state, `${seat.character.name} raises a toast (Performance ${total} against DC ${TOAST_DC}).`)
  addLog(state, good
    ? `${seat.character.name}'s toast wins the room. They drink last.`
    : `${seat.character.name}'s toast falls flat. They drink first.`, true)
}

function callVote(state: DrinkingState, seat: Seat, drink: unknown) {
  if (state.phase !== 'between') return 'Call a vote between rounds.'
  if (state.vote) return 'There\'s already a vote going.'
  const d = DRINKS.find(x => x.id === drink)
  if (!d) return 'Pick a drink.'
  if (d.id === state.drink) return `You're already drinking ${d.name}.`
  state.vote = { by: seat.id, drink: d.id, votes: {} }
  addLog(state, `${seat.character.name} calls a vote to switch to ${d.name}.`, true)
  return castVote(state, seat, true)
}

/** Everyone in the game who hasn't passed out votes, NPCs through the DM (spec "Change the drink"). */
export const voters = (state: DrinkingState) => state.seats.filter(s => inGame(s) && !passedOut(s))

function castVote(state: DrinkingState, seat: Seat, yes: unknown) {
  if (!state.vote) return 'There\'s no vote going.'
  if (!inGame(seat) || passedOut(seat)) return 'You can\'t vote.'
  state.vote.votes[seat.id] = yes === true
  if (voters(state).every(s => s.id in state.vote!.votes)) closeVote(state)
}

function closeVote(state: DrinkingState) {
  const v = state.vote!
  const yes = Object.values(v.votes).filter(Boolean).length
  const no = Object.values(v.votes).length - yes
  // Majority wins; a tie changes nothing
  const passed = yes > no
  const d = drinkById(v.drink)
  if (passed) state.drink = d.id
  state.vote = null
  state.lastVote = { drink: d.id, yes, no, passed }
  addLog(state, `The vote ${passed ? 'passes' : 'fails'}, ${yes} to ${no}. ${passed ? `Next round is ${d.name}.` : `Still ${drinkById(state.drink).name}.`}`, true)
}

function reachStage(state: DrinkingState, seat: Seat, stage: number, dice: Dice) {
  // A lie has to be made again or dropped at each new stage (spec "Cheats")
  if (seat.lie !== null) {
    seat.lie = null
    seat.lieSlipped = true
  }
  if (stage >= VOMITED) {
    seat.offers = []
    addLog(state, `${seat.character.name} ${stage === PASSED_OUT ? 'vomits and passes out' : 'vomits'}. Out!`, true)
  }
  else if (!seat.npc && state.prompts.length) seat.prompt = state.prompts[dice(state.prompts.length) - 1]!
}

function endRoundIfDone(state: DrinkingState) {
  const drinkers = state.seats.filter(inGame)
  // The round waits for everyone to drink and to answer any round bought for them
  if (state.phase !== 'round' || drinkers.some(s => !isOut(s) && (!s.drank || s.offers.length))) return
  const left = drinkers.filter(s => !isOut(s))
  if (left.length === 1) finish(state, [left[0]!.id], false)
  // Everyone still in went out in the same round: they all lose (spec)
  else if (!left.length) finish(state, [], true)
  else state.phase = 'between'
}

function finish(state: DrinkingState, winners: string[], allLost: boolean, ended = false) {
  state.phase = 'over'
  state.vote = null
  state.result = { winners, allLost, ended }
  const names = winners.map(id => state.seats.find(s => s.id === id)?.character.name).join(', ')
  addLog(state, ended ? 'The DM ended the game.' : allLost ? 'Everyone left went down together. They all lose.' : `${names} wins!`, true)
}

function cheat(state: DrinkingState, seat: Seat, a: Record<string, unknown>, dice: Dice) {
  const def = CHEATS.find(c => c.id === a.cheat)
  if (!def) return 'Unknown cheat.'
  if (isOut(seat) && !def.whileOut) return seat.npc ? `${seat.character.name} is out: only social moves now.` : 'You\'re out: only social moves now.'
  if (def.duringRound && state.phase !== 'round') return 'Only during a round.'
  const used = seat.cheatsThisRound[def.id] ?? 0
  if (def.perRound && used >= def.perRound) return `You can only try that ${def.perRound === 1 ? 'once' : `${def.perRound} times`} a round.`
  const target = def.target ? state.seats.find(s => s.id === a.target && s !== seat && standing(s)) : undefined
  if (def.target && !target) return 'Pick someone still drinking.'
  const skill = def.skills.includes(a.skill as Skill) ? a.skill as Skill : def.skills[0]!
  const input = { skill, stage: typeof a.stage === 'number' ? a.stage : undefined }
  const why = def.check?.(input, state, seat, target)
  if (why) return why

  const natural = dice(20)
  const total = natural + seat.character[skill]
  seat.cheatsThisRound[def.id] = used + 1

  // Everyone else at the table checks with their passive score, unless they've passed out
  const watchers = state.seats.filter(s => s !== seat && inGame(s) && !passedOut(s))
  const caught = watchers.filter(w => total < w.character[def.against])
  const works = !def.unseen || !caught.length
  const told = works ? def.effect(seat, input, dice, target) : def.failed!
  const name = seat.character.name
  // An NPC's result goes to the DM, who played the cheat for them
  if (seat.npc) pushAlert(state, state.dmAlerts, `${name}: ${told} (${SKILL_LABELS[skill]}: ${total})`)
  else pushAlert(state, seat.alerts, `${told} (${SKILL_LABELS[skill]}: ${total})`)

  const what = def.caught(target)
  for (const w of caught) {
    if (w.npc) pushAlert(state, state.dmAlerts, `${w.character.name} caught ${name} ${what}.`)
    else pushAlert(state, w.alerts, `You caught ${name} ${what}.`)
  }
  addLog(state, `${name} tried “${def.label}”${target ? ` on ${target.character.name}` : ''} (${SKILL_LABELS[skill]} ${total}). ${caught.length ? `Caught by ${listNames(caught)}.` : 'Nobody noticed.'}`)
  if (works && def.id === 'distract') {
    addLog(state, `A commotion! ${target!.character.name} doesn't have to drink this round.`, true)
  }
}

/** What the DM can set on the next Con save (Jordan, 2026-12-21). */
export type NextSave = 'normal' | 'advantage' | 'disadvantage'
export const DS_MAX = 30

/**
 * The DM corrects a character mid-game: their numbers, Drunk Score and next save. A new Drunk
 * Score just takes effect: no roleplay prompt and no slipped lie, but vomiting still puts them out.
 */
function editSeat(state: DrinkingState, a: Record<string, unknown>) {
  const seat = state.seats.find(s => s.id === a.seat)
  if (!seat) return 'That character isn\'t in this game.'
  if (state.phase === 'over') return 'The game is over.'
  const numbers = (a.numbers && typeof a.numbers === 'object' ? a.numbers : {}) as Record<string, unknown>
  const picked = Object.fromEntries(CHARACTER_FIELDS.map(f => [f.key, numbers[f.key] ?? seat.character[f.key]]))
  seat.character = cleanCharacter({ ...seat.character, ...picked }, seat.id) ?? seat.character
  const wasOut = isOut(seat)
  const before = seat.ds
  const ds = Math.round(Number(a.ds))
  if (Number.isFinite(ds)) seat.ds = Math.min(DS_MAX, Math.max(0, ds))
  if (a.next === 'normal' || a.next === 'advantage' || a.next === 'disadvantage') {
    seat.advantageNext = a.next === 'advantage'
    seat.disadvantageNext = a.next === 'disadvantage'
  }
  const name = seat.character.name
  if (!wasOut && isOut(seat)) {
    seat.offers = []
    addLog(state, `${name} is out!`, true)
  }
  // Brought back mid-round: they sit the rest of this round out
  else if (wasOut && !isOut(seat) && state.phase === 'round') seat.drank = true
  addLog(state, `You changed ${name}${before !== seat.ds ? `: Drunk Score ${before} to ${seat.ds}` : ''}.`)
}

const listNames = (seats: Seat[]) => seats.map(s => s.character.name).join(', ')

function pushAlert(state: DrinkingState, list: Alert[], text: string) {
  list.push({ id: state.nextId++, text })
  if (list.length > MAX_ALERTS) list.shift()
}

/** Adds to the DM's log; `table` also shows it to everyone. */
function addLog(state: DrinkingState, text: string, table = false) {
  const entry = { id: state.nextId++, round: state.round, text }
  state.log.push(entry)
  if (state.log.length > MAX_LOG) state.log.shift()
  if (table) addFeed(state, text, entry.id)
}

function addFeed(state: DrinkingState, text: string, id = state.nextId++) {
  state.feed.push({ id, round: state.round, text })
  if (state.feed.length > MAX_FEED) state.feed.shift()
}
