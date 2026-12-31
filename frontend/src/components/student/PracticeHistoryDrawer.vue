<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { practiceModeApi, type HistoryItemDTO, type HistoryResultDTO, type PracticeStatsDTO } from '@/api/practiceMode'
import { trainingApi, type TrainingCategoryDTO } from '@/api/training'
import { useAsyncPage } from '@/composables/useAsyncPage'
import { formatDateTime } from '@/utils/format'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiEmptyState from '@/components/ui/UiEmptyState.vue'
import UiPagination from '@/components/ui/UiPagination.vue'
import UiSelect from '@/components/ui/UiSelect.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import UiStatStrip from '@/components/ui/UiStatStrip.vue'
import UiTag from '@/components/ui/UiTag.vue'

const open = defineModel<boolean>({ default: false })
const categoryId = ref<number | 'all' | 'unclassified'>('all')
const categories = ref<TrainingCategoryDTO[]>([])
const records = ref<HistoryItemDTO[]>([])
const stats = ref<PracticeStatsDTO>()
const categoryOptions = computed(() => [
  { label: '全部分类', value: 'all' as const },
  ...categories.value.map(category => ({ label: category.name, value: category.id })),
  { label: '历史未分类', value: 'unclassified' as const }
])

const { firstLoading, loadError, retrying, retry, page, pageSize, total, run, handlePageChange } = useAsyncPage<[HistoryResultDTO, PracticeStatsDTO]>(
  (): Promise<[HistoryResultDTO, PracticeStatsDTO]> => Promise.all([
    practiceModeApi.getHistory({ category_id: categoryId.value, page: page.value, page_size: pageSize.value }),
    practiceModeApi.getStats(categoryId.value)
  ]),
  { filterDeps: [categoryId], apply: ([history, report]) => {
    records.value = history.records
    total.value = history.total
    stats.value = report
  } }
)

const { run: loadCategories } = useAsyncPage(trainingApi.getHistoricalCategories, {
  apply: (data) => { categories.value = data.categories }
})

let categoriesLoaded = false
function loadCategoriesOnce() {
  if (categoriesLoaded) return
  categoriesLoaded = true
  void loadCategories()
}

watch(open, (value) => {
  if (!value) return
  loadCategoriesOnce()
  void run()
}, { immediate: true })

function categoryName(id?: number) {
  return id == null ? '历史未分类' : categories.value.find(category => category.id === id)?.name ?? '—'
}
</script>

<template>
  <el-drawer v-model="open" title="练习记录与统计" size="min(560px, 100%)" append-to-body>
    <div class="flex min-w-0 flex-col gap-4">
      <UiAsyncSection
        :error="loadError"
        :loading="firstLoading"
        :retrying="retrying"
        error-title="练习记录加载失败"
        @retry="retry"
      >
        <template #skeleton>
          <div class="flex flex-col gap-4">
            <div class="rounded-card bg-ui-soft px-4 py-4 sm:px-5">
              <UiSkeleton variant="text" :rows="2" />
            </div>
            <UiSkeleton variant="list" :count="4" />
          </div>
        </template>

        <div class="flex flex-col gap-4">
          <div v-if="stats" class="rounded-card bg-ui-soft px-4 py-4 sm:px-5">
            <UiStatStrip
              :columns="3"
              label="练习统计"
              :items="[
                { key: 'total', label: '作答次数', value: stats.total },
                { key: 'correct', label: '答对次数', value: stats.correct, tone: 'ok' },
                { key: 'accuracy', label: '正确率', value: stats.accuracy, suffix: '%', tone: 'primary' }
              ]"
            />
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <UiSelect
              v-model="categoryId"
              aria-label="练习历史分类"
              placeholder="全部分类"
              filterable
              class="min-w-0 flex-1 sm:max-w-64"
              :options="categoryOptions"
            />
            <span class="ml-auto shrink-0 text-xs tabular-nums text-ink-3">共 {{ total }} 条</span>
          </div>

          <ul v-if="records.length" class="m-0 divide-y divide-line border-y border-line p-0">
            <li v-for="record in records" :key="record.id" class="py-4">
              <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                <UiTag size="small" :tone="record.is_correct ? 'success' : 'danger'" class="shrink-0">{{ record.is_correct ? '答对' : '答错' }}</UiTag>
                <span class="min-w-0 truncate text-sm font-medium text-ink-2">{{ categoryName(record.category_id) }}</span>
                <time :datetime="record.created_at" class="ml-auto shrink-0 text-xs tabular-nums text-ink-3">{{ formatDateTime(record.created_at, '') }}</time>
              </div>
              <p class="m-0 mt-1.5 line-clamp-2 break-words text-sm leading-relaxed text-ink">{{ record.question?.content || '题目 #' + record.question_id }}</p>
            </li>
          </ul>
          <UiEmptyState v-else size="sm" icon="clipboard-list" :description="categoryId === 'all' ? '暂无练习记录' : '当前分类暂无练习记录'" />

          <div v-if="total > pageSize" class="pt-2">
            <UiPagination
              v-model:current-page="page"
              :page-size="pageSize"
              :total="total"
              align="center"
              small
              :show-total="false"
              @current-change="handlePageChange"
            />
          </div>
        </div>
      </UiAsyncSection>
    </div>
  </el-drawer>
</template>
