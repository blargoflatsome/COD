// What each phone is sent in Bronze Horde. An outing's total stays off everyone else's screen until
// it's banked: seeing it change would give a cheat away (Tavern Games spec "Bronze Horde details").
import type { Avatar } from './avatar'
import type { BronzeResult, BronzeSeat, BronzeState, Raid, RaidResult } from './bronze'
import type { Character } from './character'
import type { Pot } from './pot'
import { inGame, type Alert, type LogEntry, type Phase } from './table'

export interface BronzeBoardSeat {
  id: string
  name: string
  avatar: Avatar
  npc: boolean
  score: number
  throws: number
  done: boolean
  last: RaidResult | null
}

interface BaseView extends Pot {
  game: 'bronze'
  title: string
  phase: Phase
  round: number
  board: BronzeBoardSeat[]
  stake: number
  best: BronzeState['best']
  feed: LogEntry[]
  result: BronzeResult | null
}

export interface BronzeYou {
  seat: string
  character: Character
  score: number
  raid: Raid
  last: RaidResult | null
  dice: number[]
  rolls: number
  alerts: Alert[]
}

export interface BronzePlayerView extends BaseView {
  kind: 'player'
  /** Characters from the setup nobody has taken yet, for the join screen. */
  open: Character[]
  you: BronzeYou | null
}

export interface BronzeDmSeat extends BronzeBoardSeat {
  character: Character
  partyId: string | null
  claimed: boolean
  raid: Raid
  dice: number[]
  bankAt: number
}

export interface BronzeDmView extends BaseView {
  kind: 'dm'
  seats: BronzeDmSeat[]
  alerts: Alert[]
  log: LogEntry[]
}

/** The shared screen everyone watches. Add nothing secret here: anyone with the room code can open it. */
export interface BronzeScreenView extends BaseView {
  kind: 'screen'
}

export type BronzeView = BronzePlayerView | BronzeDmView | BronzeScreenView

const boardSeat = (s: BronzeSeat): BronzeBoardSeat => ({
  id: s.id,
  name: s.character.name,
  avatar: s.character.avatar,
  npc: s.npc,
  score: s.score,
  throws: s.raid.throws,
  done: s.raid.done,
  last: s.last,
})

const base = (state: BronzeState): BaseView => ({
  game: 'bronze',
  title: state.title,
  phase: state.phase,
  round: state.round,
  board: state.seats.filter(inGame).map(boardSeat),
  stake: state.stake,
  staked: state.stake * state.seats.filter(inGame).length,
  pot: state.pot,
  best: state.best,
  feed: state.feed,
  result: state.result,
})

export const bronzeScreenView = (state: BronzeState): BronzeScreenView => ({ kind: 'screen', ...base(state) })

/** The view for a player's phone (`seatId` null before they join). */
export function bronzePlayerView(state: BronzeState, seatId: string | null): BronzePlayerView {
  const s = state.seats.find(x => x.id === seatId && x.claimed)
  return {
    kind: 'player',
    ...base(state),
    open: state.seats.filter(x => !x.npc && !x.claimed).map(x => x.character),
    you: s ? { seat: s.id, character: s.character, score: s.score, raid: s.raid, last: s.last, dice: s.dice, rolls: s.rolls, alerts: s.alerts } : null,
  }
}

/** The view for the DM's phone: every outing as it happens, secret alerts and the full log. */
export const bronzeDmView = (state: BronzeState): BronzeDmView => ({
  kind: 'dm',
  ...base(state),
  seats: state.seats.map(s => ({ ...boardSeat(s), character: s.character, partyId: s.partyId, claimed: s.claimed, raid: s.raid, dice: s.dice, bankAt: s.bankAt })),
  alerts: state.dmAlerts,
  log: state.log,
})
