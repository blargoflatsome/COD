// Which pixel-art layers make up a character (Tavern Games spec "Avatar art"). Plain data and
// lookups; the drawing is in app/utils/tavern/. Layer names are the ones in scripts/lpc-atlas.mjs.
import { HAIR, HAIRLESS, skinsFor, type Avatar, type ClassId, type SpeciesId } from './avatar'

/** The colours a sheet was drawn in, which a recolour swaps for another ramp of six. */
export const DRAWN_IN = {
  skin: '271920 99423c cc8665 e4a47c f9d5ba faece7',
  // Orc and lizard heads
  green: '140c09 09320b 19541d 228236 39aa4e 53bf71',
  hair: '260d14 6a1108 a42600 bf4000 e55600 ff8a00',
  cloth: '281820 4d4a5d 958080 c4b59f e5e6c7 ffffff',
  leather: '2b1c1d 311210 4b2b13 704325 75502d 9a6f37',
  metal: '1d131e 4d4a5d 726b7e 867e7f c4b59f ffffff',
}

// Dyes for clothes, from the LPC generator's cloth and metal palettes
const DYE = {
  red: '1d131e 400b1f 651117 82171c ab1e1e cd2429',
  black: '000000 101414 1c2222 22282a 2a3034 4a5057',
  purple: '180716 13112d 261044 411357 621e78 813089',
  blue: '180716 281e41 322d6a 3c49ad 466ac9 61a0ef',
  forest: '09131d 07391d 0b1f25 0b2b28 134507 1b5502',
  green: '101820 192832 0b5c2f 214437 2f8136 64a42c',
  brown: '1d131e 411e05 4b2b13 62351c 744b30 996b4a',
  orange: '301723 5f1d1b 9c3f23 d75b1a ef7e19 ffa749',
  tan: '3e2613 684415 986a20 b78c41 b7996a cfc587',
  grey: '0e0e18 201e2b 373340 585561 797580 a2a0a4',
  gold: '2e2533 6d4a00 966600 dc6f35 ffc95a ffff61',
}

export interface Layer {
  name: string
  /** Swap `from`'s colours for `to`'s. Without it the layer is drawn as it is. */
  from?: keyof typeof DRAWN_IN
  to?: string
}
/** Where a layer sits, back to front. */
type Depth = 'behind' | 'body' | 'clothes' | 'neck' | 'head' | 'ears' | 'beard' | 'hair' | 'horns' | 'front' | 'hat'
const ORDER: Depth[] = ['behind', 'body', 'clothes', 'neck', 'head', 'beard', 'hair', 'ears', 'horns', 'front', 'hat']
type Outfit = Partial<Record<Depth, Layer[]>>

const cloth = (name: string, to: string): Layer => ({ name, from: 'cloth', to })
// LPC keeps sleeves apart from the shirt
const shirt = (dye: string) => [cloth('shirt', dye), cloth('sleeves', dye)]

const OUTFITS: Record<ClassId, Outfit> = {
  barbarian: { clothes: [cloth('mantle', DYE.brown)], neck: [{ name: 'beads' }] },
  bard: { clothes: shirt(DYE.red), hat: [{ name: 'cap' }, { name: 'feather' }] },
  cleric: { behind: [{ name: 'cape-back' }], clothes: [{ name: 'chainmail' }], neck: [{ name: 'cross' }], front: [{ name: 'cape-front' }] },
  druid: { behind: [cloth('rags-back', DYE.green)], clothes: [...shirt(DYE.brown), cloth('mantle', DYE.forest)], front: [cloth('rags-front', DYE.green)] },
  fighter: { clothes: [{ name: 'plate' }, { name: 'pauldrons' }] },
  monk: { clothes: [cloth('vneck', DYE.orange), { name: 'sash' }] },
  paladin: { behind: [cloth('cape-back', DYE.red)], clothes: [{ name: 'plate', from: 'metal', to: DYE.gold }], front: [cloth('cape-front', DYE.red), { name: 'cape-clip' }] },
  ranger: { clothes: [...shirt(DYE.tan), { name: 'leather' }], hat: [cloth('hood', DYE.green)] },
  rogue: { clothes: [...shirt(DYE.grey), { name: 'leather', from: 'leather', to: DYE.black }], hat: [cloth('hood', DYE.grey)] },
  sorcerer: { behind: [cloth('rags-back', DYE.black)], clothes: shirt(DYE.red), neck: [{ name: 'star' }], front: [cloth('rags-front', DYE.black)] },
  warlock: { clothes: shirt(DYE.black), neck: [{ name: 'charm' }], hat: [cloth('hood', DYE.purple)] },
  wizard: { clothes: shirt(DYE.blue), hat: [{ name: 'wizard-hat' }, { name: 'wizard-trim' }] },
}

interface Build {
  /** Green heads (orc, lizard) have no drunk faces; only the human ones do. */
  head: 'head-human' | 'head-small' | 'head-orc' | 'head-lizard'
  hair?: string
  /** Extra layers in the character's own skin or hair colour, or as drawn. */
  skin?: Partial<Record<Depth, string[]>>
  beard?: string[]
  plain?: Partial<Record<Depth, string[]>>
  /** How far down they sit, in sprite pixels: short folk barely clear the bar. */
  sits: number
}
const BUILDS: Record<SpeciesId, Build> = {
  human: { head: 'head-human', hair: 'hair-plain', sits: 0 },
  elf: { head: 'head-human', hair: 'hair-straight', skin: { ears: ['ears-long'] }, sits: 0 },
  dwarf: { head: 'head-human', hair: 'hair-messy', beard: ['beard-long', 'moustache'], sits: 4 },
  halfling: { head: 'head-small', hair: 'hair-curly', sits: 7 },
  gnome: { head: 'head-small', hair: 'hair-balding', skin: { head: ['nose-large'], ears: ['ears-medium'] }, beard: ['beard-trimmed'], sits: 8 },
  orc: { head: 'head-orc', hair: 'hair-dreads', sits: -2 },
  dragonborn: { head: 'head-lizard', sits: -2 },
  tiefling: { head: 'head-human', hair: 'hair-parted', plain: { horns: ['horns'] }, sits: 0 },
  goliath: { head: 'head-human', sits: -4 },
  aasimar: { head: 'head-human', hair: 'hair-straight', plain: { behind: ['wings-back'], front: ['wings-front'] }, sits: 0 },
}

/** How far down a species sits behind the bar, in sprite pixels. */
export const sitsAt = (species: SpeciesId) => BUILDS[species].sits

// The LPC drunk faces, by stage: steady, red cheeks, sways, green, vomits, passed out
const FACES = [null, 'face-blush', 'face-blush', 'face-shame', 'face-sad', 'face-closed'] as const

/** Mixes a skin ramp towards sickly green (stages "Turns green" and "Vomits"). */
export function sickly(ramp: string) {
  return ramp.split(' ').map((hex, i) => {
    if (!i) return hex
    const [r, g, b] = [0, 2, 4].map(at => Number.parseInt(hex.slice(at, at + 2), 16)) as [number, number, number]
    return [r * 0.6 + 30, g * 0.75 + 48, b * 0.55 + 22].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
  }).join(' ')
}

/** A character's layers, back to front, at a drunk stage. */
export function layersFor(a: Avatar, stage: number): Layer[] {
  const build = BUILDS[a.species]
  const outfit = OUTFITS[a.cls]
  const skins = skinsFor(a.species)
  const base = (skins[a.skin] ?? skins[0]!).ramp
  const skin = stage === 3 || stage === 4 ? sickly(base) : base
  const hair = (HAIR[a.hair] ?? HAIR[0]!).ramp
  const human = build.head === 'head-human' || build.head === 'head-small'
  const face = FACES[stage]
  const hooded = outfit.hat?.some(l => l.name === 'hood') ?? false

  const inSkin = (name: string): Layer => ({ name, from: 'skin', to: skin })
  const inHair = (name: string): Layer => ({ name, from: 'hair', to: hair })
  const at: Record<Depth, Layer[]> = {
    behind: [],
    body: [inSkin('body'), cloth('trousers', DYE.brown)],
    clothes: [],
    neck: [],
    head: [human ? inSkin(build.head) : { name: build.head, from: 'green', to: skin }, ...(human && face ? [inSkin(face)] : [])],
    ears: [],
    beard: (build.beard ?? []).map(inHair),
    // Hats and hoods are drawn for a bare head: hair would poke through
    hair: build.hair && !outfit.hat && !HAIRLESS.includes(a.species) ? [inHair(build.hair)] : [],
    horns: [],
    front: [],
    hat: [],
  }
  for (const depth of ORDER) {
    if (!(hooded && depth === 'ears')) at[depth].push(...(build.skin?.[depth] ?? []).map(inSkin))
    at[depth].push(...(build.plain?.[depth] ?? []).map(name => ({ name })), ...(outfit[depth] ?? []))
  }
  return ORDER.flatMap(depth => at[depth])
}
