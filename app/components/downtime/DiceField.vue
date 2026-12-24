<template>
  <fieldset class="min-w-0 space-y-3">
    <legend class="mb-1 text-lg">{{ labels.length > 1 ? 'Your dice' : 'Your d20' }}</legend>
    <URadioGroup v-model="who" :items="[{ label: 'Roll for me', value: 'site' }, { label: 'I\'ll roll my own', value: 'me' }]" :ui="{ item: 'min-h-8' }" />
    <div v-if="who === 'me'" class="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <UFormField v-for="(l, i) in labels" :key="l" :label="l">
        <UInput v-model.number="own[i]" type="number" inputmode="numeric" min="1" max="20" autocomplete="off" class="w-full" />
      </UFormField>
    </div>
    <p v-if="who === 'me'" class="!my-0 text-sm text-muted">Just what the die shows. Your bonus is added for you.</p>
  </fieldset>
</template>

<script setup lang="ts">
// The site rolls, or the player types what their own dice show. Undefined means the site rolls.
const props = defineProps<{ /** One for each d20. */ labels: string[] }>()
const dice = defineModel<unknown[] | undefined>({ required: true })
const who = ref('site')
const own = ref<(number | string)[]>([])
// Joined, so a parent's re-render with the same labels isn't a change. It would update the parent again, for ever.
watch(() => [who.value, props.labels.length, ...own.value].join(), () => {
  dice.value = who.value === 'me' ? props.labels.map((_, i) => own.value[i] ?? null) : undefined
}, { immediate: true })
</script>
