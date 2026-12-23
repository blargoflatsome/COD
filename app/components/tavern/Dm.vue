<template>
  <div class="space-y-6">
    <TavernBoard :board="view.board" :phase="view.phase" :round="view.round" :drink="view.drink" :feed="view.feed" />

    <div class="grid gap-6 lg:grid-cols-2">
      <TavernPanel>
        <div class="flex flex-wrap items-center gap-4">
          <img v-if="qr" :src="qr" alt="QR code to join this game" width="140" height="140" >
          <div class="min-w-0 flex-1 basis-48 space-y-1">
            <p class="!my-0 text-muted">Room code</p>
            <p class="!my-0 font-mono text-5xl font-bold tracking-widest text-highlighted">{{ code }}</p>
            <p class="!my-0 text-sm text-muted">Scan the code, or go to {{ host }}/tavern and type it in.</p>
            <TavernButton color="neutral" variant="outline" size="sm" icon="i-lucide-share" label="Share join link" @click="share(joinUrl, `Join ${view.title}`)" />
          </div>
        </div>
      </TavernPanel>

      <TavernPanel>
        <template #header>
          <h2 class="!my-0 text-lg">Rounds</h2>
        </template>
        <p class="!mt-0 text-muted">The drink: {{ drinkLabel(drink) }}</p>
        <p role="status">{{ statusText }}</p>
        <div class="flex flex-wrap gap-2">
          <TavernButton
            v-if="view.phase === 'lobby' || view.phase === 'between'"
            color="secondary"
            size="lg"
            icon="i-lucide-beer"
            :disabled="!!view.vote"
            :label="view.phase === 'lobby' ? 'Start the first round' : 'Start the next round'"
            @click="act({ type: 'start-round' })"
          />
          <TavernButton v-if="view.vote" color="neutral" variant="outline" size="lg" label="Close the vote now" @click="act({ type: 'close-vote' })" />
          <TavernButton v-if="view.phase !== 'over'" color="neutral" variant="ghost" size="lg" label="End the game" @click="end" />
        </div>
      </TavernPanel>
    </div>

    <TavernPanel v-if="npcOffers.length || npcVoters.length">
      <template #header>
        <h2 class="!my-0 text-lg">Your NPCs</h2>
      </template>
      <ul class="!my-0 space-y-3 !pl-0 list-none">
        <li v-for="o in npcOffers" :key="`${o.npc.id}-${o.from}`" class="!my-0 flex flex-wrap items-center justify-between gap-2">
          <span>{{ name(o.from) }} bought <strong class="text-highlighted">{{ o.npc.name }}</strong> a round.</span>
          <span class="flex gap-2">
            <TavernButton color="secondary" size="sm" :label="`${o.npc.name} chugs it`" @click="act({ type: 'npc-answer', seat: o.npc.id, from: o.from, accept: true })" />
            <TavernButton color="neutral" variant="outline" size="sm" :label="`${o.npc.name} refuses`" @click="act({ type: 'npc-answer', seat: o.npc.id, from: o.from, accept: false })" />
          </span>
        </li>
        <li v-for="n in npcVoters" :key="n.id" class="!my-0 flex flex-wrap items-center justify-between gap-2">
          <span><strong class="text-highlighted">{{ n.name }}</strong>: switch to {{ drinkById(view.vote!.drink).name }}?</span>
          <span class="flex gap-2">
            <TavernButton color="secondary" size="sm" :label="`${n.name} votes yes`" @click="act({ type: 'npc-vote', seat: n.id, yes: true })" />
            <TavernButton color="neutral" variant="outline" size="sm" :label="`${n.name} votes no`" @click="act({ type: 'npc-vote', seat: n.id, yes: false })" />
          </span>
        </li>
      </ul>
    </TavernPanel>

    <div v-if="view.alerts.length" class="space-y-2" role="alert">
      <UAlert
        v-for="a in view.alerts"
        :key="a.id"
        color="warning"
        variant="subtle"
        icon="i-lucide-eye"
        :title="a.text"
        close
        @update:open="act({ type: 'dismiss', alert: a.id })"
      />
    </div>

    <TavernPanel>
      <template #header>
        <h2 class="!my-0 text-lg">Real scores</h2>
      </template>
      <ul class="!my-0 divide-y divide-default !pl-0 list-none">
        <li v-for="s in view.seats" :key="s.id" class="!my-0 flex flex-wrap items-center justify-between gap-2 py-3">
          <span>
            <strong class="text-highlighted">{{ s.name }}</strong>
            <UBadge v-if="s.npc" class="ml-2" color="neutral" variant="outline" label="NPC" />
            <UBadge v-else-if="!s.claimed" class="ml-2" color="neutral" variant="outline" label="Not joined" />
            <span class="block text-sm">Drunk Score {{ s.ds }}: {{ STAGES[s.stage]!.look }}</span>
            <span v-if="s.lie !== null" class="block text-sm text-muted">Faking: others see “{{ STAGES[s.lie]!.look }}”</span>
            <span v-if="mugText(s)" class="block text-sm text-muted">Mug: {{ mugText(s) }}</span>
            <span v-if="s.lastSave" class="block text-sm text-muted">Last save: {{ s.lastSave.total }} vs {{ s.lastSave.dc }}, {{ s.lastSave.passed ? 'kept it down' : `+${s.lastSave.points}` }}</span>
            <span v-if="nextText(s)" class="block text-sm text-muted">Next save: {{ nextText(s) }}</span>
          </span>
          <span class="flex flex-wrap gap-2">
            <TavernButton
              v-if="view.phase !== 'over'"
              color="neutral"
              variant="outline"
              size="sm"
              icon="i-lucide-pencil"
              :label="`Edit ${s.name}`"
              @click="openEdit(s)"
            />
            <TavernButton
              v-if="s.npc && view.phase !== 'over' && !s.passedOut"
              color="neutral"
              variant="outline"
              size="sm"
              icon="i-lucide-eye-off"
              :label="`Cheat as ${s.name}`"
              @click="openCheat(s)"
            />
            <TavernButton
              v-if="s.npc && s.lie !== null"
              color="neutral"
              variant="outline"
              size="sm"
              :label="`${s.name} drops the lie`"
              @click="act({ type: 'npc-drop-lie', seat: s.id })"
            />
            <TavernButton
              v-if="view.phase === 'round' && (s.npc || s.claimed) && !s.out && (!s.drank || s.offerIds.length)"
              color="neutral"
              variant="outline"
              size="sm"
              :label="`Skip ${s.name}`"
              @click="act({ type: 'skip', seat: s.id })"
            />
          </span>
        </li>
      </ul>
    </TavernPanel>

    <TavernPanel>
      <template #header>
        <h2 class="!my-0 text-lg">What happened</h2>
      </template>
      <ol class="!my-0 max-h-80 space-y-1 overflow-y-auto !pl-0 text-sm list-none" tabindex="0" aria-label="Game log, newest first">
        <li v-for="l in [...view.log].reverse()" :key="l.id" class="!my-0">
          <span class="text-muted">{{ l.round ? `R${l.round}` : 'Start' }}</span> {{ l.text }}
        </li>
      </ol>
    </TavernPanel>

    <TavernDialog v-model="editOpen" :title="`Edit ${editing?.name ?? ''}`">
      <form :id="formId" novalidate class="space-y-4" @submit.prevent="saveEdit">
        <div class="grid grid-cols-2 gap-3">
          <UFormField v-for="f in editFields" :key="f.key" :label="f.label" :error="editErrors[f.key]">
            <UInput
              :id="`${formId}-${f.key}`"
              v-model.number="editValues[f.key]"
              type="number"
              inputmode="numeric"
              :min="f.min"
              :max="f.max"
              class="w-full"
            />
          </UFormField>
        </div>
        <URadioGroup v-model="editNext" legend="Next Con save" orientation="horizontal" :ui="{ fieldset: 'flex-wrap' }" :items="NEXT_SAVES" />
        <p class="!my-0 text-sm text-muted">A new Drunk Score just takes effect: no roleplay prompt, and fakes hold. 10 or more puts them out.</p>
      </form>
      <template #actions>
        <TavernButton type="submit" :form="formId" color="secondary" label="Save" />
      </template>
    </TavernDialog>

    <TavernDialog v-model="cheatOpen" :title="`${cheater?.name ?? ''} cheats`">
      <template v-if="cheater">
        <URadioGroup v-model="cheatId" legend="Which cheat?" :items="cheatItems" />
        <TavernCheatFields
          v-if="cheat"
          v-model:skill="cheatSkill"
          v-model:target="cheatTarget"
          v-model:stage="cheatStage"
          :cheat="cheat"
          :character="cheater.character"
          :targets="cheatTargets(cheat, view.board, cheater.id)"
        />
        <p class="!my-0 text-sm text-muted">Everyone else checks with their passive score. You'll see how it went in your alerts.</p>
      </template>
      <template #actions>
        <TavernButton color="secondary" label="Try it" :disabled="!cheat" @click="tryCheat" />
      </template>
    </TavernDialog>
  </div>
</template>

<script setup lang="ts">
import { sameAvatar, type Avatar } from '#shared/tavern/avatar'
import { CHARACTER_FIELDS, type Character, type Skill } from '#shared/tavern/character'
import { CHEATS, cheatBlocked, cheatNote, cheatTargets, type CheatDef } from '#shared/tavern/cheats'
import { drinkById, DS_MAX, MAX_FAKE_STAGE, type NextSave, STAGES } from '#shared/tavern/drinking'
import type { DmSeat, DmView } from '#shared/tavern/views'

// The DM's screen: room code, round controls, NPC choices, real scores and secret alerts.
// For now this is also the shared screen everyone watches, which is handy for testing. The last
// build step moves everything but the table onto the DM's own phone (README "Tavern Games").
const props = defineProps<{ view: DmView, code: string }>()
const emit = defineEmits<{ act: [action: object] }>()
const act = (a: object) => emit('act', a)
const { share, say } = useScheduleActions()

const qr = ref('')
const host = ref('')
const joinUrl = computed(() => `${host.value ? location.origin : ''}/tavern/${props.code}`)
onMounted(async () => {
  host.value = location.host
  // Loaded only on the DM's screen
  const QRCode = await import('qrcode')
  qr.value = await QRCode.toDataURL(joinUrl.value, { width: 320, margin: 2 })
})

const drink = computed(() => drinkById(props.view.drink))
const name = (id: string) => props.view.seats.find(s => s.id === id)?.name ?? ''

const npcOffers = computed(() => props.view.seats
  .filter(s => s.npc && !s.out)
  .flatMap(npc => npc.offerIds.map(from => ({ npc, from }))))
const npcVoters = computed(() => props.view.vote
  ? props.view.seats.filter(s => s.npc && !s.passedOut && s.vote === null)
  : [])

function nextText(s: DmSeat) {
  return s.advantageNext && s.disadvantageNext ? 'advantage and disadvantage cancel' : s.advantageNext ? 'advantage' : s.disadvantageNext ? 'disadvantage' : ''
}

// The DM corrects a character mid-game: numbers, Drunk Score and their next save (Jordan, 2026-12-21)
const NEXT_SAVES: { label: string, value: NextSave }[] = [
  { label: 'Normal', value: 'normal' },
  { label: 'Advantage', value: 'advantage' },
  { label: 'Disadvantage', value: 'disadvantage' },
]
const editFields = [{ key: 'ds', label: 'Drunk Score', min: 0, max: DS_MAX }, ...CHARACTER_FIELDS]
const formId = useId()
const editOpen = ref(false)
const editing = ref<DmSeat | null>(null)
const editValues = ref<Record<string, number | string>>({})
const editErrors = ref<Record<string, string>>({})
const editNext = ref<NextSave>('normal')

function openEdit(s: DmSeat) {
  editing.value = s
  editValues.value = { ds: s.ds, ...Object.fromEntries(CHARACTER_FIELDS.map(f => [f.key, s.character[f.key]])) }
  editErrors.value = {}
  editNext.value = s.advantageNext === s.disadvantageNext ? 'normal' : s.advantageNext ? 'advantage' : 'disadvantage'
  editOpen.value = true
}

function saveEdit() {
  const errors: Record<string, string> = {}
  for (const f of editFields) {
    const v = editValues.value[f.key]
    if (typeof v !== 'number' || !Number.isInteger(v) || v < f.min || v > f.max) errors[f.key] = `A whole number from ${f.min} to ${f.max}.`
  }
  editErrors.value = errors
  const bad = editFields.find(f => errors[f.key])
  if (bad) {
    document.getElementById(`${formId}-${bad.key}`)?.focus()
    return
  }
  const { ds, ...numbers } = editValues.value
  act({ type: 'edit-seat', seat: editing.value!.id, ds, numbers, next: editNext.value })
  editOpen.value = false
}

// The DM cheats for NPCs, with the same cheats and checks as a player (Jordan, 2026-12-21)
const cheatOpen = ref(false)
const cheaterId = ref('')
const cheater = computed(() => props.view.seats.find(s => s.id === cheaterId.value) ?? null)
const cheatId = ref('')
const cheatSkill = ref<Skill>('sleight')
const cheatTarget = ref('')
const cheatStage = ref(0)
const blockedFor = (s: DmSeat) => (c: CheatDef) =>
  cheatBlocked(c, props.view.phase, s.out, s.cheatsThisRound[c.id] ?? 0, cheatTargets(c, props.view.board, s.id).length)
const cheatItems = computed(() => {
  const s = cheater.value
  if (!s) return []
  const blocked = blockedFor(s)
  return CHEATS.map(c => ({ label: c.label, value: c.id, description: blocked(c) ?? cheatNote(c), disabled: !!blocked(c) }))
})
const cheat = computed(() => {
  const s = cheater.value
  const c = CHEATS.find(x => x.id === cheatId.value)
  return s && c && !blockedFor(s)(c) ? c : null
})
// Picking a cheat starts its choices fresh, like a player's dialog does
function freshChoices() {
  const c = cheat.value
  const s = cheater.value
  if (!c || !s) return
  cheatSkill.value = c.skills[0]!
  cheatTarget.value = cheatTargets(c, props.view.board, s.id)[0]?.value ?? ''
  cheatStage.value = Math.min(s.stage, MAX_FAKE_STAGE)
}
watch(cheatId, freshChoices)

function openCheat(s: DmSeat) {
  cheaterId.value = s.id
  cheatId.value = CHEATS.find(c => !blockedFor(s)(c))?.id ?? ''
  freshChoices()
  cheatOpen.value = true
}

function tryCheat() {
  if (!cheat.value || !cheater.value) return
  act({ type: 'npc-cheat', seat: cheater.value.id, cheat: cheat.value.id, skill: cheatSkill.value, target: cheatTarget.value, stage: cheatStage.value })
  cheatOpen.value = false
}

function mugText(s: DmSeat) {
  return [s.mug.spiked && 'spiked', s.mug.watered && 'watered down'].filter(Boolean).join(', ')
}

const statusText = computed(() => {
  const v = props.view
  if (v.phase === 'over') {
    if (v.result?.ended) return 'You ended the game.'
    if (v.result?.allLost) return 'Everyone left went down in the same round. They all lose.'
    return `${v.result?.winners.map(name).join(', ')} wins!`
  }
  if (v.vote) return `Vote: switch to ${drinkById(v.vote.drink).name}? ${v.vote.voted.length} of ${v.vote.voters.length} have voted.`
  const joined = v.seats.filter(s => s.claimed).length
  if (v.phase === 'lobby') return `${joined} player${joined === 1 ? '' : 's'} joined. Start when everyone's in.`
  if (v.phase === 'between') return `Round ${v.round} is done.`
  const waiting = v.seats.filter(s => (s.npc || s.claimed) && !s.out && (!s.drank || s.offerIds.length)).map(s => s.name)
  return `Round ${v.round}. Waiting on ${waiting.join(', ')}.`
})

function end() {
  if (window.confirm('End the game with no winner?')) act({ type: 'end' })
}

// Looks players pick when they join are saved back onto the party, so they keep them every game
// (spec "Avatars"). Only the DM's screen can do it: it's the one signed in.
const saved = new Map<string, Avatar>()
onMounted(async () => {
  try {
    for (const c of await $fetch<Character[]>('/api/tavern/party')) saved.set(c.id, c.avatar)
  }
  catch {
    // Not reachable right now: looks just aren't saved back this game
  }
})
watch(() => props.view.seats, async (seats) => {
  const changed: Record<string, Avatar> = {}
  for (const s of seats) {
    if (s.partyId && s.claimed && saved.has(s.partyId) && !sameAvatar(saved.get(s.partyId), s.character.avatar))
      changed[s.partyId] = s.character.avatar
  }
  if (!Object.keys(changed).length) return
  for (const [id, a] of Object.entries(changed)) saved.set(id, a)
  try {
    await $fetch('/api/tavern/party/avatars', { method: 'PUT', body: changed })
  }
  catch (e) { say(errorText(e), 'error') }
})
</script>
