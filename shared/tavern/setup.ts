// A drinking contest the DM sets up ahead of game night (Tavern Games spec "Characters", "RP prompts").
import { cleanCharacter, type Character } from './character'
import { drinkById, type DrinkId } from './drinking'
import { cleanPrompts, STANDARD_PROMPTS } from './prompts'

export interface TavernSetup {
  id: string
  title: string
  drink: DrinkId
  /** Party members (from the saved party) playing in this game. */
  characterIds: string[]
  npcs: Character[]
  prompts: string[]
  updatedAt: string
}

/** A live room the DM opened from a setup. */
export interface TavernGame { code: string, setupId: string, title: string, startedAt: string }

export const TITLE_MAX = 80
export const MAX_PARTY = 30
export const MAX_NPCS = 15

/** A new setup: everyone in the party, Ale, and the standard prompts. */
export function newSetup(id: string, party: Character[]): TavernSetup {
  return { id, title: 'Drinking contest', drink: 'ale', characterIds: party.map(c => c.id), npcs: [], prompts: [...STANDARD_PROMPTS], updatedAt: new Date().toISOString() }
}

/** Cleans a setup sent from the DM's screen. Character ids must be in the saved party. */
export function cleanSetup(input: unknown, id: string, party: Character[], newId: () => string): TavernSetup {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const ids = new Set(Array.isArray(raw.characterIds) ? raw.characterIds : [])
  const npcs = (Array.isArray(raw.npcs) ? raw.npcs : [])
    .map(n => cleanCharacter(n, typeof n?.id === 'string' && /^[\w-]{4,40}$/.test(n.id) ? n.id : newId()))
    .filter((c): c is Character => !!c)
    .slice(0, MAX_NPCS)
  return {
    id,
    title: String(raw.title ?? '').trim().slice(0, TITLE_MAX) || 'Drinking contest',
    drink: drinkById(raw.drink).id,
    characterIds: party.filter(c => ids.has(c.id)).map(c => c.id),
    npcs,
    prompts: cleanPrompts(raw.prompts),
    updatedAt: new Date().toISOString(),
  }
}
