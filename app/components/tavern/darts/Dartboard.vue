<template>
  <svg viewBox="-120 -120 240 240" class="dartboard" aria-hidden="true" focusable="false">
    <circle r="118" class="surround" />
    <g v-for="(n, i) in BOARD" :key="n" :class="i % 2 ? 'light' : 'dark'">
      <path v-for="b in BANDS" :key="b.ring" :d="wedge(i, b.from, b.to)" :class="b.ring % 2 ? 'accent' : 'plain'" />
      <text v-bind="spot(i, 108)" class="number" text-anchor="middle" dominant-baseline="central">{{ n }}</text>
    </g>
    <circle r="17" class="outer-bull" />
    <circle r="8" class="bull" />
    <g v-for="(d, i) in darts" :key="`${throwKey}-${i}`" :transform="place(d, i)">
      <g :class="{ thrown: !still }">
        <path d="M0 0 L13 -13" class="shaft" />
        <path d="M11 -11 l2 -11 l9 -9 l0 9 l9 0 l-9 9 z" class="flight" />
        <circle r="3" class="tip" />
      </g>
    </g>
  </svg>
</template>

<script setup lang="ts">
import { BOARD, type Dart } from '#shared/tavern/darts'

// A dartboard with someone's darts in it. A picture only: the words beside it always say the same.
withDefaults(defineProps<{ darts: Dart[], /** Changes with each throw, so new darts land again. */ throwKey?: string | number, still?: boolean }>(), { throwKey: 0, still: false })

/** Each ring by its d6 face, wider than on a real board so it reads on a phone. */
const BANDS = [
  { ring: 1, from: 84, to: 98 },
  { ring: 2, from: 56, to: 84 },
  { ring: 3, from: 43, to: 56 },
  { ring: 4, from: 17, to: 43 },
]
const point = (degrees: number, r: number) => {
  const a = (degrees - 90) * Math.PI / 180
  return [Math.cos(a) * r, Math.sin(a) * r].map(n => Math.round(n * 100) / 100) as [number, number]
}
const spot = (i: number, r: number) => {
  const [x, y] = point(i * 18, r)
  return { x, y }
}
function wedge(i: number, from: number, to: number) {
  const [a, b] = [i * 18 - 9, i * 18 + 9]
  return `M${point(a, to)} A${to} ${to} 0 0 1 ${point(b, to)} L${point(b, from)} A${from} ${from} 0 0 0 ${point(a, from)} Z`
}
/** Darts in the same spot sit side by side. */
function place({ number, ring }: Dart, i: number) {
  const band = BANDS.find(b => b.ring === ring)
  const [x, y] = band ? point(BOARD.indexOf(number) * 18 + (i - 1) * 4, (band.from + band.to) / 2) : point(i * 120, ring === 5 ? 12.5 : 3)
  return `translate(${x} ${y})`
}
</script>

<style scoped>
.dartboard { display: block; width: 100%; height: auto; }
.surround { fill: var(--tavern-edge); }
.dark .plain { fill: var(--tavern-slate); }
.light .plain { fill: var(--tavern-parchment); }
.dark .accent, .bull { fill: var(--tavern-red); }
.light .accent, .outer-bull { fill: var(--tavern-green); }
path, circle { stroke: var(--tavern-edge); stroke-width: 1; }
.number { font: 400 17px var(--font-tavern); fill: var(--tavern-chalk); }
.shaft { stroke: var(--ui-secondary); stroke-width: 4; stroke-linecap: round; }
.flight { fill: var(--ui-secondary); stroke-width: 1.5; }
.tip { fill: var(--color-white); stroke-width: 1.5; }
@media (prefers-reduced-motion: no-preference) {
  .thrown { animation: land 0.25s ease-in; }
}
@keyframes land {
  from { translate: 30px -40px; scale: 2.2; opacity: 0; }
}
</style>
