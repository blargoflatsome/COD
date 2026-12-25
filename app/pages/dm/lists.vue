<template>
  <DmPage title="Random lists">
    <p>Each list gets a button on the <NuxtLink to="/dm">DM Screen</NuxtLink> that pulls a random item from it. The buttons are in the same groups and order as here. Drag a list by its dots to move it or put it in another group. Drag a group by its dots to move the whole group.</p>
    <p v-if="!entries" class="text-muted" role="status">{{ error || 'Loading…' }}</p>
    <template v-else>
      <h2 ref="listsHeading" tabindex="-1" class="text-lg">Lists ({{ count }})</h2>
      <p class="sr-only" role="status">{{ moved }}</p>
      <DmGroupForm :groups="named" :busy="busy" :add="addGroup" />
      <DmCollection :groups="groups" noun="list" sortable :editing="editing" :error="error" :busy="busy" @edit="edit" @remove="remove" @drop-item="moveList" @drop-group="moveGroup">
        <template #heading="{ group, index }">
          <div v-if="named.length" class="mt-6 mb-2 flex flex-wrap items-center justify-between gap-2">
            <span class="flex min-w-0 items-center gap-2">
              <DmDragHandle v-if="group.name && !editing" kind="group" />
              <h3 class="!my-0 min-w-0 text-lg wrap-anywhere">{{ group.name || 'No group' }}</h3>
            </span>
            <span v-if="group.name" class="flex gap-2">
              <DmMoveButtons v-if="named.length > 1 && !editing" :name="`the ${group.name} group`" :index="index - 1" :count="named.length" @move="moveGroup(group.name, index - 1 + $event)" />
              <UButton v-if="!group.items.length" color="neutral" variant="ghost" icon="i-lucide-trash-2" :aria-label="`Delete the ${group.name} group`" :disabled="busy" @click="removeNow(groupId(group.name))" />
            </span>
          </div>
        </template>
        <template #move="{ item, index, count: size, group }">
          <DmMoveButtons v-if="size > 1 && !editing" :name="item.name" :index="index" :count="size" @move="moveList(item.id, group.name, index + $event)" />
        </template>
        <template #about="{ item }">{{ item.items.length }} {{ item.items.length === 1 ? 'item' : 'items' }}</template>
        <template #form="{ item }">
          <DmListForm :list="item" :groups="named" :error="error" :busy="busy" @save="save" @cancel="edit('')" />
        </template>
      </DmCollection>
    </template>
  </DmPage>
</template>

<script setup lang="ts">
import { groupId, groupLists, placeGroup, placeList, sameGroup, type ListEntry } from '#shared/dm/lists'

// Makes the lists the DM Screen pulls random items from. Rules: shared/dm/lists.ts
definePageMeta({ navigation: false })

const listsHeading = useTemplateRef<HTMLHeadingElement>('listsHeading')
const { items: entries, error, busy, editing, edit, add, save, remove, removeNow, reorder } = useDmCollection<ListEntry>('/api/dm/lists', listsHeading)
/** The lists in no group first, always there so a list can be dragged out of its group. */
const groups = computed(() => groupLists(entries.value ?? []).map(g => ({ name: g.name, items: g.lists })))
const named = computed(() => groups.value.map(g => g.name).filter(Boolean))
const count = computed(() => groups.value.reduce((sum, g) => sum + g.items.length, 0))

/** For screen readers: what the last change did. */
const moved = ref('')

async function addGroup(name: string) {
  const added = await add({ kind: 'group', name })
  if (added) moved.value = `Added the ${name} group`
  return added
}

function moveList(id: string, to: string, index: number) {
  reorder(placeList(entries.value ?? [], id, to, index))
  const group = groups.value.find(g => sameGroup(g.name, to))
  const list = group?.items.find(l => l.id === id)
  if (group && list) moved.value = `${list.name} is now ${index + 1} of ${group.items.length} in ${group.name || 'no group'}`
}

function moveGroup(name: string, index: number) {
  reorder(placeGroup(entries.value ?? [], name, index))
  moved.value = `The ${name} group is now ${index + 1} of ${named.value.length}`
}
</script>
