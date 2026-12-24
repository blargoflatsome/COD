<template>
  <div class="mx-auto max-w-3xl">
    <h1 class="tavern-sign">Downtimes</h1>
    <p><NuxtLink to="/tavern/dm">Back to DM tools</NuxtLink></p>

    <ClientOnly>
      <TavernSignIn v-if="!loggedIn" text="Sign in to run downtimes. Only the DM can." />
      <p v-else-if="!list" class="text-muted" role="status">{{ loadError || 'Loading…' }}</p>
      <template v-else>
        <TavernPanel tag="section" class="my-6" aria-labelledby="inbox-heading">
          <template #header>
            <h2 id="inbox-heading" class="!my-0 text-lg">Inbox ({{ inbox.length }})</h2>
          </template>
          <p v-if="!inbox.length" class="!my-0 text-muted">Nobody is waiting on you.</p>
          <div class="space-y-4">
            <DowntimeEntry v-for="r in inbox" :key="r.entry.id" :entry="r.entry">
              <p class="!my-0 text-sm text-muted">From <strong>{{ r.name }}</strong>, {{ r.d.title }}, {{ r.d.place }}. {{ timeText(r.left) }} left.</p>
              <DowntimeAnswerForm :entry="r.entry" :error="errorAt === r.entry.id ? error : ''" :busy="busy" @answer="send(r.entry.id, entryUrl(r.entry), 'PUT', $event)" />
            </DowntimeEntry>
          </div>
        </TavernPanel>

        <TavernPanel class="my-6">
          <template #header>
            <h2 class="!my-0 text-lg">New downtime</h2>
          </template>
          <DowntimeSettings :key="made" :campaigns="campaignItems" :places="places" :error="errorAt === NEW ? error : ''" :busy="busy" @save="add" />
        </TavernPanel>

        <TavernPanel v-for="d in list" :key="d.id" tag="section" class="my-6" :aria-labelledby="`dt-${d.id}`">
          <template #header>
            <h2 :id="`dt-${d.id}`" class="!my-0 text-lg wrap-anywhere">{{ d.title }}</h2>
          </template>
          <p class="!mt-0 wrap-anywhere">{{ campaignItems.find(c => c.value === d.campaign)?.label ?? d.campaign }}, {{ d.place }}. {{ timeText(d.days) }} each.{{ d.gamblingIsCrime ? ' Gambling is a crime.' : '' }}{{ d.open ? '' : ' Closed.' }}</p>
          <div class="flex flex-wrap gap-2">
            <TavernButton color="neutral" variant="outline" label="Edit" :aria-label="`Edit ${d.title}`" :aria-expanded="editing === d.id" @click="editing = editing === d.id ? '' : d.id" />
            <TavernButton color="neutral" variant="outline" :label="d.open ? 'Close' : 'Reopen'" :aria-label="`${d.open ? 'Close' : 'Reopen'} ${d.title}`" :disabled="busy" @click="send(d.id, `${api}/${d.id}`, 'PUT', { open: !d.open })" />
            <TavernButton v-if="d.players.every(p => !p.entries.length)" color="neutral" variant="ghost" icon="i-lucide-trash-2" label="Delete" :aria-label="`Delete ${d.title}`" :disabled="busy" @click="remove(d)" />
          </div>
          <p v-if="errorAt === d.id && error && editing !== d.id" class="!mb-0 text-error" role="alert">{{ error }}</p>
          <DowntimeSettings v-if="editing === d.id" class="mt-4" :downtime="d" :campaigns="campaignItems" :places="places" :error="errorAt === d.id ? error : ''" :busy="busy" @save="save(d.id, $event)" />

          <div class="mt-4 space-y-3">
            <details v-for="p in d.players" :key="p.token" class="border-2 border-default bg-default">
              <summary class="min-h-11 cursor-pointer px-3 py-2 wrap-anywhere"><strong>{{ p.name }}</strong>: {{ timeText(p.left) }} left</summary>
              <div class="space-y-4 px-3 pb-3">
                <div class="flex flex-wrap gap-2">
                  <TavernButton color="secondary" icon="i-lucide-copy" label="Copy link" :aria-label="`Copy link for ${p.name}`" @click="copy(link(d, p.token))" />
                  <TavernButton color="neutral" variant="outline" icon="i-lucide-share-2" label="Share" :aria-label="`Share link for ${p.name}`" @click="share(link(d, p.token), d.title)" />
                </div>
                <p v-if="p.needsSheet" class="!my-0 text-warning">Their sheet needs a refresh or a D&amp;D Beyond link. Do that on the <NuxtLink to="/tavern/dm/characters">Characters page</NuxtLink>.</p>
                <DowntimeStrikes v-slot="{ place }" :strikes="p.strikes">
                  <TavernButton color="neutral" variant="outline" size="sm" label="Remove a Strike" :aria-label="`Remove a Strike from ${p.name} in ${place}`" :disabled="busy" @click="send(d.id, `${api}/strike`, 'POST', { character: p.characterId, place })" />
                </DowntimeStrikes>
                <ul v-if="p.projects.length" class="!my-0 !pl-5">
                  <li v-for="x in p.projects" :key="x.id" class="!my-0 wrap-anywhere">{{ x.name }}: {{ timeText(x.done) }} of {{ timeText(x.need) }}{{ x.waiting ? ', waiting for you' : '' }}</li>
                </ul>
                <p v-if="!p.entries.length" class="!my-0 text-muted">Nothing done yet.</p>
                <DowntimeEntry v-for="e in p.entries" :key="e.id" :entry="e">
                  <p v-if="e.pit && e.status === 'fight'" class="!my-0 text-sm text-muted">DC {{ e.pit.dc }}. They haven't fought yet.</p>
                  <TavernButton color="neutral" variant="ghost" size="sm" icon="i-lucide-undo-2" label="Undo" :aria-label="`Undo ${p.name}'s ${e.title}`" :disabled="busy" @click="undo(e, p.name)" />
                  <p v-if="errorAt === e.id && error" class="!my-0 text-error" role="alert">{{ error }}</p>
                </DowntimeEntry>
              </div>
            </details>
          </div>
        </TavernPanel>
      </template>
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
import type { Entry } from '#shared/downtime/actions'
import { timeText } from '#shared/downtime/rules'
import type { DmView, DowntimeInput } from '#shared/downtime/store'

// The DM's side of downtimes: open them, send links, answer requests, undo and remove strikes
definePageMeta({ navigation: false, layout: 'tavern' })
useSeoMeta({ title: 'Downtimes', robots: 'noindex, nofollow' })

const NEW = 'new'
const api = '/api/tavern/downtimes'
const { loggedIn } = useUserSession()
const { say, copy, share } = useScheduleActions()
const { data: campaigns } = await useAsyncData('campaigns', () => queryCollection('campaigns').order('order', 'ASC').all())
const campaignItems = computed(() => (campaigns.value ?? []).map(c => ({ label: c.name, value: c.slug })))

const list = ref<DmView[] | null>(null)
const loadError = ref('')
const busy = ref(false)
const error = ref('')
/** What the error is about: NEW, a downtime or an entry. */
const errorAt = ref('')
const editing = ref('')
/** Counts new downtimes, to empty the form after each. */
const made = ref(0)

const inbox = computed(() => (list.value ?? []).flatMap(d => d.players.flatMap(p =>
  p.entries.filter(e => e.status === 'waiting').map(entry => ({ d, name: p.name, left: p.left, entry })))).reverse())
const places = computed(() => [...new Set((list.value ?? []).map(d => d.place))])
const link = (d: DmView, token: string) => `${location.origin}/downtime/${d.id}/${token}`
const entryUrl = (e: Entry) => `${api}/${e.downtimeId}/${e.characterId}/${e.id}`

onMounted(async () => {
  if (!loggedIn.value) return
  try { list.value = await $fetch<DmView[]>(api) }
  catch (e) { loadError.value = errorText(e) }
})

/** Every change answers with the whole list. True if it worked. */
async function send(at: string, url: string, method: 'POST' | 'PUT' | 'DELETE', body?: object) {
  busy.value = true
  error.value = ''
  errorAt.value = at
  try {
    list.value = await $fetch<DmView[]>(url, { method, body })
    say('Saved', 'success')
    return true
  }
  catch (e) { error.value = errorText(e) }
  finally { busy.value = false }
  return false
}

async function add(input: DowntimeInput) {
  if (await send(NEW, api, 'POST', input)) made.value++
}
async function save(id: string, input: DowntimeInput) {
  if (await send(id, `${api}/${id}`, 'PUT', input)) editing.value = ''
}
function remove(d: DmView) {
  if (window.confirm(`Delete ${d.title}? The players' links stop working.`)) send(d.id, `${api}/${d.id}`, 'DELETE')
}
function undo(e: Entry, name: string) {
  if (window.confirm(`Undo ${name}'s ${e.title}? They get the time back, and its gold, training and Strike are taken away.`)) send(e.id, entryUrl(e), 'DELETE')
}
</script>
