<template>
  <h3 class="!mt-0 !mb-1 text-lg wrap-anywhere">
    <!-- In a span because the site makes links right inside a heading look like plain text -->
    <span v-if="sheet"><a :href="sheetLink(sheet)" target="_blank" rel="noopener">{{ saved.character.name }}<span class="sr-only"> on D&amp;D Beyond (opens in a new window)</span></a></span>
    <template v-else>{{ saved.character.name }}</template>
  </h3>
  <p v-if="!sheet" class="!my-0 text-sm text-muted">No D&amp;D Beyond sheet. Add the link on the <NuxtLink to="/dm/characters">Characters page</NuxtLink>.</p>
  <template v-else>
    <p class="!mt-0 !mb-3 text-sm text-muted wrap-anywhere">{{ [sheet.species, classText(sheet)].filter(Boolean).join(', ') }}</p>
    <p v-if="best" class="!mt-0 !mb-3 wrap-anywhere"><span class="text-muted">Best in the party at:</span> <strong class="text-highlighted">{{ best.map(b => `${sheetWord(b.skill)} ${signed(b.bonus)}`).join(', ') || 'None' }}</strong></p>
    <dl class="!my-0 grid grid-cols-3 gap-2 @lg:grid-cols-6">
      <div v-for="(a, name) in sheet.abilities" :key="name" class="rounded-md border border-default bg-muted px-1 py-2 text-center">
        <dt class="text-sm text-muted">{{ sheetWord(name).slice(0, 3) }}<span class="sr-only">{{ name.slice(3) }}</span></dt>
        <dd class="whitespace-nowrap text-highlighted">{{ a.score }} ({{ signed(a.modifier) }})</dd>
        <dd class="text-sm">Save <strong class="text-highlighted">{{ signed(a.save) }}</strong></dd>
      </div>
    </dl>
    <dl class="!mt-3 !mb-0 space-y-1">
      <div v-for="l in lines" :key="l.label" class="wrap-anywhere">
        <dt class="inline text-muted">{{ l.label }}:</dt>{{ ' ' }}
        <dd class="inline text-highlighted">{{ l.words.join(', ') || 'None' }}</dd>
      </div>
    </dl>
    <p v-if="!sheet.resistances" class="!mt-3 !mb-0 text-sm text-warning">Refresh them on the <NuxtLink to="/dm/characters">Characters page</NuxtLink> to see their resistances.</p>
  </template>
</template>

<script setup lang="ts">
import { classText, sheetWord, signed } from '#shared/characters/changes'
import { bestSkills, sheetLink, type SavedCharacter } from '#shared/characters/roster'

// One player character's standout skills, abilities, saves, passives and defenses
const props = defineProps<{ saved: SavedCharacter, group: SavedCharacter[] }>()
const sheet = computed(() => props.saved.sheet)
const best = computed(() => bestSkills(props.saved, props.group))

const withWhen = (what: string, when: string) => when ? `${what} (${when})` : what
const lines = computed(() => {
  if (!sheet.value) return []
  const { skills, resistances, immunities, advantages } = sheet.value
  // One for every save usually says what it's against, which is enough by itself
  const saves = advantages.filter(a => a.on.endsWith('saving-throws'))
    .map(a => a.on === 'saving-throws' ? a.when || 'All saves' : withWhen(sheetWord(a.on.replace('-saving-throws', '')), a.when))
  return [
    { label: 'Passives', words: (['perception', 'investigation', 'insight'] as const).map(s => `${sheetWord(s)} ${skills[s].passive}`) },
    // Sheets saved before resistances were read don't have them until the next refresh
    ...(resistances ? [{ label: 'Resistances', words: resistances.map(r => withWhen(sheetWord(r.to), r.when)) }] : []),
    { label: 'Immunities', words: immunities.map(sheetWord) },
    { label: 'Advantage on saves', words: [...new Set(saves)] },
  ]
})
</script>

<style scoped>
dd { margin: 0; }
</style>
