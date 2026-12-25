<template>
  <TavernPhone v-model="tab" label="The game" :notices="notices" :tabs="TABS">
    <template #top>
      <div class="flex flex-wrap items-baseline justify-between gap-x-4">
        <p class="name">{{ tavernRoundText(view) }}</p>
        <p class="score">Room {{ code }}</p>
      </div>
      <p class="!my-0 text-highlighted" role="status">{{ statusText }}</p>
      <TavernButton
        v-if="view.phase === 'lobby' || view.phase === 'between'"
        color="secondary"
        size="lg"
        block
        :label="view.phase === 'lobby' ? 'Start the game' : 'Start the next round'"
        @click="act({ type: 'start-round' })"
      />
    </template>

    <template #notice="{ notice }">
      <p class="!my-0 font-bold">{{ notice.text }}</p>
    </template>
    <template #answer="{ notice }">
      <TavernButton color="neutral" variant="outline" label="Got it" @click="act({ type: 'dismiss', alert: notice.id })" />
    </template>

    <template #scores>
      <h2 class="sr-only">Scores</h2>
      <ul class="!my-0 divide-y divide-default !pl-0 list-none">
        <li v-for="{ s, score, lines, waiting } in rows" :key="s.id" class="!my-0 space-y-2 py-3 first:pt-0">
          <div>
            <div class="flex flex-wrap items-baseline justify-between gap-x-3">
              <span class="min-w-0 wrap-anywhere">
                <strong class="text-highlighted">{{ s.name }}</strong>
                <UBadge v-if="s.npc" class="ml-2" color="neutral" variant="outline" label="NPC" />
                <UBadge v-else-if="!s.claimed" class="ml-2" color="neutral" variant="outline" label="Not joined" />
              </span>
              <span class="text-sm">{{ score }}, {{ nudgesText(s.nudges) }}</span>
            </div>
            <span v-for="line in lines" :key="line" class="block text-sm text-muted">{{ line }}</span>
            <span v-if="s.used.length" class="block text-sm text-muted">Cheats used: {{ s.used.map(cheatLabel).join(', ') }}</span>
          </div>
          <div v-if="view.phase !== 'over'" class="flex flex-wrap gap-3">
            <TavernButton color="neutral" variant="outline" size="sm" icon="i-lucide-pencil" label="Edit" :aria-label="`Edit ${s.name}`" @click="openEdit(s.id)" />
            <TavernButton v-if="waiting" color="neutral" variant="outline" size="sm" label="Skip" :aria-label="`Skip ${s.name}`" @click="act({ type: 'skip', seat: s.id })" />
          </div>
        </li>
      </ul>
    </template>

    <template #pot>
      <h2 class="sr-only">The pot</h2>
      <TavernPot :view="view" :note="dartsStakeNote(view)" removable @remove="entry => act({ type: 'remove-pot', entry })" />
    </template>

    <template #log>
      <TavernLog :log="view.log" />
    </template>

    <template #game>
      <TavernGameTab :code="code" shows="the dartboard, the pot" :over="view.phase === 'over'" @end="act({ type: 'end' })" />
    </template>

    <TavernEditDialog v-model="editOpen" :title="`Edit ${editing?.name ?? ''}`" :fields="editFields" :start="editStart" :waiting="notices.length > 0" @save="saveEdit" />
  </TavernPhone>
</template>

<script setup lang="ts">
import { CHARACTER_FIELDS, DARTS_NUMBERS } from '#shared/tavern/character'
import { DARTS_CHEATS, dartText, NUDGES_MAX, type DartsCheatId } from '#shared/tavern/darts'
import type { GroupingDmView, X01DmView } from '#shared/tavern/dartsViews'
import { groupSize, ROUNDS_TO_WIN, wedgesText } from '#shared/tavern/grouping'
import { START } from '#shared/tavern/x01'
import { dartsStakeNote, dartsWaiting, dartsWinText, nudgesText } from '~/utils/tavern/darts'

// The DM's phone in both darts games: who's up, secret alerts, everyone's real darts, the pot and the log
const props = defineProps<{ view: X01DmView | GroupingDmView, code: string }>()
const emit = defineEmits<{ act: [action: object] }>()
const act = (a: object) => emit('act', a)

const tab = ref<'scores' | 'pot' | 'log' | 'game'>('scores')
const TABS = [
  { label: 'Scores', value: 'scores' as const, art: 'target' as const },
  { label: 'Pot', value: 'pot' as const, art: 'coins' as const },
  { label: 'Log', value: 'log' as const, art: 'vote' as const },
  { label: 'Game', value: 'game' as const, art: 'dice' as const },
]
const notices = computed(() => props.view.alerts.map(a => ({ key: `alert-${a.id}`, ...a })))
const cheatLabel = (id: DartsCheatId) => DARTS_CHEATS.find(c => c.id === id)!.label

const rows = computed(() => {
  const v = props.view
  if (v.game === 'x01') {
    return v.seats.map(s => ({
      s,
      score: `${s.left} left`,
      waiting: v.phase === 'round' && v.turn === s.id,
      lines: [
        s.darts.length ? `Last turn: ${s.darts.map(dartText).join(', ')}${s.bust ? '. Bust' : ''}` : '',
        s.thrown ? `Just threw ${dartText(s.thrown)}` : '',
        s.heckled ? 'Heckled' : '',
      ].filter(Boolean),
    }))
  }
  return v.seats.map(s => ({
    s,
    score: `Won ${s.wins} of ${ROUNDS_TO_WIN}`,
    waiting: s.waiting,
    lines: [
      s.thrown.length ? `This round: ${s.thrown.join(', ')} (${wedgesText(groupSize(s.thrown))})${s.spend === null ? '' : `, spending ${nudgesText(s.spend)}`}` : '',
      s.heckled ? 'Heckled' : '',
      s.last ? `Round ${s.last.round}: ${wedgesText(s.last.size)} after ${nudgesText(s.last.spent)}${s.last.won ? ', won' : ''}` : '',
    ].filter(Boolean),
  }))
})

const statusText = computed(() => {
  const v = props.view
  if (v.phase === 'over') return v.result?.ended ? 'You ended the game.' : dartsWinText(v)
  const joined = v.seats.filter(s => s.claimed).length
  if (v.phase === 'lobby') return `${joined} player${joined === 1 ? '' : 's'} joined. Start when everyone's in.`
  if (v.phase === 'between') return 'No players are in, so start each round yourself.'
  return `Waiting for ${dartsWaiting(v)}.`
})

const editOpen = ref(false)
const editingId = ref('')
const editing = computed(() => rows.value.find(r => r.s.id === editingId.value)?.s)
const editFields = computed(() => [
  props.view.game === 'x01' ? { key: 'left', label: 'Left', min: 1, max: START } : { key: 'wins', label: 'Rounds won', min: 0, max: ROUNDS_TO_WIN - 1 },
  { key: 'nudges', label: 'Nudges', min: 0, max: NUDGES_MAX },
  ...CHARACTER_FIELDS.filter(f => DARTS_NUMBERS.includes(f.key)),
])
const editStart = computed<Record<string, number>>(() => {
  const s = editing.value
  if (!s) return {}
  return { ...('left' in s ? { left: s.left } : { wins: s.wins }), nudges: s.nudges, ...Object.fromEntries(DARTS_NUMBERS.map(k => [k, s.character[k]])) }
})
function openEdit(id: string) {
  editingId.value = id
  editOpen.value = true
}
function saveEdit({ left, wins, nudges, ...numbers }: Record<string, number>) {
  act({ type: 'edit-seat', seat: editingId.value, left, wins, nudges, numbers })
}

useSaveLooks(() => props.view.seats)
</script>
