<template>
  <TavernPhone v-model="tab" label="The game" :notices="[]" :tabs="tabs">
    <template #top>
      <div class="flex flex-wrap items-baseline justify-between gap-x-4">
        <p class="name">{{ view.match ? armMatchName(view, view.match) : 'Waiting to start' }}</p>
        <p class="score">Room {{ code }}</p>
      </div>
      <p class="!my-0 text-highlighted" role="status">{{ statusText }}</p>
      <p v-if="view.phase === 'round'" class="!my-0 text-sm">{{ armLeanText(view, view.match!.arm) }}</p>
      <p v-if="armWinsText(view)" class="!my-0 text-sm">{{ armWinsText(view) }}</p>
      <TavernButton v-if="view.phase === 'lobby' || view.phase === 'between'" color="secondary" size="lg" block :label="startLabel" @click="act({ type: view.rematch ? 'rematch' : 'start-match' })" />
    </template>

    <template #people>
      <h2 class="sr-only">Wrestlers</h2>
      <ul class="!my-0 divide-y divide-default !pl-0 list-none">
        <li v-for="s in people" :key="s.id" class="!my-0 space-y-2 py-3 first:pt-0">
          <div>
            <div class="flex flex-wrap items-baseline justify-between gap-x-3">
              <span>
                <strong class="text-highlighted">{{ s.name }}</strong>
                <UBadge v-if="s.npc" class="ml-2" color="neutral" variant="outline" label="NPC" />
                <UBadge v-else-if="!s.claimed" class="ml-2" color="neutral" variant="outline" label="Not joined" />
              </span>
              <TavernArmGrip v-if="s.wrestler" :grip="s.wrestler.grip" class="text-sm" />
            </div>
            <template v-if="s.wrestler">
              <span class="block text-sm">{{ s.wrestler.pick ? `Picked ${MOVES[s.wrestler.pick].label}` : 'Picking a move' }}</span>
              <span v-if="s.wrestler.used.length" class="block text-sm text-muted">Cheats used: {{ s.wrestler.used.map(cheatLabel).join(', ') }}</span>
            </template>
            <span v-if="s.npc" class="block text-sm text-muted">{{ ARM_STYLES.find(x => x.id === s.style)!.label }}. {{ s.wouldCheat ? 'Would cheat' : 'Won\'t cheat' }}.</span>
          </div>
          <div v-if="view.phase !== 'over'" class="flex flex-wrap gap-3">
            <TavernButton color="neutral" variant="outline" size="sm" icon="i-lucide-pencil" label="Edit" :aria-label="`Edit ${s.name}`" @click="openEdit(s)" />
            <TavernButton v-if="s.wrestler" color="neutral" variant="outline" size="sm" label="Skip" :aria-label="`Skip ${s.name}`" @click="skip(s)" />
          </div>
        </li>
      </ul>
    </template>

    <template #bracket>
      <h2 class="sr-only">The bracket</h2>
      <TavernArmBracket :view="view" />
    </template>

    <template #log>
      <TavernLog :log="view.log" mark="M" />
    </template>

    <template #game>
      <TavernGameTab :code="code" :shows="view.tournament ? 'the two arms, the bracket' : 'the two arms'" :over="view.phase === 'over'" @end="act({ type: 'end' })" />
    </template>

    <TavernEditDialog v-model="editOpen" :title="`Edit ${editing?.name ?? ''}`" :fields="EDIT_FIELDS" :start="editStart" @save="numbers => act({ type: 'edit-seat', seat: editing!.id, numbers })" />
  </TavernPhone>
</template>

<script setup lang="ts">
import { ARM_CHEATS, ARM_STYLES, MOVES, type ArmCheatId } from '#shared/tavern/arm'
import type { ArmDmSeat, ArmDmView } from '#shared/tavern/armViews'
import { ARM_NUMBERS, CHARACTER_FIELDS } from '#shared/tavern/character'
import { armLeanText, armMatchName, armName, armThenText, armWaiting, armWinsText, armWonText } from '~/utils/tavern/arm'

// The DM's phone during Arm Wrestle: starting matches, both secret moves, the bracket and the log.
// NPCs pick and cheat by themselves.
const props = defineProps<{ view: ArmDmView, code: string }>()
const emit = defineEmits<{ act: [action: object] }>()
const act = (a: object) => emit('act', a)

const tab = ref<'people' | 'bracket' | 'log' | 'game'>('people')
const tabs = computed(() => [
  { label: 'Table', value: 'people' as const, art: 'arm' as const },
  ...props.view.tournament ? [{ label: 'Bracket', value: 'bracket' as const, art: 'coins' as const }] : [],
  { label: 'Log', value: 'log' as const, art: 'vote' as const },
  { label: 'Game', value: 'game' as const, art: 'dice' as const },
])

// The two at the table first, so Skip is in reach
const people = computed(() => [...props.view.seats].sort((a, b) => Number(!!b.wrestler) - Number(!!a.wrestler)))
const cheatLabel = (id: ArmCheatId) => ARM_CHEATS.find(c => c.id === id)!.label

const startLabel = computed(() => {
  const v = props.view
  if (v.rematch) return 'Rematch'
  if (v.next) return 'Start the next match'
  return v.tournament ? 'Start the tournament' : 'Start the match'
})

const statusText = computed(() => {
  const v = props.view
  if (v.phase === 'over') return v.result?.ended ? 'You ended the game.' : armWonText(v)
  if (v.phase === 'lobby') {
    const joined = v.seats.filter(s => s.claimed).length
    return `${joined} player${joined === 1 ? '' : 's'} joined. Start when everyone's in.`
  }
  if (v.phase === 'between') return `${armWonText(v)} ${armThenText(v)}`
  return `${v.match!.sides.map(s => armName(v, s.seat)).join(' against ')}. Waiting for ${armWaiting(v)}.`
})

function skip(s: ArmDmSeat) {
  if (window.confirm(`Skip ${s.name}? They're out, and their rival ${props.view.tournament ? 'goes through' : 'wins'}.`)) act({ type: 'skip', seat: s.id })
}

const EDIT_FIELDS = CHARACTER_FIELDS.filter(f => ARM_NUMBERS.includes(f.key))
const editOpen = ref(false)
const editing = ref<ArmDmSeat | null>(null)
const editStart = computed<Record<string, number>>(() => {
  const s = editing.value
  return s ? Object.fromEntries(ARM_NUMBERS.map(k => [k, s.character[k]])) : {}
})
function openEdit(s: ArmDmSeat) {
  editing.value = s
  editOpen.value = true
}

useSaveLooks(() => props.view.seats)
</script>
