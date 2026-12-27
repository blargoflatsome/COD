<template>
  <DmPage title="Loot generator">
    <UCard class="my-6">
      <form class="grid gap-6" novalidate @submit.prevent="roll">
        <UFormField label="Whose loot is it?" help="A profile fills in the filters below. Change any of them after.">
          <USelect v-model="profileId" :items="profileItems" placeholder="Pick a profile" size="lg" class="w-full" @update:model-value="applyProfile" />
        </UFormField>
        <!-- Here for a profile as it is, and again after the filters -->
        <div>
          <UButton type="submit" color="secondary" size="lg" icon="i-lucide-dices" label="Roll loot" :disabled="!items" />
          <p v-if="items && shortfall" class="!mb-0 text-muted" role="status">{{ shortfall }}</p>
        </div>
        <DmLootFilters v-model="filters" />
        <div>
          <UButton type="submit" color="secondary" size="lg" icon="i-lucide-dices" label="Roll loot" :disabled="!items" />
          <p v-if="error" class="!mb-0 text-error" role="alert">{{ error }}</p>
        </div>
        <details v-if="items">
          <summary class="min-h-6 cursor-pointer">{{ found.length }} {{ found.length === 1 ? 'item fits' : 'items fit' }} these filters</summary>
          <ul class="max-h-80 overflow-y-auto" tabindex="0" aria-label="Items that fit">
            <li v-for="(i, n) in found" :key="n" class="wrap-anywhere">{{ i.name }} <span v-if="i.value" class="text-sm text-muted">{{ i.value }}</span></li>
          </ul>
        </details>
      </form>
    </UCard>

    <p v-if="!ownItems" class="text-muted" role="status">{{ itemError || 'Loading your items…' }}</p>
    <template v-else>
      <h2 ref="itemsHeading" tabindex="-1" class="text-lg">Your own items ({{ ownItems.length }})</h2>
      <p>The generator picks from these too. Players can't see them.</p>
      <DmCollection :groups="[{ name: '', items: ownItems }]" noun="item" :editing="itemEditing" :error="itemError" :busy="itemBusy" @edit="editItem" @remove="removeItem">
        <template #about="{ item }">{{ LOOT_TYPES.find(t => t.value === item.type)?.label }}</template>
        <template #form="{ item }">
          <DmLootItemForm :item="item" :error="itemError" :busy="itemBusy" @save="saveItem" @cancel="editItem('')" />
        </template>
      </DmCollection>
    </template>

    <p v-if="!ownProfiles" class="text-muted" role="status">{{ profileError || 'Loading your profiles…' }}</p>
    <template v-else>
      <h2 ref="profilesHeading" tabindex="-1" class="text-lg">Your own profiles ({{ ownProfiles.length }})</h2>
      <p>Set the filters at the top, then add a profile to keep them.</p>
      <DmCollection :groups="[{ name: '', items: ownProfiles }]" noun="profile" :editing="profileEditing" :error="profileError" :busy="profileBusy" @edit="editProfile" @remove="removeProfile">
        <template #form="{ item }">
          <DmLootProfileForm :profile="item" :error="profileError" :busy="profileBusy" @save="name => saveProfile({ rev: item?.rev, name, filters })" @cancel="openProfile('')" />
        </template>
      </DmCollection>
    </template>

    <!-- The credits the license asks for, word for word -->
    <p class="text-sm text-muted">
      This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at <a href="https://www.dndbeyond.com/srd">https://www.dndbeyond.com/srd</a>.
      The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at <a href="https://creativecommons.org/licenses/by/4.0/legalcode" class="wrap-anywhere">https://creativecommons.org/licenses/by/4.0/legalcode</a>.
      The tags on the items are our own, and so are the raw materials and the types we gave the trinkets.
    </p>
    <DmDialog v-model="open" title="Loot">
      <DmLootResult v-if="loot" :loot="loot" />
      <template #actions>
        <UButton color="neutral" variant="outline" size="lg" icon="i-lucide-dices" label="Roll again" @click="roll" />
      </template>
    </DmDialog>
  </DmPage>
</template>

<script setup lang="ts">
import { everything, LOOT_TYPES, matching, missingTypes, PROFILES, rollLoot, type Loot, type LootItem } from '#shared/dm/loot'
import type { OwnLoot, OwnProfile } from '#shared/dm/ownLoot'

// Pick whose loot it is, or set the filters by hand, and roll it. Rules: shared/dm/loot.ts
definePageMeta({ navigation: false })

const { loggedIn } = useUserSession()
const itemsHeading = useTemplateRef<HTMLHeadingElement>('itemsHeading')
const profilesHeading = useTemplateRef<HTMLHeadingElement>('profilesHeading')
const { items: ownItems, error: itemError, busy: itemBusy, editing: itemEditing, edit: editItem, save: saveItem, remove: removeItem } = useDmCollection<OwnLoot>('/api/dm/loot/items', itemsHeading)
const { items: ownProfiles, error: profileError, busy: profileBusy, editing: profileEditing, edit: openProfile, save: saveProfile, remove: removeProfile } = useDmCollection<OwnProfile>('/api/dm/loot/profiles', profilesHeading)

const filters = ref(everything())
const profileId = ref<string>()
const base = shallowRef<LootItem[]>()
const items = computed(() => base.value && [...base.value, ...ownItems.value ?? []])
const found = computed(() => matching(items.value ?? [], filters.value))
/** Says what a roll can't give, since a type can be empty until the DM adds items to it. */
const shortfall = computed(() => {
  const missing = missingTypes(found.value, filters.value).map(t => t.label)
  const { count } = filters.value
  return [
    missing.length && `Nothing fits yet for: ${missing.join(', ')}. You can add your own items below.`,
    found.value.length && found.value.length < count && `You'll get ${found.value.length} of the ${count} items you asked for.`,
  ].filter(Boolean).join(' ')
})
const profiles = computed(() => [...ownProfiles.value ?? [], ...PROFILES])
const profileItems = computed(() => [ownProfiles.value ?? [], PROFILES].filter(g => g.length).map(g => g.map(({ id, name }) => ({ value: id, label: name }))))
const error = ref('')
const loot = ref<Loot>()
const open = ref(false)

watch(filters, () => { error.value = '' }, { deep: true })

onMounted(async () => {
  if (!loggedIn.value) return
  try {
    const srd = await import('#shared/dm/srdLoot.json')
    base.value = srd.default as LootItem[]
  }
  catch { error.value = 'Couldn\'t load the items. Check your connection and reload the page.' }
})

function applyProfile(id?: string) {
  const picked = profiles.value.find(p => p.id === id)
  // A copy, so changing a filter doesn't change the profile
  if (picked) filters.value = JSON.parse(JSON.stringify(picked.filters))
}

/** Changing a profile starts from its own filters. */
function editProfile(id: string) {
  openProfile(id)
  if (!ownProfiles.value?.some(p => p.id === id)) return
  profileId.value = id
  applyProfile(id)
}

function roll() {
  if (!items.value) return
  if (!found.value.length) {
    error.value = 'Nothing fits these filters. Untick a few, look for more types, or add your own items below.'
    return
  }
  loot.value = rollLoot(items.value, filters.value)
  open.value = true
}
</script>
