<template>
  <component :is="tag" class="panel" :class="kind">
    <header v-if="$slots.header" class="panel-header"><slot name="header" /></header>
    <slot />
  </component>
</template>

<script setup lang="ts">
// A surface in the tavern: planks for controls, parchment for news that needs an answer
withDefaults(defineProps<{ kind?: 'wood' | 'parchment', tag?: string }>(), { kind: 'wood', tag: 'div' })
</script>

<style scoped>
.panel {
  padding: 1rem;
  box-shadow: var(--tavern-frame);
}
.panel-header {
  /* Stops short of the brass frame */
  margin: calc(4px - 1rem) calc(4px - 1rem) 1rem;
  padding: 0.5rem calc(1rem - 4px);
  background: var(--tavern-edge);
}
.wood { background: var(--tavern-planks); }
/* Dark ink on a light page: the text colours flip for everything written on it */
.parchment {
  --ui-text: var(--tavern-ink);
  --ui-text-toned: var(--tavern-ink);
  --ui-text-muted: var(--tavern-ink-soft);
  --ui-text-highlighted: var(--tavern-ink);
  --ui-bg: var(--tavern-parchment-light);
  --ui-bg-elevated: var(--tavern-parchment-light);
  --ui-border-accented: var(--tavern-ink-soft);
  --tavern-link: var(--tavern-wax);
  color: var(--tavern-ink);
  background:
    radial-gradient(circle at 12% 85%, var(--tavern-stain) 0 1.5rem, transparent 1.6rem),
    var(--tavern-parchment);
}
</style>
