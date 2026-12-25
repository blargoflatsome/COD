// Explains a clash in words: what each side picked, how that changed the rolls, and what the result
// did to the arm (Tavern Games spec "Arm Wrestle details"). The DM's log, the players' logs and the
// shared screen all say it the same way, and only differ in whose dice they show.
import { BIG_WIN, MAX_GRIP, MOVES, PIN, type ClashSide, type Move } from './arm'

/** What everyone may know about a side: enough to explain the result, but not the dice. */
export interface SeenSide { move: Move, total: number, caughtBy: string[] }
export interface SeenClash { n: number, sides: SeenSide[], winner: 0 | 1 | null, arm: number, grip: [number, number] }
/** How things stood going into a clash. */
export interface Before { grip: [number, number] }

export const beforeClash = (clashes: Before[], n: number): Before => clashes[n - 2] ?? { grip: [MAX_GRIP, MAX_GRIP] }

const other = (side: 0 | 1) => side ? 0 : 1
const list = (names: string[]) => new Intl.ListFormat('en').format(names)

/** Everything the winner's move and the margin add up to, with why. A caught elbow is counted apart. */
export function clashPush(sides: SeenSide[]) {
  const margin = sides[0]!.total - sides[1]!.total
  const winner = margin === 0 ? null : margin > 0 ? 0 as const : 1 as const
  const parts: { by: number, why: 'move' | 'big' | 'lost-slam' }[] = []
  if (winner !== null) {
    const { notches } = MOVES[sides[winner]!.move]
    if (notches) parts.push({ by: notches, why: 'move' })
    if (notches && Math.abs(margin) >= BIG_WIN) parts.push({ by: 1, why: 'big' })
    if (sides[other(winner)]!.move === 'slam') parts.push({ by: 1, why: 'lost-slam' })
  }
  return { winner, parts, by: parts.reduce((sum, p) => sum + p.by, 0) }
}

function rollLine(name: string, side: SeenSide, dice: ClashSide | null) {
  if (!dice) return `${name} rolls ${side.total} in total.`
  const { roll, bonus, total } = dice
  const str = total - bonus - roll.natural
  const d20 = roll.rolls.length > 1 ? `${roll.rolls.join(' and ')}, keeps ${roll.natural}` : roll.natural
  return `${name} rolls ${d20}, ${str < 0 ? '-' : '+'}${Math.abs(str)} Str${bonus ? `, +${bonus} elbow` : ''} = ${total}.`
}

function gripLine(name: string, move: Move, before: number, after: number) {
  if (move === 'push') return ''
  if (move === 'slam') return `${name}'s Slam costs 1 Grip: ${after} left.`
  return after > before ? `${name} gets 1 Grip back: ${after} now.` : `${name}'s Grip is already full.`
}

/** Who caught someone's elbow, in words. Empty if nobody did. */
export const elbowCaught = (name: string, { caughtBy }: SeenSide) => caughtBy.length ? `${list(caughtBy)} caught ${name} lifting an elbow off the table` : ''

/**
 * One clash, a short sentence or two a line, the moves first. `diceOf` gives a side's dice to whoever
 * may see them. Leave it null for the rest: the sums would give away an elbow nobody noticed.
 */
export function clashLines(names: string[], clash: SeenClash, before: Before, diceOf: (side: 0 | 1) => ClashSide | null) {
  const sides = [0, 1] as const
  const [a, b] = clash.sides as [SeenSide, SeenSide]
  const lines = [`Clash ${clash.n}: ${names[0]} picks ${MOVES[a.move].label}, ${names[1]} picks ${MOVES[b.move].label}.`]

  const counter = sides.find(i => MOVES[clash.sides[i]!.move].beats === clash.sides[other(i)]!.move)
  if (counter === undefined) lines.push('Same move, so both roll straight.')
  else lines.push(`${MOVES[clash.sides[counter]!.move].label} counters ${MOVES[clash.sides[other(counter)]!.move].label}: ${names[counter]} has advantage, ${names[other(counter)]} has disadvantage.`)

  for (const i of sides) lines.push(rollLine(names[i]!, clash.sides[i]!, diceOf(i)))

  const { winner, parts, by } = clashPush(clash.sides)
  if (winner === null) lines.push('A tie: nobody wins the clash, so the moves don\'t shift the arm.')
  else {
    const loser = names[other(winner)]!
    const { label } = MOVES[clash.sides[winner]!.move]
    const why = { 'move': `for the ${label}`, 'big': `for winning by ${BIG_WIN} or more`, 'lost-slam': `for ${loser}'s lost Slam` }
    const moved = by
      ? `The arm moves ${by} toward ${loser}${parts.length > 1 ? `: ${parts.map(p => `${p.by} ${why[p.why]}`).join(', ')}` : ` ${why[parts[0]!.why]}`}.`
      : `Winning with ${label} doesn't move the arm.`
    lines.push(`${names[winner]} wins the clash. ${moved}`)
  }
  for (const i of sides) {
    const caught = elbowCaught(names[i]!, clash.sides[i]!)
    if (caught) lines.push(`${caught}: the arm moves 1 toward ${names[i]}.`)
  }

  const ahead = clash.arm > 0 ? 0 : 1
  lines.push(!clash.arm
    ? 'The arm is upright.'
    : Math.abs(clash.arm) === PIN ? `That's a pin for ${names[ahead]}!` : `${names[ahead]} is ${Math.abs(clash.arm)} of ${PIN} notches ahead.`)

  const grip = sides.map(i => gripLine(names[i]!, clash.sides[i]!.move, before.grip[i], clash.grip[i])).filter(Boolean)
  if (grip.length) lines.push(grip.join(' '))
  return lines
}
