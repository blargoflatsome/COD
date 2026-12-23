<template>
  <form class="space-y-3" novalidate @submit.prevent="raise">
    <UFormField label="Raise the pot" :error="error || undefined" help="A number adds gold. Anything else goes in as an item, like My magic axe.">
      <UInput :id="id" v-model="input" :maxlength="POT_TEXT_MAX" autocomplete="off" class="w-full" />
    </UFormField>
    <TavernButton type="submit" color="secondary" label="Add to the pot" />
  </form>
</template>

<script setup lang="ts">
import { POT_TEXT_MAX, STAKE_MAX } from '#shared/tavern/pot'

// A player adds gold or an item to the pot
const emit = defineEmits<{ act: [action: object] }>()
const id = useId()
const input = ref('')
const error = ref('')

function raise() {
  const text = input.value.trim()
  // "1,500" is gold too
  const number = Number(text.replaceAll(',', ''))
  const isGold = text !== '' && !Number.isNaN(number)
  error.value = !text
    ? 'Type some gold or an item.'
    : isGold && !(Number.isInteger(number) && number > 0 && number <= STAKE_MAX) ? `Gold is a whole number from 1 to ${STAKE_MAX.toLocaleString('en')}.` : ''
  if (error.value) {
    document.getElementById(id)?.focus()
    return
  }
  emit('act', isGold ? { type: 'pot', gold: number } : { type: 'pot', text })
  input.value = ''
}
</script>
