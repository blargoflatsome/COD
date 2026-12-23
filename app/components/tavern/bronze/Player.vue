<template>
  <TavernPhone v-model="tab" label="You" :notices="notices" :tabs="TABS">
    <template #top>
      <div class="flex flex-wrap items-baseline justify-between gap-x-4">
        <p class="name">{{ you.character.name }}</p>
        <p class="score">{{ you.score }} of {{ TARGET }}</p>
      </div>
      <!-- The number above says the same -->
      <div class="track" aria-hidden="true"><div :style="{ width: `${you.score}%` }" /></div>
      <p class="!my-0 text-highlighted" role="status">{{ turnText }}</p>
    </template>

    <template #notice="{ notice }">
      <p class="!my-0 font-bold">{{ notice.text }}</p>
    </template>
    <template #answer="{ notice }">
      <TavernButton color="neutral" variant="outline" label="Got it" @click="act({ type: 'dismiss', alert: notice.id })" />
    </template>

    <template #raid>
      <div class="space-y-4 text-center">
        <template v-if="raiding">
          <div>
            <p class="total">{{ raid.total }}</p>
            <p class="!my-0 text-sm text-muted">{{ limit < VILLAGES ? `villages raided. ${limit} takes you to exactly ${TARGET}.` : `of ${VILLAGES} villages raided` }}</p>
          </div>
          <p v-if="raid.next" class="!my-0 text-sm text-highlighted">{{ raid.next === 'extra' ? 'You\'ll throw one extra die, then drop one.' : 'You\'ll make your next throw twice.' }}</p>
        </template>

        <template v-if="raid.choice">
          <h2 class="!my-0 text-lg">Which dice do you keep?</h2>
          <div class="grid gap-4 sm:grid-cols-2">
            <div v-for="(c, i) in raid.choice" :key="i" class="space-y-2">
              <TavernBronzeDice :dice="c" :still="still" />
              <TavernButton color="secondary" size="lg" block :label="`Keep ${c.join(', ')} (${raid.total + sum(c)}${raid.total + sum(c) > limit ? ', too many' : ''})`" @click="act({ type: 'pick', index: i })" />
            </div>
          </div>
        </template>
        <template v-else>
          <TavernBronzeDice v-if="you.dice.length" :dice="you.dice" :rolls="you.rolls" :still="still" />
          <p v-if="you.dice.length" class="!my-0 text-sm" role="status">Your last throw: {{ you.dice.join(', ') }}.</p>

          <template v-if="raiding && raid.bust">
            <p class="!my-0 text-highlighted">Over {{ limit }}! Cheat to save it, or the outing scores 0.</p>
            <div class="grid gap-3 sm:grid-cols-2">
              <TavernButton color="secondary" size="xl" block label="Cheat" @click="tab = 'cheats'">
                <template #leading><TavernPixelIcon name="cheat" /></template>
              </TavernButton>
              <TavernButton color="neutral" variant="outline" size="xl" block label="Take the 0" @click="act({ type: 'accept-bust' })" />
            </div>
          </template>
          <template v-else-if="raiding">
            <fieldset>
              <legend class="mx-auto mb-2 text-lg">Throw</legend>
              <div class="grid grid-cols-3 gap-3">
                <TavernButton v-for="n in MAX_DICE" :key="n" color="secondary" size="xl" block :label="`${n}d6`" @click="act({ type: 'throw', dice: n })" />
              </div>
            </fieldset>
            <TavernButton v-if="raid.throws" color="neutral" variant="outline" size="xl" block :label="`Bank ${raid.total}`" @click="act({ type: 'bank' })">
              <template #leading><TavernPixelIcon name="ship" /></template>
            </TavernButton>
          </template>
        </template>
        <p v-if="you.last" class="!my-0 text-sm text-muted">Round {{ you.last.round }}: {{ raidText(you.last) }}.</p>
      </div>
    </template>

    <template #cheats>
      <div class="space-y-3">
        <ul class="!my-0 grid gap-3 !pl-0 list-none sm:grid-cols-2">
          <TavernMoveTile v-for="c in BRONZE_CHEATS" :key="c.id" :title="c.label" icon="cheat" :note="c.when === 'before' ? 'Before a throw' : 'After a throw'" :blocked="blocked(c)" @go="openCheat(c)" />
        </ul>
        <p class="!my-0 text-sm text-muted">One cheat an outing: Sleight of Hand against everyone else's Passive Perception. It works either way, but anyone who catches you gets told.</p>
      </div>
    </template>

    <template #pot>
      <div class="space-y-4">
        <TavernBronzePot :view="view" />
        <form v-if="view.phase !== 'over'" class="space-y-3" novalidate @submit.prevent="raise">
          <UFormField label="Raise the pot" :error="potError" help="A number adds gold. Anything else goes in as an item, like My magic axe.">
            <UInput :id="potId" v-model="potInput" :maxlength="POT_TEXT_MAX" autocomplete="off" class="w-full" />
          </UFormField>
          <TavernButton type="submit" color="secondary" label="Add to the pot" />
        </form>
      </div>
    </template>

    <TavernDialog v-model="dialogOpen" :title="cheat?.label ?? ''" :waiting="notices.length > 0">
      <TavernBronzeCheatFields v-if="cheat" v-model:die="die" v-model:to="to" :cheat="cheat" :usable="!blocked(cheat)" :dice="you.dice" :turns="turns" />
      <template #actions>
        <TavernButton color="secondary" :disabled="!!cheatStop" :label="cheatStop ?? `Try it (Sleight of Hand ${you.character.sleight >= 0 ? '+' : ''}${you.character.sleight})`" @click="tryCheat" />
      </template>
    </TavernDialog>
  </TavernPhone>
</template>

<script setup lang="ts">
import { BRONZE_CHEATS, MAX_DICE, POT_TEXT_MAX, raidLimit, STAKE_MAX, TARGET, VILLAGES, type BronzeCheat } from '#shared/tavern/bronze'
import type { BronzePlayerView, BronzeYou } from '#shared/tavern/bronzeViews'
import { raidText } from '~/utils/tavern/bronze'

// A player's phone during Bronze Horde: their score stays at the top, and the tabs hold their
// outing, their cheats and the pot. The race itself is on the shared screen.
const props = defineProps<{ view: BronzePlayerView }>()
const emit = defineEmits<{ act: [action: object] }>()
const act = (a: object) => emit('act', a)
const { still } = useTavernStill()

const you = computed(() => props.view.you as BronzeYou)
const raid = computed(() => you.value.raid)
const limit = computed(() => raidLimit(you.value.score))
const raiding = computed(() => props.view.phase === 'round' && !raid.value.done)
const sum = (dice: number[]) => dice.reduce((a, b) => a + b, 0)
const notices = computed(() => you.value.alerts.map(a => ({ key: `alert-${a.id}`, ...a })))

const turnText = computed(() => {
  const v = props.view
  if (v.phase === 'over') return 'The game is over.'
  if (v.phase === 'lobby') return 'Waiting for the DM to start the raid.'
  if (v.phase === 'between') return 'Waiting for the DM to start the next round.'
  if (!raid.value.done) return `Round ${v.round}: you're raiding.`
  return `Waiting for ${new Intl.ListFormat('en').format(v.board.filter(s => !s.done).map(s => s.name))}.`
})

type Tab = 'raid' | 'cheats' | 'pot'
const tab = ref<Tab>('raid')
const TABS = [
  { label: 'Raid', value: 'raid' as const, art: 'dice' as const },
  { label: 'Cheats', value: 'cheats' as const, art: 'cheat' as const },
  { label: 'Pot', value: 'pot' as const, art: 'coins' as const },
]

const dialogOpen = ref(false)
const { cheat, die, to, turns, stop: cheatStop, blocked, pick } = useBronzeCheat(() => you.value, () => props.view.phase === 'round')

function openCheat(c: BronzeCheat) {
  pick(c)
  dialogOpen.value = true
}
function tryCheat() {
  act({ type: 'cheat', cheat: cheat.value!.id, die: die.value, to: to.value })
  dialogOpen.value = false
  // Where the dice show
  tab.value = 'raid'
}

const potId = useId()
const potInput = ref('')
const potError = ref('')
function raise() {
  const text = potInput.value.trim()
  // "1,500" is gold too
  const number = Number(text.replaceAll(',', ''))
  const isGold = text !== '' && !Number.isNaN(number)
  potError.value = !text
    ? 'Type some gold or an item.'
    : isGold && !(Number.isInteger(number) && number > 0 && number <= STAKE_MAX) ? `Gold is a whole number from 1 to ${STAKE_MAX.toLocaleString('en')}.` : ''
  if (potError.value) {
    document.getElementById(potId)?.focus()
    return
  }
  act(isGold ? { type: 'pot', gold: number } : { type: 'pot', text })
  potInput.value = ''
}
</script>

<style scoped>
.track {
  height: 1rem;
  padding: 3px;
  background: var(--tavern-night);
  border: 3px solid var(--tavern-edge);
}
.track div {
  height: 100%;
  background: var(--ui-secondary);
}
.total {
  margin: 0;
  font-family: var(--font-tavern);
  font-size: 3rem;
  line-height: 1;
  color: var(--ui-text-highlighted);
}
</style>
