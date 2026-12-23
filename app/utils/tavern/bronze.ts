import { TARGET, type RaidResult } from '#shared/tavern/bronze'
import type { BronzeView } from '#shared/tavern/bronzeViews'
import { potLine, potText } from '#shared/tavern/pot'

/** How an outing went: "raided 15 villages". */
export function raidText(r: RaidResult) {
  if (r.how === 'bust') return 'driven back with nothing'
  if (r.how === 'skipped') return r.points ? `sat out, kept ${r.points}` : 'sat out'
  return r.bonus ? 'raided 18 villages, +10 for three sixes' : `raided ${r.points} village${r.points === 1 ? '' : 's'}`
}

/** The stake, in words, under the pot. */
export const stakeNote = (v: Pick<BronzeView, 'stake'>) => v.stake ? `${potText({ gold: v.stake, text: '' })} each to start.` : undefined

/** Who won, for a player's phone. */
export function bronzeWinText(v: BronzeView) {
  const winners = v.result?.winners ?? []
  const names = new Intl.ListFormat('en').format(winners.map(id => v.board.find(b => b.id === id)?.name ?? ''))
  const you = v.kind === 'player' && !!v.you && winners.includes(v.you.seat)
  const pot = potLine(v) || 'Empty'
  if (winners.length > 1) return `${names} reached ${TARGET} together and split the pot: ${pot}.`
  return `${you ? 'You win' : `${names} wins`} the pot: ${pot}.`
}
