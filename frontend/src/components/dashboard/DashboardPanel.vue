<script setup lang="ts">
import UiCard from '@/components/ui/UiCard.vue'

/**
 * 仪表盘统一面板：扁平卡片 + 标题/说明/操作，沿用 UiCard 的描边与圆角。
 * 只负责版式，不承载业务请求；各工作台负责真实数据与三态。
 */
withDefaults(
  defineProps<{
    title: string
    description?: string
  }>(),
  { description: '' }
)
</script>

<template>
  <UiCard padding="base" class="min-w-0" data-dashboard-panel>
    <template #header>
      <h2 class="font-heading text-base font-semibold text-ink">{{ title }}</h2>
      <p v-if="description" class="mt-0.5 text-sm text-ink-3">{{ description }}</p>
    </template>

    <template v-if="$slots.actions" #actions>
      <slot name="actions" />
    </template>

    <slot />

    <template v-if="$slots.footer" #footer>
      <slot name="footer" />
    </template>
  </UiCard>
</template>
