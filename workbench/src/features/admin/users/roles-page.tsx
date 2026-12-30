import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi } from '@/api/admin'
import type { AdminRoleDTO } from '@/api/generated/admin'
import { apiErrorMessage } from '@/api/client'
import { PAGES } from '@/config/pages'
import { describeCapability } from '@/lib/capability'
import { Page, PageHeader } from '@/components/page'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmptyState, PageError, TableSkeleton } from '@/components/feedback-states'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'

const ROLES_KEY = ['admin', 'admin-roles'] as const
const EMPTY_ROLES: AdminRoleDTO[] = []

/** 能力键 → 管理端侧栏分组（组的顺序与标题都取 config/pages.ts 的页面声明）。 */
const ADMIN_GROUP_LABELS: string[] = []
const CAPABILITY_GROUP = new Map<string, string>()
for (const page of PAGES) {
  if (page.workspace !== 'admin' || !page.nav || !page.capability) continue
  if (!CAPABILITY_GROUP.has(page.capability)) CAPABILITY_GROUP.set(page.capability, page.nav.group)
  if (!ADMIN_GROUP_LABELS.includes(page.nav.group)) ADMIN_GROUP_LABELS.push(page.nav.group)
}
const ACTION_GROUP_KEY = '__action__'
const ACTION_GROUP_LABEL = '动作能力（不占侧栏页面）'

export function AdminRolesPage() {
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: ROLES_KEY, queryFn: () => adminApi.listAdminRoles() })
  const roles = query.data?.roles ?? EMPTY_ROLES
  const [draft, setDraft] = useState<Record<number, string[]>>({})
  const [newRoleName, setNewRoleName] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<AdminRoleDTO | null>(null)
  const [savingId, setSavingId] = useState<number | null>(null)

  useEffect(() => {
    const next: Record<number, string[]> = {}
    for (const role of roles) next[role.role_id] = [...role.capabilities]
    setDraft(next)
  }, [roles])

  const capabilityGroups = useMemo(() => {
    const seen = new Set<string>()
    const keys: string[] = []
    for (const role of roles) {
      for (const key of role.capabilities) {
        if (seen.has(key)) continue
        seen.add(key)
        keys.push(key)
      }
    }
    const byLabel = (list: string[]) =>
      list.slice().sort((a, b) => describeCapability(a).localeCompare(describeCapability(b), 'zh-Hans-CN'))
    const buckets = [
      ...ADMIN_GROUP_LABELS.map((group) => ({
        key: group,
        label: group,
        keys: byLabel(keys.filter((key) => CAPABILITY_GROUP.get(key) === group)),
      })),
      {
        key: ACTION_GROUP_KEY,
        label: ACTION_GROUP_LABEL,
        keys: byLabel(keys.filter((key) => !CAPABILITY_GROUP.has(key))),
      },
    ]
    return buckets.filter((bucket) => bucket.keys.length > 0)
  }, [roles])

  const createMutation = useMutation({
    mutationFn: (name: string) => adminApi.createAdminRole({ name, capabilities: [] }),
    onSuccess: () => {
      setNewRoleName('')
      toast.success('角色已创建')
      void queryClient.invalidateQueries({ queryKey: ROLES_KEY })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '创建角色失败')),
  })

  const saveMutation = useMutation({
    mutationFn: ({ role, capabilities }: { role: AdminRoleDTO; capabilities: string[] }) => {
      setSavingId(role.role_id)
      return adminApi.updateAdminRole(role.role_id, {
        name: role.name,
        remark: role.remark,
        capabilities,
      })
    },
    onSuccess: () => {
      toast.success('已保存')
      void queryClient.invalidateQueries({ queryKey: ROLES_KEY })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '保存角色失败')),
    onSettled: () => setSavingId(null),
  })

  const deleteMutation = useMutation({
    mutationFn: (roleId: number) => adminApi.deleteAdminRole(roleId),
    onSuccess: () => {
      toast.success('已删除')
      setDeleteTarget(null)
      void queryClient.invalidateQueries({ queryKey: ROLES_KEY })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '删除角色失败')),
  })

  function isDirty(role: AdminRoleDTO) {
    const current = [...role.capabilities].sort().join(',')
    const edited = [...(draft[role.role_id] ?? [])].sort().join(',')
    return current !== edited
  }

  function toggle(roleId: number, key: string, checked: boolean) {
    setDraft((current) => {
      const selected = current[roleId] ?? []
      const next = checked ? (selected.includes(key) ? selected : [...selected, key]) : selected.filter((item) => item !== key)
      return { ...current, [roleId]: next }
    })
  }

  function handleCreate() {
    const name = newRoleName.trim()
    if (!name) {
      toast.warning('请填写角色名')
      return
    }
    createMutation.mutate(name)
  }

  return (
    <Page>
      <PageHeader title='角色权限' />
      <div className='flex flex-wrap items-center gap-2'>
        <Input
          value={newRoleName}
          onChange={(event) => setNewRoleName(event.target.value)}
          placeholder='新角色名'
          className='max-w-60'
        />
        <Button type='button' onClick={handleCreate} disabled={createMutation.isPending}>
          {createMutation.isPending && <Loader2 className='animate-spin' />}
          新建角色
        </Button>
      </div>
      {query.error ? (
        <PageError
          title='角色列表加载失败'
          description={apiErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : query.isPending ? (
        <TableSkeleton rows={3} columns={2} />
      ) : roles.length === 0 ? (
        <EmptyState title='还没有角色' />
      ) : (
        <div className='flex flex-col gap-4'>
          {roles.map((role) => (
            <section key={role.role_id} className='flex flex-col gap-3 rounded-lg border bg-card p-4'>
              <header className='flex flex-wrap items-center gap-2'>
                <span className='text-sm font-semibold'>{role.name}</span>
                <StatusBadge
                  label={role.protected ? '受保护 · 超管' : `${role.capabilities.length} 项能力`}
                  tone={role.protected ? 'warning' : 'neutral'}
                />
                {role.remark && <span className='text-xs text-muted-foreground'>{role.remark}</span>}
                {!role.protected && (
                  <span className='ms-auto flex items-center gap-2'>
                    <Button
                      type='button'
                      size='sm'
                      disabled={!isDirty(role) || savingId === role.role_id}
                      onClick={() => saveMutation.mutate({ role, capabilities: draft[role.role_id] ?? [] })}
                    >
                      {savingId === role.role_id && <Loader2 className='animate-spin' />}
                      保存
                    </Button>
                    <Button type='button' size='sm' variant='outline' onClick={() => setDeleteTarget(role)}>
                      删除
                    </Button>
                  </span>
                )}
              </header>
              {capabilityGroups.map((group) => (
                <div key={group.key} className='flex flex-col gap-1.5'>
                  <div className='text-xs text-muted-foreground'>{group.label}</div>
                  <div className='flex flex-wrap gap-x-5 gap-y-2'>
                    {group.keys.map((key) => (
                      <label key={key} className='flex items-center gap-2 text-sm'>
                        <Checkbox
                          checked={(draft[role.role_id] ?? []).includes(key)}
                          disabled={role.protected}
                          onCheckedChange={(value) => toggle(role.role_id, key, value === true)}
                        />
                        <span title={key}>{describeCapability(key)}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title='删除角色'
        desc={deleteTarget ? `确定要删除角色「${deleteTarget.name}」吗？` : ''}
        confirmText='确定'
        cancelBtnText='取消'
        destructive
        isLoading={deleteMutation.isPending}
        handleConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.role_id)
        }}
      />
    </Page>
  )
}
