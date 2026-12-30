import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi, type AdminTutorRole } from '@/api/admin'
import { apiErrorMessage } from '@/api/client'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmptyState, PageError, TableSkeleton } from '@/components/feedback-states'
import { SectionCard } from '@/components/section-card'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { describeCapability } from '@/lib/capability'

const ROLES_KEY = ['admin', 'tutor-roles'] as const
const EMPTY_ROLES: AdminTutorRole[] = []

/** 讲师角色面板：与管理角色分开的能力链，可授权集合取接口返回并集，受保护角色只读。 */
export function TutorRolePanel() {
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: ROLES_KEY, queryFn: () => adminApi.listTutorRoles() })
  const roles = query.data?.roles ?? EMPTY_ROLES
  const [draft, setDraft] = useState<Record<number, string[]>>({})
  const [newRoleName, setNewRoleName] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<AdminTutorRole | null>(null)
  const [savingId, setSavingId] = useState<number | null>(null)

  useEffect(() => {
    const next: Record<number, string[]> = {}
    for (const role of roles) next[role.role_id] = [...role.capabilities]
    setDraft(next)
  }, [roles])

  const capabilityKeys = useMemo(() => {
    const seen = new Set<string>()
    for (const role of roles) {
      for (const key of role.capabilities) seen.add(key)
    }
    return [...seen].sort((a, b) => describeCapability(a).localeCompare(describeCapability(b), 'zh-Hans-CN'))
  }, [roles])

  const createMutation = useMutation({
    mutationFn: (name: string) => adminApi.createTutorRole({ name, capabilities: [] }),
    onSuccess: () => {
      setNewRoleName('')
      toast.success('角色已创建')
      void queryClient.invalidateQueries({ queryKey: ROLES_KEY })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '创建讲师角色失败')),
  })

  const saveMutation = useMutation({
    mutationFn: ({ role, capabilities }: { role: AdminTutorRole; capabilities: string[] }) => {
      setSavingId(role.role_id)
      return adminApi.updateTutorRole(role.role_id, {
        name: role.name,
        remark: role.remark,
        capabilities,
      })
    },
    onSuccess: () => {
      toast.success('已保存')
      void queryClient.invalidateQueries({ queryKey: ROLES_KEY })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '保存讲师角色失败')),
    onSettled: () => setSavingId(null),
  })

  const deleteMutation = useMutation({
    mutationFn: (roleId: number) => adminApi.deleteTutorRole(roleId),
    onSuccess: () => {
      toast.success('已删除')
      setDeleteTarget(null)
      void queryClient.invalidateQueries({ queryKey: ROLES_KEY })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '删除讲师角色失败')),
  })

  function isDirty(role: AdminTutorRole) {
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
    <SectionCard
      title='讲师角色'
    >
      <div className='flex flex-col gap-4'>
        <div className='flex flex-wrap items-center gap-2'>
          <Input
            value={newRoleName}
            onChange={(event) => setNewRoleName(event.target.value)}
            placeholder='新讲师角色名'
            className='max-w-60'
          />
          <Button type='button' onClick={handleCreate} disabled={createMutation.isPending}>
            {createMutation.isPending && <Loader2 className='animate-spin' />}
            新建角色
          </Button>
        </div>
        {query.error ? (
          <PageError
            title='讲师角色加载失败'
            description={apiErrorMessage(query.error)}
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
          />
        ) : query.isPending ? (
          <TableSkeleton rows={3} columns={2} />
        ) : roles.length === 0 ? (
          <EmptyState title='还没有讲师角色' />
        ) : (
          <div className='flex flex-col gap-3'>
            {roles.map((role) => (
              <section key={role.role_id} className='flex flex-col gap-3 rounded-lg border bg-card p-4'>
                <header className='flex flex-wrap items-center gap-2'>
                  <span className='text-sm font-semibold'>{role.name}</span>
                  <StatusBadge
                    label={role.protected ? '受保护 · 全权' : `${role.capabilities.length} 项能力`}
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
                <div className='flex flex-wrap gap-x-5 gap-y-2'>
                  {capabilityKeys.map((key) => (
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
              </section>
            ))}
          </div>
        )}
      </div>
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(next) => {
          if (!next) setDeleteTarget(null)
        }}
        title='删除讲师角色'
        desc={deleteTarget ? `确定要删除讲师角色「${deleteTarget.name}」吗？` : ''}
        confirmText='确定'
        cancelBtnText='取消'
        destructive
        isLoading={deleteMutation.isPending}
        handleConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.role_id)
        }}
      />
    </SectionCard>
  )
}
