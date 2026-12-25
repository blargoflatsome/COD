<template>
  <g :style="{ '--dart': `var(--tavern-dart-${look % DART_COLOURS + 1})` }">
    <path d="M0 0 L13 -13" class="edge" />
    <path d="M0 0 L13 -13" class="shaft" />
    <path d="M11 -11 l2 -11 l9 -9 l0 9 l9 0 l-9 9 z" class="flight" />
    <path v-if="look >= DART_COLOURS" d="M11 -11 l2 -11 l9 -9 l0 9 z" class="flight pale" />
    <circle r="3" class="tip" />
  </g>
</template>

<script setup lang="ts">
// One player's dart, stuck in at 0,0. The dark edge shows it up on the pale and coloured wedges.
defineProps<{ /** Whose: a colour each, then the same colours again with half the flight white. */ look: number }>()

/** How many `--tavern-dart-*` colours there are. Two flights of each covers all 20 seats. */
const DART_COLOURS = 10
</script>

<style scoped>
path, circle { stroke: var(--tavern-edge); stroke-width: 1.5; }
.edge { stroke-width: 7; stroke-linecap: round; }
.shaft { stroke: var(--dart); stroke-width: 4; stroke-linecap: round; }
.flight { fill: var(--dart); }
.pale, .tip { fill: var(--color-white); }
</style>
