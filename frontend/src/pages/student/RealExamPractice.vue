<!-- Lucian UX/UI Prompt #083 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#083 -->
<template>
  <div class="mx-auto max-w-3xl">
    <header class="mb-8">
      <div class="flex items-center justify-between gap-4">
        <h1 class="m-0 min-w-0 break-words text-xl font-semibold leading-relaxed text-ink">{{ paperTitle }}</h1>
        <UiButton variant="ghost" class="shrink-0" size="small" @click="confirmQuit">退出练习</UiButton>
      </div>
      <div v-if="questions.length" class="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm tabular-nums text-ink-2">
        <span>第 <strong class="text-lg text-ink">{{ currentIdx + 1 }}</strong> / {{ questions.length }} 题</span>
        <span class="flex gap-5"><span>答对 {{ correctCount }}</span><span>答错 {{ wrongCount }}</span></span>
      </div>
      <div class="u083 relative mt-3 h-1.5 overflow-hidden rounded-pill bg-canvas" role="progressbar" aria-label="试卷位置"
        :aria-valuemax="questions.length || undefined" :aria-valuenow="questions.length ? currentIdx + 1 : undefined">
        <template v-if="!questions.length"><i class="absolute inset-y-0 bg-ui-600" /><i class="absolute inset-y-0 bg-ui-600" /></template>
        <span v-else class="absolute inset-0 origin-left rounded-pill bg-ui-600" :style="{ transform: 'scaleX(' + (currentIdx + 1) / questions.length + ')' }" />
      </div>
    </header>
    <UiSkeleton v-if="!currentQuestion" variant="list" :count="3" />
    <section v-else v-loading="loading">
      <div class="mb-4 flex items-center justify-between">
        <span class="text-sm font-medium text-ui-soft-ink">{{ typeMap[currentQuestion.type] || '题目' }}</span>
        <UiActionChip
          icon="fav"
          :label="favorited ? '已收藏' : '收藏'"
          tone="fav"
          :active="favorited"
          compact
          class="fav-star"
          @click="handleToggleFavorite"
        />
      </div>
      <img v-if="currentQuestion.image_url" :src="currentQuestion.image_url" alt="题目配图" class="q-image mb-2.5 max-w-full rounded-ctl" loading="lazy" decoding="async" />
      <p class="q-content m-0 mb-6 whitespace-pre-wrap break-words text-lg font-medium leading-loose text-ink">{{ currentQuestion.content }}</p>

      <QuestionOptionPicker
        v-if="currentQuestion.type !== 'short_answer'"
        :options="currentOptions"
        :selected-keys="selectedOptionKeys"
        :multi-choice="currentQuestion.type === 'multi_choice'"
        :disabled="submitted"
        :correct-answer="submitted && lastResult ? lastResult.correct_answer : undefined"
        :user-answer="submitted ? answers[currentQuestion.id] : undefined"
        @select="key => { if (!currentQuestion) return; toggleOption(currentQuestion.id, key, currentQuestion.type === 'multi_choice') }"
      />
      <UiInput v-else v-model="textAnswer" type="textarea" :rows="4" placeholder="请输入答案" :disabled="submitted" />

      <div v-if="submitted && lastResult" class="result-area mt-4 flex flex-col gap-3">
        <AnswerResultCard
          :correct-answer="lastResult.correct_answer"
          :user-answer="lastResult.user_answer"
          :is-correct="lastResult.is_correct"
          :duration-seconds="lastDuration"
          :accuracy-rate="lastResult.accuracy_rate"
          :common-wrong="lastResult.common_wrong"
          :question-type="currentQuestion.type"
        />
        <AIExplanationCard :ai-explanation="(lastResult as any).ai_explanation" :fallback-explanation="lastResult.explanation" />
        <KnowledgeCard :tags="knowledgeTags" />
        <CommentCard :question-id="currentQuestion.id" />
        <NoteCard :question-id="currentQuestion.id" />
      </div>

      <div class="q-actions mt-7 flex flex-wrap justify-end gap-3">
        <UiButton v-if="currentIdx > 0" @click="prevQuestion">上一题</UiButton>
        <UiButton variant="primary" v-if="!submitted" :disabled="!canSubmit" @click="handleSubmit">
          提交答案
        </UiButton>
        <UiButton :variant="submitted ? 'primary' : 'secondary'" v-if="currentIdx < questions.length - 1" @click="nextQuestion">
          下一题
        </UiButton>
        <UiButton :variant="submitted ? 'primary' : 'secondary'" v-else @click="confirmQuit">完成练习</UiButton>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { realExamApi } from '@/api/realExam'
import { practiceModeApi } from '@/api/practiceMode'
import { typeMap } from '@/constants/question'
import {
  usePracticeSession,
  type PracticeStartData
} from '@/composables/usePracticeSession'
import { useQuestionPeripherals, questionPeripheralAdapters } from '@/composables/useQuestionPeripherals'
import QuestionOptionPicker from '@/components/student/QuestionOptionPicker.vue'
import AnswerResultCard from '@/components/practice/AnswerResultCard.vue'
import AIExplanationCard from '@/components/practice/AIExplanationCard.vue'
import KnowledgeCard from '@/components/practice/KnowledgeCard.vue'
import CommentCard from '@/components/practice/CommentCard.vue'
import NoteCard from '@/components/practice/NoteCard.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiActionChip from '@/components/ui/UiActionChip.vue'
import { useConfirm } from '@/composables/useConfirm'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import UiInput from '@/components/ui/UiInput.vue'

const route = useRoute()
const router = useRouter()

const paperId = computed(() => Number(route.params.paperId) || 0)
const paperTitle = computed(() => (route.query.title as string) || '真题练习')

// 真题卷练习：卷序固定，进度键 paper:<paperID>，单题提交 practice_type=paper
const session = usePracticeSession({
  start: async (): Promise<PracticeStartData | null> => {
    if (!paperId.value) return null
    const res = await realExamApi.startPractice(paperId.value)
    const qs = res?.questions || []
    if (!qs.length) return null
    let startIndex = res?.current_index || 0
    let answersState: Record<string, unknown> | null = null
    try {
      const prog = await practiceModeApi.getProgress(`paper:${paperId.value}`)
      if (prog) {
        const idx = prog.current_index || 0
        if (idx > 0 && idx < qs.length) startIndex = idx
        answersState = prog.answers_state || null
      }
    } catch {
      // 断点查询失败降级为从卷首开始
    }
    return { questions: qs, startIndex, answersState }
  },
  submit: (payload) => realExamApi.submitPracticeAnswer(paperId.value, {
    question_id: payload.question_id,
    user_answer: payload.user_answer
  }),
  saveProgress: async (payload) => {
    try {
      await practiceModeApi.saveProgress(payload.index, `paper:${paperId.value}`, payload.total, payload.answersState)
    } catch {
      // 保存失败不阻断练习
    }
  }
})

const {
  questions, currentIdx, answers, toggleOption,
  correctCount, wrongCount,
  currentQuestion, textAnswer, submitted, lastResult, currentOptions,
  selectedOptionKeys, canSubmit, loading,
  start, submitAnswer, nextQuestion, prevQuestion, quit
} = session

// ===== 外围交互：收藏 / 知识点 / 作答计时（#616，页内自建 watch 收敛进 module）=====
const { favorited, toggleFavorite, knowledgeTags, lastDuration, recordDuration } = useQuestionPeripherals(
  session,
  // 进题预取知识点（页面既有的触发时机；解析区在提交后渲染，重进已答题立即可见）
  questionPeripheralAdapters({ knowledgeTrigger: 'enter' })
)

async function handleToggleFavorite() {
  const res = await toggleFavorite()
  if (res === 'added') ElMessage.success('已收藏')
  else if (res === 'removed') ElMessage.success('已取消收藏')
}

async function handleSubmit() {
  recordDuration()
  await submitAnswer()
}

async function confirmQuit() {
  try {
    await useConfirm().confirm('退出后将保存当前进度，下次可继续练习。', '退出练习', {
      confirmButtonText: '退出',
      cancelButtonText: '继续练习',
      type: 'warning'
    })
  } catch {
    return
  }
  quit()
  router.push({ name: 'RealExamPapers' })
}

start('paper')
  .then(ok => {
    if (!ok) {
      ElMessage.warning('该卷暂无可练习的题目')
      router.push({ name: 'RealExamPapers' })
    }
  })
  .catch(() => {
    // 未兑换/加载失败已由拦截器提示，返回列表
    router.push({ name: 'RealExamPapers' })
  })
</script>

<style scoped>
.u083 i { left: 0; right: 65%; }
@media (prefers-reduced-motion: no-preference) {
  .u083 i:first-child { animation: u083-a 1.6s cubic-bezier(.65,.05,.35,1) infinite; }
  .u083 i:nth-child(2) { animation: u083-b 1.6s cubic-bezier(.25,.6,.4,1) .55s infinite backwards; }
  .u083 span { transition: transform .5s cubic-bezier(.2,.8,.2,1); }
}
@keyframes u083-a { 0% { left: -35%; right: 100%; } 60%,100% { left: 100%; right: -90%; } }
@keyframes u083-b { 0% { left: -200%; right: 100%; } 60%,100% { left: 107%; right: -8%; } }
</style>
