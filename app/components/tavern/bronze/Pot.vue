<template>
  <div>
    <p class="gold">{{ gold ? potText({ gold, text: '' }) : 'No gold yet' }}</p>
    <p v-if="view.stake" class="!my-0 text-sm text-muted">{{ view.stake.toLocaleString('en') }} gold each to start.</p>
    <ul v-if="view.pot.length" class="!my-2 space-y-1 !pl-0 list-none" aria-label="Added to the pot">
      <li v-for="p in view.pot" :key="p.id" class="!my-0 flex items-center gap-2">
        <span class="min-w-0 flex-1 wrap-anywhere"><strong>{{ potText(p) }}</strong> <span class="text-sm text-muted">from {{ nameOf(p.by) }}</span></span>
        <TavernButton v-if="removable" color="neutral" variant="ghost" icon="i-lucide-x" :aria-label="`Take ${potText(p)} out of the pot`" @click="emit('remove', p.id)" />
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { potText } from '#shared/tavern/bronze'
import type { BronzeView } from '#shared/tavern/bronzeViews'
import { potGold } from '~/utils/tavern/bronze'

// What the winner takes: everyone's stake and anything added during play
const props = defineProps<{ view: BronzeView, removable?: boolean }>()
const emit = defineEmits<{ remove: [entry: number] }>()
const gold = computed(() => potGold(props.view))
const nameOf = (id: string) => props.view.board.find(b => b.id === id)?.name ?? 'someone'
</script>

<style scoped>
.gold {
  margin: 0;
  font-family: var(--font-tavern);
  font-size: 1.5rem;
  line-height: 1.2;
  color: var(--ui-text-highlighted);
}
</style>
