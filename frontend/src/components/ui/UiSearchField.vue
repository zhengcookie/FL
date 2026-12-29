<script setup lang="ts">
import { ref } from 'vue'
import UiIcon from '@/components/ui/UiIcon.vue'
import { searchFieldVariants } from '@/components/ui/searchField'
import { cn } from '@/utils/cn'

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
    <button
      v-if="model"
      type="button"
      class="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-ctl border-0 bg-transparent text-ink-3 transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-500"
      aria-label="清空搜索"
      title="清空搜索"
      @click="clear"
    >
      <UiIcon name="x" />
    </button>
    <button
      type="button"
      class="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-ctl border-0 bg-ui-600 text-white transition-colors hover:bg-ui-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-500 disabled:cursor-not-allowed disabled:opacity-60"
      :aria-label="props.loading ? '搜索中' : '搜索'"
      :title="props.loading ? '搜索中' : '搜索'"
      :disabled="props.loading || props.disabled"
      @click="submit"
    >
      <UiIcon v-if="props.loading" name="loader-circle" class="animate-spin motion-reduce:animate-none" aria-hidden="true" />
      <UiIcon v-else name="arrow-right" aria-hidden="true" />
    </button>
  </form>
</template>

<style scoped>
.ui-search-input::-webkit-search-cancel-button,
.ui-search-input::-webkit-search-decoration {
  appearance: none;
}
</style>
