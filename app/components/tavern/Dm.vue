<template>
  <TavernPhone v-model="tab" label="The game" :notices="notices" :tabs="TABS">
    <template #top>
      <div class="flex flex-wrap items-baseline justify-between gap-x-4">
        <p class="name">{{ roundText }}</p>
        <p class="score">Room {{ code }}</p>
      </div>
      <p class="!my-0 text-sm text-muted">The drink: {{ drinkLabel(drink) }}</p>
      <p class="!my-0 text-highlighted" role="status">{{ statusText }}</p>
      <TavernButton
        v-if="view.vote"
        color="neutral"
        variant="outline"
        block
        label="Close the vote now"
        @click="act({ type: 'close-vote' })"
      />
      <TavernButton
        v-else-if="view.phase === 'lobby' || view.phase === 'between'"
        color="secondary"
        size="lg"
        block
        icon="i-lucide-beer"
        :label="view.phase === 'lobby' ? 'Start the first round' : 'Start the next round'"
        @click="act({ type: 'start-round' })"
      />
    </template>

    <template #notice="{ notice }">
      <p v-if="notice.kind === 'alert'" class="!my-0 font-bold">{{ notice.alert.text }}</p>
      <h2 v-else-if="notice.kind === 'offer'" class="!my-0 text-lg">{{ name(notice.from) }} bought {{ notice.npc.name }} a round</h2>
      <h2 v-else class="!my-0 text-lg">{{ notice.npc.name }}: switch to {{ drinkById(notice.vote.drink).name }}?</h2>
    </template>

    <template #answer="{ notice }">
      <TavernButton v-if="notice.kind === 'alert'" color="neutral" variant="outline" label="Got it" @click="act({ type: 'dismiss', alert: notice.alert.id })" />
      <template v-else-if="notice.kind === 'offer'">
        <TavernButton color="secondary" label="Chug it" @click="act({ type: 'npc-answer', seat: notice.npc.id, from: notice.from, accept: true })" />
        <TavernButton color="neutral" variant="outline" label="Refuse" @click="act({ type: 'npc-answer', seat: notice.npc.id, from: notice.from, accept: false })" />
      </template>
      <template v-else>
        <TavernButton color="secondary" label="Vote yes" @click="act({ type: 'npc-vote', seat: notice.npc.id, yes: true })" />
        <TavernButton color="neutral" variant="outline" label="Vote no" @click="act({ type: 'npc-vote', seat: notice.npc.id, yes: false })" />
      </template>
    </template>

    <template #scores>
      <h2 class="sr-only">Real scores</h2>
      <ul class="!my-0 divide-y divide-default !pl-0 list-none">
        <li v-for="s in view.seats" :key="s.id" class="!my-0 space-y-2 py-3 first:pt-0">
          <div>
            <div class="flex flex-wrap items-baseline justify-between gap-x-3">
              <span>
                <strong class="text-highlighted">{{ s.name }}</strong>
                <UBadge v-if="s.npc" class="ml-2" color="neutral" variant="outline" label="NPC" />
                <UBadge v-else-if="!s.claimed" class="ml-2" color="neutral" variant="outline" label="Not joined" />
              </span>
              <span class="text-sm">Drunk Score {{ s.ds }}: {{ STAGES[s.stage]!.look }}</span>
            </div>
            <span v-if="s.lie !== null" class="block text-sm text-muted">Faking: others see “{{ STAGES[s.lie]!.look }}”</span>
            <span v-if="mugText(s)" class="block text-sm text-muted">Mug: {{ mugText(s) }}</span>
            <span v-if="s.lastSave" class="block text-sm text-muted">Last save: {{ s.lastSave.total }} vs {{ s.lastSave.dc }}, {{ s.lastSave.passed ? 'kept it down' : `+${s.lastSave.points}` }}</span>
            <span v-if="nextText(s)" class="block text-sm text-muted">Next save: {{ nextText(s) }}</span>
          </div>
          <div class="flex flex-wrap gap-3">
            <TavernButton v-for="b in seatButtons(s)" :key="b.label" color="neutral" variant="outline" size="sm" :icon="b.icon" :label="b.label" :aria-label="b.name" @click="b.go" />
          </div>
        </li>
      </ul>
    </template>

    <template #log>
      <h2 class="sr-only">What happened</h2>
      <ol class="!my-0 space-y-1 !pl-0 text-sm list-none" aria-label="Game log, newest first">
        <li v-for="l in [...view.log].reverse()" :key="l.id" class="!my-0">
          <span class="text-muted">{{ l.round ? `R${l.round}` : 'Start' }}</span> {{ l.text }}
        </li>
      </ol>
    </template>

    <template #game>
      <div class="grid justify-items-start gap-3">
        <h2 class="!my-0 text-lg">The shared screen</h2>
        <p class="!my-0 text-sm">On the screen everyone watches, go to {{ host }}/tavern, type <strong>{{ code }}</strong> and choose Shared screen. It shows the bar and the code players join with, and none of your secrets.</p>
        <TavernButton v-if="view.phase !== 'over'" color="neutral" variant="outline" label="End the game" @click="end" />
      </div>
    </template>

    <TavernDialog v-model="editOpen" :title="`Edit ${editing?.name ?? ''}`" :waiting="notices.length > 0">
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

    <TavernDialog v-model="cheatOpen" :title="`${cheater?.name ?? ''} cheats`" :waiting="notices.length > 0">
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
  </TavernPhone>
</template>

<script setup lang="ts">
import { sameAvatar, type Avatar } from '#shared/tavern/avatar'
import { CHARACTER_FIELDS, type Character, type Skill } from '#shared/tavern/character'
import { CHEATS, cheatBlocked, cheatNote, cheatTargets, type CheatDef } from '#shared/tavern/cheats'
import { drinkById, DS_MAX, MAX_FAKE_STAGE, type Alert, type NextSave, STAGES } from '#shared/tavern/drinking'
import type { DmSeat, DmView, VoteView } from '#shared/tavern/views'

// The DM's phone: round controls and status at the top, NPC choices and secret alerts as notices,
// then the real scores and the full log. It's full of secrets, so the bar and the room's QR code
// are on their own page for the shared screen (pages/tavern/[code]/screen.vue).
const props = defineProps<{ view: DmView, code: string }>()
const emit = defineEmits<{ act: [action: object] }>()
const act = (a: object) => emit('act', a)
const { say } = useScheduleActions()

const tab = ref<'scores' | 'log' | 'game'>('scores')
const TABS = [
  { label: 'Scores', value: 'scores' as const, art: 'mug' as const },
  { label: 'Log', value: 'log' as const, art: 'vote' as const },
  { label: 'Game', value: 'game' as const, art: 'chug' as const },
]
const { host } = useRequestURL()

const drink = computed(() => drinkById(props.view.drink))
const name = (id: string) => props.view.seats.find(s => s.id === id)?.name ?? ''

// Everything waiting for the DM: answers for the NPCs, then secret alerts
type Notice = { key: string } & (
  | { kind: 'alert', alert: Alert }
  | { kind: 'offer', npc: DmSeat, from: string }
  | { kind: 'vote', npc: DmSeat, vote: VoteView }
)
const notices = computed<Notice[]>(() => {
  const { seats, vote, alerts } = props.view
  const npcs = seats.filter(s => s.npc)
  return [
    ...npcs.filter(s => !s.out).flatMap(npc => npc.offerIds.map(from => ({ key: `offer-${npc.id}-${from}`, kind: 'offer' as const, npc, from }))),
    ...(vote ? npcs.filter(s => !s.passedOut && s.vote === null).map(npc => ({ key: `vote-${npc.id}-${vote.by}-${vote.drink}`, kind: 'vote' as const, npc, vote })) : []),
    ...alerts.map(alert => ({ key: `alert-${alert.id}`, kind: 'alert' as const, alert })),
  ]
})

// Still to drink or answer a bought round this round, so the DM may need to skip them
const holdingUp = (s: DmSeat) => props.view.phase === 'round' && (s.npc || s.claimed) && !s.out && (!s.drank || s.offerIds.length > 0)

// Short labels to fit a phone; `name` says who for screen readers
function seatButtons(s: DmSeat) {
  const list: { label: string, name: string, icon?: string, go: () => void }[] = []
  const playing = props.view.phase !== 'over'
  if (playing) list.push({ label: 'Edit', name: `Edit ${s.name}`, icon: 'i-lucide-pencil', go: () => openEdit(s) })
  if (s.npc && playing && !s.passedOut) list.push({ label: 'Cheat', name: `Cheat as ${s.name}`, icon: 'i-lucide-eye-off', go: () => openCheat(s) })
  if (s.npc && s.lie !== null) list.push({ label: 'Drop the lie', name: `Drop the lie for ${s.name}`, go: () => act({ type: 'npc-drop-lie', seat: s.id }) })
  if (holdingUp(s)) list.push({ label: 'Skip', name: `Skip ${s.name}`, go: () => act({ type: 'skip', seat: s.id }) })
  return list
}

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

const roundText = computed(() => tavernRoundText(props.view))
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
  if (v.phase === 'between') return 'Start the next round when everyone\'s ready.'
  const waiting = v.seats.filter(holdingUp).map(s => s.name)
  return `Waiting on ${waiting.join(', ')}.`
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
