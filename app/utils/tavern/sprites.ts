// Draws a character's pixel art: stacks its LPC layers and swaps their colours (looks.ts says which).
import type { Avatar } from '#shared/tavern/avatar'
import { DRAWN_IN, layersFor, type Layer } from '#shared/tavern/looks'
import atlas from '#shared/tavern/lpc.json'

export const SPRITE = 64
/** Frames in each strip: two sitting still, three lifting a tankard, then side-on in a chair, facing right. */
export const FRAMES = 6
export const SIDE_FRAME = 5

const rows = new Map(atlas.map((l, i) => [l.name, i]))
let sheet: Promise<HTMLImageElement> | undefined

function loadSheet() {
  sheet ??= new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => {
      sheet = undefined // so the next character drawn tries again
      reject(new Error('The tavern sprites did not load.'))
    }
    img.src = '/images/tavern/lpc.webp'
  })
  return sheet
}

const pack = (hex: string) => Number.parseInt(hex, 16)

function recolour(g: CanvasRenderingContext2D, layer: Layer) {
  if (!layer.from || !layer.to) return
  const to = layer.to.split(' ').map(pack)
  const swap = new Map(DRAWN_IN[layer.from].split(' ').map((hex, i) => [pack(hex), to[i]!]))
  const image = g.getImageData(0, 0, SPRITE * FRAMES, SPRITE)
  const d = image.data
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue
    const colour = swap.get((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!)
    if (colour === undefined) continue
    d[i] = colour >> 16
    d[i + 1] = (colour >> 8) & 255
    d[i + 2] = colour & 255
  }
  g.putImageData(image, 0, 0)
}

const strips = new Map<string, Promise<HTMLCanvasElement>>()

async function draw(avatar: Avatar, stage: number) {
  const img = await loadSheet()
  const make = () => Object.assign(document.createElement('canvas'), { width: SPRITE * FRAMES, height: SPRITE })
  const out = make()
  const layerCanvas = make()
  const g = layerCanvas.getContext('2d', { willReadFrequently: true })!
  for (const layer of layersFor(avatar, stage)) {
    g.clearRect(0, 0, SPRITE * FRAMES, SPRITE)
    g.drawImage(img, 0, rows.get(layer.name)! * SPRITE, SPRITE * FRAMES, SPRITE, 0, 0, SPRITE * FRAMES, SPRITE)
    recolour(g, layer)
    out.getContext('2d')!.drawImage(layerCanvas, 0, 0)
  }
  return out
}

/** A character's frames at a drunk stage, side by side. Kept, so everyone is only drawn once. */
export function spriteStrip(avatar: Avatar, stage: number) {
  const key = [avatar.species, avatar.cls, avatar.skin, avatar.hair, stage].join()
  let strip = strips.get(key)
  if (!strip) {
    strip = draw(avatar, stage)
    strip.catch(() => strips.delete(key))
    strips.set(key, strip)
  }
  return strip
}
