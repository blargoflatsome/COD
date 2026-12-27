<template>
  <div class="space-y-4">
    <template v-if="action !== 'brew'">
      <UFormField label="Tool">
        <USelect v-model="craft.pick" :items="tools.map(t => t.tool)" placeholder="Pick one" class="w-full" @update:model-value="craft.item = undefined" />
      </UFormField>
      <UFormField v-if="action === 'craft' && tool" label="What to make">
        <USelect v-model="craft.item" :items="items" placeholder="Pick one" class="w-full" />
      </UFormField>
      <UFormField v-if="typed" :label="magic ? 'Which magic item?' : 'What is it?'" :help="magic ? undefined : 'Your DM says if this tool can make it.'">
        <UInput v-model="craft.name" :maxlength="PICK_MAX" autocomplete="off" class="w-full" />
      </UFormField>
      <UFormField v-if="magic" label="Rarity">
        <USelect v-model="craft.rarity" :items="rarities" placeholder="Pick one" class="w-full" />
      </UFormField>
      <UCheckbox v-if="magic" v-model="craft.consumable" label="It's used up when you use it, like a potion" description="Takes half the time and raw materials." />
      <UFormField v-if="typed" :label="magic ? 'Price of the normal item it\'s made from, in gp' : 'Its price, in gp'" :help="magic ? 'Like the armor for +1 Armor. Leave it empty if you already have it, or there isn\'t one.' : undefined">
        <UInput v-model.number="craft.price" type="number" inputmode="decimal" min="0" step="0.01" class="w-full" />
      </UFormField>
      <UCheckbox v-model="craft.helped" label="Another character is helping" :description="`Halves the time. They need proficiency with the same tool${magic ? ' and in Arcana' : ''}, and spend their own days on Help Someone Craft.`" />
    </template>
    <template v-if="plan">
      <p class="!my-0">Takes {{ timeText(plan.days) }} and {{ goldText(plan.gp) }} of {{ materials }}.</p>
      <UFormField :label="`${materials} you already have, in gp`" help="You buy the rest with your gold.">
        <UInput v-model.number="craft.have" type="number" inputmode="decimal" min="0" step="0.01" class="w-full" />
      </UFormField>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { Sheet } from '#shared/dndbeyond/sheet'
import { PICK_MAX } from '#shared/downtime/actions'
import { craftTools, HERBALISM, isRarity, itemPlan, magicPlan, OTHER_ITEM, POTION_GP, RARITIES, type CraftPlan } from '#shared/downtime/craft'
import { goldText, timeText } from '#shared/downtime/rules'

// What crafting asks for, and what it will take. Rules: shared/downtime/craft.ts
export interface CraftForm { pick?: string, item?: string, name: string, rarity?: string, consumable: boolean, price?: number, helped: boolean, have?: number }
const props = defineProps<{ action: 'craft' | 'magic' | 'brew', sheet: Sheet, /** How many potions. */ times: number }>()
const emit = defineEmits<{ days: [days: number] }>()
const craft = defineModel<CraftForm>({ required: true })

const magic = props.action === 'magic'
const tools = craftTools(props.sheet)
if (tools.length === 1) craft.value.pick = tools[0]!.tool
const tool = computed(() => tools.find(t => t.tool === craft.value.pick))
const items = computed(() => [
  ...(tool.value?.items ?? []).map(i => ({ label: `${i.name} (${goldText(i.price)})`, value: i.name })),
  { label: 'Something else (ask the DM)', value: OTHER_ITEM },
])
const rarities = Object.entries(RARITIES).map(([value, r]) => ({ label: r.name, value }))
/** Named by the player, so the DM answers it. */
const typed = computed(() => magic || craft.value.item === OTHER_ITEM)
const materials = computed(() => props.action === 'brew' ? HERBALISM.materials : tool.value?.materials)

const plan = computed<CraftPlan | undefined>(() => {
  const { item, rarity, consumable, helped, price } = craft.value
  if (props.action === 'brew') return { days: props.times, gp: POTION_GP * props.times }
  if (!tool.value) return undefined
  if (magic) return isRarity(rarity) ? magicPlan(rarity, consumable, helped) : undefined
  const cost = item === OTHER_ITEM ? Number(price) : tool.value.items.find(i => i.name === item)?.price
  return cost && cost > 0 ? itemPlan(cost, helped) : undefined
})
watch(() => plan.value?.days, days => days && emit('days', days))
</script>
