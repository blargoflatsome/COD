<template>
  <div class="grid gap-6">
    <fieldset>
      <legend class="mb-2 font-medium">What to look for</legend>
      <div class="mb-4 flex flex-wrap gap-2">
        <UButton v-for="q in QUICK" :key="q.kind" color="neutral" variant="outline" :label="q.label" @click="filters.types = typesOf(q.kind)" />
      </div>
      <div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8.5rem),1fr))] items-end gap-3 sm:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))]">
        <UFormField v-for="t in LOOT_TYPES" :key="t.value" :label="t.label">
          <USelect :model-value="filters.types[t.value] ?? 0" :items="HOW_OFTEN" class="w-full" @update:model-value="setType(t.value, $event)" />
        </UFormField>
      </div>
    </fieldset>
    <p class="!my-0 text-sm text-muted">Tick any of these to narrow it down. With none ticked, a group doesn't matter.</p>
    <DmLootTags v-model="filters" />
    <div class="grid gap-3 sm:grid-cols-2">
      <UFormField label="How many items">
        <USelect v-model="filters.count" :items="COUNTS" class="w-full" />
      </UFormField>
      <UFormField label="Chance of something out of place">
        <USelect v-model="filters.odd" :items="CHANCES" class="w-full" />
      </UFormField>
      <UCheckbox v-model="filters.coins" label="Add coins" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { COUNT_MAX, LOOT_TYPES, OFTEN, SOMETIMES, typesOf, type LootFilters, type LootType } from '#shared/dm/loot'

// Everything that decides what loot can come up
const QUICK = [
  { kind: 'all', label: 'Everything' },
  { kind: 'useful', label: 'Useful only' },
  { kind: 'flavor', label: 'Flavor only' },
] as const
const HOW_OFTEN = [{ value: 0, label: 'Never' }, { value: SOMETIMES, label: 'Sometimes' }, { value: OFTEN, label: 'Often' }]
const COUNTS = Array.from({ length: COUNT_MAX }, (_, i) => i + 1)
const CHANCES = [0, 5, 10, 20, 30, 50, 75, 100].map(value => ({ value, label: `${value}%` }))

const filters = defineModel<LootFilters>({ required: true })

function setType(type: LootType, often: number) {
  const { [type]: _, ...rest } = filters.value.types
  filters.value.types = often ? { ...rest, [type]: often } : rest
}
</script>
