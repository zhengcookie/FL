<template>
  <!-- 学员端：内容限宽居中（#1619 起外壳由 SidebarLayout 统一提供顶栏，
       侧栏不再是深色体系，「配色随侧栏 theme」的那套 prop 随之退役）。 -->
  <router-view v-if="route.name === 'ChapterView'" :key="route.path" />
  <SidebarLayout
    v-else
    :menu-items="studentNav"
    content-width="narrow"
  >
    <template #top="{ collapsed }">
      <UiSearchTrigger
        :collapsed="collapsed"
        :shortcut="shortcutLabel"
        @open="openSearch"
      />
    </template>
  </SidebarLayout>
</template>

<script setup lang="ts">
import UiSearchTrigger from '@/components/ui/UiSearchTrigger.vue'
import { onBeforeUnmount, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SidebarLayout from './SidebarLayout.vue'
import { href } from '@/config/pages'
import { roleNavigation } from '@/config/navigation'

const studentNav = roleNavigation.student
const route = useRoute()
const router = useRouter()

/** 平台对应的搜索快捷键提示；不影响实际的 Ctrl/Cmd+K 监听 */
const shortcutLabel = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'

/** 布局级搜索入口（#984）：已在搜索页则直接聚焦（自定义事件），否则带 focus=1 跳过去。 */
function openSearch(): void {
  if (route.path === '/training/search') {
    window.dispatchEvent(new Event('focus-global-search'))
    return
  }
  void router.push({ ...href('StudentSearch'), query: { focus: '1' } })
}

/** 事件目标是不是可编辑元素（输入框 / 文本域 / 下拉 / contenteditable）。 */
function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el || !el.tagName) return false
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable === true
}

/** ⌘/Ctrl+K 打开搜索（全工作区可达）；卸载时摘掉监听，避免布局切换后残留。 */
function onGlobalKeydown(e: KeyboardEvent): void {
  if (!(e.metaKey || e.ctrlKey) || (e.key !== 'k' && e.key !== 'K')) return
  // 编辑区内的 Ctrl+K 是编辑器 / 浏览器的既有绑定（发帖、搜索框、笔记），不劫持
  if (isEditableTarget(e.target)) return
  e.preventDefault()
  openSearch()
}

onMounted(() => {
  window.addEventListener('keydown', onGlobalKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
})

</script>
