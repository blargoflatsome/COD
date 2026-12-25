<template>
  <!-- One place for every message, always in sight at the bottom of the screen -->
  <div class="bottom-bar sticky bottom-0 z-30 mt-12 rounded-t-lg border border-b-0 border-default bg-default px-4 py-4">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-3">
      <div class="flex min-w-0 flex-1 items-center gap-2 sm:basis-56" :class="stacked ? 'basis-full' : 'basis-32'">
        <template v-if="error">
          <UIcon name="i-lucide-triangle-alert" class="size-5 shrink-0 text-error" />
          <p class="my-0 min-w-0 flex-1 text-error wrap-anywhere" role="alert">{{ error }}</p>
        </template>
        <!-- Stays in the page while an error shows, so the next change is still read out -->
        <p class="my-0 min-w-0 flex-1 text-sm text-muted wrap-anywhere" :class="{ 'sr-only': error }" role="status">{{ last ? `${last}.` : '' }}</p>
      </div>
      <UButton v-if="error" color="neutral" variant="subtle" size="lg" label="Close" aria-label="Close the message" @click="emit('close')" />
      <UButton v-else-if="last" color="neutral" variant="subtle" size="lg" icon="i-lucide-undo-2" label="Undo" @click="emit('undo')" />
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
// The Shadow Walk's messages: what just happened with Undo, or what went wrong
defineProps<{ last: string | null, error: string, /** On a phone, gives the message its own row so the buttons sit side by side. */ stacked?: boolean }>()
const emit = defineEmits<{ undo: [], close: [] }>()
</script>
