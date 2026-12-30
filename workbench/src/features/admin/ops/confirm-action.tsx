import { useState } from 'react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { ConfirmDialog } from '@/components/confirm-dialog'

export interface ConfirmActionState {
  title: string
  description: React.JSX.Element | string
  confirmText?: string
  cancelText?: string
  destructive?: boolean
  action: () => Promise<unknown>
}

/** 管理台通用确认流程：确认后执行写操作，失败时用后端 message 提示且不关闭弹层。 */
export function useActionConfirm() {
  const [pending, setPending] = useState<ConfirmActionState | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleConfirm() {
    if (!pending || loading) return
    setLoading(true)
    try {
      await pending.action()
      setPending(null)
    } catch (error) {
      toast.error(apiErrorMessage(error, '操作失败'))
    } finally {
      setLoading(false)
    }
  }

  function cancel() {
    if (!loading) setPending(null)
  }

  return { pending, setPending, loading, handleConfirm, cancel }
}

export function ActionConfirmDialog({
  pending,
  loading,
  onConfirm,
  onCancel,
}: {
  pending: ConfirmActionState | null
  loading: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <ConfirmDialog
      open={pending !== null}
      onOpenChange={(open) => {
        if (!open) onCancel()
      }}
      title={pending?.title ?? ''}
      desc={pending?.description ?? ''}
      confirmText={pending?.confirmText ?? '确定'}
      cancelBtnText={pending?.cancelText ?? '取消'}
      destructive={pending?.destructive}
      isLoading={loading}
      handleConfirm={onConfirm}
    />
  )
}
