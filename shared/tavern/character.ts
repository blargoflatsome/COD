/** One character's numbers for tavern games: a party member or an NPC. */
export interface Character {
  id: string
  name: string
  con: number
  sleight: number
  deception: number
  performance: number
  passivePerception: number
  passiveInsight: number
}

export type Skill = 'sleight' | 'deception' | 'performance'
export type Passive = 'passivePerception' | 'passiveInsight'
export type CharacterNumber = Exclude<keyof Character, 'id' | 'name'>

export const NAME_MAX = 40

/** The numbers each character needs, in form order (Tavern Games spec "Characters"). */
export const CHARACTER_FIELDS: { key: CharacterNumber, label: string, min: number, max: number, start: number }[] = [
  { key: 'con', label: 'Con save', min: -5, max: 20, start: 0 },
  { key: 'sleight', label: 'Sleight of Hand', min: -5, max: 20, start: 0 },
  { key: 'deception', label: 'Deception', min: -5, max: 20, start: 0 },
  { key: 'performance', label: 'Performance', min: -5, max: 20, start: 0 },
  { key: 'passivePerception', label: 'Passive Perception', min: 1, max: 40, start: 10 },
  { key: 'passiveInsight', label: 'Passive Insight', min: 1, max: 40, start: 10 },
]

export const SKILL_LABELS: Record<Skill, string> = {
  sleight: 'Sleight of Hand',
  deception: 'Deception',
  performance: 'Performance',
}

/** A blank character with everyday numbers, for the "add" buttons. */
export function blankCharacter(id: string, name = ''): Character {
  const c = { id, name } as Character
  for (const f of CHARACTER_FIELDS) c[f.key] = f.start
  return c
}

const clampInt = (v: unknown, min: number, max: number, fallback: number) => {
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
  return c
}
