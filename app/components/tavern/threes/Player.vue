<template>
  <TavernPhone v-model="tab" label="You" :notices="notices" :tabs="TABS">
    <template #top>
      <div class="flex flex-wrap items-baseline justify-between gap-x-4">
        <p class="name">{{ you.character.name }}</p>
        <p v-if="turn.kept.length" class="score">{{ pointsText(threesScore(turn.kept)) }}</p>
      </div>
      <p class="!my-0 text-highlighted" role="status">{{ turnText }}</p>
    </template>

    <template #notice="{ notice }">
      <p v-if="notice.kind === 'alert'" class="!my-0 font-bold">{{ notice.text }}</p>
      <template v-else>
        <h2 class="!my-0 text-lg">You tied! How do you settle it?</h2>
        <p class="!my-1 text-sm">{{ threesTieText(view) }} A split vote is a roll-off.</p>
      </template>
    </template>
    <template #answer="{ notice }">
      <TavernButton v-if="notice.kind === 'alert'" color="neutral" variant="outline" label="Got it" @click="act({ type: 'dismiss', alert: notice.id })" />
      <template v-else>
        <TavernButton v-for="c in TIE_CHOICES" :key="c.id" color="neutral" variant="outline" :label="c.label" @click="act({ type: 'vote', choice: c.id })" />
      </template>
    </template>

    <template #turn>
      <div class="space-y-4 text-center">
        <div v-if="turn.kept.length" class="space-y-2">
          <TavernSixDice :dice="turn.kept" still small />
          <p class="!my-0 text-sm" role="status">Kept: {{ turn.kept.join(', ') }} ({{ pointsText(threesScore(turn.kept)) }}).</p>
        </div>

        <template v-if="playing">
          <!-- Hidden rather than removed between throws, so the dice are there to tumble -->
          <fieldset v-show="turn.thrown.length">
            <legend class="mx-auto mb-2 text-lg">Which dice do you keep?</legend>
            <div class="flex flex-wrap justify-center gap-3">
              <label v-for="i in left" :key="i" class="pick" :class="{ picked: picks.includes(i - 1) }">
                <TavernSixDice :dice="[turn.thrown[i - 1] ?? 1]" :rolls="you.rolls" :still="still" />
                <span class="flex items-center gap-2">
                  <input v-model="picks" type="checkbox" :value="i - 1" :aria-label="`Keep the ${turn.thrown[i - 1]}`">
                  <span aria-hidden="true">Keep</span>
                </span>
              </label>
            </div>
          </fieldset>
          <p v-if="hint" class="!my-0 text-highlighted" role="alert">{{ hint }}</p>
          <!-- One button for both steps, so keyboard focus stays put -->
          <TavernButton color="secondary" size="xl" block :label="goLabel" @click="go" />
        </template>
        <p v-if="threesWonText(view)" class="!my-0 text-sm text-muted">{{ threesWonText(view) }}</p>
      </div>
    </template>

    <template #cheats>
      <div class="space-y-3">
        <ul class="!my-0 !pl-0 list-none">
          <TavernMoveTile :title="TURN_CHEAT.label" icon="cheat" note="After a throw, before you keep any" :blocked="blocked" @go="openCheat" />
        </ul>
        <p class="!my-0 text-sm text-muted">One cheat a round: Sleight of Hand against everyone else's Passive Perception. It works either way, but anyone who catches you gets told.</p>
      </div>
    </template>

    <template #pot>
      <div class="space-y-4">
        <TavernPot :view="view" :note="threesStakeNote(view)" />
        <TavernPotForm v-if="view.phase !== 'over'" @act="act" />
      </div>
    </template>

    <TavernDialog v-model="dialogOpen" :title="TURN_CHEAT.label" :waiting="notices.length > 0">
      <p class="!my-0 text-sm">{{ TURN_CHEAT.description }}</p>
      <TavernTurnDie v-if="!blocked" v-model:die="die" v-model:to="to" :dice="turn.thrown" :turns="turns" />
      <template #actions>
        <TavernButton color="secondary" :disabled="!!blocked" :label="blocked ?? `Try it (Sleight of Hand ${you.character.sleight >= 0 ? '+' : ''}${you.character.sleight})`" @click="tryCheat" />
      </template>
    </TavernDialog>
  </TavernPhone>
</template>

<script setup lang="ts">
import { THREES_DICE, threesScore, TIE_CHOICES, TURN_CHEAT } from '#shared/tavern/threes'
import type { ThreesPlayerView, ThreesYou } from '#shared/tavern/threesViews'
import { pointsText, threesStakeNote, threesTieText, threesWaiting, threesWonText } from '~/utils/tavern/threes'

// A player's phone during Threes Away: their throw and what they keep, their cheat and the pot.
// Everyone else's progress is on the shared screen.
const props = defineProps<{ view: ThreesPlayerView }>()
const emit = defineEmits<{ act: [action: object] }>()
const act = (a: object) => emit('act', a)
const { still } = useTavernStill()

const you = computed(() => props.view.you as ThreesYou)
const turn = computed(() => you.value.turn)
const playing = computed(() => props.view.phase === 'round' && !turn.value.done)
const left = computed(() => THREES_DICE - turn.value.kept.length)

const voting = computed(() => !you.value.vote && !!props.view.tie?.some(t => t.seat === you.value.seat))
const notices = computed(() => [
  ...(voting.value ? [{ key: `vote-${you.value.rolls}`, kind: 'vote' as const }] : []),
  ...you.value.alerts.map(a => ({ key: `alert-${a.id}`, kind: 'alert' as const, ...a })),
])

const turnText = computed(() => {
  const v = props.view
  if (v.phase === 'over') return 'The game is over.'
  if (v.phase === 'lobby') return 'Waiting for the DM to start the first round.'
  if (v.phase === 'between') return 'Waiting for the DM to start the next round.'
  if (v.tie) return threesTieText(v)
  if (playing.value) return v.rolloff ? 'Roll-off! Take another turn.' : `Round ${v.round}: your turn.`
  return `Waiting for ${threesWaiting(v)}.`
})

type Tab = 'turn' | 'cheats' | 'pot'
const tab = ref<Tab>('turn')
const TABS = [
  { label: 'Dice', value: 'turn' as const, art: 'dice' as const },
  { label: 'Cheats', value: 'cheats' as const, art: 'cheat' as const },
  { label: 'Pot', value: 'pot' as const, art: 'coins' as const },
]

const picks = ref<number[]>([])
const hint = ref('')
watch(() => you.value.rolls, () => {
  picks.value = []
})
watch(picks, () => {
  hint.value = ''
})
const goLabel = computed(() => {
  if (!turn.value.thrown.length) return `Throw ${left.value} ${left.value === 1 ? 'die' : 'dice'}`
  const n = picks.value.length
  if (!n) return 'Keep'
  const points = pointsText(threesScore([...turn.value.kept, ...picks.value.map(i => turn.value.thrown[i]!)]))
  return n === left.value ? `Keep and finish with ${points}` : `Keep ${n} (makes ${points})`
})
function go() {
  if (!turn.value.thrown.length) return act({ type: 'throw' })
  if (!picks.value.length) {
    hint.value = 'Pick at least one die to keep.'
    return
  }
  act({ type: 'keep', dice: picks.value })
}

const dialogOpen = ref(false)
const { die, to, turns, reset, blocked } = useThreesCheat(() => you.value, () => props.view.phase === 'round')
function openCheat() {
  reset()
  dialogOpen.value = true
}
function tryCheat() {
  act({ type: 'cheat', die: die.value, to: to.value })
  dialogOpen.value = false
  // Where the dice show
  tab.value = 'turn'
}
</script>

<style scoped>
.pick {
  display: grid;
  justify-items: center;
  gap: 0.5rem;
  padding: 0.5rem;
  background: var(--ui-bg-elevated);
  border: 3px solid var(--ui-border-accented);
  cursor: pointer;
}
.pick.picked { border-color: var(--ui-secondary); background: var(--ui-bg-accented); }
.pick:focus-within { outline: 3px solid var(--ui-text-highlighted); outline-offset: 3px; }
.pick input { width: 1.25rem; height: 1.25rem; margin: 0; accent-color: var(--ui-secondary); }
</style>
