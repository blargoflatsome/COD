<template>
  <DmPage title="Drug tracker">
    <UFormField label="Campaign" class="max-w-sm">
      <USelect v-model="campaign" :items="campaignItems" class="w-full" />
    </UFormField>

    <p v-if="!view" class="text-muted" role="status">{{ error || 'Loading…' }}</p>
    <template v-else>
      <div class="my-4 flex min-h-11 flex-wrap items-center gap-3">
        <p class="!my-0 min-w-0 wrap-anywhere" role="status">{{ view.last ? `${view.last}.` : '' }}</p>
        <TavernButton v-if="view.last" color="neutral" variant="outline" size="sm" icon="i-lucide-undo-2" label="Undo" @click="act({ type: 'undo' })" />
      </div>
      <p v-if="error && !(errorInForm && editing)" class="text-error" role="alert">{{ error }}</p>

      <TavernPanel tag="section" class="my-6" :kind="checks.length ? 'parchment' : 'wood'" aria-labelledby="checks-heading">
        <h2 id="checks-heading" ref="checksHeading" tabindex="-1" class="!mt-0 !mb-2 text-lg">Call for ({{ checks.length }})</h2>
        <p v-if="view.state.rest" class="!mt-0">Long rest: {{ view.state.rest === 'saves' ? 'addiction saves first, then everyone sleeps' : 'these came up overnight' }}. {{ stuck ? 'Whoever still had a save has left, so tap Finish long rest.' : 'It finishes when every save is answered.' }}</p>
        <p v-if="!checks.length" class="!my-0 text-muted">No saves to make.</p>
        <ul v-else class="!my-0 grid list-none gap-5 !pl-0">
          <li v-for="c in checks" :key="c.id" class="!my-0 flex flex-wrap items-center gap-3">
            <div class="min-w-0 flex-1 basis-56 wrap-anywhere">
              <strong>{{ nameOf(c.person) }}: {{ c.save }} save, DC {{ c.dc }}</strong>
              <span class="block text-sm">{{ CHECK_NAMES[c.kind] }}, {{ drugName(c.drug) }}</span>
              <span class="block text-sm text-muted">Pass: {{ CHECK_RESULTS[c.kind].pass }}. Fail: {{ CHECK_RESULTS[c.kind].fail }}.</span>
              <span v-if="!view.state.rest && (c.kind === 'withdrawal' || c.kind === 'comedown')" class="block text-sm text-muted">Another dose avoids this.</span>
            </div>
            <div class="flex gap-2">
              <TavernButton v-for="passed in [true, false]" :key="String(passed)" :color="passed ? 'secondary' : 'neutral'" size="lg" :label="passed ? 'Pass' : 'Fail'" :aria-label="`${passed ? 'Pass' : 'Fail'}: ${nameOf(c.person)}, ${CHECK_NAMES[c.kind]}, ${drugName(c.drug)}`" @click="answer(c.id, passed)" />
            </div>
          </li>
        </ul>
      </TavernPanel>

      <TavernPanel tag="section" class="my-6" aria-labelledby="time-heading">
        <h2 id="time-heading" class="!mt-0 !mb-2 text-lg">Pass time for everyone</h2>
        <div class="flex flex-wrap gap-2">
          <TavernButton v-for="s in STEPS" :key="s.label" color="neutral" variant="outline" size="lg" :label="s.label" :disabled="!!view.state.rest" @click="act({ type: 'time', seconds: s.seconds })" />
          <TavernButton color="secondary" size="lg" icon="i-lucide-moon" :label="stuck ? 'Finish long rest' : 'Long rest'" :disabled="!!view.state.rest && !stuck" @click="rest" />
        </div>
      </TavernPanel>

      <p v-if="!view.party.length">No characters in this campaign yet. Add them on the <NuxtLink to="/tavern/dm/characters">Characters page</NuxtLink>.</p>
      <div class="grid items-start gap-6 md:grid-cols-2">
        <DmDrugPerson v-for="p in people" :key="p.id" :person="p" :npc="view.state.npcs.some(n => n.id === p.id)" :state="view.state" @act="act" @remove="removeNpc(p)" />
      </div>

      <TavernPanel tag="section" class="my-6" aria-labelledby="npc-heading">
        <h2 id="npc-heading" class="!mt-0 !mb-2 text-lg">Add an NPC</h2>
        <form class="flex flex-wrap items-end gap-2" novalidate @submit.prevent="addNpc">
          <UFormField label="Name" class="min-w-0 flex-1 basis-48">
            <UInput v-model="npcName" :maxlength="NAME_MAX" autocomplete="off" class="w-full" />
          </UFormField>
          <TavernButton type="submit" color="neutral" variant="outline" icon="i-lucide-user-plus" label="Add NPC" />
        </form>
      </TavernPanel>

      <TavernPanel tag="section" class="my-6" aria-labelledby="drugs-heading">
        <h2 id="drugs-heading" class="!mt-0 !mb-2 text-lg">Your own drugs</h2>
        <p class="!mt-0 text-sm text-muted">For drugs that aren't on the site's Drugs page. Players can't see these.</p>
        <ul v-if="view.state.drugs.length" class="!my-0 mb-4 list-none divide-y divide-default !pl-0">
          <li v-for="d in view.state.drugs" :key="d.id" class="!my-0 py-3">
            <DmDrugForm v-if="editing === d.id" :drug="d" :error="formError" @save="saveDrug" @cancel="edit('')" />
            <div v-else class="flex flex-wrap items-center justify-between gap-2">
              <span class="min-w-0 wrap-anywhere">{{ d.name }}</span>
              <span class="flex gap-2">
                <TavernButton color="neutral" variant="outline" size="sm" label="Edit" :aria-label="`Edit ${d.name}`" @click="edit(d.id)" />
                <TavernButton color="neutral" variant="ghost" size="sm" icon="i-lucide-trash-2" :aria-label="`Remove ${d.name}`" @click="removeDrug(d)" />
              </span>
            </div>
          </li>
        </ul>
        <DmDrugForm v-if="editing === NEW" :error="formError" @save="saveDrug" @cancel="edit('')" />
        <TavernButton v-else color="neutral" variant="outline" icon="i-lucide-plus" label="Add a drug" @click="edit(NEW)" />
      </TavernPanel>
    </template>
  </DmPage>
</template>

<script setup lang="ts">
import { CHECK_NAMES, CHECK_RESULTS, checksFor, drugsIn, HOUR, MINUTE, NAME_MAX, ROUND, type Drug, type DrugAction, type DrugInput, type Person } from '#shared/dm/drugs'
import type { TrackerView } from '#shared/dm/drugStore'

// Who took what, what's wearing off and which saves to call for. Rules: shared/dm/drugs.ts
definePageMeta({ navigation: false, layout: 'tavern' })

const NEW = 'new'
const STEPS = [
  { label: '+1 round', seconds: ROUND },
  { label: '+1 min', seconds: MINUTE },
  { label: '+10 min', seconds: 10 * MINUTE },
  { label: '+1 hour', seconds: HOUR },
]

const { loggedIn } = useUserSession()
const { data: campaigns } = await useAsyncData('campaigns', () => queryCollection('campaigns').order('order', 'ASC').all())
const campaignItems = computed(() => (campaigns.value ?? []).map(c => ({ label: c.name, value: c.slug })))

const campaign = ref('')
const view = ref<TrackerView | null>(null)
const error = ref('')
/** The error is about the drug form, so it shows there. */
const errorInForm = ref(false)
const formError = computed(() => errorInForm.value ? error.value : '')
const npcName = ref('')
/** The id of the drug being edited, or NEW. */
const editing = ref('')
const checksHeading = useTemplateRef<HTMLHeadingElement>('checksHeading')

const people = computed(() => view.value ? [...view.value.party, ...view.value.state.npcs] : [])
const checks = computed(() => view.value ? checksFor(view.value.state, people.value) : [])
/** A long rest with nobody left to roll: the last one who had to has left the campaign. */
const stuck = computed(() => !!view.value?.state.rest && !checks.value.length)
const nameOf = (id: string) => people.value.find(p => p.id === id)?.name ?? ''
const drugName = (id: string) => (view.value ? drugsIn(view.value.state) : []).find(d => d.id === id)?.name ?? ''

onMounted(() => {
  const last = local.get('dm_drugs_campaign', '')
  campaign.value = campaignItems.value.find(c => c.value === last)?.value ?? campaignItems.value[0]?.value ?? ''
})
watch(campaign, async (slug) => {
  view.value = null
  editing.value = ''
  error.value = ''
  local.set('dm_drugs_campaign', slug)
  await load(slug)
})

// The drug being edited can go: Undo, or another device
watch(view, (v) => {
  if (v && editing.value !== NEW && !v.state.drugs.some(d => d.id === editing.value)) editing.value = ''
})

async function load(slug: string) {
  if (!loggedIn.value) return
  try {
    const loaded = await $fetch<TrackerView>(`/api/dm/drugs/${slug}`)
    if (slug === campaign.value) view.value = loaded
  }
  catch (e) { if (slug === campaign.value) error.value = errorText(e) }
}

// Taps wait their turn, so tapping "+1 round" three times quickly counts three times
let queue: Promise<unknown> = Promise.resolve()
let waiting = 0
/** Does one thing on the server, which answers with the whole tracker. True if it worked. */
function act(action: DrugAction | { type: 'undo' }): Promise<boolean> {
  const slug = campaign.value
  waiting++
  const turn = queue.then(async () => {
    if (slug !== campaign.value || !view.value) return false
    error.value = ''
    errorInForm.value = action.type === 'saveDrug'
    try {
      const next = await $fetch<TrackerView>(`/api/dm/drugs/${slug}`, { method: 'POST', body: { rev: view.value.rev, action } })
      if (slug === campaign.value) view.value = next
      return true
    }
    catch (e) {
      // Changed on another device: catch up first, then say so
      if ((e as { statusCode?: number }).statusCode === 409) await load(slug)
      if (slug === campaign.value) error.value = errorText(e)
      return false
    }
  }).finally(() => { waiting-- })
  queue = turn
  return turn
}

/** Unlike the other taps, a double tap is one long rest. */
function rest(e: MouseEvent) {
  if (!waiting && e.detail < 2) act({ type: 'rest' })
}
async function answer(check: string, passed: boolean) {
  // The button goes away with its save, so the focus moves to the list
  if (await act({ type: 'answer', check, passed })) checksHeading.value?.focus()
}
async function addNpc() {
  if (await act({ type: 'addNpc', name: npcName.value })) npcName.value = ''
}
function removeNpc(p: Person) {
  if (window.confirm(`Remove ${p.name}? Undo brings them back.`)) act({ type: 'removeNpc', person: p.id })
}
function edit(id: string) {
  error.value = ''
  editing.value = id
}
async function saveDrug(drug: DrugInput) {
  if (await act({ type: 'saveDrug', drug })) editing.value = ''
}
function removeDrug(d: Drug) {
  if (window.confirm(`Remove ${d.name}? Everyone's doses of it and addictions to it go too. Undo brings it back.`)) act({ type: 'removeDrug', drug: d.id })
}
</script>
