<template>
  <img :src="source || truck" alt="" loading="lazy" class="rounded-card bg-canvas"
    :class="source ? 'object-cover' : 'object-contain'" @error="failed = src" />
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import truck from '@/assets/student-forklift.webp'
import { systems } from './workshop'
import diagnostics from '@/assets/lesson-0.webp'
import maintenance from '@/assets/lesson-1.webp'
import safety from '@/assets/lesson-2.webp'
import driving from '@/assets/lesson-3.webp'

const subjects = [
  ...systems,
  { match: /安全|防护|事故/, image: safety },
  { match: /诊断|故障|排查/, image: diagnostics },
  { match: /保养|点检|日常检查/, image: maintenance },
  { match: /驾驶|行驶|实操|场地|操作基础/, image: driving }
]

const props = defineProps<{ src?: string | null; title?: string }>()
const failed = ref<string | null>()
const source = computed(() => (props.src !== failed.value && props.src)
  || subjects.find(system => system.match.test(props.title ?? ''))?.image)
</script>
