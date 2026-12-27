<template>
  <article class="space-y-2 border-4 border-default bg-muted p-3">
    <div class="flex flex-wrap items-baseline justify-between gap-x-3">
      <h3 class="!my-0 text-lg wrap-anywhere">{{ entry.title }}</h3>
      <span class="text-sm text-muted">{{ time }}</span>
    </div>
    <p v-if="entry.note" class="!my-0 whitespace-pre-line wrap-anywhere">{{ entry.note }}</p>
    <ul v-if="entry.rolls.length" class="!my-0 !pl-5 text-sm">
      <li v-for="(r, i) in entry.rolls" :key="i" class="!my-0">
        {{ sumText(r) }} = <strong>{{ r.total }}</strong>{{ r.dc === null ? '' : ` against DC ${r.dc}, ${r.total >= r.dc ? 'success' : 'fail'}` }}{{ r.byHand ? ' (own dice)' : '' }}
      </li>
    </ul>
    <p v-if="entry.result" class="!my-0 text-highlighted wrap-anywhere">{{ entry.result }}</p>
    <ol v-if="entry.tries" class="!my-0 list-decimal !pl-8 text-sm">
      <li v-for="(t, i) in entry.tries" :key="i" class="!my-0">
        <template v-for="(r, j) in t.rolls" :key="j">{{ j ? ', ' : '' }}{{ sumText(r) }} = {{ r.total }}</template>: <strong>{{ outcome(t) }}</strong>
      </li>
    </ol>
    <p v-if="triesNote" class="!my-0 text-sm text-muted">{{ triesNote }}</p>
    <p v-if="entry.gp < 0 && (entry.hours || entry.project || entry.action === 'brew')" class="!my-0">Costs {{ goldText(-entry.gp) }}.</p>
    <p v-if="entry.used" class="!my-0">Uses {{ entry.used }}.</p>
    <p v-if="entry.status === 'waiting'" class="!my-0 text-warning">Waiting for the DM.</p>
    <p v-if="entry.answer" class="!my-0 whitespace-pre-line wrap-anywhere"><strong>DM:</strong> {{ entry.answer }}</p>
    <slot />
  </article>
</template>

<script setup lang="ts">
import type { Entry, Roll, Try } from '#shared/downtime/actions'
import { goldText, plural, timeText } from '#shared/downtime/rules'

// One thing a character did, for the player and the DM
const props = defineProps<{ entry: Entry }>()
const time = computed(() => props.entry.hours ? plural(props.entry.hours, 'hour') : props.entry.days ? timeText(props.entry.days) : 'No time')
/** What every roll of a repeated action shares, said once. */
const triesNote = computed(() => {
  const r = props.entry.tries?.[0]?.rolls[0]
  return r ? [r.dc && `Against DC ${r.dc}.`, r.byHand && 'Own dice.'].filter(Boolean).join(' ') : ''
})
const sumText = (r: Roll) => `${r.name}: ${r.natural} ${r.bonus < 0 ? '−' : '+'} ${Math.abs(r.bonus)}`
const outcome = (t: Try) => [t.gp && `${t.gp < 0 ? 'lost ' : ''}${goldText(Math.abs(t.gp))}`, t.strike && 'a Strike'].filter(Boolean).join(', ') || 'nothing'
</script>
