<template>
  <div class="p-3">
    <p v-if="error && !view" class="!mt-0 text-error" role="alert">Couldn't load the drug tracker. {{ error }}</p>
    <div v-if="view" class="mb-4">
      <h3 class="!mt-0 !mb-2 text-lg">Pass time for everyone</h3>
      <DmDrugTime :view="view" :is-waiting="isWaiting" @act="run" />
      <p class="!mt-2 !mb-0 min-h-6 text-sm wrap-anywhere" role="status">{{ view.last ? `${view.last}.` : '' }}</p>
      <p v-if="saves" class="!my-0"><NuxtLink to="/dm/drugs" class="inline-block py-1" @click="rememberDmCampaign('drugs', group.slug)">{{ saves }} {{ saves === 1 ? 'save' : 'saves' }} to call for in the Drug tracker</NuxtLink></p>
    </div>
    <ul class="!my-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-3 !pl-0">
      <li v-for="c in group.characters" :key="c.character.id" class="@container !my-0 min-w-0 rounded-md border border-default p-3">
        <DmPlayerStats :saved="c" :group="group.characters" />
        <DmTakeDrug v-if="view" :person="c.character" :state="view.state" @take="run({ type: 'dose', person: c.character.id, drug: $event })" />
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { NO_CAMPAIGN, type SavedCharacter } from '#shared/characters/roster'
import { checksFor, type DrugAction } from '#shared/dm/drugs'
import type { TrackerView } from '#shared/dm/drugStore'

// One campaign's characters, with the basics of its drug tracker. Characters in no campaign have no tracker.
const props = defineProps<{ group: { slug: string, characters: SavedCharacter[] } }>()
const { say } = useScheduleActions()
const slugs = computed(() => props.group.slug === NO_CAMPAIGN ? [] : [{ value: props.group.slug }])
const { view, error, act, isWaiting } = useDmTracker<TrackerView, DrugAction>('drugs', slugs, { remember: false })
const saves = computed(() => view.value ? checksFor(view.value.state, [...view.value.party, ...view.value.state.npcs]).length : 0)

/** Does it. A problem pops up, since the button can be a long way down the page. */
async function run(action: DrugAction) {
  if (!await act(action) && error.value) say(error.value, 'error')
}
</script>
