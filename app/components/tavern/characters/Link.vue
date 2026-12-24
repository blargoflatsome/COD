<template>
  <UFormField label="D&D Beyond character link" :error="error || undefined" help="The sheet's Character Privacy has to be Public.">
    <UInput
      :id="id"
      v-model="link"
      name="sheet"
      inputmode="url"
      autocomplete="off"
      autocapitalize="none"
      spellcheck="false"
      :maxlength="200"
      class="w-full"
    />
  </UFormField>
</template>

<script setup lang="ts">
// The link field, for a new character and an edited one
defineProps<{ id: string, error?: string }>()
const link = defineModel<string>({ required: true })
</script>
