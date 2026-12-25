<template>
  <p v-if="error && !editing" class="text-error" role="alert">{{ error }}</p>
  <ul class="!my-0 grid list-none gap-4 !pl-0">
    <li v-for="x in items" :key="x.id" class="!my-0">
      <UCard>
        <slot v-if="editing === x.id" name="form" :item="x" />
        <div v-else class="flex flex-wrap items-center justify-between gap-2">
          <span class="min-w-0 wrap-anywhere"><strong>{{ x.name }}</strong> <span class="text-sm text-muted"><slot name="about" :item="x" /></span></span>
          <span class="flex gap-2">
            <UButton color="neutral" variant="outline" label="Edit" :aria-label="`Edit ${x.name}`" @click="emit('edit', x.id)" />
            <UButton color="neutral" variant="ghost" icon="i-lucide-trash-2" :aria-label="`Delete ${x.name}`" :disabled="busy" @click="emit('remove', x)" />
          </span>
        </div>
      </UCard>
    </li>
  </ul>
  <UCard v-if="editing === NEW_ITEM" as="section" class="my-6" aria-labelledby="new-heading">
    <h3 id="new-heading" class="!mt-0 !mb-2 text-lg">New {{ noun }}</h3>
    <slot name="form" />
  </UCard>
  <UButton v-else class="my-6" color="secondary" size="lg" icon="i-lucide-plus" :label="`Add a ${noun}`" @click="emit('edit', NEW_ITEM)" />
</template>

<script setup lang="ts" generic="T extends Saved & { name: string }">
import type { Saved } from '#shared/dm/collection'

// The things useDmCollection keeps, with Edit and Delete, and a button to add one
defineProps<{ items: T[], noun: string, editing: string, error: string, busy: boolean }>()
const emit = defineEmits<{ edit: [id: string], remove: [item: T] }>()
defineSlots<{ form: (props: { item?: T }) => unknown, about: (props: { item: T }) => unknown }>()
</script>
