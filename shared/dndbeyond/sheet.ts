// Reads a public D&D Beyond character sheet into plain numbers. No imports on purpose, so another
// project (or a Node script) can use this one file by itself.
//
// D&D Beyond has no official API. This is the address its own site uses, and it can change without
// notice. It sends the raw choices rather than finished totals, so the totals are added up here.
// Field meanings were checked against github.com/MrPrimate/ddb-importer (MIT).

const ABILITIES = ['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'] as const
export type Ability = typeof ABILITIES[number]

// Each skill's ability and D&D Beyond's own id for it (used by hand-made changes on a sheet)
const SKILLS = {
  'acrobatics': ['dexterity', 3],
  'animal-handling': ['wisdom', 11],
  'arcana': ['intelligence', 6],
  'athletics': ['strength', 2],
  'deception': ['charisma', 16],
  'history': ['intelligence', 7],
  'insight': ['wisdom', 12],
  'intimidation': ['charisma', 17],
  'investigation': ['intelligence', 8],
  'medicine': ['wisdom', 13],
  'nature': ['intelligence', 9],
  'perception': ['wisdom', 14],
  'performance': ['charisma', 18],
  'persuasion': ['charisma', 19],
  'religion': ['intelligence', 10],
  'sleight-of-hand': ['dexterity', 4],
  'stealth': ['dexterity', 5],
  'survival': ['wisdom', 15],
} as const satisfies Record<string, [Ability, number]>
export type SheetSkill = keyof typeof SKILLS

/** 0 none, 0.5 half (Jack of All Trades), 1 proficient, 2 expertise */
export type Proficiency = 0 | 0.5 | 1 | 2

export interface Sheet {
  id: number
  name: string
  species: string
  level: number
  classes: { name: string, subclass: string | null, level: number }[]
  proficiencyBonus: number
  abilities: Record<Ability, { score: number, modifier: number, save: number, saveProficiency: Proficiency }>
  skills: Record<SheetSkill, { bonus: number, passive: number, proficiency: Proficiency }>
  /** Tools, instruments, weapons and armour, by the name on the sheet. */
  proficiencies: { name: string, expertise: boolean }[]
  languages: string[]
  /** What they always roll with advantage. `when` is the sheet's own words, empty if it always applies. */
  advantages: { on: string, when: string }[]
  /** Damage types and conditions, like `poison` and `poisoned`. */
  immunities: string[]
  coins: { cp: number, sp: number, ep: number, gp: number, pp: number }
  items: { name: string, quantity: number, equipped: boolean, attuned: boolean }[]
}

interface Modifier {
  type: string
  subType: string
  value?: number | null
  fixedValue?: number | null
  statId?: number | null
  restriction?: string | null
  friendlySubtypeName?: string
  componentId?: number
  availableToMulticlass?: boolean | null
}
interface Stat { id: number, value: number | null }
interface Feature { id: number, requiredLevel?: number | null }
interface RawSheet {
  id: number
  name: string
  race?: { fullName?: string } | null
  stats: Stat[]
  bonusStats?: Stat[]
  overrideStats?: Stat[]
  classes: {
    level: number
    isStartingClass?: boolean
    definition: { name: string }
    subclassDefinition?: { name: string, classFeatures?: Feature[] } | null
    classFeatures?: { definition: Feature }[]
  }[]
  background?: { definition?: { grantedFeats?: { name: string }[] | null } | null } | null
  modifiers: Partial<Record<'race' | 'class' | 'background' | 'feat' | 'item' | 'condition', Modifier[]>>
  optionalClassFeatures?: { affectedClassFeatureId?: number | null }[]
  characterValues?: { typeId: number, valueId: string | number | null, value: unknown }[]
  customProficiencies?: { type: number, name: string, proficiencyLevel?: number | null }[]
  inventory?: {
    quantity?: number
    equipped?: boolean
    isAttuned?: boolean
    definition: { name: string, canEquip?: boolean, canAttune?: boolean, isConsumable?: boolean, grantedModifiers?: Modifier[] }
  }[]
  currencies?: Partial<Sheet['coins']> | null
}

/** A sheet that couldn't be read, with a message to show and a matching HTTP status. */
export class SheetError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/** The character's id from a D&D Beyond link (or just the number), or null. */
export function sheetId(link: string): number | null {
  const id = /(?:^|\/characters\/)(\d{1,12})(?=$|[/?#])/.exec(link.trim())?.[1]
  return id ? Number(id) : null
}

/** Fetches a public character sheet. Server side only: D&D Beyond blocks other sites' browsers. */
export async function fetchSheet(id: number): Promise<Sheet> {
  let status: number
  let body: { data?: unknown } | null
  try {
    const res = await fetch(`https://character-service.dndbeyond.com/character/v5/character/${id}`, { signal: AbortSignal.timeout(8000) })
    status = res.status
    body = await res.json().catch(() => null)
  }
  catch {
    throw new SheetError('D&D Beyond didn\'t answer. Try again.', 502)
  }
  if (status === 403) throw new SheetError('D&D Beyond won\'t share that sheet. Set its Character Privacy to Public and try again.', 403)
  if (status === 404) throw new SheetError('D&D Beyond has no character at that link.', 404)
  if (status !== 200) throw new SheetError(`D&D Beyond answered with an error (${status}). Try again later.`, 502)
  return readSheet(body?.data)
}

// Ids of the changes a player makes by hand on a sheet. Each skill or save has a run of these.
const HAND = { skill: { override: 23, bonuses: [24, 25], proficiency: 26, ability: 27 }, save: { override: 38, bonuses: [39, 40], proficiency: 41 } }
const HAND_PROFICIENCY: Record<number, Proficiency> = { 1: 0, 2: 0.5, 3: 1, 4: 2 }

// Ability increases whose fine print is about when they were picked, not when they apply
const SCORE_NOTES = /^(?:\+\d to (?:score maximum|maximum score)|(?:your maximum is now|maximum of) \d+.*|can't be an ability score you already increased.*|that you do not have saving throw proficiency in\.?|if not already higher)$/i
const SCORE_CAP = /^(?:your maximum is now|maximum of) (\d+)/i

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0)
const unique = (words: string[]) => [...new Set(words)].sort((a, b) => a.localeCompare(b))

/** Adds up a sheet from D&D Beyond's raw data. */
export function readSheet(input: unknown): Sheet {
  const raw = input as RawSheet | null
  if (!raw?.name || !Array.isArray(raw.stats) || !Array.isArray(raw.classes) || !raw.modifiers)
    throw new SheetError('D&D Beyond has changed its sheets, so the importer needs fixing.', 502)

  const mods = activeModifiers(raw)
  const always = mods.filter(m => !m.restriction)
  const has = (type: string, ...subTypes: string[]) => always.some(m => m.type === type && subTypes.includes(m.subType))
  const level = sum(raw.classes.map(c => c.level))

  const modifierOf = (score: number) => Math.floor((score - 10) / 2)
  const scores = ABILITIES.map((a, i) => abilityScore(raw, mods, a, i + 1))
  // Some bonuses are an ability modifier instead of a number, like Aura of Protection
  const worth = (m: Modifier) => m.value ?? m.fixedValue ?? (m.statId ? Math.max(1, modifierOf(scores[m.statId - 1] ?? 10)) : 0)
  const bonus = (...subTypes: string[]) => sum(always.filter(m => m.type === 'bonus' && subTypes.includes(m.subType)).map(worth))

  const proficiencyBonus = Math.ceil(level / 4) + 1 + bonus('proficiency-bonus')

  const byHand = (typeId: number, valueId: number) => {
    const v = raw.characterValues?.find(c => c.typeId === typeId && Number(c.valueId) === valueId)?.value
    return v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v)
  }
  const handBonus = (typeIds: number[], valueId: number) => sum(typeIds.map(t => byHand(t, valueId) ?? 0))
  const handProficiency = (typeId: number, valueId: number) => HAND_PROFICIENCY[byHand(typeId, valueId) ?? 0]

  const abilities = Object.fromEntries(ABILITIES.map((a, i) => {
    const score = scores[i]!
    const modifier = modifierOf(score)
    const saveProficiency = handProficiency(HAND.save.proficiency, i + 1) ?? (has('proficiency', `${a}-saving-throws`, 'saving-throws') ? 1 : 0)
    const save = byHand(HAND.save.override, i + 1)
      ?? modifier + Math.floor(saveProficiency * proficiencyBonus) + bonus('saving-throws', `${a}-saving-throws`) + handBonus(HAND.save.bonuses, i + 1)
    return [a, { score, modifier, save, saveProficiency }]
  })) as Sheet['abilities']

  const skills = Object.fromEntries(Object.entries(SKILLS).map(([skill, [usual, id]]) => {
    const ability = ABILITIES[(byHand(HAND.skill.ability, id) ?? 0) - 1] ?? usual
    const checks = ['ability-checks', `${ability}-ability-checks`]
    const roundsUp = has('half-proficiency-round-up', ...checks)
    const proficiency = handProficiency(HAND.skill.proficiency, id)
      ?? (has('expertise', skill) ? 2 : has('proficiency', skill) ? 1 : roundsUp || has('half-proficiency', skill, ...checks) ? 0.5 : 0)
    const fromProficiency = (roundsUp ? Math.ceil : Math.floor)(proficiency * proficiencyBonus)
    const total = byHand(HAND.skill.override, id)
      ?? abilities[ability].modifier + fromProficiency + bonus(skill, ...checks) + handBonus(HAND.skill.bonuses, id)
    const swing = (has('advantage', skill, ...checks) ? 5 : 0) - (has('disadvantage', skill, ...checks) ? 5 : 0)
    return [skill, { bonus: total, passive: 10 + total + swing + bonus(`passive-${skill}`), proficiency }]
  })) as Sheet['skills']

  const custom = raw.customProficiencies ?? [] // type 1 is a skill, 2 a tool, 3 a language
  const isChosen = (name: string) => name !== '' && !/^choose an? /i.test(name)
  const named = (type: string) => mods
    .filter(m => m.type === type && !(m.subType in SKILLS) && !/(?:saving-throws|ability-checks)$/.test(m.subType))
    .map(m => m.friendlySubtypeName ?? m.subType)
    .filter(isChosen)
  const expert = new Set([...named('expertise'), ...custom.filter(p => p.type === 2 && p.proficiencyLevel === 4).map(p => p.name)])

  return {
    id: raw.id,
    name: raw.name,
    species: raw.race?.fullName ?? '',
    level,
    classes: raw.classes.map(c => ({ name: c.definition.name, subclass: c.subclassDefinition?.name ?? null, level: c.level })),
    proficiencyBonus,
    abilities,
    skills,
    proficiencies: unique([...named('proficiency'), ...expert, ...custom.filter(p => p.type === 2).map(p => p.name)])
      .map(name => ({ name, expertise: expert.has(name) })),
    languages: unique([...named('language'), ...custom.filter(p => p.type === 3).map(p => p.name)]),
    advantages: mods.filter(m => m.type === 'advantage').map(m => ({ on: m.subType, when: m.restriction ?? '' })),
    immunities: unique(always.filter(m => m.type === 'immunity').map(m => m.subType)),
    coins: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0, ...raw.currencies },
    items: (raw.inventory ?? []).map(i => ({ name: i.definition.name, quantity: i.quantity ?? 1, equipped: !!i.equipped, attuned: !!i.isAttuned })),
  }
}

/** Every modifier that counts right now: the sheet also lists ones from higher levels and unworn items. */
function activeModifiers(raw: RawSheet): Modifier[] {
  const features = new Map<number, { reached: boolean, starting: boolean }>()
  for (const c of raw.classes) {
    for (const f of [...(c.classFeatures ?? []).map(f => f.definition), ...(c.subclassDefinition?.classFeatures ?? [])])
      features.set(f.id, { reached: (f.requiredLevel ?? 0) <= c.level, starting: c.isStartingClass !== false })
  }
  const replaced = new Set((raw.optionalClassFeatures ?? []).map(f => f.affectedClassFeatureId))
  const fromClass = (raw.modifiers.class ?? []).filter((m) => {
    const feature = features.get(m.componentId ?? -1)
    // No match means it came from an option inside a feature, which is only listed once picked
    if (!feature) return true
    return feature.reached && !replaced.has(m.componentId) && (feature.starting || m.availableToMulticlass !== false)
  })
  const fromItems = (raw.inventory ?? []).filter(({ definition: d, equipped, isAttuned }) =>
    d.canAttune ? isAttuned && (equipped || !d.canEquip) : equipped || (!d.canEquip && !d.isConsumable),
  ).flatMap(i => i.definition.grantedModifiers ?? [])
  // A 2024 background gives the ability increases, so an older species' ones don't count
  const backgroundScores = raw.background?.definition?.grantedFeats?.some(f => f.name.includes('Ability Score'))
  const fromSpecies = (raw.modifiers.race ?? []).filter(m => !backgroundScores || !m.subType.endsWith('-score'))
  return [...fromSpecies, ...fromClass, ...(raw.modifiers.background ?? []), ...(raw.modifiers.feat ?? []), ...(raw.modifiers.condition ?? []), ...fromItems]
}

function abilityScore(raw: RawSheet, mods: Modifier[], ability: Ability, id: number) {
  const stat = (list?: Stat[]) => list?.find(s => s.id === id)?.value ?? 0
  const override = stat(raw.overrideStats)
  if (override) return override
  const mine = mods.filter(m => m.subType === `${ability}-score` && (!m.restriction || SCORE_NOTES.test(m.restriction)))
  const values = (type: string) => mine.filter(m => m.type === type).map(m => m.value ?? m.fixedValue ?? 0)
  const raisedCap = sum(mods
    .filter(m => m.type === 'bonus' && m.subType === 'ability-score-maximum' && m.statId === id)
    .map(m => m.value ?? 0)
    .map(v => v > 20 ? v - 20 : v)) // written as either +2 or 22
  const cap = Math.max(20 + raisedCap, ...mine.map(m => Number(SCORE_CAP.exec(m.restriction ?? '')?.[1] ?? 0)))
  const score = Math.min(cap, stat(raw.stats) + sum(values('bonus'))) + stat(raw.bonusStats)
  // "Your Strength is 21" items do nothing if it's already higher
  return Math.max(score, ...values('set'))
}
