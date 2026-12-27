<template>
  <form class="grid gap-4" novalidate @submit.prevent="emit('save', { rev: item?.rev, ...form, ...tags })">
    <UFormField label="Name" help="{name} becomes a random name, {2d6} a roll and {red/blue/green} one of them.">
      <UInput v-model="form.name" :maxlength="LOOT_NAME_MAX" autocomplete="off" class="w-full" />
    </UFormField>
    <div class="grid gap-3 sm:grid-cols-2">
      <UFormField label="Type">
        <USelect v-model="form.type" :items="TYPES" class="w-full" />
      </UFormField>
      <UFormField label="Value" hint="Optional">
        <UInput v-model="form.value" placeholder="5 GP" :maxlength="LOOT_VALUE_MAX" autocomplete="off" class="w-full" />
      </UFormField>
    </div>
    <UFormField label="Description" hint="Optional">
      <UTextarea v-model="form.note" :maxlength="LOOT_NOTE_MAX" :rows="3" class="w-full" />
    </UFormField>
    <p class="!my-0 text-sm text-muted">With none ticked in a group, the item fits any of them. For what it's used for, none means it isn't for crafting or spells.</p>
    <DmLootTags v-model="tags" />
    <p v-if="error" class="!my-0 text-error" role="alert">{{ error }}</p>
    <div class="flex flex-wrap gap-2">
      <UButton type="submit" color="secondary" label="Save item" :disabled="busy" />
      <UButton color="neutral" variant="ghost" label="Cancel" @click="emit('cancel')" />
    </div>
  </form>
</template>

<script setup lang="ts">
import { LOOT_TYPES, type LootTags, type LootType } from '#shared/dm/loot'
import { LOOT_NAME_MAX, LOOT_NOTE_MAX, LOOT_VALUE_MAX, type OwnLoot } from '#shared/dm/ownLoot'

// An item for the Loot generator, or changes to one the DM added
const TYPES = LOOT_TYPES.map(({ value, label }) => ({ value, label }))

const props = defineProps<{ item?: OwnLoot, error: string, busy: boolean }>()
const emit = defineEmits<{ save: [input: object], cancel: [] }>()
const i = props.item
const form = reactive({ name: i?.name ?? '', type: i?.type ?? 'junk' as LootType, value: i?.value ?? '', note: i?.note ?? '' })
const tags = ref<LootTags>({ wealth: [...i?.wealth ?? []], owners: [...i?.owners ?? []], places: [...i?.places ?? []], crafts: [...i?.crafts ?? []] })
</script>
