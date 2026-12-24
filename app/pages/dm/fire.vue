<template>
  <DmPage title="Fire tracker">
    <p>The rules are on the <NuxtLink to="/c/mechanics/fire">Fire page</NuxtLink>. Sizes are in 5-foot squares.</p>

    <UCard as="section" class="my-6" aria-labelledby="add-heading">
      <h2 id="add-heading" class="!mt-0 !mb-2 text-lg">Start a fire</h2>
      <form class="grid gap-4 sm:grid-cols-2" novalidate @submit.prevent="add">
        <UFormField label="Name" hint="Optional">
          <UInput v-model="name" :maxlength="NAME_MAX" autocomplete="off" class="w-full" />
        </UFormField>
        <UFormField label="Size in squares" :error="sizeError || undefined">
          <UInput ref="sizeInput" v-model.number="size" type="number" inputmode="numeric" min="1" :max="SIZE_MAX" class="w-full" />
        </UFormField>
        <URadioGroup v-model="kind" legend="What's burning?" :items="KINDS" class="sm:col-span-2" />
        <div class="sm:col-span-2">
          <UButton type="submit" color="secondary" size="lg" icon="i-lucide-flame" label="Start fire" />
        </div>
      </form>
    </UCard>

    <h2 ref="firesHeading" tabindex="-1" class="text-lg">Fires ({{ fires.length }})</h2>
    <UButton color="secondary" size="lg" icon="i-lucide-dices" label="Next round" :disabled="!fires.length" @click="advance" />
    <div role="status" class="my-4">
      <ul v-if="results.length" class="!my-0 grid list-none gap-2 !pl-0">
        <li v-for="(r, i) in results" :key="i" class="!my-0 wrap-anywhere">{{ r }}</li>
      </ul>
    </div>

    <p v-if="!fires.length" class="text-muted">Nothing is burning.</p>
    <ul v-else class="!my-0 grid list-none items-start gap-6 !pl-0 md:grid-cols-2">
      <li v-for="f in fires" :key="f.id" class="!my-0">
        <UCard as="section" :aria-labelledby="`fire-${f.id}`">
          <h3 :id="`fire-${f.id}`" class="!mt-0 !mb-2 text-lg wrap-anywhere">{{ f.name }}</h3>
          <p v-if="f.oil" class="!my-0">Oil, round {{ f.oil }} of 2. {{ OIL_DAMAGE }} fire damage to anyone who enters or ends their turn in it.</p>
          <p class="!my-0">{{ nextFor(f) }}</p>
          <div class="mt-4 flex flex-wrap items-end justify-between gap-3">
            <UFormField label="Squares">
              <UInputNumber
                :model-value="f.size" :min="1" :max="SIZE_MAX" size="lg" class="w-36"
                @update:model-value="n => resize(f, n)"
              />
            </UFormField>
            <UButton color="neutral" variant="outline" size="lg" label="Put out" :aria-label="`Put out ${f.name}`" @click="putOut(f)" />
          </div>
        </UCard>
      </li>
    </ul>
  </DmPage>
</template>

<script setup lang="ts">
import { CATCH_CHANCE, isSize, NAME_MAX, nextRound, OIL_DAMAGE, SIZE_MAX, spreadFor, squares, type Fire } from '#shared/dm/fire'

// What's burning, and whether it spreads each round. Rules: shared/dm/fire.ts
definePageMeta({ navigation: false })

const KINDS = [
  { value: 'fire', label: 'Something flammable', description: 'Dry grass, leaves, paper, curtains. It can spread from next round.' },
  { value: 'oil', label: 'Oil on something that only scorches', description: 'Doors, trees, wooden floors. It burns for 2 rounds and might catch.' },
]
const STORED = 'dm_fire'

const fires = ref<Fire[]>([])
/** What the last round's rolls did. */
const results = ref<string[]>([])
const name = ref('')
const size = ref<number | string>(1)
const kind = ref('fire')
const sizeError = ref('')
const sizeInput = useTemplateRef<{ inputRef: HTMLInputElement | null }>('sizeInput')
const firesHeading = useTemplateRef<HTMLHeadingElement>('firesHeading')

// Kept in this browser, so a reload mid-fight loses nothing
onMounted(() => {
  const saved = local.get<{ fires: Fire[], results: string[] }>(STORED, { fires: [], results: [] })
  fires.value = saved.fires
  results.value = saved.results
  watch([fires, results], () => local.set(STORED, { fires: fires.value, results: results.value }))
})

function add() {
  if (!isSize(size.value)) {
    sizeError.value = `Type a whole number from 1 to ${SIZE_MAX}.`
    sizeInput.value?.inputRef?.focus()
    return
  }
  sizeError.value = ''
  const id = Math.max(0, ...fires.value.map(f => f.id)) + 1
  const oil = kind.value === 'oil'
  fires.value = [...fires.value, { id, name: name.value.trim() || `Fire ${id}`, size: size.value, oil: oil ? 1 : 0, caught: !oil }]
  name.value = ''
  size.value = 1
}

/** A double tap is one round. */
function advance(e: MouseEvent) {
  if (e.detail > 1) return
  const next = nextRound(fires.value, sides => Math.floor(Math.random() * sides) + 1)
  fires.value = next.fires
  results.value = next.results
}

function resize(fire: Fire, n: number | null | undefined) {
  if (isSize(n)) fires.value = fires.value.map(f => f.id === fire.id ? { ...f, size: n } : f)
}

function putOut(fire: Fire) {
  fires.value = fires.value.filter(f => f.id !== fire.id)
  // The button goes away with its fire, so the focus moves to the list
  firesHeading.value?.focus()
}

/** What this fire does at the top of the next round. */
function nextFor(f: Fire) {
  if (f.oil === 1) return `Next round: ${CATCH_CHANCE}% chance to catch.`
  if (!f.caught) return 'Goes out at the end of this round.'
  const { chance, die } = spreadFor(f.size)
  return `${squares(f.size)} burning. Next round: ${chance}% chance to spread to 1d${die} more.`
}
</script>
