import { potText, TARGET, type RaidResult } from '#shared/tavern/bronze'
import type { BronzeView } from '#shared/tavern/bronzeViews'

/** How an outing went: "raided 15 villages". */
export function raidText(r: RaidResult) {
  if (r.how === 'bust') return 'driven back with nothing'
  if (r.how === 'skipped') return r.points ? `sat out, kept ${r.points}` : 'sat out'
  return r.bonus ? 'raided 18 villages, +10 for three sixes' : `raided ${r.points} village${r.points === 1 ? '' : 's'}`
}

/** All the gold in the pot: everyone's stake, and what's been added. */
export const potGold = (v: Pick<BronzeView, 'stake' | 'board' | 'pot'>) => v.stake * v.board.length + v.pot.reduce((a, p) => a + p.gold, 0)

/** The pot in one line: "50 gold and My magic axe". */
export function potLine(v: Pick<BronzeView, 'stake' | 'board' | 'pot'>) {
  const gold = potGold(v)
  const things = [...(gold ? [potText({ gold, text: '' })] : []), ...v.pot.filter(p => !p.gold).map(p => p.text)]
  return things.length ? new Intl.ListFormat('en').format(things) : 'Empty'
}

/** Who won, for a player's phone. */
export function bronzeWinText(v: BronzeView) {
  const winners = v.result?.winners ?? []
  const names = new Intl.ListFormat('en').format(winners.map(id => v.board.find(b => b.id === id)?.name ?? ''))
  const you = v.kind === 'player' && !!v.you && winners.includes(v.you.seat)
  const pot = potLine(v)
  if (winners.length > 1) return `${names} reached ${TARGET} together and split the pot: ${pot}.`
  return `${you ? 'You win' : `${names} wins`} the pot: ${pot}.`
}
