<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import type { IconName } from '@/icons/registry'
import type { UiTagTone } from '@/components/ui/UiTag.vue'
import UiIcon from '@/components/ui/UiIcon.vue'
import UiTag from '@/components/ui/UiTag.vue'

export interface DashboardListItem {
  key?: string | number
  title: string
  subtitle?: string
  /** 左侧语义图标；不传则只显示文字行 */
  icon?: IconName
  /** 右侧状态徽章；文案使用业务状态词表，不在模板手写裸串 */
  badge?: string
  badgeTone?: UiTagTone
  /** 右侧等宽数值（如时长、进度） */
  value?: string | number
  valueTone?: 'default' | 'ok' | 'warn' | 'danger'
  /** 有落点时整行是真实链接；无落点时是只读行 */
  to?: RouteLocationRaw
}

const props = withDefaults(
  defineProps<{
    items: DashboardListItem[]
    emptyText?: string
  }>(),
  { emptyText: '暂无数据' }
)

const VALUE_CLASS: Record<string, string> = {
  default: 'text-ink-2',
  ok: 'text-ok-strong',
  warn: 'text-warn-strong',
  danger: 'text-bad-strong'
}

function rowClass(item: DashboardListItem): string {
  return [
    'flex w-full items-center gap-3 rounded-ctl px-2 py-2.5 no-underline transition-colors duration-[var(--duration-fast)] ease-[var(--ease-default)]',
    item.to ? 'cursor-pointer hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-500' : '',
    VALUE_CLASS[item.valueTone ?? 'default'] ?? VALUE_CLASS.default
  ].join(' ')
}
</script>

<template>
  <div class="dashboard-list">
    <ul v-if="props.items.length > 0" role="list" class="m-0 flex list-none flex-col gap-0.5 p-0">
      <li v-for="(item, index) in props.items" :key="item.key ?? index" class="dashboard-list-item">
        <component
          :is="item.to ? RouterLink : 'div'"
          v-bind="item.to ? { to: item.to } : {}"
          :class="rowClass(item)"
        >
          <span
            v-if="item.icon"
            class="grid size-9 shrink-0 place-items-center rounded-ctl bg-canvas text-ink-2"
            aria-hidden="true"
          >
            <UiIcon :name="item.icon" :size="18" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="item-title block truncate text-sm font-medium text-ink" :title="item.title">{{ item.title }}</span>
            <span v-if="item.subtitle" class="mt-0.5 block truncate text-xs text-ink-3" :title="item.subtitle">{{ item.subtitle }}</span>
          </span>
          <UiTag v-if="item.badge" :tone="item.badgeTone ?? 'neutral'" size="small" class="shrink-0">{{ item.badge }}</UiTag>
          <span
            v-if="item.value !== undefined && item.value !== ''"
            class="shrink-0 text-sm font-medium tabular-nums"
          >{{ item.value }}</span>
          <UiIcon v-if="item.to" name="arrow-right" class="shrink-0 text-sm text-ink-3" aria-hidden="true" />
        </component>
      </li>
    </ul>
    <p v-else class="m-0 py-4 text-center text-sm text-ink-3">{{ props.emptyText }}</p>
  </div>
</template>
