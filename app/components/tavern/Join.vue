<template>
  <div class="space-y-6">
    <TavernPanel>
      <template #header>
        <h2 class="!my-0 text-lg">Who are you?</h2>
      </template>
      <form v-if="picked" class="space-y-4" novalidate @submit.prevent="submit">
        <TavernCharacterForm
          v-model="picked"
          :legend="picked.id ? `${picked.name}: check your numbers` : 'Your character'"
          :name-editable="!picked.id"
          :name-error="nameError"
          :numbers="numbers"
          id-base="join"
        />
        <p class="!my-0 text-sm text-muted">Fix any number that's out of date and pick your look, then join.<template v-if="picked.id"> Your look is kept for next time.</template></p>
        <div class="flex flex-wrap gap-2">
          <TavernButton type="submit" color="secondary" size="lg" :label="picked.id ? `Join as ${picked.name}` : 'Join'" />
          <TavernButton color="neutral" variant="ghost" size="lg" label="Back" @click="picked = null" />
        </div>
      </form>
      <div v-else class="space-y-3">
        <p v-if="!open.length" class="!my-0 text-muted">Every character has been taken.</p>
        <ul v-else class="!my-0 grid grid-cols-2 gap-4 !pl-0 list-none sm:grid-cols-3">
          <li v-for="c in open" :key="c.id" class="!my-0 flex flex-col items-center gap-3 pt-2">
            <TavernAvatar :avatar="c.avatar ?? defaultAvatar(c.name)" :stage="0" still class="w-32" />
            <TavernButton color="neutral" variant="outline" size="lg" block :label="c.name" @click="pick(c)" />
          </li>
        </ul>
        <TavernButton color="neutral" variant="ghost" size="lg" icon="i-lucide-user-plus" label="Someone else" @click="pick(null)" />
      </div>
    </TavernPanel>
  </div>
</template>

<script setup lang="ts">
import { defaultAvatar } from '#shared/tavern/avatar'
import { blankCharacter, type Character, type CharacterNumber } from '#shared/tavern/character'

// The join screen: pick a character from the DM's setup (or type a new one) and check the numbers
defineProps<{ open: Character[], numbers: CharacterNumber[] }>()
const emit = defineEmits<{ join: [seat: string | undefined, character: Character] }>()

const picked = ref<Character | null>(null)
const nameError = ref('')

function pick(c: Character | null) {
  nameError.value = ''
  picked.value = c ? structuredClone(toRaw(c)) : blankCharacter('')
}

function submit() {
  const c = picked.value!
  if (!c.id && !c.name.trim()) {
    nameError.value = 'Type your character\'s name.'
    document.getElementById('join-name')?.focus()
    return
  }
  emit('join', c.id || undefined, c)
}
</script>
