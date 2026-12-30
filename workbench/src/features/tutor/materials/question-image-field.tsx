import { useRef, useState } from 'react'
import { Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { questionBankApi } from '@/api/questionBank'
import { resolveFileUrl } from '@/utils/fileUrl'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/bmp']

export function QuestionImageField({
  value,
  onChange
}: {
  value: string
  onChange: (url: string) => void
}) {
  const [uploading, setUploading] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)

  async function handleFile(file: File | undefined) {
    if (!file) return
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      toast.error('不支持的图片格式，请上传 PNG/JPG/GIF/WebP/BMP 格式')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('图片大小不能超过5MB')
      return
    }
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('image', file)
      const result = await questionBankApi.uploadImage(formData)
      onChange(result.url)
      toast.success('图片上传成功')
    } catch (error) {
      toast.error(apiErrorMessage(error, '图片上传失败'))
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className='flex flex-col gap-2'>
      <Label>图片</Label>
      <input
        ref={inputRef}
        type='file'
        accept='.png,.jpg,.jpeg,.gif,.webp,.bmp'
        className='hidden'
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          void handleFile(file)
        }}
      />
      <button
        type='button'
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        className='flex h-40 w-[300px] max-w-full cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-dashed bg-muted/30 transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-60'
      >
        {value ? (
          <img src={resolveFileUrl(value)} alt='题目图片' className='block max-h-[200px] w-[300px] object-contain' />
        ) : (
          <span className='flex flex-col items-center gap-2 text-sm text-muted-foreground'>
            <Upload className='size-7' />
            {uploading ? '上传中…' : '点击上传图片'}
          </span>
        )}
      </button>
      {value && (
        <div>
          <Button type='button' variant='destructive' size='sm' onClick={() => onChange('')}>
            <Trash2 data-icon='inline-start' /> 删除图片
          </Button>
        </div>
      )}
      <p className='text-xs text-muted-foreground'>支持格式：PNG、JPG、JPEG、GIF、WebP、BMP，最大5MB</p>
      <div className='flex items-center gap-2 text-xs text-muted-foreground'>
        <span className='h-px flex-1 bg-border' />
        <span>或手动输入URL</span>
        <span className='h-px flex-1 bg-border' />
      </div>
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder='输入图片URL地址'
      />
    </div>
  )
}