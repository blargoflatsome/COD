// Packs the LPC (Liberated Pixel Cup) sprites the Tavern uses into one image, and writes the
// credits that go with them. Run it after changing LAYERS: node scripts/lpc-atlas.mjs
import { mkdir, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

const REPO = 'https://raw.githubusercontent.com/liberatedpixelcup/Universal-LPC-Spritesheet-Character-Generator/master/'
const SIZE = 64
// Rows of a sheet: facing the viewer, and facing right
const FRONT = 2
const RIGHT = 3
// [animation, column, row]. Two for sitting still, three for lifting a tankard, then side-on in a chair.
const FRAMES = [['idle', 0, FRONT], ['idle', 1, FRONT], ['thrust', 1, FRONT], ['thrust', 2, FRONT], ['thrust', 3, FRONT], ['sit', 2, RIGHT]]
// Capes and necklaces have no sitting frames: they use this one, moved to where the seated body is
const STANDING = ['idle', 0, RIGHT]
const SEATED_BY = { x: 3, y: 1 }

// name in our code: [path in the repo, ready-made colour file if the sheet has them]
const LAYERS = {
  'body': ['body/bodies/male'],
  'wings-back': ['body/wings/feathered/adult/bg', 'white'],
  'wings-front': ['body/wings/feathered/adult/fg', 'white'],
  'head-human': ['head/heads/human/male'],
  'head-small': ['head/heads/human/male_small'],
  'head-orc': ['head/heads/orc/male'],
  'head-lizard': ['head/heads/lizard/male'],
  'face-blush': ['head/faces/male/blush'],
  'face-shame': ['head/faces/male/shame'],
  'face-sad': ['head/faces/male/sad'],
  'face-closed': ['head/faces/male/closed'],
  'ears-long': ['head/ears/long/adult'],
  'ears-medium': ['head/ears/medium/adult'],
  'nose-large': ['head/nose/large/adult'],
  'horns': ['head/horns/curled/adult'],
  'beard-long': ['beards/beard/winter/male'],
  'beard-trimmed': ['beards/beard/trimmed'],
  'moustache': ['beards/mustache/walrus'],
  'hair-plain': ['hair/plain/adult'],
  'hair-straight': ['hair/long_straight/adult'],
  'hair-messy': ['hair/long_messy/adult'],
  'hair-curly': ['hair/curly_short/adult'],
  'hair-balding': ['hair/balding/adult'],
  'hair-parted': ['hair/parted3/adult'],
  'hair-dreads': ['hair/dreadlocks_long/adult'],
  'trousers': ['legs/pants/male'],
  'shirt': ['torso/clothes/shortsleeve/shortsleeve/male'],
  'sleeves': ['torso/clothes/longsleeve/longsleeves2/male'],
  'vneck': ['torso/clothes/sleeveless/sleeveless2_vneck/male'],
  'chainmail': ['torso/chainmail/male'],
  'leather': ['torso/armour/leather/male'],
  'plate': ['torso/armour/plate/male'],
  'sash': ['torso/waist/obi/male', 'brown'],
  'pauldrons': ['shoulders/pauldrons/male'],
  'mantle': ['shoulders/mantal/male'],
  'cape-back': ['cape/solid/bg'],
  'cape-front': ['cape/solid/fg'],
  'rags-back': ['cape/tattered/bg'],
  'rags-front': ['cape/tattered/fg'],
  'cape-clip': ['neck/capeclip/male', 'yellow'],
  'beads': ['neck/necklace/beaded_large/male', 'bronze'],
  'cross': ['neck/amulet/cross/male', 'brass_red'],
  'star': ['neck/charm/star/male', 'gold'],
  'charm': ['neck/charm/oval/male', 'gold'],
  'hood': ['hat/cloth/hood/adult'],
  'cap': ['hat/cloth/leather_cap/adult', 'maroon'],
  'feather': ['hat/cloth/leather_cap/feather/adult', 'yellow'],
  'wizard-hat': ['hat/magic/celestial/adult', 'blue'],
  'wizard-trim': ['hat/magic/celestial/trim/adult', 'gold'],
}

async function get(path, optional = false) {
  const res = await fetch(REPO + path)
  if (optional && res.status === 404) return null
  if (!res.ok) throw new Error(`${res.status} for ${path}`)
  return Buffer.from(await res.arrayBuffer())
}

/** Reads a quoted CSV: the credits' notes hold commas and line breaks. */
function parseCsv(text) {
  const rows = [[]]
  for (const [, quoted, plain, end] of text.matchAll(/\s*(?:"((?:[^"]|"")*)"[^\S\n]*|([^",\n]*))(,|\r?\n|$)/g)) {
    rows.at(-1).push((quoted ?? plain).replaceAll('""', '"').trim())
    if (end !== ',') rows.push([])
  }
  return rows
}

const list = text => text.split(',').map(s => s.trim()).filter(Boolean)
// Licences we can use without sharing our own art under the same terms
const OPEN = ['CC0', 'CC-BY 4.0', 'CC-BY 3.0+', 'CC-BY 3.0', 'OGA-BY 4.0', 'OGA-BY 3.0+', 'OGA-BY 3.0']

const csv = parseCsv((await get('CREDITS.csv')).toString('utf8'))
const names = Object.keys(LAYERS)
const credits = names.map((name) => {
  const path = LAYERS[name][0]
  const rows = csv.filter(r => /\/(idle|thrust|sit)[./]/.test(r[0] ?? '') && r[0].replace('${head}', 'male').startsWith(`${path}/`))
  if (!rows.length) throw new Error(`No credits for ${path}`)
  const licence = OPEN.find(l => rows.every(r => list(r[3]).includes(l)))
  if (!licence) throw new Error(`${path} is only offered under: ${rows[0][3]}`)
  return {
    name,
    path,
    licence,
    authors: [...new Set(rows.flatMap(r => list(r[2])))],
    urls: [...new Set(rows.flatMap(r => list(r[4])))],
  }
})

const strips = await Promise.all(names.map(async (name, row) => {
  const [path, colour] = LAYERS[name]
  const sheets = {}
  for (const anim of ['idle', 'thrust', 'sit']) sheets[anim] = await get(`spritesheets/${path}/${anim}${colour ? `/${colour}` : ''}.png`, anim === 'sit')
  return Promise.all(FRAMES.map(async (frame, i) => {
    const moved = !sheets[frame[0]]
    const [anim, col, from] = moved ? STANDING : frame
    const { x, y } = moved ? SEATED_BY : { x: 0, y: 0 }
    return {
      // Cut short on the sides it moves towards, so it stays inside its own frame
      input: await sharp(sheets[anim]).extract({ left: col * SIZE, top: from * SIZE, width: SIZE - x, height: SIZE - y }).png().toBuffer(),
      left: i * SIZE + x,
      top: row * SIZE + y,
    }
  }))
}))

await mkdir('public/images/tavern', { recursive: true })
const out = await sharp({ create: { width: FRAMES.length * SIZE, height: names.length * SIZE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(strips.flat())
  .webp({ lossless: true })
  .toFile('public/images/tavern/lpc.webp')
await writeFile('shared/tavern/lpc.json', `${JSON.stringify(credits, null, 2)}\n`)
console.log(`${names.length} layers, ${Math.round(out.size / 1024)} KB`)
