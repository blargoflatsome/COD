<template>
  <ol v-if="walk.shifts.length || walk.events.length || walk.checks.length" class="my-0 flex list-none flex-col gap-4 !pl-0">
    <li v-for="n in count" :key="n" class="my-0 wrap-anywhere">
      <strong>Shift {{ n }}</strong>
      <span v-if="walk.shifts[n - 1]">: {{ shiftText(walk.shifts[n - 1]!) }}</span>
      <span v-if="walk.shifts[n - 1]?.note" class="mt-1 block whitespace-pre-line">{{ walk.shifts[n - 1]!.note }}</span>
      <span v-for="(c, i) in walk.checks.filter(x => x.shift === n)" :key="i" class="mt-1 block text-sm text-muted">Road Check: {{ checkText(c) }}</span>
      <span v-for="e in walk.events.filter(x => x.shift === n)" :key="e.id" class="mt-1 block text-sm text-muted">{{ EVENT_NAMES[e.kind] }}{{ e.text }}</span>
    </li>
  </ol>
</template>

<script setup lang="ts">
import { sheetWord } from '#shared/characters/changes'
import { checkText, type Shift, type Walk } from '#shared/dm/travel'

// What happened on a walk, Shift by Shift
const props = defineProps<{ walk: Walk }>()
const EVENT_NAMES = { haven: 'Haven: ', encounter: 'Encounter: ', dc: '', threshold: 'Went through the Threshold: ' }
const count = computed(() => Math.max(...[...props.walk.checks, ...props.walk.events].map(x => x.shift), props.walk.shifts.length))
const shiftText = (s: Shift) => `${props.walk.names[s.lead] ?? 'Someone'}, ${sheetWord(s.skill)}, ${s.passed ? 'success' : 'failure'}`
</script>
