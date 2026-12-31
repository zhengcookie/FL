<template>
  <!-- 助手回答下方的动作行：只有「复制」——答案是要贴进工单、发到班组群的东西，
       离开本站还有用；不做点赞/重新生成这类没有消费方的按钮。 -->
  <div v-if="content" class="message-actions mt-1.5 flex items-center gap-1">
    <UiButton
      variant="text"
      size="small"
      :icon="copied ? 'check' : 'copy'"
      class="copy-action h-8 rounded-ctl px-3 text-sm font-medium text-ink-2 transition-colors duration-[var(--duration-fast)] ease-[var(--ease-default)] hover:bg-ui-soft hover:text-ui-soft-ink active:scale-[0.97] max-[768px]:h-10 max-[768px]:px-3.5"
      :class="copied ? 'bg-ui-soft text-ui-soft-ink' : 'bg-canvas'"
      :aria-label="copied ? '已复制回答内容' : '复制回答内容'"
      @click="copy"
    >
      {{ copied ? '已复制' : '复制' }}
    </UiButton>
    <span class="sr-only" role="status" aria-live="polite">{{ copied ? '回答内容已复制到剪贴板' : '' }}</span>
  </div>
</template>

<script setup lang="ts">
// 复制通道：`navigator.clipboard` 在非安全上下文（内网 http 访问）不可用，
// 失败必须显式告知并让用户手抄，不能静默吞掉 —— 这里沿用 recruit/CompanyContactInfo 的兜底口径。
import { onBeforeUnmount, ref } from 'vue'
import { ElMessage } from 'element-plus'
import UiButton from '@/components/ui/UiButton.vue'

const props = defineProps<{
  /** 助手回答正文（原样复制，不做任何清理：用户要的就是看到的那段话） */
  content: string
}>()

const COPIED_RESET_MS = 1600
const copied = ref(false)
let resetTimer: ReturnType<typeof setTimeout> | undefined
let disposed = false

function clearResetTimer() {
  if (resetTimer !== undefined) {
    clearTimeout(resetTimer)
    resetTimer = undefined
  }
}

async function copy() {
  const text = props.content
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    if (disposed) return
    ElMessage.success('已复制')
    copied.value = true
    clearResetTimer()
    resetTimer = setTimeout(() => {
      copied.value = false
      resetTimer = undefined
    }, COPIED_RESET_MS)
  } catch {
    if (disposed) return
    copied.value = false
    clearResetTimer()
    ElMessage.warning('复制失败，请手动选择文字复制')
  }
}

onBeforeUnmount(() => {
  disposed = true
  clearResetTimer()
})
</script>

<style scoped>
/* EP 的按钮内容包在一层 span 里，用 flex gap 让图标和文案不贴在一起 */
.copy-action :deep(span) {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
@media (prefers-reduced-motion: reduce) {
  .copy-action {
    transition: none;
  }
}
</style>
