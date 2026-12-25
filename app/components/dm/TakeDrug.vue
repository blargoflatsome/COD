<template>
  <div class="mt-3 border-t border-default pt-3">
    <form class="flex gap-2" @submit.prevent="emit('take', drug)">
      <USelect v-model="drug" :items="items" placeholder="Pick a drug" :aria-label="`Drug for ${person.name}`" class="min-h-11 min-w-0 flex-1" />
      <UButton type="submit" color="secondary" icon="i-lucide-pill" label="Take" :aria-label="`Take: ${person.name}`" class="min-h-11" :disabled="!drug || !!state.rest" />
    </form>
    <ul v-if="active.length" class="!mt-2 !mb-0 list-none !pl-0 text-sm">
      <li v-for="d in active" :key="d.id" class="!my-0 wrap-anywhere">{{ d.name }}: {{ gameTime(tracked.active[d.id]! - state.clock) }} left</li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { drugsIn, gameTime, trackedIn, type Person, type TrackerState } from '#shared/dm/drugs'

// Gives one character a drug, and shows what they're on
const props = defineProps<{ person: Person, state: TrackerState }>()
const emit = defineEmits<{ take: [drug: string] }>()

const picked = ref('')
const drugs = computed(() => drugsIn(props.state))
const items = computed(() => drugs.value.map(d => ({ label: d.name, value: d.id })))
/** The one picked, unless it has been taken off the list since. */
const drug = computed({
  get: () => drugs.value.some(d => d.id === picked.value) ? picked.value : '',
  set: (id) => { picked.value = id },
})
const tracked = computed(() => trackedIn(props.state, props.person.id))
const active = computed(() => drugs.value.filter(d => d.id in tracked.value.active))
</script>
