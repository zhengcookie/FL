import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { tutorApi } from '@/api/tutor'
import { tutorFileApi, type FileDTO } from '@/api/tutorfile'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export function FileAttachDialog({
  open,
  file,
  onOpenChange
}: {
  open: boolean
  file: FileDTO | null
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const [courseId, setCourseId] = useState<number | null>(null)
  const [chapterId, setChapterId] = useState<number | null>(null)

  useEffect(() => {
    if (open) {
      setCourseId(null)
      setChapterId(null)
    }
  }, [open, file])

  const coursesQuery = useQuery({
    queryKey: ['tutor-materials', 'tutor-courses'],
    queryFn: async () => (await tutorApi.getCourses({})).courses || [],
    enabled: open
  })
  const courses = coursesQuery.data ?? []
  const chaptersQuery = useQuery({
    queryKey: ['tutor-materials', 'tutor-course-chapters', courseId],
    queryFn: async () => (await tutorApi.getCourseChapters(courseId as number)).chapters || [],
    enabled: open && courseId !== null
  })
  const chapters = courseId !== null ? chaptersQuery.data ?? [] : []

  const mutation = useMutation({
    mutationFn: async () => {
      if (!file || chapterId === null) return
      await tutorFileApi.attachFile(file.file_id, chapterId)
    },
    onSuccess: () => {
      toast.success('挂接成功')
      void queryClient.invalidateQueries({ queryKey: ['tutor-materials', 'file-library'] })
      onOpenChange(false)
    },
    onError: (err) => toast.error(apiErrorMessage(err, '挂接失败'))
  })

  const canSubmit = Boolean(file) && chapterId !== null && !mutation.isPending

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!mutation.isPending) onOpenChange(next) }}>
      <DialogContent className='sm:max-w-[480px]'>
        <DialogHeader>
          <DialogTitle>挂接到章节</DialogTitle>
          <DialogDescription>一个文件同一时间只挂接一个章节。</DialogDescription>
        </DialogHeader>
        <div className='flex flex-col gap-4'>
          <div className='flex flex-col gap-2'>
            <Label htmlFor='tutor-file-attach-course'>课程</Label>
            <Select
              value={courseId !== null ? String(courseId) : ''}
              onValueChange={(value) => { setCourseId(value ? Number(value) : null); setChapterId(null) }}
              disabled={coursesQuery.isPending}
            >
              <SelectTrigger id='tutor-file-attach-course' className='w-full'>
                <SelectValue placeholder={coursesQuery.isPending ? '加载中…' : '选择课程'} />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {courses.map((course) => (
                    <SelectItem key={course.course_id} value={String(course.course_id)}>{course.name}</SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            {coursesQuery.isError && (
              <div className='flex items-center gap-2 text-xs text-destructive'>
                课程加载失败
                <Button variant='link' size='sm' className='h-auto p-0 text-xs' onClick={() => void coursesQuery.refetch()}>重试</Button>
              </div>
            )}
            {!coursesQuery.isPending && !coursesQuery.isError && courses.length === 0 && (
              <p className='text-xs text-muted-foreground'>暂无可选课程</p>
            )}
          </div>
          <div className='flex flex-col gap-2'>
            <Label htmlFor='tutor-file-attach-chapter'>章节</Label>
            <Select
              value={chapterId !== null ? String(chapterId) : ''}
              onValueChange={(value) => setChapterId(value ? Number(value) : null)}
              disabled={courseId === null || chaptersQuery.isPending}
            >
              <SelectTrigger id='tutor-file-attach-chapter' className='w-full'>
                <SelectValue placeholder={chaptersQuery.isPending ? '加载中…' : '选择章节'} />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {chapters.map((chapter) => (
                    <SelectItem key={chapter.chapter_id} value={String(chapter.chapter_id)}>{chapter.title}</SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            {courseId !== null && chaptersQuery.isError && (
              <div className='flex items-center gap-2 text-xs text-destructive'>
                章节加载失败
                <Button variant='link' size='sm' className='h-auto p-0 text-xs' onClick={() => void chaptersQuery.refetch()}>重试</Button>
              </div>
            )}
            {courseId !== null && !chaptersQuery.isPending && !chaptersQuery.isError && chapters.length === 0 && (
              <p className='text-xs text-muted-foreground'>该课程暂无章节</p>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant='outline' disabled={mutation.isPending} onClick={() => onOpenChange(false)}>取消</Button>
          <Button disabled={!canSubmit} onClick={() => mutation.mutate()}>{mutation.isPending ? '挂接中…' : '挂接'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}