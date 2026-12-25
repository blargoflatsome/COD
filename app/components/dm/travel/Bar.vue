<template>
  <!-- One place for every message, always in sight at the bottom of the screen -->
  <div class="sticky bottom-0 z-30 mt-8 rounded-t-lg border border-b-0 border-default bg-default px-4 py-3">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div class="flex min-w-0 flex-1 basis-56 items-center gap-2">
        <template v-if="error">
          <UIcon name="i-lucide-triangle-alert" class="size-5 shrink-0 text-error" />
          <p class="!my-0 min-w-0 flex-1 text-error wrap-anywhere" role="alert">{{ error }}</p>
          <UButton color="neutral" variant="outline" size="sm" label="Close" aria-label="Close the message" @click="emit('close')" />
        </template>
        <!-- Stays in the page while an error shows, so the next change is still read out -->
        <p class="!my-0 min-w-0 flex-1 text-sm text-muted wrap-anywhere" :class="{ 'sr-only': error }" role="status">{{ last ? `${last}.` : '' }}</p>
        <UButton v-if="last && !error" color="neutral" variant="outline" size="sm" icon="i-lucide-undo-2" label="Undo" @click="emit('undo')" />
      </div>
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
// The Shadow Walk's messages: what just happened with Undo, or what went wrong
defineProps<{ last: string | null, error: string }>()
const emit = defineEmits<{ undo: [], close: [] }>()
</script>
