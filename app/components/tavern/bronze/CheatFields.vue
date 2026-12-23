<template>
  <p class="!my-0 text-sm">{{ cheat.description }}</p>
  <template v-if="cheat.id === 'nudge' && usable">
    <URadioGroup v-model="die" legend="Which die?" orientation="horizontal" :items="dice.map((d, i) => ({ label: `${d}`, value: i }))" />
    <URadioGroup v-if="turns.length" v-model="to" legend="Turn it to" :items="turns" />
    <p v-else class="!my-0 text-sm">That die can't be turned far enough to help.</p>
  </template>
</template>

<script setup lang="ts">
import type { BronzeCheat } from '#shared/tavern/bronze'

// What a cheat does, and which die to turn, for a player's phone and the DM's NPCs
defineProps<{ cheat: BronzeCheat, usable: boolean, dice: number[], turns: { label: string, value: number }[] }>()
const die = defineModel<number>('die', { required: true })
const to = defineModel<number>('to', { required: true })
</script>
