<!-- Lucian UX/UI Prompt #019 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#019 -->
<template>
  <UiPageShell title="错题本" class="mx-auto max-w-5xl">
    <template #actions><StudentRelatedLinks group="practice" /></template>
    <template #toolbar>
      <StudyChoices v-model="categoryId" label="错题历史分类" :items="categoryOptions" />
      <UiSegmentTabs
        v-model="filterType"
        class="question-types"
        aria-label="题型筛选"
        :options="[{ label: '全部题型', value: '' }, ...questionTypeOptions]"
      />
      <div class="flex w-full flex-wrap items-center gap-x-3 gap-y-2">
        <button type="button" class="u019-chip" :aria-pressed="filterFavorited" @click="filterFavorited = !filterFavorited">
          <i><UiIcon name="check" :size="16" /></i>仅收藏
        </button>
        <button type="button" class="u019-chip" :aria-pressed="filterMultiWrong" @click="filterMultiWrong = !filterMultiWrong">
          <i><UiIcon name="check" :size="16" /></i>多次答错
        </button>
        <UiButton variant="text" size="small" @click="resetFilters">重置筛选</UiButton>
        <button type="button" class="flex min-h-11 cursor-pointer items-center gap-2 border-0 bg-transparent px-0 text-sm text-ink-2 hover:text-ui-soft-ink sm:ml-auto" @click="toggleSort">
          <UiIcon :name="sortOrder === 'desc' ? 'arrow-down' : 'arrow-up'" :size="16" />
          {{ sortOrder === 'desc' ? '最新错误在前' : '最早错误在前' }}
        </button>
      </div>
    </template>

    <UiAsyncSection
      :error="loadError"
      :loading="firstLoading"
      :empty="isEmpty"
      :retrying="retrying"
      error-title="错题加载失败"
      @retry="retryLoad"
    >
      <template #skeleton>
        <UiList>
          <li v-for="i in 4" :key="i" class="border-b border-line px-4 py-3 last:border-b-0">
            <UiSkeleton variant="text" :rows="4" />
          </li>
        </UiList>
      </template>

      <div class="flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-line py-3">
        <UiCheckbox :model-value="isAllSelected" :indeterminate="isIndeterminate" @change="toggleSelectAll">全选本页</UiCheckbox>
        <span v-if="!selectedIds.size" class="text-sm tabular-nums text-ink-2">共 {{ total }} 道</span>
        <UiButton v-else variant="text" size="small" @click="handleBatchRemove">移出所选（{{ selectedIds.size }}）</UiButton>
        <UiButton class="ml-auto" variant="ghost" size="small" @click="handleExport">{{ selectedIds.size ? '导出所选' : '导出错题' }}</UiButton>
      </div>
      <ul class="m-0 list-none divide-y divide-line p-0">
        <li
          v-for="item in wrongList"
          :key="item.id"
          class="flex min-w-0 flex-col gap-4 py-6 sm:py-8"
        >
          <div class="flex flex-wrap items-center gap-2">
            <UiCheckbox :aria-label="'选择错题 ' + item.question_id" :model-value="selectedIds.has(item.question_id)" @change="(val:boolean)=>toggleSelect(item.question_id, val)" />
            <span class="text-sm text-ink-3">{{ item.question?.type ? (typeMap as Record<string, string>)[item.question.type] : '' }}</span>
            <UiTag v-if="item.is_redone" tone="success" size="small">已重做</UiTag>
            <UiIconButton
              :icon="item.favorited ? 'star-filled' : 'star'"
              :label="item.favorited ? '取消收藏' : '收藏'"
              :pressed="!!item.favorited"
              size="sm"
              variant="text"
              :class="item.favorited ? 'text-warn' : ''"
              @click="toggleFavorite(item)"
            />
            <span class="ml-auto flex flex-wrap justify-end gap-x-4 gap-y-1 text-right text-sm tabular-nums text-ink-2">
              <strong class="font-medium text-ink">答错 {{ item.wrong_count }} 次</strong><time :datetime="item.last_wrong_at">最近 {{ formatDateTime(item.last_wrong_at) }}</time>
            </span>
          </div>
          <p class="m-0 whitespace-pre-wrap break-words text-lg font-medium leading-loose text-ink">{{ item.question?.content }}</p>
          <img
            v-if="item.question?.image_url"
            :src="item.question.image_url"
            alt="题目配图"
            class="max-h-[280px] w-fit max-w-full rounded-ctl border border-line object-contain"
          />

          <div v-if="redoItem?.id === item.id" class="border-t border-line pt-3">
            <template v-if="submitted && lastResult">
              <AnswerResultCard
                :correct-answer="lastResult.correct_answer || ''"
                :user-answer="lastResult.user_answer"
                :is-correct="lastResult.is_correct"
                :duration-seconds="lastDuration"
                :accuracy-rate="lastResult.accuracy_rate"
                :common-wrong="lastResult.common_wrong"
                :question-type="redoItem.question?.type"
              />
              <AIExplanationCard :ai-explanation="lastResult.ai_explanation" :fallback-explanation="lastResult.explanation" />
              <KnowledgeCard :tags="knowledgeTags" />
              <CommentCard :question-id="redoItem.question_id" />
              <NoteCard :question-id="redoItem.question_id" />
              <div class="mt-2 flex gap-2">
                <UiButton variant="primary" size="small" @click="closeRedo">完成</UiButton>
              </div>
            </template>
            <template v-else>
              <div class="mb-2 flex items-center gap-2">
                <span class="text-sm text-ink-3">{{ redoItem.question?.type ? (typeMap as Record<string, string>)[redoItem.question.type] : '' }}</span>
                <UiActionChip icon="fav" :label="favorited ? '已收藏' : '收藏'" tone="fav" :active="favorited" compact @click="toggleRedoFavorite" />
              </div>
              <QuestionOptionPicker
                v-if="redoItem.question?.type !== 'short_answer'"
                compact
                :options="currentOptions"
                :selected-keys="selectedOptionKeys"
                :multi-choice="redoItem.question?.type === 'multi_choice'"
                :disabled="submitted"
                @select="selectRedoOption"
              />
              <UiInput v-else v-model="textAnswer" type="textarea" :rows="3" placeholder="请输入答案" :disabled="submitted" />
              <div class="mt-2 flex gap-2">
                <UiButton variant="primary" size="small" :disabled="!canSubmit" @click="submitRedo">提交</UiButton>
                <UiButton size="small" @click="closeRedo">取消</UiButton>
              </div>
            </template>
          </div>

          <template v-else>
            <div v-if="answerOpenId === item.question_id" class="break-words rounded-card bg-canvas p-5 text-base leading-loose">
              <div class="text-ink-3">
                我上次选的答案：<span class="font-medium text-ink">{{ item.last_user_answer || '（无作答记录）' }}</span>
              </div>
              <div class="mt-1 text-ink-3">
                正确答案：<span class="font-medium text-ok-strong">{{ item.question?.answer || '—' }}</span>
              </div>
              <div class="mt-3 whitespace-pre-wrap text-ink-2">解析：{{ item.question?.explanation || '暂无解析' }}</div>
            </div>
            <div class="flex flex-wrap items-center gap-3">
              <UiButton variant="primary" size="small" @click="startRedo(item)">重做</UiButton>
              <UiButton variant="ghost" size="small" :aria-expanded="answerOpenId === item.question_id" @click="toggleAnswer(item.question_id)">
                {{ answerOpenId === item.question_id ? '收起答案' : '查看答案与解析' }}
              </UiButton>
              <UiButton class="ml-auto" variant="text" size="small" @click="removeWrong(item.question_id)">移出</UiButton>
            </div>
          </template>
        </li>
      </ul>

      <template #empty>
        <UiList empty :empty-text="categoryId !== 'all' || filterType || filterFavorited || filterMultiWrong ? '没有符合筛选条件的错题' : '暂无错题'" />
      </template>
    </UiAsyncSection>

    <div v-if="total > pageSize" class="flex justify-center">
      <UiPagination
        v-model:current-page="page"
        :page-size="pageSize"
        :total="total"
        :show-total="false"
        @current-change="handlePageChange"
      />
    </div>
  </UiPageShell>
</template>

<script setup lang="ts">
import StudentRelatedLinks from '@/components/student/StudentRelatedLinks.vue'
import { ref, watch, onMounted, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { wrongQuestionApi, type WrongQuestionItem, type WrongQuestionCategory } from '@/api/wrongQuestion'
import { trainingApi, type TrainingCategoryDTO } from '@/api/training'
import { typeMap, questionTypeOptions } from '@/constants/question'
import { downloadBlob } from '@/composables/useReportDownload'
import { formatDateTime } from '@/utils/format'
import type { Question } from '@/types/question'
import { usePracticeSession } from '@/composables/usePracticeSession'
import { useQuestionPeripherals, questionPeripheralAdapters } from '@/composables/useQuestionPeripherals'
import { useFavoriteList } from '@/composables/useFavorite'
import QuestionOptionPicker from '@/components/student/QuestionOptionPicker.vue'
import AnswerResultCard from '@/components/practice/AnswerResultCard.vue'
import AIExplanationCard from '@/components/practice/AIExplanationCard.vue'
import KnowledgeCard from '@/components/practice/KnowledgeCard.vue'
import CommentCard from '@/components/practice/CommentCard.vue'
import NoteCard from '@/components/practice/NoteCard.vue'
import { useAsyncPage } from '@/composables/useAsyncPage'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiActionChip from '@/components/ui/UiActionChip.vue'
import UiIcon from '@/components/ui/UiIcon.vue'
import UiIconButton from '@/components/ui/UiIconButton.vue'
import UiList from '@/components/ui/UiList.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import UiPagination from '@/components/ui/UiPagination.vue'
import { useConfirm } from '@/composables/useConfirm'
import UiTag from '@/components/ui/UiTag.vue'
import UiCheckbox from '@/components/ui/UiCheckbox.vue'
import UiInput from '@/components/ui/UiInput.vue'
import UiSegmentTabs from '@/components/ui/UiSegmentTabs.vue'
import StudyChoices from '@/pages/student/StudyChoices.vue'



const wrongList = ref<WrongQuestionItem[]>([])
const categoryId = ref<WrongQuestionCategory>('all')
const categories = ref<TrainingCategoryDTO[]>([])
const categoryOptions = computed(() => [
  { name: '全部分类', id: 'all' as const },
  ...categories.value.map(category => ({ name: category.name, id: category.id })),
  { name: '历史未分类', id: 'unclassified' as const }
])

// 三态 + 分页三件套收编（#388）
const {
  firstLoading,
  loadError,
  retrying,
  retry: retryLoad,
  isEmpty,
  page,
  pageSize,
  total,
  run: loadData,
  handlePageChange
} = useAsyncPage(async () => {
  const res = await wrongQuestionApi.getWrongQuestions({
    page: page.value,
    page_size: pageSize.value,
    category_id: categoryId.value,
    type: filterType.value || undefined,
    sort: sortOrder.value,
    favorited: filterFavorited.value || undefined,
    min_wrong_count: filterMultiWrong.value ? 2 : undefined
  })
  return res
}, {
  itemsRef: wrongList,
  // 写回槽（ADR-0069 决策 1）：列表、总数与「清理不在当前页的选择」是同一批事实，
  // 整块一起在代数校验之后执行（顺序与原 loader 一致：先写列表再按它清选择）
  apply: (res) => {
    wrongList.value = res?.items || []
    total.value = res?.total || 0
    // 清理不在当前页的选择
    const ids = new Set(wrongList.value.map(i => i.question_id))
    const n = new Set<number>()
    selectedIds.value.forEach(id => { if (ids.has(id)) n.add(id) })
    selectedIds.value = n
  }
})

const filterType = ref('')
const sortOrder = ref<'desc' | 'asc'>('desc')
const filterFavorited = ref(false)
const filterMultiWrong = ref(false)
const selectedIds = ref<Set<number>>(new Set())

// 折叠态「答案与解析」的展开位（#1077）：同一时间只开一道；该卡进入重做态时本区不渲染
const answerOpenId = ref<number | null>(null)

function toggleAnswer(questionId: number) {
  answerOpenId.value = answerOpenId.value === questionId ? null : questionId
}

// ===== 错题重做 = 答题会话的单题变体（#617）=====
// 无推进节奏、单题即时提交：提交管线/判分装配与练习同源（usePracticeSession），
// 收藏/知识点/计时外围三件经 questionPeripheralAdapters 工厂接入（与练习页同一绑定点），
// 内联重做状态机（redoAnswer/redoResults/wrongKnowledge 等）删除。
const redoItem = ref<WrongQuestionItem | null>(null)

const session = usePracticeSession({
  // 单题变体 start：把当前重做项包装成单题会话（无断点进度）
  start: async (mode) => {
    const item = redoItem.value
    if (mode !== 'single' || !item?.question) return null
    return {
      // 生成物 QuestionDTO 自带 id（题库主键），单题会话的 id 用 question_id（与练习会话同口径）
      questions: [{ ...item.question, id: item.question_id } as Question],
      startIndex: 0,
      answersState: null
    }
  },
  // 单题提交走错题重做接口（判分口径由后端统一落 question_practice_record）；
  // 失败向上抛出 → 会话保持作答态（错误已由拦截器提示）
  submit: async (payload) => {
    const answer = Array.isArray(payload.user_answer) ? payload.user_answer.join(', ') : String(payload.user_answer ?? '')
    const res = await wrongQuestionApi.redoWrongQuestion(payload.question_id, answer, categoryId.value)
    return {
      ...res,
      is_correct: res?.is_correct ?? null,
      correct_answer: res?.correct_answer ?? '',
      explanation: res?.explanation ?? '',
      question_id: payload.question_id,
      // 结果卡按数组渲染多选（「、」分隔），与 master 一致；接口提交用逗号串
      user_answer: Array.isArray(payload.user_answer) ? payload.user_answer : answer
    }
  },
  // 单题变体无断点进度，不落进度
  saveProgress: async () => {}
})

const {
  currentOptions,
  selectedOptionKeys,
  toggleOption,
  textAnswer,
  submitted,
  lastResult,
  canSubmit,
  start,
  submitAnswer,
  backToEntry
} = session

// 外围三件与练习同源：收藏（进题查态）、知识点（出结果查）、计时（提交前取用时）
// （toggleFavorite 重命名为 togglePanelFavorite，列表级 toggleFavorite 已占用该名）
const { favorited, toggleFavorite: togglePanelFavorite, knowledgeTags, lastDuration, recordDuration } = useQuestionPeripherals(
  session,
  questionPeripheralAdapters({ knowledgeTrigger: 'result' })
)

async function startRedo(item: WrongQuestionItem) {
  if (!item.question) return
  redoItem.value = item
  const ok = await start('single')
  if (!ok) redoItem.value = null
}

function closeRedo() {
  redoItem.value = null
  backToEntry()
}

function selectRedoOption(key: string | number) {
  const item = redoItem.value
  if (!item) return
  toggleOption(item.question_id, key, item.question?.type === 'multi_choice')
}

// 重做面板收藏与列表星标同态（同一 question_id 的收藏状态）
async function toggleRedoFavorite() {
  const r = await togglePanelFavorite()
  const item = redoItem.value
  if (r !== null && item) item.favorited = r === 'added'
}

async function submitRedo() {
  recordDuration()
  await submitAnswer()
  const r = lastResult.value
  if (!r) return // 提交失败：错误已由拦截器提示，留在作答态
  if (r.is_correct === true) {
    // 更新列表中的标记
    const item = redoItem.value
    if (item) {
      const idx = wrongList.value.findIndex(w => w.id === item.id)
      if (idx >= 0) wrongList.value[idx].is_redone = true
    }
  }
}

const isAllSelected = computed(()=> wrongList.value.length>0 && wrongList.value.every(i=> selectedIds.value.has(i.question_id)))
const isIndeterminate = computed(()=> {
  const sel = selectedIds.value.size
  return sel>0 && sel < wrongList.value.length
})

function toggleSelect(qid:number, val:boolean){
  const n = new Set(selectedIds.value)
  if(val) n.add(qid); else n.delete(qid)
  selectedIds.value = n
}
function toggleSelectAll(val: boolean){
  if(val){
    selectedIds.value = new Set(wrongList.value.map(i=>i.question_id))
  } else {
    selectedIds.value = new Set()
  }
}

const { run: loadCategories } = useAsyncPage(trainingApi.getHistoricalCategories, {
  apply: (data) => { categories.value = data.categories }
})
onMounted(() => {
  void loadCategories()
  void loadData()
})
watch([categoryId, filterType, sortOrder, filterFavorited, filterMultiWrong], () => { page.value = 1; void loadData() })

function toggleSort() {
  sortOrder.value = sortOrder.value === 'desc' ? 'asc' : 'desc'
}

function resetFilters() {
  categoryId.value = 'all'
  filterType.value = ''
  sortOrder.value = 'desc'
  filterFavorited.value = false
  filterMultiWrong.value = false
}

// 行内收藏：态由列表行携带（服务端随错题下发 favorited / favorite_id，ADR-0059 口径），
// 本模块不查询；切换后把新态回填行。「只看收藏」筛选下取消收藏需重载列表（否则被取消的那条
// 赖在列表里）——该判据在 useFavoriteList 内，页面只声明筛选事实与重载动作（ADR-0060 决策 3）。
const rowFavorite = useFavoriteList('question', {
  favoritedOnly: () => filterFavorited.value,
  reload: loadData
})

async function toggleFavorite(item: WrongQuestionItem) {
  const next = await rowFavorite.toggle({
    targetId: item.question_id,
    favorited: item.favorited,
    favorite_id: item.favorite_id
  })
  if (next) {
    item.favorited = next.favorited
    item.favorite_id = next.favorite_id
  }
}

async function removeWrong(questionId: number) {
  try {
    await useConfirm().confirm('确定移出此错题？', '提示', { type: 'warning' })
    await wrongQuestionApi.removeWrongQuestion(questionId)
    ElMessage.success('已移出')
    selectedIds.value.delete(questionId)
    await loadData()
  } catch (e) {}
}

async function handleBatchRemove(){
  if(selectedIds.value.size===0){ ElMessage.warning('请选择要移出的题目'); return }
  try{
    await useConfirm().confirm(`确定移出选中的 ${selectedIds.value.size} 道错题？`, '提示', { type: 'warning' })
    await wrongQuestionApi.batchRemoveWrongQuestions(Array.from(selectedIds.value))
    ElMessage.success('已批量移出')
    selectedIds.value = new Set()
    await loadData()
  } catch {}
}

async function handleExport(){
  if(wrongList.value.length===0){ ElMessage.warning('暂无错题可导出'); return }
  if(selectedIds.value.size>0){
    const toExport = wrongList.value.filter(i=> selectedIds.value.has(i.question_id))
    if(toExport.length===0){ ElMessage.warning('请选择要导出的题目'); return }
    const lines: string[] = []
    lines.push('='.repeat(50))
    lines.push('错题本导出')
    lines.push(`导出时间: ${new Date().toLocaleString()}`)
    lines.push(`错题总数: ${toExport.length}`)
    lines.push('='.repeat(50))
    toExport.forEach((item, idx)=>{
      lines.push('')
      lines.push(`【第${idx+1}题】`)
      lines.push('-'.repeat(40))
      const q = item.question
      lines.push(`题型: ${(typeMap as any)[q?.type||''] || q?.type || ''}`)
      lines.push(`题目: ${q?.content||''}`)
      // options 在注解层是 any（生成物渲染 unknown，ADR-0048 片一已知限制）：
      // 导出为纯文本时按「选项键 → 选项文案」收窄，与题型/内容同源。
      const opts = q?.options as Record<string, string> | null | undefined
      if (opts) {
        lines.push('选项:')
        Object.keys(opts).sort().forEach(k=> lines.push(`  ${k}. ${opts[k]}`))
      }
      lines.push(`错误次数: ${item.wrong_count||0}`)
      lines.push('-'.repeat(40))
    })
    lines.push('')
    lines.push(`共 ${toExport.length} 道错题`)
    lines.push('='.repeat(50))
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'wrong_questions.txt'
    a.click()
    URL.revokeObjectURL(url)
    return
  }
  try {
    const blob = await wrongQuestionApi.exportWrongQuestions(categoryId.value)
    downloadBlob(blob as any, 'wrong_questions.txt')
  } catch {
    /* 错误已由拦截器提示 */
  }
}
</script>

<style scoped>
@media (max-width: 40rem) {
  .question-types :deep(button) { padding-inline: .5rem; min-height: 36px; }
}
.u019-chip {
  display: inline-flex;
  align-items: center;
  height: 42px;
  padding: 0 16px;
  border: 0;
  border-radius: var(--radius-full);
  cursor: pointer;
  background: var(--color-bg-page);
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
  font-weight: 600;
}
.u019-chip:hover { background: var(--color-primary-soft); color: var(--color-primary-soft-ink); }
.u019-chip[aria-pressed="true"] { background: var(--color-text-primary); color: var(--color-bg-card); padding-left: 12px; }
.u019-chip i { display: grid; place-items: center; width: 0; height: 18px; overflow: hidden; opacity: 0; }
.u019-chip[aria-pressed="true"] i { width: 18px; margin-right: 6px; opacity: 1; }
@media (prefers-reduced-motion: no-preference) {
  .u019-chip:active { transform: scale(.94); }
  .u019-chip i { transition: width .45s cubic-bezier(.34,1.45,.64,1), margin .45s cubic-bezier(.34,1.45,.64,1), opacity .25s cubic-bezier(.2,.8,.2,1); }
}
</style>
