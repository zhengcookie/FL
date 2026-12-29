<template>
  <nav :aria-label="title" class="space-y-1">
    <h2 class="mb-4 mt-0 text-base font-semibold text-ink">{{ title }}</h2>
    <button v-for="(item, i) in items" :key="i" type="button"
      class="block w-full cursor-pointer break-words rounded-ctl border-0 bg-transparent px-3 py-2.5 text-left text-sm leading-relaxed text-ink-2 hover:bg-canvas"
      :class="{ 'bg-canvas! font-semibold text-ink!': i === active, 'pl-6!': (item.depth ?? 0) > 2 }"
      :aria-current="i === active ? 'location' : undefined" @click="$emit('select', i)">
      <span v-if="numbered" class="mr-2 font-semibold tabular-nums text-ui-accent-600">{{ String(i + 1).padStart(2, '0') }}</span>
      {{ item.title }}
    </button>
  </nav>
</template>

<script setup lang="ts">
defineProps<{ title: string; items: { title: string; depth?: number }[]; active: number; numbered?: boolean }>()
defineEmits<{ select: [index: number] }>()
</script>
