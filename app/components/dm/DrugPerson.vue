<template>
  <UCard as="section" :aria-labelledby="`${id}-name`">
    <template #header>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 :id="`${id}-name`" class="!my-0 min-w-0 text-lg wrap-anywhere">{{ person.name }}</h2>
        <UButton v-if="npc" color="neutral" variant="ghost" size="sm" icon="i-lucide-x" :aria-label="`Remove ${person.name}`" @click="emit('remove')" />
      </div>
    </template>

    <div class="space-y-4">
      <div v-if="t.down">
        <p class="!mt-0 !mb-2 text-error">
          <template v-if="t.down === 'dying'"><strong class="!text-error">Making Death Saving Throws.</strong> Non-magical attempts to stabilize or heal them have disadvantage.</template>
          <strong v-else class="!text-error">Dead: 6 levels of Exhaustion.</strong>
        </p>
        <UButton color="neutral" variant="outline" size="sm" label="Back up" :aria-label="`${person.name} is back up`" @click="emit('act', { type: 'recover', person: person.id })" />
      </div>

      <ul v-if="saves.length" class="!my-0 list-none !pl-0">
        <li v-for="c in saves" :key="c.id" class="!my-0"><a href="#checks-heading" class="inline-block py-1 text-(--color-action-light)">Call for: {{ c.save }} save, DC {{ c.dc }}</a></li>
      </ul>

      <div class="flex flex-wrap gap-2">
        <UButton
          v-for="d in drugs"
          :key="d.id"
          color="secondary"
          icon="i-lucide-pill"
          class="min-h-11 max-w-full wrap-anywhere"
          :ui="{ label: 'whitespace-normal' }"
          :label="d.name"
          :aria-label="`Give ${person.name} ${d.name}`"
          :disabled="!!state.rest"
          @click="emit('act', { type: 'dose', person: person.id, drug: d.id })"
        />
      </div>

      <div v-for="d in active" :key="d.id" class="rounded-md border border-default bg-black p-3 text-sm wrap-anywhere">
        <h3 class="!my-0 text-base">{{ d.name }}: {{ gameTime(t.active[d.id]! - state.clock) }} left</h3>
        <template v-for="list in [{ label: 'Effects', items: d.effects }, { label: 'Side effects', items: d.sideEffects }]" :key="list.label">
          <template v-if="list.items.length">
            <p class="!mt-2 !mb-0 text-muted">{{ list.label }}</p>
            <ul class="!my-0 list-disc !pl-5"><li v-for="(e, i) in list.items" :key="i" class="!my-0">{{ e }}</li></ul>
          </template>
        </template>
      </div>

      <div class="flex items-center gap-3">
        <UButton color="neutral" variant="outline" class="size-11 justify-center" icon="i-lucide-minus" :aria-label="`Take a level of Exhaustion off ${person.name}`" :disabled="!t.exhaustion" @click="emit('act', { type: 'exhaustion', person: person.id, by: -1 })" />
        <p class="!my-0 min-w-0 flex-1 text-center">
          <strong>Exhaustion {{ level }}</strong>
          <span v-if="craving(t).length" class="block text-sm">{{ craving(t).length }} from addiction</span>
          <span v-if="lost.d20 || lost.speed" class="block text-sm text-muted">{{ lost.d20 ? `−${lost.d20} to d20 Tests, ` : '' }}−{{ lost.speed }} ft speed</span>
        </p>
        <UButton color="neutral" variant="outline" class="size-11 justify-center" icon="i-lucide-plus" :aria-label="`Give ${person.name} a level of Exhaustion`" :disabled="level >= MAX_EXHAUSTION" @click="emit('act', { type: 'exhaustion', person: person.id, by: 1 })" />
      </div>
      <p v-if="level === MAX_EXHAUSTION - 1" class="!my-0 text-warning">One level from the 6th.</p>

      <ul v-if="notes.length" class="!my-0 list-disc !pl-5 wrap-anywhere"><li v-for="n in notes" :key="n" class="!my-0">{{ n }}</li></ul>

      <details>
        <summary class="min-h-11 cursor-pointer py-2">Addictions ({{ t.addicted.length }})</summary>
        <div class="space-y-1">
          <UCheckbox
            v-for="d in drugs"
            :key="d.id"
            :model-value="t.addicted.includes(d.id)"
            :label="d.name"
            :aria-label="`${person.name} is addicted to ${d.name}`"
            class="py-2 wrap-anywhere"
            @update:model-value="emit('act', { type: 'addicted', person: person.id, drug: d.id, on: $event === true })"
          />
        </div>
      </details>
    </div>
  </UCard>
</template>

<script setup lang="ts">
import { craving, drugsIn, exhaustionOf, gameTime, MAX_EXHAUSTION, penalties, trackedIn, type DrugAction, type Person, type TrackerState } from '#shared/dm/drugs'

// One character on the drug tracker
const props = defineProps<{ person: Person, npc: boolean, state: TrackerState }>()
const emit = defineEmits<{ act: [action: DrugAction], remove: [] }>()
const id = useId()

const t = computed(() => trackedIn(props.state, props.person.id))
const drugs = computed(() => drugsIn(props.state))
const active = computed(() => drugs.value.filter(d => d.id in t.value.active))
const saves = computed(() => props.state.checks.filter(c => c.person === props.person.id))
const level = computed(() => exhaustionOf(t.value))
const lost = computed(() => penalties(props.state, t.value))
const notes = computed(() => drugs.value.flatMap((d) => {
  const { doses, addicted, charisma } = t.value
  const left = (charisma[d.id] ?? 0) - props.state.clock
  return [
    ...(doses[d.id] ? [`${d.name}: ${doses[d.id]} ${doses[d.id] === 1 ? 'dose' : 'doses'} today`] : []),
    ...(addicted.includes(d.id) ? [`Addicted to ${d.name}`] : []),
    ...(left > 0 ? [`Disadvantage on Charisma checks: ${gameTime(left)} left`] : []),
  ]
}))
</script>
