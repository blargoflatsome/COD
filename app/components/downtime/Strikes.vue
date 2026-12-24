<template>
  <ul v-if="strikes.length" class="!my-0 space-y-2 !pl-0 list-none">
    <li v-for="s in strikes" :key="s.place" class="!my-0 flex flex-wrap items-center justify-between gap-2">
      <span class="min-w-0 wrap-anywhere"><strong>{{ s.place }}: {{ s.count }} {{ s.count === 1 ? 'Strike' : 'Strikes' }}.</strong> {{ STRIKES[Math.min(s.count, STRIKES.length) - 1] }}</span>
      <slot :place="s.place" />
    </li>
  </ul>
</template>

<script setup lang="ts">
import { STRIKES } from '#shared/downtime/rules'

// Strikes at each place, with what they usually mean
defineProps<{ strikes: { place: string, count: number }[] }>()
</script>
