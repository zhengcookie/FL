<!-- Lucian UX/UI Prompt #432 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#432 -->
<template>
  <UiPageShell title="我的简历" class="mx-auto max-w-5xl" back @back="goBack">
    <template #actions>
      <UiButton v-if="resume && !isEmpty && hasContent" variant="primary" @click="goEdit">编辑简历</UiButton>
    </template>
    <UiAsyncSection :loading="firstLoading" :error="loadError && !isEmpty" :retrying="retrying" error-title="简历加载失败" @retry="retry">
      <template #skeleton><UiSkeleton variant="list" :count="4" /></template>
      <div class="grid items-start gap-9 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-12">
        <div class="min-w-0">
          <UiEmptyState v-if="isEmpty" title="简历尚未创建" description="填写求职意向和工作经历，保存后可选择是否公开。" action-text="去填写" @action="goEdit" />
          <template v-else-if="resume">
            <section>
              <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 class="m-0 text-lg font-semibold text-ink">在线简历</h2>
                <span v-if="resume.updated_at" class="text-sm text-ink-3">更新于 {{ formatDateTime(resume.updated_at) }}</span>
              </div>
              <div v-if="!hasContent" class="flex flex-col items-start gap-4 rounded-card bg-canvas p-6 sm:p-8">
                <UiIcon name="file-text" :size="32" class="text-ui-soft-ink" />
                <p class="m-0 text-lg font-semibold text-ink">还没有填写在线简历</p>
                <p class="m-0 text-base leading-relaxed text-ink-2">先填写求职意向、工作经历和联系方式。</p>
                <div class="flex flex-wrap items-center gap-3">
                  <UiButton variant="primary" @click="goEdit">填写简历</UiButton>
                  <UiButton variant="text" :aria-expanded="preview" @click="preview = !preview">{{ preview ? '收起预览' : '预览 PDF' }}</UiButton>
                </div>
              </div>
              <OnlineResumePdf v-if="hasContent || preview" :class="{ 'mt-4': !hasContent }" class="resume-preview" endpoint="/api/resume/pdf" error-text="简历 PDF 加载失败" />
            </section>
            <section v-if="hasContent" class="mt-8">
              <h2 class="m-0 mb-5 text-lg font-semibold text-ink">我的联系方式<span class="text-sm font-normal text-ink-2">（企业授权后可见）</span></h2>
              <dl class="m-0 grid gap-5 sm:grid-cols-3">
                <div v-for="field in [{ label: '姓名', value: resume.real_name }, { label: '电话', value: resume.contact_phone }, { label: '微信', value: resume.wechat }]" :key="field.label" class="min-w-0">
                  <dt class="text-sm text-ink-3">{{ field.label }}</dt>
                  <dd class="m-0 mt-2 break-all text-base text-ink">{{ field.value || '未填写' }}</dd>
                </div>
              </dl>
            </section>
          </template>
        </div>
        <aside class="min-w-0 space-y-7">
          <section v-if="resume && !isEmpty" class="rounded-card bg-ui-soft p-5">
            <div class="flex items-center justify-between gap-3">
              <h2 class="m-0 text-base font-semibold text-ink">公开给招聘方</h2>
              <UiSwitch :model-value="visibilityOpen" :loading="changing" :disabled="uploading" aria-label="公开给招聘方" @change="toggleVisibility" />
            </div>
            <p v-if="viewCount > 0" class="m-0 mt-3 text-sm leading-relaxed text-ink-2">近 7 天 <strong class="text-ui-soft-ink">{{ viewCount }}</strong> 家企业查看过你的简历</p>
          </section>
          <section>
            <h2 class="m-0 mb-4 text-lg font-semibold text-ink">附件简历</h2>
            <button type="button" class="u432-dz flex w-full cursor-pointer flex-col items-center gap-3 overflow-hidden rounded-card border border-dashed border-line bg-transparent px-4 py-7 text-ink hover:bg-ui-soft"
              :class="{ dragging }" :disabled="uploading || deletingPdf || changing" :aria-busy="uploading"
              @dragover.prevent="dragging = true" @dragleave="dragging = false" @drop.prevent="dropPdf" @click="triggerPdf">
              <UiIcon :key="String(uploading)" :name="uploading ? 'file-text' : 'upload-cloud'" :size="32" class="pointer-events-none text-ui-soft-ink" />
              <span role="status" class="pointer-events-none text-base font-medium">{{ uploading ? '正在上传…' : resumeFileUrl ? '更换 PDF 附件' : '上传 PDF 附件' }}</span>
              <span class="pointer-events-none text-sm text-ink-2">点击或拖入文件，最大 50 MB</span>
            </button>
            <input ref="pdfInput" type="file" accept=".pdf" hidden @change="onPdfChange" />
            <div v-if="resumeFileUrl" class="mt-3 flex flex-wrap items-center justify-between gap-2">
              <UiButton tag="a" :href="resumeFileUrl" target="_blank" rel="noopener" variant="ghost" size="small">查看上传简历</UiButton>
              <UiButton size="small" variant="text" :loading="deletingPdf" :disabled="uploading" @click="deletePdf">删除 PDF 附件</UiButton>
            </div>
          </section>
        </aside>
        <section v-if="!isEmpty && resume && contactRequests.length > 0" class="min-w-0 border-t border-line pt-7 lg:col-span-2">
          <h2 class="m-0 mb-3 font-heading text-lg font-semibold text-ink">收到的简历查看申请</h2>
          <ul class="m-0 flex list-none flex-col p-0">
            <li v-for="req in contactRequests" :key="req.id" class="border-b border-line py-5 last:border-b-0">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="min-w-0 flex-1 basis-48 break-words text-base leading-relaxed">
                  <div class="font-medium text-ink">{{ req.company_name }} · {{ req.contact_name }}</div>
                  <div v-if="req.message" class="mt-2 text-sm text-ink-3">附言：{{ req.message }}</div>
                  <div class="mt-2 text-sm text-ink-3">{{ describeContactRequest(req.status).label }} · {{ formatDateTime(req.created_at) }}</div>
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
import { computed, ref, onMounted } from 'vue'
import { useAsyncPage } from '@/composables/useAsyncPage'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { resumeApi, type ResumeContactRequest, type ResumeData, type ResumeUploadResult } from '@/api/resume'
import { describeContactRequest } from '@/utils/contactRequestStatus'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiEmptyState from '@/components/ui/UiEmptyState.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import OnlineResumePdf from '@/components/recruit/OnlineResumePdf.vue'
import CompanyContactInfo from '@/components/recruit/CompanyContactInfo.vue'
import { useConfirm } from '@/composables/useConfirm'
import UiIcon from '@/components/ui/UiIcon.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import { formatDateTime } from '@/utils/format'
import UiSwitch from '@/components/ui/UiSwitch.vue'

const router = useRouter()
const pdfInput = ref<HTMLInputElement | null>(null)
const deletingPdf = ref(false)
// 简历本体（404 = 空态判据的载体，见 useAsyncPage itemsRef）
const resume = ref<ResumeData | null>(null)
const preview = ref(false)
const hasContent = computed(() => {
  const r = resume.value
  return !!r && Boolean(r.real_name || r.contact_phone || r.wechat || r.region || r.expected_position_id ||
    r.expected_position_extra || r.expected_regions?.length || r.experience_years || r.self_intro ||
    r.resume_certifications?.length || r.resume_experiences?.length || r.photos?.length ||
    r.job_nature || r.available_in || r.salary_min || r.salary_max || r.salary_negotiable)
})
const viewCount = ref(0)
const visibilityOpen = ref(false)
const contactRequests = ref<ResumeContactRequest[]>([])
const uploading = ref(false)
const dragging = ref(false)
const changing = ref(false)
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

function onPdfChange(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) void uploadPdf(file)
}

function dropPdf(event: DragEvent) {
  dragging.value = false
  const files = event.dataTransfer?.files
  if (!files?.length) return
  if (files.length !== 1) return ElMessage.warning('请一次上传一份简历')
  void uploadPdf(files[0])
}

async function uploadPdf(file: File) {
  if (uploading.value || deletingPdf.value || changing.value) return
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    ElMessage.error('仅支持 PDF 文件')
    return
  }
  if (file.size > 50 * 1024 * 1024) {
    ElMessage.error('文件大小超出限制，最大允许50MB')
    return
  }
  uploading.value = true
  const fd = new FormData()
  fd.append('file', file)
  try {
    const res: ResumeUploadResult = await resumeApi.uploadPdf(fd)
    resumeFileUrl.value = res.url || ''
    ElMessage.success('上传成功')
    await load()
    loadViewStats()
  } catch {} finally {
    uploading.value = false
  }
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
  changing.value = true
  const vis = val ? 'open' : 'hidden'
  try {
    await resumeApi.updateVisibility(vis)
    visibilityOpen.value = val
    ElMessage.success(val ? '已公开' : '已设为不公开')
  } catch {
    visibilityOpen.value = !val
  } finally {
    changing.value = false
  }
}

// 三态收编（#1101）：loader 只管拉数据与写响应；404（尚未创建简历）= 空态、
// 其余 = 错误态，均由 useAsyncPage 判定（loadErrorKind 复用 ApiErrorKind）。
const { firstLoading, loadError, retrying, isEmpty, retry, run: load } = useAsyncPage(async () => {
  return resumeApi.get()
}, {
  apply: (data) => {
    resume.value = data || null
    resumeFileUrl.value = data?.resume_file_url || ''
    visibilityOpen.value = data?.visibility === 'open'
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

<style scoped>
.resume-preview :deep(iframe) { height: clamp(26rem, 58vh, 42rem); }
.u432-dz.dragging { background: var(--color-primary-soft); border-style: solid; border-color: var(--color-primary-600); }
@media (prefers-reduced-motion: no-preference) {
  .u432-dz { transition: background-color .25s cubic-bezier(.2,.8,.2,1), transform .5s cubic-bezier(.3,1.5,.5,1); }
  .u432-dz.dragging { transform: scale(1.03); }
  .u432-dz[aria-busy="true"] :deep(svg) { animation: u432-drop .75s cubic-bezier(.3,1.2,.5,1) both; }
}
@keyframes u432-drop {
  0% { transform: translateY(-150px) rotate(-14deg); opacity: 0; }
  45% { transform: translateY(4px) rotate(2deg) scale(1.06,.9); opacity: 1; }
  65% { transform: translateY(-3px) scale(.98,1.03); }
  100% { transform: none; }
}
</style>
