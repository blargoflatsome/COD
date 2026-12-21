<template>
  <dialog
    ref="el"
    class="tavern-dialog"
    :aria-labelledby="headingId"
    closedby="any"
    @close="open = false"
  >
    <h1 :id="headingId" class="!m-0 !text-xl !font-bold !normal-case text-white">{{ title }}</h1>
    <div class="mt-3 space-y-4">
      <slot />
    </div>
    <div class="mt-5 flex flex-wrap justify-end gap-2">
      <slot name="actions" />
      <UButton color="neutral" variant="ghost" label="Cancel" @click="open = false" />
    </div>
  </dialog>
</template>

<script setup lang="ts">
// A native modal <dialog> (coding rules: windows use <dialog> with showModal()). The browser
// handles focus, Esc, the back gesture and returning focus to the button that opened it.
defineProps<{ title: string }>()
const open = defineModel<boolean>({ default: false })
const el = useTemplateRef<HTMLDialogElement>('el')
const headingId = useId()

watch(open, (v) => {
  const d = el.value
  if (!d) return
  if (v && !d.open) d.showModal()
  else if (!v && d.open) d.close()
})
</script>

<style scoped>
.tavern-dialog {
  width: min(32rem, calc(100vw - 2rem));
  max-height: calc(100dvh - 2rem);
  margin: auto;
  padding: 1.25rem;
  border-radius: 0.75rem;
  border: 1px solid var(--ui-border-accented);
  background: var(--color-gray-darkest);
  color: var(--ui-text);
}
/* Stops scrolling in the dialog moving the page behind it */
.tavern-dialog:modal {
  overscroll-behavior: contain;
}
.tavern-dialog::backdrop {
  background: var(--color-black);
  opacity: 0.75;
  overflow: hidden;
  overscroll-behavior: contain;
}
</style>
