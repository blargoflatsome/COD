<template>
  <article class="space-y-3 border-4 border-default bg-muted p-3">
    <div class="flex items-start gap-4">
      <TavernAvatar :avatar="saved.character.avatar" :stage="0" still class="m-1.5 w-16 shrink-0" />
      <div class="min-w-0 flex-1">
        <h3 class="!my-0 text-xl wrap-anywhere">{{ saved.character.name }}</h3>
        <template v-if="saved.sheet">
          <p class="!my-0 wrap-anywhere">{{ [saved.sheet.species, classText(saved.sheet)].filter(Boolean).join(', ') }}</p>
          <p class="!my-0 text-sm text-muted">Updated {{ timeAgo(saved.sheetAt) }}. <a :href="sheetLink(saved.sheet)" target="_blank" rel="noopener">D&amp;D Beyond sheet</a></p>
        </template>
        <p v-else class="!my-0 text-sm text-muted">Added by hand, no D&amp;D Beyond link.</p>
      </div>
    </div>

    <p v-if="saved.error" class="!my-0 flex gap-2 text-error">
      <UIcon name="i-lucide-triangle-alert" class="mt-1 shrink-0" aria-hidden="true" />
      <span><strong>Not updated.</strong> {{ saved.error }} These are the old numbers.</span>
    </p>
    <div v-if="saved.changes" class="text-sm">
      <p v-if="!saved.changes.length" class="!my-0 text-muted">No changes in the last refresh.</p>
      <template v-else>
        <p class="!my-0 text-muted">Changed in the last refresh:</p>
        <ul class="!my-0 !pl-5">
          <li v-for="c in saved.changes" :key="c" class="!my-0 wrap-anywhere">{{ c }}</li>
        </ul>
      </template>
    </div>

    <UFormField v-if="!saved.campaign" label="Campaign">
      <USelect :items="campaigns" placeholder="Pick a campaign" class="w-full" @update:model-value="emit('campaign', $event as string)" />
    </UFormField>

    <dl class="numbers text-sm">
      <div v-for="f in CHARACTER_FIELDS" :key="f.key">
        <dt class="text-muted">{{ f.label }}</dt>
        <dd class="text-highlighted">{{ f.key.startsWith('passive') ? saved.character[f.key] : signed(saved.character[f.key]) }}</dd>
      </div>
    </dl>
    <p v-if="flags.length" class="!my-0 text-sm">{{ flags.join('. ') }}.</p>
    <TavernCharactersSheet v-if="saved.sheet" :sheet="saved.sheet" />

    <div class="flex flex-wrap gap-2">
      <TavernButton v-if="saved.sheet" color="neutral" variant="outline" icon="i-lucide-refresh-cw" label="Refresh" :aria-label="`Refresh ${saved.character.name}`" :loading="refreshing" :disabled="busy" @click="emit('refresh')" />
      <TavernButton color="neutral" variant="outline" icon="i-lucide-pencil" label="Edit" :aria-label="`Edit ${saved.character.name}`" @click="emit('edit')" />
      <TavernButton color="neutral" variant="ghost" icon="i-lucide-trash-2" label="Remove" :aria-label="`Remove ${saved.character.name}`" @click="emit('remove')" />
    </div>
  </article>
</template>

<script setup lang="ts">
import { classText, signed } from '#shared/characters/changes'
import { sheetLink, type SavedCharacter } from '#shared/characters/roster'
import { CHARACTER_FIELDS, CHARACTER_FLAGS } from '#shared/tavern/character'

// One saved character: what the last refresh did, the tavern numbers and the full sheet
const props = defineProps<{
  saved: SavedCharacter
  campaigns: { label: string, value: string }[]
  refreshing: boolean
  /** A refresh is running for someone. */
  busy: boolean
}>()
const emit = defineEmits<{ refresh: [], edit: [], remove: [], campaign: [slug: string] }>()
const flags = computed(() => CHARACTER_FLAGS.filter(f => props.saved.character[f.key]).map(f => f.label))
</script>

<style scoped>
.numbers {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(6rem, 1fr));
  gap: 0.5rem 1rem;
}
.numbers dd { margin: 0; }
</style>
