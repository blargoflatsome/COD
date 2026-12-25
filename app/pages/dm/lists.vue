<template>
  <DmPage title="Random lists">
    <p>Each list gets a button on the <NuxtLink to="/dm">DM Screen</NuxtLink> that pulls a random item from it. The buttons are in the same groups and order as here. To put a list in a group, edit it.</p>
    <p v-if="!lists" class="text-muted" role="status">{{ error || 'Loading…' }}</p>
    <template v-else>
      <h2 ref="listsHeading" tabindex="-1" class="text-lg">Lists ({{ lists.length }})</h2>
      <p class="sr-only" role="status">{{ moved }}</p>
      <DmCollection :groups="groups" noun="list" :editing="editing" :error="error" :busy="busy" @edit="edit" @remove="remove">
        <template #heading="{ group, index }">
          <div v-if="groups.length > 1 || group.name" class="mt-6 mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 class="!my-0 min-w-0 text-lg wrap-anywhere">{{ group.name || 'No group' }}</h3>
            <DmMoveButtons v-if="group.name && named.length > 1" :name="`the ${group.name} group`" :index="index - (groups.length - named.length)" :count="named.length" @move="move(moveGroup(lists, group.name, $event), group.name, index - (groups.length - named.length) + $event, named.length)" />
          </div>
        </template>
        <template #move="{ item, index, count }">
          <DmMoveButtons v-if="count > 1" :name="item.name" :index="index" :count="count" @move="move(moveList(lists, item.id, $event), item.name, index + $event, count)" />
        </template>
        <template #about="{ item }">{{ item.items.length }} {{ item.items.length === 1 ? 'item' : 'items' }}</template>
        <template #form="{ item }">
          <DmListForm :list="item" :groups="named.map(g => g.name)" :error="error" :busy="busy" @save="save" @cancel="edit('')" />
        </template>
      </DmCollection>
    </template>
  </DmPage>
</template>

<script setup lang="ts">
import { groupLists, moveGroup, moveList, type RandomList } from '#shared/dm/lists'

// Makes the lists the DM Screen pulls random items from. Rules: shared/dm/lists.ts
definePageMeta({ navigation: false })

const listsHeading = useTemplateRef<HTMLHeadingElement>('listsHeading')
const { items: lists, error, busy, editing, edit, save, remove, reorder } = useDmCollection<RandomList>('/api/dm/lists', listsHeading)
const groups = computed(() => groupLists(lists.value ?? []).map(g => ({ name: g.name, items: g.lists })))
const named = computed(() => groups.value.filter(g => g.name))

/** For screen readers: what the last move did. */
const moved = ref('')
function move(next: RandomList[], name: string, index: number, count: number) {
  reorder(next)
  moved.value = `${name} is now ${index + 1} of ${count}`
}
</script>
