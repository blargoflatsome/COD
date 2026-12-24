// The tavern itself, drawn pixel by pixel: the back wall, the bar, candles, tankards, and the
// people drinking at it. Colours here are paint, like the sprites, not interface colours.
import type { Avatar } from '#shared/tavern/avatar'
import { sitsAt } from '#shared/tavern/looks'
import { SIDE_FRAME, SPRITE, spriteStrip } from './sprites'

type Ctx = CanvasRenderingContext2D

/** Where the bar's edge crosses a sprite: everything below is hidden behind it. */
export const BAR_EDGE = 47
export const TICK_MS = 90

const INK = '#1d0f0e'
const FOAM = '#fff6dc'

/** Longship sails, one colour a ship. */
export const SAILS = ['#8c2d2c', '#466ac9', '#2f8136', '#b78c41', '#621e78', '#2b8a8a', '#b5562b', '#7a7f86']

/** Paints one block of whole pixels. */
export function px(g: Ctx, colour: string, x: number, y: number, w = 1, h = 1) {
  g.fillStyle = colour
  g.fillRect(Math.round(x), Math.round(y), w, h)
}

/** Draws a picture made of text rows, one `#` per pixel. */
function glyph(g: Ctx, colour: string, x: number, y: number, art: string[]) {
  art.forEach((row, j) => [...row].forEach((c, i) => {
    if (c === '#') px(g, colour, x + i, y + j)
  }))
}

const WORDS = {
  burp: ['#.............', '##..#.#.##.##.', '#.#.#.#.#..#.#', '##..###.#..##.', '...........#..'],
  ahh: ['.#..#...#...#', '#.#.#...#...#', '###.##..##..#', '#.#.#.#.#.#..', '#.#.#.#.#.#.#'],
  urk: ['#.#.....#...#', '#.#.##..#.#.#', '#.#.#...##..#', '#.#.#...##...', '###.#...#.#.#'],
}
const ZED = ['####', '..#.', '.#..', '####']

function bubble(g: Ctx, x: number, y: number, art: string[]) {
  const w = art[0]!.length + 6
  px(g, INK, x, y, w, 11)
  px(g, FOAM, x + 1, y + 1, w - 2, 9)
  px(g, FOAM, x + 2, y + 10, 2, 2)
  glyph(g, INK, x + 3, y + 3, art)
}

function tankard(g: Ctx, x: number, y: number) {
  px(g, INK, x - 1, y, 10, 10)
  px(g, INK, x + 8, y + 2, 4, 6)
  px(g, '#744b30', x + 9, y + 3, 2, 4)
  px(g, INK, x + 8, y + 4, 2, 2)
  px(g, '#996b4a', x, y, 8, 9)
  px(g, '#744b30', x + 3, y, 1, 9)
  px(g, '#744b30', x + 6, y, 2, 9)
  px(g, '#c4935f', x, y, 1, 9)
  px(g, '#818b8b', x, y + 2, 8, 1)
  px(g, '#4a5057', x, y + 7, 8, 1)
  px(g, '#d6e1d3', x + 1, y + 2)
  px(g, FOAM, x - 1, y - 2, 10, 2)
  px(g, FOAM, x + 1, y - 3, 3, 1)
  px(g, FOAM, x + 5, y - 3, 2, 1)
  px(g, '#e3cfa0', x, y - 1, 8, 1)
}

/** The back wall, with or without a shelf of bottles along the top. */
export function drawWall(g: Ctx, w: number, h: number, shelf: boolean) {
  px(g, '#2a1a12', 0, 0, w, h)
  for (let x = 0; x < w; x += 14) {
    px(g, '#1f120c', x, 0, 1, h)
    px(g, '#33211a', x + 1, 0, 1, h)
  }
  if (!shelf) return
  px(g, '#4b2b13', 0, 9, w, 3)
  px(g, INK, 0, 12, w, 1)
  const glass = ['#2f8136', '#8c2d2c', '#466ac9', '#b78c41', '#621e78']
  for (let i = 0, x = 5; x < w - 6; i++, x += 7 + (i * 5) % 6) {
    const c = glass[(i * 3) % 5]!
    px(g, c, x, 3, 4, 6)
    px(g, c, x + 1, 1, 2, 2)
    px(g, '#ffffff55', x, 4, 1, 4)
  }
}

/** The bar top, from `y` down. */
export function drawBar(g: Ctx, w: number, y: number, h: number) {
  px(g, INK, 0, y - 1, w, 1)
  px(g, '#8a5a35', 0, y, w, h)
  px(g, '#a87246', 0, y, w, 1)
  for (let r = 5; r < h - 6; r += 5) px(g, '#5f3a20', 0, y + r, w, 1)
  for (let i = 0; i < w / 9; i++) px(g, '#75492a', (i * 37) % w, y + 2 + (i * 7) % Math.max(1, h - 8), 7, 1)
  px(g, '#4b2b13', 0, y + h - 6, w, 6)
  px(g, INK, 0, y + h - 6, w, 1)
}

/** A lit candle standing at (x, y). Its slow flicker is well under three flashes a second (WCAG 2.3.1). */
export function drawCandle(g: Ctx, x: number, y: number, time: number) {
  const flicker = Math.round(Math.sin(time / 5))
  const glow = g.createRadialGradient(x, y - 8, 2, x, y - 8, 60)
  glow.addColorStop(0, '#ffc95a55')
  glow.addColorStop(1, '#ffc95a00')
  g.fillStyle = glow
  g.fillRect(x - 60, y - 68, 120, 90)
  px(g, '#6d4a00', x - 4, y + 5, 9, 2)
  px(g, '#e5e6c7', x - 1, y - 3, 4, 8)
  px(g, '#c4b59f', x + 2, y - 3, 1, 8)
  px(g, '#ef7e19', x - 1, y - 8 - flicker, 3, 5 + flicker)
  px(g, '#ffe360', x, y - 6, 1, 3)
}

// One drink: [sprite frame, how high the tankard is], two ticks each
const LIFT = [[1, 0], [2, 5], [3, 11], [4, 12], [4, 13], [4, 13], [4, 12], [4, 12], [2, 5], [1, 0]] as const
const DRINK_TICKS = LIFT.length * 2
const REACT_TICKS = 20

export interface PatronState {
  avatar: Avatar
  stage: number
  /** Saves made so far; each rise plays a drink. */
  sips: number
  /** Whether the latest save was kept down. */
  lastResult: boolean | null
}

/** Someone at the bar: their look, how drunk they are, and the drink they're in the middle of. */
export class Patron {
  private strip: HTMLCanvasElement | null = null
  private state: PatronState | null = null
  private queued = 0
  private step = -1
  private reacting = 0
  private wanted = ''
  // So a full bar doesn't sway in time
  private readonly offset = Math.floor(Math.random() * 20)

  /** Takes the latest from the game. Resolves once there's something new to draw. */
  async update(next: PatronState) {
    if (this.state && next.sips > this.state.sips) this.queued += next.sips - this.state.sips
    this.state = { ...next }
    const wanted = JSON.stringify([next.avatar, next.stage])
    if (wanted === this.wanted) return
    this.wanted = wanted
    try {
      const strip = await spriteStrip(next.avatar, next.stage)
      if (this.wanted === wanted) this.strip = strip
    }
    catch {
      this.wanted = '' // try again on the next update; the words beside the picture still say it all
    }
  }

  /** Lifts a tankard for show, outside a game. */
  drink() {
    this.queued++
  }

  get busy() {
    return this.step >= 0 || this.queued > 0 || this.reacting > 0
  }

  tick() {
    if (this.step >= 0) {
      if (++this.step >= DRINK_TICKS) {
        this.step = -1
        if (!this.queued && this.state?.lastResult !== null) this.reacting = REACT_TICKS
      }
    }
    else if (this.queued) {
      this.queued--
      this.reacting = 0
      this.step = 0
    }
    else if (this.reacting) this.reacting--
  }

  /** Draws them with the sprite's top-left corner at (x, y). `still` holds one pose per state. */
  draw(g: Ctx, x: number, y: number, time: number, still: boolean, mug = true) {
    if (!this.strip || !this.state) return
    const { stage, avatar, lastResult } = this.state
    const t = still ? 0 : time + this.offset
    const lift = this.step >= 0 ? LIFT[still ? 4 : this.step >> 1]! : null
    let dx = 0
    let dy = sitsAt(avatar.species)
    if (stage === 2 || stage === 3) dx = Math.round(Math.sin(t / 7) * 2)
    if (stage === 4) dy += 2 + (Math.sin(t / 4) > 0 ? 1 : 0)
    if (stage === 5) dy += 9 + (Math.sin(t / 10) > 0 ? 1 : 0)
    const frame = lift ? lift[0] : t % 16 < 8 ? 0 : 1

    g.save()
    g.beginPath()
    g.rect(x - 10, y - 20, SPRITE + 20, BAR_EDGE + 20)
    g.clip()
    g.drawImage(this.strip, frame * SPRITE, 0, SPRITE, SPRITE, x + dx, y + dy, SPRITE, SPRITE)
    if (stage === 1 || stage === 2) {
      px(g, '#d9534f99', x + dx + 26, y + dy + 27, 3, 2)
      px(g, '#d9534f99', x + dx + 35, y + dy + 27, 3, 2)
    }
    g.restore()

    if (stage === 4 && !lift) this.vomit(g, x, y, y + dy + 31, t, still)
    if (lift) tankard(g, x + 28 + dx, y + dy + 43 - lift[1])
    else if (stage === 5) {
      g.save()
      g.translate(x + 50, y + BAR_EDGE + 7)
      g.rotate(Math.PI / 2)
      tankard(g, -8, 0)
      g.restore()
    }
    else if (mug) tankard(g, x + 41, y + BAR_EDGE - 5)

    if (this.reacting) bubble(g, x + 36, y + Math.max(0, dy) + 2, lastResult ? WORDS.ahh : WORDS.urk)
    else if (stage === 5) {
      const drift = still ? 6 : t % 24
      glyph(g, FOAM, x + 42, Math.round(y + 24 - drift / 4), ZED)
      if (drift > 8) glyph(g, FOAM, x + 48, Math.round(y + 17 - drift / 4), ZED)
    }
    else if (!lift && (stage === 2 || stage === 3) && (still || t % 50 < 18)) bubble(g, x + 35, y + Math.max(0, dy) + 3, WORDS.burp)
  }

  /** Draws them side-on in a chair, the sprite's top-left corner at (x, y), facing right or `flip`ped left. */
  drawSeated(g: Ctx, x: number, y: number, flip: boolean) {
    if (!this.strip) return
    g.save()
    g.translate(flip ? x + SPRITE : x, y)
    if (flip) g.scale(-1, 1)
    g.drawImage(this.strip, SIDE_FRAME * SPRITE, 0, SPRITE, SPRITE, 0, 0, SPRITE, SPRITE)
    g.restore()
  }

  private vomit(g: Ctx, x: number, y: number, mouth: number, t: number, still: boolean) {
    const drop = y + BAR_EDGE - mouth + 4
    px(g, '#5f7d1f', x + 30, mouth, 5, drop)
    px(g, '#9bbf3b', x + 31, mouth, 2, drop)
    px(g, '#5f7d1f', x + 24, y + BAR_EDGE + 3, 17, 4)
    px(g, '#9bbf3b', x + 26, y + BAR_EDGE + 3, 12, 2)
    if (!still) px(g, '#c5dd74', x + 31, mouth + (t % 12), 2, 2)
  }
}
