<template>
  <h2 class="sr-only">What happened</h2>
  <ol class="!my-0 space-y-1 !pl-0 text-sm list-none" aria-label="Game log, newest first">
    <li v-for="l in [...log].reverse()" :key="l.id" :class="l.text.includes('\n') ? '!my-0 border-l-2 border-accented py-1 pl-2' : '!my-0'">
      <span class="text-muted">{{ l.round ? `${mark}${l.round}` : 'Start' }}</span> {{ ' ' }}<template v-if="!l.text.includes('\n')"><TavernLogLine :text="l.text" :cheats="l.cheats" /></template>
      <!-- Something with several steps, like a clash: what it was, then a line for each -->
      <template v-else>
        <strong class="text-highlighted">{{ l.text.split('\n')[0] }}</strong>
        <span v-for="(line, i) in l.text.split('\n').slice(1)" :key="i" class="mt-0.5 block pl-3"><TavernLogLine :text="line" :cheats="l.cheats" /></span>
      </template>
    </li>
  </ol>
</template>

<script setup lang="ts">
import type { LogEntry } from '#shared/tavern/table'

// What happened, newest first: everything on the DM's phone, or what a player may know on theirs
withDefaults(defineProps<{ log: LogEntry[], /** What a round is called: R3, or M3 for a match. */ mark?: string }>(), { mark: 'R' })
</script>
