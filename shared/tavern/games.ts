// Every tavern game, behind one set of functions, so the room doesn't care which one it's running.
// To add a game: its rules and views in their own files, then a line in each function here.
import { applyArm, joinArm, startArm, type ArmState } from './arm'
import { armDmView, armPlayerView, armScreenView, type ArmView } from './armViews'
import { applyBronze, joinBronze, startBronze, type BronzeState } from './bronze'
import { bronzeDmView, bronzePlayerView, bronzeScreenView, type BronzeView } from './bronzeViews'
import { ARM_NUMBERS, DICE_NUMBERS, DRINKING_NUMBERS } from './character'
import type { Dice } from './dice'
import { applyDrinking, joinDrinking, startDrinking, type DrinkingState } from './drinking'
import { asRecord, type Actor } from './table'
import { applyThrees, joinThrees, startThrees, type ThreesState } from './threes'
import { threesDmView, threesPlayerView, threesScreenView, type ThreesView } from './threesViews'
import { dmView, playerView, screenView, type DrinkingView } from './views'

/** `numbers`: the character numbers each game uses, so its forms don't ask for the rest. */
export const GAMES = [
  { id: 'drinking', name: 'Drinking contest', numbers: DRINKING_NUMBERS, icon: 'mug', about: 'Last one who hasn\'t vomited or passed out wins.' },
  { id: 'bronze', name: 'Bronze Horde', numbers: DICE_NUMBERS, icon: 'ship', about: 'Raid with 3d6. First to exactly 100 wins the pot.' },
  { id: 'threes', name: 'Threes Away', numbers: DICE_NUMBERS, icon: 'dice', about: 'Throw 5d6 and keep the low ones. 3s are worth 0, and the lowest score wins the pot.' },
  { id: 'arm', name: 'Arm Wrestle', numbers: ARM_NUMBERS, icon: 'arm', about: 'Pick a move in secret and out-roll your rival. Win every match to be champion.' },
] as const
export type GameId = typeof GAMES[number]['id']
/** The game with this id, or the drinking contest (setups saved before there were others). */
export const gameById = (id: unknown) => GAMES.find(g => g.id === id) ?? GAMES[0]

export type GameState = DrinkingState | BronzeState | ThreesState | ArmState
export type TavernView = DrinkingView | BronzeView | ThreesView | ArmView
export type GameOutcome = { state: GameState, error?: undefined } | { error: string, state?: undefined }

/** A new game from the DM's setup. Null if it can't be played. */
export function startGame(setup: unknown): GameState | null {
  switch (gameById(asRecord(setup).game).id) {
    case 'bronze': return startBronze(setup)
    case 'threes': return startThrees(setup)
    case 'arm': return startArm(setup)
    case 'drinking': return startDrinking(setup)
  }
}

export function joinGame(state: GameState, input: unknown, token: string): GameOutcome {
  switch (state.game) {
    case 'bronze': return joinBronze(state, input, token)
    case 'threes': return joinThrees(state, input, token)
    case 'arm': return joinArm(state, input, token)
    default: return joinDrinking(state, input, token)
  }
}

export function applyGame(state: GameState, actor: Actor, action: unknown, dice: Dice): GameOutcome {
  switch (state.game) {
    case 'bronze': return applyBronze(state, actor, action, dice)
    case 'threes': return applyThrees(state, actor, action, dice)
    case 'arm': return applyArm(state, actor, action, dice)
    default: return applyDrinking(state, actor, action, dice)
  }
}

/** Who's looking: the shared screen, the DM's phone, or a player's (null before they join). */
export type Viewer = 'screen' | 'dm' | { seat: string | null }

export function viewFor(state: GameState, viewer: Viewer): TavernView {
  switch (state.game) {
    case 'bronze': return viewer === 'screen' ? bronzeScreenView(state) : viewer === 'dm' ? bronzeDmView(state) : bronzePlayerView(state, viewer.seat)
    case 'threes': return viewer === 'screen' ? threesScreenView(state) : viewer === 'dm' ? threesDmView(state) : threesPlayerView(state, viewer.seat)
    case 'arm': return viewer === 'screen' ? armScreenView(state) : viewer === 'dm' ? armDmView(state) : armPlayerView(state, viewer.seat)
    default: return viewer === 'screen' ? screenView(state) : viewer === 'dm' ? dmView(state) : playerView(state, viewer.seat)
  }
}
