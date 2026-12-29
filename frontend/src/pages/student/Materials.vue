<template>
  <UiPageShell title="学习资料">
    <template v-if="activeTab === 'material'" #toolbar>
      <UiSelect
        v-model="courseFilter"
        placeholder="全部课程"
        clearable
        filterable
        class="w-full sm:w-[280px]"
        aria-label="课程筛选"
        @change="handleFilterChange"
        :options="courses.map((course) => ({ label: course.name, value: course.course_id }))"
      />
    </template>

    <el-tabs v-model="activeTab" class="materials-tabs">
      <el-tab-pane label="课程资料" name="material" />
      <el-tab-pane label="学员投稿" name="contribution" />
    </el-tabs>

    <template v-if="activeTab === 'material'">
      <UiAsyncSection
        :error="loadError"
        :loading="firstLoading"
        :empty="isEmpty"
        :retrying="retrying"
        error-title="资料加载失败"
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
            v-for="item in materials"
            :key="item.file_id"
            class="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0"
          >
            <span class="grid size-9 shrink-0 place-items-center rounded-ctl bg-ui-soft text-ui-soft-ink" aria-hidden="true">
              <UiIcon :name="typeConfig(item.content_type).icon" :size="18" />
            </span>
            <div class="flex min-w-0 flex-1 flex-col gap-0.5">
              <span class="truncate text-sm font-medium text-ink">{{ item.file_name }}</span>
              <span class="truncate text-xs text-ink-3">
                {{ item.course_name }}<template v-if="item.chapter_title"> · {{ item.chapter_title }}</template>
                · {{ formatSize(item.file_size) }} · {{ formatLocaleDateTime(item.created_at || '') }}
              </span>
            </div>
            <UiButton variant="secondary" size="small" icon="download" class="shrink-0" @click="download(item)">
              下载
            </UiButton>
          </li>
        </UiList>

        <template #empty>
          <UiList empty empty-text="暂无学习资料" />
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
    </template>

    <ContributionTab v-else />
  </UiPageShell>
</template>

<script setup lang="ts">
import type { IconName } from '@/icons/registry'
import UiIcon from '@/components/ui/UiIcon.vue'
import { ref, onMounted } from 'vue'
import { materialApi, type MaterialItem } from '@/api/material'
import { courseApi, type CourseSummary } from '@/api/course'
import { resolveFileUrl } from '@/utils/fileUrl'
import { formatFileSize as formatSize, formatLocaleDateTime } from '@/utils/format'
import { useAsyncPage } from '@/composables/useAsyncPage'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiList from '@/components/ui/UiList.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiPagination from '@/components/ui/UiPagination.vue'
import UiSelect from '@/components/ui/UiSelect.vue'
import ContributionTab from './ContributionTab.vue'

const activeTab = ref<'material' | 'contribution'>('material')

const materials = ref<MaterialItem[]>([])
const courseFilter = ref<number | undefined>(undefined)
const courses = ref<CourseSummary[]>([])

// 三态 + 分页三件套收编（#388）。
const {
  firstLoading,
  loadError,
  retrying,
  retry: retryLoad,
  isEmpty,
  page: currentPage,
  pageSize,
  total,
  run: loadMaterials,
  handlePageChange
} = useAsyncPage(async () => {
  const res = await materialApi.list({
    course_id: courseFilter.value,
    page: currentPage.value,
    page_size: pageSize.value
  })
  return res
}, {
  apply: (res) => {
    materials.value = res.materials || []
    total.value = res.total || 0
  },
  itemsRef: materials,
  credentialScoped: false,
  facets: [{ load: () => loadCourses() }]
})

const TYPE_CONFIG: Record<string, { label: string; icon: IconName; color: string; bg: string }> = {
  document: { label: '文档', icon: 'file-text', color: 'var(--color-primary-soft-ink)', bg: 'var(--color-primary-soft)' },
  video: { label: '视频', icon: 'video', color: 'var(--color-primary-soft-ink)', bg: 'var(--color-primary-soft)' },
  ppt: { label: 'PPT', icon: 'file-text', color: 'var(--color-primary-soft-ink)', bg: 'var(--color-primary-soft)' },
  image: { label: '图片', icon: 'image', color: 'var(--color-primary-soft-ink)', bg: 'var(--color-primary-soft)' }
}

function typeConfig(contentType?: string) {
  return TYPE_CONFIG[contentType || 'document'] || TYPE_CONFIG.document
}

async function loadCourses() {
  try {
    // 课程筛选选项（页大小取大值覆盖全部课程）
    const res = await courseApi.getCourses({
      page: 1,
      page_size: 100
    })
    courses.value = res.courses || []
  } catch (e) {
    console.error('加载课程列表失败:', e)
  }
}

function handleFilterChange() {
  currentPage.value = 1
  loadMaterials()
}

function download(item: MaterialItem) {
  window.open(resolveFileUrl(item.file_url), '_blank')
}

// 课程选项（facet）由 useAsyncPage 首装随列表一起拉起（票 10），页面这里只剩列表本体一条装载
onMounted(loadMaterials)
</script>
