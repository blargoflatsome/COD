<template>
  <form novalidate @submit.prevent="save">
    <TavernCharacterForm v-model="draft" :legend="saved ? `Edit ${saved.character.name}` : 'New character'" :name-error="nameError || undefined" :id-base="id">
      <p v-if="saved?.sheet" class="!my-0 text-sm text-muted">The next refresh replaces these numbers with the ones on D&D Beyond.</p>
      <UFormField label="Campaign">
        <USelect v-model="campaign" :items="campaigns" placeholder="Pick a campaign" class="w-full" />
      </UFormField>
      <TavernCharactersLink v-if="saved" :id="`${id}-link`" v-model="link" :error="linkError" @update:model-value="linkError = ''" />
      <div class="flex flex-wrap gap-2">
        <TavernButton type="submit" color="secondary" label="Save" :loading="busy" />
        <TavernButton color="neutral" variant="ghost" label="Cancel" @click="emit('cancel')" />
      </div>
    </TavernCharacterForm>
  </form>
</template>

<script setup lang="ts">
import { sheetLink, type SavedCharacter } from '#shared/characters/roster'
import { sheetId } from '#shared/dndbeyond/sheet'
import { blankCharacter, type Character } from '#shared/tavern/character'

// Edits a saved character, or adds one by hand
const props = defineProps<{ saved?: SavedCharacter, campaigns: { label: string, value: string }[] }>()
const emit = defineEmits<{ saved: [character: SavedCharacter], cancel: [] }>()

const id = useId()
const copy = (c: Character): Character => ({ ...c, avatar: { ...c.avatar } })
const start = props.saved?.character ?? blankCharacter('new')
const startLink = props.saved?.sheet ? sheetLink(props.saved.sheet) : ''
const draft = ref(copy(start))
const campaign = ref(props.saved?.campaign ?? undefined)
const link = ref(startLink)
const nameError = ref('')
const linkError = ref('')
const busy = ref(false)

onMounted(() => document.getElementById(`${id}-name`)?.focus())

/** Only what the DM changed, so a refresh or a player's new look saved meanwhile isn't undone. */
function changed() {
  const keys = (Object.keys(draft.value) as (keyof Character)[])
    .filter(k => JSON.stringify(draft.value[k]) !== JSON.stringify(start[k]))
  return Object.fromEntries(keys.map(k => [k, draft.value[k]]))
}

async function save() {
  nameError.value = draft.value.name.trim() ? '' : 'Give this character a name.'
  linkError.value = !link.value.trim() || sheetId(link.value) ? '' : 'Paste a link like dndbeyond.com/characters/12345678.'
  if (!nameError.value && !linkError.value) {
    busy.value = true
    try {
      emit('saved', props.saved
        ? await $fetch<SavedCharacter>(`/api/tavern/characters/${start.id}`, {
            method: 'PUT',
            body: { character: changed(), campaign: campaign.value, ...(link.value !== startLink && { link: link.value }) },
          })
        : await $fetch<SavedCharacter>('/api/tavern/characters', { method: 'POST', body: { character: draft.value, campaign: campaign.value } }))
    }
    catch (e) {
      // Anything the server turns down once there's a name is about the link
      if (props.saved) linkError.value = errorText(e)
      else nameError.value = errorText(e)
    }
    busy.value = false
  }
  if (nameError.value) document.getElementById(`${id}-name`)?.focus()
  else if (linkError.value) document.getElementById(`${id}-link`)?.focus()
}
</script>
