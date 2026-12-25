<template>
  <section aria-label="The walk so far" class="space-y-4 rounded-lg border border-default p-4">
    <ol class="!my-0 flex list-none flex-wrap items-center gap-x-2 gap-y-3 !pl-0">
      <li v-for="(s, i) in steps" :key="i" class="!my-0 flex min-w-0 items-center gap-2">
        <span v-if="i" class="w-3 shrink-0 border-t border-accented sm:w-5" aria-hidden="true" />
        <span class="flex min-w-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm" :class="s.box">
          <UIcon :name="s.icon" class="size-4 shrink-0" :class="s.tint" />
          <span class="min-w-0 wrap-anywhere" :class="{ 'sr-only': s.short }">{{ s.label }}</span>
          <span v-if="s.short" aria-hidden="true">{{ s.short }}</span>
        </span>
      </li>
    </ol>

    <dl class="!my-0 grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div v-for="s in stats" :key="s.label">
        <dt class="text-sm text-muted">{{ s.label }}</dt>
        <dd class="!m-0 text-xl text-highlighted">{{ s.value }}</dd>
      </div>
    </dl>
    <p v-if="walk.exhaustion >= WARN_AT" class="!my-0 text-warning"><strong class="!text-warning">Careful:</strong> {{ DEADLY }} levels of Exhaustion is death, counting any they had before the walk.</p>
    <p v-if="walk.plan.blind" class="!my-0">Blind Travel: take more liberties with what happens and where they end up.</p>

    <div class="flex flex-wrap gap-2 border-t border-default pt-4">
      <UButton v-if="going" color="neutral" variant="outline" icon="i-lucide-tent" label="End the walk" @click="act({ type: 'endWalk' })" />
      <UButton color="neutral" variant="ghost" icon="i-lucide-circle-x" label="Call off the walk" @click="callOff" />
    </div>
    <p class="!my-0 text-sm text-muted">
      <template v-if="going">Ending it is a Drift: they stop before they arrive and look for a camp. </template>Calling it off goes back to planning and saves nothing, for a test or a mistake.
    </p>
  </section>
</template>

<script setup lang="ts">
import { signed } from '#shared/characters/changes'
import { arrived, DEADLY, placeOf, SHIFTS_NEEDED, stealth, successes, WARN_AT, type TravelAction, type Walk } from '#shared/dm/travel'
import type { TravelView } from '#shared/dm/travelStore'

// Where the walk has got to at a glance: each Shift on the road from one place to the other, and the numbers that matter
const props = defineProps<{ view: TravelView, walk: Walk, act: (action: TravelAction) => Promise<boolean> }>()

const going = computed(() => !props.walk.camp && !arrived(props.walk))
const nameOf = (id: string) => placeOf(props.view.state, id)?.name

interface Step { label: string, short?: string, icon: string, tint: string, box: string }
const steps = computed<Step[]>(() => {
  const { walk } = props
  const plain = 'border-default'
  const done = walk.shifts.map((s, i): Step => ({
    label: `Shift ${i + 1}: ${s.passed ? 'success' : 'failure'}`,
    short: String(i + 1),
    icon: s.passed ? 'i-lucide-circle-check' : 'i-lucide-circle-x',
    tint: s.passed ? 'text-success' : 'text-error',
    box: plain,
  }))
  const left = SHIFTS_NEEDED - successes(walk)
  const ahead: Step[] = []
  if (going.value) {
    ahead.push({ label: `Shift ${walk.shifts.length + 1}: now`, icon: 'i-lucide-footprints', tint: 'text-secondary', box: 'border-secondary text-highlighted' })
    for (let i = 1; i < left; i++) ahead.push({ label: 'A success still needed', short: '?', icon: 'i-lucide-circle-dashed', tint: 'text-muted', box: 'border-dashed border-default text-muted' })
  }
  else if (walk.camp) ahead.push({ label: walk.camp === 'over' ? 'Camp' : 'Making camp', icon: 'i-lucide-tent', tint: 'text-secondary', box: 'border-secondary' })
  return [
    { label: nameOf(walk.plan.from) ?? 'Where they started', icon: 'i-lucide-map-pin', tint: 'text-muted', box: plain },
    ...done,
    ...ahead,
    { label: nameOf(walk.plan.to) ?? 'Where they\'re going', icon: walk.plan.threshold ? 'i-lucide-door-open' : 'i-lucide-flag', tint: arrived(walk) ? 'text-success' : 'text-muted', box: plain },
  ]
})

const stats = computed(() => [
  { label: 'Successes', value: `${successes(props.walk)} of ${SHIFTS_NEEDED}` },
  { label: 'DC', value: props.walk.dc },
  { label: 'Cohesion', value: signed(props.walk.cohesion) },
  { label: 'Exhaustion when it ends', value: props.walk.exhaustion },
  ...(stealth(props.walk) === null ? [] : [{ label: 'Stealth', value: stealth(props.walk) }]),
])

function callOff() {
  if (window.confirm('Call off this walk? Nothing goes in the Trip log and they\'re back to planning. Undo brings it back.')) props.act({ type: 'cancel' })
}
</script>
