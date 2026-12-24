<template>
  <TavernPanel class="my-6">
    <p class="!mt-0">{{ text }}</p>
    <div class="flex flex-wrap gap-2">
      <TavernButton :to="links.github" external color="secondary" size="lg" icon="i-lucide-github" label="Sign in with GitHub" />
      <TavernButton v-if="links.dev" :to="links.dev" external color="neutral" variant="outline" size="lg" label="Dev sign-in" />
    </div>
  </TavernPanel>
</template>

<script setup lang="ts">
// Shown on the DM's pages until they sign in
defineProps<{ text: string }>()
const links = useSignInLinks()
</script>
