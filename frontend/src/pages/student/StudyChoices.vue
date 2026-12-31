<template>
  <div v-if="groups.length" v-bind="$attrs" role="group" :aria-label="label"
    :class="variant === 'inline' ? 'min-w-0 w-full' : 'relative inline-block max-w-full'">
    <template v-if="variant === 'inline'">
      <div class="flex flex-wrap items-center gap-x-1 gap-y-2">
        <button v-for="group in visible" :key="group.items[0].id" type="button" :disabled="disabled"
          :value="group.items.length === 1 ? group.items[0].id : undefined"
          :aria-pressed="group.items.length === 1 ? selected(group) : undefined"
          :aria-expanded="group.items.length > 1 ? opened === group : undefined"
          class="inline-flex max-w-full cursor-pointer items-center gap-1 rounded-ctl border-0 px-3 py-2 text-left text-sm disabled:cursor-wait"
          :class="selected(group) ? activeClass : idleClass"
          @click="activate(group)">
          <span class="break-words">{{ group.name }}</span>
          <template v-if="group.items.length > 1">
            <span v-if="selected(group) && opened !== group" class="shrink-0">{{ group.items.find(item => item.id === modelValue)?.level }}</span>
            <UiIcon name="chevron-down" :size="14" class="shrink-0" :class="{ 'rotate-180': opened === group }" />
          </template>
        </button>
        <button v-if="groups.length > limit" type="button" :aria-expanded="expanded" :disabled="disabled"
          class="cursor-pointer border-0 bg-transparent px-3 py-2 text-sm text-ui-soft-ink"
          @click="expanded = !expanded; openName = ''">{{ expanded ? '收起' : '更多分类' }}</button>
      </div>
      <div v-if="opened" role="group" :aria-label="opened.name + '等级'" class="mt-2 flex flex-wrap items-center gap-1 border-t border-line pt-2">
        <span class="px-3 text-sm text-ink-2">等级</span>
        <button v-for="item in opened.items" :key="item.id" type="button" :value="item.id" :disabled="disabled"
          :aria-pressed="modelValue === item.id" :class="modelValue === item.id ? activeClass : idleClass"
          class="cursor-pointer rounded-ctl border-0 px-3 py-2 text-sm disabled:cursor-wait"
          @click="chooseInline(item.id)">{{ item.level }}</button>
      </div>
    </template>
    <button v-else :id="id" ref="triggerRef" type="button" :disabled="disabled"
      class="inline-flex min-h-10 max-w-full cursor-pointer items-center gap-2 rounded-ctl border bg-panel px-3 py-1.5 text-sm leading-normal transition-colors duration-[var(--duration-tap)] ease-[var(--ease-default)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-500 disabled:cursor-not-allowed disabled:opacity-60"
      :class="open ? 'border-ui-500 ring-2 ring-ui-500/15' : 'border-line-strong hover:border-ui-400'"
      :aria-expanded="open" aria-haspopup="dialog" :aria-controls="open ? panelId : undefined"
      :aria-label="triggerAriaLabel" :title="triggerTitle"
      @click="togglePanel" @keydown.esc="onTriggerEscape">
      <span class="shrink-0 text-xs text-ink-3">分类</span>
      <span class="min-w-0 truncate" :class="selectedItem ? 'font-medium text-ink' : 'text-ink-3'">{{ triggerTitle }}</span>
      <UiIcon name="chevron-down" :size="14" class="shrink-0 text-ink-3 transition-transform duration-[var(--duration-fast)] ease-[var(--ease-default)]" :class="{ 'rotate-180': open }" />
    </button>
  </div>
  <Teleport v-if="variant === 'popover'" to="body">
    <div v-if="open && groups.length" :id="panelId" ref="panelRef" role="dialog" :aria-label="label" tabindex="-1"
      data-study-choices-panel :style="panelStyle"
      class="flex flex-col overflow-hidden rounded-lg border border-line-strong bg-panel p-2 text-left text-sm text-ink shadow-overlay"
      @keydown.esc.stop="closePanel(true)">
      <div class="flex min-h-0 flex-1 gap-1">
        <div class="flex min-h-0 flex-col" :class="hasFamilies ? 'w-[50%] shrink-0 border-r border-line pr-1 sm:w-[250px]' : 'w-full flex-1'"
          role="group" :aria-label="label + '分类'">
          <div class="flex items-center justify-between gap-2 px-2.5 pb-2 pt-1.5 text-xs text-ink-3">
            <span>分类</span><span>{{ groups.length }} 组</span>
          </div>
          <div class="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto pr-0.5">
            <template v-for="group in groups" :key="group.name + '-' + group.items[0].id">
              <button v-if="group.items.length === 1" type="button" :value="group.items[0].id"
                :aria-pressed="isSelected(group.items[0].id)" :data-selected="selectedData(group.items[0].id)"
                class="flex w-full cursor-pointer items-center gap-2 rounded-ctl border-0 bg-transparent px-2.5 py-2 text-left text-sm leading-normal transition-colors duration-[var(--duration-tap)] ease-[var(--ease-default)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ui-500"
                :class="isSelected(group.items[0].id) ? optionSelectedClass : optionIdleClass"
                @click="choosePopover(group.items[0].id)">
                <span class="min-w-0 flex-1 break-words">{{ group.name }}</span>
                <UiIcon v-if="isSelected(group.items[0].id)" name="check" :size="14" class="shrink-0" />
              </button>
              <button v-else type="button" :aria-current="activeGroup === group ? 'true' : undefined"
                class="flex w-full cursor-pointer items-center gap-2 rounded-ctl border-0 bg-transparent px-2.5 py-2 text-left text-sm leading-normal transition-colors duration-[var(--duration-tap)] ease-[var(--ease-default)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ui-500"
                :class="familyClass(group)" @click="setActiveGroup(group)">
                <span class="min-w-0 flex-1 break-words">{{ group.name }}</span>
                <span v-if="selectedLevel(group)" class="hidden shrink-0 text-xs font-normal sm:inline">{{ selectedLevel(group) }}</span>
                <UiIcon name="chevron-down" :size="14" class="shrink-0 transition-transform duration-[var(--duration-fast)] ease-[var(--ease-default)]" :class="activeGroup === group ? 'rotate-0' : '-rotate-90'" />
              </button>
            </template>
          </div>
        </div>
        <div v-if="hasFamilies" class="flex min-h-0 min-w-0 flex-1 flex-col pl-1">
          <div class="flex items-center justify-between gap-2 px-2.5 pb-2 pt-1.5 text-xs text-ink-3">
            <span>选择等级</span>
            <span v-if="activeGroup" class="hidden min-w-0 truncate sm:inline">{{ activeGroup.name }}</span>
          </div>
          <div v-if="activeGroup" class="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto pr-0.5"
            role="group" :aria-label="activeGroup.name + '等级'">
            <button v-for="item in activeGroup.items" :key="item.id" type="button" :value="item.id"
              :aria-pressed="isSelected(item.id)" :data-selected="selectedData(item.id)"
              class="flex w-full cursor-pointer items-center gap-2 rounded-ctl border-0 bg-transparent px-2.5 py-2 text-left text-sm leading-normal transition-colors duration-[var(--duration-tap)] ease-[var(--ease-default)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ui-500"
              :class="isSelected(item.id) ? optionSelectedClass : optionIdleClass"
              @click="choosePopover(item.id)">
              <span class="min-w-0 flex-1">{{ item.level }}</span>
              <UiIcon v-if="isSelected(item.id)" name="check" :size="14" class="shrink-0" />
            </button>
          </div>
          <p v-else class="m-0 px-2.5 py-4 text-sm leading-relaxed text-ink-3">左侧选择分类；多等级职业在这里选等级。</p>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts" generic="T extends string | number">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch, type CSSProperties } from "vue"
import UiIcon from "@/components/ui/UiIcon.vue"

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  label: string
  items: { id: T; name: string }[]
  modelValue: T | null
  disabled?: boolean
  variant?: "popover" | "inline"
  id?: string
}>(), { disabled: false, variant: "popover" })

const emit = defineEmits<{
  "update:modelValue": [value: T]
  change: [value: T]
}>()

const activeClass = "bg-ui-soft font-semibold text-ui-soft-ink"
const idleClass = "bg-transparent text-ink-2 hover:bg-canvas"
const optionSelectedClass = "bg-ui-soft font-semibold text-ui-soft-ink"
const optionIdleClass = "text-ink-2 hover:bg-canvas hover:text-ink"
const limit = 5
type Group = { name: string; items: { id: T; level: string }[] }

const groups = computed<Group[]>(() => {
  const result: Group[] = []
  const families = new Map<string, Group>()
  for (const { id, name } of props.items) {
    const match = name.trim().match(/^(.+?)\s*([一二三四五]级)$/)
    if (!match) {
      result.push({ name, items: [{ id, level: "" }] })
      continue
    }
    const [, family, level] = match
    let group = families.get(family)
    if (!group) {
      group = { name: family, items: [] }
      families.set(family, group)
      result.push(group)
    }
    group.items.push({ id, level })
  }
  for (const group of families.values()) {
    if (group.items.length === 1) group.name += group.items[0].level
  }
  return result
})

const selectedItem = computed(() => props.items.find(item => item.id === props.modelValue) ?? null)
const currentGroup = computed(() => groups.value.find(group => group.items.some(item => item.id === props.modelValue)) ?? null)
const triggerTitle = computed(() => selectedItem.value?.name ?? "未选择")
const triggerAriaLabel = computed(() => props.label + "：" + triggerTitle.value)
const selected = (group: Group) => group.items.some(item => item.id === props.modelValue)
const isSelected = (id: T) => id === props.modelValue
function selectedData(id: T): string | undefined { return isSelected(id) ? "true" : undefined }
function selectedLevel(group: Group) { return group.items.find(item => item.id === props.modelValue)?.level ?? "" }

/* inline: 保留给搜索页的可见 chips 形态 */
const expanded = ref(false)
const openName = ref("")
const visible = computed(() => expanded.value ? groups.value : groups.value.filter((group, i) => i < limit || selected(group)))
const opened = computed(() => visible.value.find(group => group.items.length > 1 && group.name === openName.value))

function activate(group: Group) {
  if (group.items.length > 1) {
    openName.value = opened.value === group ? "" : group.name
    return
  }
  openName.value = ""
  chooseInline(group.items[0].id)
}

function chooseInline(id: T) {
  if (id === props.modelValue) return
  emit("update:modelValue", id)
  emit("change", id)
}

/* popover: 方案 B 的触发器 + 两级浮层 */
const open = ref(false)
const activeGroupName = ref("")
const triggerRef = ref<HTMLButtonElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const panelStyle = ref<CSSProperties>({ visibility: "hidden" })
const panelId = useId() + "-panel"
const multiGroups = computed(() => groups.value.filter(group => group.items.length > 1))
const hasFamilies = computed(() => multiGroups.value.length > 0)
const activeGroup = computed(() => multiGroups.value.find(group => group.name === activeGroupName.value) ?? multiGroups.value[0] ?? null)
let attached = false

function familyClass(group: Group) {
  if (selected(group)) return optionSelectedClass
  return activeGroup.value === group ? "bg-canvas font-semibold text-ink" : optionIdleClass
}

function positionPanel() {
  if (!open.value || typeof window === "undefined") return
  const trigger = triggerRef.value
  if (!trigger) return
  const rect = trigger.getBoundingClientRect()
  const vw = window.innerWidth || 1024
  const vh = window.innerHeight || 768
  const narrow = vw < 640
  const baseWidth = hasFamilies.value ? 560 : 360
  const width = narrow ? Math.max(240, vw - 24) : Math.min(baseWidth, vw - 32)
  const left = narrow ? 12 : Math.max(16, Math.min(rect.left, vw - width - 16))
  const margin = 16
  const below = rect.bottom + 8
  const height = panelRef.value?.offsetHeight ?? 0
  let top = below
  if (height > 0 && below + height > vh - margin) {
    const above = rect.top - 8 - height
    top = above >= margin ? above : Math.max(8, Math.min(below, vh - height - margin))
  }
  const maxHeight = Math.max(240, Math.min(560, vh - 24))
  panelStyle.value = {
    position: "fixed",
    left: left + "px",
    top: Math.max(8, top) + "px",
    width: width + "px",
    maxHeight: maxHeight + "px",
    zIndex: "var(--z-popover)",
    visibility: "visible"
  }
}

function onOutsidePointer(event: Event) {
  const target = event.target as Node | null
  if (!target) return
  if (triggerRef.value?.contains(target) || panelRef.value?.contains(target)) return
  closePanel(false)
}

function attachListeners() {
  if (attached || typeof window === "undefined") return
  attached = true
  window.addEventListener("resize", positionPanel)
  window.addEventListener("scroll", positionPanel, true)
  document.addEventListener("pointerdown", onOutsidePointer, true)
}

function detachListeners() {
  if (!attached || typeof window === "undefined") return
  attached = false
  window.removeEventListener("resize", positionPanel)
  window.removeEventListener("scroll", positionPanel, true)
  document.removeEventListener("pointerdown", onOutsidePointer, true)
}

async function openPanel() {
  if (props.disabled || !groups.value.length) return
  open.value = true
  const current = currentGroup.value
  if (current && current.items.length > 1) activeGroupName.value = current.name
  else if (!multiGroups.value.some(group => group.name === activeGroupName.value)) activeGroupName.value = multiGroups.value[0]?.name ?? ""
  attachListeners()
  await nextTick()
  positionPanel()
  await nextTick()
  positionPanel()
  const panel = panelRef.value
  const target = panel?.querySelector<HTMLElement>("[data-selected=\"true\"]") ?? panel?.querySelector<HTMLElement>("button") ?? panel
  target?.focus({ preventScroll: true })
}

function closePanel(restoreFocus = false) {
  if (!open.value) return
  open.value = false
  detachListeners()
  panelStyle.value = { visibility: "hidden" }
  if (restoreFocus) void nextTick(() => triggerRef.value?.focus())
}

function togglePanel() {
  if (props.disabled) return
  if (open.value) closePanel(false)
  else void openPanel()
}

function onTriggerEscape() {
  if (open.value) closePanel(true)
}

function setActiveGroup(group: Group) {
  activeGroupName.value = group.name
  void nextTick(positionPanel)
}

function choosePopover(id: T) {
  if (props.disabled) return
  if (id !== props.modelValue) {
    emit("update:modelValue", id)
    emit("change", id)
  }
  closePanel(true)
}

watch(groups, (next) => {
  if (!next.length) {
    closePanel(false)
    return
  }
  if (open.value) void nextTick(positionPanel)
})
watch(() => props.disabled, (value) => { if (value) closePanel(false) })
watch(() => props.variant, () => closePanel(false))

onBeforeUnmount(() => { detachListeners() })
</script>
