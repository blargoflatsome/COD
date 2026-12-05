<template>
  <div class="pf my-6 max-w-2xl rounded-xl p-4 sm:p-6">
    <h1 class="!mt-0">Party Finder</h1>
    <p class="text-gray-400">Find a day the whole party can play. Make an event, send each player their own link, and see which days work for everyone. Nobody needs an account.</p>

    <ClientOnly>
      <UCard class="my-6">
        <template #header>
          <h2 class="!my-0 text-lg">Your events</h2>
        </template>
        <p v-if="loading" class="!my-0 text-gray-400">Loading…</p>
        <p v-else-if="!events.length" class="!my-0 text-gray-400">No events yet. Make one below.</p>
        <ul v-else class="divide-y divide-default !my-0 !pl-0 list-none">
          <li v-for="e in events" :key="e.id" class="!my-0">
            <NuxtLink :to="`/schedule/host/${e.id}/${e.hostKey}`" class="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3 no-underline">
              <span>
                <strong class="block text-white">{{ e.title }}</strong>
                <span class="text-sm text-gray-400">{{ monthRange(e) }}<template v-if="e.createdAt"> · made {{ timeAgo(e.createdAt) }}</template></span>
              </span>
              <UBadge
                v-if="e.players"
                :color="e.answered === e.players ? 'success' : 'neutral'"
                variant="subtle"
                :label="`${e.answered} of ${e.players} answered`"
              />
            </NuxtLink>
          </li>
        </ul>
        <template #footer>
          <UCollapsible>
            <UButton label="Use on another device" variant="link" color="primary" icon="i-lucide-smartphone" trailing-icon="i-lucide-chevron-down" class="px-0" />
            <template #content>
              <p class="text-sm text-gray-400">Open this private link on your phone or another computer to see the same events and saved players there. Anyone with it can open all your events, so don't share it.</p>
              <UButton color="primary" variant="outline" icon="i-lucide-copy" label="Copy my link" @click="copy(ownerLink(owner))" />
            </template>
          </UCollapsible>
        </template>
      </UCard>

      <UCard class="my-6">
        <template #header>
          <h2 class="!my-0 text-lg">New event</h2>
        </template>
        <form class="space-y-4" @submit.prevent="create">
          <UFormField label="Event name">
            <UInput v-model="title" maxlength="80" class="w-full" />
          </UFormField>
          <UFormField label="Your name">
            <UInput v-model="hostName" maxlength="40" placeholder="Jordan" class="w-full" />
          </UFormField>

          <fieldset v-if="saved.length" class="space-y-2">
            <legend class="mb-2 text-sm font-medium text-white">Who's invited?</legend>
            <ul class="!my-0 flex flex-wrap gap-2 !pl-0 list-none">
              <li v-for="p in saved" :key="p.id" class="!my-0 flex items-center rounded-md border border-gray-700 bg-gray-950">
                <UCheckbox :model-value="picked.includes(p.id)" :label="p.name" class="py-2 pl-3 pr-1" @update:model-value="toggle(p.id)" />
                <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-x" :aria-label="`Forget ${p.name}`" @click="forget(p)" />
              </li>
            </ul>
            <p class="!my-0 text-sm text-gray-400">Tick the players for this event. Their days from last time will be filled in for them.</p>
          </fieldset>

          <UFormField :label="saved.length ? 'Anyone new?' : 'Who\'s invited?'" :help="`One name per line. Players pick days in ${monthsLabel}.${saved.length ? '' : ' Everyone you add is saved for next time.'}`">
            <UTextarea v-model="names" :rows="saved.length ? 2 : 5" placeholder="Alex&#10;Sam&#10;Riley" class="w-full" />
          </UFormField>
          <UCollapsible>
            <UButton label="Phone alerts (ntfy)" variant="link" color="primary" icon="i-lucide-bell" trailing-icon="i-lucide-chevron-down" class="px-0" />
            <template #content>
              <p class="text-sm text-gray-400">Install the free ntfy app, tap +, and subscribe to this topic. You'll get a notification whenever a player saves. Anyone who knows the topic name could see the alerts, so keep it random.</p>
              <UFormField label="Alert topic">
                <UInput v-model="topic" maxlength="64" class="w-full" />
              </UFormField>
            </template>
          </UCollapsible>
          <UAlert v-if="error" color="error" variant="subtle" :title="error" role="alert" />
          <UButton type="submit" color="secondary" size="lg" :loading="busy" label="Create event and links" />
        </form>
      </UCard>
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ navigation: false })
useSeoMeta({ title: 'Party Finder', robots: 'noindex, nofollow' })

const { say, copy } = useScheduleActions()

const owner = ref('')
const events = ref<(SavedEvent & Partial<OwnerEvent>)[]>([])
const people = ref<SavedPerson[]>([])
const picked = ref<string[]>([])
const loading = ref(true)
const title = ref('D&D Session')
const hostName = ref('')
const names = ref('')
const topic = ref('')
const error = ref('')
const busy = ref(false)

const saved = computed(() => people.value.filter(p => !p.isHost).sort((a, b) => a.name.localeCompare(b.name)))

const now = new Date()
const monthsLabel = `${MONTH_NAMES[now.getMonth()]} and ${MONTH_NAMES[(now.getMonth() + 1) % 12]}`

function monthRange(e: Partial<OwnerEvent>) {
  if (!e.months?.length) return ''
  return e.months.map(m => MONTH_NAMES[Number(m.slice(5)) - 1]).join(' and ')
}

// Tick or untick a saved player
function toggle(id: string) {
  picked.value = picked.value.includes(id) ? picked.value.filter(x => x !== id) : [...picked.value, id]
}

onMounted(async () => {
  owner.value = ownerKey()
  hostName.value = local.get('pf_hostname', '')
  topic.value = local.get('pf_topic', '') || randomTopic()
  const onDevice = local.get<SavedEvent[]>('pf_events', [])
  events.value = onDevice
  const api = `/api/schedule/owner/${owner.value}`
  try {
    // Events made on this device before the saved list existed
    if (onDevice.length) await $fetch(`${api}/claim`, { method: 'POST', body: { events: onDevice.map(e => ({ id: e.id, hostKey: e.hostKey })) } })
    const r = await $fetch<OwnerData>(api)
    events.value = r.events
    people.value = r.people
    local.set('pf_events', r.events.map(({ id, hostKey, title, createdAt }) => ({ id, hostKey, title, createdAt })))
  }
  catch (e) {
    say(errorText(e), 'error')
  }
  loading.value = false
})

async function forget(p: SavedPerson) {
  if (!window.confirm(`Take ${p.name} off your saved players? Their answers on past events stay.`)) return
  try {
    await $fetch(`/api/schedule/owner/${owner.value}/people/${p.id}`, { method: 'DELETE' })
    people.value = people.value.filter(x => x.id !== p.id)
    picked.value = picked.value.filter(x => x !== p.id)
  }
  catch (e) { say(errorText(e), 'error') }
}

async function create() {
  error.value = ''
  const list = [
    ...saved.value.filter(p => picked.value.includes(p.id)).map(p => p.name),
    ...names.value.split(/[\n,]+/).map(s => s.trim()).filter(Boolean),
  ]
  if (!list.length) {
    error.value = 'Add at least one player.'
    return
  }
  busy.value = true
  try {
    const r = await $fetch<SavedEvent>('/api/schedule/events', {
      method: 'POST',
      body: { title: title.value, names: list, hostName: hostName.value, ntfyTopic: topic.value, startMonth: thisMonth(), ownerKey: owner.value },
    })
    local.set('pf_topic', topic.value.trim())
    local.set('pf_hostname', hostName.value.trim())
    local.set('pf_events', [r, ...local.get<SavedEvent[]>('pf_events', [])])
    await navigateTo(`/schedule/host/${r.id}/${r.hostKey}`)
  }
  catch (e) {
    error.value = errorText(e)
    busy.value = false
  }
}
</script>
