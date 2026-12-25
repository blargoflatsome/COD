<template>
  <span :data-drag-handle="kind" aria-hidden="true" class="inline-flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted select-none hover:bg-elevated hover:text-highlighted active:cursor-grabbing">
    <UIcon name="i-lucide-grip-vertical" class="size-5" />
  </span>
</template>

<script setup lang="ts">
// What you drag something in a DmDragList by. Hidden from screen readers, which use the move buttons.
defineProps<{ kind: string }>()
</script>
