<template>
  <UButton color="neutral" variant="subtle" size="lg" class="w-full gap-3 p-3 text-left" :class="{ 'items-start': effect }" :ui="{ label: 'whitespace-normal wrap-anywhere' }">
    <!-- The dark disc keeps the icon's colour readable whatever the button's state (WCAG 1.4.11) -->
    <span class="grid size-7 shrink-0 place-items-center rounded-full bg-muted" aria-hidden="true">
      <UIcon :name="passed ? 'i-lucide-check' : 'i-lucide-x'" class="size-5" :class="passed ? 'text-success' : 'text-error'" />
    </span>
    <span class="min-w-0">
      <span class="block font-bold"><template v-if="of"><span aria-hidden="true">{{ label }}</span><span class="sr-only">{{ label }}: {{ of }}</span></template><template v-else>{{ label }}</template></span>
      <span v-if="effect" class="mt-1 block text-sm font-normal">{{ effect }}</span>
    </span>
  </UButton>
</template>

<script setup lang="ts">
// A button for how a roll went, with what tapping it does
defineProps<{ passed: boolean, label: string, effect?: string, /** What was rolled, for screen readers. */ of?: string }>()
</script>
