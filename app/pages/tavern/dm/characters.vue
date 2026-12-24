<template>
  <div class="mx-auto max-w-3xl">
    <h1 class="tavern-sign">Characters</h1>
    <p><NuxtLink to="/tavern/dm">Back to DM tools</NuxtLink></p>

    <ClientOnly>
      <TavernSignIn v-if="!loggedIn" text="Sign in to see your characters. Only the DM can." />
      <p v-else-if="!loaded" class="text-muted" role="status">{{ loadError || 'Loading…' }}</p>
      <template v-else>
        <TavernPanel class="my-6">
          <template #header>
            <h2 class="!my-0 text-lg">Add a character</h2>
          </template>
          <TavernCharactersAdd :campaigns="campaignItems" :unlinked="characters.filter(c => !c.sheet)" @saved="added" />
          <div class="mt-4">
            <TavernCharactersEdit v-if="editing === NEW" :campaigns="campaignItems" @saved="added" @cancel="editing = ''" />
            <TavernButton v-else color="neutral" variant="outline" icon="i-lucide-user-plus" label="Add by hand" @click="editing = NEW" />
          </div>
        </TavernPanel>

        <div v-if="withSheets(characters).length" class="my-6 flex flex-wrap items-center gap-3">
          <TavernButton color="secondary" size="lg" icon="i-lucide-refresh-cw" label="Refresh everyone" :disabled="busy" @click="refresh(characters)" />
        </div>
        <p class="!my-0 min-h-6" role="status">{{ progress }}</p>

        <p v-if="!characters.length" class="text-muted">No characters yet.</p>
        <TavernPanel v-for="g in groups" :key="g.slug" tag="section" class="my-6" :aria-labelledby="`group-${g.slug}`">
          <template #header>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 :id="`group-${g.slug}`" class="!my-0 text-lg">{{ g.name }}</h2>
              <TavernButton v-if="withSheets(g.characters).length" color="neutral" variant="outline" size="sm" icon="i-lucide-refresh-cw" :label="`Refresh ${g.name}`" :disabled="busy" @click="refresh(g.characters)" />
            </div>
          </template>
          <div class="space-y-4">
            <template v-for="c in g.characters" :key="c.character.id">
              <TavernCharactersEdit v-if="editing === c.character.id" :saved="c" :campaigns="campaignItems" @saved="edited" @cancel="editing = ''" />
              <TavernCharactersCard
                v-else
                :saved="c"
                :campaigns="campaignItems"
                :refreshing="refreshing.has(c.character.id)"
                :busy="busy"
                @refresh="refresh([c])"
                @edit="editing = c.character.id"
                @remove="remove(c)"
                @campaign="setCampaign(c, $event)"
              />
            </template>
          </div>
        </TavernPanel>
      </template>
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
import type { SavedCharacter } from '#shared/characters/roster'

// Every player character by campaign, refreshed from D&D Beyond. DM only.
definePageMeta({ navigation: false, layout: 'tavern' })
useSeoMeta({ title: 'Characters', robots: 'noindex, nofollow' })

const NEW = 'new'
/** Sheets read at the same time: quick, without leaning on D&D Beyond. */
const AT_ONCE = 3
const api = '/api/tavern/characters'

const { loggedIn } = useUserSession()
const { say } = useScheduleActions()
const { data: campaigns } = await useAsyncData('campaigns', () => queryCollection('campaigns').order('order', 'ASC').all())
const campaignItems = computed(() => (campaigns.value ?? []).map(c => ({ label: c.name, value: c.slug })))

const characters = ref<SavedCharacter[]>([])
const loaded = ref(false)
const loadError = ref('')
/** The id of the character being edited, or NEW. */
const editing = ref('')
const refreshing = ref(new Set<string>())
const busy = ref(false)
const progress = ref('')

const withSheets = (list: SavedCharacter[]) => list.filter(c => c.sheet)
// Anyone in no campaign, or one that's gone, comes first so they get noticed
const groups = computed(() => [
  { slug: 'none', name: 'No campaign yet', characters: characters.value.filter(c => !campaignItems.value.some(i => i.value === c.campaign)) },
  ...campaignItems.value.map(i => ({ slug: i.value, name: i.label, characters: characters.value.filter(c => c.campaign === i.value) })),
].filter(g => g.characters.length))

onMounted(async () => {
  if (!loggedIn.value) return
  try {
    characters.value = await $fetch<SavedCharacter[]>(api)
    loaded.value = true
  }
  catch (e) { loadError.value = errorText(e) }
})

/** Puts a character the server sent back into the list. */
function keep(saved: SavedCharacter) {
  const i = characters.value.findIndex(c => c.character.id === saved.character.id)
  if (i < 0) characters.value.push(saved)
  else characters.value[i] = saved
}

function added(saved: SavedCharacter) {
  keep(saved)
  if (editing.value === NEW) editing.value = ''
  say(`${saved.character.name} saved`, 'success')
}

function edited(saved: SavedCharacter) {
  keep(saved)
  editing.value = ''
  say(`${saved.character.name} saved`, 'success')
}

async function setCampaign(c: SavedCharacter, campaign: string) {
  try {
    keep(await $fetch<SavedCharacter>(`${api}/${c.character.id}`, { method: 'PUT', body: { campaign } }))
  }
  catch (e) { say(errorText(e), 'error') }
}

async function remove({ character }: SavedCharacter) {
  if (!window.confirm(`Remove ${character.name}? They also leave your game setups. This can't be undone.`)) return
  try {
    await $fetch(`${api}/${character.id}`, { method: 'DELETE' })
    characters.value = characters.value.filter(c => c.character.id !== character.id)
  }
  catch (e) { say(errorText(e), 'error') }
}

/** Refreshes characters one request each, a few at a time. One that fails doesn't stop the rest. */
async function refresh(list: SavedCharacter[]) {
  const queue = withSheets(list)
  const total = queue.length
  const failed: string[] = []
  let done = 0
  busy.value = true
  progress.value = `Refreshing ${total === 1 ? queue[0]!.character.name : `${total} characters`}…`

  async function work() {
    for (let c = queue.shift(); c; c = queue.shift()) {
      const { id, name } = c.character
      refreshing.value.add(id)
      try {
        const saved = await $fetch<SavedCharacter>(`${api}/${id}/refresh`, { method: 'POST' })
        keep(saved)
        if (saved.error) failed.push(name)
      }
      catch (e) {
        // The request itself failed, so the server couldn't write down why
        keep({ ...c, error: errorText(e) })
        failed.push(name)
      }
      refreshing.value.delete(id)
      done++
      if (done < total) progress.value = `Refreshed ${done} of ${total}…`
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work))

  busy.value = false
  progress.value = [
    ...(total > failed.length ? [`${total - failed.length} updated.`] : []),
    ...(failed.length ? [`Not updated: ${failed.join(', ')}.`] : []),
  ].join(' ')
}
</script>
