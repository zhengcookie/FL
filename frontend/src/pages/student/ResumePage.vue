<template>
  <UiPageShell title="我的简历" back @back="goBack">
    <template #actions>
      <div class="flex items-center gap-2">
        <span class="text-xs text-ink-3">公开给招聘方</span>
        <UiSwitch :model-value="visibilityOpen" aria-label="公开给招聘方" @change="toggleVisibility" />
      </div>
      <UiButton variant="primary" size="small" @click="goEdit">编辑简历</UiButton>
    </template>

    <template #toolbar>
      <UiButton size="small" @click="triggerPdf">
        {{ resumeFileUrl ? '更换 PDF 附件' : '上传 PDF 附件' }}
      </UiButton>
      <UiButton v-if="resumeFileUrl" size="small" variant="text" :loading="deletingPdf" @click="deletePdf">删除 PDF 附件</UiButton>
      <UiButton
        v-if="resumeFileUrl"
        tag="a"
        :href="resumeFileUrl"
        target="_blank"
        rel="noopener"
        variant="ghost"
        size="small"
      >查看上传简历</UiButton>
      <input ref="pdfInput" type="file" accept=".pdf" hidden @change="onPdfChange" />
    </template>

    <div v-if="viewCount > 0" class="text-sm text-ink-2">
      近 7 天 {{ viewCount }} 家企业查看过你的简历
    </div>

    <UiAsyncSection
      :error="loadError"
      :empty="isEmpty"
      :retrying="retrying"
      :skeleton="false"
      error-title="简历加载失败"
      @retry="retry"
    >
      <template #empty>
        <UiEmptyState
          title="简历尚未创建"
          description="完善后可被招聘企业看到"
          action-text="去填写"
          @action="goEdit"
        />
      </template>

      <div class="flex flex-col gap-4">
        <OnlineResumePdf endpoint="/api/resume/pdf" error-text="简历 PDF 加载失败" />

        <section class="border-t border-line pt-4">
          <h2 class="m-0 mb-3 font-heading text-sm font-semibold text-ink">我的联系方式（企业授权后可见）</h2>
          <dl class="m-0 grid gap-3 text-sm sm:grid-cols-3">
            <div class="min-w-0">
              <dt class="text-xs text-ink-3">姓名</dt>
              <dd class="m-0 mt-0.5 break-words text-ink">{{ realName || '-' }}</dd>
            </div>
            <div class="min-w-0">
              <dt class="text-xs text-ink-3">电话</dt>
              <dd class="m-0 mt-0.5 break-words text-ink">{{ contactPhone || '-' }}</dd>
            </div>
            <div class="min-w-0">
              <dt class="text-xs text-ink-3">微信</dt>
              <dd class="m-0 mt-0.5 break-words text-ink">{{ wechat || '-' }}</dd>
            </div>
          </dl>
        </section>

        <section v-if="contactRequests.length > 0" class="border-t border-line pt-4">
          <h2 class="m-0 mb-1 font-heading text-sm font-semibold text-ink">收到的简历查看申请</h2>
          <ul class="m-0 flex list-none flex-col p-0">
            <li v-for="req in contactRequests" :key="req.id" class="border-b border-line py-3 last:border-b-0">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="min-w-0 flex-1 text-sm">
                  <div class="font-medium text-ink">{{ req.company_name }} · {{ req.contact_name }}</div>
                  <div v-if="req.message" class="mt-0.5 text-xs text-ink-3">附言：{{ req.message }}</div>
                  <div class="mt-0.5 text-xs text-ink-3">{{ describeContactRequest(req.status).label }} · {{ req.created_at }}</div>
                </div>
                <div class="flex shrink-0 flex-wrap items-center justify-end gap-2">
                  <UiButton variant="primary" v-if="req.status === 'pending'" size="small" @click="approveReq(req.id)">同意</UiButton>
                  <UiButton v-if="req.status === 'pending'" size="small" @click="rejectReq(req.id)">拒绝</UiButton>
                  <UiButton variant="text" v-if="req.status === 'approved'" size="small" @click="revokeReq(req.id)">撤回</UiButton>
                </div>
              </div>
              <CompanyContactInfo
                v-if="req.status === 'approved'"
                :approved="true"
                :company-name="req.company_name"
                :contact-name="req.contact_name"
                :phone="req.contact_phone"
                :email="req.contact_email"
                :wechat="req.wechat"
              />
            </li>
          </ul>
        </section>
      </div>
    </UiAsyncSection>
  </UiPageShell>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useAsyncPage } from '@/composables/useAsyncPage'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { resumeApi, type ResumeContactRequest, type ResumeUploadResult } from '@/api/resume'
import { describeContactRequest } from '@/utils/contactRequestStatus'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiEmptyState from '@/components/ui/UiEmptyState.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import OnlineResumePdf from '@/components/recruit/OnlineResumePdf.vue'
import CompanyContactInfo from '@/components/recruit/CompanyContactInfo.vue'
import { useConfirm } from '@/composables/useConfirm'
import UiSwitch from '@/components/ui/UiSwitch.vue'

const router = useRouter()
const pdfInput = ref<HTMLInputElement | null>(null)
const deletingPdf = ref(false)
// 简历本体（404 = 空态判据的载体，见 useAsyncPage itemsRef）
const resume = ref<{ real_name?: string; contact_phone?: string; wechat?: string; resume_file_url?: string; visibility?: string } | null>(null)
const viewCount = ref(0)
const visibilityOpen = ref(false)
const contactRequests = ref<ResumeContactRequest[]>([])
const realName = ref('')
const contactPhone = ref('')
const wechat = ref('')
const resumeFileUrl = ref('')

function goBack() {
  router.push({ name: 'StudentProfile' })
}
function goEdit() {
  router.push({ name: 'StudentResumeEdit' })
}

function triggerPdf() {
  pdfInput.value?.click()
}

async function onPdfChange(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    ElMessage.error('仅支持 PDF 文件')
    input.value = ''
    return
  }
  if (file.size > 50 * 1024 * 1024) {
    ElMessage.error('文件大小超出限制，最大允许50MB')
    input.value = ''
    return
  }
  const fd = new FormData()
  fd.append('file', file)
  try {
    const res: ResumeUploadResult = await resumeApi.uploadPdf(fd)
    resumeFileUrl.value = res.url || ''
    ElMessage.success('上传成功')
    load()
    loadViewStats()
  } catch {}
  input.value = ''
}

async function deletePdf() {
  // 删除不可恢复，先确认（Standards 审查）
  try {
    await useConfirm().confirmDanger('确定删除已上传的 PDF 附件吗？此操作不可恢复。', '删除附件', { type: 'warning' })
  } catch {
    return
  }
  deletingPdf.value = true
  try {
    await resumeApi.deletePdf()
    resumeFileUrl.value = ''
    ElMessage.success('附件已删除')
  } catch {} finally {
    deletingPdf.value = false
  }
}

async function toggleVisibility(val: boolean) {
  const vis = val ? 'open' : 'hidden'
  try {
    await resumeApi.updateVisibility(vis)
    visibilityOpen.value = val
    ElMessage.success(val ? '已公开' : '已设为不公开')
  } catch {
    visibilityOpen.value = !val
  }
}

// 三态收编（#1101）：loader 只管拉数据与写响应；404（尚未创建简历）= 空态、
// 其余 = 错误态，均由 useAsyncPage 判定（loadErrorKind 复用 ApiErrorKind）。
const { loadError, retrying, isEmpty, retry, run: load } = useAsyncPage(async () => {
  const data: any = await resumeApi.get()
  if (!data) return
  return data
}, {
  apply: (data) => {
    resume.value = data || null
    realName.value = data.real_name || ''
    contactPhone.value = data.contact_phone || ''
    wechat.value = data.wechat || ''
    resumeFileUrl.value = data.resume_file_url || ''
    visibilityOpen.value = data.visibility === 'open'
  }, itemsRef: resume })

/** 浏览统计是旁路数据（失败静默降级），不参与本页三态。 */
async function loadViewStats() {
  try {
    // 注解层：@Success 200 response.R{data=object{count=integer}}
    viewCount.value = (await resumeApi.getViewStats())?.count || 0
  } catch {}
}

async function loadContactRequests() {
  try {
    const res = await resumeApi.listContactRequests({ page: 1, page_size: 20 })
    contactRequests.value = res?.items || []
  } catch {}
}
async function approveReq(id: number) {
  try { await resumeApi.approveContactRequest(id); ElMessage.success('已同意'); loadContactRequests() } catch (e: any) { ElMessage.error(e?.message || '操作失败') }
}
async function rejectReq(id: number) {
  try { await resumeApi.rejectContactRequest(id); ElMessage.success('已拒绝'); loadContactRequests() } catch (e: any) { ElMessage.error(e?.message || '操作失败') }
}
async function revokeReq(id: number) {
  try { await resumeApi.revokeContactRequest(id); ElMessage.success('已撤回'); loadContactRequests() } catch (e: any) { ElMessage.error((e as any)?.message || '操作失败') }
}

onMounted(() => {
  load()
  loadViewStats()
  loadContactRequests()
})
</script>
