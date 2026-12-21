// How a character looks at the tavern table (Tavern Games spec "Avatars").
// Species and classes are the common ones from the D&D Player's Handbook. Colours are CSS custom
// properties in main.css, so the picture follows the site theme and no hex codes live in components.

export const SPECIES = [
  { id: 'human', name: 'Human', skins: 'skin' },
  { id: 'elf', name: 'Elf', skins: 'skin' },
  { id: 'dwarf', name: 'Dwarf', skins: 'skin' },
  { id: 'halfling', name: 'Halfling', skins: 'skin' },
  { id: 'gnome', name: 'Gnome', skins: 'skin' },
  { id: 'orc', name: 'Orc', skins: 'orc' },
  { id: 'dragonborn', name: 'Dragonborn', skins: 'scale' },
  { id: 'tiefling', name: 'Tiefling', skins: 'tiefling' },
  { id: 'goliath', name: 'Goliath', skins: 'stone' },
  { id: 'aasimar', name: 'Aasimar', skins: 'skin' },
] as const

export const CLASSES = [
  { id: 'barbarian', name: 'Barbarian' },
  { id: 'bard', name: 'Bard' },
  { id: 'cleric', name: 'Cleric' },
  { id: 'druid', name: 'Druid' },
  { id: 'fighter', name: 'Fighter' },
  { id: 'monk', name: 'Monk' },
  { id: 'paladin', name: 'Paladin' },
  { id: 'ranger', name: 'Ranger' },
  { id: 'rogue', name: 'Rogue' },
  { id: 'sorcerer', name: 'Sorcerer' },
  { id: 'warlock', name: 'Warlock' },
  { id: 'wizard', name: 'Wizard' },
] as const

export type SpeciesId = typeof SPECIES[number]['id']
export type ClassId = typeof CLASSES[number]['id']
type Palette = typeof SPECIES[number]['skins']

/** Each palette's colours, in picker order: the label and the CSS custom property in main.css. */
export const PALETTES: Record<Palette, { label: string, color: string }[]> = {
  skin: [
    { label: 'Pale', color: '--tavern-skin-1' },
    { label: 'Fair', color: '--tavern-skin-2' },
    { label: 'Tan', color: '--tavern-skin-3' },
    { label: 'Brown', color: '--tavern-skin-4' },
    { label: 'Dark brown', color: '--tavern-skin-5' },
  ],
  orc: [
    { label: 'Green', color: '--tavern-orc-1' },
    { label: 'Dark green', color: '--tavern-orc-2' },
    { label: 'Grey', color: '--tavern-orc-3' },
    { label: 'Olive', color: '--tavern-orc-4' },
  ],
  scale: [
    { label: 'Red', color: '--tavern-scale-red' },
    { label: 'Gold', color: '--tavern-scale-gold' },
    { label: 'Blue', color: '--tavern-scale-blue' },
    { label: 'Green', color: '--tavern-scale-green' },
    { label: 'Bronze', color: '--tavern-scale-bronze' },
    { label: 'Silver', color: '--tavern-scale-silver' },
    { label: 'Black', color: '--tavern-scale-black' },
    { label: 'White', color: '--tavern-scale-white' },
  ],
  tiefling: [
    { label: 'Red', color: '--tavern-tiefling-1' },
    { label: 'Crimson', color: '--tavern-tiefling-2' },
    { label: 'Purple', color: '--tavern-tiefling-3' },
    { label: 'Blue', color: '--tavern-tiefling-4' },
    { label: 'Fair', color: '--tavern-skin-2' },
  ],
  stone: [
    { label: 'Grey', color: '--tavern-stone-1' },
    { label: 'Slate', color: '--tavern-stone-2' },
    { label: 'Sandstone', color: '--tavern-stone-3' },
    { label: 'Dark grey', color: '--tavern-stone-4' },
  ],
}

export const HAIR = [
  { label: 'Black', color: '--tavern-hair-black' },
  { label: 'Brown', color: '--tavern-hair-brown' },
  { label: 'Auburn', color: '--tavern-hair-auburn' },
  { label: 'Blonde', color: '--tavern-hair-blonde' },
  { label: 'Red', color: '--tavern-hair-red' },
  { label: 'Grey', color: '--tavern-hair-grey' },
  { label: 'White', color: '--tavern-hair-white' },
]

export interface Avatar {
  species: SpeciesId
  cls: ClassId
  /** Index into the species' palette. */
  skin: number
  /** Index into HAIR. Species without hair ignore it. */
  hair: number
}

/** The species entry for an avatar. */
export const speciesOf = (a: Avatar) => SPECIES.find(s => s.id === a.species) ?? SPECIES[0]
/** The colours a species can pick from. */
export const skinsFor = (species: SpeciesId) => PALETTES[(SPECIES.find(s => s.id === species) ?? SPECIES[0]).skins]
/** Species drawn without hair. */
export const HAIRLESS: SpeciesId[] = ['dragonborn', 'goliath']

// A stable number from a name, so a new character gets the same starting look every time
function hash(text: string) {
  let h = 0
  for (const ch of text) h = (h * 31 + ch.codePointAt(0)!) >>> 0
  return h
}

/** The starting look for a character who hasn't picked one: picked from their name. */
export function defaultAvatar(name: string): Avatar {
  const h = hash(name)
  const species = SPECIES[h % SPECIES.length]!.id
  return {
    species,
    cls: CLASSES[(h >>> 4) % CLASSES.length]!.id,
    skin: (h >>> 8) % skinsFor(species).length,
    hair: (h >>> 12) % HAIR.length,
  }
}

const index = (v: unknown, length: number, fallback: number) => {
  const n = Math.round(Number(v))
  return Number.isInteger(n) && n >= 0 && n < length ? n : fallback
}

/** Cleans a look typed on a phone or sent over the network, filling gaps from the name. */
export function cleanAvatar(input: unknown, name: string): Avatar {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const start = defaultAvatar(name)
  const species = SPECIES.find(s => s.id === raw.species)?.id ?? start.species
  const cls = CLASSES.find(c => c.id === raw.cls)?.id ?? start.cls
  return {
    species,
    cls,
    skin: index(raw.skin, skinsFor(species).length, Math.min(start.skin, skinsFor(species).length - 1)),
    hair: index(raw.hair, HAIR.length, start.hair),
  }
}

/** "Dragonborn Sorcerer" */
export function avatarLabel(a: Avatar) {
  return `${speciesOf(a).name} ${CLASSES.find(c => c.id === a.cls)?.name ?? ''}`.trim()
}

export const sameAvatar = (a: Avatar | undefined, b: Avatar | undefined) =>
  !!a && !!b && a.species === b.species && a.cls === b.cls && a.skin === b.skin && a.hair === b.hair
