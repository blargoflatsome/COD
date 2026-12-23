<template>
  <!-- Passed out: nothing left to do (spec "Out") -->
  <div v-if="you.stage >= PASSED_OUT" class="passed-out" role="status">
    <p class="lights-out">You passed out</p>
  </div>

  <div v-else class="player">
    <TavernPanel tag="section" aria-label="You" class="you">
      <div class="flex flex-wrap items-baseline justify-between gap-x-4">
        <p class="name">{{ you.character.name }}</p>
        <p class="score">Drunk Score {{ you.ds }}</p>
      </div>
      <TavernGauge :ds="you.ds" />
      <p class="!my-0 text-sm">{{ STAGES[you.stage]!.look }}. {{ STAGES[you.stage]!.effect }}.</p>
      <ul v-if="nextSave.length" class="!my-0 flex flex-wrap gap-1 !pl-0 list-none" aria-label="In effect on you">
        <li v-for="n in nextSave" :key="n" class="!my-0">
          <UBadge color="neutral" variant="outline" :label="n" />
        </li>
      </ul>
      <p class="!my-0 text-highlighted" role="status">{{ turnText }}</p>
    </TavernPanel>

    <div class="notice" aria-live="polite">
      <TavernPanel v-if="notice" :key="notice.key" kind="parchment" class="notice-card">
        <template v-if="notice.kind === 'alert'">
          <p class="!my-0 font-bold">{{ notice.alert.text }}</p>
        </template>
        <template v-else-if="notice.kind === 'offer'">
          <h2 class="!my-0 text-lg">{{ nameOf(notice.from) }} bought you a round!</h2>
          <p class="!my-1 text-sm">Accept and you chug it: two saves at once. Keep both down and everyone else is shaken. Fail and {{ nameOf(notice.from) }} gets advantage on their next save. You can always say no.</p>
        </template>
        <template v-else-if="notice.kind === 'vote'">
          <h2 class="!my-0 text-lg">Switch to {{ drinkById(notice.vote.drink).name }}?</h2>
          <p class="!my-1 text-sm">{{ nameOf(notice.vote.by) }} called a vote. Majority wins; a tie changes nothing.</p>
        </template>
        <template v-else>
          <h2 class="!my-0 text-lg">Roleplay it</h2>
          <p class="!my-1">{{ notice.text }}</p>
        </template>

        <div class="mt-3 flex flex-wrap items-center gap-3">
          <TavernButton v-if="notice.kind === 'alert'" color="neutral" variant="outline" label="Got it" @click="act({ type: 'dismiss', alert: notice.alert.id })" />
          <template v-else-if="notice.kind === 'offer'">
            <TavernButton color="secondary" icon="i-lucide-beer" label="Accept and chug" @click="acceptRound(notice.from)" />
            <TavernButton color="neutral" variant="outline" label="No thanks" @click="act({ type: 'answer', from: notice.from, accept: false })" />
          </template>
          <template v-else-if="notice.kind === 'vote'">
            <TavernButton color="secondary" label="Yes, switch" @click="act({ type: 'vote', yes: true })" />
            <TavernButton color="neutral" variant="outline" label="No, keep it" @click="act({ type: 'vote', yes: false })" />
          </template>
          <TavernButton v-else color="neutral" variant="outline" label="Done" @click="act({ type: 'dismiss', prompt: true })" />
          <TavernButton v-if="queue.length > 1" class="ml-auto" color="neutral" variant="outline" :label="`Next (${queue.length - 1} more)`" @click="nextNotice" />
        </div>
      </TavernPanel>
    </div>

    <UTabs v-model="tab" :items="TABS" color="secondary" class="tabs" :ui="TABS_UI">
      <template #leading="{ item }">
        <TavernPixelIcon :name="item.art" />
      </template>

      <template #drink>
        <div class="space-y-3 text-center">
          <p class="!my-0 text-sm text-muted">The drink: {{ drinkLabel(drink) }}</p>
          <p v-if="view.vote && you.myVote !== null" class="!my-0" role="status">You voted {{ you.myVote ? 'yes' : 'no' }}. {{ view.vote.voted.length }} of {{ view.vote.voters.length }} have voted.</p>
          <p v-else-if="!view.vote && view.lastVote" class="!my-0 text-sm text-muted" role="status">{{ lastVoteText }}</p>
          <template v-if="!out && drinkBlocked === null">
            <div class="grid gap-3 sm:grid-cols-2">
              <TavernButton color="secondary" size="xl" block :label="`Drink the ${drink.name}`" @click="act({ type: 'drink' })">
                <template #leading><TavernPixelIcon name="mug" /></template>
              </TavernButton>
              <TavernButton
                color="neutral"
                variant="outline"
                size="xl"
                block
                :disabled="you.chugged"
                :label="you.chugged ? 'Chugged already this game' : 'Chug it: two at once'"
                @click="act({ type: 'drink', chug: true })"
              >
                <template #leading><TavernPixelIcon name="chug" /></template>
              </TavernButton>
            </div>
            <p v-if="!you.chugged" class="!my-0 text-sm text-muted">Chug it, once a game: two saves. Keep both down and you ignore your Drunk Score penalties next save, and everyone else has disadvantage on theirs.</p>
          </template>
          <TavernDice v-if="you.lastSave?.rolls.length" :save="you.lastSave" :sips="me?.sips ?? 0" :still="still" />
          <div v-if="chugText.length" class="space-y-1" role="status">
            <p v-for="line in chugText" :key="line" class="!my-0">{{ line }}</p>
          </div>
          <p v-else-if="saveText" class="!my-0">{{ saveText }}</p>
        </div>
      </template>

      <template #moves>
        <ul class="!my-0 grid gap-3 !pl-0 list-none sm:grid-cols-2">
          <TavernMoveTile v-if="!out" title="Call a toast" icon="toast" :note="`Performance against DC ${TOAST_DC}, once a game`" :blocked="toastBlocked" @go="show({ kind: 'toast' })" />
          <TavernMoveTile title="Buy a round" icon="coins" note="Dare others to chug, once a round" :blocked="buyBlocked" @go="openBuy" />
          <TavernMoveTile title="Change the drink" icon="vote" note="Call a vote between rounds" :blocked="voteBlocked" @go="openVote" />
        </ul>
      </template>

      <template #cheats>
        <div class="space-y-3">
          <p v-if="you.lieSlipped" class="!my-0 text-sm">You reached a new stage, so your act slipped. Try again below to keep faking.</p>
          <TavernButton v-if="you.lie !== null" color="neutral" variant="outline" size="sm" label="Drop the lie" @click="act({ type: 'drop-lie' })" />
          <ul class="!my-0 grid gap-3 !pl-0 list-none sm:grid-cols-2">
            <TavernMoveTile v-for="c in CHEATS" :key="c.id" :title="c.label" icon="cheat" :note="cheatShort(c)" :blocked="blockedCheat(c)" @go="openCheat(c)" />
          </ul>
          <p class="!my-0 text-sm text-muted">Everyone else checks with their passive score. If they catch you, they get told; the game doesn't punish it.</p>
        </div>
      </template>
    </UTabs>

    <TavernDialog v-model="dialogOpen" :title="dialogTitle">
      <!-- The window covers the notices, so say so if one is waiting -->
      <p v-if="queue.length" class="!my-0 text-sm text-highlighted" role="status">Something needs your answer. Close this to see it.</p>
      <p v-if="dialog?.kind === 'toast'" class="!my-0 text-sm">Performance against DC {{ TOAST_DC }}, once a game. Good: you drink last and see how everyone does first. Bad: you drink first.</p>
      <template v-else-if="dialog?.kind === 'buy'">
        <p class="!my-0 text-sm">Once a round, for as many people as you like. Anyone who accepts has to chug it. If they fail, you get advantage on your next save.</p>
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
        <p class="!my-0 text-sm">Between rounds, call a vote to switch to any drink. Everyone still awake votes; majority wins.</p>
        <URadioGroup v-model="voteDrink" legend="Switch to" :items="voteDrinks" />
      </template>
      <template v-else-if="dialog?.kind === 'cheat'">
        <TavernCheatFields
          v-model:skill="cheatSkill"
          v-model:target="cheatTarget"
          v-model:stage="cheatStage"
          :cheat="dialog.cheat"
          :character="you.character"
          :targets="cheatTargets(dialog.cheat, view.board, you.seat)"
        />
        <p class="!my-0 text-xs text-muted">{{ cheatNote(dialog.cheat) }}</p>
        <p v-if="dialogError" class="!my-0 text-sm text-error" role="alert">{{ dialogError }}</p>
      </template>
      <template #actions>
        <TavernButton color="secondary" :disabled="!!dialogBlocked" :label="dialogBlocked ?? dialogGo" @click="confirm" />
      </template>
    </TavernDialog>
  </div>
</template>

<script setup lang="ts">
import type { Skill } from '#shared/tavern/character'
import { CHEATS, cheatBlocked, cheatNote, cheatShort, cheatTargets, type CheatDef } from '#shared/tavern/cheats'
import { DRINKS, drinkById, type DrinkId, MAX_FAKE_STAGE, PASSED_OUT, type SaveResult, STAGES, TOAST_DC, VOMITED, type Alert } from '#shared/tavern/drinking'
import type { PlayerView, VoteView, YouView } from '#shared/tavern/views'

// A player's phone during the drinking contest, sized to fit the screen: who they are and whose turn
// it is stay at the top, anything needing an answer sits under that on every tab, and the tabs are by
// the thumb. The table itself is on the shared screen.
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
  if (y.lieSlipped) list.push('Your act slipped')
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
const turnText = computed(() => {
  if (out.value) return 'You vomited: you\'re out. You can still buy rounds, make a scene and vote.'
  return drinkBlocked.value
    ?? `Round ${props.view.round}, your turn: Con save ${sign(you.value.character.con + (you.value.ignorePenaltyNext ? 0 : STAGES[you.value.stage]!.penalty))} against DC ${drink.value.dc}.`
})

type Tab = 'drink' | 'moves' | 'cheats'
const tab = ref<Tab>('drink')
const TABS = [
  { label: 'Drink', value: 'drink', slot: 'drink' as const, art: 'mug' as const },
  { label: 'Moves', value: 'moves', slot: 'moves' as const, art: 'toast' as const },
  { label: 'Cheats', value: 'cheats', slot: 'cheats' as const, art: 'cheat' as const },
]
const TABS_UI = {
  root: 'flex-col-reverse gap-0',
  list: 'tab-list w-full rounded-none',
  indicator: 'transition-none',
  trigger: 'min-h-11 justify-center transition-none data-[state=active]:text-inverted',
  content: 'tab-content',
}

// Everything waiting for this player, one card at a time so it always fits the screen
type Notice = { key: string } & (
  | { kind: 'alert', alert: Alert }
  | { kind: 'offer', from: string }
  | { kind: 'vote', vote: VoteView }
  | { kind: 'prompt', text: string }
)
const notices = computed<Notice[]>(() => {
  const y = you.value
  const v = props.view.vote
  return [
    ...y.alerts.map(alert => ({ key: `alert-${alert.id}`, kind: 'alert' as const, alert })),
    ...y.offers.map(from => ({ key: `offer-${from}`, kind: 'offer' as const, from })),
    ...(v && y.myVote === null ? [{ key: `vote-${v.by}-${v.drink}`, kind: 'vote' as const, vote: v }] : []),
    ...(y.prompt ? [{ key: `prompt-${y.prompt}`, kind: 'prompt' as const, text: y.prompt }] : []),
  ]
})
// Newcomers join the back: swapping the card under a thumb could make someone accept a round by mistake
const queue = ref<string[]>([])
watch(notices, (now) => {
  const keys = now.map(n => n.key)
  queue.value = [...queue.value.filter(k => keys.includes(k)), ...keys.filter(k => !queue.value.includes(k))]
}, { immediate: true })
const notice = computed(() => notices.value.find(n => n.key === queue.value[0]))
function nextNotice() {
  queue.value = [...queue.value.slice(1), queue.value[0]!]
}
function acceptRound(from: string) {
  act({ type: 'answer', from, accept: true })
  // Where the rolls show
  tab.value = 'drink'
}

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

// One dialog for picking who or what
type Dialog = { kind: 'toast' } | { kind: 'buy' } | { kind: 'vote' } | { kind: 'cheat', cheat: CheatDef }
const dialog = ref<Dialog | null>(null)
const dialogOpen = ref(false)
const dialogError = ref('')
const buyFor = ref<Record<string, boolean>>({})
const voteDrink = ref<DrinkId>('ale')
const cheatSkill = ref<Skill>('sleight')
const cheatTarget = ref('')
const cheatStage = ref(0)
const voteDrinks = computed(() => DRINKS.filter(d => d.id !== props.view.drink).map(d => ({ label: `${d.name} (DC ${d.dc}, ${d.points} point${d.points === 1 ? '' : 's'})`, value: d.id })))

const dialogTitle = computed(() => {
  const d = dialog.value
  if (d?.kind === 'toast') return 'Call a toast'
  if (d?.kind === 'buy') return 'Buy a round'
  if (d?.kind === 'vote') return 'Change the drink'
  return d?.kind === 'cheat' ? d.cheat.label : ''
})
const dialogGo = computed(() => {
  const d = dialog.value
  if (d?.kind === 'toast') return `Raise a toast (Performance ${sign(you.value.character.performance)})`
  if (d?.kind === 'buy') return 'Buy it'
  return d?.kind === 'vote' ? 'Call the vote' : 'Try it'
})
const blockedCheat = (c: CheatDef) =>
  cheatBlocked(c, props.view.phase, out.value, you.value.cheatsThisRound[c.id] ?? 0, cheatTargets(c, props.view.board, you.value.seat).length)
const dialogBlocked = computed(() => {
  const d = dialog.value
  if (d?.kind === 'toast') return toastBlocked.value
  if (d?.kind === 'buy') return buyBlocked.value
  if (d?.kind === 'vote') return voteBlocked.value
  return d ? blockedCheat(d.cheat) : null
})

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
  cheatTarget.value = cheatTargets(c, props.view.board, you.value.seat)[0]?.value ?? ''
  cheatStage.value = Math.min(you.value.stage, MAX_FAKE_STAGE)
  show({ kind: 'cheat', cheat: c })
}

function confirm() {
  const d = dialog.value
  if (!d) return
  if (d.kind === 'toast') act({ type: 'toast' })
  else if (d.kind === 'buy') {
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
.lights-out,
.score,
.name {
  margin: 0;
  font-family: var(--font-tavern);
  color: var(--ui-text-highlighted);
}
.lights-out { font-size: 2.5rem; }
.score { font-size: 1.375rem; line-height: 1.2; }
.name { font-size: 1.25rem; line-height: 1.2; overflow-wrap: anywhere; }

.player {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}
.you {
  display: grid;
  flex-shrink: 0;
  gap: 0.375rem;
  padding: 0.75rem;
}
.notice { flex-shrink: 0; }
.notice-card {
  max-height: 50dvh;
  margin: 0.75rem 4px 0;
  padding: 0.75rem;
  overflow-y: auto;
}
.tabs {
  flex: 1;
  min-height: 0;
}
.tabs :deep(.tab-list) {
  flex-shrink: 0;
  border-top: 4px solid var(--tavern-edge);
}
.tabs :deep(.tab-list .icon) {
  width: 1.5rem;
  height: 1.5rem;
}
.tabs :deep(.tab-content) {
  flex: 1;
  min-height: 0;
  padding: 1rem 0.75rem;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.tabs :deep(.tab-content:focus-visible) {
  outline: 3px solid var(--ui-text-highlighted);
  outline-offset: -3px;
}
/* A phone on its side is too short for that: the page scrolls, with notices and tabs still in reach */
@media (max-height: 30rem) {
  .notice {
    position: sticky;
    top: 0;
    z-index: 1;
  }
  .tabs :deep(.tab-list) {
    position: fixed;
    inset: auto 0 0;
    z-index: 1;
  }
  .tabs :deep(.tab-content) { padding-bottom: 5rem; }
}
</style>
