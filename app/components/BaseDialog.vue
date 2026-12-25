<template>
  <dialog
    ref="el"
    class="base-dialog"
    :aria-labelledby="headingId"
    closedby="any"
    @close="open = false"
  >
    <h1 :id="headingId" class="!m-0 wrap-anywhere" :tabindex="focusTitle ? -1 : undefined" :autofocus="focusTitle">{{ title }}</h1>
    <div class="mt-3 space-y-4">
      <slot />
    </div>
    <div class="mt-5 flex flex-wrap justify-end gap-2">
      <slot name="actions" />
    </div>
  </dialog>
</template>

<script setup lang="ts">
// A native modal <dialog> (coding rules: windows use <dialog> with showModal()). The browser
// handles focus, Esc, the back gesture and returning focus to the button that opened it.
// TavernDialog and DmDialog give it their looks and buttons.
defineProps<{
  title: string
  /** Start at the title, not the first button: for something to read, which can be longer than the screen. */
  focusTitle?: boolean
}>()
const open = defineModel<boolean>({ default: false })
const el = useTemplateRef<HTMLDialogElement>('el')
const headingId = useId()

watch(open, (v) => {
  const d = el.value
  if (!d) return
  if (v && !d.open) d.showModal()
  else if (!v && d.open) d.close()
}, { flush: 'post' })
</script>

<style scoped>
.base-dialog {
  max-height: calc(100dvh - 2rem);
  margin: auto;
  padding: 1.25rem;
  color: var(--ui-text);
}
/* Stops scrolling in the dialog moving the page behind it */
.base-dialog:modal {
  overscroll-behavior: contain;
}
.base-dialog::backdrop {
  background: var(--color-black);
  opacity: 0.75;
  overflow: hidden;
  overscroll-behavior: contain;
}
</style>
