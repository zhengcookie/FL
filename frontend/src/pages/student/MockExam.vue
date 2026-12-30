<!-- Lucian UX/UI Prompt #278 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#278 -->
<template>
  <div class="w-full min-w-0">
    <UiPageShell v-if="!inExam && !examFinished" :title="paperMode ? `真题考试：${paperTitle}` : '模拟考试'">
      <section v-if="!paperMode" class="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-12">
        <div class="flex min-w-0 flex-col justify-center gap-7">
          <div>
            <h2 class="m-0 mb-3 text-base font-semibold text-ink">选择考试分类</h2>
            <StudyChoices v-model="categoryId" label="本次考试分类" :items="categories" />
          </div>
          <div class="grid gap-6 sm:grid-cols-2">
            <div>
              <h2 class="m-0 mb-3 text-base font-semibold text-ink">题目数量</h2>
              <LearningSwitch :model-value="String(examForm.count)" aria-label="题目数量"
                :options="[20, 40, 60].map(n => ({ value: String(n), label: n + ' 题' }))"
                @update:model-value="examForm.count = Number($event)" />
            </div>
            <div>
              <h2 class="m-0 mb-3 text-base font-semibold text-ink">考试时长</h2>
              <LearningSwitch :model-value="String(examForm.duration)" aria-label="考试时长"
                :options="[60, 90, 120].map(n => ({ value: String(n), label: n + ' 分钟' }))"
                @update:model-value="examForm.duration = Number($event)" />
            </div>
          </div>
        </div>
        <div class="u278 flex flex-col justify-between gap-5 rounded-card bg-ui-soft p-5 sm:p-6">
          <div class="flex items-center gap-2 text-sm font-semibold text-ui-soft-ink">
            <UiIcon name="timer" :size="19" />平均每题可用
          </div>
          <div aria-live="polite" aria-atomic="true" class="flex items-baseline gap-2 text-ink">
            <strong :key="pace" class="u278-number text-3xl tabular-nums">{{ pace }}</strong>
            <span class="text-sm">秒</span>
          </div>
          <UiButton class="w-full" :variant="ongoing.length ? 'secondary' : 'primary'" @click="startExam()"
            :loading="loading" :disabled="!categoryId">开始考试</UiButton>
        </div>
      </section>
      <UiButton v-else variant="primary" class="self-start" @click="startExam()" :loading="loading">开始考试</UiButton>

      <section v-if="ongoing.length">
        <h2 class="m-0 mb-2 text-lg font-semibold text-ink">未完成的考试</h2>
        <div v-for="row in ongoing" :key="row.id" class="flex items-center justify-between gap-3 border-b border-line py-4">
          <div class="min-w-0">
            <strong class="break-words text-base text-ink">{{ historyCategoryName(row.category_id) }}</strong>
            <p class="mt-1 text-sm text-ink-2">{{ formatDateTime(row.start_time, '') }} 开始</p>
          </div>
          <UiButton class="shrink-0" :variant="row === ongoing[0] && !paperMode ? 'primary' : 'secondary'" size="small" :disabled="loading" @click="startExam(row.id)">继续考试</UiButton>
        </div>
      </section>
      <section class="mt-3 border-t border-line pt-6">
        <h2 class="m-0 mb-4 text-lg font-semibold text-ink">历史记录</h2>
        <StudyChoices v-model="historyCategory" label="历史记录分类" :items="historyOptions" />
        <p v-if="!history.length" class="py-8 text-center text-sm text-ink-3">暂无考试记录</p>
        <div v-for="row in history" :key="row.id" class="flex items-center gap-4 border-b border-line py-4">
          <strong class="min-w-14 text-xl tabular-nums text-ui-soft-ink">{{ row.score }}<span class="text-xs"> 分</span></strong>
          <div class="min-w-0 flex-1">
            <strong class="break-words text-base text-ink">{{ historyCategoryName(row.category_id) }}</strong>
            <p class="mt-1 text-sm text-ink-2">{{ row.paper_id ? '真题卷 · ' : '' }}{{ formatDateTime(row.created_at, '') }}</p>
          </div>
          <UiButton variant="ghost" class="shrink-0" size="small" @click="viewResult(row.id)">查看成绩</UiButton>
        </div>
        <div v-if="historyTotal > HISTORY_PAGE_SIZE" class="border-t border-line p-3">
          <UiPagination v-model:current-page="historyPage" :total="historyTotal" :page-size="HISTORY_PAGE_SIZE" />
        </div>
      </section>
    </UiPageShell>

    <AnsweringSessionShell
      v-if="inExam && !examFinished"
      :ref="attachExamShell"
      v-model:answers="answers"
      v-model:remaining-time="remainingTime"
      v-model:current-index="currentIdx"
      :questions="questions"
      show-score
      @autosave="saveProgress"
      @submit="handleSubmit"
    />

    <UiPageShell v-if="examFinished" title="考试结果">
      <div class="rounded-card border border-line bg-panel p-4 sm:p-5">
        <div class="my-2 text-center">
          <div class="flex items-baseline justify-center gap-2 font-heading tabular-nums">
            <strong class="text-3xl text-ink">{{ examResult.total_score }}</strong>
            <span class="text-sm text-ink-3">/ {{ examResult.max_score }} 分</span>
          </div>
          <div class="mx-auto mt-4 max-w-sm">
            <div class="flex flex-wrap justify-between gap-2 text-sm text-ink-2">
              <span>答对 {{ examResult.correct_count }} / {{ examResult.total_questions }} 题</span>
              <span>正确率 {{ examResult.accuracy }}%</span>
            </div>
            <div class="mt-2 h-2 overflow-hidden rounded-ctl bg-line" aria-hidden="true">
              <div class="h-full bg-ui-600" :style="{ width: examResult.accuracy + '%' }" />
            </div>
          </div>
        </div>
        <div class="mt-4 flex justify-center">
          <UiButton variant="primary" @click="resetExam">返回</UiButton>
        </div>
      </div>

      <section v-if="examResult.details" class="rounded-card border border-line bg-panel px-4">
        <h2 class="m-0 border-b border-line py-3 font-heading text-base font-semibold text-ink">答题详情</h2>
        <div
          v-for="(d, idx) in examResult.details"
          :key="idx"
          class="border-b border-line py-3 text-sm last:border-b-0"
        >
          <div class="flex items-start justify-between gap-4">
            <strong class="min-w-0 break-words">第{{ Number(idx) + 1 }}题　{{ d.content }}</strong>
            <span class="shrink-0 tabular-nums text-ink-2">{{ d.score }} / {{ d.max_score }} 分</span>
          </div>
          <dl class="my-3 grid gap-3 sm:grid-cols-2">
            <div><dt class="text-xs text-ink-3">你的答案</dt><dd class="m-0 mt-1 whitespace-pre-wrap break-words">{{ d.user_answer || '未作答' }}</dd></div>
            <div><dt class="text-xs text-ink-3">正确答案</dt><dd class="m-0 mt-1 whitespace-pre-wrap break-words text-ui-soft-ink">{{ d.correct_answer }}</dd></div>
          </dl>
          <p v-if="d.ai_comment" class="m-0 mt-1 text-xs text-ink-3">AI 评语：{{ d.ai_comment }}</p>
          <p v-if="d.explanation" class="m-0 mt-1 text-xs text-ink-3">解析：{{ d.explanation }}</p>
        </div>
      </section>
    </UiPageShell>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch, type ComponentPublicInstance } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { mockExamApi, type MockExamHistoryItem, type MockExamHistoryQuery } from '@/api/mockExam'
import { realExamApi } from '@/api/realExam'
import { trainingApi, type TrainingCategoryDTO } from '@/api/training'
import { formatDateTime } from '@/utils/format'
import { useExamSession } from '@/composables/useExamSession'
import { useAsyncPage } from '@/composables/useAsyncPage'
import AnsweringSessionShell from '@/components/student/AnsweringSessionShell.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiIcon from '@/components/ui/UiIcon.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import LearningSwitch from './LearningSwitch.vue'
import StudyChoices from '@/pages/student/StudyChoices.vue'
import UiPagination from '@/components/ui/UiPagination.vue'

const route = useRoute()
const router = useRouter()

// ?paper=<id>：真题卷整卷考试（固定题集 + 卷时长），之后 save/submit/result 走同一 mock-exam 链路
const paperMode = computed(() => !!route.query.paper)
const paperId = computed(() => Number(route.query.paper) || 0)
const paperTitle = computed(() => (route.query.title as string) || '')

const loading = ref(false)
const examFinished = ref(false)
const examForm = ref({ count: 40, duration: 90 })
const pace = computed(() => Math.round(examForm.value.duration * 60 / examForm.value.count))
const categories = ref<TrainingCategoryDTO[]>([])
const historicalCategories = ref<TrainingCategoryDTO[]>([])
const categoryId = ref<number | null>(null)
const historyCategory = ref<NonNullable<MockExamHistoryQuery['category_id']>>('all')
const historyOptions = computed(() => [
  { name: '全部分类', id: 'all' as const },
  ...historicalCategories.value.map(category => ({ name: category.name, id: category.id })),
  { name: '历史未分类', id: 'unclassified' as const }
])
const HISTORY_PAGE_SIZE = 10
const historyPage = ref(1)
const historyTotal = ref(0)
const ongoing = ref<MockExamHistoryItem[]>([])
const mockExamId = ref<number | null>(null)
const examResult = ref<any>({})
const history = ref<MockExamHistoryItem[]>([])
let resumeId: number | undefined

function historyCategoryName(id?: number) {
  return id ? historicalCategories.value.find(category => category.id === id)?.name || '—' : '历史未分类'
}

// 答题会话编排（进入/续时/断点续传/交卷顺序约束收敛进 useExamSession）
const { inExam, currentIdx, remainingTime, questions, answers, shellRef, start, saveProgress, submit, reset } = useExamSession({
  enter: async () => {
    if (resumeId) {
      const res = await mockExamApi.resumeMockExam(resumeId)
      mockExamId.value = res.mock_exam_id
      return res
    }
    if (paperMode.value) {
      const res = await realExamApi.startExam(paperId.value)
      mockExamId.value = res.mock_exam_id
      return { questions: res.questions, remaining_time: res.remaining_time }
    }
    if (!categoryId.value) return null
    const res = await mockExamApi.startMockExam({
      category_id: categoryId.value,
      question_count: examForm.value.count,
      duration_minutes: examForm.value.duration
    })
    mockExamId.value = res.mock_exam_id
    return { questions: res.questions, remaining_time: res.remaining_time }
  },
  save: async (ans, remaining) => {
    if (!mockExamId.value) return
    await mockExamApi.saveProgress(mockExamId.value, {
      answers: ans,
      remaining_time: remaining
    })
  },
  submit: async () => {
    if (!mockExamId.value) return null
    return mockExamApi.submitMockExam(mockExamId.value)
  }
})

function attachExamShell(instance: Element | ComponentPublicInstance | null) {
  shellRef.value = instance as typeof shellRef.value
}

// 历史记录三态收编 useAsyncPage（#439）：loader 纯装配，失败收敛 loadError（不打断考试主流程）
const { run: loadHistory } = useAsyncPage(async () => {
  return mockExamApi.getMockExamHistory({
    page: historyPage.value, page_size: HISTORY_PAGE_SIZE, category_id: historyCategory.value
  })
}, {
  apply: (res) => {
    history.value = res.exams || []
    historyTotal.value = res.total
  }
})

const { run: loadOngoing } = useAsyncPage(() => mockExamApi.getInProgress({ page: 1, page_size: 10 }), {
  apply: (res) => { ongoing.value = res.exams }
})

const { run: loadCategories } = useAsyncPage(async () => Promise.all([
  trainingApi.getCategories(), trainingApi.getHistoricalCategories()
]), {
  apply: ([active, historical]) => {
    categories.value = active.categories
    historicalCategories.value = historical.categories
  }
})

watch(historyCategory, () => { historyPage.value = 1 })
watch([historyCategory, historyPage], () => { void loadHistory() })

onMounted(async () => {
  void loadHistory()
  void loadOngoing()
  void loadCategories()
  if (paperMode.value && !(await startExam())) router.push({ name: 'RealExamPapers' })
})

async function startExam(id?: number) {
  if (loading.value || (!id && !paperMode.value && !categoryId.value)) return false
  resumeId = id
  loading.value = true
  try {
    await start()
    return inExam.value
  } catch (e) {
    /* 空卷兜底由 useExamSession 抛错（#702）：拦截器不认识该本地错误，此处补一句提示 */
    if (e instanceof Error && e.message === '题库暂无可用的题目') {
      const { ElMessage } = await import('element-plus')
      ElMessage.warning('题库暂无可用的题目')
    }
    /* 后端错误已由拦截器提示 */
    return false
  } finally {
    resumeId = undefined
    loading.value = false
  }
}

async function viewResult(id: number) {
  try {
    examResult.value = await mockExamApi.getMockExamResult(id)
    examFinished.value = true
  } catch {
    /* 错误已由拦截器提示 */
  }
}

async function handleSubmit(payload: { is_timeout: boolean; answers: Record<number, unknown>; remaining_time: number }) {
  try {
    const res = await submit(payload)
    examResult.value = res || {}
    examFinished.value = true
  } catch {
    /* 错误已由拦截器提示 */
  }
}

function resetExam() {
  examFinished.value = false
  examResult.value = {}
  mockExamId.value = null
  reset()
  if (paperMode.value) {
    router.push({ name: 'RealExamPapers' })
  } else {
    void loadHistory()
    void loadOngoing()
  }
}
</script>


<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .u278-number { animation: u278-roll .45s cubic-bezier(.3,1.25,.5,1); }
}
@keyframes u278-roll { from { opacity: 0; transform: translateY(.4em); } }
</style>
