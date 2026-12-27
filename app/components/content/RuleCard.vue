<template>
  <section :aria-labelledby="id" class="rule-card journal-card min-w-0 p-4 sm:p-5">
    <div class="mb-3 flex flex-wrap items-center gap-2">
      <h3 :id="id" class="my-0 scroll-mt-20 text-highlighted">{{ name }}</h3>
      <RuleTag v-if="cost !== 'misc'">{{ cost === 'attack' ? '1 attack' : 'Full Action' }}</RuleTag>
      <RuleTag v-if="hb" hb />
    </div>
    <div v-if="roll || dc" class="mb-3 rounded-md bg-muted px-3 py-2 font-bold text-highlighted">
      <div v-if="roll">{{ roll }}</div>
      <div v-if="dc">DC: {{ dc }}</div>
    </div>
    <slot />
  </section>
</template>

<script setup lang="ts">
import type { RuleCost } from '#shared/rules/findRules'

// Used in markdown as :::rule-card{#id name="..." cost="attack" ...}. RuleFinder lists the same props (`result` shows only there)
defineProps<{
  id: string
  name: string
  cost: RuleCost
  hb?: boolean
  roll?: string
  dc?: string
  result: string
}>()
</script>
