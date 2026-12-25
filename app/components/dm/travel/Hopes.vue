<template>
  <dl class="my-0 flex flex-col gap-4">
    <div v-for="(name, id) in walk.names" :key="id" class="wrap-anywhere">
      <dt class="text-sm text-muted">{{ name }}</dt>
      <dd class="m-0 mt-1 whitespace-pre-line">{{ walk.hopes[id] || 'Didn\'t say' }}</dd>
    </div>
  </dl>
</template>

<script setup lang="ts">
import type { Walk } from '#shared/dm/travel'

// What each traveler hoped for on a walk
defineProps<{ walk: Walk }>()
</script>
