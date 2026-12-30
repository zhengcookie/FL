import { useEffect, useState, type ComponentProps, type ReactNode } from 'react'
import { Check, ChevronDown, Loader2, Plus, RotateCcw } from 'lucide-react'
import type { Brand, CoefficientConfig, ConditionRating, RegionCoefficient } from '@/api/generated/valuation'
import { EmptyState } from '@/components/feedback-states'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'

interface SectionBaseProps {
  dirty: boolean
  saving: boolean
  onReset: () => void
  onSave: () => void
}

function NumberInput({
  value,
  onChange,
  ...props
}: { value: number; onChange: (value: number) => void } & Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'type'>) {
  const [text, setText] = useState(String(value))
  useEffect(() => {
    const parsed = text.trim() === '' ? Number.NaN : Number(text)
    if (parsed !== value) setText(String(value))
    // 仅在外部值变化时同步文本，避免打断正在输入的小数。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return (
    <Input
      type='text'
      inputMode='decimal'
      {...props}
      value={text}
      onChange={(event) => {
        const raw = event.target.value
        setText(raw)
        const parsed = raw.trim() === '' ? Number.NaN : Number(raw)
        if (Number.isFinite(parsed)) onChange(parsed)
      }}
      onBlur={() => {
        if (text.trim() === '' || !Number.isFinite(Number(text))) setText(String(value))
      }}
    />
  )
}

function AlgorithmSection({
  title,
  tip,
  dirty,
  saving,
  onReset,
  onSave,
  extraActions,
  children,
}: SectionBaseProps & { title: string; tip: string; extraActions?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(true)
  return (
    <Collapsible open={open} onOpenChange={setOpen} className='rounded-lg border bg-card'>
      <CollapsibleTrigger asChild>
        <Button
          variant='ghost'
          className='flex h-auto w-full items-center justify-start gap-2 rounded-b-none px-4 py-3 text-base font-medium hover:bg-accent'
        >
          <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
          <span>{title}</span>
          {dirty && (
            <span className='text-xs leading-none text-warning' title='有未保存变更' aria-label='有未保存变更'>
              ●
            </span>
          )}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className='space-y-3 px-4 pb-4'>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <p className='text-sm text-muted-foreground'>{tip}</p>
            <div className='flex flex-wrap items-center gap-2'>
              {extraActions}
              <Button variant='outline' size='sm' onClick={onReset}>
                <RotateCcw data-icon='inline-start' /> 重置
              </Button>
              <Button size='sm' onClick={onSave} disabled={!dirty || saving}>
                {saving ? <Loader2 className='animate-spin' data-icon='inline-start' /> : <Check data-icon='inline-start' />}
                保存本节
              </Button>
            </div>
          </div>
          {children}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

function TableShell({
  empty,
  emptyTitle,
  head,
  children,
}: {
  empty: boolean
  emptyTitle: string
  head: ReactNode
  children: ReactNode
}) {
  if (empty) return <EmptyState title={emptyTitle} />
  return (
    <div className='overflow-hidden rounded-lg border'>
      <Table>
        <TableHeader>
          <TableRow>{head}</TableRow>
        </TableHeader>
        <TableBody>{children}</TableBody>
      </Table>
    </div>
  )
}

export function GlobalCoefficientSection({
  rows,
  dirty,
  saving,
  onReset,
  onSave,
  onUpdate,
}: SectionBaseProps & { rows: CoefficientConfig[]; onUpdate: (key: string, value: number) => void }) {
  return (
    <AlgorithmSection
      title='全局系数'
      tip='影响时间衰减、使用强度、置信区间等核心计算'
      dirty={dirty}
      saving={saving}
      onReset={onReset}
      onSave={onSave}
    >
      <TableShell
        empty={rows.length === 0}
        emptyTitle='暂无参数'
        head={
          <>
            <TableHead>参数键</TableHead>
            <TableHead>参数说明</TableHead>
            <TableHead className='w-[180px]'>参数值</TableHead>
          </>
        }
      >
        {rows.map((row) => (
          <TableRow key={row.key}>
            <TableCell>{row.key}</TableCell>
            <TableCell className='whitespace-normal'>{row.description}</TableCell>
            <TableCell>
              <NumberInput
                className='h-8 w-36'
                value={row.value}
                onChange={(value) => onUpdate(row.key, value)}
                aria-label={`${row.key} 参数值`}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableShell>
    </AlgorithmSection>
  )
}

export function BrandCoefficientSection({
  rows,
  dirty,
  saving,
  onReset,
  onSave,
  onUpdate,
}: SectionBaseProps & {
  rows: Brand[]
  onUpdate: (id: number, patch: Partial<Pick<Brand, 'k_brand' | 'is_active'>>) => void
}) {
  return (
    <AlgorithmSection
      title='品牌系数（Kb）'
      tip='Kb = k_brand，直接作为品牌系数参与 Kt_adj 计算'
      dirty={dirty}
      saving={saving}
      onReset={onReset}
      onSave={onSave}
    >
      <TableShell
        empty={rows.length === 0}
        emptyTitle='暂无品牌'
        head={
          <>
            <TableHead>品牌名称</TableHead>
            <TableHead className='w-[180px]'>K_brand 系数</TableHead>
            <TableHead className='w-[120px] text-center'>启用</TableHead>
          </>
        }
      >
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell>{row.name}</TableCell>
            <TableCell>
              <NumberInput
                className='h-8 w-36'
                value={row.k_brand}
                onChange={(value) => onUpdate(row.id, { k_brand: value })}
                aria-label={`${row.name} K_brand 系数`}
              />
            </TableCell>
            <TableCell>
              <div className='flex justify-center'>
                <Switch
                  checked={row.is_active}
                  onCheckedChange={(checked) => onUpdate(row.id, { is_active: checked })}
                  aria-label={`启用 ${row.name}`}
                />
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableShell>
    </AlgorithmSection>
  )
}

export function ConditionRatingSection({
  rows,
  dirty,
  saving,
  onReset,
  onSave,
  onUpdate,
}: SectionBaseProps & {
  rows: ConditionRating[]
  onUpdate: (id: number, patch: Partial<Pick<ConditionRating, 'label' | 'base_coefficient'>>) => void
}) {
  return (
    <AlgorithmSection
      title='车况系数（Kc）'
      tip='Kc = base_coefficient，按车况评级 A~E 给出基础调整系数'
      dirty={dirty}
      saving={saving}
      onReset={onReset}
      onSave={onSave}
    >
      <TableShell
        empty={rows.length === 0}
        emptyTitle='暂无车况评级'
        head={
          <>
            <TableHead className='w-[100px]'>评级</TableHead>
            <TableHead>中文标签</TableHead>
            <TableHead className='w-[180px]'>基础系数</TableHead>
          </>
        }
      >
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell>{row.rating}</TableCell>
            <TableCell>
              <Input
                className='h-8 max-w-xs'
                value={row.label}
                placeholder='如 优秀'
                onChange={(event) => onUpdate(row.id, { label: event.target.value })}
                aria-label={`评级 ${row.rating} 中文标签`}
              />
            </TableCell>
            <TableCell>
              <NumberInput
                className='h-8 w-36'
                value={row.base_coefficient}
                onChange={(value) => onUpdate(row.id, { base_coefficient: value })}
                aria-label={`评级 ${row.rating} 基础系数`}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableShell>
    </AlgorithmSection>
  )
}

export function KcModifierSection({
  rows,
  dirty,
  saving,
  onReset,
  onSave,
  onUpdate,
}: SectionBaseProps & { rows: CoefficientConfig[]; onUpdate: (key: string, value: number) => void }) {
  return (
    <AlgorithmSection
      title='车况修正项（油漆/保养/证件）'
      tip='Kc 修正项：油漆/保养为加性叠加（base + bonus），证件为乘性扣减（×(1-pct)），缺双证时复合放大'
      dirty={dirty}
      saving={saving}
      onReset={onReset}
      onSave={onSave}
    >
      <TableShell
        empty={rows.length === 0}
        emptyTitle='暂无车况修正项'
        head={
          <>
            <TableHead className='w-[260px]'>参数键</TableHead>
            <TableHead>参数说明</TableHead>
            <TableHead className='w-[180px]'>参数值</TableHead>
          </>
        }
      >
        {rows.map((row) => (
          <TableRow key={row.key}>
            <TableCell>{row.key}</TableCell>
            <TableCell className='whitespace-normal'>{row.description}</TableCell>
            <TableCell>
              <NumberInput
                className='h-8 w-36'
                value={row.value}
                onChange={(value) => onUpdate(row.key, value)}
                aria-label={`${row.key} 参数值`}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableShell>
    </AlgorithmSection>
  )
}

export function RegionCoefficientSection({
  rows,
  dirty,
  saving,
  onReset,
  onSave,
  onUpdate,
  onCreate,
}: SectionBaseProps & {
  rows: RegionCoefficient[]
  onUpdate: (id: number, coefficient: number) => void
  onCreate: () => void
}) {
  return (
    <AlgorithmSection
      title='区域系数（Km）'
      tip='Km = coefficient，按省市区域调整市场系数'
      dirty={dirty}
      saving={saving}
      onReset={onReset}
      onSave={onSave}
      extraActions={
        <Button variant='secondary' size='sm' onClick={onCreate}>
          <Plus data-icon='inline-start' /> 新增区域
        </Button>
      }
    >
      <TableShell
        empty={rows.length === 0}
        emptyTitle='暂无区域系数'
        head={
          <>
            <TableHead className='w-[140px]'>省份</TableHead>
            <TableHead className='w-[160px]'>城市</TableHead>
            <TableHead className='w-[200px]'>区域系数</TableHead>
          </>
        }
      >
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell>{row.province}</TableCell>
            <TableCell>{row.city}</TableCell>
            <TableCell>
              <NumberInput
                className='h-8 w-36'
                value={row.coefficient}
                onChange={(value) => onUpdate(row.id, value)}
                aria-label={`${row.province} ${row.city} 区域系数`}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableShell>
    </AlgorithmSection>
  )
}
