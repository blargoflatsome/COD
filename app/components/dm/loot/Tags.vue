<template>
  <UCheckboxGroup
    v-for="k in KINDS"
    :key="k.kind"
    v-model="tags[k.kind]"
    :legend="k.legend"
    :items="LOOT_TAGS[k.kind]"
    orientation="horizontal"
    :ui="{ legend: 'mb-2', fieldset: 'flex-wrap gap-x-5 gap-y-3' }"
  />
</template>

<script setup lang="ts">
import { LOOT_TAGS, type LootTags, type TagKind } from '#shared/dm/loot'

// The tags to look for, or the ones an item has
const KINDS: { kind: TagKind, legend: string }[] = [
  { kind: 'wealth', legend: 'Wealth' },
  { kind: 'owners', legend: 'Who has it' },
  { kind: 'places', legend: 'Where' },
  { kind: 'crafts', legend: 'Used for crafting' },
]

const tags = defineModel<LootTags>({ required: true })
</script>
