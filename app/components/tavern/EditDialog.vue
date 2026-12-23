<template>
  <TavernDialog v-model="open" :title="title" :waiting="waiting">
    <form :id="formId" novalidate class="space-y-4" @submit.prevent="save">
      <div class="grid grid-cols-2 gap-3">
        <UFormField v-for="f in fields" :key="f.key" :label="f.label" :error="errors[f.key]">
          <UInput
            :id="`${formId}-${f.key}`"
            v-model.number="values[f.key]"
            type="number"
            inputmode="numeric"
            :min="f.min"
            :max="f.max"
            class="w-full"
          />
        </UFormField>
      </div>
      <slot />
    </form>
    <template #actions>
      <TavernButton type="submit" :form="formId" color="secondary" label="Save" />
    </template>
  </TavernDialog>
</template>

<script setup lang="ts">
// The DM corrects a character's numbers mid-game. The slot holds anything a game adds.
const props = defineProps<{
  title: string
  fields: { key: string, label: string, min: number, max: number }[]
  /** The numbers as they are now, by field key. */
  start: Record<string, number>
  waiting?: boolean
}>()
const emit = defineEmits<{ save: [values: Record<string, number>] }>()
const open = defineModel<boolean>({ required: true })

const formId = useId()
const values = ref<Record<string, number | string>>({})
const errors = ref<Record<string, string>>({})

watch(open, (v) => {
  if (!v) return
  values.value = Object.fromEntries(props.fields.map(f => [f.key, props.start[f.key] ?? f.min]))
  errors.value = {}
})

function save() {
  const found: Record<string, string> = {}
  for (const f of props.fields) {
    const v = values.value[f.key]
    if (typeof v !== 'number' || !Number.isInteger(v) || v < f.min || v > f.max) found[f.key] = `A whole number from ${f.min} to ${f.max}.`
  }
  errors.value = found
  const bad = props.fields.find(f => found[f.key])
  if (bad) {
    document.getElementById(`${formId}-${bad.key}`)?.focus()
    return
  }
  emit('save', values.value as Record<string, number>)
  open.value = false
}
</script>
