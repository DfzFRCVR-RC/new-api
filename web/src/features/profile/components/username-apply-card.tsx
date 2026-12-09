import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'

interface StatusResp {
  success: boolean
  data?: {
    pending: boolean
    allow_user_apply: boolean
    min_length: number
    max_length: number
  }
}

export function UsernameApplyCard({ username }: { username?: string }) {
  const { t } = useTranslation()
  const [status, setStatus] = useState<StatusResp['data'] | null>(null)
  const [draft, setDraft] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    try {
      const res = await api.get('/api/user/username/request', { skipErrorHandler: true })
      setStatus((res.data as StatusResp).data ?? null)
    } catch {
      setStatus(null)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  if (!status) return null

  if (!status.allow_user_apply) {
    return (
      <p className='text-muted-foreground text-xs'>{t('管理员已关闭用户名修改申请')}</p>
    )
  }

  if (status.pending) {
    return (
      <p className='text-xs text-amber-600 dark:text-amber-500'>
        {t('你有一条待审批的改名申请，处理完成前不能再次申请')}
      </p>
    )
  }

  const submit = async () => {
    const v = draft.trim()
    if (!v) {
      toast.error(t('请输入新用户名'))
      return
    }
    setBusy(true)
    try {
      await api.post('/api/user/username/apply', { new_username: v, reason: reason.trim() })
      toast.success(t('申请已提交，等待管理员审批'))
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

  return (
    <div className='space-y-2'>
      <div className='flex gap-2'>
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t('新用户名（{{min}}-{{max}} 位）', {
            min: status.min_length,
            max: status.max_length,
          })}
          className='h-9 text-sm'
        />
        <Button type='button' size='sm' disabled={busy} onClick={() => void submit()}>
          {busy ? <Loader2 className='h-4 w-4 animate-spin' /> : t('申请')}
        </Button>
      </div>
      <Input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder={t('申请理由（可选）')}
        className='h-8 text-xs'
        maxLength={200}
      />
      <p className='text-muted-foreground text-xs'>
        {t('当前用户名：')}
        <span className='font-mono'>{username}</span>
        {t('，提交后需管理员审批')}
      </p>
    </div>
  )
}
