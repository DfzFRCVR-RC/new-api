import { Loader2, Pencil, Undo2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'

interface StatusResp {
  success: boolean
  data?: {
    pending: boolean
    pending_id?: number
    pending_new_name?: string
    allow_user_apply: boolean
    allow_user_withdraw?: boolean
    min_length: number
    max_length: number
  }
}

export function UsernameApplyCard({ username }: { username?: string }) {
  const { t } = useTranslation()
  const [status, setStatus] = useState<StatusResp['data'] | null>(null)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.get('/api/user/username/request', { skipErrorHandler: true })
      setStatus((res.data as StatusResp).data ?? null)
    } catch {
      setStatus(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  if (loading && !status) {
    return (
      <div className='text-muted-foreground flex items-center gap-2 text-xs'>
        <Loader2 className='h-3 w-3 animate-spin' />
        {t('加载中…')}
      </div>
    )
  }

  if (!status) {
    return <p className='text-muted-foreground text-xs'>{t('无法加载用户名信息')}</p>
  }

  const submit = async () => {
    const v = draft.trim()
    if (!v) {
      toast.error(t('请输入新用户名'))
      return
    }
    setBusy(true)
    try {
      const res = await api.post('/api/user/username/apply', {
        new_username: v,
        reason: reason.trim(),
      })
      const body = res.data as { success?: boolean; message?: string }
      if (body.success === false) {
        toast.error(body.message || t('提交失败'))
        return
      }
      toast.success(t('申请已提交，等待管理员审批'))
      setOpen(false)
      setDraft('')
      setReason('')
      void load()
    } catch (err) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        t('提交失败')
      toast.error(msg)
    } finally {
      setBusy(false)
    }
  }

  const withdraw = async () => {
    if (!status.pending_id) return
    setBusy(true)
    try {
      const res = await api.post('/api/user/username/withdraw', { id: status.pending_id })
      const body = res.data as { success?: boolean; message?: string }
      if (body.success === false) {
        toast.error(body.message || t('撤回失败'))
        return
      }
      toast.success(t('已撤回申请'))
      void load()
    } catch (err) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        t('撤回失败')
      toast.error(msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className='space-y-2'>
        <p className='text-sm'>
          <span className='text-muted-foreground'>{t('当前用户名：')}</span>
          <span className='font-mono font-medium'>{username}</span>
        </p>

        {!status.allow_user_apply ? (
          <p className='text-muted-foreground text-xs'>{t('管理员已关闭用户名修改申请')}</p>
        ) : status.pending ? (
          <div className='space-y-2 rounded-md border p-2.5'>
            <p className='text-xs text-amber-600 dark:text-amber-500'>
              {t('你有一条待审批的申请，处理完成前不能再次申请')}
            </p>
            {status.pending_new_name ? (
              <p className='text-muted-foreground text-xs'>
                {t('申请改为：')}
                <span className='font-mono'>{status.pending_new_name}</span>
              </p>
            ) : null}
            {status.allow_user_withdraw !== false ? (
              <Button type='button' size='sm' variant='outline' disabled={busy} onClick={() => void withdraw()}>
                {busy ? (
                  <Loader2 className='mr-1.5 h-3.5 w-3.5 animate-spin' />
                ) : (
                  <Undo2 className='mr-1.5 h-3.5 w-3.5' />
                )}
                {t('撤回申请')}
              </Button>
            ) : null}
          </div>
        ) : (
          <Button type='button' size='sm' variant='outline' onClick={() => setOpen(true)}>
            <Pencil className='mr-1.5 h-3.5 w-3.5' />
            {t('申请修改用户名')}
          </Button>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>{t('申请修改用户名')}</DialogTitle>
          </DialogHeader>
          <div className='space-y-3 py-2'>
            <div className='space-y-1.5'>
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t('新用户名（{{min}}-{{max}} 位）', {
                  min: status.min_length,
                  max: status.max_length,
                })}
                maxLength={status.max_length}
              />
            </div>
            <div className='space-y-1.5'>
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t('申请理由（可选）')}
                maxLength={200}
              />
            </div>
            <p className='text-muted-foreground text-xs'>{t('提交后需管理员审批')}</p>
          </div>
          <DialogFooter>
            <Button variant='outline' onClick={() => setOpen(false)} disabled={busy}>
              {t('取消')}
            </Button>
            <Button onClick={() => void submit()} disabled={busy}>
              {busy ? <Loader2 className='h-4 w-4 animate-spin' /> : t('提交申请')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
