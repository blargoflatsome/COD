<template>
  <div ref="wrap" class="scene">
    <div v-for="(row, r) in rows" :key="r" class="bar">
      <canvas
        :ref="el => { canvases[r] = el as HTMLCanvasElement | null }"
        :width="logicalWidth"
        :height="HEIGHT"
        :style="{ width: `${logicalWidth * scale}px`, height: `${HEIGHT * scale}px` }"
        aria-hidden="true"
      />
      <ul
        v-if="$slots.seat"
        class="seats"
        :aria-label="rows.length > 1 ? `Who's at the bar, row ${r + 1}` : 'Who\'s at the bar'"
        :style="{ gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))` }"
      >
        <li v-for="i in row" :key="seats[i]!.id">
          <slot name="seat" :index="i" />
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useElementSize } from '@vueuse/core'
import { BAR_EDGE, drawBar, drawCandle, drawWall, Patron, type PatronState } from '~/utils/tavern/scene'
import { SPRITE } from '~/utils/tavern/sprites'

// The tavern, side on: everyone sits along the bar (Tavern Games spec "The bar"). A full house
// gets a second bar below. The picture is decoration; the `seat` slot says the same in words.
const props = defineProps<{ seats: (PatronState & { id: string })[], still: boolean }>()

const HEIGHT = 100
const TOP = 20
/** The least room a person needs, in sprite pixels. */
const ELBOW_ROOM = 46

const wrap = useTemplateRef<HTMLElement>('wrap')
const canvases = ref<(HTMLCanvasElement | null)[]>([])
const { width } = useElementSize(wrap)

const perRow = computed(() => {
  const most = width.value >= 620 ? 6 : 3
  return Math.ceil(props.seats.length / Math.ceil(props.seats.length / most)) || 1
})
const rows = computed(() => {
  const all = props.seats.map((_, i) => i)
  return Array.from({ length: Math.ceil(all.length / perRow.value) }, (_, r) => all.slice(r * perRow.value, (r + 1) * perRow.value))
})
// Whole screen pixels per sprite pixel, or the art goes blurry and uneven
const scale = computed(() => {
  const dpr = import.meta.client ? window.devicePixelRatio || 1 : 1
  const most = Math.min(4, width.value / (perRow.value * ELBOW_ROOM))
  return Math.max(1, Math.floor(most * dpr) / dpr)
})
const logicalWidth = computed(() => Math.max(ELBOW_ROOM, Math.floor(width.value / scale.value)))

const people = new Map<string, Patron>()
const patron = (id: string) => {
  let p = people.get(id)
  if (!p) people.set(id, p = new Patron())
  return p
}

const { repaint } = useTavernPixels(() => [...people.values()], () => props.still, (time, still) => {
  const w = logicalWidth.value
  rows.value.forEach((row, r) => {
    const g = canvases.value[r]?.getContext('2d')
    if (!g) return
    drawWall(g, w, HEIGHT, true)
    drawBar(g, w, TOP + BAR_EDGE, HEIGHT - TOP - BAR_EDGE)
    const room = w / row.length
    row.forEach((seat, i) => patron(props.seats[seat]!.id).draw(g, Math.round(room * (i + 0.5) - SPRITE / 2), TOP, time, still))
    const candles = Math.max(1, Math.round(w / 130))
    for (let i = 0; i < candles; i++) drawCandle(g, Math.round(w * (i + 0.5) / candles), HEIGHT - 14, still ? 0 : time + i * 9)
  })
})

async function sync() {
  const here = new Set(props.seats.map(s => s.id))
  for (const id of people.keys()) if (!here.has(id)) people.delete(id)
  await Promise.all(props.seats.map(s => patron(s.id).update({ avatar: toRaw(s.avatar), stage: s.stage, sips: s.sips, lastResult: s.lastResult })))
  repaint()
}
onMounted(sync)
watch(() => props.seats, sync)
// Resizing a canvas clears it, so draw again once the new size is on the page
watch([logicalWidth, scale, rows], repaint, { flush: 'post' })

defineExpose({
  /** Everyone lifts a tankard, for show. */
  cheers: () => people.forEach(p => p.drink()),
})
</script>

<style scoped>
.scene {
  display: grid;
  gap: 1rem;
}
.bar { min-width: 0; }
canvas {
  display: block;
  margin-inline: auto;
  image-rendering: pixelated;
}
.seats {
  display: grid;
  gap: 0.375rem;
  margin: 0.5rem 0 0;
  padding: 0;
  list-style: none;
}
.seats li {
  min-width: 0;
  margin: 0;
  display: flex;
}
</style>
