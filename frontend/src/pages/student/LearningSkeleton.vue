<!-- Lucian UX/UI Prompt #439 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#439 -->
<template>
  <div class="u439 w-full" role="status" aria-busy="true">
    <span class="sr-only">{{ label }}</span>
    <div v-if="variant === 'home'" class="mb-8 space-y-6">
      <div class="bone h-56 lg:h-72" />
      <div class="bone mx-auto h-8 w-2/3" />
    </div>
    <div v-if="variant === 'home' || variant === 'catalog'" class="grid gap-x-6 gap-y-7"
      :class="variant === 'home' ? 'sm:grid-cols-2 lg:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'">
      <div v-for="n in variant === 'home' ? 3 : 8" :key="n" class="space-y-3">
        <div class="bone aspect-video" />
        <div class="bone h-5 w-4/5" />
        <div class="bone h-3 w-1/2" />
      </div>
    </div>
    <div v-else class="space-y-6 py-4">
      <div class="bone h-8 w-2/3" />
      <div v-if="variant === 'lesson'" class="bone aspect-video max-h-80" />
      <div v-for="n in 4" :key="n" class="bone" :class="variant === 'question' ? 'h-14' : 'h-5 last:w-3/5'" />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ variant: 'catalog' | 'home' | 'lesson' | 'question'; label: string }>()
</script>

<style scoped>
.u439 .bone { background: var(--color-border); border-radius: var(--radius-md); opacity: .52; }
@media (prefers-reduced-motion: no-preference) {
  .u439 .bone { animation: u439-pulse 1.25s ease-in-out infinite; }
  .u439 .bone:nth-child(2) { animation-delay: .08s; }
  .u439 .bone:nth-child(3) { animation-delay: .16s; }
}
@keyframes u439-pulse { 50% { opacity: .9; } }
</style>
