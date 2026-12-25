// Spell Scrolls from the D&D 5.5 rules (Dungeon Master's Guide, Magic Items A-Z, and SRD 5.2)

/** What every spell has, whether it's from the rules or the DM's own. */
export interface SpellFacts {
  name: string
  /** 0 is a cantrip. */
  level: number
  school: string
  /** Whose spell lists it's on. */
  classes: string[]
  castingTime: string
  range: string
  components: string
  duration: string
}

/** A spell from the rules. */
export interface Spell extends SpellFacts {
  /** What it does, made by scripts/srd-spells.mjs. */
  html: string
}

export const SCHOOLS = ['Abjuration', 'Conjuration', 'Divination', 'Enchantment', 'Evocation', 'Illusion', 'Necromancy', 'Transmutation']

/** The Spell Scroll table. The index is the spell's level. */
export const SCROLLS = [
  { rarity: 'Common', dc: 13, attack: 5 },
  { rarity: 'Common', dc: 13, attack: 5 },
  { rarity: 'Uncommon', dc: 13, attack: 5 },
  { rarity: 'Uncommon', dc: 15, attack: 7 },
  { rarity: 'Rare', dc: 15, attack: 7 },
  { rarity: 'Rare', dc: 17, attack: 9 },
  { rarity: 'Very Rare', dc: 17, attack: 9 },
  { rarity: 'Very Rare', dc: 18, attack: 10 },
  { rarity: 'Very Rare', dc: 18, attack: 10 },
  { rarity: 'Legendary', dc: 19, attack: 11 },
] as const

/** The DC to cast a spell above your level from a scroll, and to copy one into a spellbook. */
export const checkDc = (level: number) => 10 + level

/** "Cantrip" or "Level 3". */
export const levelName = (level: number) => level ? `Level ${level}` : 'Cantrip'

/** Every level, for a select. */
export const LEVELS = SCROLLS.map((_, value) => ({ value, label: levelName(value) }))

/** The spells of one level and school. */
export const spellsFor = <T extends SpellFacts>(spells: T[], level: number, school: string) => spells.filter(s => s.level === level && s.school === school)
