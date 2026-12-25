<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h4 class="!my-0 min-w-0 flex-1 basis-32 text-base wrap-anywhere">{{ person.name }}</h4>
      <UBadge v-if="!away" color="neutral" :variant="hope.text ? 'subtle' : 'outline'" :label="!hope.text ? 'Waiting' : typed ? 'Typed by you' : 'Sent'" />
      <UDropdownMenu :items="linkItems">
        <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-link" trailing-icon="i-lucide-chevron-down" label="Link" :aria-label="`Link for ${person.name}`" />
      </UDropdownMenu>
    </div>
    <UCheckbox :model-value="!away" label="On this trip" :aria-label="`${person.name} is on this trip`" @update:model-value="emit('away', $event !== true)" />
    <UFormField v-if="!away" :label="`What ${person.name} hopes for`" :ui="{ label: 'sr-only' }">
      <UTextarea v-model="draft" :maxlength="HOPE_MAX" :rows="2" autoresize placeholder="Nothing yet" class="w-full" @change="save" />
    </UFormField>
    <div v-if="hope.clash && !away" class="flex flex-col gap-3 rounded-md border border-warning p-4">
      <p class="my-0 text-sm text-muted">They've since sent:</p>
      <p class="my-0 wrap-anywhere whitespace-pre-line">{{ hope.clash.text || 'Nothing. They cleared it.' }}</p>
      <div class="flex flex-wrap gap-3">
        <UButton color="secondary" label="Use theirs" :aria-label="`Use what ${person.name} sent`" @click="act({ type: 'useSent', person: person.id })" />
        <UButton color="neutral" variant="subtle" label="Keep mine" :aria-label="`Keep what you typed for ${person.name}`" @click="keepMine(hope.clash.at)" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { HOPE_MAX } from '#shared/dm/roadChecks'
import { hopeOf, type Traveler, type TravelAction } from '#shared/dm/travel'
import type { TravelView } from '#shared/dm/travelStore'

// One player's hope and their private link
const props = defineProps<{ person: Traveler, view: TravelView, act: (action: TravelAction) => Promise<boolean> }>()
const emit = defineEmits<{ newLink: [], away: [away: boolean] }>()
const { copy, share } = useScheduleActions()

const away = computed(() => props.view.state.plan.away.includes(props.person.id))
const typed = computed(() => !!props.view.state.hopes[props.person.id])
const hope = computed(() => hopeOf(props.view.state, props.view.sent, props.person.id))
const link = () => `${location.origin}/travel/${props.view.tokens[props.person.id]}`
const linkItems = [
  { label: 'Copy link', icon: 'i-lucide-copy', onSelect: () => copy(link()) },
  { label: 'Share', icon: 'i-lucide-share-2', onSelect: () => share(link(), 'Your travel page') },
  { label: 'New link', icon: 'i-lucide-refresh-cw', onSelect: () => emit('newLink') },
]

const draft = ref(hope.value.text)
/** The player's version the box was filled from, so a newer one arriving mid-sentence shows as a clash. */
let seen = props.view.sent[props.person.id]?.at ?? null
watch(() => [hope.value.text, props.view.sent[props.person.id]?.at] as const, ([text], [old]) => {
  if (draft.value !== old && draft.value !== text) return
  draft.value = text
  if (!hope.value.clash) seen = props.view.sent[props.person.id]?.at ?? null
})
const save = () => props.act({ type: 'hope', person: props.person.id, text: draft.value, seen })
function keepMine(at: string) {
  seen = at
  save()
}
</script>
