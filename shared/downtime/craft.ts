// Crafting (2024 rules, "Crafting Equipment" and "Crafting Magic Items"): what each tool makes, and what it takes.
import type { Sheet } from '../dndbeyond/sheet'

/** Items the rules list for a tool, with their price in gold: "Battleaxe 10; Dagger 2". */
const list = (text: string) => text.split('; ').map((i) => {
  const at = i.lastIndexOf(' ')
  return { name: i.slice(0, at), price: Number(i.slice(at + 1)) }
})
const CLUBS = 'Club 0.1; Greatclub 0.2; Quarterstaff 0.2'
const ARCANE_FOCUS = 'Arcane Focus, Crystal 10; Arcane Focus, Orb 20; Arcane Focus, Rod 10; Arcane Focus, Staff 5; Arcane Focus, Wand 10'
const DRUIDIC_FOCUS = 'Druidic Focus, Sprig of Mistletoe 1; Druidic Focus, Wooden Staff 5; Druidic Focus, Yew Wand 10'
const HOLY_SYMBOL = 'Holy Symbol, Amulet 5; Holy Symbol, Emblem 5; Holy Symbol, Reliquary 5'

/** Every tool that makes something. The names of the raw materials are ours. */
export const CRAFT_TOOLS = [
  { tool: 'Alchemist\'s Supplies', who: 'Alchemist', items: 'Acid 25; Alchemist\'s Fire 50; Component Pouch 25; Oil 0.1; Paper 0.2; Perfume 5' },
  { tool: 'Brewer\'s Supplies', who: 'Brewer', items: 'Antitoxin 50' },
  { tool: 'Calligrapher\'s Supplies', who: 'Calligrapher', items: 'Ink 10' },
  { tool: 'Carpenter\'s Tools', who: 'Carpenter', items: `${CLUBS}; Barrel 2; Chest 5; Ladder 0.1; Pole 0.05; Ram, Portable 4; Torch 0.01` },
  { tool: 'Cartographer\'s Tools', who: 'Cartographer', items: 'Map 1' },
  { tool: 'Cobbler\'s Tools', who: 'Cobbler', items: 'Climber\'s Kit 25' },
  { tool: 'Cook\'s Utensils', who: 'Cook', items: 'Rations 0.5' },
  { tool: 'Disguise Kit', who: 'Costumer', items: 'Costume 5' },
  { tool: 'Glassblower\'s Tools', who: 'Glassblower', items: 'Bottle, Glass 2; Magnifying Glass 100; Spyglass 1000; Vial 1' },
  { tool: 'Herbalism Kit', who: 'Herbalist', items: 'Antitoxin 50' },
  { tool: 'Jeweler\'s Tools', who: 'Jeweler', items: `${ARCANE_FOCUS}; ${HOLY_SYMBOL}` },
  { tool: 'Leatherworker\'s Tools', who: 'Leatherworker', items: 'Sling 0.1; Whip 2; Hide Armor 10; Leather Armor 10; Studded Leather Armor 45; Backpack 2; Case, Crossbow Bolt 1; Case, Map or Scroll 1; Parchment 0.1; Pouch 0.5; Quiver 1; Waterskin 0.2' },
  { tool: 'Mason\'s Tools', who: 'Mason', items: 'Block and Tackle 1' },
  { tool: 'Painter\'s Supplies', who: 'Painter', items: `${DRUIDIC_FOCUS}; ${HOLY_SYMBOL}` },
  { tool: 'Poisoner\'s Kit', who: 'Poisoner', items: 'Poison, Basic 100' },
  { tool: 'Potter\'s Tools', who: 'Potter', items: 'Jug 0.02; Lamp 0.5' },
  { tool: 'Smith\'s Tools', who: 'Blacksmith', items: 'Battleaxe 10; Dagger 2; Flail 10; Glaive 20; Greataxe 30; Greatsword 50; Halberd 20; Handaxe 5; Javelin 0.5; Lance 10; Light Hammer 2; Longsword 15; Mace 5; Maul 10; Morningstar 15; Pike 5; Rapier 25; Scimitar 25; Shortsword 10; Sickle 1; Spear 1; Trident 5; War Pick 5; Warhammer 15; Chain Shirt 50; Scale Mail 50; Breastplate 400; Half Plate Armor 750; Ring Mail 30; Chain Mail 75; Splint Armor 200; Plate Armor 1500; Ball Bearings 1; Bucket 0.05; Caltrops 1; Chain 5; Crowbar 2; Bullets, Firearm (10) 3; Grappling Hook 2; Pot, Iron 2; Spikes, Iron 1; Bullets, Sling (20) 0.04' },
  { tool: 'Tinker\'s Tools', who: 'Tinker', items: 'Musket 500; Pistol 250; Bell 1; Lantern, Bullseye 10; Flask 0.02; Lantern, Hooded 5; Hunting Trap 5; Lock 10; Manacles 2; Mirror 5; Shovel 2; Signal Whistle 0.05; Tinderbox 0.5' },
  { tool: 'Weaver\'s Tools', who: 'Weaver', items: 'Padded Armor 5; Basket 0.4; Bedroll 1; Blanket 0.5; Clothes, Fine 15; Net 1; Robe 1; Rope 1; Sack 0.01; String 0.1; Tent 2; Clothes, Traveler\'s 2' },
  { tool: 'Woodcarver\'s Tools', who: 'Woodcarver', items: `${CLUBS}; Blowgun 10; Dart 0.05; Hand Crossbow 75; Heavy Crossbow 50; Light Crossbow 25; Longbow 50; Shortbow 25; ${ARCANE_FOCUS}; Arrows (20) 1; Bolts (20) 1; ${DRUIDIC_FOCUS}; Ink Pen 0.02; Needles (50) 1` },
].map(t => ({ tool: t.tool, materials: `${t.who} Raw Materials`, items: list(t.items) }))
export type CraftTool = typeof CRAFT_TOOLS[number]

/** Picked instead of a listed item. The DM decides which tool it takes. */
export const OTHER_ITEM = 'other'
export const HERBALISM = CRAFT_TOOLS.find(t => t.tool === 'Herbalism Kit')!

/** Tool names compare without capitals or curly quotes. */
export const toolKey = (name: string) => name.toLowerCase().replaceAll('’', '\'')
/** The crafting tools a character is proficient with. */
export const craftTools = (sheet: Sheet) => CRAFT_TOOLS.filter(c => sheet.tools?.some(t => toolKey(t.name) === toolKey(c.tool)))

/** Days and gold of raw materials for a magic item. */
export const RARITIES = {
  common: { name: 'Common', days: 5, gp: 50 },
  uncommon: { name: 'Uncommon', days: 10, gp: 200 },
  rare: { name: 'Rare', days: 50, gp: 2000 },
  veryRare: { name: 'Very Rare', days: 125, gp: 20_000 },
  legendary: { name: 'Legendary', days: 250, gp: 100_000 },
} as const
export type Rarity = keyof typeof RARITIES
export const isRarity = (v: unknown): v is Rarity => typeof v === 'string' && Object.hasOwn(RARITIES, v)

/** One Potion of Healing takes a day and this much gold of raw materials. */
export const POTION_GP = 25

export interface CraftPlan { days: number, /** Raw materials, in gold. */ gp: number }
/** Two people halve the time. Part of a day counts as a whole one. */
const shared = (days: number, helped: boolean) => Math.ceil(days / (helped ? 2 : 1))
/** A nonmagical item: a day for every 10 gp of its price, and half its price in raw materials, rounded down to a copper. */
export const itemPlan = (price: number, helped: boolean): CraftPlan => ({ days: shared(Math.ceil(price / 10), helped), gp: Math.floor(Math.round(price * 100) / 2) / 100 })
/** A magic item. One that's used up, like a potion, takes half the time and gold. */
export const magicPlan = (rarity: Rarity, consumable: boolean, helped: boolean): CraftPlan => {
  const { days, gp } = RARITIES[rarity]
  return consumable ? { days: shared(days / 2, helped), gp: gp / 2 } : { days: shared(days, helped), gp }
}
