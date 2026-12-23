<template>
  <section aria-labelledby="board-heading">
    <div class="board">
      <div class="slate">
        <h2 id="board-heading" class="sr-only">The bar</h2>
        <p class="drink">{{ drinkName }}</p>
        <p class="round">{{ roundText }}</p>
        <TavernButton
          color="neutral"
          variant="ghost"
          size="sm"
          :icon="still ? 'i-lucide-play' : 'i-lucide-pause'"
          :label="still ? 'Play animations' : 'Pause animations'"
          @click="toggleStill"
        />
      </div>

      <TavernScene :seats="seats" :still="still">
        <template #seat="{ index }">
          <div class="plaque" :class="{ you: board[index]!.id === you, out: board[index]!.out }">
            <strong class="line-clamp-2">{{ board[index]!.name }}<span v-if="board[index]!.id === you"> (you)</span></strong>
            <span class="sr-only">{{ lookOf(board[index]!.avatar) }}.</span>
            <span class="block text-xs text-muted">{{ STAGES[board[index]!.look]!.look }}<template v-if="board[index]!.npc"> · NPC</template></span>
            <span class="block text-xs">{{ status(board[index]!) }}</span>
          </div>
        </template>
      </TavernScene>

      <div v-if="recent.length" class="news" role="log" aria-label="What just happened at the bar">
        <ol>
          <li v-for="f in recent" :key="f.id">{{ f.text }}</li>
        </ol>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { lookOf } from '#shared/tavern/avatar'
import { drinkById, STAGES, type DrinkId, type LogEntry, type Phase } from '#shared/tavern/drinking'
import type { BoardSeat } from '#shared/tavern/views'

// Everyone along the tavern's bar (Tavern Games spec "The bar"): they drink when they roll, and the
// slate and the news say what everyone saw happen. No Drunk Scores here.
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
const seats = computed(() => props.board.map(s => ({ id: s.id, avatar: s.avatar, stage: s.look, sips: s.sips, lastResult: s.results.at(-1) ?? null })))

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
.board {
  padding: 0.75rem;
  background: var(--tavern-planks);
  box-shadow: var(--tavern-frame);
}
/* The slate behind the bar: what's being poured, and which round it is */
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
.drink { font-size: 1.5rem; line-height: 1.2; }
.round { flex: 1; font-size: 1.125rem; }
.plaque {
  width: 100%;
  padding: 0.375rem 0.25rem;
  background: var(--ui-bg);
  border: 2px solid var(--tavern-edge);
  line-height: 1.3;
  text-align: center;
  overflow-wrap: anywhere;
}
.plaque strong { font-family: var(--font-tavern); font-size: 1rem; }
.you { border-color: var(--ui-secondary); }
.out { border-style: dashed; }
.news {
  margin-top: 0.75rem;
  padding: 0.5rem 0.75rem;
  background: var(--tavern-parchment);
  color: var(--tavern-ink);
  font-size: 0.9375rem;
}
.news ol { margin: 0; padding: 0; list-style: none; }
.news li { margin: 0; }
.news li:last-child { font-weight: 700; }
</style>
