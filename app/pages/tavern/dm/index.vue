<template>
  <div class="mx-auto max-w-3xl">
    <h1 class="tavern-sign">Tavern Games: DM</h1>

    <ClientOnly>
      <TavernPanel v-if="!loggedIn" class="my-6">
        <p class="!mt-0">Sign in to set up and start games. Players don't need to sign in.</p>
        <div class="flex flex-wrap gap-2">
          <TavernButton to="/auth/github" external color="secondary" size="lg" icon="i-lucide-github" label="Sign in with GitHub" />
          <TavernButton v-if="dev" to="/auth/dev" external color="neutral" variant="outline" size="lg" label="Dev sign-in" />
        </div>
      </TavernPanel>

      <template v-else>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="!my-0 text-muted">Signed in as {{ user?.name }}.</p>
          <TavernButton color="neutral" variant="ghost" size="sm" label="Sign out" @click="signOut" />
        </div>

        <TavernPanel v-if="games.length" class="my-6">
          <template #header>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="!my-0 text-lg">Running games</h2>
              <TavernButton color="neutral" variant="ghost" size="sm" icon="i-lucide-trash-2" label="Clear all" @click="clearGames()" />
            </div>
          </template>
          <ul class="!my-0 divide-y divide-default !pl-0 list-none">
            <li v-for="g in games" :key="g.code" class="!my-0 flex items-center gap-2">
              <NuxtLink :to="`/tavern/${g.code}`" class="flex min-h-12 flex-1 flex-wrap items-center justify-between gap-2 py-3 no-underline">
                <strong class="text-highlighted">{{ g.title }}</strong>
                <span class="font-mono text-muted">{{ g.code }} · started {{ timeAgo(g.startedAt) }}</span>
              </NuxtLink>
              <TavernButton color="neutral" variant="ghost" icon="i-lucide-x" :aria-label="`Clear ${g.title} (${g.code})`" @click="clearGames(g)" />
            </li>
          </ul>
        </TavernPanel>

        <TavernPanel class="my-6">
          <template #header>
            <h2 class="!my-0 text-lg">Game setups</h2>
          </template>
          <p v-if="!setups.length" class="!mt-0 text-muted">No setups yet. Add your party below first, then make one.</p>
          <ul v-else class="!mt-0 divide-y divide-default !pl-0 list-none">
            <li v-for="s in setups" :key="s.id" class="!my-0 flex flex-wrap items-center justify-between gap-2 py-3">
              <span>
                <strong class="block text-highlighted">{{ s.title }}</strong>
                <span class="text-sm text-muted">{{ gameById(s.game).name }}{{ s.game === 'bronze' ? `, stake ${s.stake} gold` : s.game === 'drinking' ? `, ${drinkById(s.drink).name}` : '' }} · {{ s.characterIds.length }} player{{ s.characterIds.length === 1 ? '' : 's' }}<template v-if="s.npcs.length">, {{ s.npcs.length }} NPC{{ s.npcs.length === 1 ? '' : 's' }}</template></span>
              </span>
              <span class="flex gap-2">
                <TavernButton :to="`/tavern/dm/${s.id}`" color="neutral" variant="outline" label="Edit" :aria-label="`Edit ${s.title}`" />
                <TavernButton color="secondary" label="Start game" :aria-label="`Start ${s.title}`" :loading="starting === s.id" @click="startGame(s.id)" />
              </span>
            </li>
          </ul>
          <div class="flex flex-wrap gap-2">
            <TavernButton v-for="g in GAMES" :key="g.id" color="neutral" variant="outline" icon="i-lucide-plus" :label="`New ${g.name}`" @click="newGame(g.id)" />
          </div>
        </TavernPanel>

        <TavernPanel class="my-6">
          <template #header>
            <h2 class="!my-0 text-lg">Your party</h2>
          </template>
          <form class="space-y-4" novalidate @submit.prevent="saveParty">
            <p class="!mt-0 text-sm text-muted">Saved for every game. Players can fix their own numbers when they join.</p>
            <TavernCharacterForm
              v-for="(c, i) in party"
              :key="c.id"
              v-model="party[i]!"
              :legend="c.name || 'New character'"
              :name-error="badName === c.id ? 'Give this character a name.' : undefined"
              :id-base="`party-${c.id}`"
            >
              <TavernButton color="neutral" variant="ghost" size="sm" icon="i-lucide-trash-2" :label="`Remove ${c.name || 'this character'}`" @click="remove(i)" />
            </TavernCharacterForm>
            <div class="flex flex-wrap gap-2">
              <TavernButton color="neutral" variant="outline" icon="i-lucide-user-plus" label="Add a character" @click="party.push(blankCharacter(crypto.randomUUID()))" />
              <TavernButton type="submit" color="secondary" label="Save party" :loading="busy" />
            </div>
          </form>
        </TavernPanel>
      </template>
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
import { blankCharacter, type Character } from '#shared/tavern/character'
import { drinkById } from '#shared/tavern/drinking'
import { gameById, GAMES, type GameId } from '#shared/tavern/games'
import type { TavernGame, TavernSetup } from '#shared/tavern/setup'

// The DM's home for Tavern Games: running games, saved setups and the party
definePageMeta({ navigation: false, layout: 'tavern' })
useSeoMeta({ title: 'Tavern Games: DM', robots: 'noindex, nofollow' })

const dev = import.meta.dev
const { loggedIn, user, clear } = useUserSession()
const { say } = useScheduleActions()
const crypto = globalThis.crypto

const party = ref<Character[]>([])
const setups = ref<TavernSetup[]>([])
const games = ref<TavernGame[]>([])
const busy = ref(false)
const starting = ref('')
const badName = ref('')

async function load() {
  if (!loggedIn.value) return
  try {
    [party.value, setups.value, games.value] = await Promise.all([
      $fetch<Character[]>('/api/tavern/party'),
      $fetch<TavernSetup[]>('/api/tavern/setups'),
      $fetch<TavernGame[]>('/api/tavern/games'),
    ])
  }
  catch (e) { say(errorText(e), 'error') }
}
onMounted(load)

async function signOut() {
  await clear()
  await navigateTo('/tavern')
}

function remove(i: number) {
  const c = party.value[i]!
  if (!c.name || window.confirm(`Take ${c.name} off your party? Click Save party to keep the change.`)) party.value.splice(i, 1)
}

async function saveParty() {
  const nameless = party.value.find(c => !c.name.trim())
  badName.value = nameless?.id ?? ''
  if (nameless) {
    document.getElementById(`party-${nameless.id}-name`)?.focus()
    return
  }
  busy.value = true
  try {
    party.value = await $fetch<Character[]>('/api/tavern/party', { method: 'PUT', body: party.value })
    say('Party saved', 'success')
  }
  catch (e) { say(errorText(e), 'error') }
  busy.value = false
}

// Clearing only tidies the list: a room still closes itself an hour after the last action
async function clearGames(g?: TavernGame) {
  if (!window.confirm(g ? `Clear ${g.title} (${g.code}) from the list?` : 'Clear every game from the list?')) return
  try {
    await $fetch(g ? `/api/tavern/games/${g.code}` : '/api/tavern/games', { method: 'DELETE' })
    games.value = g ? games.value.filter(x => x.code !== g.code) : []
  }
  catch (e) { say(errorText(e), 'error') }
}

async function newGame(game: GameId) {
  try {
    const s = await $fetch<TavernSetup>('/api/tavern/setups', { method: 'POST', body: { game } })
    await navigateTo(`/tavern/dm/${s.id}`)
  }
  catch (e) { say(errorText(e), 'error') }
}

async function startGame(setupId: string) {
  starting.value = setupId
  try {
    const g = await $fetch<TavernGame>('/api/tavern/games', { method: 'POST', body: { setupId } })
    await navigateTo(`/tavern/${g.code}`)
  }
  catch (e) {
    say(errorText(e), 'error')
    starting.value = ''
  }
}
</script>
