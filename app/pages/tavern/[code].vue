<template>
  <div class="mx-auto" :class="view?.kind === 'dm' ? 'max-w-6xl' : 'max-w-3xl'">
    <h1 class="tavern-sign">{{ view?.title ?? 'Tavern Games' }}</h1>

    <p v-if="!valid" class="text-muted">
      That isn't a room code. <NuxtLink to="/tavern">Try again</NuxtLink>.
    </p>

    <ClientOnly v-else>
      <TavernPanel v-if="status === 'gone'">
        <p class="!my-0">This game has ended, or the code is wrong. <NuxtLink to="/tavern">Enter another code</NuxtLink>.</p>
      </TavernPanel>
      <p v-else-if="!view" class="text-muted" role="status">Joining room {{ code }}…</p>
      <template v-else>
        <p v-if="status === 'reconnecting'" class="text-muted" role="status">Reconnecting…</p>
        <UAlert v-if="error" class="mb-4" color="error" variant="subtle" :title="error" role="alert" />
        <TavernPanel v-if="view.kind === 'player' && view.result" kind="parchment" class="mb-6">
          <p class="!my-0 text-xl font-bold text-highlighted">{{ resultText }}</p>
        </TavernPanel>
        <p v-if="view.kind === 'player'" class="text-muted">The drink: {{ drinkLabel(drinkById(view.drink)) }}</p>

        <TavernDm v-if="view.kind === 'dm'" :view="view" :code="code" @act="act" />
        <TavernPlayer v-else-if="view.you" :view="view" @act="act" />
        <template v-else>
          <TavernJoin :open="view.open" @join="join" />
          <TavernBoard v-if="view.board.length" class="mt-6" :board="view.board" :phase="view.phase" :round="view.round" :drink="view.drink" :feed="view.feed" />
        </template>
      </template>
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
import { drinkById } from '#shared/tavern/drinking'

// One live game: the DM's controls, a player's phone, or the join screen
definePageMeta({ navigation: false, layout: 'tavern' })
useSeoMeta({ title: 'Tavern Games', robots: 'noindex, nofollow' })

const route = useRoute()
const code = String(route.params.code ?? '').toUpperCase()
const valid = /^[A-HJ-NP-Z]{4}$/.test(code)
const { loggedIn } = useUserSession()
const { view, status, error, start, act, join } = useTavernRoom(code)

onMounted(async () => {
  if (!valid) return
  let dmToken = ''
  // The DM's key comes from the site, so the DM can open the game on any device they're signed in on
  if (loggedIn.value) {
    try {
      dmToken = (await $fetch<{ dmToken: string }>(`/api/tavern/games/${code}`)).dmToken
    }
    catch {
      // Not one of the DM's running games: join like a player
    }
  }
  start(dmToken)
})

const resultText = computed(() => {
  const v = view.value
  const r = v?.result
  if (!v || !r) return ''
  if (r.ended) return 'The DM ended the game.'
  if (r.allLost) return 'Everyone left went down together. They all lose!'
  const names = r.winners.map(id => v.board.find(b => b.id === id)?.name).join(', ')
  return v.kind === 'player' && v.you && r.winners.includes(v.you.seat) ? 'You win! Last one standing.' : `${names} wins!`
})
</script>
