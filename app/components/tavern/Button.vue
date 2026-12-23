<template>
  <UButton class="tavern-button" :class="`is-${$attrs.variant ?? 'solid'}`">
    <template v-if="$slots.leading" #leading><slot name="leading" /></template>
    <template v-if="$slots.default" #default><slot /></template>
  </UButton>
</template>

<script setup lang="ts">
// A Nuxt UI button cut from the tavern's wood and brass (tavern.css). Takes everything UButton does.
</script>
