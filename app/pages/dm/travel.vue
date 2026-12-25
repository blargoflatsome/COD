<template>
  <DmPage title="Shadow Walk tracker">
    <UFormField label="Campaign" class="mt-8 mb-10 max-w-sm">
      <USelect v-model="campaign" :items="campaignItems" class="w-full" />
    </UFormField>

    <p v-if="!view" class="text-muted" role="status">{{ error || 'Loading…' }}</p>
    <template v-else>
      <p v-if="!view.party.length">No characters in this campaign yet. Add them on the <NuxtLink to="/dm/characters">Characters page</NuxtLink>.</p>

      <UTabs :key="campaign" v-model="tab" :items="TABS" color="secondary" variant="link" size="xl" class="w-full gap-8" :ui="{ trigger: 'data-[state=active]:text-highlighted', indicator: 'h-0.5' }">
        <template #journey>
          <h2 ref="heading" tabindex="-1" class="mt-0 mb-6 scroll-mt-20 text-xl wrap-anywhere">{{ title }}</h2>
          <DmTravelPlan v-if="!view.state.walk" :view="view" :act="act" @new-link="newLink" />
          <DmTravelWalk v-else :view="view" :walk="view.state.walk" :act="act" />
        </template>
        <template #places><DmTravelPlaces :view="view" :act="act" /></template>
        <template #trips><DmTravelTrips :view="view" :act="act" /></template>
      </UTabs>

      <DmTravelBar :last="view.last" :error="error" :stacked="tab === 'journey' && !!view.state.walk" @undo="act({ type: 'undo' })" @close="error = ''">
        <template v-if="tab === 'journey'">
          <DmTravelSetOut v-if="!view.state.walk" :view="view" :act="act" />
          <UButton v-else color="neutral" variant="subtle" size="lg" icon="i-lucide-x" label="Cancel" aria-label="Cancel the walk" @click="cancel" />
        </template>
      </DmTravelBar>
    </template>
  </DmPage>
</template>

<script setup lang="ts">
import { arrived, atThreshold, placeOf, shiftNumber, type TravelAction } from '#shared/dm/travel'
import type { TravelView } from '#shared/dm/travelStore'

// Runs a Shadow Walk and remembers where the party has been. Rules: shared/dm/travel.ts
definePageMeta({ navigation: false })

const TABS = [{ label: 'Journey', slot: 'journey' as const, value: 'journey' }, { label: 'Places', slot: 'places' as const, value: 'places' }, { label: 'Trip log', slot: 'trips' as const, value: 'trips' }]
const HOPES_EVERY = 10

const { data: campaigns } = await useAsyncData('campaigns', () => queryCollection('campaigns').order('order', 'ASC').all())
const campaignItems = computed(() => (campaigns.value ?? []).map(c => ({ label: c.name, value: c.slug })))
const { campaign, view, error, act, send, refresh } = useDmTracker<TravelView, TravelAction>('travel', campaignItems)
const heading = useTemplateRef<HTMLHeadingElement>('heading')
const tab = ref('journey')
// Neither focus nor Back to top lands on the message bar at the bottom (WCAG 2.4.11)
useHead({ htmlAttrs: { style: 'scroll-padding-bottom: 9rem; --bottom-bar: 8rem' } })

/** Drops the walk and goes back to planning, for a test or a mistake. */
function cancel() {
  if (window.confirm('Cancel this walk? OK goes back to planning, and nothing is saved in the Trip log. Undo brings the walk back.')) act({ type: 'cancel' })
}

/** Where the journey has got to. */
const title = computed(() => {
  if (!view.value) return ''
  const { walk } = view.value.state
  if (!walk) return 'Plan the walk'
  if (walk.camp && walk.camp !== 'over') return 'Making camp'
  if (atThreshold(walk)) return 'At the Threshold'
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
