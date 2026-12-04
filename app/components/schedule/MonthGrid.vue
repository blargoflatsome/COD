<template>
  <section class="my-6" :aria-labelledby="headingId">
    <h3 :id="headingId" class="!mt-0 mb-3 text-lg font-bold text-white">{{ heading }}</h3>
    <div class="grid grid-cols-7 gap-1 sm:gap-1.5">
      <div v-for="d in WEEKDAYS" :key="d" class="text-center text-xs font-semibold uppercase tracking-wide text-gray-400" aria-hidden="true">
        {{ d.slice(0, 2) }}
      </div>
      <div v-for="n in leadingBlanks" :key="'b' + n" aria-hidden="true" />
      <button
        v-for="date in dates"
        :key="date"
        type="button"
        :disabled="date < today"
        :aria-label="`${niceDate(date, true)}${cellFor(date).aria ? ', ' + cellFor(date).aria : ''}`"
        :aria-current="date === today ? 'date' : undefined"
        class="relative flex aspect-square min-h-10 flex-col items-center justify-center rounded-md border text-sm font-semibold leading-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-primary) disabled:cursor-default disabled:opacity-30"
        :class="[cellFor(date).class || 'border-gray-700 bg-black/70 text-gray-200 hover:bg-gray-800', selected === date && 'outline-2 outline-offset-2 outline-(--ui-warning)']"
        @click="emit('tap', date)"
      >
        <span>{{ Number(date.slice(8)) }}</span>
        <span v-if="cellFor(date).label" class="mt-0.5 text-[0.6rem] font-bold uppercase tracking-wide">{{ cellFor(date).label }}</span>
        <span v-if="cellFor(date).pct !== undefined" class="absolute inset-x-1 bottom-1 h-1 overflow-hidden rounded-full bg-gray-700" aria-hidden="true">
          <span class="block h-full bg-slateSuccess-300" :style="{ width: cellFor(date).pct + '%' }" />
        </span>
        <span v-if="date === today && !cellFor(date).label" class="absolute bottom-2.5 size-1 rounded-full bg-secondary" aria-hidden="true" />
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
export interface Cell { class?: string, label?: string, aria?: string, pct?: number }

const props = defineProps<{
  month: string // YYYY-MM
  cell: (date: string) => Cell
  selected?: string | null
}>()
const emit = defineEmits<{ tap: [date: string] }>()

const headingId = useId()
const today = todayStr()
const dates = computed(() => datesIn(props.month))
const heading = computed(() => {
  const [y, m] = props.month.split('-').map(Number) as [number, number]
  return `${MONTH_NAMES[m - 1]} ${y}`
})
const leadingBlanks = computed(() => parseDate(`${props.month}-01`).getDay())
const cellFor = (d: string) => props.cell(d)
</script>
