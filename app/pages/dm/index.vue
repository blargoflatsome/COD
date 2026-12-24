<template>
  <DmPage title="DM Screen" home>
    <ul class="!my-6 grid list-none gap-4 !pl-0 sm:grid-cols-2">
      <li v-for="t in DM_TOOLS" :key="t.to" class="!my-0">
        <TavernPanel class="h-full">
          <NuxtLink :to="t.to" class="flex min-h-12 items-center gap-3 no-underline">
            <UIcon :name="t.icon" class="size-8 shrink-0" aria-hidden="true" />
            <span>
              <strong class="block text-lg leading-tight">{{ t.name }}</strong>
              <span class="block text-sm font-normal text-muted">{{ t.about }}</span>
            </span>
          </NuxtLink>
        </TavernPanel>
      </li>
    </ul>
  </DmPage>
</template>

<script setup lang="ts">
import { DM_TOOLS } from '~/utils/dm/tools'

// The DM's tools for running a session. Add one in app/utils/dm/tools.ts.
definePageMeta({ navigation: false, layout: 'tavern' })
</script>
