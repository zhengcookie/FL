import { useCallback, useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MoreHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi, type AdminCourseItem } from '@/api/admin'
import { credentialApi } from '@/api/credential'
import { apiErrorMessage } from '@/api/client'
import { trainingApi, type AdminTrainingCategoryDTO, type TrainingCategoryFilter } from '@/api/training'
import { useListState } from '@/hooks/use-list-state'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { Page, PageHeader } from '@/components/page'
import { PaginationBar } from '@/components/pagination-bar'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PublicEligibility } from './shared'
import { CatalogTree } from './catalog-tree'
import { CategoryDialog, CertificatesDialog } from './course-dialogs'
import { CourseCatalogSidebar } from './course-catalog-sidebar'
import { CourseCatalogFilters } from './course-catalog-filters'
import { CourseDrawer, type CourseDrawerDefaults } from './course-drawer'

export function CourseCatalogPage() {
  const queryClient = useQueryClient()
  const { page, pageSize, get, setParams, setPage, setPageSize } = useListState({ defaultPageSize: 10 })
  const [tab, setTab] = useState<'list' | 'tree'>('list')
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<AdminTrainingCategoryDTO | null>(null)
  const [certificateDialogOpen, setCertificateDialogOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerCourse, setDrawerCourse] = useState<AdminCourseItem | null>(null)
  const [drawerDefaults, setDrawerDefaults] = useState<CourseDrawerDefaults>({})
  const [courseOptionsKeyword, setCourseOptionsKeyword] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<AdminCourseItem | null>(null)
  const [toggleOffTarget, setToggleOffTarget] = useState<AdminCourseItem | null>(null)

  const categoryParam = get('category_id', 'all') || 'all'
  const statusParam = get('status', 'all') || 'all'
  const filterParam = get('filter', 'all') || 'all'
  const keywordParam = get('keyword')
  const [keywordInput, setKeywordInput] = useState(keywordParam)
  const [syncedKeyword, setSyncedKeyword] = useState(keywordParam)
  if (syncedKeyword !== keywordParam) {
    setSyncedKeyword(keywordParam)
    setKeywordInput(keywordParam)
  }

  const categoryFilter: TrainingCategoryFilter =
    categoryParam === 'all' || categoryParam === 'legacy'
      ? categoryParam
      : Number.isFinite(Number(categoryParam))
        ? Number(categoryParam)
        : 'all'
  const canSort = typeof categoryFilter === 'number'

  useEffect(() => {
    const timer = setTimeout(() => {
      if (keywordInput.trim() !== keywordParam) {
        setParams({ keyword: keywordInput.trim() || null })
      }
    }, 350)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keywordInput, keywordParam])

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'training-categories'],
    queryFn: () => trainingApi.getAdminCategories(),
  })
  const categories = useMemo(() => categoriesQuery.data?.categories ?? [], [categoriesQuery.data])

  const credentialsQuery = useQuery({
    queryKey: ['admin', 'credentials'],
    queryFn: () => credentialApi.listAdminCredentials(),
  })
  const credentials = credentialsQuery.data?.credentials ?? []

  const certificatesQuery = useQuery({
    queryKey: ['admin', 'certificate-templates'],
    queryFn: () => trainingApi.getCertificateTemplates(),
  })
  const certificateTemplates = certificatesQuery.data?.certificate_templates ?? []

  const treeQuery = useQuery({
    queryKey: ['admin', 'catalog-tree'],
    queryFn: () => trainingApi.getAdminCatalogTree(),
  })
  const treeData = treeQuery.data
  const directions = useMemo(
    () =>
      (treeData?.specialties ?? []).map((specialty) => ({
        id: specialty.specialty_id,
        name: specialty.name,
        status: specialty.status,
      })),
    [treeData]
  )
  const levels = useMemo(() => {
    const map = new Map<number, { id: number; name: string; status: number }>()
    for (const specialty of treeData?.specialties ?? []) {
      for (const level of specialty.levels ?? []) {
        if (!map.has(level.level_id)) {
          map.set(level.level_id, { id: level.level_id, name: level.name, status: level.status })
        }
      }
    }
    return Array.from(map.values())
  }, [treeData])

  const courseOptionsQuery = useQuery({
    queryKey: ['admin', 'course-options', courseOptionsKeyword],
    queryFn: () =>
      adminApi.getCourses({
        page: 1,
        page_size: 50,
        keyword: courseOptionsKeyword || undefined,
        filter: 'all',
      }),
    placeholderData: (previous) => previous,
  })

  const categoryNameOf = useCallback(
    (id?: number | null) => categories.find((category) => category.id === id)?.name ?? '',
    [categories]
  )
  const courseOptions = useMemo(
    () =>
      (courseOptionsQuery.data?.items ?? []).flatMap((course) => {
        const id = course.public_state?.category?.id ?? course.category_id
        if (id == null) return []
        const name = course.public_state?.category?.name ?? categoryNameOf(id)
        return [{ course_id: course.course_id, name: `${name} · ${course.name}` }]
      }),
    [courseOptionsQuery.data, categoryNameOf]
  )
  const handleSearchCourses = useCallback((keyword: string) => setCourseOptionsKeyword(keyword), [])

  const coursesQuery = useQuery({
    queryKey: ['admin', 'courses', page, pageSize, categoryFilter, keywordParam, statusParam, filterParam],
    queryFn: () =>
      adminApi.getCourses({
        page,
        page_size: pageSize,
        category_id: categoryFilter,
        keyword: keywordParam || undefined,
        status: statusParam === '1' || statusParam === '0' ? Number(statusParam) : undefined,
        filter: filterParam === 'hot' || filterParam === 'featured' ? filterParam : 'all',
      }),
    placeholderData: (previous) => previous,
  })

  const facets = coursesQuery.data?.facets
  const totalCourses = facets?.total ?? 0
  const legacyCategoryCount = facets?.legacy ?? 0
  const categoryCounts = useMemo(
    () => new Map((facets?.categories ?? []).map((item) => [item.category_id, item.total])),
    [facets]
  )
  const courses = coursesQuery.data?.items ?? []
  const total = coursesQuery.data?.total ?? 0

  function refreshCatalog() {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] })
    void queryClient.invalidateQueries({ queryKey: ['admin', 'training-categories'] })
    void queryClient.invalidateQueries({ queryKey: ['admin', 'credentials'] })
    void queryClient.invalidateQueries({ queryKey: ['admin', 'course-options'] })
    void queryClient.invalidateQueries({ queryKey: ['admin', 'catalog-tree'] })
  }

  const toggleStatusMutation = useMutation({
    mutationFn: async (variables: { row: AdminCourseItem; status: number }) => {
      await adminApi.updateCourse(variables.row.course_id, { status: variables.status })
      return variables
    },
    onSuccess: ({ status }) => {
      toast.success(status === 1 ? '已发布' : '已下架')
      setToggleOffTarget(null)
      refreshCatalog()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '切换状态失败')),
  })

  const moveCourseMutation = useMutation({
    mutationFn: async (variables: { row: AdminCourseItem; delta: -1 | 1 }) => {
      const neighbors = await adminApi.getCourseSortNeighbors(variables.row.course_id)
      const targetId = variables.delta === -1 ? neighbors.previous_id : neighbors.next_id
      if (targetId == null) return false
      await adminApi.swapCourse(variables.row.course_id, targetId)
      return true
    },
    onSuccess: (moved) => {
      if (!moved) return
      toast.success('排序已更新')
      refreshCatalog()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '排序失败')),
  })

  const deleteMutation = useMutation({
    mutationFn: (courseId: number) => adminApi.deleteCourse(courseId),
    onSuccess: () => {
      toast.success('已删除')
      setDeleteTarget(null)
      refreshCatalog()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '删除失败')),
  })

  const handleVisibilityChanged = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] })
  }, [queryClient])

  function openDrawer(course?: AdminCourseItem | null, defaults?: CourseDrawerDefaults) {
    setDrawerCourse(course ?? null)
    setDrawerDefaults(
      defaults ?? {
        categoryId: typeof categoryFilter === 'number' ? categoryFilter : null,
      }
    )
    setDrawerOpen(true)
  }

  function openCategoryDialog(category?: AdminTrainingCategoryDTO) {
    setEditingCategory(category ?? null)
    setCategoryDialogOpen(true)
  }

  function moveCourse(row: AdminCourseItem, delta: -1 | 1) {
    if (row.public_state?.category?.id == null || moveCourseMutation.isPending) return
    moveCourseMutation.mutate({ row, delta })
  }

  function handleAction(cmd: string, row: AdminCourseItem) {
    switch (cmd) {
      case 'edit':
        openDrawer(row)
        break
      case 'toggle':
        if (row.status === 1) setToggleOffTarget(row)
        else toggleStatusMutation.mutate({ row, status: 1 })
        break
      case 'moveUp':
        moveCourse(row, -1)
        break
      case 'moveDown':
        moveCourse(row, 1)
        break
      case 'delete':
        setDeleteTarget(row)
        break
    }
  }

  const columns: DataTableColumn<AdminCourseItem>[] = [
    {
      id: 'name',
      header: '课程名称',
      cell: (row) => (
        <button
          type='button'
          className='text-start font-medium text-primary underline-offset-2 hover:underline'
          onClick={() => openDrawer(row)}
        >
          {row.name}
        </button>
      ),
    },
    {
      id: 'category',
      header: '分类',
      cell: (row) => {
        const category = row.public_state?.category
        if (!category) return <StatusBadge label='未分类' tone='danger' />
        return (
          <StatusBadge
            label={`${category.name}${category.status === 0 ? '（停用）' : ''}`}
            tone={category.status === 0 ? 'warning' : 'neutral'}
          />
        )
      },
    },
    {
      id: 'recommend',
      header: '推荐',
      cell: (row) =>
        row.is_hot || row.is_featured ? (
          <div className='flex flex-wrap gap-1'>
            {row.is_hot && <StatusBadge label='热门' tone='warning' />}
            {row.is_featured && <StatusBadge label='精品' tone='info' />}
          </div>
        ) : (
          <span className='text-muted-foreground'>—</span>
        ),
    },
    {
      id: 'status',
      header: '发布状态',
      cell: (row) => (
        <StatusBadge
          label={row.status === 1 ? '已发布' : '未发布'}
          tone={row.status === 1 ? 'success' : 'info'}
        />
      ),
    },
    {
      id: 'eligibility',
      header: '公开资格',
      cell: (row) => <PublicEligibility eligibility={row.public_state?.eligibility} showReasons={false} />,
    },
    {
      id: 'actions',
      header: '操作',
      className: 'w-16 text-center',
      cell: (row) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='ghost' size='icon' className='size-8' aria-label='课程操作'>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            <DropdownMenuItem onSelect={() => handleAction('edit', row)}>编辑</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => handleAction('toggle', row)}>
              {row.status === 1 ? '下架' : '上架'}
            </DropdownMenuItem>
            {canSort && (
              <>
                <DropdownMenuItem onSelect={() => handleAction('moveUp', row)}>上移</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => handleAction('moveDown', row)}>下移</DropdownMenuItem>
              </>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant='destructive' onSelect={() => handleAction('delete', row)}>
              删除
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  const pagination = !coursesQuery.isError && total > 0 && (
    <PaginationBar
      page={page}
      pageSize={pageSize}
      total={total}
      onPageChange={setPage}
      onPageSizeChange={setPageSize}
    />
  )

  return (
    <Page>
      <PageHeader
        title='课程管理'
      />
      <Tabs value={tab} onValueChange={(value) => setTab(value as 'list' | 'tree')}>
        <TabsList>
          <TabsTrigger value='list'>课程列表</TabsTrigger>
          <TabsTrigger value='tree'>课程目录树</TabsTrigger>
        </TabsList>
        <TabsContent value='list'>
          <div className='flex flex-col gap-5 lg:flex-row lg:items-start'>
            <CourseCatalogSidebar
              categories={categories}
              categoryParam={categoryParam}
              totalCourses={totalCourses}
              legacyCategoryCount={legacyCategoryCount}
              categoryCounts={categoryCounts}
              categoriesError={categoriesQuery.isError}
              onSelectCategory={(value) => setParams({ category_id: value === 'all' ? null : value })}
              onEditCategory={openCategoryDialog}
              onOpenCertificates={() => setCertificateDialogOpen(true)}
            />

            <main className='min-w-0 flex-1 space-y-4'>
              <CourseCatalogFilters
                statusParam={statusParam}
                filterParam={filterParam}
                keywordInput={keywordInput}
                onKeywordChange={setKeywordInput}
                onStatusChange={(value) => setParams({ status: value === 'all' ? null : value })}
                onFilterChange={(value) => setParams({ filter: value === 'all' ? null : value })}
                onCreate={() => openDrawer()}
              />

              <DataTable
                rows={courses}
                columns={columns}
                getRowKey={(row) => row.course_id}
                loading={coursesQuery.isPending}
                error={coursesQuery.error}
                retrying={coursesQuery.isFetching}
                onRetry={() => void coursesQuery.refetch()}
                errorTitle='课程加载失败'
                errorDescription='网络或服务端异常，可重试'
                emptyTitle='暂无课程'
                footer={pagination}
              />
            </main>
          </div>
        </TabsContent>
        <TabsContent value='tree'>
          <CatalogTree
            onEditCourse={(course) => openDrawer(course)}
            onCreateCourse={(specialtyId, levelId) =>
              openDrawer(null, {
                specialtyId,
                levelId,
                categoryId: typeof categoryFilter === 'number' ? categoryFilter : null,
              })
            }
          />
        </TabsContent>
      </Tabs>

      <CategoryDialog
        open={categoryDialogOpen}
        onOpenChange={setCategoryDialogOpen}
        category={editingCategory}
        credentials={credentials}
        onSaved={() => {
          void queryClient.invalidateQueries({ queryKey: ['admin', 'training-categories'] })
          void queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] })
        }}
      />

      <CertificatesDialog
        open={certificateDialogOpen}
        onOpenChange={setCertificateDialogOpen}
        templates={certificateTemplates}
        loading={certificatesQuery.isPending}
        error={certificatesQuery.error}
        retrying={certificatesQuery.isFetching}
        onRetry={() => void certificatesQuery.refetch()}
        onChanged={() => {
          void queryClient.invalidateQueries({ queryKey: ['admin', 'certificate-templates'] })
        }}
      />

      <CourseDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        course={drawerCourse}
        defaults={drawerDefaults}
        categories={categories}
        certificateTemplates={certificateTemplates}
        directions={directions}
        levels={levels}
        courseOptions={courseOptions}
        onSearchCourses={handleSearchCourses}
        onSaved={refreshCatalog}
        onVisibilityChanged={handleVisibilityChanged}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(next) => { if (!next && !deleteMutation.isPending) setDeleteTarget(null) }}
        title='删除课程'
        desc='确定删除该课程？该课程下的章节也会一并删除。'
        confirmText='删除'
        destructive
        isLoading={deleteMutation.isPending}
        handleConfirm={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget.course_id) }}
      />

      <ConfirmDialog
        open={toggleOffTarget !== null}
        onOpenChange={(next) => { if (!next && !toggleStatusMutation.isPending) setToggleOffTarget(null) }}
        title='下架课程'
        desc={`确定下架课程「${toggleOffTarget?.name ?? ''}」？下架后学员端不再展示。`}
        confirmText='下架'
        destructive
        isLoading={toggleStatusMutation.isPending}
        handleConfirm={() => { if (toggleOffTarget) toggleStatusMutation.mutate({ row: toggleOffTarget, status: 0 }) }}
      />
    </Page>
  )
}
