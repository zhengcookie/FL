import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { Wrench } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { expectedRoleOf, sanitizeRedirect, type Workspace } from '@/lib/workspace'
import { useAuthStore } from '@/stores/auth-store'
import { useWorkspace } from '@/app/workspace-context'
import { ThemeSwitch } from '@/components/theme-switch'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/password-input'
import { Spinner } from '@/components/ui/spinner'

const LOGIN_TITLE: Record<Workspace, string> = {
  admin: '管理工作台',
  tutor: '导师工作台',
  recruit: '招聘工作台',
}

const schema = z.object({
  username: z.string().trim().min(1, '请输入账号'),
  password: z.string().min(1, '请输入密码'),
})

type LoginValues = z.infer<typeof schema>

export function LoginPage() {
  const workspace = useWorkspace()
  const title = LOGIN_TITLE[workspace]
  const navigate = useNavigate()
  const searchStr = useRouterState({ select: (state) => state.location.searchStr })
  const params = new URLSearchParams(searchStr)
  const reason = params.get('reason')
  const redirect = params.get('redirect')
  const login = useAuthStore((state) => state.login)
  const profile = useAuthStore((state) => state.profile)
  const [serverError, setServerError] = useState<string | null>(null)
  const form = useForm<LoginValues>({ resolver: zodResolver(schema), defaultValues: { username: '', password: '' } })
  const submitting = form.formState.isSubmitting

  async function onSubmit(values: LoginValues) {
    setServerError(null)
    try {
      await login(workspace, values.username.trim(), values.password)
      const current = useAuthStore.getState()
      if (!current.profile || current.profile.role !== expectedRoleOf(workspace)) {
        current.clear()
        setServerError('该账号与本工作区身份不符，请使用对应身份的账号登录。')
        return
      }
      toast.success('登录成功')
      const target = sanitizeRedirect(workspace, redirect) ?? '/'
      navigate({ href: target, replace: true })
    } catch (error) {
      setServerError(apiErrorMessage(error, '登录失败，请检查账号和密码'))
    }
  }

  const roleNotice = reason === 'role' || Boolean(profile && profile.role !== expectedRoleOf(workspace))
  const alertMessage = serverError ?? (roleNotice ? '当前浏览器中存在其他工作区的登录态，请使用本工作区的账号登录。' : null)

  return (
    <div className='relative flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6 md:p-10'>
      <div className='absolute top-4 right-4'>
        <ThemeSwitch />
      </div>
      <div className='flex w-full max-w-sm flex-col gap-6'>
        <div className='flex items-center gap-2 self-center font-medium'>
          <div className='flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground'>
            <Wrench className='size-4' />
          </div>
          叉车培训
        </div>
        <Card>
          <CardHeader className='text-center'>
            <CardTitle className='text-xl'>{title}</CardTitle>
          </CardHeader>
          <CardContent>
            {alertMessage && (
              <Alert variant={serverError ? 'destructive' : 'default'} className='mb-4'>
                <AlertDescription>{alertMessage}</AlertDescription>
              </Alert>
            )}
            <Form {...form}>
              <form className='flex flex-col gap-4' onSubmit={form.handleSubmit(onSubmit)} noValidate>
                <FormField
                  control={form.control}
                  name='username'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>账号</FormLabel>
                      <FormControl>
                        <Input autoComplete='username' autoFocus placeholder='请输入账号' {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name='password'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>密码</FormLabel>
                      <FormControl>
                        <PasswordInput autoComplete='current-password' placeholder='请输入密码' {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type='submit' className='w-full' disabled={submitting}>
                  {submitting && <Spinner aria-hidden='true' />}
                  {submitting ? '登录中…' : '登录'}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
