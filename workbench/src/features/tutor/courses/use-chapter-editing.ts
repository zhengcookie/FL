import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { tutorApi, type ChapterFileDTO, type TutorChapterDetail } from '@/api/tutor'
import { tutorKeys } from './query-keys'

export type ChapterClaimState = 'unknown' | 'claimed' | 'unclaimed'

export interface ChapterReviewSnapshot {
  content: string
  files: ChapterFileDTO[]
}

function cloneFiles(files: ChapterFileDTO[]): ChapterFileDTO[] {
  return files.map((file) => ({ ...file }))
}

function cloneReviewSnapshot(detail: TutorChapterDetail): ChapterReviewSnapshot | null {
  return detail.review_snapshot
    ? { content: detail.review_snapshot.content, files: cloneFiles(detail.review_snapshot.files) }
    : null
}

export function fileKey(file: ChapterFileDTO): string {
  return `${file.source || 'chapter_file'}:${file.file_id}`
}

export function useChapterEditing(chapterId: number, courseId: number) {
  const queryClient = useQueryClient()

  const detailQuery = useQuery({
    queryKey: tutorKeys.chapter(chapterId),
    queryFn: () => tutorApi.getChapterDetail(chapterId),
    enabled: chapterId > 0,
  })
  const detail = detailQuery.data ?? null

  const claimQuery = useQuery({
    queryKey: tutorKeys.claimants(courseId),
    queryFn: () => tutorApi.getCourseClaimants(courseId),
    enabled: courseId > 0,
  })

  const [editContent, setEditContent] = useState('')
  const [savedContent, setSavedContent] = useState('')
  const [chapterFiles, setChapterFiles] = useState<ChapterFileDTO[]>([])
  const [reviewSnapshot, setReviewSnapshot] = useState<ChapterReviewSnapshot | null>(null)
  const [activeTab, setActiveTabState] = useState('content')
  const [selectedFileKey, setSelectedFileKey] = useState<string | null>(null)
  const [claiming, setClaiming] = useState(false)
  const [savingContent, setSavingContent] = useState(false)
  const [submittingReview, setSubmittingReview] = useState(false)

  const editContentRef = useRef('')
  const savedContentRef = useRef('')
  editContentRef.current = editContent
  savedContentRef.current = savedContent
  const loadedChapterRef = useRef<number | null>(null)

  useEffect(() => {
    loadedChapterRef.current = null
    setActiveTabState('content')
    setSelectedFileKey(null)
  }, [chapterId])

  useEffect(() => {
    if (!detail) return
    if (loadedChapterRef.current === detail.chapter_id) return
    loadedChapterRef.current = detail.chapter_id
    const content = detail.content || ''
    setEditContent(content)
    setSavedContent(content)
    setChapterFiles(cloneFiles(detail.files || []))
    setReviewSnapshot(cloneReviewSnapshot(detail))
    setActiveTabState('content')
    setSelectedFileKey(null)
  }, [detail])

  const claimState: ChapterClaimState = claimQuery.isError
    ? 'unknown'
    : claimQuery.data
      ? claimQuery.data.claimed_by_me
        ? 'claimed'
        : 'unclaimed'
      : 'unknown'
  const canWrite = claimState === 'claimed'
  const contentChanged = editContent !== savedContent

  const selectedFile = useMemo(() => {
    if (selectedFileKey == null) return null
    return chapterFiles.find((file) => fileKey(file) === selectedFileKey) ?? null
  }, [chapterFiles, selectedFileKey])

  const selectFile = useCallback((file: ChapterFileDTO) => {
    const key = fileKey(file)
    setSelectedFileKey((current) => (current === key ? null : key))
  }, [])

  const changeTab = useCallback((tab: string) => {
    setActiveTabState(tab)
    setSelectedFileKey(null)
  }, [])

  const refreshFiles = useCallback(async () => {
    if (!chapterId) return
    try {
      const fresh = await queryClient.fetchQuery({
        queryKey: tutorKeys.chapter(chapterId),
        queryFn: () => tutorApi.getChapterDetail(chapterId),
        staleTime: 0,
      })
      if (loadedChapterRef.current !== fresh.chapter_id) return
      setChapterFiles(cloneFiles(fresh.files || []))
      setReviewSnapshot(cloneReviewSnapshot(fresh))
      if (editContentRef.current === savedContentRef.current) {
        setEditContent(fresh.content || '')
      }
      const freshKeys = new Set(cloneFiles(fresh.files || []).map((file) => fileKey(file)))
      setSelectedFileKey((current) => (current && !freshKeys.has(current) ? null : current))
      void queryClient.invalidateQueries({ queryKey: tutorKeys.chapter(chapterId) })
    } catch (error) {
      toast.error(apiErrorMessage(error, '刷新章节文件失败，已保留当前工作副本'))
    }
  }, [chapterId, queryClient])

  const claimCourse = useCallback(async () => {
    if (!courseId || claiming) return
    setClaiming(true)
    try {
      await tutorApi.claimCourse(courseId)
      toast.success('已认领，可以开始编辑章节')
    } catch (error) {
      toast.error(apiErrorMessage(error, '认领课程失败'))
    } finally {
      setClaiming(false)
      void queryClient.invalidateQueries({ queryKey: tutorKeys.claimants(courseId) })
      void queryClient.invalidateQueries({ queryKey: tutorKeys.coursesAll })
      void queryClient.invalidateQueries({ queryKey: tutorKeys.dashboard() })
    }
  }, [claiming, courseId, queryClient])

  const saveContent = useCallback(async () => {
    if (!detail || !canWrite || !contentChanged || savingContent) return
    const submitted = editContentRef.current
    setSavingContent(true)
    try {
      const updated = await tutorApi.updateChapter(detail.chapter_id, { content: submitted })
      setSavedContent(submitted)
      queryClient.setQueryData<TutorChapterDetail>(tutorKeys.chapter(detail.chapter_id), (previous) =>
        previous
          ? {
              ...previous,
              content: submitted,
              review_status: updated.review_status ?? previous.review_status,
              reject_reason: updated.reject_reason ?? previous.reject_reason,
            }
          : previous
      )
      if ((updated.review_status ?? detail.review_status) !== 'pending') setReviewSnapshot(null)
      toast.success('正文保存成功')
      void queryClient.invalidateQueries({ queryKey: tutorKeys.chapter(detail.chapter_id) })
      void queryClient.invalidateQueries({ queryKey: tutorKeys.courseChapters(detail.course_id) })
    } catch (error) {
      toast.error(apiErrorMessage(error, '正文保存失败'))
    } finally {
      setSavingContent(false)
    }
  }, [detail, canWrite, contentChanged, savingContent, queryClient])

  const submitReview = useCallback(async () => {
    if (!detail || !canWrite || submittingReview || detail.review_status === 'pending') return
    if (editContentRef.current !== savedContentRef.current) {
      toast.warning('请先保存正文后再提交审核')
      return
    }
    setSubmittingReview(true)
    try {
      const updated = await tutorApi.submitChapterReview(detail.chapter_id)
      const setDetailPatch = (patch: Partial<TutorChapterDetail>) => {
        queryClient.setQueryData<TutorChapterDetail>(tutorKeys.chapter(detail.chapter_id), (previous) =>
          previous ? { ...previous, ...patch } : previous
        )
      }
      setDetailPatch({
        review_status: updated.review_status ?? 'pending',
        reject_reason: updated.reject_reason ?? '',
      })
      setReviewSnapshot(null)
      try {
        const refreshed = await tutorApi.getChapterDetail(detail.chapter_id)
        if (loadedChapterRef.current === detail.chapter_id) {
          queryClient.setQueryData(tutorKeys.chapter(detail.chapter_id), refreshed)
          setDetailPatch({
            review_status: refreshed.review_status ?? 'pending',
            reject_reason: refreshed.reject_reason ?? '',
          })
          setReviewSnapshot(cloneReviewSnapshot(refreshed))
        }
      } catch {
        if (loadedChapterRef.current === detail.chapter_id) {
          setDetailPatch({ review_status: 'pending' })
          setReviewSnapshot(null)
          toast.warning('已提交审核，但在审快照刷新失败，请刷新页面重试')
        }
      }
      toast.success('已提交审核')
      void queryClient.invalidateQueries({ queryKey: tutorKeys.courseChapters(detail.course_id) })
    } catch (error) {
      toast.error(apiErrorMessage(error, '提交审核失败'))
    } finally {
      setSubmittingReview(false)
    }
  }, [detail, canWrite, submittingReview, queryClient])

  return {
    detail,
    detailLoading: detailQuery.isPending,
    detailFetching: detailQuery.isFetching,
    detailError: detailQuery.error,
    detailRefetch: detailQuery.refetch,
    claimState,
    claiming,
    claimCourse,
    editContent,
    setEditContent,
    chapterFiles,
    reviewSnapshot,
    activeTab,
    changeTab,
    selectedFileKey,
    selectedFile,
    selectFile,
    canWrite,
    contentChanged,
    savingContent,
    submittingReview,
    refreshFiles,
    saveContent,
    submitReview,
  }
}
