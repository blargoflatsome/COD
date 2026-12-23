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
import type { D20Roll } from '#shared/tavern/dice'

// A d20 that tumbles for a moment, then lands on the roll the game room already made
// (rules and rolls stay in shared/tavern). The words beside it say the same thing, so it's
// decoration: hidden from screen readers, and still under reduced motion or Pause.
const props = defineProps<{ save: Pick<D20Roll, 'rolls' | 'natural'>, sips: number, still: boolean }>()

const { rolling, faces } = useTumble(() => props.sips, () => props.save.rolls.length, 20, () => props.still)
// With advantage or disadvantage, the die that counted (the first one if both match)
const keptIndex = computed(() => props.save.rolls.indexOf(props.save.natural))
</script>

<style scoped>
.face {
  fill: var(--tavern-wax);
  stroke: var(--ui-secondary);
  stroke-width: 2;
}
.edge {
  fill: none;
  stroke: var(--ui-secondary);
  stroke-width: 1;
  opacity: 0.5;
}
.num {
  font: 700 18px var(--font-tavern);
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
