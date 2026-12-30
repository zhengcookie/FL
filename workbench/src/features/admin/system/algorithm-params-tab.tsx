import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import type { AlgorithmParameters, Brand, CoefficientConfig, ConditionRating, RegionCoefficient } from '@/api/generated/valuation'
import {
  adminResources,
  listAlgorithmParameters,
  updateBrandCoefficient,
  updateCoefficient,
  updateConditionCoefficient,
  updateRegionCoefficient,
} from '@/api/valuation/admin'
import { PageError, TableSkeleton } from '@/components/feedback-states'
import {
  BrandCoefficientSection,
  ConditionRatingSection,
  GlobalCoefficientSection,
  KcModifierSection,
  RegionCoefficientSection,
} from './algorithm-sections'
import { RegionCreateDialog, type RegionCreatePayload } from './region-create-dialog'
import { useDirtyDraft, type DirtyDraft } from './use-dirty-draft'
import { ALGORITHM_QUERY_KEY } from './valuation-queries'

type SectionKey = 'coefficients' | 'kcModifiers' | 'brands' | 'conditionRatings' | 'regionCoefficients'

const isKc = (item: CoefficientConfig) => item.key.startsWith('kc_')
const isGlobal = (item: CoefficientConfig) => !item.key.startsWith('kc_')

export function AlgorithmParamsTab({ active }: { active: boolean }) {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ALGORITHM_QUERY_KEY,
    queryFn: listAlgorithmParameters,
    enabled: active,
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  })

  const coefficients = useDirtyDraft<CoefficientConfig>({
    identity: (item) => item.key,
    equals: (a, b) => a.key === b.key && a.value === b.value,
  })
  const brands = useDirtyDraft<Brand>({
    identity: (item) => item.id,
    equals: (a, b) => a.id === b.id && a.k_brand === b.k_brand && a.is_active === b.is_active,
  })
  const conditionRatings = useDirtyDraft<ConditionRating>({
    identity: (item) => item.id,
    equals: (a, b) => a.id === b.id && a.label === b.label && a.base_coefficient === b.base_coefficient,
  })
  const regionCoefficients = useDirtyDraft<RegionCoefficient>({
    identity: (item) => item.id,
    equals: (a, b) => a.id === b.id && a.coefficient === b.coefficient,
  })

  const [saving, setSaving] = useState<Record<SectionKey, boolean>>({
    coefficients: false,
    kcModifiers: false,
    brands: false,
    conditionRatings: false,
    regionCoefficients: false,
  })
  const [regionDialogOpen, setRegionDialogOpen] = useState(false)

  function syncFrom(data: AlgorithmParameters) {
    coefficients.setAll(data.coefficients ?? [])
    brands.setAll(data.brands ?? [])
    conditionRatings.setAll(data.condition_ratings ?? [])
    regionCoefficients.setAll(data.region_coefficients ?? [])
  }

  useEffect(() => {
    if (query.data) syncFrom(query.data)
    // 只在服务端数据落地时同步草稿；syncFrom 为组件内闭包，不纳入依赖。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.dataUpdatedAt])

  async function reloadFromServer() {
    try {
      await queryClient.invalidateQueries({ queryKey: ALGORITHM_QUERY_KEY, refetchType: 'none' })
      const result = await query.refetch()
      if (result.isSuccess && result.data) syncFrom(result.data)
    } catch {
      // 重新加载失败由查询错误态展示，保留当前草稿。
    }
  }

  async function saveDraft<T>(
    key: SectionKey,
    draft: DirtyDraft<T>,
    params: {
      filter?: (item: T) => boolean
      persist: (item: T) => Promise<void>
      successLabel: (count: number) => string
      validate?: (item: T) => string | undefined
    },
  ) {
    const dirty = draft.getDirty(params.filter)
    if (dirty.length === 0) {
      toast.info('无变更')
      return
    }
    if (params.validate) {
      for (const item of dirty) {
        const error = params.validate(item)
        if (error) {
          toast.warning(error)
          return
        }
      }
    }
    setSaving((prev) => ({ ...prev, [key]: true }))
    try {
      await Promise.all(dirty.map(params.persist))
    } catch (error) {
      toast.error(apiErrorMessage(error, '保存失败'))
      setSaving((prev) => ({ ...prev, [key]: false }))
      return
    }
    toast.success(params.successLabel(dirty.length))
    try {
      await reloadFromServer()
    } finally {
      setSaving((prev) => ({ ...prev, [key]: false }))
    }
  }

  const createRegionMutation = useMutation({
    mutationFn: (payload: RegionCreatePayload) =>
      adminResources.regionCoefficients.create({
        province: payload.province,
        city: payload.city,
        coefficient: payload.coefficient,
      }),
    onSuccess: async () => {
      toast.success('已新增区域系数')
      setRegionDialogOpen(false)
      await reloadFromServer()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '新增区域系数失败')),
  })

  const updateCoefficientRow = (key: string, value: number) =>
    coefficients.setDraft((rows) => rows.map((row) => (row.key === key ? { ...row, value } : row)))
  const updateBrandRow = (id: number, patch: Partial<Pick<Brand, 'k_brand' | 'is_active'>>) =>
    brands.setDraft((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  const updateConditionRow = (id: number, patch: Partial<Pick<ConditionRating, 'label' | 'base_coefficient'>>) =>
    conditionRatings.setDraft((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  const updateRegionRow = (id: number, coefficient: number) =>
    regionCoefficients.setDraft((rows) => rows.map((row) => (row.id === id ? { ...row, coefficient } : row)))

  if (query.isPending) {
    return (
      <div className='rounded-lg border'>
        <TableSkeleton rows={6} columns={3} />
      </div>
    )
  }
  if (query.isError) {
    return (
      <PageError
        title='算法参数加载失败'
        description={apiErrorMessage(query.error, '网络或服务端异常，可重试')}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    )
  }

  const globalRows = coefficients.draft.filter(isGlobal)
  const kcRows = coefficients.draft.filter(isKc)
  const coefficientsDirty = coefficients.isDirty()
  const kcDirty = coefficients.isDirty(isKc)

  return (
    <div className='space-y-4'>
      <p className='text-sm text-muted-foreground'>
        调整核心公式参数（残值 = 基准原价 × Kt_adj × Kc × Km，其中 Kt_adj = Kt^(Kh/Kb)）
      </p>
      <GlobalCoefficientSection
        rows={globalRows}
        dirty={coefficientsDirty}
        saving={saving.coefficients}
        onReset={() => coefficients.reset()}
        onSave={() =>
          void saveDraft('coefficients', coefficients, {
            filter: isGlobal,
            persist: (item) => updateCoefficient(item.key, item.value),
            successLabel: (count) => `已保存 ${count} 项全局系数`,
          })
        }
        onUpdate={updateCoefficientRow}
      />
      <BrandCoefficientSection
        rows={brands.draft}
        dirty={brands.isDirty()}
        saving={saving.brands}
        onReset={() => brands.reset()}
        onSave={() =>
          void saveDraft('brands', brands, {
            persist: (item) => updateBrandCoefficient(item.id, item.k_brand, item.is_active),
            successLabel: (count) => `已保存 ${count} 项品牌系数`,
          })
        }
        onUpdate={updateBrandRow}
      />
      <ConditionRatingSection
        rows={conditionRatings.draft}
        dirty={conditionRatings.isDirty()}
        saving={saving.conditionRatings}
        onReset={() => conditionRatings.reset()}
        onSave={() =>
          void saveDraft('conditionRatings', conditionRatings, {
            persist: (item) => updateConditionCoefficient(item.id, item.label, item.base_coefficient),
            successLabel: (count) => `已保存 ${count} 项车况系数`,
            validate: (item) => (!item.label || !item.label.trim() ? `评级 ${item.rating} 的中文标签不能为空` : undefined),
          })
        }
        onUpdate={updateConditionRow}
      />
      <KcModifierSection
        rows={kcRows}
        dirty={kcDirty}
        saving={saving.kcModifiers}
        onReset={() => coefficients.reset(isKc)}
        onSave={() =>
          void saveDraft('kcModifiers', coefficients, {
            filter: isKc,
            persist: (item) => updateCoefficient(item.key, item.value),
            successLabel: (count) => `已保存 ${count} 项车况修正项`,
          })
        }
        onUpdate={updateCoefficientRow}
      />
      <RegionCoefficientSection
        rows={regionCoefficients.draft}
        dirty={regionCoefficients.isDirty()}
        saving={saving.regionCoefficients}
        onReset={() => regionCoefficients.reset()}
        onSave={() =>
          void saveDraft('regionCoefficients', regionCoefficients, {
            persist: (item) => updateRegionCoefficient(item.id, item.coefficient),
            successLabel: (count) => `已保存 ${count} 项区域系数`,
          })
        }
        onUpdate={updateRegionRow}
        onCreate={() => setRegionDialogOpen(true)}
      />
      <RegionCreateDialog
        open={regionDialogOpen}
        submitting={createRegionMutation.isPending}
        onOpenChange={setRegionDialogOpen}
        onCreate={(payload) => createRegionMutation.mutate(payload)}
      />
    </div>
  )
}
