<template>
  <UiPageShell title="课程中心">
    <template #toolbar>
      <div class="flex w-full flex-col gap-3">
        <UiSearchField v-model="keyword" aria-label="搜索课程" placeholder="搜索课程" @submit="search" @clear="search('')" />
        <div class="flex flex-wrap items-center gap-2">
          <UiSegmentTabs :model-value="filter ?? 'all'" :options="filterOptions" @update:model-value="selectFilter" />
          <UiSegmentTabs
            v-if="categoryOptions.length > 1 && categoryOptions.length <= 5"
            class="sm:ml-auto"
            aria-label="课程分类"
            :model-value="String(categoryId ?? 0)"
            :options="categoryOptions.map(o => ({ label: o.label, value: String(o.value) }))"
            @update:model-value="selectCategory(Number($event))"
          />
          <UiSelect v-else filterable class="w-full sm:ml-auto sm:w-60" aria-label="课程分类" :model-value="categoryId ?? 0"
            :options="categoryOptions" @update:model-value="selectCategory" />
        </div>
      </div>
    </template>

    <section v-if="personal?.courses.length || recent" class="flex flex-col gap-3" aria-label="个人学习">
      <h2 class="m-0 font-heading text-lg font-semibold text-ink">我的课程</h2>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <RouterLink v-if="recent" :to="detail(recent.course_id, true)" @click.capture="remember"
          class="flex min-h-40 min-w-0 flex-col gap-2 rounded-card bg-ui-soft p-5 text-ink no-underline sm:col-span-2">
          <strong class="m-0 line-clamp-2 break-all text-sm font-semibold" :title="recent.course_name">{{ recent.course_name }}</strong>
          <span class="truncate text-sm text-ink-2">{{ recent.last_chapter_title }}</span>
          <div class="flex items-center gap-2 text-xs text-ink-2">
            <div class="h-1.5 flex-1 overflow-hidden rounded-ctl bg-canvas">
              <div class="h-full rounded-ctl bg-ui-600" :style="{ width: recent.progress + '%' }" />
            </div>
            {{ Math.round(recent.progress) }}%
          </div>
          <span class="mt-auto flex items-center gap-2 text-sm font-semibold text-ui-soft-ink">继续学习 <UiIcon name="arrow-right" /></span>
        </RouterLink>
        <RouterLink v-for="item in otherCourses" :key="item.course_id" :to="detail(item.course_id, true)" @click.capture="remember"
          class="flex min-w-0 flex-col gap-2 text-ink no-underline hover:text-ui-soft-ink">
          <img v-if="item.cover && !failedImages.has(item.cover)" :src="item.cover" loading="lazy" alt="" class="h-24 w-full rounded-card object-cover" @error="failedImages.add(item.cover)" />
          <span v-else class="grid h-24 place-items-center rounded-card bg-canvas text-ui-soft-ink"><UiIcon name="book-open" :size="28" /></span>
          <strong class="m-0 line-clamp-2 break-all text-sm font-semibold" :title="item.course_name">{{ item.course_name }}</strong>
          <span v-if="item.total_chapters > 0" class="mt-auto text-xs text-ink-2">已学 {{ item.completed_chapters }} / {{ item.total_chapters }} 章</span>
        </RouterLink>
      </div>
    </section>
    <section v-else-if="picks.length" class="grid gap-4 sm:grid-cols-2" aria-label="课程推荐">
      <div v-for="group in picks" :key="group.title" class="border-b border-line pb-4">
        <h2 class="m-0 mb-2 font-heading text-sm font-semibold text-ink">{{ group.title }}</h2>
        <RouterLink v-for="item in group.items" :key="item.course_id" :to="detail(item.course_id)" @click.capture="remember"
          class="flex items-center gap-3 py-2 text-sm text-ink-2 no-underline hover:text-ink">
          <span class="truncate">{{ item.name }}</span>
        </RouterLink>
      </div>
    </section>

    <UiAsyncSection :loading="firstLoading" :error="loadError" :empty="isEmpty" :retrying="retrying"
      error-title="课程加载失败" @retry="retry">
      <template #empty>
        <UiList empty empty-text="暂无课程，可切换分类或稍后再试" />
      </template>
      <div class="mt-4 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
        <h2 class="col-span-full m-0 text-lg font-semibold text-ink">{{ term ? '搜索结果' : '课程目录' }}</h2>
        <RouterLink v-for="item in courses" :key="item.course_id" :to="detail(item.course_id)" @click.capture="remember"
          class="group flex min-w-0 flex-col gap-2 text-ink no-underline">
          <img v-if="item.cover_image && !failedImages.has(item.cover_image)" :src="item.cover_image" loading="lazy" alt=""
            class="aspect-video w-full rounded-card object-cover" @error="failedImages.add(item.cover_image)" />
          <span v-else class="grid h-20 place-items-center rounded-card bg-canvas text-ui-soft-ink"><UiIcon name="book-open" :size="32" /></span>
          <h3 class="m-0 line-clamp-2 break-all text-base font-semibold group-hover:text-ui-soft-ink" :title="item.name">{{ item.name }}</h3>
          <span v-if="item.points_price" class="mt-auto text-xs text-ink-2">{{ item.points_price }} 积分解锁</span>
        </RouterLink>
      </div>
      <div v-if="pages > 1" class="flex justify-center">
        <UiPagination :current-page="page" :page-size="12" :total="total" @current-change="changePage" />
      </div>
    </UiAsyncSection>
  </UiPageShell>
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
import UiPageShell from '@/components/ui/UiPageShell.vue'
import UiList from '@/components/ui/UiList.vue'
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
  if (value === page.value) return
  page.value = value
  void router.replace({ ...href('CourseList'), query: { ...route.query, page: value } })
  void run()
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
const pageRef = ref(Math.max(1, Number(route.query.page) || 1))
const { page, run, firstLoading, loadError, isEmpty, retrying, retry } = useAsyncPage(
  (currentPage) => courseApi.getPublicCourses({ q: term.value || undefined, category_id: categoryId.value, page: currentPage, filter: filter.value }),
  {
    credentialScoped: false,
    pageRef,
    filterDeps: [categoryId, filter, term],
    itemsRef: courses,
    apply: (result) => {
      courses.value = result.courses
      pages.value = result.pages
      total.value = result.total
    }
  }
)

// 同一路径下 query 变化不再重挂页面：历史前进/后退里的 page 变化手动同步到 pageRef。
watch(() => route.query.page, (raw) => {
  const next = Math.max(1, Number(raw) || 1)
  if (next === page.value) return
  page.value = next
  void run()
})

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
