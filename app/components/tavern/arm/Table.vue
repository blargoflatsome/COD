<template>
  <div ref="wrap">
    <canvas
      ref="canvas"
      :width="logicalWidth"
      :height="DUEL.height"
      :style="{ width: `${logicalWidth * scale}px`, height: `${DUEL.height * scale}px` }"
      aria-hidden="true"
    />
  </div>
</template>

<script setup lang="ts">
import { useElementSize } from '@vueuse/core'
import { PIN } from '#shared/tavern/arm'
import type { Avatar } from '#shared/tavern/avatar'
import { Patron } from '~/utils/tavern/scene'
import { drawDuel, DUEL } from '~/utils/tavern/tables'

// Two wrestlers face to face at a small table, their arms locked. `arm` is in notches, above 0 the left one's way. All
// decoration: the board says the same in words.
const props = defineProps<{ pair: [Avatar, Avatar], arm: number, still: boolean }>()

const wrap = useTemplateRef<HTMLElement>('wrap')
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const { width } = useElementSize(wrap)
const scale = computed(() => wholePixels(Math.min(5, width.value / DUEL.width)))
const logicalWidth = computed(() => Math.max(DUEL.width, Math.floor(width.value / scale.value)))

const patrons = [new Patron(), new Patron()]
// The arm as drawn, easing towards where it should be
let drawn = props.arm / PIN

const { repaint } = useTavernPixels(() => patrons, () => props.still, (time, still) => {
  const g = canvas.value?.getContext('2d')
  if (!g) return
  const t = still ? 0 : time
  const target = props.arm / PIN
  drawn = still ? target : drawn + Math.max(-0.07, Math.min(0.07, target - drawn))
  drawDuel(g, logicalWidth.value, patrons, props.pair, t, drawn, PIN)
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
