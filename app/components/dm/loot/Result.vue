<template>
  <div role="status">
    <p v-if="loot.coins" class="!mt-0 text-lg text-highlighted"><strong>Coins:</strong> {{ loot.coins }}</p>
    <ul class="!my-0 grid list-none gap-3 !pl-0">
      <li v-for="(f, i) in loot.finds" :key="i" class="!my-0 min-w-0 border-t border-default pt-3">
        <p class="!my-0 text-lg text-highlighted wrap-anywhere">{{ f.name }}</p>
        <p class="!my-0 text-sm text-muted wrap-anywhere">{{ [typeLabel(f.item.type), f.item.value, f.odd && 'Out of place'].filter(Boolean).join(' · ') }}</p>
        <details v-if="f.item.note" class="text-sm">
          <summary class="min-h-6 cursor-pointer">What it does</summary>
          <p class="!my-1 whitespace-pre-line wrap-anywhere">{{ f.item.note }}</p>
        </details>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { LOOT_TYPES, type Loot, type LootType } from '#shared/dm/loot'

// What a roll of the Loot generator found
defineProps<{ loot: Loot }>()
const typeLabel = (type: LootType) => LOOT_TYPES.find(t => t.value === type)?.label
</script>
