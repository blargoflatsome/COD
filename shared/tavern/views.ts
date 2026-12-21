// What each phone is sent. Players see avatars, never anyone else's Drunk Score (Tavern Games spec);
// the DM sees everything.
import type { Character } from './character'
import { inGame, isOut, stageFor, type Alert, type DrinkId, type DrinkingState, type GameResult, type LogEntry, type Phase, type SaveResult, type Seat } from './drinking'

export interface BoardSeat {
  id: string
  name: string
  npc: boolean
  /** The stage the avatar shows: a lie if one holds, unless they're out. */
  look: number
  drank: boolean
  skipped: boolean
  out: boolean
}

export interface YouView {
  seat: string
  character: Character
  ds: number
  stage: number
  lastSave: SaveResult | null
  advantageNext: boolean
  lie: number | null
  lieSlipped: boolean
  prompt: string | null
  alerts: Alert[]
  cheatsThisRound: Record<string, number>
}

interface BaseView {
  title: string
  drink: DrinkId
  phase: Phase
  round: number
  board: BoardSeat[]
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
  claimed: boolean
  ds: number
  stage: number
  lie: number | null
  lastSave: SaveResult | null
}

export interface DmView extends BaseView {
  kind: 'dm'
  seats: DmSeat[]
  alerts: Alert[]
  log: LogEntry[]
}

export type TavernView = PlayerView | DmView

function boardSeat(s: Seat): BoardSeat {
  const out = isOut(s)
  const stage = stageFor(s.ds)
  return { id: s.id, name: s.character.name, npc: s.npc, look: out || s.lie === null ? stage : s.lie, drank: s.drank, skipped: s.skipped, out }
}

function base(state: DrinkingState): BaseView {
  return {
    title: state.title,
    drink: state.drink,
    phase: state.phase,
    round: state.round,
    board: state.seats.filter(inGame).map(boardSeat),
    result: state.result,
  }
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
          advantageNext: s.advantageNext,
          lie: s.lie,
          lieSlipped: s.lieSlipped,
          prompt: s.prompt,
          alerts: s.alerts,
          cheatsThisRound: s.cheatsThisRound,
        }
      : null,
  }
}

/** The view for the DM's phone or laptop: real scores, lies, secret alerts and the full log. */
export function dmView(state: DrinkingState): DmView {
  return {
    kind: 'dm',
    ...base(state),
    seats: state.seats.map(s => ({
      ...boardSeat(s),
      character: s.character,
      claimed: s.claimed,
      ds: s.ds,
      stage: stageFor(s.ds),
      lie: s.lie,
      lastSave: s.lastSave,
    })),
    alerts: state.dmAlerts,
    log: state.log,
  }
}
