<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{
  error: NuxtError
}>()

const missing = computed(() => props.error.statusCode === 404)

// app.vue isn't used here, so the site name is added by hand
useHead({ title: () => `${missing.value ? 'Page not found' : 'Something went wrong'} · Catacombs of Despair` })
</script>

<template>
  <UApp>
    <UError :error="error" :clear="{ color: 'secondary' }" :ui="{ statusMessage: 'text-default' }">
      <!-- Without this, the live site says "Server Error" under "Page Not Found" -->
      <template v-if="missing" #message>There's no page at this address.</template>
    </UError>
  </UApp>
</template>
