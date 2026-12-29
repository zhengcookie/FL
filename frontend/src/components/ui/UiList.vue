<script setup lang="ts">
import UiEmptyState from '@/components/ui/UiEmptyState.vue'

/** 单一扁平表面 + 分隔线的列表容器；禁止在卡片内再套带边框的容器。 */
withDefaults(
  defineProps<{
    empty?: boolean
    emptyText?: string
  }>(),
  { empty: false, emptyText: '暂无数据' }
)
</script>

<template>
  <div class="overflow-hidden rounded-card border border-line bg-panel" data-slot="list">
    <UiEmptyState v-if="empty" size="sm" :description="emptyText" />
    <ul v-else class="m-0 flex list-none flex-col p-0" role="list">
      <slot />
    </ul>
  </div>
</template>
