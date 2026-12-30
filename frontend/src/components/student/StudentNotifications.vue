<!-- Lucian UX/UI Prompt #074 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#074 -->
<template>
  <el-popover v-model:visible="open" placement="bottom-end" trigger="click" :width="408" :show-arrow="false"
    :popper-style="{ maxWidth: 'calc(100vw - 24px)' }" @show="show">
    <template #reference>
      <button ref="trigger" type="button" aria-label="通知" :aria-expanded="open" title="消息通知"
        class="relative grid size-9 cursor-pointer place-items-center rounded-ctl border-0 bg-transparent text-ink-2 hover:bg-canvas"
        @keydown.down.prevent="open = true" @keydown.esc="close">
        <UiIcon :key="ring" name="bell" :size="18" :class="{ 'u074-ring': ring }" />
        <span v-if="count" :key="'badge' + count" class="u074-badge absolute -right-1 -top-1 min-w-5 rounded-pill bg-ui-600 px-1 text-xs leading-5 tabular-nums text-white">{{ count > 99 ? '99+' : count }}</span>
      </button>
    </template>
    <section v-if="open" ref="panel" tabindex="-1" aria-label="消息通知" class="u074-pan flex flex-col text-ink outline-none" @keydown.esc.stop="close">
      <header class="flex min-h-12 shrink-0 items-center justify-between gap-3 border-b border-line px-2 pb-2">
        <h2 class="m-0 flex items-baseline gap-3 text-lg font-semibold">消息通知
          <small v-if="count" class="text-sm font-medium text-ui-soft-ink">{{ count }} 条未读</small>
        </h2>
        <UiButton v-if="count" variant="text" size="small" :disabled="loading || busy" @click="markAll">全部已读</UiButton>
      </header>
      <div v-if="failed" class="py-10 text-center">
        <UiButton variant="ghost" @click="load(page)">加载失败，点击重试</UiButton>
      </div>
      <div v-else-if="loading && !items.length" class="p-4"><UiSkeleton variant="text" :rows="5" /></div>
      <div v-else-if="!items.length" class="flex flex-col items-center gap-4 py-12 text-sm text-ink-2">
        <UiIcon name="bell" :size="30" class="text-ink-3" />暂无通知
      </div>
      <ul v-else :key="page" class="m-0 min-h-0 list-none divide-y divide-line overflow-y-auto overscroll-contain p-0" :aria-busy="loading">
        <li v-for="(item, i) in items" :key="item.id">
          <button type="button" :disabled="busy || loading" @click="read(item)"
            class="u074-row flex w-full cursor-pointer items-start gap-3 rounded-ctl border-0 bg-transparent px-2 py-4 text-left hover:bg-canvas"
            :class="item.is_read ? 'text-ink-2 read' : 'text-ink'">
            <span class="grid size-9 shrink-0 place-items-center rounded-pill" :class="item.is_read ? 'bg-canvas text-ink-2' : 'bg-ui-soft text-ui-soft-ink'">
              <UiIcon :name="item.type === 'profile_review' ? 'user' : item.type?.startsWith('forum_') ? 'mail' : 'bell'" :size="18" />
            </span>
            <span class="min-w-0 flex-1 break-words">
              <span class="block text-base leading-relaxed" :class="{ 'font-semibold': !item.is_read }">{{ item.title }}</span>
              <span v-if="item.content" class="mt-1 block whitespace-pre-wrap text-sm leading-relaxed text-ink-2">{{ item.content }}</span>
              <time class="mt-2 block text-xs tabular-nums text-ink-3" :datetime="item.created_at">{{ formatDateTime(item.created_at) }}</time>
            </span>
            <span class="u074-dot mt-2 size-2 shrink-0 rounded-pill bg-ui-600" :style="{ transitionDelay: cascade ? i * 110 + 'ms' : '0ms' }">
              <span v-if="!item.is_read" class="sr-only">未读</span>
            </span>
          </button>
        </li>
      </ul>
      <footer v-if="pages > 1 && !failed" class="flex shrink-0 items-center justify-between border-t border-line px-2 pt-3">
        <UiButton variant="ghost" size="small" :disabled="busy || loading || page === 1" @click="load(page - 1)">上一页</UiButton>
        <span aria-live="polite" class="text-sm tabular-nums text-ink-2">{{ page }} / {{ pages }}</span>
        <UiButton variant="ghost" size="small" :disabled="busy || loading || page >= pages" @click="load(page + 1)">下一页</UiButton>
      </footer>
    </section>
  </el-popover>
</template>

<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { notificationApi, type NotificationItem } from '@/api/notification'
import { useNotificationAction } from '@/composables/useNotificationAction'
import { useAuthStore } from '@/stores/auth'
import { formatDateTime } from '@/utils/format'
import UiButton from '@/components/ui/UiButton.vue'
import UiIcon from '@/components/ui/UiIcon.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'

const router = useRouter()
const auth = useAuthStore()
const { isProfileApproved, requestThrottledSync, syncIfUnreadApproved, requestImmediateSync } =
  useNotificationAction({ refreshUserInfo: () => auth.refreshUserInfo() })
const open = ref(false)
const trigger = ref<HTMLButtonElement>()
const panel = ref<HTMLElement>()
const count = ref(0)
const ring = ref(0)
const items = ref<NotificationItem[]>([])
const page = ref(1)
const pages = ref(1)
const busy = ref(false)
const loading = ref(false)
const failed = ref(false)
const cascade = ref(false)
let version = 0
let timer: number

function close() {
  open.value = false
  trigger.value?.focus()
}

async function show() {
  void load(1)
  await nextTick()
  panel.value?.focus({ preventScroll: true })
}

async function load(target: number) {
  if (busy.value) return
  const id = ++version
  loading.value = true
  failed.value = false
  cascade.value = false
  try {
    const data = await notificationApi.list({ page: target, page_size: 10 })
    if (id !== version) return
    items.value = data.items || []
    page.value = target
    pages.value = data.pages || Math.ceil(data.total / 10)
    count.value = data.unread_count
    await syncIfUnreadApproved(items.value)
  } catch {
    if (id === version) {
      page.value = target
      failed.value = true
    }
  } finally {
    if (id === version) loading.value = false
  }
}

async function poll(initial = false) {
  if (busy.value || loading.value) return
  const id = ++version
  try {
    const data = await notificationApi.unreadCount()
    if (id !== version) return
    const changed = data.count !== count.value
    if (!initial && data.count > count.value) ring.value++
    count.value = data.count
    if (changed && open.value) return load(page.value)
    if (count.value) await requestThrottledSync()
  } catch {
    return
  }
}

async function read(item: NotificationItem) {
  if (busy.value || loading.value) return
  busy.value = true
  version++
  try {
    if (!item.is_read) {
      await notificationApi.markRead(item.id)
      item.is_read = true
      count.value = Math.max(0, count.value - 1)
    }
    if (isProfileApproved(item)) await requestImmediateSync()
    if (item.link) {
      close()
      await router.push(item.link)
    }
  } catch {
    return
  } finally {
    busy.value = false
  }
}

async function markAll() {
  if (busy.value || loading.value) return
  busy.value = true
  version++
  try {
    await notificationApi.markAllRead()
    cascade.value = true
    items.value.forEach(item => { item.is_read = true })
    count.value = 0
  } catch {
    return
  } finally {
    busy.value = false
  }
}

onMounted(() => {
  void poll(true)
  timer = window.setInterval(() => void poll(), 30000)
})
onUnmounted(() => {
  version++
  window.clearInterval(timer)
})
</script>

<style scoped>
.u074-pan { max-height: min(70dvh, 34rem); }
.read .u074-dot { transform: scale(0); opacity: 0; }
@media (prefers-reduced-motion: no-preference) {
  .u074-pan { transform-origin: calc(100% - 28px) -10px; animation: u074-open .45s cubic-bezier(.34,1.45,.64,1); }
  .u074-ring { transform-origin: 50% 15%; animation: u074-ring .9s cubic-bezier(.2,.8,.2,1); }
  .u074-badge { animation: u074-open .4s cubic-bezier(.34,1.45,.64,1); }
  .u074-row { transition: background-color .2s; }
  .u074-dot { transition: transform .35s cubic-bezier(.34,1.45,.64,1), opacity .25s; }
}
@keyframes u074-open { from { transform: scale(.4); opacity: 0; } }
@keyframes u074-ring {
  10% { transform: rotate(18deg); }
  25% { transform: rotate(-16deg); }
  40% { transform: rotate(12deg); }
  55% { transform: rotate(-8deg); }
  70% { transform: rotate(4deg); }
}
</style>
