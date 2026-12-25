<template>
  <section aria-labelledby="trips-heading">
    <h2 id="trips-heading" class="text-lg">Trips ({{ trips.length }})</h2>
    <p v-if="!trips.length" class="text-muted">No trips yet. Each one is saved here when it ends.</p>
    <div class="space-y-3">
      <details v-for="t in trips" :key="t.id" class="rounded-md border border-default bg-muted">
        <summary class="min-h-11 cursor-pointer px-3 py-2 wrap-anywhere"><strong>{{ route(t) }}</strong> <span class="text-muted">{{ longDate(t.date) }}, {{ OUTCOMES[t.outcome] }}</span></summary>
        <div class="space-y-4 px-3 pb-3">
          <p class="!my-0 wrap-anywhere">Headed for {{ nameOf(t.plan.to) }}. {{ t.plan.method }}, {{ t.exhaustion }} Exhaustion{{ rested(t) ? ', then a Long Rest' : '' }}.{{ t.plan.blind ? ' Blind Travel.' : '' }}</p>
          <p v-if="t.change" class="!my-0 wrap-anywhere whitespace-pre-line">{{ t.change }}</p>
          <DmTravelStory :walk="t" />
          <h3 class="!mt-4 !mb-1 text-base">Hopes</h3>
          <DmTravelHopes :walk="t" />
        </div>
      </details>
    </div>
  </section>
</template>

<script setup lang="ts">
import { OUTCOMES, placeOf, rested, type Trip } from '#shared/dm/travel'
import type { TravelView } from '#shared/dm/travelStore'

// Every trip the party has taken, newest first
const props = defineProps<{ view: TravelView }>()
const trips = computed(() => props.view.state.trips.toReversed())
const nameOf = (id: string | null) => placeOf(props.view.state, id)?.name ?? 'somewhere unknown'
const route = (t: Trip) => `${t.plan.from ? `${nameOf(t.plan.from)} to ` : 'To '}${nameOf(t.end)}`
</script>
