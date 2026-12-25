<template>
  <form class="flex flex-col gap-6" novalidate @submit.prevent="save">
    <UFormField label="Place name">
      <UInput v-model="form.name" :maxlength="NAME_MAX" autocomplete="off" class="w-full" />
    </UFormField>
    <div class="grid grid-cols-1 gap-6 sm:grid-cols-2">
      <UFormField label="Tier"><USelect v-model="form.tier" :items="TIERS" class="w-full" /></UFormField>
      <UFormField label="Kind"><USelect v-model="form.kind" :items="kinds" class="w-full" /></UFormField>
    </div>
    <UCheckboxGroup v-if="party.length" v-model="form.visited" legend="Who has been there" :ui="{ legend: 'mb-3', fieldset: 'gap-y-3' }" :items="party.map(p => ({ value: p.id, label: p.name }))" />
    <div class="flex flex-wrap gap-3">
      <UButton type="submit" color="secondary" :label="place ? 'Save place' : 'Add place'" />
      <UButton v-if="place" color="neutral" variant="ghost" label="Cancel" @click="emit('done')" />
    </div>
  </form>
</template>

<script setup lang="ts">
import { TIERS } from '~/utils/dm/tiers'
import { NAME_MAX, PLACE_KINDS, type Place, type PlaceKind, type Traveler, type TravelAction } from '#shared/dm/travel'

// A new place, or changes to one
const props = defineProps<{ place?: Place, party: Traveler[], act: (action: TravelAction) => Promise<boolean> }>()
const emit = defineEmits<{ done: [] }>()
const kinds = (Object.keys(PLACE_KINDS) as PlaceKind[]).map(value => ({ value, label: PLACE_KINDS[value] }))
const form = reactive({ name: props.place?.name ?? '', tier: props.place?.tier ?? 0, kind: props.place?.kind ?? 'location' as PlaceKind, visited: [...props.place?.visited ?? []] })

async function save() {
  if (await props.act({ type: 'savePlace', place: { ...form, id: props.place?.id, tier: form.tier || null } })) emit('done')
}
</script>
