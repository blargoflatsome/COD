// A single-elimination bracket (Tavern Games spec "Arm Wrestle details"): lose once and you're out.

export interface BracketMatch {
  /** Seat ids. Null until it's known who gets this far, or for good opposite a free pass. */
  a: string | null
  b: string | null
  winner: string | null
}
/** The first round first, the final last. Each round is half the one before. */
export type Bracket = BracketMatch[][]
export interface MatchSpot { level: number, index: number }

/**
 * Pairs people off in order. The bracket is a full 4, 8, 16 or 32, so any free passes are all in the
 * first round, and nobody gets more than one.
 */
export function makeBracket(ids: string[]): Bracket {
  const levels = Math.max(1, Math.ceil(Math.log2(ids.length)))
  const first = 2 ** (levels - 1)
  const paired = ids.length - first
  const bracket: Bracket = Array.from({ length: levels }, (_, level) =>
    Array.from({ length: first / 2 ** level }, () => ({ a: null, b: null, winner: null })))
  bracket[0]!.forEach((m, i) => {
    const at = i < paired ? i * 2 : paired + i
    m.a = ids[at]!
    m.b = i < paired ? ids[at + 1]! : null
  })
  return sendOn(bracket)
}

/** Someone in the first round with nobody to face. */
export const hasFreePass = (level: number, m: BracketMatch) => level === 0 && !!m.a && !m.b

/** Moves winners and free passes into the next round. */
function sendOn(bracket: Bracket) {
  for (let level = 1; level < bracket.length; level++) {
    const from = (index: number) => {
      const m = bracket[level - 1]![index]!
      return hasFreePass(level - 1, m) ? m.a : m.winner
    }
    bracket[level]!.forEach((m, i) => {
      m.a = from(i * 2)
      m.b = from(i * 2 + 1)
    })
  }
  return bracket
}

/** The next match to play, or null once there's a champion. */
export function nextMatch(bracket: Bracket): MatchSpot | null {
  for (const [level, matches] of bracket.entries()) {
    const index = matches.findIndex(m => m.a && m.b && !m.winner)
    if (index >= 0) return { level, index }
  }
  return null
}

export function winMatch(bracket: Bracket, { level, index }: MatchSpot, winner: string) {
  bracket[level]![index]!.winner = winner
  sendOn(bracket)
}

/** Puts a late joiner opposite the first free pass. False if there isn't one. */
export function fillFreePass(bracket: Bracket, id: string) {
  const spot = bracket[0]!.find(m => hasFreePass(0, m))
  if (!spot) return false
  spot.b = id
  sendOn(bracket)
  return true
}

/** Whether someone has a place in the bracket and hasn't lost. */
export function stillIn(bracket: Bracket, id: string) {
  const theirs = bracket.flat().filter(m => m.a === id || m.b === id)
  return theirs.length > 0 && theirs.every(m => !m.winner || m.winner === id)
}

/** "Quarter-finals", "Final" */
export function levelName(levels: number, level: number) {
  const left = levels - level
  return left === 1 ? 'Final' : left === 2 ? 'Semi-finals' : left === 3 ? 'Quarter-finals' : `Round of ${2 ** left}`
}

/** One match by name: "Semi-final 2" */
export function matchName(levels: number, { level, index }: MatchSpot) {
  const left = levels - level
  return left === 1 ? 'Final' : left <= 3 ? `${levelName(levels, level).slice(0, -1)} ${index + 1}` : `${levelName(levels, level)}, match ${index + 1}`
}
