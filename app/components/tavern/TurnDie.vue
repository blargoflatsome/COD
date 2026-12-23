<template>
  <URadioGroup v-model="die" legend="Which die?" orientation="horizontal" :items="dice.map((d, i) => ({ label: `${d}`, value: i }))" />
  <URadioGroup v-if="turns.length" v-model="to" legend="Turn it to" :items="turns" />
  <p v-else class="!my-0 text-sm">That die can't be turned far enough to help.</p>
</template>

<script setup lang="ts">
import type { DieTurn } from '~/composables/useTurnDie'

// Picking a die to turn over and what to turn it to, in any dice game's cheat window
defineProps<{ dice: number[], turns: DieTurn[] }>()
const die = defineModel<number>('die', { required: true })
const to = defineModel<number>('to', { required: true })
</script>
