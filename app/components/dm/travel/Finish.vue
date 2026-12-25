<template>
  <UCard as="section" aria-labelledby="finish-heading" :ui="{ body: 'flex flex-col gap-5' }">
    <h3 id="finish-heading" class="my-0 text-lg">{{ OUTCOMES[outcome] }}</h3>
    <p class="my-0">{{ about }}</p>
    <p class="my-0"><strong>Everyone gains {{ walk.exhaustion }} Exhaustion.</strong> {{ restText }}</p>
    <form class="flex flex-col items-stretch gap-6 border-t border-default pt-6" novalidate @submit.prevent="save">
      <div v-if="outcome === 'drift'" class="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <UFormField label="Where they end up" hint="Optional">
          <UInput v-model="form.place" :maxlength="NAME_MAX" autocomplete="off" class="w-full" />
        </UFormField>
        <UFormField label="Tier"><USelect v-model="form.tier" :items="TIERS" class="w-full" /></UFormField>
      </div>
      <UFormField :label="outcome === 'drift' ? 'What it\'s like there' : 'What\'s different there'" hint="Optional">
        <UTextarea v-model="form.change" :maxlength="NOTE_MAX" :rows="3" autoresize class="w-full" />
      </UFormField>
      <UFormField label="Date played" class="max-w-xs"><UInput v-model="form.date" type="date" class="w-full" /></UFormField>
      <UButton type="submit" class="self-start" color="secondary" size="lg" label="Save the trip" />
    </form>
  </UCard>
</template>

<script setup lang="ts">
import { TIERS } from '~/utils/dm/tiers'
import { NAME_MAX, NOTE_MAX, outcomeOf, OUTCOMES, placeOf, rested, tierOf, type TravelAction, type Walk } from '#shared/dm/travel'
import type { TravelView } from '#shared/dm/travelStore'

// The end of a walk: how they arrive, the Exhaustion that lands, and saving the trip
const props = defineProps<{ view: TravelView, walk: Walk, act: (action: TravelAction) => Promise<boolean> }>()

const outcome = computed(() => outcomeOf(props.walk))
const target = computed(() => placeOf(props.view.state, props.walk.plan.to))
const about = computed(() => {
  if (outcome.value === 'drift') return 'They didn\'t reach it. You decide where they are.'
  const place = target.value?.name
  return outcome.value === 'true' ? `They reach ${place} just as they pictured it.` : `They reach ${place}, but what manifested on the road has changed it.`
})
const restText = computed(() => {
  if (rested(props.walk)) return 'Then they take a Long Rest, which removes 1 level each.'
  if (props.walk.rest === 'attack') return 'Their rest was interrupted by an attack.'
  return props.walk.rest ? 'They didn\'t get a rest.' : ''
})

const form = reactive({ place: '', tier: tierOf(props.view.state, props.walk) ?? 0, change: '', date: todayStr() })
const save = () => props.act({ type: 'finish', ...form, tier: form.tier || null })
</script>
