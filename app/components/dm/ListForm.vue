<template>
  <form class="space-y-3" novalidate @submit.prevent="emit('save', { rev: list?.rev, ...form })">
    <UFormField label="Name">
      <UInput v-model="form.name" :maxlength="LIST_NAME_MAX" autocomplete="off" class="w-full" />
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
import { LIST_NAME_MAX, LIST_TEXT_MAX, type RandomList } from '#shared/dm/lists'

// A new random list, or changes to one
const props = defineProps<{ list?: RandomList, error: string, busy: boolean }>()
const emit = defineEmits<{ save: [input: object], cancel: [] }>()
const form = reactive({ name: props.list?.name ?? '', items: props.list?.items.join('\n') ?? '' })
</script>
