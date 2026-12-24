<template>
  <p v-if="!view.bracket" class="!my-0 text-muted">The bracket is drawn when the DM starts the first match. The party goes first, then NPCs.</p>
  <div v-else class="bracket">
    <section v-for="(matches, level) in view.bracket" :key="level" class="level">
      <h3 class="!my-0 text-lg">{{ levelName(view.bracket.length, level) }}</h3>
      <ol class="matches">
        <li v-for="(m, index) in matches" :key="index" class="match" :class="{ on: isNow({ level, index }) }">
          <p v-for="(id, side) in whoIn(m, { level, index })" :key="side" class="who" :class="{ won: id && wonBy(m, { level, index }) === id }">
            <template v-if="id">
              <span class="min-w-0 wrap-anywhere">{{ armName(view, id) }}</span>
              <span v-if="wonBy(m, { level, index }) === id" class="tag">Won</span>
            </template>
            <span v-else class="text-muted">{{ side && hasFreePass(level, m) ? 'Free pass' : 'To be decided' }}</span>
          </p>
          <p v-if="isNow({ level, index })" class="now">{{ view.phase === 'round' || spoiler ? 'On now' : 'Up next' }}</p>
        </li>
      </ol>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { ArmView } from '#shared/tavern/armViews'
import { hasFreePass, levelName, type BracketMatch, type MatchSpot } from '#shared/tavern/bracket'
import { armName } from '~/utils/tavern/arm'

// The tournament so far, one list a round. `spoiler`: the shared screen is still playing this match
// through, so its winner isn't shown yet.
const props = defineProps<{ view: ArmView, spoiler?: boolean }>()

const same = (a: MatchSpot | null, b: MatchSpot) => a?.level === b.level && a.index === b.index
const isNow = (spot: MatchSpot) => same(props.view.phase === 'round' || props.spoiler ? props.view.match : props.view.next, spot)
/** Both names, less whoever this match sends on. */
function whoIn(m: BracketMatch, { level, index }: MatchSpot) {
  const from = props.spoiler ? props.view.match : null
  return [m.a, m.b].map((id, side) => from && from.level === level - 1 && from.index === index * 2 + side ? null : id)
}
const wonBy = (m: BracketMatch, spot: MatchSpot) => props.spoiler && same(props.view.match, spot) ? null : m.winner
</script>

<style scoped>
.bracket {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
  gap: 1rem;
}
.level { min-width: 0; }
/* Each round sits level with the middle of the one it came from */
.matches {
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  gap: 0.5rem;
  margin: 0.5rem 0 0;
  padding: 0;
  list-style: none;
}
.match {
  margin: 0;
  background: var(--ui-bg-elevated);
  border: 3px solid var(--ui-border);
}
.match.on { border-color: var(--ui-secondary); }
.who {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  margin: 0;
  padding: 0.25rem 0.5rem;
  line-height: 1.3;
}
.who + .who { border-top: 1px solid var(--ui-border-accented); }
.who.won { color: var(--ui-text-highlighted); font-weight: 700; }
.tag { flex-shrink: 0; color: var(--ui-secondary); }
.now {
  margin: 0;
  padding: 0 0.5rem 0.25rem;
  color: var(--ui-secondary);
  font-size: 0.875rem;
}
</style>
