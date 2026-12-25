<template>
  <div class="mx-auto max-w-md">
    <h1>My character</h1>
    <UCard v-if="mine.length" as="section" class="my-6" aria-labelledby="mine-heading">
      <h2 id="mine-heading" class="!mt-0 text-xl">On this device</h2>
      <ul class="!my-0 list-none divide-y divide-default !pl-0">
        <li v-for="c in mine" :key="c.code" class="!my-0 flex items-center justify-between gap-3 py-3">
          <NuxtLink :to="`/p/${c.code}`" class="min-w-0 wrap-anywhere">{{ c.name }}</NuxtLink>
          <UButton color="neutral" variant="ghost" size="sm" label="Forget" :aria-label="`Forget ${c.name} on this device`" @click="forget(c.code)" />
        </li>
      </ul>
    </UCard>
    <UCard class="my-6">
      <PlayerCodeForm />
    </UCard>
  </div>
</template>

<script setup lang="ts">
// The short address players remember. With one character on this device it goes straight there; `?pick` stays here.
definePageMeta({ navigation: false })
useSeoMeta({ title: 'My character', robots: 'noindex, nofollow' })

const route = useRoute()
const { mine, forget } = useMyCharacters()
onMounted(() => {
  if (mine.value.length === 1 && !('pick' in route.query)) navigateTo(`/p/${mine.value[0]!.code}`, { replace: true })
})
</script>
