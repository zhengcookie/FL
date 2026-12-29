<template>
  <div class="flex flex-col gap-6">
    <UiAsyncSection
      :error="pageError"
      :loading="pageLoading"
      :retrying="retrying"
      error-title="页面加载失败"
      error-description="网络或服务端异常，可重试"
      @retry="handleRetry"
    >
      <!-- 首屏骨架：指标行 + 主分栏 + 最近学习 -->
      <template #skeleton>
        <div class="h-8 w-40 rounded-ctl bg-canvas" />
        <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div v-for="n in 4" :key="n" class="h-28 rounded-card border border-line bg-panel" />
        </div>
        <div class="grid gap-4 lg:grid-cols-7">
          <div class="h-[320px] rounded-card border border-line bg-panel lg:col-span-4" />
          <div class="h-[320px] rounded-card border border-line bg-panel lg:col-span-3" />
        </div>
        <div class="h-[220px] rounded-card border border-line bg-panel" />
      </template>

      <UiPageHeader title="学习概览" class="mb-0!">
        <template #actions>
          <router-link
            v-if="continueLearning"
            :to="continueLearningPath"
            class="inline-flex items-center gap-1 rounded-ctl bg-ui-600 px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-ui-700"
          >
            继续学习
            <UiIcon name="arrow-right" />
          </router-link>
          <router-link
            v-else
            :to="href('CourseList')"
            class="inline-flex items-center gap-1 rounded-ctl bg-ui-600 px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-ui-700"
          >
            开始学习
            <UiIcon name="arrow-right" />
          </router-link>
          <router-link
            v-if="continueLearning"
            :to="href('CourseList')"
            class="inline-flex items-center gap-1 rounded-ctl border border-line-strong bg-panel px-4 py-2 text-sm text-ink-2 transition-colors duration-150 hover:border-ui-300 hover:underline"
          >
            浏览全部课程
            <UiIcon name="arrow-right" />
          </router-link>
        </template>
      </UiPageHeader>

      <!-- 概览指标（数值滚动进场；reduced-motion 下 UiCountTo 直出终值） -->
      <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <UiStatCard
          label="学习时长"
          :value="overviewStats.minutes"
          unit="分钟"
          icon="clock"
          tone="brand"
          :loading="statsLoading"
          count-to
        />
        <UiStatCard
          label="活跃天数"
          :value="overviewStats.activeDays"
          unit="天"
          icon="calendar"
          tone="ok"
          :loading="statsLoading"
          count-to
        />
        <UiStatCard
          label="日均学习"
          :value="overviewStats.perDay"
          unit="分钟/天"
          icon="chart-line"
          tone="warn"
          :loading="statsLoading"
          count-to
        />
        <UiStatCard
          label="进行中课程"
          :value="activeCourseCount"
          unit="门"
          icon="book-open"
          tone="neutral"
        />
      </div>

      <div class="grid grid-cols-1 gap-4 lg:grid-cols-7">
        <DashboardPanel class="lg:col-span-4" title="学习趋势" :description="summary || undefined">
          <template #actions>
            <!-- #511：时间范围分段控件（滑动指示） -->
            <UiSegmentTabs
              :model-value="currentTab"
              :options="timeTabOptions"
              aria-label="学习统计时间范围"
              @update:model-value="currentTab = $event"
            />
          </template>

          <UiSkeleton v-if="statsLoading" variant="chart" />
          <UiEmptyState v-else-if="statsEmpty" description="暂无学习记录" size="sm" />
          <div
            v-show="!statsLoading && !statsEmpty"
            :ref="setChartRef"
            class="h-[260px] w-full"
            role="img"
            aria-label="学习趋势图"
          ></div>
        </DashboardPanel>

        <DashboardPanel
          class="lg:col-span-3"
          title="进行中的课程"
          :description="continueDescription || undefined"
        >
          <template #actions>
            <router-link
              :to="href('CourseList')"
              class="inline-flex items-center gap-1 text-sm text-ui-soft-ink hover:underline"
            >
              全部课程
              <UiIcon name="arrow-right" class="text-xs" />
            </router-link>
          </template>
          <DashboardList :items="activeCourses" empty-text="暂无进行中的课程" />
        </DashboardPanel>
      </div>

      <DashboardPanel title="最近学习">
        <DashboardList :items="recentLearning" empty-text="暂无学习记录" />
      </DashboardPanel>
    </UiAsyncSection>
  </div>
</template>

<script setup lang="ts">
import UiIcon from '@/components/ui/UiIcon.vue'
import { ref, computed, onMounted } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { href } from '@/config/pages'
import DashboardPanel from '@/components/dashboard/DashboardPanel.vue'
import DashboardList from '@/components/dashboard/DashboardList.vue'
import type { DashboardListItem } from '@/components/dashboard/DashboardList.vue'
import UiEmptyState from '@/components/ui/UiEmptyState.vue'
import UiStatCard from '@/components/ui/UiStatCard.vue'
import UiPageHeader from '@/components/ui/UiPageHeader.vue'
import UiSegmentTabs from '@/components/ui/UiSegmentTabs.vue'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import { useRoleDashboard } from '@/composables/useRoleDashboard'
import { useAsyncPage } from '@/composables/useAsyncPage'
import { studentApi, type StudyRecordItem, type StudentCourseItem } from '@/api/student'


// 首屏三态收编（#388，详情聚合页无分页）：pageLoading 初始为 true 的语义由
// 首次 onMounted 装载即触发保持（骨架在首个 tick 内不被穿透）
// 进行中的课程（列表展示前 5 条，KPI 使用完整计数）
const activeCourses = ref<DashboardListItem[]>([])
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
  summary,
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

// #511：UiSegmentTabs 只消费 {label,value}，剥离 timeTabs 的 days 字段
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
  activeCourses: DashboardListItem[]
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
    const activeCourses: DashboardListItem[] = active
      .slice(0, 5)
      .map((c) => ({
        key: c.course_id,
        title: c.course_name || '未命名课程',
        subtitle: c.last_chapter_title || '',
        icon: 'notebook',
        badge: `${Math.round(c.progress ?? 0)}%`,
        badgeTone: 'neutral',
        to: c.last_chapter_id
          ? href('ChapterView', { courseId: c.course_id, chapterId: c.last_chapter_id })
          : href('PublicCourseDetail', { courseId: c.course_id })
      }))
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
      badge: r.study_duration ? `${r.study_duration}分钟` : '',
      badgeTone: 'neutral',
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
