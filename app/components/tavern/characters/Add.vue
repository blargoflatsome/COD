<template>
  <form class="space-y-3" novalidate @submit.prevent="save">
    <TavernCharactersLink :id="`${id}-link`" v-model="link" :error="linkError" @update:model-value="linkError = ''" />
    <UFormField label="Campaign" :error="campaignError || undefined">
      <USelect :id="`${id}-campaign`" v-model="campaign" :items="campaigns" placeholder="Pick a campaign" class="w-full" @update:model-value="campaignError = ''" />
    </UFormField>
    <UFormField v-if="unlinked.length" label="Whose sheet is it?" help="Pick someone already on your list to keep their look and their place in your game setups.">
      <USelect v-model="who" :items="people" class="w-full" />
    </UFormField>
    <TavernButton type="submit" color="secondary" icon="i-lucide-download" label="Add from D&D Beyond" :loading="busy" />
  </form>
</template>

<script setup lang="ts">
import { sheetId } from '#shared/dndbeyond/sheet'
import type { SavedCharacter } from '#shared/characters/roster'

// Adds a character from their D&D Beyond link, or gives the link to one saved without it
const props = defineProps<{
  campaigns: { label: string, value: string }[]
  /** Saved characters with no sheet yet. */
  unlinked: SavedCharacter[]
}>()
const emit = defineEmits<{ saved: [character: SavedCharacter] }>()

const NEW = 'new'
const id = useId()
const link = ref('')
const campaign = ref<string>() // kept after adding, since a party is usually added in one go
const who = ref(NEW)
const linkError = ref('')
const campaignError = ref('')
const busy = ref(false)
const people = computed(() => [{ label: 'A new character', value: NEW }, ...props.unlinked.map(c => ({ label: c.character.name, value: c.character.id }))])

async function save() {
  linkError.value = sheetId(link.value) ? '' : 'Paste a link like dndbeyond.com/characters/12345678.'
  campaignError.value = campaign.value ? '' : 'Pick a campaign.'
  if (!linkError.value && !campaignError.value) {
    busy.value = true
    const body = { link: link.value, campaign: campaign.value }
    try {
      emit('saved', who.value === NEW
        ? await $fetch<SavedCharacter>('/api/tavern/characters', { method: 'POST', body })
        : await $fetch<SavedCharacter>(`/api/tavern/characters/${who.value}`, { method: 'PUT', body }))
      link.value = ''
      who.value = NEW
    }
    catch (e) { linkError.value = errorText(e) }
    busy.value = false
  }
  if (linkError.value) document.getElementById(`${id}-link`)?.focus()
  else if (campaignError.value) document.getElementById(`${id}-campaign`)?.focus()
}
</script>
