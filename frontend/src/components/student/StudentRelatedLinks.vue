<script setup lang="ts">
import { computed, inject } from 'vue'
import { useRoute } from 'vue-router'
import { href, type RouteName } from '@/config/pages'
import { studentLinksKey } from './useStudentNavigation'

const props = defineProps<{ group: 'practice' | 'jobs' }>()
const groups: Record<typeof props.group, RouteName[]> = {
  practice: ['QuestionBank', 'RealExamPapers', 'WrongQuestions'],
  jobs: ['JobPlaza', 'StudentResume', 'MyApplications']
}
const route = useRoute()
const links = inject(studentLinksKey, null)
const related = computed(() => links?.value.filter(item =>
  item.routeName !== route.name && groups[props.group].includes(item.routeName)
))
</script>

<template>
  <nav v-if="related?.length" aria-label="相关页面" class="flex flex-wrap gap-x-5 gap-y-2">
    <RouterLink v-for="item in related" :key="item.key" :to="href(item.routeName)"
      class="text-sm text-ui-soft-ink hover:underline">{{ item.label }}</RouterLink>
  </nav>
</template>
