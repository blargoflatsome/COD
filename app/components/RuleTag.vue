<template>
  <span class="rounded border px-2 py-0.5 font-sans text-xs font-bold whitespace-nowrap" :class="hb ? 'border-warning text-warning' : 'border-accented text-default'">
    <template v-if="hb">HB<span class="sr-only"> (homebrew)</span></template>
    <slot v-else />
  </span>
</template>

<script setup lang="ts">
defineProps<{ hb?: boolean }>()
</script>
