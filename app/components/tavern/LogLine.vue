<template>
  <span v-for="(p, i) in parts" :key="i" :class="p.tone">{{ p.text }}</span>
</template>

<script setup lang="ts">
import type { CheatSeen } from '#shared/tavern/table'

// One line of the log. Whether anyone noticed a cheat is green or orange, as well as in words.
const props = defineProps<{ text: string, /** Missing in games that started before this. */ cheats?: CheatSeen[] }>()
const parts = computed(() => {
  // It's the last thing said, so a name earlier in the line can't be mistaken for it
  const seen = props.cheats?.find(c => props.text.includes(c.text))
  if (!seen) return [{ text: props.text, tone: '' }]
  const at = props.text.lastIndexOf(seen.text)
  const end = at + seen.text.length
  return [
    { text: props.text.slice(0, at), tone: '' },
    { text: props.text.slice(at, end), tone: seen.caught ? 'text-(--tavern-ember)' : 'text-success' },
    { text: props.text.slice(end), tone: '' },
  ].filter(p => p.text)
})
</script>
