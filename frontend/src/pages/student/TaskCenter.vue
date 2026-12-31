<!-- Lucian UX/UI Prompt #014 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#014 -->
<template>
  <UiPageShell title="任务中心" class="mx-auto max-w-5xl">
    <template #actions>
      <UiButton variant="secondary" size="small" @click="router.push(href('PointsLedger'))">积分明细</UiButton>
    </template>

    <div class="rounded-card bg-ui-soft px-5 py-5 sm:px-8 sm:py-6">
      <UiStatStrip
        :columns="3"
        label="积分概览"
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
          <li v-for="i in 5" :key="i" class="border-b border-line px-4 py-6 last:border-b-0">
            <UiSkeleton variant="text" :rows="2" />
          </li>
        </UiList>
      </template>

      <div class="u014 mt-3 space-y-10 sm:mt-5 sm:space-y-14">
        <p v-if="!grouped.length" class="py-8 text-center text-sm text-ink-2">暂无任务</p>
        <section v-for="group in grouped" :key="group.key">
          <div class="mb-2 flex items-center gap-4 border-b border-line pb-5">
            <LearningRing :value="100 * group.claimed / group.tasks.length" :label="group.label + '领取进度'" />
            <div class="min-w-0">
              <h2 class="m-0 flex flex-wrap items-baseline gap-x-3 text-lg font-semibold leading-relaxed text-ink">
                {{ group.label }}
                <span class="text-sm font-normal tabular-nums text-ink-2">{{ group.claimed }} / {{ group.tasks.length }} 已领取</span>
              </h2>
              <p class="m-0 mt-1 text-sm leading-relaxed text-ink-2">{{ group.desc }}</p>
            </div>
          </div>
          <ul class="m-0 list-none divide-y divide-line p-0">
            <li v-for="task in group.tasks" :key="task.code"
              class="u014-row grid grid-cols-[minmax(0,1fr)_4rem_5rem] items-center gap-x-3 gap-y-3 py-5 sm:grid-cols-[minmax(0,1fr)_minmax(8rem,20%)_5rem_6rem] sm:items-start sm:gap-x-6 sm:py-6 lg:gap-x-10 lg:pr-4">
              <div class="col-span-full flex min-w-0 items-start gap-3 sm:col-span-1 sm:gap-4">
                <span class="u014-box mt-px grid size-6 shrink-0 place-items-center rounded-pill" :class="task.status" aria-hidden="true">
                  <UiIcon v-if="task.status === 'claimed'" name="check" :size="16" />
                  <UiIcon v-else-if="task.status === 'claimable'" name="trophy" :size="19" class="text-warn-strong" />
                </span>
                <div class="min-w-0 flex-1 break-words">
                  <h3 class="m-0 text-base font-semibold leading-relaxed text-ink">{{ task.title }}</h3>
                  <p v-if="task.desc && task.desc !== task.title" class="m-0 mt-1.5 text-sm leading-relaxed text-ink-2">{{ task.desc }}</p>
                </div>
              </div>
              <span class="col-start-2 row-start-2 text-right text-base font-semibold tabular-nums sm:col-start-3 sm:row-start-1 sm:flex sm:h-[26px] sm:items-center sm:justify-end"
                :class="task.status === 'claimed' ? 'text-ink-2' : 'text-ui-soft-ink'">+{{ task.points }}<span class="sr-only"> 积分</span></span>
              <div class="col-start-3 row-start-2 flex min-h-9 items-center justify-center text-sm sm:col-start-4 sm:row-start-1 sm:h-[26px] sm:min-h-0">
                <UiButton v-if="task.status === 'claimable'" variant="primary" class="w-full"
                  :aria-label="'领取' + task.title + '积分'" :loading="claimingCode === task.code" @click="handleClaim(task.code)">
                  领取
                </UiButton>
                <span v-else-if="task.status === 'claimed'" class="text-ui-soft-ink">已领取</span>
                <span v-else class="text-ink-2">未完成</span>
              </div>
              <div v-if="task.total && task.total > 1" class="col-start-1 row-start-2 flex min-w-0 max-w-60 items-center gap-3 pl-9 sm:col-start-2 sm:row-start-1 sm:h-[26px] sm:pl-0">
                <UiProgress :value="Math.round(((task.progress || 0) / task.total) * 100)" size="sm" tone="brand" class="min-w-0 flex-1" />
                <span class="shrink-0 text-xs tabular-nums text-ink-2">{{ task.progress || 0 }} / {{ task.total }}</span>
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
import LearningRing from '@/components/student/LearningRing.vue'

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
  return order.map(key => {
    const rows = tasks.value.filter(task => task.group === key)
    return {
      key, label: groupLabelMap[key], desc: groupDescMap[key], tasks: rows,
      claimed: rows.filter(task => task.status === 'claimed').length
    }
  }).filter(group => group.tasks.length > 0)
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

<style scoped>
.u014-box.todo { border: 2px solid var(--color-border-dark); }
.u014-box.claimed { background: var(--color-primary-600); color: var(--color-white, white); }
@media (prefers-reduced-motion: no-preference) {
  .u014-box.claimed { animation: u014-fill .45s cubic-bezier(.34,1.45,.64,1); }
}
@keyframes u014-fill { from { transform: scale(.4); opacity: 0; } }
</style>
