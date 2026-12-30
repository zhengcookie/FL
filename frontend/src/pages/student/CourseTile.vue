<!-- Lucian UX/UI Prompt #049 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#049 -->
<!-- Lucian UX/UI Prompt #439 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#439 -->
<template>
  <div class="u049 flex min-w-0 flex-1 flex-col gap-3" :class="{ 'max-sm:flex-row max-sm:items-center': compact }"
    @pointermove="move" @pointerleave="reset" @pointercancel="reset">
    <div class="u049-art relative aspect-video shrink-0 overflow-hidden rounded-card"
      :class="compact ? 'w-24 max-sm:aspect-[4/3] sm:w-full' : 'w-full'">
      <CourseCover :src="cover" :title="title" class="h-full w-full" />
      <span class="u049-action absolute bottom-3 right-3 flex items-center gap-2 rounded-ctl bg-panel px-3 py-2 text-sm font-semibold text-ui-soft-ink" aria-hidden="true">
        {{ action }} <UiIcon name="arrow-right" :size="15" />
      </span>
    </div>
    <div class="u049-body flex min-w-0 flex-1 items-start gap-2">
      <div class="min-w-0 flex-1">
        <h3 class="m-0 line-clamp-2 break-words text-base font-semibold" :title="title">{{ title }}</h3>
        <p v-if="subtitle" class="mt-1 line-clamp-2 break-words text-sm text-ink-2">{{ subtitle }}</p>
        <p v-if="price" class="mt-2 text-sm text-ui-soft-ink">{{ price }} 积分解锁</p>
      </div>
      <LearningRing v-if="progress != null" :value="progress" :label="title + '学习进度'" />
    </div>
  </div>
</template>

<script setup lang="ts">
import UiIcon from '@/components/ui/UiIcon.vue'
import LearningRing from '@/components/student/LearningRing.vue'
import CourseCover from './CourseCover.vue'

defineProps<{
  title: string
  cover?: string | null
  subtitle?: string
  progress?: number
  price?: number
  action: string
  compact?: boolean
}>()

function move(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const el = event.currentTarget as HTMLElement
  const rect = el.getBoundingClientRect()
  el.style.setProperty('--px', String((event.clientX - rect.left) / rect.width * 2 - 1))
  el.style.setProperty('--py', String((event.clientY - rect.top) / rect.height * 2 - 1))
}

function reset(event: PointerEvent) {
  const el = event.currentTarget as HTMLElement
  el.style.removeProperty('--px')
  el.style.removeProperty('--py')
}
</script>

<style scoped>
.u049 { --ease: cubic-bezier(.2,.8,.2,1); }
.u049-action { opacity: 0; }
a:focus-visible .u049-action, .u049:hover .u049-action { opacity: 1; }
a:focus-visible .u049-body h3, .u049:hover h3 { color: var(--color-primary-soft-ink); }
@media (hover: none), (max-width: 639px) {
  .u049-action { display: none; }
}
@media (prefers-reduced-motion: no-preference) {
  .u049-art, .u049-body { animation: u439-real .5s var(--ease) backwards; }
  .u049-body { animation-delay: .08s; }
  .u049-art img { transition: transform .9s var(--ease); }
  .u049-action { transform: translateY(18px); transition: transform .7s cubic-bezier(.34,1.45,.64,1), opacity .35s var(--ease); }
  a:focus-visible .u049-action, .u049:hover .u049-action { transform: none; }
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .u049:hover img {
    transform: translate(calc(var(--px, 0) * -6px), calc(var(--py, 0) * -4px)) scale(1.06);
  }
}
@keyframes u439-real { from { opacity: 0; transform: translateY(4px); } }
</style>
