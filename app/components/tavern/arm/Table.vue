<template>
  <div ref="wrap">
    <canvas
      ref="canvas"
      :width="logicalWidth"
      :height="HEIGHT"
      :style="{ width: `${logicalWidth * scale}px`, height: `${HEIGHT * scale}px` }"
      aria-hidden="true"
    />
  </div>
</template>

<script setup lang="ts">
import { useElementSize } from '@vueuse/core'
import { PIN } from '#shared/tavern/arm'
import type { Avatar } from '#shared/tavern/avatar'
import { BAR_EDGE, drawBar, drawCandle, drawWall, Patron } from '~/utils/tavern/scene'
import { SPRITE } from '~/utils/tavern/sprites'
import { drawArmWrestle } from '~/utils/tavern/tables'

// Two wrestlers with their arms locked. `arm` is in notches, above 0 the left one's way. All
// decoration: the board says the same in words.
const props = defineProps<{ pair: [Avatar, Avatar], arm: number, still: boolean }>()

const HEIGHT = 96
const TOP = 20
const TABLE = TOP + BAR_EDGE
const APART = 56

const wrap = useTemplateRef<HTMLElement>('wrap')
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const { width } = useElementSize(wrap)
const scale = computed(() => wholePixels(Math.min(5, width.value / 120)))
const logicalWidth = computed(() => Math.max(120, Math.floor(width.value / scale.value)))

const patrons = [new Patron(), new Patron()]
// The arm as drawn, easing towards where it should be
let drawn = props.arm / PIN

const { repaint } = useTavernPixels(() => patrons, () => props.still, (time, still) => {
  const g = canvas.value?.getContext('2d')
  if (!g) return
  const middle = Math.round(logicalWidth.value / 2)
  const t = still ? 0 : time
  const target = props.arm / PIN
  drawn = still ? target : drawn + Math.max(-0.07, Math.min(0.07, target - drawn))
  drawWall(g, logicalWidth.value, HEIGHT, true)
  drawBar(g, logicalWidth.value, TABLE, HEIGHT - TABLE)
  patrons.forEach((p, i) => p.draw(g, middle + (i ? 1 : -1) * APART / 2 - SPRITE / 2, TOP, time, still, false))
  drawArmWrestle(g, middle, TABLE, APART, ...props.pair, t, drawn)
  for (const side of [-1, 1]) drawCandle(g, middle + side * Math.min(80, Math.round(logicalWidth.value / 2) - 10), HEIGHT - 14, t + side * 9)
})

async function sync() {
  await Promise.all(patrons.map((p, i) => p.update({ avatar: toRaw(props.pair[i]!), stage: 0, sips: 0, lastResult: null })))
  repaint()
}
onMounted(sync)
watch(() => props.pair, sync)
watch(() => props.arm, repaint)
// Resizing a canvas clears it, so draw again once the new size is on the page
watch([logicalWidth, scale], repaint, { flush: 'post' })
</script>

<style scoped>
canvas {
  display: block;
  margin-inline: auto;
  image-rendering: pixelated;
}
</style>
