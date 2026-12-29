<script setup lang="ts">
// 搜索结果行（ADR-0049 决策 6）：
// 后端给的是**源串命中窗口**，投影与高亮在端上做 —— 投影走 ADR-0044 的 markdownToPlainText
// （与渲染同源的解析器投影，不是正则剥标记），高亮在投影后的纯文本上重新定位关键词。
import { computed } from 'vue'
import type { IconName } from '@/icons/registry'
import UiIcon from '@/components/ui/UiIcon.vue'
import { markdownToPlainText } from '@/utils/markdownText'
import type { SearchItem } from '@/api/search'

const props = defineProps<{ item: SearchItem; keyword: string }>()

interface Segment {
  text: string
  hit: boolean
}

const TYPE_ICONS: Record<string, IconName> = {
  course: 'book-open',
  chapter: 'file-text',
  question: 'circle-question',
  content: 'sticky-note',
  topic: 'message-square'
}

function split(text: string, keyword: string): Segment[] {
  const plain = text ?? ''
  const kw = keyword.trim()
  if (!plain) return []
  if (!kw) return [{ text: plain, hit: false }]
  const lower = plain.toLowerCase()
  const needle = kw.toLowerCase()
  const out: Segment[] = []
  let cursor = 0
  for (;;) {
    const idx = lower.indexOf(needle, cursor)
    if (idx < 0) break
    if (idx > cursor) out.push({ text: plain.slice(cursor, idx), hit: false })
    out.push({ text: plain.slice(idx, idx + needle.length), hit: true })
    cursor = idx + needle.length
  }
  if (cursor < plain.length) out.push({ text: plain.slice(cursor), hit: false })
  return out
}

const snippetText = computed(() => markdownToPlainText(props.item.snippet || props.item.summary || ''))
const titleSegments = computed(() => split(props.item.title ?? '', props.keyword))
const snippetSegments = computed(() => split(snippetText.value, props.keyword))
const typeIcon = computed<IconName>(() => TYPE_ICONS[props.item.type] ?? 'search')

/** 命中位置标注：论坛主题的命中落在回复里时必须说清，否则点进去找不到关键词 */
const hitLabel = computed(() => (props.item.hit_field === 'reply' ? '命中在回复' : ''))
</script>

<template>
  <div class="flex min-w-0 items-start gap-3">
    <span class="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-ctl bg-canvas text-ink-3" aria-hidden="true">
      <UiIcon :name="typeIcon" :size="16" />
    </span>
    <div class="min-w-0 flex-1">
      <div class="flex min-w-0 items-center gap-2">
        <span class="min-w-0 truncate text-sm font-medium text-ink">
          <template v-for="(seg, i) in titleSegments" :key="'t' + i">
            <mark v-if="seg.hit" class="bg-transparent font-semibold text-ui-soft-ink">{{ seg.text }}</mark>
            <template v-else>{{ seg.text }}</template>
          </template>
        </span>
        <UiIcon v-if="hitLabel" name="message-square" :size="14" :label="hitLabel" class="shrink-0 text-ink-3" />
      </div>
      <p v-if="snippetSegments.length > 0" class="mt-1 line-clamp-2 text-sm leading-normal text-ink-3">
        <template v-for="(seg, i) in snippetSegments" :key="'s' + i">
          <mark v-if="seg.hit" class="bg-transparent font-medium text-ink-2">{{ seg.text }}</mark>
          <template v-else>{{ seg.text }}</template>
        </template>
      </p>
    </div>
  </div>
</template>
