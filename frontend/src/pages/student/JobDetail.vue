<!-- Lucian UX/UI Prompt #008 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#008 -->
<template>
  <UiPageShell title="职位详情" class="mx-auto max-w-5xl" back @back="router.push(href('JobPlaza'))">
    <template #actions>
      <button v-if="data" type="button" class="u008 flex min-h-11 cursor-pointer items-center gap-2 border-0 bg-transparent px-2 text-sm text-ink-2 hover:text-ui-soft-ink" :class="{ copied }" @click="copyLink">
        <span class="relative grid size-5 place-items-center">
          <UiIcon class="absolute" name="copy" :size="17" />
          <UiIcon class="absolute" name="check" :size="18" />
        </span>
        <span role="status">{{ copied ? '链接已复制' : '复制链接' }}</span>
      </button>
    </template>
    <UiAsyncSection
      :error="loadError"
      :loading="firstLoading"
      :empty="isEmpty"
      :retrying="retrying"
      error-title="职位加载失败"
      @retry="handleRetry"
    >
      <template #skeleton>
        <UiSkeleton variant="list" :count="4"  />
      </template>
      <template #empty>
        <UiList empty empty-text="职位不存在或已下架" />
      </template>

      <article v-if="data" class="min-w-0">
        <header class="flex flex-wrap items-center justify-between gap-5 rounded-card bg-ui-soft p-5 sm:p-8">
          <div class="min-w-0 flex-1 basis-72">
            <h2 class="m-0 break-words text-2xl font-bold leading-snug text-ink sm:text-3xl">{{ data.title }}</h2>
            <p v-if="data.salary_text" class="m-0 mt-3 break-words text-xl font-bold tabular-nums text-ui-soft-ink">{{ data.salary_text }}</p>
            <div class="mt-4 flex flex-wrap gap-x-6 gap-y-2 break-words text-sm leading-relaxed text-ink-2">
              <span v-if="data.region">{{ data.region }}</span>
              <span v-if="data.position_name && data.position_name !== data.title">{{ data.position_name }}</span>
              <span v-if="data.experience_req">经验要求 {{ data.experience_req }}</span>
            </div>
          </div>
          <div class="flex w-full flex-col gap-3 sm:w-48">
            <!-- #488：投递按钮三态 -->
            <UiButton v-if="canApply" variant="primary" block :loading="applying" @click="openApply">投递</UiButton>
            <template v-else>
              <p role="status" class="m-0 text-sm font-medium leading-relaxed text-ink">{{ data.apply_state === 'applied' ? '你已投递过该职位' : '企业标记为不合适，' + data.cooldown_days + ' 天后可再次投递' }}</p>
              <UiButton variant="secondary" block @click="router.push(href('MyApplications'))">查看我的投递</UiButton>
            </template>
          </div>
        </header>
        <div class="mt-8 grid items-start gap-9 md:grid-cols-[minmax(0,1fr)_17rem] md:gap-14">
          <section class="min-w-0">
            <h3 class="m-0 text-lg font-semibold text-ink">职位描述</h3>
            <p class="m-0 mt-4 whitespace-pre-wrap break-words text-base leading-loose text-ink-2">{{ data.description || '企业暂未填写职位描述' }}</p>
            <div class="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm text-ink-3">
              <time v-if="data.published_at" :datetime="data.published_at">发布于 {{ data.published_at.slice(0, 10) }}</time>
              <UiButton variant="text" size="small" :loading="reporting" @click="showReportDialog = true">举报职位</UiButton>
            </div>
          </section>
          <aside v-if="data.company_name || data.business_scope || data.contact_name" class="min-w-0 break-words">
            <h3 class="m-0 flex items-center gap-3 text-lg font-semibold text-ink"><UiIcon name="building-2" class="shrink-0 text-ui-soft-ink" :size="21" />{{ data.company_name || '企业信息' }}</h3>
            <dl class="m-0 mt-5 space-y-4 text-sm leading-relaxed">
              <div v-if="data.business_scope"><dt class="text-ink-3">主营业务</dt><dd class="m-0 mt-1 text-ink">{{ data.business_scope }}</dd></div>
              <div v-if="data.contact_name"><dt class="text-ink-3">联系人</dt><dd class="m-0 mt-1 text-ink">{{ data.contact_name }}</dd></div>
            </dl>
          </aside>
        </div>
      </article>
    </UiAsyncSection>

    <!-- 投递确认弹窗（spec #449 决定 1 的 UI 落点）：明确告知「投递即授权…与简历是否公开无关」 -->
    <UiDialog v-model="showApplyDialog" title="确认投递" width="440px" confirm-text="确认投递" :confirm-loading="applying" @confirm="confirmApply">
      <p class="m-0 mb-3 break-words text-base font-semibold text-ink">{{ data?.title }}</p>
      <div class="text-sm leading-loose text-ink-2">
        投递即授权该企业查看你的联系方式，与简历是否公开无关。投递后企业可直接与你联系。
      </div>
      <p v-if="applyError" role="alert" class="mt-3 text-sm text-bad-strong">{{ applyError }}</p>
    </UiDialog>

    <!-- 举报弹窗 -->
    <UiDialog v-model="showReportDialog" title="举报职位" width="440px" confirm-text="提交举报" :confirm-loading="reporting" @confirm="confirmReport">
      <UiInput v-model="reportReason" type="textarea" :rows="3" :maxlength="500" show-word-limit placeholder="请填写举报原因（如：交培训费包分配、冒用别家公司名义）" />
    </UiDialog>
  </UiPageShell>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { href } from '@/config/pages'
import { jobApi, type JobPosting } from '@/api/job'
import { useAsyncPage } from '@/composables/useAsyncPage'
import UiButton from '@/components/ui/UiButton.vue'
import UiIcon from '@/components/ui/UiIcon.vue'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiList from '@/components/ui/UiList.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import UiDialog from '@/components/ui/UiDialog.vue'
import UiInput from '@/components/ui/UiInput.vue'

const route = useRoute()
const router = useRouter()
const data = ref<JobPosting | null>(null)
const showApplyDialog = ref(false)
const applying = ref(false)
const applyError = ref('')
const showReportDialog = ref(false)
const reporting = ref(false)
const reportReason = ref('')

const {
  firstLoading,
  loadError,
  retrying,
  isEmpty,
  retry: handleRetry,
  run: load
} = useAsyncPage(
  async () => {
    const id = Number(route.params.id)
    const res = await jobApi.getPublicJob(id)
    return res
  },
  // 招聘域不受证件过滤（#604 opt-out）；404（职位已下线/不存在）归空态（#1101）
  {
    apply: (res) => {
      data.value = (res as any) || null
    },
    credentialScoped: false,
    itemsRef: data
  }
)

// #488：可投递 = 无记录或冷却期满/已撤回
const canApply = computed(() => {
  const s = data.value?.apply_state
  return s !== 'applied' && s !== 'not_hired'
})


const copied = ref(false)
let copyTimer: number | undefined
onBeforeUnmount(() => window.clearTimeout(copyTimer))

async function copyLink() {
  try {
    await navigator.clipboard.writeText(window.location.origin + window.location.pathname)
    copied.value = true
    window.clearTimeout(copyTimer)
    copyTimer = window.setTimeout(() => { copied.value = false }, 1800)
  } catch {
    ElMessage.error('复制失败，请从地址栏复制链接')
  }
}

function openApply() {
  applyError.value = ''
  showApplyDialog.value = true
}

async function confirmReport() {
  if (!data.value) return
  if (!reportReason.value.trim()) {
    ElMessage.warning('举报原因不能为空')
    return
  }
  reporting.value = true
  try {
    await jobApi.reportJob(data.value.id, reportReason.value.trim())
    ElMessage.success('举报已提交，感谢你的反馈')
    showReportDialog.value = false
    reportReason.value = ''
  } catch (e: any) {
    ElMessage.error(e?.message || '举报提交失败')
  } finally {
    reporting.value = false
  }
}

async function confirmApply() {
  if (!data.value || applying.value || !canApply.value) return
  applying.value = true
  applyError.value = ''
  try {
    await jobApi.applyJob(data.value.id)
    data.value.apply_state = 'applied'
    ElMessage.success('投递成功，企业已可查看你的联系方式')
    showApplyDialog.value = false
  } catch (e: any) {
    applyError.value = e?.message || '投递失败'
  } finally {
    applying.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.u008 :deep(svg:last-child) { opacity: 0; transform: scale(.4) rotate(-30deg); }
.u008.copied :deep(svg:first-child) { opacity: 0; transform: scale(.4) rotate(30deg); }
.u008.copied :deep(svg:last-child) { opacity: 1; transform: none; }
@media (prefers-reduced-motion: no-preference) {
  .u008 :deep(svg) { transition: opacity .25s cubic-bezier(.2,.8,.2,1), transform .5s cubic-bezier(.34,1.45,.64,1); }
}
</style>
