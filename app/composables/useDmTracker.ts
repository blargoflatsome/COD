import type { TrackerRequest } from '#shared/dm/undoStore'

const campaignKey = (tool: string) => `dm_${tool}_campaign`
/** Makes a tracker's page open on this campaign. */
export const rememberDmCampaign = (tool: string, slug: string) => local.set(campaignKey(tool), slug)

/** A DM Screen tracker that's saved for each campaign (drugs, travel): picks the campaign, loads it and changes it one step at a time. Without `remember` it starts on the first campaign and leaves the tracker's page alone. */
export function useDmTracker<V extends { rev: number }, A extends { type: string }>(tool: string, campaigns: Ref<{ value: string }[]>, { remember = true } = {}) {
  const { loggedIn } = useUserSession()
  const campaign = ref('')
  const view = ref<V | null>(null) as Ref<V | null>
  const error = ref('')
  /** The kind of step last tried, which is what `error` is about. */
  const doing = ref('')
  const url = (slug: string) => `/api/dm/${tool}/${slug}`

  onMounted(() => {
    const last = remember ? local.get(campaignKey(tool), '') : ''
    campaign.value = campaigns.value.find(c => c.value === last)?.value ?? campaigns.value[0]?.value ?? ''
  })
  watch(campaign, async (slug) => {
    view.value = null
    error.value = ''
    doing.value = ''
    if (remember) rememberDmCampaign(tool, slug)
    await load(slug)
  })

  async function load(slug: string) {
    if (!loggedIn.value) return
    try {
      const loaded = await $fetch<V>(url(slug))
      if (slug === campaign.value) view.value = loaded
    }
    catch (e) { if (slug === campaign.value) error.value = errorText(e) }
  }

  // Taps wait their turn, so tapping "+1 round" three times quickly counts three times
  let queue: Promise<unknown> = Promise.resolve()
  let waiting = 0
  /** Sends something in turn. The server answers with the whole tracker. True if it worked. */
  function send(kind: string, body: () => object): Promise<boolean> {
    const slug = campaign.value
    waiting++
    const turn = queue.then(async () => {
      if (slug !== campaign.value || !view.value) return false
      error.value = ''
      doing.value = kind
      try {
        const next = await $fetch<V>(url(slug), { method: 'POST', body: body() })
        if (slug === campaign.value) view.value = next
        return true
      }
      catch (e) {
        // Changed on another device: catch up first, then say so
        if ((e as { statusCode?: number }).statusCode === 409) await load(slug)
        if (slug === campaign.value) error.value = errorText(e)
        return false
      }
    }).finally(() => { waiting-- })
    queue = turn
    return turn
  }

  /** Does one thing. */
  const act = (action: A | { type: 'undo' }) => send(action.type, () => ({ rev: view.value!.rev, action } satisfies TrackerRequest<A>))

  /** Loads what changed elsewhere, unless a step is on its way. */
  async function refresh() {
    const slug = campaign.value
    if (waiting || !view.value || !loggedIn.value) return
    const loaded = await $fetch<V>(url(slug)).catch(() => null)
    if (loaded && !waiting && slug === campaign.value && loaded.rev >= view.value.rev) view.value = loaded
  }

  return { campaign, view, error, doing, act, refresh, isWaiting: () => waiting > 0 }
}
