// What a player's downtime action does. Every action is one entry in that character's log, and time
// left, unfinished training and strikes are all counted from the log, so undoing is deleting an entry.
import type { Sheet } from '../dndbeyond/sheet'
import { rollMany, sum, type Dice } from '../tavern/dice'
import {
  ACTIONS, BUSK, CHALLENGES, checksFor, COPY_FROM, copyLevel, DowntimeError, GAMBLE, goldText, HOURS_IN_DAY, HUSTLE, isAction, isTraining, JOB,
  PICKPOCKET, pitPayout, reached, ROBBERY, scribable, SCROLLS, skillCheck, subjectsFor, timeText, TRAINING, WEEK, whyNot,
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

/** Something that takes more than one sitting: training or a scroll. Its entries share this. */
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
  result: string
  /** Gold won, or lost when it's below 0. */
  gp: number
  /** Anything else to change on the character's sheet. */
  gain: string
  /** The place a strike counts at. */
  strike: { place: string, removed: boolean } | null
  project: Project | null
  /** `dc` is the DM's secret until `known` or the fight is over. */
  pit: { challenge: ChallengeId, dc: number, known: boolean } | null
}

/** What a player sends. Untrusted. */
export interface ActionInput {
  action?: unknown
  /** The skill, tool, subject, spell or challenge they picked. */
  pick?: unknown
  /** Training: which requirement they meet. */
  how?: unknown
  note?: unknown
  days?: unknown
  dc?: unknown
  level?: unknown
  from?: unknown
  /** What their own d20s showed, or nothing to have the site roll. */
  dice?: unknown
  /** An unfinished project to carry on with. */
  project?: unknown
}

export const NOTE_MAX = 1000
export const PICK_MAX = 60
export const MAX_DAYS = 365

export interface Context { downtime: Downtime, characterId: string, sheet: Sheet, /** This character's whole log. */ log: Entry[], id: string, now: string, dice: Dice }

const text = (v: unknown, max: number) => typeof v === 'string' ? v.trim().slice(0, max) : ''
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const fail = (message: string, status?: number): never => { throw new DowntimeError(message, status) }

// ---- Counting from the log ----

/** Days spent in one downtime. */
export function daysUsed(log: Entry[], downtimeId: string) {
  const mine = log.filter(e => e.downtimeId === downtimeId)
  return sum(mine.map(e => e.days)) + Math.ceil(sum(mine.map(e => e.hours)) / HOURS_IN_DAY)
}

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
    if (at) at.count++
    else out.push({ place: strike.place, count: 1 })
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

const strikeAt = (d: Downtime) => ({ place: d.place, removed: false })

// ---- Taking an action ----

/** Checks a player's action against the rules and does it. Gives back the entry to save. */
export function takeAction(input: ActionInput, c: Context): Entry {
  const { downtime, sheet, log } = c
  if (!downtime.open) fail('This downtime is over.', 409)
  const action = isAction(input.action) ? input.action : fail('Pick an action.')
  const left = downtime.days - daysUsed(log, downtime.id)
  const note = text(input.note, NOTE_MAX)
  const entry: Entry = {
    id: c.id, downtimeId: downtime.id, characterId: c.characterId, at: c.now, action, title: ACTIONS[action].name, days: 0, hours: 0, status: 'done',
    note, answer: '', refused: false, rolls: [], result: '', gp: 0, gain: '', strike: null, project: null, pit: null,
  }
  const spend = (days: number) => {
    if (days > left) fail(left ? `That takes ${timeText(days)}, and you have ${timeText(left)} left.` : 'You have no time left.', 409)
    entry.days = days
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
  const work = (project: Project, done: number) => {
    entry.project = project
    entry.title = project.name
    spend(chosenDays(project.need - done))
    Object.assign(entry, progress(project, done + entry.days))
  }

  if (input.project !== undefined) {
    const p = projects(log).find(p => p.id === input.project && p.action === action) ?? fail('That training isn\'t on your list any more.', 404)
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
    const before = projects(log).find(p => p.action === action && same(p.name, name))
    // An attribute can be raised again; the rest are learned once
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
      Object.assign(entry, { status: 'waiting', result: '', gain: '' })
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
      spend(1)
      entry.result = ACTIONS.relax.about
      entry.gain = 'Take a Long Rest and remove 1 additional Exhaustion'
      break
    case 'busk': {
      spend(WEEK)
      const gp = reached(BUSK, roll(pickCheck(action, sheet, input.pick)))
      earn(entry, gp ?? 0)
      break
    }
    case 'job':
      if (!note) fail('Say what the job is.')
      spend(WEEK)
      earn(entry, reached(JOB, roll(pickCheck(action, sheet, input.pick)))!)
      break
    case 'hustle':
    case 'pickpocket': {
      spend(1)
      const { rolls, total } = rollBoth(action, sheet, input.dice, c.dice)
      entry.rolls = rolls
      const gp = reached(action === 'hustle' ? HUSTLE : PICKPOCKET, total)
      if (gp === null) {
        entry.strike = strikeAt(downtime)
        entry.result = `You failed. That's a Strike in ${downtime.place}.`
      }
      else earn(entry, gp)
      break
    }
    case 'gamble': {
      const [dc, gp] = GAMBLE.find(([dc]) => dc === input.dc) ?? fail('Pick your DC.')
      spend(1)
      const won = roll(pickCheck(action, sheet, input.pick), dc) >= dc
      entry.gp = won ? gp : -gp
      entry.result = `You ${won ? 'won' : 'lost'} ${goldText(gp)}.`
      if (!won && downtime.gamblingIsCrime) {
        entry.strike = strikeAt(downtime)
        entry.result += ` Gambling is a crime here, so that's a Strike in ${downtime.place}.`
      }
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
      copySpell(entry, input, c, left)
      break
    case 'scroll': {
      const spell = scribable(sheet).find(s => s.name === input.pick) ?? fail('Pick a spell.')
      const { days, gp } = SCROLLS[spell.level]!
      work({ id: c.id, action, name: `Scroll of ${spell.name}`, need: days }, 0)
      entry.gp = -gp
      break
    }
  }
  return entry
}

function earn(entry: Entry, gp: number) {
  entry.gp = gp
  entry.result = gp ? `You made ${goldText(gp)}.` : 'You made nothing.'
}

/** What an entry says about its project, and what to write down once it's finished. */
const progress = ({ action, name, need }: Project, done: number) => done >= need
  ? { result: `${name}: finished!`, gain: action === 'scroll' ? `Add a ${name}` : action === 'attribute' ? name : `Add ${name.replace(/^Train /, '')}` }
  : { result: `${timeText(done)} of ${timeText(need)} done.`, gain: '' }

function copySpell(entry: Entry, input: ActionInput, { sheet, downtime, log, dice }: Context, left: number) {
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
  if (daysUsed([...log, entry], downtime.id) > downtime.days) fail(`That takes ${entry.hours} hours, and you have ${left ? timeText(left) : 'no time'} left.`, 409)
  entry.gp = -COPY_FROM[from].gp * level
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
  if (!c.downtime.open) fail('This downtime is over.', 409)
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
  if (input.refuse === true) return { ...entry, status: 'done', refused: true, answer, days: 0, project: null, result: 'Your DM said no, so you get the time back.' }
  if (entry.action === 'gather' && !answer) fail('Write what they find out.')
  let { days } = entry
  if (entry.action === 'scene') {
    days = Number(input.days ?? 0)
    if (!Number.isInteger(days) || days < 0) fail('Days is a whole number, 0 or more.')
    const left = downtime.days - daysUsed(log, downtime.id)
    if (days > left) fail(`They only have ${timeText(left)} left.`, 409)
  }
  return { ...entry, status: entry.action === 'robbery' ? 'ready' : 'done', answer, days, ...(entry.project && progress(entry.project, days)) }
}

/** Everything a downtime changed that the player has to put on their own sheet. */
export function sheetChanges(entries: Entry[]) {
  const gp = sum(entries.map(e => e.gp))
  return [...(gp ? [`${gp > 0 ? 'Add' : 'Take off'} ${goldText(Math.abs(gp))}`] : []), ...entries.map(e => e.gain).filter(Boolean)]
}

/** Why an entry can't be undone yet, or ''. Later days on the same project were counted from it. */
export const undoBlocked = (entry: Entry, log: Entry[]) =>
  entry.project && log.some(e => e.project?.id === entry.project!.id && (e.at > entry.at || (e.at === entry.at && e.id > entry.id))) ? `Undo the later days of "${entry.title}" first.` : ''

/** An entry as its player may see it: a pit fight's DC stays secret until they know it. */
export const forPlayer = (e: Entry): Entry => e.pit && !e.pit.known && e.status === 'fight' ? { ...e, pit: { ...e.pit, dc: 0 } } : e

