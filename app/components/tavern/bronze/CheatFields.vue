<template>
  <p class="!my-0 text-sm">{{ cheat.description }}</p>
  <TavernTurnDie v-if="cheat.id === 'nudge' && usable" v-model:die="die" v-model:to="to" :dice="dice" :turns="turns" />
</template>

<script setup lang="ts">
import type { BronzeCheat } from '#shared/tavern/bronze'
import type { DieTurn } from '~/composables/useTurnDie'

// What a cheat does, and which die to turn, for a player's phone and the DM's NPCs
defineProps<{ cheat: BronzeCheat, usable: boolean, dice: number[], turns: DieTurn[] }>()
const die = defineModel<number>('die', { required: true })
const to = defineModel<number>('to', { required: true })
</script>
