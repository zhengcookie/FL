<script setup lang="ts">
import { ref } from 'vue'
import UiIcon from '@/components/ui/UiIcon.vue'
import { searchFieldVariants } from '@/components/ui/searchField'
import { cn } from '@/utils/cn'
import UiIconButton from '@/components/ui/UiIconButton.vue'
import UiButton from '@/components/ui/UiButton.vue'

const model = defineModel<string>({ default: '' })

const props = withDefaults(
  defineProps<{
    placeholder?: string
    /** 原生 input 的可访问名 */
    ariaLabel?: string
    loading?: boolean
    disabled?: boolean
    size?: 'default' | 'large'
  }>(),
  { placeholder: '搜索', ariaLabel: '搜索', loading: false, disabled: false, size: 'default' }
)

const emit = defineEmits<{ submit: []; clear: [] }>()
const inputRef = ref<HTMLInputElement | null>(null)

function focus() {
  inputRef.value?.focus()
}

function submit() {
  if (props.loading || props.disabled) return
  emit('submit')
}

function clear() {
  model.value = ''
  emit('clear')
  inputRef.value?.focus()
}

defineExpose({ focus })
</script>

<template>
  <form
    role="search"
    :class="cn(searchFieldVariants({ size: props.size }), props.disabled ? 'opacity-60' : '')"
    data-slot="search-field"
    @submit.prevent="submit"
  >
    <UiIcon name="search" class="shrink-0 text-base text-ink-3" aria-hidden="true" />
    <input
      ref="inputRef"
      v-model="model"
      type="search"
      class="ui-search-input min-w-0 flex-1 border-0 bg-transparent p-0 text-base text-ink outline-none placeholder:text-ink-3 disabled:cursor-not-allowed"
      :placeholder="props.placeholder"
      :aria-label="props.ariaLabel"
      :disabled="props.disabled"
      :aria-busy="props.loading || undefined"
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
      enterkeyhint="search"
      @keydown.enter.prevent="submit"
    />
    <UiIconButton
      v-if="model"
      icon="x"
      label="清空搜索"
      size="sm"
      variant="text"
      @click="clear"
    />
    <UiButton
      variant="primary"
      size="small"
      class="shrink-0"
      :aria-label="props.loading ? '搜索中' : '搜索'"
      :loading="props.loading"
      :disabled="props.disabled"
      @click="submit"
    >
      搜索
    </UiButton>
  </form>
</template>

<style scoped>
.ui-search-input::-webkit-search-cancel-button,
.ui-search-input::-webkit-search-decoration {
  appearance: none;
}
</style>
