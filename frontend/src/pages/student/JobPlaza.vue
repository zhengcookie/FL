<!-- Lucian UX/UI Prompt #019 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#019 -->
<template>
  <UiPageShell title="职位广场">
    <template #actions><StudentRelatedLinks group="jobs" /></template>
    <template #toolbar>
      <div class="flex w-full min-w-0 flex-col gap-4">
        <div v-if="positions.length" class="flex flex-wrap gap-2" role="group" aria-label="岗位筛选">
          <button v-for="job in visiblePositions" :key="job.position_id ?? 'all'" type="button"
            class="u019-chip" :aria-pressed="filters.position_id === job.position_id"
            @click="filters.position_id = job.position_id; applyFilters()">
            <span aria-hidden="true"><UiIcon name="check" :size="16" /></span>{{ job.name }}
          </button>
          <UiButton v-if="positions.length > 5" variant="ghost" :aria-expanded="moreJobs" @click="moreJobs = !moreJobs">
            {{ moreJobs ? '收起' : '更多岗位' }}
          </UiButton>
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <UiInput v-model="filters.region" placeholder="地区" aria-label="地区" clearable class="!w-36" @change="applyFilters" />
          <UiButton variant="ghost" :aria-expanded="advanced" @click="advanced = !advanced">
            薪资与经验{{ extraCount ? ' (' + extraCount + ')' : '' }}
            <UiIcon name="chevron-down" :size="15" :class="{ 'rotate-180': advanced }" />
          </UiButton>
          <UiButton v-if="hasFilters" size="small" variant="text" @click="clearFilters">清空筛选</UiButton>
        </div>
        <div v-if="advanced" class="flex flex-wrap items-center gap-3">
          <div class="flex max-w-full items-center gap-2">
            <UiInput v-model.number="filters.salary_min" aria-label="最低薪资" placeholder="最低薪资" type="number" :min="0" clearable class="!w-32" @change="applyFilters" />
            <span class="text-sm text-ink-3">至</span>
            <UiInput v-model.number="filters.salary_max" aria-label="最高薪资" placeholder="最高薪资" type="number" :min="0" clearable class="!w-32" @change="applyFilters" />
          </div>
          <UiInput v-model="filters.experience" aria-label="经验要求" placeholder="经验要求" clearable class="!w-40" @change="applyFilters" />
        </div>
      </div>
    </template>

    <!-- 空态 / 错误态（+retry）/ 首屏骨架：判据与互斥由 useAsyncPage + UiAsyncSection 负责（#1101） -->
    <UiAsyncSection
      :error="loadError"
      :loading="firstLoading"
      :empty="isEmpty"
      :retrying="retrying"
      error-title="职位加载失败"
      @retry="handleRetry"
    >
      <template #empty>
        <UiEmptyState v-if="hasFilters" icon="search" title="没有符合筛选条件的职位" action-text="查看全部职位" @action="clearFilters" />
        <UiEmptyState v-else icon="building-2" title="暂无招聘中的职位">
          <UiButton v-if="canResume" tag="RouterLink" :to="href('StudentResume')" variant="secondary">查看我的简历</UiButton>
        </UiEmptyState>
      </template>

      <!-- 首屏才骨架（追加时旧列表原地保持——原 loading && items.length === 0 的口径） -->
      <template #skeleton>
        <UiSkeleton v-if="items.length === 0" variant="list" :count="4" />
      </template>

      <div class="divide-y divide-line border-t border-line">
        <router-link
          v-for="item in items"
          :key="String(item.id)"
          :to="href('JobDetail', { id: String(item.id) })"
          class="group grid gap-x-6 gap-y-2 py-6 no-underline transition-colors hover:bg-canvas sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline sm:px-3"
        >
          <div class="flex flex-wrap items-baseline gap-2">
            <h2 class="m-0 min-w-0 break-words text-lg font-semibold text-ink group-hover:text-ui-soft-ink">{{ item.title }}</h2>
            <UiTag v-if="item.apply_state === 'applied'" tone="success" size="small">已投递</UiTag>
            <UiTag v-else-if="item.apply_state === 'not_hired'" tone="neutral" size="small">未录用</UiTag>
          </div>
          <strong class="text-xl tabular-nums text-ui-soft-ink sm:text-right">{{ item.salary_text }}</strong>
          <div class="flex min-w-0 flex-wrap gap-x-4 gap-y-1 break-words text-sm text-ink-2">
            <span v-if="item.company_name" class="inline-flex min-w-0 items-center gap-1.5 break-words">
              <UiIcon name="building-2" :size="16" class="shrink-0" />{{ item.company_name }}
            </span>
            <span v-if="item.region">{{ item.region }}</span>
            <span v-if="item.position_name">{{ item.position_name }}</span>
            <span v-if="item.experience_req">经验：{{ item.experience_req }}</span>
          </div>
          <time class="text-xs text-ink-3 sm:text-right">{{ item.published_at.slice(0, 10) }}</time>
        </router-link>
      </div>
    </UiAsyncSection>

    <!-- 加载更多（#493）：每批 20，不足一批即到底 -->
    <div v-if="hasMore" class="flex justify-center">
      <UiButton :loading="loadingMore" @click="loadMore">加载更多</UiButton>
    </div>
    <div v-else-if="items.length > 0" class="text-center text-xs text-ink-3 pb-2">没有更多了</div>
  </UiPageShell>
</template>

<script setup lang="ts">
import StudentRelatedLinks from '@/components/student/StudentRelatedLinks.vue'
import { studentLinksKey } from '@/components/student/useStudentNavigation'
import { computed, inject, ref, reactive, onMounted } from 'vue'
import { href } from '@/config/pages'
import { jobApi, type JobPosting } from '@/api/job'
import { positionApi } from '@/api/position'
import { useAsyncPage } from '@/composables/useAsyncPage'
import UiButton from '@/components/ui/UiButton.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import UiEmptyState from '@/components/ui/UiEmptyState.vue'
import UiTag from '@/components/ui/UiTag.vue'
import UiInput from '@/components/ui/UiInput.vue'
import UiIcon from '@/components/ui/UiIcon.vue'

const links = inject(studentLinksKey, null)
const canResume = computed(() => links?.value.some(link => link.routeName === 'StudentResume'))
const items = ref<JobPosting[]>([])
const BATCH = 20

interface PositionItem {
  position_id: number
  name: string
}

const positions = ref<PositionItem[]>([])

const filters = reactive<{
  position_id: number | null
  region: string
  salary_min: number | null
  salary_max: number | null
  experience: string
}>({
  position_id: null,
  region: '',
  salary_min: null,
  salary_max: null,
  experience: ''
})

/** 生效筛选快照（#1101）：控件 @change 时快照一次，由 filterDeps 触发重置重装。 */
const applied = reactive({ ...filters })

const moreJobs = ref(false)
const advanced = ref(false)
const visiblePositions = computed(() => [
  { name: '全部岗位', position_id: null },
  ...positions.value.filter((job, i) => moreJobs.value || i < 5 || job.position_id === filters.position_id)
])
const extraCount = computed(() => [applied.salary_min, applied.salary_max, applied.experience].filter(v => v != null && v !== '').length)

const hasFilters = computed(() => Boolean(extraCount.value || applied.region || applied.position_id))

function clearFilters() {
  Object.assign(filters, { position_id: null, region: '', salary_min: null, salary_max: null, experience: '' })
  applyFilters()
}

function applyFilters(): void {
  Object.assign(applied, filters, {
    salary_min: Number.isFinite(filters.salary_min) ? filters.salary_min : null,
    salary_max: Number.isFinite(filters.salary_max) ? filters.salary_max : null
  })
}

function buildParams(page: number) {
  const params: any = { page, page_size: BATCH }
  if (applied.position_id) params.position_id = applied.position_id
  if (applied.region) params.region = applied.region
  if (applied.salary_min != null) params.salary_min = applied.salary_min
  if (applied.salary_max != null) params.salary_max = applied.salary_max
  if (applied.experience) params.experience = applied.experience
  return params
}

// 招聘域不受证件过滤（client.ts 注入豁免同口径），不随切换重置 load-more 累积列表（#604 opt-out）。
// 追加式分页（#493）+「筛选变化 → 清空累积并回第 1 批」都收在 useAsyncPage（#1101）：
// filterDeps 任一轴变化即清空 + 回第 1 批 + 重装，页面不再手写 resetAndLoad / loadMore / hasMore。
const {
  firstLoading,
  loadError,
  retrying,
  retry: handleRetry,
  isEmpty,
  hasMore,
  loadingMore,
  loadMore,
  run: load
} = useAsyncPage(
  async (page) => jobApi.listPublicJobs(buildParams(page ?? 1)),
  {
    credentialScoped: false,
    mode: 'append',
    batchSize: BATCH,
    itemsRef: items,
    // 生效的筛选快照：控件 @change（失焦/回车/选中）时更新一次，filterDeps 看它，
    // 于是「筛选变化 → 清空累积 + 回第 1 批」成为声明式单点，且不多发半成品请求。
    filterDeps: [
      () => applied.position_id,
      () => applied.region,
      () => applied.salary_min,
      () => applied.salary_max,
      () => applied.experience
    ]
  }
)

onMounted(async () => {
  try {
    const res = await positionApi.listPublic({ silent: true })
    positions.value = res?.positions || []
  } catch {}
  load()
})
</script>

<style scoped>
.u019-chip {
  display: inline-flex;
  align-items: center;
  min-height: 42px;
  padding: 0 16px;
  border: 0;
  border-radius: var(--radius-full);
  color: var(--color-text-secondary);
  background: var(--color-bg-page);
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}
.u019-chip:hover { color: var(--color-primary-soft-ink); background: var(--color-primary-soft); }
.u019-chip[aria-pressed="true"] { background: var(--color-text-primary); color: var(--color-bg-card); padding-left: 12px; }
.u019-chip span { display: grid; width: 0; opacity: 0; overflow: hidden; }
.u019-chip[aria-pressed="true"] span { width: 18px; margin-right: 6px; opacity: 1; }
@media (prefers-reduced-motion: no-preference) {
  .u019-chip span { transition: width .45s cubic-bezier(.34,1.45,.64,1), margin .45s cubic-bezier(.34,1.45,.64,1), opacity .25s; }
  .u019-chip:active { transform: scale(.94); }
}
</style>
