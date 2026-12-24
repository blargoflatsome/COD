<template>
  <article class="space-y-2 border-4 border-default bg-muted p-3">
    <div class="flex flex-wrap items-baseline justify-between gap-x-3">
      <h3 class="!my-0 text-lg wrap-anywhere">{{ entry.title }}</h3>
      <span class="text-sm text-muted">{{ time }}</span>
    </div>
    <p v-if="entry.note" class="!my-0 whitespace-pre-line wrap-anywhere">{{ entry.note }}</p>
    <ul v-if="entry.rolls.length" class="!my-0 !pl-5 text-sm">
      <li v-for="(r, i) in entry.rolls" :key="i" class="!my-0">
        {{ r.name }}: {{ r.natural }} {{ r.bonus < 0 ? '−' : '+' }} {{ Math.abs(r.bonus) }} = <strong>{{ r.total }}</strong>{{ r.dc === null ? '' : ` against DC ${r.dc}, ${r.total >= r.dc ? 'success' : 'fail'}` }}{{ r.byHand ? ' (own dice)' : '' }}
      </li>
    </ul>
    <p v-if="entry.result" class="!my-0 text-highlighted wrap-anywhere">{{ entry.result }}</p>
    <p v-if="entry.gp < 0 && entry.hours + (entry.project ? 1 : 0)" class="!my-0">Costs {{ goldText(-entry.gp) }}.</p>
    <p v-if="entry.status === 'waiting'" class="!my-0 text-warning">Waiting for the DM.</p>
    <p v-if="entry.answer" class="!my-0 whitespace-pre-line wrap-anywhere"><strong>DM:</strong> {{ entry.answer }}</p>
    <slot />
  </article>
</template>

<script setup lang="ts">
import type { Entry } from '#shared/downtime/actions'
import { goldText, timeText } from '#shared/downtime/rules'

// One thing a character did, for the player and the DM
const props = defineProps<{ entry: Entry }>()
const time = computed(() => props.entry.hours ? `${props.entry.hours} hours` : props.entry.days ? timeText(props.entry.days) : 'No time')
</script>
