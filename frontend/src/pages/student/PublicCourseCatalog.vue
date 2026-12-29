<template>
  <section class="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6">
    <h1 class="m-0 text-2xl font-semibold text-ink">课程中心</h1>
    <section v-if="personal?.courses.length || recent" class="flex flex-col gap-4" aria-label="个人学习">
      <h2 class="m-0 text-lg font-semibold text-ink">我的课程</h2>
      <div class="grid auto-rows-fr grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <RouterLink v-if="recent" :to="detail(recent.course_id, true)" @click.capture="remember"
          class="flex min-h-52 min-w-0 flex-col gap-2 overflow-hidden rounded-card border border-line bg-panel p-3.5 text-ink no-underline hover:border-ui-accent-500">
          <span class="font-semibold text-ui-accent-600">继续学习</span>
          <strong class="m-0 line-clamp-2 break-all text-base font-semibold" :title="recent.course_name">{{ recent.course_name }}</strong>
          <span class="mt-auto truncate text-sm text-ink-2">{{ recent.last_chapter_title }}</span>
          <div class="flex items-center gap-2 text-sm text-ink-2">
            <div class="h-1.5 flex-1 overflow-hidden rounded-ctl bg-canvas">
              <div class="h-full rounded-ctl bg-ui-accent-600" :style="{ width: recent.progress + '%' }" />
            </div>
            {{ Math.round(recent.progress) }}%
          </div>
        </RouterLink>
        <RouterLink v-for="item in otherCourses" :key="item.course_id" :to="detail(item.course_id, true)" @click.capture="remember"
          class="flex min-h-52 min-w-0 flex-col gap-2 overflow-hidden rounded-card border border-line bg-panel p-3.5 text-ink no-underline hover:border-ui-accent-500">
          <UiIcon name="book-open" :size="32" class="my-4 text-ui-accent-600" />
          <strong class="m-0 line-clamp-2 break-all text-base font-semibold" :title="item.course_name">{{ item.course_name }}</strong>
          <span class="mt-auto text-sm text-ink-2">已学 {{ item.completed_chapters }} / {{ item.total_chapters }} 章</span>
        </RouterLink>
      </div>
    </section>
    <section v-else-if="picks.length" class="grid gap-4 sm:grid-cols-2" aria-label="课程推荐">
      <div v-for="group in picks" :key="group.title" class="rounded-card border border-line bg-panel p-4">
        <h2 class="mb-2 mt-0 text-lg font-semibold text-ink">{{ group.title }}</h2>
        <RouterLink v-for="item in group.items" :key="item.course_id" :to="detail(item.course_id)" @click.capture="remember"
          class="flex items-center gap-3 py-2 text-ink no-underline hover:underline">
          <span class="truncate">{{ item.name }}</span>
        </RouterLink>
      </div>
    </section>
    <UiSearchField v-model="keyword" aria-label="搜索课程" placeholder="搜索课程" @submit="search" @clear="search('')" />
    <div class="flex flex-wrap items-center justify-between gap-3">
      <UiSegmentTabs :model-value="filter ?? 'all'" :options="filterOptions" @update:model-value="selectFilter" />
      <UiSelect class="w-full sm:w-60" aria-label="课程分类" :model-value="categoryId ?? 0"
        :options="categoryOptions" @update:model-value="selectCategory" />
    </div>
    <UiAsyncSection :loading="loading" :error="loadError" :empty="isEmpty" :retrying="retrying"
      error-title="课程加载失败" @retry="retry">
      <template #empty>
        <UiEmptyState title="暂无课程" description="请选择其他分类或稍后再试。" />
      </template>
      <div class="grid auto-rows-fr grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <RouterLink v-for="item in courses" :key="item.course_id" :to="detail(item.course_id)" @click.capture="remember"
          class="flex min-h-52 min-w-0 flex-col gap-2 overflow-hidden rounded-card border border-line bg-panel p-3.5 text-ink no-underline hover:border-ui-accent-500">
          <img v-if="item.cover_image && !failedImages.has(item.cover_image)" :src="item.cover_image" loading="lazy" alt=""
            class="-mx-3.5 -mt-3.5 h-22 w-[calc(100%+1.75rem)] max-w-none object-cover" @error="failedImages.add(item.cover_image)" />
          <UiIcon v-else name="book-open" :size="32" class="my-4 text-ui-accent-600" />
          <h2 class="m-0 line-clamp-2 break-all text-base font-semibold" :title="item.name">{{ item.name }}</h2>
          <span v-if="item.points_price" class="mt-auto text-sm text-ink-2">{{ item.points_price }} 积分解锁</span>
        </RouterLink>
      </div>
      <UiPagination v-if="pages > 1" :current-page="page" :page-size="12" :total="total" @current-change="changePage" />
    </UiAsyncSection>
  </section>
</template>

<script setup lang="ts">
import UiSearchField from '@/components/ui/UiSearchField.vue'
import { studentApi, type StudentCoursesData } from '@/api/student'
import { saveEntry } from '@/utils/learningEntry'
import { computed, onMounted, ref, nextTick, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { courseApi, type PublicCoursePageDTO } from '@/api/course'
import { trainingApi } from '@/api/training'
import UiIcon from '@/components/ui/UiIcon.vue'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiEmptyState from '@/components/ui/UiEmptyState.vue'
import UiPagination from '@/components/ui/UiPagination.vue'
import UiSegmentTabs from '@/components/ui/UiSegmentTabs.vue'
import UiSelect from '@/components/ui/UiSelect.vue'
import { useAsyncPage } from '@/composables/useAsyncPage'
import { href } from '@/config/pages'

const route = useRoute()
const router = useRouter()
const failedImages = ref(new Set<string>())
const personal = ref<StudentCoursesData>()
const recent = computed(() => personal.value?.continue_learning)
const otherCourses = computed(() => personal.value?.courses.filter(item => item.course_id !== recent.value?.course_id) ?? [])
const picks = ref<{ title: string; items: PublicCoursePageDTO['courses'] }[]>([])
const term = computed(() => typeof route.query.q === 'string' ? route.query.q : '')
const keyword = ref(term.value)
watch(term, value => { keyword.value = value })
const entryKey = Date.now().toString(36)
function detail(courseId: number, start = false) {
  return { ...href('PublicCourseDetail', { courseId }), hash: start ? '#learn-0' : '', state: { learningEntry: entryKey } }
}
function remember() {
  saveEntry({ list: route.fullPath, y: window.scrollY }, entryKey)
}
function search(value = keyword.value) {
  void router.push({ ...href('CourseList'), query: { ...route.query, page: undefined, q: value.trim() || undefined } })
}
function changePage(value: number) {
  void router.push({ ...href('CourseList'), query: { ...route.query, page: value } })
}
const filterOptions = [
  { label: '全部课程', value: 'all' },
  { label: '热门', value: 'hot' },
  { label: '精品', value: 'featured' }
]
const filter = computed(() => route.query.filter === 'hot' || route.query.filter === 'featured' ? route.query.filter : undefined)
const categoryId = computed(() => {
  const raw = route.query.category_id
  if (typeof raw !== 'string' || !/^[1-9][0-9]*$/.test(raw)) return undefined
  const id = Number(raw)
  return Number.isSafeInteger(id) ? id : undefined
})
const categories = ref<{ id: number; name: string }[]>([])
const categoryOptions = computed(() => [
  { label: '全部分类', value: 0 },
  ...categories.value.map(({ id, name }) => ({ label: name, value: id }))
])
const courses = ref<PublicCoursePageDTO['courses']>([])
const pages = ref(0)
const total = ref(0)
const { page, run, loading, loadError, isEmpty, retrying, retry } = useAsyncPage(
  (currentPage) => courseApi.getPublicCourses({ q: term.value || undefined, category_id: categoryId.value, page: currentPage, filter: filter.value }),
  {
    credentialScoped: false,
    pageRef: ref(Math.max(1, Number(route.query.page) || 1)),
    filterDeps: [categoryId, filter, term],
    itemsRef: courses,
    apply: (result) => {
      courses.value = result.courses
      pages.value = result.pages
      total.value = result.total
    }
  }
)

function selectCategory(value: unknown) {
  const category_id = typeof value === 'number' && value > 0 ? String(value) : undefined
  void router.push({ ...href('CourseList'), query: { q: term.value || undefined, category_id, filter: filter.value } })
}

function selectFilter(value: string) {
  void router.push({ ...href('CourseList'), query: { q: term.value || undefined, category_id: categoryId.value, filter: value === 'all' ? undefined : value } })
}

async function loadPersonal() {
  try { personal.value = await studentApi.getStudentCourses() } catch { return }
  if (personal.value?.courses.length || recent.value) return
  const groups = await Promise.all(['featured', 'hot'].map(async (kind, index) => {
    const result = await courseApi.getPublicCourses({ filter: kind as 'featured' | 'hot', page: 1 }).catch(() => null)
    return { title: index ? '热门课程' : '精品推荐', items: result?.courses.slice(0, 3) ?? [] }
  }))
  picks.value = groups.filter(group => group.items.length)
}

onMounted(() => {
  const y = history.state?.listScroll
  void Promise.all([run(), loadPersonal()]).then(async () => {
    await nextTick()
    if (typeof y === 'number' && route.name === 'CourseList') window.scrollTo(0, y)
  })
  void trainingApi.getCategories().then(result => { categories.value = result.categories }).catch(() => undefined)
})
</script>
