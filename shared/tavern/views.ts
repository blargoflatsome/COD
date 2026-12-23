// What each phone is sent. Players see avatars, never anyone else's Drunk Score (Tavern Games spec);
// the DM sees everything; the shared screen gets only what the whole table can see.
import type { Avatar } from './avatar'
import type { Character } from './character'
import { isOut, passedOut, stageFor, voters, type ChugResult, type DrinkId, type DrinkingState, type GameResult, type Mug, type Order, type SaveResult, type Seat, type VoteResult } from './drinking'
import { inGame, type Alert, type LogEntry, type Phase } from './table'

export interface BoardSeat {
  id: string
  name: string
  avatar: Avatar
  npc: boolean
  /** The stage the avatar shows: a lie if one holds, unless they're out. */
  look: number
  drank: boolean
  skipped: boolean
  distracted: boolean
  out: boolean
  passedOut: boolean
  /** Saves made this game; the table animates a drink when it goes up. */
  sips: number
  /** This round's saves: kept down or not. Everyone at the table sees these. */
  results: boolean[]
  order: Order
  /** Rounds bought for them that they haven't answered. */
  offers: number
}

export interface VoteView {
  by: string
  drink: DrinkId
  /** Who has voted (not how). */
  voted: string[]
  voters: string[]
}

export interface YouView {
  seat: string
  character: Character
  ds: number
  stage: number
  lastSave: SaveResult | null
  lastChug: ChugResult | null
  advantageNext: boolean
  disadvantageNext: boolean
  ignorePenaltyNext: boolean
  chugged: boolean
  toasted: boolean
  boughtThisRound: boolean
  /** Seat ids of whoever bought you a round you haven't answered. */
  offers: string[]
  /** Your own vote, if you've cast one. */
  myVote: boolean | null
  lie: number | null
  lieSlipped: boolean
  prompt: string | null
  alerts: Alert[]
  cheatsThisRound: Record<string, number>
}

interface BaseView {
  game: 'drinking'
  title: string
  drink: DrinkId
  phase: Phase
  round: number
  board: BoardSeat[]
  vote: VoteView | null
  lastVote: VoteResult | null
  feed: LogEntry[]
  result: GameResult | null
}

export interface PlayerView extends BaseView {
  kind: 'player'
  /** Characters from the setup nobody has taken yet, for the join screen. */
  open: Character[]
  you: YouView | null
}

export interface DmSeat extends BoardSeat {
  character: Character
  partyId: string | null
  claimed: boolean
  ds: number
  stage: number
  lie: number | null
  mug: Mug
  lastSave: SaveResult | null
  advantageNext: boolean
  disadvantageNext: boolean
  /** Seat ids of whoever bought them a round they haven't answered. */
  offerIds: string[]
  /** How this seat voted, if it has. */
  vote: boolean | null
  cheatsThisRound: Record<string, number>
}

export interface DmView extends BaseView {
  kind: 'dm'
  seats: DmSeat[]
  alerts: Alert[]
  log: LogEntry[]
}

/** The shared screen everyone watches. Add nothing secret here: anyone with the room code can open it. */
export interface ScreenView extends BaseView {
  kind: 'screen'
}

export type DrinkingView = PlayerView | DmView | ScreenView

function boardSeat(s: Seat): BoardSeat {
  const out = isOut(s)
  const stage = stageFor(s.ds)
  return {
    id: s.id,
    name: s.character.name,
    avatar: s.character.avatar,
    npc: s.npc,
    look: out || s.lie === null ? stage : s.lie,
    drank: s.drank,
    skipped: s.skipped,
    distracted: s.distracted,
    out,
    passedOut: passedOut(s),
    sips: s.sips,
    results: s.results,
    order: s.order,
    offers: s.offers.length,
  }
}

function base(state: DrinkingState): BaseView {
  const v = state.vote
  return {
    game: 'drinking',
    title: state.title,
    drink: state.drink,
    phase: state.phase,
    round: state.round,
    board: state.seats.filter(inGame).map(boardSeat),
    vote: v ? { by: v.by, drink: v.drink, voted: Object.keys(v.votes), voters: voters(state).map(s => s.id) } : null,
    lastVote: state.lastVote,
    feed: state.feed,
    result: state.result,
  }
}

/** The view for the shared screen: the bar, with nothing secret. */
export function screenView(state: DrinkingState): ScreenView {
  return { kind: 'screen', ...base(state) }
}

/** The view for a player's phone (`seatId` null before they join). */
export function playerView(state: DrinkingState, seatId: string | null): PlayerView {
  const s = state.seats.find(x => x.id === seatId && x.claimed)
  return {
    kind: 'player',
    ...base(state),
    open: state.seats.filter(x => !x.npc && !x.claimed).map(x => x.character),
    you: s
      ? {
          seat: s.id,
          character: s.character,
          ds: s.ds,
          stage: stageFor(s.ds),
          lastSave: s.lastSave,
          lastChug: s.lastChug,
          advantageNext: s.advantageNext,
          disadvantageNext: s.disadvantageNext,
          ignorePenaltyNext: s.ignorePenaltyNext,
          chugged: s.chugged,
          toasted: s.toasted,
          boughtThisRound: s.boughtThisRound,
          offers: s.offers,
          myVote: state.vote?.votes[s.id] ?? null,
          lie: s.lie,
          lieSlipped: s.lieSlipped,
          prompt: s.prompt,
          alerts: s.alerts,
          cheatsThisRound: s.cheatsThisRound,
        }
      : null,
  }
}

/** The view for the DM's phone: real scores, lies, mugs, secret alerts and the full log. */
export function dmView(state: DrinkingState): DmView {
  return {
    kind: 'dm',
    ...base(state),
    seats: state.seats.map(s => ({
      ...boardSeat(s),
      character: s.character,
      partyId: s.partyId,
      claimed: s.claimed,
      ds: s.ds,
      stage: stageFor(s.ds),
      lie: s.lie,
      mug: s.mug,
      lastSave: s.lastSave,
      advantageNext: s.advantageNext,
      disadvantageNext: s.disadvantageNext,
      offerIds: s.offers,
      vote: state.vote?.votes[s.id] ?? null,
      cheatsThisRound: s.cheatsThisRound,
    })),
    alerts: state.dmAlerts,
    log: state.log,
  }
}
