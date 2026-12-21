<template>
  <div class="pf mx-auto max-w-xl">
    <h1>Tavern Games</h1>
    <p class="text-muted">Play the tavern's games on your phone. Your DM will give you a room code.</p>

    <UCard class="my-6">
      <form class="space-y-4" novalidate @submit.prevent="go">
        <UFormField label="Room code" :error="error">
          <UInput
            id="room-code"
            v-model="code"
            maxlength="4"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck="false"
            size="xl"
            class="w-full font-mono uppercase tracking-widest"
          />
        </UFormField>
        <UButton type="submit" color="secondary" size="lg" label="Join" />
      </form>
    </UCard>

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
definePageMeta({ navigation: false })
useSeoMeta({ title: 'Tavern Games', robots: 'noindex, nofollow' })

const route = useRoute()
const { loggedIn } = useUserSession()
const code = ref('')
const error = ref('')
const denied = computed(() => ({
  denied: 'That GitHub account isn\'t the DM\'s.',
  failed: 'GitHub sign-in didn\'t work. Try again.',
})[String(route.query.login)] ?? '')

function go() {
  const c = code.value.trim().toUpperCase()
  if (!/^[A-HJ-NP-Z]{4}$/.test(c)) {
    error.value = 'Room codes are 4 letters.'
    document.getElementById('room-code')?.focus()
    return
  }
  navigateTo(`/tavern/${c}`)
}
</script>
