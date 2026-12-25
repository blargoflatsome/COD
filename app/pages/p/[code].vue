<template>
  <div class="mx-auto max-w-2xl">
    <p v-if="!home && !loadError" class="text-muted" role="status">Loading…</p>
    <UCard v-else-if="!home" class="my-6">
      <h1 class="!mt-0 text-2xl">That link didn't work</h1>
      <p role="alert">{{ loadError }}</p>
      <PlayerCodeForm />
    </UCard>

    <template v-else>
      <h1 class="wrap-anywhere">{{ home.name }}</h1>
      <p class="text-sm text-muted">This page is only yours, and this device remembers it. To get back, go to <strong class="wrap-anywhere">{{ host }}/p</strong>. On another device, type in <strong class="whitespace-nowrap">{{ code }}</strong>.</p>

      <UCard v-if="home.travel" as="section" class="my-6" aria-labelledby="travel-heading">
        <h2 id="travel-heading" class="!mt-0 text-xl wrap-anywhere">{{ travelHeading(home.travel) }}</h2>
        <p>{{ travelNote }}</p>
        <UButton :to="`/travel/${code}`" color="secondary" size="lg" label="Open your travels" />
      </UCard>

      <section class="my-6" aria-labelledby="downtimes-heading">
        <h2 id="downtimes-heading" class="text-xl">Downtimes</h2>
        <p v-if="!home.downtimes.length" class="text-muted">None yet. New ones show up here.</p>
        <ul v-else class="!my-0 flex list-none flex-col gap-4 !pl-0">
          <li v-for="d in home.downtimes" :key="d.id" class="!my-0">
            <UCard>
              <h3 class="!mt-0 text-lg wrap-anywhere">{{ d.title }}</h3>
              <p class="wrap-anywhere">{{ d.place }}. {{ d.open ? `${timeText(d.left)} left of ${timeText(d.days)}.` : 'This downtime is over.' }}</p>
              <UButton :to="`/downtime/${d.id}/${code}`" :color="d.open ? 'secondary' : 'neutral'" :variant="d.open ? 'solid' : 'outline'" size="lg" label="Open" :aria-label="`Open ${d.title}`" />
            </UCard>
          </li>
        </ul>
      </section>

      <p><NuxtLink to="/p?pick">Use another character</NuxtLink></p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { cleanCode, type PlayerHome } from '#shared/characters/links'
import { timeText } from '#shared/downtime/rules'

// A player's own page, the one link they need: their travels and every downtime
definePageMeta({ navigation: false })
useSeoMeta({ title: 'My character', robots: 'noindex, nofollow' })

const EVERY = 60
const param = String(useRoute().params.code)
const code = cleanCode(param) || param
const api = `/api/p/${encodeURIComponent(code)}`
const { host } = useRequestURL()
const { remember, forget } = useMyCharacters()

const home = ref<PlayerHome | null>(null)
const loadError = ref('')
const travelNote = computed(() => {
  const { stage, hope } = home.value!.travel!
  if (stage === 'away') return 'Your character isn\'t on this trip.'
  if (stage !== 'planning') return 'See how it\'s going.'
  return hope ? 'Your hope is in. You can change it until your party sets out.' : 'Tell your DM what your character hopes for.'
})

onMounted(async () => {
  try {
    home.value = await $fetch<PlayerHome>(api)
    remember({ code, name: home.value.name })
  }
  catch (e) {
    loadError.value = errorText(e)
    // Only a code that's gone: a bad connection shouldn't lose it
    if ((e as { statusCode?: number }).statusCode === 404) forget(code)
  }
})
usePoll(async () => {
  if (home.value) home.value = await $fetch<PlayerHome>(api).catch(() => home.value)
}, () => EVERY)
</script>
