<template>
  <div class="space-y-3">
    <ul class="!my-0 grid gap-2 !pl-0 list-none">
      <TavernMoveTile v-for="c in DARTS_CHEATS" :key="c.id" :title="c.label" icon="cheat" :note="c.skillLabel" :blocked="blocked(c.id)" @go="openCheat(c)" />
    </ul>
    <p class="!my-0 text-sm text-muted">Each one once a game.</p>

    <TavernDialog v-model="open" :title="cheat.label" :waiting="waiting">
      <p class="!my-0">{{ dartsCheatText(game, cheat.id) }}</p>
      <p class="!my-0 text-sm">{{ cheat.skillLabel }} against {{ cheat.against }}.</p>
      <template v-if="!stop">
        <URadioGroup v-if="cheat.id === 'heckle'" v-model="target" legend="On who?" :items="rivals" />
        <template v-else>
          <URadioGroup v-if="darts.length > 1" v-model="dart" legend="Which dart?" orientation="horizontal" :items="darts.map((d, i) => ({ label: `${d}`, value: i }))" />
          <URadioGroup v-model="number" legend="Move it to" orientation="horizontal" :items="numbers" :ui="{ fieldset: 'flex-wrap' }" />
        </template>
      </template>
      <template #actions>
        <TavernButton color="secondary" :disabled="!!stop" :label="stop ?? `Try it (${cheat.skillLabel} ${skill >= 0 ? '+' : ''}${skill})`" @click="tryCheat" />
      </template>
    </TavernDialog>
  </div>
</template>

<script setup lang="ts">
import type { Character } from '#shared/tavern/character'
import { DARTS_CHEATS, numbersNear, type DartsCheat, type DartsCheatId } from '#shared/tavern/darts'
import { dartsCheatText } from '~/utils/tavern/darts'

// A player's Cheats tab in both darts games
const props = defineProps<{
  game: 'x01' | 'grouping'
  character: Character
  /** Why a cheat can't be used now, or null. */
  blocked: (id: DartsCheatId) => string | null
  /** Numbers of the darts they could move. */
  darts: number[]
  /** Who could be heckled. */
  rivals: { label: string, value: string }[]
  waiting: boolean
}>()
const emit = defineEmits<{ act: [action: object] }>()

const open = ref(false)
const cheat = ref<DartsCheat>(DARTS_CHEATS[0])
const target = ref('')
const dart = ref(0)
const number = ref(0)
const skill = computed(() => props.character[cheat.value.skill])
const stop = computed(() => props.blocked(cheat.value.id) ?? (cheat.value.id === 'heckle' && !props.rivals.length ? 'Nobody to heckle now' : null))
const numbers = computed(() => {
  const from = props.darts[dart.value]
  return from === undefined ? [] : numbersNear(from, props.character.prof).map(n => ({ label: `${n}`, value: n }))
})
// Keep the picks on something that's still offered
watch(numbers, (now) => {
  if (!now.some(n => n.value === number.value)) number.value = now[0]?.value ?? 0
})
watch(() => props.rivals, (now) => {
  if (!now.some(r => r.value === target.value)) target.value = now[0]?.value ?? ''
}, { immediate: true })

function openCheat(c: DartsCheat) {
  cheat.value = c
  dart.value = 0
  number.value = numbers.value[0]?.value ?? 0
  open.value = true
}
function tryCheat() {
  emit('act', cheat.value.id === 'heckle'
    ? { type: 'cheat', cheat: 'heckle', target: target.value }
    : { type: 'cheat', cheat: 'lean', dart: dart.value, number: number.value })
  open.value = false
}
</script>
