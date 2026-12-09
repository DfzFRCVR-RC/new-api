import { Copy, Loader2, Send, Unlink } from 'lucide-react'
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
import { api } from '@/lib/api'

type Status = {
  enabled: boolean
  bound: boolean
  telegram_id?: number
  username?: string
  first_name?: string
  bot_name?: string
  bot_running?: boolean
}

export function TelegramBindCard() {
  const { t } = useTranslation()
  const [status, setStatus] = useState<Status | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [codeOpen, setCodeOpen] = useState(false)
  const [code, setCode] = useState('')
  const [expiresIn, setExpiresIn] = useState(0)
  const [confirmUnbind, setConfirmUnbind] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.get('/api/user/telegram/bind/status', { skipErrorHandler: true })
      setStatus((res.data as { data?: Status })?.data ?? null)
    } catch {
      setStatus(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const genCode = async () => {
    setBusy(true)
    try {
      const res = await api.post('/api/user/telegram/bind/code')
      const body = res.data as { success?: boolean; message?: string; data?: { code: string; expires_in: number } }
      if (body.success === false) {
        toast.error(body.message || t('生成失败'))
        return
      }
      setCode(body.data?.code || '')
      setExpiresIn(body.data?.expires_in || 300)
      setCodeOpen(true)
    } catch (err) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        t('生成失败')
      toast.error(msg)
    } finally {
      setBusy(false)
    }
  }

  const unbind = async () => {
    setBusy(true)
    try {
      await api.post('/api/user/telegram/unbind')
      toast.success(t('已解除绑定'))
      setConfirmUnbind(false)
      void load()
    } catch {
      toast.error(t('解绑失败'))
    } finally {
      setBusy(false)
    }
  }

  if (loading && !status) {
    return (
      <div className='text-muted-foreground flex items-center gap-2 text-xs'>
        <Loader2 className='h-3 w-3 animate-spin' />
        {t('加载中…')}
      </div>
    )
  }

  if (!status?.enabled) {
    return <p className='text-muted-foreground text-xs'>{t('管理员未启用 Telegram 机器人')}</p>
  }

  return (
    <>
      <div className='space-y-3'>
        {status.bound ? (
          <div className='space-y-2'>
            <div className='flex items-center gap-2 text-sm'>
              <span className='badge-green inline-flex items-center rounded-md px-2 py-0.5 text-xs'>
                {t('已绑定')}
              </span>
              <span className='text-muted-foreground text-xs'>
                {status.first_name}
                {status.username ? ` (@${status.username})` : ''}
              </span>
            </div>
            <Button type='button' size='sm' variant='ghost' onClick={() => setConfirmUnbind(true)}>
              <Unlink className='mr-1.5 h-3.5 w-3.5' />
              {t('解除绑定')}
            </Button>
          </div>
        ) : (
          <>
            <Button type='button' size='sm' variant='outline' disabled={busy} onClick={() => void genCode()}>
              {busy ? (
                <Loader2 className='mr-1.5 h-3.5 w-3.5 animate-spin' />
              ) : (
                <Send className='mr-1.5 h-3.5 w-3.5' />
              )}
              {t('获取绑定验证码')}
            </Button>
            <p className='text-muted-foreground text-xs'>
              {t('生成验证码后，在 Telegram 中找到机器人并发送该验证码即可绑定')}
              {status.bot_name ? (
                <>
                  {' '}
                  · <span className='font-mono'>@{status.bot_name}</span>
                </>
              ) : null}
            </p>
          </>
        )}
      </div>

      {/* 验证码弹窗 */}
      <Dialog open={codeOpen} onOpenChange={setCodeOpen}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>{t('绑定验证码')}</DialogTitle>
          </DialogHeader>
          <div className='space-y-4 py-2'>
            <div className='flex items-center justify-center gap-3 rounded-lg border py-6'>
              <span className='font-mono text-4xl font-bold tracking-[0.3em]'>{code}</span>
            </div>
            <div className='space-y-1.5 text-xs text-muted-foreground'>
              <p>{t('有效期 {{n}} 分钟', { n: Math.max(1, Math.floor(expiresIn / 60)) })}</p>
              {status.bot_name ? (
                <p>
                  {t('打开 Telegram 搜索')}{' '}
                  <span className='font-mono font-medium text-foreground'>@{status.bot_name}</span>
                </p>
              ) : null}
              <p>{t('复制后直接粘贴给机器人发送，或手动发送：')} <code className='font-mono'>/bind {code}</code></p>
            </div>
            <Button
              type='button'
              variant='outline'
              size='sm'
              className='w-full'
              onClick={() => {
                void navigator.clipboard.writeText(`/bind ${code}`)
                toast.success(t('已复制'))
              }}
            >
              <Copy className='mr-1.5 h-3.5 w-3.5' />
              {t('复制绑定命令')}
            </Button>
          </div>
          <DialogFooter>
            <Button variant='outline' onClick={() => setCodeOpen(false)}>
              {t('关闭')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 解绑确认 */}
      <Dialog open={confirmUnbind} onOpenChange={setConfirmUnbind}>
        <DialogContent className='sm:max-w-sm'>
          <DialogHeader>
            <DialogTitle>{t('解除绑定')}</DialogTitle>
          </DialogHeader>
          <p className='text-muted-foreground text-sm'>
            {t('解绑后将无法通过 Telegram 机器人操作你的账号。确定要解除绑定吗？')}
          </p>
          <DialogFooter>
            <Button variant='outline' onClick={() => setConfirmUnbind(false)} disabled={busy}>
              {t('取消')}
            </Button>
            <Button variant='destructive' onClick={() => void unbind()} disabled={busy}>
              {busy ? <Loader2 className='h-4 w-4 animate-spin' /> : t('确认解绑')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
