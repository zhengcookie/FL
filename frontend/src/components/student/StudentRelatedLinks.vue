<script setup lang="ts">
import { computed, inject } from 'vue'
import { useRoute } from 'vue-router'
import { href, type RouteName } from '@/config/pages'
import UiButton from '@/components/ui/UiButton.vue'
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
  <nav v-if="related?.length" aria-label="相关页面" class="flex flex-wrap gap-2">
    <UiButton
      v-for="item in related"
      :key="item.key"
      tag="RouterLink"
      :to="href(item.routeName)"
      variant="secondary"
      size="small"
    >{{ item.label }}</UiButton>
  </nav>
</template>
