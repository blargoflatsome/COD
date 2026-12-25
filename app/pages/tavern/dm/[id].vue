<template>
  <div class="mx-auto max-w-3xl">
    <h1 class="tavern-sign">{{ heading }}</h1>
    <p><NuxtLink to="/tavern/dm">Back to DM tools</NuxtLink></p>

    <ClientOnly>
      <p v-if="!setup" class="text-muted" role="status">{{ loadError || 'Loading…' }}</p>
      <form v-else class="space-y-6" novalidate @submit.prevent="save()">
        <TavernPanel>
          <div class="space-y-4">
            <UFormField label="Name">
              <UInput v-model="setup.title" :maxlength="TITLE_MAX" class="w-full" />
            </UFormField>
            <UFormField v-if="hasStake(setup.game)" label="Stake" :error="stakeError || undefined" help="Gold each person puts in the pot. 0 for none. Players can add more during the game.">
              <UInput id="stake" v-model.number="setup.stake" type="number" inputmode="numeric" min="0" :max="STAKE_MAX" class="w-full" />
            </UFormField>
            <p v-else-if="setup.game === 'threes'" class="!my-0 text-sm text-muted">You type the stake before each round.</p>
            <p v-else-if="setup.game === 'arm'" class="!my-0 text-sm text-muted">Two wrestlers can rematch as often as they like. With more it's a knockout tournament: lose once and you're out. The party goes first in the bracket, then NPCs.</p>
            <UFormField v-else label="The drink" help="Sets the Con save DC and the points a failed save adds.">
              <USelect v-model="setup.drink" :items="drinks" class="w-full" />
            </UFormField>
          </div>
        </TavernPanel>

        <TavernPanel>
          <fieldset>
            <legend class="mb-2 text-lg font-semibold text-highlighted">Who's playing</legend>
            <p v-if="!party.length" class="!my-0 text-muted">Your party is empty. <NuxtLink to="/dm/characters">Add your characters</NuxtLink> first.</p>
            <div v-else class="flex flex-wrap gap-2">
              <UCheckbox
                v-for="c in party"
                :key="c.id"
                :model-value="setup.characterIds.includes(c.id)"
                :label="c.name"
                class="rounded-md border border-default bg-default px-3 py-2"
                @update:model-value="togglePlayer(c.id)"
              />
            </div>
          </fieldset>
        </TavernPanel>

        <TavernPanel>
          <template #header>
            <h2 class="!my-0 text-lg">NPCs</h2>
          </template>
          <p class="!mt-0 text-sm text-muted">{{ npcHelp }}</p>
          <div class="space-y-4">
            <TavernCharacterForm
              v-for="(n, i) in setup.npcs"
              :key="n.id"
              v-model="setup.npcs[i]!"
              :legend="n.name || 'New NPC'"
              :name-error="badName === n.id ? 'Give this NPC a name.' : undefined"
              :id-base="`npc-${n.id}`"
              :numbers="numbers"
            >
              <UFormField v-if="setup.game === 'bronze'" label="Banks at" :help="`Stops at this many villages or more (${BANK_AT.min} to ${BANK_AT.max}).`">
                <UInput v-model.number="setup.bankAt[n.id]" type="number" inputmode="numeric" :min="BANK_AT.min" :max="BANK_AT.max" class="w-full" />
              </UFormField>
              <template v-if="setup.game === 'arm'">
                <UFormField label="Style" help="Aggressive pushes, and slams when they can. Defensive holds to tire a rival out, then pushes.">
                  <USelect v-model="setup.style[n.id]" :items="styles" class="w-full" />
                </UFormField>
              </template>
              <UCheckbox v-if="npcsCheat(setup.game)" v-model="setup.wouldCheat[n.id]" label="Would cheat" />
              <TavernButton color="neutral" variant="ghost" size="sm" icon="i-lucide-trash-2" :label="`Remove ${n.name || 'this NPC'}`" @click="setup.npcs.splice(i, 1)" />
            </TavernCharacterForm>
            <TavernButton color="neutral" variant="outline" icon="i-lucide-plus" label="Add an NPC" @click="addNpc" />
          </div>
        </TavernPanel>

        <TavernPanel v-if="setup.game === 'drinking'">
          <template #header>
            <h2 class="!my-0 text-lg">RP prompts</h2>
          </template>
          <p class="!mt-0 text-sm text-muted">When a player reaches a new drunk stage, their phone shows one of these at random. Change them to fit the scene.</p>
          <ol class="!my-0 space-y-2 !pl-0 list-none">
            <li v-for="(_, i) in setup.prompts" :key="i" class="!my-0 flex items-start gap-2">
              <UTextarea v-model="setup.prompts[i]" :rows="2" autoresize :maxlength="PROMPT_MAX" :aria-label="`Prompt ${i + 1}`" class="w-full" />
              <TavernButton color="neutral" variant="ghost" icon="i-lucide-trash-2" :aria-label="`Remove prompt ${i + 1}`" @click="setup.prompts.splice(i, 1)" />
            </li>
          </ol>
          <div class="mt-3 flex flex-wrap gap-2">
            <TavernButton color="neutral" variant="outline" icon="i-lucide-plus" label="Add a prompt" @click="setup.prompts.push('')" />
            <TavernButton color="neutral" variant="ghost" label="Use the standard prompts" @click="resetPrompts" />
          </div>
        </TavernPanel>

        <UAlert v-if="formError" color="error" variant="subtle" :title="formError" role="alert" />
        <div class="flex flex-wrap gap-2">
          <TavernButton type="submit" color="secondary" size="lg" label="Save" :loading="busy" />
          <TavernButton color="secondary" variant="outline" size="lg" icon="i-lucide-play" label="Save and start the game" :loading="busy" @click="save(true)" />
          <TavernButton color="error" variant="ghost" size="lg" label="Delete setup" @click="remove" />
        </div>
      </form>
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
import { ARM_STYLES } from '#shared/tavern/arm'
import { BANK_AT } from '#shared/tavern/bronze'
import { blankCharacter, type Character } from '#shared/tavern/character'
import { DRINKS } from '#shared/tavern/drinking'
import { gameById, hasStake, npcsCheat } from '#shared/tavern/games'
import { STAKE_MAX } from '#shared/tavern/pot'
import { PROMPT_MAX, STANDARD_PROMPTS } from '#shared/tavern/prompts'
import { TITLE_MAX, type TavernGame, type TavernSetup } from '#shared/tavern/setup'

// Edit one game setup ahead of game night: the drink or the stake, who plays, NPCs and RP prompts
definePageMeta({ navigation: false, layout: 'tavern' })
const setup = ref<TavernSetup | null>(null)
const heading = computed(() => setup.value ? `Set up: ${gameById(setup.value.game).name}` : 'Set up a game')
useSeoMeta({ title: () => heading.value, robots: 'noindex, nofollow' })

const route = useRoute()
const { say } = useScheduleActions()
const crypto = globalThis.crypto
const api = `/api/tavern/setups/${route.params.id}`

const party = ref<Character[]>([])
const loadError = ref('')
const formError = ref('')
const badName = ref('')
const stakeError = ref('')
const busy = ref(false)
const numbers = computed(() => gameById(setup.value?.game).numbers)
const npcHelp = computed(() => {
  switch (setup.value?.game) {
    case 'arm': return 'They pick and roll on their own, and cheat if you say they would. Matches between two NPCs play out by themselves.'
    case 'x01':
    case 'grouping': return 'They throw and spend nudges on their own, and cheat if you say they would. When one catches a cheat, only you are told.'
    case 'drinking': return 'They drink and roll on their own. When one catches a cheat, only you are told.'
    default: return 'They throw on their own as the players do, and you can cheat for them. When one catches a cheat, only you are told.'
  }
})
const styles = ARM_STYLES.map(s => ({ label: s.label, value: s.id }))
const drinks = DRINKS.map(d => ({ label: drinkLabel(d), value: d.id }))

onMounted(async () => {
  try {
    [setup.value, party.value] = await Promise.all([$fetch<TavernSetup>(api), $fetch<Character[]>('/api/tavern/party')])
  }
  catch (e) { loadError.value = errorText(e) }
})

function addNpc() {
  const npc = blankCharacter(crypto.randomUUID())
  setup.value!.bankAt[npc.id] = BANK_AT.start
  setup.value!.style[npc.id] = 'mixed'
  setup.value!.wouldCheat[npc.id] = false
  setup.value!.npcs.push(npc)
}

function togglePlayer(id: string) {
  const ids = setup.value!.characterIds
  setup.value!.characterIds = ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]
}

function resetPrompts() {
  if (window.confirm('Replace these prompts with the standard ones?')) setup.value!.prompts = [...STANDARD_PROMPTS]
}

async function save(andStart = false) {
  const s = setup.value!
  formError.value = ''
  const nameless = s.npcs.find(n => !n.name.trim())
  badName.value = nameless?.id ?? ''
  if (nameless) {
    document.getElementById(`npc-${nameless.id}-name`)?.focus()
    return
  }
  const stakeOk = !hasStake(s.game) || (Number.isInteger(s.stake) && s.stake >= 0 && s.stake <= STAKE_MAX)
  stakeError.value = stakeOk ? '' : `A whole number from 0 to ${STAKE_MAX.toLocaleString('en')}.`
  if (!stakeOk) {
    document.getElementById('stake')?.focus()
    return
  }
  if (andStart && s.characterIds.length + s.npcs.length < 2) {
    formError.value = 'A game needs at least two people.'
    return
  }
  busy.value = true
  try {
    setup.value = await $fetch<TavernSetup>(api, { method: 'PUT', body: s })
    if (!andStart) {
      say('Saved', 'success')
      busy.value = false
      return
    }
    const g = await $fetch<TavernGame>('/api/tavern/games', { method: 'POST', body: { setupId: s.id } })
    await navigateTo(`/tavern/${g.code}`)
  }
  catch (e) {
    formError.value = errorText(e)
    busy.value = false
  }
}

async function remove() {
  if (!window.confirm(`Delete “${setup.value!.title}”? This can't be undone.`)) return
  try {
    await $fetch(api, { method: 'DELETE' })
    await navigateTo('/tavern/dm')
  }
  catch (e) { say(errorText(e), 'error') }
}
</script>
