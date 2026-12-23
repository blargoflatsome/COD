/** A face a die can be turned to, and what that makes. */
export interface DieTurn { label: string, value: number }

/**
 * Choosing which die to turn over and to what. `options` lists the faces a die can be turned to, best last.
 */
export function useTurnDie(options: (die: number) => DieTurn[]) {
  const die = ref(0)
  const to = ref(0)
  const turns = computed(() => options(die.value))
  const best = () => turns.value.at(-1)?.value ?? 0
  watch(turns, (now) => {
    if (!now.some(t => t.value === to.value)) to.value = best()
  })
  /** Back to the first die, for a newly opened window. */
  function reset() {
    die.value = 0
    to.value = best()
  }
  return { die, to, turns, reset }
}
