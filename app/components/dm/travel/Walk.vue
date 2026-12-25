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
      <details v-if="going" class="mt-4 rounded-md border border-default">
        <summary class="min-h-11 cursor-pointer px-3 py-2">Change the DC</summary>
        <div class="space-y-3 px-3 pb-3">
          <UFormField label="Why it changed" hint="Optional" help="Type this first. It goes in the story when you tap a button.">
            <UInput v-model="why" :maxlength="NOTE_MAX" autocomplete="off" class="w-full" />
          </UFormField>
          <div class="flex flex-wrap gap-2">
            <UButton color="neutral" variant="outline" size="lg" icon="i-lucide-minus" :label="`Lower to ${walk.dc - 1}`" @click="changeDc(-1)" />
            <UButton color="neutral" variant="outline" size="lg" icon="i-lucide-plus" :label="`Raise to ${walk.dc + 1}`" @click="changeDc(1)" />
          </div>
        </div>
      </details>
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
        <h3 id="checks-heading" class="!mt-0 text-lg">1. Road Checks (optional)</h3>
        <p class="!mt-0 text-sm text-muted">As many as they like, each once a Shift, by anyone but the Lead Walker. They roll against DC {{ walk.dc }}, without Cohesion. Someone else can help, for Advantage. Tap how it went.</p>
        <ul class="!my-0 list-none divide-y divide-default !pl-0">
          <li v-for="c in checks" :id="`check-${c.id}`" :key="c.id" tabindex="-1" class="!my-0 scroll-mt-20 py-3">
            <template v-if="c.tried"><s>{{ c.name }}</s> <span class="text-sm text-muted">{{ checkText(c.tried) }}. {{ c.once ? 'Once a walk.' : 'They can try it again next Shift.' }}</span></template>
            <template v-else>
              <strong>{{ c.name }}</strong> <span class="text-sm text-muted">{{ c.roll }}{{ c.once ? ', once a walk' : '' }}</span>
              <form v-if="c.id === 'trace'" class="mt-2" novalidate @submit.prevent="saveTrace">
                <UFormField label="Stealth total" help="Replaces the old total, even if it's worse. Compare it to whoever is following.">
                  <div class="flex gap-2">
                    <UInput v-model.number="roll" type="number" inputmode="numeric" class="w-24" />
                    <UButton type="submit" color="neutral" variant="outline" label="Save" aria-label="Save the Stealth total" />
                  </div>
                </UFormField>
              </form>
              <div v-else class="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <DmTravelOutcome v-for="passed in [true, false]" :key="String(passed)" :passed="passed" :label="passed ? 'Pass' : 'Fail'" :of="c.name" :effect="checkEffect(c, passed)" @click="makeCheck({ type: 'check', check: c.id, passed })" />
              </div>
            </template>
          </li>
        </ul>
      </UCard>

      <UCard as="section" aria-labelledby="lead-heading">
        <h3 id="lead-heading" class="!mt-0 text-lg">2. The Lead Walker rolls</h3>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <UFormField label="Who leads"><USelect v-model="lead" :items="leads" placeholder="Pick who leads" class="w-full" /></UFormField>
          <UFormField label="Skill"><USelect v-model="skill" :items="skills" class="w-full" /></UFormField>
        </div>
        <p role="status">{{ needs.sum }} <strong>{{ needs.roll }}</strong></p>
        <h3 class="text-lg">3. How did it go?</h3>
        <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <DmTravelOutcome v-for="passed in [true, false]" :key="String(passed)" :passed="passed" :label="passed ? 'Success' : 'Failure'" :effect="shiftEffect(passed)" :disabled="!lead" @click="shift(passed)" />
        </div>
      </UCard>
    </template>
    <DmTravelCamp v-else-if="walk.camp && walk.camp !== 'over'" :walk="walk" :act="act" />
    <DmTravelFinish v-else :view="view" :walk="walk" :act="act" />

    <UCard as="section" aria-labelledby="event-heading">
      <h3 id="event-heading" class="!mt-0 text-lg">On the road</h3>
      <form class="space-y-3" novalidate @submit.prevent="addEvent('encounter')">
        <UFormField label="A Haven's name, or what they ran into" help="Either one goes in the story below. A Haven is also added to Places.">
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

    <div v-if="going">
      <UButton color="neutral" variant="outline" size="lg" icon="i-lucide-tent" label="End the walk" @click="act({ type: 'endWalk' })" />
      <p class="!mb-0 text-sm text-muted">They stop before they arrive, which is a Drift, and look for a camp.</p>
    </div>
    <DmListButtons />
  </div>
</template>

<script setup lang="ts">
import { sheetWord, signed } from '#shared/characters/changes'
import type { SheetSkill } from '#shared/dndbeyond/sheet'
import { ROAD_CHECKS, type RoadCheck } from '#shared/dm/roadChecks'
import { arrived, checkText, checkTried, DEADLY, NOTE_MAX, outcomeOf, OUTCOMES, SCOUT_BONUS, SHIFTS_NEEDED, SKILLS, stealth, successes, WARN_AT, type TravelAction, type Walk } from '#shared/dm/travel'
import type { TravelView } from '#shared/dm/travelStore'

// A walk under way: Road Checks, Shifts, the DC, and what happens on the road
const props = defineProps<{ view: TravelView, walk: Walk, act: (action: TravelAction) => Promise<boolean> }>()

const going = computed(() => !props.walk.camp && !arrived(props.walk))
const checks = computed(() => ROAD_CHECKS.map(c => ({ ...c, tried: checkTried(props.walk, c.id) })))
async function makeCheck(action: Extract<TravelAction, { type: 'check' }>) {
  if (!await props.act(action)) return false
  // The button that was tapped is gone, so the focus moves to the result
  await nextTick()
  document.getElementById(`check-${action.check}`)?.focus()
  return true
}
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
  if (await makeCheck({ type: 'check', check: 'trace', roll: roll.value === '' ? NaN : Number(roll.value) })) roll.value = ''
}

const lead = ref<string>()
const skill = ref<SheetSkill>('survival')
const leads = computed(() => Object.entries(props.walk.names).map(([value, label]) => ({ value, label })))
const bonus = (s: string) => props.view.party.find(p => p.id === lead.value)?.skills?.[s]
const skills = computed(() => SKILLS.map(value => ({ value, label: bonus(value) === undefined ? sheetWord(value) : `${sheetWord(value)} ${signed(bonus(value)!)}` })))
/** What goes into the Lead Walker's roll, and what that leaves for the die. */
const needs = computed(() => {
  const { dc, cohesion } = props.walk
  if (!lead.value) return { sum: `The DC is ${dc}.`, roll: 'Pick who leads to see what they need.' }
  const b = bonus(skill.value)
  const word = sheetWord(skill.value)
  if (b === undefined) return { sum: `The DC is ${dc}, and Cohesion adds ${signed(cohesion)}.`, roll: `They need ${dc - cohesion} or more from the d20 and their ${word} bonus.` }
  const die = dc - cohesion - b
  return {
    sum: `The DC is ${dc}. ${nameOf(lead.value)} adds ${word} ${signed(b)} and Cohesion ${signed(cohesion)}.`,
    roll: die <= 1 ? 'Any roll succeeds.' : die > 20 ? 'They can\'t reach it on the die alone.' : `They need ${die} or more on the d20.`,
  }
})
/** What tapping Success or Failure does. */
function shiftEffect(passed: boolean) {
  if (!lead.value) return 'Pick who leads first.'
  const { walk } = props
  if (!passed) return `Exhaustion goes from ${walk.exhaustion} to ${walk.exhaustion + 1}, something manifests, and Shift ${walk.shifts.length + 2} starts.`
  const next: Walk = { ...walk, shifts: [...walk.shifts, { lead: lead.value, skill: skill.value, passed, note: '' }] }
  const count = `That's ${successes(next)} of ${SHIFTS_NEEDED} successes`
  return arrived(next) ? `${count}, so the walk ends in a ${OUTCOMES[outcomeOf(next)]}.` : `${count}, and Shift ${next.shifts.length + 1} starts.`
}
/** What tapping Pass or Fail on a Road Check does. */
function checkEffect(check: RoadCheck, passed: boolean) {
  const { dc, exhaustion } = props.walk
  if (!passed) return `${check.fail[0]!.toUpperCase()}${check.fail.slice(1)}.`
  if (check.id === 'scout') return `The DC goes from ${dc} to ${Math.max(1, dc - SCOUT_BONUS)}.`
  return exhaustion ? `Exhaustion goes from ${exhaustion} to ${exhaustion - 1}.` : 'Exhaustion is already 0, so it stays there.'
}
const shift = (passed: boolean) => props.act({ type: 'shift', lead: lead.value ?? '', skill: skill.value, passed })

const event = ref('')
async function addEvent(kind: 'haven' | 'encounter') {
  if (await props.act({ type: 'event', kind, text: event.value })) event.value = ''
}
</script>
