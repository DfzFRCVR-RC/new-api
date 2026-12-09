import { Loader2, Send } from 'lucide-react'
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
import { Label } from '@/components/ui/label'
import { api } from '@/lib/api'

import { applyAuthBundle, isAuthBundle } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

interface Props {
  open: boolean
  onOpenChange: (v: boolean) => void
  redirectTo?: string
}

export function TelegramBotLoginDialog({ open, onOpenChange, redirectTo }: Props) {
  const { t } = useTranslation()

  const [step, setStep] = useState<'account' | 'code'>('account')
  const [account, setAccount] = useState('')
  const [code, setCode] = useState('')
  const [challenge, setChallenge] = useState('')
  const [busy, setBusy] = useState(false)
  const [expireAt, setExpireAt] = useState(0)
  const [countdown, setCountdown] = useState(0)

  // 验证码倒计时：基于结束时间戳计算，切后台也能正确剩余
  useEffect(() => {
    if (step !== 'code' || !expireAt) return
    const tick = () => {
      const left = Math.max(0, Math.round((expireAt - Date.now()) / 1000))
      setCountdown(left)
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [step, expireAt])

  const reset = () => {
    setStep('account')
    setAccount('')
    setCode('')
    setChallenge('')
    setBusy(false)
    setCountdown(0)
  }

  const close = (v: boolean) => {
    if (!v) reset()
    onOpenChange(v)
  }

  const sendCode = async () => {
    const a = account.trim()
    if (!a) {
      toast.error(t('请输入用户名或邮箱'))
      return
    }
    setBusy(true)
    try {
      const res = await api.post('/api/user/login/telegram-bot/start', { account: a })
      const body = res.data as {
        success?: boolean
        message?: string
        data?: { challenge: string }
      }
      if (body.success === false) {
        toast.error(body.message || t('发送失败'))
        return
      }
      setChallenge(body.data?.challenge || '')
      setExpireAt(Date.now() + 300 * 1000)
      setCountdown(300)
      setStep('code')
      toast.success(t('验证码已发送到你的 Telegram'))
    } catch (err) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        t('发送失败')
      toast.error(msg)
    } finally {
      setBusy(false)
    }
  }

  const verify = async () => {
    const c = code.trim()
    if (c.length !== 6) {
      toast.error(t('请输入 6 位验证码'))
      return
    }
    setBusy(true)
    try {
      const res = await api.post('/api/user/login/telegram-bot/verify', {
        challenge,
        code: c,
      })
      // 后端 setupLogin 已签发会话，直接应用并跳转
      const body = res.data as { success?: boolean; message?: string; data?: unknown }
      if (body.success === false) {
        toast.error(body.message || t('验证失败'))
        return
      }
      if (!isAuthBundle(body.data)) {
        toast.error(t('验证失败'))
        return
      }
      applyAuthBundle(body.data)
      close(false)
      const target = redirectTo || '/dashboard'
      window.location.href = target
    } catch (err) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        t('验证失败')
      toast.error(msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>{t('Telegram 机器人登录')}</DialogTitle>
        </DialogHeader>

        {step === 'account' ? (
          <div className='space-y-3 py-2'>
            <div className='space-y-1.5'>
              <Label className='text-xs'>{t('用户名或邮箱')}</Label>
              <Input
                value={account}
                onChange={(e) => setAccount(e.target.value)}
                placeholder={t('输入你的用户名或邮箱')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !busy) void sendCode()
                }}
              />
            </div>
            <p className='text-muted-foreground text-xs'>
              {t('验证码会发送到你已绑定的 Telegram 机器人')}
            </p>
          </div>
        ) : (
          <div className='space-y-3 py-2'>
            <div className='space-y-1.5'>
              <Label className='text-xs'>{t('验证码')}</Label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder='000000'
                className='text-center font-mono text-lg tracking-[0.3em]'
                inputMode='numeric'
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !busy) void verify()
                }}
              />
            </div>
            <div className='space-y-1.5'>
              <div className='text-center'>
                <span
                  className={`font-mono text-4xl font-bold tabular-nums ${
                    countdown <= 30 ? 'text-destructive' : 'text-primary'
                  }`}
                >
                  {String(Math.floor(countdown / 60)).padStart(2, '0')}:
                  {String(countdown % 60).padStart(2, '0')}
                </span>
              </div>
              <div className='h-1.5 w-full overflow-hidden rounded-full bg-muted'>
                <div
                  className={`h-full rounded-full transition-all duration-1000 ease-linear ${
                    countdown <= 30 ? 'bg-destructive' : 'bg-primary'
                  }`}
                  style={{ width: `${(countdown / 300) * 100}%` }}
                />
              </div>
              {countdown === 0 ? (
                <p className='text-destructive text-center text-xs font-medium'>
                  {t('已过期，请重新发送')}
                </p>
              ) : (
                <p className='text-muted-foreground text-center text-xs'>
                  {t('打开 Telegram 查看机器人发来的 6 位验证码')}
                </p>
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant='outline' onClick={() => close(false)} disabled={busy}>
            {t('取消')}
          </Button>
          {step === 'account' ? (
            <Button onClick={() => void sendCode()} disabled={busy}>
              {busy ? <Loader2 className='h-4 w-4 animate-spin' /> : t('发送验证码')}
            </Button>
          ) : (
            <Button onClick={() => void verify()} disabled={busy}>
              {busy ? <Loader2 className='h-4 w-4 animate-spin' /> : t('登录')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export const TelegramBotLoginButton = ({ onClick }: { onClick: () => void }) => {
  const { t } = useTranslation()
  return (
    <Button type='button' variant='outline' className='w-full' onClick={onClick}>
      <Send className='mr-2 h-4 w-4' />
      {t('使用 Telegram 机器人登录')}
    </Button>
  )
}
