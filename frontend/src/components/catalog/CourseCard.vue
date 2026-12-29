<script setup lang="ts">
import { ref } from 'vue'
import { vLazy } from '@/composables/useLazyLoad'

const props = withDefaults(
  defineProps<{
    name: string
    description?: string
    coverImage?: string
    specialtyId?: number | null
    /**
     * 卡片形态。
 * - `grid`：**默认值 = 改造前行为**，网格卡
 * - `compact`：列表态，封面更矮、内边距收紧
     */
    variant?: 'grid' | 'compact'
    /**
     * 封面比例。
     * - `4:3`：**默认值 = 改造前行为**，沿用固定高度 120px
     * - `16:9`：改用 aspect-ratio，封面更扁
     */
    coverRatio?: '4:3' | '16:9'
  }>(),
  { description: '', coverImage: '', specialtyId: null, variant: 'grid', coverRatio: '4:3' }
)

defineEmits<{ click: [] }>()

const coverClassMap: Record<number, string> = {
  1: 'cc-cover-operation',
  2: 'cc-cover-maintenance',
  3: 'cc-cover-safety',
  4: 'cc-cover-battery'
}

const imgFailed = ref(false)

function onImgError() {
  imgFailed.value = true
}

function coverClass() {
  return props.specialtyId ? coverClassMap[props.specialtyId] || 'cc-cover-default' : 'cc-cover-default'
}
</script>

<template>
  <div class="cc-card" :class="{ 'is-compact': props.variant === 'compact' }" @click="$emit('click')">
    <div class="cc-cover" :class="[coverClass(), { 'is-wide': props.coverRatio === '16:9' }]">
      <img v-if="coverImage && !imgFailed" v-lazy="coverImage" :alt="name" @error="onImgError" />
      <div v-else class="cc-cover-placeholder">
        <span>{{ name.charAt(0) }}</span>
      </div>
      <slot name="cover" />
    </div>
    <div class="cc-body">
      <slot name="tags" />
      <h3 class="cc-name">{{ name }}</h3>
      <p class="cc-desc">{{ description || '暂无简介' }}</p>
      <slot name="meta" />
    </div>
  </div>
</template>

<style scoped>
.cc-card {
  background: var(--color-bg-card);
  border-radius: var(--radius-md);
  overflow: hidden;
  cursor: pointer;
  border: 1px solid var(--color-border-light);
  transition: border-color var(--duration-tap) var(--ease-default);
}

/* hover 只改变边界，不做位移、投影或图片缩放。 */
.cc-card:hover {
  border-color: var(--color-border-dark);
}

.cc-card.is-compact .cc-cover {
  height: 84px;
}

.cc-card.is-compact .cc-body {
  padding: var(--space-2) var(--space-3) var(--space-3);
}

/* 16:9 封面 */
.cc-cover.is-wide {
  height: auto;
  aspect-ratio: 16 / 9;
}

.cc-cover {
  position: relative;
  height: 120px;
  overflow: hidden;
}

/* 分类封面用实色块辨识，不用装饰渐变；色值在深浅底上均成立，不随主题翻转。 */
.cc-cover {
  --cc-color-operation: #2563eb;
  --cc-color-maintenance: #0f766e;
  --cc-color-safety: #b45309;
  --cc-color-battery: #dc2626;
  --cc-color-default: #6b7280;
}

.cc-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: none;
}

.cc-cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cc-cover-placeholder span {
  font-size: 40px;
  color: rgba(255, 255, 255, 0.8);
  font-weight: var(--font-bold);
  font-family: var(--font-display);
}

.cc-cover-operation .cc-cover-placeholder,
.cc-cover-operation:not(:has(img)) {
  background: var(--cc-color-operation);
}

.cc-cover-maintenance .cc-cover-placeholder,
.cc-cover-maintenance:not(:has(img)) {
  background: var(--cc-color-maintenance);
}

.cc-cover-safety .cc-cover-placeholder,
.cc-cover-safety:not(:has(img)) {
  background: var(--cc-color-safety);
}

.cc-cover-battery .cc-cover-placeholder,
.cc-cover-battery:not(:has(img)) {
  background: var(--cc-color-battery);
}

.cc-cover-default .cc-cover-placeholder,
.cc-cover-default:not(:has(img)) {
  background: var(--cc-color-default);
}

.cc-body {
  padding: var(--space-3) var(--space-4) var(--space-4);
}

.cc-name {
  font-size: var(--text-base);
  font-weight: var(--font-semibold);
  color: var(--color-text-primary);
  margin-bottom: var(--space-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cc-desc {
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
  margin-bottom: var(--space-2);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 34px;
}
</style>
