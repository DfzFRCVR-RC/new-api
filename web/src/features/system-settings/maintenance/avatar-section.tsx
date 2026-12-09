import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

import { SettingsSection } from '../components/settings-section'
import { useUpdateOption } from '../hooks/use-update-option'
import type { AvatarSettings } from '../types'

type Props = {
  defaults: AvatarSettings
}

/** 把 "1,2,3" 或 "a,b" 解析成字符串数组 */
function parseList(s: string): string[] {
  return s
    .split(/[,，\s]+/)
    .map((x) => x.trim())
    .filter(Boolean)
}

export function AvatarSection({ defaults }: Props) {
  const { t } = useTranslation()
  const updateOption = useUpdateOption()

  const [enabled, setEnabled] = useState(defaults['avatar.enabled'] ?? true)
  const [maxKB, setMaxKB] = useState(String(defaults['avatar.max_size_kb'] ?? 512))
  const [groups, setGroups] = useState(defaults['avatar.allowed_groups'] ?? '')
  const [allowIds, setAllowIds] = useState(defaults['avatar.allowed_user_ids'] ?? '')
  const [denyIds, setDenyIds] = useState(defaults['avatar.denied_user_ids'] ?? '')
  const [allowBase64, setAllowBase64] = useState(defaults['avatar.allow_base64'] ?? false)

  useEffect(() => {
    setEnabled(defaults['avatar.enabled'] ?? true)
    setMaxKB(String(defaults['avatar.max_size_kb'] ?? 512))
    setGroups(defaults['avatar.allowed_groups'] ?? '')
    setAllowIds(defaults['avatar.allowed_user_ids'] ?? '')
    setDenyIds(defaults['avatar.denied_user_ids'] ?? '')
    setAllowBase64(defaults['avatar.allow_base64'] ?? false)
  }, [defaults])

  const save = async () => {
    const n = Number(maxKB)
    if (!Number.isFinite(n) || n <= 0) {
      toast.error(t('体积上限必须是正整数'))
      return
    }
    try {
      await updateOption.mutateAsync({ key: 'avatar.enabled', value: enabled })
      await updateOption.mutateAsync({ key: 'avatar.max_size_kb', value: Math.floor(n) })
      await updateOption.mutateAsync({ key: 'avatar.allowed_groups', value: groups.trim() })
      await updateOption.mutateAsync({ key: 'avatar.allowed_user_ids', value: allowIds.trim() })
      await updateOption.mutateAsync({ key: 'avatar.denied_user_ids', value: denyIds.trim() })
      await updateOption.mutateAsync({ key: 'avatar.allow_base64', value: allowBase64 })
      toast.success(t('已保存'))
    } catch {
      toast.error(t('保存失败'))
    }
  }

  return (
    <SettingsSection title={t('头像设置')}>
      <div className='space-y-5'>
        <div className='flex items-start justify-between gap-4 rounded-lg border p-3'>
          <div className='space-y-1'>
            <Label className='text-sm font-medium'>{t('允许用户修改头像')}</Label>
            <p className='text-muted-foreground text-xs'>
              {t('关闭后：已有头像继续显示，但用户无法修改也无法清除；只有管理员能代改')}
            </p>
          </div>
          <Switch checked={enabled} onCheckedChange={setEnabled} />
        </div>

        <div className='space-y-1.5'>
          <Label className='text-sm'>{t('图片体积上限（KB）')}</Label>
          <Input
            value={maxKB}
            onChange={(e) => setMaxKB(e.target.value)}
            className='h-9 max-w-[200px]'
            inputMode='numeric'
          />
          <p className='text-muted-foreground text-xs'>
            {t('仅对 base64 头像生效；直链头像只校验链接长度')}
          </p>
        </div>

        <div className='space-y-1.5'>
          <Label className='text-sm'>{t('允许修改的分组')}</Label>
          <Input
            value={groups}
            onChange={(e) => setGroups(e.target.value)}
            placeholder={t('留空 = 不限制，多个用逗号分隔，如 default,vip')}
            className='h-9'
          />
          <p className='text-muted-foreground text-xs'>
            {t('当前分组')}：{parseList(groups).join(', ') || t('（不限制）')}
          </p>
        </div>

        <div className='space-y-1.5'>
          <Label className='text-sm'>{t('额外允许的用户 ID（白名单）')}</Label>
          <Input
            value={allowIds}
            onChange={(e) => setAllowIds(e.target.value)}
            placeholder={t('多个用逗号分隔，如 1,2,3；白名单跳过分组限制')}
            className='h-9'
          />
        </div>

        <div className='space-y-1.5'>
          <Label className='text-sm'>{t('禁止修改的用户 ID（黑名单）')}</Label>
          <Input
            value={denyIds}
            onChange={(e) => setDenyIds(e.target.value)}
            placeholder={t('多个用逗号分隔；黑名单优先级最高')}
            className='h-9'
          />
        </div>

        <div className='flex items-start justify-between gap-4 rounded-lg border p-3'>
          <div className='space-y-1'>
            <Label className='text-sm font-medium'>{t('允许 base64 头像')}</Label>
            <p className='text-muted-foreground text-xs'>
              {t('开启后用户可上传图片本体（会存在数据库里，体积大）；建议保持关闭，用直链')}
            </p>
          </div>
          <Switch checked={allowBase64} onCheckedChange={setAllowBase64} />
        </div>

        <div className='flex justify-end'>
          <Button onClick={() => void save()} disabled={updateOption.isPending}>
            {updateOption.isPending ? t('保存中…') : t('保存')}
          </Button>
        </div>
      </div>
    </SettingsSection>
  )
}
