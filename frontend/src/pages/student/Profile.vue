<template>
  <UiPageShell title="个人资料">
    <UiList aria-label="账号设置">
      <UiListRow title="修改头像" clickable @click="openAvatar">
        <template #trailing>
          <el-avatar :size="32" :src="avatarUrl || undefined" class="shrink-0 bg-ui-600 text-white">{{ letter }}</el-avatar>
        </template>
      </UiListRow>
      <UiListRow title="修改昵称" clickable @click="openNickname">
        <template #trailing>
          <span class="max-w-[180px] truncate text-sm text-ink-3">{{ userInfo.username || '未设置' }}</span>
        </template>
      </UiListRow>
      <UiListRow title="单位" clickable @click="openCompany">
        <template #trailing>
          <span class="max-w-[180px] truncate text-sm text-ink-3">{{ userInfo.company || '未填写' }}</span>
        </template>
      </UiListRow>
      <UiListRow title="我的帐号" clickable @click="openAccount">
        <template #trailing>
          <span class="max-w-[180px] truncate text-sm text-ink-3">{{ userInfo.account || '未生成' }}</span>
        </template>
      </UiListRow>
      <UiListRow title="修改密码" clickable @click="openPassword" />
      <UiListRow title="更换手机号" clickable @click="openPhone">
        <template #trailing>
          <span class="max-w-[180px] truncate text-sm text-ink-3">{{ maskedPhone }}</span>
        </template>
      </UiListRow>
      <UiListRow title="更换邮箱" clickable @click="openEmail">
        <template #trailing>
          <span class="max-w-[180px] truncate text-sm text-ink-3">{{ userInfo.email || '未绑定' }}</span>
        </template>
      </UiListRow>
      <UiListRow title="我的简历" clickable @click="openResume">
        <template #trailing>
          <span class="max-w-[180px] truncate text-sm text-ink-3">{{ resumeVisibilityText }}</span>
        </template>
      </UiListRow>
    </UiList>

    <UiList aria-label="账号安全">
      <UiListRow title="注销帐号" clickable @click="openDelete" />
    </UiList>

    <UiButton variant="secondary" block @click="handleLogout">退出当前账号</UiButton>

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
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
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
import UiList from '@/components/ui/UiList.vue'
import UiListRow from '@/components/ui/UiListRow.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'
import { useConfirm } from '@/composables/useConfirm'

const authStore = useAuthStore()
const router = useRouter()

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

const resumeVisibility = ref<string>('hidden')
const resumeVisibilityText = computed(() => resumeVisibility.value === 'open' ? '已公开' : '未公开')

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

