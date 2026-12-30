<!-- Lucian UX/UI Prompt #431 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#431 -->
<template>
  <UiPageShell title="每日打卡" class="mx-auto max-w-5xl">
    <template #actions>
      <RouterLink :to="href('PointsLedger')" custom v-slot="{ navigate }">
        <UiButton variant="secondary" size="small" @click="navigate">积分明细</UiButton>
      </RouterLink>
    </template>

    <UiAsyncSection
      :error="loadError"
      :loading="firstLoading"
      :retrying="retrying"
      error-title="打卡数据加载失败"
      @retry="retryLoad"
    >
      <template #skeleton>
        <UiSkeleton variant="card" :count="2" />
      </template>

      <div class="grid items-start gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-12">
        <section class="min-w-0">
          <div class="flex flex-wrap items-center justify-between gap-5 rounded-card bg-ui-soft p-5 sm:p-6">
            <div>
              <h2 class="m-0 flex items-baseline gap-2 text-base font-semibold text-ink">
                连续打卡 <strong class="text-3xl tabular-nums text-ui-soft-ink">{{ calendar.streak }}</strong> 天
              </h2>
              <p class="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-2">
                <span>累计打卡 {{ calendar.total }} 天</span><span>今日得分 {{ todayPointsText }}</span>
              </p>
            </div>
            <UiButton variant="primary" class="max-sm:w-full" :loading="checking" :disabled="calendar.today_checked" @click="doCheckIn">
              <UiIcon v-if="calendar.today_checked" name="check" :size="16" />
              {{ calendar.today_checked ? '今日已打卡' : '立即打卡' }}
            </UiButton>
          </div>
          <div class="mt-7 flex items-center justify-between gap-2">
            <UiIconButton icon="arrow-left" label="上个月" size="sm" variant="text" @click="changeMonth(-1)" />
            <h2 aria-live="polite" class="m-0 text-lg font-semibold tabular-nums text-ink">{{ viewYear }}年{{ viewMonth }}月</h2>
            <UiIconButton icon="arrow-right" label="下个月" size="sm" variant="text" @click="changeMonth(1)" />
          </div>
          <div class="mt-3 overflow-hidden">
            <div class="grid grid-cols-7">
              <span v-for="w in weekdays" :key="w" class="py-3 text-center text-sm text-ink-3">{{ w }}</span>
            </div>
            <div :key="viewYear + '-' + viewMonth" class="u431-grid grid grid-cols-7 justify-items-center gap-y-2" :class="{ previous: direction < 0 }">
              <div v-for="cell in calendarCells" :key="cell.key" :aria-current="cell.isToday ? 'date' : undefined"
                class="relative flex aspect-square w-full max-w-14 flex-col items-center justify-center rounded-pill text-sm tabular-nums sm:text-base"
                :class="cellClass(cell)">
                <span class="font-medium">{{ cell.day }}</span>
                <span v-if="cell.checked && cell.points > 0" class="text-xs leading-tight">
                  +{{ cell.points }}
                </span>
              </div>
            </div>
          </div>
          <div class="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-ink-2">
            <span class="flex items-center gap-2"><i class="size-3 rounded-pill bg-ui-600" />连续打卡</span>
            <span class="flex items-center gap-2"><i class="size-3 rounded-pill bg-ui-soft-strong" />历史打卡</span>
          </div>
          <div class="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-5 text-sm text-ink-2 sm:grid-cols-4">
            <span>每日 <b class="text-ink">+5</b></span>
            <span>连续 3 天 <b class="text-ink">+5</b></span>
            <span>连续 7 天 <b class="text-ink">+10</b></span>
            <span>连续 30 天 <b class="text-ink">+50</b></span>
          </div>
        </section>

        <section class="min-w-0">
          <h2 class="m-0 mb-4 text-lg font-semibold text-ink">打卡排行</h2>
          <p v-if="rankMe" class="mb-3 text-sm text-ink-2">我的排名 <strong class="text-ui-soft-ink">第 {{ rankMe.rank }} 名</strong></p>
          <div v-if="rankLoading" class="py-6 text-center text-sm text-ink-3">加载中…</div>
          <UiButton v-else-if="rankError" variant="ghost" @click="loadRank">排行加载失败，点击重试</UiButton>
          <p v-else-if="!rankItems.length" class="py-6 text-center text-sm text-ink-3">暂无排行</p>
          <ol v-else class="m-0 max-h-[32rem] list-none divide-y divide-line overflow-y-auto p-0">
            <li v-for="row in rankItems" :key="row.rank" class="flex items-center gap-3 py-4">
              <span class="w-6 shrink-0 text-center text-sm tabular-nums text-ink-2">{{ row.rank }}</span>
              <el-avatar :size="36" :src="row.user.avatar_url || undefined">{{ (row.user.username || '?').charAt(0).toUpperCase() }}</el-avatar>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <span class="truncate font-medium text-ink">{{ row.user.username }}</span>
                  <UiIcon v-if="row.today_checked" name="circle-check" label="今日已打卡" :size="16" class="shrink-0 text-ui-soft-ink" />
                </div>
                <p class="mt-1 text-sm text-ink-2">连续 {{ row.streak }} 天</p>
              </div>
              <span class="shrink-0 text-sm tabular-nums text-ink-2">累计 <b class="text-ink">{{ row.total }}</b> 天</span>
            </li>
          </ol>
          <div v-if="rankTotal > rankPageSize" class="flex justify-center border-t border-line py-3">
            <UiPagination
              v-model:current-page="rankPage"
              :page-size="rankPageSize"
              :total="rankTotal"
              :show-total="false"
              small
              @current-change="loadRank"
            />
          </div>
        </section>
      </div>
    </UiAsyncSection>
  </UiPageShell>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { href } from '@/config/pages'
import { checkInApi, type CheckInDay, type CheckInRankItem } from '@/api/checkin'
import { shanghaiDateStr } from '@/utils/format'
import { computeDayStates, type CheckInDayState } from '@/utils/checkinCalendar'
import UiButton from '@/components/ui/UiButton.vue'
import UiIconButton from '@/components/ui/UiIconButton.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import UiIcon from '@/components/ui/UiIcon.vue'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'
import { useAsyncPage } from '@/composables/useAsyncPage'
import UiPagination from '@/components/ui/UiPagination.vue'

const weekdays = ['日', '一', '二', '三', '四', '五', '六']

interface CalendarCell {
  key: string
  day: number
  isCurrentMonth: boolean
  isToday: boolean
  checked: boolean
  points: number
  /** 属于「当前连续打卡段」（段区间由后端 streak 定段，见 utils/checkinCalendar） */
  inActiveStreak: boolean
}

const calendar = ref<{ days: CheckInDay[]; streak: number; total: number; today_checked: boolean }>({
  days: [],
  streak: 0,
  total: 0,
  today_checked: false
})
const [year, month] = shanghaiDateStr(new Date()).split('-').map(Number)
const viewYear = ref(year)
const viewMonth = ref(month)
const direction = ref(0)
const todayReward = ref<number>()
let calendarRequest = 0
const checking = ref(false)

// 排行榜
const rankItems = ref<CheckInRankItem[]>([])
// me 的可空性由注解层不表达（生成物按非可选渲染），页面自己保留 null 分支：
// 后端 me 是 Go 指针，未上榜时返回 null。
const rankMe = ref<CheckInRankItem | null>(null)
const rankTotal = ref(0)
const rankPage = ref(1)
const rankPageSize = ref(20)
const rankError = ref(false)
const rankLoading = ref(false)

// 打卡不按当前证件分区（checkin 服务无 credential 口径），不随切换重装（#604 opt-out）
const { firstLoading, loadError, retrying, retry: retryLoad, run: refresh } = useAsyncPage(
  async () => {
    return await checkInApi.getCalendar({ year: viewYear.value, month: viewMonth.value })
  },
  {
    apply: (cal) => {
      applyCalendar(cal)
    }, credentialScoped: false }
)

const pointsByDate = computed(() => {
  const m = new Map<string, number>()
  for (const d of calendar.value.days) m.set(d.date, d.points)
  return m
})

/** 日期 → 三态（'streak' 连续段 | 'past' 已断开 | 'none' 未打卡）：段区间由后端 streak 定段（spec #599） */
const stateByDate = computed(() => {
  const states = computeDayStates(calendar.value.days, shanghaiDateStr(new Date()), calendar.value.streak)
  const m = new Map<string, CheckInDayState>()
  for (let i = 0; i < calendar.value.days.length; i++) m.set(calendar.value.days[i].date, states[i])
  return m
})

const calendarCells = computed<CalendarCell[]>(() => {
  const y = viewYear.value
  const m = viewMonth.value
  const first = new Date(y, m - 1, 1)
  const startWeek = first.getDay()
  const daysInMonth = new Date(y, m, 0).getDate()
  const prevMonthDays = new Date(y, m - 1, 0).getDate()
  const localToday = shanghaiDateStr(new Date())

  const cells: CalendarCell[] = []
  for (let i = startWeek - 1; i >= 0; i--) {
    cells.push({ key: `prev-${prevMonthDays - i}`, day: prevMonthDays - i, isCurrentMonth: false, isToday: false, checked: false, points: 0, inActiveStreak: false })
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    const state = stateByDate.value.get(dateStr)
    cells.push({
      key: `cur-${d}`,
      day: d,
      isCurrentMonth: true,
      isToday: dateStr === localToday,
      checked: state != null && state !== 'none',
      points: pointsByDate.value.get(dateStr) ?? 0,
      inActiveStreak: state === 'streak'
    })
  }
  const totalCells = 42
  const nextNeeded = totalCells - cells.length
  for (let d = 1; d <= nextNeeded; d++) {
    cells.push({ key: `next-${d}`, day: d, isCurrentMonth: false, isToday: false, checked: false, points: 0, inActiveStreak: false })
  }
  return cells
})

function cellClass(cell: CalendarCell) {
  return {
    'text-ink-3': !cell.isCurrentMonth,
    'bg-[color-mix(in_srgb,var(--color-ui-500)_12%,var(--color-panel))] font-semibold': cell.isToday && !cell.checked,
    'bg-[color-mix(in_srgb,var(--color-ui-500)_18%,var(--color-panel))] text-ink-2': cell.checked && !cell.inActiveStreak && !cell.isToday,
    // 连续段内的已打卡格：统一实心品牌 600（白字 5.47:1）；今天靠 ring 区分，不再用 500/600 两档
    // —— 两个档次原来只差一档色阶，肉眼几乎不可辨，却让对象字面量出现同名键（后者覆盖前者）。
    'bg-ui-600 text-white': cell.checked && cell.inActiveStreak,
    'ring-2 ring-inset ring-ui-400': cell.isToday
  }
}

function applyCalendar(data: typeof calendar.value) {
  calendar.value = data
  const today = shanghaiDateStr(new Date())
  const match = data.days.find(d => d.date === today)
  if (match) todayReward.value = match.points
}

const todayPointsText = computed(() => calendar.value.today_checked && todayReward.value != null ? '+' + todayReward.value : '—')

async function changeMonth(step: number) {
  const target = new Date(viewYear.value, viewMonth.value - 1 + step, 1)
  const year = target.getFullYear()
  const month = target.getMonth() + 1
  const request = ++calendarRequest
  try {
    const data = await checkInApi.getCalendar({ year, month })
    if (request !== calendarRequest) return
    direction.value = step
    viewYear.value = year
    viewMonth.value = month
    applyCalendar(data)
  } catch {
    if (request === calendarRequest) ElMessage.error('日历加载失败，请重试')
  }
}

async function doCheckIn() {
  if (calendar.value.today_checked || checking.value) return
  checking.value = true
  try {
    const res = await checkInApi.checkIn()
    const gained = res.points > 0 ? `，+${res.points} 积分已到账` : ''
    ElMessage.success(`打卡成功，已连续 ${res.streak} 天${gained}`)
    // 后端已落「今日已签」记录：直接重拉日历（整月逐日契约，含今日 checked/points）
    todayReward.value = res.points
    calendar.value.today_checked = true
    calendar.value.streak = res.streak
    await changeMonth(0)
    loadRank()
  } catch (e) {
    ElMessage.error((e instanceof Error ? e.message : '打卡失败，请重试') || '打卡失败，请重试')
  } finally {
    checking.value = false
  }
}

async function loadRank() {
  rankLoading.value = true
  rankError.value = false
  try {
    const res = await checkInApi.getRank({ page: rankPage.value, page_size: rankPageSize.value })
    rankItems.value = res.items || []
    rankTotal.value = res.total || 0
    rankMe.value = res.me
  } catch {
    rankError.value = true
  } finally {
    rankLoading.value = false
  }
}

onMounted(() => {
  refresh()
  loadRank()
})
</script>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .u431-grid { animation: u431-next .42s cubic-bezier(.25,1,.4,1); }
  .u431-grid.previous { animation-name: u431-prev; }
  .u431-grid [aria-current="date"] { animation: u431-today .5s cubic-bezier(.3,1.45,.5,1); }
}
@keyframes u431-next { from { opacity: 0; transform: translateX(44px); } }
@keyframes u431-prev { from { opacity: 0; transform: translateX(-44px); } }
@keyframes u431-today { from { transform: scale(.75); } }
</style>
