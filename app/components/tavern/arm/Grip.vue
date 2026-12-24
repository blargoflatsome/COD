<template>
  <span class="grip">
    <span>Grip {{ grip }}</span>
    <span class="pips" aria-hidden="true"><span v-for="n in MAX_GRIP" :key="n" class="pip" :class="{ full: n <= grip }" /></span>
  </span>
</template>

<script setup lang="ts">
import { MAX_GRIP } from '#shared/tavern/arm'

defineProps<{ grip: number }>()
</script>

<style scoped>
.grip { display: inline-flex; align-items: center; gap: 0.5rem; }
.pips { display: inline-flex; gap: 0.25rem; }
.pip { width: 1rem; height: 1rem; background: var(--tavern-night); border: 3px solid var(--tavern-brass-dim); }
.pip.full { background: var(--ui-secondary); }
</style>
