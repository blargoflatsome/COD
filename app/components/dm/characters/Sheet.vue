<template>
  <details class="rounded-md border border-default bg-muted">
    <summary class="min-h-11 cursor-pointer px-3 py-2">Full sheet</summary>
    <div class="space-y-4 px-3 pb-3 text-sm">
      <dl class="stats">
        <div v-for="(a, name) in sheet.abilities" :key="name">
          <dt>{{ sheetWord(name) }}</dt>
          <dd>{{ a.score }} ({{ signed(a.modifier) }}), save {{ signed(a.save) }}{{ trained(a.saveProficiency) }}</dd>
        </div>
      </dl>
      <section>
        <h4 class="!mt-0 !mb-1">Skills</h4>
        <dl class="stats">
          <div v-for="(s, name) in sheet.skills" :key="name">
            <dt>{{ sheetWord(name) }}</dt>
            <dd>{{ signed(s.bonus) }}{{ trained(s.proficiency) }}</dd>
          </div>
        </dl>
      </section>
      <section v-for="l in lists" :key="l.label">
        <h4 class="!mt-0 !mb-1">{{ l.label }}</h4>
        <p class="!my-0 wrap-anywhere">{{ l.words.join(', ') || 'None' }}</p>
      </section>
    </div>
  </details>
</template>

<script setup lang="ts">
import { sheetWord, signed } from '#shared/characters/changes'
import type { Proficiency, Sheet } from '#shared/dndbeyond/sheet'

// Everything saved from a character's D&D Beyond sheet, folded away until it's wanted
const props = defineProps<{ sheet: Sheet }>()

const trained = (p: Proficiency) => ({ 0: '', 0.5: ', half proficient', 1: ', proficient', 2: ', expertise' })[p]

const lists = computed(() => {
  const { attacks, proficiencies, languages, coins, items } = props.sheet
  return [
    // Sheets saved before attacks were read don't have them until the next refresh
    ...(attacks ? [{ label: 'Attacks', words: attacks.map(a => `${a.name} ${signed(a.bonus)}`) }] : []),
    { label: 'Proficiencies', words: proficiencies.map(p => p.expertise ? `${p.name} (expertise)` : p.name) },
    { label: 'Languages', words: languages },
    { label: 'Coins', words: (['pp', 'gp', 'ep', 'sp', 'cp'] as const).filter(c => coins[c]).map(c => `${coins[c]} ${c}`) },
    { label: 'Items', words: items.map(i => `${i.name}${i.quantity === 1 ? '' : ` ×${i.quantity}`}${i.attuned ? ' (attuned)' : i.equipped ? ' (equipped)' : ''}`) },
  ]
})
</script>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr));
  gap: 0.25rem 1rem;
  margin: 0;
}
dt { color: var(--ui-text-muted); }
dd { margin: 0; color: var(--ui-text-highlighted); }
summary:focus-visible {
  outline: 2px solid var(--ui-text-highlighted);
  outline-offset: 3px;
}
</style>
