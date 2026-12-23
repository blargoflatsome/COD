<template>
  <p v-if="!isRoomCode(code)" class="text-muted">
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
      <slot />
    </template>
  </ClientOnly>
</template>

<script setup lang="ts">
import type { TavernView } from '#shared/tavern/views'

// The connection to a live room, in words, around whatever that screen shows
defineProps<{ code: string, view: TavernView | null, status: RoomStatus, error: string }>()
</script>
