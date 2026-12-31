<!-- Lucian UX/UI Prompt #044 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#044 -->
<template>
  <UiPageShell title="帮助中心" class="mx-auto max-w-5xl">
    <template #toolbar>
      <div class="flex w-full items-center gap-3 rounded-card bg-canvas px-4 py-3">
        <UiIcon name="search" :size="21" class="shrink-0 text-ink-2" />
        <input v-model="keyword" type="search" placeholder="搜索问题或答案" aria-label="搜索问题关键词"
          class="min-h-9 min-w-0 flex-1 border-0 bg-transparent text-base text-ink placeholder:text-ink-3" @keydown.esc="keyword = ''" />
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

      <div class="grid items-start gap-7 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-12">
        <nav aria-label="帮助分类" class="flex min-w-0 gap-2 overflow-x-auto pb-1 md:flex-col">
          <button v-for="c in categoryNav" :key="c.code" type="button" :aria-pressed="c.active"
            class="flex min-h-11 shrink-0 cursor-pointer items-center justify-between gap-3 rounded-ctl border-0 px-4 py-3 text-left text-sm md:text-base"
            :class="c.active ? 'bg-ui-soft font-semibold text-ui-soft-ink' : 'bg-transparent text-ink-2 hover:bg-canvas'"
            @click="selectCategory(c.code)">
            {{ c.title }} <span class="text-sm tabular-nums">{{ c.count }}</span>
          </button>
        </nav>
        <div ref="answers" class="min-w-0 space-y-9">
          <section v-for="g in visibleGroups" :key="g.code">
            <h2 v-if="g.title" class="m-0 mb-3 text-lg font-semibold text-ui-soft-ink">{{ g.title }}</h2>
            <div v-for="e in g.entries" :key="e.id" class="border-b border-line">
              <button type="button" class="u044 flex min-h-14 w-full cursor-pointer items-start justify-between gap-5 border-0 bg-transparent px-0 py-5 text-left text-base font-medium leading-relaxed text-ink hover:text-ui-soft-ink"
                :aria-expanded="expanded === e.id" :aria-controls="'faq-' + e.id"
                @click="expanded = expanded === e.id ? null : e.id"
                @keydown.down.prevent="move($event, 1)" @keydown.up.prevent="move($event, -1)">
                <span class="min-w-0 break-words">{{ e.question }}
                  <span v-if="expanded !== e.id && excerpt(e.question, e.answer)" class="mt-2 block text-sm font-normal text-ink-2">{{ excerpt(e.question, e.answer) }}</span>
                </span>
                <i aria-hidden="true" class="relative mt-[3px] size-5 shrink-0 text-ui-soft-ink" />
              </button>
              <div :id="'faq-' + e.id" class="u044-body" :aria-hidden="expanded !== e.id">
                <div class="min-h-0 overflow-hidden">
                  <p class="m-0 whitespace-pre-wrap break-words pb-6 text-base leading-loose text-ink-2">{{ e.answer }}</p>
                </div>
              </div>
            </div>
          </section>
          <div v-if="!visibleGroups.length" class="flex flex-col items-center gap-4 py-10 text-ink-2">
            没有匹配的问题
            <UiButton variant="secondary" @click="selectCategory('')">查看全部问题</UiButton>
          </div>
        </div>
      </div>
      <template #empty>
        <UiList empty empty-text="帮助内容正在准备中" />
      </template>
    </UiAsyncSection>
  </UiPageShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { faqApi, type HelpCenter } from '@/api/faq'
import { useAsyncPage } from '@/composables/useAsyncPage'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiList from '@/components/ui/UiList.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiIcon from '@/components/ui/UiIcon.vue'

const expanded = ref<number | null>(null)
const answers = ref<HTMLElement>()

function move(event: KeyboardEvent, step: number) {
  const buttons = Array.from(answers.value?.querySelectorAll<HTMLButtonElement>('.u044') || [])
  const index = buttons.indexOf(event.currentTarget as HTMLButtonElement)
  buttons[(index + step + buttons.length) % buttons.length]?.focus()
}

function excerpt(question: string, answer: string) {
  const term = keyword.value.trim().toLowerCase()
  if (!term || question.toLowerCase().includes(term)) return ''
  const index = answer.toLowerCase().indexOf(term)
  const start = Math.max(0, index - 16)
  const end = index + term.length + 26
  return (start ? '…' : '') + answer.slice(start, end) + (end < answer.length ? '…' : '')
}

const center = ref<HelpCenter>({ categories: [] })
const keyword = ref('')
// 空串 = 全部分类；搜索时忽略该选择（命中项可能跨分类）
const activeCode = ref('')
watch([keyword, activeCode], () => { expanded.value = null })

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
.u044 i::before, .u044 i::after {
  content: '';
  position: absolute;
  inset: 9px 2px;
  background: currentColor;
}
.u044[aria-expanded="false"] i::after { transform: rotate(90deg); }
.u044[aria-expanded="true"] { color: var(--color-primary-soft-ink); }
.u044-body { display: grid; grid-template-rows: 0fr; }
.u044-body[aria-hidden="false"] { grid-template-rows: 1fr; }
@media (prefers-reduced-motion: no-preference) {
  .u044-body { transition: grid-template-rows .5s cubic-bezier(.2,.8,.2,1); }
  .u044 i::after { transition: transform .5s cubic-bezier(.34,1.45,.64,1); }
}
</style>
