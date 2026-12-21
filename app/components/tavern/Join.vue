<template>
  <div class="space-y-6">
    <UCard>
      <template #header>
        <h2 class="!my-0 text-lg">Who are you?</h2>
      </template>
      <form v-if="picked" class="space-y-4" novalidate @submit.prevent="submit">
        <TavernCharacterForm
          v-model="picked"
          :legend="picked.id ? `${picked.name}: check your numbers` : 'Your character'"
          :name-editable="!picked.id"
          :name-error="nameError"
          id-base="join"
        />
        <p class="!my-0 text-sm text-muted">Fix any number that's out of date and pick your look, then join.<template v-if="picked.id"> Your look is kept for next time.</template></p>
        <div class="flex flex-wrap gap-2">
          <UButton type="submit" color="secondary" size="lg" :label="picked.id ? `Join as ${picked.name}` : 'Join'" />
          <UButton color="neutral" variant="ghost" size="lg" label="Back" @click="picked = null" />
        </div>
      </form>
      <div v-else class="space-y-3">
        <p v-if="!open.length" class="!my-0 text-muted">Every character has been taken.</p>
        <ul v-else class="!my-0 flex flex-col gap-2 !pl-0 list-none">
          <li v-for="c in open" :key="c.id" class="!my-0">
            <UButton color="neutral" variant="outline" size="lg" block :label="c.name" @click="pick(c)" />
          </li>
        </ul>
        <UButton color="neutral" variant="ghost" size="lg" icon="i-lucide-user-plus" label="Someone else" @click="pick(null)" />
      </div>
    </UCard>
  </div>
</template>

<script setup lang="ts">
import { blankCharacter, type Character } from '#shared/tavern/character'

// The join screen: pick a character from the DM's setup (or type a new one) and check the numbers
defineProps<{ open: Character[] }>()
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
