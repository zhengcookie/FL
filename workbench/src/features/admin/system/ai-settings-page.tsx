import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FlaskConical, Loader2, MoreHorizontal, Pencil, Plus, Plug, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import {
  adminApi,
  type AIConfig,
  type CreateAIConfigPayload,
  type FeatureBinding,
  type UpdateAIConfigPayload,
} from '@/api/admin'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { PageError } from '@/components/feedback-states'
import { Page, PageHeader } from '@/components/page'
import { SectionCard } from '@/components/section-card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { AiConfigDialog, type AiConfigFormValues } from './ai-config-dialog'
import {
  AI_ASSISTANT_GENERIC_KEY,
  AI_ASSISTANT_MODE_KEYS,
  AI_BINDINGS_QUERY_KEY,
  AI_CONFIGS_QUERY_KEY,
  MODE_KEY_EXPERT,
  MODE_KEY_NORMAL,
  REASONING_LABELS,
} from './ai-settings-constants'

const HIDDEN_BINDING_KEYS = new Set<string>([...AI_ASSISTANT_MODE_KEYS, AI_ASSISTANT_GENERIC_KEY])

function ConfigSelect({
  value,
  configs,
  disabled,
  loading,
  onChange,
}: {
  value: number
  configs: AIConfig[]
  disabled?: boolean
  loading?: boolean
  onChange: (configId: number) => void
}) {
  return (
    <Select value={String(value)} onValueChange={(next) => onChange(Number(next))} disabled={disabled || loading}>
      <SelectTrigger className='w-full' aria-label='选择 AI 配置'>
        <SelectValue placeholder={loading ? '加载中…' : '请选择配置'} />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectItem value='0'>未绑定</SelectItem>
          {configs.map((config) => (
            <SelectItem key={config.id} value={String(config.id)} disabled={!config.is_active}>
              {config.name}（{config.model}）
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

export function AiSettingsPage() {
  const queryClient = useQueryClient()
  const configsQuery = useQuery({
    queryKey: AI_CONFIGS_QUERY_KEY,
    queryFn: () => adminApi.listAIConfigs(),
  })
  const bindingsQuery = useQuery({
    queryKey: AI_BINDINGS_QUERY_KEY,
    queryFn: () => adminApi.listFeatureBindings(),
  })

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingConfig, setEditingConfig] = useState<AIConfig | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AIConfig | null>(null)
  const [testingRowId, setTestingRowId] = useState<number | null>(null)

  const saveMutation = useMutation({
    mutationFn: ({ config, values }: { config: AIConfig | null; values: AiConfigFormValues }) => {
      const temperature = values.temperature.trim() === '' ? null : Number(values.temperature)
      if (config) {
        const payload: UpdateAIConfigPayload = {
          name: values.name,
          api_key: values.api_key || undefined,
          base_url: values.base_url,
          model: values.model,
          reasoning_effort: values.reasoning_effort,
          temperature,
          description: values.description,
          is_active: values.is_active,
        }
        return adminApi.updateAIConfig(config.id, payload)
      }
      const payload: CreateAIConfigPayload = {
        name: values.name,
        api_key: values.api_key,
        base_url: values.base_url,
        model: values.model,
        reasoning_effort: values.reasoning_effort,
        temperature,
        description: values.description,
      }
      return adminApi.createAIConfig(payload)
    },
    onSuccess: (_, variables) => {
      const isEdit = variables.config !== null
      toast.success(isEdit ? '配置已更新' : '配置已创建')
      setDialogOpen(false)
      void queryClient.invalidateQueries({ queryKey: AI_CONFIGS_QUERY_KEY })
      if (isEdit) void queryClient.invalidateQueries({ queryKey: AI_BINDINGS_QUERY_KEY })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '保存配置失败')),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminApi.deleteAIConfig(id),
    onSuccess: () => {
      toast.success('配置已删除')
      void queryClient.invalidateQueries({ queryKey: AI_CONFIGS_QUERY_KEY })
      void queryClient.invalidateQueries({ queryKey: AI_BINDINGS_QUERY_KEY })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '删除配置失败')),
    onSettled: () => setDeleteTarget(null),
  })

  const testMutation = useMutation({
    mutationFn: ({ id, structured }: { id: number; structured: boolean }) => adminApi.testAIConfig(id, structured),
    onSuccess: (_, variables) =>
      toast.success(variables.structured ? '估值结构化输出验证通过' : '连接成功'),
    onError: (error) => toast.error(apiErrorMessage(error, '测试失败')),
    onSettled: () => setTestingRowId(null),
  })

  const bindMutation = useMutation({
    mutationFn: ({ featureKey, configId }: { featureKey: string; configId: number }) =>
      adminApi.setFeatureBinding(featureKey, configId),
    onSuccess: () => {
      toast.success('绑定已更新')
      void queryClient.invalidateQueries({ queryKey: AI_BINDINGS_QUERY_KEY })
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, '绑定更新失败'))
      void queryClient.invalidateQueries({ queryKey: AI_BINDINGS_QUERY_KEY })
    },
  })

  const configs = configsQuery.data ?? []
  const bindings = bindingsQuery.data ?? []
  const normalBinding = bindings.find((binding) => binding.feature_key === MODE_KEY_NORMAL)
  const expertBinding = bindings.find((binding) => binding.feature_key === MODE_KEY_EXPERT)
  const otherBindings = bindings.filter((binding) => !HIDDEN_BINDING_KEYS.has(binding.feature_key))

  function openCreate() {
    setEditingConfig(null)
    setDialogOpen(true)
  }

  function openEdit(row: AIConfig) {
    setEditingConfig(row)
    setDialogOpen(true)
  }

  function bindFeature(featureKey: string, configId: number) {
    bindMutation.mutate({ featureKey, configId })
  }

  function handleTest(row: AIConfig, structured: boolean) {
    setTestingRowId(row.id)
    testMutation.mutate({ id: row.id, structured })
  }

  const configColumns: DataTableColumn<AIConfig>[] = [
    { id: 'name', header: '名称', cell: (row) => row.name },
    {
      id: 'api_key',
      header: 'API Key',
      cell: (row) => <span className='break-all font-mono text-xs'>{row.api_key || '（未设置）'}</span>,
      className: 'whitespace-normal',
    },
    {
      id: 'base_url',
      header: 'Base URL',
      cell: (row) => <span className='break-all font-mono text-xs'>{row.base_url || '（未设置）'}</span>,
      className: 'whitespace-normal',
    },
    { id: 'model', header: '模型', cell: (row) => row.model },
    {
      id: 'reasoning',
      header: '思考强度',
      cell: (row) => REASONING_LABELS[row.reasoning_effort] ?? REASONING_LABELS.default,
    },
    {
      id: 'status',
      header: '状态',
      cell: (row) => (
        <Badge variant={row.is_active ? 'success' : 'info'}>{row.is_active ? '启用' : '停用'}</Badge>
      ),
    },
    {
      id: 'actions',
      header: '操作',
      cell: (row) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='ghost' size='icon' className='size-8' aria-label='操作'>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            <DropdownMenuItem disabled={testingRowId !== null} onSelect={() => handleTest(row, false)}>
              {testingRowId === row.id ? <Loader2 className='animate-spin' /> : <Plug />} 测试连接
            </DropdownMenuItem>
            <DropdownMenuItem disabled={testingRowId !== null} onSelect={() => handleTest(row, true)}>
              {testingRowId === row.id ? <Loader2 className='animate-spin' /> : <FlaskConical />} 测试估值结构化输出
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => openEdit(row)}>
              <Pencil /> 编辑
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant='destructive' onSelect={() => setDeleteTarget(row)}>
              <Trash2 /> 删除
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  const bindingColumns: DataTableColumn<FeatureBinding>[] = [
    {
      id: 'feature',
      header: '功能',
      cell: (row) => (
        <div className='flex items-center gap-2'>
          <span className='font-medium'>{row.feature_label || row.feature_key}</span>
          <Badge variant='info'>单绑定</Badge>
        </div>
      ),
    },
    {
      id: 'config',
      header: '绑定的配置',
      cell: (row) => (
        <div className='w-full min-w-[260px]'>
          <ConfigSelect
            value={row.config_id ?? 0}
            configs={configs}
            loading={configsQuery.isPending}
            disabled={bindMutation.isPending}
            onChange={(configId) => bindFeature(row.feature_key, configId)}
          />
        </div>
      ),
    },
  ]

  return (
    <Page>
      <PageHeader
        title='AI 配置'
        actions={
          <Button onClick={openCreate}>
            <Plus data-icon='inline-start' /> 新建配置
          </Button>
        }
      />

      <SectionCard title='AI助手模式绑定'>
        <div className='space-y-3'>
          {bindingsQuery.isError ? (
            <PageError
              title='功能绑定加载失败'
              description={apiErrorMessage(bindingsQuery.error, '请稍后重试。')}
              onRetry={() => void bindingsQuery.refetch()}
              retrying={bindingsQuery.isFetching}
            />
          ) : bindingsQuery.isPending ? (
            <div className='grid gap-4 sm:grid-cols-2'>
              {[0, 1].map((index) => (
                <div key={index} className='space-y-2'>
                  <Skeleton className='h-4 w-16' />
                  <Skeleton className='h-9 w-full' />
                </div>
              ))}
            </div>
          ) : (
            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-2'>
                <div className='text-sm font-medium'>普通模式</div>
                <ConfigSelect
                  value={normalBinding?.config_id ?? 0}
                  configs={configs}
                  loading={configsQuery.isPending}
                  disabled={bindMutation.isPending}
                  onChange={(configId) => bindFeature(MODE_KEY_NORMAL, configId)}
                />
              </div>
              <div className='space-y-2'>
                <div className='text-sm font-medium'>专家模式</div>
                <ConfigSelect
                  value={expertBinding?.config_id ?? 0}
                  configs={configs}
                  loading={configsQuery.isPending}
                  disabled={bindMutation.isPending}
                  onChange={(configId) => bindFeature(MODE_KEY_EXPERT, configId)}
                />
              </div>
            </div>
          )}
          <p className='text-xs leading-5 text-muted-foreground'>
            普通/专家分别单绑定，不向用户暴露模型名；未绑定时该模式不可用
          </p>
        </div>
      </SectionCard>

      <SectionCard title='其他功能绑定'>
        <DataTable
          rows={otherBindings}
          columns={bindingColumns}
          getRowKey={(row) => row.feature_key}
          loading={bindingsQuery.isPending}
          error={bindingsQuery.isError ? bindingsQuery.error : undefined}
          errorTitle='功能绑定加载失败'
          errorDescription={bindingsQuery.isError ? apiErrorMessage(bindingsQuery.error, '请稍后重试。') : undefined}
          onRetry={() => void bindingsQuery.refetch()}
          retrying={bindingsQuery.isFetching}
          emptyTitle='暂无功能绑定'
        />
      </SectionCard>

      <SectionCard title='配置列表'>
        <DataTable
          rows={configs}
          columns={configColumns}
          getRowKey={(row) => row.id}
          loading={configsQuery.isPending}
          error={configsQuery.isError ? configsQuery.error : undefined}
          errorTitle='配置列表加载失败'
          errorDescription={configsQuery.isError ? apiErrorMessage(configsQuery.error, '请稍后重试。') : undefined}
          onRetry={() => void configsQuery.refetch()}
          retrying={configsQuery.isFetching}
          emptyTitle='暂无配置'
        />
      </SectionCard>

      {dialogOpen && (
        <AiConfigDialog
          config={editingConfig}
          saving={saveMutation.isPending}
          onOpenChange={(open) => setDialogOpen(open)}
          onSubmit={(values) => saveMutation.mutate({ config: editingConfig, values })}
        />
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => { if (!open && !deleteMutation.isPending) setDeleteTarget(null) }}
        title='提示'
        desc='确定删除该配置？被绑定的配置无法删除。'
        cancelBtnText='取消'
        confirmText='确定'
        destructive
        isLoading={deleteMutation.isPending}
        handleConfirm={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget.id) }}
      />
    </Page>
  )
}
