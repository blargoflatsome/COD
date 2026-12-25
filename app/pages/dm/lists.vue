<template>
  <DmPage title="Random lists">
    <p>Each list gets a button on the <NuxtLink to="/dm">DM Screen</NuxtLink> that pulls a random item from it.</p>
    <p v-if="!lists" class="text-muted" role="status">{{ error || 'Loading…' }}</p>
    <template v-else>
      <h2 ref="listsHeading" tabindex="-1" class="text-lg">Lists ({{ lists.length }})</h2>
      <DmCollection :items="lists" noun="list" :editing="editing" :error="error" :busy="busy" @edit="edit" @remove="remove">
        <template #about="{ item }">{{ item.items.length }} {{ item.items.length === 1 ? 'item' : 'items' }}</template>
        <template #form="{ item }">
          <DmListForm :list="item" :error="error" :busy="busy" @save="save" @cancel="edit('')" />
        </template>
      </DmCollection>
    </template>
  </DmPage>
</template>

<script setup lang="ts">
import type { RandomList } from '#shared/dm/lists'

// Makes the lists the DM Screen pulls random items from. Rules: shared/dm/lists.ts
definePageMeta({ navigation: false })

const listsHeading = useTemplateRef<HTMLHeadingElement>('listsHeading')
const { items: lists, error, busy, editing, edit, save, remove } = useDmCollection<RandomList>('/api/dm/lists', listsHeading)
</script>
