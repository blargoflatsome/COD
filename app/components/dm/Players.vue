<template>
  <p v-if="error" class="text-error" role="alert">Couldn't load your characters. {{ error }}</p>
  <section v-if="groups.length" class="my-6" aria-labelledby="players-heading">
    <h2 id="players-heading" class="text-lg">Player characters</h2>
    <div class="space-y-3">
      <details v-for="g in groups" :key="g.slug" class="rounded-md border border-default bg-black">
        <summary class="min-h-11 cursor-pointer px-4 py-2 wrap-anywhere"><strong>{{ g.name }}</strong> <span class="text-sm text-muted">{{ g.characters.length }} {{ g.characters.length === 1 ? 'character' : 'characters' }}</span></summary>
        <ul class="!my-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-3 !p-3">
          <li v-for="c in g.characters" :key="c.character.id" class="@container !my-0 min-w-0 rounded-md border border-default p-3">
            <DmPlayerStats :saved="c" :group="g.characters" />
          </li>
        </ul>
      </details>
    </div>
  </section>
</template>

<script setup lang="ts">
import { groupByCampaign, type SavedCharacter } from '#shared/characters/roster'

// Every player character's key numbers, folded away by campaign
const props = defineProps<{ campaigns: { label: string, value: string }[] }>()
const characters = ref<SavedCharacter[]>([])
const error = ref('')
const groups = computed(() => groupByCampaign(characters.value, props.campaigns))

onMounted(async () => {
  try { characters.value = await $fetch<SavedCharacter[]>('/api/tavern/characters') }
  catch (e) { error.value = errorText(e) }
})
</script>

<style scoped>
summary:focus-visible {
  outline: 2px solid var(--ui-text-highlighted);
  outline-offset: 3px;
}
</style>
