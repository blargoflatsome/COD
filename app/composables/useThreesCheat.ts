import type { Character } from '#shared/tavern/character'
import { canTurnDie } from '#shared/tavern/dice'
import { threesScore, turnBlocked, type Turn } from '#shared/tavern/threes'

/** Turning a die in Threes Away, for a player's phone and for the DM's NPCs. */
export function useThreesCheat(cheater: () => { turn: Turn, character: Character } | null, playing: () => boolean) {
  const turnDie = useTurnDie((die) => {
    const s = cheater()
    const from = s?.turn.thrown[die]
    if (!s || from === undefined) return []
    return [1, 2, 3, 4, 5, 6]
      .filter(n => canTurnDie(from, n, s.character.prof))
      .sort((a, b) => threesScore([b]) - threesScore([a]))
      .map(n => ({ label: n === 3 ? '3 (worth 0)' : `${n}`, value: n }))
  })
  const blocked = computed(() => {
    const s = cheater()
    return s ? turnBlocked(s.turn, s.character.prof, playing()) : 'Only during your turn'
  })
  return { ...turnDie, blocked }
}
