<!-- Lucian UX/UI Prompt #046 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#046 -->
<template>
  <div ref="palette" class="u046 mx-auto w-full max-w-4xl" @keydown="navigate">
  <UiPageShell title="全局搜索" hide-title>
    <template #toolbar>
      <div class="flex w-full flex-col gap-3">
        <h1 v-if="!searched" class="m-0 mb-2 text-2xl font-semibold text-ink">全局搜索</h1>
        <UiSearchField
          ref="inputRef"
          v-model="keyword"
          size="large"
          :loading="loading"
          aria-label="全局搜索"
          placeholder="搜索课程、章节、题目、内容或帖子"
          @submit="submitSearch"
          @clear="resetSearch"
        />
        <StudyChoices v-if="categories.length" :model-value="categoryId" :items="categoryChipOptions"
          label="搜索分类" variant="inline" @update:model-value="onCategoryChange" />
        <UiSegmentTabs
          v-if="searched"
          :model-value="activeType"
          :options="typeTabOptions"
          aria-label="结果类型"
          @update:model-value="onTypeChange"
        />
      </div>
    </template>

    <div v-if="!searched">
      <nav v-if="destinations.length" aria-label="快速前往" class="u046-nav mb-6">
        <h2 class="m-0 mb-2 text-sm font-semibold text-ink-2">快速前往</h2>
        <RouterLink v-for="item in destinations" :key="item.key" :to="href(item.routeName)" data-choice
          class="flex min-h-12 items-center gap-3 rounded-ctl px-3 text-base text-ink no-underline">
          <UiIcon v-if="typeof item.icon === 'string'" :name="item.icon" :size="18" class="text-ui-soft-ink" />
          {{ item.label }}
          <UiIcon name="arrow-right" :size="16" class="ml-auto text-ink-3" />
        </RouterLink>
      </nav>
      <template v-if="matchedHistory.length > 0">
        <UiList aria-label="最近搜索">
          <li class="flex items-center justify-between border-b border-line px-4 py-2">
            <h2 class="m-0 font-heading text-sm font-semibold text-ink">最近搜索</h2>
            <UiIconButton icon="trash-2" label="清空搜索历史" size="sm" variant="text" @click="onClearHistory" />
          </li>
          <li v-for="kw in matchedHistory" :key="kw" class="flex items-center gap-2 border-b border-line px-4 py-1.5 last:border-b-0">
            <button
              type="button"
              class="flex min-w-0 flex-1 cursor-pointer items-center gap-2 border-0 bg-transparent px-0 py-1.5 text-left text-sm text-ink-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-500"
              data-choice @click="searchWith(kw)"
            >
              <UiIcon name="clock" class="shrink-0 text-ink-3" aria-hidden="true" />
              <span class="truncate">{{ kw }}</span>
            </button>
            <UiIconButton icon="x" :label="'移除搜索历史 ' + kw" size="sm" variant="text" @click="onRemoveHistory(kw)" />
          </li>
        </UiList>
      </template>
    </div>

    <template v-else>
      <UiAsyncSection
        :error="loadError"
        :loading="firstLoading"
        :retrying="retrying"
        :skeleton="false"
        error-title="搜索失败"
        @retry="retry"
      >
        <UiSkeleton v-if="loading && !hasAnyResult" variant="list" :count="6" />

        <template v-else>
          <template v-if="activeType === 'all' && allResult">
            <template v-if="!isAllEmpty">
              <div class="overflow-hidden">
                <section
                  v-for="section in visibleSections"
                  :key="section.key"
                  class="border-b border-line px-4 py-3 last:border-b-0"
                >
                  <div class="mb-1 flex items-baseline gap-2.5">
                    <h2 class="m-0 font-heading text-base font-semibold text-ink">{{ section.label }}</h2>
                    <span class="text-xs text-ink-3">{{ section.data.total }} 条</span>
                    <UiButton
                      v-if="section.data.total > section.data.items.length"
                      variant="ghost"
                      size="small"
                      class="ml-auto"
                      @click="onTypeChange(section.key)"
                    >
                      查看全部
                    </UiButton>
                  </div>
                  <div class="flex flex-col">
                    <div v-for="item in section.data.items" :key="item.type + '-' + item.id">
                      <button
                        v-if="itemTarget(item)"
                        type="button"
                        :aria-label="itemAriaLabel(item)"
                        class="block w-full cursor-pointer rounded-ctl border-0 bg-transparent px-2 py-2.5 text-left transition-colors duration-[var(--duration-fast)] ease-[var(--ease-default)] hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-500"
                        data-choice @click="goItem(item)"
                      >
                        <SearchResultRow :item="item" :keyword="keyword" />
                      </button>
                      <div v-else class="px-2 py-2.5">
                        <SearchResultRow :item="item" :keyword="keyword" />
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            </template>
            <UiEmptyState v-else icon="search" title="没有找到相关内容">
              <div class="mt-1 flex flex-wrap items-center justify-center gap-3">
                <UiButton variant="primary" size="small" @click="goPath('/training/question-bank')">去题库练习</UiButton>
                <UiButton variant="ghost" size="small" @click="goPath('/training/forum')">去论坛提问</UiButton>
              </div>
            </UiEmptyState>
          </template>

          <template v-else-if="pageResult">
            <template v-if="pageResult.items.length > 0">
              <div class="overflow-hidden">
                <div class="flex flex-col">
                  <div v-for="item in pageResult.items" :key="item.type + '-' + item.id" class="border-b border-line last:border-b-0">
                    <button
                      v-if="itemTarget(item)"
                      type="button"
                      :aria-label="itemAriaLabel(item)"
                      class="block w-full cursor-pointer border-0 bg-transparent px-4 py-2.5 text-left transition-colors duration-[var(--duration-fast)] ease-[var(--ease-default)] hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-500"
                      data-choice @click="goItem(item)"
                    >
                      <SearchResultRow :item="item" :keyword="keyword" />
                    </button>
                    <div v-else class="px-4 py-2.5">
                      <SearchResultRow :item="item" :keyword="keyword" />
                    </div>
                  </div>
                </div>
              </div>
            </template>
            <UiEmptyState v-else icon="search" title="没有找到相关内容">
              <div class="mt-1 flex flex-wrap items-center justify-center gap-3">
                <UiButton variant="primary" size="small" @click="goPath('/training/question-bank')">去题库练习</UiButton>
                <UiButton variant="ghost" size="small" @click="goPath('/training/forum')">去论坛提问</UiButton>
              </div>
            </UiEmptyState>

            <div v-if="total > pageSize" class="flex justify-center">
              <UiPagination
                :current-page="currentPage"
                :page-size="pageSize"
                :total="total"
                @current-change="onPageChange"
              />
            </div>
          </template>
        </template>
      </UiAsyncSection>
    </template>
  </UiPageShell>
  </div>
</template>

<script setup lang="ts">
import UiIcon from '@/components/ui/UiIcon.vue'
import UiIconButton from '@/components/ui/UiIconButton.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import UiList from '@/components/ui/UiList.vue'
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { searchApi, type SearchAllResult, type SearchItem, type SearchPageResult, type SearchType } from '@/api/search'
import { contentObjectBySearchType, searchableContentObjects, type ContentObjectTarget } from '@/config/contentObjects'
import { isEmptyValue } from '@/utils/listState'
import { useAsyncPage } from '@/composables/useAsyncPage'
import { trainingApi, type TrainingCategoryDTO } from '@/api/training'
import { clearSearchHistory, loadSearchHistory, pushSearchHistory, removeSearchHistory } from '@/utils/searchHistory'
import SearchResultRow from '@/components/student/SearchResultRow.vue'
import UiEmptyState from '@/components/ui/UiEmptyState.vue'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiSegmentTabs from '@/components/ui/UiSegmentTabs.vue'
import UiPagination from '@/components/ui/UiPagination.vue'
import UiSearchField from '@/components/ui/UiSearchField.vue'
import StudyChoices from './StudyChoices.vue'
import { studentLinksKey } from '@/components/student/useStudentNavigation'
import { href } from '@/config/pages'

const route = useRoute()
const router = useRouter()

type TypeKey = 'all' | SearchType
const VALID_TYPES: SearchType[] = ['course', 'chapter', 'question', 'content', 'topic']

const keyword = ref('')
const categoryId = ref<number | 'all'>('all')
const categories = ref<TrainingCategoryDTO[]>([])
const categoryChipOptions = computed(() => [
  { name: '全部分类', id: 'all' as const },
  ...categories.value
])
const searched = ref(false)
/** 输入框 ref：供 ⌘/Ctrl+K 跳到本页后聚焦（#984） */
const inputRef = ref<{ focus?: () => void } | null>(null)
const activeType = ref<TypeKey>('all')
const history = ref<string[]>(loadSearchHistory())

const palette = ref<HTMLElement>()
const links = inject(studentLinksKey, null)
const matchedHistory = computed(() => history.value.filter(kw => kw.toLowerCase().includes(keyword.value.trim().toLowerCase())))
const destinations = computed(() => {
  const term = keyword.value.trim().toLowerCase()
  const defaults = ['CourseList', 'QuestionBank', 'MockExam', 'StudentMaterials', 'JobPlaza']
  return (links?.value ?? []).filter(item => item.routeName !== 'StudentSearch' &&
    (term ? item.label.toLowerCase().includes(term) : defaults.includes(item.routeName))).slice(0, 6)
})

function navigate(event: KeyboardEvent) {
  if (event.isComposing || event.altKey || event.metaKey || event.ctrlKey) return
  const target = event.target as HTMLElement
  if (event.key === 'Escape') {
    event.preventDefault()
    if (keyword.value || searched.value) resetSearch()
    focusInput()
    return
  }
  if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return
  if (!target.matches('input, [data-choice]')) return
  const choices = Array.from(palette.value?.querySelectorAll<HTMLElement>('[data-choice]') ?? [])
  if (!choices.length) return
  event.preventDefault()
  const index = choices.indexOf(target)
  const next = index === -1 && event.key === 'ArrowUp' ? choices.length - 1 : index + (event.key === 'ArrowDown' ? 1 : -1)
  if (choices[next]) choices[next].focus()
  else focusInput()
}

const allResult = ref<SearchAllResult | null>(null)
const pageResult = ref<SearchPageResult | null>(null)
// 各分区命中数：聚合搜索时拿到并**留住**——切到指定类型后 tab 计数不该消失
const sectionTotals = ref<Record<string, number>>({})

// 三态 + 分页三件套（#388）：loader 按 activeType 分流（聚合 / 指定类型分页），
// retry 因此天然回到触发失败的那次查询。
// loader 只取数并标明「这批是聚合还是分页」（ADR-0069 决策 1）：写回按同一个标记分派。
type SearchLoadResult =
  | { mode: 'all'; res: SearchAllResult }
  | { mode: 'page'; res: SearchPageResult }

const { loading, firstLoading, loadError, retrying, retry, page: currentPage, pageSize, total, run } = useAsyncPage(
  async (): Promise<SearchLoadResult | null> => {
    const kw = keyword.value.trim()
    if (!kw) return null
    if (activeType.value === 'all') {
      const res = (await searchApi.search({ keyword: kw, category_id: categoryId.value })) as SearchAllResult
      return { mode: 'all', res }
    }
    const res = (await searchApi.search({
      keyword: kw,
      type: activeType.value,
      page: currentPage.value,
      page_size: pageSize.value,
      category_id: categoryId.value
    })) as SearchPageResult
    return { mode: 'page', res }
  },
  {
    // 写回槽（ADR-0069 决策 1）：两个分支各自的面一起落地（互斥置空也在同一处）
    apply: (payload) => {
      if (!payload) return // 空关键词：不写回，保持上一次结果（与原 loader 早退同义）
      if (payload.mode === 'all') {
        allResult.value = payload.res
        pageResult.value = null
        sectionTotals.value = {
          course: payload.res.courses.total,
          chapter: payload.res.chapters.total,
          question: payload.res.questions.total,
          content: payload.res.contents.total,
          topic: payload.res.topics.total
        }
      } else {
        pageResult.value = payload.res
        allResult.value = null
        total.value = payload.res.total || 0
      }
    }
  }
)

// 分区与落点全部派生自内容对象声明表（票 2，#1168）——「种类→称谓/落点」不再在本页手抄。
const sections = computed(() => {
  const r = allResult.value
  if (!r) return []
  return searchableContentObjects().map(o => ({
    key: o.searchType as SearchType,
    label: o.label,
    data: r[o.searchField!]
  }))
})

/** 全部模式只展示有命中的分区，避免零结果分区与真实结果抢注意力 */
const visibleSections = computed(() => sections.value.filter(section => section.data.items.length > 0))

// 类型 tab 计数：聚合响应本来就带每分区 total（候选 W5），不必额外请求。
const typeTabOptions = computed(() => {
  const hasCounts = searched.value && Object.keys(sectionTotals.value).length > 0
  const count = (key: string) => (hasCounts ? '(' + (sectionTotals.value[key] ?? 0) + ')' : '')
  return [
    { label: '全部', value: 'all' },
    ...searchableContentObjects().map(o => ({ label: o.label + count(o.searchType as string), value: o.searchType as SearchType }))
  ]
})

const hasAnyResult = computed(() => allResult.value !== null || pageResult.value !== null)
const isAllEmpty = computed(() => {
  const r = allResult.value
  if (!r) return false
  // 空态判据复用 utils/listState.isEmptyValue（票 2：五份 `.items.length === 0` 不再手抄）
  return searchableContentObjects().every(o => isEmptyValue(r[o.searchField!].items))
})

/** 落点：每条结果都必须能打开（ADR-0049 决策 2 的落点判据）；装配在内容对象表（票 2） */
function itemTarget(item: SearchItem): ContentObjectTarget | null {
  const o = contentObjectBySearchType(item.type as SearchType)
  return o ? o.to({ id: item.id, parentId: item.parent_id }) : null
}

function goItem(item: SearchItem) {
  const target = itemTarget(item)
  if (target) void router.push(target)
}

/** 结果行只渲染子组件，给触发按钮一个稳定可访问名（保留类型与完整标题） */
function itemAriaLabel(item: SearchItem) {
  const label = contentObjectBySearchType(item.type as SearchType)?.label ?? '搜索结果'
  const title = (item.title ?? '').trim()
  return title ? `打开${label}：${title}` : `打开${label}`
}

function goPath(path: string) {
  void router.push(path)
}

/** URL 状态同步（候选 W2）：刷新、后退、分享都能复现同一次搜索 */
function syncUrl() {
  const query: Record<string, string> = {}
  const kw = keyword.value.trim()
  if (kw) query.keyword = kw
  if (activeType.value !== 'all') query.type = activeType.value
  if (currentPage.value > 1) query.page = String(currentPage.value)
  if (categoryId.value !== 'all') query.category_id = String(categoryId.value)
  void router.replace({ query })
}

async function submitSearch() {
  const kw = keyword.value.trim()
  if (!kw) {
    resetSearch()
    return
  }
  keyword.value = kw
  history.value = pushSearchHistory(kw)
  searched.value = true
  activeType.value = 'all'
  currentPage.value = 1
  syncUrl()
  await run()
}

function searchWith(kw: string) {
  keyword.value = kw
  void submitSearch()
}

function onTypeChange(value: string) {
  const next = value as TypeKey
  if (next === activeType.value) return
  activeType.value = next
  currentPage.value = 1
  syncUrl()
  void run()
}


function onCategoryChange(value: unknown) {
  if (value !== 'all' && typeof value !== 'number') return
  if (value === categoryId.value) return
  categoryId.value = value
  activeType.value = 'all'
  currentPage.value = 1
  sectionTotals.value = {}
  syncUrl()
  if (searched.value) void run()
}

function onPageChange(page: number) {
  currentPage.value = page
  syncUrl()
  void run()
}

function resetSearch() {
  keyword.value = ''
  searched.value = false
  activeType.value = 'all'
  currentPage.value = 1
  allResult.value = null
  pageResult.value = null
  syncUrl()
}

function onRemoveHistory(kw: string) {
  history.value = removeSearchHistory(kw)
}

function onClearHistory() {
  clearSearchHistory()
  history.value = []
}

function normalizeType(raw: unknown): TypeKey {
  return typeof raw === 'string' && (VALID_TYPES as string[]).includes(raw) ? (raw as SearchType) : 'all'
}

/** 首屏从 URL 复现搜索态；带 query 打开即直接出结果；⌘/Ctrl+K 带 focus=1 时聚焦输入框 */
function focusInput() {
  void nextTick(() => inputRef.value?.focus?.())
}

const { run: loadCategories } = useAsyncPage(trainingApi.getCategories, {
  apply: (data) => { categories.value = data.categories }
})

function restoreUrl() {
  const raw = route.query.category_id
  const parsedCategory = typeof raw === 'string' ? Number(raw) : 0
  const nextCategory = Number.isSafeInteger(parsedCategory) && parsedCategory > 0 ? parsedCategory : 'all'
  const nextKeyword = typeof route.query.keyword === 'string' ? route.query.keyword : ''
  const nextType = normalizeType(route.query.type)
  const nextPage = Math.max(1, Number(route.query.page) || 1)
  if (nextKeyword === keyword.value && nextCategory === categoryId.value &&
      nextType === activeType.value && nextPage === currentPage.value) return
  keyword.value = nextKeyword
  categoryId.value = nextCategory
  activeType.value = nextType
  currentPage.value = nextPage
  searched.value = !!nextKeyword
  sectionTotals.value = {}
  if (nextKeyword) void run()
  else {
    allResult.value = null
    pageResult.value = null
  }
}

onMounted(() => {
  window.addEventListener('focus-global-search', focusInput)
  if (route.query.focus === '1') {
    focusInput()
  }
  void loadCategories()
  restoreUrl()
})

onBeforeUnmount(() => {
  window.removeEventListener('focus-global-search', focusInput)
})

// 浏览器前进/后退：只在与当前输入不一致时重装，避免与 replace 形成回环
watch(
  () => [route.query.keyword, route.query.category_id, route.query.type, route.query.page],
  restoreUrl
)
</script>

<style scoped>
.u046 [data-choice]:is(:hover, :focus-visible) {
  background: var(--color-primary-soft);
  color: var(--color-primary-soft-ink);
}
@media (prefers-reduced-motion: no-preference) {
  .u046-nav { animation: u046-open .6s cubic-bezier(.2,.8,.2,1); }
  .u046 [data-choice] { transition: background-color .2s, color .2s; }
  .u046-nav [data-choice] > :last-child { transition: transform .4s cubic-bezier(.34,1.45,.64,1); }
  .u046-nav [data-choice]:is(:hover, :focus-visible) > :last-child { transform: translateX(4px); }
}
@keyframes u046-open { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0); } }
</style>
