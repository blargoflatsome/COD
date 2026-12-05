<template>
  <div class="pf mx-auto max-w-3xl">
    <p v-if="loading" class="text-gray-400">Loading…</p>

    <UCard v-else-if="loadError" class="my-6">
      <h1 class="!mt-0 text-2xl">Can't open this event</h1>
      <p>{{ loadError }}</p>
      <NuxtLink to="/schedule">Back to Party Finder</NuxtLink>
    </UCard>

    <template v-else-if="data">
      <p class="!mb-0 text-sm"><NuxtLink to="/schedule">← Party Finder</NuxtLink></p>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h1>{{ data.title }}</h1>
        <UBadge v-if="newCount" color="secondary" size="lg" :label="`${newCount} new`" />
      </div>
      <p class="text-sm text-gray-400">{{ players.filter(p => p.savedAt).length }} of {{ players.length }} players have answered.</p>

      <!-- Host link: the only way back in to this page, so it's up front -->
      <UCard class="my-6">
        <template #header>
          <h2 class="!my-0 text-lg">Your private host link</h2>
          <p class="!mb-0 text-sm text-gray-400">Bookmark it or keep it somewhere safe. It's the only way back to this page, and anyone with it can see everyone's answers.</p>
        </template>
        <div class="flex flex-wrap gap-2">
          <UInput :model-value="hostUrl" readonly aria-label="Your private host link" class="min-w-0 flex-1 basis-56" @focus="($event.target as HTMLInputElement).select()" />
          <UButton color="secondary" icon="i-lucide-copy" label="Copy" @click="copy(hostUrl, 'Host link copied')" />
        </div>
      </UCard>

      <!-- Best days -->
      <UCard class="my-6">
        <template #header>
          <h2 class="!my-0 text-lg">Best days</h2>
        </template>
        <p v-if="!players.some(p => p.savedAt)" class="!my-0 text-gray-400">No players have answered yet. Send them their links below.</p>
        <template v-else>
          <template v-if="best.everyone.length">
            <h3 class="!mt-0 text-base !text-slateSuccess-300">Everyone's free ({{ best.everyone.length }})</h3>
            <ul class="divide-y divide-default !my-0 !pl-0 list-none">
              <li v-for="r in best.everyone" :key="r.d" class="!my-0 flex flex-wrap items-center justify-between gap-2 py-2">
                <UButton variant="link" color="primary" class="px-0 text-base font-bold" :label="niceDate(r.d, true)" @click="pick(r.d)" />
                <span class="text-sm text-gray-400">All {{ people.length }}</span>
              </li>
            </ul>
          </template>
          <p v-else class="!mt-0">{{ allAnswered ? 'There\'s no day when everyone is free.' : 'No day works for everyone yet.' }}</p>

          <template v-if="best.withMaybes.length">
            <h3 class="text-base !text-slateWarning-300">Works if the maybes say yes</h3>
            <ul class="divide-y divide-default !my-0 !pl-0 list-none">
              <li v-for="r in best.withMaybes" :key="r.d" class="!my-0 flex flex-wrap items-center justify-between gap-2 py-2">
                <UButton variant="link" color="primary" class="px-0 text-base font-bold" :label="niceDate(r.d, true)" @click="pick(r.d)" />
                <span class="text-sm text-gray-400">Maybe: {{ names(r.maybe) }}</span>
              </li>
            </ul>
          </template>

          <template v-if="!best.everyone.length && !best.withMaybes.length && best.near.length">
            <h3 class="text-base">Closest</h3>
            <ul class="divide-y divide-default !my-0 !pl-0 list-none">
              <li v-for="r in best.near" :key="r.d" class="!my-0 flex flex-wrap items-center justify-between gap-2 py-2">
                <UButton variant="link" color="primary" class="px-0 text-base font-bold" :label="niceDate(r.d, true)" @click="pick(r.d)" />
                <span class="text-sm text-gray-400">Missing {{ names([...r.busy, ...r.waiting]) }}</span>
              </li>
            </ul>
          </template>

          <p v-if="!allAnswered" class="!mb-0 text-sm text-gray-400">Still waiting on {{ names(people.filter(p => !p.savedAt)) }}.</p>
        </template>
      </UCard>

      <!-- Host's own days -->
      <UCard class="my-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="!my-0 text-lg">Your availability</h2>
            <p class="!my-1 text-sm text-gray-400">Mark your own days so they count too.</p>
          </div>
          <div class="flex items-center gap-3">
            <UBadge :color="host?.savedAt ? 'success' : 'neutral'" variant="subtle" :label="host?.savedAt ? `Saved ${timeAgo(host.savedAt)}` : 'Not set'" />
            <UButton :to="`/schedule/p/${id}/${host?.token}`" color="primary" variant="outline" :label="host?.savedAt ? 'Edit my days' : 'Set my days'" />
          </div>
        </div>
      </UCard>

      <!-- Calendar -->
      <UCard class="my-6">
        <template #header>
          <h2 class="!my-0 text-lg">Calendar</h2>
          <p class="!mb-0 text-sm text-gray-400">Solid green: everyone's free. The bar shows how many can make it. Tap a day to see who.</p>
        </template>
        <ScheduleMonthGrid v-for="m in data.months" :key="m" :month="m" :cell="heatCell" :selected="selected" @tap="pick" />
      </UCard>

      <UCard v-if="selectedRow" id="dayinfo" class="my-6 scroll-mt-24">
        <h2 class="!mt-0 text-lg">{{ niceDate(selectedRow.d, true) }}</h2>
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 !my-0">
          <template v-if="selectedRow.free.length"><dt class="font-semibold text-slateSuccess-300">Free</dt><dd class="!ml-0">{{ names(selectedRow.free) }}</dd></template>
          <template v-if="selectedRow.maybe.length"><dt class="font-semibold text-slateWarning-300">Maybe</dt><dd class="!ml-0">{{ names(selectedRow.maybe) }}</dd></template>
          <template v-if="selectedRow.busy.length"><dt class="font-semibold">Busy</dt><dd class="!ml-0">{{ names(selectedRow.busy) }}</dd></template>
          <template v-if="selectedRow.waiting.length"><dt class="font-semibold text-gray-400">No answer</dt><dd class="!ml-0">{{ names(selectedRow.waiting) }}</dd></template>
        </dl>
        <UButton class="mt-4" color="primary" variant="outline" icon="i-lucide-copy" label="Copy date" @click="copy(`${data.title}: ${niceDate(selectedRow.d, true)}`, 'Date copied')" />
      </UCard>

      <!-- Players and links -->
      <UCard class="my-6">
        <template #header>
          <h2 class="!my-0 text-lg">Players and links</h2>
          <p class="!mb-0 text-sm text-gray-400">Each person gets their own link. Send it however you like.</p>
        </template>
        <ul class="divide-y divide-default !my-0 !pl-0 list-none">
          <li v-for="p in players" :key="p.token" class="!my-0 py-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <strong class="text-white">{{ p.name }}</strong>
                <UBadge v-if="!p.savedAt" color="neutral" variant="subtle" label="Waiting" />
                <UBadge v-else-if="isNew(p)" color="secondary" :label="`New · ${timeAgo(p.savedAt)}`" />
                <UBadge v-else color="success" variant="subtle" :label="`Answered · ${timeAgo(p.savedAt)}`" />
              </div>
              <div class="flex flex-wrap gap-2">
                <UButton color="primary" variant="outline" icon="i-lucide-share-2" label="Send link" @click="share(playerLink(id, p.token), `${data.title}: pick your days`)" />
                <UButton color="primary" variant="ghost" icon="i-lucide-copy" label="Copy" @click="copy(playerLink(id, p.token))" />
                <UButton color="error" variant="ghost" icon="i-lucide-x" :aria-label="`Remove ${p.name}`" @click="removePlayer(p)" />
              </div>
            </div>
            <p v-if="p.note" class="!mb-0 text-sm text-gray-400">Note: {{ p.note }}</p>
          </li>
        </ul>
        <form class="mt-4 flex flex-wrap gap-2" @submit.prevent="addPlayer">
          <UInput v-model="newName" placeholder="Add a player" aria-label="New player's name" maxlength="40" class="min-w-40 flex-1" />
          <UButton type="submit" color="primary" variant="outline" label="Add" />
        </form>
      </UCard>

      <!-- Settings -->
      <UCard class="my-6">
        <UCollapsible>
          <UButton label="Alerts and settings" variant="link" color="primary" icon="i-lucide-settings" trailing-icon="i-lucide-chevron-down" class="px-0 text-base font-semibold" />
          <template #content>
            <div class="space-y-4 pt-3">
              <p class="!my-0 text-sm text-gray-400">Phone alerts use the free ntfy app. Subscribe to this topic in the app to get a notification whenever someone saves.</p>
              <UFormField label="Alert topic">
                <UInput v-model="topic" maxlength="64" class="w-full" />
              </UFormField>
              <div class="flex flex-wrap gap-2">
                <UButton color="primary" variant="outline" label="Save topic" @click="saveTopic" />
                <UButton color="primary" variant="ghost" icon="i-lucide-bell" label="Send test alert" @click="testAlert" />
              </div>
              <UButton color="error" variant="ghost" icon="i-lucide-trash-2" label="Delete event" @click="deleteEvent" />
            </div>
          </template>
        </UCollapsible>
      </UCard>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { Cell } from '~/components/schedule/MonthGrid.vue'

definePageMeta({ navigation: false })
useSeoMeta({ title: 'Party Finder', robots: 'noindex, nofollow' })

const route = useRoute()
const id = String(route.params.id)
const key = String(route.params.key)
const seenKey = `pf_seen_${id}`
const { say, copy, share } = useScheduleActions()

const data = ref<HostData | null>(null)
const loading = ref(true)
const loadError = ref('')
const selected = ref<string | null>(null)
const lastSeen = ref<string | null>(null)
const newName = ref('')
const topic = ref('')
const api = `/api/schedule/host/${id}/${key}`
const hostUrl = ref('')

const people = computed(() => data.value?.people ?? [])
const players = computed(() => people.value.filter(p => !p.isHost))
const host = computed(() => people.value.find(p => p.isHost))
const allAnswered = computed(() => people.value.every(p => p.savedAt))
const names = (list: SchedulePerson[]) => list.map(p => p.name).join(', ')
const isNew = (p: SchedulePerson) => !!p.savedAt && (!lastSeen.value || p.savedAt > lastSeen.value)
const newCount = computed(() => players.value.filter(isNew).length)

// One row per upcoming day: who's free, maybe, busy (answered but didn't pick it) or hasn't answered
const rows = computed(() => {
  const today = todayStr()
  return (data.value?.months ?? []).flatMap(datesIn).filter(d => d >= today).map(d => ({
    d,
    free: people.value.filter(p => p.days[d] === 'free'),
    maybe: people.value.filter(p => p.days[d] === 'maybe'),
    busy: people.value.filter(p => p.savedAt && !p.days[d]),
    waiting: people.value.filter(p => !p.savedAt),
  }))
})
const byDate = computed(() => Object.fromEntries(rows.value.map(r => [r.d, r])))
const selectedRow = computed(() => selected.value ? byDate.value[selected.value] : undefined)

const best = computed(() => {
  const total = people.value.length
  return {
    everyone: rows.value.filter(r => r.free.length === total),
    withMaybes: rows.value.filter(r => r.free.length < total && r.free.length + r.maybe.length === total),
    near: total > 2
      ? rows.value.filter(r => r.free.length + r.maybe.length === total - 1)
          .sort((a, b) => (b.free.length * 2 + b.maybe.length) - (a.free.length * 2 + a.maybe.length)).slice(0, 6)
      : [],
  }
})

function heatCell(d: string): Cell {
  const r = byDate.value[d]
  if (!r) return {}
  const total = people.value.length
  const all = r.free.length === total
  return {
    class: all ? 'border-slateSuccess-200 bg-slateSuccess-500 text-white' : undefined,
    aria: `${r.free.length} of ${total} free${r.maybe.length ? `, ${r.maybe.length} maybe` : ''}`,
    pct: all ? undefined : Math.round(((r.free.length + r.maybe.length * 0.5) / total) * 100),
  }
}

async function pick(d: string) {
  selected.value = d
  await nextTick()
  document.getElementById('dayinfo')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

async function load() {
  data.value = await $fetch<HostData>(api)
  topic.value = data.value.ntfyTopic
}

let timer: ReturnType<typeof setInterval> | undefined
onMounted(async () => {
  lastSeen.value = local.get<string | null>(seenKey, null)
  hostUrl.value = hostLink(id, key)
  try {
    await load()
    // Remember this event on this device so it shows on the Party Finder page
    const saved = local.get<SavedEvent[]>('pf_events', [])
    if (!saved.some(e => e.id === id))
      local.set('pf_events', [{ id, hostKey: key, title: data.value!.title, createdAt: data.value!.createdAt }, ...saved])
    local.set(seenKey, new Date().toISOString())
  }
  catch (e) {
    loadError.value = errorText(e)
  }
  loading.value = false

  // Check for new answers every 30 seconds while the page is open
  timer = setInterval(async () => {
    if (document.hidden || !data.value) return
    try {
      const fresh = await $fetch<HostData>(api)
      if (fresh.lastChangeAt !== data.value.lastChangeAt) {
        data.value = fresh
        say('New availability came in', 'success')
        local.set(seenKey, new Date().toISOString())
      }
    }
    catch { /* try again next time */ }
  }, 30000)
})
onBeforeUnmount(() => clearInterval(timer))

async function addPlayer() {
  const name = newName.value.trim()
  if (!name) return
  try {
    data.value = await $fetch<HostData>(`${api}/people`, { method: 'POST', body: { name } })
    newName.value = ''
    say(`${name} added`, 'success')
  }
  catch (e) { say(errorText(e), 'error') }
}

async function removePlayer(p: SchedulePerson) {
  if (!window.confirm(`Remove ${p.name}? Their link will stop working and their answers will be deleted.`)) return
  try {
    data.value = await $fetch<HostData>(`${api}/people/${p.token}`, { method: 'DELETE' })
    say(`${p.name} removed`)
  }
  catch (e) { say(errorText(e), 'error') }
}

async function saveTopic() {
  try {
    data.value = await $fetch<HostData>(api, { method: 'PUT', body: { ntfyTopic: topic.value } })
    local.set('pf_topic', data.value.ntfyTopic)
    say('Topic saved', 'success')
  }
  catch (e) { say(errorText(e), 'error') }
}

async function testAlert() {
  try {
    await $fetch(`${api}/test-alert`, { method: 'POST' })
    say('Test alert sent', 'success')
  }
  catch (e) { say(errorText(e), 'error') }
}

async function deleteEvent() {
  if (!data.value || !window.confirm(`Delete "${data.value.title}" and everyone's answers? This can't be undone.`)) return
  try {
    await $fetch(api, { method: 'DELETE' })
    local.set('pf_events', local.get<SavedEvent[]>('pf_events', []).filter(e => e.id !== id))
    await navigateTo('/schedule')
  }
  catch (e) { say(errorText(e), 'error') }
}
</script>
