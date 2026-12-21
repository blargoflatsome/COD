<template>
  <div class="flex items-center justify-center gap-3" aria-hidden="true">
    <svg
      v-for="(r, i) in save.rolls"
      :key="`${sips}-${i}`"
      viewBox="0 0 60 60"
      class="die size-16"
      :class="{ rolling, dropped: !rolling && save.rolls.length > 1 && i !== keptIndex }"
    >
      <polygon points="30,3 54,16 54,44 30,57 6,44 6,16" class="face" />
      <path d="M6 16 L30 24 L54 16 M30 24 V57" class="edge" />
      <text x="30" y="40" text-anchor="middle" class="num">{{ rolling ? faces[i] : r }}</text>
    </svg>
  </div>
</template>

<script setup lang="ts">
import type { SaveResult } from '#shared/tavern/drinking'

// A d20 that tumbles for a moment, then lands on the roll the game room already made
// (rules and rolls stay in shared/tavern). The words beside it say the same thing, so it's
// decoration: hidden from screen readers, and still under reduced motion or Pause.
const props = defineProps<{ save: SaveResult, sips: number, still: boolean }>()

const TUMBLE_MS = 1000
const STEP_MS = 80
const rolling = ref(false)
const faces = ref<number[]>([])
// With advantage or disadvantage, the die that counted (the first one if both match)
const keptIndex = computed(() => props.save.rolls.indexOf(props.save.natural))
let timer: ReturnType<typeof setInterval> | undefined

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

watch(() => props.sips, (now, before) => {
  if (before === undefined || now <= before || props.still || reduced() || !props.save.rolls.length) return
  clearInterval(timer)
  rolling.value = true
  const started = Date.now()
  // Faces flicked past while it tumbles are for show only; the landing face is the real roll
  timer = setInterval(() => {
    faces.value = props.save.rolls.map(() => 1 + Math.floor(Math.random() * 20))
    if (Date.now() - started >= TUMBLE_MS) {
      clearInterval(timer)
      rolling.value = false
    }
  }, STEP_MS)
})

onBeforeUnmount(() => clearInterval(timer))
</script>

<style scoped>
.face {
  fill: var(--color-slatePrimary-600);
  stroke: var(--color-slatePrimary-300);
  stroke-width: 2;
}
.edge {
  fill: none;
  stroke: var(--color-slatePrimary-300);
  stroke-width: 1;
  opacity: 0.5;
}
.num {
  font: 700 18px sans-serif;
  fill: var(--color-white);
}
.die { transform-origin: center; }
.dropped { opacity: 0.45; }
@media (prefers-reduced-motion: no-preference) {
  .rolling { animation: tumble 0.25s linear infinite; }
  .die:not(.rolling) { transition: opacity 0.3s; }
}
@keyframes tumble {
  from { rotate: 0deg; }
  to { rotate: 360deg; }
}
</style>
