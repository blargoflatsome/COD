<template>
  <!-- Passed out: nothing left to do (spec "Out") -->
  <div v-if="you.stage >= PASSED_OUT" class="passed-out" role="status">
    <p class="!my-0 text-4xl font-bold text-white">You passed out</p>
  </div>

  <div v-else class="space-y-6">
    <UCard>
      <div class="flex items-center gap-4">
        <TavernAvatar
          :avatar="you.character.avatar"
          :stage="you.stage"
          :sips="me?.sips ?? 0"
          :last-result="me?.results.at(-1) ?? null"
          still
          class="h-32 w-28 shrink-0"
        />
        <div class="min-w-0 space-y-1">
          <p class="!my-0 text-lg font-bold text-white">{{ you.character.name }}</p>
          <p class="!my-0 text-2xl font-bold text-white">Drunk Score {{ you.ds }}</p>
          <p class="!my-0">{{ STAGES[you.stage]!.look }}. {{ STAGES[you.stage]!.effect }}.</p>
          <ul v-if="nextSave.length" class="!my-0 flex flex-wrap gap-1 !pl-0 list-none" aria-label="On your next Con save">
            <li v-for="n in nextSave" :key="n" class="!my-0">
              <UBadge color="neutral" variant="outline" :label="n" />
            </li>
          </ul>
        </div>
      </div>
      <p v-if="you.lieSlipped" class="text-sm text-muted">You reached a new stage, so your act slipped. Try again below to keep faking.</p>
      <UButton v-if="you.lie !== null" class="mt-2" color="neutral" variant="outline" size="sm" label="Drop the lie" @click="act({ type: 'drop-lie' })" />
    </UCard>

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

    <UCard v-for="from in you.offers" :key="from" class="border border-secondary">
      <h2 class="!my-0 text-lg">{{ nameOf(from) }} bought you a round!</h2>
      <p>Accept and you chug it: two saves at once. Keep both down and everyone else is shaken. Fail and {{ nameOf(from) }} gets advantage on their next save. You can always say no.</p>
      <div class="flex flex-wrap gap-2">
        <UButton color="secondary" icon="i-lucide-beer" label="Accept and chug" @click="act({ type: 'answer', from, accept: true })" />
        <UButton color="neutral" variant="outline" label="No thanks" @click="act({ type: 'answer', from, accept: false })" />
      </div>
    </UCard>

    <UCard v-if="view.vote" class="border border-secondary">
      <h2 class="!my-0 text-lg">Switch to {{ drinkById(view.vote.drink).name }}?</h2>
      <p>{{ nameOf(view.vote.by) }} called a vote. Majority wins; a tie changes nothing.</p>
      <div v-if="you.myVote === null" class="flex flex-wrap gap-2">
        <UButton color="secondary" label="Yes, switch" @click="act({ type: 'vote', yes: true })" />
        <UButton color="neutral" variant="outline" label="No, keep it" @click="act({ type: 'vote', yes: false })" />
      </div>
      <p v-else class="!mb-0 text-muted" role="status">You voted {{ you.myVote ? 'yes' : 'no' }}. {{ view.vote.voted.length }} of {{ view.vote.voters.length }} have voted.</p>
    </UCard>
    <p v-else-if="view.lastVote" class="!my-0 text-center text-muted" role="status">{{ lastVoteText }}</p>

    <UCard v-if="you.prompt" class="border border-secondary">
      <h2 class="!my-0 text-lg">Roleplay it</h2>
      <p class="text-white">{{ you.prompt }}</p>
      <UButton color="neutral" variant="outline" label="Done" @click="act({ type: 'dismiss', prompt: true })" />
    </UCard>

    <section v-if="!out" aria-labelledby="turn-heading" class="space-y-2">
      <h2 id="turn-heading" class="sr-only">Your drink</h2>
      <p class="!my-0 text-center text-lg text-white" role="status">{{ turnText }}</p>
      <div v-if="drinkBlocked === null" class="grid gap-2 sm:grid-cols-2">
        <UButton color="secondary" size="xl" block icon="i-lucide-beer" :label="`Drink the ${drink.name}`" @click="act({ type: 'drink' })" />
        <UButton
          color="neutral"
          variant="outline"
          size="xl"
          block
          icon="i-lucide-flame"
          :disabled="you.chugged"
          :label="you.chugged ? 'Chugged already this game' : 'Chug it: two at once'"
          @click="act({ type: 'drink', chug: true })"
        />
      </div>
      <p v-if="drinkBlocked === null && !you.chugged" class="!my-0 text-center text-sm text-muted">Chug it, once a game: two saves. Keep both down and you ignore your Drunk Score penalties next save, and everyone else has disadvantage on theirs.</p>
      <TavernDice v-if="you.lastSave?.rolls.length" :save="you.lastSave" :sips="me?.sips ?? 0" :still="still" />
      <div v-if="chugText.length" class="space-y-1 text-center" role="status">
        <p v-for="line in chugText" :key="line" class="!my-0">{{ line }}</p>
      </div>
      <p v-else-if="saveText" class="!my-0 text-center">{{ saveText }}</p>
    </section>
    <p v-else class="!my-0 text-center text-white" role="status">You vomited: you're out. You can still buy rounds, make a scene and vote.</p>

    <section aria-labelledby="moves-heading">
      <h2 id="moves-heading" class="text-lg">Moves</h2>
      <ul class="grid gap-3 !pl-0 list-none sm:grid-cols-2">
        <TavernMoveTile
          v-if="!out"
          title="Call a toast"
          icon="i-lucide-wine"
          :description="`Performance against DC ${TOAST_DC}, once a game. Good: you drink last and see how everyone does first. Bad: you drink first.`"
          :label="`Raise a toast (Performance ${sign(you.character.performance)})`"
          :blocked="toastBlocked"
          @go="act({ type: 'toast' })"
        />
        <TavernMoveTile
          title="Buy a round"
          icon="i-lucide-hand-coins"
          description="Once a round, for as many people as you like. Anyone who accepts has to chug it. If they fail, you get advantage on your next save."
          label="Pick who"
          :blocked="buyBlocked"
          @go="openBuy"
        />
        <TavernMoveTile
          title="Change the drink"
          icon="i-lucide-vote"
          description="Between rounds, call a vote to switch to any drink. Everyone still awake votes; majority wins."
          label="Call a vote"
          :blocked="voteBlocked"
          @go="openVote"
        />
      </ul>
    </section>

    <section aria-labelledby="cheats-heading">
      <h2 id="cheats-heading" class="text-lg">Cheats</h2>
      <p class="text-sm text-muted">Everyone else checks with their passive score. If they catch you, they get told; the game doesn't punish it.</p>
      <ul class="grid gap-3 !pl-0 list-none sm:grid-cols-2">
        <TavernMoveTile
          v-for="c in CHEATS"
          :key="c.id"
          :title="c.label"
          icon="i-lucide-eye-off"
          :description="c.description"
          :note="`${c.skills.map(s => SKILL_LABELS[s]).join(' or ')} against ${c.against === 'passivePerception' ? 'Passive Perception' : 'Passive Insight'}${c.perRound ? ', once a round' : ''}.`"
          label="Try it"
          :blocked="cheatBlocked(c)"
          @go="openCheat(c)"
        />
      </ul>
    </section>

    <TavernBoard :board="view.board" :phase="view.phase" :round="view.round" :drink="view.drink" :feed="view.feed" :you="you.seat" />

    <TavernDialog v-model="dialogOpen" :title="dialogTitle">
      <template v-if="dialog?.kind === 'buy'">
        <fieldset>
          <legend class="mb-2 text-sm text-muted">Who are you buying for?</legend>
          <UCheckbox
            v-for="s in others"
            :key="s.id"
            v-model="buyFor[s.id]"
            class="py-2"
            :label="s.name"
          />
        </fieldset>
        <p v-if="dialogError" class="!my-0 text-sm text-error" role="alert">{{ dialogError }}</p>
      </template>
      <template v-else-if="dialog?.kind === 'vote'">
        <URadioGroup v-model="voteDrink" legend="Switch to" :items="voteDrinks" />
      </template>
      <template v-else-if="dialog?.kind === 'cheat'">
        <p class="!my-0 text-sm">{{ dialog.cheat.description }}</p>
        <URadioGroup
          v-if="dialog.cheat.skills.length > 1"
          v-model="cheatSkill"
          legend="Roll with"
          orientation="horizontal"
          :items="dialog.cheat.skills.map(s => ({ label: `${SKILL_LABELS[s]} ${sign(you.character[s])}`, value: s }))"
        />
        <URadioGroup v-if="dialog.cheat.target" v-model="cheatTarget" legend="On who?" :items="targetsFor(dialog.cheat)" />
        <!-- Radios, not a dropdown: a dropdown's list opens behind the modal dialog -->
        <URadioGroup v-if="dialog.cheat.pickStage" v-model="cheatStage" legend="Look like" :items="fakeStages" />
        <p v-if="dialogError" class="!my-0 text-sm text-error" role="alert">{{ dialogError }}</p>
      </template>
      <template #actions>
        <UButton color="secondary" :label="dialogGo" @click="confirm" />
      </template>
    </TavernDialog>
  </div>
</template>

<script setup lang="ts">
import { SKILL_LABELS, type Skill } from '#shared/tavern/character'
import { CHEATS, type CheatDef } from '#shared/tavern/cheats'
import { DRINKS, drinkById, type DrinkId, MAX_FAKE_STAGE, PASSED_OUT, type SaveResult, STAGES, TOAST_DC, VOMITED } from '#shared/tavern/drinking'
import type { BoardSeat, PlayerView, YouView } from '#shared/tavern/views'

// A player's phone during the drinking contest: their drink, moves, cheats and the table
const props = defineProps<{ view: PlayerView }>()
const emit = defineEmits<{ act: [action: object] }>()
const act = (a: object) => emit('act', a)
const { still } = useTavernStill()

const you = computed(() => props.view.you as YouView)
const drink = computed(() => drinkById(props.view.drink))
const out = computed(() => you.value.stage >= VOMITED)
const me = computed(() => props.view.board.find(b => b.id === you.value.seat))
const inRound = computed(() => props.view.phase === 'round')
const others = computed(() => props.view.board.filter(s => s.id !== you.value.seat && !s.out))
const nameOf = (id: string) => props.view.board.find(b => b.id === id)?.name ?? 'Someone'
const sign = (n: number) => n >= 0 ? `+${n}` : `${n}`

const nextSave = computed(() => {
  const y = you.value
  const list: string[] = []
  if (y.advantageNext) list.push('Advantage')
  if (y.disadvantageNext) list.push('Shaken: disadvantage')
  if (y.ignorePenaltyNext) list.push('No Drunk Score penalties')
  if (y.lie !== null) list.push(`Others see you: ${STAGES[y.lie]!.look.toLowerCase()}`)
  return list
})

// Why this player can't drink right now, or null if they can (the room checks the same)
const drinkBlocked = computed(() => {
  const v = props.view
  if (v.phase === 'over') return 'The game is over.'
  if (v.phase === 'lobby') return 'Waiting for the DM to start the first round.'
  if (v.phase === 'between') return v.vote ? 'Waiting for the vote.' : 'Waiting for the DM to start the next round.'
  if (me.value?.skipped) return 'The DM skipped you this round.'
  if (me.value?.distracted) return 'Someone made a scene: you don\'t drink this round.'
  if (me.value?.drank) return 'Waiting for the others to drink.'
  const left = v.board.filter(s => s.id !== you.value.seat && !s.out && !s.drank)
  const first = left.find(s => s.order === 'first')
  if (me.value?.order !== 'first' && first) return `${first.name}'s toast fell flat: they drink first.`
  if (me.value?.order === 'last' && left.some(s => s.order !== 'last')) return 'Your toast went well: you drink last. Watch how the others do.'
  return null
})
const turnText = computed(() => drinkBlocked.value
  ?? `Round ${props.view.round}: Con save ${sign(you.value.character.con + (you.value.ignorePenaltyNext ? 0 : STAGES[you.value.stage]!.penalty))} against DC ${drink.value.dc}.`)

// One save in words: the roll, the total and what it did
function saveLine(s: SaveResult) {
  if (!s.rolls.length) return 'immune to poison, so no roll. You kept it down.'
  const dice = s.edge === 'normal' ? `${s.natural}` : `${s.rolls.join(' and ')} with ${s.edge}, kept ${s.natural}`
  const result = s.passed ? 'you kept it down.' : `${s.fumble ? 'a fumble! ' : ''}+${s.points} Drunk Score.`
  return `you rolled ${dice}, total ${s.total} against DC ${s.dc}: ${result}`
}
const saveText = computed(() => {
  const s = you.value.lastSave
  return s ? `Last save (round ${s.round}, ${drinkById(s.drink).name}): ${saveLine(s)}` : ''
})
// Chug it: both saves and what came of them (spec "Chug it")
const chugText = computed(() => {
  const c = you.value.lastChug
  if (!c) return []
  const lines = [`You chugged two mugs of ${drinkById(c.saves[0]!.drink).name} in round ${c.round}.`]
  c.saves.forEach((s, i) => lines.push(`${i ? 'Second' : 'First'}: ${saveLine(s)}`))
  if (c.saves.length < 2) lines.push('You were out before the second.')
  if (c.keptBoth) lines.push('You kept both down! No Drunk Score penalties on your next save, and everyone else is shaken: disadvantage on their next save.')
  else lines.push(c.buyer ? `You didn't keep both down, so no bonus. ${nameOf(c.buyer)} gets advantage on their next save.` : 'You didn\'t keep both down, so no bonus.')
  return lines
})

const lastVoteText = computed(() => {
  const v = props.view.lastVote!
  return `The vote to switch to ${drinkById(v.drink).name} ${v.passed ? 'passed' : 'failed'}, ${v.yes} to ${v.no}.`
})

const toastBlocked = computed(() => {
  if (you.value.toasted) return 'Toasted already this game'
  if (!inRound.value) return 'Only during a round'
  if (me.value?.drank) return 'Toast before you drink'
  return null
})
const buyBlocked = computed(() => {
  if (!inRound.value) return 'Only during a round'
  if (you.value.boughtThisRound) return 'Bought one this round'
  if (!others.value.length) return 'Nobody to buy for'
  return null
})
const voteBlocked = computed(() => {
  if (props.view.phase !== 'between') return 'Only between rounds'
  if (props.view.vote) return 'A vote is going'
  return null
})
function cheatBlocked(c: CheatDef) {
  if (props.view.phase === 'over') return 'The game is over'
  if (out.value && !c.whileOut) return 'Out: social moves only'
  if (c.duringRound && !inRound.value) return 'Only during a round'
  if (c.perRound && (you.value.cheatsThisRound[c.id] ?? 0) >= c.perRound) return 'Used this round'
  if (c.target && !targetsFor(c).length) return 'Nobody to pick'
  return null
}
const targetsFor = (c: CheatDef) => others.value
  .filter((s: BoardSeat) => !(c.duringRound && s.drank))
  .map(s => ({ label: s.name, value: s.id }))

// One dialog for picking who or what
type Dialog = { kind: 'buy' } | { kind: 'vote' } | { kind: 'cheat', cheat: CheatDef }
const dialog = ref<Dialog | null>(null)
const dialogOpen = ref(false)
const dialogError = ref('')
const buyFor = ref<Record<string, boolean>>({})
const voteDrink = ref<DrinkId>('ale')
const cheatSkill = ref<Skill>('sleight')
const cheatTarget = ref('')
const cheatStage = ref(0)
const voteDrinks = computed(() => DRINKS.filter(d => d.id !== props.view.drink).map(d => ({ label: `${d.name} (DC ${d.dc}, ${d.points} point${d.points === 1 ? '' : 's'})`, value: d.id })))
const fakeStages = STAGES.slice(0, MAX_FAKE_STAGE + 1).map((s, i) => ({ label: s.look, value: i }))

const dialogTitle = computed(() => {
  const d = dialog.value
  if (d?.kind === 'buy') return 'Buy a round'
  if (d?.kind === 'vote') return 'Change the drink'
  return d?.kind === 'cheat' ? d.cheat.label : ''
})
const dialogGo = computed(() => dialog.value?.kind === 'buy' ? 'Buy it' : dialog.value?.kind === 'vote' ? 'Call the vote' : 'Try it')

function show(d: Dialog) {
  dialog.value = d
  dialogError.value = ''
  dialogOpen.value = true
}
function openBuy() {
  buyFor.value = {}
  show({ kind: 'buy' })
}
function openVote() {
  voteDrink.value = voteDrinks.value[0]?.value ?? 'ale'
  show({ kind: 'vote' })
}
function openCheat(c: CheatDef) {
  cheatSkill.value = c.skills[0]!
  cheatTarget.value = targetsFor(c)[0]?.value ?? ''
  cheatStage.value = Math.min(you.value.stage, MAX_FAKE_STAGE)
  show({ kind: 'cheat', cheat: c })
}

function confirm() {
  const d = dialog.value
  if (!d) return
  if (d.kind === 'buy') {
    const targets = Object.keys(buyFor.value).filter(k => buyFor.value[k])
    if (!targets.length) {
      dialogError.value = 'Pick at least one person.'
      return
    }
    act({ type: 'buy', targets })
  }
  else if (d.kind === 'vote') act({ type: 'call-vote', drink: voteDrink.value })
  else act({ type: 'cheat', cheat: d.cheat.id, skill: cheatSkill.value, target: cheatTarget.value, stage: cheatStage.value })
  dialogOpen.value = false
}
</script>

<style scoped>
.passed-out {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 1rem;
  text-align: center;
  background: var(--color-black);
}
</style>
