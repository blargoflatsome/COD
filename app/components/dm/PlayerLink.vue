<template>
  <div>
    <UDropdownMenu :items="items">
      <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-link" trailing-icon="i-lucide-chevron-down" label="Link" :aria-label="`Link for ${person.name}`" :disabled="!code" />
    </UDropdownMenu>
    <DmDialog v-model="showing" :title="person.name">
      <img v-if="qr" :src="qr" :alt="`QR code for ${person.name}'s page`" width="320" height="320" class="mx-auto h-auto max-w-full" >
      <p class="!my-0 text-center">Scan it, or go to <strong class="wrap-anywhere">{{ host }}/p</strong> and type in:</p>
      <p class="!my-0 text-center font-mono text-3xl font-bold text-highlighted">{{ code }}</p>
    </DmDialog>
  </div>
</template>

<script setup lang="ts">
// A player's one link, for their travels and downtimes
const props = defineProps<{ person: { id: string, name: string } }>()
const { copy, share } = useScheduleActions()
const { codes, load, renew } = usePlayerLinks()

const { origin, host } = useRequestURL()
const code = computed(() => codes.value[props.person.id])
const link = computed(() => `${origin}/p/${code.value}`)
const showing = ref(false)
const qr = ref('')

const items = [
  { label: 'Copy link', icon: 'i-lucide-copy', onSelect: () => copy(link.value) },
  { label: 'Share', icon: 'i-lucide-share-2', onSelect: () => share(link.value, 'Your character\'s page') },
  { label: 'Show QR code', icon: 'i-lucide-qr-code', onSelect: show },
  { label: 'New link', icon: 'i-lucide-refresh-cw', onSelect: replace },
]

onMounted(() => { if (!code.value) load() })

async function show() {
  qr.value = await qrImage(link.value)
  showing.value = true
}
function replace() {
  if (window.confirm(`Make a new link for ${props.person.name}? The one they have stops working.`)) renew(props.person.id)
}
</script>
