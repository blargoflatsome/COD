// What a player's downtime action does. Every action is one entry in that character's log, and time
// left, unfinished training and strikes are all counted from the log, so undoing is deleting an entry.
import type { Sheet } from '../dndbeyond/sheet'
import { rollMany, sum, type Dice } from '../tavern/dice'
import { craftTools, HERBALISM, isRarity, itemPlan, magicPlan, OTHER_ITEM, POTION_GP, RARITIES, type CraftPlan } from './craft'
import {
  ACTIONS, BUSK, CHALLENGES, checksFor, COPY_FROM, copyLevel, DEBT_WARNING, DowntimeError, GAMBLE, goldText, HOURS_IN_DAY, HUSTLE, isAction, isTraining, JOB,
  PICKPOCKET, pitPayout, plural, reached, REPEATS, risksDebt, ROBBERY, roundGold, scribable, SCROLLS, sheetGold, skillCheck, subjectsFor, timeText, TRAINING, WEEK, whyNot,
  type ActionId, type ChallengeId, type Check, type CopySource,
} from './rules'

export interface Downtime {
  id: string
  title: string
  place: string
  /** A campaign's slug. */
  campaign: string
  /** What everyone gets to spend. */
  days: number
  /** Losing at gambling is a strike here. */
  gamblingIsCrime: boolean
  open: boolean
  createdAt: string
  players: { token: string, characterId: string }[]
}

export interface Roll { name: string, natural: number, bonus: number, total: number, dc: number | null, byHand: boolean }

/** One time of an action done several times in one go. */
export interface Try { rolls: Roll[], gp: number, strike: boolean }

/** Something that takes more than one sitting: training, a scroll or crafting. Its entries share this. */
export interface Project { id: string, action: ActionId, name: string, need: number }

export interface Entry {
  id: string
  downtimeId: string
  characterId: string
  at: string
  action: ActionId
  /** What they did, like "Pick Pocket" or "Train Elvish". */
  title: string
  /** Time it takes. A request holds its days until the DM answers. */
  days: number
  /** Copying spells: hours, which share days with other copying. */
  hours: number
  /** `waiting` for the DM, `ready` for a robbery's roll, `fight` for a pit fight sized up but not fought. */
  status: 'done' | 'waiting' | 'ready' | 'fight'
  /** The player's words. */
  note: string
  /** The DM's words. */
  answer: string
  refused: boolean
  rolls: Roll[]
  /** Each time, when they did it more than once. `rolls` is empty then. */
  tries?: Try[]
  result: string
  /** Gold won, or lost when it's below 0. */
  gp: number
  /** Crafting: raw materials they already had, like "5 gp of Blacksmith Raw Materials". */
  used?: string
  /** When its gold changed hands, if that was later than `at`: a pit fight pays once it's fought. */
  paidAt?: string
  /** Anything else to change on the character's sheet. */
  gain: string
  /** The place strikes count at. `count` is how many are left, 1 if missing. */
  strike: { place: string, removed: boolean, count?: number } | null
  project: Project | null
  /** `dc` is the DM's secret until `known` or the fight is over. */
  pit: { challenge: ChallengeId, dc: number, known: boolean } | null
}

/** What a player sends. Untrusted. */
export interface ActionInput {
  action?: unknown
  /** The skill, tool, subject, spell or challenge they picked. For crafting, the tool. */
  pick?: unknown
  /** Training: which requirement they meet. */
  how?: unknown
  note?: unknown
  days?: unknown
  /** How many times to do it, for `REPEATS`. Once if missing. */
  times?: unknown
  dc?: unknown
  level?: unknown
  from?: unknown
  /** Crafting: a listed item or `OTHER_ITEM`. */
  item?: unknown
  /** Crafting: the name of a magic item or one that isn't listed. */
  name?: unknown
  /** Crafting: the price of an item that isn't listed, or of the normal item a magic one is made from if they have to buy it. */
  price?: unknown
  rarity?: unknown
  consumable?: unknown
  /** Crafting: someone is helping. */
  helped?: unknown
  /** Crafting: gold worth of raw materials they already have. */
  have?: unknown
  /** What their own d20s showed, or nothing to have the site roll. */
  dice?: unknown
  /** An unfinished project to carry on with. */
  project?: unknown
  /** Gambling: they saw the warning and still want to bet more than they have. */
  debt?: unknown
}

export const NOTE_MAX = 1000
export const PICK_MAX = 60
export const MAX_DAYS = 365
export const PRICE_MAX = 1_000_000

export interface Context { downtime: Downtime, characterId: string, sheet: Sheet, /** This character's whole log. */ log: Entry[], /** What they can spend, from `goldOf`. */ gold: number, id: string, now: string, dice: Dice }

const text = (v: unknown, max: number) => typeof v === 'string' ? v.trim().slice(0, max) : ''
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const fail = (message: string, status?: number): never => { throw new DowntimeError(message, status) }

// ---- Counting from the log ----

/** Days spent in one downtime. */
export function daysUsed(log: Entry[], downtimeId: string) {
  const mine = log.filter(e => e.downtimeId === downtimeId)
  return sum(mine.map(e => e.days)) + Math.ceil(sum(mine.map(e => e.hours)) / HOURS_IN_DAY)
}

/** Days left to spend. Never below 0, even if the DM shortened the downtime after they were used. */
export const daysLeft = (downtime: Downtime, log: Entry[]) => Math.max(0, downtime.days - daysUsed(log, downtime.id))

/** The gold a character can spend: their sheet's coins, plus what Downtime changed since the sheet was last
 * refreshed. Below 0 is a debt. It's off if someone refreshes before putting Downtime's gold on their sheet. */
export const goldOf = (sheet: Sheet, sheetAt: string | null, log: Entry[]) =>
  roundGold(sheetGold(sheet) + sum(log.filter(e => !sheetAt || (e.paidAt ?? e.at) > sheetAt).map(e => e.gp)))

export interface Progress extends Project { done: number, waiting: boolean, finished: boolean }
/** Every project this character has worked on, in any downtime. */
export function projects(log: Entry[]): Progress[] {
  const out = new Map<string, Progress>()
  for (const e of log) {
    if (!e.project) continue
    const p = out.get(e.project.id) ?? { ...e.project, done: 0, waiting: false, finished: false }
    if (e.status === 'waiting') p.waiting = true
    else p.done += e.days
    p.finished = p.done >= p.need
    out.set(p.id, p)
  }
  return [...out.values()]
}

/** Strikes at each place the DM hasn't removed, in any downtime. */
export function strikes(log: Entry[]) {
  const out: { place: string, count: number }[] = []
  for (const { strike } of log) {
    if (!strike || strike.removed) continue
    const at = out.find(s => same(s.place, strike.place))
    const count = strike.count ?? 1
    if (at) at.count += count
    else out.push({ place: strike.place, count })
  }
  return out
}

// ---- Rolling ----

/** Rolls a d20 for each check, or uses the player's own dice. */
function rollAll(checks: { check: Check, dc: number | null }[], own: unknown, dice: Dice): Roll[] {
  const byHand = own !== undefined && own !== null
  if (byHand && !(Array.isArray(own) && own.length === checks.length && own.every(n => Number.isInteger(n) && n >= 1 && n <= 20)))
    fail('Type what each d20 shows, from 1 to 20.')
  return checks.map(({ check, dc }, i) => {
    const natural = byHand ? (own as number[])[i]! : dice(20)
    return { name: check.name, natural, bonus: check.bonus, total: natural + check.bonus, dc, byHand }
  })
}

function pickCheck(action: ActionId, sheet: Sheet, pick: unknown): Check {
  const checks = checksFor(action, sheet)
  return checks.find(c => c.id === pick) ?? (checks.length === 1 && !pick ? checks[0]! : fail('Pick what to roll.'))
}

/** Every roll a crime takes, one or two. The lower one counts, since both have to reach a DC to pass it. */
function rollBoth(action: ActionId, sheet: Sheet, own: unknown, dice: Dice) {
  const checks = checksFor(action, sheet)
  if (!checks.length) fail(whyNot(action, sheet), 409)
  const rolls = rollAll(checks.map(check => ({ check, dc: null })), own, dice)
  return { rolls, total: Math.min(...rolls.map(r => r.total)) }
}

const strikeAt = (d: Downtime, count = 1) => ({ place: d.place, removed: false, count })

// ---- Taking an action ----

/** Checks a player's action against the rules and does it. Gives back the entry to save. */
export function takeAction(input: ActionInput, c: Context): Entry {
  const { downtime, sheet, log } = c
  if (!downtime.open) fail('This downtime is over.', 409)
  const action = isAction(input.action) ? input.action : fail('Pick an action.')
  const left = daysLeft(downtime, log)
  const note = text(input.note, NOTE_MAX)
  const entry: Entry = {
    id: c.id, downtimeId: downtime.id, characterId: c.characterId, at: c.now, action, title: ACTIONS[action].name, days: 0, hours: 0, status: 'done',
    note, answer: '', refused: false, rolls: [], result: '', gp: 0, gain: '', strike: null, project: null, pit: null,
  }
  const spend = (days: number) => {
    if (days > left) fail(left ? `That takes ${timeText(days)}, and you have ${timeText(left)} left.` : 'You have no time left.', 409)
    entry.days = days
  }
  const pay = (gp: number) => {
    // Nothing to pay is fine, even in debt
    if (gp && gp > c.gold) fail(`That costs ${goldText(gp)}, and you ${c.gold < 0 ? `owe ${goldText(-c.gold)}` : `have ${goldText(c.gold)}`}. If that's wrong, ask your DM to refresh your sheet.`, 409)
    entry.gp = 0 - gp
  }
  /** The days a player chose to put in, up to `most`. */
  const chosenDays = (most: number) => {
    const days = Number(input.days)
    if (!Number.isInteger(days) || days < 1) fail('Pick how many days to spend.')
    return Math.min(days, most)
  }
  const roll = (check: Check, dc: number | null = null) => {
    entry.rolls = rollAll([{ check, dc }], input.dice, c.dice)
    return entry.rolls[0]!.total
  }
  const times = REPEATS[action] ? Number(input.times ?? 1) : 1
  if (!Number.isInteger(times) || times < 1) fail('Pick how many times, 1 or more.')
  /** Takes the time for every repeat, before anything is rolled. */
  const spendEach = () => spend(REPEATS[action]! * times)
  /** Rolls these checks each time. `score` gets the lower total, since both of a crime's rolls have to pass. */
  const rollEach = (checks: Check[], dc: number | null, score: (total: number) => Omit<Try, 'rolls'>) => {
    const all = rollAll(Array.from({ length: times }, () => checks.map(check => ({ check, dc }))).flat(), input.dice, c.dice)
    const tries = Array.from({ length: times }, (_, i) => {
      const rolls = all.slice(i * checks.length, (i + 1) * checks.length)
      return { rolls, ...score(Math.min(...rolls.map(r => r.total))) }
    })
    if (times > 1) entry.tries = tries
    else entry.rolls = all
    const strikes = tries.filter(t => t.strike).length
    if (strikes) entry.strike = strikeAt(downtime, strikes)
    entry.gp = sum(tries.map(t => t.gp))
    return { tries, strikes }
  }
  const made = () => entry.gp ? `You made ${goldText(entry.gp)}.` : 'You made nothing.'
  const work = (project: Project, done: number) => {
    entry.project = project
    entry.title = project.name
    spend(chosenDays(project.need - done))
    Object.assign(entry, progress(project, done + entry.days))
  }

  /** Gold typed for crafting, 0 if left empty. */
  const goldTyped = (value: unknown, what: string) => {
    const gp = Number(value || 0)
    if (!Number.isFinite(gp) || gp < 0 || gp > PRICE_MAX) fail(`${what} is 0 to ${goldText(PRICE_MAX)}.`)
    return roundGold(gp)
  }
  /** Raw materials: uses what they have and buys the rest. `more` is anything else to buy. */
  const buyMaterials = (gp: number, materials: string, more = 0) => {
    const have = Math.min(goldTyped(input.have, 'What you already have'), gp)
    pay(roundGold(gp - have + more))
    if (have) entry.used = `${goldText(have)} of ${materials}`
  }
  const askDm = () => Object.assign(entry, { status: 'waiting', result: '', gain: '' })

  if (input.project !== undefined) {
    const p = projects(log).find(p => p.id === input.project && p.action === action) ?? fail('That isn\'t on your list any more.', 404)
    if (p.waiting) fail('Your DM hasn\'t answered yet.', 409)
    if (p.finished) fail('That\'s already finished.', 409)
    work({ id: p.id, action, name: p.name, need: p.need }, p.done)
    return entry
  }

  const reason = whyNot(action, sheet)
  if (reason) fail(reason, 409)

  if (isTraining(action)) {
    const typed = text(input.pick, PICK_MAX) || fail('Say what you want to train.')
    const list = subjectsFor(action, sheet)
    const subject = list ? list.find(s => same(s, typed)) ?? fail('Pick something from the list.') : typed
    const known = action === 'language' ? sheet.languages : action === 'tool' || action === 'armor' ? sheet.proficiencies.map(p => p.name) : []
    if (known.some(k => same(k, subject))) fail(`You already have ${subject}.`, 409)
    const name = action === 'attribute' ? `Raise ${subject}` : action === 'expertise' ? `Expertise in ${subject}` : `Train ${subject}`
    // An attribute can be raised again, so go by the latest; the rest are learned once
    const before = projects(log).findLast(p => p.action === action && same(p.name, name))
    if (before && !(before.finished && action === 'attribute')) fail(before.finished ? `You already finished ${name}.` : `You've already started ${name}. Carry on with it instead.`, 409)
    if (action === 'attribute') {
      if (!note) fail('Tell your DM how you train it.')
    }
    else {
      const how = (TRAINING[action].how as readonly string[]).find(h => h === input.how) ?? fail('Pick who or what is teaching you.')
      if (!note) fail('Say who your trainers are, or which books.')
      entry.note = `${how}: ${note}`
    }
    work({ id: c.id, action, name, need: TRAINING[action].days }, 0)
    if (action === 'attribute') {
      askDm()
    }
    return entry
  }

  switch (action) {
    case 'gather':
      if (!note) fail('Tell your DM what you want to know and how you look for it.')
      spend(chosenDays(MAX_DAYS))
      entry.status = 'waiting'
      break
    case 'scene':
      if (!note) fail('Tell your DM who or what the scene is about.')
      entry.status = 'waiting'
      break
    case 'robbery':
      if (!note) fail('Tell your DM what you want to steal and where it is.')
      spend(1)
      entry.status = 'waiting'
      break
    case 'relax':
      spendEach()
      entry.result = times > 1 ? `All the benefits of ${times} Long Rests, and you remove ${times} additional levels of Exhaustion.` : ACTIONS.relax.about
      entry.gain = `Take ${times > 1 ? `${times} Long Rests` : 'a Long Rest'} and remove ${times} additional Exhaustion`
      break
    case 'busk':
      spendEach()
      rollEach([pickCheck(action, sheet, input.pick)], null, total => ({ gp: reached(BUSK, total) ?? 0, strike: false }))
      entry.result = made()
      break
    case 'job':
      if (!note) fail('Say what the job is.')
      spendEach()
      rollEach([pickCheck(action, sheet, input.pick)], null, total => ({ gp: reached(JOB, total)!, strike: false }))
      entry.result = made()
      break
    case 'hustle':
    case 'pickpocket': {
      spendEach()
      const { strikes } = rollEach(checksFor(action, sheet), null, (total) => {
        const gp = reached(action === 'hustle' ? HUSTLE : PICKPOCKET, total)
        return { gp: gp ?? 0, strike: gp === null }
      })
      if (times === 1) entry.result = strikes ? `You failed. That's a Strike in ${downtime.place}.` : made()
      else entry.result = made() + (strikes ? ` You failed ${strikes} of ${times} times. That's ${plural(strikes, 'Strike')} in ${downtime.place}.` : '')
      break
    }
    case 'gamble': {
      const [dc, gp] = GAMBLE.find(([dc]) => dc === input.dc) ?? fail('Pick your DC.')
      spendEach()
      if (risksDebt(gp, times, c.gold) && input.debt !== true) fail(DEBT_WARNING, 409)
      const { tries, strikes } = rollEach([pickCheck(action, sheet, input.pick)], dc, total => ({ gp: total >= dc ? gp : -gp, strike: total < dc && downtime.gamblingIsCrime }))
      const change = entry.gp ? `${entry.gp > 0 ? 'won' : 'lost'} ${goldText(Math.abs(entry.gp))}` : 'broke even'
      entry.result = times === 1 ? `You ${change}.` : `You won ${tries.filter(t => t.gp > 0).length} of ${times} times. In total you ${change}.`
      const gold = roundGold(c.gold + entry.gp)
      if (gold < 0) entry.result += ` You're ${goldText(-gold)} in debt.`
      if (strikes) entry.result += ` Gambling is a crime here, so that's ${times === 1 ? 'a Strike' : plural(strikes, 'Strike')} in ${downtime.place}.`
      break
    }
    case 'pit': {
      const id = typeof input.pick === 'string' && Object.hasOwn(CHALLENGES, input.pick) ? input.pick as ChallengeId : fail('Pick a challenge.')
      const { name, insight, base, dice, sides } = CHALLENGES[id]
      spend(WEEK)
      const known = roll(skillCheck(sheet, 'insight'), insight) >= insight
      entry.title = `${name} Pit Fight`
      entry.pit = { challenge: id, dc: base + sum(rollMany(dice, sides, c.dice)), known }
      entry.status = 'fight'
      break
    }
    case 'copy':
      copySpell(entry, input, c, left, pay)
      break
    case 'scroll': {
      const spell = scribable(sheet).find(s => s.name === input.pick) ?? fail('Pick a spell.')
      const { days, gp } = SCROLLS[spell.level]!
      work({ id: c.id, action, name: `Scroll of ${spell.name}`, need: days }, 0)
      pay(gp)
      break
    }
    case 'craft':
    case 'magic': {
      const tool = craftTools(sheet).find(t => t.tool === input.pick) ?? fail('Pick a tool.')
      const helped = input.helped === true
      const about = [tool.tool]
      const listed = action === 'craft' ? tool.items.find(i => i.name === input.item) : undefined
      if (action === 'craft' && !listed && input.item !== OTHER_ITEM) fail('Pick what to make.')
      const name = listed?.name ?? (text(input.name, PICK_MAX) || fail('Say what you want to make.'))
      const typed = listed ? 0 : goldTyped(input.price, 'The price')
      let plan: CraftPlan
      if (action === 'magic') {
        const rarity = isRarity(input.rarity) ? input.rarity : fail('Pick how rare it is.')
        about.push(RARITIES[rarity].name)
        if (input.consumable === true) about.push('consumable')
        if (typed) about.push(`made from an item that costs ${goldText(typed)}`)
        plan = magicPlan(rarity, input.consumable === true, helped)
      }
      else {
        const price = listed?.price ?? (typed || fail('Say what it costs to buy.'))
        if (!listed) about.push(`costs ${goldText(price)} to buy`)
        plan = itemPlan(price, helped)
      }
      if (helped) about.push('with help')
      entry.note = [about.join(', '), note].filter(Boolean).join('\n')
      work({ id: c.id, action, name: `Craft ${name}`, need: plan.days }, 0)
      buyMaterials(plan.gp, tool.materials, action === 'magic' ? typed : 0)
      if (!listed) askDm()
      break
    }
    case 'brew': {
      spendEach()
      buyMaterials(POTION_GP * times, HERBALISM.materials)
      const potions = times > 1 ? `${times} Potions of Healing` : 'a Potion of Healing'
      entry.result = `You brewed ${potions}.`
      entry.gain = `Add ${potions}`
      break
    }
    case 'assist':
      if (!note) fail('Say who you help and what they make.')
      spend(chosenDays(MAX_DAYS))
      entry.result = `You helped for ${timeText(entry.days)}.`
      break
  }
  if (times > 1) entry.title += ` × ${times}`
  return entry
}

/** What an entry says about its project, and what to write down once it's finished. */
const progress = ({ action, name, need }: Project, done: number) => done >= need
  ? { result: `${name}: finished!`, gain: action === 'scroll' ? `Add a ${name}` : action === 'attribute' ? name : `Add ${name.replace(/^(Train|Craft) /, '')}` }
  : { result: `${timeText(done)} of ${timeText(need)} done.`, gain: '' }

function copySpell(entry: Entry, input: ActionInput, { sheet, downtime, log, dice }: Context, left: number, pay: (gp: number) => void) {
  const from = typeof input.from === 'string' && Object.hasOwn(COPY_FROM, input.from) ? input.from as CopySource : fail('Pick what you\'re copying from.')
  const own = from === 'own'
  const mine = (sheet.spells ?? []).filter(s => s.spellbook)
  const typed = text(input.pick, PICK_MAX) || fail('Which spell?')
  const book = mine.find(s => same(s.name, typed))
  if (own && !book) fail('Pick a spell from your spellbook.')
  if (!own && book) fail(`${book!.name} is already in your spellbook.`, 409)
  const level = own ? book!.level : Number(input.level)
  if (!own && !(Number.isInteger(level) && level >= 1 && level <= copyLevel(sheet))) fail(`You can only copy spells of a level you can prepare: 1 to ${copyLevel(sheet)}.`)
  const spell = book?.name ?? typed

  entry.title = `Copy ${spell}`
  entry.hours = COPY_FROM[from].hours * level
  if (daysUsed([...log, entry], downtime.id) > downtime.days) fail(`That takes ${plural(entry.hours, 'hour')}, and you have ${left ? timeText(left) : 'no time'} left.`, 409)
  pay(COPY_FROM[from].gp * level)
  entry.result = `${spell} is copied into your ${own ? 'spare' : 'spellbook'}.`
  if (!own) entry.gain = `Add ${spell} to your spellbook`
  if (from === 'scroll') {
    const dc = 10 + level
    entry.rolls = rollAll([{ check: skillCheck(sheet, 'arcana'), dc }], input.dice, dice)
    if (entry.rolls[0]!.total < dc) Object.assign(entry, { result: `You couldn't copy ${spell}.`, gain: '' })
    entry.result += ' The scroll is destroyed.'
  }
}

/** The second half of an action: a pit fight sized up, or a robbery the DM allowed. */
export function finishAction(entry: Entry, input: ActionInput & { back?: unknown }, c: Pick<Context, 'downtime' | 'sheet' | 'dice'>): Entry {
  // The DM can allow a robbery after closing the downtime, so its roll still counts
  if (!c.downtime.open && entry.status !== 'ready') fail('This downtime is over.', 409)
  if (entry.status === 'fight' && entry.pit) {
    const { dc, challenge } = entry.pit
    if (input.back === true) return { ...entry, status: 'done', result: 'You backed out of the fight.' }
    const check = pickCheck('pit', c.sheet, input.pick)
    const attacks = rollAll([check, check, check].map(check => ({ check, dc })), input.dice, c.dice)
    const hits = attacks.filter(r => r.total >= dc).length
    const gp = pitPayout(hits, challenge)
    return {
      ...entry, status: 'done', rolls: [...entry.rolls, ...attacks], gp, gain: hits ? '' : 'Add 1 Exhaustion',
      result: hits ? `${hits} of 3 hit. You made ${goldText(gp)}.` : 'None of your attacks hit. You gain 1 Exhaustion.',
    }
  }
  if (entry.status === 'ready') {
    const { rolls, total } = rollBoth('robbery', c.sheet, input.dice, c.dice)
    const loot = reached(ROBBERY, total)
    return {
      ...entry, status: 'done', rolls, strike: loot ? null : strikeAt(c.downtime), gain: loot ? `Add ${loot}` : '',
      result: loot ? `You got away with ${loot}.` : `You failed. That's a Strike in ${c.downtime.place}.`,
    }
  }
  return fail('That\'s already done.', 409)
}

// ---- The DM's side ----

export interface AnswerInput { answer?: unknown, /** Not allowed, or not happening: the time comes back. */ refuse?: unknown, /** A scene's time. */ days?: unknown }

/** The DM answers a request. `log` is that character's, to check a scene's time fits. */
export function answerRequest(entry: Entry, input: AnswerInput, downtime: Downtime, log: Entry[]): Entry {
  if (entry.status !== 'waiting') fail('That\'s already answered.', 409)
  const answer = text(input.answer, NOTE_MAX * 4)
  if (input.refuse === true) return { ...entry, status: 'done', refused: true, answer, days: 0, project: null, gp: 0, used: '', result: `Your DM said no, so you get the time${entry.gp ? ' and gold' : ''} back.` }
  if (entry.action === 'gather' && !answer) fail('Write what they find out.')
  let { days } = entry
  if (entry.action === 'scene') {
    days = Number(input.days ?? 0)
    if (!Number.isInteger(days) || days < 0) fail('Days is a whole number, 0 or more.')
    const left = daysLeft(downtime, log)
    if (days > left) fail(`They only have ${timeText(left)} left.`, 409)
  }
  return { ...entry, status: entry.action === 'robbery' ? 'ready' : 'done', answer, days, ...(entry.project && progress(entry.project, days)) }
}

/** Everything a downtime changed that the player has to put on their own sheet. */
export function sheetChanges(entries: Entry[]) {
  const gp = sum(entries.map(e => e.gp))
  return [...(gp ? [`${gp > 0 ? 'Add' : 'Take off'} ${goldText(Math.abs(gp))}`] : []), ...entries.flatMap(e => [e.used ? `Take off ${e.used}` : '', e.gain]).filter(Boolean)]
}

/** Why an entry can't be undone yet, or ''. Later days on the same project were counted from it. */
export const undoBlocked = (entry: Entry, log: Entry[]) =>
  entry.project && log.some(e => e.project?.id === entry.project!.id && (e.at > entry.at || (e.at === entry.at && e.id > entry.id))) ? `Undo the later days of "${entry.title}" first.` : ''

/** An entry as its player may see it: a pit fight's DC stays secret until they know it. */
export const forPlayer = (e: Entry): Entry => e.pit && !e.pit.known && e.status === 'fight' ? { ...e, pit: { ...e.pit, dc: 0 } } : e

