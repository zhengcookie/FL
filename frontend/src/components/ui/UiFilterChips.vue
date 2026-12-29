<script setup lang="ts">
import { computed } from 'vue'
import type { IconName } from '@/icons/registry'
import UiIcon from '@/components/ui/UiIcon.vue'
import { useRovingSelection, type RovingOption } from '@/composables/useRovingSelection'
import { cn } from '@/utils/cn'

interface UiFilterChipOption extends RovingOption {
  icon?: IconName
}

const model = defineModel<string>({ required: true })

const props = withDefaults(
  defineProps<{
    options: UiFilterChipOption[]
    /** 组件的可访问名；透传到 radiogroup 的 aria-label */
    label: string
    disabled?: boolean
  }>(),
  { disabled: false }
)

const emit = defineEmits<{ change: [value: string] }>()

const { activeValue, setBtnRef, onKeydown } = useRovingSelection<UiFilterChipOption>({
  options: () => props.options,
  current: () => model.value,
  disabled: () => props.disabled,
  select: (option) => select(option)
})

function select(option: UiFilterChipOption) {
  if (props.disabled || option.value === model.value) return
  model.value = option.value
  emit('change', option.value)
}

const chips = computed(() => props.options.map((option) => ({
  ...option,
  active: option.value === activeValue.value
})))
</script>

<template>
  <div
    role="radiogroup"
    :aria-label="props.label"
    class="flex flex-wrap items-center gap-1.5"
    data-slot="filter-chips"
  >
    <button
      v-for="(option, index) in chips"
      :key="option.value"
      :ref="(el) => setBtnRef(el, index)"
      type="button"
      role="radio"
      :aria-checked="option.active"
      :tabindex="option.active ? 0 : -1"
      :class="cn(
        'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-ctl border px-3 text-sm transition-colors duration-[var(--duration-tap)] ease-[var(--ease-default)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-500',
        option.active
          ? 'border-ui-300 bg-ui-soft font-semibold text-ui-soft-ink'
          : 'border-transparent bg-transparent font-normal text-ink-3 hover:bg-canvas hover:text-ink-2'
      )"
      :disabled="props.disabled"
      @click="select(option)"
      @keydown="onKeydown($event, index)"
    >
      <UiIcon v-if="option.icon" :name="option.icon" aria-hidden="true" />
      <span>{{ option.label }}</span>
    </button>
  </div>
</template>
