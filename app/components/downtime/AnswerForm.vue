<template>
  <form class="space-y-3" novalidate @submit.prevent="emit('answer', { answer, days })">
    <UFormField :label="entry.action === 'gather' ? 'What they find out' : 'Your answer'">
      <UTextarea v-model="answer" :rows="3" autoresize :maxrows="16" :maxlength="NOTE_MAX * 4" class="w-full" />
    </UFormField>
    <UFormField v-if="entry.action === 'scene'" label="Days it takes">
      <UInput v-model.number="days" type="number" inputmode="numeric" min="0" class="w-full" />
    </UFormField>
    <p v-if="error" class="!my-0 text-error" role="alert">{{ error }}</p>
    <div class="flex flex-wrap gap-2">
      <TavernButton type="submit" color="secondary" :label="entry.action === 'robbery' ? 'Allow the roll' : entry.action === 'gather' ? 'Send' : 'Allow'" :loading="busy" />
      <TavernButton color="neutral" variant="outline" label="Say no" :disabled="busy" @click="emit('answer', { answer, refuse: true })" />
    </div>
  </form>
</template>

<script setup lang="ts">
import { NOTE_MAX, type AnswerInput, type Entry } from '#shared/downtime/actions'

// The DM's answer to a player's request
defineProps<{ entry: Entry, error: string, busy: boolean }>()
const emit = defineEmits<{ answer: [input: AnswerInput] }>()
const answer = ref('')
const days = ref(0)
</script>
