<template>
  <div v-if="groups.length" role="group" :aria-label="label" class="min-w-0 w-full">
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
        @click="choose(item.id)">{{ item.level }}</button>
    </div>
  </div>
</template>

<script setup lang="ts" generic="T extends string | number">
import { computed, ref } from 'vue'
import UiIcon from '@/components/ui/UiIcon.vue'

const props = defineProps<{ label: string; items: { id: T; name: string }[]; modelValue: T | null; disabled?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: T]; change: [value: T] }>()
const activeClass = 'bg-ui-soft font-semibold text-ui-soft-ink'
const idleClass = 'bg-transparent text-ink-2 hover:bg-canvas'
const limit = 5
const expanded = ref(false)
const openName = ref('')
type Group = { name: string; items: { id: T; level: string }[] }

const groups = computed(() => {
  const result: Group[] = []
  const families = new Map<string, Group>()
  for (const { id, name } of props.items) {
    const match = name.trim().match(/^(.+?)\s*([一二三四五]级)$/)
    if (!match) {
      result.push({ name, items: [{ id, level: '' }] })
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

const selected = (group: Group) => group.items.some(item => item.id === props.modelValue)
const visible = computed(() => expanded.value ? groups.value : groups.value.filter((group, i) => i < limit || selected(group)))
const opened = computed(() => visible.value.find(group => group.items.length > 1 && group.name === openName.value))

function activate(group: Group) {
  if (group.items.length > 1) {
    openName.value = opened.value === group ? '' : group.name
    return
  }
  openName.value = ''
  choose(group.items[0].id)
}

function choose(id: T) {
  if (id === props.modelValue) return
  emit('update:modelValue', id)
  emit('change', id)
}
</script>
