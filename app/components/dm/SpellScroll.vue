<template>
  <div class="space-y-4">
    <p class="!mt-0 !mb-4">{{ levelName(spell.level) }} {{ spell.school }}{{ spell.classes.length ? ` (${spell.classes.join(', ')})` : '' }}</p>
    <dl class="!my-0 grid grid-cols-2 gap-3 sm:grid-cols-3">
      <div v-for="f in facts" :key="f.label" class="min-w-0">
        <dt class="text-sm text-muted">{{ f.label }}</dt>
        <dd class="text-highlighted wrap-anywhere">{{ f.value }}</dd>
      </div>
    </dl>

    <h2 class="!mt-6 !mb-2 text-lg">Using the scroll</h2>
    <ul class="!my-0 !pl-5 list-disc space-y-1">
      <li>If the spell is on your class's spell list, you can read the scroll and cast it. If not, you can't make sense of it.</li>
      <li>It takes the spell's normal casting time and needs no Material components.</li>
      <li v-if="spell.level">If the spell is a higher level than you can normally cast, make an ability check with your spellcasting ability, DC {{ checkDc(spell.level) }}. If you fail, the spell disappears from the scroll and nothing else happens.</li>
      <li>The scroll crumbles to dust once the spell is cast. If the casting is interrupted, you keep the scroll.</li>
      <li v-if="spell.level && spell.classes.includes('Wizard')">A Wizard can copy it into a spellbook with an Intelligence (Arcana) check, DC {{ checkDc(spell.level) }}. The scroll is destroyed either way.</li>
    </ul>

    <h2 v-if="'html' in spell || spell.text" class="!mt-6 !mb-2 text-lg">{{ spell.name }}</h2>
    <p v-if="'text' in spell" class="!my-0 whitespace-pre-line wrap-anywhere">{{ spell.text }}</p>
    <!-- Our own file, with any HTML in it escaped when scripts/srd-spells.mjs made it -->
    <!-- eslint-disable-next-line vue/no-v-html -->
    <div v-else class="spell-text markdown" v-html="spell.html" />
  </div>
</template>

<script setup lang="ts">
import type { OwnSpell } from '#shared/dm/ownSpells'
import { checkDc, levelName, SCROLLS, type Spell } from '#shared/dm/scrolls'

// A Spell Scroll: how it works, then its spell
const props = defineProps<{ spell: Spell | OwnSpell }>()
const facts = computed(() => {
  const s = props.spell
  const scroll = SCROLLS[s.level]!
  return [
    { label: 'Rarity', value: scroll.rarity },
    { label: 'Save DC', value: scroll.dc },
    { label: 'Attack bonus', value: `+${scroll.attack}` },
    { label: 'Casting time', value: s.castingTime },
    { label: 'Range', value: s.range },
    { label: 'Components', value: s.components },
    { label: 'Duration', value: s.duration },
  ].filter(f => f.value) // The DM can leave some out
})
</script>

<style scoped>
/* The site stacks tables on phones and drops their headings. These need them, so they stay tables. */
.spell-text :deep(table) {
  display: table;
  overflow-wrap: anywhere;
}
.spell-text :deep(thead) {
  display: table-header-group;
}
.spell-text :deep(tbody) {
  display: table-row-group;
}
.spell-text :deep(tr),
.spell-text :deep(thead tr) {
  display: table-row;
}
.spell-text :deep(:is(th, td)) {
  display: table-cell;
}
</style>
