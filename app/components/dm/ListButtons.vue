<template>
  <p v-if="error" class="text-error" role="alert">Couldn't load your random lists. {{ error }}</p>
  <section v-if="groups.length" aria-labelledby="lists-heading">
    <h2 id="lists-heading" class="text-lg">Random lists</h2>
    <template v-for="g in groups" :key="g.name">
      <h3 v-if="g.name" class="!mt-4 !mb-2 text-base wrap-anywhere">{{ g.name }}</h3>
      <div class="flex flex-wrap gap-2">
        <UButton v-for="l in g.lists" :key="l.id" color="secondary" size="lg" icon="i-lucide-dices" :label="l.name" class="max-w-full" :ui="{ label: 'whitespace-normal wrap-anywhere text-left' }" @click="pull(l)" />
      </div>
    </template>
    <DmDialog v-model="open" :title="list?.name ?? ''">
      <p class="!my-0 text-xl text-highlighted wrap-anywhere" role="status">{{ item }}</p>
      <template v-if="others.length" #actions>
        <UButton color="neutral" variant="outline" size="lg" icon="i-lucide-dices" label="Next" @click="next" />
      </template>
    </DmDialog>
  </section>
</template>

<script setup lang="ts">
import { groupLists, type ListEntry, type RandomList } from '#shared/dm/lists'
import { pick } from '#shared/dm/random'

// A button for each random list, grouped and ordered as on the Random lists page: tap it to pull an item
const lists = ref<ListEntry[]>([])
const groups = computed(() => groupLists(lists.value).filter(g => g.lists.length))
const error = ref('')
const open = ref(false)
const list = ref<RandomList>()
const item = ref('')
/** What Next can pull: anything but the item showing, so a tap always changes it. */
const others = computed(() => list.value?.items.filter(i => i !== item.value) ?? [])

onMounted(async () => {
  try { lists.value = await $fetch<ListEntry[]>('/api/dm/lists') }
  catch (e) { error.value = errorText(e) }
})

function pull(l: RandomList) {
  list.value = l
  item.value = pick(l.items) ?? ''
  open.value = true
}

function next() {
  item.value = pick(others.value) ?? item.value
}
</script>
