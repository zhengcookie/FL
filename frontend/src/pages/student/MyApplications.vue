<!-- Lucian UX/UI Prompt #044 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#044 -->
<template>
  <UiPageShell title="我的投递" class="mx-auto max-w-5xl">
    <template #actions><StudentRelatedLinks group="jobs" /></template>
    <UiAsyncSection
      :error="loadError"
      :loading="firstLoading"
      :empty="isEmpty"
      :retrying="retrying"
      error-title="投递记录加载失败"
      @retry="handleRetry"
    >
      <template #skeleton>
        <UiSkeleton variant="list" :count="4"  />
      </template>

      <ul class="m-0 list-none divide-y divide-line border-t border-line p-0">
        <li v-for="item in items" :key="item.id" class="py-6 sm:py-7">
          <div class="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-3 sm:grid-cols-[minmax(0,1fr)_8rem_8rem_5rem] sm:items-center">
            <div class="min-w-0 break-words">
              <RouterLink :to="href('JobDetail', { id: String(item.job_posting_id) })" class="text-lg font-semibold leading-relaxed text-ink no-underline hover:text-ui-soft-ink hover:underline">
                {{ item.job_title || '职位 #' + item.job_posting_id }}
              </RouterLink>
              <p v-if="item.company_name" class="m-0 mt-1.5 text-sm leading-relaxed text-ink-2">{{ item.company_name }}</p>
              <time :datetime="item.created_at" class="mt-2 block text-sm tabular-nums text-ink-3">投递于 {{ formatDateTime(item.created_at) }}</time>
            </div>
            <div class="text-right sm:text-center">
              <UiTag :tone="describeApplication(item.status).tone" size="small">{{ describeApplication(item.status).label }}</UiTag>
            </div>
            <div>
              <button v-if="approvedContactFor(item)" type="button" class="u044-toggle flex min-h-11 cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-sm text-ui-soft-ink hover:underline"
                :aria-expanded="expanded === item.id" :aria-controls="'contact-' + item.id" @click="expanded = expanded === item.id ? null : item.id">
                企业联系方式<span aria-hidden="true" class="relative size-4" />
              </button>
            </div>
            <div class="text-right">
              <UiButton v-if="item.status === 'applied'" variant="ghost" size="small" @click="openWithdraw(item)">撤回</UiButton>
            </div>
          </div>
          <!-- #487：投递即授权（source=application approved）→ 展示企业联系方式 -->
          <div v-if="approvedContactFor(item)" :id="'contact-' + item.id" class="u044-body" :aria-hidden="expanded !== item.id" :inert="expanded !== item.id">
            <div class="min-h-0 overflow-hidden">
              <CompanyContactInfo class="mt-4" :approved="true"
                :company-name="approvedContactFor(item)?.company_name"
                :contact-name="approvedContactFor(item)?.contact_name"
                :phone="approvedContactFor(item)?.contact_phone"
                :email="approvedContactFor(item)?.contact_email"
                :wechat="approvedContactFor(item)?.wechat" />
            </div>
          </div>
        </li>
      </ul>
      <template #empty>
        <UiEmptyState description="暂无投递记录" action-text="去职位广场" @action="router.push(href('JobPlaza'))" />
      </template>
    </UiAsyncSection>
    <div v-if="total > pageSize" class="flex justify-center">
      <UiPagination
      v-model:current-page="page"
      :page-size="pageSize"
      :total="total"
      :show-total="false"
      @current-change="handlePageChange"
    />
    </div>

    <!-- 撤回弹窗（spec #449 决定 10 的 UI 落点）：「一并撤回联系方式授权」默认不勾选 -->
    <UiDialog v-model="withdrawVisible" title="撤回投递" width="440px" confirm-text="确认撤回" :confirm-loading="withdrawing" @confirm="confirmWithdraw">
      <p class="m-0 mb-3 break-words text-base font-semibold text-ink">{{ current?.job_title }}</p>
      <div class="text-sm leading-loose text-ink-2">确定撤回这条投递吗？撤回后可以重新投递同一职位。</div>
      <UiCheckbox v-model="revokeContact" class="mt-3">一并撤回对该企业的联系方式授权</UiCheckbox>
    </UiDialog>
  </UiPageShell>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { href } from '@/config/pages'
import { formatDateTime } from '@/utils/format'
import StudentRelatedLinks from '@/components/student/StudentRelatedLinks.vue'
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { jobApi, type JobApplication } from '@/api/job'
import { resumeApi, type ResumeContactRequest } from '@/api/resume'
import { describeApplication } from '@/utils/applicationStatus'
import { useAsyncPage } from '@/composables/useAsyncPage'
import UiButton from '@/components/ui/UiButton.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import CompanyContactInfo from '@/components/recruit/CompanyContactInfo.vue'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import UiEmptyState from '@/components/ui/UiEmptyState.vue'
import UiPagination from '@/components/ui/UiPagination.vue'
import UiDialog from '@/components/ui/UiDialog.vue'
import UiTag from '@/components/ui/UiTag.vue'
import UiCheckbox from '@/components/ui/UiCheckbox.vue'

const router = useRouter()
const expanded = ref<number | null>(null)
const items = ref<JobApplication[]>([])
// #487：approved 的联系方式交换（投递产生/企业发起）用于企业联系方式展示
const approvedContacts = ref<ResumeContactRequest[]>([])
const withdrawVisible = ref(false)
const withdrawing = ref(false)
const revokeContact = ref(false) // 默认不勾选（决定 10）
const current = ref<JobApplication | null>(null)

const {
  firstLoading,
  loadError,
  retrying,
  isEmpty,
  retry: handleRetry,
  total,
  page,
  pageSize,
  run: load,
  handlePageChange
} = useAsyncPage(
  async () => {
    const res = await jobApi.listMyApplications({ page: page.value, page_size: pageSize.value })
    // 审批过的联系方式是**第二条取数流**（不是写回），因此留在 loader：与列表同一轮装载，
    // 一起过代数校验——搬进 apply 会让它绕过守卫，旧轮的联系方式落进新页。
    const approved: ResumeContactRequest[] = []
    try {
      // 后端列表单页上限 20：翻页取全量 approved，避免申请多时较早企业的联系方式缺失（Standards 审查）
      for (let p = 1; p <= 10; p++) {
        const reqs = await resumeApi.listContactRequests({ page: p, page_size: 20 })
        const batch = reqs?.items || []
        approved.push(...batch.filter((r) => r.status === 'approved'))
        if (batch.length < 20) break
      }
    } catch {}
    return { res, approved }
  },
  {
    apply: ({ res, approved }) => {
      expanded.value = null
      items.value = res?.items || []
      total.value = res?.total || 0
      approvedContacts.value = approved
    },
    credentialScoped: false,
    itemsRef: items
  } // 招聘域不受证件过滤（#604 opt-out）
)

// 找该投递对应企业的已授权联系方式（按 recruiter_id 匹配）
function approvedContactFor(item: JobApplication) {
  return approvedContacts.value.find((r: any) => r.recruiter_id === item.recruiter_id) || null
}

function openWithdraw(item: JobApplication) {
  current.value = item
  revokeContact.value = false
  withdrawVisible.value = true
}

async function confirmWithdraw() {
  if (!current.value) return
  withdrawing.value = true
  try {
    await jobApi.withdrawApplication(current.value.id, revokeContact.value)
    ElMessage.success('投递已撤回')
    withdrawVisible.value = false
    load()
  } catch (e: any) {
    ElMessage.error(e?.message || '撤回失败')
  } finally {
    withdrawing.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.u044-toggle span::before, .u044-toggle span::after {
  content: '';
  position: absolute;
  inset: 7px 1px;
  background: currentColor;
}
.u044-toggle[aria-expanded="false"] span::after { transform: rotate(90deg); }
.u044-body { display: grid; grid-template-rows: 0fr; }
.u044-body[aria-hidden="false"] { grid-template-rows: 1fr; }
@media (prefers-reduced-motion: no-preference) {
  .u044-body { transition: grid-template-rows .5s cubic-bezier(.2,.8,.2,1); }
  .u044-toggle span::after { transition: transform .5s cubic-bezier(.34,1.45,.64,1); }
}
</style>
