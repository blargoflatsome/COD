<template>
  <div class="flex flex-col gap-4 sm:flex-row sm:items-start">
    <TavernAvatar :avatar="model" :stage="0" still class="h-36 w-32 shrink-0 self-center rounded-md bg-black" />
    <div class="grid flex-1 gap-3">
      <div class="grid grid-cols-2 gap-3">
        <UFormField label="Species">
          <USelect v-model="model.species" :items="speciesItems" class="w-full" @update:model-value="fitSkin" />
        </UFormField>
        <UFormField label="Class">
          <USelect v-model="model.cls" :items="classItems" class="w-full" />
        </UFormField>
      </div>
      <fieldset>
        <legend class="mb-1 text-sm font-medium text-white">{{ model.species === 'dragonborn' ? 'Scales' : 'Skin' }}</legend>
        <div class="flex flex-wrap gap-2">
          <label v-for="(c, i) in skins" :key="c.color" class="swatch">
            <input v-model="model.skin" type="radio" :name="`${idBase}-skin`" :value="i" class="sr-only">
            <span class="dot" :style="{ background: `var(${c.color})` }" aria-hidden="true" />
            {{ c.label }}
          </label>
        </div>
      </fieldset>
      <fieldset v-if="!HAIRLESS.includes(model.species)">
        <legend class="mb-1 text-sm font-medium text-white">Hair</legend>
        <div class="flex flex-wrap gap-2">
          <label v-for="(c, i) in HAIR" :key="c.color" class="swatch">
            <input v-model="model.hair" type="radio" :name="`${idBase}-hair`" :value="i" class="sr-only">
            <span class="dot" :style="{ background: `var(${c.color})` }" aria-hidden="true" />
            {{ c.label }}
          </label>
        </div>
      </fieldset>
    </div>
  </div>
</template>

<script setup lang="ts">
import { CLASSES, HAIR, HAIRLESS, SPECIES, skinsFor, type Avatar } from '#shared/tavern/avatar'

// Pick a character's look for the tavern table (Tavern Games spec "Avatars")
withDefaults(defineProps<{ idBase?: string }>(), { idBase: 'look' })
const model = defineModel<Avatar>({ required: true })

const speciesItems = SPECIES.map(s => ({ label: s.name, value: s.id }))
const classItems = CLASSES.map(c => ({ label: c.name, value: c.id }))
const skins = computed(() => skinsFor(model.value.species))

// Each species has its own colours: keep the pick in range when the species changes
function fitSkin() {
  if (model.value.skin >= skins.value.length) model.value.skin = 0
}
</script>

<style scoped>
.swatch {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 2.75rem;
  padding: 0.25rem 0.75rem 0.25rem 0.4rem;
  border: 1px solid var(--ui-border);
  border-radius: 999px;
  cursor: pointer;
  font-size: 0.875rem;
}
.swatch:has(input:checked) {
  border-color: var(--ui-secondary);
  background: var(--color-gray-darkest);
  color: var(--color-white);
  font-weight: 700;
}
.swatch:has(input:focus-visible) {
  outline: 2px solid var(--ui-secondary);
  outline-offset: 2px;
}
.dot {
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 50%;
  border: 1px solid var(--color-gray-dark);
}
</style>
