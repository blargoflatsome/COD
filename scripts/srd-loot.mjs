// Writes shared/dm/srdLoot.json, the rules' own items for the Loot generator: the equipment, trinkets and
// spell components in the D&D 5.5 System Reference Document 5.2 (CC BY 4.0), read from Open5e, with our tags added.
// The raw materials for each crafting tool are ours, named in shared/downtime/craft.ts.
// Run it again if the SRD or the tags below change: node scripts/srd-loot.mjs
import { writeFile } from 'node:fs/promises'
import { CRAFT_TOOLS } from '../shared/downtime/craft.ts'
import { EQUIPMENT, EQUIPMENT_USED, FREE, NOT_LOOT, PRICED } from './srd-components.mjs'
import { TRINKETS } from './srd-trinkets.mjs'

const TYPES = {
  'Weapon': 'weapons', 'Ammunition': 'weapons', 'Armor': 'armor', 'Tools': 'tools', 'Potion': 'consumables', 'Mount': 'mounts',
  'Land Vehicle': 'mounts', 'Waterborne Vehicle': 'mounts', 'Equipment Pack': 'gear', 'Adventuring Gear': 'gear', 'Scroll': 'gear', 'Spellcasting Focus': 'gear',
}
// Magic items, not equipment
const SKIP = ['Airship', 'Ioun Stone', 'Potion of Giant Strength', 'Potions of Healing', 'Spell Scroll']

const names = text => text.split(',').map(n => n.trim())
// What each SRD lifestyle costs a day, in GP. The SRD doesn't say what they own. That part is ours:
// things worth one day to 30 days of it. Wretched is free, so it finds what Squalid does
const DAY = { wretched: 0.1, squalid: 0.1, poor: 0.2, modest: 1, comfortable: 2, wealthy: 4, aristocratic: 10 }
const wealthFor = cost => Object.entries(DAY)
  .filter(([level, day]) => (day === 0.1 || cost >= day) && (level === 'aristocratic' || cost <= day * 30))
  .map(([level]) => level)
// Names here have no commas: "Clothes, Fine" is "Clothes Fine"
const byName = groups => new Map(Object.entries(groups).flatMap(([tag, list]) => names(list).map(n => [n, tag])))
const several = (groups) => {
  const map = new Map()
  for (const [tag, list] of Object.entries(groups)) for (const n of names(list)) map.set(n, [...map.get(n) ?? [], tag])
  return map
}

const type = byName({
  consumables: 'Acid, Alchemist\'s Fire, Holy Water, Oil, Poison Basic, Rations, Perfume, Healer\'s Kit',
  gear: 'Torch',
})
// The rest could be anywhere
const places = several({
  wilderness: 'Bedroll, Hunting Trap, Tent, Climber\'s Kit, Saddle (Exotic), Saddle (Riding), Explorer\'s Pack, Herbalism Kit, Druidic Focus Sprig of Mistletoe, Druidic Focus Wooden Staff, Druidic Focus Yew Wand, Camel, Elephant, Sled, Wagon, Cart, Horse (Draft), Horse (Riding), Mule, Pony, Mastiff, Feed (per day), Shovel',
  military: 'Bedroll, Tent, Saddle (Military), Warhorse, Chariot, Ram Portable, Wagon, Mastiff, Manacles, Signal Whistle, Greatsword, Halberd, Glaive, Pike, Lance, Maul, Chain Mail, Splint Armor, Plate Armor, Half Plate Armor, Breastplate, Scale Mail, Ring Mail, Spyglass, Shovel, Feed (per day), Musical Instrument Drum, Musical Instrument Horn, Healer\'s Kit, Navigator\'s Tools, Cartographer\'s Tools',
  town: 'Barrel, Basket, Bucket, Bottle Glass, Clothes Fine, Costume, Perfume, Ladder, Jug, Pot Iron, Carriage, Cart, Horse (Draft), Horse (Riding), Mule, Pony, Mastiff, Burglar\'s Pack, Diplomat\'s Pack, Entertainer\'s Pack, Scholar\'s Pack, Disguise Kit, Forgery Kit, Feed (per day), Magnifying Glass, Manacles, Gaming Set Dragonchess',
  dungeon: 'Dungeoneer\'s Pack, Manacles, Chain, Pole, Spikes Iron, Climber\'s Kit, Barrel, Chest, Ladder, Bucket',
  ship: 'Galley, Keelboat, Longship, Rowboat, Sailing Ship, Warship, Barrel, Bucket, Chain, Chest, Navigator\'s Tools, Spyglass, Net, Ladder, Signal Whistle, Cartographer\'s Tools',
  temple: 'Holy Symbol Amulet, Holy Symbol Emblem, Holy Symbol Reliquary, Holy Water, Priest\'s Pack, Robe, Bell, Calligrapher\'s Supplies',
})
const crafts = several({
  smithing: 'Smith\'s Tools, Tinker\'s Tools',
  fletching: 'Woodcarver\'s Tools, Arrows (20), Bolts (20), Quiver, Case Crossbow Bolt',
  leatherwork: 'Leatherworker\'s Tools, Cobbler\'s Tools',
  woodwork: 'Carpenter\'s Tools, Woodcarver\'s Tools',
  tailoring: 'Weaver\'s Tools',
  jewelry: 'Jeweler\'s Tools',
  alchemy: 'Alchemist\'s Supplies, Herbalism Kit, Poisoner\'s Kit, Glassblower\'s Tools, Vial, Flask',
  cooking: 'Cook\'s Utensils, Brewer\'s Supplies, Pot Iron',
})

async function read(kind) {
  const all = []
  for (let url = `https://api.open5e.com/v2/${kind}/?document__key=srd-2024&limit=100`; url;) {
    const page = await (await fetch(url)).json()
    all.push(...page.results)
    url = page.next
  }
  return all
}
const items = await read('items')

function price(cost) {
  const [n, coin] = cost >= 1 ? [cost, 'GP'] : cost >= 0.1 ? [cost * 10, 'SP'] : [cost * 100, 'CP']
  return `${Number(n.toFixed(1)).toLocaleString('en')} ${coin}`
}

function note({ weapon, armor, desc }) {
  if (weapon) return `${weapon.damage_dice} ${weapon.damage_type.name}. ${weapon.properties.map(p => p.property.name + (p.property.type === 'Mastery' ? ' (mastery)' : p.detail ? ` (${p.detail})` : '')).join(', ')}.`
  if (armor) return armor.category === 'shield' || armor.ac_base < 10 ? `+${armor.ac_display} AC` : `AC ${armor.ac_display}`
  return desc.replace('1 0.5 pints', '1½ pints').trim()
}

const known = new Set()
const out = items.filter(i => !SKIP.includes(i.name)).map((i) => {
  const name = i.name.replace(/ \([\d,]+ GP\)$/, '')
  const key = name.replaceAll(',', '')
  known.add(key)
  const kind = type.get(key) ?? TYPES[i.category.name]
  if (!kind) throw new Error(`${name}: unknown category ${i.category.name}`)
  return {
    name,
    type: kind,
    value: price(Number(i.cost)),
    note: note(i),
    wealth: wealthFor(Number(i.cost)),
    owners: kind === 'weapons' || kind === 'armor' ? ['people', 'undead', 'monster'] : ['people'],
    places: places.get(key) ?? [],
    crafts: crafts.get(key) ?? [],
  }
})
for (const name of [type, places, crafts].flatMap(m => [...m.keys()])) if (!known.has(name)) throw new Error(`No item is called ${name}`)

// The SRD says they can fill a creature's pockets, so not a beast's or a construct's
for (const [kind, list] of Object.entries(TRINKETS))
  for (const name of list) out.push({ name, type: kind, value: '', note: '', wealth: [], owners: ['people', 'undead', 'monster'], places: [], crafts: [] })

// Priced components are valuables and free ones crafting materials
const component = (spells, used) => `Spell component for ${spells}.${used ? ' Used up by the spell.' : ''}`
for (const [name, cost, spells, used] of PRICED)
  out.push({ name, type: 'valuables', value: price(cost), note: component(spells, used), wealth: wealthFor(cost), owners: ['people', 'undead', 'monster'], places: [], crafts: ['spells'] })
for (const [owners, list] of FREE)
  for (const [name, spells] of Object.entries(list)) out.push({ name, type: 'materials', value: '', note: component(spells), wealth: [], owners, places: [], crafts: ['spells'] })
for (const [key, spells] of Object.entries(EQUIPMENT)) {
  const item = out.find(i => i.name.replaceAll(',', '') === key)
  if (!item) throw new Error(`No item is called ${key}`)
  item.note = `${item.note}\n${component(spells, EQUIPMENT_USED.includes(key))}`.trim()
  item.crafts = [...item.crafts, 'spells']
}

// Raw materials: who has them besides people, and the craft they're for. Some tools fit none of our crafts
const RAW = {
  'Alchemist\'s Supplies': [[], ['alchemy']], 'Brewer\'s Supplies': [[], ['cooking']], 'Calligrapher\'s Supplies': [[], []],
  'Carpenter\'s Tools': [[], ['woodwork']], 'Cartographer\'s Tools': [[], []], 'Cobbler\'s Tools': [[], ['leatherwork']],
  'Cook\'s Utensils': [['beast'], ['cooking']], 'Disguise Kit': [[], ['tailoring']], 'Glassblower\'s Tools': [[], ['alchemy']],
  'Herbalism Kit': [[], ['alchemy']], 'Jeweler\'s Tools': [['monster'], ['jewelry']], 'Leatherworker\'s Tools': [['beast', 'monster'], ['leatherwork']],
  'Mason\'s Tools': [[], []], 'Painter\'s Supplies': [[], []], 'Poisoner\'s Kit': [['beast', 'monster'], ['alchemy']], 'Potter\'s Tools': [[], []],
  'Smith\'s Tools': [['monster', 'construct'], ['smithing']], 'Tinker\'s Tools': [['construct'], ['smithing']], 'Weaver\'s Tools': [[], ['tailoring']],
  'Woodcarver\'s Tools': [[], ['fletching', 'woodwork']],
}
for (const { tool, materials } of CRAFT_TOOLS) {
  const [owners, crafts] = RAW[tool]
  out.push({ name: `${materials}, {2d6} GP worth`, type: 'materials', value: '', note: `For ${tool.endsWith('Kit') ? 'a ' : ''}${tool}.`, wealth: [], owners: ['people', ...owners], places: [], crafts })
}

// Check the components against the spells: each spell has its components here, with the right price, and used up only if it says so.
// Open5e's own "consumed" field is wrong for many, so this goes by the text. It has no text for Jump
const spells = new Map((await read('spells')).filter(s => s.material).map(s => [s.name, s.material_specified]))
const listed = new Set(NOT_LOOT)
const check = (list, test, problem) => {
  for (const name of names(list)) {
    if (!spells.has(name)) throw new Error(`${name} has no Material component`)
    if (!test(spells.get(name))) throw new Error(`${name}: ${problem}`)
    listed.add(name)
  }
}
for (const [name, cost, list, used] of PRICED) check(list, t => t.includes(`${cost.toLocaleString('en')}+ GP`) && (!used || t.includes('consumes')), `wrong price or use for ${name}`)
for (const [, list] of FREE) for (const spell of Object.values(list)) check(spell, () => true)
for (const spell of Object.values(EQUIPMENT)) check(spell, () => true)
const missed = [...spells.keys()].filter(s => !listed.has(s))
if (missed.length) throw new Error(`No components for ${missed.join(', ')}`)

await writeFile('shared/dm/srdLoot.json', `[\n${out.map(i => `  ${JSON.stringify(i)}`).join(',\n')}\n]\n`)
console.log(`${out.length} items`)
