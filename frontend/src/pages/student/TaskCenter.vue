<template>
  <UiPageShell title="任务中心">
    <template #actions>
      <UiButton variant="secondary" size="small" @click="router.push(href('PointsLedger'))">积分明细</UiButton>
    </template>

    <div class="rounded-card border border-line bg-panel p-4">
      <UiStatStrip
        :columns="3"
        aria-label="积分概览"
        :items="[
          { key: 'balance', label: '当前积分', value: points.balance, tone: 'primary' },
          { key: 'today', label: '今日可得', value: '+' + todayEarnable },
          { key: 'earned', label: '累计获得', value: points.totalEarned }
        ]"
      />
    </div>

    <UiAsyncSection
      :error="loadError"
      :loading="firstLoading"
      :retrying="retrying"
      error-title="任务加载失败"
      @retry="retryLoad"
    >
      <template #skeleton>
        <UiList>
          <li v-for="i in 5" :key="i" class="border-b border-line px-4 py-3 last:border-b-0">
            <UiSkeleton variant="text" :rows="2" />
          </li>
        </UiList>
      </template>

      <div class="overflow-hidden rounded-card border border-line bg-panel">
        <section v-for="group in grouped" :key="group.key" class="border-b border-line last:border-b-0">
          <div class="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
            <h2 class="m-0 font-heading text-sm font-semibold text-ink">{{ group.label }}</h2>
            <span class="text-xs text-ink-3">{{ group.desc }}</span>
            <span class="ml-auto text-xs text-ink-3">{{ group.tasks.length }} 项</span>
          </div>
          <ul class="m-0 flex list-none flex-col p-0">
            <li
              v-for="task in group.tasks"
              :key="task.code"
              class="flex items-center justify-between gap-3 border-b border-line px-4 py-3 last:border-b-0"
              :class="{ 'opacity-70': task.status === 'claimed' }"
            >
              <div class="flex min-w-0 flex-1 items-start gap-3">
                <UiIcon
                  v-if="task.status === 'claimed'"
                  name="circle-check-filled"
                  :size="18"
                  class="mt-0.5 shrink-0 text-ok-strong"
                />
                <UiIcon
                  v-else-if="task.status === 'claimable'"
                  name="trophy"
                  :size="18"
                  class="mt-0.5 shrink-0 text-warn-strong"
                />
                <UiIcon v-else name="list" :size="18" class="mt-0.5 shrink-0 text-ink-3" />
                <div class="min-w-0 flex-1">
                  <div class="text-sm font-medium text-ink">{{ task.title }}</div>
                  <div class="mt-0.5 text-xs leading-snug text-ink-3">{{ task.desc }}</div>
                  <div v-if="task.total && task.total > 1" class="mt-2 flex items-center gap-2">
                    <UiProgress
                      :value="Math.round(((task.progress || 0) / task.total) * 100)"
                      size="sm"
                      tone="brand"
                      class="w-[90px] shrink-0"
                    />
                    <span class="font-mono text-xs text-ink-3">{{ task.progress }}/{{ task.total }}</span>
                  </div>
                </div>
              </div>
              <div class="flex shrink-0 items-center gap-2">
                <span class="min-w-9 text-right text-sm font-medium tabular-nums text-ink-2">+{{ task.points }}</span>
                <UiButton variant="primary" v-if="task.status === 'claimable'" size="small" :loading="claimingCode === task.code" @click="handleClaim(task.code)">
                  领取
                </UiButton>
                <UiButton variant="ghost" v-else-if="task.status === 'todo'" size="small" disabled>去完成</UiButton>
                <UiTag v-else tone="success" size="small" effect="plain">已领取</UiTag>
              </div>
            </li>
          </ul>
        </section>
      </div>
    </UiAsyncSection>
  </UiPageShell>
</template>

<script setup lang="ts">
import UiIcon from '@/components/ui/UiIcon.vue'
import { computed, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { href } from '@/config/pages'
import { pointsApi, type PointsTaskItem } from '@/api/points'
import { groupLabelMap, groupDescMap, claimDupMessage, isClaimExhausted, todayEarnable as calcTodayEarnable } from '@/utils/taskCenter'
import type { TaskGroup } from '@/utils/taskCenter'
import { useAsyncPage } from '@/composables/useAsyncPage'
import UiProgress from '@/components/ui/UiProgress.vue'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiList from '@/components/ui/UiList.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import UiStatStrip from '@/components/ui/UiStatStrip.vue'
import UiTag from '@/components/ui/UiTag.vue'

const router = useRouter()
const tasks = ref<PointsTaskItem[]>([])
const points = ref({ balance: 0, totalEarned: 0 })
const claimingCode = ref<string | null>(null)

// 三态收编（#388）：加载失败进错误态可重试（原「静默回退本地占位」退役，
// 占位数据不再是后端异常的正确呈现）
// 积分任务不按当前证件分区，不随切换重装（#604 opt-out）
const { firstLoading, loadError, retrying, retry: retryLoad, run: refresh } = useAsyncPage(
  async () => {
    const [bal, ts] = await Promise.all([pointsApi.getBalance(), pointsApi.getTasks()])
    return { bal, ts }
  },
  {
    credentialScoped: false,
    // 写回槽（ADR-0069 决策 1）：余额与任务清单一起落地
    apply: ({ bal, ts }) => {
      points.value = { balance: bal.balance, totalEarned: bal.total_earned }
      tasks.value = ts.tasks || []
    }
  }
)

// 今日可得 = daily 组未领取任务的合计（口径在 utils/taskCenter.todayEarnable，含「为什么不算 newbie」）
const todayEarnable = computed(() => calcTodayEarnable(tasks.value))

const grouped = computed(() => {
  const order: TaskGroup[] = ['daily', 'newbie']
  return order.map((key) => ({
    key,
    label: groupLabelMap[key],
    desc: groupDescMap[key],
    tasks: tasks.value.filter((t) => t.group === key),
  }))
})

async function handleClaim(code: string) {
  const task = tasks.value.find((t) => t.code === code)
  if (!task || task.status !== 'claimable') return
  claimingCode.value = code
  try {
    const res = await pointsApi.claim(code)
    task.status = 'claimed'
    task.progress = task.total
    points.value.balance = res.balance
    points.value.totalEarned = res.total_earned
    // 强制刷新以确保与服务端一致
    tasks.value = [...tasks.value]
    ElMessage.success(`已领取 +${task.points} 积分`)
    // 后台静默刷新，确保幂等状态持久
    void refresh()
  } catch (e: unknown) {
    // 幂等错误按「客户端错误分类 + 任务分组」语义分级（#409）：不再匹配后端中文字串。
    // 领取请求已走静默通道（X-Silent），这里只弹一次提示，拦截器不叠加 toast。
    const kind = (e as { kind?: string }).kind
    const msg = e instanceof Error ? e.message : String(e)
    if (isClaimExhausted(task.group, kind, msg)) {
      task.status = 'claimed'
      task.progress = task.total
      tasks.value = [...tasks.value]
      ElMessage.warning(claimDupMessage(task.group))
    } else {
      ElMessage.error(msg || '领取失败')
    }
  } finally {
    claimingCode.value = null
  }
}

onMounted(() => {
  refresh()
})
</script>
