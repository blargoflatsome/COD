<template>
  <div class="mx-auto max-w-2xl">
    <h1 class="tavern-sign">Tavern Games</h1>
    <div class="scene-frame">
      <TavernHomeScene :still="still" />
      <TavernButton
        color="neutral"
        variant="outline"
        size="xs"
        square
        class="still"
        :icon="still ? 'i-lucide-play' : 'i-lucide-pause'"
        :aria-label="still ? 'Play animations' : 'Pause animations'"
        @click="toggleStill"
      />
    </div>
    <p class="mt-6 text-center">Play the tavern's games on your phone. Your DM will give you a room code.</p>

    <TavernPanel class="my-6">
      <form class="space-y-4" novalidate @submit.prevent="go()">
        <UFormField label="Room code" :error="error || undefined">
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
// Players type the room code here (or scan the DM's QR code, which skips this page)
definePageMeta({ navigation: false, layout: 'tavern' })
useSeoMeta({ title: 'Tavern Games', robots: 'noindex, nofollow' })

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
  position: relative;
  padding: 4px;
  box-shadow: var(--tavern-frame);
}
/* Out of the way until wanted. Touch screens can't hover, so there it always shows (WCAG 2.2.2). */
.still {
  position: absolute;
  top: 3rem;
  right: 0.75rem;
  opacity: 0;
  transition: opacity 150ms ease-out;
}
.scene-frame:hover .still, .still:focus-visible { opacity: 1; }
@media (hover: none) {
  .still { opacity: 1; }
}
</style>
