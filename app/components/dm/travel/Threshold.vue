<template>
  <UCard as="section" aria-labelledby="threshold-heading" :ui="{ body: 'flex flex-col gap-5' }">
    <h3 id="threshold-heading" class="my-0 text-lg wrap-anywhere">A Threshold on the way to {{ target?.name }}</h3>
    <p class="my-0">They have to go through it, and anything can happen when they do. Then it's {{ SHIFTS_NEEDED }} more successes to get there.</p>
    <p v-if="newcomers.length" class="my-0 wrap-anywhere">No visit to Tier {{ target!.tier }} on record for {{ newcomers.map(p => p.name).join(', ') }}. A first crossing gives the next Heart Gift.</p>
    <form class="flex flex-col items-stretch gap-6 border-t border-default pt-6" novalidate @submit.prevent="act({ type: 'cross', place: form.place, tier: form.tier || null })">
      <div class="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <UFormField label="Name of the Threshold" help="It's added to Places, with everyone on this walk as having been there.">
          <UInput v-model="form.place" :maxlength="NAME_MAX" autocomplete="off" class="w-full" />
        </UFormField>
        <UFormField label="Tier"><USelect v-model="form.tier" :items="TIERS" class="w-full" /></UFormField>
      </div>
      <UButton type="submit" class="self-start" color="secondary" size="lg" icon="i-lucide-door-open" label="Go through" />
    </form>
  </UCard>
</template>

<script setup lang="ts">
import { TIERS } from '~/utils/dm/tiers'
import { NAME_MAX, newToTier, placeOf, SHIFTS_NEEDED, tierOf, travelers, type TravelAction, type Walk } from '#shared/dm/travel'
import type { TravelView } from '#shared/dm/travelStore'

// Halfway: naming the Threshold before the walk carries on past it
const props = defineProps<{ view: TravelView, walk: Walk, act: (action: TravelAction) => Promise<boolean> }>()

const target = computed(() => placeOf(props.view.state, props.walk.plan.to))
const newcomers = computed(() => target.value?.tier ? newToTier(props.view.state, travelers(props.walk.plan, props.view.party), target.value.tier) : [])
const form = reactive({ place: '', tier: tierOf(props.view.state, props.walk) ?? 0 })
</script>
