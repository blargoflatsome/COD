<template>
  <form class="space-y-4" novalidate @submit.prevent="go">
    <UFormField label="Your code" help="8 letters and numbers, from your DM." :error="error || undefined">
      <UInput
        ref="box"
        v-model="typed"
        name="code"
        maxlength="100"
        autocomplete="off"
        autocapitalize="characters"
        autocorrect="off"
        spellcheck="false"
        enterkeyhint="go"
        size="xl"
        class="w-full"
        :ui="{ base: 'text-center font-mono text-2xl font-bold uppercase' }"
        @update:model-value="error = ''"
      />
    </UFormField>
    <UButton type="submit" color="secondary" size="xl" block label="Open my page" />
  </form>
</template>

<script setup lang="ts">
import { cleanCode } from '#shared/characters/links'

// Where a player types their code
const typed = ref('')
const error = ref('')
const box = useTemplateRef<{ inputRef: HTMLInputElement }>('box')

function go() {
  const code = cleanCode(typed.value)
  if (code) return navigateTo(`/p/${code}`)
  error.value = 'A code looks like K7MQ-R4TX. It never has a 0, O, 1, I or L.'
  box.value?.inputRef?.focus()
}
</script>
