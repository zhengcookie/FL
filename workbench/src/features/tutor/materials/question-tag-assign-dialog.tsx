import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { trainingApi } from '@/api/training'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { TagMultiSelect, type TagOption } from './tag-multi-select'

export function QuestionTagAssignDialog({
  open,
  questionIds,
  tagOptions,
  onOpenChange,
  onAssigned
}: {
  open: boolean
  questionIds: number[]
  tagOptions: TagOption[]
  onOpenChange: (open: boolean) => void
  onAssigned?: () => void
}) {
  const queryClient = useQueryClient()
  const [tagIds, setTagIds] = useState<number[]>([])

  useEffect(() => {
    if (open) setTagIds([])
  }, [open, questionIds])

  const mutation = useMutation({
    mutationFn: async (ids: number[]) => {
      for (const questionId of questionIds) {
        await trainingApi.setQuestionTags(questionId, ids)
      }
    },
    onSuccess: () => {
      toast.success('打标完成')
      void queryClient.invalidateQueries({ queryKey: ['tutor-materials', 'question-tags'] })
      void queryClient.invalidateQueries({ queryKey: ['tutor-materials', 'question-tags-questions'] })
      onAssigned?.()
      onOpenChange(false)
    },
    onError: (error) => toast.error(apiErrorMessage(error, '打标失败'))
  })

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!mutation.isPending) onOpenChange(next) }}>
      <DialogContent className='sm:max-w-[460px]'>
        <DialogHeader>
          <DialogTitle>题目打标（{questionIds.length} 题）</DialogTitle>
          <DialogDescription>为选中的题目全量设置考点标签。</DialogDescription>
        </DialogHeader>
        <div className='flex flex-col gap-2'>
          <Label>选择标签</Label>
          <TagMultiSelect
            options={tagOptions}
            value={tagIds}
            onChange={setTagIds}
            placeholder='选择要关联的标签'
          />
        </div>
        <DialogFooter>
          <Button variant='outline' disabled={mutation.isPending} onClick={() => onOpenChange(false)}>取消</Button>
          <Button disabled={mutation.isPending} onClick={() => mutation.mutate(tagIds)}>
            {mutation.isPending ? '保存中…' : '保存'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}