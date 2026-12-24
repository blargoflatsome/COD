<template>
  <DmPage title="Arena tracker">
    <p>The rules are under Arena Fights on the <NuxtLink to="/c/mechanics/combat#arena-fights-mini-game-hb">Combat page</NuxtLink>.</p>

    <UCard as="section" class="my-6" aria-labelledby="add-heading">
      <h2 id="add-heading" class="!mt-0 !mb-2 text-lg">Add a fighter</h2>
      <form class="grid gap-4" novalidate @submit.prevent="add">
        <UFormField label="Name" :error="nameError || undefined">
          <UInput ref="nameInput" v-model="name" :maxlength="NAME_MAX" autocomplete="off" class="w-full" />
        </UFormField>
        <URadioGroup v-model="attitude" legend="How does the crowd feel about them?" :items="[...ATTITUDES]" />
        <div>
          <UButton type="submit" color="secondary" size="lg" icon="i-lucide-plus" label="Add fighter" />
        </div>
      </form>
    </UCard>

    <h2 ref="fightersHeading" tabindex="-1" class="text-lg">Fighters ({{ arena.fighters.length }})</h2>
    <p class="wrap-anywhere">Favor of the Crowd: <strong>{{ favored?.name ?? 'nobody' }}</strong></p>
    <UButton color="neutral" variant="outline" size="lg" icon="i-lucide-undo-2" label="Undo" :disabled="!past.length" @click="undo" />
    <p role="status" class="my-4 min-h-6 wrap-anywhere">{{ result }}</p>

    <p v-if="!arena.fighters.length" class="text-muted">Nobody is fighting.</p>
    <ul v-else class="!my-0 grid list-none items-start gap-6 !pl-0 md:grid-cols-2">
      <li v-for="f in arena.fighters" :key="f.id" class="!my-0 min-w-0">
        <DmArenaFighter :fighter="f" :favored="arena.favor === f.id" @act="apply" />
      </li>
    </ul>
  </DmPage>
</template>

<script setup lang="ts">
import { act, ATTITUDES, NAME_MAX, type Arena, type ArenaAction, type Attitude } from '#shared/dm/arena'

// Who has the Favor of the Crowd, and how the crowd feels about each fighter. Rules: shared/dm/arena.ts
definePageMeta({ navigation: false })

const STORED = 'dm_arena'
const UNDO_MAX = 20

const arena = ref<Arena>({ fighters: [], favor: null })
/** Earlier states for Undo, oldest first. */
const past = ref<Arena[]>([])
/** What the last tap did. */
const result = ref('')
const name = ref('')
const attitude = ref<Attitude>('Indifferent')
const nameError = ref('')
const nameInput = useTemplateRef<{ inputRef: HTMLInputElement | null }>('nameInput')
const fightersHeading = useTemplateRef<HTMLHeadingElement>('fightersHeading')
const favored = computed(() => arena.value.fighters.find(f => f.id === arena.value.favor))

// Kept in this browser, so a reload mid-fight loses nothing
onMounted(() => {
  const saved = local.get<{ arena: Arena, past: Arena[] }>(STORED, { arena: arena.value, past: [] })
  arena.value = saved.arena
  past.value = saved.past
  watch([arena, past], () => local.set(STORED, { arena: arena.value, past: past.value }))
})

function change(next: Arena, what: string) {
  // Only a real change is a step to undo, not another critical hit from whoever already has Favor
  if (JSON.stringify(next) !== JSON.stringify(arena.value)) {
    past.value = [...past.value, arena.value].slice(-UNDO_MAX)
    arena.value = next
  }
  result.value = what
}

function add() {
  const typed = name.value.trim()
  nameError.value = typed ? '' : 'Give the fighter a name.'
  nameInput.value?.inputRef?.focus()
  if (!typed) return
  const id = Math.max(0, ...arena.value.fighters.map(f => f.id)) + 1
  change({ ...arena.value, fighters: [...arena.value.fighters, { id, name: typed, attitude: attitude.value }] }, `${typed} joined the fight.`)
  name.value = ''
  attitude.value = 'Indifferent'
}

function apply(action: ArenaAction) {
  const next = act(arena.value, action)
  if (!next.result) return
  change(next.arena, next.result)
  // The card goes away with its fighter, so the focus moves to the list
  if (action.type === 'remove') fightersHeading.value?.focus()
}

function undo() {
  const last = past.value.at(-1)
  if (!last) return
  arena.value = last
  past.value = past.value.slice(0, -1)
  result.value = 'Undone.'
  // The last Undo turns the button off, which would lose the focus
  if (!past.value.length) fightersHeading.value?.focus()
}
</script>
