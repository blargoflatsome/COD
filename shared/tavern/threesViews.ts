// What each phone is sent in Threes Away. Dice stay on the player's own phone and the DM's: seeing
// one change would give a cheat away (Tavern Games spec "Threes Away details").
import type { Avatar } from './avatar'
import type { Character } from './character'
import type { Pot } from './pot'
import { inGame, type Alert, type LogEntry, type Phase } from './table'
import { THREES_DICE, threesScore, type ThreesSeat, type ThreesState, type ThreesWin, type TieChoice, type Turn } from './threes'

export interface ThreesBoardSeat {
  id: string
  name: string
  avatar: Avatar
  npc: boolean
  /** Dice not kept yet. */
  left: number
  /** Null until they finish. */
  score: number | null
  done: boolean
  in: boolean
  skipped: boolean
}

interface BaseView extends Pot {
  game: 'threes'
  title: string
  phase: Phase
  round: number
  board: ThreesBoardSeat[]
  stake: number
  /** Who's tied, and whether they've voted yet. */
  tie: { seat: string, voted: boolean }[] | null
  rolloff: boolean
  won: ThreesWin | null
  feed: LogEntry[]
  result: ThreesState['result']
}

export interface ThreesYou {
  seat: string
  character: Character
  turn: Turn
  rolls: number
  /** This player's vote on a tie, if they've made one. */
  vote: TieChoice | null
  alerts: Alert[]
}

export interface ThreesPlayerView extends BaseView {
  kind: 'player'
  /** Characters from the setup nobody has taken yet, for the join screen. */
  open: Character[]
  you: ThreesYou | null
}

export interface ThreesDmSeat extends ThreesBoardSeat {
  character: Character
  partyId: string | null
  claimed: boolean
  turn: Turn
}

export interface ThreesDmView extends BaseView {
  kind: 'dm'
  seats: ThreesDmSeat[]
  alerts: Alert[]
  log: LogEntry[]
}

/** The shared screen everyone watches. Add nothing secret here: anyone with the room code can open it. */
export interface ThreesScreenView extends BaseView {
  kind: 'screen'
}

export type ThreesView = ThreesPlayerView | ThreesDmView | ThreesScreenView

const boardSeat = ({ id, character, npc, turn }: ThreesSeat): ThreesBoardSeat => ({
  id,
  name: character.name,
  avatar: character.avatar,
  npc,
  left: THREES_DICE - turn.kept.length,
  score: turn.kept.length === THREES_DICE ? threesScore(turn.kept) : null,
  done: turn.done,
  in: turn.in,
  skipped: turn.skipped,
})

const base = (state: ThreesState): BaseView => ({
  game: 'threes',
  title: state.title,
  phase: state.phase,
  round: state.round,
  board: state.seats.filter(inGame).map(boardSeat),
  stake: state.stake,
  staked: state.staked,
  pot: state.pot,
  tie: state.tie && Object.entries(state.tie).map(([seat, v]) => ({ seat, voted: !!v })),
  rolloff: state.rolloff,
  won: state.won,
  feed: state.feed,
  result: state.result,
})

export const threesScreenView = (state: ThreesState): ThreesScreenView => ({ kind: 'screen', ...base(state) })

/** The view for a player's phone (`seatId` null before they join). */
export function threesPlayerView(state: ThreesState, seatId: string | null): ThreesPlayerView {
  const s = state.seats.find(x => x.id === seatId && x.claimed)
  return {
    kind: 'player',
    ...base(state),
    open: state.seats.filter(x => !x.npc && !x.claimed).map(x => x.character),
    you: s ? { seat: s.id, character: s.character, turn: s.turn, rolls: s.rolls, vote: state.tie?.[s.id] ?? null, alerts: s.alerts } : null,
  }
}

/** The view for the DM's phone: everyone's dice, secret alerts and the full log. */
export const threesDmView = (state: ThreesState): ThreesDmView => ({
  kind: 'dm',
  ...base(state),
  seats: state.seats.map(s => ({ ...boardSeat(s), character: s.character, partyId: s.partyId, claimed: s.claimed, turn: s.turn })),
  alerts: state.dmAlerts,
  log: state.log,
})
