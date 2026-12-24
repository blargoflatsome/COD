// The fire tracker's rules. Source: content/c/mechanics/fire.md, with the gaps filled by README "Fire tracker".

export interface Fire {
  id: number
  name: string
  /** Burning 5-foot squares. */
  size: number
  /** Which of its two rounds the oil is in, or 0 when no oil is burning. */
  oil: 0 | 1 | 2
  /** What's there is burning by itself, so it can spread and doesn't go out with the oil. */
  caught: boolean
}

export type Dice = (sides: number) => number

export const NAME_MAX = 60
export const SIZE_MAX = 9999
export const OIL_DAMAGE = 5
/** Chance of oil setting alight what's under it, at the start of its second round. */
export const CATCH_CHANCE = 10

/** The Fire Spread table. A size between two rows uses the lower one. */
export const SPREAD = [
  { size: 1, chance: 10, die: 4 },
  { size: 4, chance: 20, die: 6 },
  { size: 8, chance: 40, die: 10 },
  { size: 16, chance: 80, die: 12 },
  { size: 32, chance: 100, die: 20 },
] as const

/** The table row for a fire this big. */
export const spreadFor = (size: number) => SPREAD.findLast(r => size >= r.size) ?? SPREAD[0]

/** "1 square" or "3 squares". */
export const squares = (n: number) => `${n} ${n === 1 ? 'square' : 'squares'}`

/** A whole number of squares a fire can have. */
export const isSize = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= SIZE_MAX

/** One fire at the top of a round. `fire` is null when it has gone out. */
function burn(fire: Fire, dice: Dice): { fire: Fire | null, result: string } {
  if (fire.oil === 1) {
    const roll = dice(100)
    const caught = roll <= CATCH_CHANCE
    return {
      fire: { ...fire, oil: 2, caught },
      result: `rolled ${roll}, needed ${CATCH_CHANCE} or less. ${caught ? 'It caught, and can spread from next round.' : 'It didn\'t catch. The oil goes out at the end of this round.'}`,
    }
  }
  if (!fire.caught) return { fire: null, result: 'the oil burned out.' }

  const { chance, die } = spreadFor(fire.size)
  const roll = dice(100)
  if (roll > chance) return { fire: { ...fire, oil: 0 }, result: `rolled ${roll}, needed ${chance} or less. It didn't spread.` }
  const size = Math.min(SIZE_MAX, fire.size + dice(die))
  return {
    fire: { ...fire, oil: 0, size },
    result: `rolled ${roll}, needed ${chance} or less. It spread to ${squares(size - fire.size)} more (1d${die}), now ${size}.`,
  }
}

/** The top of the next round: every fire rolls once. */
export function nextRound(fires: Fire[], dice: Dice): { fires: Fire[], results: string[] } {
  const burned = fires.map(f => ({ name: f.name, ...burn(f, dice) }))
  return {
    fires: burned.flatMap(b => b.fire ?? []),
    results: burned.map(b => `${b.name}: ${b.result}`),
  }
}
