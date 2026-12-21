<template>
  <div class="space-y-6">
    <UCard>
      <div class="flex flex-wrap items-center gap-4">
        <img v-if="qr" :src="qr" alt="QR code to join this game" width="160" height="160" class="rounded-md">
        <div class="space-y-1">
          <p class="!my-0 text-muted">Room code</p>
          <p class="!my-0 font-mono text-5xl font-bold tracking-widest text-white">{{ code }}</p>
          <p class="!my-0 text-sm text-muted">Players scan the code, or go to {{ host }}/tavern and type it in.</p>
          <UButton color="neutral" variant="outline" size="sm" icon="i-lucide-share" label="Share join link" @click="share(joinUrl, `Join ${view.title}`)" />
        </div>
      </div>
    </UCard>

    <div v-if="view.alerts.length" class="space-y-2" role="alert">
      <UAlert
        v-for="a in view.alerts"
        :key="a.id"
        color="warning"
        variant="subtle"
        icon="i-lucide-eye"
        :title="a.text"
        close
        @update:open="act({ type: 'dismiss', alert: a.id })"
      />
    </div>

    <UCard>
      <template #header>
        <h2 class="!my-0 text-lg">Rounds</h2>
      </template>
      <p class="!mt-0 text-muted">The drink: {{ drinkLabel(drink) }}</p>
      <p role="status">{{ statusText }}</p>
      <div class="flex flex-wrap gap-2">
        <UButton
          v-if="view.phase === 'lobby' || view.phase === 'between'"
          color="secondary"
          size="lg"
          icon="i-lucide-beer"
          :label="view.phase === 'lobby' ? 'Start the first round' : 'Start the next round'"
          @click="act({ type: 'start-round' })"
        />
        <UButton v-if="view.phase !== 'over'" color="neutral" variant="ghost" size="lg" label="End the game" @click="end" />
      </div>
    </UCard>

    <UCard>
      <template #header>
        <h2 class="!my-0 text-lg">Real scores</h2>
      </template>
      <ul class="!my-0 divide-y divide-default !pl-0 list-none">
        <li v-for="s in view.seats" :key="s.id" class="!my-0 flex flex-wrap items-center justify-between gap-2 py-3">
          <span>
            <strong class="text-white">{{ s.name }}</strong>
            <UBadge v-if="s.npc" class="ml-2" color="neutral" variant="outline" label="NPC" />
            <UBadge v-else-if="!s.claimed" class="ml-2" color="neutral" variant="outline" label="Not joined" />
            <span class="block text-sm">Drunk Score {{ s.ds }}: {{ STAGES[s.stage]!.look }}</span>
            <span v-if="s.lie !== null" class="block text-sm text-muted">Faking: others see “{{ STAGES[s.lie]!.look }}”</span>
            <span v-if="s.lastSave" class="block text-sm text-muted">Last save: {{ s.lastSave.total }} vs {{ s.lastSave.dc }}, {{ s.lastSave.passed ? 'kept it down' : `+${s.lastSave.points}` }}</span>
          </span>
          <UButton
            v-if="view.phase === 'round' && (s.npc || s.claimed) && !s.drank"
            color="neutral"
            variant="outline"
            size="sm"
            :label="`Skip ${s.name}`"
            @click="act({ type: 'skip', seat: s.id })"
          />
        </li>
      </ul>
    </UCard>

    <TavernBoard :board="view.board" :phase="view.phase" />

    <UCard>
      <template #header>
        <h2 class="!my-0 text-lg">What happened</h2>
      </template>
      <ol class="!my-0 max-h-80 space-y-1 overflow-y-auto !pl-0 text-sm list-none" tabindex="0" aria-label="Game log, newest first">
        <li v-for="l in [...view.log].reverse()" :key="l.id" class="!my-0">
          <span class="text-muted">{{ l.round ? `R${l.round}` : 'Start' }}</span> {{ l.text }}
        </li>
      </ol>
    </UCard>
  </div>
</template>

<script setup lang="ts">
import { drinkById, STAGES } from '#shared/tavern/drinking'
import type { DmView } from '#shared/tavern/views'

// The DM's phone or laptop: the room code, round controls, real scores and secret alerts
const props = defineProps<{ view: DmView, code: string }>()
const emit = defineEmits<{ act: [action: object] }>()
const act = (a: object) => emit('act', a)
const { share } = useScheduleActions()

const qr = ref('')
const host = ref('')
const joinUrl = computed(() => `${host.value ? location.origin : ''}/tavern/${props.code}`)
onMounted(async () => {
  host.value = location.host
  // Loaded only on the DM's screen
  const QRCode = await import('qrcode')
  qr.value = await QRCode.toDataURL(joinUrl.value, { width: 320, margin: 2 })
})

const drink = computed(() => drinkById(props.view.drink))
const name = (id: string) => props.view.seats.find(s => s.id === id)?.name ?? ''

const statusText = computed(() => {
  const v = props.view
  if (v.phase === 'over') {
    if (v.result?.ended) return 'You ended the game.'
    if (v.result?.allLost) return 'Everyone left went down in the same round. They all lose.'
    return `${v.result?.winners.map(name).join(', ')} wins!`
  }
  const joined = v.seats.filter(s => s.claimed).length
  if (v.phase === 'lobby') return `${joined} player${joined === 1 ? '' : 's'} joined. Start when everyone's in.`
  if (v.phase === 'between') return `Round ${v.round} is done.`
  const waiting = v.seats.filter(s => (s.npc || s.claimed) && !s.drank).map(s => s.name)
  return `Round ${v.round}. Waiting on ${waiting.join(', ')}.`
})

function end() {
  if (window.confirm('End the game with no winner?')) act({ type: 'end' })
}
</script>
