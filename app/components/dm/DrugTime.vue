<template>
  <div class="flex flex-wrap gap-2">
    <UButton v-for="s in STEPS" :key="s.label" color="neutral" variant="outline" size="lg" :label="s.label" :disabled="!!view.state.rest" @click="emit('act', { type: 'time', seconds: s.seconds })" />
    <UButton color="secondary" size="lg" icon="i-lucide-moon" :label="stuck ? 'Finish long rest' : 'Long rest'" :disabled="!!view.state.rest && !stuck" @click="rest" />
  </div>
</template>

<script setup lang="ts">
import { HOUR, MINUTE, restStuck, ROUND, type DrugAction } from '#shared/dm/drugs'
import type { TrackerView } from '#shared/dm/drugStore'

// The buttons that pass time for everyone in a campaign
const props = defineProps<{ view: TrackerView, isWaiting: () => boolean }>()
const emit = defineEmits<{ act: [action: DrugAction] }>()

const STEPS = [
  { label: '+1 round', seconds: ROUND },
  { label: '+1 min', seconds: MINUTE },
  { label: '+10 min', seconds: 10 * MINUTE },
  { label: '+1 hour', seconds: HOUR },
]
const stuck = computed(() => restStuck(props.view.state, props.view.party))

/** Unlike the other taps, a double tap is one long rest. */
function rest(e: MouseEvent) {
  if (!props.isWaiting() && e.detail < 2) emit('act', { type: 'rest' })
}
</script>
