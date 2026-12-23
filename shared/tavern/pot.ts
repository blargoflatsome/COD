// The pot, for every tavern game with one: a gold stake each, plus gold or items players add.
import { clampInt } from './character'
import { addLog, type TableSeat, type TableState } from './table'

export const STAKE_MAX = 100_000
export const POT_TEXT_MAX = 60
const MAX_POT = 50

/** Something a player added to the pot: gold, or an item in words. */
export interface PotEntry { id: number, by: string, gold: number, text: string }
/** What's in the pot, as every phone sees it. `staked` is all the gold from stakes. */
export interface Pot { staked: number, pot: PotEntry[] }

type PotState = TableState & { pot: PotEntry[] }

export const cleanStake = (v: unknown) => clampInt(v, 0, STAKE_MAX, 0)

/** An entry in words: "50 gold" or "My magic axe". */
export const potText = (p: Pick<PotEntry, 'gold' | 'text'>) => p.gold ? `${p.gold.toLocaleString('en')} gold` : p.text

/** All the gold in the pot: stakes, and what's been added. */
export const potGold = (v: Pot) => v.staked + v.pot.reduce((a, p) => a + p.gold, 0)

/** The pot in one line: "50 gold and My magic axe". Empty if there's nothing in it. */
export function potLine(v: Pot) {
  const gold = potGold(v)
  const things = [...(gold ? [potText({ gold, text: '' })] : []), ...v.pot.filter(p => !p.gold).map(p => p.text)]
  return new Intl.ListFormat('en').format(things)
}

/** A player adds gold or an item. Returns why it isn't allowed, if so. */
export function addToPot(state: PotState, seat: TableSeat, a: Record<string, unknown>) {
  if (state.pot.length >= MAX_POT) return 'The pot is full.'
  const gold = cleanStake(a.gold)
  const text = gold ? '' : String(a.text ?? '').trim().replace(/\s+/g, ' ').slice(0, POT_TEXT_MAX)
  if (!gold && !text) return 'Type some gold or an item.'
  const entry = { id: state.nextId++, by: seat.id, gold, text }
  state.pot.push(entry)
  addLog(state, `${seat.character.name} adds to the pot: ${potText(entry)}.`, true)
}

/** The DM takes an entry out. */
export function removeFromPot(state: PotState, id: unknown) {
  const entry = state.pot.find(p => p.id === id)
  if (!entry) return 'That isn\'t in the pot.'
  state.pot = state.pot.filter(p => p !== entry)
  addLog(state, `${potText(entry)} is taken out of the pot.`, true)
}
