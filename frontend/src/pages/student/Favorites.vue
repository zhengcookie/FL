<!-- Lucian UX/UI Prompt #012 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#012 -->
<template>
  <UiPageShell title="我的收藏" class="mx-auto max-w-5xl">
    <template #toolbar>
      <UiSegmentTabs
        aria-label="收藏类型"
        :model-value="activeType"
        :options="typeTabOptions"
        @update:model-value="(v: string) => { activeType = v as 'all' | FavoriteTargetType; handleTabChange() }"
      />
      <StudyChoices v-model="categoryId" label="收藏分类" :items="categoryOptions" @change="handleTabChange" />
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

      <ul class="m-0 list-none divide-y divide-line border-t border-line p-0">
        <li v-for="item in favorites" :key="item.favorite_id" class="flex items-center gap-3 py-5 sm:gap-6 sm:py-6">
          <component :is="itemTarget(item) ? RouterLink : 'div'"
            v-bind="itemTarget(item) ? { to: itemTarget(item) } : {}"
            class="group flex min-w-0 flex-1 items-center gap-3 text-ink no-underline sm:gap-5">
            <CourseCover v-if="item.target_type === 'course'" :src="item.cover ? resolveFileUrl(item.cover) : undefined"
              :title="item.title" class="aspect-video w-20 shrink-0 sm:w-32" />
            <img v-else-if="item.cover && !broken.has(item.cover)" :src="resolveFileUrl(item.cover)" alt=""
              loading="lazy" class="aspect-video w-20 shrink-0 rounded-card object-cover sm:w-32" @error="broken.add(item.cover)" />
            <span v-else class="grid size-12 shrink-0 place-items-center rounded-card bg-ui-soft text-ui-soft-ink sm:size-14">
              <UiIcon :name="typeIcon(item.target_type)" :size="23" />
            </span>
            <div class="min-w-0 flex-1">
              <h2 class="m-0 line-clamp-2 break-words text-base font-semibold leading-relaxed" :class="{ 'group-hover:text-ui-soft-ink': itemTarget(item) }">
                {{ item.title || typeLabel(item.target_type) + ' #' + item.target_id }}
              </h2>
              <div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-2">
                <span>{{ typeLabel(item.target_type) }}</span>
                <time v-if="item.created_at" :datetime="item.created_at">{{ formatLocaleDateTime(item.created_at) }}</time>
              </div>
            </div>
          </component>
          <button class="u012 flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-ctl border-0 bg-transparent px-2 text-sm text-ui-soft-ink hover:bg-ui-soft"
            type="button" :aria-label="'移除收藏 ' + (item.title || typeLabel(item.target_type))" title="移除收藏" @click="removeFavorite(item)">
            <UiIcon name="bookmark" :size="20" aria-hidden="true" />
            <span class="hidden sm:inline">移除</span>
          </button>
        </li>
      </ul>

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
import CourseCover from './CourseCover.vue'
import UiIcon from '@/components/ui/UiIcon.vue'
import type { IconName } from '@/icons/registry'
import UiSegmentTabs from '@/components/ui/UiSegmentTabs.vue'
import UiPagination from '@/components/ui/UiPagination.vue'
import { useConfirm } from '@/composables/useConfirm'
import StudyChoices from '@/pages/student/StudyChoices.vue'

const favorites = ref<FavoriteItem[]>([])
const activeType = ref<'all' | FavoriteTargetType>('all')
const categoryId = ref<number | 'all'>('all')
const categories = ref<TrainingCategoryDTO[]>([])
const categoryOptions = computed(() => [
  { name: '全部分类', id: 'all' as const },
  ...categories.value.map(category => ({ name: category.name, id: category.id }))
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

const broken = ref(new Set<string>())
const icons: Record<string, IconName> = {
  chapter: 'book-open', question: 'square-pen', topic: 'message-square', job: 'building-2'
}
function typeIcon(type: string) {
  return icons[type] ?? 'bookmark'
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

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .u012:is(:hover, :focus-visible) > :first-child { animation: u012-drop .7s cubic-bezier(.2,.8,.2,1); }
}
@keyframes u012-drop {
  30% { transform: translateY(7px) scaleY(.9); }
  60% { transform: translateY(-5px); }
}
</style>
