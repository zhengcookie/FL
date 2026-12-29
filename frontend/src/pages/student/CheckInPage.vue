<template>
  <UiPageShell title="每日打卡">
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

      <div class="flex flex-col gap-4">
        <div class="rounded-card border border-line bg-panel p-4 sm:p-5">
          <UiStatStrip
            :columns="3"
            aria-label="打卡概览"
            :items="[
              { key: 'streak', label: '连续打卡', value: calendar.streak, suffix: '天', tone: 'primary' },
              { key: 'total', label: '累计打卡', value: calendar.total, suffix: '天' },
              { key: 'today', label: '今日得分', value: todayPointsText }
            ]"
          />

          <div class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <div class="flex items-center gap-1">
              <UiIconButton icon="arrow-left" label="上个月" size="sm" variant="text" @click="prevMonth" />
              <span class="min-w-24 text-center text-sm font-medium text-ink">{{ viewYear }}年{{ viewMonth }}月</span>
              <UiIconButton icon="arrow-right" label="下个月" size="sm" variant="text" @click="nextMonth" />
            </div>
            <UiButton variant="primary" size="small" :loading="checking" :disabled="calendar.today_checked" @click="doCheckIn">
              {{ calendar.today_checked ? '今日已打卡' : '立即打卡' }}
            </UiButton>
          </div>

          <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-3">
            <span>每日 <span class="font-medium text-ink">+5</span></span>
            <span>连续 3 天 <span class="font-medium text-ink">+5</span></span>
            <span>7 天 <span class="font-medium text-ink">+10</span></span>
            <span>30 天 <span class="font-medium text-ink">+50</span></span>
            <span class="hidden items-center gap-1 sm:inline-flex">
              <i class="inline-block size-2 rounded-pill bg-ui-600"></i>连续中
              <i class="ml-2 inline-block size-2 rounded-pill bg-ui-100"></i>已断开
              <i class="ml-2 inline-block size-2 rounded-pill border border-line bg-canvas"></i>未打卡
            </span>
          </div>

          <div class="mt-3 border-t border-line pt-2">
            <div class="grid grid-cols-7">
              <span v-for="w in weekdays" :key="w" class="py-1.5 text-center text-xs text-ink-3">{{ w }}</span>
            </div>
            <div class="grid grid-cols-7">
              <div
                v-for="cell in calendarCells"
                :key="cell.key"
                class="relative border-b border-line py-2.5 text-center text-sm text-ink"
                :class="cellClass(cell)"
              >
                <span class="font-medium">{{ cell.day }}</span>
                <span v-if="cell.checked && cell.points > 0" class="absolute right-0.5 top-0.5 text-xs leading-none text-ink-3">
                  +{{ cell.points }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div class="overflow-hidden rounded-card border border-line bg-panel">
          <div class="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 class="m-0 font-heading text-base font-semibold text-ink">打卡排行</h2>
          </div>
          <div v-if="rankMe" class="border-b border-line px-4 py-2.5 text-sm text-ink-2">
            我的排名：<span class="font-semibold text-ui-soft-ink">NO.{{ rankMe.rank }}</span>
            <span class="mx-1.5 text-line-strong">|</span>
            累计 <span class="font-medium text-ink">{{ rankMe.total }}</span> 天
            <span class="mx-1.5 text-line-strong">|</span>
            连续 <span class="font-medium text-ink">{{ rankMe.streak }}</span> 天
          </div>
          <div v-if="rankLoading" class="p-6 text-center text-sm text-ink-3">加载中…</div>
          <el-table v-else :data="rankItems" size="small" max-height="360">
            <el-table-column label="排名" width="80">
              <template #default="{ row }"> {{ row.rank }} </template>
            </el-table-column>
            <el-table-column label="学员">
              <template #default="{ row }">
                <div class="flex items-center gap-2">
                  <el-avatar :size="24" :src="row.user.avatar_url || undefined">{{ (row.user.username || '?').charAt(0).toUpperCase() }}</el-avatar>
                  <span class="text-sm text-ink">{{ row.user.username }}</span>
                  <UiTag v-if="row.today_checked" tone="success" class="ml-1.5">今日已打卡</UiTag>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="累计" width="90" prop="total" />
            <el-table-column label="连续" width="90" prop="streak" />
          </el-table>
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
        </div>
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
import UiStatStrip from '@/components/ui/UiStatStrip.vue'
import UiTag from '@/components/ui/UiTag.vue'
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
const viewYear = ref(new Date().getFullYear())
const viewMonth = ref(new Date().getMonth() + 1)
const checking = ref(false)

// 排行榜
const rankItems = ref<CheckInRankItem[]>([])
// me 的可空性由注解层不表达（生成物按非可选渲染），页面自己保留 null 分支：
// 后端 me 是 Go 指针，未上榜时返回 null。
const rankMe = ref<CheckInRankItem | null>(null)
const rankTotal = ref(0)
const rankPage = ref(1)
const rankPageSize = ref(20)
const rankLoading = ref(false)

// 打卡不按当前证件分区（checkin 服务无 credential 口径），不随切换重装（#604 opt-out）
const { firstLoading, loadError, retrying, retry: retryLoad, run: refresh } = useAsyncPage(
  async () => {
    return await checkInApi.getCalendar({ year: viewYear.value, month: viewMonth.value })
  },
  {
    apply: (cal) => {
      calendar.value = cal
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
    'bg-canvas text-ink-3': !cell.isCurrentMonth,
    'bg-[color-mix(in_srgb,var(--color-ui-500)_12%,var(--color-panel))] font-semibold': cell.isToday && !cell.checked,
    'bg-[color-mix(in_srgb,var(--color-ui-500)_18%,var(--color-panel))] text-ink-2': cell.checked && !cell.inActiveStreak && !cell.isToday,
    // 连续段内的已打卡格：统一实心品牌 600（白字 5.47:1）；今天靠 ring 区分，不再用 500/600 两档
    // —— 两个档次原来只差一档色阶，肉眼几乎不可辨，却让对象字面量出现同名键（后者覆盖前者）。
    'bg-ui-600 text-panel': cell.checked && cell.inActiveStreak,
    'ring-2 ring-inset ring-ui-400': cell.isToday
  }
}

const todayPointsText = computed(() => {
  const todayStr = shanghaiDateStr(new Date())
  if (!calendar.value.today_checked) return '—'
  const p = pointsByDate.value.get(todayStr)
  return p != null && p > 0 ? `+${p}` : '+0'
})

async function loadCalendar() {
  try {
    const res = await checkInApi.getCalendar({ year: viewYear.value, month: viewMonth.value })
    calendar.value = res
  } catch (e) {
    console.error('加载日历失败:', e)
  }
}

function prevMonth() {
  if (viewMonth.value === 1) {
    viewMonth.value = 12
    viewYear.value--
  } else {
    viewMonth.value--
  }
  loadCalendar()
}

function nextMonth() {
  if (viewMonth.value === 12) {
    viewMonth.value = 1
    viewYear.value++
  } else {
    viewMonth.value++
  }
  loadCalendar()
}

async function doCheckIn() {
  if (calendar.value.today_checked) return
  checking.value = true
  try {
    const res = await checkInApi.checkIn()
    const gained = res.points > 0 ? `，+${res.points} 积分已到账` : ''
    ElMessage.success(`打卡成功，已连续 ${res.streak} 天${gained}`)
    // 后端已落「今日已签」记录：直接重拉日历（整月逐日契约，含今日 checked/points）
    await loadCalendar()
    loadRank()
  } catch (e) {
    ElMessage.error((e instanceof Error ? e.message : '打卡失败，请重试') || '打卡失败，请重试')
  } finally {
    checking.value = false
  }
}

async function loadRank() {
  rankLoading.value = true
  try {
    const res = await checkInApi.getRank({ page: rankPage.value, page_size: rankPageSize.value })
    rankItems.value = res.items || []
    rankTotal.value = res.total || 0
    rankMe.value = res.me
  } catch (e) {
    console.error('加载排行失败:', e)
  } finally {
    rankLoading.value = false
  }
}

onMounted(() => {
  refresh()
  loadRank()
})
</script>
