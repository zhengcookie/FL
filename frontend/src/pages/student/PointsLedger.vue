<template>
  <UiPageShell title="积分明细">
    <template #actions>
      <RouterLink :to="href('TaskCenter')" custom v-slot="{ navigate }">
        <UiButton variant="secondary" size="small" @click="navigate">任务中心</UiButton>
      </RouterLink>
    </template>

    <UiAsyncSection
      :error="loadError"
      :loading="firstLoading"
      :retrying="retrying"
      error-title="明细加载失败"
      @retry="retryLoad"
    >
      <template #skeleton>
        <UiSkeleton variant="card" :count="3" />
      </template>

      <div class="rounded-card border border-line bg-panel p-4">
        <UiStatStrip
          :columns="4"
          aria-label="积分账户"
          :items="[
            { key: 'balance', label: '当前积分', value: balance.balance, tone: 'primary' },
            { key: 'earned', label: '累计收入', value: '+' + balance.total_earned, tone: 'ok' },
            { key: 'spent', label: '累计支出', value: '−' + balance.total_spent },
            { key: 'expiry', label: '积分有效期', value: '永久有效' }
          ]"
        />
      </div>

      <UiList :empty="isEmptyLedger" empty-text="暂无积分流水">
        <li
          v-for="item in ledger.items"
          :key="item.id"
          class="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0"
        >
          <span class="w-5 shrink-0 text-center text-sm font-medium text-ink-3" aria-hidden="true">
            {{ deltaKind(item.delta) === 'in' ? '＋' : '－' }}
          </span>
          <div class="min-w-0 flex-1">
            <div class="text-sm font-medium text-ink">{{ ledgerReasonLabel(item.reason, item.delta) }}</div>
            <div class="mt-0.5 text-xs text-ink-3">{{ formatDateTime(item.created_at) }}</div>
          </div>
          <div class="hidden text-xs text-ink-3 sm:block">
            过期<span class="ml-1 tabular-nums">{{ item.expires_at ? formatDateTime(item.expires_at) : '—' }}</span>
          </div>
          <div
            class="min-w-[70px] text-right text-sm font-semibold tabular-nums"
            :class="deltaKind(item.delta) === 'in' ? 'text-ok-strong' : 'text-ink'"
          >
            {{ item.delta > 0 ? '+' : '' }}{{ item.delta }}
          </div>
        </li>
      </UiList>

      <div v-if="ledger.items.length && total > pageSize" class="flex items-center justify-between gap-3">
        <span class="text-xs text-ink-3">共 {{ total }} 条</span>
        <UiPagination
          v-model:current-page="page"
          :page-size="pageSize"
          :total="total"
          :show-total="false"
          small
          @current-change="handlePageChange"
        />
      </div>
    </UiAsyncSection>

    <template #toolbar>
      <UiSegmentTabs
        :model-value="filter"
        :options="filterOptions"
        @update:model-value="(v: string) => { filter = v as 'all' | 'in' | 'out' }"
      />
      <UiButton variant="ghost" size="small" class="ml-auto" icon="circle-question-filled" @click="rulesVisible = true">积分规则</UiButton>
    </template>

    <el-drawer v-model="rulesVisible" title="积分规则" size="360px" append-to-body>
      <div class="flex flex-col gap-5 px-1">
        <section>
          <h3 class="m-0 mb-1.5 text-sm font-semibold text-ink">如何获得</h3>
          <p class="m-0 text-xs leading-relaxed text-ink-2">每日任务（签到、刷题、学习时长）当日 0 点重置、当日达成当日领；新手任务一次性领取；成长任务每日达成每日领。</p>
        </section>
        <section>
          <h3 class="m-0 mb-1.5 text-sm font-semibold text-ink">如何消耗</h3>
          <p class="m-0 text-xs leading-relaxed text-ink-2">积分商城兑换课程与真题卷、AI 学习助手按 token 计费扣减；兑换失败自动退回。</p>
        </section>
        <section>
          <h3 class="m-0 mb-1.5 text-sm font-semibold text-ink">上传资料赚分</h3>
          <p class="m-0 text-xs leading-relaxed text-ink-2">学员投稿通过审核 +50；下载量达 10/50/200 次分别追加 +30/+80/+200。匿名投稿不影响积分。投稿违规下架将按平台规则回收该稿已发奖励（明细中「系统退回」可追溯）。</p>
        </section>
      </div>
    </el-drawer>
  </UiPageShell>
</template>

<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { href } from '@/config/pages'
import { pointsApi, type PointsBalance, type PointsLedgerData } from '@/api/points'
import { ledgerReasonMeta, deltaKind } from '@/utils/pointsReason'
import { formatDateTime } from '@/utils/format'
import { useAsyncPage } from '@/composables/useAsyncPage'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import UiStatStrip from '@/components/ui/UiStatStrip.vue'
import UiList from '@/components/ui/UiList.vue'
import UiSegmentTabs from '@/components/ui/UiSegmentTabs.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiPagination from '@/components/ui/UiPagination.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'

const balance = ref<PointsBalance>({ balance: 0, total_earned: 0, total_spent: 0 })
const ledger = ref<PointsLedgerData>({ items: [], total: 0, page: 1, pages: 0 })
const isEmptyLedger = computed(() => ledger.value.items.length === 0)
const filter = ref<'all' | 'in' | 'out'>('all')
const rulesVisible = ref(false)

const filterOptions = [
  { label: '全部', value: 'all' },
  { label: '收入', value: 'in' },
  { label: '支出', value: 'out' }
]

// 三态 + 分页（#388 模式）。收支方向是**筛选轴**：声明进 filterDeps（#1054），
// 「变化即回第一页重装」由 composable 单点负责 —— 此前本页是全站唯一拿
// handlePageChange() 处理筛选切换的页面（ADR-0062 票 10 实测）：翻到第 4 页点「支出」
// 仍请求第 4 页那个子集，屏上「暂无积分流水」而记录确实存在（假空态）。
const {
  firstLoading,
  loadError,
  retrying,
  retry: retryLoad,
  page,
  pageSize,
  total,
  run: refresh,
  handlePageChange
} = useAsyncPage(
  // 返回类型显式写出：loader 读解构出来的 page/pageSize，而解构类型又要靠本返回类型推导
  // —— 不点破这一步 TS 会判「自引用」并把 page 退化成 any（TS7022）。
  async (): Promise<{ bal: PointsBalance; ledgerRes: PointsLedgerData }> => {
    const [bal, ledgerRes] = await Promise.all([
      pointsApi.getBalance(),
      // #512：收支方向由后端分页过滤（direction 透传），前端不跨页漏项
      pointsApi.getLedger({ page: page.value, page_size: pageSize.value, direction: filter.value === 'all' ? undefined : filter.value })
    ])
    return { bal, ledgerRes }
  },
  {
    credentialScoped: false, // 积分不按当前证件分区，不随切换重置页码（#604 opt-out）
    filterDeps: [filter], // 收支方向轴：变化即回第一页重装（票 10）
    // 写回槽（ADR-0069 决策 1）：余额与流水一起落地，旧轮整体作废
    apply: ({ bal, ledgerRes }) => {
      balance.value = { ...balance.value, ...bal }
      ledger.value = ledgerRes
      total.value = ledgerRes.total || 0
    }
  }
)

function ledgerReasonLabel(reason: string, delta: number): string {
  // 未收录 reason 按 delta 方向给默认文案，label 兜底原文
  const meta = ledgerReasonMeta(reason)
  if (meta.label !== reason) return meta.label
  return deltaKind(delta) === 'in' ? '积分获得' : '积分消耗'
}

onMounted(refresh)
</script>
