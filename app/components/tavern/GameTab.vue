<template>
  <div class="grid justify-items-start gap-3">
    <h2 class="!my-0 text-lg">The shared screen</h2>
    <p class="!my-0 text-sm">On the screen everyone watches, go to {{ host }}/tavern, type <strong>{{ code }}</strong> and choose Shared screen. It shows {{ shows }} and the code players join with, and none of your secrets.</p>
    <TavernButton v-if="!over" color="neutral" variant="outline" label="End the game" @click="end" />
  </div>
</template>

<script setup lang="ts">
// The DM's Game tab: how to open the shared screen, and ending the game early
defineProps<{ code: string, /** What the shared screen shows, in words. */ shows: string, over: boolean }>()
const emit = defineEmits<{ end: [] }>()
const { host } = useRequestURL()

function end() {
  if (window.confirm('End the game with no winner?')) emit('end')
}
</script>
