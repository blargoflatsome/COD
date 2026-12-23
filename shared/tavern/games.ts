// Every tavern game, behind one set of functions, so the room doesn't care which one it's running.
// To add a game: its rules and views in their own files, then a line in each function here.
import { applyBronze, joinBronze, startBronze, type BronzeState } from './bronze'
import { bronzeDmView, bronzePlayerView, bronzeScreenView, type BronzeView } from './bronzeViews'
import type { Dice } from './dice'
import { applyDrinking, joinDrinking, startDrinking, type DrinkingState } from './drinking'
import { asRecord, type Actor } from './table'
import { dmView, playerView, screenView, type DrinkingView } from './views'

export const GAMES = [
  { id: 'drinking', name: 'Drinking contest', icon: 'mug', about: 'Last one who hasn\'t vomited or passed out wins.' },
  { id: 'bronze', name: 'Bronze Horde', icon: 'ship', about: 'Raid with 3d6. First to exactly 100 wins the pot.' },
] as const
export type GameId = typeof GAMES[number]['id']
/** The game with this id, or the drinking contest (setups saved before there were others). */
export const gameById = (id: unknown) => GAMES.find(g => g.id === id) ?? GAMES[0]

export type GameState = DrinkingState | BronzeState
export type TavernView = DrinkingView | BronzeView
export type GameOutcome = { state: GameState, error?: undefined } | { error: string, state?: undefined }

/** A new game from the DM's setup. Null if it can't be played. */
export const startGame = (setup: unknown): GameState | null =>
  gameById(asRecord(setup).game).id === 'bronze' ? startBronze(setup) : startDrinking(setup)

export const joinGame = (state: GameState, input: unknown, token: string): GameOutcome =>
  state.game === 'bronze' ? joinBronze(state, input, token) : joinDrinking(state, input, token)

export const applyGame = (state: GameState, actor: Actor, action: unknown, dice: Dice): GameOutcome =>
  state.game === 'bronze' ? applyBronze(state, actor, action, dice) : applyDrinking(state, actor, action, dice)

/** Who's looking: the shared screen, the DM's phone, or a player's (null before they join). */
export type Viewer = 'screen' | 'dm' | { seat: string | null }

export function viewFor(state: GameState, viewer: Viewer): TavernView {
  if (state.game === 'bronze')
    return viewer === 'screen' ? bronzeScreenView(state) : viewer === 'dm' ? bronzeDmView(state) : bronzePlayerView(state, viewer.seat)
  return viewer === 'screen' ? screenView(state) : viewer === 'dm' ? dmView(state) : playerView(state, viewer.seat)
}
