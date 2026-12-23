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
import type { Avatar } from '#shared/tavern/avatar'
import { BAR_EDGE, drawBar, drawCandle, drawWall, Patron } from '~/utils/tavern/scene'
import { SPRITE } from '~/utils/tavern/sprites'
import { drawArmWrestle, drawDartboard, drawDice, drawFleet } from '~/utils/tavern/tables'

// The homepage's picture: an evening at the tavern, with its games being played. All decoration.
const props = defineProps<{ still: boolean }>()

const HEIGHT = 124
const TOP = 40
const TABLE = TOP + BAR_EDGE
/** The least room a person needs, in sprite pixels. */
const ELBOW_ROOM = 46

const look = (species: Avatar['species'], cls: Avatar['cls'], hair: number): Avatar => ({ species, cls, skin: 0, hair })
// Made-up regulars, middle pair first: they arm wrestle, and a wider screen fits the ones beside them
const regulars = [
  look('orc', 'barbarian', 0), look('dwarf', 'barbarian', 4),
  look('elf', 'druid', 3), look('tiefling', 'warlock', 0),
  look('halfling', 'bard', 2), look('human', 'wizard', 1),
].map(avatar => ({ avatar, patron: new Patron() }))

const wrap = useTemplateRef<HTMLElement>('wrap')
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const { width } = useElementSize(wrap)
const scale = computed(() => wholePixels(Math.min(3, width.value / (ELBOW_ROOM * (width.value >= 620 ? 6 : 3)))))
const logicalWidth = computed(() => Math.max(ELBOW_ROOM * 3, Math.floor(width.value / scale.value)))

const { repaint } = useTavernPixels(() => regulars.map(r => r.patron), () => props.still, (time, still) => {
  const g = canvas.value?.getContext('2d')
  if (!g) return
  const w = logicalWidth.value
  const middle = Math.round(w / 2)
  const t = still ? 0 : time
  const here = regulars.slice(0, Math.max(2, Math.min(6, 2 * Math.floor(w / ELBOW_ROOM / 2))))
  const room = Math.min(56, w / here.length)

  drawWall(g, w, HEIGHT, true)
  drawDartboard(g, middle, 32)
  drawBar(g, w, TABLE, HEIGHT - TABLE)
  here.forEach(({ patron }, i) => {
    const side = i % 2 ? 1 : -1
    const centre = middle + side * room * (Math.floor(i / 2) + 0.5)
    // The wrestlers' hands are full
    patron.draw(g, Math.round(centre - SPRITE / 2), TOP, time, still, i > 1)
  })
  drawArmWrestle(g, middle, TABLE, room, regulars[0]!.avatar, regulars[1]!.avatar, t)
  drawDice(g, Math.round(middle - room * 0.5 - 28), TABLE + 13)
  drawFleet(g, Math.round(middle + room * 0.5 - 18), TABLE + 9)
  drawCandle(g, middle, HEIGHT - 14, t)
})

onMounted(async () => {
  await Promise.all(regulars.map(({ avatar, patron }) => patron.update({ avatar, stage: 0, sips: 0, lastResult: null })))
  repaint()
})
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
