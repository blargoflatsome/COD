<template>
  <div class="mx-auto max-w-3xl">
    <p v-if="!view && !loadError" class="text-muted" role="status">Loading…</p>
    <TavernPanel v-else-if="!view" class="my-6">
      <h1 class="!mt-0 text-2xl">That link didn't work</h1>
      <p>{{ loadError }}</p>
    </TavernPanel>

    <template v-else>
      <h1 class="tavern-sign wrap-anywhere">{{ view.title }}</h1>
      <p v-if="code"><NuxtLink :to="`/p/${code}`">← Your page</NuxtLink></p>
      <TavernPanel class="my-6">
        <p class="!mt-0 text-lg wrap-anywhere"><strong>{{ view.name }}</strong> in {{ view.place }}</p>
        <p class="!my-0" role="status">{{ view.open ? `${timeText(view.left)} left of ${timeText(view.days)}.` : 'This downtime is over.' }}</p>
        <p v-if="!view.sheet" class="!mb-0">Your DM has to add your D&amp;D Beyond sheet before you can do anything.</p>
        <DowntimeStrikes class="mt-4" :strikes="view.strikes" />
      </TavernPanel>

      <TavernPanel v-if="toAdd.length" tag="section" class="my-6" aria-labelledby="add-heading">
        <h2 id="add-heading" class="!mt-0 text-lg">Change on your sheet</h2>
        <ul class="!my-0">
          <li v-for="(t, i) in toAdd" :key="i" class="wrap-anywhere">{{ t }}</li>
        </ul>
      </TavernPanel>

      <section v-if="view.entries.length" class="my-6" aria-labelledby="done-heading">
        <h2 id="done-heading" tabindex="-1" class="scroll-mt-4 text-lg">What you've done</h2>
        <div class="space-y-4">
          <DowntimeEntry v-for="e in view.entries" :key="e.id" :entry="e">
            <DowntimeFinishForm v-if="view.sheet && (e.status === 'ready' || (view.open && e.status === 'fight'))" :entry="e" :sheet="view.sheet" :error="finishing === e.id ? error : ''" :busy="busy" @finish="finish(e.id, $event)" />
          </DowntimeEntry>
        </div>
      </section>

      <template v-if="view.open && view.sheet">
        <TavernPanel v-if="view.projects.length" tag="section" class="my-6" aria-labelledby="projects-heading">
          <h2 id="projects-heading" class="!mt-0 text-lg">Unfinished</h2>
          <ul class="!my-0 divide-y divide-default !pl-0 list-none">
            <li v-for="p in view.projects" :key="p.id" class="!my-0 flex flex-wrap items-center justify-between gap-2 py-2">
              <span class="min-w-0 wrap-anywhere"><strong>{{ p.name }}</strong><br>{{ p.waiting ? 'Waiting for the DM.' : `${timeText(p.done)} of ${timeText(p.need)} done.` }}</span>
              <TavernButton v-if="!p.waiting" color="secondary" label="Carry on" :aria-label="`Carry on with ${p.name}`" :disabled="view.left < 1" @click="pick(p.action, p)" />
              <DowntimeActionForm v-if="picked?.project?.id === p.id" :key="opened" class="basis-full border-2 border-default bg-default p-3" :action="picked!.action" :project="p" :sheet="view.sheet" :left="view.left" :gold="view.gold" :error="finishing ? '' : error" :busy="busy" @act="act" @cancel="picked = undefined" />
            </li>
          </ul>
        </TavernPanel>

        <TavernPanel v-for="g in ACTION_GROUPS" :key="g.name" tag="section" class="my-6" :aria-labelledby="`group-${g.name}`">
          <h2 :id="`group-${g.name}`" class="!mt-0 text-lg">{{ g.name }}</h2>
          <ul class="!my-0 divide-y divide-default !pl-0 list-none">
            <li v-for="a in g.actions" :key="a" class="!my-0 flex flex-wrap items-center justify-between gap-2 py-2">
              <span class="min-w-0 flex-1 basis-48">
                <strong>{{ ACTIONS[a].name }}</strong> <span class="text-sm text-muted">{{ ACTIONS[a].time }}</span>
                <span v-if="blocked[a]" class="block text-sm text-warning">{{ blocked[a] }}</span>
              </span>
              <TavernButton v-if="!blocked[a]" color="neutral" variant="outline" label="Choose" :aria-label="`Choose ${ACTIONS[a].name}`" @click="pick(a)" />
              <DowntimeActionForm v-if="picked?.action === a && !picked.project" :key="opened" class="basis-full border-2 border-default bg-default p-3" :action="picked!.action" :sheet="view.sheet" :left="view.left" :gold="view.gold" :error="finishing ? '' : error" :busy="busy" @act="act" @cancel="picked = undefined" />
            </li>
          </ul>
        </TavernPanel>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { cleanCode } from '#shared/characters/links'
import { sheetChanges, type ActionInput, type Progress } from '#shared/downtime/actions'
import { ACTION_GROUPS, ACTIONS, timeText, whyNot, type ActionId } from '#shared/downtime/rules'
import type { PlayerView } from '#shared/downtime/store'

// A player's private link: spend time, see results and the DM's answers. Only their own character.
definePageMeta({ navigation: false, layout: 'tavern' })
useSeoMeta({ title: 'Downtime', robots: 'noindex, nofollow' })

const route = useRoute()
const api = `/api/downtime/${route.params.id}/${route.params.token}`
/** Their short code. Empty on a link from before those. */
const code = cleanCode(route.params.token)

const view = ref<PlayerView | null>(null)
const loadError = ref('')
const error = ref('')
const busy = ref(false)
/** Counts forms opened, so each starts empty. */
const opened = ref(0)
const picked = ref<{ action: ActionId, project?: Progress }>()
/** The entry being finished, so its error shows there and not in an open action form. */
const finishing = ref('')

onMounted(async () => {
  try { view.value = await $fetch<PlayerView>(api) }
  catch (e) { loadError.value = errorText(e) }
})

/** Why each action can't be taken, if it can't. */
const blocked = computed(() => Object.fromEntries((Object.keys(ACTIONS) as ActionId[]).map((a) => {
  const { sheet, left } = view.value!
  // A scene takes no time until the DM answers, and copying can share a day already started
  return [a, whyNot(a, sheet!) || (left < 1 && a !== 'scene' && a !== 'copy' ? 'You have no time left.' : '')]
})))

/** What this downtime changed, since D&D Beyond can't be written to. */
const toAdd = computed(() => sheetChanges(view.value?.entries ?? []))

function pick(action: ActionId, project?: Progress) {
  picked.value = { action, project }
  error.value = ''
  opened.value++
}

async function send(url: string, body: object) {
  busy.value = true
  error.value = ''
  try {
    view.value = await $fetch<PlayerView>(url, { method: 'POST', body })
    picked.value = undefined
    await nextTick()
    document.getElementById('done-heading')?.focus()
  }
  catch (e) {
    error.value = errorText(e)
    // The time or gold shown may be old, like after the DM refreshed their sheet. If this fails too, the error above still says why.
    view.value = await $fetch<PlayerView>(api).catch(() => view.value)
  }
  busy.value = false
}
function act(input: ActionInput) {
  finishing.value = ''
  return send(api, input)
}
function finish(id: string, input: object) {
  finishing.value = id
  return send(`${api}/${id}`, input)
}
</script>
