<template>
  <TavernPanel class="my-6">
    <p class="!mt-0">{{ text }}</p>
    <div class="flex flex-wrap gap-2">
      <TavernButton :to="`/auth/github${back}`" external color="secondary" size="lg" icon="i-lucide-github" label="Sign in with GitHub" />
      <TavernButton v-if="dev" :to="`/auth/dev${back}`" external color="neutral" variant="outline" size="lg" label="Dev sign-in" />
    </div>
  </TavernPanel>
</template>

<script setup lang="ts">
// Shown on the DM's pages until they sign in
defineProps<{ text: string }>()
const dev = import.meta.dev
// Signing in comes back to this page
const back = `?to=${encodeURIComponent(useRoute().path)}`
</script>
