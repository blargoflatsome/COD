<template>
  <section aria-labelledby="board-heading">
    <div class="board">
      <div class="slate">
        <h2 id="board-heading" class="sr-only">The dartboard</h2>
        <p class="round">{{ tavernRoundText(view) }}</p>
        <p class="news-line" role="status">{{ headline }}</p>
        <TavernButton
          color="neutral"
          variant="ghost"
          size="sm"
          :icon="still ? 'i-lucide-play' : 'i-lucide-pause'"
          :label="still ? 'Play animations' : 'Pause animations'"
          @click="toggleStill"
        />
      </div>

      <div v-if="view.game === 'x01'" class="oche">
        <div class="wall">
          <TavernDartsDartboard :darts="shown?.darts ?? []" :look="shown?.look ?? 0" :throw-key="`${view.round}-${view.shown}`" :still="still" />
          <p class="caption">{{ shown ? `${shown.name}: ${shown.darts.map(dartText).join(', ')}` : 'No darts yet' }}</p>
        </div>
        <ol class="scores" aria-label="Players in throwing order">
          <li v-for="s in view.board" :key="s.id" class="seat" :class="{ current: view.turn === s.id && view.phase === 'round', winner: view.result?.winners.includes(s.id) }">
            <TavernAvatar :avatar="s.avatar" :stage="0" :still="still" />
            <div class="min-w-0">
              <strong class="name"><TavernDartsKey :look="s.look" />{{ s.name }}</strong>
              <p class="status"><span class="big">{{ s.left }}</span> left, {{ nudgesText(s.nudges) }}</p>
              <p class="status">{{ [x01Status(view, s), s.heckled && 'Heckled'].filter(Boolean).join('. ') }}</p>
            </div>
          </li>
        </ol>
      </div>

      <ul v-else class="scores groups" aria-label="Players">
        <li v-for="{ s, shown: g } in groups" :key="s.id" class="seat group" :class="{ winner: view.result?.winners.includes(s.id) || g?.won }">
          <TavernAvatar :avatar="s.avatar" :stage="0" :still="still" />
          <div class="min-w-0">
            <strong class="name"><TavernDartsKey :look="s.look" />{{ s.name }}</strong>
            <p class="status">Won {{ s.wins }} of {{ ROUNDS_TO_WIN }}, {{ nudgesText(s.nudges) }}</p>
            <p class="status">{{ [groupingStatus(view, s), s.heckled && 'Heckled'].filter(Boolean).join('. ') }}</p>
          </div>
          <div class="wall">
            <TavernDartsDartboard :darts="asDarts(g?.darts ?? [])" :look="s.look" :throw-key="s.darts ? view.round : 'last'" :still="still || !s.darts" />
            <p class="caption">{{ g ? `${g.darts.join(', ')}. ${g.text}` : 'No darts yet' }}</p>
          </div>
        </li>
      </ul>

      <div class="pot">
        <h3 class="!my-0 text-lg">The pot</h3>
        <TavernPot :view="view" :note="dartsStakeNote(view)" />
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
import { dartText } from '#shared/tavern/darts'
import type { GroupingView, X01View } from '#shared/tavern/dartsViews'
import { ROUNDS_TO_WIN } from '#shared/tavern/grouping'
import { asDarts, dartsStakeNote, dartsWaiting, dartsWinText, groupingShown, groupingStatus, nudgesText, x01Status } from '~/utils/tavern/darts'

// The shared screen for both darts games. In 301, one board with the latest darts; in Closest
// Grouping, a board each. Darts only show once they're settled, so a lean doesn't.
const props = defineProps<{ view: X01View | GroupingView }>()
const { still, toggleStill } = useTavernStill()
const recent = computed(() => props.view.feed.slice(-4))
const shown = computed(() => props.view.game === 'x01' ? props.view.board.find(s => props.view.game === 'x01' && s.id === props.view.shown) : undefined)
const groups = computed(() => props.view.game === 'grouping' ? props.view.board.map(s => ({ s, shown: groupingShown(s) })) : [])

const headline = computed(() => {
  const v = props.view
  if (v.phase === 'over') return v.result?.ended ? 'The game is over' : dartsWinText(v)
  if (v.game === 'x01') return v.turn ? `${dartsWaiting(v)} to throw` : 'Reach 0 or below, finishing on a double or the bull'
  if (v.phase !== 'round') return 'Tightest group wins the round'
  return `${v.stage === 'throw' ? 'Throwing' : 'Picking nudges'}: ${dartsWaiting(v)}`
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
.news-line { flex: 1 1 12rem; min-width: 0; font-size: 1.125rem; overflow-wrap: anywhere; }
.oche {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
  gap: 0.75rem;
}
.wall { min-width: 0; padding: 0.75rem; background: var(--ui-bg); }
/* The whole board shows without scrolling on a big screen */
.oche .dartboard { max-width: min(100%, 60dvh); margin-inline: auto; }
.caption { margin: 0.5rem 0 0; text-align: center; overflow-wrap: anywhere; }
.scores {
  display: grid;
  align-content: start;
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.groups { grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr)); }
.seat {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 0.5rem 1rem;
  margin: 0;
  padding: 0.75rem;
  background: var(--ui-bg-elevated);
  border: 3px solid var(--ui-border);
}
.group .wall { grid-column: 1 / -1; }
.group .dartboard { max-width: 15rem; margin-inline: auto; }
.seat.current { background: var(--ui-bg-accented); border-color: var(--ui-border-accented); }
.seat.winner { border-color: var(--ui-secondary); }
.name {
  display: block;
  font-family: var(--font-tavern);
  font-size: 1.25rem;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.big { font-family: var(--font-tavern); font-size: 1.5rem; color: var(--ui-text-highlighted); }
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
