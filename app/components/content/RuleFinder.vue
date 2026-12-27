<template>
  <section aria-labelledby="quick-reference" class="journal-card my-8 p-4 sm:p-5">
    <h2 id="quick-reference" class="mt-0 scroll-mt-20">Quick Reference</h2>

    <div class="flex flex-wrap gap-2">
      <UInput v-model="search" type="search" size="xl" icon="i-lucide-search" placeholder="Find a rule" aria-label="Find a rule" autocomplete="off" class="w-full sm:w-72" />
      <div role="group" aria-label="Show" class="flex flex-wrap gap-2">
        <button
          v-for="option in filters"
          :key="option.label"
          type="button"
          :aria-pressed="cost === option.cost"
          class="min-h-11 rounded-md border px-3 font-bold"
          :class="cost === option.cost ? 'border-inverted bg-elevated text-highlighted' : 'border-accented text-default hover:text-highlighted'"
          @click="cost = option.cost"
        >
          {{ option.label }}
        </button>
      </div>
    </div>

    <p class="mb-0 text-sm text-muted" aria-live="polite">{{ count }}</p>

    <template v-for="group in groups" :key="group.cost">
      <h3 class="mt-5 mb-1 text-base text-highlighted">{{ group.label }}</h3>
      <ul class="rule-rows">
        <li v-for="rule in group.rules" :key="rule.id" class="relative grid gap-x-4 border-t border-default py-2.5 hover:bg-elevated/50 sm:grid-cols-3">
          <span class="flex flex-wrap items-center gap-2">
            <a :href="`#${rule.id}`" class="text-(--color-action-light) after:absolute after:inset-0">{{ rule.name }}</a>
            <RuleTag v-if="rule.hb" hb />
          </span>
          <span class="font-bold text-highlighted">{{ rule.roll }}</span>
          <span>{{ rule.result }}</span>
        </li>
      </ul>
    </template>
  </section>
</template>

<script setup lang="ts">
import type { ContentCollectionItem } from '@nuxt/content'
import { RULE_GROUPS, filterRules, findRules, type MarkdownNode, type RuleCost } from '#shared/rules/findRules'

// Used in markdown as ::rule-finder. The page is already loaded by pages/c/[...slug].vue under its path
const { data: page } = useNuxtData<ContentCollectionItem>(useRoute().path)

const search = ref('')
const cost = ref<RuleCost | null>(null)
const filters = [{ cost: null, label: 'All' }, ...RULE_GROUPS.map(g => ({ cost: g.cost, label: g.filter }))]

const rules = computed(() => findRules((page.value?.body?.value ?? []) as MarkdownNode[]))
const found = computed(() => filterRules(rules.value, search.value, cost.value))
const groups = computed(() => RULE_GROUPS
  .map(g => ({ ...g, rules: found.value.filter(r => r.cost === g.cost) }))
  .filter(g => g.rules.length))
const count = computed(() => found.value.length
  ? `${found.value.length} ${found.value.length === 1 ? 'rule' : 'rules'}`
  : 'No rules match. Try another word or tap All.')
</script>
