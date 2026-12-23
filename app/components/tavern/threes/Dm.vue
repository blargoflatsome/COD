<template>
  <TavernPhone v-model="tab" label="The game" :notices="notices" :tabs="TABS">
    <template #top>
      <div class="flex flex-wrap items-baseline justify-between gap-x-4">
        <p class="name">{{ tavernRoundText(view) }}</p>
        <p class="score">Room {{ code }}</p>
      </div>
      <p class="!my-0 text-highlighted" role="status">{{ statusText }}</p>
      <form v-if="view.phase === 'lobby' || view.phase === 'between'" class="grid gap-3" novalidate @submit.prevent="startRound">
        <UFormField label="Stake" :error="stakeError || undefined" help="Gold each person puts in this round. 0 for none.">
          <UInput :id="stakeId" v-model.number="stake" type="number" inputmode="numeric" min="0" :max="STAKE_MAX" class="w-full" />
        </UFormField>
        <TavernButton type="submit" color="secondary" size="lg" block :label="view.phase === 'lobby' ? 'Start the first round' : 'Start the next round'" />
      </form>
      <TavernButton v-if="view.tie" color="neutral" variant="outline" block label="Close the vote now" @click="act({ type: 'close-vote' })" />
    </template>

    <template #notice="{ notice }">
      <p v-if="notice.kind === 'alert'" class="!my-0 font-bold">{{ notice.text }}</p>
      <h2 v-else class="!my-0 text-lg">{{ notice.npc.name }} tied: how do they vote?</h2>
    </template>
    <template #answer="{ notice }">
      <TavernButton v-if="notice.kind === 'alert'" color="neutral" variant="outline" label="Got it" @click="act({ type: 'dismiss', alert: notice.id })" />
      <template v-else>
        <TavernButton v-for="c in TIE_CHOICES" :key="c.id" color="neutral" variant="outline" :label="c.label" @click="act({ type: 'npc-vote', seat: notice.npc.id, choice: c.id })" />
      </template>
    </template>

    <template #scores>
      <h2 class="sr-only">Scores</h2>
      <ul class="!my-0 divide-y divide-default !pl-0 list-none">
        <li v-for="s in view.seats" :key="s.id" class="!my-0 space-y-2 py-3 first:pt-0">
          <div>
            <div class="flex flex-wrap items-baseline justify-between gap-x-3">
              <span>
                <strong class="text-highlighted">{{ s.name }}</strong>
                <UBadge v-if="s.npc" class="ml-2" color="neutral" variant="outline" label="NPC" />
                <UBadge v-else-if="!s.claimed" class="ml-2" color="neutral" variant="outline" label="Not joined" />
              </span>
              <span v-if="s.npc || s.claimed" class="text-sm">{{ threesStatus(view, s) }}</span>
            </div>
            <span v-if="s.turn.kept.length" class="block text-sm text-muted">Kept: {{ s.turn.kept.join(', ') }} ({{ pointsText(threesScore(s.turn.kept)) }})</span>
            <span v-if="s.turn.thrown.length" class="block text-sm text-muted">On the table: {{ s.turn.thrown.join(', ') }}</span>
            <span v-if="s.turn.cheated" class="block text-sm text-muted">Cheated this round</span>
          </div>
          <div v-if="view.phase !== 'over'" class="flex flex-wrap gap-3">
            <TavernButton color="neutral" variant="outline" size="sm" icon="i-lucide-pencil" label="Edit" :aria-label="`Edit ${s.name}`" @click="openEdit(s)" />
            <TavernButton v-if="s.npc && holdingUp(s) && !s.turn.cheated" color="neutral" variant="outline" size="sm" icon="i-lucide-eye-off" label="Cheat" :aria-label="`Cheat as ${s.name}`" @click="openCheat(s)" />
            <TavernButton v-if="holdingUp(s)" color="neutral" variant="outline" size="sm" label="Skip" :aria-label="`Skip ${s.name}`" @click="act({ type: 'skip', seat: s.id })" />
          </div>
        </li>
      </ul>
    </template>

    <template #pot>
      <h2 class="sr-only">The pot</h2>
      <TavernPot :view="view" :note="threesStakeNote(view)" removable @remove="entry => act({ type: 'remove-pot', entry })" />
    </template>

    <template #log>
      <TavernLog :log="view.log" />
    </template>

    <template #game>
      <TavernGameTab :code="code" shows="the dice table, the pot" :over="view.phase === 'over'" @end="act({ type: 'end' })" />
    </template>

    <TavernEditDialog v-model="editOpen" :title="`Edit ${editing?.name ?? ''}`" :fields="EDIT_FIELDS" :start="editStart" :waiting="notices.length > 0" @save="numbers => act({ type: 'edit-seat', seat: editing!.id, numbers })" />

    <TavernDialog v-model="cheatOpen" :title="`${cheater?.name ?? ''} cheats`" :waiting="notices.length > 0">
      <p class="!my-0 text-sm">{{ TURN_CHEAT.label }}: Sleight of Hand against everyone else's Passive Perception. You'll see how it went in your alerts.</p>
      <TavernTurnDie v-if="cheater && !blocked" v-model:die="die" v-model:to="to" :dice="cheater.turn.thrown" :turns="turns" />
      <template #actions>
        <TavernButton color="secondary" :label="blocked ?? 'Try it'" :disabled="!!blocked" @click="tryCheat" />
      </template>
    </TavernDialog>
  </TavernPhone>
</template>

<script setup lang="ts">
import { CHARACTER_FIELDS, DICE_NUMBERS } from '#shared/tavern/character'
import { potLine, STAKE_MAX } from '#shared/tavern/pot'
import { threesScore, TIE_CHOICES, TURN_CHEAT } from '#shared/tavern/threes'
import type { ThreesDmSeat, ThreesDmView } from '#shared/tavern/threesViews'
import { pointsText, threesStakeNote, threesStatus, threesTieText, threesWaiting, threesWonText } from '~/utils/tavern/threes'

// The DM's phone during Threes Away: the stake and the next round, NPCs' votes, secret alerts,
// everyone's real dice, the pot and the full log.
const props = defineProps<{ view: ThreesDmView, code: string }>()
const emit = defineEmits<{ act: [action: object] }>()
const act = (a: object) => emit('act', a)

const tab = ref<'scores' | 'pot' | 'log' | 'game'>('scores')
const TABS = [
  { label: 'Scores', value: 'scores' as const, art: 'mug' as const },
  { label: 'Pot', value: 'pot' as const, art: 'coins' as const },
  { label: 'Log', value: 'log' as const, art: 'vote' as const },
  { label: 'Game', value: 'game' as const, art: 'dice' as const },
]

const notices = computed(() => [
  ...props.view.seats.filter(s => s.npc && props.view.tie?.some(t => t.seat === s.id && !t.voted)).map(npc => ({ key: `vote-${npc.id}`, kind: 'vote' as const, npc })),
  ...props.view.alerts.map(a => ({ key: `alert-${a.id}`, kind: 'alert' as const, ...a })),
])
const holdingUp = (s: ThreesDmSeat) => props.view.phase === 'round' && (s.npc || s.claimed) && !s.turn.done

const statusText = computed(() => {
  const v = props.view
  if (v.phase === 'over') return `You ended the game.${potLine(v) ? ` Still in the pot: ${potLine(v)}.` : ''}`
  if (v.phase === 'lobby') {
    const joined = v.seats.filter(s => s.claimed).length
    return `${joined} player${joined === 1 ? '' : 's'} joined. Start when everyone's in.`
  }
  if (v.phase === 'between') return v.won?.round === v.round ? threesWonText(v) : potLine(v) ? `Nobody won. Carried over: ${potLine(v)}.` : 'Nobody won this round.'
  return v.tie ? threesTieText(v) : `${v.rolloff ? 'Roll-off. ' : ''}Still playing: ${threesWaiting(v)}.`
})

const stakeId = useId()
const stake = ref<number | string>(props.view.stake)
const stakeError = ref('')
function startRound() {
  const s = stake.value
  const ok = typeof s === 'number' && Number.isInteger(s) && s >= 0 && s <= STAKE_MAX
  stakeError.value = ok ? '' : `A whole number from 0 to ${STAKE_MAX.toLocaleString('en')}.`
  if (ok) act({ type: 'start-round', stake: s })
  else document.getElementById(stakeId)?.focus()
}

// The DM cheats for NPCs, with the same cheat and check as a player
const cheatOpen = ref(false)
const cheaterId = ref('')
const cheater = computed(() => props.view.seats.find(s => s.id === cheaterId.value) ?? null)
const { die, to, turns, reset, blocked } = useThreesCheat(() => cheater.value, () => props.view.phase === 'round')
function openCheat(s: ThreesDmSeat) {
  cheaterId.value = s.id
  reset()
  cheatOpen.value = true
}
function tryCheat() {
  act({ type: 'npc-cheat', seat: cheaterId.value, die: die.value, to: to.value })
  cheatOpen.value = false
}

const EDIT_FIELDS = CHARACTER_FIELDS.filter(f => DICE_NUMBERS.includes(f.key))
const editOpen = ref(false)
const editing = ref<ThreesDmSeat | null>(null)
const editStart = computed<Record<string, number>>(() => {
  const s = editing.value
  return s ? Object.fromEntries(DICE_NUMBERS.map(k => [k, s.character[k]])) : {}
})
function openEdit(s: ThreesDmSeat) {
  editing.value = s
  editOpen.value = true
}

useSaveLooks(() => props.view.seats)
</script>
