<template>
  <component :is="tag" ref="root" :data-drag-list="name">
    <slot />
  </component>
</template>

<script setup lang="ts">
import type Sortable from 'sortablejs'

// Lets its children with a `data-drag-id` be dragged by their DmDragHandle, by mouse or touch, also to another list of the same `kind`.
// Dragging can't be done by keyboard, so a page that uses this needs buttons too (WCAG 2.5.7).
const { tag = 'div', name = '', kind, enabled } = defineProps<{ tag?: string, name?: string, kind: string, enabled: boolean }>()
/** Something was dropped at `index` in the list called `to`. The page does the moving. */
const emit = defineEmits<{ drop: [id: string, to: string, index: number] }>()

const root = useTemplateRef<HTMLElement>('root')
let sortable: Sortable | undefined
let gone = false

async function start() {
  const { default: Sortable } = await import('sortablejs')
  if (gone || sortable || !root.value) return
  let next: Node | null = null
  sortable = Sortable.create(root.value, {
    group: kind,
    handle: `[data-drag-handle="${kind}"]`,
    draggable: '>[data-drag-id]',
    disabled: !enabled,
    // The browser's own dragging doesn't work by touch everywhere
    forceFallback: true,
    fallbackTolerance: 4,
    emptyInsertThreshold: 24,
    animation: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 150,
    ghostClass: 'opacity-40',
    onChoose: ({ item }) => { next = item.nextSibling },
    onEnd: ({ item, from, to, oldDraggableIndex, newDraggableIndex }) => {
      // Vue draws the list, so put the element back and let the new order move it
      from.insertBefore(item, next)
      if (newDraggableIndex === undefined || (from === to && oldDraggableIndex === newDraggableIndex)) return
      emit('drop', item.dataset.dragId!, to.dataset.dragList ?? '', newDraggableIndex)
    },
  })
}

watch(() => enabled, (on) => {
  if (sortable) sortable.option('disabled', !on)
  else if (on) start()
})
onMounted(() => { if (enabled) start() })
onBeforeUnmount(() => {
  gone = true
  sortable?.destroy()
})
</script>
