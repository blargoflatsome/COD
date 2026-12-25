<template>
  <form class="grid gap-3 sm:grid-cols-2" novalidate @submit.prevent="emit('save', { rev: spell?.rev, ...form })">
    <UFormField label="Name" class="sm:col-span-2">
      <UInput v-model="form.name" :maxlength="SPELL_LINE_MAX" autocomplete="off" class="w-full" />
    </UFormField>
    <UFormField label="Level">
      <USelect v-model="form.level" :items="LEVELS" class="w-full" />
    </UFormField>
    <UFormField label="School">
      <USelect v-model="form.school" :items="SCHOOLS" class="w-full" />
    </UFormField>
    <UFormField label="Classes" hint="Optional" class="sm:col-span-2">
      <USelect v-model="form.classes" multiple :items="CLASSES" placeholder="Whose spell lists it's on" class="w-full" />
    </UFormField>
    <UFormField v-for="f in LINES" :key="f.key" :label="f.label" hint="Optional">
      <UInput v-model="form[f.key]" :placeholder="f.example" :maxlength="SPELL_LINE_MAX" autocomplete="off" class="w-full" />
    </UFormField>
    <UFormField label="Description" hint="Optional" class="sm:col-span-2">
      <UTextarea v-model="form.text" :maxlength="SPELL_TEXT_MAX" :rows="6" class="w-full" />
    </UFormField>
    <p v-if="error" class="!my-0 text-error sm:col-span-2" role="alert">{{ error }}</p>
    <div class="flex flex-wrap gap-2 sm:col-span-2">
      <UButton type="submit" color="secondary" label="Save spell" :disabled="busy" />
      <UButton color="neutral" variant="ghost" label="Cancel" @click="emit('cancel')" />
    </div>
  </form>
</template>

<script setup lang="ts">
import { CLASSES, SPELL_LINE_MAX, SPELL_TEXT_MAX, type OwnSpell } from '#shared/dm/ownSpells'
import { LEVELS, SCHOOLS } from '#shared/dm/scrolls'

// A spell for the Spell Scroll generator, or changes to one the DM added
const LINES = [
  { key: 'castingTime', label: 'Casting time', example: 'Action' },
  { key: 'range', label: 'Range', example: '60 feet' },
  { key: 'components', label: 'Components', example: 'V, S' },
  { key: 'duration', label: 'Duration', example: 'Instantaneous' },
] as const

const props = defineProps<{ spell?: OwnSpell, error: string, busy: boolean }>()
const emit = defineEmits<{ save: [input: object], cancel: [] }>()
const s = props.spell
const form = reactive({
  name: s?.name ?? '',
  level: s?.level ?? 1,
  school: s?.school ?? SCHOOLS[0]!,
  classes: [...s?.classes ?? []],
  castingTime: s?.castingTime ?? '',
  range: s?.range ?? '',
  components: s?.components ?? '',
  duration: s?.duration ?? '',
  text: s?.text ?? '',
})
</script>
