<template>
  <BaseDialog v-model="open" class="tavern-dialog" :title="title">
    <!-- The window covers the notices, so say so if one is waiting -->
    <p v-if="waiting" class="!my-0 text-sm text-highlighted" role="status">Something needs your answer. Close this to see it.</p>
    <slot />
    <template #actions>
      <slot name="actions" />
      <TavernButton color="neutral" variant="ghost" label="Cancel" @click="open = false" />
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
// The Tavern's look for a window
defineProps<{ title: string, waiting?: boolean }>()
const open = defineModel<boolean>({ default: false })
</script>

<style scoped>
.tavern-dialog {
  width: min(32rem, calc(100vw - 2rem));
  border: 4px solid var(--tavern-brass-dim);
  outline: 4px solid var(--tavern-edge);
  background: var(--tavern-planks);
}
</style>
