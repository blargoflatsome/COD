<template>
  <fieldset class="space-y-3 rounded-md border border-default p-3">
    <legend class="px-1 text-sm font-medium text-white">{{ legend }}</legend>
    <UFormField v-if="nameEditable" label="Name" :error="nameError">
      <UInput :id="`${idBase}-name`" v-model="model.name" :maxlength="NAME_MAX" class="w-full" />
    </UFormField>
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <UFormField v-for="f in CHARACTER_FIELDS" :key="f.key" :label="f.label">
        <UInput
          v-model.number="model[f.key]"
          type="number"
          inputmode="numeric"
          :min="f.min"
          :max="f.max"
          class="w-full"
        />
      </UFormField>
    </div>
    <slot />
  </fieldset>
</template>

<script setup lang="ts">
import { CHARACTER_FIELDS, NAME_MAX, type Character } from '#shared/tavern/character'

// One character's numbers: used for the DM's party, NPCs, and a player fixing their own on joining
withDefaults(defineProps<{ legend: string, nameEditable?: boolean, nameError?: string, idBase?: string }>(), { nameEditable: true, nameError: undefined, idBase: 'character' })
const model = defineModel<Character>({ required: true })
</script>
