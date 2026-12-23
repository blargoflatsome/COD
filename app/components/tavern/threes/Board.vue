<template>
  <section aria-labelledby="board-heading">
    <div class="board">
      <div class="slate">
        <h2 id="board-heading" class="sr-only">The dice table</h2>
        <p class="round">{{ tavernRoundText(view) }}{{ view.phase === 'round' && view.rolloff ? ': roll-off' : '' }}</p>
        <p class="news-line">{{ threesTieText(view) || threesWonText(view) || 'Lowest score wins, and 3s are worth 0' }}</p>
        <TavernButton
          color="neutral"
          variant="ghost"
          size="sm"
          :icon="still ? 'i-lucide-play' : 'i-lucide-pause'"
          :label="still ? 'Play animations' : 'Pause animations'"
          @click="toggleStill"
        />
      </div>

      <ul class="table" aria-label="Players">
        <li v-for="s in view.board" :key="s.id" class="seat" :class="{ out: view.phase === 'round' && !s.in, winner: won(s.id) }">
          <TavernAvatar :avatar="s.avatar" :stage="0" :still="still" />
          <div class="min-w-0">
            <strong class="name">{{ s.name }}</strong>
            <!-- Filled in as dice are kept. The words underneath say the same -->
            <div class="slots" aria-hidden="true">
              <span v-for="n in THREES_DICE" :key="n" class="slot" :class="{ kept: n <= THREES_DICE - s.left }" />
            </div>
            <p class="status">{{ threesStatus(view, s) }}</p>
          </div>
        </li>
      </ul>

      <div class="pot">
        <h3 class="!my-0 text-lg">The pot</h3>
        <TavernPot :view="view" :note="threesStakeNote(view)" />
      </div>

      <div v-if="recent.length" class="news" role="log" aria-label="What just happened">
        <ol>
          <li v-for="f in recent" :key="f.id">{{ f.text }}</li>
        </ol>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { THREES_DICE } from '#shared/tavern/threes'
import type { ThreesView } from '#shared/tavern/threesViews'
import { threesStakeNote, threesStatus, threesTieText, threesWonText } from '~/utils/tavern/threes'

// The dice table (Tavern Games spec "Threes Away details"): everyone, how many dice they've kept,
// and their score once they finish. The dice themselves stay secret, so a cheat doesn't show.
const props = defineProps<{ view: ThreesView }>()
const { still, toggleStill } = useTavernStill()
const recent = computed(() => props.view.feed.slice(-3))
const won = (id: string) => props.view.won?.round === props.view.round && props.view.won.seat === id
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
.table {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr));
  gap: 0.75rem;
  margin: 0;
  padding: 0.75rem;
  list-style: none;
  background: var(--ui-bg);
  border: 4px solid var(--tavern-edge);
}
.seat {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 1rem;
  margin: 0;
  padding: 0.75rem;
  background: var(--ui-bg-elevated);
  border: 3px solid var(--ui-border);
}
.seat.out { background: var(--ui-bg-muted); }
.seat.winner { border-color: var(--ui-secondary); }
.name {
  display: block;
  font-family: var(--font-tavern);
  font-size: 1.25rem;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.slots { display: flex; gap: 0.375rem; margin: 0.375rem 0; }
.slot {
  width: 1.375rem;
  height: 1.375rem;
  background: var(--tavern-night);
  border: 3px solid var(--tavern-edge);
}
.slot.kept {
  background: var(--tavern-parchment-light);
  box-shadow: inset 0 -3px 0 var(--tavern-parchment);
}
.status { margin: 0; line-height: 1.25; }
.pot { margin-top: 0.75rem; padding: 0.5rem 0.75rem; background: var(--ui-bg); }
.news {
  margin-top: 0.75rem;
  padding: 0.5rem 0.75rem;
  background: var(--tavern-parchment);
  color: var(--tavern-ink);
  font-size: 0.9375rem;
}
.news ol { margin: 0; padding: 0; list-style: none; }
.news li { margin: 0; overflow-wrap: anywhere; }
.news li:last-child { font-weight: 700; }
</style>
