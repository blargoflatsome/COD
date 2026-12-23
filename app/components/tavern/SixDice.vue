<template>
  <div class="flex flex-wrap items-center justify-center gap-3" aria-hidden="true">
    <svg v-for="(d, i) in shown" :key="i" viewBox="0 0 12 12" class="die" :class="{ rolling, small }" shape-rendering="crispEdges">
      <path d="M1 0h10v1h1v10h-1v1h-10v-1h-1v-10h1z" class="edge" />
      <rect x="1" y="1" width="10" height="10" class="face" />
      <rect v-for="p in PIPS[d - 1]" :key="p" :x="2 + (p % 3) * 3" :y="2 + Math.floor(p / 3) * 3" width="2" height="2" class="pip" />
    </svg>
  </div>
</template>

<script setup lang="ts">
// Six-sided dice that tumble, then land on the throw the game room made. The words beside them say
// the same, so they're decoration.
const props = withDefaults(defineProps<{ dice: number[], rolls?: number, still: boolean, small?: boolean }>(), { rolls: 0 })

// Which of the nine spots (0 top left to 8 bottom right) each face fills
const PIPS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]]
const { rolling, faces } = useTumble(() => props.rolls, () => props.dice.length, 6, () => props.still)
const shown = computed(() => rolling.value ? faces.value : props.dice)
</script>

<style scoped>
.die { width: 3.5rem; height: 3.5rem; }
.die.small { width: 2.25rem; height: 2.25rem; }
.edge { fill: var(--tavern-edge); }
.face { fill: var(--tavern-parchment-light); }
.pip { fill: var(--tavern-wax); }
@media (prefers-reduced-motion: no-preference) {
  .rolling { animation: rattle 0.2s steps(2) infinite; }
}
@keyframes rattle {
  from { translate: 0 -4px; }
  to { translate: 0 4px; }
}
</style>
