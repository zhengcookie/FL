<!-- Lucian UX/UI Prompt #039 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#039 -->
<template>
  <div role="radiogroup" class="ux u039-tabs" :style="{ '--count': options.length, '--index': active }">
    <span v-if="active >= 0" class="u039-pill" aria-hidden="true" />
    <button v-for="(option, i) in options" :key="option.value" type="button" role="radio"
      class="u039-tab" :aria-checked="i === active" :tabindex="i === Math.max(0, active) ? 0 : -1"
      @keydown="move($event, i)" @click="emit('update:modelValue', option.value)">
      {{ option.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ modelValue: string; options: readonly { label: string; value: string }[] }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const active = computed(() => props.options.findIndex(option => option.value === props.modelValue))

function move(event: KeyboardEvent, index: number) {
  const count = props.options.length
  const next: Record<string, number> = {
    ArrowLeft: (index + count - 1) % count, ArrowUp: (index + count - 1) % count,
    ArrowRight: (index + 1) % count, ArrowDown: (index + 1) % count, Home: 0, End: count - 1
  }
  const target = next[event.key]
  if (target === undefined) return
  event.preventDefault()
  const row = (event.currentTarget as HTMLElement).parentElement
  row?.querySelectorAll('button')[target]?.focus()
  emit('update:modelValue', props.options[target].value)
}
</script>

<style scoped>
.u039-tabs {
  --ux-spring: cubic-bezier(.34,1.45,.64,1);
  --ux-ease: cubic-bezier(.2,.8,.2,1);
  --ux-surface: var(--color-bg-page);
  --ux-ink: var(--color-text-primary);
  --ux-page: var(--color-bg-card);
  position: relative;
  display: inline-flex;
  box-sizing: border-box;
  max-width: 100%;
  width: calc(var(--count) * 6rem);
  padding: 5px;
  border-radius: var(--radius-full);
  background: var(--ux-surface);
  font-family: inherit;
}
.u039-pill {
  position: absolute;
  inset: 5px auto 5px 5px;
  width: calc((100% - 10px) / var(--count));
  border-radius: var(--radius-full);
  background: var(--ux-ink);
  transform: translateX(calc(100% * var(--index)));
  transition: transform .5s var(--ux-spring), width .5s var(--ux-spring);
}
.u039-tab {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 42px;
  border: 0;
  padding: 0;
  border-radius: var(--radius-full);
  background: none;
  cursor: pointer;
  font-size: var(--text-sm);
  font-weight: 680;
  color: var(--color-text-secondary);
  transition: color .35s var(--ux-ease);
}
.u039-tab[aria-checked="true"] { color: var(--ux-page); }
.u039-tab:focus-visible { outline: 2px solid var(--color-primary-500); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) {
  .u039-tabs > * { transition: none; }
}
</style>
