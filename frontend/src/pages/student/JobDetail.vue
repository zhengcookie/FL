<template>
  <UiPageShell title="职位详情">
    <template #actions>
      <UiIconButton icon="arrow-left" label="返回职位广场" size="sm" variant="text" @click="router.push(href('JobPlaza'))" />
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

    <div v-if="data" class="rounded-card border border-line bg-panel p-6">
      <h1 class="text-lg font-bold text-ink">{{ data.title }}</h1>
      <div class="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-3">
        <span v-if="data.position_name">{{ data.position_name }}</span>
        <span v-if="data.region">{{ data.region }}</span>
        <span v-if="data.salary_text">{{ data.salary_text }}</span>
        <span v-if="data.experience_req">经验：{{ data.experience_req }}</span>
        <span>发布于 {{ data.published_at.slice(0, 10) }}</span>
      </div>

      <section class="mt-4 border-t border-line pt-4 text-sm">
        <h2 class="m-0 mb-2 font-heading text-xs font-semibold text-ink-3">企业信息</h2>
        <div class="flex gap-3"><span class="w-12 shrink-0 text-ink-3">企业</span><span class="min-w-0 text-ink">{{ data.company_name || '-' }}</span></div>
        <div class="mt-1 flex gap-3"><span class="w-12 shrink-0 text-ink-3">主营</span><span class="min-w-0 text-ink">{{ data.business_scope || '-' }}</span></div>
        <div class="mt-1 flex gap-3"><span class="w-12 shrink-0 text-ink-3">联系人</span><span class="min-w-0 text-ink">{{ data.contact_name || '-' }}</span></div>
      </section>

      <div class="mt-4 text-sm text-ink-2 whitespace-pre-wrap">{{ data.description || '-' }}</div>

      <div class="mt-6 flex items-center gap-2">
        <!-- #488：投递按钮三态 -->
        <UiButton
          v-if="canApply"
          variant="primary"
          :loading="applying"
          @click="showApplyDialog = true"
        >投递</UiButton>
        <UiButton v-else-if="data.apply_state === 'applied'" disabled>你已投递过该职位</UiButton>
        <UiButton v-else-if="data.apply_state === 'not_hired'" disabled>企业标记为不合适，{{ data.cooldown_days }} 天后可再次投递</UiButton>
        <UiButton variant="text" :loading="reporting" @click="showReportDialog = true">举报</UiButton>
        <p v-if="applyError" class="m-0 text-xs text-bad-strong">{{ applyError }}</p>
      </div>
    </div>
    </UiAsyncSection>

    <!-- 投递确认弹窗（spec #449 决定 1 的 UI 落点）：明确告知「投递即授权…与简历是否公开无关」 -->
    <UiDialog v-model="showApplyDialog" title="确认投递" width="440px" confirm-text="确认投递" :confirm-loading="applying" @confirm="confirmApply">
      <div class="text-sm text-ink">
        投递即授权该企业查看你的联系方式，与简历是否公开无关。投递后企业可直接与你联系。
      </div>
    </UiDialog>

    <!-- 举报弹窗 -->
    <UiDialog v-model="showReportDialog" title="举报职位" width="440px" confirm-text="提交举报" :confirm-loading="reporting" @confirm="confirmReport">
      <UiInput v-model="reportReason" type="textarea" :rows="3" :maxlength="500" show-word-limit placeholder="请填写举报原因（如：交培训费包分配、冒用别家公司名义）" />
    </UiDialog>
  </UiPageShell>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { href } from '@/config/pages'
import { jobApi, type JobPosting } from '@/api/job'
import { useAsyncPage } from '@/composables/useAsyncPage'
import UiButton from '@/components/ui/UiButton.vue'
import UiIconButton from '@/components/ui/UiIconButton.vue'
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
  if (!data.value) return
  applying.value = true
  applyError.value = ''
  try {
    await jobApi.applyJob(data.value.id)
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
