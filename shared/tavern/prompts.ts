// RP prompts for the drinking contest (Tavern Games spec "RP prompts").
// A new game setup starts with these; the DM can add, edit or remove them per game.

export const STANDARD_PROMPTS = [
  'You suddenly feel the urge to compliment your opponent.',
  'You accidentally blurt out a minor secret or a complaint.',
  'You get a song stuck in your head and must sing the chorus before taking your next sip.',
]

export const PROMPT_MAX = 200
export const PROMPTS_MAX = 50

/** Cleans a list of prompts: trimmed, no blanks or repeats, sensible lengths. */
export function cleanPrompts(input: unknown): string[] {
  const list = Array.isArray(input) ? input : []
  const out = list.map(p => String(p ?? '').trim().replace(/\s+/g, ' ').slice(0, PROMPT_MAX)).filter(Boolean)
  return [...new Set(out)].slice(0, PROMPTS_MAX)
}
