<template>
  <UCard as="section" aria-labelledby="camp-heading" :ui="{ body: 'flex flex-col gap-6' }">
    <h3 id="camp-heading" class="my-0 text-lg">{{ now.title }}</h3>
    <p class="my-0">{{ now.text }}</p>
    <div v-if="now.roll" class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <DmTravelOutcome v-for="(b, i) in now.buttons" :key="b.step" :passed="!i" :label="b.label" @click="act({ type: 'camp', step: b.step })" />
    </div>
    <div v-else class="flex flex-wrap gap-3">
      <UButton v-for="(b, i) in now.buttons" :key="b.step" :color="i ? 'neutral' : 'secondary'" :variant="i ? 'subtle' : 'solid'" size="lg" :label="b.label" class="max-w-full" :ui="{ label: 'whitespace-normal text-left' }" @click="act({ type: 'camp', step: b.step })" />
    </div>
  </UCard>
</template>

<script setup lang="ts">
import type { Camp, TravelAction, Walk } from '#shared/dm/travel'

// The steps of looking for somewhere to rest once they've ended the walk
const props = defineProps<{ walk: Walk, act: (action: TravelAction) => Promise<boolean> }>()

type Step = Extract<TravelAction, { type: 'camp' }>['step']
const now = computed(() => {
  const steps: Record<Exclude<Camp, 'over'>, { title: string, text: string, /** The buttons are how the roll went: passed, then failed. */ roll?: true, buttons: { step: Step, label: string }[] }> = {
    search: { title: 'Look for a safe camp', text: `Have the party describe the refuge they hope to find. Then one of them rolls any skill that fits, DC ${props.walk.dc}. Someone can help.`, roll: true, buttons: [{ step: 'found', label: 'Success' }, { step: 'nothing', label: 'Failure' }] },
    wrong: { title: 'Something is wrong with it', text: 'Describe the place they found and what they notice, not what it means. Then they choose.', buttons: [{ step: 'again', label: 'Keep looking (+1 Exhaustion)' }, { step: 'rest', label: 'Rest anyway' }, { step: 'dontRest', label: 'Don\'t rest' }] },
    watch: { title: 'Someone keeps watch', text: `Whoever keeps watch rolls, DC ${props.walk.dc}.`, roll: true, buttons: [{ step: 'quiet', label: 'Pass' }, { step: 'disturbed', label: 'Fail' }] },
    trouble: { title: 'The night goes badly', text: 'Pick what happens. A nightmare can come from what they hoped for.', buttons: [{ step: 'attack', label: 'An attack' }, { step: 'nightmare', label: 'A nightmare (+1 Exhaustion, no rest)' }] },
  }
  return steps[props.walk.camp as Exclude<Camp, 'over'>]
})
</script>
