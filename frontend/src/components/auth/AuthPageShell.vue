<!--
  AuthPageShell：认证页公共外壳。
  桌面为「左侧产品示意 + 右侧表单」双栏；移动端表单优先，只保留顶部品牌与主题入口。
  认证方式用表单顶部的 UiSegmentTabs 表达；不再使用底部图标行、分隔说明与装饰光晕。
-->
<script lang="ts">
import type { IconName } from '@/icons/registry'

export type AltModeKey = 'email' | 'phone' | 'wechat'

export interface AltMode {
  key: AltModeKey
  label: string
  icon: IconName
}
</script>

<script setup lang="ts">
import { computed } from 'vue'
import { getSubdomain } from '@/utils/subdomain'
import AuthVisual from '@/components/auth/AuthVisual.vue'
import ThemeToggle from '@/components/ui/ThemeToggle.vue'
import UiSegmentTabs from '@/components/ui/UiSegmentTabs.vue'
import SiteFooter from '@/components/layout/SiteFooter.vue'

const props = withDefaults(
  defineProps<{
    title: string
    altModes?: AltMode[]
    /** 当前激活的 alt 方式；null = 主方式 */
    activeAlt?: AltModeKey | null
    /** 主方式的短标签（登录=密码；注册/找回=手机号） */
    mainLabel?: string
  }>(),
  {
    altModes: () => [],
    activeAlt: null,
    mainLabel: '密码'
  }
)

const emit = defineEmits<{
  (e: 'select-alt', key: AltModeKey | null): void
}>()

const logoSrc = '/images/HRWAIlogo.jpg'
const subdomain = getSubdomain()

const modes = computed(() => props.altModes ?? [])
const activeKey = computed(() => props.activeAlt ?? 'password')
const modeOptions = computed(() => [
  { label: props.mainLabel, value: 'password' },
  ...modes.value.map((m) => ({ label: m.label, value: m.key }))
])

function onModeChange(value: string) {
  emit('select-alt', value === 'password' ? null : (value as AltModeKey))
}
</script>

<template>
  <div class="auth-page flex min-h-dvh flex-col bg-panel">
    <div class="auth-grid grid flex-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(420px,0.95fr)]">
      <aside class="auth-visual-pane hidden border-r border-[var(--color-border-seam)] bg-canvas lg:flex lg:items-start">
        <div class="sticky top-0 flex h-dvh w-full items-center">
          <AuthVisual :subdomain="subdomain" />
        </div>
      </aside>

      <div class="flex min-w-0 flex-col px-5 py-5 sm:px-8 lg:px-12 lg:py-8">
        <div class="flex items-center justify-between gap-3 lg:justify-end">
          <div class="flex items-center gap-2 lg:hidden">
            <img :src="logoSrc" alt="" class="size-6 rounded-ctl object-cover" />
            <span class="text-sm font-semibold tracking-[0.02em] text-ink-2">HRWAI</span>
          </div>
          <ThemeToggle variant="ghost" />
        </div>

        <div class="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-7 lg:py-10">
          <header class="mb-6">
            <h1 class="m-0 text-2xl font-bold tracking-[-0.02em] text-ink">{{ props.title }}</h1>
          </header>

          <UiSegmentTabs
            v-if="modes.length > 0"
            class="mb-5 w-full"
            :model-value="activeKey"
            :options="modeOptions"
            :equal="true"
            aria-label="认证方式"
            @update:model-value="onModeChange"
          />

          <main v-show="props.activeAlt === null">
            <slot name="main" />
          </main>

          <main
            v-for="m in modes"
            v-show="props.activeAlt === m.key"
            :key="m.key"
          >
            <slot :name="`alt-${m.key}`" />
          </main>

          <footer v-if="$slots.footer" class="mt-6">
            <slot name="footer" />
          </footer>
        </div>
      </div>
    </div>

    <SiteFooter />
  </div>
</template>

<style>
.auth-page .auth-form .el-form-item {
  margin-bottom: 16px;
}

.auth-page .code-row {
  display: flex;
  gap: 10px;
  width: 100%;
}

.auth-page .code-input,
.auth-page .captcha-input {
  flex: 1;
  min-width: 0;
}

.auth-page .code-btn {
  min-width: 124px;
  flex-shrink: 0;
}

.auth-page .captcha-row {
  display: flex;
  gap: 10px;
  width: 100%;
  align-items: center;
}

.auth-page .captcha-img {
  height: 44px;
  width: 110px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
  cursor: pointer;
  background: var(--color-bg-page);
  flex-shrink: 0;
}

.auth-page .captcha-refresh {
  flex-shrink: 0;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  cursor: pointer;
}

.auth-page .captcha-refresh:focus-visible {
  outline: 2px solid var(--color-primary-500);
  outline-offset: 2px;
}

.auth-page .auth-btn {
  width: 100%;
  height: 48px;
  margin-top: 8px;
  font-size: var(--text-base);
  font-weight: 600;
  letter-spacing: 0.02em;
}

.auth-page .form-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px 14px;
  font-size: var(--text-sm);
}

.auth-page .footer-link {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-primary-soft-ink);
  text-decoration: none;
}

.auth-page .footer-link:hover {
  text-decoration: underline;
}
</style>
