<template>
  <div class="mx-auto max-w-3xl" :class="{ 'tavern-phone': playing }">
    <h1 :class="playing ? 'sr-only' : 'tavern-sign'">{{ view?.title ?? 'Tavern Games' }}</h1>

    <TavernRoom :code="code" :view="view" :status="status" :error="error">
      <template v-if="view">
        <TavernPanel v-if="view.kind === 'player' && view.result" kind="parchment" class="mb-3 shrink-0">
          <p class="!my-0 text-xl font-bold text-highlighted">{{ resultText }}</p>
        </TavernPanel>
        <p v-if="view.game === 'drinking' && view.kind === 'player' && !view.you" class="text-muted">The drink: {{ drinkLabel(drinkById(view.drink)) }}</p>

        <TavernJoin v-if="view.kind === 'player' && !view.you" :open="view.open" :numbers="gameById(view.game).numbers" @join="join" />
        <template v-else-if="view.game === 'bronze'">
          <TavernBronzeDm v-if="view.kind === 'dm'" :view="view" :code="code" @act="act" />
          <TavernBronzePlayer v-else-if="view.kind === 'player'" :view="view" @act="act" />
        </template>
        <template v-else-if="view.game === 'threes'">
          <TavernThreesDm v-if="view.kind === 'dm'" :view="view" :code="code" @act="act" />
          <TavernThreesPlayer v-else-if="view.kind === 'player'" :view="view" @act="act" />
        </template>
        <template v-else-if="view.game === 'arm'">
          <TavernArmDm v-if="view.kind === 'dm'" :view="view" :code="code" @act="act" />
          <TavernArmPlayer v-else-if="view.kind === 'player'" :view="view" @act="act" />
        </template>
        <template v-else-if="view.game === 'x01'">
          <TavernDartsDm v-if="view.kind === 'dm'" :view="view" :code="code" @act="act" />
          <TavernDartsX01Player v-else-if="view.kind === 'player'" :view="view" @act="act" />
        </template>
        <template v-else-if="view.game === 'grouping'">
          <TavernDartsDm v-if="view.kind === 'dm'" :view="view" :code="code" @act="act" />
          <TavernDartsGroupingPlayer v-else-if="view.kind === 'player'" :view="view" @act="act" />
        </template>
        <template v-else>
          <TavernDm v-if="view.kind === 'dm'" :view="view" :code="code" @act="act" />
          <TavernPlayer v-else-if="view.kind === 'player'" :view="view" @act="act" />
        </template>
      </template>
    </TavernRoom>
  </div>
</template>

<script setup lang="ts">
import { drinkById } from '#shared/tavern/drinking'
import { gameById } from '#shared/tavern/games'
import { potLine } from '#shared/tavern/pot'
import { armWonText } from '~/utils/tavern/arm'
import { bronzeWinText } from '~/utils/tavern/bronze'
import { dartsWinText } from '~/utils/tavern/darts'

// One live game: the DM's phone, a player's phone, or the join screen
definePageMeta({ navigation: false, layout: 'tavern' })
useSeoMeta({ title: 'Tavern Games', robots: 'noindex, nofollow' })

const route = useRoute()
const code = String(route.params.code ?? '').toUpperCase()
const { loggedIn } = useUserSession()
const { view, status, error, start, act, join } = useTavernRoom(code)

// The DM's phone, and a player's once they've joined, is one fixed screen (tavern.css)
const playing = computed(() => view.value?.kind === 'dm' || (view.value?.kind === 'player' && !!view.value.you))

onMounted(async () => {
  if (!isRoomCode(code)) return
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
  if (v.game === 'threes') return `The DM ended the game.${potLine(v) ? ` Still in the pot: ${potLine(v)}.` : ''}`
  if (r.ended) return 'The DM ended the game.'
  if (v.game === 'bronze') return bronzeWinText(v)
  if (v.game === 'x01' || v.game === 'grouping') return dartsWinText(v)
  if (v.game === 'arm') return v.kind === 'player' && r.winners.includes(v.you?.seat ?? '') ? 'You win! You\'re the champion.' : armWonText(v)
  if ('allLost' in r && r.allLost) return 'Everyone left went down together. They all lose!'
  const names = r.winners.map(id => v.board.find(b => b.id === id)?.name).join(', ')
  return v.kind === 'player' && v.you && r.winners.includes(v.you.seat) ? 'You win! Last one standing.' : `${names} wins!`
})
</script>
