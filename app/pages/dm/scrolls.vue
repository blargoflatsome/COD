<template>
  <DmPage title="Spell Scroll generator">
    <UCard class="my-6">
      <form class="grid gap-4 sm:grid-cols-2" novalidate @submit.prevent="make">
        <UFormField label="Spell level">
          <USelect v-model="level" :items="LEVELS" size="lg" class="w-full" />
        </UFormField>
        <UFormField label="School of magic">
          <USelect v-model="school" :items="SCHOOLS" size="lg" class="w-full" />
        </UFormField>
        <div class="sm:col-span-2">
          <UButton type="submit" color="secondary" size="lg" icon="i-lucide-scroll-text" label="Make a scroll" />
          <p v-if="error" class="!mb-0 text-error" role="alert">{{ error }}</p>
        </div>
      </form>
    </UCard>
    <p v-if="!own" class="text-muted" role="status">{{ ownError || 'Loading your spells…' }}</p>
    <template v-else>
      <h2 ref="ownHeading" tabindex="-1" class="text-lg">Your own spells ({{ own.length }})</h2>
      <p>The generator picks from these as well as the free D&amp;D 5.5 rules. Players can't see them.</p>
      <DmCollection :groups="[{ name: '', items: own }]" noun="spell" :editing="editing" :error="ownError" :busy="busy" @edit="edit" @remove="remove">
        <template #about="{ item }">{{ levelName(item.level) }} {{ item.school }}</template>
        <template #form="{ item }">
          <DmSpellForm :spell="item" :error="ownError" :busy="busy" @save="save" @cancel="edit('')" />
        </template>
      </DmCollection>
    </template>
    <!-- The credit the license asks for, word for word -->
    <p class="text-sm text-muted">
      This work includes material from the System Reference Document 5.2 (“SRD 5.2”) by Wizards of the Coast LLC, available at <a href="https://www.dndbeyond.com/srd">https://www.dndbeyond.com/srd</a>.
      The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at <a href="https://creativecommons.org/licenses/by/4.0/legalcode" class="wrap-anywhere">https://creativecommons.org/licenses/by/4.0/legalcode</a>.
      Material components and the effects of higher-level spell slots are left out, since scrolls don't use them.
    </p>
    <DmDialog v-model="open" :title="spell ? `Spell Scroll: ${spell.name}` : ''">
      <DmSpellScroll v-if="spell" :spell="spell" />
    </DmDialog>
  </DmPage>
</template>

<script setup lang="ts">
import type { OwnSpell } from '#shared/dm/ownSpells'
import { pick } from '#shared/dm/random'
import { levelName, LEVELS, SCHOOLS, spellsFor, type Spell } from '#shared/dm/scrolls'

// Pick a level and a school and get a Spell Scroll. Rules: shared/dm/scrolls.ts
definePageMeta({ navigation: false })

const ownHeading = useTemplateRef<HTMLHeadingElement>('ownHeading')
const { items: own, error: ownError, busy, editing, edit, save, remove } = useDmCollection<OwnSpell>('/api/dm/spells', ownHeading)
const level = ref(1)
const school = ref(SCHOOLS[0]!)
const error = ref('')
const spell = ref<Spell | OwnSpell>()
const open = ref(false)

watch([level, school], () => { error.value = '' })

async function make() {
  error.value = ''
  try {
    // 300 KB, so it's only loaded for the first scroll
    const { default: spells } = await import('#shared/dm/spells.json')
    const found = pick(spellsFor<Spell | OwnSpell>([...spells, ...own.value ?? []], level.value, school.value))
    if (!found) {
      error.value = `There are no ${levelName(level.value).toLowerCase()} ${school.value} spells in the free D&D 5.5 rules or your own. Add one below, or pick another level or school.`
      return
    }
    spell.value = found
    open.value = true
  }
  catch { error.value = 'Couldn\'t load the spells. Check your connection and try again.' }
}
</script>
