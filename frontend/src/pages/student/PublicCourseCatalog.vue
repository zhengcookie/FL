<!-- Lucian UX/UI Prompt #092 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#092 -->
<template>
  <UiPageShell title="课程中心">
    <template #toolbar>
      <div class="flex w-full flex-col gap-3">
        <UiSearchField v-model="keyword" aria-label="搜索课程" placeholder="搜索课程" @submit="search" @clear="search('')" />
        <div class="flex flex-wrap items-center gap-2">
          <LearningSwitch aria-label="课程推荐方式" :model-value="filter ?? 'all'" :options="filterOptions" @update:model-value="selectFilter" />
          <StudyChoices v-if="categories.length" label="课程分类" :model-value="categoryId ?? 0"
            :items="[{ id: 0, name: '全部分类' }, ...categories]" @update:model-value="selectCategory" />
        </div>
      </div>
    </template>

    <section v-if="!term && (personal?.courses.length || recent)" class="flex flex-col gap-3" aria-label="个人学习">
      <h2 class="m-0 font-heading text-lg font-semibold text-ink">我的课程</h2>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <RouterLink v-if="recent" :to="detail(recent.course_id, true)" @click.capture="remember"
          class="flex min-h-48 min-w-0 flex-col gap-2 rounded-card bg-ui-soft p-5 text-ink no-underline sm:col-span-2">
          <strong class="m-0 line-clamp-2 break-all text-xl font-semibold" :title="recent.course_name">{{ recent.course_name }}</strong>
          <span class="truncate text-sm text-ink-2">{{ recent.last_chapter_title }}</span>
          <span class="mt-auto flex items-center justify-between gap-3 text-sm font-semibold text-ui-soft-ink">
            <span class="flex items-center gap-2">{{ recent.progress >= 100 ? '复习课程' : '继续学习' }} <UiIcon name="arrow-right" :size="16" /></span>
            <LearningRing :value="recent.progress" label="最近课程学习进度" />
          </span>
        </RouterLink>
        <RouterLink v-for="item in otherCourses" :key="item.course_id" :to="detail(item.course_id, true)" @click.capture="remember"
          class="flex min-w-0 flex-col gap-2 text-ink no-underline hover:text-ui-soft-ink">
          <CourseTile :cover="item.cover" :title="item.course_name || '未命名课程'" :progress="item.progress"
            :subtitle="item.total_chapters > 0 ? '已学 ' + item.completed_chapters + ' / ' + item.total_chapters + ' 章' : undefined"
            :action="item.progress >= 100 ? '复习课程' : '继续学习'" />
        </RouterLink>
      </div>
    </section>
    <section v-else-if="!term && picks.length" class="grid gap-4 sm:grid-cols-2" aria-label="课程推荐">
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
      <template #skeleton><LearningSkeleton variant="catalog" label="正在加载课程" /></template>
      <template #empty>
        <div class="u092 mx-auto flex max-w-sm flex-col items-center gap-4 py-10">
          <div aria-hidden="true" class="u092-art">
            <span v-for="line in 3" :key="line" class="u092-shelf" />
            <UiIcon name="search" :size="46" class="u092-lens text-ui-soft-ink" />
          </div>
          <h2 role="status" class="m-0 max-w-full break-words text-lg font-semibold text-ink">
            {{ term ? '没有找到“' + term + '”相关课程' : categoryId || filter ? '没有符合条件的课程' : '暂无课程' }}
          </h2>
          <button v-for="(action, index) in suggestions" :key="action.label" type="button"
            class="u092-sg" :style="{ '--i': index }" @click="action.apply">
            {{ action.label }} <UiIcon name="arrow-right" :size="16" />
          </button>
        </div>
      </template>
      <div class="mt-4 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
        <h2 class="col-span-full m-0 text-lg font-semibold text-ink">{{ term ? '搜索结果' : '课程目录' }}</h2>
        <RouterLink v-for="item in courses" :key="item.course_id" :to="detail(item.course_id)" @click.capture="remember"
          class="group flex min-w-0 flex-col gap-2 text-ink no-underline">
          <CourseTile :cover="item.cover_image" :title="item.name" :price="item.points_price"
            :subtitle="item.description" action="查看课程" />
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
import CourseTile from './CourseTile.vue'
import LearningSkeleton from './LearningSkeleton.vue'
import LearningRing from '@/components/student/LearningRing.vue'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import UiIcon from '@/components/ui/UiIcon.vue'
import UiPagination from '@/components/ui/UiPagination.vue'
import LearningSwitch from './LearningSwitch.vue'
import StudyChoices from './StudyChoices.vue'
import { useAsyncPage } from '@/composables/useAsyncPage'
import { href } from '@/config/pages'

const route = useRoute()
const router = useRouter()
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
const courses = ref<PublicCoursePageDTO['courses']>([])
const pages = ref(0)
const total = ref(0)
const suggestions = computed(() => [
  ...(categoryId.value ? [{ label: '在全部分类中查找', apply: () => selectCategory(0) }] : []),
  ...(filter.value ? [{ label: '取消' + (filter.value === 'hot' ? '热门' : '精品') + '限制', apply: () => selectFilter('all') }] : []),
  ...(term.value ? [{ label: '清除搜索词', apply: () => search('') }] : [])
])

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

<style scoped>
.u092-art { width: 150px; height: 92px; position: relative; }
.u092-shelf { display: block; height: 26px; border-bottom: 3px dotted var(--color-border-seam); }
.u092-lens { position: absolute; top: 16px; left: 10px; }
.u092-sg {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 46px;
  padding: 0 16px;
  border: 0;
  border-radius: var(--radius-md);
  color: var(--color-text-secondary);
  background: var(--color-bg-page);
  cursor: pointer;
  font-weight: 600;
  font-size: var(--text-sm);
}
.u092-sg:hover { background: var(--color-primary-soft); color: var(--color-primary-soft-ink); }
@media (prefers-reduced-motion: no-preference) {
  .u092-lens { animation: u092-scan 3.6s ease-in-out 1; }
  .u092-sg { animation: u092-up .45s cubic-bezier(.34,1.45,.64,1) backwards; animation-delay: calc(var(--i) * 80ms + .1s); }
}
@keyframes u092-up { from { opacity: 0; transform: translateY(14px) scale(.95); } }
@keyframes u092-scan {
  0%, 100% { transform: translate(0,0) rotate(0); }
  25% { transform: translate(46px,10px) rotate(8deg); }
  50% { transform: translate(78px,-4px) rotate(-4deg); }
  75% { transform: translate(30px,-8px) rotate(-10deg); }
}
</style>
