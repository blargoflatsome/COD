import { bronzeCheatBlocked, nudgeTotal, raidLimit, type BronzeCheat, type Raid } from '#shared/tavern/bronze'
import type { Character } from '#shared/tavern/character'

interface Cheater { raid: Raid, dice: number[], score: number, character: Character }

/** Choosing a Bronze Horde cheat, for a player's phone and for the DM's NPCs. */
export function useBronzeCheat(cheater: () => Cheater | null, playing: () => boolean) {
  const cheat = ref<BronzeCheat | null>(null)
  const die = ref(0)
  const to = ref(0)

  const blocked = (c: BronzeCheat) => {
    const s = cheater()
    return s ? bronzeCheatBlocked(c, s.raid, s.dice, s.character.prof, playing()) : 'Only during an outing'
  }
  /** What the picked die can be turned to, with the outing's new total. */
  const turns = computed(() => {
    const s = cheater()
    if (!s) return []
    return [1, 2, 3, 4, 5, 6].flatMap((n) => {
      const total = nudgeTotal(s.raid, s.dice, die.value, n, s.character.prof, raidLimit(s.score))
      return total === null ? [] : [{ label: `${n} (makes ${total})`, value: n }]
    })
  })
  watch(turns, (now) => {
    if (!now.some(t => t.value === to.value)) to.value = now.at(-1)?.value ?? 0
  })
  /** Why the picked cheat can't be tried, or null. */
  const stop = computed(() => cheat.value && (blocked(cheat.value) ?? (cheat.value.id === 'nudge' && !turns.value.length ? 'Pick another die' : null)))

  function pick(c: BronzeCheat | null) {
    cheat.value = c
    die.value = 0
    to.value = turns.value.at(-1)?.value ?? 0
  }
  return { cheat, die, to, turns, stop, blocked, pick }
}
