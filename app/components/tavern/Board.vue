<template>
  <section aria-labelledby="board-heading">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 id="board-heading" class="!my-0 text-lg">The table</h2>
      <UButton
        color="neutral"
        variant="ghost"
        size="sm"
        :icon="still ? 'i-lucide-play' : 'i-lucide-pause'"
        :label="still ? 'Play animations' : 'Pause animations'"
        @click="toggleStill"
      />
    </div>
    <ul class="!my-3 grid grid-cols-2 gap-3 !pl-0 list-none sm:grid-cols-3 md:grid-cols-4">
      <li
        v-for="(s, i) in board"
        :key="s.id"
        class="!my-0 flex flex-col items-center rounded-md border bg-black p-2 text-center"
        :class="s.id === you ? 'border-secondary' : 'border-default'"
      >
        <TavernAvatar :stage="s.look" :tunic="i" :still="still" class="h-28 w-24" />
        <strong class="text-white">{{ s.name }}<span v-if="s.id === you"> (you)</span></strong>
        <span class="text-sm text-muted">{{ STAGES[s.look]!.look }}</span>
        <span class="text-xs text-muted">
          <template v-if="s.npc">NPC · </template>{{ status(s) }}
        </span>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { STAGES, type Phase } from '#shared/tavern/drinking'
import type { BoardSeat } from '#shared/tavern/views'

// Everyone's avatar: what each player sees of the others (no Drunk Scores, spec "The board")
const props = defineProps<{ board: BoardSeat[], phase: Phase, you?: string }>()

const still = ref(false)
onMounted(() => {
  still.value = local.get('tavern_still', false)
})
function toggleStill() {
  still.value = !still.value
  local.set('tavern_still', still.value)
}

function status(s: BoardSeat) {
  if (s.out) return 'Out'
  if (props.phase !== 'round') return 'Still in'
  if (s.skipped) return 'Sitting this round out'
  return s.drank ? 'Drank' : 'Hasn\'t drunk yet'
}
</script>
