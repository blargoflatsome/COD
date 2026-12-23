import { describe, expect, it } from 'vitest'
import { CLASSES, HAIR, SPECIES, skinsFor } from './avatar'
import { DRAWN_IN, layersFor } from './looks'
import atlas from './lpc.json'

const inAtlas = new Set(atlas.map(l => l.name))
const RAMP = /^[0-9a-f]{6}( [0-9a-f]{6}){5}$/

describe('looks', () => {
  it('only uses layers that are in the sprite sheet, in full ramps', () => {
    for (const s of SPECIES) {
      for (const c of CLASSES) {
        for (let stage = 0; stage < 6; stage++) {
          for (const l of layersFor({ species: s.id, cls: c.id, skin: 0, hair: 0 }, stage)) {
            expect(inAtlas, `${s.id} ${c.id}`).toContain(l.name)
            if (l.from) expect(l.to).toMatch(RAMP)
          }
        }
      }
    }
  })

  it('has six shades for every skin, hair and drawn colour', () => {
    const ramps = [...SPECIES.flatMap(s => skinsFor(s.id)), ...HAIR].map(c => c.ramp)
    for (const r of [...ramps, ...Object.values(DRAWN_IN)]) expect(r).toMatch(RAMP)
  })

  it('credits every layer under a licence without share-alike', () => {
    for (const l of atlas) {
      expect(l.authors.length, l.name).toBeGreaterThan(0)
      expect(l.licence).toMatch(/^(CC0|CC-BY \d|OGA-BY \d)/)
    }
  })

  it('goes green at Turns green and Vomits, then back when passed out', () => {
    const skinAt = (stage: number) => layersFor({ species: 'human', cls: 'monk', skin: 0, hair: 0 }, stage).find(l => l.name === 'body')!.to
    expect(skinAt(3)).not.toBe(skinAt(0))
    expect(skinAt(4)).toBe(skinAt(3))
    expect(skinAt(5)).toBe(skinAt(0))
  })
})
