<template>
  <form class="space-y-3" novalidate @submit.prevent="emit('save', { ...form })">
    <UFormField label="Name">
      <UInput v-model="form.name" :maxlength="NAME_MAX" autocomplete="off" class="w-full" />
    </UFormField>
    <div class="grid gap-3 sm:grid-cols-3">
      <UFormField label="Lasts (minutes)">
        <UInput v-model.number="form.minutes" type="number" inputmode="numeric" min="1" class="w-full" />
      </UFormField>
      <UFormField label="Addiction DC" hint="Optional">
        <UInput v-model.number="form.addictionDc" type="number" inputmode="numeric" min="1" class="w-full" />
      </UFormField>
      <UFormField label="Overdose DC" hint="Optional">
        <UInput v-model.number="form.overdoseDc" type="number" inputmode="numeric" min="1" class="w-full" />
      </UFormField>
    </div>
    <UFormField label="Effects" help="One per line.">
      <UTextarea v-model="form.effects" :maxlength="EFFECTS_MAX" :rows="3" class="w-full" />
    </UFormField>
    <UFormField label="Side effects" help="One per line.">
      <UTextarea v-model="form.sideEffects" :maxlength="EFFECTS_MAX" :rows="3" class="w-full" />
    </UFormField>
    <p v-if="error" class="!my-0 text-error" role="alert">{{ error }}</p>
    <div class="flex flex-wrap gap-2">
      <TavernButton type="submit" color="secondary" label="Save drug" />
      <TavernButton color="neutral" variant="ghost" label="Cancel" @click="emit('cancel')" />
    </div>
  </form>
</template>

<script setup lang="ts">
import { EFFECTS_MAX, MINUTE, NAME_MAX, type Drug, type DrugInput } from '#shared/dm/drugs'

// A new drug for the tracker, or changes to one the DM added
const props = defineProps<{ drug?: Drug, error: string }>()
const emit = defineEmits<{ save: [drug: DrugInput], cancel: [] }>()
const d = props.drug
const form = reactive<DrugInput>({
  id: d?.id,
  name: d?.name ?? '',
  minutes: d ? d.duration / MINUTE : '',
  addictionDc: d?.addictionDc ?? '',
  overdoseDc: d?.overdoseDc ?? '',
  effects: d?.effects.join('\n') ?? '',
  sideEffects: d?.sideEffects.join('\n') ?? '',
})
</script>
