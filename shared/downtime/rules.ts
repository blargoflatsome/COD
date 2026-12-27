// The Downtime rules: content/c/mechanics/downtimes.md, plus transcribing and crafting from the 2024 rules.
// Tables, who qualifies for what, and the sums. What an action does is in actions.ts,
// and what crafting takes in craft.ts.
import { sheetWord } from '../characters/changes'
import type { Ability, Sheet, SheetSkill } from '../dndbeyond/sheet'
import { craftTools, HERBALISM, POTION_GP, toolKey } from './craft'

export const WEEK = 7
/** Hours of copying that fit in a day, the same as the 2024 rules give a day of scribing scrolls. */
export const HOURS_IN_DAY = 8
export const STRIKES = [
  'You are stopped but it doesn\'t escalate.',
  'The locals are wary of you, shops may know your description.',
  'Guards are actively looking to arrest someone by your description.',
  'You are caught red handed and must deal with the situation.',
  'Your face is on wanted posters all over town.',
]

/** Something a player did wrong, with a message to show them and a matching HTTP status. */
export class DowntimeError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

export const ACTION_GROUPS = [
  { name: 'Training', actions: ['language', 'tool', 'skill', 'armor', 'expertise', 'attribute'] },
  { name: 'Social', actions: ['gather', 'relax', 'scene'] },
  { name: 'Jobs', actions: ['busk', 'job'] },
  { name: 'Crime', actions: ['hustle', 'pickpocket', 'robbery', 'gamble'] },
  { name: 'Pit Fight', actions: ['pit'] },
  { name: 'Transcribing', actions: ['copy', 'scroll'] },
  { name: 'Crafting', actions: ['craft', 'brew', 'magic', 'assist'] },
] as const
export type ActionId = typeof ACTION_GROUPS[number]['actions'][number]

export const ACTIONS: Record<ActionId, { name: string, time: string, about: string }> = {
  language: { name: 'New Language', time: '4 weeks', about: 'Needs 1 trainer or 1 book on the subject.' },
  tool: { name: 'New Tool Proficiency', time: '1 week', about: 'Needs 1 trainer or 1 book on the subject.' },
  skill: { name: 'New Skill Proficiency', time: '2 weeks', about: 'Needs 2 trainers or 3 books on the subject.' },
  armor: { name: 'New Armor/Weapon Proficiency', time: '4 weeks', about: 'Needs 1 trainer.' },
  expertise: { name: 'Expertise', time: '8 weeks', about: 'Needs 2 trainers, or 1 trainer with Expertise.' },
  attribute: { name: 'Raise an Attribute', time: '8 weeks', about: 'Explain to the DM how you train that Attribute. They have to agree first.' },
  gather: { name: 'Gathering Information', time: '1 day or more', about: 'Ask the DM your questions and how you look for answers. More days may help.' },
  relax: { name: 'Relax and Heal', time: '1 day', about: 'All the benefits of a Long Rest, and you remove 1 additional level of Exhaustion.' },
  scene: { name: 'Request a mid-game Scene', time: 'Varies', about: 'Meet with the DM outside of game to talk to an NPC or go after a goal alone. The DM sets the time.' },
  busk: { name: 'Busking/Begging', time: '1 week', about: 'Roll Performance.' },
  job: { name: 'A Day Job', time: '1 week', about: 'Roll a skill or tool you are proficient in that fits the job.' },
  hustle: { name: 'Hustling', time: '1 day', about: 'Roll Performance and Sleight of Hand. Both have to pass, or it\'s a Strike.' },
  pickpocket: { name: 'Pick Pocket', time: '1 day', about: 'Roll Sleight of Hand. Failing is a Strike.' },
  robbery: { name: 'Robbery', time: '1 day', about: 'Tell the DM what you want to steal and where you think it is. If it\'s possible, you roll Stealth and Sleight of Hand, and both have to pass.' },
  gamble: { name: 'Gambling', time: '1 day', about: 'Set your DC, then roll. Win that much money or lose it.' },
  pit: { name: 'Pit Fight', time: '1 week', about: 'Pick a challenge, size it up with Insight, then make 3 attack rolls.' },
  copy: { name: 'Copy a Spell into a Spellbook', time: '2 hours per spell level', about: `Costs 50 gp per spell level. ${HOURS_IN_DAY} hours is a day, and spells can share one.` },
  scroll: { name: 'Scribe a Spell Scroll', time: 'By spell level', about: 'Scribe a spell you have prepared. You need its Material components. Any the spell uses up are gone once the scroll is finished.' },
  craft: { name: 'Craft an Item', time: '1 day per 10 gp of its price', about: 'Use a tool you\'re proficient with. You need the tool, and raw materials for it worth half the item\'s price.' },
  brew: { name: 'Brew a Potion of Healing', time: '1 day', about: `You need a Herbalism Kit, and ${HERBALISM.materials} worth ${POTION_GP} gp for each potion.` },
  magic: { name: 'Craft a Magic Item', time: 'By rarity', about: 'Tell the DM what you want to make. They say if you have the right tool and can find the raw materials. If the item casts spells, you need them prepared every day you work on it.' },
  assist: { name: 'Help Someone Craft', time: '1 day or more', about: 'You need proficiency with the tool they use, and in Arcana for a magic item. Spend the same days they do, and they pick that they have help.' },
}
export const isAction = (v: unknown): v is ActionId => typeof v === 'string' && Object.hasOwn(ACTIONS, v)

/** Actions a player can do several times in one go, and the days each time takes. */
export const REPEATS: Partial<Record<ActionId, number>> = { relax: 1, busk: WEEK, job: WEEK, hustle: 1, pickpocket: 1, gamble: 1, brew: 1 }

/** Days each kind of training takes, and the ways to meet its requirement. */
export const TRAINING = {
  language: { days: 4 * WEEK, how: ['1 trainer', '1 book'] },
  tool: { days: WEEK, how: ['1 trainer', '1 book'] },
  skill: { days: 2 * WEEK, how: ['2 trainers', '3 books'] },
  armor: { days: 4 * WEEK, how: ['1 trainer'] },
  expertise: { days: 8 * WEEK, how: ['2 trainers', '1 trainer with Expertise'] },
  attribute: { days: 8 * WEEK, how: [] },
} as const satisfies Partial<Record<ActionId, { days: number, how: readonly string[] }>>
export type TrainingId = keyof typeof TRAINING
export const isTraining = (a: string): a is TrainingId => Object.hasOwn(TRAINING, a)

/** [DC, gold], lowest first. A roll earns the last row it reaches. */
type Table = readonly (readonly [dc: number, value: number])[]
export const BUSK: Table = [[10, 0.5], [13, 1], [17, 5], [21, 10]]
export const JOB: Table = [[-Infinity, 1], [10, 3], [15, 10], [21, 15]]
export const HUSTLE: Table = [[10, 1], [13, 5], [17, 10], [18, 15]]
export const PICKPOCKET: Table = [[10, 10], [15, 15], [20, 30], [25, 40]]
export const GAMBLE: Table = [[10, 20], [13, 50], [15, 100], [20, 200], [25, 500], [30, 1000]]
export const ROBBERY = [
  [10, 'an item worth 50 gp'], [15, 'an item worth 100 gp'], [20, 'an item worth 200 gp'], [25, 'an item worth 500 gp'], [30, 'a Common Magic Item'],
] as const

/** The best row a roll reaches, or null for a failure. */
export const reached = <T>(table: readonly (readonly [number, T])[], total: number): T | null =>
  table.filter(([dc]) => total >= dc).at(-1)?.[1] ?? null

export const CHALLENGES = {
  basic: { name: 'Basic', dc: '5 + 1d10', base: 5, dice: 1, sides: 10, insight: 10, multiplier: 1 },
  medium: { name: 'Medium', dc: '8 + 2d6', base: 8, dice: 2, sides: 6, insight: 10, multiplier: 2 },
  advanced: { name: 'Advanced', dc: '10 + 4d4', base: 10, dice: 4, sides: 4, insight: 15, multiplier: 3 },
} as const
export type ChallengeId = keyof typeof CHALLENGES
/** Gold for each number of hits, before the challenge's multiplier. None is 1 Exhaustion instead. */
export const pitPayout = (hits: number, challenge: ChallengeId) => [0, 50, 100, 200][hits]! * CHALLENGES[challenge].multiplier

/** Days and gold to scribe a scroll, by spell level (2024 rules, "Scribing Spell Scrolls"). */
export const SCROLLS: readonly { days: number, gp: number }[] = [
  [1, 15], [1, 25], [3, 100], [5, 150], [10, 1000], [25, 1500], [40, 10_000], [50, 12_500], [60, 15_000], [120, 50_000],
].map(([days, gp]) => ({ days: days!, gp: gp! }))

/** Hours and gold per spell level to copy a spell (2024 rules, Wizard, "Expanding and Replacing a Spellbook"). */
export const COPY_FROM = {
  spellbook: { name: 'Another spellbook', hours: 2, gp: 50 },
  scroll: { name: 'A Spell Scroll', hours: 2, gp: 50 },
  own: { name: 'My own spellbook, into a spare', hours: 1, gp: 10 },
} as const
export type CopySource = keyof typeof COPY_FROM

/** Which ability each tool uses (2024 rules). Anything not here is a gaming set, an instrument or unknown. */
const TOOL_ABILITY: Record<string, Ability> = {
  'alchemist\'s supplies': 'intelligence', 'brewer\'s supplies': 'intelligence', 'calligrapher\'s supplies': 'dexterity',
  'carpenter\'s tools': 'strength', 'cartographer\'s tools': 'wisdom', 'cobbler\'s tools': 'dexterity', 'cook\'s utensils': 'wisdom',
  'glassblower\'s tools': 'intelligence', 'jeweler\'s tools': 'intelligence', 'leatherworker\'s tools': 'dexterity',
  'mason\'s tools': 'strength', 'painter\'s supplies': 'wisdom', 'potter\'s tools': 'intelligence', 'smith\'s tools': 'strength',
  'tinker\'s tools': 'dexterity', 'weaver\'s tools': 'dexterity', 'woodcarver\'s tools': 'dexterity',
  'disguise kit': 'charisma', 'forgery kit': 'dexterity', 'herbalism kit': 'intelligence', 'navigator\'s tools': 'wisdom',
  'poisoner\'s kit': 'intelligence', 'thieves\' tools': 'dexterity',
}
const GAMES = /\b(dice|dragonchess|playing cards?|three-dragon ante|gaming set)\b/i
const INSTRUMENTS = /\b(bagpipes|drum|dulcimer|flute|horn|lute|lyre|shawm|viol|birdpipes|glaur|longhorn|songhorn|tantan|thelarr|tocken|wargong|yarting|zulkoon|whistle-stick|musical instrument)\b/i
const toolAbility = (name: string): Ability | null =>
  TOOL_ABILITY[toolKey(name)] ?? (GAMES.test(name) ? 'wisdom' : INSTRUMENTS.test(name) ? 'charisma' : null)

/** Something to roll: a skill, a tool or an attack, with its whole bonus. */
export interface Check { id: string, name: string, bonus: number }

export const skillCheck = (sheet: Sheet, skill: SheetSkill): Check => ({ id: skill, name: sheetWord(skill), bonus: sheet.skills[skill].bonus })
export const proficient = (sheet: Sheet, skill: SheetSkill) => sheet.skills[skill].proficiency >= 1

const toolChecks = (sheet: Sheet): Check[] => (sheet.tools ?? []).flatMap((t) => {
  const ability = toolAbility(t.name)
  return ability ? [{ id: t.name, name: t.name, bonus: sheet.abilities[ability].modifier + sheet.proficiencyBonus * (t.expertise ? 2 : 1) }] : []
})
const skillsOf = (sheet: Sheet, keep: (p: number) => boolean) => (Object.keys(sheet.skills) as SheetSkill[]).filter(s => keep(sheet.skills[s].proficiency))

/** Crimes that take two rolls. Both have to pass. */
export const TWO_ROLLS: Partial<Record<ActionId, [SheetSkill, SheetSkill]>> = { hustle: ['performance', 'sleight-of-hand'], robbery: ['stealth', 'sleight-of-hand'] }

/** What this character rolls: one to pick from, or both of a crime's two. Empty if they don't qualify. */
export function checksFor(action: ActionId, sheet: Sheet): Check[] {
  if (action === 'busk') return [skillCheck(sheet, 'performance')]
  if (action === 'job') return [...skillsOf(sheet, p => p >= 1).map(s => skillCheck(sheet, s)), ...toolChecks(sheet)]
  if (action === 'gamble') return toolChecks(sheet).filter(t => GAMES.test(t.name))
  const crime = action === 'pickpocket' ? ['sleight-of-hand'] as const : TWO_ROLLS[action]
  if (crime) return crime.every(s => proficient(sheet, s)) ? crime.map(s => skillCheck(sheet, s)) : []
  if (action === 'pit') return (sheet.attacks ?? []).map(a => ({ id: a.name, ...a }))
  return []
}

export const ABILITY_NAMES = ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma']
/** What a training can be in, when there's a set list. A language, tool, armor or weapon is typed in. */
export function subjectsFor(action: ActionId, sheet: Sheet): string[] | null {
  if (action === 'skill') return skillsOf(sheet, p => p < 1).map(sheetWord)
  if (action === 'expertise') return [...skillsOf(sheet, p => p === 1).map(sheetWord), ...(sheet.tools ?? []).filter(t => !t.expertise).map(t => t.name)]
  if (action === 'attribute') return ABILITY_NAMES
  return null
}

const wizardLevel = (sheet: Sheet) => sheet.classes.find(c => c.name === 'Wizard')?.level ?? 0
/** The highest spell level a Wizard can prepare, so copy; 0 for anyone else. */
export const copyLevel = (sheet: Sheet) => Math.min(9, Math.ceil(wizardLevel(sheet) / 2))
export const scribable = (sheet: Sheet) => (sheet.spells ?? []).filter(s => s.prepared)

/** Why this character can't take an action, or '' if they can. */
export function whyNot(action: ActionId, sheet: Sheet): string {
  // Sheets saved before Downtimes don't have these
  if ((['job', 'gamble', 'expertise', 'scroll', 'craft', 'brew', 'magic', 'assist'].includes(action) && !sheet.tools) || (action === 'pit' && !sheet.attacks) || (['copy', 'scroll'].includes(action) && !sheet.spells))
    return 'Your sheet needs updating first. Ask your DM to refresh it.'
  if (action === 'hustle' && !checksFor(action, sheet).length) return 'You need proficiency in Performance and Sleight of Hand.'
  if (action === 'pickpocket' && !checksFor(action, sheet).length) return 'You need proficiency in Sleight of Hand.'
  if (action === 'robbery' && !checksFor(action, sheet).length) return 'You need proficiency in Stealth and Sleight of Hand.'
  if (action === 'gamble' && !checksFor(action, sheet).length) return 'You need proficiency with a gaming set, like Dice or playing cards.'
  if (action === 'job' && !checksFor(action, sheet).length) return 'You need a skill or tool you\'re proficient in.'
  if ((action === 'skill' || action === 'expertise') && !subjectsFor(action, sheet)?.length) return 'There\'s nothing left for you to train.'
  if (action === 'copy' && !copyLevel(sheet)) return 'Only a Wizard has a spellbook.'
  if (action === 'scroll') {
    if (!proficient(sheet, 'arcana') && !sheet.tools?.some(t => /^calligrapher.s supplies$/i.test(t.name))) return 'You need proficiency in Arcana or with Calligrapher\'s Supplies.'
    if (!scribable(sheet).length) return 'You need a prepared spell.'
  }
  if (action === 'magic' && !proficient(sheet, 'arcana')) return 'You need proficiency in Arcana.'
  if (action === 'brew' && !craftTools(sheet).includes(HERBALISM)) return 'You need proficiency with a Herbalism Kit.'
  if (['craft', 'magic', 'assist'].includes(action) && !craftTools(sheet).length) return 'You need proficiency with a tool that makes things, like Smith\'s Tools.'
  return ''
}

/** 1, 'hour' → "1 hour" */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
/** 10 → "1 week, 3 days" */
export function timeText(days: number) {
  const [w, d] = [Math.floor(days / WEEK), days % WEEK]
  return [...(w ? [plural(w, 'week')] : []), ...(d || !w ? [plural(d, 'day')] : [])].join(', ')
}
/** What each coin is worth in gold. The rules page has all but platinum, which is from the 2024 rules. */
const COINS = { cp: 0.01, sp: 0.1, ep: 0.5, gp: 1, pp: 10 }
/** Rounded to a copper, since adding parts of a gold drifts. */
export const roundGold = (gp: number) => Math.round(gp * 100) / 100
export const sheetGold = ({ coins }: Sheet) => roundGold((Object.keys(COINS) as (keyof typeof COINS)[]).reduce((gp, c) => gp + coins[c] * COINS[c], 0))
export const DEBT_WARNING = 'If you lose someone will come around to collect this debt, you will gain an enemy.'
/** Whether losing every time would cost more than they have, so they get the warning first. */
export const risksDebt = (stake: number, times: number, gold: number) => stake * times > gold

/** Half a gold is shown as 50 cp, like the rules page. */
export const goldText = (gp: number) => gp > 0 && gp < 1 ? `${Math.round(gp * 100)} cp` : `${gp.toLocaleString('en-US')} gp`
