import { useEffect, useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export type RegionCreatePayload = {
  province: string
  city: string
  coefficient: number
}

export function RegionCreateDialog({
  open,
  submitting,
  onOpenChange,
  onCreate,
}: {
  open: boolean
  submitting: boolean
  onOpenChange: (open: boolean) => void
  onCreate: (payload: RegionCreatePayload) => void
}) {
  const [province, setProvince] = useState('')
  const [city, setCity] = useState('')
  const [coefficient, setCoefficient] = useState('1')

  useEffect(() => {
    if (open) {
      setProvince('')
      setCity('')
      setCoefficient('1')
    }
  }, [open])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextProvince = province.trim()
    const nextCity = city.trim()
    if (!nextProvince) {
      toast.warning('请填写省份')
      return
    }
    if (!nextCity) {
      toast.warning('请填写城市')
      return
    }
    const nextCoefficient = coefficient.trim() === '' ? Number.NaN : Number(coefficient)
    if (!Number.isFinite(nextCoefficient)) {
      toast.warning('请输入有效的区域系数')
      return
    }
    onCreate({ province: nextProvince, city: nextCity, coefficient: nextCoefficient })
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!submitting) onOpenChange(next) }}>
      <DialogContent className='sm:max-w-[480px]'>
        <DialogHeader>
          <DialogTitle>新增区域系数</DialogTitle>
          <DialogDescription>按省市维护残值评估的市场系数。</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className='space-y-4' noValidate>
          <div className='grid gap-1.5'>
            <Label htmlFor='region-province'>
              省份 <span className='text-destructive'>*</span>
            </Label>
            <Input
              id='region-province'
              value={province}
              onChange={(event) => setProvince(event.target.value)}
              placeholder='如：江苏'
            />
          </div>
          <div className='grid gap-1.5'>
            <Label htmlFor='region-city'>
              城市 <span className='text-destructive'>*</span>
            </Label>
            <Input
              id='region-city'
              value={city}
              onChange={(event) => setCity(event.target.value)}
              placeholder='如：苏州'
            />
          </div>
          <div className='grid gap-1.5'>
            <Label htmlFor='region-coefficient'>区域系数</Label>
            <Input
              id='region-coefficient'
              type='text'
              inputMode='decimal'
              value={coefficient}
              onChange={(event) => setCoefficient(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type='button' variant='outline' onClick={() => onOpenChange(false)} disabled={submitting}>
              取消
            </Button>
            <Button type='submit' disabled={submitting}>
              {submitting && <Loader2 className='animate-spin' data-icon='inline-start' />}
              创建
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
