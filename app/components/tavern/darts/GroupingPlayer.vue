<template>
  <TavernPhone v-model="tab" label="You" :notices="notices" :tabs="TABS">
    <template #top>
      <div class="flex flex-wrap items-baseline justify-between gap-x-4">
        <p class="name"><TavernDartsKey :look="look" />{{ you.character.name }}</p>
        <p class="score">Won {{ you.wins }} of {{ ROUNDS_TO_WIN }}</p>
      </div>
      <p class="!my-0 text-highlighted" role="status">{{ turnText }}</p>
      <p class="!my-0 text-sm">{{ nudgesText(you.nudges) }} for the rest of the game.{{ you.heckled ? ' Heckled: you can\'t spend any this round.' : '' }}</p>
    </template>

    <template #notice="{ notice }">
      <p class="!my-0 font-bold">{{ notice.text }}</p>
    </template>
    <template #answer="{ notice }">
      <TavernButton color="neutral" variant="outline" label="Got it" @click="act({ type: 'dismiss', alert: notice.id })" />
    </template>

    <template #turn>
      <div class="grid gap-4 text-center">
        <template v-if="playing && you.darts.length">
          <TavernDartsDartboard :darts="asDarts(you.darts)" :look="look" :throw-key="you.rolls" :still="still" class="mx-auto max-w-60" />
          <p class="!my-0" role="status">{{ you.darts.join(', ') }}: your group is {{ wedgesText(size) }}.</p>
        </template>

        <template v-if="playing && view.stage === 'throw'">
          <TavernButton v-if="!you.darts.length" color="secondary" size="xl" block :label="`Throw your ${DARTS} darts`" @click="act({ type: 'throw' })" />
          <TavernButton v-else-if="!you.ready" color="secondary" size="xl" block label="Show my group" @click="act({ type: 'ready' })" />
        </template>

        <template v-else-if="playing">
          <section aria-labelledby="rivals-heading">
            <h2 id="rivals-heading" class="!mt-0 !mb-1 text-lg">Who you're up against</h2>
            <ul class="!my-0 !pl-0 list-none">
              <li v-for="r in showing" :key="r.id" class="!my-0 wrap-anywhere"><strong>{{ r.name }}</strong>: {{ wedgesText(r.size!) }}, {{ r.heckled ? 'heckled' : nudgesText(r.nudges) }}</li>
            </ul>
          </section>
          <form v-if="you.spend === null" class="grid gap-3" novalidate @submit.prevent="spend">
            <UFormField label="Nudges to spend" help="Each one makes your group 1 wedge tighter. They're gone even if you lose.">
              <UInputNumber v-model="nudges" :min="0" :max="most" size="xl" class="w-full" />
            </UFormField>
            <TavernButton type="submit" color="secondary" size="xl" block :label="`Spend ${nudges ?? 0} (makes ${wedgesText(size - (nudges ?? 0))})`" />
          </form>
          <p v-else class="!my-0">You're spending {{ nudgesText(you.spend) }}, for {{ wedgesText(size - you.spend) }}. Nobody else sees until everyone has picked.</p>
        </template>

        <p v-if="you.last" class="!my-0">Round {{ you.last.round }}: you {{ you.last.won ? 'won' : 'didn\'t win' }} with {{ wedgesText(you.last.size) }}.</p>
        <p class="!my-0 text-sm text-muted">The tightest group wins the round, counting wedges the short way round the board. A tie means nobody does.</p>
      </div>
    </template>

    <template #cheats>
      <TavernDartsCheats
        game="grouping"
        :character="you.character"
        :blocked="id => groupingCheatBlocked(id, you, you.character.prof, view.phase === 'round')"
        :darts="you.darts"
        :rivals="rivals"
        :waiting="notices.length > 0"
        @act="cheat"
      />
    </template>

    <template #pot>
      <div class="space-y-4">
        <TavernPot :view="view" :note="dartsStakeNote(view)" />
        <TavernPotForm v-if="view.phase !== 'over'" @act="act" />
      </div>
    </template>
  </TavernPhone>
</template>

<script setup lang="ts">
import { DARTS } from '#shared/tavern/darts'
import type { GroupingPlayerView, GroupingYou } from '#shared/tavern/dartsViews'
import { groupingCheatBlocked, groupSize, mostSpend, ROUNDS_TO_WIN, wedgesText } from '#shared/tavern/grouping'
import { asDarts, dartsStakeNote, dartsWaiting, nudgesText } from '~/utils/tavern/darts'

// A player's phone in Closest Grouping: throw, then spend nudges in secret, their cheats and the pot
const props = defineProps<{ view: GroupingPlayerView }>()
const emit = defineEmits<{ act: [action: object] }>()
const act = (a: object) => emit('act', a)
const { still } = useTavernStill()

const you = computed(() => props.view.you as GroupingYou)
const playing = computed(() => props.view.phase === 'round' && !you.value.skipped)
const size = computed(() => groupSize(you.value.darts))
const most = computed(() => mostSpend(you.value))
const others = computed(() => props.view.board.filter(s => s.id !== you.value.seat && !s.skipped))
const showing = computed(() => others.value.filter(s => s.size !== null))
// In the throwing stage everyone can still be heckled, ready or not
const rivals = computed(() => others.value.filter(s => !s.heckled && (props.view.stage === 'throw' || s.waiting)).map(s => ({ label: `${s.name} (${nudgesText(s.nudges)})`, value: s.id })))
const look = computed(() => props.view.board.find(s => s.id === you.value.seat)?.look ?? 0)
const notices = computed(() => you.value.alerts.map(a => ({ key: `alert-${a.id}`, ...a })))

const turnText = computed(() => {
  const v = props.view
  if (v.phase === 'over') return 'The game is over.'
  if (v.phase !== 'round') return 'Waiting for the DM to start.'
  if (you.value.skipped) return 'You\'re in from the next round.'
  if (v.stage === 'throw' && !you.value.ready) return `Round ${v.round}: ${you.value.darts.length ? 'show your group when you\'re ready.' : 'your throw.'}`
  if (v.stage === 'spend' && you.value.spend === null) return 'How many nudges do you spend?'
  return `Waiting for ${dartsWaiting(v)}.`
})

const tab = ref<'turn' | 'cheats' | 'pot'>('turn')
const TABS = [
  { label: 'Darts', value: 'turn' as const, art: 'target' as const },
  { label: 'Cheats', value: 'cheats' as const, art: 'cheat' as const },
  { label: 'Pot', value: 'pot' as const, art: 'coins' as const },
]

const nudges = ref<number | null>(0)
watch(() => props.view.round, () => {
  nudges.value = 0
})
const spend = () => act({ type: 'spend', nudges: Math.min(nudges.value ?? 0, most.value) })

function cheat(a: object) {
  act(a)
  // Where the darts show
  tab.value = 'turn'
}
</script>
