<template>
  <form class="grid gap-3" novalidate @submit.prevent="emit('save', name)">
    <UFormField label="Name" help="It's saved with the filters set at the top of the page.">
      <UInput v-model="name" :maxlength="PROFILE_NAME_MAX" autocomplete="off" class="w-full" />
    </UFormField>
    <p v-if="error" class="!my-0 text-error" role="alert">{{ error }}</p>
    <div class="flex flex-wrap gap-2">
      <UButton type="submit" color="secondary" label="Save profile" :disabled="busy" />
      <UButton color="neutral" variant="ghost" label="Cancel" @click="emit('cancel')" />
    </div>
  </form>
</template>

<script setup lang="ts">
import { PROFILE_NAME_MAX, type OwnProfile } from '#shared/dm/ownLoot'

// Names the filters on the page, to use them again
const props = defineProps<{ profile?: OwnProfile, error: string, busy: boolean }>()
const emit = defineEmits<{ save: [name: string], cancel: [] }>()
const name = ref(props.profile?.name ?? '')
</script>
