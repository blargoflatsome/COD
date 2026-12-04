<template>
  <div class="max-w-2xl">
    <h1>Party Finder</h1>
    <p class="text-gray-400">Find a day the whole party can play. Make an event, send each player their own link, and see which days work for everyone. Nobody needs an account.</p>

    <ClientOnly>
      <UCard v-if="events.length" class="my-6">
        <template #header>
          <h2 class="!my-0 text-lg">Your events</h2>
        </template>
        <ul class="divide-y divide-default !my-0 !pl-0 list-none">
          <li v-for="e in events" :key="e.id" class="!my-0">
            <NuxtLink :to="`/schedule/host/${e.id}/${e.hostKey}`" class="flex flex-wrap items-center justify-between gap-2 py-3 no-underline">
              <strong class="text-white">{{ e.title }}</strong>
              <span class="text-sm text-gray-400">Made {{ timeAgo(e.createdAt) }}</span>
            </NuxtLink>
          </li>
        </ul>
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
          <UFormField label="Who's invited?" :help="`One name per line. Players pick days in ${monthsLabel}.`">
            <UTextarea v-model="names" :rows="5" placeholder="Alex&#10;Sam&#10;Riley" class="w-full" />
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

const events = ref<SavedEvent[]>([])
const title = ref('D&D Session')
const hostName = ref('')
const names = ref('')
const topic = ref('')
const error = ref('')
const busy = ref(false)

const now = new Date()
const monthsLabel = `${MONTH_NAMES[now.getMonth()]} and ${MONTH_NAMES[(now.getMonth() + 1) % 12]}`

onMounted(() => {
  events.value = local.get<SavedEvent[]>('pf_events', [])
  hostName.value = local.get('pf_hostname', '')
  topic.value = local.get('pf_topic', '') || randomTopic()
})

async function create() {
  error.value = ''
  const list = names.value.split(/[\n,]+/).map(s => s.trim()).filter(Boolean)
  if (!list.length) {
    error.value = 'Add at least one player.'
    return
  }
  busy.value = true
  try {
    const r = await $fetch<{ id: string, hostKey: string, title: string, createdAt: string }>('/api/schedule/events', {
      method: 'POST',
      body: { title: title.value, names: list, hostName: hostName.value, ntfyTopic: topic.value, startMonth: thisMonth() },
    })
    local.set('pf_topic', topic.value.trim())
    local.set('pf_hostname', hostName.value.trim())
    local.set('pf_events', [{ id: r.id, hostKey: r.hostKey, title: r.title, createdAt: r.createdAt }, ...events.value])
    await navigateTo(`/schedule/host/${r.id}/${r.hostKey}`)
  }
  catch (e) {
    error.value = errorText(e)
    busy.value = false
  }
}
</script>
