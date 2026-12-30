<!-- Lucian UX/UI Prompt #058 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#058 -->
<template>
  <span class="u058-ring" :class="{ done: percent === 100 }" :style="{ '--progress': percent + '%' }"
    role="progressbar" :aria-label="label" :aria-valuenow="percent" aria-valuemin="0" aria-valuemax="100">
    <span class="number">{{ percent }}%</span>
    <span class="check" aria-hidden="true"><UiIcon name="check" :size="18" /></span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '@/components/ui/UiIcon.vue'

const props = defineProps<{ value: number; label: string }>()
const percent = computed(() => Number.isFinite(props.value) ? Math.min(100, Math.max(0, Math.floor(props.value))) : 0)
</script>

<style scoped>
.u058-ring {
  display: inline-grid;
  flex: none;
  width: 46px;
  height: 46px;
  padding: 3px;
  box-sizing: border-box;
  border-radius: 50%;
  background: conic-gradient(var(--color-primary-600) var(--progress), var(--color-border) 0);
  color: var(--color-text-primary);
  font-size: var(--text-xs);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.number, .check { grid-area: 1 / 1; border-radius: 50%; display: grid; place-items: center; background: var(--color-bg-card); }
.check { opacity: 0; transform: scale(.4); color: var(--color-primary-soft-ink); }
.done .number { opacity: 0; transform: scale(.4); }
.done .check { opacity: 1; transform: none; }
@media (prefers-reduced-motion: no-preference) {
  .number { transition: opacity .3s, transform .4s cubic-bezier(.34,1.45,.64,1); }
  .check { transition: opacity .3s, transform .5s cubic-bezier(.34,1.45,.64,1); }
}
</style>
