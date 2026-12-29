<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import type { IconName } from '@/icons/registry'
import UiIcon from '@/components/ui/UiIcon.vue'

/** 列表行：可点击时只渲染真实 RouterLink 或 button，不用 div 冒充；带行内按钮时使用只读行。 */
const props = withDefaults(
  defineProps<{
    title: string
    description?: string
    icon?: IconName
    to?: RouteLocationRaw
    clickable?: boolean
  }>(),
  { clickable: false }
)

const emit = defineEmits<{ click: [event: MouseEvent] }>()
const interactive = computed(() => Boolean(props.to || props.clickable))
const rowTag = computed(() => (props.to ? RouterLink : props.clickable ? 'button' : 'div'))
const rowAttrs = computed(() => {
  if (props.to) return { to: props.to }
  if (props.clickable) return { type: 'button' }
  return {}
})

function onClick(event: MouseEvent) {
  if (props.clickable && !props.to) emit('click', event)
}
</script>

<template>
  <li class="border-b border-line last:border-b-0" data-slot="list-row">
    <component
      :is="rowTag"
      v-bind="rowAttrs"
      class="flex w-full items-center gap-3 border-0 bg-transparent px-4 py-3 text-left"
      :class="interactive ? 'cursor-pointer text-ink no-underline transition-colors duration-[var(--duration-fast)] hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ui-500' : ''"
      @click="onClick"
    >
      <UiIcon v-if="icon" :name="icon" :size="18" class="shrink-0 text-ink-3" aria-hidden="true" />
      <span class="min-w-0 flex-1">
        <span class="ui-list-row-title block truncate text-sm font-medium text-ink">
          <slot name="title">{{ props.title }}</slot>
        </span>
        <span v-if="props.description" class="mt-0.5 block text-xs leading-snug text-ink-3">
          <slot name="description">{{ props.description }}</slot>
        </span>
        <slot />
      </span>
      <span v-if="$slots.trailing" class="flex shrink-0 items-center justify-end gap-2 self-center">
        <slot name="trailing" />
      </span>
      <UiIcon v-if="interactive" name="arrow-right" class="shrink-0 text-sm text-ink-3" aria-hidden="true" />
    </component>
  </li>
</template>
