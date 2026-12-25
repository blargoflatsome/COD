<template>
  <!-- Wide screens: where and Cohesion on the left, everyone's hopes beside them -->
  <div class="grid grid-cols-1 items-start gap-8 lg:grid-cols-2 lg:grid-rows-[auto_1fr]">
    <UCard as="section" aria-labelledby="where-heading" class="min-w-0" :ui="{ body: 'flex flex-col gap-6' }">
      <h3 id="where-heading" class="my-0 text-lg"><span class="text-muted">1.</span> Where they're going</h3>
      <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <UFormField label="From">
          <USelect :model-value="plan.from || NOWHERE" :items="placeItems" class="w-full" @update:model-value="set({ from: placeId($event) })" />
        </UFormField>
        <UFormField label="To">
          <USelect :model-value="plan.to || NOWHERE" :items="placeItems" class="w-full" @update:model-value="set({ to: placeId($event) })" />
        </UFormField>
        <UFormField label="How they travel">
          <UInput :key="plan.method" :default-value="plan.method" maxlength="40" autocomplete="off" :list="`${id}-methods`" class="w-full" @change="set({ method: ($event.target as HTMLInputElement).value })" />
          <datalist :id="`${id}-methods`"><option v-for="m in methods" :key="m" :value="m" /></datalist>
        </UFormField>
        <UFormField label="Stability" :help="anchored ? undefined : `Such as ${STABILITY[plan.stability].about}.`">
          <USelect :model-value="plan.stability" :items="stabilityItems" :disabled="anchored" class="w-full" @update:model-value="set({ stability: $event })" />
        </UFormField>
      </div>
      <p v-if="anchored" class="my-0">This route is anchored, so the DC is {{ dc }}.</p>
      <div class="flex flex-col gap-5">
        <UCheckbox :model-value="plan.threshold" label="It crosses a Threshold" description="3 successes reach the Threshold, then 3 more reach the destination. It's all one walk." @update:model-value="set({ threshold: $event === true })" />
        <UCheckbox :model-value="plan.show" label="Show players the destination" @update:model-value="set({ show: $event === true })" />
      </div>
      <details class="rounded-md border border-default">
        <summary class="min-h-11 cursor-pointer px-4 py-2.5">Add a place</summary>
        <DmTravelPlaceForm :key="state.places.length" class="px-4 pt-3 pb-4" :party="view.party" :act="act" />
      </details>
    </UCard>

    <UCard as="section" aria-labelledby="hopes-heading" class="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1" :ui="{ body: 'flex flex-col gap-4' }">
      <h3 id="hopes-heading" class="my-0 text-lg"><span class="text-muted">2.</span> Hopes <span class="text-base font-normal text-muted">({{ hopes.length - missing.length }} of {{ hopes.length }} in)</span></h3>
      <p class="my-0 text-sm text-muted">Each player sends theirs from their own link, and it shows here within a few seconds. The link never changes, so they can bookmark it.</p>
      <p v-if="clashes.length" class="my-0 text-sm text-warning">{{ clashes.map(p => p.name).join(', ') }} sent something newer than what you typed. Yours is used unless you change it.</p>
      <ul class="my-0 list-none divide-y divide-default !pl-0">
        <li v-for="p in view.party" :key="p.id" class="my-0 py-6 last:pb-0">
          <DmTravelHope :person="p" :view="view" :act="act" @new-link="emit('newLink', p)" @away="setAway(p.id, $event)" />
        </li>
      </ul>
    </UCard>

    <UCard as="section" aria-labelledby="cohesion-heading" class="min-w-0" :ui="{ body: 'flex flex-col gap-6' }">
      <h3 id="cohesion-heading" class="my-0 text-lg"><span class="text-muted">3.</span> Cohesion ({{ signed(cohesion) }})</h3>
      <p class="my-0 text-sm text-muted">Added to the Lead Walker's roll only. Then tap <strong>Set out</strong> at the bottom of the screen.</p>
      <div class="flex flex-col gap-5">
        <UCheckbox :model-value="plan.anchor" label="A map, photograph or relic from there (+3)" @update:model-value="set({ anchor: $event === true })" />
        <UCheckbox :model-value="firsthand" label="One of them has been there (+2)" :description="plan.firsthand === null ? 'Filled in from Places.' : undefined" @update:model-value="set({ firsthand: $event === true })" />
        <UCheckbox :model-value="plan.records" label="Detailed records or tales (+2)" @update:model-value="set({ records: $event === true })" />
        <URadioGroup :model-value="plan.vision" legend="What they expect to find" :ui="{ legend: 'mb-3', fieldset: 'gap-y-3' }" :items="VISIONS" @update:model-value="set({ vision: $event as Vision })" />
        <UCheckbox :model-value="plan.blind" label="Blind Travel" description="No number. It reminds you to take more liberties on the road and at the end." @update:model-value="set({ blind: $event === true })" />
      </div>
    </UCard>
  </div>
</template>

<script setup lang="ts">
import { signed } from '#shared/characters/changes'
import { beenThere, cohesionOf, hopeOf, isAnchored, STABILITY, startingDc, travelers, type Plan, type Stability, type TravelAction, type Vision } from '#shared/dm/travel'
import type { TravelView } from '#shared/dm/travelStore'

// Before they set out: where to, what everyone hopes for, and the Cohesion
const props = defineProps<{ view: TravelView, act: (action: TravelAction) => Promise<boolean> }>()
const emit = defineEmits<{ newLink: [person: { id: string, name: string }] }>()

/** A select can't have an empty value. */
const NOWHERE = 'none'
const VISIONS = [{ value: 'none', label: 'Nothing they\'ve settled on' }, { value: 'shared', label: 'They all agree on one thing (+2)' }, { value: 'conflict', label: 'They hold opposing ideas (-2)' }]
const stabilityItems = (Object.keys(STABILITY) as Stability[]).map(value => ({ value, label: `${STABILITY[value].name} (DC ${STABILITY[value].dc})` }))

const id = useId()
const state = computed(() => props.view.state)
const plan = computed(() => state.value.plan)
const placeItems = computed(() => [{ value: NOWHERE, label: 'Not picked' }, ...state.value.places.map(p => ({ value: p.id, label: p.tier ? `${p.name} (Tier ${p.tier})` : p.name })).sort((a, b) => a.label.localeCompare(b.label))])
const methods = computed(() => [...new Set(['On foot', 'Ship', ...state.value.trips.map(t => t.plan.method)])])
const anchored = computed(() => isAnchored(state.value, plan.value))
const dc = computed(() => startingDc(state.value, plan.value))
const cohesion = computed(() => cohesionOf(state.value, plan.value, props.view.party))
const firsthand = computed(() => plan.value.firsthand ?? beenThere(state.value, plan.value, props.view.party))
const hopes = computed(() => travelers(plan.value, props.view.party).map(p => ({ ...p, ...hopeOf(state.value, props.view.sent, p.id) })))
const missing = computed(() => hopes.value.filter(p => !p.text))
const clashes = computed(() => hopes.value.filter(p => p.clash))

const set = (change: Partial<Plan>) => props.act({ type: 'plan', plan: change })
const placeId = (value: string) => value === NOWHERE ? '' : value
const setAway = (person: string, away: boolean) => set({ away: away ? [...plan.value.away, person] : plan.value.away.filter(p => p !== person) })
</script>
