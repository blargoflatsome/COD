<template>
  <form class="my-4" novalidate @submit.prevent="save">
    <UFormField label="New group" :error="error || undefined">
      <div class="flex gap-2">
        <UInput ref="input" v-model="name" :maxlength="LIST_NAME_MAX" autocomplete="off" class="min-w-0 max-w-sm flex-1" />
        <UButton type="submit" color="secondary" icon="i-lucide-plus" label="Add group" :disabled="busy" />
      </div>
    </UFormField>
  </form>
</template>

<script setup lang="ts">
import { LIST_NAME_MAX, sameGroup } from '#shared/dm/lists'

// Adds a group for the random lists. The focus stays here, so several can be added in a row.
const { groups, add } = defineProps<{ groups: string[], busy: boolean, add: (name: string) => Promise<boolean | undefined> }>()
const input = useTemplateRef<{ inputRef: HTMLInputElement | null }>('input')
const name = ref('')
const error = ref('')
watch(name, () => { error.value = '' })

async function save() {
  const typed = name.value.trim()
  const known = groups.find(g => sameGroup(g, typed))
  if (!typed) error.value = 'Give the group a name.'
  else if (known) error.value = `You already have a group called ${known}.`
  else if (await add(typed)) name.value = ''
  input.value?.inputRef?.focus()
}
</script>
