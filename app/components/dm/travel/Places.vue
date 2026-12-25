<template>
  <div class="flex flex-col gap-8">
    <UCard as="section" aria-labelledby="places-heading" :ui="{ body: 'flex flex-col gap-4' }">
      <h2 id="places-heading" ref="heading" tabindex="-1" class="my-0 text-lg">Places ({{ state.places.length }})</h2>
      <p class="my-0 text-sm text-muted">Every campaign shares these. Who has been there is only this campaign's characters.</p>
      <p v-if="!state.places.length" class="my-0 text-muted">None yet. Add the places they know first.</p>
      <ul class="my-0 list-none divide-y divide-default !pl-0">
        <li v-for="p in places" :key="p.id" class="my-0 py-6 last:pb-0">
          <DmTravelPlaceForm v-if="editing === p.id" :place="p" :party="view.party" :act="act" @done="close" />
          <div v-else class="flex flex-wrap items-start justify-between gap-4">
            <div class="min-w-0 flex-1 basis-48 wrap-anywhere">
              <strong>{{ p.name }}</strong>
              <span class="mt-1 block text-sm text-muted">{{ PLACE_KINDS[p.kind] }}{{ p.tier ? `, Tier ${p.tier}` : '' }}</span>
              <span class="mt-1 block text-sm">{{ visitors(p) }}</span>
              <span v-for="t in changes(p)" :key="t.id" class="mt-1 block text-sm whitespace-pre-line">{{ longDate(t.date) }}: {{ t.change }}</span>
            </div>
            <span class="flex gap-2">
              <UButton color="neutral" variant="subtle" label="Edit" :aria-label="`Edit ${p.name}`" @click="editing = p.id" />
              <UButton color="neutral" variant="subtle" icon="i-lucide-trash-2" :aria-label="`Remove ${p.name}`" @click="remove(p)" />
            </span>
          </div>
        </li>
      </ul>
    </UCard>

    <UCard as="section" aria-labelledby="add-place-heading" :ui="{ body: 'flex flex-col gap-6' }">
      <h2 id="add-place-heading" class="my-0 text-lg">Add a place</h2>
      <DmTravelPlaceForm :key="state.places.length" :party="view.party" :act="act" />
    </UCard>

    <UCard as="section" aria-labelledby="routes-heading" :ui="{ body: 'flex flex-col gap-4' }">
      <h2 id="routes-heading" class="my-0 text-lg">Routes</h2>
      <p class="my-0 text-sm text-muted">Anchor one they travel often, and its DC is {{ ANCHORED_ROUTE_DC }} both ways when they travel the same way.</p>
      <p v-if="!known.length" class="my-0 text-muted">No trips yet.</p>
      <ul v-else class="my-0 mt-2 flex list-none flex-col gap-5 !pl-0">
        <li v-for="r in known" :key="r.key" class="my-0 wrap-anywhere">
          <UCheckbox :model-value="r.anchored" :label="`Anchor ${nameOf(r.a)} and ${nameOf(r.b)}`" :description="`${r.method}, ${r.trips} ${r.trips === 1 ? 'trip' : 'trips'}`" @update:model-value="act({ type: 'anchor', route: r.key, on: $event === true })" />
        </li>
      </ul>
    </UCard>
  </div>
</template>

<script setup lang="ts">
import { ANCHORED_ROUTE_DC, PLACE_KINDS, placeOf, routes, type Place, type TravelAction } from '#shared/dm/travel'
import type { TravelView } from '#shared/dm/travelStore'

// Everywhere the party knows of, who has been there, and the routes between
const props = defineProps<{ view: TravelView, act: (action: TravelAction) => Promise<boolean> }>()
const heading = useTemplateRef<HTMLHeadingElement>('heading')
const editing = ref('')

const state = computed(() => props.view.state)
const places = computed(() => state.value.places.toSorted((a, b) => (a.tier ?? 9) - (b.tier ?? 9) || a.name.localeCompare(b.name)))
const known = computed(() => routes(state.value))
const nameOf = (id: string) => placeOf(state.value, id)?.name ?? ''
const changes = (p: Place) => state.value.trips.filter(t => t.end === p.id && t.change)
function visitors(p: Place) {
  const names = props.view.party.filter(c => p.visited.includes(c.id)).map(c => c.name)
  return names.length ? `Been there: ${names.join(', ')}` : 'Nobody in this campaign has been there.'
}
function close() {
  editing.value = ''
  heading.value?.focus()
}
async function remove(p: Place) {
  if (window.confirm(`Remove ${p.name} from every campaign? Undo brings it back.`) && await props.act({ type: 'removePlace', place: p.id })) heading.value?.focus()
}
</script>
