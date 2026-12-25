<template>
  <UButton color="neutral" variant="outline" size="lg" :icon="passed ? 'i-lucide-check' : 'i-lucide-x'" class="w-full items-start text-left" :ui="{ label: 'whitespace-normal wrap-anywhere' }">
    <span class="min-w-0">
      <span class="block font-bold text-highlighted"><template v-if="of"><span aria-hidden="true">{{ label }}</span><span class="sr-only">{{ label }}: {{ of }}</span></template><template v-else>{{ label }}</template></span>
      <span class="block text-sm font-normal text-default">{{ effect }}</span>
    </span>
  </UButton>
</template>

<script setup lang="ts">
// How a roll went, with what tapping it does
defineProps<{ passed: boolean, label: string, effect: string, /** What was rolled, for screen readers. */ of?: string }>()
</script>
