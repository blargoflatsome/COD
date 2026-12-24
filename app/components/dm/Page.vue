<template>
  <div class="mx-auto max-w-5xl">
    <h1 class="tavern-sign">{{ title }}</h1>
    <p v-if="!home"><NuxtLink to="/dm">Back to the DM Screen</NuxtLink></p>
    <ClientOnly>
      <TavernSignIn v-if="!loggedIn" text="Sign in to use the DM Screen. Only the DM can." />
      <slot v-else />
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
// The frame every DM Screen page shares: its title, the way back, and nothing else until the DM signs in
const props = defineProps<{ title: string, home?: boolean }>()
const { loggedIn } = useUserSession()
useSeoMeta({ title: () => props.title, robots: 'noindex, nofollow' })
</script>
