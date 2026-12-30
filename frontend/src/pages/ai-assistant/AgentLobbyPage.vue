<!-- Lucian UX/UI Prompt #373 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#373 -->
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { AI_AGENTS } from '@/config/aiFeatures'
import { aiAgentUI } from '@/config/aiAgentUI'
import { href } from '@/config/pages'
import { aiAssistantApi } from '@/api/aiAssistant'
import { useAuthStore } from '@/stores/auth'
import UiIcon from '@/components/ui/UiIcon.vue'
import ThemeToggle from '@/components/ui/ThemeToggle.vue'

// AI 智能体大厅：选一个智能体进入对应会话页（聊天页内不再切换智能体，只「返回大厅」）。
const logoSrc = '/images/HRWAIlogo.jpg'
const router = useRouter()
const authStore = useAuthStore()

const agents = computed(() => AI_AGENTS.map(agent => ({ ...agent, ui: aiAgentUI[agent.key] })))
/** 只收接口明确返回未配置的智能体；加载中、失败与缺行都按未知处理，不误报。 */
const unconfiguredAgentKeys = ref(new Set<string>())
const displayName = computed(() => authStore.userInfo?.username || '我的账号')
/** 登录后回跳本大厅：路径由描述符表派生，不手拼绝对路径（routeHref 守卫） */
const loginRedirect = router.resolve(href('AIAssistant')).fullPath

/** 示例问句：进入智能体并把这句话预填进输入框，由用户自己按发送（不自动发出） */
function askExample(routeName: (typeof AI_AGENTS)[number]['route_name'], example: string) {
  void router.push({ ...href(routeName), query: { prompt: example } })
}

onMounted(async () => {
  try {
    const rows = await aiAssistantApi.listAgentAvailability()
    unconfiguredAgentKeys.value = new Set(
      rows.filter(row => row.model_configured === false).map(row => row.key)
    )
  } catch {
    // 入口提示是增强信息：探测失败不能让大厅不可用，也不能把未知当成未配置。
  }
})
</script>

<template>
  <div class="ai-lobby min-h-screen bg-panel text-ink">
    <header class="border-b border-line">
      <div class="mx-auto flex min-h-16 max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6 lg:min-h-[72px]">
      <span class="flex shrink-0 items-center gap-2 text-lg font-bold"><img :src="logoSrc" alt="" class="size-8 rounded-ctl" />AI 工作台</span>
      <div class="flex min-w-0 items-center gap-2">
        <ThemeToggle variant="ghost" />
        <RouterLink
          v-if="authStore.isLoggedIn"
          :to="href('StudentProfile')"
          class="truncate rounded-ctl px-2 py-1.5 text-sm text-ink-2 no-underline transition-colors duration-[var(--duration-fast)] ease-[var(--ease-default)] hover:bg-canvas hover:text-ink"
        >{{ displayName }}</RouterLink>
        <RouterLink
          v-else
          :to="{ ...href('Login'), query: { redirect: loginRedirect } }"
          class="truncate rounded-ctl px-2 py-1.5 text-sm text-ink-2 no-underline transition-colors duration-[var(--duration-fast)] ease-[var(--ease-default)] hover:bg-canvas hover:text-ink"
        >登录</RouterLink>
      </div>
      </div>
    </header>

    <main class="mx-auto max-w-5xl px-4 py-8 sm:px-6 md:py-12">
      <h1 class="m-0 mb-7 text-2xl font-bold text-ink">选择助手</h1>
      <nav aria-label="智能体" class="divide-y divide-line border-y border-line">
        <article v-for="agent in agents" :key="agent.key"
          class="grid items-center gap-4 py-6 sm:py-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:gap-12">
          <div class="min-w-0">
            <RouterLink :to="href(agent.route_name)" class="group flex items-start gap-4 text-ink no-underline">
              <span class="grid size-12 shrink-0 place-items-center rounded-card bg-ui-soft text-ui-soft-ink">
                <UiIcon :name="agent.ui.icon" :size="24" />
              </span>
              <span class="min-w-0 flex-1">
                <span class="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span class="u373 relative text-lg font-semibold leading-relaxed group-hover:text-ui-soft-ink">{{ agent.title }}</span>
                  <span v-if="!authStore.isLoggedIn" class="text-sm text-ink-3">{{ agent.requires_auth ? '需登录' : '免登录' }}</span>
                  <UiIcon name="arrow-right" :size="17" class="ml-auto text-ui-soft-ink" />
                </span>
                <span class="mt-2 block text-sm leading-relaxed text-ink-2">{{ agent.description }}</span>
              </span>
            </RouterLink>
            <p v-if="unconfiguredAgentKeys.has(agent.key)" role="status" class="mb-0 ml-16 mt-3 flex items-center gap-2 text-sm text-warn-strong">
              <UiIcon name="triangle-alert" :size="15" />模型服务未配置，暂无法对话
            </p>
          </div>
          <div v-if="agent.ui.examples.length" class="flex min-w-0 flex-col gap-2">
            <button v-for="example in agent.ui.examples" :key="example" type="button"
              class="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-ctl border-0 bg-canvas px-4 py-3 text-left text-sm leading-relaxed text-ink-2 hover:bg-ui-soft hover:text-ui-soft-ink"
              :title="example" @click="askExample(agent.route_name, example)">
              {{ example }}<UiIcon name="chevron-right" class="shrink-0" :size="16" />
            </button>
          </div>
        </article>
      </nav>
    </main>
  </div>
</template>

<style scoped>
.ai-lobby { font-family: 'DM Sans', 'PingFang SC', 'Microsoft YaHei', sans-serif; }
.u373::after {
  content: '';
  position: absolute;
  inset: auto 0 -2px;
  height: 2px;
  background: currentColor;
  transform: scaleX(0);
  transform-origin: 100% 50%;
}
a:is(:hover, :focus-visible) .u373::after { transform: scaleX(1); transform-origin: 0 50%; }
@media (prefers-reduced-motion: no-preference) {
  .u373::after { transition: transform .35s cubic-bezier(.6,0,.2,1); }
}
</style>
