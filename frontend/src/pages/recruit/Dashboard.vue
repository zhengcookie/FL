<template>
  <div class="flex flex-col gap-6">
    <UiAsyncSection
      :loading="loading"
      :error="loadError"
      :retrying="retrying"
      error-title="工作台加载失败"
      error-description="网络或服务端异常，可重试"
      @retry="retry"
    >
      <template #skeleton>
        <div class="h-8 w-40 rounded-ctl bg-canvas" />
        <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div v-for="n in 4" :key="n" class="h-28 rounded-card border border-line bg-panel" />
        </div>
        <div class="grid grid-cols-1 gap-4 lg:grid-cols-7">
          <div class="h-[300px] rounded-card border border-line bg-panel lg:col-span-4" />
          <div class="h-[300px] rounded-card border border-line bg-panel lg:col-span-3" />
        </div>
      </template>

      <div class="flex flex-col gap-6">
        <UiPageHeader title="招聘工作台" class="mb-0!">
          <template #actions>
            <router-link
              :to="href('RecruitResumes')"
              class="inline-flex items-center gap-1 rounded-ctl bg-ui-600 px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-ui-700"
            >
              浏览简历
              <UiIcon name="arrow-right" />
            </router-link>
            <router-link
              :to="href('RecruitJobManage')"
              class="inline-flex items-center gap-1 rounded-ctl border border-line-strong bg-panel px-4 py-2 text-sm text-ink-2 transition-colors duration-150 hover:border-ui-300 hover:underline"
            >
              管理职位
              <UiIcon name="arrow-right" />
            </router-link>
          </template>
        </UiPageHeader>

        <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <UiStatCard label="简历库" :value="resumeTotal" unit="份" icon="id-card" tone="brand" />
          <UiStatCard label="待同意申请" :value="pendingCount" unit="条" icon="message-square" tone="warn" />
          <UiStatCard label="已同意申请" :value="approvedCount" unit="条" icon="circle-check" tone="ok" />
          <UiStatCard label="我的职位" :value="jobsTotal" unit="个" icon="clipboard-list" tone="neutral" />
        </div>
        <p v-if="requestsTruncated" class="m-0 text-xs text-ink-3">状态统计基于已载入的 {{ requests.length }} 条申请</p>

        <div class="grid gap-4 lg:grid-cols-7">
          <DashboardPanel class="lg:col-span-4" title="最近联系申请">
            <template #actions>
              <router-link
                :to="href('RecruitRequests')"
                class="inline-flex items-center gap-1 text-sm text-ui-soft-ink hover:underline"
              >
                查看全部
                <UiIcon name="arrow-right" class="text-xs" />
              </router-link>
            </template>
            <DashboardList :items="recentRequestItems" empty-text="暂无联系申请" />
          </DashboardPanel>

          <DashboardPanel class="lg:col-span-3" title="最近公开简历">
            <template #actions>
              <router-link
                :to="href('RecruitResumes')"
                class="inline-flex items-center gap-1 text-sm text-ui-soft-ink hover:underline"
              >
                进入简历库
                <UiIcon name="arrow-right" class="text-xs" />
              </router-link>
            </template>
            <DashboardList :items="recentResumeItems" empty-text="暂无公开简历" />
          </DashboardPanel>
        </div>
      </div>
    </UiAsyncSection>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { href } from '@/config/pages'
import { recruitApi, type RecruitContactRequest, type RecruitResumeItem } from '@/api/recruit'
import { jobApi } from '@/api/job'
import { useAsyncPage } from '@/composables/useAsyncPage'
import { contactBadge, describeContactRequest } from '@/utils/contactRequestStatus'
import { formatDateTime } from '@/utils/format'
import UiIcon from '@/components/ui/UiIcon.vue'
import UiPageHeader from '@/components/ui/UiPageHeader.vue'
import UiStatCard from '@/components/ui/UiStatCard.vue'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import DashboardPanel from '@/components/dashboard/DashboardPanel.vue'
import DashboardList from '@/components/dashboard/DashboardList.vue'
import type { DashboardListItem } from '@/components/dashboard/DashboardList.vue'

const REQUEST_PAGE_SIZE = 100
const REQUEST_MAX_PAGES = 5

interface RecruitDashboardBundle {
  resumes: { items: RecruitResumeItem[]; total: number }
  requests: { items: RecruitContactRequest[]; total: number; truncated: boolean }
  jobsTotal: number
}

const resumes = ref<RecruitResumeItem[]>([])
const resumeTotal = ref(0)
const requests = ref<RecruitContactRequest[]>([])
const requestsTruncated = ref(false)
const jobsTotal = ref(0)

const pendingCount = computed(() => requests.value.filter((item) => item.status === 'pending').length)
const approvedCount = computed(() => requests.value.filter((item) => item.status === 'approved').length)

const recentRequestItems = computed<DashboardListItem[]>(() =>
  requests.value.slice(0, 5).map((item) => {
    const status = describeContactRequest(item.status)
    return {
      key: item.id,
      title: `学员 #${item.student_user_id}`,
      subtitle: [item.message, item.created_at ? formatDateTime(item.created_at) : ''].filter(Boolean).join(' · '),
      icon: 'message-square',
      badge: status.label,
      badgeTone: status.tone,
      to: href('RecruitRequests')
    }
  })
)

const recentResumeItems = computed<DashboardListItem[]>(() =>
  resumes.value.slice(0, 5).map((item) => {
    const contact = contactBadge(item.contact_state)
    const region = (item.expected_regions ?? []).filter(Boolean).slice(0, 2).join(' / ')
    return {
      key: item.user_id,
      title: item.real_name || item.real_name_masked || '匿名学员',
      subtitle: [item.expected_position_extra || '期望职位未填写', region].filter(Boolean).join(' · '),
      icon: 'id-card',
      badge: contact?.label,
      badgeTone: contact?.tone,
      to: href('RecruitResumeDetail', { id: String(item.user_id) })
    }
  })
)

async function fetchAllRequests(): Promise<RecruitDashboardBundle['requests']> {
  const all: RecruitContactRequest[] = []
  let total = 0
  for (let page = 1; page <= REQUEST_MAX_PAGES; page += 1) {
    const res = await recruitApi.listMyRequests({ page, page_size: REQUEST_PAGE_SIZE })
    const items = res?.items ?? []
    total = typeof res?.total === 'number' ? res.total : Math.max(total, all.length + items.length)
    all.push(...items)
    if (items.length < REQUEST_PAGE_SIZE || all.length >= total) break
  }
  return { items: all, total, truncated: all.length < total }
}

async function fetchDashboard(): Promise<RecruitDashboardBundle> {
  const [resumeRes, requestBundle, jobRes] = await Promise.all([
    recruitApi.listResumes({ page: 1, page_size: 5 }),
    fetchAllRequests(),
    jobApi.listMyJobs({ page: 1, page_size: 1 })
  ])
  return {
    resumes: { items: resumeRes?.items ?? [], total: resumeRes?.total ?? 0 },
    requests: requestBundle,
    jobsTotal: jobRes?.total ?? 0
  }
}

const { loading, loadError, retrying, retry, run } = useAsyncPage(
  () => fetchDashboard(),
  {
    apply: (bundle) => {
      resumes.value = bundle.resumes.items
      resumeTotal.value = bundle.resumes.total
      requests.value = bundle.requests.items
      requestsTruncated.value = bundle.requests.truncated
      jobsTotal.value = bundle.jobsTotal
    }
  }
)

onMounted(run)
</script>
