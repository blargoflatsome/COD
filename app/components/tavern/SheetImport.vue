<template>
  <form class="space-y-3" novalidate @submit.prevent="load">
    <UFormField label="D&D Beyond character link" :error="error || undefined" help="The sheet's Character Privacy has to be Public.">
      <UInput
        :id="id"
        v-model="link"
        name="sheet"
        inputmode="url"
        autocomplete="off"
        autocapitalize="none"
        spellcheck="false"
        enterkeyhint="go"
        :maxlength="200"
        class="w-full"
        @update:model-value="error = ''"
      />
    </UFormField>
    <TavernButton type="submit" color="neutral" variant="outline" icon="i-lucide-download" label="Import" :loading="busy" />
  </form>
</template>

<script setup lang="ts">
import { sheetId, type Sheet } from '#shared/dndbeyond/sheet'

// Reads a character's numbers from their D&D Beyond sheet
const emit = defineEmits<{ sheet: [sheet: Sheet] }>()
const id = useId()
const link = ref('')
const error = ref('')
const busy = ref(false)

async function load() {
  const character = sheetId(link.value)
  error.value = character ? '' : 'Paste a link like dndbeyond.com/characters/12345678.'
  if (character) {
    busy.value = true
    try {
      emit('sheet', await $fetch<Sheet>(`/api/dndbeyond/${character}`))
      link.value = ''
    }
    catch (e) { error.value = errorText(e) }
    busy.value = false
  }
  if (error.value) document.getElementById(id)?.focus()
}
</script>
