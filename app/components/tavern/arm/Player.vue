<template>
  <TavernPhone v-model="tab" label="You" :notices="[]" :tabs="tabs">
    <template #top>
      <div class="flex flex-wrap items-baseline justify-between gap-x-4">
        <p class="name">{{ you.character.name }}</p>
        <p v-if="w" class="score"><TavernArmGrip :grip="w.grip" /></p>
      </div>
      <p class="!my-0 text-highlighted" role="status">{{ turnText }}</p>
      <p v-if="w && rival" class="!my-0 text-sm">{{ armLeanText(view, view.match!.arm) }} {{ rival.name }} has {{ rival.grip }} Grip{{ rival.noHold ? ' and can\'t Hold' : '' }}.</p>
      <p v-if="armWinsText(view)" class="!my-0 text-sm">{{ armWinsText(view) }}</p>
      <TavernButton v-if="view.rematch && mySide >= 0" color="secondary" size="lg" block label="Rematch" @click="act({ type: 'rematch' })" />
    </template>

    <template #move>
      <div class="grid gap-4">
        <template v-if="w">
          <p v-if="readText" class="read" role="status">{{ readText }}</p>
          <p v-if="w.note" class="!my-0 text-sm" role="status">{{ w.note }}</p>
          <p v-if="w.noHoldNext" class="!my-0 text-sm" role="status">Trash talk got to you: you can't Hold next clash.</p>
          <fieldset>
            <legend class="mb-2 text-lg">{{ w.pick ? `You picked ${MOVES[w.pick].label}` : 'Pick your move' }}</legend>
            <div class="grid gap-3">
              <TavernButton
                v-for="m in MOVE_IDS"
                :key="m"
                :color="w.pick === m ? 'secondary' : 'neutral'"
                :variant="w.pick === m ? 'solid' : 'outline'"
                size="xl"
                block
                class="justify-start text-left"
                :disabled="!!w.pick || !!moveBlocked(m, w)"
                @click="act({ type: 'pick', move: m, clash })"
              >
                <span class="min-w-0 flex-1">
                  <span class="block">{{ MOVES[m].label }}</span>
                  <span class="block font-sans text-sm whitespace-normal">{{ moveBlocked(m, w) ?? MOVES[m].note }}</span>
                </span>
              </TavernButton>
            </div>
          </fieldset>
          <p class="!my-0 text-sm text-muted">Your move locks in when you tap it. Nobody else sees it until you've both picked.</p>
        </template>

        <section v-if="last && you.last" class="grid gap-2" aria-label="The last clash">
          <h2 class="!my-0 text-lg">{{ lastLines[0] }}</h2>
          <TavernDice :save="you.last.roll" :sips="last.n" :still="still" />
          <p v-for="(line, i) in lastLines.slice(1)" :key="i" class="!my-0">{{ line }}</p>
        </section>
        <p v-if="!w && !last" class="!my-0 text-muted">Watch the shared screen.{{ canPlay ? ' Your moves show here when it\'s your match.' : '' }}</p>
      </div>
    </template>

    <template #cheats>
      <div class="grid gap-3">
        <ul class="!my-0 grid gap-2 !pl-0 list-none">
          <TavernMoveTile v-for="c in ARM_CHEATS" :key="c.id" :title="c.label" icon="cheat" :note="c.skillLabel" :blocked="armCheatBlocked(c.id, w, you.character.prof)" @go="openCheat(c)" />
        </ul>
        <p class="!my-0 text-sm text-muted">One cheat a clash, before you pick your move. Each one once a match.</p>
      </div>
    </template>

    <template #log>
      <TavernLog v-if="view.log.length" :log="view.log" mark="M" />
      <p v-else class="!my-0 text-muted">Each clash is explained here once you've both picked.</p>
    </template>

    <template #bracket>
      <h2 class="sr-only">The bracket</h2>
      <TavernArmBracket :view="view" />
    </template>

    <TavernDialog v-model="dialogOpen" :title="cheat.label">
      <p class="!my-0">{{ cheat.description }}</p>
      <p class="!my-0 text-sm">{{ cheat.skillLabel }} against {{ cheat.against }}.</p>
      <template #actions>
        <TavernButton color="secondary" :disabled="!!blocked" :label="blocked ?? `Try it (${cheat.skillLabel} ${signed(you.character[cheat.skill])})`" @click="tryCheat" />
      </template>
    </TavernDialog>
  </TavernPhone>
</template>

<script setup lang="ts">
import { ARM_CHEATS, armCheatBlocked, MOVE_IDS, moveBlocked, MOVES, type ArmCheat } from '#shared/tavern/arm'
import type { ArmPlayerView, ArmYou } from '#shared/tavern/armViews'
import { stillIn } from '#shared/tavern/bracket'
import { armClashLines, armLeanText, armName, armThenText, armWinsText, armWonText } from '~/utils/tavern/arm'

// A player's phone during Arm Wrestle: their secret move, their cheats and the bracket. The arms are
// on the shared screen.
const props = defineProps<{ view: ArmPlayerView }>()
const emit = defineEmits<{ act: [action: object] }>()
const act = (a: object) => emit('act', a)
const { still } = useTavernStill()

const you = computed(() => props.view.you as ArmYou)
/** Your side of the match, while it's on. */
const w = computed(() => you.value.wrestler)
const rival = computed(() => {
  const s = w.value && props.view.match?.sides.find(x => x.seat !== you.value.seat)
  return s ? { ...s, name: armName(props.view, s.seat) } : null
})
/** Sent with every tap, so a double tap can't pick for the clash after. */
const clash = computed(() => (props.view.match?.clashes.length ?? 0) + 1)
const last = computed(() => props.view.match?.clashes.at(-1) ?? null)
/** Which side of the latest match was you, or -1. */
const mySide = computed(() => props.view.match?.sides.findIndex(s => s.seat === you.value.seat) ?? -1)
const lastLines = computed(() => last.value && you.value.last ? armClashLines(props.view, last.value, { side: mySide.value, dice: you.value.last }) : [])

/** False for someone watching, knocked out, or once the game ends. */
const canPlay = computed(() => props.view.phase !== 'over' && (!props.view.bracket || stillIn(props.view.bracket, you.value.seat)))

const turnText = computed(() => {
  const v = props.view
  if (v.phase === 'over') return 'The game is over.'
  if (v.phase === 'lobby') return 'Waiting for the DM to start the first match.'
  if (rival.value) {
    if (w.value!.pick) return `Waiting for ${rival.value.name} to pick.`
    return `Your match against ${rival.value.name}. ${rival.value.picked ? 'They\'ve picked!' : 'Pick a move.'}`
  }
  if (v.phase === 'between') return `${armWonText(v)} ${armThenText(v)}`
  return `On now: ${v.match!.sides.map(s => armName(v, s.seat)).join(' against ')}.`
})

const readText = computed(() => {
  const read = w.value?.read
  if (!read) return ''
  return read === 'waiting'
    ? `You can read ${rival.value!.name}. Once they've picked, you'll see a move it isn't.`
    : `${rival.value!.name} didn't pick ${MOVES[read].label}.`
})

const signed = (n: number) => `${n >= 0 ? '+' : ''}${n}`
const tab = ref<'move' | 'cheats' | 'log' | 'bracket'>('move')
const tabs = computed(() => [
  { label: 'Move', value: 'move' as const, art: 'arm' as const },
  { label: 'Cheats', value: 'cheats' as const, art: 'cheat' as const },
  { label: 'Log', value: 'log' as const, art: 'vote' as const },
  ...props.view.tournament ? [{ label: 'Bracket', value: 'bracket' as const, art: 'coins' as const }] : [],
])

const dialogOpen = ref(false)
const cheat = ref<ArmCheat>(ARM_CHEATS[0])
const blocked = computed(() => armCheatBlocked(cheat.value.id, w.value, you.value.character.prof))
function openCheat(c: ArmCheat) {
  cheat.value = c
  dialogOpen.value = true
}
function tryCheat() {
  act({ type: 'cheat', cheat: cheat.value.id, clash: clash.value })
  dialogOpen.value = false
  // Where it says how it went
  tab.value = 'move'
}
</script>

<style scoped>
.read {
  margin: 0;
  padding: 0.5rem 0.75rem;
  background: var(--tavern-parchment);
  color: var(--tavern-ink);
  font-weight: 700;
}
</style>
