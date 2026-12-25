<template>
  <ol v-if="walk.shifts.length || walk.events.length || walk.checks.length" class="!my-0 list-none space-y-3 !pl-0">
    <li v-for="n in count" :key="n" class="!my-0 wrap-anywhere">
      <strong>Shift {{ n }}</strong>
      <span v-if="walk.shifts[n - 1]">: {{ shiftText(walk.shifts[n - 1]!) }}</span>
      <span v-if="walk.shifts[n - 1]?.note" class="block whitespace-pre-line">{{ walk.shifts[n - 1]!.note }}</span>
      <span v-for="(c, i) in walk.checks.filter(x => x.shift === n)" :key="i" class="block text-sm text-muted">Road Check: {{ checkText(c) }}</span>
      <span v-for="e in walk.events.filter(x => x.shift === n)" :key="e.id" class="block text-sm text-muted">{{ EVENT_NAMES[e.kind] }}{{ e.text }}</span>
    </li>
  </ol>
</template>

<script setup lang="ts">
import { sheetWord } from '#shared/characters/changes'
import { checkText, type Shift, type Walk } from '#shared/dm/travel'

// What happened on a walk, Shift by Shift
const props = defineProps<{ walk: Walk }>()
const EVENT_NAMES = { haven: 'Haven: ', encounter: 'Encounter: ', dc: '' }
const count = computed(() => Math.max(...[...props.walk.checks, ...props.walk.events].map(x => x.shift), props.walk.shifts.length))
const shiftText = (s: Shift) => `${props.walk.names[s.lead] ?? 'Someone'}, ${sheetWord(s.skill)}, ${s.passed ? 'success' : 'failure'}`
</script>
