import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { tutorFileApi, type FileDTO } from '@/api/tutorfile'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function FileRenameDialog({
  open,
  file,
  onOpenChange
}: {
  open: boolean
  file: FileDTO | null
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const [value, setValue] = useState(file?.file_name ?? '')
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setValue(file?.file_name ?? '')
      setError('')
    }
  }, [open, file])

  const mutation = useMutation({
    mutationFn: async (name: string) => {
      if (!file) return
      await tutorFileApi.renameFile(file.file_id, name)
    },
    onSuccess: () => {
      toast.success('改名成功')
      void queryClient.invalidateQueries({ queryKey: ['tutor-materials', 'file-library'] })
      onOpenChange(false)
    },
    onError: (err) => toast.error(apiErrorMessage(err, '改名失败'))
  })

  function submit() {
    const name = value.trim()
    if (!name) {
      setError('文件名不能为空')
      return
    }
    setError('')
    mutation.mutate(name)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!mutation.isPending) onOpenChange(next) }}>
      <DialogContent className='sm:max-w-[460px]'>
        <DialogHeader>
          <DialogTitle>改名</DialogTitle>
          <DialogDescription>输入新的文件名：</DialogDescription>
        </DialogHeader>
        <div className='flex flex-col gap-2'>
          <Label htmlFor='tutor-file-rename'>文件名</Label>
          <Input
            id='tutor-file-rename'
            value={value}
            onChange={(event) => { setValue(event.target.value); if (error) setError('') }}
            onKeyDown={(event) => { if (event.key === 'Enter') submit() }}
            aria-invalid={Boolean(error)}
            autoComplete='off'
          />
          {error && <p className='text-sm text-destructive'>{error}</p>}
        </div>
        <DialogFooter>
          <Button variant='outline' disabled={mutation.isPending} onClick={() => onOpenChange(false)}>取消</Button>
          <Button disabled={mutation.isPending} onClick={submit}>{mutation.isPending ? '保存中…' : '保存'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}