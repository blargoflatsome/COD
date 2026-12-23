import type { PublicClash, PublicMatch } from '#shared/tavern/armViews'

/** From the moves flipping over to the arm moving. */
const ARM_MS = 900
/** How long the moves stay up, when another clash is waiting and when it isn't. */
const NEXT_MS = 2600
const LAST_MS = 5000
/** Face down between two clashes. */
const GAP_MS = 600

/**
 * Shows a match one clash at a time on the shared screen. A match between NPCs arrives finished, and
 * an NPC picks its next move at once, so without this nobody would see what happened.
 */
export function useArmReplay(match: () => PublicMatch | null, round: () => number) {
  /** The clash whose moves are face up. */
  const open = ref<PublicClash | null>(null)
  /** The latest clash whose result is on show. */
  const seen = ref(0)
  let timer: ReturnType<typeof setTimeout> | undefined
  const later = (ms: number, then: () => void) => {
    timer = setTimeout(then, ms)
  }

  function next() {
    timer = undefined
    const m = match()
    const clash = m?.clashes[seen.value]
    if (!m || !clash) return
    open.value = clash
    later(ARM_MS, () => {
      seen.value = clash.n
      const more = () => (match()?.clashes.length ?? 0) > seen.value
      later(more() ? NEXT_MS : LAST_MS, () => {
        timer = undefined
        // The winning clash stays up
        if (!more() && match()?.winner !== null) return
        open.value = null
        later(GAP_MS, next)
      })
    })
  }

  // Someone opening the screen mid-match starts from where it is
  onMounted(() => {
    seen.value = match()?.clashes.length ?? 0
    if (match()?.winner !== null) open.value = match()?.clashes.at(-1) ?? null
  })
  watch(round, () => {
    clearTimeout(timer)
    timer = undefined
    open.value = null
    seen.value = 0
  })
  watch(match, () => {
    if (!timer) next()
  }, { flush: 'post' })
  onBeforeUnmount(() => clearTimeout(timer))

  const caughtUp = computed(() => seen.value >= (match()?.clashes.length ?? 0))
  const last = computed(() => match()?.clashes[seen.value - 1] ?? null)
  return { open, last, caughtUp }
}
