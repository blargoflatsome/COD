<template>
  <svg viewBox="-5 -33 38 38" class="key" aria-hidden="true" focusable="false">
    <TavernDartsDart :look="look" />
  </svg>
</template>

<script setup lang="ts">
// Someone's dart beside their name, to say whose darts are whose
defineProps<{ look: number }>()
</script>

<style scoped>
.key { display: inline-block; width: 1.5rem; height: 1.5rem; margin-right: 0.375rem; vertical-align: text-bottom; }
</style>
