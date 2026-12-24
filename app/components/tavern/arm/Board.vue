<template>
  <section aria-labelledby="board-heading">
    <div class="board">
      <div class="slate">
        <h2 id="board-heading" class="sr-only">The table</h2>
        <p class="round">{{ view.match ? armMatchName(view, view.match) : 'Waiting to start' }}</p>
        <p class="news-line" role="status">{{ news }}</p>
        <TavernButton
          color="neutral"
          variant="ghost"
          size="sm"
          :icon="still ? 'i-lucide-play' : 'i-lucide-pause'"
          :label="still ? 'Play animations' : 'Pause animations'"
          @click="toggleStill"
        />
      </div>

      <template v-if="view.match && pair">
        <TavernArmTable :key="view.round" :pair="pair" :arm="arm" :still="still" />
        <p class="lean">{{ armLeanText(view, arm) }}</p>
        <div class="clash" :class="{ told: lastLines.length }">
          <ul class="sides" aria-label="Wrestlers">
            <li v-for="(s, i) in view.match.sides" :key="s.seat" class="side" :class="{ winner: caughtUp && view.match.winner === i }">
              <strong class="name">{{ armName(view, s.seat) }}</strong>
              <p v-if="wins" class="status">{{ wins[i] }} {{ wins[i] === 1 ? 'match' : 'matches' }} won</p>
              <TavernArmGrip :grip="last?.grip[i] ?? MAX_GRIP" />
              <!-- Both cards turn over together. The words under them say the same -->
              <div class="card" :class="{ open: !!open, still, down: !open && hasPicked(i) }" aria-hidden="true">
                <span class="face back">{{ hasPicked(i) ? '?' : '' }}</span>
                <span class="face front">{{ shownMoves[i] }}</span>
              </div>
              <p class="status">{{ sideStatus(i) }}</p>
            </li>
          </ul>
          <section v-if="lastLines.length" class="story">
            <h2 class="story-title">{{ lastLines[0] }}</h2>
            <p v-for="(line, i) in lastLines.slice(1)" :key="i">{{ line }}</p>
          </section>
        </div>
      </template>
      <ul v-else class="crowd" aria-label="Wrestlers">
        <li v-for="s in view.board" :key="s.id">
          <TavernAvatar :avatar="s.avatar" :stage="0" :still="still" />
          <strong class="name">{{ s.name }}</strong>
        </li>
      </ul>

      <div v-if="view.bracket" class="tree">
        <h2 class="sr-only">The bracket</h2>
        <TavernArmBracket :view="view" :spoiler="!caughtUp" />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { MAX_GRIP, MOVES } from '#shared/tavern/arm'
import type { ArmView } from '#shared/tavern/armViews'
import type { Avatar } from '#shared/tavern/avatar'
import { armClashLines, armClashText, armLeanText, armMatchName, armName, armThenText, armWonText } from '~/utils/tavern/arm'

// The table (Tavern Games spec "Arm Wrestle details"): two locked arms, each wrestler's Grip and
// move, and the bracket. Moves only reach it once both have picked.
const props = defineProps<{ view: ArmView }>()
const { still, toggleStill } = useTavernStill()
const { open, last, caughtUp } = useArmReplay(() => props.view.match, () => props.view.round)

const arm = computed(() => last.value?.arm ?? 0)
const avatarOf = (id: string) => props.view.board.find(b => b.id === id)?.avatar
const pair = computed(() => {
  const [a, b] = props.view.match?.sides.map(s => avatarOf(s.seat)) ?? []
  return a && b ? [a, b] as [Avatar, Avatar] : null
})

// Kept while the cards turn back, so a move doesn't vanish or change halfway round
const shownMoves = ref(['', ''])
watch(open, (c) => {
  if (c) shownMoves.value = c.sides.map(s => MOVES[s.move].label)
}, { immediate: true })

const live = computed(() => caughtUp.value && props.view.phase === 'round')
// While a match plays through, both had picked
const hasPicked = (i: number) => !caughtUp.value || (live.value && !!props.view.match?.sides[i]?.picked)
function sideStatus(i: number) {
  if (open.value) return MOVES[open.value.sides[i]!.move].label
  if (caughtUp.value && props.view.match!.winner !== null) return props.view.match!.winner === i ? 'Won' : 'Out'
  const blocked = live.value && props.view.match!.sides[i]!.noHold ? ' Trash talked: can\'t Hold.' : ''
  return `${hasPicked(i) ? 'Move picked.' : 'Picking a move…'}${blocked}`
}

// Not the match still playing through, or it would give the end away
const wins = computed(() => {
  const { wins, match } = props.view
  return wins?.some(n => n) ? wins.map((n, i) => !caughtUp.value && match?.winner === i ? n - 1 : n) : null
})
/** The clash on show, explained. The arm moves first. */
const lastLines = computed(() => last.value && (!open.value || open.value.n === last.value.n) ? armClashLines(props.view, last.value) : [])

const news = computed(() => {
  const v = props.view
  if (!v.match) return 'Pin your rival 3 notches down to win'
  if (caughtUp.value && v.match.winner !== null) return `${armWonText(v)}${v.phase === 'between' ? ` ${armThenText(v)}` : ''}`
  // The result waits for the arm to move
  if (open.value && last.value?.n !== open.value.n) return 'The moves are in!'
  return last.value ? armClashText(v, last.value) : `${v.match.sides.map(s => armName(v, s.seat)).join(' against ')}. Pin your rival 3 notches down to win.`
})
</script>

<style scoped>
.board {
  padding: 0.75rem;
  background: var(--tavern-planks);
  box-shadow: var(--tavern-frame);
}
.slate {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 1rem;
  margin-bottom: 0.75rem;
  padding: 0.5rem 0.75rem;
  background: var(--tavern-slate);
  border: 4px solid var(--tavern-edge);
  color: var(--tavern-chalk);
  font-family: var(--font-tavern);
}
.slate p { margin: 0; }
.round { font-size: 1.5rem; line-height: 1.2; }
.news-line { flex: 1 1 12rem; font-size: 1.125rem; overflow-wrap: anywhere; }
.lean {
  margin: 0.5rem 0;
  font-family: var(--font-tavern);
  font-size: 1.25rem;
  text-align: center;
}
.sides {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.side {
  display: grid;
  justify-items: center;
  align-content: start;
  gap: 0.5rem;
  margin: 0;
  padding: 0.75rem 0.5rem;
  background: var(--ui-bg);
  border: 3px solid var(--ui-border);
  text-align: center;
}
.side.winner { border-color: var(--ui-secondary); }
.name {
  max-width: 100%;
  font-family: var(--font-tavern);
  font-size: 1.25rem;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.card {
  display: grid;
  width: min(100%, 9rem);
  height: 4.5rem;
  transform-style: preserve-3d;
}
.face {
  grid-area: 1 / 1;
  display: grid;
  place-items: center;
  backface-visibility: hidden;
  border: 4px solid var(--tavern-edge);
  font-family: var(--font-tavern);
  font-size: 1.75rem;
  line-height: 1;
}
.back { background: var(--tavern-night); color: var(--tavern-parchment-light); }
.down .back { background: var(--tavern-wax); }
.front {
  rotate: y 180deg;
  background: var(--tavern-parchment-light);
  color: var(--tavern-ink);
}
.card.open { rotate: y 180deg; }
@media (prefers-reduced-motion: no-preference) {
  .card:not(.still) { transition: rotate 0.5s ease-in-out; }
}
.status { margin: 0; line-height: 1.25; }
.crowd {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));
  gap: 0.75rem;
  margin: 0;
  padding: 0.75rem;
  list-style: none;
  background: var(--ui-bg);
}
.crowd li { display: grid; justify-items: center; gap: 0.25rem; margin: 0; text-align: center; }
/* The cards, and what they led to: side by side on a monitor, so both show without scrolling */
.clash { display: grid; gap: 0.75rem; }
@media (min-width: 64rem) {
  .clash.told { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.story {
  padding: 0.75rem;
  background: var(--ui-bg);
}
.story p { margin: 0.25rem 0 0; }
.story-title {
  margin: 0;
  font-size: 1.25rem;
  line-height: 1.2;
}
.tree { margin-top: 0.75rem; padding: 0.75rem; background: var(--ui-bg); }
</style>
