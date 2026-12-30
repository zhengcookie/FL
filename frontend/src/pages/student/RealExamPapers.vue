<template>
  <UiPageShell title="真题练习" class="mx-auto max-w-5xl">
    <template #actions><StudentRelatedLinks group="practice" /></template>
    <template #toolbar>
      <StudyChoices v-model="categoryId" label="真题卷分类" :items="categoryOptions" />
      <div class="flex w-full flex-wrap items-center justify-between gap-3">
        <LearningSwitch v-model="scope" aria-label="试卷权限" :options="[{ label: '全部试卷', value: 'all' }, { label: '可练习', value: 'ready' }, { label: '待解锁', value: 'locked' }]" />
        <span v-if="!firstLoading && !loadError" class="text-sm tabular-nums text-ink-2">共 {{ filtered.length }} 套</span>
      </div>
    </template>

    <UiAsyncSection
      :error="loadError"
      :loading="firstLoading"
      :empty="isEmpty"
      :retrying="retrying"
      error-title="真题卷加载失败"
      @retry="handleRetry"
    >
      <template #skeleton>
        <UiSkeleton variant="list" :count="4" />
      </template>
      <template #empty>
        <UiList empty empty-text="暂无真题卷" />
      </template>
      <div v-if="!filtered.length" class="flex flex-col items-center gap-4 py-12">
        <span class="text-base text-ink-2">{{ scope === 'ready' ? '当前分类暂无可练习的试卷' : '当前分类没有待解锁的试卷' }}</span>
        <UiButton variant="secondary" @click="scope = 'all'">查看全部试卷</UiButton>
      </div>
      <div class="space-y-9">
        <section v-for="[year, list] in grouped" :key="year" class="grid items-start gap-x-8 border-t border-line md:grid-cols-[7rem_minmax(0,1fr)]">
          <h2 class="m-0 flex items-baseline gap-3 pt-5 text-xl font-bold tabular-nums text-ui-soft-ink md:flex-col md:gap-2 md:pt-7">
            {{ year }} <span class="text-sm font-normal text-ink-3">{{ list.length }} 套</span>
          </h2>
          <ul class="m-0 list-none divide-y divide-line p-0">
            <li v-for="p in list" :key="p.paper_id" class="flex flex-wrap items-center justify-between gap-5 py-6">
              <div class="min-w-0 flex-1 basis-60">
                <h3 class="m-0 break-words text-lg font-semibold leading-relaxed text-ink">{{ p.title }}</h3>
                <div class="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm tabular-nums text-ink-2">
                  <span v-if="p.source" class="break-words">{{ p.source }}</span>
                  <span class="flex items-center gap-1.5"><UiIcon name="file-text" :size="16" />{{ p.question_count }} 题</span>
                  <span v-if="p.duration_minutes" class="flex items-center gap-1.5"><UiIcon name="clock" :size="16" />{{ p.duration_minutes }} 分钟</span>
                </div>
              </div>
              <div class="grid w-full grid-cols-2 items-center gap-3 sm:w-60">
                <template v-if="p.entitled">
                  <UiButton variant="secondary" @click="startExam(p)">模拟考试</UiButton>
                  <UiButton variant="primary" @click="startPractice(p)">开始练习</UiButton>
                </template>
                <template v-else>
                  <span class="text-center text-sm font-medium tabular-nums text-ink-2">{{ p.price }} 积分</span>
                  <UiButton variant="secondary" :disabled="redeemingId !== null" :loading="redeemingId === p.paper_id" @click="redeem(p)">积分解锁</UiButton>
                </template>
              </div>
            </li>
          </ul>
        </section>
      </div>
    </UiAsyncSection>
  </UiPageShell>
</template>

<script setup lang="ts">
import StudentRelatedLinks from '@/components/student/StudentRelatedLinks.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { realExamApi, type RealExamPaper } from '@/api/realExam'
import { trainingApi, type TrainingCategoryDTO } from '@/api/training'
import { useAsyncPage } from '@/composables/useAsyncPage'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiList from '@/components/ui/UiList.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiIcon from '@/components/ui/UiIcon.vue'
import LearningSwitch from './LearningSwitch.vue'
import { useConfirm } from '@/composables/useConfirm'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import StudyChoices from '@/pages/student/StudyChoices.vue'

const router = useRouter()


const papers = ref<RealExamPaper[]>([])
const redeemingId = ref<number | null>(null)
const categoryId = ref<number | 'all'>('all')
const categories = ref<TrainingCategoryDTO[]>([])
const categoryOptions = computed(() => [
  { name: '全部分类', id: 'all' as const },
  ...categories.value.map(category => ({ name: category.name, id: category.id }))
])

// 三态收编 useAsyncPage（#439）：loader 纯装配，错误收敛 loadError
const {
  firstLoading,
  loadError,
  retrying,
  retry: handleRetry,
  isEmpty,
  run: loadPapers
} = useAsyncPage(
  () => realExamApi.listPapers(categoryId.value),
  {
    itemsRef: papers,
    // 写回槽（ADR-0069 决策 1）：空响应归一成空列表的判据在这里，不再住在 loader 里
    apply: (res) => {
      papers.value = res || []
    }
  }
)

const { run: loadCategories } = useAsyncPage(trainingApi.getCategories, {
  apply: (data) => { categories.value = data.categories }
})

watch(categoryId, () => { void loadPapers() })
onMounted(() => {
  void loadCategories()
  void loadPapers()
})

const scope = ref('all')
const filtered = computed(() => papers.value.filter(p => scope.value === 'all' || p.entitled === (scope.value === 'ready')))
const grouped = computed(() => {
  const map = new Map<string, RealExamPaper[]>()
  for (const p of filtered.value) {
    const key = p.year ? `${p.year}` : '年份未知'
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(p)
  }
  return [...map.entries()].sort((a, b) => (Number(b[0]) || 0) - (Number(a[0]) || 0))
})

function startPractice(p: RealExamPaper) {
  router.push({ name: 'RealExamPractice', params: { paperId: p.paper_id }, query: { title: p.title } })
}

function startExam(p: RealExamPaper) {
  router.push({ name: 'MockExam', query: { paper: p.paper_id, title: p.title } })
}

async function redeem(p: RealExamPaper) {
  try {
    await useConfirm().confirm(`该套真题需 ${p.price} 积分解锁，确认兑换？`, '积分兑换', {
      confirmButtonText: '确认兑换',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  redeemingId.value = p.paper_id
  try {
    await realExamApi.redeemPaper(p.paper_id)
    if (scope.value === 'locked') scope.value = 'ready'
    ElMessage.success('兑换成功，已解锁本卷')
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e)
    ElMessage.error(msg || '兑换失败')
  } finally {
    // 无论成败都重取列表：兑换状态是服务端事实（entitled），不再靠文案猜「其实已解锁」。
    // 旧写法在此判 msg.includes('已兑换') 并弹成功提示——那是 ADR-0024 禁的字符串比对
    // 搬到消费侧，成因是本端点曾把积分族错误一律答成 404（ADR-0062 票9 已改回复用积分域表）。
    await loadPapers()
    redeemingId.value = null
  }
}
</script>
