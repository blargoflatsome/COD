<template>
  <div class="pf mx-auto max-w-2xl pb-28">
    <p v-if="loading" class="text-muted">Loading…</p>

    <UCard v-else-if="loadError" class="my-6">
      <h1 class="!mt-0 text-2xl">Hmm, that link didn't work</h1>
      <p>{{ loadError }}</p>
    </UCard>

    <template v-else-if="info">
      <p v-if="info.isHost && backLink" class="!mb-0">
        <NuxtLink :to="backLink">← Back to results</NuxtLink>
      </p>
      <h1>{{ info.isHost ? 'Your availability' : `Hey ${info.name}!` }}</h1>
      <p v-if="info.isHost">For {{ info.title }}.</p>
      <p v-else>When can you play <strong>{{ info.title }}</strong>? Tap every day that works for you, then hit Save.</p>

      <UAlert v-if="prefilled" class="my-4" color="info" variant="subtle" icon="i-lucide-history" title="We filled in your days from last time." description="Change anything that's different, then hit Save." />

      <ul class="!my-4 flex flex-wrap gap-x-5 gap-y-2 !pl-0 list-none text-sm text-muted">
        <li class="!my-0 flex items-center gap-2"><span class="size-3.5 rounded border border-slateSuccess-300 bg-slateSuccess-600" aria-hidden="true" /> Tap once: Free</li>
        <li class="!my-0 flex items-center gap-2"><span class="size-3.5 rounded border border-slateWarning-300 bg-slateWarning-800" aria-hidden="true" /> Twice: Maybe</li>
        <li class="!my-0 flex items-center gap-2"><span class="size-3.5 rounded border border-accented" aria-hidden="true" /> Three times: clear</li>
      </ul>

      <UCard>
        <p class="!mt-0 text-sm"><strong>Quick fill:</strong> <span class="text-muted">mark every…</span></p>
        <div class="flex flex-wrap gap-2">
          <UButton v-for="(d, i) in WEEKDAYS" :key="d" :label="d" color="primary" variant="outline" size="sm" @click="fillWeekday(i)" />
          <UButton label="Clear" color="error" variant="ghost" size="sm" @click="clearAll" />
        </div>

        <ScheduleMonthGrid v-for="m in info.months" :key="m" :month="m" :cell="cell" @tap="tap" />

        <UFormField label="Anything your DM should know?">
          <UTextarea v-model="note" :rows="2" maxlength="300" placeholder="Optional, like &quot;weeknights only after 6&quot;" class="w-full" @update:model-value="dirty = true" />
        </UFormField>
      </UCard>

      <div class="bottom-bar fixed inset-x-0 bottom-0 z-40 border-t border-default bg-default/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
        <UContainer class="flex items-center justify-between gap-3 py-3">
          <span class="text-sm text-muted" aria-live="polite">{{ status }}</span>
          <UButton color="secondary" size="lg" label="Save" :loading="saving" :disabled="!dirty && !!savedAt" @click="save" />
        </UContainer>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { Cell } from '~/components/schedule/MonthGrid.vue'

definePageMeta({ navigation: false })
useSeoMeta({ title: 'Pick your days', robots: 'noindex, nofollow' })

interface PlayerInfo { title: string, months: string[], name: string, isHost: boolean, days: Record<string, DayState>, suggested: Record<string, DayState>, note: string, savedAt: string | null }

const route = useRoute()
const id = String(route.params.id)
const token = String(route.params.token)
const { say } = useScheduleActions()

const info = ref<PlayerInfo | null>(null)
const loading = ref(true)
const loadError = ref('')
const days = ref<Record<string, DayState>>({})
const note = ref('')
const savedAt = ref<string | null>(null)
const dirty = ref(false)
const saving = ref(false)
const backLink = ref('')
const prefilled = ref(false)

const status = computed(() => saving.value ? 'Saving…' : dirty.value ? 'Unsaved changes' : savedAt.value ? `Saved ${timeAgo(savedAt.value)}` : 'Not saved yet')

onMounted(async () => {
  window.addEventListener('beforeunload', guard)
  try {
    const r = await $fetch<PlayerInfo>(`/api/schedule/p/${id}/${token}`)
    info.value = r
    days.value = { ...r.days }
    // First visit: start from the days they gave last time
    const today = todayStr()
    const suggested = Object.entries(r.suggested ?? {}).filter(([d]) => d >= today)
    if (!r.savedAt && suggested.length) {
      days.value = Object.fromEntries(suggested)
      prefilled.value = true
      dirty.value = true
    }
    note.value = r.note
    savedAt.value = r.savedAt
    const saved = local.get<SavedEvent[]>('pf_events', []).find(e => e.id === id)
    if (saved) backLink.value = `/schedule/host/${id}/${saved.hostKey}`
  }
  catch (e) {
    loadError.value = errorText(e)
  }
  loading.value = false
})
onBeforeUnmount(() => window.removeEventListener('beforeunload', guard))
onBeforeRouteLeave(() => !(dirty.value || saving.value) || window.confirm('You have unsaved changes. Leave anyway?'))

function guard(e: BeforeUnloadEvent) {
  if (dirty.value || saving.value) e.preventDefault()
}

function cell(date: string): Cell {
  const v = days.value[date]
  if (v === 'free') return { class: 'border-slateSuccess-300 bg-slateSuccess-600 text-white', label: 'Free', aria: 'free' }
  if (v === 'maybe') return { class: 'border-slateWarning-300 bg-slateWarning-800 text-slateWarning-50', label: 'Maybe', aria: 'maybe' }
  return { aria: 'not free' }
}

function unset(dates: string[]) {
  days.value = Object.fromEntries(Object.entries(days.value).filter(([d]) => !dates.includes(d)))
}

function tap(date: string) {
  const v = days.value[date]
  if (!v) days.value[date] = 'free'
  else if (v === 'free') days.value[date] = 'maybe'
  else unset([date])
  dirty.value = true
}

function fillWeekday(dow: number) {
  const today = todayStr()
  const targets = (info.value?.months ?? []).flatMap(datesIn).filter(d => d >= today && parseDate(d).getDay() === dow)
  const allFree = targets.every(d => days.value[d] === 'free')
  if (allFree) unset(targets)
  else for (const d of targets) days.value[d] = 'free'
  dirty.value = true
}

function clearAll() {
  if (!Object.keys(days.value).length || !window.confirm('Clear all your days?')) return
  days.value = {}
  dirty.value = true
}

async function save() {
  saving.value = true
  // Before the wait, so a day tapped while it's saving still counts as unsaved
  dirty.value = false
  try {
    const r = await $fetch<{ savedAt: string }>(`/api/schedule/p/${id}/${token}`, { method: 'PUT', body: { days: days.value, note: note.value } })
    savedAt.value = r.savedAt
    say(info.value?.isHost ? 'Your days are saved' : 'Saved! Your DM has been told.', 'success')
  }
  catch (e) {
    dirty.value = true
    say(errorText(e), 'error')
  }
  saving.value = false
}
</script>
