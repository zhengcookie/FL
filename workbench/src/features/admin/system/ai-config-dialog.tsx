import { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2 } from 'lucide-react'
import type { AIConfig } from '@/api/admin'
import { PasswordInput } from '@/components/password-input'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { REASONING_OPTIONS } from './ai-settings-constants'

function buildSchema(isEdit: boolean) {
  return z
    .object({
      name: z.string().trim().min(1, '请输入名称'),
      api_key: z.string(),
      base_url: z.string().trim().min(1, '请输入 Base URL'),
      model: z.string().trim().min(1, '请输入模型名'),
      reasoning_effort: z.enum(['default', 'none', 'low', 'medium', 'high', 'max']),
      temperature: z.string().refine((value) => {
        if (value.trim() === '') return true
        const parsed = Number(value)
        return Number.isFinite(parsed) && parsed >= 0 && parsed <= 2
      }, '温度范围为 0–2'),
      description: z.string(),
      is_active: z.boolean(),
    })
    .superRefine((values, ctx) => {
      if (!isEdit && !values.api_key.trim()) {
        ctx.addIssue({ code: 'custom', path: ['api_key'], message: '请输入 API Key' })
      }
    })
}

export type AiConfigFormValues = z.infer<ReturnType<typeof buildSchema>>

function defaultValues(config: AIConfig | null): AiConfigFormValues {
  if (!config) {
    return {
      name: '',
      api_key: '',
      base_url: '',
      model: '',
      reasoning_effort: 'default',
      temperature: '',
      description: '',
      is_active: true,
    }
  }
  return {
    name: config.name,
    api_key: '',
    base_url: config.base_url,
    model: config.model,
    reasoning_effort: config.reasoning_effort ?? 'default',
    temperature: config.temperature == null ? '' : String(config.temperature),
    description: config.description || '',
    is_active: config.is_active,
  }
}

export function AiConfigDialog({
  config,
  saving,
  onOpenChange,
  onSubmit,
}: {
  config: AIConfig | null
  saving: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (values: AiConfigFormValues) => void
}) {
  const isEdit = config !== null
  const schema = useMemo(() => buildSchema(isEdit), [isEdit])
  const form = useForm<AiConfigFormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues(config),
  })

  return (
    <Dialog open onOpenChange={(open) => { if (!saving) onOpenChange(open) }}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-[600px]'>
        <DialogHeader>
          <DialogTitle>{isEdit ? '编辑 AI 配置' : '新建 AI 配置'}</DialogTitle>
          <DialogDescription>
            {isEdit ? 'API Key 留空表示不修改。' : '填写服务商接入信息，保存后可绑定到具体功能。'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className='space-y-4' autoComplete='off' noValidate>
            <FormField
              control={form.control}
              name='name'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>名称</FormLabel>
                  <FormControl>
                    <Input placeholder='如 DeepSeek 主配置、OpenAI 备用' autoComplete='off' {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='api_key'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>API Key</FormLabel>
                  <FormControl>
                    <PasswordInput
                      placeholder={isEdit ? '留空表示不修改' : '请输入完整 API Key'}
                      autoComplete='new-password'
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='base_url'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Base URL</FormLabel>
                  <FormControl>
                    <Input placeholder='https://api.deepseek.com' autoComplete='off' {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='model'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>模型</FormLabel>
                  <FormControl>
                    <Input placeholder='deepseek-v4-flash' autoComplete='off' {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='reasoning_effort'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>思考强度</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className='w-full'>
                        <SelectValue placeholder='请选择思考强度' />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectGroup>
                        {REASONING_OPTIONS.map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <FormDescription>应用于使用此配置的功能，支持的档位取决于模型服务商。</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='temperature'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>温度</FormLabel>
                  <FormControl>
                    <Input
                      type='text'
                      inputMode='decimal'
                      placeholder='留空 = 服务商默认'
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>留空 = 服务商默认（清空即回到默认）。仅对对话流生效；思考开启时该值不生效。</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='description'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>描述</FormLabel>
                  <FormControl>
                    <Input placeholder='可选备注' autoComplete='off' {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {isEdit && (
              <FormField
                control={form.control}
                name='is_active'
                render={({ field }) => (
                  <FormItem className='flex flex-row items-center justify-between gap-3 rounded-md border p-3'>
                    <FormLabel>启用状态</FormLabel>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => onOpenChange(false)} disabled={saving}>
                取消
              </Button>
              <Button type='submit' disabled={saving}>
                {saving && <Loader2 className='animate-spin' data-icon='inline-start' />}
                保存
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
