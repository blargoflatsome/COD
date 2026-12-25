<template>
  <UCard as="section" aria-labelledby="camp-heading">
    <h3 id="camp-heading" class="!mt-0 text-lg">{{ now.title }}</h3>
    <p class="!mt-0">{{ now.text }}</p>
    <div class="flex flex-wrap gap-2">
      <UButton v-for="(b, i) in now.buttons" :key="b.step" :color="i ? 'neutral' : 'secondary'" :variant="i ? 'outline' : 'solid'" size="lg" :label="b.label" class="max-w-full" :ui="{ label: 'whitespace-normal text-left' }" @click="act({ type: 'camp', step: b.step })" />
    </div>
  </UCard>
</template>

<script setup lang="ts">
import type { Camp, TravelAction, Walk } from '#shared/dm/travel'

// The steps of looking for somewhere to rest once they've ended the walk
const props = defineProps<{ walk: Walk, act: (action: TravelAction) => Promise<boolean> }>()

type Step = Extract<TravelAction, { type: 'camp' }>['step']
const now = computed(() => {
  const steps: Record<Exclude<Camp, 'over'>, { title: string, text: string, buttons: { step: Step, label: string }[] }> = {
    search: { title: 'Look for a safe camp', text: `Have the party describe the refuge they hope to find. Then one of them rolls any skill that fits, DC ${props.walk.dc}. Someone can help.`, buttons: [{ step: 'found', label: 'Success' }, { step: 'nothing', label: 'Failure' }] },
    wrong: { title: 'Something is wrong with it', text: 'Describe the place they found and what they notice, not what it means. Then they choose.', buttons: [{ step: 'again', label: 'Keep looking (+1 Exhaustion)' }, { step: 'rest', label: 'Rest anyway' }, { step: 'dontRest', label: 'Don\'t rest' }] },
    watch: { title: 'Someone keeps watch', text: `Whoever keeps watch rolls, DC ${props.walk.dc}.`, buttons: [{ step: 'quiet', label: 'Pass' }, { step: 'disturbed', label: 'Fail' }] },
    trouble: { title: 'The night goes badly', text: 'Pick what happens. A nightmare can come from what they hoped for.', buttons: [{ step: 'attack', label: 'An attack' }, { step: 'nightmare', label: 'A nightmare (+1 Exhaustion, no rest)' }] },
  }
  return steps[props.walk.camp as Exclude<Camp, 'over'>]
})
</script>
