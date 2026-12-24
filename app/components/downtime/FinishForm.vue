<template>
  <form class="space-y-4" novalidate @submit.prevent="emit('finish', { pick, dice })">
    <p v-if="entry.pit" class="!my-0">
      {{ entry.pit.known ? `You size up the fight: the DC is ${entry.pit.dc}.` : 'You can\'t tell how hard this fight will be.' }}
      This is your last chance to back out. The week is spent either way.
    </p>
    <UFormField v-if="entry.pit" label="Attack with">
      <USelect v-model="pick" :items="checks" placeholder="Pick one" class="w-full" />
    </UFormField>
    <DowntimeDiceField v-model="dice" :labels="entry.pit ? ['Attack 1', 'Attack 2', 'Attack 3'] : checks.map(c => c.label)" />
    <p v-if="error" class="!my-0 text-error" role="alert">{{ error }}</p>
    <div class="flex flex-wrap gap-2">
      <TavernButton type="submit" color="secondary" :label="entry.pit ? 'Fight' : 'Roll'" :loading="busy" />
      <TavernButton v-if="entry.pit" color="neutral" variant="outline" label="Back out" :disabled="busy" @click="emit('finish', { back: true })" />
    </div>
  </form>
</template>

<script setup lang="ts">
import { signed } from '#shared/characters/changes'
import type { Sheet } from '#shared/dndbeyond/sheet'
import type { Entry } from '#shared/downtime/actions'
import { checksFor } from '#shared/downtime/rules'

// The second half of an action: a pit fight after the Insight roll, or a robbery the DM allowed
const props = defineProps<{ entry: Entry, sheet: Sheet, error: string, busy: boolean }>()
const emit = defineEmits<{ finish: [input: object] }>()
const checks = checksFor(props.entry.action, props.sheet).map(c => ({ label: `${c.name} (${signed(c.bonus)})`, value: c.id }))
const pick = ref(checks.length === 1 ? checks[0]!.value : undefined)
const dice = ref<unknown[]>()
</script>
