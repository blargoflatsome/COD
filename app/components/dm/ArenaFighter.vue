<template>
  <UCard as="section" :aria-labelledby="`fighter-${fighter.id}`">
    <template #header>
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <h3 :id="`fighter-${fighter.id}`" ref="heading" tabindex="-1" class="!my-0 text-lg wrap-anywhere">{{ fighter.name }}</h3>
          <p class="!my-0">The crowd is <strong>{{ fighter.attitude }}</strong></p>
          <p v-if="favored" class="!my-0 flex items-center gap-2"><UIcon name="i-lucide-crown" class="size-5 shrink-0" aria-hidden="true" /> Has Favor</p>
        </div>
        <UButton color="neutral" variant="ghost" icon="i-lucide-x" class="size-11 shrink-0 justify-center" :aria-label="`Remove ${fighter.name}`" @click="tap($event, { type: 'remove', fighter: fighter.id })" />
      </div>
    </template>

    <div class="space-y-4">
      <div role="group" :aria-label="`What ${fighter.name} did`" class="flex flex-wrap gap-2">
        <UButton v-for="d in DID" :key="d.type" color="secondary" class="min-h-11" :label="d.label" @click="tap($event, { type: d.type, fighter: fighter.id })" />
      </div>

      <div v-for="c in checks" :key="c.key" role="group" :aria-labelledby="`${c.key}-${fighter.id}`" class="flex flex-wrap items-center justify-between gap-2">
        <p :id="`${c.key}-${fighter.id}`" class="!my-0">
          {{ c.label }}: <strong>DC {{ c.dc }}</strong>
          <span class="block text-sm text-muted">{{ c.who }}</span>
        </p>
        <div class="flex gap-2">
          <UButton color="neutral" variant="outline" class="min-h-11" label="Pass" @click="tap($event, c.pass)" />
          <UButton color="neutral" variant="outline" class="min-h-11" label="Fail" @click="tap($event, { type: 'fail', fighter: fighter.id })" />
        </div>
      </div>

      <div v-if="favored" role="group" :aria-labelledby="`spend-${fighter.id}`">
        <h4 :id="`spend-${fighter.id}`" class="!mt-0 !mb-2 text-base">Spend Favor</h4>
        <div class="grid gap-2">
          <UButton
            v-for="s in spends" :key="s.on" color="neutral" variant="outline" class="min-h-11 text-left"
            :ui="{ label: 'whitespace-normal' }" :label="s.label" @click="tap($event, { type: 'spend', fighter: fighter.id, on: s.on })"
          />
        </div>
      </div>
    </div>
  </UCard>
</template>

<script setup lang="ts">
import { EXCITE, PERFORM_DC, SWAY, type ArenaAction, type Fighter, type Spend } from '#shared/dm/arena'

// One fighter in the arena: how the crowd feels about them, and buttons for what just happened
const props = defineProps<{ fighter: Fighter, favored: boolean }>()
const emit = defineEmits<{ act: [action: ArenaAction] }>()
const heading = useTemplateRef<HTMLHeadingElement>('heading')

const DID = [
  { type: 'critical', label: 'Critical hit' },
  { type: 'drop', label: 'Dropped a foe' },
  { type: 'fumble', label: 'Fumble' },
] as const

const checks = computed(() => {
  const { id, attitude } = props.fighter
  return [
    { key: 'perform', label: 'Perform for Favor', dc: PERFORM_DC[attitude], who: 'Their Action. Charisma (Performance).', pass: { type: 'perform', fighter: id } as ArenaAction },
    ...SWAY[attitude].map(s => ({
      key: `sway-${s.to}`,
      label: `Sway to ${s.to}`,
      dc: s.dc,
      who: `A party member outside the fight${props.favored ? ', with advantage' : ''}.`,
      pass: { type: 'sway', fighter: id, to: s.to } as ArenaAction,
    })),
  ]
})

const spends = computed(() => {
  const to = EXCITE[props.fighter.attitude]
  const list: { on: Spend, label: string }[] = [
    { on: 'stabilize', label: 'Stabilize: drop to 1 hit point instead of 0' },
    { on: 'bonus', label: 'Critical hit: make a bonus melee attack' },
    { on: 'advantage', label: 'Advantage on one melee attack' },
  ]
  if (to) list.push({ on: 'excite', label: `Excite the crowd: ${props.fighter.attitude} to ${to}` })
  return list
})

/** A double tap counts once: the buttons can move after the first. */
async function tap(e: MouseEvent, action: ArenaAction) {
  if (e.detail > 1) return
  emit('act', action)
  await nextTick()
  // The button can go away with what it did, so the focus moves to the fighter
  if (document.activeElement === document.body) heading.value?.focus()
}
</script>
