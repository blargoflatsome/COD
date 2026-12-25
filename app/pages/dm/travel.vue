<template>
  <DmPage title="Shadow Walk tracker">
    <UFormField label="Campaign" class="max-w-sm">
      <USelect v-model="campaign" :items="campaignItems" class="w-full" />
    </UFormField>

    <p v-if="!view" class="text-muted" role="status">{{ error || 'Loading…' }}</p>
    <template v-else>
      <div class="my-4 flex min-h-11 flex-wrap items-center gap-3">
        <p class="!my-0 min-w-0 wrap-anywhere" role="status">{{ view.last ? `${view.last}.` : '' }}</p>
        <UButton v-if="view.last" color="neutral" variant="outline" size="sm" icon="i-lucide-undo-2" label="Undo" @click="act({ type: 'undo' })" />
      </div>
      <!-- Always in sight: the button that went wrong can be far down the page -->
      <div v-if="error" class="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-xl items-center gap-3 rounded-md border border-error bg-default p-3">
        <p class="!my-0 min-w-0 flex-1 text-error wrap-anywhere" role="alert">{{ error }}</p>
        <UButton color="neutral" variant="outline" size="sm" label="Close" aria-label="Close the message" @click="error = ''" />
      </div>
      <p v-if="!view.party.length">No characters in this campaign yet. Add them on the <NuxtLink to="/dm/characters">Characters page</NuxtLink>.</p>

      <UTabs :key="campaign" :items="TABS" color="secondary" variant="link" size="xl" class="w-full">
        <template #journey>
          <h2 ref="heading" tabindex="-1" class="scroll-mt-20 text-xl wrap-anywhere">{{ title }}</h2>
          <DmTravelPlan v-if="!view.state.walk" :view="view" :act="act" @new-link="newLink" />
          <DmTravelWalk v-else :view="view" :walk="view.state.walk" :act="act" />
        </template>
        <template #places><DmTravelPlaces :view="view" :act="act" /></template>
        <template #trips><DmTravelTrips :view="view" /></template>
      </UTabs>
    </template>
  </DmPage>
</template>

<script setup lang="ts">
import { arrived, placeOf, shiftNumber, type TravelAction } from '#shared/dm/travel'
import type { TravelView } from '#shared/dm/travelStore'

// Runs a Shadow Walk and remembers where the party has been. Rules: shared/dm/travel.ts
definePageMeta({ navigation: false })

const TABS = [{ label: 'Journey', slot: 'journey' as const }, { label: 'Places', slot: 'places' as const }, { label: 'Trip log', slot: 'trips' as const }]
const HOPES_EVERY = 10

const { data: campaigns } = await useAsyncData('campaigns', () => queryCollection('campaigns').order('order', 'ASC').all())
const campaignItems = computed(() => (campaigns.value ?? []).map(c => ({ label: c.name, value: c.slug })))
const { campaign, view, error, act, send, refresh } = useDmTracker<TravelView, TravelAction>('travel', campaignItems)
const heading = useTemplateRef<HTMLHeadingElement>('heading')

/** Where the journey has got to. */
const title = computed(() => {
  if (!view.value) return ''
  const { walk } = view.value.state
  if (!walk) return 'Plan the walk'
  if (walk.camp && walk.camp !== 'over') return 'Making camp'
  if (walk.camp || arrived(walk)) return 'The end of the walk'
  return `Shift ${shiftNumber(walk)}, to ${placeOf(view.value.state, walk.plan.to)?.name}`
})
// The buttons that got here are gone, so the focus moves to the new heading
watch(title, async (now, old) => {
  if (!now || !old) return
  await nextTick()
  heading.value?.focus()
})

// Hopes come in while planning. Once they've set out, only the DM changes anything
usePoll(async () => { if (!view.value?.state.walk) await refresh() }, () => HOPES_EVERY)

function newLink(person: { id: string, name: string }) {
  if (window.confirm(`Make a new link for ${person.name}? The one they have stops working.`)) send('link', '/link', () => ({ person: person.id }))
}
</script>
