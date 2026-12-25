// What each phone is sent in Arm Wrestle. A move stays on the picker's own phone and the DM's until
// both have picked, and so does a cheat (Tavern Games spec "Arm Wrestle details").
import { canRematch, isDuel, type ArmMatch, type ArmSeat, type ArmState, type Clash, type ClashSide, type Move, type Wrestler } from './arm'
import type { Avatar } from './avatar'
import { nextMatch, type Bracket, type MatchSpot } from './bracket'
import type { Character } from './character'
import { inGame, type LogEntry, type Phase } from './table'

export interface ArmBoardSeat { id: string, name: string, avatar: Avatar, npc: boolean }

/** A clash as everyone sees it. No dice or bonuses: the sums would give an elbow away. */
export interface PublicClash extends Omit<Clash, 'sides'> { sides: { move: Move, total: number, caughtBy: string[] }[] }

export interface PublicMatch extends MatchSpot {
  sides: { seat: string, grip: number, picked: boolean, noHold: boolean }[]
  arm: number
  clashes: PublicClash[]
  winner: 0 | 1 | null
  forfeit: boolean
}

interface BaseView {
  game: 'arm'
  title: string
  phase: Phase
  round: number
  board: ArmBoardSeat[]
  /** Null while it's just two wrestlers: there's nothing to show. */
  bracket: Bracket | null
  /** More than two people, so there is or will be a bracket. */
  tournament: boolean
  /** The two who just wrestled can go again. */
  rematch: boolean
  /** Matches won by each side of `match`, when it's just the two of them. */
  wins: number[] | null
  match: PublicMatch | null
  next: MatchSpot | null
  result: ArmState['result']
}

export interface ArmYou {
  seat: string
  character: Character
  /** Their side of the match on now, if they're in it. They find out about the elbow with everyone else. */
  wrestler: Omit<Wrestler, 'elbow'> & { elbow?: undefined } | null
  /** Their own roll in the latest clash. */
  last: ClashSide | null
}

export interface ArmPlayerView extends BaseView {
  kind: 'player'
  /** Characters from the setup nobody has taken yet, for the join screen. */
  open: Character[]
  /** What happened, with their own dice in it but nobody else's. */
  log: LogEntry[]
  you: ArmYou | null
}

export interface ArmDmSeat extends ArmBoardSeat, Pick<ArmSeat, 'character' | 'partyId' | 'claimed' | 'style' | 'wouldCheat'> {
  wrestler: Wrestler | null
}

export interface ArmDmView extends BaseView {
  kind: 'dm'
  seats: ArmDmSeat[]
  log: LogEntry[]
}

/** The shared screen everyone watches. Add nothing secret here: anyone with the room code can open it. */
export interface ArmScreenView extends BaseView {
  kind: 'screen'
}

export type ArmView = ArmPlayerView | ArmDmView | ArmScreenView

const boardSeat = ({ id, character, npc }: ArmSeat): ArmBoardSeat => ({ id, name: character.name, avatar: character.avatar, npc })

const publicMatch = ({ level, index, sides, arm, clashes, winner, forfeit }: ArmMatch): PublicMatch => ({
  level,
  index,
  sides: sides.map(w => ({ seat: w.seat, grip: w.grip, picked: !!w.pick, noHold: w.noHold })),
  arm,
  clashes: clashes.map(c => ({ ...c, sides: c.sides.map(({ move, total, caughtBy }) => ({ move, total, caughtBy })) })),
  winner,
  forfeit,
})

const base = (state: ArmState): BaseView => ({
  game: 'arm',
  title: state.title,
  phase: state.phase,
  round: state.round,
  board: state.seats.filter(inGame).map(boardSeat),
  bracket: isDuel(state) ? null : state.bracket,
  tournament: state.bracket && !isDuel(state) ? true : !(isDuel(state) && state.phase === 'round') && state.seats.filter(inGame).length > 2,
  rematch: canRematch(state),
  wins: isDuel(state) && state.match ? state.match.sides.map(w => state.wins?.[w.seat] ?? 0) : null,
  match: state.match && publicMatch(state.match),
  next: state.bracket && nextMatch(state.bracket),
  result: state.result,
})

const live = (state: ArmState, id: string) => state.phase === 'round' ? state.match?.sides.find(w => w.seat === id) ?? null : null

export const armScreenView = (state: ArmState): ArmScreenView => ({ kind: 'screen', ...base(state) })

/** The view for a player's phone (`seatId` null before they join). */
export function armPlayerView(state: ArmState, seatId: string | null): ArmPlayerView {
  const s = state.seats.find(x => x.id === seatId && x.claimed)
  const w = s && live(state, s.id)
  const side = state.match?.sides.findIndex(w => w.seat === seatId) ?? -1
  return {
    kind: 'player',
    ...base(state),
    open: state.seats.filter(x => !x.npc && !x.claimed).map(x => x.character),
    log: state.feed.map(({ id, round, text, own, cheats }) => ({ id, round, text: (s && own?.[s.id]) || text, cheats })),
    you: s ? { seat: s.id, character: s.character, wrestler: w ? { ...w, elbow: undefined } : null, last: state.match?.clashes.at(-1)?.sides[side] ?? null } : null,
  }
}

/** The view for the DM's phone: both picks, every cheat and the full log. */
export const armDmView = (state: ArmState): ArmDmView => ({
  kind: 'dm',
  ...base(state),
  seats: state.seats.map(s => ({ ...boardSeat(s), character: s.character, partyId: s.partyId, claimed: s.claimed, style: s.style, wouldCheat: s.wouldCheat, wrestler: live(state, s.id) })),
  log: state.log,
})
