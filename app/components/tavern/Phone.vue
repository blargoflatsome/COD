<template>
  <div class="phone">
    <TavernPanel tag="section" :aria-label="label" class="top">
      <slot name="top" />
    </TavernPanel>

    <div class="notice" aria-live="polite">
      <TavernPanel v-if="notice" :key="notice.key" kind="parchment" class="notice-card">
        <slot name="notice" :notice="notice" />
        <div class="mt-3 flex flex-wrap items-center gap-3">
          <slot name="answer" :notice="notice" />
          <TavernButton v-if="queue.length > 1" class="ml-auto" color="neutral" variant="outline" :label="`Next (${queue.length - 1} more)`" @click="nextNotice" />
        </div>
      </TavernPanel>
    </div>

    <UTabs v-model="tab" :items="tabs" color="secondary" class="tabs" :class="{ many: tabs.length > 3 }" :ui="TABS_UI">
      <template #leading="{ item }">
        <TavernPixelIcon :name="item.art" />
      </template>
      <template #content="{ item }">
        <slot :name="item.value" />
      </template>
    </UTabs>

    <!-- The phone's windows -->
    <slot />
  </div>
</template>

<script setup lang="ts" generic="N extends { key: string }, T extends string">
import type TavernPixelIcon from './PixelIcon.vue'

// A phone mid-game, sized to fit the screen (tavern.css .tavern-phone): what matters most stays at the
// top, anything needing an answer sits under that on every tab, and the tabs are by the thumb.
// Each tab fills the slot named after its value.
const props = defineProps<{
  /** Names the panel at the top for screen readers. */
  label: string
  /** Everything waiting for an answer, shown one card at a time so it always fits the screen. */
  notices: N[]
  tabs: { label: string, value: T, art: InstanceType<typeof TavernPixelIcon>['$props']['name'] }[]
}>()
const tab = defineModel<T>({ required: true })
defineSlots<{
  default?: () => unknown
  top: () => unknown
  notice: (p: { notice: N }) => unknown
  answer: (p: { notice: N }) => unknown
} & Record<T, () => unknown>>()

const TABS_UI = {
  root: 'flex-col-reverse gap-0',
  list: 'tab-list w-full rounded-none',
  indicator: 'transition-none',
  trigger: 'min-h-11 justify-center transition-none data-[state=active]:text-inverted',
  content: 'tab-content',
}

// Newcomers join the back: swapping the card under a thumb could make someone accept a round by mistake
const queue = ref<string[]>([])
watch(() => props.notices, (now) => {
  const keys = now.map(n => n.key)
  queue.value = [...queue.value.filter(k => keys.includes(k)), ...keys.filter(k => !queue.value.includes(k))]
}, { immediate: true })
const notice = computed(() => props.notices.find(n => n.key === queue.value[0]))
function nextNotice() {
  queue.value = [...queue.value.slice(1), queue.value[0]!]
}
</script>

<style scoped>
.phone {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}
.top {
  display: grid;
  flex-shrink: 0;
  gap: 0.375rem;
  padding: 0.75rem;
}
/* The line at the very top: a name, and the number that matters */
:slotted(.name),
:slotted(.score) {
  margin: 0;
  font-family: var(--font-tavern);
  color: var(--ui-text-highlighted);
  line-height: 1.2;
}
:slotted(.name) { font-size: 1.25rem; overflow-wrap: anywhere; }
:slotted(.score) { font-size: 1.375rem; }
.notice { flex-shrink: 0; }
.notice-card {
  max-height: 50dvh;
  margin: 0.75rem 4px 0;
  padding: 0.75rem;
  overflow-y: auto;
}
.tabs {
  flex: 1;
  min-height: 0;
}
.tabs :deep(.tab-list) {
  flex-shrink: 0;
  border-top: 4px solid var(--tavern-edge);
}
.tabs :deep(.tab-list .icon) {
  width: 1.5rem;
  height: 1.5rem;
}
/* Four won't fit beside their icons on a phone, so the words go underneath */
@media (max-width: 30rem) {
  .many :deep([role='tab']) {
    flex-direction: column;
    gap: 0;
    padding: 0.25rem;
  }
}
.tabs :deep(.tab-content) {
  flex: 1;
  min-height: 0;
  padding: 1rem 0.75rem;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.tabs :deep(.tab-content:focus-visible) {
  outline: 3px solid var(--ui-text-highlighted);
  outline-offset: -3px;
}
/* A phone on its side is too short for that: the page scrolls, with notices and tabs still in reach */
@media (max-height: 30rem) {
  .notice {
    position: sticky;
    top: 0;
    z-index: 1;
  }
  .tabs :deep(.tab-list) {
    position: fixed;
    inset: auto 0 0;
    z-index: 1;
  }
  .tabs :deep(.tab-content) { padding-bottom: 5rem; }
}
</style>
