<script setup lang="ts">
import type { IconName } from '@/icons/registry'
import UiButton from '@/components/ui/UiButton.vue'

/**
 * 图标按钮：真实 button，必须有可访问名称；按钮外观统一由 UiButton / token 决定。
 * 业务页面不得再把 UiIcon / svg 直接挂 @click。
 */
withDefaults(
  defineProps<{
    icon: IconName
    /** 必填：作为 aria-label 与 title，读屏与悬停都能识别动作 */
    label: string
    size?: 'sm' | 'md'
    variant?: 'ghost' | 'text'
    pressed?: boolean
  }>(),
  { size: 'md', variant: 'ghost' }
)
</script>

<template>
  <UiButton
    :icon="icon"
    :variant="variant"
    :size="size === 'sm' ? 'small' : 'default'"
    circle
    class="ui-icon-button"
    :class="size === 'sm' ? 'ui-icon-button--sm' : 'ui-icon-button--md'"
    :aria-label="label"
    :title="label"
    :aria-pressed="pressed === undefined ? undefined : pressed"
  />
</template>

<style scoped>
.ui-icon-button {
  flex: none;
  padding: 0;
}
.ui-icon-button--md {
  inline-size: 40px;
  block-size: 40px;
}
.ui-icon-button--sm {
  inline-size: 32px;
  block-size: 32px;
}
</style>
