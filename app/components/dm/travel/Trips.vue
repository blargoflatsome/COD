<template>
  <section aria-labelledby="trips-heading" class="flex flex-col gap-6">
    <h2 id="trips-heading" ref="heading" tabindex="-1" class="my-0 text-lg">Trips ({{ trips.length }})</h2>
    <p v-if="!trips.length" class="my-0 text-muted">No trips yet. Each one is saved here when it ends.</p>
    <p v-else class="my-0 text-sm text-muted">Newest first. Removing a trip, such as a test, leaves Places and who has been there as they are.</p>
    <div class="flex flex-col gap-4">
      <details v-for="t in trips" :key="t.id" class="rounded-md border border-default bg-muted">
        <summary class="min-h-11 cursor-pointer px-4 py-3 wrap-anywhere"><strong>{{ route(t) }}</strong> <span class="text-muted">{{ longDate(t.date) }}, {{ OUTCOMES[t.outcome] }}</span></summary>
        <div class="flex flex-col gap-6 border-t border-default p-4">
          <p class="my-0 wrap-anywhere">Headed for {{ nameOf(t.plan.to) }}{{ t.crossed ? `, through ${nameOf(t.crossed)}` : '' }}. {{ t.plan.method }}, {{ t.exhaustion }} Exhaustion{{ rested(t) ? ', then a Long Rest' : '' }}.{{ t.plan.blind ? ' Blind Travel.' : '' }}</p>
          <p v-if="t.change" class="my-0 wrap-anywhere whitespace-pre-line">{{ t.change }}</p>
          <DmTravelStory :walk="t" />
          <div>
            <h3 class="mt-0 mb-3 text-base">Hopes</h3>
            <DmTravelHopes :walk="t" />
          </div>
          <UButton color="neutral" variant="subtle" class="self-start" icon="i-lucide-trash-2" label="Remove from the log" :aria-label="`Remove from the log: ${route(t)}, ${longDate(t.date)}`" @click="remove(t)" />
        </div>
      </details>
    </div>
  </section>
</template>

<script setup lang="ts">
import { OUTCOMES, placeOf, rested, type Trip, type TravelAction } from '#shared/dm/travel'
import type { TravelView } from '#shared/dm/travelStore'

// Every trip the party has taken, newest first
const props = defineProps<{ view: TravelView, act: (action: TravelAction) => Promise<boolean> }>()
const heading = useTemplateRef<HTMLHeadingElement>('heading')
const trips = computed(() => props.view.state.trips.toReversed())
const nameOf = (id: string | null) => placeOf(props.view.state, id)?.name ?? 'somewhere unknown'
async function remove(t: Trip) {
  // Its button goes with it, so the focus moves to the list's heading
  if (window.confirm(`Remove ${route(t)} from the log? Undo brings it back.`) && await props.act({ type: 'removeTrip', trip: t.id })) heading.value?.focus()
}
const route = (t: Trip) => `${t.plan.from ? `${nameOf(t.plan.from)} to ` : 'To '}${nameOf(t.end)}`
</script>
