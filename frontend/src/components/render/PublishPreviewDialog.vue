<script setup lang="ts">
import PublishMarkdown from './PublishMarkdown.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiDialog from '@/components/ui/UiDialog.vue'

const visible = defineModel<boolean>({ default: false })

const props = withDefaults(
  defineProps<{
    content?: string
    title?: string
    /** 副标题：说明这份预览是「给谁看的」，属必要的功能性提示（不是装饰性 hint）。 */
    subtitle?: string
  }>(),
  { content: '', title: '发布端预览', subtitle: '' }
)
</script>

<template>
  <UiDialog v-model="visible" :title="props.title" :subtitle="props.subtitle" width="800px" destroy-on-close>
    <PublishMarkdown
      class="rounded-ctl border border-line bg-canvas p-4"
      :content="props.content"
    />
    <template #footer>
      <UiButton @click="visible = false">关闭</UiButton>
    </template>
  </UiDialog>
</template>
