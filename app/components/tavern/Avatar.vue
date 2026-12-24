<template>
  <canvas ref="canvas" width="64" height="64" class="portrait" role="img" :aria-label="label" />
</template>

<script setup lang="ts">
import { lookOf, type Avatar } from '#shared/tavern/avatar'
import { STAGES } from '#shared/tavern/drinking'
import { BAR_EDGE, drawBar, drawWall, Patron } from '~/utils/tavern/scene'

// One character at the bar (Tavern Games spec "Avatar art"): their species and class, their drunk
// stage, and a drink when `sips` goes up. Size it in multiples of 64px so the pixels stay even.
const props = withDefaults(defineProps<{
  avatar: Avatar
  stage: number
  /** Saves made so far; each rise plays a drink. */
  sips?: number
  /** Whether the latest save was kept down. */
  lastResult?: boolean | null
  still?: boolean
}>(), { sips: 0, lastResult: null, still: false })

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const label = computed(() => `${lookOf(props.avatar)}, ${STAGES[props.stage]!.look.toLowerCase()}`)
const patron = new Patron()
const TOP = 5

const { repaint } = useTavernPixels(() => [patron], () => props.still, (time, still) => {
  const g = canvas.value?.getContext('2d')
  if (!g) return
  drawWall(g, 64, 64, false)
  drawBar(g, 64, TOP + BAR_EDGE, 64 - TOP - BAR_EDGE)
  patron.draw(g, 0, TOP, time, still)
})

async function sync() {
  await patron.update({ avatar: toRaw(props.avatar), stage: props.stage, sips: props.sips, lastResult: props.lastResult })
  repaint()
}
onMounted(sync)
watch(() => [props.avatar, props.stage, props.sips, props.lastResult], sync, { deep: true })
</script>

<style scoped>
.portrait {
  display: block;
  image-rendering: pixelated;
  box-shadow: 0 0 0 4px var(--tavern-edge, var(--color-black)), 0 0 0 6px var(--tavern-brass-dim, var(--ui-border));
}
</style>
