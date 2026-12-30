<!-- Lucian UX/UI Prompt #408 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#408 -->
<!-- Lucian UX/UI Prompt #373 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#373 -->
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
            class="u373-1 inline-flex h-11 shrink-0 items-center text-base no-underline transition-colors lg:h-[72px]"
            :class="active(item) ? 'font-semibold text-ui-soft-ink' : 'text-ink-2 hover:text-ui-soft-ink'"
            :aria-current="active(item) ? 'page' : undefined"
          >{{ item.title }}</RouterLink>
        </nav>
        <div class="ml-auto flex items-center gap-1 sm:gap-2">
          <div v-if="canSearch" class="w-9 xl:w-32">
            <UiSearchTrigger class="max-xl:[&_kbd]:hidden max-xl:[&>span]:hidden max-xl:justify-center max-xl:px-1!" :shortcut="shortcutLabel" @open="openSearch" />
          </div>
          <ThemeToggle variant="topbar" />
          <NotificationPanel v-if="auth.isLoggedIn && auth.userInfo?.role === 'hrwai_user'" />
          <el-popover v-model:visible="menuOpen" placement="bottom-end" trigger="click" :width="356" :show-arrow="false" :popper-style="{ maxWidth: 'calc(100vw - 24px)' }" :teleported="false">
            <template #reference>
              <button ref="menuTrigger" type="button" aria-label="个人中心" @keydown.down.prevent="openMenu" @keydown.esc="closeMenu" :aria-expanded="menuOpen" class="flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-ink-2">
                <img v-if="auth.userInfo?.avatar_url" :src="auth.userInfo.avatar_url" alt="" class="size-8 rounded-pill object-cover" />
                <span v-else class="grid size-8 place-items-center rounded-pill bg-ui-soft text-sm font-semibold text-ui-soft-ink">{{ nickname.slice(0, 1) }}</span>
                <UiIcon name="chevron-down" :size="14" class="hidden transition-transform sm:block" :class="{ 'rotate-180': menuOpen }" />
              </button>
            </template>
            <div v-if="menuOpen" ref="menuPanel" class="u408 max-h-[75dvh] overflow-y-auto" @keydown="navigateMenu">
              <div class="mb-2 flex items-center gap-3 rounded-ctl bg-ui-soft p-3">
                <img v-if="auth.userInfo?.avatar_url" :src="auth.userInfo.avatar_url" alt="" class="size-11 shrink-0 rounded-pill object-cover" />
                <span v-else class="grid size-11 shrink-0 place-items-center rounded-pill bg-panel text-lg font-semibold text-ui-soft-ink">{{ nickname.slice(0, 1) }}</span>
                <strong class="min-w-0 flex-1 truncate text-base text-ink">{{ nickname }}</strong>
                <RouterLink v-if="profile" :to="href(profile.routeName)" class="flex shrink-0 items-center gap-1 py-2 text-sm text-ui-soft-ink no-underline hover:underline" @click="menuOpen = false">
                  {{ profile.label }}<UiIcon name="chevron-right" :size="15" />
                </RouterLink>
              </div>
              <div v-for="group in groups" :key="group[0].key" class="grid grid-cols-2 gap-x-3 gap-y-1 border-b border-line py-2">
                <RouterLink v-for="item in group" :key="item.key" :to="href(item.routeName)"
                  class="u408-link flex items-center gap-3 rounded-ctl px-3 py-3 text-sm text-ink-2 no-underline hover:bg-ui-soft hover:text-ui-soft-ink"
                  @click="menuOpen = false">
                  <UiIcon v-if="typeof item.icon === 'string'" :name="item.icon" :size="17" />
                  {{ item.label }}
                </RouterLink>
              </div>
              <div v-if="help || external.length" class="flex flex-wrap items-center justify-between border-b border-line py-2">
                <RouterLink v-if="help" :to="href(help.routeName)" class="px-2 py-2 text-sm text-ink-2 no-underline hover:text-ui-soft-ink" @click="menuOpen = false">{{ help.label }}</RouterLink>
                <a v-for="item in external" :key="item.key" :href="item.externalUrl" rel="noopener noreferrer" target="_blank"
                  class="px-2 py-2 text-sm text-ink-2 no-underline hover:text-ui-soft-ink" @click="menuOpen = false">{{ item.label }} ↗</a>
              </div>
              <div class="mt-2 flex items-center justify-between gap-2">
                <RouterLink v-if="profile" :to="{ ...href(profile.routeName), query: { tab: 'settings' } }"
                  class="flex items-center gap-2 rounded-ctl px-3 py-3 text-sm text-ink-2 no-underline hover:bg-canvas" @click="menuOpen = false">
                  <UiIcon name="settings" :size="17" />账号设置
                </RouterLink>
                <button type="button" class="flex cursor-pointer items-center gap-2 rounded-ctl border-0 bg-transparent px-3 py-3 text-sm text-ink-2 hover:bg-canvas"
                  @click="logout"><UiIcon name="log-out" :size="17" />退出登录</button>
              </div>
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
import UiIcon from '@/components/ui/UiIcon.vue'
import ThemeToggle from '@/components/ui/ThemeToggle.vue'
import NotificationPanel from '@/components/student/StudentNotifications.vue'
import { computed, nextTick, provide, ref, onBeforeUnmount, onMounted } from 'vue'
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
const menuTrigger = ref<HTMLButtonElement>()
const menuPanel = ref<HTMLElement>()

async function openMenu() {
  menuOpen.value = true
  await nextTick()
  menuPanel.value?.querySelector<HTMLElement>('a,button')?.focus()
}

function closeMenu() {
  menuOpen.value = false
  menuTrigger.value?.focus()
}

function navigateMenu(event: KeyboardEvent) {
  if (event.key === 'Escape') return closeMenu()
  const entries = Array.from(menuPanel.value?.querySelectorAll<HTMLElement>('a,button') ?? [])
  const index = entries.indexOf(event.target as HTMLElement)
  const offset = { ArrowDown: 1, ArrowUp: -1, ArrowLeft: -1, ArrowRight: 1 }[event.key]
  if (offset == null || index < 0) return
  event.preventDefault()
  const current = entries[index]
  const step = event.key === 'ArrowDown' || event.key === 'ArrowUp' ? 2 : 1
  const neighbor = entries[index + offset * step]
  if (current.parentElement?.classList.contains('grid') && neighbor?.parentElement?.classList.contains('grid')) {
    neighbor.focus()
  } else {
    entries[(index + offset + entries.length) % entries.length]?.focus()
  }
}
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
const profile = computed(() => personal.value.find(item => item.routeName === 'StudentProfile'))
const help = computed(() => personal.value.find(item => item.routeName === 'StudentHelpCenter'))
const groups = computed(() => {
  const items = personal.value.filter(item => item !== profile.value && item !== help.value)
  const isJob = (item: NavItem) => item.routeName === 'StudentResume' || item.routeName === 'MyApplications'
  return [items.filter(item => !isJob(item)), items.filter(isJob)].filter(group => group.length)
})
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

.u373-1 { position: relative; }
.u373-1::after {
  content: "";
  position: absolute;
  inset: auto 0 2px;
  height: 3px;
  border-radius: var(--radius-full);
  background: var(--color-primary-600);
  transform: scaleX(0);
  transform-origin: 100% 50%;
  transition: transform .35s cubic-bezier(.6,0,.2,1);
}
.u373-1:is(:hover, :focus-visible, [aria-current="page"])::after {
  transform: scaleX(1);
  transform-origin: 0 50%;
}
@media (prefers-reduced-motion: reduce) {
  .u373-1::after { transition: none; }
}

.u408-link[aria-current="page"] { color: var(--color-primary-soft-ink); background: var(--color-primary-soft); }
@media (prefers-reduced-motion: no-preference) {
  .u408 { transform-origin: 95% 0; animation: u408-open .55s cubic-bezier(.34,1.45,.64,1); }
  .u408 > * { animation: u408-rise .35s cubic-bezier(.34,1.45,.64,1) backwards; }
  .u408 > :nth-child(2) { animation-delay: 105ms; }
  .u408 > :nth-child(3) { animation-delay: 140ms; }
  .u408 > :nth-child(4) { animation-delay: 175ms; }
}
@keyframes u408-open { from { opacity: 0; transform: scale(.85); } }
@keyframes u408-rise { from { opacity: 0; transform: translateY(-6px); } }
</style>
