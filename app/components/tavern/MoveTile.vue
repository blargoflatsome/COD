<template>
  <li class="!my-0 flex flex-col gap-2 rounded-md border border-default bg-black p-3">
    <h3 class="!my-0 flex items-center gap-2 text-base !normal-case !text-white">
      <UIcon :name="icon" class="size-5 shrink-0 text-secondary" aria-hidden="true" />
      {{ title }}
    </h3>
    <p class="!my-0 flex-1 text-sm text-muted">{{ description }}</p>
    <p v-if="note" class="!my-0 text-xs text-muted">{{ note }}</p>
    <UButton
      color="neutral"
      variant="outline"
      block
      :disabled="!!blocked"
      :label="blocked || label"
      @click="emit('go')"
    />
  </li>
</template>

<script setup lang="ts">
// One thing a player can do on their turn: what it does, and a button (or why not now)
defineProps<{ title: string, description: string, icon: string, label: string, note?: string, blocked?: string | null }>()
const emit = defineEmits<{ go: [] }>()
</script>
