<!-- Lucian UX/UI Prompt #008 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#008 -->
<template>
  <UiPageShell title="个人中心" class="mx-auto max-w-5xl">
    <div class="grid items-start gap-7 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-12">
      <section class="flex min-w-0 items-center gap-5 rounded-card bg-ui-soft p-5 md:flex-col md:px-5 md:py-9 md:text-center">
        <button type="button" aria-label="修改头像" class="relative shrink-0 cursor-pointer rounded-pill border-0 bg-transparent p-0" @click="openAvatar">
          <el-avatar :size="80" :src="avatarUrl || undefined" class="bg-ui-600 text-2xl text-white">{{ letter }}</el-avatar>
          <span class="absolute bottom-0 right-0 grid size-7 place-items-center rounded-pill bg-panel text-ui-soft-ink"><UiIcon name="camera" :size="16" /></span>
        </button>
        <div class="min-w-0 max-w-full">
          <h2 class="m-0 break-words text-xl font-semibold text-ink">{{ userInfo.username || '学员' }}</h2>
          <p v-if="userInfo.pending_profile_change?.field_type === 'avatar'" class="mt-2 text-sm text-ui-soft-ink">头像审核中</p>
          <button v-if="userInfo.account" type="button" aria-label="复制账号" title="复制账号" :class="{ copied }" @click="copyAccount"
            class="u008 inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-sm text-ink-2 hover:text-ui-soft-ink">
            <span class="select-all truncate">{{ userInfo.account }}</span>
            <span class="relative grid size-6 shrink-0 place-items-center">
              <UiIcon name="copy" :size="16" class="absolute" />
              <UiIcon name="check" :size="18" class="absolute text-ui-soft-ink" />
            </span>
            <span role="status" class="shrink-0 text-ui-soft-ink">{{ copied ? '已复制' : '' }}</span>
          </button>
        </div>
      </section>
      <section class="min-w-0">
        <LearningSwitch aria-label="个人中心栏目" :model-value="tab" :options="tabs" @update:model-value="selectTab" />
        <div class="mt-5 divide-y divide-line">
          <button v-for="row in rows" :key="row.label" type="button" @click="row.action"
            class="group flex w-full cursor-pointer items-center gap-3 border-x-0 border-t-0 border-line bg-transparent px-1 py-6 text-left text-ink last:border-b-0 hover:bg-canvas sm:gap-5 sm:px-3">
            <UiIcon :name="row.icon" :size="20" class="shrink-0 text-ui-soft-ink" />
            <span class="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
              <span class="block shrink-0 text-base font-medium sm:w-24">{{ row.label }}</span>
              <span v-if="row.value" class="mt-1 block break-all text-sm leading-relaxed text-ink-2 sm:mt-0">{{ row.value }}</span>
            </span>
            <span class="flex shrink-0 items-center gap-1 text-sm text-ui-soft-ink group-hover:underline">{{ row.cta }}<UiIcon name="chevron-right" :size="16" /></span>
          </button>
        </div>
        <div v-if="tab === 'settings'" class="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-7">
          <UiButton variant="secondary" @click="handleLogout">退出当前账号</UiButton>
          <button class="min-h-11 cursor-pointer border-0 bg-transparent px-3 text-sm hover:underline" style="color: var(--color-danger)" @click="openDelete">注销账号</button>
        </div>
      </section>
    </div>

    <AvatarEditDialog ref="avatarRef" />
    <NicknameEditDialog ref="nicknameRef" />
    <CompanyEditDialog ref="companyRef" />
    <PhoneEditDialog ref="phoneRef" />
    <EmailEditDialog ref="emailRef" />
    <PasswordEditDialog ref="passwordRef" />
    <AccountEditDialog ref="accountRef" />
    <DeleteAccountDialog ref="deleteRef" />
  </UiPageShell>
</template>

<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { href } from '@/config/pages'
import { useAuthStore } from '@/stores/auth'
import { resumeApi } from '@/api/resume'
import AvatarEditDialog from '@/components/profile/AvatarEditDialog.vue'
import NicknameEditDialog from '@/components/profile/NicknameEditDialog.vue'
import CompanyEditDialog from '@/components/profile/CompanyEditDialog.vue'
import PhoneEditDialog from '@/components/profile/PhoneEditDialog.vue'
import EmailEditDialog from '@/components/profile/EmailEditDialog.vue'
import PasswordEditDialog from '@/components/profile/PasswordEditDialog.vue'
import AccountEditDialog from '@/components/profile/AccountEditDialog.vue'
import DeleteAccountDialog from '@/components/profile/DeleteAccountDialog.vue'
import UiButton from '@/components/ui/UiButton.vue'
import LearningSwitch from './LearningSwitch.vue'
import UiIcon from '@/components/ui/UiIcon.vue'
import { ElMessage } from 'element-plus'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import { useConfirm } from '@/composables/useConfirm'

const authStore = useAuthStore()
const router = useRouter()

const route = useRoute()
const tabs = [{ label: '个人资料', value: 'profile' }, { label: '账号设置', value: 'settings' }]
const tab = computed(() => route.query.tab === 'settings' ? 'settings' : 'profile')

function selectTab(value: string) {
  void router.replace({ query: { ...route.query, tab: value === 'settings' ? value : undefined } })
}

const copied = ref(false)
let timer: number | undefined
onBeforeUnmount(() => window.clearTimeout(timer))

async function copyAccount() {
  try {
    await navigator.clipboard.writeText(userInfo.value.account)
    copied.value = true
    window.clearTimeout(timer)
    timer = window.setTimeout(() => { copied.value = false }, 1800)
  } catch {
    ElMessage.error('复制失败，请手动复制账号')
  }
}

const userInfo = computed(() => (authStore.userInfo as any) || {})

const avatarUrl = computed(() => userInfo.value.avatar_url || '')
const letter = computed(() => (userInfo.value.username || '?').charAt(0).toUpperCase())
const maskedPhone = computed(() => {
  const p = userInfo.value.phone
  if (!p) return '未绑定'
  if (p.length < 7) return p
  return p.slice(0, 3) + '******' + p.slice(-2)
})

const avatarRef = ref<InstanceType<typeof AvatarEditDialog> | null>(null)
const nicknameRef = ref<InstanceType<typeof NicknameEditDialog> | null>(null)
const companyRef = ref<InstanceType<typeof CompanyEditDialog> | null>(null)
const phoneRef = ref<InstanceType<typeof PhoneEditDialog> | null>(null)
const emailRef = ref<InstanceType<typeof EmailEditDialog> | null>(null)
const passwordRef = ref<InstanceType<typeof PasswordEditDialog> | null>(null)
const accountRef = ref<InstanceType<typeof AccountEditDialog> | null>(null)
const deleteRef = ref<InstanceType<typeof DeleteAccountDialog> | null>(null)

const resumeVisibility = ref<string>()
const resumeVisibilityText = computed(() => !resumeVisibility.value ? '' : resumeVisibility.value === 'open' ? '已公开' : '未公开')

const rows = computed(() => tab.value === 'profile' ? [
  { icon: 'user', label: '昵称', value: userInfo.value.username || '未设置', cta: userInfo.value.pending_profile_change?.field_type === 'nickname' ? '审核中' : '修改', action: openNickname },
  { icon: 'building-2', label: '单位', value: userInfo.value.company || '未填写', cta: userInfo.value.company ? '修改' : '填写', action: openCompany },
  { icon: 'file-text', label: '我的简历', value: resumeVisibilityText.value, cta: '查看', action: openResume }
] as const : [
  { icon: 'user', label: '登录账号', value: userInfo.value.account || '未生成', cta: '修改', action: openAccount },
  { icon: 'phone', label: '手机号', value: maskedPhone.value, cta: userInfo.value.phone ? '更换' : '绑定', action: openPhone },
  { icon: 'mail', label: '邮箱', value: userInfo.value.email || '未绑定', cta: userInfo.value.email ? '更换' : '绑定', action: openEmail },
  { icon: 'lock', label: '登录密码', value: '', cta: '修改', action: openPassword }
] as const)

function openAvatar(){ avatarRef.value?.open() }
function openNickname(){ nicknameRef.value?.open() }
function openCompany(){ companyRef.value?.open() }
function openPhone(){ phoneRef.value?.open() }
function openEmail(){ emailRef.value?.open() }
function openPassword(){ passwordRef.value?.open() }
function openAccount(){ accountRef.value?.open() }
function openDelete(){ deleteRef.value?.open() }
function openResume(){ router.push({ name: 'StudentResume' }) }

async function handleLogout(){
  try {
    await useConfirm().confirm('确定要退出当前账号吗？', '提示', { type: 'warning' })
  } catch { return }
  await authStore.signOut()
  router.push(href('Login'))
}

onMounted(async ()=>{
  authStore.refreshUserInfo()
  try {
    const data = await resumeApi.get()
    if (data && (data as any).visibility) resumeVisibility.value = (data as any).visibility
  } catch {}
})
</script>


<style scoped>
.u008 :deep(svg:last-child) { opacity: 0; transform: scale(.4) rotate(-30deg); }
.u008.copied :deep(svg:first-child) { opacity: 0; transform: scale(.4) rotate(30deg); }
.u008.copied :deep(svg:last-child) { opacity: 1; transform: none; }
@media (prefers-reduced-motion: no-preference) {
  .u008 :deep(svg) { transition: opacity .25s cubic-bezier(.2,.8,.2,1), transform .5s cubic-bezier(.34,1.45,.64,1); }
}
</style>
