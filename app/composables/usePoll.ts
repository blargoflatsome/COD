/** Runs something every few seconds while the page is on screen, and right away when it comes back. */
export function usePoll(run: () => Promise<unknown>, seconds: () => number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let gone = false
  function next() {
    clearTimeout(timer)
    if (!gone && document.visibilityState === 'visible') timer = setTimeout(tick, seconds() * 1000)
  }
  async function tick() {
    try { await run() }
    finally { next() }
  }
  function onVisible() {
    if (document.visibilityState === 'visible') tick()
    else clearTimeout(timer)
  }
  onMounted(() => {
    document.addEventListener('visibilitychange', onVisible)
    next()
  })
  onBeforeUnmount(() => {
    gone = true
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', onVisible)
  })
}
