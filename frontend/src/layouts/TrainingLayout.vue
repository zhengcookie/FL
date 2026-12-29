<template>
  <router-view v-if="route.name === 'ChapterView'" :key="route.path" />
  <div v-else class="learning-site min-h-dvh bg-panel text-ink">
    <header class="border-b border-line">
      <div class="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-5 px-4 sm:px-6 lg:gap-x-8">
        <RouterLink :to="href('StudentDashboard')" class="flex h-16 shrink-0 items-center gap-2 font-heading text-lg font-bold text-ink no-underline">
          <img :src="logoSrc" alt="HRWAI" class="size-8 rounded-ctl object-cover" />
          叉车维修培训
        </RouterLink>
        <nav aria-label="主导航" class="order-last flex w-full items-stretch justify-between gap-3 overflow-x-auto lg:order-none lg:w-auto lg:gap-6">
          <RouterLink
            v-for="item in channels" :key="item.key" :to="href(item.routeName)"
            class="inline-flex h-11 shrink-0 items-center border-b-2 text-base no-underline transition-colors lg:h-[72px]"
            :class="active(item) ? 'border-ui-600 font-semibold text-ui-soft-ink' : 'border-transparent text-ink-2 hover:text-ui-soft-ink'"
            :aria-current="active(item) ? 'page' : undefined"
          >{{ item.title }}</RouterLink>
        </nav>
        <div class="ml-auto flex items-center gap-1 sm:gap-2">
          <div v-if="canSearch" class="w-9 xl:w-32">
            <UiSearchTrigger class="max-xl:[&_kbd]:hidden max-xl:[&>span]:hidden max-xl:justify-center max-xl:px-1!" :shortcut="shortcutLabel" @open="openSearch" />
          </div>
          <ThemeToggle variant="topbar" />
          <NotificationPanel v-if="auth.isLoggedIn && auth.userInfo?.role === 'hrwai_user'" />
          <el-popover v-model:visible="menuOpen" placement="bottom-end" trigger="click" :width="304" :teleported="false">
            <template #reference>
              <button type="button" aria-label="个人中心" :aria-expanded="menuOpen" class="flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-ink-2">
                <img v-if="auth.userInfo?.avatar_url" :src="auth.userInfo.avatar_url" alt="" class="size-8 rounded-pill object-cover" />
                <span v-else class="grid size-8 place-items-center rounded-pill bg-ui-soft text-sm font-semibold text-ui-soft-ink">{{ nickname.slice(0, 1) }}</span>
                <UiIcon name="chevron-down" :size="14" class="hidden sm:block" />
              </button>
            </template>
            <div class="max-h-[70dvh] overflow-y-auto" @keydown.esc="menuOpen = false">
              <strong class="block truncate px-2 py-2 text-base text-ink">{{ nickname }}</strong>
              <div class="grid grid-cols-2 gap-1 border-y border-line py-2">
                <RouterLink v-for="item in personal" :key="item.key" :to="href(item.routeName)"
                  class="rounded-ctl px-2 py-2 text-sm text-ink-2 no-underline hover:bg-canvas hover:text-ui-soft-ink"
                  @click="menuOpen = false">{{ item.label }}</RouterLink>
                <a v-for="item in external" :key="item.key" :href="item.externalUrl" rel="noopener noreferrer" target="_blank"
                  class="rounded-ctl px-2 py-2 text-sm text-ink-2 hover:bg-canvas" @click="menuOpen = false">{{ item.label }} ↗</a>
              </div>
              <UiButton variant="text" class="mt-2" @click="logout">退出登录</UiButton>
            </div>
          </el-popover>
        </div>
      </div>
    </header>
    <main class="mx-auto max-w-[1200px] px-4 pt-6 pb-14 sm:px-6 lg:pt-8">
      <router-view :key="route.path" />
    </main>
  </div>
</template>

<script setup lang="ts">
import UiSearchTrigger from '@/components/ui/UiSearchTrigger.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiIcon from '@/components/ui/UiIcon.vue'
import ThemeToggle from '@/components/ui/ThemeToggle.vue'
import NotificationPanel from '@/components/layout/NotificationPanel.vue'
import { computed, provide, ref, onBeforeUnmount, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { href, type RouteName } from '@/config/pages'
import { isNavRouteActive, type NavItem } from '@/config/navigation'
import { useAuthStore } from '@/stores/auth'
import { useConfirm } from '@/composables/useConfirm'
import { studentLinksKey, useStudentNavigation } from '@/components/student/useStudentNavigation'

const logoSrc = '/images/HRWAIlogo.jpg'
const auth = useAuthStore()
const { confirm } = useConfirm()
const menuOpen = ref(false)
const nickname = computed(() => auth.userInfo?.username || auth.userInfo?.account || '学员')
const { links, external } = useStudentNavigation()
const titles: Partial<Record<RouteName, string>> = {
  StudentDashboard: '首页', CourseList: '课程', StudentMaterials: '资料',
  QuestionBank: '刷题', MockExam: '考试', ForumPage: '社区', JobPlaza: '求职'
}
const channels = computed(() => Object.entries(titles).flatMap(([name, title]) => {
  const item = links.value.find(link => link.routeName === name)
  return item ? [{ ...item, title }] : []
}))
const canSearch = computed(() => links.value.some(item => item.routeName === 'StudentSearch'))
const personal = computed(() => links.value.filter(item => !titles[item.routeName] && item.routeName !== 'StudentSearch'))
provide(studentLinksKey, links)

function active(item: NavItem) {
  if (isNavRouteActive(item, route.name)) return true
  if (item.routeName === 'QuestionBank') return ['RealExamPapers', 'RealExamPractice', 'WrongQuestions', 'StudentQuestionDetail'].includes(String(route.name))
  if (item.routeName === 'ForumPage') return route.name === 'ForumAsk'
  if (item.routeName === 'JobPlaza') return ['StudentResume', 'StudentResumeEdit', 'MyApplications'].includes(String(route.name))
  return false
}

async function logout() {
  menuOpen.value = false
  try {
    await confirm('确定要退出登录吗？', '退出登录', { type: 'warning' })
  } catch { return }
  await auth.signOut()
  await router.push(href('Login'))
}

const route = useRoute()
const router = useRouter()

/** 平台对应的搜索快捷键提示；不影响实际的 Ctrl/Cmd+K 监听 */
const shortcutLabel = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'

/** 布局级搜索入口（#984）：已在搜索页则直接聚焦（自定义事件），否则带 focus=1 跳过去。 */
function openSearch(): void {
  if (!canSearch.value) return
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
  if (!canSearch.value || isEditableTarget(e.target)) return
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

<style scoped>
.learning-site {
  --font-body: 'DM Sans', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  --font-display: var(--font-body);
  font-family: var(--font-body);
}

.learning-site :deep([data-slot="page-shell"] > header) {
  margin-bottom: 1.5rem;
}

.learning-site :deep([data-slot="page-toolbar"]) {
  column-gap: 1rem;
  row-gap: 0.75rem;
}
</style>
