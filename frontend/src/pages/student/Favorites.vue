<template>
  <UiPageShell title="我的收藏">
    <template #toolbar>
      <UiSegmentTabs
        aria-label="收藏类型"
        :model-value="activeType"
        :options="typeTabOptions"
        @update:model-value="(v: string) => { activeType = v as 'all' | FavoriteTargetType; handleTabChange() }"
      />
      <UiSegmentTabs
        v-if="categoryOptions.length > 1 && categoryOptions.length <= 5"
        aria-label="收藏分类"
        :model-value="String(categoryId)"
        :options="categoryOptions.map(o => ({ label: o.label, value: String(o.value) }))"
        @update:model-value="value => { categoryId = value === 'all' ? 'all' : Number(value); handleTabChange() }"
      />
      <UiSelect v-else filterable v-model="categoryId" aria-label="收藏分类" class="w-[190px]" :options="categoryOptions" @change="handleTabChange" />
    </template>

    <UiAsyncSection
      :error="loadError"
      :loading="firstLoading"
      :empty="isEmpty"
      :retrying="retrying"
      error-title="收藏加载失败"
      @retry="retryLoad"
    >
      <template #skeleton>
        <UiList>
          <li v-for="i in 5" :key="i" class="border-b border-line px-4 py-3 last:border-b-0">
            <UiSkeleton variant="text" :rows="2" />
          </li>
        </UiList>
      </template>

      <UiList>
        <li
          v-for="item in favorites"
          :key="item.favorite_id"
          class="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0"
        >
          <RouterLink
            v-if="itemTarget(item)"
            :to="itemTarget(item)!"
            class="flex min-w-0 flex-1 items-center gap-3 rounded-ctl text-ink no-underline hover:text-ui-soft-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-500"
          >
            <el-image
              v-if="item.cover"
              :src="resolveFileUrl(item.cover)"
              fit="cover"
              class="h-12 w-16 shrink-0 rounded-ctl object-cover"
            >
              <template #error>
                <div class="flex h-12 w-16 shrink-0 items-center justify-center rounded-ctl bg-ui-soft text-xl font-semibold text-ui-soft-ink">
                  {{ typeLabel(item.target_type).charAt(0) }}
                </div>
              </template>
            </el-image>
            <div v-else class="flex h-12 w-16 shrink-0 items-center justify-center rounded-ctl bg-ui-soft text-xl font-semibold text-ui-soft-ink">
              {{ typeLabel(item.target_type).charAt(0) }}
            </div>

            <div class="flex min-w-0 flex-1 flex-col gap-1">
              <div class="flex min-w-0 items-center gap-2">
                <UiTag size="small" :tone="typeTagColor(item.target_type)" effect="plain">
                  {{ typeLabel(item.target_type) }}
                </UiTag>
                <span class="truncate text-sm font-medium text-ink">
                  {{ item.title || `${typeLabel(item.target_type)} #${item.target_id}` }}
                </span>
              </div>
              <span v-if="item.created_at" class="text-xs text-ink-3">{{ formatLocaleDateTime(item.created_at) }}</span>
            </div>
          </RouterLink>
          <div v-else class="flex min-w-0 flex-1 items-center gap-3">
            <el-image
              v-if="item.cover"
              :src="resolveFileUrl(item.cover)"
              fit="cover"
              class="h-12 w-16 shrink-0 rounded-ctl object-cover"
            >
              <template #error>
                <div class="flex h-12 w-16 shrink-0 items-center justify-center rounded-ctl bg-ui-soft text-xl font-semibold text-ui-soft-ink">
                  {{ typeLabel(item.target_type).charAt(0) }}
                </div>
              </template>
            </el-image>
            <div v-else class="flex h-12 w-16 shrink-0 items-center justify-center rounded-ctl bg-ui-soft text-xl font-semibold text-ui-soft-ink">
              {{ typeLabel(item.target_type).charAt(0) }}
            </div>

            <div class="flex min-w-0 flex-1 flex-col gap-1">
              <div class="flex min-w-0 items-center gap-2">
                <UiTag size="small" :tone="typeTagColor(item.target_type)" effect="plain">
                  {{ typeLabel(item.target_type) }}
                </UiTag>
                <span class="truncate text-sm font-medium text-ink">
                  {{ item.title || `${typeLabel(item.target_type)} #${item.target_id}` }}
                </span>
              </div>
              <span v-if="item.created_at" class="text-xs text-ink-3">{{ formatLocaleDateTime(item.created_at) }}</span>
            </div>
          </div>

          <UiButton variant="text" size="small" class="shrink-0" @click="removeFavorite(item)">移除</UiButton>
        </li>
      </UiList>

      <template #empty>
        <UiList empty empty-text="暂无收藏" />
      </template>
    </UiAsyncSection>

    <div v-if="total > pageSize" class="flex justify-center">
      <UiPagination
        v-model:current-page="currentPage"
        :page-size="pageSize"
        :total="total"
        @current-change="handlePageChange"
      />
    </div>
  </UiPageShell>
</template>

<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import { favoriteApi, type FavoriteItem, type FavoriteTargetType } from '@/api/favorite'
import { trainingApi, type TrainingCategoryDTO } from '@/api/training'
import { contentObjectByKey, favoriteTabContentObjects, type ContentObjectTarget } from '@/config/contentObjects'
import { resolveFileUrl } from '@/utils/fileUrl'
import { formatLocaleDateTime } from '@/utils/format'
import { useAsyncPage } from '@/composables/useAsyncPage'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiList from '@/components/ui/UiList.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiSegmentTabs from '@/components/ui/UiSegmentTabs.vue'
import UiPagination from '@/components/ui/UiPagination.vue'
import { useConfirm } from '@/composables/useConfirm'
import UiTag from '@/components/ui/UiTag.vue'
import UiSelect from '@/components/ui/UiSelect.vue'

const favorites = ref<FavoriteItem[]>([])
const activeType = ref<'all' | FavoriteTargetType>('all')
const categoryId = ref<number | 'all'>('all')
const categories = ref<TrainingCategoryDTO[]>([])
const categoryOptions = computed(() => [
  { label: '全部分类', value: 'all' },
  ...categories.value.map(category => ({ label: category.name, value: category.id }))
])

// 三态 + 分页三件套收编（#388）
const {
  firstLoading,
  loadError,
  retrying,
  retry: retryLoad,
  isEmpty,
  page: currentPage,
  pageSize,
  total,
  run: loadFavorites,
  handlePageChange
} = useAsyncPage(async () => {
  const res = await favoriteApi.list({
    target_type: activeType.value === 'all' ? undefined : activeType.value,
    page: currentPage.value,
    page_size: pageSize.value,
    category_id: categoryId.value
  })
  return res
}, {
  apply: (res) => {
    favorites.value = res.favorites || []
    total.value = res.total || 0
  }, itemsRef: favorites })

// 种类 → 称谓/标签色/tab/落点全部派生自内容对象声明表（票 2，#1168）。
// 收藏 tab 的「内容精选刻意不补」裁定（#1132）住在表的 inFavoriteTab 槽（理由见 contentObjects.ts）。
const typeTabOptions = [
  { label: '全部', value: 'all' },
  ...favoriteTabContentObjects().map(o => ({ label: o.label, value: o.favoriteTargetType }))
]

function typeLabel(type: string) {
  return contentObjectByKey(type)?.label || type
}

function typeTagColor(type: string) {
  return contentObjectByKey(type)?.tone || 'info'
}

// 落点装配在表里（与 SearchPage 同一事实源）；章节的所属课程由 FavoriteDTO.course_id 给出（#1089），
// 缺失即无落点 → 条目不可点（不猜、不乱跳）。
function itemTarget(item: FavoriteItem): ContentObjectTarget | null {
  const o = contentObjectByKey(item.target_type)
  return o ? o.to({ id: item.target_id, parentId: item.course_id }) : null
}

function handleTabChange() {
  currentPage.value = 1
  loadFavorites()
}

async function removeFavorite(item: FavoriteItem) {
  try {
    await useConfirm().confirmDanger('确定移除该收藏吗？', '移除收藏', { type: 'warning' })
  } catch {
    return
  }
  try {
    await favoriteApi.remove(item.favorite_id)
    ElMessage.success('已移除')
    // 当前页删空时回退一页（保持至少第 1 页）
    const remain = favorites.value.length - 1
    if (remain === 0 && currentPage.value > 1) {
      currentPage.value -= 1
    }
    loadFavorites()
  } catch (e) {
    console.error('移除收藏失败:', e)
    /* 错误已由拦截器提示 */
  }
}

const { run: loadCategories } = useAsyncPage(trainingApi.getCategories, {
  apply: (data) => { categories.value = data.categories }
})

onMounted(() => {
  void loadCategories()
  void loadFavorites()
})
</script>
