<!-- Lucian UX/UI Prompt #044 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#044 -->
<template>
  <UiPageShell title="我的笔记" class="mx-auto max-w-4xl">
    <template #actions>
      <UiButton variant="primary" size="small" @click="openCreate">新建笔记</UiButton>
    </template>
    <template #toolbar>
      <LearningSwitch aria-label="笔记类型" :model-value="scope" :options="scopeOptions" @update:model-value="handleScopeChange" />
    </template>

    <UiAsyncSection
      :error="loadError"
      :loading="firstLoading"
      :empty="isEmpty"
      :retrying="retrying"
      error-title="笔记加载失败"
      @retry="retryLoad"
    >
      <template #skeleton>
        <UiList>
          <li v-for="i in 4" :key="i" class="border-b border-line px-4 py-3 last:border-b-0">
            <UiSkeleton variant="text" :rows="3" />
          </li>
        </UiList>
      </template>

      <ul class="m-0 list-none divide-y divide-line border-t border-line p-0">
        <li v-for="n in notes" :key="n.id" class="py-6 sm:py-7">
          <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm text-ink-2">
            <time :datetime="n.updated_at" class="tabular-nums">{{ formatDateTime(n.updated_at) }}</time>
            <UiButton v-if="n.question_id" tag="RouterLink"
              :to="href('StudentQuestionDetail', { id: String(n.question_id) })" variant="ghost" size="small"
              class="max-w-full whitespace-normal text-left">{{ questionLabel(n) }}</UiButton>
          </div>
          <h2 class="m-0 mt-3 break-words text-lg font-semibold leading-relaxed text-ink">
            <button v-if="canExpand(n.content)" class="u044-toggle flex min-h-11 w-full cursor-pointer items-center justify-between gap-4 border-0 bg-transparent p-0 text-left hover:text-ui-soft-ink"
              :aria-expanded="expandedId === n.id" :aria-controls="'note-' + n.id"
              @keydown.up.prevent="moveFocus($event, -1)" @keydown.down.prevent="moveFocus($event, 1)"
              @click="expandedId = expandedId === n.id ? null : n.id">
              <span class="min-w-0">{{ expandedId === n.id ? n.content.split('\n')[0] : noteTitle(n.content) }}</span>
              <span aria-hidden="true" class="u044-plus relative size-5 shrink-0 text-ui-soft-ink" />
            </button>
            <template v-else>{{ noteTitle(n.content) }}</template>
          </h2>
          <p v-if="expandedId !== n.id && noteExcerpt(n.content)" class="m-0 mt-2 break-words text-base leading-loose text-ink-2">{{ noteExcerpt(n.content) }}</p>
          <div v-if="canExpand(n.content)" :id="'note-' + n.id" class="u044-body" :aria-hidden="expandedId !== n.id">
            <div class="min-h-0 overflow-hidden">
              <p v-if="noteExcerpt(n.content)" class="m-0 mt-2 whitespace-pre-wrap break-words text-base leading-loose text-ink">{{ n.content.split('\n').slice(1).join('\n') }}</p>
            </div>
          </div>
          <div class="mt-3 flex justify-end gap-3">
            <UiButton variant="ghost" size="small" @click="openEdit(n)">编辑</UiButton>
            <UiButton variant="text" size="small" @click="handleDelete(n)">删除</UiButton>
          </div>
        </li>
      </ul>

      <template #empty>
        <UiList empty :empty-text="emptyText" />
      </template>
    </UiAsyncSection>

    <div v-if="total > pageSize" class="flex justify-center">
      <UiPagination
        v-model:current-page="page"
        :page-size="pageSize"
        :total="total"
        :show-total="false"
        @current-change="handlePageChange"
      />
    </div>

    <UiDialog
      v-model="dialogVisible"
      :title="editingId ? '编辑笔记' : '新建笔记'"
      width="520px"
      confirm-text="保存"
      :confirm-loading="saving"
      @confirm="handleSave"
    >
      <UiInput v-model="draft" type="textarea" :rows="9" placeholder="第一行写标题，换行记录学习要点" :maxlength="2000" show-word-limit />
    </UiDialog>
  </UiPageShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { href } from '@/config/pages'
import { noteApi, type NoteItem, type NoteScope } from '@/api/note'
import { useAsyncPage } from '@/composables/useAsyncPage'
import { useConfirm } from '@/composables/useConfirm'
import { formatDateTime } from '@/utils/format'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiDialog from '@/components/ui/UiDialog.vue'
import UiList from '@/components/ui/UiList.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import UiPagination from '@/components/ui/UiPagination.vue'
import LearningSwitch from './LearningSwitch.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import UiInput from '@/components/ui/UiInput.vue'

// 分段控件的三态口径与后端 scope 参数同名（ADR-0055），不另造端上词表。
const scopeOptions = [
  { label: '全部', value: 'all' },
  { label: '题目笔记', value: 'question' },
  { label: '独立笔记', value: 'standalone' }
]

const scope = ref<NoteScope>('all')
const expandedId = ref<number | null>(null)

function canExpand(content: string) {
  return content.split('\n')[0].trim().length > 40 || content.split('\n').slice(1).join(' ').trim().length > 80 || content.trim().split('\n').length > 2
}

function moveFocus(event: KeyboardEvent, step: number) {
  const current = event.currentTarget as HTMLButtonElement
  const buttons = Array.from(current.closest('ul')!.querySelectorAll<HTMLButtonElement>('.u044-toggle'))
  buttons[(buttons.indexOf(current) + step + buttons.length) % buttons.length]?.focus()
}

const notes = ref<NoteItem[]>([])

const {
  firstLoading,
  loadError,
  retrying,
  retry: retryLoad,
  isEmpty,
  page,
  pageSize,
  total,
  run: loadData,
  handlePageChange
} = useAsyncPage(async () => {
  const res = await noteApi.list({ scope: scope.value, page: page.value, page_size: pageSize.value })
  return res
}, {
  apply: (res) => {
    expandedId.value = null
    notes.value = res?.items || []
    total.value = res?.total || 0
  }, itemsRef: notes })

const emptyText = computed(() => {
  if (scope.value === 'question') return '还没有题目笔记'
  if (scope.value === 'standalone') return '还没有独立笔记'
  return '还没有笔记'
})

/** 正文首行即标题（ADR-0055：不给笔记加 title 列） */
function noteTitle(content: string): string {
  const first = (content || '').split('\n')[0].trim()
  return first.length > 40 ? first.slice(0, 40) + '…' : first
}

/** 首行之后的摘要（单行化，超长截断） */
function noteExcerpt(content: string): string {
  const rest = (content || '').split('\n').slice(1).join(' ').trim()
  return rest.length > 80 ? rest.slice(0, 80) + '…' : rest
}

/** 题目徽标：带回题干摘要时显示摘要，否则退回通用文案 */
function questionLabel(n: NoteItem): string {
  const t = (n.question_content || '').trim()
  if (!t) return '题目笔记'
  return t.length > 18 ? '题目：' + t.slice(0, 18) + '…' : '题目：' + t
}

function handleScopeChange(value: string) {
  if (value === scope.value) return
  scope.value = value as NoteScope
  page.value = 1
  void loadData()
}

// ===== 新建 / 编辑共用同一对话框：editingId 为空即新建独立笔记 =====
const dialogVisible = ref(false)
const saving = ref(false)
const draft = ref('')
const editingId = ref<number | null>(null)

function openCreate() {
  editingId.value = null
  draft.value = ''
  dialogVisible.value = true
}

function openEdit(n: NoteItem) {
  editingId.value = n.id
  draft.value = n.content
  dialogVisible.value = true
}

async function handleSave() {
  const content = draft.value.trim()
  if (!content) {
    ElMessage.warning('笔记内容不能为空')
    return
  }
  saving.value = true
  try {
    if (editingId.value) {
      await noteApi.update(editingId.value, { content })
      ElMessage.success('已保存')
    } else {
      await noteApi.create({ content })
      ElMessage.success('已新建')
    }
    dialogVisible.value = false
    await loadData()
  } catch (e) {
    // 失败保持对话框打开（输入不丢），错误由请求拦截器统一提示
  } finally {
    saving.value = false
  }
}

async function handleDelete(n: NoteItem) {
  try {
    await useConfirm().confirmDanger('确定删除这条笔记？', '提示')
  } catch (e) {
    return // 取消
  }
  try {
    await noteApi.remove(n.id)
    ElMessage.success('已删除')
    await loadData()
  } catch (e) {}
}

onMounted(() => {
  void loadData()
})
</script>

<style scoped>
.u044-toggle { font: inherit; color: inherit; }
.u044-plus::before, .u044-plus::after {
  content: '';
  position: absolute;
  inset: 9px 2px;
  background: currentColor;
}
.u044-toggle[aria-expanded="false"] .u044-plus::after { transform: rotate(90deg); }
.u044-body { display: grid; grid-template-rows: 0fr; }
.u044-body[aria-hidden="false"] { grid-template-rows: 1fr; }
@media (prefers-reduced-motion: no-preference) {
  .u044-body { transition: grid-template-rows .5s cubic-bezier(.2,.8,.2,1); }
  .u044-plus::after { transition: transform .5s cubic-bezier(.34,1.45,.64,1); }
}
</style>
