<!-- Lucian UX/UI Prompt #002 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#002 -->
<template>
  <div class="flex flex-col gap-6 sm:gap-8">
    <UiAsyncSection
      :error="pageError"
      :loading="pageLoading"
      :retrying="retrying"
      error-title="页面加载失败"
      @retry="handleRetry"
    >
      <template #skeleton>
        <LearningSkeleton variant="home" label="正在加载学习首页" />
      </template>

      <section class="relative isolate grid min-h-56 items-center overflow-hidden rounded-card bg-ui-soft px-5 py-6 sm:grid-cols-[3fr_2fr] sm:px-9 lg:px-12 lg:py-9">
        <div class="min-w-0">
          <h1 class="m-0 break-words text-2xl font-bold leading-snug text-ink lg:text-3xl">{{ continueLearning?.course_name || '叉车维修课程' }}</h1>
          <p v-if="continueLearning?.last_chapter_title" class="mt-2 text-sm text-ink-2 sm:text-base">{{ continueDescription }}</p>
          <div v-if="continueLearning?.progress != null" class="mt-5 flex max-w-sm max-sm:mr-24 items-center gap-3 text-sm tabular-nums text-ui-soft-ink">
            <div class="h-1.5 flex-1 overflow-hidden rounded-ctl bg-panel">
              <div class="h-full bg-ui-600" :style="{ width: Math.min(100, Math.max(0, continueLearning.progress)) + '%' }" />
            </div>
            已学 {{ Math.round(continueLearning.progress) }}%
          </div>
          <RouterLink
            :to="continueLearning ? continueLearningPath : href('CourseList')"
            class="u002-btn mt-7 inline-flex items-center gap-4 rounded-ctl bg-ui-600 py-2 pr-2 pl-5 text-sm font-semibold text-white no-underline"
            @pointermove="followPointer" @pointerleave="resetPointer" @pointercancel="resetPointer" @blur="resetPointer"
          >
            <span class="u002-fill" aria-hidden="true" />
            <span class="u002-txt">{{ continueLearning ? '继续学习' : '开始学习' }}</span>
            <span class="u002-orb" aria-hidden="true">
              <UiIcon name="arrow-right" :size="18" />
              <UiIcon name="arrow-right" :size="18" />
            </span>
          </RouterLink>
        </div>
        <CourseCover v-if="continueLearning?.cover" :src="continueLearning.cover" :title="continueLearning.course_name"
          class="hidden aspect-video max-h-60 w-full sm:block" />
        <img v-else src="@/assets/student-forklift.webp" width="900" height="600" alt=""
          class="pointer-events-none absolute right-3 bottom-3 -z-10 h-auto w-24 object-contain sm:static sm:mx-auto sm:w-full sm:max-w-none sm:max-h-52 lg:max-h-60" />
      </section>

      <nav v-if="shortcuts.length" aria-label="学习快捷入口" class="grid grid-cols-2 gap-y-4 sm:flex sm:justify-center sm:gap-x-12">
        <RouterLink v-for="item in shortcuts" :key="item.routeName" :to="href(item.routeName)"
          class="group flex items-center justify-center gap-2 text-sm font-semibold text-ink no-underline hover:text-ui-soft-ink">
          <span class="grid shrink-0 place-items-center text-ui-soft-ink">
            <UiIcon :name="item.icon" :size="19" />
          </span>
          {{ item.label }}
        </RouterLink>
      </nav>

      <section v-if="activeCourses.length" aria-label="进行中的课程">
        <div class="mb-4 flex items-center justify-between">
          <h2 class="m-0 text-xl font-semibold text-ink">我的课程</h2>
          <UiButton tag="RouterLink" :to="href('CourseList')" variant="ghost" size="small">全部课程</UiButton>
        </div>
        <div class="dashboard-list grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          <RouterLink v-for="course in activeCourses" :key="course.course_id"
            :to="course.last_chapter_id ? href('ChapterView', { courseId: course.course_id, chapterId: course.last_chapter_id }) : href('PublicCourseDetail', { courseId: course.course_id })"
            class="flex min-w-0 text-ink no-underline">
            <CourseTile compact :title="course.course_name || '未命名课程'" :cover="course.cover"
              :progress="course.progress" :subtitle="course.last_chapter_title" action="继续学习" />
          </RouterLink>
        </div>
      </section>

      <section v-if="links.some(link => link.routeName === 'CourseList')" aria-label="按系统找课">
        <h2 class="m-0 mb-4 text-xl font-semibold text-ink">按系统找课</h2>
        <div class="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:gap-6">
          <RouterLink v-for="system in systems" :key="system.query"
            :to="{ ...href('CourseList'), query: { q: system.query } }"
            class="text-ink no-underline hover:text-ui-soft-ink" :class="{ 'flex items-center gap-3': activeCourses.length }">
            <img :src="system.image" alt="" loading="lazy" class="rounded-card object-cover" :class="activeCourses.length ? 'size-12 sm:size-16' : 'aspect-[2/1] w-full'" />
            <span class="flex flex-1 items-center justify-between text-sm sm:text-base font-semibold" :class="{ 'mt-3': !activeCourses.length }">
              {{ system.label }} <UiIcon name="arrow-right" :size="18" class="hidden sm:block" />
            </span>
          </RouterLink>
        </div>
      </section>

      <div class="grid grid-cols-1 gap-8 border-t border-line pt-8 lg:grid-cols-2 lg:gap-12">
        <section class="min-w-0">
          <h2 class="m-0 mb-4 text-xl font-semibold text-ink">最近学习</h2>
          <DashboardList :items="recentLearning" empty-text="暂无学习记录" />
        </section>
        <section class="min-w-0">
          <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 class="m-0 text-xl font-semibold text-ink">学习趋势</h2>
            <LearningSwitch :model-value="currentTab" :options="timeTabOptions" aria-label="学习统计时间范围" @update:model-value="currentTab = $event" />
          </div>
          <UiStatStrip :columns="4" label="学习统计" :items="[
            { key: 'minutes', label: '学习时长', value: statsLoading ? '—' : overviewStats.minutes, suffix: '分钟' },
            { key: 'days', label: '活跃天数', value: statsLoading ? '—' : overviewStats.activeDays, suffix: '天' },
            { key: 'average', label: '日均学习', value: statsLoading ? '—' : overviewStats.perDay, suffix: '分钟/天' },
            { key: 'courses', label: '进行中课程', value: activeCourseCount, suffix: '门' }
          ]" />
          <UiSkeleton v-if="statsLoading" variant="chart" />
          <UiEmptyState v-else-if="statsEmpty" description="暂无学习记录" size="sm" />
          <div
            v-show="!statsLoading && !statsEmpty"
            :ref="setChartRef"
            class="h-[200px] w-full"
            role="img"
            aria-label="学习趋势图"
          ></div>
        </section>
      </div>
    </UiAsyncSection>
  </div>
</template>

<script setup lang="ts">
import CourseTile from './CourseTile.vue'
import LearningSkeleton from './LearningSkeleton.vue'
import CourseCover from './CourseCover.vue'
import { systems } from './workshop'
import { useStudentNavigation } from '@/components/student/useStudentNavigation'
import UiIcon from '@/components/ui/UiIcon.vue'
import { ref, computed, onMounted } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { href } from '@/config/pages'
import DashboardList from '@/components/dashboard/DashboardList.vue'
import type { DashboardListItem } from '@/components/dashboard/DashboardList.vue'
import UiEmptyState from '@/components/ui/UiEmptyState.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiStatStrip from '@/components/ui/UiStatStrip.vue'
import LearningSwitch from './LearningSwitch.vue'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import { useRoleDashboard } from '@/composables/useRoleDashboard'
import { useAsyncPage } from '@/composables/useAsyncPage'
import { studentApi, type StudyRecordItem, type StudentCourseItem } from '@/api/student'


// 首屏三态收编（#388，详情聚合页无分页）：pageLoading 初始为 true 的语义由
// 首次 onMounted 装载即触发保持（骨架在首个 tick 内不被穿透）
// 进行中的课程（列表展示前 5 条，KPI 使用完整计数）
function followPointer(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const link = event.currentTarget as HTMLElement
  const rect = link.getBoundingClientRect()
  const dx = event.clientX - rect.left - rect.width / 2
  const dy = event.clientY - rect.top - rect.height / 2
  const factor = Math.max(0, 1 - Math.hypot(dx, dy) / 240)
  link.style.setProperty('--dx', dx * factor + 'px')
  link.style.setProperty('--dy', dy * factor + 'px')
}

function resetPointer(event: Event) {
  const link = event.currentTarget as HTMLElement
  link.style.removeProperty('--dx')
  link.style.removeProperty('--dy')
}

const { links } = useStudentNavigation()
const shortcuts = computed(() => ([
  { routeName: 'QuestionBank', icon: 'square-pen' },
  { routeName: 'RealExamPapers', icon: 'clipboard-list' },
  { routeName: 'MockExam', icon: 'list-checks' },
  { routeName: 'WrongQuestions', icon: 'notebook' }
] as const).flatMap(item => {
  const link = links.value.find(link => link.routeName === item.routeName)
  return link ? [{ ...item, label: link.label }] : []
}))

const activeCourses = ref<StudentCourseItem[]>([])
const activeCourseCount = ref(0)

// 继续学习（最后学习时间最新的课程，ADR-0017）
// 若无 last_chapter_id（仅报名未学或历史数据缺失），回退至课程详情页以便开始学习
const continueLearning = ref<StudentCourseItem | null>(null)
const continueLearningPath = computed<RouteLocationRaw>(() => {
  const cl = continueLearning.value
  if (!cl) return href('CourseList')
  if (cl.last_chapter_id) return href('ChapterView', { courseId: cl.course_id, chapterId: cl.last_chapter_id })
  return href('PublicCourseDetail', { courseId: cl.course_id })
})

const continueDescription = computed(() => {
  const cl = continueLearning.value
  if (!cl) return ''
  return `上次学到：${cl.last_chapter_title || cl.course_name}`
})

// 最近学习
const recentLearning = ref<DashboardListItem[]>([])

// 学习统计 section（骨架/加载/空态/tab 切换/图表组装收敛在 useRoleDashboard）
// #1355：本页面只用它的「取数出口 + 写回出口」两条，写回时机由下面的 apply 槽统一给。
const {
  chartRef,
  timeTabs,
  currentTab,
  stats,
  statsLoading,
  statsEmpty,
  fetchStats,
  applyStats
} = useRoleDashboard({
  statsFetcher: async (days) => {
    const res = await studentApi.getStudyStats({ days })
    if (!res) return null
    // RoleDashboardStats 与 StudyStats 共享 days/labels/data/active_days，仅需归一化 total
    return { ...res, total: res.total_minutes }
  },
  seriesType: 'line',
  unit: '分钟',
  yAxisName: '分钟',
  summaryText: (s) => `共 ${s.total} 分钟 · 活跃 ${s.active_days} 天`,
  timeTabs: [
    { label: '近7天', value: '7d', days: 7 },
    { label: '近30天', value: '30d', days: 30 }
  ]
})

/** 模板 ref 以函数形式绑定，确保（script setup 下）ref 实例与 useRoleDashboard 共享 */
function setChartRef(el: unknown) {
  chartRef.value = el instanceof HTMLElement ? el : null
}

// #511：LearningSwitch 只消费 {label,value}，剥离 timeTabs 的 days 字段
const timeTabOptions = computed(() => timeTabs.map((t) => ({ label: t.label, value: t.value })))

/** 顶部概览三指标：时长 / 活跃天数 / 日均。跟随 statsLoading 一起进骨架 */
const overviewStats = computed(() => {
  const s = stats.value
  if (!s) return { minutes: 0, activeDays: 0, perDay: 0 }
  const activeDays = s.active_days || 0
  return {
    minutes: s.total || 0,
    activeDays,
    perDay: activeDays > 0 ? Math.round((s.total || 0) / activeDays) : 0
  }
})

/** 进行中的课程与「继续学习」入口：同一次 getStudentCourses 响应的两个面（#1355：只回传、不写回）。 */
interface CoursesBundle {
  continueLearning: StudentCourseItem | null
  activeCourses: StudentCourseItem[]
  activeCourseCount: number
}

async function fetchCourses(): Promise<CoursesBundle> {
  try {
    // 我的课程（ADR-0017）：含最后学习位置，点击直达最后学习章节
    const res = await studentApi.getStudentCourses()
    const active = (res?.courses ?? []).filter((c) => {
      const p = c.progress ?? 0
      return p > 0 && p < 100
    })
    const activeCourses = active.slice(0, 5)
    return { continueLearning: res?.continue_learning || null, activeCourses, activeCourseCount: active.length }
  } catch (error) {
    console.error('加载课程失败:', error)
    // 向上抛，交给 useAsyncPage 决定渲染错误态（拦截器已 toast，这里不重复提示）
    throw error
  }
}

async function fetchRecentLearning(): Promise<DashboardListItem[]> {
  try {
    // 多拉一些记录再按课程去重：study_record 是逐章节/逐次学习的行，
    // 同一门课会占多条记录，直接取前 5 条会导致“最近学习”卡片出现重复课程。
    const res = await studentApi.getRecords({ page: 1, page_size: 50 })
    // 记录已按 study_date 倒序，第一次遇到的 course_id 即该课程最新学习记录
    const seenCourses = new Set<number>()
    const recentCourses: StudyRecordItem[] = []
    for (const r of res?.records ?? []) {
      if (!r.course_id || seenCourses.has(r.course_id)) continue
      seenCourses.add(r.course_id)
      recentCourses.push(r)
      if (recentCourses.length >= 5) break
    }
    return recentCourses.map((r) => ({
      key: r.record_id,
      title: r.course_name || '未知课程',
      subtitle: [r.chapter_title, r.study_date ? r.study_date.slice(0, 10) : ''].filter(Boolean).join(' · ') || `${r.study_duration || 0} 分钟`,
      icon: 'clock',
      value: r.study_duration ? `${r.study_duration}分钟` : '',
      to: r.chapter_id
        ? href('ChapterView', { courseId: r.course_id, chapterId: r.chapter_id })
        : href('PublicCourseDetail', { courseId: r.course_id })
    }))
  } catch (error) {
    console.error('加载最近学习失败:', error)
    throw error
  }
}

// #1355（ADR-0069 决策 1 的收尾）：三路装载都**只取数并回传**，页面 ref 的写回全在 `apply` 槽里，
// 而 `apply` 由 composable 在「批次代数校验通过」之后才调用 ⇒ 首屏在飞时切证件/点重试，
// 上一轮的三份读数不会盖掉新一轮（旧形状里写回住在 helper 体内，R4 扫不到、只能登记 R4c 例外）。
// 统计那一路仍用 `useRoleDashboard` 的出口：它带着 #506 的图表重绘时机，不在本处复刻。
const {
  loading: pageLoading,
  loadError: pageError,
  retrying,
  retry: handleRetry,
  run: loadAll
} = useAsyncPage(
  async () => {
    // 三路并行：课程 / 最近学习 / 统计
    // #506：统计图渲染由 useRoleDashboard 自治（容器挂载即绘），此处不再手动编排
    const [courses, recent, statsRes] = await Promise.all([
      fetchCourses(),
      fetchRecentLearning(),
      fetchStats()
    ])
    return { courses, recent, statsRes }
  },
  {
    apply: ({ courses, recent, statsRes }) => {
      continueLearning.value = courses.continueLearning
      activeCourses.value = courses.activeCourses
      activeCourseCount.value = courses.activeCourseCount
      recentLearning.value = recent
      // 写回与重绘时机归 useRoleDashboard（fire-and-forget：装载的 await 不该等 canvas 绘完）
      void applyStats(statsRes)
    }
  }
)

onMounted(loadAll)
</script>

<style scoped>
.u002-btn {
  --spring: cubic-bezier(.34,1.45,.64,1);
  --ease: cubic-bezier(.2,.8,.2,1);
  position: relative;
  isolation: isolate;
  overflow: hidden;
  translate: calc(var(--dx, 0px) * .12) calc(var(--dy, 0px) * .22);
  transition: translate .9s var(--spring), transform .6s var(--spring);
}
.u002-btn:active { transform: scale(.96); }
.u002-fill {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--color-primary-700);
  clip-path: circle(16px at calc(100% - 24px) 50%);
  transition: clip-path .8s var(--ease);
}
.u002-btn:is(:hover, :focus-visible) .u002-fill { clip-path: circle(160% at calc(100% - 24px) 50%); }
.u002-txt {
  translate: calc(var(--dx, 0px) * .05) calc(var(--dy, 0px) * .08);
  transition: translate .7s var(--spring);
}
.u002-orb {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  overflow: hidden;
  translate: calc(var(--dx, 0px) * .1) calc(var(--dy, 0px) * .14);
  transition: translate .7s var(--spring);
}
.u002-orb > * { grid-area: 1 / 1; }
.u002-orb > :last-child { transform: translateX(-46px); }
@media (prefers-reduced-motion: no-preference) {
  .u002-btn:is(:hover, :focus-visible) .u002-orb > :first-child { animation: u002-out .55s var(--ease) forwards; }
  .u002-btn:is(:hover, :focus-visible) .u002-orb > :last-child { animation: u002-in .6s var(--spring) .28s forwards; }
}
@keyframes u002-out { to { transform: translateX(46px); } }
@keyframes u002-in { to { transform: none; } }
@media (prefers-reduced-motion: reduce) {
  .u002-btn, .u002-btn > * { transition: none; }
}
</style>
