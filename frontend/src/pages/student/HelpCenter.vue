<template>
  <UiPageShell title="帮助中心">
    <template #toolbar>
      <UiInput v-model="keyword" class="w-full" placeholder="搜索问题关键词" aria-label="搜索问题关键词" clearable />
      <div class="flex w-full flex-wrap items-center gap-1.5">
        <UiButton
          v-for="c in categoryNav"
          :key="c.code"
          size="small"
          :variant="c.active ? 'primary' : 'ghost'"
          @click="selectCategory(c.code)"
        >
          {{ c.title }}
          <span class="ml-1 tabular-nums opacity-70">{{ c.count }}</span>
        </UiButton>
      </div>
    </template>

    <UiAsyncSection
      :error="loadError"
      :loading="firstLoading"
      :empty="isEmpty"
      :retrying="retrying"
      error-title="帮助内容加载失败"
      @retry="retryLoad"
    >
      <template #skeleton>
        <UiSkeleton variant="list" :count="4" />
      </template>

      <UiList v-if="visibleGroups.length">
        <li v-for="g in visibleGroups" :key="g.code" class="border-b border-line last:border-b-0">
          <div v-if="g.title" class="px-4 py-2 text-xs font-semibold text-ink-3">{{ g.title }}</div>
          <el-collapse class="help-collapse">
            <el-collapse-item v-for="e in g.entries" :key="e.id" :title="e.question" :name="String(e.id)">
              <p class="m-0 whitespace-pre-wrap text-sm leading-relaxed text-ink-2">{{ e.answer }}</p>
            </el-collapse-item>
          </el-collapse>
        </li>
      </UiList>
      <UiList v-else empty empty-text="没有匹配的问题" />

      <template #empty>
        <UiList empty empty-text="帮助内容正在准备中" />
      </template>
    </UiAsyncSection>
  </UiPageShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { faqApi, type HelpCenter } from '@/api/faq'
import { useAsyncPage } from '@/composables/useAsyncPage'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiList from '@/components/ui/UiList.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiInput from '@/components/ui/UiInput.vue'

const center = ref<HelpCenter>({ categories: [] })
const keyword = ref('')
// 空串 = 全部分类；搜索时忽略该选择（命中项可能跨分类）
const activeCode = ref('')

const {
  firstLoading,
  loadError,
  retrying,
  retry: retryLoad,
  isEmpty,
  run: loadData
} = useAsyncPage(async () => {
  const res = await faqApi.getHelpCenter()
  return res
}, {
  apply: (res) => {
    center.value = res || { categories: [] }
  }, itemsRef: center })

const categories = computed(() => center.value.categories || [])

/** 端上搜索：问题或答案命中即算（不区分大小写，去首尾空白） */
function matches(question: string, answer: string): boolean {
  const k = keyword.value.trim().toLowerCase()
  if (!k) return true
  return question.toLowerCase().includes(k) || answer.toLowerCase().includes(k)
}

/** 左侧分类导航：条目数按**当前搜索命中数**显示 */
const categoryNav = computed(() => {
  const searching = keyword.value.trim().length > 0
  const countOf = (entries: { question: string; answer: string }[]) =>
    (entries || []).filter((e) => matches(e.question, e.answer)).length
  const total = categories.value.reduce((sum, c) => sum + countOf(c.entries), 0)
  const nav = [{ code: '', title: '全部', count: total, active: activeCode.value === '' && !searching }]
  for (const c of categories.value) {
    nav.push({ code: c.code, title: c.title, count: countOf(c.entries), active: activeCode.value === c.code && !searching })
  }
  return nav
})

/** 右侧展示：搜索中跨分类展示全部命中；否则只展示选中分类 */
const visibleGroups = computed(() => {
  const searching = keyword.value.trim().length > 0
  const groups = categories.value
    .filter((c) => searching || activeCode.value === '' || c.code === activeCode.value)
    .map((c) => ({
      code: c.code,
      title: c.title,
      entries: (c.entries || []).filter((e) => matches(e.question, e.answer))
    }))
    .filter((g) => g.entries.length > 0)
  // 只有一个分类有内容时不重复显示分类标题（搜索命中窄时尤其啰嗦）
  return groups.length === 1 ? [{ ...groups[0], title: '' }] : groups
})

function selectCategory(code: string) {
  activeCode.value = code
  keyword.value = ''
}

onMounted(() => {
  void loadData()
})
</script>

<style scoped>
/* Element Plus 手风琴默认是「上下通栏分隔线 + 无圆角」，与卡片容器重复。
   这里用 :deep() 收掉它自己的边框，让卡片负责外框（AGENTS.md R3：覆盖 EP 外观二选一，此处走 :deep()）。 */
.help-collapse :deep(.el-collapse),
.help-collapse :deep(.el-collapse-item__wrap) {
  border-bottom: none;
}

.help-collapse :deep(.el-collapse-item__header) {
  height: auto;
  min-height: 46px;
  padding: 0 16px;
  border-bottom-color: var(--color-line);
  font-size: var(--text-sm);
  font-weight: var(--font-medium);
  line-height: 1.5;
  color: var(--color-text-primary);
}

.help-collapse :deep(.el-collapse-item:last-child .el-collapse-item__header) {
  border-bottom-color: transparent;
}

.help-collapse :deep(.el-collapse-item__content) {
  padding: 0 16px 14px;
}
</style>
