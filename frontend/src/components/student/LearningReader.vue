<template>
  <div ref="reader" class="flex h-dvh flex-col overflow-hidden bg-panel text-ink">
    <header class="flex shrink-0 items-center gap-2 border-b border-line bg-panel px-3 py-2 md:px-5"
      :class="{ 'max-md:hidden': hidden, 'md:hidden': focus }">
      <UiIconButton icon="arrow-left" label="返回" size="sm" variant="ghost" @click="$emit('back')" />
      <div class="hidden md:block">
        <UiButton variant="text" :aria-expanded="left" @click="left = !left">目录</UiButton>
      </div>
      <strong class="min-w-0 flex-1 truncate text-base">{{ course }}</strong>
      <LearningRing v-if="content" :value="progress" label="本章阅读进度" />
      <span v-if="active >= 0" class="shrink-0 text-sm tabular-nums text-ink-2">第 {{ active + 1 }} / {{ chapters.length }} 章</span>
      <div v-if="headings.length" class="hidden md:block">
        <UiButton variant="text" @click="toggleOutline">本章导航</UiButton>
      </div>
      <div class="hidden md:block">
        <UiButton variant="text" icon="settings" aria-label="阅读设置" @click="panel = 'settings'" />
      </div>
      <div class="hidden md:block"><UiButton variant="ghost" @click="toggleFocus">专注阅读</UiButton></div>
    </header>
    <div v-if="content" class="h-1 shrink-0 bg-canvas" aria-hidden="true">
      <div class="h-full bg-ui-600" :style="{ width: progress + '%' }" />
    </div>
    <div class="flex min-h-0 flex-1">
      <aside v-if="left && !focus" class="hidden w-60 shrink-0 overflow-y-auto border-r border-line p-4 md:block xl:w-72">
        <ReadingNav title="课程目录" numbered :items="chapters" :active="active" @select="selectChapter" />
      </aside>
      <main ref="view" class="min-w-0 flex-1 overflow-y-auto overscroll-contain" :style="{ '--text-reading': sizes[size] }"
        @scroll.passive="scroll" @click="tap">
        <div class="mx-auto w-full max-w-[1024px] px-4 pb-24 pt-5 md:px-8 md:py-10">
          <slot />
        </div>
      </main>
      <aside v-if="right && headings.length && !focus" class="hidden w-56 shrink-0 overflow-y-auto border-l border-line p-4 xl:block">
        <ReadingNav title="本章导航" :items="headings" :active="current" @select="jump" />
      </aside>
    </div>
    <div v-if="focus" class="fixed right-4 top-3 z-10"><UiButton @click="toggleFocus">退出专注</UiButton></div>
    <footer v-if="!hidden" class="flex shrink-0 items-center justify-evenly border-t border-line bg-panel py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden">
      <UiButton variant="text" @click="panel = 'nav'">目录</UiButton>
      <UiButton variant="text" :disabled="!previous" @click="$emit('navigate', previous!)">上一章</UiButton>
      <UiButton variant="text" :disabled="!next" @click="$emit('navigate', next!)">下一章</UiButton>
      <UiButton variant="text" @click="panel = 'settings'">设置</UiButton>
    </footer>
    <ElDrawer :model-value="!!panel" :title="panel === 'settings' ? '阅读设置' : '目录与导航'"
      size="min(88vw, 360px)" :append-to-body="false" @close="panel = ''">
      <div v-if="panel === 'settings'" class="space-y-6">
        <div class="flex items-center justify-between">
          <UiButton :disabled="size === 0" @click="size--">减小字号</UiButton>
          <span :style="{ fontSize: sizes[size] }">示例</span>
          <UiButton :disabled="size === sizes.length - 1" @click="size++">增大字号</UiButton>
        </div>
        <div class="flex items-center justify-between">外观<ThemeToggle variant="ghost" /></div>
        <UiButton @click="toggleFocus">{{ focus ? '退出专注' : '全屏专注阅读' }}</UiButton>
      </div>
      <div v-else class="space-y-6">
        <ReadingNav v-if="headings.length" title="本章导航" :items="headings" :active="current" @select="selectHeading" />
        <ReadingNav title="课程目录" numbered :items="chapters" :active="active" @select="selectChapter" />
      </div>
    </ElDrawer>
    <ElImageViewer v-if="preview" hide-on-click-modal :url-list="[preview]" @close="preview = ''" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onBeforeUnmount } from 'vue'
import { ElDrawer, ElImageViewer } from 'element-plus'
import ThemeToggle from '@/components/ui/ThemeToggle.vue'
import UiButton from '@/components/ui/UiButton.vue'
import LearningRing from './LearningRing.vue'
import UiIconButton from '@/components/ui/UiIconButton.vue'
import ReadingNav from './ReadingNav.vue'
import { useReadingPosition } from './useReadingPosition'
import './reading.css'

const props = defineProps<{
  course: string
  chapters: { chapter_id: number; title: string }[]
  chapter: number
  content: string
  previous?: number | null
  next?: number | null
}>()
const emit = defineEmits<{ navigate: [id: number]; back: [] }>()
const view = ref<HTMLElement | null>(null)
const reader = ref<HTMLElement | null>(null)
const active = computed(() => props.chapters.findIndex(item => item.chapter_id === props.chapter))
const { headings, current, progress, track, jump } = useReadingPosition(view, () => props.chapter, () => props.content)
const left = ref(true)
const right = ref(true)
const hidden = ref(false)
const focus = ref(false)
const panel = ref('')
const preview = ref('')
const sizes = ['var(--text-sm)', 'var(--text-base)', 'var(--text-lg)', 'var(--text-xl)']
const size = ref(1)

function toggleOutline() {
  if (matchMedia('(min-width: 80rem)').matches) right.value = !right.value
  else panel.value = 'nav'
}
function selectHeading(index: number) {
  panel.value = ''
  jump(index)
}
function selectChapter(index: number) {
  panel.value = ''
  const item = props.chapters[index]
  if (item) emit('navigate', item.chapter_id)
}
function scroll() {
  track()
  if (view.value && view.value.scrollTop > 10 && matchMedia('(max-width: 767px)').matches) hidden.value = true
}
function tap(event: MouseEvent) {
  const target = event.target
  if (!(target instanceof Element) || target.closest('a,button,input,textarea,video,select,[role="button"]')) return
  if (target instanceof HTMLImageElement && target.closest('.markdown-body')) {
    preview.value = target.currentSrc || target.src
    return
  }
  if (matchMedia('(max-width: 767px)').matches && window.getSelection()?.isCollapsed !== false) hidden.value = !hidden.value
}
async function toggleFocus() {
  panel.value = ''
  focus.value = !focus.value
  hidden.value = focus.value
  try {
    if (focus.value) await reader.value?.requestFullscreen?.()
    else if (document.fullscreenElement) await document.exitFullscreen()
  } catch { return }
}
function fullscreenChanged() {
  if (!document.fullscreenElement) focus.value = hidden.value = false
}
document.addEventListener('fullscreenchange', fullscreenChanged)
onBeforeUnmount(() => document.removeEventListener('fullscreenchange', fullscreenChanged))
</script>
