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

// Tools by D&D Beyond's id: the 2014 list, then the 2024 one. Only needed for a proficiency a player
// ticked by hand, which comes with no name.
const TOOL_IDS: Record<number, string> = Object.fromEntries([
  [102, 'Alchemist\'s Supplies,Brewer\'s Supplies,Calligrapher\'s Supplies,Carpenter\'s Tools,Cartographer\'s Tools,Cobbler\'s Tools,Cook\'s Utensils,Glassblower\'s Tools,Jeweler\'s Tools,Leatherworker\'s Tools,Mason\'s Tools,Painter\'s Supplies,Potter\'s Tools,Smith\'s Tools,Tinker\'s Tools,Weaver\'s Tools,Woodcarver\'s Tools,Disguise Kit,Forgery Kit,Dice Set,Playing Card Set,Herbalism Kit,Navigator\'s Tools,Poisoner\'s Kit,Thieves\' Tools,Bagpipes,Drum,Dulcimer,Flute,Lute,Horn,Pan Flute,Shawm,Lyre,Viol'] as const,
  [189, 'Three-Dragon Ante Set,Dragonchess Set'] as const,
].flatMap(([first, names]) => names.split(',').map((name, i) => [first + i, name] as const)).concat([
  [397, 'Alchemist\'s Supplies'], [402, 'Brewer\'s Supplies'], [404, 'Calligrapher\'s Supplies'], [409, 'Carpenter\'s Tools'],
  [413, 'Cartographer\'s Tools'], [416, 'Cobbler\'s Tools'], [419, 'Cook\'s Utensils'], [421, 'Glassblower\'s Tools'], [423, 'Jeweler\'s Tools'],
  [425, 'Leatherworker\'s Tools'], [428, 'Mason\'s Tools'], [432, 'Painter\'s Supplies'], [436, 'Potter\'s Tools'], [438, 'Smith\'s Tools'],
  [441, 'Tinker\'s Tools'], [443, 'Weaver\'s Tools'], [445, 'Woodcarver\'s Tools'], [449, 'Dice'], [453, 'Dragonchess'], [455, 'Playing Cards'],
  [458, 'Three-Dragon Ante'], [460, 'Herbalism Kit'], [463, 'Bagpipes'], [464, 'Drum'], [467, 'Dulcimer'], [470, 'Flute'], [473, 'Horn'],
  [475, 'Lute'], [478, 'Lyre'], [481, 'Pan Flute'], [483, 'Shawm'], [485, 'Viol'], [488, 'Navigator\'s Tools'], [492, 'Poisoner\'s Kit'],
  [495, 'Thieves\' Tools'], [542, 'Disguise Kit'], [543, 'Forgery Kit'],
]))
const TOOL_TYPE = 2103445194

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
  /** The tools and instruments in `proficiencies`. Missing on sheets saved before this was read. */
  tools?: { name: string, expertise: boolean }[]
  /** To-hit bonuses: every weapon carried, unarmed, and spells with an attack roll. Missing on older saves. */
  attacks?: { name: string, bonus: number }[]
  /** Spells they know. `spellbook` ones are in a Wizard's book. Missing on older saves. */
  spells?: { name: string, level: number, prepared: boolean, spellbook: boolean }[]
  languages: string[]
  /** What they always roll with advantage. `when` is the sheet's own words, empty if it always applies. */
  advantages: { on: string, when: string }[]
  /** Damage types and conditions, like `poison` and `poisoned`. */
  immunities: string[]
  /** Damage types they take half of, like `fire`. `when` is as in `advantages`. Missing on older saves. */
  resistances?: { to: string, when: string }[]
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
  entityTypeId?: number | null
  componentId?: number
  availableToMulticlass?: boolean | null
}
interface Stat { id: number, value: number | null }
interface Feature { id: number, requiredLevel?: number | null }
interface RawSpell {
  definition?: { name: string, level: number, requiresAttackRoll?: boolean, attackType?: number | null } | null
  prepared?: boolean
  alwaysPrepared?: boolean
  spellCastingAbilityId?: number | null
}
interface RawSheet {
  id: number
  name: string
  race?: { fullName?: string } | null
  stats: Stat[]
  bonusStats?: Stat[]
  overrideStats?: Stat[]
  classes: {
    id?: number
    level: number
    isStartingClass?: boolean
    definition: { name: string, spellCastingAbilityId?: number | null }
    subclassDefinition?: { name: string, spellCastingAbilityId?: number | null, classFeatures?: Feature[] } | null
    classFeatures?: { definition: Feature }[]
  }[]
  background?: { definition?: { grantedFeats?: { name: string }[] | null } | null } | null
  modifiers: Partial<Record<'race' | 'class' | 'background' | 'feat' | 'item' | 'condition', Modifier[]>>
  optionalClassFeatures?: { affectedClassFeatureId?: number | null }[]
  characterValues?: { typeId: number, valueId: string | number | null, value: unknown }[]
  /** Defenses a player added by hand. Type 2 is damage. */
  customDefenseAdjustments?: { type: number, adjustmentId: number }[] | null
  customProficiencies?: { type: number, name: string, proficiencyLevel?: number | null }[]
  classSpells?: { characterClassId: number, spells?: RawSpell[] | null }[] | null
  spells?: Partial<Record<'race' | 'class' | 'background' | 'feat' | 'item', RawSpell[] | null>> | null
  inventory?: {
    id?: number
    quantity?: number
    equipped?: boolean
    isAttuned?: boolean
    definition: {
      name: string
      /** The plain weapon, when `name` is a special one. */
      type?: string | null
      /** 1 melee, 2 ranged. Only weapons have it. */
      attackType?: number | null
      /** 1 simple, 2 martial */
      categoryId?: number | null
      properties?: { name: string }[] | null
      isMonkWeapon?: boolean
      canEquip?: boolean
      canAttune?: boolean
      isConsumable?: boolean
      grantedModifiers?: Modifier[]
    }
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
const HAND_WEAPON = { bonus: 12, override: 13, proficient: 17 }
const HAND_TOOL = 34
const HAND = { skill: { override: 23, bonuses: [24, 25], proficiency: 26, ability: 27 }, save: { override: 38, bonuses: [39, 40], proficiency: 41 } }
const HAND_PROFICIENCY: Record<number, Proficiency> = { 1: 0, 2: 0.5, 3: 1, 4: 2 }

// Ability increases whose fine print is about when they were picked, not when they apply
const SCORE_NOTES = /^(?:\+\d to (?:score maximum|maximum score)|(?:your maximum is now|maximum of) \d+.*|can't be an ability score you already increased.*|that you do not have saving throw proficiency in\.?|if not already higher)$/i
const SCORE_CAP = /^(?:your maximum is now|maximum of) (\d+)/i

// D&D Beyond's ids for a resistance or immunity added by hand, which comes with no name. The plain
// damage types only: the rest are one-off wordings from old monsters and items.
const DAMAGE = ['bludgeoning', 'piercing', 'slashing', 'lightning', 'thunder', 'poison', 'cold', 'radiant', 'fire', 'necrotic', 'acid', 'psychic']
const HAND_RESISTANCE: Record<number, string> = { ...Object.fromEntries(DAMAGE.map((d, i) => [1 + i, d])), 47: 'force', 53: 'all' }
const HAND_IMMUNITY: Record<number, string> = { ...Object.fromEntries(DAMAGE.map((d, i) => [17 + i, d])), 48: 'force' }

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
  const handTools = (raw.characterValues ?? []).filter(c => c.typeId === HAND_TOOL)
    .map(c => ({ name: TOOL_IDS[Number(c.valueId)], level: HAND_PROFICIENCY[Number(c.value)] ?? 0 }))
    .filter((t): t is { name: string, level: Proficiency } => !!t.name && t.level >= 1)
  const expert = new Set([
    ...named('expertise'),
    ...custom.filter(p => p.type === 2 && p.proficiencyLevel === 4).map(p => p.name),
    ...handTools.filter(t => t.level === 2).map(t => t.name),
  ])
  const allTools = [...custom.filter(p => p.type === 2).map(p => p.name), ...handTools.map(t => t.name)]
  const toolMods = mods.filter(m => m.type === 'proficiency' && m.entityTypeId === TOOL_TYPE).map(m => m.friendlySubtypeName ?? m.subType)
  const withExpertise = (names: string[]) => unique(names).map(name => ({ name, expertise: expert.has(name) }))

  const handDefenses = (ids: Record<number, string>) => (raw.customDefenseAdjustments ?? [])
    .filter(d => d.type === 2)
    .map(d => ids[d.adjustmentId])
    .filter(d => d !== undefined)
  // The same resistance often comes from two places, like a species and an item
  const resistances = new Map([
    ...mods.filter(m => m.type === 'resistance').map(m => ({ to: m.subType, when: m.restriction ?? '' })),
    ...handDefenses(HAND_RESISTANCE).map(to => ({ to, when: '' })),
  ].map(r => [`${r.to}|${r.when}`, r]))

  const modifiers = ABILITIES.map(a => abilities[a].modifier)
  const spells = knownSpells(raw)
  const [str, dex] = modifiers as [number, number]
  const monk = raw.classes.some(c => c.definition.name === 'Monk')

  const weaponAttacks = (raw.inventory ?? []).filter(i => i.definition.attackType).map((i) => {
    const d = i.definition
    const ranged = d.attackType === 2
    const best = d.properties?.some(p => p.name === 'Finesse') || (monk && d.isMonkWeapon)
    const type = (d.type ?? d.name).toLowerCase().replace(/[^a-z]+/g, '-')
    const proficient = byHand(HAND_WEAPON.proficient, i.id ?? -1)
      || has('proficiency', d.categoryId === 2 ? 'martial-weapons' : 'simple-weapons', type)
    const magic = sum((d.grantedModifiers ?? []).filter(m => m.type === 'bonus' && m.subType === 'magic' && !m.restriction).map(worth))
    return {
      name: d.name,
      bonus: byHand(HAND_WEAPON.override, i.id ?? -1)
        ?? (ranged ? dex : best ? Math.max(str, dex) : str) + (proficient ? proficiencyBonus : 0) + magic
        + bonus('weapon-attacks', ranged ? 'ranged-weapon-attacks' : 'melee-weapon-attacks')
        + (byHand(HAND_WEAPON.bonus, i.id ?? -1) ?? 0),
    }
  })
  const spellAttacks = spells.filter(s => s.attack && s.ability).map(s => ({
    name: s.name,
    bonus: modifiers[s.ability! - 1]! + proficiencyBonus + bonus('spell-attacks', s.attack === 2 ? 'ranged-spell-attacks' : 'melee-spell-attacks'),
  }))
  // Two of the same weapon, or a spell known twice: keep the better one
  const attacks = new Map<string, number>()
  for (const a of [...weaponAttacks, { name: 'Unarmed Strike', bonus: (monk ? Math.max(str, dex) : str) + proficiencyBonus + bonus('unarmed-attacks') }, ...spellAttacks])
    attacks.set(a.name, Math.max(a.bonus, attacks.get(a.name) ?? -Infinity))

  return {
    id: raw.id,
    name: raw.name,
    species: raw.race?.fullName ?? '',
    level,
    classes: raw.classes.map(c => ({ name: c.definition.name, subclass: c.subclassDefinition?.name ?? null, level: c.level })),
    proficiencyBonus,
    abilities,
    skills,
    proficiencies: withExpertise([...named('proficiency'), ...expert, ...allTools]),
    tools: withExpertise([...toolMods.filter(isChosen), ...allTools]),
    attacks: [...attacks].map(([name, bonus]) => ({ name, bonus })),
    spells: spells.map(({ name, level, prepared, spellbook }) => ({ name, level, prepared, spellbook })),
    languages: unique([...named('language'), ...custom.filter(p => p.type === 3).map(p => p.name)]),
    advantages: mods.filter(m => m.type === 'advantage').map(m => ({ on: m.subType, when: m.restriction ?? '' })),
    immunities: unique([...always.filter(m => m.type === 'immunity').map(m => m.subType), ...handDefenses(HAND_IMMUNITY)]),
    resistances: [...resistances.values()].sort((a, b) => a.to.localeCompare(b.to)),
    coins: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0, ...raw.currencies },
    items: (raw.inventory ?? []).map(i => ({ name: i.definition.name, quantity: i.quantity ?? 1, equipped: !!i.equipped, attuned: !!i.isAttuned })),
  }
}

/** Each spell once, from classes, species and feats. Spells an item casts aren't theirs. */
function knownSpells(raw: RawSheet) {
  const list = [
    ...(raw.classSpells ?? []).flatMap((group) => {
      const c = raw.classes.find(x => x.id === group.characterClassId)
      const wizard = c?.definition.name === 'Wizard'
      const ability = c?.definition.spellCastingAbilityId ?? c?.subclassDefinition?.spellCastingAbilityId
      return (group.spells ?? []).map(s => ({ s, ability, wizard }))
    }),
    ...(['race', 'class', 'background', 'feat'] as const).flatMap(k => (raw.spells?.[k] ?? []).map(s => ({ s, ability: null, wizard: false }))),
  ]
  const out = new Map<string, { name: string, level: number, prepared: boolean, spellbook: boolean, attack: number, ability: number | null }>()
  for (const { s, ability, wizard } of list) {
    const d = s.definition
    if (!d) continue
    const had = out.get(d.name)
    out.set(d.name, {
      name: d.name,
      level: d.level,
      // Only a Wizard's list also holds spells that aren't prepared
      prepared: had?.prepared || !wizard || d.level === 0 || !!s.prepared || !!s.alwaysPrepared,
      spellbook: had?.spellbook || (wizard && d.level > 0),
      attack: d.requiresAttackRoll ? d.attackType ?? 1 : 0,
      ability: had?.ability ?? s.spellCastingAbilityId ?? ability ?? null,
    })
  }
  return [...out.values()].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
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
