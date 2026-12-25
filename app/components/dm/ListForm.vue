<template>
  <form class="space-y-3" novalidate @submit.prevent="save">
    <UFormField label="Name">
      <UInput v-model="form.name" :maxlength="LIST_NAME_MAX" autocomplete="off" class="w-full" />
    </UFormField>
    <UFormField label="Group" help="Optional.">
      <USelect v-model="picked" :items="choices" :content="content" class="w-full" />
    </UFormField>
    <UFormField v-if="picked === NEW" label="New group name" :error="groupError || undefined">
      <UInput ref="newGroupInput" v-model="newGroup" :maxlength="LIST_NAME_MAX" autocomplete="off" class="w-full" />
    </UFormField>
    <UFormField label="Items" help="One per line.">
      <UTextarea v-model="form.items" :maxlength="LIST_TEXT_MAX" :rows="8" class="w-full" />
    </UFormField>
    <p v-if="error" class="!my-0 text-error" role="alert">{{ error }}</p>
    <div class="flex flex-wrap gap-2">
      <UButton type="submit" color="secondary" label="Save list" :disabled="busy" />
      <UButton color="neutral" variant="ghost" label="Cancel" @click="emit('cancel')" />
    </div>
  </form>
</template>

<script setup lang="ts">
import { groupId, LIST_NAME_MAX, LIST_TEXT_MAX, type RandomList } from '#shared/dm/lists'

// A new random list, or changes to one
const props = defineProps<{ list?: RandomList, groups: string[], error: string, busy: boolean }>()
const emit = defineEmits<{ save: [input: object], cancel: [] }>()
const form = reactive({ name: props.list?.name ?? '', items: props.list?.items.join('\n') ?? '' })

// Group ids start with "group:", so these can't be one
const NONE = 'none'
const NEW = 'new'
const picked = ref(props.list?.group ? groupId(props.list.group) : NONE)
const choices = computed(() => [
  { label: 'No group', value: NONE },
  ...props.groups.map(name => ({ label: name, value: groupId(name) })),
  { label: 'Add a new group…', value: NEW, icon: 'i-lucide-plus' },
])
const newGroup = ref('')
const newGroupInput = useTemplateRef<{ inputRef: HTMLInputElement | null }>('newGroupInput')
const groupError = ref('')
watch([picked, newGroup], () => { groupError.value = '' })

/** Closing the dropdown puts the focus back on it, unless there's a name to type. */
const content = {
  onCloseAutoFocus: (event: Event) => {
    if (picked.value !== NEW) return
    event.preventDefault()
    newGroupInput.value?.inputRef?.focus()
  },
}

function save() {
  if (picked.value === NEW && !newGroup.value.trim()) {
    groupError.value = 'Give the group a name.'
    newGroupInput.value?.inputRef?.focus()
    return
  }
  const group = picked.value === NEW ? newGroup.value : props.groups.find(g => groupId(g) === picked.value)
  emit('save', { rev: props.list?.rev, ...form, group })
}
</script>
