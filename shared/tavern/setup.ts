// A game the DM sets up ahead of game night (Tavern Games spec "Characters", "RP prompts").
import { cleanStyle, type ArmStyle } from './arm'
import { cleanBankAt } from './bronze'
import { cleanCharacter, type Character } from './character'
import { drinkById, type DrinkId } from './drinking'
import { gameById, type GameId } from './games'
import { cleanStake } from './pot'
import { cleanPrompts, STANDARD_PROMPTS } from './prompts'
import { asRecord } from './table'

export interface TavernSetup {
  id: string
  game: GameId
  title: string
  /** Drinking contest: what's poured. */
  drink: DrinkId
  /** Bronze Horde and darts: gold everyone puts in the pot. */
  stake: number
  /** Bronze Horde: the total each NPC banks at, by NPC id. */
  bankAt: Record<string, number>
  /** Arm Wrestle: how each NPC picks, by NPC id. */
  style: Record<string, ArmStyle>
  /** Arm Wrestle and darts: whether each NPC would cheat, by NPC id. */
  wouldCheat: Record<string, boolean>
  /** Party members (from the saved party) playing in this game. */
  characterIds: string[]
  npcs: Character[]
  prompts: string[]
  updatedAt: string
}

/** A live room the DM opened from a setup. */
export interface TavernGame { code: string, setupId: string, title: string, startedAt: string }

export const TITLE_MAX = 80
export const MAX_NPCS = 15

/** A new setup: everyone in the party, Ale or no stake, and the standard prompts. */
export function newSetup(id: string, party: Character[], game: unknown): TavernSetup {
  const { id: gameId, name } = gameById(game)
  return { id, game: gameId, title: name, drink: 'ale', stake: 0, bankAt: {}, style: {}, wouldCheat: {}, characterIds: party.map(c => c.id), npcs: [], prompts: [...STANDARD_PROMPTS], updatedAt: new Date().toISOString() }
}

/** Cleans a setup sent from the DM's screen. Character ids must be in the saved party. */
export function cleanSetup(input: unknown, id: string, party: Character[], newId: () => string): TavernSetup {
  const raw = asRecord(input)
  const game = gameById(raw.game)
  const bankAt = asRecord(raw.bankAt)
  const style = asRecord(raw.style)
  const wouldCheat = asRecord(raw.wouldCheat)
  const ids = new Set(Array.isArray(raw.characterIds) ? raw.characterIds : [])
  const npcs = (Array.isArray(raw.npcs) ? raw.npcs : [])
    .map(n => cleanCharacter(n, typeof n?.id === 'string' && /^[\w-]{4,40}$/.test(n.id) ? n.id : newId()))
    .filter((c): c is Character => !!c)
    .slice(0, MAX_NPCS)
  return {
    id,
    title: String(raw.title ?? '').trim().slice(0, TITLE_MAX) || game.name,
    game: game.id,
    drink: drinkById(raw.drink).id,
    stake: cleanStake(raw.stake),
    bankAt: Object.fromEntries(npcs.map(n => [n.id, cleanBankAt(bankAt[n.id])])),
    style: Object.fromEntries(npcs.map(n => [n.id, cleanStyle(style[n.id])])),
    wouldCheat: Object.fromEntries(npcs.map(n => [n.id, wouldCheat[n.id] === true])),
    characterIds: party.filter(c => ids.has(c.id)).map(c => c.id),
    npcs,
    prompts: cleanPrompts(raw.prompts),
    updatedAt: new Date().toISOString(),
  }
}

/** A setup as it was saved, with anything added since filled in. */
export const fillSetup = (saved: TavernSetup): TavernSetup => ({
  ...saved,
  game: gameById(saved.game).id,
  stake: saved.stake ?? 0,
  bankAt: saved.bankAt ?? {},
  style: saved.style ?? {},
  wouldCheat: saved.wouldCheat ?? {},
  npcs: saved.npcs.map(n => cleanCharacter(n, n.id) ?? n),
})
