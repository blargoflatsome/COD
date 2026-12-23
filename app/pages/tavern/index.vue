<template>
  <div class="mx-auto max-w-2xl">
    <h1 class="tavern-sign">Tavern Games</h1>
    <TavernScene :seats="regulars" :still="still" class="scene-frame" />
    <div class="mt-3 text-center">
      <TavernButton color="neutral" variant="ghost" size="sm" :icon="still ? 'i-lucide-play' : 'i-lucide-pause'" :label="still ? 'Play animations' : 'Pause animations'" @click="toggleStill" />
    </div>
    <p class="text-center">Play the tavern's games on your phone. Your DM will give you a room code.</p>

    <TavernPanel class="my-6">
      <form class="space-y-4" novalidate @submit.prevent="go()">
        <UFormField label="Room code" :error="error">
          <UInput
            id="room-code"
            v-model="code"
            maxlength="4"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck="false"
            size="xl"
            class="w-full uppercase"
            :ui="{ base: 'text-center text-3xl tracking-[0.5em] font-bold' }"
          />
        </UFormField>
        <TavernButton type="submit" color="secondary" size="xl" block label="Join" />
        <TavernButton color="neutral" variant="outline" size="lg" block icon="i-lucide-monitor" label="Shared screen" aria-describedby="screen-note" @click="go('/screen')" />
        <p id="screen-note" class="!my-0 text-center text-sm text-muted">For the screen everyone watches: the game and the join code.</p>
      </form>
    </TavernPanel>

    <ClientOnly>
      <UAlert v-if="denied" class="mb-4" color="error" variant="subtle" :title="denied" role="alert" />
      <p v-if="loggedIn" class="text-sm">
        <NuxtLink to="/tavern/dm">DM tools: set up and start games</NuxtLink>
      </p>
      <p v-else class="text-sm text-muted">
        DM? <a href="/auth/github">Sign in with GitHub</a> to set up and start games.
      </p>
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
import type { Avatar } from '#shared/tavern/avatar'

// Players type the room code here (or scan the DM's QR code, which skips this page)
definePageMeta({ navigation: false, layout: 'tavern' })
useSeoMeta({ title: 'Tavern Games', robots: 'noindex, nofollow' })

// A few made-up drinkers so the bar isn't empty
const regulars = ['dwarf', 'elf', 'orc', 'tiefling', 'halfling', 'human'].map((species, i) => ({
  id: species,
  avatar: { species, cls: (['fighter', 'druid', 'barbarian', 'warlock', 'bard', 'wizard'] as const)[i]!, skin: 0, hair: [4, 3, 0, 0, 2, 1][i]! } as Avatar,
  stage: 0,
  sips: 0,
  lastResult: null,
}))
const { still, toggleStill } = useTavernStill()

const route = useRoute()
const { loggedIn } = useUserSession()
const code = ref('')
const error = ref('')
const denied = computed(() => ({
  denied: 'That GitHub account isn\'t the DM\'s.',
  failed: 'GitHub sign-in didn\'t work. Try again.',
})[String(route.query.login)] ?? '')

function go(page = '') {
  const c = code.value.trim().toUpperCase()
  if (!isRoomCode(c)) {
    error.value = 'Room codes are 4 letters.'
    document.getElementById('room-code')?.focus()
    return
  }
  navigateTo(`/tavern/${c}${page}`)
}
</script>

<style scoped>
.scene-frame {
  padding: 4px;
  box-shadow: var(--tavern-frame);
}
</style>
