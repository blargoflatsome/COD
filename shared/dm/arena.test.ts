import { describe, expect, it } from 'vitest'
import { act, type Arena, type ArenaAction, type Attitude } from './arena'

/** Ava (1) and Ben (2), with Ava's Attitude and whoever has Favor. */
const arena = (attitude: Attitude = 'Hostile', favor: number | null = null): Arena => ({
  fighters: [{ id: 1, name: 'Ava', attitude }, { id: 2, name: 'Ben', attitude: 'Friendly' }],
  favor,
})
const after = (from: Arena, action: ArenaAction) => {
  const next = act(from, action).arena
  return [next.fighters.find(f => f.id === 1)?.attitude, next.favor]
}

describe('Favor of the Crowd', () => {
  it.each(['critical', 'drop', 'perform'] as const)('is taken from whoever has it by: %s', (type) => {
    expect(after(arena('Hostile', 2), { type, fighter: 1 })).toEqual(['Hostile', 1])
  })
  it.each([
    ['fail', 1, 'Hostile', null],
    ['fail', 2, 'Hostile', 2],
    ['fumble', 1, 'Indifferent', null],
    ['fumble', 2, 'Indifferent', 2],
    ['remove', 1, undefined, null],
    ['remove', 2, undefined, 2],
  ] as const)('%s by Ava when fighter %i has it', (type, favor, attitude, left) => {
    expect(after(arena('Hostile', favor), { type, fighter: 1 })).toEqual([attitude, left])
  })
  it.each(['stabilize', 'bonus', 'advantage'] as const)('is gone once spent on: %s', (on) => {
    expect(after(arena('Hostile', 1), { type: 'spend', fighter: 1, on })).toEqual(['Hostile', null])
  })
  it('can only be spent by whoever has it', () => {
    expect(after(arena('Hostile', 2), { type: 'spend', fighter: 1, on: 'excite' })).toEqual(['Hostile', 2])
  })
})

describe('Attitude of the Crowd', () => {
  it.each([
    ['Indifferent', 'Hostile', null],
    ['Hostile', 'Friendly', null],
    ['Friendly', 'Friendly', 1],
  ] as const)('Excite the Crowd on %s gives %s', (from, to, favor) => {
    expect(after(arena(from, 1), { type: 'spend', fighter: 1, on: 'excite' })).toEqual([to, favor])
  })
  it.each([
    ['Indifferent', 'Friendly', 'Friendly'],
    ['Indifferent', 'Hostile', 'Hostile'],
    ['Hostile', 'Friendly', 'Friendly'],
    ['Friendly', 'Hostile', 'Friendly'],
  ] as const)('Sway on %s to %s ends %s and leaves Favor alone', (from, to, end) => {
    expect(after(arena(from, 1), { type: 'sway', fighter: 1, to })).toEqual([end, 1])
  })
})
