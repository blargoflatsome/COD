<template>
  <span ref="buttons" class="flex">
    <UButton color="neutral" variant="ghost" icon="i-lucide-arrow-up" :aria-label="`Move ${name} up`" :disabled="index === 0" @click="move(-1, $event)" />
    <UButton color="neutral" variant="ghost" icon="i-lucide-arrow-down" :aria-label="`Move ${name} down`" :disabled="index === count - 1" @click="move(1, $event)" />
  </span>
</template>

<script setup lang="ts">
// Moves something up or down among its `count` neighbours
defineProps<{ name: string, index: number, count: number }>()
const emit = defineEmits<{ move: [by: number] }>()
const buttons = useTemplateRef<HTMLElement>('buttons')

async function move(by: number, event: MouseEvent) {
  const pressed = event.currentTarget as HTMLButtonElement
  emit('move', by)
  await nextTick()
  // Moving it on the page can drop the focus. At either end the pressed button turns off, so the other one gets it.
  const target = pressed.disabled ? buttons.value?.querySelector<HTMLButtonElement>('button:enabled') : pressed
  target?.focus()
}
</script>
