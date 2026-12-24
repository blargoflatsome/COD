import { PIN, type ClashSide } from '#shared/tavern/arm'
import { beforeClash, clashLines } from '#shared/tavern/armLog'
import type { ArmView, PublicClash } from '#shared/tavern/armViews'
import { matchName, type MatchSpot } from '#shared/tavern/bracket'

export const armName = (v: ArmView, id: string | null | undefined) => v.board.find(b => b.id === id)?.name ?? 'someone'

/** A match by name: "Semi-final 2", or "Match 2" when it's just two wrestlers. */
export const armMatchName = (v: ArmView, spot: MatchSpot) => v.bracket ? matchName(v.bracket.length, spot) : `Match ${v.round}`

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

/** A clash explained line by line, for anyone. `own` is the reader's side and their dice, if they were in it. */
export function armClashLines(v: ArmView, c: PublicClash, own?: { side: number, dice: ClashSide }) {
  const m = v.match!
  return clashLines(m.sides.map(s => armName(v, s.seat)), c, beforeClash(m.clashes, c.n), side => own?.side === side ? own.dice : null)
}

/** Matches won so far between the same two: "Ann 2, Bob 1", or nothing before the first win. */
export function armWinsText(v: ArmView) {
  if (!v.wins?.some(n => n)) return ''
  return `Matches won: ${v.wins.map((n, i) => `${armName(v, v.match!.sides[i]!.seat)} ${n}`).join(', ')}.`
}

/** How the match ended, or nothing yet. */
export function armWonText(v: ArmView) {
  const m = v.match
  if (!m || m.winner === null) return ''
  const winner = armName(v, m.sides[m.winner]!.seat)
  const loser = armName(v, m.sides[m.winner ? 0 : 1]!.seat)
  const won = m.forfeit ? `${loser} is out, so ${winner} ${v.bracket ? 'goes through' : 'wins'}.` : `${winner} pins ${loser}!`
  return v.result && !v.result.ended ? `${won} ${winner} is the champion!` : won
}

/** What comes after a match, for between two of them. */
export function armThenText(v: ArmView) {
  if (v.next) return `Next: ${armNextText(v)}.`
  return v.rematch ? 'Rematch?' : v.tournament ? 'Next: a tournament for everyone here.' : ''
}

/** Who the clash is waiting for. */
export function armWaiting(v: ArmView) {
  const slow = v.match?.sides.filter(s => !s.picked).map(s => armName(v, s.seat)) ?? []
  return new Intl.ListFormat('en').format(slow)
}
