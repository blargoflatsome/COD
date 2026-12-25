<template>
  <div class="flex flex-col gap-8">
    <DmTravelTrack :view="view" :walk="walk" :act="act" />

    <div class="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <!-- What to do now -->
      <div class="flex min-w-0 flex-col gap-8">
        <UCard v-if="last && !walk.camp" as="section" aria-labelledby="last-heading" :ui="{ body: 'flex flex-col gap-4' }">
          <h3 id="last-heading" class="my-0 flex items-center gap-2 text-lg">
            <UIcon :name="last.passed ? 'i-lucide-circle-check' : 'i-lucide-circle-x'" class="size-5 shrink-0" :class="last.passed ? 'text-success' : 'text-error'" />
            Shift {{ walk.shifts.length }} {{ last.passed ? 'succeeded' : 'failed' }}
          </h3>
          <p v-if="last.passed" class="my-0">Ask {{ nameOf(last.lead) }} to describe a detail that brings them closer.</p>
          <template v-else>
            <p class="my-0">Ask {{ asked.name }}: "What did your character dread finding on the road?" or "What misremembered detail just manifested?"</p>
            <p v-if="asked.hope" class="my-0 wrap-anywhere whitespace-pre-line"><span class="text-muted">They hoped for:</span> {{ asked.hope }}</p>
          </template>
          <UFormField :label="last.passed ? 'What changed' : 'What manifested'" class="mt-2">
            <UTextarea :key="walk.shifts.length" :default-value="last.note" :maxlength="NOTE_MAX" :rows="2" autoresize class="w-full" @change="act({ type: 'note', shift: walk.shifts.length - 1, text: ($event.target as HTMLTextAreaElement).value })" />
          </UFormField>
        </UCard>

        <UCard v-if="going" as="section" aria-label="This Shift" class="ring-2 ring-secondary" :ui="{ body: 'flex flex-col gap-8' }">
          <section aria-labelledby="checks-heading" class="flex flex-col gap-4">
            <h3 id="checks-heading" class="my-0 text-lg"><span class="text-muted">1.</span> Road Checks <span class="text-base font-normal text-muted">(optional)</span></h3>
            <p class="my-0 text-sm text-muted">Each once a Shift, by anyone but the Lead Walker, against DC {{ walk.dc }} without Cohesion. Help gives Advantage.</p>
            <ul class="mt-2 mb-0 grid list-none grid-cols-1 gap-5 !pl-0 sm:grid-cols-2">
              <li v-for="c in checks" :id="`check-${c.id}`" :key="c.id" tabindex="-1" class="my-0 min-w-0 scroll-mt-20 rounded-md border border-default p-4">
                <template v-if="c.tried"><s>{{ c.name }}</s> <span class="block text-sm text-muted">{{ checkText(c.tried) }}. {{ c.once ? 'Once a walk.' : 'They can try it again next Shift.' }}</span></template>
                <template v-else>
                  <strong>{{ c.name }}</strong> <span class="block text-sm text-muted">{{ c.roll }}{{ c.once ? ', once a walk' : '' }}</span>
                  <form v-if="c.id === 'trace'" class="mt-4" novalidate @submit.prevent="saveTrace">
                    <UFormField label="Stealth total" help="Replaces the old total, even if it's worse. Compare it to whoever is following.">
                      <div class="flex gap-2">
                        <UInput v-model.number="roll" type="number" inputmode="numeric" class="w-24" />
                        <UButton type="submit" color="neutral" variant="subtle" label="Save" aria-label="Save the Stealth total" />
                      </div>
                    </UFormField>
                  </form>
                  <div v-else class="mt-4 grid grid-cols-1 gap-3">
                    <DmTravelOutcome v-for="passed in [true, false]" :key="String(passed)" :passed="passed" :label="passed ? 'Pass' : 'Fail'" :of="c.name" :effect="checkEffect(c, passed)" @click="makeCheck({ type: 'check', check: c.id, passed })" />
                  </div>
                </template>
              </li>
            </ul>
          </section>

          <section aria-labelledby="lead-heading" class="flex flex-col gap-5 border-t border-default pt-8">
            <h3 id="lead-heading" class="my-0 text-lg"><span class="text-muted">2.</span> The Lead Walker rolls</h3>
            <div class="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <UFormField label="Who leads"><USelect v-model="lead" :items="leads" placeholder="Pick who leads" class="w-full" /></UFormField>
              <UFormField label="Skill"><USelect v-model="skill" :items="skills" class="w-full" /></UFormField>
            </div>
            <p class="my-0" role="status">{{ needs.sum }} <strong>{{ needs.roll }}</strong></p>
          </section>

          <section aria-labelledby="result-heading" class="flex flex-col gap-5 border-t border-default pt-8">
            <h3 id="result-heading" class="my-0 text-lg"><span class="text-muted">3.</span> How did it go?</h3>
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <DmTravelOutcome v-for="passed in [true, false]" :key="String(passed)" :passed="passed" :label="passed ? 'Success' : 'Failure'" :effect="shiftEffect(passed)" :disabled="!lead" @click="shift(passed)" />
            </div>
          </section>
        </UCard>
        <DmTravelCamp v-else-if="walk.camp && walk.camp !== 'over'" :walk="walk" :act="act" class="ring-2 ring-secondary" />
        <DmTravelThreshold v-else-if="atThreshold(walk)" :view="view" :walk="walk" :act="act" class="ring-2 ring-secondary" />
        <DmTravelFinish v-else :view="view" :walk="walk" :act="act" class="ring-2 ring-secondary" />
      </div>

      <!-- Kept to one side: things that can happen at any time, and what has happened so far -->
      <div class="flex min-w-0 flex-col gap-8">
        <UCard v-if="going" as="section" aria-labelledby="dc-heading" :ui="{ body: 'flex flex-col gap-6' }">
          <h3 id="dc-heading" class="my-0 text-lg">Change the DC</h3>
          <UFormField label="Why it changed" hint="Optional" help="Type this first. It goes in the story.">
            <UInput v-model="why" :maxlength="NOTE_MAX" autocomplete="off" class="w-full" />
          </UFormField>
          <!-- The new DC is read out by the message bar (Bar.vue) -->
          <div class="flex items-center gap-4">
            <UButton color="neutral" variant="subtle" size="xl" square icon="i-lucide-minus" aria-label="Lower the DC" @click="changeDc(-1)" />
            <p class="!my-0 min-w-10 text-center text-2xl font-bold text-highlighted"><span class="sr-only">DC </span>{{ walk.dc }}</p>
            <UButton color="neutral" variant="subtle" size="xl" square icon="i-lucide-plus" aria-label="Raise the DC" @click="changeDc(1)" />
          </div>
        </UCard>

        <UCard as="section" aria-labelledby="event-heading" :ui="{ body: 'flex flex-col gap-6' }">
          <h3 id="event-heading" class="my-0 text-lg">On the road</h3>
          <form class="flex flex-col gap-5" novalidate @submit.prevent="addEvent('encounter')">
            <UFormField label="A Haven's name, or what they ran into" help="A Haven is also added to Places.">
              <UInput v-model="event" :maxlength="NOTE_MAX" autocomplete="off" class="w-full" />
            </UFormField>
            <div class="flex flex-wrap gap-3">
              <UButton type="submit" color="neutral" variant="subtle" label="Add encounter" />
              <UButton color="neutral" variant="subtle" label="Add Haven" @click="addEvent('haven')" />
            </div>
          </form>
          <div class="flex flex-col gap-4 border-t border-default pt-6">
            <h4 class="my-0 text-base">The story so far</h4>
            <DmTravelStory :walk="walk" />
            <p v-if="!walk.shifts.length && !walk.events.length && !walk.checks.length" class="my-0 text-sm text-muted">Nothing yet. Shifts, Road Checks and what they meet show here.</p>
          </div>
          <details class="rounded-md border border-default">
            <summary class="min-h-11 cursor-pointer px-4 py-2.5">Hopes</summary>
            <DmTravelHopes class="px-4 pt-3 pb-4" :walk="walk" />
          </details>
        </UCard>
        <DmListButtons />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { sheetWord, signed } from '#shared/characters/changes'
import type { SheetSkill } from '#shared/dndbeyond/sheet'
import { ROAD_CHECKS, type RoadCheck } from '#shared/dm/roadChecks'
import { arrived, atThreshold, checkText, checkTried, legSuccesses, NOTE_MAX, onTheRoad, outcomeOf, OUTCOMES, SCOUT_BONUS, SHIFTS_NEEDED, SKILLS, type TravelAction, type Walk } from '#shared/dm/travel'
import type { TravelView } from '#shared/dm/travelStore'

// A walk under way: Road Checks, Shifts, the DC, and what happens on the road
const props = defineProps<{ view: TravelView, walk: Walk, act: (action: TravelAction) => Promise<boolean> }>()

const going = computed(() => onTheRoad(props.walk))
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

/** Whose dread a failed Shift asks about: someone else each time. */
const asked = computed(() => {
  const ids = Object.keys(props.walk.names)
  const id = ids[props.walk.shifts.filter(s => !s.passed).length % ids.length]!
  return { name: nameOf(id), hope: props.walk.hopes[id] }
})

const why = ref('')
/** The DC being saved, so quick taps each count. */
let saving: number | null = null
async function changeDc(by: number) {
  const reason = why.value
  why.value = ''
  const dc = (saving ?? props.walk.dc) + by
  saving = dc
  if (!await props.act({ type: 'dc', dc, why: reason })) why.value ||= reason
  if (saving === dc) saving = null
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
  const count = `That's ${legSuccesses(next)} of ${SHIFTS_NEEDED} successes`
  if (atThreshold(next)) return `${count}, so they reach the Threshold.`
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
