<template>
  <fieldset class="min-w-0 space-y-3 border-4 border-default bg-muted p-3">
    <legend class="px-1 text-lg text-highlighted">{{ legend }}</legend>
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
    <div class="flex flex-col gap-2">
      <UCheckbox v-for="f in CHARACTER_FLAGS" :key="f.key" v-model="model[f.key]" :label="f.label" />
    </div>
    <TavernAvatarPicker v-model="model.avatar" :id-base="idBase" />
    <slot />
  </fieldset>
</template>

<script setup lang="ts">
import { defaultAvatar } from '#shared/tavern/avatar'
import { CHARACTER_FIELDS, CHARACTER_FLAGS, NAME_MAX, type Character } from '#shared/tavern/character'

// One character's numbers and look: used for the DM's party, NPCs, and a player fixing their own on joining
withDefaults(defineProps<{ legend: string, nameEditable?: boolean, nameError?: string, idBase?: string }>(), { nameEditable: true, nameError: undefined, idBase: 'character' })
const model = defineModel<Character>({ required: true })
// Characters saved before looks existed start with one picked from their name
if (!model.value.avatar) model.value.avatar = defaultAvatar(model.value.name)
</script>
