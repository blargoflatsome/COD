<template>
  <div class="mx-auto max-w-2xl">
    <p v-if="!view && !loadError" class="text-muted" role="status">Loading…</p>
    <UCard v-else-if="!view" class="my-6">
      <h1 class="!mt-0 text-2xl">That link didn't work</h1>
      <p class="!mb-0">{{ loadError }}</p>
    </UCard>

    <template v-else>
      <h1 class="wrap-anywhere">{{ view.name }}</h1>
      <p class="text-sm text-muted">This link is only yours. Bookmark it and use it for every trip.</p>

      <UCard as="section" class="my-6" aria-labelledby="hope-heading">
        <h2 id="hope-heading" class="!mt-0 text-xl wrap-anywhere">{{ heading }}</h2>
        <form v-if="view.stage === 'planning'" class="space-y-3" novalidate @submit.prevent="send">
          <UFormField label="What does your character believe or hope to find, or to have happen, in the next location?">
            <UTextarea v-model="draft" :maxlength="HOPE_MAX" :rows="4" autoresize class="w-full" />
          </UFormField>
          <p v-if="error" class="!my-0 text-error" role="alert">{{ error }}</p>
          <p class="!my-0 text-sm" role="status">{{ status }}</p>
          <UButton type="submit" color="secondary" size="lg" :label="view.hope ? 'Send the change' : 'Send to the DM'" :loading="busy" />
        </form>
        <p v-else-if="view.stage === 'away'" class="!my-0">Your character isn't on this trip.</p>
        <template v-else>
          <p v-if="view.hope" class="!my-0 wrap-anywhere whitespace-pre-line"><span class="text-muted">You hoped for:</span> {{ view.hope }}</p>
          <p v-else class="!my-0 text-muted">You didn't send a hope for this trip.</p>
        </template>
      </UCard>

      <template v-if="view.walk">
        <UCard as="section" class="my-6" aria-label="How it's going">
          <p class="!my-0 text-lg" role="status">{{ progress }}</p>
          <p class="!mb-0">{{ onTheWay ? 'You\'ll have' : 'You have' }} <strong>{{ view.walk.exhaustion }} Exhaustion</strong> {{ onTheWay ? 'when the walk ends.' : 'from this walk.' }}{{ view.walk.stealth === null ? '' : ` Your party's Stealth is ${view.walk.stealth}.` }}</p>
        </UCard>

        <UCard v-if="view.stage === 'walking'" as="section" class="my-6" aria-labelledby="checks-heading">
          <h2 id="checks-heading" class="!mt-0 text-xl">Road Checks</h2>
          <p class="!mt-0">Your party can make as many as you like before the Lead Walker rolls, but each one only once a Shift. The Lead Walker can't make them. One of you rolls, and someone else can help for Advantage. If you have another idea, ask.</p>
          <ul class="!my-0 list-none divide-y divide-default !pl-0">
            <li v-for="c in checks" :key="c.id" class="!my-0 py-3">
              <template v-if="c.used"><s class="text-muted">{{ c.name }}</s> <span class="text-sm text-muted">({{ c.used.passed === null ? 'done' : c.used.passed ? 'passed' : 'failed' }}, once a {{ c.once ? 'walk' : 'Shift' }})</span></template>
              <template v-else>
                <strong>{{ c.name }}</strong> <span class="text-sm text-muted">{{ c.roll }}{{ c.once ? ', once a walk' : '' }}</span>
                <span class="block text-sm">Pass: {{ c.pass }}. Fail: {{ c.fail }}.</span>
              </template>
            </li>
          </ul>
          <h3 class="!mb-1 text-lg">Or end the walk</h3>
          <p class="!my-0">You take the Exhaustion, end up somewhere else and look for a safe place to rest. If you don't find one, you can keep looking for 1 more Exhaustion, or rest anyway and risk an attack or nightmares. You start again from there with no successes.</p>
        </UCard>
      </template>

      <section v-if="view.past.length" class="my-6" aria-labelledby="past-heading">
        <h2 id="past-heading" class="text-xl">Your past hopes</h2>
        <ul class="!my-0 list-none space-y-3 !pl-0">
          <li v-for="p in view.past" :key="p.id" class="!my-0 wrap-anywhere">
            <span class="block text-sm text-muted">{{ longDate(p.date) }}{{ p.destination ? `, to ${p.destination}` : '' }}</span>
            <span class="whitespace-pre-line">{{ p.hope }}</span>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { HOPE_MAX, ROAD_CHECKS } from '#shared/dm/roadChecks'
import type { PlayerTravel } from '#shared/dm/travelStore'

// A player's private link, the same for the whole campaign: what they hope for, and the walk as it happens
definePageMeta({ navigation: false })
useSeoMeta({ title: 'Your travels', robots: 'noindex, nofollow' })

const api = `/api/travel/${useRoute().params.token}`
/** Seconds between looks: often on the road, where Road Checks get crossed off. */
const EVERY = { walking: 5, waiting: 20 }

const view = ref<PlayerTravel | null>(null)
const loadError = ref('')
const error = ref('')
const status = ref('')
const busy = ref(false)
const draft = ref('')

const heading = computed(() => {
  const { stage, destination } = view.value!
  if (stage === 'planning') return destination ? `Next: ${destination}` : 'The next location'
  if (stage === 'threshold') return 'You\'ve reached a Threshold'
  if (stage === 'camp') return 'You\'ve ended the walk'
  if (stage === 'arrived') return 'The walk is over'
  return destination ? `You're on the road to ${destination}` : 'You\'re on the road'
})
const progress = computed(() => {
  const { stage, walk } = view.value!
  if (stage === 'walking') return `Shift ${walk!.shift}. ${walk!.successes} of 3 successes${walk!.crossed ? ' since the Threshold' : ''}.`
  if (stage === 'threshold') return 'You have all 3 successes to get here. You need 3 more on the other side.'
  return stage === 'camp' ? 'You\'re looking for somewhere to rest.' : `You have all ${walk!.crossed ? 6 : 3} successes.`
})
/** The walk isn't over yet, so its Exhaustion hasn't landed. */
const onTheWay = computed(() => view.value?.stage === 'walking' || view.value?.stage === 'threshold')
const checks = computed(() => ROAD_CHECKS.map(c => ({ ...c, used: view.value!.walk?.used.find(u => u.id === c.id) })))

/** Shows what the server sent. What they're still typing stays. */
function show(next: PlayerTravel) {
  if (!view.value || draft.value === view.value.hope) draft.value = next.hope
  view.value = next
}

onMounted(async () => {
  try { show(await $fetch<PlayerTravel>(api)) }
  catch (e) { loadError.value = errorText(e) }
})
usePoll(async () => {
  if (!view.value || busy.value) return
  const next = await $fetch<PlayerTravel>(api).catch(() => null)
  if (next && !busy.value) show(next)
}, () => onTheWay.value ? EVERY.walking : EVERY.waiting)

async function send() {
  busy.value = true
  error.value = ''
  status.value = ''
  try {
    const next = await $fetch<PlayerTravel>(api, { method: 'POST', body: { hope: draft.value } })
    view.value = next
    draft.value = next.hope
    status.value = next.hope ? 'Sent. You can change it until your party sets out.' : 'Cleared.'
  }
  catch (e) { error.value = errorText(e) }
  busy.value = false
}
</script>
