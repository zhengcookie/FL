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
      <template #skeleton>
        <div class="h-8 w-40 rounded-ctl bg-canvas" />
        <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div v-for="n in 4" :key="n" class="h-28 rounded-card border border-line bg-panel" />
        </div>
        <div class="grid gap-4 lg:grid-cols-7">
          <div class="h-[300px] rounded-card border border-line bg-panel lg:col-span-4" />
          <div class="h-[300px] rounded-card border border-line bg-panel lg:col-span-3" />
        </div>
      </template>

      <UiPageHeader title="讲师工作台" class="mb-0!">
        <template #actions>
          <router-link
            :to="href('TutorCourses')"
            class="inline-flex items-center gap-1 rounded-ctl bg-ui-600 px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-ui-700"
          >
            管理课程
            <UiIcon name="arrow-right" />
          </router-link>
        </template>
      </UiPageHeader>

      <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <UiStatCard label="课程总数" :value="courseTotal" unit="门" icon="notebook" tone="brand" />
        <UiStatCard label="章节总数" :value="chapterCount" unit="章" icon="book-open" tone="ok" />
        <UiStatCard label="学员总数" :value="studentCount" unit="人" icon="graduation-cap" tone="warn" />
        <UiStatCard label="已认领课程" :value="claimedCount" unit="门" icon="wrench" tone="neutral" />
      </div>
      <p v-if="statsTruncated" class="m-0 text-xs text-ink-3">统计基于已载入的 {{ courses.length }} 门课程</p>

      <div class="grid grid-cols-1 gap-4 lg:grid-cols-7">
        <DashboardPanel class="lg:col-span-4" title="我的课程">
          <template #actions>
            <router-link
              :to="href('TutorCourses')"
              class="inline-flex items-center gap-1 text-sm text-ui-soft-ink hover:underline"
            >
              查看全部
              <UiIcon name="arrow-right" class="text-xs" />
            </router-link>
          </template>
          <DashboardList :items="courseItems" empty-text="暂无课程" />
        </DashboardPanel>

        <DashboardPanel class="lg:col-span-3" title="学员分布">
          <DashboardBarList :items="distributionItems" empty-text="暂无学员数据" />
        </DashboardPanel>
      </div>
    </UiAsyncSection>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import UiIcon from '@/components/ui/UiIcon.vue'
import { href } from '@/config/pages'
import DashboardPanel from '@/components/dashboard/DashboardPanel.vue'
import DashboardList from '@/components/dashboard/DashboardList.vue'
import type { DashboardListItem } from '@/components/dashboard/DashboardList.vue'
import DashboardBarList from '@/components/dashboard/DashboardBarList.vue'
import type { DashboardBarItem } from '@/components/dashboard/DashboardBarList.vue'
import UiPageHeader from '@/components/ui/UiPageHeader.vue'
import UiStatCard from '@/components/ui/UiStatCard.vue'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import { tutorApi, type CourseDTO } from '@/api/tutor'
import { useAsyncPage } from '@/composables/useAsyncPage'

const PAGE_SIZE = 100
const MAX_PAGES = 5

interface TutorCoursesBundle {
  courses: CourseDTO[]
  total: number
}

const courses = ref<CourseDTO[]>([])
const courseTotal = ref(0)
const statsTruncated = ref(false)

const chapterCount = computed(() => courses.value.reduce((sum, c) => sum + (c.chapter_count ?? 0), 0))
const studentCount = computed(() => courses.value.reduce((sum, c) => sum + (c.student_count ?? 0), 0))
const claimedCount = computed(() => courses.value.filter((c) => c.claimed_by_me).length)

const courseItems = computed<DashboardListItem[]>(() =>
  courses.value.slice(0, 6).map((c) => ({
    key: c.course_id,
    title: c.name || '未命名课程',
    subtitle: `${c.chapter_count ?? 0} 章 · ${c.student_count ?? 0} 名学员`,
    icon: 'notebook',
    badge: c.claimed_by_me ? '已认领' : undefined,
    badgeTone: 'brand',
    to: c.course_id ? href('TutorChapterManage', { id: String(c.course_id) }) : undefined
  }))
)

const distributionItems = computed<DashboardBarItem[]>(() =>
  [...courses.value]
    .sort((a, b) => (b.student_count ?? 0) - (a.student_count ?? 0))
    .slice(0, 5)
    .map((c) => ({
      key: c.course_id,
      label: c.name || '未命名课程',
      value: c.student_count ?? 0,
      suffix: '名学员'
    }))
)

async function fetchCourses(): Promise<TutorCoursesBundle> {
  const all: CourseDTO[] = []
  let total = 0
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const res = await tutorApi.getCourses({ page, page_size: PAGE_SIZE })
    const items = Array.isArray(res) ? res : (res?.courses ?? [])
    total = !Array.isArray(res) && typeof res?.total === 'number' ? res.total : Math.max(total, all.length + items.length)
    all.push(...items)
    const pages = !Array.isArray(res) ? res?.pages : undefined
    if (items.length < PAGE_SIZE || all.length >= total || (typeof pages === 'number' && page >= pages)) break
  }
  return { courses: all, total }
}

// 三态收编 useAsyncPage（#401）：拦截器已 toast，pageError 降级 boolean；retry 防重入由 composable 提供
const {
  loading: pageLoading,
  loadError: pageError,
  retrying,
  retry: handleRetry,
  run: loadData
} = useAsyncPage(
  () => fetchCourses(),
  {
    apply: (bundle) => {
      courses.value = bundle.courses
      courseTotal.value = bundle.total
      statsTruncated.value = bundle.total > bundle.courses.length
    }
  }
)

onMounted(loadData)
</script>
