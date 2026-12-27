// Writes shared/dm/srdLoot.json, the rules' own items for the Loot generator: the equipment in the
// D&D 5.5 System Reference Document 5.2 (CC BY 4.0), read from Open5e, with our tags added.
// Run it again if the SRD or the tags below change: node scripts/srd-loot.mjs
import { writeFile } from 'node:fs/promises'

const TYPES = {
  'Weapon': 'weapons', 'Ammunition': 'weapons', 'Armor': 'armor', 'Tools': 'tools', 'Potion': 'consumables', 'Mount': 'mounts',
  'Land Vehicle': 'mounts', 'Waterborne Vehicle': 'mounts', 'Equipment Pack': 'gear', 'Adventuring Gear': 'gear', 'Scroll': 'gear', 'Spellcasting Focus': 'gear',
}
// Magic items, not equipment
const SKIP = ['Airship', 'Ioun Stone', 'Potion of Giant Strength', 'Potions of Healing', 'Spell Scroll']

const names = text => text.split(',').map(n => n.trim())
const WEALTH = ['destitute', 'common', 'comfortable', 'wealthy', 'noble']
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
// First and last wealth level. The rest go by price
const wealth = byName({
  '0-1': 'Club, Dagger, Dart, Greatclub, Handaxe, Javelin, Light Hammer, Quarterstaff, Sickle, Sling, Spear, Net, Hide Armor, Padded Armor, Pole, Sack, String, Torch, Bullets Sling (20), Feed (per day)',
  '0-2': 'Shortbow, Scimitar, Shortsword, Mace, Leather Armor, Shield, Arrows (20), Bolts (20), Rations, Rope, Gaming Set Dice, Manacles, Hunting Trap',
  '1-2': 'Backpack, Tinderbox, Light Crossbow, Battleaxe, Flail, Trident, War Pick, Whip, Pike, Lance, Blowgun, Warhammer, Morningstar, Chain Shirt, Horse (Draft)',
  '1-3': 'Longsword, Longbow, Halberd, Glaive, Studded Leather Armor, Chain Mail, Scale Mail, Holy Water',
  '2-3': 'Bullets Firearm (10), Breastplate, Splint Armor, Component Pouch, Greatsword, Heavy Crossbow, Maul, Greataxe, Potion of Healing, Clothes Fine',
  '2-4': 'Rapier, Perfume, Mirror, Ink, Gaming Set Dragonchess, Book',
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

const items = []
for (let url = 'https://api.open5e.com/v2/items/?document__key=srd-2024&limit=100'; url;) {
  const page = await (await fetch(url)).json()
  items.push(...page.results)
  url = page.next
}

function price(cost) {
  const [n, coin] = cost >= 1 ? [cost, 'GP'] : cost >= 0.1 ? [cost * 10, 'SP'] : [cost * 100, 'CP']
  return `${Number(n.toFixed(1)).toLocaleString('en')} ${coin}`
}

const byPrice = cost => cost <= 0.5 ? '0-2' : cost <= 5 ? '1-2' : cost <= 25 ? '1-3' : cost <= 75 ? '2-3' : '3-4'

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
  const [from, to] = (wealth.get(key) ?? byPrice(Number(i.cost))).split('-').map(Number)
  return {
    name,
    type: kind,
    value: price(Number(i.cost)),
    note: note(i),
    wealth: WEALTH.slice(from, to + 1),
    owners: kind === 'weapons' || kind === 'armor' ? ['people', 'undead', 'monster'] : ['people'],
    places: places.get(key) ?? [],
    crafts: crafts.get(key) ?? [],
  }
})
for (const name of [type, wealth, places, crafts].flatMap(m => [...m.keys()])) if (!known.has(name)) throw new Error(`No item is called ${name}`)

await writeFile('shared/dm/srdLoot.json', `[\n${out.map(i => `  ${JSON.stringify(i)}`).join(',\n')}\n]\n`)
console.log(`${out.length} items`)
