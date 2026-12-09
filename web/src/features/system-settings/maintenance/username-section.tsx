import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

import { SettingsSection } from '../components/settings-section'
import { useUpdateOption } from '../hooks/use-update-option'

export type UsernameValues = {
  allow_user_apply: boolean
  allow_admin_direct: boolean
  allow_user_withdraw: boolean
  notify_on_review: boolean
  min_length: number
  max_length: number
}

export function UsernameSection({ defaults }: { defaults: UsernameValues }) {
  const { t } = useTranslation()
  const updateOption = useUpdateOption()

  const [allowApply, setAllowApply] = useState(defaults.allow_user_apply ?? true)
  const [allowAdmin, setAllowAdmin] = useState(defaults.allow_admin_direct ?? true)
  const [allowWithdraw, setAllowWithdraw] = useState(defaults.allow_user_withdraw ?? true)
  const [notifyOnReview, setNotifyOnReview] = useState(defaults.notify_on_review ?? false)
  const [minLen, setMinLen] = useState(String(defaults.min_length ?? 3))
  const [maxLen, setMaxLen] = useState(String(defaults.max_length ?? 20))

  useEffect(() => {
    setAllowApply(defaults.allow_user_apply ?? true)
    setAllowAdmin(defaults.allow_admin_direct ?? true)
    setAllowWithdraw(defaults.allow_user_withdraw ?? true)
    setNotifyOnReview(defaults.notify_on_review ?? false)
    setMinLen(String(defaults.min_length ?? 3))
    setMaxLen(String(defaults.max_length ?? 20))
  }, [defaults])

  const save = async () => {
    const mn = Number(minLen)
    const mx = Number(maxLen)
    if (!Number.isInteger(mn) || mn < 1 || mn > 32) {
      toast.error(t('最小长度需为 1-32 的整数'))
      return
    }
    if (!Number.isInteger(mx) || mx < mn || mx > 32) {
      toast.error(t('最大长度需不小于最小长度，且不超过 32'))
      return
    }
    try {
      await updateOption.mutateAsync({ key: 'username.allow_user_apply', value: allowApply, silent: true } as never)
      await updateOption.mutateAsync({ key: 'username.allow_admin_direct', value: allowAdmin, silent: true } as never)
      await updateOption.mutateAsync({ key: 'username.allow_user_withdraw', value: allowWithdraw, silent: true } as never)
      await updateOption.mutateAsync({ key: 'username.notify_on_review', value: notifyOnReview, silent: true } as never)
      await updateOption.mutateAsync({ key: 'username.min_length', value: mn, silent: true } as never)
      await updateOption.mutateAsync({ key: 'username.max_length', value: mx } as never)
      toast.success(t('已保存'))
    } catch {
      toast.error(t('保存失败'))
    }
  }

  return (
    <SettingsSection title={t('用户名修改')}>
      <div className='space-y-6'>
        <div className='flex items-start justify-between gap-4 rounded-lg border p-3'>
          <div className='space-y-1'>
            <Label className='text-sm font-medium'>{t('允许用户提交改名申请')}</Label>
            <p className='text-muted-foreground text-xs'>
              {t('关闭后：用户端看不到申请入口，即使直接调用接口也会被拒绝')}
            </p>
          </div>
          <Switch checked={allowApply} onCheckedChange={setAllowApply} />
        </div>

        <div className='flex items-start justify-between gap-4 rounded-lg border p-3'>
          <div className='space-y-1'>
            <Label className='text-sm font-medium'>{t('允许管理员直接改名')}</Label>
            <p className='text-muted-foreground text-xs'>
              {t('关闭后：管理员也只能通过审批流程改名，不能在用户列表直接修改')}
            </p>
          </div>
          <Switch checked={allowAdmin} onCheckedChange={setAllowAdmin} />
        </div>

        <div className='flex items-start justify-between gap-4 rounded-lg border p-3'>
          <div className='space-y-1'>
            <Label className='text-sm font-medium'>{t('允许用户撤回申请')}</Label>
            <p className='text-muted-foreground text-xs'>
              {t('关闭后：用户提交申请后只能等管理员处理')}
            </p>
          </div>
          <Switch checked={allowWithdraw} onCheckedChange={setAllowWithdraw} />
        </div>

        <div className='flex items-start justify-between gap-4 rounded-lg border p-3'>
          <div className='space-y-1'>
            <Label className='text-sm font-medium'>{t('审批结果发邮件通知')}</Label>
            <p className='text-muted-foreground text-xs'>
              {t('默认关闭。开启后每个用户 24 小时内最多收到 1 封，防止邮箱被刷')}
            </p>
          </div>
          <Switch checked={notifyOnReview} onCheckedChange={setNotifyOnReview} />
        </div>

        <div className='flex flex-wrap gap-4 border-t pt-4'>
          <div className='space-y-1.5'>
            <Label className='text-xs'>{t('用户名最小长度')}</Label>
            <Input
              value={minLen}
              onChange={(e) => setMinLen(e.target.value)}
              className='h-9 w-28'
              inputMode='numeric'
            />
          </div>
          <div className='space-y-1.5'>
            <Label className='text-xs'>{t('用户名最大长度')}</Label>
            <Input
              value={maxLen}
              onChange={(e) => setMaxLen(e.target.value)}
              className='h-9 w-28'
              inputMode='numeric'
            />
          </div>
        </div>

        <div className='flex justify-end border-t pt-4'>
          <Button onClick={() => void save()} disabled={updateOption.isPending}>
            {updateOption.isPending ? t('保存中…') : t('保存')}
          </Button>
        </div>
      </div>
    </SettingsSection>
  )
}
