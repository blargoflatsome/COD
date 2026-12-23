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
        :label="view.phase === 'lobby' ? 'Start the raid' : 'Start the next round'"
        @click="act({ type: 'start-round' })"
      />
    </template>

    <template #notice="{ notice }">
      <p v-if="notice.kind === 'alert'" class="!my-0 font-bold">{{ notice.text }}</p>
      <template v-else>
        <h2 class="!my-0 text-lg">{{ notice.npc.name }} is over {{ raidLimit(notice.npc.score) }}, with {{ notice.npc.raid.total }}</h2>
        <p class="!my-1 text-sm">Cheat for them, or their outing scores 0.</p>
      </template>
    </template>
    <template #answer="{ notice }">
      <TavernButton v-if="notice.kind === 'alert'" color="neutral" variant="outline" label="Got it" @click="act({ type: 'dismiss', alert: notice.id })" />
      <template v-else>
        <TavernButton color="secondary" label="Cheat" :aria-label="`Cheat to save ${notice.npc.name}`" @click="openCheat(notice.npc)" />
        <TavernButton color="neutral" variant="outline" label="Take the 0" @click="act({ type: 'npc-accept-bust', seat: notice.npc.id })" />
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
              <span class="text-sm">{{ s.score }} of {{ TARGET }}</span>
            </div>
            <span v-if="holdingUp(s)" class="block text-sm text-muted">This outing: {{ s.raid.total }}{{ s.raid.bust ? ', over' : '' }}{{ s.raid.cheated ? ', cheated' : '' }}</span>
            <span v-if="s.last" class="block text-sm text-muted">Round {{ s.last.round }}: {{ raidText(s.last) }}</span>
            <span v-if="s.npc" class="block text-sm text-muted">Banks at {{ s.bankAt }}</span>
          </div>
          <div v-if="view.phase !== 'over'" class="flex flex-wrap gap-3">
            <TavernButton color="neutral" variant="outline" size="sm" icon="i-lucide-pencil" label="Edit" :aria-label="`Edit ${s.name}`" @click="openEdit(s)" />
            <TavernButton v-if="s.npc && holdingUp(s) && !s.raid.cheated" color="neutral" variant="outline" size="sm" icon="i-lucide-eye-off" label="Cheat" :aria-label="`Cheat as ${s.name}`" @click="openCheat(s)" />
            <TavernButton v-if="holdingUp(s)" color="neutral" variant="outline" size="sm" label="Skip" :aria-label="`Skip ${s.name}`" @click="act({ type: 'skip', seat: s.id })" />
          </div>
        </li>
      </ul>
    </template>

    <template #pot>
      <h2 class="sr-only">The pot</h2>
      <TavernPot :view="view" :note="stakeNote(view)" removable @remove="entry => act({ type: 'remove-pot', entry })" />
    </template>

    <template #log>
      <TavernLog :log="view.log" />
    </template>

    <template #game>
      <TavernGameTab :code="code" shows="the race, the pot" :over="view.phase === 'over'" @end="act({ type: 'end' })" />
    </template>

    <TavernEditDialog v-model="editOpen" :title="`Edit ${editing?.name ?? ''}`" :fields="editFields" :start="editStart" :waiting="notices.length > 0" @save="saveEdit" />

    <TavernDialog v-model="cheatOpen" :title="`${cheater?.name ?? ''} cheats`" :waiting="otherNotices">
      <template v-if="cheater">
        <p v-if="cheater.raid.throws" class="!my-0 text-sm">Outing so far: {{ cheater.raid.total }}. Last throw: {{ cheater.dice.join(', ') }}.</p>
        <URadioGroup v-model="cheatId" legend="Which cheat?" :items="cheatItems" />
        <TavernBronzeCheatFields v-if="cheat" v-model:die="die" v-model:to="to" :cheat="cheat" :usable="!blocked(cheat)" :dice="cheater.dice" :turns="turns" />
        <p class="!my-0 text-sm text-muted">Sleight of Hand against everyone else's Passive Perception. You'll see how it went in your alerts.</p>
      </template>
      <template #actions>
        <TavernButton color="secondary" :label="stop ?? 'Try it'" :disabled="!cheat || !!stop" @click="tryCheat" />
      </template>
    </TavernDialog>
  </TavernPhone>
</template>

<script setup lang="ts">
import { BANK_AT, BRONZE_CHEATS, raidLimit, TARGET } from '#shared/tavern/bronze'
import type { BronzeDmSeat, BronzeDmView } from '#shared/tavern/bronzeViews'
import { DICE_NUMBERS, CHARACTER_FIELDS } from '#shared/tavern/character'
import { bronzeWinText, raidText, stakeNote } from '~/utils/tavern/bronze'

// The DM's phone during Bronze Horde: who's still raiding, secret alerts, every outing's real total,
// the pot and the full log.
const props = defineProps<{ view: BronzeDmView, code: string }>()
const emit = defineEmits<{ act: [action: object] }>()
const act = (a: object) => emit('act', a)

const tab = ref<'scores' | 'pot' | 'log' | 'game'>('scores')
const TABS = [
  { label: 'Scores', value: 'scores' as const, art: 'ship' as const },
  { label: 'Pot', value: 'pot' as const, art: 'coins' as const },
  { label: 'Log', value: 'log' as const, art: 'vote' as const },
  { label: 'Game', value: 'game' as const, art: 'dice' as const },
]

// NPCs that bust hold the round up until the DM settles them, then secret alerts
const notices = computed(() => [
  ...props.view.seats.filter(s => s.npc && s.raid.bust && props.view.phase === 'round').map(npc => ({ key: `bust-${npc.id}-${props.view.round}`, kind: 'bust' as const, npc })),
  ...props.view.alerts.map(a => ({ key: `alert-${a.id}`, kind: 'alert' as const, ...a })),
])
const holdingUp = (s: BronzeDmSeat) => props.view.phase === 'round' && (s.npc || s.claimed) && !s.raid.done

// The DM cheats for NPCs, with the same cheats and checks as a player
const cheatOpen = ref(false)
const cheaterId = ref('')
const cheater = computed(() => props.view.seats.find(s => s.id === cheaterId.value) ?? null)
const { cheat, die, to, turns, stop, blocked, pick } = useBronzeCheat(() => cheater.value, () => props.view.phase === 'round')
const cheatItems = computed(() => BRONZE_CHEATS.map(c => ({ label: c.label, value: c.id, description: blocked(c) ?? (c.when === 'before' ? 'On their next throw' : 'On their last throw'), disabled: !!blocked(c) })))
const cheatId = computed({
  get: () => cheat.value?.id,
  set: id => pick(BRONZE_CHEATS.find(c => c.id === id) ?? null),
})
// The bust being answered in this window doesn't count as something else waiting
const otherNotices = computed(() => notices.value.some(n => n.kind === 'alert' || n.npc.id !== cheaterId.value))
function openCheat(s: BronzeDmSeat) {
  cheaterId.value = s.id
  pick(BRONZE_CHEATS.find(c => !blocked(c)) ?? null)
  cheatOpen.value = true
}
function tryCheat() {
  act({ type: 'npc-cheat', seat: cheaterId.value, cheat: cheatId.value, die: die.value, to: to.value })
  cheatOpen.value = false
}

const statusText = computed(() => {
  const v = props.view
  if (v.phase === 'over') return v.result?.ended ? 'You ended the game.' : bronzeWinText(v)
  const joined = v.seats.filter(s => s.claimed).length
  if (v.phase === 'lobby') return `${joined} player${joined === 1 ? '' : 's'} joined. Start when everyone's in.`
  if (v.phase === 'between') return 'No players are in, so start each round yourself.'
  return `Still raiding: ${new Intl.ListFormat('en').format(v.seats.filter(holdingUp).map(s => s.name))}.`
})

const editOpen = ref(false)
const editing = ref<BronzeDmSeat | null>(null)
const editFields = computed(() => [
  { key: 'score', label: 'Score', min: 0, max: TARGET - 1 },
  ...(editing.value?.npc ? [{ key: 'bankAt', label: 'Banks at', min: BANK_AT.min, max: BANK_AT.max }] : []),
  ...CHARACTER_FIELDS.filter(f => DICE_NUMBERS.includes(f.key)),
])
const editStart = computed<Record<string, number>>(() => {
  const s = editing.value
  return s ? { score: s.score, bankAt: s.bankAt, ...Object.fromEntries(DICE_NUMBERS.map(k => [k, s.character[k]])) } : {}
})
function openEdit(s: BronzeDmSeat) {
  editing.value = s
  editOpen.value = true
}
function saveEdit({ score, bankAt, ...numbers }: Record<string, number>) {
  act({ type: 'edit-seat', seat: editing.value!.id, score, bankAt, numbers })
}

useSaveLooks(() => props.view.seats)
</script>
