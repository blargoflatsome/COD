<template>
  <div class="pf my-6 max-w-2xl rounded-xl p-4 sm:p-6">
    <p class="!my-0 text-gray-400">Opening your events…</p>
  </div>
</template>

<script setup lang="ts">
// The DM's "use on another device" link: keep the key on this device, then show the events list
definePageMeta({ navigation: false })
useSeoMeta({ title: 'Party Finder', robots: 'noindex, nofollow' })

const key = String(useRoute().params.key)
onMounted(() => {
  if (/^[\w-]{16,40}$/.test(key)) local.set('pf_owner', key)
  navigateTo('/schedule', { replace: true })
})
</script>
