import { describe, expect, it } from 'vitest'
import { nextRound, spreadFor, type Fire } from './fire'

const fire = (more: Partial<Fire> = {}): Fire => ({ id: 1, name: 'Barn', size: 1, oil: 0, caught: true, ...more })
/** Dice that come up as listed, and fail the test on a roll too many. */
const rolls = (...list: number[]) => () => {
  if (!list.length) throw new Error('Rolled too often')
  return list.shift()!
}

describe('Fire Spread table', () => {
  it.each([
    [1, 10, 4], [3, 10, 4], [4, 20, 6], [7, 20, 6], [8, 40, 10], [15, 40, 10], [16, 80, 12], [31, 80, 12], [32, 100, 20], [500, 100, 20],
  ])('size %i has a %i%% chance of 1d%i more squares', (size, chance, die) => {
    expect(spreadFor(size)).toMatchObject({ chance, die })
  })
})

describe('a fire at the top of the round', () => {
  it('spreads when the d100 is at or under the chance', () => {
    expect(nextRound([fire({ size: 4 })], rolls(20, 5)).fires).toEqual([fire({ size: 9 })])
  })
  it('keeps burning when it fails to spread', () => {
    expect(nextRound([fire({ size: 4 })], rolls(21)).fires).toEqual([fire({ size: 4 })])
  })
  it('rolls once for each fire, by its own size', () => {
    const { fires } = nextRound([fire(), fire({ id: 2, size: 8 })], rolls(40, 40, 6))
    expect(fires.map(f => f.size)).toEqual([1, 14])
  })
})

describe('burning oil', () => {
  const oil = fire({ size: 2, oil: 1, caught: false })
  it('goes out after its second round if nothing caught', () => {
    const second = nextRound([oil], rolls(11)).fires
    expect(second).toEqual([{ ...oil, oil: 2 }])
    expect(nextRound(second, rolls()).fires).toEqual([])
  })
  it('catches on a 10, then can spread from the round after', () => {
    const second = nextRound([oil], rolls(10)).fires
    expect(second).toEqual([{ ...oil, oil: 2, caught: true }])
    expect(nextRound(second, rolls(10, 3)).fires).toEqual([fire({ size: 5 })])
  })
})
