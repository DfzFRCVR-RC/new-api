import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

import { SettingsSection } from '../components/settings-section'
import { useUpdateOption } from '../hooks/use-update-option'

export type TelegramBotValues = {
  enabled: boolean
  token: string
  public: boolean
  login_enabled: boolean
}

export function TelegramBotSection({ defaults }: { defaults: TelegramBotValues }) {
  const { t } = useTranslation()
  const updateOption = useUpdateOption()

  const [enabled, setEnabled] = useState(defaults.enabled ?? false)
  const [token, setToken] = useState(defaults.token ?? '')
  const [isPublic, setIsPublic] = useState(defaults.public ?? false)
  const [loginEnabled, setLoginEnabled] = useState(defaults.login_enabled ?? false)

  useEffect(() => {
    setEnabled(defaults.enabled ?? false)
    setToken(defaults.token ?? '')
    setIsPublic(defaults.public ?? false)
    setLoginEnabled(defaults.login_enabled ?? false)
  }, [defaults])

  const save = async () => {
    if (enabled && !token.trim()) {
      toast.error(t('启用机器人必须填写 Token'))
      return
    }
    try {
      await updateOption.mutateAsync({ key: 'telegram_bot.token', value: token.trim(), silent: true } as never)
      await updateOption.mutateAsync({ key: 'telegram_bot.public', value: isPublic, silent: true } as never)
      await updateOption.mutateAsync({ key: 'telegram_bot.login_enabled', value: loginEnabled, silent: true } as never)
      await updateOption.mutateAsync({ key: 'telegram_bot.enabled', value: enabled } as never)
      toast.success(t('已保存，机器人正在重启'))
    } catch {
      toast.error(t('保存失败'))
    }
  }

  return (
    <SettingsSection title={t('Telegram 机器人')}>
      <div className='space-y-6'>
        <div className='flex items-start justify-between gap-4 rounded-lg border p-3'>
          <div className='space-y-1'>
            <Label className='text-sm font-medium'>{t('启用机器人')}</Label>
            <p className='text-muted-foreground text-xs'>
              {t('不启用时机器人不回复任何消息')}
            </p>
          </div>
          <Switch checked={enabled} onCheckedChange={setEnabled} />
        </div>

        <div className='space-y-1.5'>
          <Label className='text-sm'>{t('Bot Token')}</Label>
          <Input
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder='123456789:ABCdefGHIjklMNOpqrSTUvwxYZ'
            className='h-9 font-mono text-xs'
          />
        </div>

        <div className='flex items-start justify-between gap-4 rounded-lg border p-3'>
          <div className='space-y-1'>
            <Label className='text-sm font-medium'>{t('允许使用机器人登录')}</Label>
            <p className='text-muted-foreground text-xs'>
              {t('登录页可用「Telegram 机器人登录」，验证码发到已绑定的机器人')}
            </p>
          </div>
          <Switch checked={loginEnabled} onCheckedChange={setLoginEnabled} />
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
