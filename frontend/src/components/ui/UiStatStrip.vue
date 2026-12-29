<script setup lang="ts">
import { computed } from 'vue'

export interface UiStatItem {
  key?: string | number
  label: string
  value: string | number
  suffix?: string
  tone?: 'default' | 'primary' | 'warn' | 'ok'
}

const props = withDefaults(
  defineProps<{
    items: UiStatItem[]
    columns?: 2 | 3 | 4
    label?: string
  }>(),
  { columns: 2 }
)

const COLUMN_CLASS: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-4'
}
const TONE_CLASS: Record<NonNullable<UiStatItem['tone']>, string> = {
  default: 'text-ink',
  primary: 'text-ui-soft-ink',
  warn: 'text-warn-strong',
  ok: 'text-ok-strong'
}
const columnsClass = computed(() => COLUMN_CLASS[props.columns] ?? COLUMN_CLASS[2])
</script>

<template>
  <dl
    class="m-0 grid gap-x-4 gap-y-3"
    :class="columnsClass"
    :aria-label="props.label"
    data-slot="stat-strip"
  >
    <div
      v-for="(item, index) in props.items"
      :key="item.key ?? index"
      class="min-w-0"
      :class="[index > 0 ? 'sm:border-l sm:border-line sm:pl-4' : '', props.columns === 4 ? 'sm:border-l sm:border-line sm:pl-4 sm:first:border-l-0 sm:first:pl-0' : '']"
    >
      <dt class="truncate text-xs text-ink-3">{{ item.label }}</dt>
      <dd class="m-0 mt-1 flex min-w-0 items-baseline gap-1">
        <span
          class="truncate font-heading text-xl font-semibold tabular-nums"
          :class="TONE_CLASS[item.tone ?? 'default']"
        >{{ item.value }}</span>
        <span v-if="item.suffix" class="shrink-0 text-xs text-ink-3">{{ item.suffix }}</span>
      </dd>
    </div>
  </dl>
</template>
