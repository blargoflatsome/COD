<template>
  <section aria-labelledby="board-heading">
    <div class="board">
      <div class="slate">
        <h2 id="board-heading" class="sr-only">The raid</h2>
        <p class="round">{{ tavernRoundText(view) }}</p>
        <p class="best">{{ view.best ? `Best last round: ${view.best.names}, ${view.best.points}` : `First to exactly ${TARGET} wins` }}</p>
        <TavernButton
          color="neutral"
          variant="ghost"
          size="sm"
          :icon="still ? 'i-lucide-play' : 'i-lucide-pause'"
          :label="still ? 'Play animations' : 'Pause animations'"
          @click="toggleStill"
        />
      </div>

      <div class="race" :style="{ '--lane': `${LANE * scale}px`, '--coast': `${COAST * scale}px` }">
        <ol class="names" aria-label="Raiders and their scores">
          <li v-for="s in view.board" :key="s.id">
            <span class="line"><strong class="truncate">{{ s.name }}</strong> <span class="points">{{ s.score }}</span></span>
            <span class="line truncate text-xs">{{ status(s) }}</span>
          </li>
        </ol>
        <div ref="sea" class="sea">
          <canvas ref="canvas" :width="logicalWidth" :height="height" :style="{ width: `${logicalWidth * scale}px`, height: `${height * scale}px` }" aria-hidden="true" />
        </div>
      </div>

      <div class="pot">
        <h3 class="!my-0 text-lg">The pot</h3>
        <TavernPot :view="view" :note="stakeNote(view)" />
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
import { useElementSize, useWindowSize } from '@vueuse/core'
import { TARGET, VILLAGES } from '#shared/tavern/bronze'
import type { BronzeBoardSeat, BronzeView } from '#shared/tavern/bronzeViews'
import { raidText, stakeNote } from '~/utils/tavern/bronze'
import { COAST, drawCoast, drawWater, LANE, Longship } from '~/utils/tavern/sea'

// The race to 100 (Tavern Games spec "Bronze Horde details"): a longship each, and the villages the
// best outing of the last round raided. The picture is decoration; the names beside it say the same.
const props = defineProps<{ view: BronzeView }>()
const { still, toggleStill } = useTavernStill()
const recent = computed(() => props.view.feed.slice(-3))

function status(s: BronzeBoardSeat) {
  if (props.view.phase === 'over') return props.view.result?.winners.includes(s.id) ? 'Wins!' : 'Beaten'
  if (props.view.phase === 'lobby') return 'Ready'
  const last = s.last ? raidText(s.last) : ''
  if (s.done || props.view.phase === 'between') return last
  if (s.throws) return `Raiding: ${s.throws} throw${s.throws === 1 ? '' : 's'}`
  return last ? `Last: ${last}` : 'Setting sail'
}

const sea = useTemplateRef<HTMLElement>('sea')
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const { width } = useElementSize(sea)
const { height: windowHeight } = useWindowSize({ initialHeight: 900 })
const height = computed(() => COAST + LANE * props.view.board.length)
// Whole screen pixels per sprite pixel, and small enough that every ship shows at once
const scale = computed(() => {
  const dpr = import.meta.client ? window.devicePixelRatio || 1 : 1
  const most = Math.min(4, width.value / 240, windowHeight.value * 0.6 / height.value)
  return Math.max(1, Math.floor(most * dpr) / dpr)
})
const logicalWidth = computed(() => Math.max(90, Math.floor(width.value / scale.value)))

const ships = new Map<string, Longship>()
const { repaint } = useTavernPixels(() => [], () => still.value, (time, paused) => {
  const g = canvas.value?.getContext('2d')
  if (!g) return
  const w = logicalWidth.value
  const t = paused ? 0 : time
  drawCoast(g, w, Math.min(VILLAGES, props.view.best?.points ?? 0), t)
  props.view.board.forEach((s, i) => {
    drawWater(g, w, COAST + i * LANE, t)
    ships.get(s.id)?.draw(g, w, COAST + i * LANE, i, t, paused)
  })
})

async function sync() {
  await Promise.all(props.view.board.map((s) => {
    let ship = ships.get(s.id)
    if (!ship) ships.set(s.id, ship = new Longship())
    return ship.update(toRaw(s.avatar), s.score)
  }))
  repaint()
}
onMounted(sync)
watch(() => props.view.board, sync)
// Resizing a canvas clears it, so draw again once the new size is on the page
watch([logicalWidth, scale, height], repaint, { flush: 'post' })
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
.best { flex: 1; font-size: 1.125rem; }
.race {
  display: grid;
  grid-template-columns: minmax(7.5rem, 13rem) minmax(0, 1fr);
  background: var(--ui-bg);
}
/* Each name sits level with its ship */
.names {
  min-width: 0;
  margin: 0;
  padding: var(--coast) 0 0;
  list-style: none;
}
.names li {
  display: grid;
  align-content: center;
  height: var(--lane);
  margin: 0;
  padding: 0 0.5rem;
  border-top: 2px solid var(--tavern-edge);
  line-height: 1.25;
}
.line { display: flex; justify-content: space-between; gap: 0.5rem; min-width: 0; }
.line.truncate { display: block; }
.names strong, .points { font-family: var(--font-tavern); font-size: 1.125rem; }
.points { color: var(--ui-secondary); }
.sea { min-width: 0; overflow: hidden; }
canvas { display: block; image-rendering: pixelated; }
.pot { margin-top: 0.75rem; padding: 0.5rem 0.75rem; background: var(--ui-bg); }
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
