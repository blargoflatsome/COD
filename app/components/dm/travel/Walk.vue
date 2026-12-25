<template>
  <div class="space-y-6">
    <UCard as="section" aria-label="How it's going">
      <dl class="!my-0 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div v-for="s in stats" :key="s.label">
          <dt class="text-sm text-muted">{{ s.label }}</dt>
          <dd class="!m-0 text-xl text-highlighted">{{ s.value }}</dd>
        </div>
      </dl>
      <p v-if="walk.exhaustion >= WARN_AT" class="!mb-0 text-warning"><strong class="!text-warning">Careful:</strong> {{ DEADLY }} levels of Exhaustion is death, counting any they had before the walk.</p>
      <p v-if="walk.plan.blind" class="!mb-0">Blind Travel: take more liberties with what happens and where they end up.</p>
      <div v-if="going" class="mt-4 flex flex-wrap items-end gap-2">
        <UButton color="neutral" variant="outline" class="size-11 justify-center" icon="i-lucide-minus" aria-label="Lower the DC by 1" @click="changeDc(-1)" />
        <UButton color="neutral" variant="outline" class="size-11 justify-center" icon="i-lucide-plus" aria-label="Raise the DC by 1" @click="changeDc(1)" />
        <UFormField label="Why the DC changed" hint="Optional" class="min-w-0 flex-1 basis-48">
          <UInput v-model="why" :maxlength="NOTE_MAX" autocomplete="off" class="w-full" />
        </UFormField>
      </div>
    </UCard>

    <UCard v-if="last && !walk.camp" as="section" aria-labelledby="last-heading">
      <h3 id="last-heading" class="!mt-0 text-lg">Shift {{ walk.shifts.length }} {{ last.passed ? 'succeeded' : 'failed' }}</h3>
      <p v-if="last.passed" class="!mt-0">Ask {{ nameOf(last.lead) }} to describe a detail that brings them closer.</p>
      <template v-else>
        <p class="!mt-0">Ask {{ asked.name }}: "What did your character dread finding on the road?" or "What misremembered detail just manifested?"</p>
        <p v-if="asked.hope" class="wrap-anywhere whitespace-pre-line"><span class="text-muted">They hoped for:</span> {{ asked.hope }}</p>
      </template>
      <UFormField :label="last.passed ? 'What changed' : 'What manifested'">
        <UTextarea :key="walk.shifts.length" :default-value="last.note" :maxlength="NOTE_MAX" :rows="2" autoresize class="w-full" @change="act({ type: 'note', shift: walk.shifts.length - 1, text: ($event.target as HTMLTextAreaElement).value })" />
      </UFormField>
    </UCard>

    <template v-if="going">
      <UCard as="section" aria-labelledby="checks-heading">
        <h3 id="checks-heading" class="!mt-0 text-lg">Road Check</h3>
        <p class="!mt-0 text-sm text-muted">One a Shift, by anyone but the Lead Walker. Someone else can help, for Advantage. The DC is {{ walk.dc }}, without Cohesion.</p>
        <p v-if="done" role="status">Done this Shift: {{ checkText(done) }}.</p>
        <ul class="!my-0 list-none divide-y divide-default !pl-0">
          <li v-for="c in ROAD_CHECKS" :key="c.id" class="!my-0 flex flex-wrap items-center gap-3 py-3">
            <div class="min-w-0 flex-1 basis-56">
              <component :is="isUsedUp(walk, c.id) ? 's' : 'strong'">{{ c.name }}</component><span v-if="isUsedUp(walk, c.id)" class="text-muted"> (used)</span>
              <span class="block text-sm">{{ c.roll }}</span>
              <span class="block text-sm text-muted">{{ c.id === 'trace' ? 'The new total replaces the old one, even if it\'s worse. Compare it to whoever is following.' : `Pass: ${c.id === 'scout' ? `DC -${SCOUT_BONUS}` : c.pass}. Fail: ${c.fail}.` }}</span>
            </div>
            <form v-if="c.id === 'trace'" class="flex items-end gap-2" novalidate @submit.prevent="saveTrace">
              <UFormField label="Stealth total"><UInput v-model="roll" type="number" inputmode="numeric" class="w-24" :disabled="!!done" /></UFormField>
              <UButton type="submit" color="neutral" variant="outline" label="Save" aria-label="Save the Stealth total" :disabled="!!done" />
            </form>
            <div v-else class="flex gap-2">
              <UButton v-for="passed in [true, false]" :key="String(passed)" :color="passed ? 'secondary' : 'neutral'" size="lg" :label="passed ? 'Pass' : 'Fail'" :aria-label="`${passed ? 'Pass' : 'Fail'}: ${c.name}`" :disabled="!!done || isUsedUp(walk, c.id)" @click="act({ type: 'check', check: c.id, passed })" />
            </div>
          </li>
        </ul>
      </UCard>

      <UCard as="section" aria-labelledby="lead-heading">
        <h3 id="lead-heading" class="!mt-0 text-lg">Lead Walker</h3>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <UFormField label="Who leads"><USelect v-model="lead" :items="leads" placeholder="Pick who leads" class="w-full" /></UFormField>
          <UFormField label="Skill"><USelect v-model="skill" :items="skills" class="w-full" /></UFormField>
        </div>
        <p role="status">{{ needs }}</p>
        <div class="flex flex-wrap gap-2">
          <UButton color="secondary" size="lg" label="Success" @click="shift(true)" />
          <UButton color="neutral" size="lg" label="Failure" @click="shift(false)" />
        </div>
      </UCard>
    </template>
    <DmTravelCamp v-else-if="walk.camp && walk.camp !== 'over'" :walk="walk" :act="act" />
    <DmTravelFinish v-else :view="view" :walk="walk" :act="act" />

    <UCard as="section" aria-labelledby="event-heading">
      <h3 id="event-heading" class="!mt-0 text-lg">On the road</h3>
      <form class="space-y-3" novalidate @submit.prevent="addEvent('encounter')">
        <UFormField label="A Haven's name, or what they ran into">
          <UInput v-model="event" :maxlength="NOTE_MAX" autocomplete="off" class="w-full" />
        </UFormField>
        <div class="flex flex-wrap gap-2">
          <UButton type="submit" color="neutral" variant="outline" label="Add encounter" />
          <UButton color="neutral" variant="outline" label="Add Haven" @click="addEvent('haven')" />
        </div>
      </form>
      <DmTravelStory class="mt-4" :walk="walk" />
      <details class="mt-4 rounded-md border border-default">
        <summary class="min-h-11 cursor-pointer px-3 py-2">Hopes</summary>
        <DmTravelHopes class="px-3 pb-3" :walk="walk" />
      </details>
    </UCard>

    <UButton v-if="going" color="neutral" variant="outline" size="lg" icon="i-lucide-tent" label="End the walk" @click="act({ type: 'endWalk' })" />
    <DmListButtons />
  </div>
</template>

<script setup lang="ts">
import { sheetWord, signed } from '#shared/characters/changes'
import type { SheetSkill } from '#shared/dndbeyond/sheet'
import { ROAD_CHECKS } from '#shared/dm/roadChecks'
import { arrived, checkNow, checkText, DEADLY, isUsedUp, NOTE_MAX, SCOUT_BONUS, SHIFTS_NEEDED, SKILLS, stealth, successes, WARN_AT, type TravelAction, type Walk } from '#shared/dm/travel'
import type { TravelView } from '#shared/dm/travelStore'

// A walk under way: Road Checks, Shifts, the DC, and what happens on the road
const props = defineProps<{ view: TravelView, walk: Walk, act: (action: TravelAction) => Promise<boolean> }>()

const going = computed(() => !props.walk.camp && !arrived(props.walk))
const done = computed(() => checkNow(props.walk))
const last = computed(() => props.walk.shifts.at(-1))
const nameOf = (id: string) => props.walk.names[id] ?? 'someone'
const stats = computed(() => [
  { label: 'Successes', value: `${successes(props.walk)} of ${SHIFTS_NEEDED}` },
  { label: 'DC', value: props.walk.dc },
  { label: 'Cohesion', value: signed(props.walk.cohesion) },
  { label: 'Exhaustion when it ends', value: props.walk.exhaustion },
  ...(stealth(props.walk) === null ? [] : [{ label: 'Stealth', value: stealth(props.walk) }]),
])

/** Whose dread a failed Shift asks about: someone else each time. */
const asked = computed(() => {
  const ids = Object.keys(props.walk.names)
  const id = ids[props.walk.shifts.filter(s => !s.passed).length % ids.length]!
  return { name: nameOf(id), hope: props.walk.hopes[id] }
})

const why = ref('')
async function changeDc(by: number) {
  const reason = why.value
  why.value = ''
  if (!await props.act({ type: 'dc', dc: props.walk.dc + by, why: reason })) why.value = reason
}

const roll = ref<number | string>('')
async function saveTrace() {
  // An empty box counts as 0, which would be saved as their roll
  if (await props.act({ type: 'check', check: 'trace', roll: roll.value === '' ? NaN : Number(roll.value) })) roll.value = ''
}

const lead = ref<string>()
const skill = ref<SheetSkill>('survival')
const leads = computed(() => Object.entries(props.walk.names).map(([value, label]) => ({ value, label })))
const bonus = (s: string) => props.view.party.find(p => p.id === lead.value)?.skills?.[s]
const skills = computed(() => SKILLS.map(value => ({ value, label: bonus(value) === undefined ? sheetWord(value) : `${sheetWord(value)} ${signed(bonus(value)!)}` })))
const needs = computed(() => {
  const total = props.walk.dc - props.walk.cohesion
  const b = lead.value ? bonus(skill.value) : undefined
  if (b === undefined) return `They need a total of ${total} or more, before Cohesion.`
  const die = total - b
  return die <= 1 ? 'Any roll succeeds.' : die > 20 ? 'They can\'t reach it on the die alone.' : `They need ${die} or more on the d20.`
})
const shift = (passed: boolean) => props.act({ type: 'shift', lead: lead.value ?? '', skill: skill.value, passed })

const event = ref('')
async function addEvent(kind: 'haven' | 'encounter') {
  if (await props.act({ type: 'event', kind, text: event.value })) event.value = ''
}
</script>
