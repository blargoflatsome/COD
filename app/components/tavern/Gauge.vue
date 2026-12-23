<template>
  <!-- The number beside it says the same, so this is only for show -->
  <div class="gauge" aria-hidden="true">
    <span v-for="n in OUT_AT" :key="n" class="notch" :class="[{ full: n <= ds }, zone(n)]" />
  </div>
</template>

<script setup lang="ts">
import { stageFor, STAGES } from '#shared/tavern/drinking'

// How full of drink a player is: one notch a point, up to passing out
defineProps<{ ds: number }>()
const OUT_AT = STAGES.at(-1)!.min
const zone = (n: number) => ['ale', 'ale', 'amber', 'sick', 'gone', 'gone'][stageFor(n)]
</script>

<style scoped>
.gauge {
  display: flex;
  gap: 3px;
  padding: 4px;
  background: var(--tavern-night);
  border: 3px solid var(--tavern-edge);
}
.notch {
  flex: 1;
  height: 1rem;
  background: var(--tavern-wood-dark);
}
.full.ale { background: var(--ui-secondary); }
.full.amber { background: var(--tavern-ember); }
.full.sick { background: var(--tavern-sick); }
.full.gone { background: var(--tavern-red); }
</style>
