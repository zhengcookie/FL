<script setup lang="ts">
import { computed } from 'vue'
import type { IconName } from '@/icons/registry'
import UiIcon from '@/components/ui/UiIcon.vue'
import type { SubdomainType } from '@/utils/subdomain'

const props = withDefaults(defineProps<{ subdomain?: SubdomainType }>(), { subdomain: 'training' })

const logoSrc = '/images/HRWAIlogo.jpg'

const roleIcons: Record<SubdomainType, IconName[]> = {
  main: ['graduation-cap', 'wrench', 'chart-line'],
  training: ['graduation-cap', 'wrench', 'chart-line'],
  tutor: ['wrench', 'notebook', 'clipboard-list'],
  admin: ['shield', 'settings-2', 'chart-pie'],
  recruit: ['building-2', 'id-card', 'message-square'],
  ai: ['chip-like', 'chart-line', 'message-square']
}

const roleLabels: Record<SubdomainType, string> = {
  main: '叉车维修培训与残值评估示意',
  training: '叉车维修培训与残值评估示意',
  tutor: '讲师课程与题库工作台示意',
  admin: '管理后台工作台示意',
  recruit: '企业招聘与简历对接示意',
  ai: 'AI 与残值评估工作台示意'
}

const icons = computed(() => roleIcons[props.subdomain])
const ariaLabel = computed(() => roleLabels[props.subdomain])
</script>

<template>
  <div class="auth-visual flex h-full w-full flex-col justify-between p-10 xl:p-14" role="img" :aria-label="ariaLabel">
    <div class="flex items-center gap-2.5">
      <img :src="logoSrc" alt="" class="size-6 rounded-ctl object-cover" />
      <span class="text-sm font-semibold tracking-[0.02em] text-ink-2">HRWAI</span>
    </div>

    <div class="relative mx-auto w-full max-w-[500px]">
      <svg viewBox="0 0 520 360" class="h-auto w-full text-ink-3" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M44 306 H476" opacity="0.45" />
        <path d="M44 322 H220 M300 322 H476" opacity="0.2" />
        <g opacity="0.95">
          <rect x="102" y="182" width="176" height="94" rx="14" />
          <path d="M144 182 L160 116 H248 L280 182" />
          <path d="M170 126 H240 L250 168 H158" opacity="0.55" />
          <path d="M302 80 V306 M302 268 H408 M346 268 V306" />
          <path d="M102 226 H70 M102 244 H80" opacity="0.55" />
          <circle cx="150" cy="288" r="27" />
          <circle cx="250" cy="288" r="27" />
          <circle cx="150" cy="288" r="10" />
          <circle cx="250" cy="288" r="10" />
          <path d="M288 182 H314" />
        </g>
        <g opacity="0.35" stroke-dasharray="5 7">
          <path d="M126 148 C166 66 206 52 252 44" />
          <path d="M260 44 C332 48 394 78 420 126" />
          <path d="M392 184 C430 214 436 252 412 286" />
        </g>
      </svg>

      <div class="absolute left-[2%] top-[4%] flex size-11 items-center justify-center rounded-ctl border border-line bg-panel text-ink-2">
        <UiIcon :name="icons[0]" :size="20" />
      </div>
      <div class="absolute left-[44%] top-0 flex size-11 items-center justify-center rounded-ctl border border-line bg-panel text-ink-2">
        <UiIcon :name="icons[1]" :size="20" />
      </div>
      <div class="absolute right-[3%] top-[35%] flex size-11 items-center justify-center rounded-ctl border border-line bg-panel text-ink-2">
        <UiIcon :name="icons[2]" :size="20" />
      </div>
    </div>

    <div class="h-5" aria-hidden="true" />
  </div>
</template>
