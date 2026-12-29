<script setup lang="ts">
import UiPageHeader from '@/components/ui/UiPageHeader.vue'

/**
 * 学员顶层页面壳：统一标题/操作/工具栏位置与纵向节奏。
 * 不添加页面级水平内边距与 max-width，宽度交给侧栏外壳的 content-width。
 */
const props = withDefaults(
  defineProps<{
    title: string
    back?: boolean
    hideTitle?: boolean
  }>(),
  { back: false, hideTitle: false }
)

const emit = defineEmits<{ back: [] }>()
</script>

<template>
  <div class="flex w-full min-w-0 flex-col" data-slot="page-shell">
    <UiPageHeader
      :title="title"
      :back="props.back"
      :hide-title="props.hideTitle"
      @back="emit('back')"
    >
      <template v-if="$slots.meta" #meta><slot name="meta" /></template>
      <template v-if="$slots.actions" #actions><slot name="actions" /></template>
    </UiPageHeader>

    <div class="flex min-w-0 flex-col gap-4">
      <div v-if="$slots.toolbar" data-slot="page-toolbar" class="flex min-w-0 flex-wrap items-center gap-2">
        <slot name="toolbar" />
      </div>
      <slot />
    </div>
  </div>
</template>
