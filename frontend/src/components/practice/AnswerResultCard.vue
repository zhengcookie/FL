<!-- Lucian UX/UI Prompt #434 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#434 -->
<template>
  <section class="u434 my-4 min-w-0 border-y border-line py-5" role="status" aria-live="polite" aria-atomic="true">
    <div :key="outcome" class="flex items-center gap-2 text-base font-semibold text-ink">
      <span class="u434-icon inline-flex" :class="outcome">
        <UiIcon :name="isCorrect == null ? 'clock' : isCorrect ? 'circle-check' : 'circle-x'" :size="23" />
      </span>
      <span class="u434-msg">{{ isCorrect == null ? '已提交，等待批改' : isCorrect ? '回答正确' : '回答错误' }}</span>
      <span v-if="durationSeconds != null" class="ml-auto text-sm font-normal tabular-nums text-ink-2">
        用时 {{ durationSeconds.toFixed(1) }} 秒
      </span>
    </div>
    <dl class="mb-0 mt-4 grid gap-x-6 gap-y-3" :class="{ 'sm:grid-cols-2': showBoth && questionType !== 'short_answer' }">
      <div v-if="showBoth || !correctAnswer" class="min-w-0">
        <dt class="text-sm text-ink-2">你的答案</dt>
        <dd class="m-0 mt-1 whitespace-pre-wrap break-words text-base text-ink">{{ displayUserAnswer }}</dd>
      </div>
      <div v-if="isCorrect != null && correctAnswer" class="min-w-0">
        <dt class="text-sm text-ink-2">{{ questionType === 'short_answer' ? '参考答案' : '正确答案' }}</dt>
        <dd class="m-0 mt-1 whitespace-pre-wrap break-words text-base font-semibold text-ui-soft-ink">{{ correctAnswer }}</dd>
      </div>
    </dl>
    <div v-if="isCorrect != null && (accuracyRate != null || commonWrong)" class="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-2">
      <span v-if="accuracyRate != null">全站正确率 {{ accuracyRate }}%</span>
      <span v-if="commonWrong" class="break-words">易错项 {{ commonWrong }}</span>
    </div>
  </section>
</template>

<script setup lang="ts">
import UiIcon from '@/components/ui/UiIcon.vue'
import { computed } from 'vue'

const props = defineProps<{
  correctAnswer: string
  userAnswer: unknown
  isCorrect?: boolean | null
  durationSeconds?: number
  accuracyRate?: number | null
  commonWrong?: string | null
  questionType?: string
}>()

const displayUserAnswer = computed(() => {
  if (props.userAnswer == null || props.userAnswer === '') return '未作答'
  if (Array.isArray(props.userAnswer)) return props.userAnswer.join('、') || '未作答'
  return String(props.userAnswer)
})

const outcome = computed(() => props.isCorrect == null ? 'pending' : props.isCorrect ? 'correct' : 'wrong')
const showBoth = computed(() => props.isCorrect !== true || props.questionType === 'short_answer')
</script>

<style scoped>
.u434 .correct { color: var(--color-success); }
.u434 .wrong { color: var(--color-danger); }
.u434 .pending { color: var(--color-text-secondary); }
@media (prefers-reduced-motion: no-preference) {
  .u434-icon.correct { animation: u434-pop .6s cubic-bezier(.3,1.9,.5,1); }
  .u434-icon.wrong { animation: u434-shake .45s cubic-bezier(.36,.07,.19,.97); }
  .u434-msg { animation: u434-in .45s cubic-bezier(.3,1.5,.5,1); }
}
@keyframes u434-pop { from { opacity: 0; transform: scale(.2) rotate(-40deg); } }
@keyframes u434-shake {
  15%, 85% { transform: translateX(-2px); }
  30%, 70% { transform: translateX(5px); }
  45%, 55% { transform: translateX(-7px); }
}
@keyframes u434-in { from { opacity: 0; transform: translateY(-6px); } }
</style>
