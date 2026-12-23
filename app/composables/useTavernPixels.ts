import { TICK_MS, type Patron } from '~/utils/tavern/scene'

/** The largest size up to `most` that gives whole screen pixels per sprite pixel, or the art goes blurry and uneven. */
export function wholePixels(most: number) {
  const dpr = import.meta.client ? window.devicePixelRatio || 1 : 1
  return Math.max(1, Math.floor(most * dpr) / dpr)
}

/**
 * Runs a pixel scene's clock: moves everyone on a step, then calls `paint` with the time. While
 * `still`, nothing sways or flickers; a drink just holds its raised pose for a moment.
 */
export function useTavernPixels(patrons: () => Patron[], still: () => boolean, paint: (time: number, still: boolean) => void) {
  let time = 0
  let timer: ReturnType<typeof setInterval> | undefined

  const repaint = () => paint(time, still())

  function step() {
    if (document.hidden) return
    const everyone = patrons()
    const busy = everyone.some(p => p.busy)
    if (still() && !busy) return
    if (!still()) time++
    for (const p of everyone) p.tick()
    repaint()
  }

  onMounted(() => {
    repaint()
    timer = setInterval(step, TICK_MS)
  })
  onBeforeUnmount(() => clearInterval(timer))
  watch(still, repaint)
  return { repaint }
}
