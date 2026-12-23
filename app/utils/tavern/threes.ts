import { potText } from '#shared/tavern/pot'
import type { ThreesBoardSeat, ThreesView } from '#shared/tavern/threesViews'

export const pointsText = (n: number) => `${n} point${n === 1 ? '' : 's'}`

const names = (v: ThreesView, ids: string[]) => new Intl.ListFormat('en').format(ids.map(id => v.board.find(b => b.id === id)?.name ?? 'someone'))

/** Who the round is waiting for. */
export const threesWaiting = (v: ThreesView) => names(v, v.board.filter(s => !s.done).map(s => s.id))

/** A tie being voted on: "Ann and Bob tie on 4. 1 of 2 have voted." */
export function threesTieText(v: ThreesView) {
  if (!v.tie) return ''
  const score = v.board.find(b => b.id === v.tie![0]?.seat)?.score
  return `${names(v, v.tie.map(t => t.seat))} tie on ${score}. ${v.tie.filter(t => t.voted).length} of ${v.tie.length} have voted.`
}

/** The last round anyone won: "Ann won round 2 with 4, and took 20 gold." */
export const threesWonText = (v: ThreesView) => v.won ? `${v.won.name} won round ${v.won.round} with ${v.won.score}${v.won.took ? `, and took ${v.won.took}` : ''}.` : ''

/** How someone is doing this round. */
export function threesStatus(v: ThreesView, s: ThreesBoardSeat) {
  if (v.phase === 'lobby') return 'Ready'
  if (v.won?.round === v.round && v.won.seat === s.id) return `Won with ${pointsText(v.won.score)}`
  if (v.tie?.some(t => t.seat === s.id)) return `Tied on ${pointsText(s.score ?? 0)}`
  if (s.skipped) return 'Sitting out'
  if (s.score !== null) return pointsText(s.score)
  if (s.done) return 'In next round'
  return v.phase === 'round' ? `${v.rolloff ? 'Roll-off: ' : ''}${s.left} ${s.left === 1 ? 'die' : 'dice'} left` : ''
}

/** The stake, in words, under the pot. Between rounds only a carried pot is left. */
export function threesStakeNote(v: ThreesView) {
  if (v.phase === 'round') return v.stake ? `${potText({ gold: v.stake, text: '' })} each this round.` : undefined
  if (v.phase === 'over') return undefined
  return v.staked ? 'Carried over from the last round.' : undefined
}
