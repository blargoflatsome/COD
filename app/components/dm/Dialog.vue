<template>
  <BaseDialog v-model="open" class="dm-dialog" :title="title" focus-title>
    <slot />
    <template #actions>
      <slot name="actions" />
      <UButton color="secondary" size="lg" label="Close" @click="open = false" />
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
// The DM Screen's look for a window that shows a result
defineProps<{ title: string }>()
const open = defineModel<boolean>({ default: false })
</script>

<style scoped>
.dm-dialog {
  width: min(42rem, calc(100vw - 2rem));
  border: 1px solid var(--ui-border-accented);
  border-radius: 0.5rem;
  background: var(--color-gray-darkest);
  color-scheme: dark; /* a dark scrollbar */
}
.dm-dialog :deep(h1) {
  line-height: 1.2;
  color: var(--color-gray-lighter); /* page titles' slate is too dark on this grey */
}
</style>
