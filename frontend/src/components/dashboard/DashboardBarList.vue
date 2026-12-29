<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

export interface DashboardBarItem {
  key?: string | number
  label: string
  value: number
  suffix?: string
  to?: RouteLocationRaw
}

const props = withDefaults(
  defineProps<{
    items: DashboardBarItem[]
    emptyText?: string
    /** 指定共同分母；缺省取列表最大值 */
    max?: number
  }>(),
  { emptyText: '暂无数据', max: undefined }
)

const maxValue = computed(() => {
  const ownMax = props.items.reduce((max, item) => Math.max(max, Number.isFinite(item.value) ? item.value : 0), 0)
  return Math.max(ownMax, props.max ?? 0, 0)
})

function barWidth(value: number): string {
  if (!Number.isFinite(value) || value <= 0 || maxValue.value <= 0) return '0%'
  const pct = (value / maxValue.value) * 100
  // 正数至少露出 3%，避免与 0 混淆；上限 100%
  return `${Math.min(100, Math.max(3, pct))}%`
}

function displayValue(item: DashboardBarItem): string {
  const n = Number.isFinite(item.value) ? item.value : 0
  return `${n.toLocaleString('zh-CN')}${item.suffix ? ' ' + item.suffix : ''}`
}
</script>

<template>
  <div class="dashboard-bar-list">
    <ul v-if="props.items.length > 0" role="list" class="m-0 flex list-none flex-col gap-3 p-0">
      <li v-for="(item, index) in props.items" :key="item.key ?? index" class="dashboard-bar-item">
        <component
          :is="item.to ? RouterLink : 'div'"
          v-bind="item.to ? { to: item.to } : {}"
          class="block"
          :class="item.to ? 'cursor-pointer rounded-ctl no-underline hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-500' : ''"
        >
          <div class="mb-1.5 flex items-baseline justify-between gap-3">
            <span class="min-w-0 truncate text-sm text-ink" :title="item.label">{{ item.label }}</span>
            <span class="shrink-0 text-xs tabular-nums text-ink-3">{{ displayValue(item) }}</span>
          </div>
          <div class="h-1.5 w-full overflow-hidden rounded-pill bg-canvas" aria-hidden="true">
            <div
              class="h-full rounded-pill bg-ui-600 transition-[width] duration-[var(--duration-normal)] ease-[var(--ease-default)] motion-reduce:transition-none"
              :style="{ width: barWidth(item.value) }"
            />
          </div>
        </component>
      </li>
    </ul>
    <p v-else class="m-0 py-4 text-center text-sm text-ink-3">{{ props.emptyText }}</p>
  </div>
</template>
