// How a character looks at the tavern table (Tavern Games spec "Avatars").
// Species and classes are the common ones from the D&D Player's Handbook. The pictures are LPC
// pixel art (looks.ts), recoloured pixel by pixel, so each colour is a ramp of six hex shades from
// outline to highlight. Most are the LPC generator's own.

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

/** Each palette's colours, in picker order. */
export const PALETTES: Record<Palette, { label: string, ramp: string }[]> = {
  skin: [
    { label: 'Pale', ramp: '271920 99423c cc8665 e4a47c f9d5ba faece7' },
    { label: 'Fair', ramp: '281716 8a3a35 c07a50 dd9a68 f0c094 f9dfc0' },
    { label: 'Tan', ramp: '271920 442725 7f4c31 ae6b3f d38b59 e4a47c' },
    { label: 'Brown', ramp: '1a1213 442725 644133 7f4c31 ae6b3f d38b59' },
    { label: 'Dark brown', ramp: '000000 1a1213 2e1f1c 442725 603429 7f4c31' },
  ],
  orc: [
    { label: 'Green', ramp: '271920 314829 456238 5f874d 86b278 adcca6' },
    { label: 'Dark green', ramp: '011708 02280e 06410e 255e1d 508a48 509e59' },
    { label: 'Grey', ramp: '0f0f11 36363f 55585f 6a6e74 909699 b8bbbc' },
    { label: 'Olive', ramp: '1a1608 3d3a18 5c5826 807a3c a8a25c cdc88c' },
  ],
  scale: [
    { label: 'Red', ramp: '1a0708 4a1012 7c1d1a a83226 cf5038 ee8560' },
    { label: 'Gold', ramp: '200808 552b15 ac5d1f e09e2b fccf56 ffe67d' },
    { label: 'Blue', ramp: '0b1026 1c2f5c 2c5288 3f72ad 6a9fd0 a5cdea' },
    { label: 'Green', ramp: '140c09 09320b 19541d 228236 39aa4e 53bf71' },
    { label: 'Bronze', ramp: '1e0f08 4a2813 744420 a36c33 c8924e e8bf80' },
    { label: 'Silver', ramp: '17181c 41464f 6f7780 9aa3ac c3cad0 eef2f4' },
    { label: 'Black', ramp: '040510 0a0e1b 1b1d2a 2b2d3a 454856 6e7280' },
    { label: 'White', ramp: '17171a 5a5a62 8f9498 bfc3c4 e2e2de fafaf6' },
  ],
  tiefling: [
    { label: 'Red', ramp: '22080c 5c1520 8e2a2e b13c3c d2625a f09a86' },
    { label: 'Crimson', ramp: '16050a 3e0d17 641a22 8e2a2e ad4240 cf7060' },
    { label: 'Purple', ramp: '180d26 3c2157 5f3a7c 855397 a97cbb d3b0dc' },
    { label: 'Blue', ramp: '10122a 252f63 3a4a8c 5266ad 8095d0 b4c4ee' },
    { label: 'Fair', ramp: '281716 8a3a35 c07a50 dd9a68 f0c094 f9dfc0' },
  ],
  stone: [
    { label: 'Grey', ramp: '141416 3d3f44 63666b 85888b a8aaa8 cfd0cb' },
    { label: 'Slate', ramp: '12151a 343c46 56606b 77838e 9ba7b0 c4cdd3' },
    { label: 'Sandstone', ramp: '1f1814 51443a 7d6c5b a08e78 c2b196 e2d6bf' },
    { label: 'Dark grey', ramp: '0c0c0d 2a2927 45423f 625e59 827d76 a5a098' },
  ],
}

export const HAIR = [
  { label: 'Black', ramp: '000000 080a0a 101414 1c2222 31313e 4a5057' },
  { label: 'Brown', ramp: '1a0e04 301b07 60350f 7d4513 ae682a c88d58' },
  { label: 'Auburn', ramp: '260d14 3e111a 73171e 9e1f1f c7341b e74716' },
  { label: 'Blonde', ramp: '331313 552b15 ac5d1f e09e2b fccf56 ffe67d' },
  { label: 'Red', ramp: '260d14 6a1108 a42600 bf4000 e55600 ff8a00' },
  { label: 'Grey', ramp: '0e0e0e 292929 4b4b4b 777777 aaaaaa d9d9d9' },
  { label: 'White', ramp: '1d1d21 484e57 8b9498 b8bbbc d8dcdc ffffff' },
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
/** A look in words: "Elf wizard". */
export const lookOf = (a: Avatar) => `${speciesOf(a).name} ${(CLASSES.find(c => c.id === a.cls) ?? CLASSES[0]).name.toLowerCase()}`
/** The colours a species can pick from. */
export const skinsFor = (species: SpeciesId) => PALETTES[(SPECIES.find(s => s.id === species) ?? SPECIES[0]).skins]
/** The middle shade of a ramp, for the colour picker's dots. */
export const swatch = (ramp: string) => `#${ramp.split(' ')[3]}`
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
