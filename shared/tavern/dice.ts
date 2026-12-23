/** Rolls one die with the given number of sides. Game logic takes it as an argument so tests can fix the rolls. */
export type Dice = (sides: number) => number

/** A fair die roll from the Web Crypto API (works in the Worker, the browser and Node). */
export const cryptoDice: Dice = (sides) => {
  // Throw away values past the last whole multiple of `sides`, so no face comes up more often
  const limit = Math.floor(0x100000000 / sides) * sides
  const buf = new Uint32Array(1)
  let n: number
  do {
    crypto.getRandomValues(buf)
    n = buf[0]!
  } while (n >= limit)
  return (n % sides) + 1
}

export type Edge = 'advantage' | 'disadvantage' | 'normal'
export interface D20Roll { rolls: number[], natural: number, edge: Edge }

/** A d20 with advantage, disadvantage or neither. Having both cancels them out (Player's Handbook). */
export function rollD20(dice: Dice, advantage: boolean, disadvantage: boolean): D20Roll {
  const edge: Edge = advantage === disadvantage ? 'normal' : advantage ? 'advantage' : 'disadvantage'
  if (edge === 'normal') {
    const r = dice(20)
    return { rolls: [r], natural: r, edge }
  }
  const rolls = [dice(20), dice(20)]
  return { rolls, natural: edge === 'advantage' ? Math.max(...rolls) : Math.min(...rolls), edge }
}

/** Several dice of the same size, thrown together. */
export const rollMany = (n: number, sides: number, dice: Dice) => Array.from({ length: n }, () => dice(sides))
export const sum = (dice: number[]) => dice.reduce((a, b) => a + b, 0)

/** Whether a cheat may turn a d6 from one face to another: by up to the Proficiency Bonus, staying 1 to 6. */
export const canTurnDie = (from: number | undefined, to: number, prof: number) =>
  from !== undefined && Number.isInteger(to) && to >= 1 && to <= 6 && to !== from && Math.abs(to - from) <= prof
