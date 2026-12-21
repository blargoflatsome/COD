<template>
  <div class="space-y-6">
    <div v-if="you.alerts.length" class="space-y-2" role="alert">
      <UAlert
        v-for="a in you.alerts"
        :key="a.id"
        color="warning"
        variant="subtle"
        :title="a.text"
        close
        @update:open="act({ type: 'dismiss', alert: a.id })"
      />
    </div>

    <UCard v-if="you.prompt" class="border border-secondary">
      <h2 class="!my-0 text-lg">Roleplay it</h2>
      <p class="text-white">{{ you.prompt }}</p>
      <UButton color="neutral" variant="outline" label="Done" @click="act({ type: 'dismiss', prompt: true })" />
    </UCard>

    <UCard>
      <div class="flex items-center gap-4">
        <TavernAvatar :stage="you.stage" class="h-32 w-28 shrink-0" still />
        <div>
          <p class="!my-0 text-2xl font-bold text-white">Drunk Score {{ you.ds }}</p>
          <p class="!my-0">{{ STAGES[you.stage]!.look }}. {{ STAGES[you.stage]!.effect }}.</p>
          <p v-if="you.advantageNext" class="!my-0 text-sm text-muted">Advantage on your next Con save.</p>
          <p v-if="you.lie !== null" class="!my-0 text-sm text-muted">Everyone else sees you as: {{ STAGES[you.lie]!.look.toLowerCase() }}.</p>
        </div>
      </div>
      <p v-if="you.lieSlipped" class="text-sm text-muted">You reached a new stage, so your act slipped. Try again below to keep faking.</p>
      <UButton v-if="you.lie !== null" class="mt-2" color="neutral" variant="outline" size="sm" label="Drop the lie" @click="act({ type: 'drop-lie' })" />
    </UCard>

    <div class="space-y-2">
      <UButton
        v-if="canDrink"
        color="secondary"
        size="xl"
        block
        icon="i-lucide-beer"
        :label="`Drink the ${drink.name}`"
        @click="act({ type: 'drink' })"
      />
      <p class="!my-0 text-center text-muted" role="status">{{ waiting }}</p>
      <p v-if="save" class="!my-0 text-center">{{ saveText }}</p>
    </div>

    <UCard v-if="!out && view.phase !== 'over'">
      <template #header>
        <h2 class="!my-0 text-lg">Cheat</h2>
      </template>
      <ul class="!my-0 space-y-4 !pl-0 list-none">
        <li v-for="c in CHEATS" :key="c.id" class="!my-0 space-y-2">
          <h3 class="!my-0 text-base !text-white">{{ c.label }}</h3>
          <p class="!my-0 text-sm text-muted">{{ c.description }} Everyone else's {{ c.against === 'passivePerception' ? 'Passive Perception' : 'Passive Insight' }} might catch you.</p>
          <URadioGroup
            v-if="c.skills.length > 1"
            v-model="skill[c.id]"
            legend="Roll with"
            orientation="horizontal"
            :items="c.skills.map(s => ({ label: SKILL_LABELS[s], value: s }))"
          />
          <UFormField v-if="c.pickStage" label="Look like">
            <USelect v-model="stage[c.id]" :items="fakeStages" class="w-full sm:w-64" />
          </UFormField>
          <UButton
            color="neutral"
            variant="outline"
            :disabled="used(c)"
            :label="used(c) ? 'Used this round' : `Try it (${SKILL_LABELS[skill[c.id] ?? c.skills[0]!]} ${sign(you.character[skill[c.id] ?? c.skills[0]!])})`"
            @click="act({ type: 'cheat', cheat: c.id, skill: skill[c.id] ?? c.skills[0], stage: stage[c.id] })"
          />
        </li>
      </ul>
    </UCard>

    <TavernBoard :board="view.board" :phase="view.phase" :you="you.seat" />
  </div>
</template>

<script setup lang="ts">
import { SKILL_LABELS, type Skill } from '#shared/tavern/character'
import { CHEATS, type CheatDef } from '#shared/tavern/cheats'
import { drinkById, MAX_FAKE_STAGE, STAGES, VOMITED } from '#shared/tavern/drinking'
import type { PlayerView, YouView } from '#shared/tavern/views'

// A player's phone during the drinking contest
const props = defineProps<{ view: PlayerView }>()
const emit = defineEmits<{ act: [action: object] }>()
const act = (a: object) => emit('act', a)

const you = computed(() => props.view.you as YouView)
const drink = computed(() => drinkById(props.view.drink))
const out = computed(() => you.value.stage >= VOMITED)
const me = computed(() => props.view.board.find(b => b.id === you.value.seat))
const canDrink = computed(() => props.view.phase === 'round' && !out.value && !me.value?.drank)
const save = computed(() => you.value.lastSave)

// Each cheat starts on its first skill and on the player's real look
const skill = reactive<Record<string, Skill>>(Object.fromEntries(CHEATS.map(c => [c.id, c.skills[0]!])))
const stage = reactive<Record<string, number>>(Object.fromEntries(CHEATS.filter(c => c.pickStage).map(c => [c.id, Math.min(props.view.you?.stage ?? 0, MAX_FAKE_STAGE)])))
const fakeStages = STAGES.slice(0, MAX_FAKE_STAGE + 1).map((s, i) => ({ label: s.look, value: i }))

const sign = (n: number) => n >= 0 ? `+${n}` : `${n}`
const used = (c: CheatDef) => !!c.perRound && (you.value.cheatsThisRound[c.id] ?? 0) >= c.perRound

const waiting = computed(() => {
  const v = props.view
  if (v.phase === 'over') return ''
  if (out.value) return 'You\'re out. Cheer on the others.'
  if (v.phase === 'lobby') return 'Waiting for the DM to start the first round.'
  if (v.phase === 'between') return 'Waiting for the DM to start the next round.'
  if (me.value?.skipped) return 'The DM skipped you this round.'
  if (me.value?.drank) return 'Waiting for the others to drink.'
  return `Round ${v.round}: your Con save is ${sign(you.value.character.con + STAGES[you.value.stage]!.penalty)} against DC ${drink.value.dc}.`
})

const saveText = computed(() => {
  const s = save.value
  if (!s) return ''
  const dice = s.edge === 'normal' ? `${s.natural}` : `${s.rolls.join(' and ')} with ${s.edge}, kept ${s.natural}`
  const result = s.passed ? 'you kept it down.' : `${s.fumble ? 'a fumble! ' : ''}+${s.points} Drunk Score.`
  return `Round ${s.round}: you rolled ${dice}, total ${s.total} against DC ${s.dc}: ${result}`
})
</script>
