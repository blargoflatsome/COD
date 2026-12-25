<template>
  <div class="tavern-screen">
    <h1 class="tavern-sign">{{ view?.title ?? 'Tavern Games' }}</h1>

    <TavernRoom :code="code" :view="view" :status="status" :error="error">
      <!-- Side by side on a monitor, so the bar and the code both show without scrolling -->
      <div v-if="view" class="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_15rem]">
        <TavernBronzeBoard v-if="view.game === 'bronze'" :view="view" />
        <TavernThreesBoard v-else-if="view.game === 'threes'" :view="view" />
        <TavernArmBoard v-else-if="view.game === 'arm'" :view="view" />
        <TavernDartsBoard v-else-if="view.game === 'x01' || view.game === 'grouping'" :view="view" />
        <TavernBoard v-else :board="view.board" :phase="view.phase" :round="view.round" :drink="view.drink" :feed="view.feed" />

        <TavernPanel>
          <div class="flex flex-wrap items-center gap-4">
            <img v-if="qr" :src="qr" alt="QR code to join this game" width="140" height="140" class="h-auto xl:w-full" >
            <div class="min-w-0 flex-1 basis-48 space-y-1">
              <p class="!my-0 text-muted">Room code</p>
              <p class="!my-0 font-mono text-5xl font-bold tracking-widest text-highlighted">{{ code }}</p>
              <p class="!my-0 text-sm text-muted">Scan the code, or go to {{ url.host }}/tavern and type it in.</p>
              <TavernButton color="neutral" variant="outline" size="sm" icon="i-lucide-share" label="Share join link" @click="share(joinUrl, `Join ${view.title}`)" />
            </div>
          </div>
        </TavernPanel>
      </div>
    </TavernRoom>
  </div>
</template>

<script setup lang="ts">
// The shared screen everyone watches: the bar, the sea, the dice table, the arms or the dartboard, and how to join. No sign-in, and the room only sends
// it what the whole table can see (viewFor), so nothing secret can end up on it.
definePageMeta({ navigation: false, layout: 'tavern' })
useSeoMeta({ title: 'Tavern Games: shared screen', robots: 'noindex, nofollow' })

const route = useRoute()
const code = String(route.params.code ?? '').toUpperCase()
const { view, status, error, watchRoom } = useTavernRoom(code)
const { share } = useScheduleActions()

const url = useRequestURL()
const joinUrl = `${url.origin}/tavern/${code}`
const qr = ref('')
onMounted(async () => {
  if (!isRoomCode(code)) return
  watchRoom()
  // Loaded only here
  const QRCode = await import('qrcode')
  qr.value = await QRCode.toDataURL(joinUrl, { width: 320, margin: 2 })
})
</script>
