// The Loot generator: how items are tagged, what each profile looks for, and how loot is rolled.
import { cryptoDice, rollMany, sum, type Dice } from '../tavern/dice'
import { pick } from './random'

/** What an item is. Each has one. The flavor ones are for the story and have no rules. */
export const LOOT_TYPES = [
  { value: 'weapons', label: 'Weapons and ammo' },
  { value: 'armor', label: 'Armor' },
  { value: 'gear', label: 'Adventuring gear' },
  { value: 'tools', label: 'Tools' },
  { value: 'materials', label: 'Crafting materials' },
  { value: 'consumables', label: 'Consumables' },
  { value: 'valuables', label: 'Valuables and trade goods' },
  { value: 'mounts', label: 'Mounts and vehicles' },
  { value: 'papers', label: 'Letters and papers', flavor: true },
  { value: 'keepsakes', label: 'Keepsakes', flavor: true },
  { value: 'junk', label: 'Pocket junk', flavor: true },
] as const
export type LootType = typeof LOOT_TYPES[number]['value']

/** An item can have several of each of these. */
export const LOOT_TAGS = {
  // The SRD's lifestyles
  wealth: [
    { value: 'wretched', label: 'Wretched' },
    { value: 'squalid', label: 'Squalid' },
    { value: 'poor', label: 'Poor' },
    { value: 'modest', label: 'Modest' },
    { value: 'comfortable', label: 'Comfortable' },
    { value: 'wealthy', label: 'Wealthy' },
    { value: 'aristocratic', label: 'Aristocratic' },
  ],
  owners: [
    { value: 'people', label: 'People' },
    { value: 'undead', label: 'Undead' },
    { value: 'beast', label: 'Beasts' },
    { value: 'monster', label: 'Monsters' },
    { value: 'construct', label: 'Constructs' },
  ],
  places: [
    { value: 'dungeon', label: 'Dungeon' },
    { value: 'wilderness', label: 'Wilderness' },
    { value: 'town', label: 'Town' },
    { value: 'military', label: 'Military' },
    { value: 'ship', label: 'Ship' },
    { value: 'temple', label: 'Temple' },
  ],
  crafts: [
    { value: 'smithing', label: 'Smithing' },
    { value: 'fletching', label: 'Fletching' },
    { value: 'leatherwork', label: 'Leatherwork' },
    { value: 'woodwork', label: 'Woodwork' },
    { value: 'tailoring', label: 'Tailoring' },
    { value: 'jewelry', label: 'Jewelry' },
    { value: 'alchemy', label: 'Alchemy' },
    { value: 'cooking', label: 'Cooking' },
    { value: 'spells', label: 'Spell component' },
  ],
}
export type TagKind = keyof typeof LOOT_TAGS
export const TAG_KINDS = Object.keys(LOOT_TAGS) as TagKind[]
export type LootTags = Record<TagKind, string[]>

export interface LootItem extends LootTags {
  /** Can have parts that are rolled: see `fillIn`. */
  name: string
  type: LootType
  /** "25 GP". Empty if it isn't worth anything. */
  value: string
  /** What it does. */
  note: string
}

/** How often a type comes up against the others. A type that isn't there never does. */
export const SOMETIMES = 1
export const OFTEN = 3

export interface LootFilters extends LootTags {
  types: Partial<Record<LootType, number>>
  count: number
  coins: boolean
  /** The chance, in percent, that one item is something they shouldn't have. */
  odd: number
}

export const COUNT_MAX = 20

/** No tags picked. */
export const noTags = (): LootTags => ({ wealth: [], owners: [], places: [], crafts: [] })

/** Every type of one kind, as often as each other. Mounts and vehicles only come up when asked for. */
export const typesOf = (kind: 'all' | 'useful' | 'flavor'): LootFilters['types'] => Object.fromEntries(LOOT_TYPES
  .filter(t => t.value !== 'mounts' && (kind === 'all' || (kind === 'flavor') === 'flavor' in t))
  .map(t => [t.value, SOMETIMES]))

export const everything = (): LootFilters => ({ ...noTags(), types: typesOf('all'), count: 5, coins: false, odd: 0 })

export interface LootProfile { id: string, name: string, filters: LootFilters }

const profile = (name: string, filters: Partial<LootFilters>): LootProfile =>
  ({ id: `rules:${name}`, name, filters: { ...everything(), ...filters } })

export const PROFILES: LootProfile[] = [
  profile('Goblin', { types: { junk: OFTEN, weapons: OFTEN, gear: SOMETIMES, keepsakes: SOMETIMES, valuables: SOMETIMES }, wealth: ['wretched', 'squalid', 'poor', 'modest'], owners: ['people'], places: ['dungeon', 'wilderness'], count: 4, coins: true, odd: 30 }),
  profile('Bandit', { types: { weapons: OFTEN, gear: OFTEN, junk: SOMETIMES, keepsakes: SOMETIMES, consumables: SOMETIMES, papers: SOMETIMES, armor: SOMETIMES }, wealth: ['wretched', 'squalid', 'poor', 'modest'], owners: ['people'], places: ['wilderness'], coins: true, odd: 30 }),
  profile('Commoner', { types: { junk: OFTEN, keepsakes: OFTEN, papers: SOMETIMES, gear: SOMETIMES, tools: SOMETIMES }, wealth: ['wretched', 'squalid', 'poor', 'modest'], owners: ['people'], places: ['town'], count: 4, coins: true, odd: 5 }),
  profile('Merchant', { types: { valuables: OFTEN, papers: OFTEN, gear: SOMETIMES, tools: SOMETIMES, consumables: SOMETIMES, keepsakes: SOMETIMES }, wealth: ['comfortable', 'wealthy'], owners: ['people'], places: ['town'], count: 6, coins: true }),
  profile('Soldier', { types: { weapons: OFTEN, gear: OFTEN, armor: SOMETIMES, papers: SOMETIMES, keepsakes: SOMETIMES, junk: SOMETIMES }, wealth: ['poor', 'modest'], owners: ['people'], places: ['military'], coins: true, odd: 5 }),
  profile('Military officer', { types: { papers: OFTEN, weapons: OFTEN, valuables: SOMETIMES, armor: SOMETIMES, gear: SOMETIMES, keepsakes: SOMETIMES }, wealth: ['comfortable', 'wealthy'], owners: ['people'], places: ['military'], count: 6, coins: true }),
  profile('Noble', { types: { valuables: OFTEN, keepsakes: OFTEN, papers: OFTEN, gear: SOMETIMES, weapons: SOMETIMES }, wealth: ['wealthy', 'aristocratic'], owners: ['people'], places: ['town'], coins: true }),
  profile('Priest', { types: { gear: OFTEN, papers: OFTEN, keepsakes: SOMETIMES, consumables: SOMETIMES, valuables: SOMETIMES }, wealth: ['poor', 'modest', 'comfortable'], owners: ['people'], places: ['temple'], coins: true }),
  profile('Sailor', { types: { gear: OFTEN, junk: OFTEN, keepsakes: OFTEN, weapons: SOMETIMES, papers: SOMETIMES, tools: SOMETIMES }, wealth: ['wretched', 'squalid', 'poor', 'modest'], owners: ['people'], places: ['ship'], coins: true, odd: 20 }),
  profile('Skeleton or zombie', { types: { junk: OFTEN, keepsakes: OFTEN, weapons: SOMETIMES, armor: SOMETIMES, valuables: SOMETIMES }, wealth: ['wretched', 'squalid', 'poor', 'modest'], owners: ['undead'], places: ['dungeon'], count: 3, odd: 10 }),
  profile('Beast', { types: { materials: OFTEN, junk: SOMETIMES }, owners: ['beast'], places: ['wilderness'], count: 3, odd: 5 }),
  profile('Monster\'s lair', { types: { materials: OFTEN, junk: OFTEN, valuables: OFTEN, weapons: SOMETIMES, armor: SOMETIMES, keepsakes: SOMETIMES }, owners: ['monster'], count: 7, coins: true, odd: 20 }),
  profile('Construct', { types: { materials: OFTEN, junk: SOMETIMES }, owners: ['construct'], count: 3 }),
  profile('Blacksmith\'s workshop', { types: { materials: OFTEN, tools: SOMETIMES }, crafts: ['smithing'], count: 6 }),
  profile('Fletcher\'s workshop', { types: { materials: OFTEN, tools: SOMETIMES, weapons: SOMETIMES }, crafts: ['fletching'], count: 6 }),
  profile('Pocket contents', { types: typesOf('flavor'), owners: ['people'], count: 3 }),
]

/** No tags of a kind means it fits any of them. */
const fits = (tags: string[], wanted: string[]) => !tags.length || !wanted.length || tags.some(t => wanted.includes(t))

/** The items the filters allow. A craft only finds things tagged with it. */
export const matching = <T extends LootItem>(items: T[], f: LootFilters) => items.filter(i => f.types[i.type]
  && fits(i.wealth, f.wealth) && fits(i.owners, f.owners) && fits(i.places, f.places)
  && (!f.crafts.length || i.crafts.some(c => f.crafts.includes(c))))

/** The types the filters look for that none of the `found` items are. */
export const missingTypes = (found: LootItem[], f: LootFilters) => LOOT_TYPES.filter(t => f.types[t.value] && !found.some(i => i.type === t.value))

/** First names for letters, engravings and debts. */
const NAMES = ['Alda', 'Bram', 'Cessa', 'Corwin', 'Dorrit', 'Edda', 'Emeric', 'Fenna', 'Garrick', 'Hale', 'Hesta', 'Ivo', 'Jorun', 'Kellan', 'Lisbet', 'Marek', 'Mirren', 'Nell', 'Odo', 'Osric', 'Petra', 'Quill', 'Rosalind', 'Rurik', 'Sable', 'Tamsin', 'Tobias', 'Ulla', 'Wenna', 'Yorick']

/** Fills in the parts in braces: `{name}` is a name, `{2d6}` a roll (`{2d6x10}` times ten) and `{red/blue}` one of a few. */
export const fillIn = (text: string, dice: Dice = cryptoDice) => text.replace(/\{([^{}]+)\}/g, (whole, part: string) => {
  if (part === 'name') return pick(NAMES, dice)!
  const roll = /^(\d{1,2})d(\d{1,3})(?:x(\d{1,4}))?$/.exec(part)
  if (roll) return Number(roll[2]) ? String(sum(rollMany(Number(roll[1]), Number(roll[2]), dice)) * Number(roll[3] ?? 1)) : whole
  return part.includes('/') ? pick(part.split('/'), dice)!.trim() : whole
})

/** What someone of each wealth carries: 2d6 days of what the SRD says their lifestyle costs. The 2d6 is ours. */
const COINS: Record<string, string> = {
  wretched: 'None',
  squalid: '{2d6} SP',
  poor: '{2d6x2} SP',
  modest: '{2d6} GP',
  comfortable: '{2d6x2} GP',
  wealthy: '{2d6x4} GP',
  aristocratic: '{2d6x10} GP',
}

/** Small things worth stealing. */
const ODD_TYPES: LootType[] = ['weapons', 'valuables', 'papers', 'keepsakes']

export interface LootFind { item: LootItem, name: string, odd: boolean }
export interface Loot { coins: string, finds: LootFind[] }

/** Rolls the loot. It picks a type first, so a type with many items doesn't crowd out the rest. Nothing comes up twice. */
export function rollLoot(items: LootItem[], f: LootFilters, dice: Dice = cryptoDice): Loot {
  const found: { item: LootItem, odd: boolean }[] = []
  let pool = matching(items, f)
  while (found.length < f.count && pool.length) {
    const types = [...new Set(pool.map(i => i.type))].flatMap(t => Array<LootType>(f.types[t] ?? 0).fill(t))
    const type = pick(types, dice)
    const item = pick(pool.filter(i => i.type === type), dice)!
    found.push({ item, odd: false })
    pool = pool.filter(i => i !== item)
  }

  // Something of someone else's: a person's, and from a wealth that wasn't asked for. Only flavor if that's all there is
  const flavor = typesOf('flavor')
  const onlyFlavor = Object.keys(f.types).every(t => t in flavor)
  const others = items.filter(i => ODD_TYPES.includes(i.type) && (!onlyFlavor || i.type in flavor) && fits(i.owners, ['people'])
    && (f.wealth.length ? i.wealth.length && !fits(i.wealth, f.wealth) : i.owners.length && !fits(i.owners, f.owners)))
  if (found.length && !f.crafts.length && f.odd > 0 && dice(100) <= f.odd) {
    const item = pick(others, dice)
    if (item) found[found.length - 1] = { item, odd: true }
  }

  const wealth = f.wealth.length ? f.wealth : Object.keys(COINS)
  return {
    coins: f.coins ? fillIn(COINS[pick(wealth, dice)!] ?? '', dice) : '',
    finds: found.map(x => ({ ...x, name: fillIn(x.item.name, dice) })),
  }
}
