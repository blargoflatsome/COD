let loading: Promise<void> | undefined

/** Each character's short link, for the DM to hand out. */
export function usePlayerLinks() {
  const codes = useState<Record<string, string>>('player-links', () => ({}))
  const { say } = useScheduleActions()

  /** Every link on the page asks at once, so they share one request. */
  function load() {
    loading ??= $fetch<Record<string, string>>('/api/dm/links')
      .then((all) => { codes.value = all })
      .catch(() => { say('Couldn\'t load the players\' links. Reload the page.', 'error') })
      .finally(() => { loading = undefined })
    return loading
  }
  async function renew(person: string) {
    try {
      codes.value = await $fetch<Record<string, string>>('/api/dm/links', { method: 'POST', body: { person } })
      say('New link made', 'success')
    }
    catch (e) { say(errorText(e), 'error') }
  }

  return { codes, load, renew }
}
