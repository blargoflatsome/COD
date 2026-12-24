<template>
  <div class="pf mx-auto max-w-5xl">
    <h1>{{ title }}</h1>
    <p v-if="!home"><NuxtLink to="/dm">Back to the DM Screen</NuxtLink></p>
    <ClientOnly>
      <UCard v-if="!loggedIn" class="my-6">
        <p class="!mt-0">Sign in to use the DM Screen. Only the DM can.</p>
        <div class="flex flex-wrap gap-2">
          <UButton :to="links.github" external color="secondary" size="lg" icon="i-lucide-github" label="Sign in with GitHub" />
          <UButton v-if="links.dev" :to="links.dev" external color="neutral" variant="outline" size="lg" label="Dev sign-in" />
        </div>
      </UCard>
      <slot v-else />
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
// The frame every DM Screen page shares: its title, the way back, and nothing else until the DM signs in
const props = defineProps<{ title: string, home?: boolean }>()
const { loggedIn } = useUserSession()
const links = useSignInLinks()
useSeoMeta({ title: () => props.title, robots: 'noindex, nofollow' })
</script>
