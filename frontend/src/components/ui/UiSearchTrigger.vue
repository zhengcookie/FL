<script setup lang="ts">
import UiIcon from '@/components/ui/UiIcon.vue'
import { searchFieldVariants } from '@/components/ui/searchField'
import { cn } from '@/utils/cn'

const props = withDefaults(
  defineProps<{
    collapsed?: boolean
    label?: string
    shortcut?: string
  }>(),
  { collapsed: false, label: '搜索', shortcut: 'Ctrl K' }
)

const emit = defineEmits<{ open: [] }>()
</script>

<template>
  <button
    type="button"
    :class="cn(searchFieldVariants({ size: 'compact', tone: 'trigger' }), props.collapsed ? 'justify-center px-2' : 'justify-start')"
    aria-label="全局搜索"
    title="全局搜索"
    :aria-keyshortcuts="'Control+K Meta+K'"
    data-slot="search-trigger"
    @click="emit('open')"
  >
    <UiIcon name="search" class="shrink-0 text-base text-ink-3" aria-hidden="true" />
    <template v-if="!props.collapsed">
      <span class="min-w-0 flex-1 truncate text-sm">{{ props.label }}</span>
      <kbd class="shrink-0 rounded-ctl bg-canvas px-1.5 py-0.5 font-sans text-xs text-ink-3">{{ props.shortcut }}</kbd>
    </template>
  </button>
</template>
