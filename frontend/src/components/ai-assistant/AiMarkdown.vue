<!-- 助手 Markdown 的统一渲染入口：能力开关、escape 安全策略与主题透传只在这里落一处。 -->
<template>
  <MarkdownRender
    mode="chat"
    :content="content"
    :final="final"
    html-policy="escape"
    :mermaid-props="MARKSTREAM_MERMAID_PROPS"
    :fade="false"
    :is-dark="isDark"
    :class="['ai-markdown', { 'ai-markdown-compact': compact }]"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import MarkdownRender from 'markstream-vue'
import 'markstream-vue/index.css'
import '@/assets/styles/ai-markdown.css'
import { MARKSTREAM_MERMAID_PROPS } from '@/utils/markstreamRuntime'
import { useThemeStore } from '@/stores/theme'

withDefaults(defineProps<{
  content: string
  final?: boolean
  /** 来源摘录复用的紧凑档：字号与块间距收小，配合外层 line-clamp */
  compact?: boolean
}>(), {
  final: true,
  compact: false
})

// 库的代码高亮/Mermaid 主题靠 isDark prop 选择，单靠祖先 .dark class 只能切 CSS 变量，切不到 Shiki 主题。
// 因此这里跟随全站主题 store 响应式下发，主题切换时已完成与流式消息同步刷新。
const theme = useThemeStore()
const isDark = computed(() => theme.resolved === 'dark')
</script>

