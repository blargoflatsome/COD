<template>
  <div class="space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h4 class="!my-0 min-w-0 text-base wrap-anywhere">{{ person.name }}</h4>
      <UBadge v-if="!away" color="neutral" :variant="hope.text ? 'solid' : 'outline'" :label="!hope.text ? 'Waiting' : typed ? 'Typed by you' : 'Sent'" />
    </div>
    <UCheckbox :model-value="!away" label="On this trip" :aria-label="`${person.name} is on this trip`" @update:model-value="emit('away', $event !== true)" />
    <UFormField v-if="!away" :label="`What ${person.name} hopes for`">
      <UTextarea v-model="draft" :maxlength="HOPE_MAX" :rows="2" autoresize class="w-full" @change="save" />
    </UFormField>
    <div v-if="hope.clash && !away" class="rounded-md border border-warning p-3">
      <p class="!mt-0 text-sm text-muted">They've since sent:</p>
      <p class="wrap-anywhere whitespace-pre-line">{{ hope.clash.text || 'Nothing. They cleared it.' }}</p>
      <div class="flex flex-wrap gap-2">
        <UButton color="secondary" label="Use theirs" :aria-label="`Use what ${person.name} sent`" @click="act({ type: 'useSent', person: person.id })" />
        <UButton color="neutral" variant="outline" label="Keep mine" :aria-label="`Keep what you typed for ${person.name}`" @click="keepMine(hope.clash.at)" />
      </div>
    </div>
    <div class="flex flex-wrap gap-2">
      <UButton color="neutral" variant="outline" size="sm" icon="i-lucide-copy" label="Copy link" :aria-label="`Copy link for ${person.name}`" @click="copy(link())" />
      <UButton color="neutral" variant="outline" size="sm" icon="i-lucide-share-2" label="Share" :aria-label="`Share link for ${person.name}`" @click="share(link(), 'Your travel page')" />
      <UButton color="neutral" variant="ghost" size="sm" label="New link" :aria-label="`New link for ${person.name}`" @click="emit('newLink')" />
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
