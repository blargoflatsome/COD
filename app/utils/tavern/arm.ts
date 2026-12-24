import { MOVES, PIN } from '#shared/tavern/arm'
import type { ArmView, PublicClash } from '#shared/tavern/armViews'
import { matchName, type MatchSpot } from '#shared/tavern/bracket'

export const armName = (v: ArmView, id: string | null | undefined) => v.board.find(b => b.id === id)?.name ?? 'someone'

/** A match by name: "Semi-final 2" */
export const armMatchName = (v: ArmView, spot: MatchSpot) => matchName(v.bracket?.length ?? 1, spot)

/** Who's in the next match: "Ann against Bob" */
export function armNextText(v: ArmView) {
  const m = v.next && v.bracket?.[v.next.level]?.[v.next.index]
  return m ? `${armName(v, m.a)} against ${armName(v, m.b)}` : ''
}

/** Where the arm is: "Ann is 2 of 3 notches ahead." */
export function armLeanText(v: ArmView, arm: number) {
  if (!arm) return 'The arm is upright.'
  return `${armName(v, v.match?.sides[arm > 0 ? 0 : 1]?.seat)} is ${Math.abs(arm)} of ${PIN} notches ahead.`
}

/** What just happened in a clash, without the moves themselves. */
export function armClashText(v: ArmView, c: PublicClash) {
  const names = v.match!.sides.map(s => armName(v, s.seat))
  const [a, b] = c.sides
  const score = `${Math.max(a!.total, b!.total)} to ${Math.min(a!.total, b!.total)}`
  const lines = [c.winner === null ? `A tie on ${a!.total}.` : `${names[c.winner]} wins the clash, ${score}.`]
  c.sides.forEach((s, i) => {
    if (s.caughtBy.length) lines.push(`${new Intl.ListFormat('en').format(s.caughtBy)} caught ${names[i]} lifting an elbow off the table: 1 against them.`)
  })
  return lines.join(' ')
}

/** Both moves in words: "Ann: Slam. Bob: Hold." */
export const armMovesText = (v: ArmView, c: PublicClash) =>
  c.sides.map((s, i) => `${armName(v, v.match!.sides[i]!.seat)}: ${MOVES[s.move].label}.`).join(' ')

/** How the match ended, or nothing yet. */
export function armWonText(v: ArmView) {
  const m = v.match
  if (!m || m.winner === null) return ''
  const winner = armName(v, m.sides[m.winner]!.seat)
  const loser = armName(v, m.sides[m.winner ? 0 : 1]!.seat)
  const won = m.forfeit ? `${loser} is out, so ${winner} goes through.` : `${winner} pins ${loser}!`
  return v.result && !v.result.ended ? `${won} ${winner} is the champion!` : won
}

/** Who the clash is waiting for. */
export function armWaiting(v: ArmView) {
  const slow = v.match?.sides.filter(s => !s.picked).map(s => armName(v, s.seat)) ?? []
  return new Intl.ListFormat('en').format(slow)
}
