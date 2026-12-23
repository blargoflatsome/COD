<template>
  <li class="!my-0 flex flex-col gap-2 border-4 border-default bg-default p-3">
    <h3 class="!my-0 flex items-center gap-2 text-base !normal-case text-highlighted">
      <TavernPixelIcon :name="icon" />
      {{ title }}
    </h3>
    <p class="!my-0 flex-1 text-sm text-muted">{{ description }}</p>
    <p v-if="note" class="!my-0 text-xs text-muted">{{ note }}</p>
    <TavernButton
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
import type TavernPixelIcon from './PixelIcon.vue'

// One thing a player can do on their turn: what it does, and a button (or why not now)
defineProps<{ title: string, description: string, icon: InstanceType<typeof TavernPixelIcon>['$props']['name'], label: string, note?: string, blocked?: string | null }>()
const emit = defineEmits<{ go: [] }>()
</script>
