<script setup lang="ts">
import UiIconButton from '@/components/ui/UiIconButton.vue'
/**
 * 页面大标题：路由级页面顶部。
 * `back` 为 true 时显示返回按钮，点击事件交给调用方决定（前进/后退/go(-1) 语义各异）。
 */
const props = withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    back?: boolean
    /** 仅保留读屏标题：用于搜索等不需要可见标题的页面 */
    hideTitle?: boolean
  }>(),
  { back: false, hideTitle: false }
)

const emit = defineEmits<{ back: [] }>()
</script>

<template>
  <header class="mb-4">
    <UiIconButton
      v-if="props.back"
      icon="arrow-left"
      label="返回"
      size="sm"
      variant="text"
      class="mb-1"
      @click="emit('back')"
    />

    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="min-w-0">
        <h1 :class="props.hideTitle ? 'sr-only' : 'font-heading text-2xl font-semibold text-ink'">{{ props.title }}</h1>
        <p v-if="props.subtitle && !props.hideTitle" class="mt-1 text-sm text-ink-3">{{ props.subtitle }}</p>
        <div v-if="$slots.meta" class="mt-2">
          <slot name="meta" />
        </div>
      </div>

      <div v-if="$slots.actions" class="flex max-w-full shrink-0 flex-wrap items-center justify-end gap-2">
        <slot name="actions" />
      </div>
    </div>
  </header>
</template>
