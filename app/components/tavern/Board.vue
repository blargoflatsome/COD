<template>
  <section aria-labelledby="board-heading" class="tavern-table">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 id="board-heading" class="!my-0 text-lg">The table</h2>
      <UButton
        color="neutral"
        variant="ghost"
        size="sm"
        :icon="still ? 'i-lucide-play' : 'i-lucide-pause'"
        :label="still ? 'Play animations' : 'Pause animations'"
        @click="toggleStill"
      />
    </div>

    <div class="scene-wrap">
      <div class="scene" :class="[size, { still }]">
        <div class="tabletop" aria-hidden="true" />
        <div class="centre">
          <div class="candle" aria-hidden="true">
            <span class="flame" />
          </div>
          <p class="!my-0 font-bold text-white">{{ drinkName }}</p>
          <p class="!my-0 text-sm text-muted">{{ roundText }}</p>
          <div role="log" aria-label="What just happened at the table">
            <ol class="feed">
              <li v-for="f in recent" :key="f.id">{{ f.text }}</li>
            </ol>
          </div>
        </div>
        <ul class="seats" aria-label="Who's at the table">
          <li
            v-for="(s, i) in board"
            :key="s.id"
            class="seat"
            :class="{ you: s.id === you, out: s.out, chair: behind(i) }"
            :style="place(i)"
          >
            <TavernAvatar
              :avatar="s.avatar"
              :stage="s.look"
              :sips="s.sips"
              :last-result="s.results.at(-1) ?? null"
              :still="still"
              class="avatar"
            />
            <div class="plaque">
              <strong class="block truncate text-white">{{ s.name }}<span v-if="s.id === you"> (you)</span></strong>
              <span class="block text-xs text-muted">{{ STAGES[s.look]!.look }}<template v-if="s.npc"> · NPC</template></span>
              <span class="block text-xs">{{ status(s) }}</span>
            </div>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { drinkById, STAGES, type DrinkId, type LogEntry, type Phase } from '#shared/tavern/drinking'
import type { BoardSeat } from '#shared/tavern/views'

// Everyone seated around the tavern table (Tavern Games spec "The board"): avatars drink when
// they roll, and the table shows what everyone saw happen. No Drunk Scores here.
const props = defineProps<{
  board: BoardSeat[]
  phase: Phase
  round: number
  drink: DrinkId
  feed: LogEntry[]
  you?: string
}>()

const { still, toggleStill } = useTavernStill()

const drinkName = computed(() => drinkById(props.drink).name)
const roundText = computed(() => {
  if (props.phase === 'lobby') return 'Waiting to start'
  if (props.phase === 'over') return 'Game over'
  return props.phase === 'round' ? `Round ${props.round}` : `Round ${props.round} done`
})
const recent = computed(() => props.feed.slice(-3))
// Fewer people sit bigger
const size = computed(() => props.board.length <= 6 ? 'few' : props.board.length <= 10 ? 'some' : 'many')

// Seats go round an oval, starting at the back; people nearer the front sit in front
function place(i: number) {
  const angle = -Math.PI / 2 + (i * 2 * Math.PI) / props.board.length
  const x = 50 + 41 * Math.cos(angle)
  const y = 50 + 30 * Math.sin(angle)
  return { '--x': `${x}%`, '--y': `${y}%`, 'zIndex': Math.round(y) }
}

// Chair backs show only for seats at the back and sides; at the front they'd cover the table
function behind(i: number) {
  return Math.sin(-Math.PI / 2 + (i * 2 * Math.PI) / props.board.length) < 0.5
}

function status(s: BoardSeat) {
  if (s.passedOut) return 'Passed out'
  if (s.out) return 'Out'
  if (s.offers) return 'Bought a round: deciding'
  if (props.phase === 'lobby') return 'Ready'
  if (s.distracted) return 'Let off this round'
  if (s.skipped) return 'Sitting this round out'
  if (s.results.length) return s.results.map(r => r ? '✓ kept it down' : '✗ gagged').join(', ')
  if (props.phase !== 'round') return 'Still in'
  if (s.order === 'first') return 'Drinks first'
  if (s.order === 'last') return 'Drinks last'
  return 'Hasn\'t drunk yet'
}
</script>

<style scoped>
.scene-wrap {
  container-type: inline-size;
  margin-top: 0.75rem;
  /* Table wood from the theme browns; the light is the candle's torch amber */
  --wood: var(--color-slateSecondary-600);
  --wood-dark: var(--color-slateSecondary-700);
  --wood-edge: var(--color-slateSecondary-800);
  --glow: color-mix(in oklab, var(--color-slateWarning-400) 30%, transparent);
  --planks: repeating-linear-gradient(
    90deg,
    var(--wood) 0 11%,
    var(--wood-dark) 11% 11.6%
  );
  --grain: repeating-linear-gradient(
    2deg,
    transparent 0 0.45rem,
    color-mix(in oklab, var(--color-black) 14%, transparent) 0.45rem 0.55rem
  );
}
/* Narrow: a plain grid of seats under the drink and the news */
.scene {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.tabletop { display: none; }
.centre {
  text-align: center;
  padding: 0.75rem;
  border-radius: 0.5rem;
  background:
    radial-gradient(ellipse at 50% 0%, var(--glow), transparent 70%),
    linear-gradient(color-mix(in oklab, var(--color-black) 45%, transparent)),
    var(--grain),
    var(--planks);
  border: 3px solid var(--wood-edge);
  box-shadow: inset 0 0 0 1px var(--color-slateSecondary-400);
}
/* A candle on the table; its flame flickers slowly, well under the three-flashes limit (WCAG 2.3.1) */
.candle {
  position: relative;
  width: 0.7rem;
  height: 1.3rem;
  margin: 1.1rem auto 0.4rem;
  border-radius: 0.15rem 0.15rem 0.1rem 0.1rem;
  background: linear-gradient(90deg, var(--color-slateSecondary-50), var(--color-slateSecondary-200));
  box-shadow: 0 0.2rem 0 0.25rem var(--color-slateNeutral-700);
}
.flame {
  position: absolute;
  left: 50%;
  bottom: 100%;
  width: 0.55rem;
  height: 0.95rem;
  translate: -50% 0;
  border-radius: 50% 50% 50% 50% / 65% 65% 35% 35%;
  background: radial-gradient(ellipse at 50% 75%, var(--color-white), var(--color-slateWarning-300) 45%, var(--color-slateWarning-600));
  box-shadow: 0 0 0.9rem 0.35rem var(--glow);
  transform-origin: 50% 100%;
}
@media (prefers-reduced-motion: no-preference) {
  .scene:not(.still) .flame { animation: flicker 2.6s ease-in-out infinite; }
}
@keyframes flicker {
  0%, 100% { scale: 1 1; rotate: 0deg; }
  30% { scale: 0.92 1.08; rotate: -3deg; }
  60% { scale: 1.05 0.94; rotate: 2deg; }
}
.feed {
  margin: 0.5rem 0 0;
  padding: 0;
  list-style: none;
  font-size: 0.875rem;
}
.feed li { margin: 0; }
.feed li:not(:last-child) { color: var(--ui-text-muted); }
.seats {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.seat {
  margin: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  isolation: isolate;
  padding-top: 0.25rem;
  border-radius: 0.5rem;
  /* Each seat lit from the table below, like the wide view */
  background: radial-gradient(ellipse at 50% 100%, var(--glow), transparent 70%);
}
.avatar {
  width: 100%;
  max-width: 8rem;
  height: auto;
  filter: drop-shadow(0 0.3rem 0.35rem var(--color-black));
}
.plaque {
  width: 100%;
  padding: 0.25rem 0.4rem;
  border-radius: 0.375rem;
  background: var(--color-black);
  border: 1px solid var(--ui-border);
  line-height: 1.3;
  box-shadow: 0 0.25rem 0.5rem var(--color-black);
}
.you .plaque { border-color: var(--ui-secondary); }
.out .avatar { opacity: 0.85; }

/* Wide enough: everyone sits round an oval table */
@container (min-width: 36rem) {
  .scene {
    display: block;
    position: relative;
    aspect-ratio: 16 / 10;
    /* Candlelight pooling on the floor round the table */
    background: radial-gradient(ellipse 60% 55% at 50% 52%, var(--glow), transparent 75%);
  }
  .tabletop {
    display: block;
    position: absolute;
    left: 15%;
    top: 30%;
    width: 70%;
    height: 46%;
    border-radius: 50%;
    background:
      radial-gradient(ellipse at 50% 38%, var(--glow), transparent 55%),
      radial-gradient(ellipse at 50% 45%, transparent 55%, color-mix(in oklab, var(--color-black) 45%, transparent)),
      var(--grain),
      var(--planks);
    border: 0.6rem solid var(--wood-edge);
    box-shadow:
      inset 0 0 0 1px var(--color-slateSecondary-400),
      0 0 0 1px var(--color-slateSecondary-900),
      0 1.2rem 0 -0.1rem var(--color-slateSecondary-900),
      0 2rem 2.5rem var(--color-black);
  }
  .centre {
    position: absolute;
    left: 50%;
    top: 47%;
    translate: -50% -50%;
    width: 40%;
    z-index: 50;
    /* Dark enough behind every line for 4.5:1 text, whatever the candle does to the wood */
    background: radial-gradient(ellipse closest-side, color-mix(in oklab, var(--color-black) 80%, transparent) 80%, transparent);
    border: 0;
    box-shadow: none;
    padding: 0.5rem 1.5rem 1.75rem;
  }
  .candle { margin-top: 0.5rem; }
  /* Not display: contents, which drops list semantics in some browsers */
  .seats {
    display: block;
    position: absolute;
    inset: 0;
  }
  .seat {
    position: absolute;
    left: var(--x);
    top: var(--y);
    width: 16%;
    translate: -50% -78%;
    background: none;
    padding-top: 0;
  }
  /* A high-backed tavern chair behind the avatar */
  .chair::before {
    content: '';
    position: absolute;
    z-index: -1;
    left: 18%;
    right: 18%;
    top: 4%;
    height: 52%;
    border-radius: 45% 45% 0.3rem 0.3rem / 25% 25% 0.3rem 0.3rem;
    background:
      linear-gradient(90deg, transparent 30%, var(--wood-dark) 30% 34%, transparent 34% 66%, var(--wood-dark) 66% 70%, transparent 70%),
      linear-gradient(var(--wood), var(--wood-dark));
    border: 0.2rem solid var(--wood-edge);
  }
  .some .seat { width: 13.5%; }
  .many .seat { width: 11.5%; }
  /* The name plate tucks under the avatar's chest, like the table's edge */
  .plaque { margin-top: -12%; position: relative; }
  .avatar { max-width: none; }
  .plaque { font-size: 0.85em; }
  .many .plaque { font-size: 0.75em; }
}
</style>
