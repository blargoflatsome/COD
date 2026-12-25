<template>
  <div class="flex flex-wrap items-center gap-3">
    <p class="!my-0 text-sm wrap-anywhere">
      <strong class="text-highlighted">DC {{ dc }}, Cohesion {{ signed(cohesion) }}</strong>
      <span v-if="missing.length" class="block text-warning">Waiting on {{ missing.length === 1 ? '1 hope' : `${missing.length} hopes` }}</span>
    </p>
    <UButton color="secondary" size="lg" icon="i-lucide-footprints" label="Set out" @click="act({ type: 'setOut' })" />
  </div>
</template>

<script setup lang="ts">
import { signed } from '#shared/characters/changes'
import { cohesionOf, hopeOf, startingDc, travelers, type TravelAction } from '#shared/dm/travel'
import type { TravelView } from '#shared/dm/travelStore'

// The last step of planning, kept in the message bar so it never scrolls away
const props = defineProps<{ view: TravelView, act: (action: TravelAction) => Promise<boolean> }>()
const dc = computed(() => startingDc(props.view.state, props.view.state.plan))
const cohesion = computed(() => cohesionOf(props.view.state, props.view.state.plan, props.view.party))
const missing = computed(() => travelers(props.view.state.plan, props.view.party).filter(p => !hopeOf(props.view.state, props.view.sent, p.id).text))
</script>
