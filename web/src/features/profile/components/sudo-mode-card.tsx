import { ShieldCheck, ShieldOff } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AuthOperationError } from '@/lib/secure-verification'
import {
  isSudoActive,
  lockSudo,
  onSudoChange,
  sudoRemainingSeconds,
  syncSudo,
  unlockSudo,
} from '@/lib/sudo-mode'

import { encryptPassword } from '@/features/auth/lib/password-encryption'

/**
 * 管理员模式：输入一次密码，之后 5 分钟内的敏感操作不再弹验证。
 */
export function SudoModeCard() {
  const { t } = useTranslation()
  const [active, setActive] = useState(isSudoActive())
  const [remaining, setRemaining] = useState(sudoRemainingSeconds())
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const passwordRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void syncSudo()
    return onSudoChange(setActive)
  }, [])

  useEffect(() => {
    if (!active) {
      setRemaining(0)
      return
    }
    setRemaining(sudoRemainingSeconds())
    const timer = window.setInterval(() => {
      const left = sudoRemainingSeconds()
      setRemaining(left)
      if (left <= 0) {
        setActive(false)
        toast.info(t('管理员模式已到期'))
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [active, t])

  const unlock = async () => {
    const value = password
    if (!value) return
    setBusy(true)
    try {
      // 服务端若关闭了密码加密登录，直接提交明文，避免加密接口不可用时报错。
      let fields: { password?: string } | { password_encrypted: string; encryption_key_id: string }
      try {
        fields = await encryptPassword(value)
      } catch {
        fields = { password: value }
      }
      await unlockSudo(fields)
      setPassword('')
      toast.success(t('管理员模式已开启，5 分钟内免验证'))
    } catch (error) {
      toast.error(AuthOperationError.from(error).message)
    } finally {
      setBusy(false)
    }
  }

  const mmss = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(
    remaining % 60
  ).padStart(2, '0')}`

  return (
    <div className='space-y-3'>
      {active ? (
        <>
          <div className='flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm'>
            <ShieldCheck className='h-4 w-4 text-emerald-600' />
            <span>
              {t('已开启，剩余')} <span className='font-mono'>{mmss}</span>
            </span>
          </div>
          <p className='text-muted-foreground text-xs'>
            {t('这段时间内的敏感操作不再弹验证，关闭页面也会立即失效。')}
          </p>
          <Button
            variant='outline'
            size='sm'
            className='gap-1.5'
            onClick={() => {
              void lockSudo()
              toast.success(t('已退出管理员模式'))
            }}
          >
            <ShieldOff className='h-3.5 w-3.5' />
            {t('立即退出')}
          </Button>
        </>
      ) : (
        <>
          <p className='text-muted-foreground text-xs'>
            {t('输入密码后可获得 5 分钟免重复验证，适合连续改设置时使用。')}
          </p>
          <div className='space-y-1.5'>
            <Label className='text-xs'>{t('账号密码')}</Label>
            <div className='flex gap-2'>
              <Input
                ref={passwordRef}
                type='password'
                autoComplete='current-password'
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void unlock()
                }}
                placeholder={t('输入密码')}
                className='h-9 max-w-[240px]'
              />
              <Button
                size='sm'
                className='h-9'
                disabled={busy || !password}
                onClick={() => void unlock()}
              >
                {busy ? t('验证中…') : t('开启')}
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
