import { useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, MoreHorizontal, Plus, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { adminResources, type AdminResourceId, type AdminRow } from '@/api/valuation/admin'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { SectionCard } from '@/components/section-card'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ORIGINAL_PRICES_QUERY_KEY } from './valuation-queries'

interface OriginalPriceField {
  prop: string
  label: string
  type: 'input' | 'number' | 'switch'
  required?: boolean
  width?: number
  defaultValue?: string | number | boolean
}

const ORIGINAL_PRICE_FIELDS: OriginalPriceField[] = [
  { prop: 'brand', label: '品牌', type: 'input', required: true, width: 120 },
  { prop: 'vehicle_type', label: '车辆类型', type: 'input', required: true, width: 120 },
  { prop: 'series', label: '系列', type: 'input', width: 100 },
  { prop: 'tonnage', label: '吨位', type: 'number', width: 80 },
  { prop: 'config_type', label: '配置类型', type: 'input', width: 150, defaultValue: '无' },
  { prop: 'mast_type', label: '门架类型', type: 'input', width: 100, defaultValue: '无' },
  { prop: 'mast_height_mm', label: '门架高度(mm)', type: 'number', width: 120 },
  { prop: 'earliest_factory_year', label: '最早出厂年份', type: 'number', required: true, width: 120, defaultValue: 2000 },
  { prop: 'original_price', label: '原价（万元）', type: 'number', required: true, width: 120 },
]

type FormState = Record<string, string | number | boolean>
type FilterState = { brand: string; vehicle_type: string; series: string; config_type: string }

const EMPTY_FILTERS: FilterState = { brand: '', vehicle_type: '', series: '', config_type: '' }

function createInitialForm(): FormState {
  const form: FormState = {}
  for (const field of ORIGINAL_PRICE_FIELDS) {
    form[field.prop] =
      field.defaultValue !== undefined
        ? field.defaultValue
        : field.type === 'switch'
          ? true
          : field.type === 'number'
            ? 0
            : ''
  }
  return form
}

function formFromRow(row: AdminRow): FormState {
  const form = createInitialForm()
  for (const field of ORIGINAL_PRICE_FIELDS) {
    const value = row[field.prop]
    if (field.type === 'number') {
      form[field.prop] = typeof value === 'number' ? value : value == null || value === '' ? 0 : Number(value)
    } else if (field.type === 'switch') {
      form[field.prop] = Boolean(value)
    } else {
      form[field.prop] = value == null ? '' : String(value)
    }
  }
  return form
}

function displayValue(value: unknown): string {
  return value === null || value === undefined ? '-' : String(value)
}

function rowKey(row: AdminRow): string {
  if (row.id != null) return String(row.id)
  return [row.brand, row.vehicle_type, row.series, row.config_type].map((value) => String(value ?? '')).join('|')
}

export function OriginalPricesTab() {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ORIGINAL_PRICES_QUERY_KEY,
    queryFn: () => adminResources.originalPrices.list(),
  })

  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingRow, setEditingRow] = useState<AdminRow | null>(null)
  const [form, setForm] = useState<FormState>(createInitialForm)
  const [deleteTarget, setDeleteTarget] = useState<AdminRow | null>(null)

  const saveMutation = useMutation({
    mutationFn: ({ id, payload }: { id?: AdminResourceId; payload: Record<string, unknown> }) => {
      if (id !== undefined && id !== null) return adminResources.originalPrices.update(id, payload)
      return adminResources.originalPrices.create(payload)
    },
    onSuccess: (_, variables) => {
      toast.success(variables.id != null ? '更新成功' : '创建成功')
      setDialogOpen(false)
      void queryClient.invalidateQueries({ queryKey: ORIGINAL_PRICES_QUERY_KEY })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '保存失败')),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: AdminResourceId) => adminResources.originalPrices.remove(id),
    onSuccess: () => {
      toast.success('已删除')
      void queryClient.invalidateQueries({ queryKey: ORIGINAL_PRICES_QUERY_KEY })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '删除失败')),
    onSettled: () => setDeleteTarget(null),
  })

  const rows = query.data ?? []
  const filteredRows = useMemo(() => {
    const brand = filters.brand.trim()
    const vehicleType = filters.vehicle_type.trim()
    const series = filters.series.trim()
    const configType = filters.config_type.trim()
    if (!brand && !vehicleType && !series && !configType) return rows
    return rows.filter((row) => {
      const matchBrand = !brand || String(row.brand ?? '').toLowerCase().includes(brand.toLowerCase())
      const matchVehicleType =
        !vehicleType || String(row.vehicle_type ?? '').toLowerCase().includes(vehicleType.toLowerCase())
      const matchSeries = !series || String(row.series ?? '').toLowerCase().includes(series.toLowerCase())
      const matchConfigType =
        !configType || String(row.config_type ?? '').toLowerCase().includes(configType.toLowerCase())
      return matchBrand && matchVehicleType && matchSeries && matchConfigType
    })
  }, [rows, filters])

  function resetFilters() {
    setFilters(EMPTY_FILTERS)
  }

  function openCreate() {
    setEditingRow(null)
    setForm(createInitialForm())
    setDialogOpen(true)
  }

  function openEdit(row: AdminRow) {
    setEditingRow(row)
    setForm(formFromRow(row))
    setDialogOpen(true)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    for (const field of ORIGINAL_PRICE_FIELDS) {
      const value = form[field.prop]
      if (field.type === 'number') {
        if (value == null || value === '') {
          if (field.required) {
            toast.warning(`请填写${field.label}`)
            return
          }
          continue
        }
        if (!Number.isFinite(Number(value))) {
          toast.warning(`请填写有效的${field.label}`)
          return
        }
        continue
      }
      if (field.required && (value == null || value === '')) {
        toast.warning(`请填写${field.label}`)
        return
      }
    }
    const payload: Record<string, unknown> = {}
    for (const field of ORIGINAL_PRICE_FIELDS) {
      const raw = form[field.prop]
      if (field.type === 'number') {
        payload[field.prop] = raw === '' || raw == null ? 0 : Number(raw)
      } else if (field.type === 'switch') {
        payload[field.prop] = Boolean(raw)
      } else {
        payload[field.prop] = raw == null ? '' : String(raw)
      }
    }
    const id = editingRow ? adminResources.originalPrices.getIdOf(editingRow) : undefined
    saveMutation.mutate({ id, payload })
  }

  function requestDelete(row: AdminRow) {
    setDeleteTarget(row)
  }

  function confirmDelete() {
    const id = deleteTarget ? adminResources.originalPrices.getIdOf(deleteTarget) : undefined
    if (id == null) return
    deleteMutation.mutate(id)
  }

  const columns: DataTableColumn<AdminRow>[] = [
    ...ORIGINAL_PRICE_FIELDS.map((field) => ({
      id: field.prop,
      header: field.label,
      cell: (row: AdminRow) => <span>{displayValue(row[field.prop])}</span>,
    })),
    {
      id: 'actions',
      header: '操作',
      cell: (row: AdminRow) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='ghost' size='icon' className='size-8' aria-label='操作'>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            <DropdownMenuItem onSelect={() => openEdit(row)}>编辑</DropdownMenuItem>
            <DropdownMenuItem variant='destructive' onSelect={() => requestDelete(row)}>
              删除
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  const dialogTitle = editingRow ? '编辑原价记录' : '新增原价记录'

  return (
    <SectionCard>
      <div className='space-y-4'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <p className='text-sm text-muted-foreground'>维护叉车基准原价记录（学生端表单级联查询依赖此表）</p>
          <Button onClick={openCreate}>
            <Plus data-icon='inline-start' /> 新增
          </Button>
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          <Input
            className='w-36'
            value={filters.brand}
            onChange={(event) => setFilters((prev) => ({ ...prev, brand: event.target.value }))}
            placeholder='筛选品牌'
            aria-label='筛选品牌'
          />
          <Input
            className='w-36'
            value={filters.vehicle_type}
            onChange={(event) => setFilters((prev) => ({ ...prev, vehicle_type: event.target.value }))}
            placeholder='筛选车辆类型'
            aria-label='筛选车辆类型'
          />
          <Input
            className='w-32'
            value={filters.series}
            onChange={(event) => setFilters((prev) => ({ ...prev, series: event.target.value }))}
            placeholder='筛选系列'
            aria-label='筛选系列'
          />
          <Input
            className='w-40'
            value={filters.config_type}
            onChange={(event) => setFilters((prev) => ({ ...prev, config_type: event.target.value }))}
            placeholder='筛选配置类型'
            aria-label='筛选配置类型'
          />
          <Button variant='outline' size='sm' onClick={resetFilters}>
            <RotateCcw data-icon='inline-start' /> 重置筛选
          </Button>
        </div>
        <DataTable
          rows={filteredRows}
          columns={columns}
          getRowKey={rowKey}
          loading={query.isPending}
          error={query.isError ? query.error : undefined}
          errorTitle='原价表加载失败'
          errorDescription={query.isError ? apiErrorMessage(query.error, '网络或服务端异常，可重试') : undefined}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
          emptyTitle='暂无数据'
        />
      </div>

      <Dialog open={dialogOpen} onOpenChange={(open) => { if (!saveMutation.isPending) setDialogOpen(open) }}>
        <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-[620px]'>
          <DialogHeader>
            <DialogTitle>{dialogTitle}</DialogTitle>
            <DialogDescription>维护叉车基准原价记录。</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className='space-y-4' noValidate>
            <div className='grid gap-4 sm:grid-cols-2'>
              {ORIGINAL_PRICE_FIELDS.map((field) => {
                const id = `original-price-${field.prop}`
                const value = form[field.prop]
                return (
                  <div key={field.prop} className='grid gap-1.5'>
                    <Label htmlFor={id}>
                      {field.label}
                      {field.required && <span className='text-destructive'>*</span>}
                    </Label>
                    {field.type === 'switch' ? (
                      <Switch
                        id={id}
                        checked={Boolean(value)}
                        onCheckedChange={(checked) => setForm((prev) => ({ ...prev, [field.prop]: checked }))}
                      />
                    ) : (
                      <Input
                        id={id}
                        type='text'
                        inputMode={field.type === 'number' ? 'decimal' : undefined}
                        value={value == null ? '' : String(value)}
                        onChange={(event) => setForm((prev) => ({ ...prev, [field.prop]: event.target.value }))}
                        placeholder={`请输入${field.label}`}
                      />
                    )}
                  </div>
                )
              })}
            </div>
            <DialogFooter>
              <Button
                type='button'
                variant='outline'
                onClick={() => setDialogOpen(false)}
                disabled={saveMutation.isPending}
              >
                取消
              </Button>
              <Button type='submit' disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className='animate-spin' data-icon='inline-start' />}
                {editingRow ? '保存' : '创建'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => { if (!open && !deleteMutation.isPending) setDeleteTarget(null) }}
        title='删除确认'
        desc='确定删除该原价记录？'
        cancelBtnText='取消'
        confirmText='删除'
        destructive
        isLoading={deleteMutation.isPending}
        handleConfirm={confirmDelete}
      />
    </SectionCard>
  )
}
