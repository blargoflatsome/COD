// Bronze Horde's shared screen, drawn pixel by pixel: a coast of 18 villages, and a longship for
// everyone on the way to 100. Colours here are paint, like the sprites, not interface colours.
import { VILLAGES } from '#shared/tavern/bronze'
import type { Avatar } from '#shared/tavern/avatar'
import { sitsAt } from '#shared/tavern/looks'
import { BAR_EDGE, px } from './scene'
import { SPRITE, spriteStrip } from './sprites'

type Ctx = CanvasRenderingContext2D

export const COAST = 44
export const LANE = 46
const SHIP = 64
const INK = '#1d0f0e'
const SAILS = ['#8c2d2c', '#466ac9', '#2f8136', '#b78c41', '#621e78', '#2b8a8a', '#b5562b', '#7a7f86']

/** The coast, with the first `raided` villages on fire. */
export function drawCoast(g: Ctx, w: number, raided: number, time: number) {
  px(g, '#1b2436', 0, 0, w, COAST)
  px(g, '#2a3850', 0, 14, w, COAST - 14)
  for (let x = 0; x < w; x += 2) {
    const h = 9 + Math.round(4 * Math.sin(x / 17) + 3 * Math.sin(x / 7.3))
    px(g, '#1f3a2c', x, COAST - 10 - h, 2, h + 10)
  }
  px(g, '#c8a468', 0, COAST - 5, w, 4)
  px(g, '#8f6f3f', 0, COAST - 1, w, 1)
  const step = w / VILLAGES
  for (let i = 0; i < VILLAGES; i++) {
    const x = Math.round(step * (i + 0.5)) - 4
    const y = COAST - 14 + (i * 5) % 3
    const burning = i < raided
    px(g, INK, x - 1, y - 1, 10, 10)
    px(g, burning ? '#3a2a22' : '#b89468', x, y + 3, 8, 6)
    px(g, burning ? '#5a2a1a' : '#8a5a35', x, y, 8, 3)
    px(g, INK, x + 3, y + 5, 2, 4)
    if (!burning) continue
    // Slow enough to stay well under three flashes a second (WCAG 2.3.1)
    const f = Math.round(Math.sin(time / 5 + i))
    px(g, '#ef7e19', x + 1, y - 5 - f, 6, 6 + f)
    px(g, '#ffe360', x + 3, y - 3, 2, 4)
    px(g, '#8a8f96', x + 3, y - 10 - f, 2, 2)
  }
}

/** One ship's stretch of water, from `y` down, with a marker every quarter of the way. */
export function drawWater(g: Ctx, w: number, y: number, time: number) {
  px(g, '#16384a', 0, y, w, LANE)
  px(g, '#0f2a39', 0, y + LANE - 1, w, 1)
  for (let i = 0; i < w / 16; i++) {
    const x = ((i * 47 + y * 3 - Math.floor(time / 3)) % w + w) % w
    px(g, '#2f6178', x, y + 8 + (i * 13) % (LANE - 12), 6, 1)
  }
  for (const part of [0.25, 0.5, 0.75]) px(g, '#54859a', Math.round(shipX(w, part * 100) + SHIP), y + LANE - 6, 1, 5)
  // 100: the hoard on the far shore
  px(g, '#c8a468', w - 9, y, 9, LANE)
  px(g, INK, w - 9, y + 26, 9, 10)
  px(g, '#744b30', w - 8, y + 30, 8, 5)
  px(g, '#f0ae3a', w - 8, y + 27, 8, 3)
}

const shipX = (w: number, score: number) => Math.max(0, w - SHIP - 11) * score / 100

/** A longship with its captain aboard. It rows towards its score a little each step. */
export class Longship {
  private strip: HTMLCanvasElement | null = null
  private wanted = ''
  private avatar: Avatar | null = null
  private score = 0
  private at: number | null = null

  async update(avatar: Avatar, score: number) {
    this.score = score
    this.at ??= score
    this.avatar = avatar
    const wanted = JSON.stringify(avatar)
    if (wanted === this.wanted) return
    this.wanted = wanted
    try {
      const strip = await spriteStrip(avatar, 0)
      if (this.wanted === wanted) this.strip = strip
    }
    catch {
      this.wanted = '' // try again on the next update; the names beside the picture still say it all
    }
  }

  draw(g: Ctx, w: number, y: number, lane: number, time: number, still: boolean) {
    const at = this.at ?? this.score
    const left = this.score - at
    this.at = still || Math.abs(left) < 0.5 ? this.score : at + Math.sign(left) * Math.max(0.5, Math.abs(left) / 14)
    const x = Math.round(shipX(w, this.at))
    const bob = still ? 0 : Math.round(Math.sin(time / 8 + lane * 2))
    const deck = y + 31 + bob
    const sail = SAILS[lane % SAILS.length]!

    px(g, '#744b30', x + 13, y + 2 + bob, 2, 30)
    px(g, INK, x + 2, y + 4 + bob, 24, 21)
    for (let i = 0; i < 4; i++) px(g, i % 2 ? '#e5d9b8' : sail, x + 3 + i * 6, y + 5 + bob, i === 3 ? 4 : 6, 19)

    if (this.strip && this.avatar) {
      g.save()
      g.beginPath()
      g.rect(x, y, SPRITE, deck - y)
      g.clip()
      g.drawImage(this.strip, 0, 0, SPRITE, SPRITE, x + 6, deck - BAR_EDGE + sitsAt(this.avatar.species), SPRITE, SPRITE)
      g.restore()
    }

    px(g, INK, x + 1, deck - 1, 60, 11)
    px(g, '#8a5a35', x + 2, deck, 58, 5)
    px(g, '#5f3a20', x + 5, deck + 5, 52, 4)
    // Prow and stern
    px(g, INK, x + 56, deck - 13, 6, 14)
    px(g, '#8a5a35', x + 57, deck - 12, 4, 13)
    px(g, INK, x + 58, deck - 14, 6, 5)
    px(g, '#b78c41', x + 59, deck - 13, 4, 3)
    px(g, INK, x, deck - 7, 4, 8)
    px(g, '#8a5a35', x + 1, deck - 6, 2, 7)
    for (let i = 0; i < 6; i++) {
      px(g, INK, x + 7 + i * 8, deck + 1, 6, 6)
      px(g, i % 2 ? '#e5d9b8' : sail, x + 8 + i * 8, deck + 2, 4, 4)
      px(g, '#f0ae3a', x + 9 + i * 8, deck + 3, 2, 2)
    }
    px(g, '#9cc4d1', x - 2, deck + 9, 64, 1)
  }
}
