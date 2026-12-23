<template>
  <li class="!my-0">
    <TavernButton color="neutral" variant="outline" block class="justify-start gap-3 text-left" @click="emit('go')">
      <TavernPixelIcon :name="icon" />
      <span class="min-w-0 flex-1">
        <span class="block" :class="{ 'text-muted': blocked }">{{ title }}</span>
        <span class="block font-sans text-xs text-muted">{{ blocked || note }}</span>
      </span>
    </TavernButton>
  </li>
</template>

<script setup lang="ts">
import type TavernPixelIcon from './PixelIcon.vue'

// One thing a player can do, as a row that opens its window. It opens even when the move is blocked,
// so players can always read what it does; the window's own button is the one that's disabled.
defineProps<{ title: string, icon: InstanceType<typeof TavernPixelIcon>['$props']['name'], note: string, blocked?: string | null }>()
const emit = defineEmits<{ go: [] }>()
</script>
