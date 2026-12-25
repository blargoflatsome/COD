<template>
  <p v-if="error" class="text-error" role="alert">Couldn't load your random lists. {{ error }}</p>
  <section v-if="lists.length" aria-labelledby="lists-heading">
    <h2 id="lists-heading" class="text-lg">Random lists</h2>
    <div class="flex flex-wrap gap-2">
      <UButton v-for="l in lists" :key="l.id" color="secondary" size="lg" icon="i-lucide-dices" :label="l.name" class="max-w-full" :ui="{ label: 'whitespace-normal wrap-anywhere text-left' }" @click="pull(l)" />
    </div>
    <DmDialog v-model="open" :title="pulled.name">
      <p class="!my-0 text-xl text-highlighted wrap-anywhere">{{ pulled.item }}</p>
    </DmDialog>
  </section>
</template>

<script setup lang="ts">
import type { RandomList } from '#shared/dm/lists'
import { pick } from '#shared/dm/random'

// A button for each random list: tap it to pull an item
const lists = ref<RandomList[]>([])
const error = ref('')
const open = ref(false)
const pulled = ref({ name: '', item: '' })

onMounted(async () => {
  try { lists.value = await $fetch<RandomList[]>('/api/dm/lists') }
  catch (e) { error.value = errorText(e) }
})

function pull({ name, items }: RandomList) {
  pulled.value = { name, item: pick(items) ?? '' }
  open.value = true
}
</script>
