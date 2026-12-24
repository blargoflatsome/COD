<template>
  <form class="space-y-3" novalidate @submit.prevent="emit('save', input())">
    <UFormField v-if="!downtime" label="Campaign">
      <USelect v-model="form.campaign" :items="campaigns" placeholder="Pick a campaign" class="w-full" />
    </UFormField>
    <UFormField label="Title">
      <UInput v-model="form.title" maxlength="60" autocomplete="off" class="w-full" />
    </UFormField>
    <UFormField label="Place" help="Strikes count per place, so use the same name each time.">
      <UInput v-model="form.place" maxlength="60" autocomplete="off" :list="`${id}-places`" class="w-full" />
      <datalist :id="`${id}-places`"><option v-for="p in places" :key="p" :value="p" /></datalist>
    </UFormField>
    <div class="grid grid-cols-2 gap-3">
      <UFormField label="Weeks">
        <UInput v-model.number="form.weeks" type="number" inputmode="numeric" min="0" class="w-full" />
      </UFormField>
      <UFormField label="Days">
        <UInput v-model.number="form.days" type="number" inputmode="numeric" min="0" class="w-full" />
      </UFormField>
    </div>
    <UCheckbox v-model="form.gamblingIsCrime" label="Gambling is a crime here, so losing is a Strike" />
    <p v-if="error" class="!my-0 text-error" role="alert">{{ error }}</p>
    <TavernButton type="submit" color="secondary" :label="downtime ? 'Save' : 'Open downtime'" :loading="busy" />
  </form>
</template>

<script setup lang="ts">
import { WEEK } from '#shared/downtime/rules'
import type { DmView, DowntimeInput } from '#shared/downtime/store'

// A new downtime, or changes to one
const props = defineProps<{ downtime?: DmView, campaigns: { label: string, value: string }[], places: string[], error: string, busy: boolean }>()
const emit = defineEmits<{ save: [input: DowntimeInput] }>()
const id = useId()
const d = props.downtime
const form = reactive({
  campaign: d?.campaign,
  title: d?.title ?? '',
  place: d?.place ?? '',
  weeks: Math.floor((d?.days ?? 0) / WEEK),
  days: (d?.days ?? 0) % WEEK,
  gamblingIsCrime: d?.gamblingIsCrime ?? false,
})
const input = (): DowntimeInput => ({
  campaign: form.campaign, title: form.title, place: form.place, gamblingIsCrime: form.gamblingIsCrime,
  days: Number(form.weeks || 0) * WEEK + Number(form.days || 0),
})
</script>
