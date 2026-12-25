// What each phone is sent in both darts games. A dart stays off everyone else's screen until it's
// settled, since seeing it move would give a lean away, and so do the nudges someone picks.
import type { Avatar } from './avatar'
import type { Character } from './character'
import type { Dart, DartsCheatId, DartsSeat, DartsState } from './darts'
import { groupSize, holdingUp, type GroupingSeat, type GroupingState, type GroupResult } from './grouping'
import type { Pot } from './pot'
import { inGame, type Alert, type LogEntry, type Phase } from './table'
import type { X01Seat, X01State } from './x01'

interface BoardSeat {
  id: string
  name: string
  avatar: Avatar
  npc: boolean
  nudges: number
  /** Which darts are theirs: their place at the table, which never changes, not the throwing order. */
  look: number
}
export interface X01BoardSeat extends BoardSeat {
  left: number
  /** Their latest turn, as far as it's settled. */
  darts: Dart[]
  bust: boolean
  heckled: boolean
}
export interface GroupingBoardSeat extends BoardSeat {
  wins: number
  /** Whether the round is waiting for them. */
  waiting: boolean
  /** This round's darts, once everyone's are in. */
  darts: number[] | null
  size: number | null
  heckled: boolean
  skipped: boolean
  last: GroupResult | null
}

interface BaseView<B> extends Pot {
  title: string
  phase: Phase
  round: number
  board: B[]
  stake: number
  feed: LogEntry[]
  result: DartsState['result']
}
interface X01Base extends BaseView<X01BoardSeat> {
  game: 'x01'
  /** Seat ids in throwing order. */
  turn: string | null
  shown: string | null
}
interface GroupingBase extends BaseView<GroupingBoardSeat> {
  game: 'grouping'
  stage: GroupingState['stage']
}

interface You {
  seat: string
  character: Character
  nudges: number
  used: DartsCheatId[]
  alerts: Alert[]
  rolls: number
}
export interface X01You extends You { left: number, darts: Dart[], thrown: Dart | null, noNudge: boolean, heckled: boolean, bust: boolean }
export interface GroupingYou extends You { wins: number, darts: number[], ready: boolean, spend: number | null, heckled: boolean, skipped: boolean, last: GroupResult | null }

/** `open`: characters from the setup nobody has taken yet, for the join screen. */
interface PlayerPart<Y> { kind: 'player', open: Character[], you: Y | null }
interface DmPart<S> { kind: 'dm', seats: S[], alerts: Alert[], log: LogEntry[] }
/** The shared screen everyone watches. Add nothing secret here: anyone with the room code can open it. */
interface ScreenPart { kind: 'screen' }

interface DmSeat { character: Character, partyId: string | null, claimed: boolean, used: DartsCheatId[], wouldCheat: boolean }
export interface X01DmSeat extends X01BoardSeat, DmSeat { thrown: Dart | null }
export interface GroupingDmSeat extends GroupingBoardSeat, DmSeat { ready: boolean, thrown: number[], spend: number | null }

export type X01PlayerView = X01Base & PlayerPart<X01You>
export type X01DmView = X01Base & DmPart<X01DmSeat>
export type X01View = X01PlayerView | X01DmView | (X01Base & ScreenPart)
export type GroupingPlayerView = GroupingBase & PlayerPart<GroupingYou>
export type GroupingDmView = GroupingBase & DmPart<GroupingDmSeat>
export type GroupingView = GroupingPlayerView | GroupingDmView | (GroupingBase & ScreenPart)

const boardSeat = (state: DartsState, s: DartsSeat): BoardSeat => ({
  id: s.id, name: s.character.name, avatar: s.character.avatar, npc: s.npc, nudges: s.nudges, look: state.seats.indexOf(s),
})
const base = (state: DartsState) => ({
  title: state.title,
  phase: state.phase,
  round: state.round,
  stake: state.stake,
  staked: state.stake * state.seats.filter(inGame).length,
  pot: state.pot,
  feed: state.feed,
  result: state.result,
})
const you = ({ id, character, nudges, used, alerts }: DartsSeat) => ({ seat: id, character, nudges, used, alerts })
const player = (state: DartsState) => ({ kind: 'player' as const, open: state.seats.filter(s => !s.npc && !s.claimed).map(s => s.character) })
const dm = (state: DartsState) => ({ kind: 'dm' as const, alerts: state.dmAlerts, log: state.log })
const dmSeat = ({ character, partyId, claimed, used, wouldCheat }: DartsSeat): DmSeat => ({ character, partyId, claimed, used, wouldCheat })

const x01Seat = (state: X01State, s: X01Seat): X01BoardSeat => ({ ...boardSeat(state, s), left: s.left, darts: s.darts, bust: s.bust, heckled: s.heckled || (s.noNudge && !!s.thrown) })
function x01Base(state: X01State): X01Base {
  const at = (s: X01Seat) => state.order.indexOf(s.id)
  return { game: 'x01', ...base(state), turn: state.turn, shown: state.shown, board: state.seats.filter(inGame).sort((a, b) => at(a) - at(b)).map(s => x01Seat(state, s)) }
}

export const x01ScreenView = (state: X01State): X01View => ({ kind: 'screen', ...x01Base(state) })
/** The view for a player's phone (`seatId` null before they join). */
export function x01PlayerView(state: X01State, seatId: string | null): X01PlayerView {
  const s = state.seats.find(x => x.id === seatId && x.claimed)
  return {
    ...x01Base(state),
    ...player(state),
    you: s ? { ...you(s), rolls: s.rolls, left: s.left, darts: s.darts, thrown: s.thrown, noNudge: s.noNudge, heckled: s.heckled, bust: s.bust } : null,
  }
}
export const x01DmView = (state: X01State): X01DmView => ({
  ...x01Base(state), ...dm(state), seats: state.seats.map(s => ({ ...x01Seat(state, s), ...dmSeat(s), thrown: s.thrown })),
})

function groupingSeat(state: GroupingState, s: GroupingSeat): GroupingBoardSeat {
  const showing = state.phase === 'round' && state.stage === 'spend' && !s.skipped
  return {
    ...boardSeat(state, s),
    wins: s.wins,
    waiting: state.phase === 'round' && holdingUp(state, s),
    darts: showing ? s.darts : null,
    size: showing ? groupSize(s.darts) : null,
    heckled: s.heckled,
    skipped: s.skipped,
    last: s.last,
  }
}
const groupingBase = (state: GroupingState): GroupingBase => ({
  game: 'grouping', ...base(state), stage: state.stage, board: state.seats.filter(inGame).map(s => groupingSeat(state, s)),
})

export const groupingScreenView = (state: GroupingState): GroupingView => ({ kind: 'screen', ...groupingBase(state) })
/** The view for a player's phone (`seatId` null before they join). */
export function groupingPlayerView(state: GroupingState, seatId: string | null): GroupingPlayerView {
  const s = state.seats.find(x => x.id === seatId && x.claimed)
  return {
    ...groupingBase(state),
    ...player(state),
    you: s ? { ...you(s), rolls: s.rolls, wins: s.wins, darts: s.darts, ready: s.ready, spend: s.spend, heckled: s.heckled, skipped: s.skipped, last: s.last } : null,
  }
}
export const groupingDmView = (state: GroupingState): GroupingDmView => ({
  ...groupingBase(state), ...dm(state), seats: state.seats.map(s => ({ ...groupingSeat(state, s), ...dmSeat(s), ready: s.ready, thrown: s.darts, spend: s.spend })),
})
