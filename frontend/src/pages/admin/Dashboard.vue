<template>
  <div class="flex flex-col gap-6">
    <UiPageHeader title="工作台" class="mb-0!">
      <template v-if="statisticsLink" #actions>
        <RouterLink
          :to="{ name: statisticsLink.routeName }"
          class="inline-flex items-center gap-1 rounded-ctl bg-ui-600 px-4 py-2 text-sm font-medium text-white no-underline transition-colors duration-150 hover:bg-ui-700"
        >
          查看统计分析
          <UiIcon name="arrow-right" />
        </RouterLink>
      </template>
    </UiPageHeader>

    <section v-if="statisticsLink" aria-label="统计摘要">
    <UiAsyncSection
      :loading="loading"
      :error="loadError"
      :retrying="retrying"
      error-title="统计摘要加载失败"
      error-description="网络或服务端异常，可重试"
      @retry="retry"
    >
      <template #skeleton>
        <div class="flex flex-col gap-4">
          <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div v-for="n in 4" :key="n" class="h-28 rounded-card border border-line bg-panel" />
          </div>
          <div class="h-[260px] rounded-card border border-line bg-panel" />
        </div>
      </template>

      <div class="flex flex-col gap-4">
        <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <UiStatCard label="学员总数" :value="overview?.total_students ?? 0" icon="graduation-cap" tone="brand" />
          <UiStatCard label="今日活跃学员" :value="overview?.active_today ?? 0" icon="calendar" tone="ok" />
          <UiStatCard label="课程总数" :value="overview?.total_courses ?? 0" icon="notebook" tone="warn" />
          <UiStatCard
            label="总学习时长"
            :value="formatDurationCompact(overview?.total_study_duration ?? 0)"
            icon="clock"
            tone="neutral"
          />
        </div>

        <DashboardPanel title="课程学习热度">
          <DashboardBarList :items="topCourses" empty-text="暂无课程学习数据" />
        </DashboardPanel>
      </div>
    </UiAsyncSection>
    </section>

    <div
      v-if="shortcutPanels.length > 0"
      class="grid grid-cols-1 gap-4"
      :class="shortcutPanels.length > 1 ? 'lg:grid-cols-2' : ''"
    >
      <DashboardPanel v-for="panel in shortcutPanels" :key="panel.title" :title="panel.title">
        <DashboardList :items="panel.items" />
      </DashboardPanel>
    </div>

    <p v-if="shortcutPanels.length === 0 && !statisticsLink" class="m-0 text-ink-3">
      请从侧栏进入你有权限使用的页面。
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { adminApi, type AdminStatistics, type AdminStatisticsOverview } from '@/api/admin'
import DashboardPanel from '@/components/dashboard/DashboardPanel.vue'
import DashboardList from '@/components/dashboard/DashboardList.vue'
import type { DashboardListItem } from '@/components/dashboard/DashboardList.vue'
import DashboardBarList from '@/components/dashboard/DashboardBarList.vue'
import type { DashboardBarItem } from '@/components/dashboard/DashboardBarList.vue'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiIcon from '@/components/ui/UiIcon.vue'
import UiPageHeader from '@/components/ui/UiPageHeader.vue'
import UiStatCard from '@/components/ui/UiStatCard.vue'
import { useAsyncPage } from '@/composables/useAsyncPage'
import { adminNav, filterNavByCapability, type NavItem } from '@/config/navigation'
import type { RouteName } from '@/config/pages'
import { useAuthStore } from '@/stores/auth'
import { holdsCapability } from '@/utils/authzRuntime'
import { formatDurationCompact } from '@/utils/format'

defineOptions({ name: 'AdminDashboard' })

const authStore = useAuthStore()
const availableLinks = computed(() =>
  filterNavByCapability(adminNav, capability =>
    holdsCapability(authStore.userInfo?.role, authStore.capabilities, capability)
  ).flatMap(item => item.children ?? [item])
)

function findLink(name: RouteName): (NavItem & { routeName: RouteName }) | undefined {
  return availableLinks.value.find(
    (link): link is NavItem & { routeName: RouteName } => link.routeName === name
  )
}

const sections = [
  { title: '审核处理', routes: ['ProfileReview', 'ContributionManage', 'QuestionReview', 'ChapterReview'] },
  { title: '常用管理', routes: ['HrwaiUserManage', 'CourseCatalog', 'ForumManage', 'AdminFeedbackManage'] }
] satisfies { title: string; routes: RouteName[] }[]

const shortcutSections = computed(() => sections
  .map(({ title, routes }) => ({ title, links: routes.map(findLink).filter(link => link !== undefined) }))
  .filter(section => section.links.length > 0)
)

const shortcutPanels = computed(() => shortcutSections.value.map((section) => ({
  title: section.title,
  items: section.links.map((link): DashboardListItem => ({
    key: link.key,
    title: link.label,
    icon: typeof link.icon === 'string' ? link.icon : undefined,
    to: { name: link.routeName }
  }))
})))

const statisticsLink = computed(() => findLink('Statistics'))
const overview = ref<AdminStatisticsOverview>()
const courseStats = ref<AdminStatistics['course_stats']>([])

const topCourses = computed<DashboardBarItem[]>(() =>
  [...courseStats.value]
    .sort((a, b) => (b.study_count ?? 0) - (a.study_count ?? 0))
    .slice(0, 5)
    .map(course => ({
      key: course.course_id,
      label: course.name || '未命名课程',
      value: course.study_count ?? 0,
      suffix: '人学习'
    }))
)

const { loading, loadError, retrying, run, retry } = useAsyncPage(
  () => adminApi.getStatistics(),
  {
    credentialScoped: false,
    apply(data) {
      if (statisticsLink.value) {
        overview.value = data.overview
        courseStats.value = data.course_stats ?? []
      }
    }
  }
)

watch(() => !!statisticsLink.value, allowed => {
  if (allowed) {
    void run()
  } else {
    overview.value = undefined
    courseStats.value = []
  }
}, { immediate: true })
</script>
