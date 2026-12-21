<template>
  <p class="!my-0 text-sm">{{ cheat.description }}</p>
  <URadioGroup
    v-if="cheat.skills.length > 1"
    v-model="skill"
    legend="Roll with"
    orientation="horizontal"
    :items="cheat.skills.map(s => ({ label: `${SKILL_LABELS[s]} ${sign(character[s])}`, value: s }))"
  />
  <URadioGroup v-if="cheat.target" v-model="target" legend="On who?" :items="targets" />
  <!-- Radios, not a dropdown: a dropdown's list opens behind the modal dialog -->
  <URadioGroup v-if="cheat.pickStage" v-model="stage" legend="Look like" :items="FAKE_STAGES" />
</template>

<script setup lang="ts">
import { SKILL_LABELS, type Character, type Skill } from '#shared/tavern/character'
import type { CheatDef } from '#shared/tavern/cheats'
import { MAX_FAKE_STAGE, STAGES } from '#shared/tavern/drinking'

// The choices a cheat needs (skill, who, how drunk to look), for a player's phone and the DM's NPCs
defineProps<{ cheat: CheatDef, character: Character, targets: { label: string, value: string }[] }>()
const skill = defineModel<Skill>('skill', { required: true })
const target = defineModel<string>('target', { required: true })
const stage = defineModel<number>('stage', { required: true })

const FAKE_STAGES = STAGES.slice(0, MAX_FAKE_STAGE + 1).map((s, i) => ({ label: s.look, value: i }))
const sign = (n: number) => n >= 0 ? `+${n}` : `${n}`
</script>
