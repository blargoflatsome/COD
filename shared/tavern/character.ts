import { cleanAvatar, defaultAvatar, type Avatar } from './avatar'

/** One character's numbers and look for tavern games: a party member or an NPC. */
export interface Character {
  id: string
  name: string
  avatar: Avatar
  con: number
  /** Strength modifier, for arm wrestling. */
  str: number
  /** Dexterity modifier, for darts. */
  dex: number
  sleight: number
  deception: number
  performance: number
  insight: number
  passivePerception: number
  passiveInsight: number
  /** Proficiency Bonus, for turning a die in the dice games, leaning over the line in darts and lifting an elbow in Arm Wrestle. */
  prof: number
  /** Always rolls the drink save with advantage. */
  poisonAdvantage: boolean
  /** Never rolls the drink save: always keeps it down. */
  poisonImmune: boolean
}

export type Skill = 'sleight' | 'deception' | 'performance'
export type Passive = 'passivePerception' | 'passiveInsight'
export type CharacterFlag = 'poisonAdvantage' | 'poisonImmune'
export type CharacterNumber = Exclude<keyof Character, 'id' | 'name' | 'avatar' | CharacterFlag>

/** Tick boxes in the character form (Jordan, 2026-12-21). */
export const CHARACTER_FLAGS: { key: CharacterFlag, label: string }[] = [
  { key: 'poisonAdvantage', label: 'Advantage on saves against poison' },
  { key: 'poisonImmune', label: 'Immune to poison' },
]

export const NAME_MAX = 40

/** The numbers each character needs, in form order (Tavern Games spec "Characters"). */
export const CHARACTER_FIELDS: { key: CharacterNumber, label: string, min: number, max: number, start: number }[] = [
  { key: 'con', label: 'Con save', min: -5, max: 20, start: 0 },
  { key: 'str', label: 'Str modifier', min: -5, max: 20, start: 0 },
  { key: 'dex', label: 'Dex modifier', min: -5, max: 20, start: 0 },
  { key: 'sleight', label: 'Sleight of Hand', min: -5, max: 20, start: 0 },
  { key: 'deception', label: 'Deception', min: -5, max: 20, start: 0 },
  { key: 'performance', label: 'Performance', min: -5, max: 20, start: 0 },
  { key: 'insight', label: 'Insight', min: -5, max: 20, start: 0 },
  { key: 'passivePerception', label: 'Passive Perception', min: 1, max: 40, start: 10 },
  { key: 'passiveInsight', label: 'Passive Insight', min: 1, max: 40, start: 10 },
  { key: 'prof', label: 'Proficiency Bonus', min: 0, max: 9, start: 2 },
]

/** The numbers a game uses, so its forms don't ask for the rest. */
export const DRINKING_NUMBERS: CharacterNumber[] = ['con', 'sleight', 'deception', 'performance', 'passivePerception', 'passiveInsight']
/** Bronze Horde and Threes Away. */
export const DICE_NUMBERS: CharacterNumber[] = ['sleight', 'passivePerception', 'prof']
export const ARM_NUMBERS: CharacterNumber[] = ['str', 'sleight', 'deception', 'performance', 'insight', 'passivePerception', 'passiveInsight', 'prof']

/** Both darts games. */
export const DARTS_NUMBERS: CharacterNumber[] = ['dex', 'sleight', 'performance', 'passivePerception', 'passiveInsight', 'prof']

export const SKILL_LABELS: Record<Skill, string> = {
  sleight: 'Sleight of Hand',
  deception: 'Deception',
  performance: 'Performance',
}

/** A blank character with everyday numbers, for the "add" buttons. */
export function blankCharacter(id: string, name = ''): Character {
  const c = { id, name, avatar: defaultAvatar(name), poisonAdvantage: false, poisonImmune: false } as Character
  for (const f of CHARACTER_FIELDS) c[f.key] = f.start
  return c
}

/** A whole number from `min` to `max`, or `fallback` if it isn't a number. */
export const clampInt = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

/** Cleans character data typed in a form or sent over the network. Null if it has no name. */
export function cleanCharacter(input: unknown, id: string): Character | null {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const name = String(raw.name ?? '').trim().replace(/\s+/g, ' ').slice(0, NAME_MAX)
  if (!name) return null
  const c = blankCharacter(id, name)
  for (const f of CHARACTER_FIELDS) c[f.key] = clampInt(raw[f.key], f.min, f.max, f.start)
  c.avatar = cleanAvatar(raw.avatar, name)
  for (const f of CHARACTER_FLAGS) c[f.key] = raw[f.key] === true
  return c
}

/** A character with some of their numbers corrected mid-game. */
export function editNumbers(character: Character, input: unknown, keys: CharacterNumber[]): Character {
  const numbers = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const picked = Object.fromEntries(keys.map(k => [k, numbers[k] ?? character[k]]))
  return cleanCharacter({ ...character, ...picked }, character.id) ?? character
}
