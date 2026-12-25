import type { Dart, DartsCheatId } from '#shared/tavern/darts'
import type { GroupingBoardSeat, GroupingView, X01BoardSeat, X01View } from '#shared/tavern/dartsViews'
import { groupSize, wedgesText } from '#shared/tavern/grouping'
import { potLine, potText } from '#shared/tavern/pot'

type DartsView = X01View | GroupingView

export const nudgesText = (n: number) => `${n} nudge${n === 1 ? '' : 's'}`
export const listText = (things: string[]) => new Intl.ListFormat('en').format(things)

/** The stake, in words, under the pot. */
export const dartsStakeNote = (v: DartsView) => v.stake ? `${potText({ gold: v.stake, text: '' })} each to start.` : undefined

/** Who won, and what they took. */
export function dartsWinText(v: DartsView) {
  const id = v.result?.winners[0]
  const you = v.kind === 'player' && !!v.you && v.you.seat === id
  return `${you ? 'You win' : `${v.board.find(s => s.id === id)?.name} wins`} the pot: ${potLine(v) || 'Empty'}.`
}

/** Who the game is waiting for. */
export function dartsWaiting(v: DartsView) {
  if (v.game === 'x01') return v.board.find(s => s.id === v.turn)?.name ?? ''
  return listText(v.board.filter(s => s.waiting).map(s => s.name))
}

/** How someone is doing in 301. */
export function x01Status(v: X01View, s: X01BoardSeat) {
  if (v.result?.winners.includes(s.id)) return 'Wins!'
  if (v.phase === 'round' && v.turn === s.id) return `Throwing dart ${s.darts.length + 1}`
  if (s.bust) return 'Bust'
  return ''
}

/** How someone is doing in Closest Grouping. */
export function groupingStatus(v: GroupingView, s: GroupingBoardSeat) {
  if (v.result?.winners.includes(s.id)) return 'Wins!'
  if (v.phase !== 'round') return ''
  if (s.skipped) return 'Sitting out'
  if (s.waiting) return v.stage === 'throw' ? 'Throwing' : 'Picking nudges'
  return v.stage === 'throw' ? 'Darts are in' : 'Picked'
}

/** The darts on show for someone: this round's, or the last round's while the next is thrown. */
export function groupingShown(s: GroupingBoardSeat) {
  if (s.darts) return { darts: s.darts, text: wedgesText(s.size!), won: false }
  if (!s.last) return null
  const { darts, spent, size, round, won } = s.last
  return { darts, won, text: `Round ${round}: ${groupSize(darts)}${spent ? ` − ${nudgesText(spent)} = ${size}` : ''}${won ? ', won' : ''}` }
}

/** Closest Grouping only cares about the number, so its darts all go in the wide single. */
export const asDarts = (numbers: number[]): Dart[] => numbers.map(number => ({ number, ring: 2 }))

/** What each cheat does in this game. */
export function dartsCheatText(game: DartsView['game'], id: DartsCheatId) {
  if (id === 'heckle') return game === 'x01' ? 'If it gets to them, they can\'t nudge their next dart.' : 'If it gets to them, they can\'t spend nudges this round.'
  return `Move ${game === 'x01' ? 'the dart you just threw' : 'one of your darts'} by up to your Proficiency Bonus in wedges. It works either way, but if anyone sees you, you lose a nudge.`
}
