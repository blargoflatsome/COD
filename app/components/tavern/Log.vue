<template>
  <h2 class="sr-only">What happened</h2>
  <ol class="!my-0 space-y-1 !pl-0 text-sm list-none" aria-label="Game log, newest first">
    <li v-for="l in [...log].reverse()" :key="l.id" class="!my-0">
      <span class="text-muted">{{ l.round ? `${mark}${l.round}` : 'Start' }}</span> {{ l.text }}
    </li>
  </ol>
</template>

<script setup lang="ts">
import type { LogEntry } from '#shared/tavern/table'

// Everything that happened, for the DM's phone
withDefaults(defineProps<{ log: LogEntry[], /** What a round is called: R3, or M3 for a match. */ mark?: string }>(), { mark: 'R' })
</script>
