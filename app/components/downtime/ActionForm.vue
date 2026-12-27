<template>
  <form ref="el" class="space-y-4" tabindex="-1" :aria-label="ACTIONS[action].name" novalidate @submit.prevent="emit('act', input())">
    <p class="!my-0 text-muted">{{ ACTIONS[action].about }} Time: {{ ACTIONS[action].time }}.</p>

    <template v-if="project">
      <p class="!my-0">{{ project.name }}: {{ timeText(project.done) }} of {{ timeText(project.need) }} done.</p>
    </template>
    <template v-else>
      <DowntimeCraftFields v-if="action === 'craft' || action === 'magic' || action === 'brew'" v-model="craft" :action="action" :sheet="sheet" :times="times" @days="form.days = Math.max(1, Math.min(left, $event))" />

      <UFormField v-if="action === 'copy'" label="Copy from">
        <USelect v-model="form.from" :items="sources" class="w-full" />
      </UFormField>

      <UFormField v-if="picks" :label="pickLabel">
        <USelect v-model="form.pick" :items="picks" placeholder="Pick one" class="w-full" />
      </UFormField>
      <UFormField v-else-if="typed" :label="typed">
        <UInput v-model="form.pick" :maxlength="PICK_MAX" autocomplete="off" class="w-full" />
      </UFormField>
      <UFormField v-if="action === 'copy' && form.from !== 'own'" label="Spell level">
        <USelect v-model="form.level" :items="levels" class="w-full" />
      </UFormField>

      <UFormField v-if="action === 'gamble'" label="Your DC">
        <USelect v-model="form.dc" :items="GAMBLE.map(([dc, gp]) => ({ label: `DC ${dc}: ${goldText(gp)}`, value: dc }))" placeholder="Pick one" class="w-full" />
      </UFormField>
      <UFormField v-if="how.length" label="Who or what is teaching you?">
        <USelect v-model="form.how" :items="how" placeholder="Pick one" class="w-full" />
      </UFormField>
      <UFormField v-if="noteLabel" :label="noteLabel">
        <UTextarea v-model="form.note" :rows="3" autoresize :maxrows="10" :maxlength="NOTE_MAX" class="w-full" />
      </UFormField>
      <p v-if="action === 'scroll' && scroll" class="!my-0">Takes {{ timeText(scroll.days) }} and costs {{ goldText(scroll.gp) }}. You need the spell prepared on every day you work on it.</p>
    </template>

    <UFormField v-if="takesDays" label="Days to spend" :help="`You have ${timeText(left)} left. What you don't finish carries over.`">
      <UInput v-model.number="form.days" type="number" inputmode="numeric" min="1" :max="left" class="w-full" />
    </UFormField>

    <UFormField v-if="most > 1" label="How many times?" :help="`You have ${timeText(left)} left, enough for ${most}.${rolls ? ' Each time has its own roll.' : ''}`">
      <UInput v-model.number="form.times" type="number" inputmode="numeric" min="1" :max="most" class="w-full" />
    </UFormField>

    <p v-if="action === 'gamble' || (!project && ['copy', 'scroll', 'craft', 'magic', 'brew'].includes(action))" class="!my-0">{{ gold < 0 ? `You owe ${goldText(-gold)}.` : `You have ${goldText(gold)}.` }}</p>
    <div role="status">
      <p v-if="risky" class="!my-0 text-warning">{{ DEBT_WARNING }}</p>
    </div>

    <DowntimeDiceField v-if="rolls" v-model="dice" :labels="diceLabels" />
    <p v-if="error" class="!my-0 text-error" role="alert">{{ error }}</p>
    <div class="flex flex-wrap gap-2">
      <TavernButton type="submit" color="secondary" :label="asks ? 'Send to the DM' : risky ? 'Gamble anyway' : 'Do it'" :loading="busy" />
      <TavernButton color="neutral" variant="ghost" label="Cancel" @click="emit('cancel')" />
    </div>
  </form>
</template>

<script setup lang="ts">
import type { CraftForm } from './CraftFields.vue'
import { signed } from '#shared/characters/changes'
import type { Sheet } from '#shared/dndbeyond/sheet'
import { NOTE_MAX, PICK_MAX, type ActionInput, type Progress } from '#shared/downtime/actions'
import { OTHER_ITEM } from '#shared/downtime/craft'
import {
  ACTIONS, CHALLENGES, checksFor, COPY_FROM, copyLevel, DEBT_WARNING, GAMBLE, goldText, isTraining, REPEATS, risksDebt, scribable, SCROLLS, subjectsFor, timeText, TRAINING, TWO_ROLLS, type ActionId,
} from '#shared/downtime/rules'

// Everything one action asks for. The server checks it all again, and its message shows here.
const props = defineProps<{ action: ActionId, sheet: Sheet, left: number, gold: number, /** Unfinished, to carry on with. */ project?: Progress, error: string, busy: boolean }>()
const emit = defineEmits<{ act: [input: ActionInput], cancel: [] }>()
const el = useTemplateRef<HTMLFormElement>('el')
onMounted(() => el.value?.focus())

const { action, sheet, project } = props
const training = isTraining(action)
const checks = checksFor(action, sheet).map(c => ({ label: `${c.name} (${signed(c.bonus)})`, value: c.id }))
const need = project ? project.need - project.done : training ? TRAINING[action].days : 1

const form = reactive({
  pick: checks.length === 1 && action !== 'pit' ? checks[0]!.value : undefined as string | undefined,
  how: undefined as string | undefined,
  from: 'spellbook' as keyof typeof COPY_FROM,
  level: 1,
  dc: undefined as number | undefined,
  note: '',
  days: Math.max(1, Math.min(props.left, need)),
  times: 1,
})
const craft = ref<CraftForm>({ name: '', consumable: false, helped: false })
const dice = ref<unknown[]>()
watch(() => form.from, () => { form.pick = undefined })

/** The most times that fit in the time left. */
const most = computed(() => Math.floor(props.left / (REPEATS[action] ?? Infinity)))
/** The times typed, or one that fits while a wrong number is being typed. The server turns the wrong one down. */
const times = computed(() => Math.max(1, Math.min(most.value, Math.floor(Number(form.times)) || 1)))
/** Losing every time would cost more than they have. */
const risky = computed(() => {
  const stake = GAMBLE.find(([dc]) => dc === form.dc)?.[1]
  return stake !== undefined && risksDebt(stake, times.value, props.gold)
})
const diceLabels = computed(() => {
  const each = TWO_ROLLS[action] ? checks.map(c => c.label) : ['d20']
  return times.value === 1 ? each : Array.from({ length: times.value }, (_, i) => each.map(l => `${i + 1}. ${l}`)).flat()
})

const how: string[] = training ? [...TRAINING[action].how] : []
const sources = Object.entries(COPY_FROM).map(([value, s]) => ({ label: s.name, value }))
const levels = Array.from({ length: copyLevel(sheet) }, (_, i) => i + 1)
const scroll = computed(() => {
  const spell = scribable(sheet).find(s => s.name === form.pick)
  return spell && SCROLLS[spell.level]
})
const takesDays = training || ['gather', 'scroll', 'craft', 'magic', 'assist'].includes(action)
const asks = computed(() => !project && (['gather', 'scene', 'robbery', 'attribute', 'magic'].includes(action) || craft.value.item === OTHER_ITEM))
const rolls = computed(() => ['busk', 'job', 'hustle', 'pickpocket', 'gamble', 'pit'].includes(action) || (action === 'copy' && form.from === 'scroll'))

const picks = computed(() => {
  if (action === 'pit') return Object.entries(CHALLENGES).map(([value, c]) => ({ label: `${c.name}: DC ${c.dc}, payout ×${c.multiplier}, Insight ${c.insight}`, value }))
  if (TWO_ROLLS[action]) return null // both are rolled, so there's nothing to pick
  if (action === 'scroll') return scribable(sheet).map(s => ({ label: `${s.name} (${s.level ? `level ${s.level}` : 'cantrip'})`, value: s.name }))
  if (action === 'copy' && form.from === 'own') return (sheet.spells ?? []).filter(s => s.spellbook).map(s => ({ label: `${s.name} (level ${s.level})`, value: s.name }))
  if (checks.length) return checks
  return subjectsFor(action, sheet)?.map(s => ({ label: s, value: s })) ?? null
})
const pickLabel = action === 'pit' ? 'Challenge' : action === 'scroll' || action === 'copy' ? 'Spell' : training ? 'What to train' : 'Roll'
const typed = ({ language: 'Which language?', tool: 'Which tool?', armor: 'Which armor or weapon?', copy: 'Spell' } as Partial<Record<ActionId, string>>)[action]
const noteLabel = ({
  attribute: 'How do you train it?',
  gather: 'What do you want to know, and how do you look for it?',
  scene: 'Who or what is the scene about?',
  job: 'What\'s the job?',
  robbery: 'What do you want to steal, and where is it?',
  magic: 'Anything your DM should know?',
  assist: 'Who do you help, and what do they make?',
} as Partial<Record<ActionId, string>>)[action] ?? (training ? 'Which trainers or books?' : '')

const crafts = ['craft', 'magic', 'brew'].includes(action)
const input = (): ActionInput => ({
  action,
  ...(project ? { project: project.id } : { pick: form.pick, how: form.how, from: form.from, level: form.level, dc: form.dc, note: form.note, ...(crafts && craft.value) }),
  days: form.days,
  times: form.times,
  debt: risky.value,
  dice: rolls.value ? dice.value : undefined,
})
</script>
