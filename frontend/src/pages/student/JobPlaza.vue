<template>
  <UiPageShell title="职位广场">
    <template #actions><StudentRelatedLinks group="jobs" /></template>
    <template #toolbar>
    <div class="flex w-full flex-wrap items-center gap-2">
      <UiSelect filterable v-model="filters.position_id" clearable placeholder="岗位" aria-label="岗位筛选" class="!w-40" @change="applyFilters" :options="(positions).map((p) => ({ label: p.name, value: p.position_id }))" />
      <UiInput v-model="filters.region" placeholder="地区" clearable class="!w-32" @change="applyFilters" />
      <UiInput v-model.number="filters.salary_min" placeholder="最低薪资" type="number" clearable class="!w-28" @change="applyFilters" />
      <UiInput v-model.number="filters.salary_max" placeholder="最高薪资" type="number" clearable class="!w-28" @change="applyFilters" />
      <UiInput v-model="filters.experience" placeholder="经验要求" clearable class="!w-28" @change="applyFilters" />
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
        <UiEmptyState description="暂无招聘中的职位" />
      </template>

      <!-- 首屏才骨架（追加时旧列表原地保持——原 loading && items.length === 0 的口径） -->
      <template #skeleton>
        <UiSkeleton v-if="items.length === 0" variant="list" :count="4" />
      </template>

      <div class="divide-y divide-line rounded-card border border-line bg-panel">
        <router-link
          v-for="item in items"
          :key="String(item.id)"
          :to="href('JobDetail', { id: String(item.id) })"
          class="grid gap-x-6 gap-y-2 px-4 py-5 transition-colors hover:bg-canvas sm:grid-cols-[minmax(0,1fr)_auto] sm:px-5"
        >
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="m-0 min-w-0 break-words text-base font-semibold text-ink">{{ item.title }}</h2>
            <UiTag v-if="item.apply_state === 'applied'" tone="success" size="small">已投递</UiTag>
            <UiTag v-else-if="item.apply_state === 'not_hired'" tone="neutral" size="small">未录用</UiTag>
          </div>
          <strong class="text-base tabular-nums text-ui-soft-ink sm:text-right">{{ item.salary_text }}</strong>
          <div class="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
            <span v-if="item.company_name">{{ item.company_name }}</span>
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
import { ref, reactive, onMounted } from 'vue'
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
import UiSelect from '@/components/ui/UiSelect.vue'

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

function applyFilters(): void {
  Object.assign(applied, filters)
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
