<template>
  <main class="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6">
    <nav class="flex items-center justify-between gap-2" aria-label="课程导航">
      <UiIconButton
        icon="arrow-left"
        :label="readEntry(entry).school ? '返回课程目录' : '返回课程中心'"
        size="sm"
        variant="text"
        @click="returnFromLearning(router, entry)"
      />
      <ThemeToggle variant="ghost" />
    </nav>
    <UiAsyncSection :loading="firstLoading" :error="loadError" :empty="isEmpty" :retrying="retrying"
      error-title="课程加载失败" @retry="retry">
      <template #skeleton><LearningSkeleton variant="lesson" label="正在加载课程内容" /></template>
      <template #empty>
        <UiEmptyState
          title="课程不存在"
          description="该课程可能已下架。"
          action-text="浏览其他课程"
          @action="goCourseList"
        />
      </template>
      <LearningSkeleton v-if="entering" variant="lesson" label="正在加载课程内容" />
      <template v-else-if="course">
        <section class="py-4">
          <div class="grid items-center gap-6 lg:gap-10 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <CourseCover :src="course.cover_image" :title="course.name" class="aspect-video w-full" />
            <div class="min-w-0 space-y-4">
              <h1 class="m-0 break-words text-2xl lg:text-3xl font-semibold text-ink">{{ course.name }}</h1>
              <p v-if="course.points_price && !study?.course_info.entitled" class="text-sm text-ink-2">{{ course.points_price }} 积分解锁</p>
              <p v-if="course.description" class="whitespace-pre-wrap break-words text-ink-2">{{ course.description }}</p>
              <div v-if="study?.is_enrolled" class="flex items-center gap-3 text-sm text-ink-2">
                <div class="h-1.5 flex-1 overflow-hidden rounded-ctl bg-line">
                  <div class="h-full bg-ui-600" :style="{ width: Math.max(0, Math.min(100, study.progress)) + '%' }" />
                </div>
                已学 {{ Math.round(study.progress) }}%
              </div>
              <div class="flex flex-wrap gap-2">
                <UiButton v-if="course.chapters.length || locked" variant="primary" :loading="redeeming" @click="begin()">
                  {{ actionLabel }}
                </UiButton>
                <UiButton v-if="isStudent" variant="ghost" @click="toggleFavorite">
                  {{ favorited ? '取消收藏' : '收藏课程' }}
                </UiButton>
              </div>
            </div>
          </div>
        </section>
        <section class="py-4">
          <div class="flex items-center justify-between border-b border-line pb-3">
            <h2 class="m-0 text-lg font-semibold text-ink">章节目录</h2>
            <span class="text-sm text-ink-2">共 {{ course.chapters.length }} 章</span>
          </div>
          <UiEmptyState v-if="!course.chapters.length" size="sm" description="暂无已发布章节" />
          <ol v-else class="m-0 list-none divide-y divide-line p-0">
            <li v-for="(chapter, index) in course.chapters" :key="chapter.chapter_id" class="flex items-center justify-between gap-4 px-3 py-3 hover:bg-canvas"
              :class="{ 'bg-ui-soft': chapter.chapter_id === resumeChapter?.chapter_id }">
              <button type="button" class="flex min-w-0 flex-1 cursor-pointer items-start gap-3 border-0 bg-transparent py-2 text-left text-base text-ink hover:underline" @click="begin(chapter.chapter_id)">
                <span class="shrink-0 font-semibold tabular-nums text-ui-soft-ink">{{ String(index + 1).padStart(2, '0') }}</span>
                <span class="min-w-0 break-words">{{ chapter.title }}</span>
                <span v-if="chapter.chapter_id === resumeChapter?.chapter_id" class="shrink-0 text-sm leading-6 text-ui-soft-ink">上次学到</span>
              </button>
              <span v-if="chapter.duration > 0" class="shrink-0 text-sm text-ink-3">{{ chapter.duration }} 分钟</span>
            </li>
          </ol>
        </section>
      </template>
    </UiAsyncSection>
  </main>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { courseApi, type CourseDetailDTO, type PublicCourseDetailDTO } from '@/api/course'
import { pointsApi } from '@/api/points'
import ThemeToggle from '@/components/ui/ThemeToggle.vue'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiIconButton from '@/components/ui/UiIconButton.vue'
import CourseCover from './CourseCover.vue'
import UiEmptyState from '@/components/ui/UiEmptyState.vue'
import LearningSkeleton from './LearningSkeleton.vue'
import { readEntry, returnFromLearning, saveEntry } from '@/utils/learningEntry'
import { useAsyncPage } from '@/composables/useAsyncPage'
import { useConfirm } from '@/composables/useConfirm'
import { useFavorite } from '@/composables/useFavorite'
import { href } from '@/config/pages'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const confirm = useConfirm()
const courseId = computed(() => Number(route.params.courseId))
const isStudent = computed(() => auth.isLoggedIn && auth.userInfo?.role === 'hrwai_user')
const course = ref<PublicCourseDetailDTO | null>(null)
const study = ref<CourseDetailDTO | null>(null)
const redeeming = ref(false)
const intent = /^#learn-(0|[1-9]\d*)(?:-([a-z0-9]{1,16}))?$/.exec(route.hash)
const entry = typeof route.query.school === 'string'
  ? saveEntry({ school: route.query.school })
  : intent?.[2] ?? history.state?.learningEntry
const entering = ref(Boolean(intent))
let pendingIntent = Boolean(intent)

const { firstLoading, loadError, isEmpty, retrying, retry, run } = useAsyncPage(
  async () => {
    const id = courseId.value
    const publicDetail = await courseApi.getPublicCourseDetail(id)
    const studentDetail = isStudent.value ? await courseApi.getCourseDetail(id) : null
    return { publicDetail, studentDetail }
  },
  {
    credentialScoped: false,
    itemsRef: course,
    apply: ({ publicDetail, studentDetail }) => {
      course.value = publicDetail
      study.value = studentDetail
      if (pendingIntent) {
        pendingIntent = false
        void begin(Number(intent?.[1]) || undefined).finally(() => { entering.value = false })
      }
    }
  }
)
watch([courseId, isStudent], () => {
  course.value = null
  study.value = null
  void run()
}, { immediate: true })
const { favorited, load: loadFavorite, toggle: toggleFavorite } = useFavorite('course', () => course.value?.course_id)
watch(() => course.value?.course_id, (id) => {
  if (id && isStudent.value) {
    void courseApi.recordCourseBrowse(id).catch(() => undefined)
    void loadFavorite()
  }
})

const locked = computed(() => isStudent.value && Boolean(course.value?.points_price) && study.value?.course_info.entitled !== true)
const resumeChapter = computed(() => course.value?.chapters.find(chapter => chapter.chapter_id === study.value?.last_chapter_id))
const actionLabel = computed(() => {
  if (!isStudent.value) return '登录后学习'
  if (locked.value) return '积分兑换'
  return resumeChapter.value ? '继续学习' : '开始学习'
})

function goCourseList() {
  void router.push(href('CourseList'))
}

async function begin(chapterId?: number) {
  const item = course.value
  if (!item || redeeming.value) return
  if (!isStudent.value) {
    const role = auth.isLoggedIn ? auth.userInfo?.role : undefined
    if (role === 'admin' || role === 'tutor') {
      try {
        await confirm.confirm('继续将切换此浏览器的共享登录身份。', '使用学员账号登录')
      } catch {
        return
      }
    }
    const path = router.resolve(href('PublicCourseDetail', { courseId: item.course_id })).path
    const redirect = path + '#learn-' + (chapterId ?? 0) + (entry ? '-' + entry : '')
    await router.push({ ...href('Login'), query: { redirect, course_auth: role ? '1' : undefined } })
    return
  }
  if (locked.value) {
    try {
      await confirm.confirm(`使用 ${item.points_price} 积分兑换这门课程？`, '积分兑换')
    } catch {
      return
    }
    redeeming.value = true
    try {
      await pointsApi.redeemCourse(item.course_id)
      if (courseId.value !== item.course_id) return
      await run()
      if (locked.value || !course.value) return
    } catch {
      // 请求层统一报告兑换失败。
      return
    } finally {
      redeeming.value = false
    }
  }
  const chapters = course.value?.chapters ?? []
  const nextChapter = chapterId ? chapters.find(ch => ch.chapter_id === chapterId)?.chapter_id
    : resumeChapter.value?.chapter_id ?? chapters[0]?.chapter_id
  if (nextChapter) {
    const target = { ...href('ChapterView', { courseId: item.course_id, chapterId: nextChapter }), query: { entry } }
    if (entering.value) await router.replace(target)
    else await router.push(target)
  }
}
</script>
