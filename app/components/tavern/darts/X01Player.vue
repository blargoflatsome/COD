<template>
  <TavernPhone v-model="tab" label="You" :notices="notices" :tabs="TABS">
    <template #top>
      <div class="flex flex-wrap items-baseline justify-between gap-x-4">
        <p class="name"><TavernDartsKey :look="look" />{{ you.character.name }}</p>
        <p class="score">{{ you.left }} left</p>
      </div>
      <p class="!my-0 text-highlighted" role="status">{{ turnText }}</p>
      <p class="!my-0 text-sm">{{ nudgesText(you.nudges) }} for the rest of the game.{{ you.heckled ? ' Heckled: you can\'t nudge your next dart.' : '' }}</p>
    </template>

    <template #notice="{ notice }">
      <p class="!my-0 font-bold">{{ notice.text }}</p>
    </template>
    <template #answer="{ notice }">
      <TavernButton color="neutral" variant="outline" label="Got it" @click="act({ type: 'dismiss', alert: notice.id })" />
    </template>

    <template #turn>
      <div class="grid gap-4 text-center">
        <template v-if="myTurn">
          <template v-if="you.thrown && spot">
            <TavernDartsDartboard :darts="[spot]" :look="look" :throw-key="you.rolls" :still="still" class="mx-auto max-w-60" />
            <p class="!my-0" role="status">You rolled {{ you.thrown.number }} and {{ you.thrown.ring }}: {{ dartText(you.thrown) }}.</p>
            <p v-if="you.noNudge" class="!my-0 font-bold">You were heckled, so you can't nudge this dart.</p>
            <fieldset v-else-if="you.nudges">
              <legend class="mx-auto mb-2 text-lg">Nudge it? ({{ cost }} of {{ you.nudges }} used)</legend>
              <div class="grid grid-cols-2 gap-3">
                <TavernButton v-for="m in moves" :key="m.key" color="neutral" variant="outline" block :disabled="!m.ok" :label="m.label" @click="spot = m.to" />
              </div>
            </fieldset>
            <TavernButton :color="how === 'bust' ? 'neutral' : 'secondary'" size="xl" block :label="keepLabel" @click="keep" />
          </template>
          <TavernButton v-else color="secondary" size="xl" block :label="`Throw dart ${you.darts.length + 1} of ${DARTS}`" @click="act({ type: 'throw' })" />
        </template>
        <p v-if="you.darts.length" class="!my-0">{{ myTurn ? 'This turn' : 'Your last turn' }}: {{ you.darts.map(dartText).join(', ') }}{{ you.bust ? '. Bust!' : '' }}</p>
        <p v-if="!myTurn && view.phase === 'round'" class="!my-0 text-muted">Watch the shared screen. You can heckle from the Cheats tab.</p>
        <p class="!my-0 text-sm text-muted">Reach 0 or below to win, but your last dart must be a double or the bull.</p>
      </div>
    </template>

    <template #cheats>
      <TavernDartsCheats
        game="x01"
        :character="you.character"
        :blocked="id => x01CheatBlocked(id, you, you.character.prof, view.phase === 'round')"
        :darts="you.thrown ? [you.thrown.number] : []"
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
import { dartPoints, DARTS, dartText, wedgeFrom, type Dart } from '#shared/tavern/darts'
import type { X01PlayerView, X01You } from '#shared/tavern/dartsViews'
import { nudgeCost, outcome, x01CheatBlocked } from '#shared/tavern/x01'
import { dartsStakeNote, dartsWaiting, nudgesText } from '~/utils/tavern/darts'

// A player's phone in 301: throw, nudge the dart or keep it, their cheats and the pot
const props = defineProps<{ view: X01PlayerView }>()
const emit = defineEmits<{ act: [action: object] }>()
const act = (a: object) => emit('act', a)
const { still } = useTavernStill()

const you = computed(() => props.view.you as X01You)
const myTurn = computed(() => props.view.phase === 'round' && props.view.turn === you.value.seat)
const look = computed(() => props.view.board.find(s => s.id === you.value.seat)?.look ?? 0)
const notices = computed(() => you.value.alerts.map(a => ({ key: `alert-${a.id}`, ...a })))
const rivals = computed(() => props.view.board.filter(s => s.id !== you.value.seat).map(s => ({ label: `${s.name} (${s.left} left)`, value: s.id })))

const turnText = computed(() => {
  const v = props.view
  if (v.phase === 'over') return 'The game is over.'
  if (v.phase !== 'round') return 'Waiting for the DM to start.'
  return myTurn.value ? 'Your turn!' : `${dartsWaiting(v)} is throwing.`
})

const tab = ref<'turn' | 'cheats' | 'pot'>('turn')
const TABS = [
  { label: 'Darts', value: 'turn' as const, art: 'dart' as const },
  { label: 'Cheats', value: 'cheats' as const, art: 'cheat' as const },
  { label: 'Pot', value: 'pot' as const, art: 'coins' as const },
]

// Nudges are tried out here first; nothing is spent until they keep the dart
const spot = ref<Dart | null>(null)
watch(() => you.value.thrown && `${you.value.rolls}-${you.value.thrown.number}`, () => {
  spot.value = you.value.thrown && { ...you.value.thrown }
}, { immediate: true })
const cost = computed(() => you.value.thrown && spot.value ? nudgeCost(you.value.thrown, spot.value) : 0)
const moves = computed(() => {
  const { number, ring } = spot.value!
  const move = (key: string, way: string, to: Dart, ok: boolean) => ({
    key, to, label: ok || (to.ring >= 1 && to.ring <= 6) ? `${way} to ${dartText(to)}` : `Can't go ${way.toLowerCase()}`, ok: ok && nudgeCost(you.value.thrown!, to) <= you.value.nudges,
  })
  // The bulls have no wedges to move between
  return [
    move('left', 'Left', { number: wedgeFrom(number, -1), ring }, ring < 5),
    move('right', 'Right', { number: wedgeFrom(number, 1), ring }, ring < 5),
    move('out', 'Out', { number, ring: ring - 1 }, ring > 1),
    move('in', 'In', { number, ring: ring + 1 }, ring < 6),
  ]
})
const how = computed(() => spot.value && outcome(you.value.left, spot.value))
const keepLabel = computed(() => {
  const what = dartText(spot.value!)
  if (how.value === 'win') return `Finish on ${what} and win!`
  if (how.value === 'bust') return `Keep ${what} and bust`
  const points = dartPoints(spot.value!)
  return `Keep ${what} (${points} point${points === 1 ? '' : 's'})`
})
const keep = () => act({ type: 'keep', ...spot.value })

function cheat(a: object) {
  act(a)
  // Where the dart shows
  tab.value = 'turn'
}
</script>
