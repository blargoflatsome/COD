<template>
  <p v-if="error && !editing" class="text-error" role="alert">{{ error }}</p>
  <DmDragList kind="group" :enabled="canDrag" @drop="(id, _, index) => emit('dropGroup', id, index)">
    <div v-for="(g, n) in groups" :key="g.name.toLowerCase()" :data-drag-id="g.name || undefined">
      <slot name="heading" :group="g" :index="n" />
      <DmDragList tag="ul" kind="item" :name="g.name" :enabled="canDrag" class="!my-0 grid list-none gap-4 !pl-0" :class="{ 'drop-here': sortable }" @drop="(id, to, index) => emit('dropItem', id, to, index)">
        <li v-for="(x, i) in g.items" :key="x.id" :data-drag-id="x.id" class="!my-0 min-w-0">
          <UCard>
            <slot v-if="editing === x.id" name="form" :item="x" />
            <div v-else class="flex flex-wrap items-center justify-between gap-2">
              <span class="flex min-w-0 items-center gap-2">
                <DmDragHandle v-if="canDrag" kind="item" />
                <span class="min-w-0 wrap-anywhere"><strong>{{ x.name }}</strong> <span class="text-sm text-muted"><slot name="about" :item="x" /></span></span>
              </span>
              <span class="flex flex-wrap gap-2">
                <slot name="move" :item="x" :index="i" :count="g.items.length" :group="g" />
                <UButton color="neutral" variant="outline" label="Edit" :aria-label="`Edit ${x.name}`" @click="emit('edit', x.id)" />
                <UButton color="neutral" variant="ghost" icon="i-lucide-trash-2" :aria-label="`Delete ${x.name}`" :disabled="busy" @click="emit('remove', x)" />
              </span>
            </div>
          </UCard>
        </li>
      </DmDragList>
    </div>
  </DmDragList>
  <UCard v-if="editing === NEW_ITEM" as="section" class="my-6" aria-labelledby="new-heading">
    <h3 id="new-heading" class="!mt-0 !mb-2 text-lg">New {{ noun }}</h3>
    <slot name="form" />
  </UCard>
  <UButton v-else class="my-6" color="secondary" size="lg" icon="i-lucide-plus" :label="`Add ${/^[aeiou]/.test(noun) ? 'an' : 'a'} ${noun}`" @click="emit('edit', NEW_ITEM)" />
</template>

<script setup lang="ts" generic="T extends Saved & { name: string }">
import type { Saved } from '#shared/dm/collection'

interface Group { name: string, items: T[] }

// The things useDmCollection keeps, with Edit and Delete, and a button to add one. Without groups, pass them all as one.
// With `sortable` they and their groups can be dragged, but not while a form is open: it would save over the move.
const { sortable = false, editing } = defineProps<{ groups: Group[], noun: string, editing: string, error: string, busy: boolean, sortable?: boolean }>()
const emit = defineEmits<{ edit: [id: string], remove: [item: T], dropItem: [id: string, group: string, index: number], dropGroup: [name: string, index: number] }>()
defineSlots<{ form: (props: { item?: T }) => unknown, about: (props: { item: T }) => unknown, heading?: (props: { group: Group, index: number }) => unknown, move?: (props: { item: T, index: number, count: number, group: Group }) => unknown }>()
const canDrag = computed(() => sortable && !editing)
</script>

<style scoped>
/* CSS and not an element, so it goes as soon as something is dragged over it */
.drop-here:empty {
  padding: 1rem;
  border: 1px dashed var(--ui-border-accented);
  border-radius: 0.5rem;
  color: var(--ui-text-muted);
}
.drop-here:empty::before {
  content: 'Drag one here';
}
</style>
