import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { api } from '@/lib/api'

import { SettingsSection } from '../components/settings-section'
import { useUpdateOption } from '../hooks/use-update-option'
import type { AvatarSettings } from '../types'
import { UserPicker } from './user-picker'

type Props = {
  defaults: AvatarSettings
}

/** 解析 ID 列表字符串 */
function parseIds(s: string): number[] {
  return s
    .split(/[,，\s]+/)
    .map((x) => Number(x.trim()))
    .filter((n) => Number.isInteger(n) && n > 0)
}

/** 解析分组列表字符串 */
function parseGroups(s: string): string[] {
  return s
    .split(/[,，\s]+/)
    .map((x) => x.trim())
    .filter(Boolean)
}

type GroupOption = { label: string; value: string }

export function AvatarSection({ defaults }: Props) {
  const { t } = useTranslation()
  const updateOption = useUpdateOption()

  const [enabled, setEnabled] = useState(defaults['avatar.enabled'] ?? true)
  const [maxKB, setMaxKB] = useState(String(defaults['avatar.max_size_kb'] ?? 512))
  const [groups, setGroups] = useState<string[]>(parseGroups(defaults['avatar.allowed_groups'] ?? ''))
  const [allowIds, setAllowIds] = useState<number[]>(
    parseIds(defaults['avatar.allowed_user_ids'] ?? '')
  )
  const [denyIds, setDenyIds] = useState<number[]>(
    parseIds(defaults['avatar.denied_user_ids'] ?? '')
  )
  const [minRole, setMinRole] = useState(String(defaults['avatar.min_role'] ?? 1))
  const [groupOptions, setGroupOptions] = useState<GroupOption[]>([])

  useEffect(() => {
    setEnabled(defaults['avatar.enabled'] ?? true)
    setMaxKB(String(defaults['avatar.max_size_kb'] ?? 512))
    setGroups(parseGroups(defaults['avatar.allowed_groups'] ?? ''))
    setAllowIds(parseIds(defaults['avatar.allowed_user_ids'] ?? ''))
    setDenyIds(parseIds(defaults['avatar.denied_user_ids'] ?? ''))
    setMinRole(String(defaults['avatar.min_role'] ?? 1))
  }, [defaults])

  // 读分组列表
  useEffect(() => {
    void (async () => {
      try {
        const res = await api.get('/api/user/groups', { skipErrorHandler: true })
        const raw = (res.data as { data?: Record<string, unknown> })?.data ?? {}
        const opts = Object.keys(raw).map((k) => ({ label: k, value: k }))
        setGroupOptions(opts)
      } catch {
        setGroupOptions([])
      }
    })()
  }, [])

  const toggleGroup = (g: string) => {
    setGroups((prev) => (prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]))
  }

  const save = async () => {
    const n = Number(maxKB)
    if (!Number.isFinite(n) || n <= 0) {
      toast.error(t('体积上限必须是正整数'))
      return
    }
    try {
      await updateOption.mutateAsync({ key: 'avatar.enabled', value: enabled, silent: true } as never)
      await updateOption.mutateAsync({ key: 'avatar.max_size_kb', value: Math.floor(n), silent: true } as never)
      await updateOption.mutateAsync({ key: 'avatar.allowed_groups', value: groups.join(','), silent: true } as never)
      await updateOption.mutateAsync({ key: 'avatar.allowed_user_ids', value: allowIds.join(','), silent: true } as never)
      await updateOption.mutateAsync({ key: 'avatar.denied_user_ids', value: denyIds.join(','), silent: true } as never)
      await updateOption.mutateAsync({ key: 'avatar.min_role', value: Number(minRole) } as never)
      toast.success(t('已保存'))
    } catch {
      toast.error(t('保存失败'))
    }
  }

  return (
    <SettingsSection title={t('头像设置')}>
      <div className='space-y-6'>
        {/* ---- 总开关 ---- */}
        <div className='flex items-start justify-between gap-4 rounded-lg border p-3'>
          <div className='space-y-1'>
            <Label className='text-sm font-medium'>{t('允许用户修改头像')}</Label>
            <p className='text-muted-foreground text-xs'>
              {t('关闭后：所有人（包括白名单）都无法修改或清除头像，已有头像继续显示；只有管理员能代改')}
            </p>
          </div>
          <Switch checked={enabled} onCheckedChange={setEnabled} />
        </div>

        {/* ---- 分组限制 ---- */}
        <div className='space-y-2'>
          <Label className='text-sm font-medium'>{t('允许修改的分组')}</Label>
          <p className='text-muted-foreground text-xs'>
            {t('不选 = 不限制分组。点选下方分组添加限制。')}
          </p>
          {groupOptions.length === 0 ? (
            <p className='text-muted-foreground text-xs'>{t('暂无分组数据')}</p>
          ) : (
            <div className='flex flex-wrap gap-1.5'>
              {groupOptions.map((g) => {
                const on = groups.includes(g.value)
                return (
                  <button
                    key={g.value}
                    type='button'
                    onClick={() => toggleGroup(g.value)}
                    className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                      on
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'hover:bg-accent'
                    }`}
                  >
                    {g.label}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* ---- 白名单 ---- */}
        <div className='space-y-2 border-t pt-4'>
          <Label className='text-sm font-medium'>{t('白名单（额外允许）')}</Label>
          <p className='text-muted-foreground text-xs'>
            {t('白名单用户不受分组限制；但总开关关闭时同样无法修改。')}
          </p>
          <UserPicker value={allowIds} onChange={setAllowIds} />
        </div>

        {/* ---- 黑名单 ---- */}
        <div className='space-y-2 border-t pt-4'>
          <Label className='text-sm font-medium'>{t('黑名单（禁止修改）')}</Label>
          <p className='text-muted-foreground text-xs'>
            {t('黑名单优先级最高，即使在白名单或允许的分组中也会被拒绝。')}
          </p>
          <UserPicker value={denyIds} onChange={setDenyIds} />
        </div>

        {/* ---- 最低角色 ---- */}
        <div className='space-y-2 border-t pt-4'>
          <Label className='text-sm font-medium'>{t('最低可修改角色')}</Label>
          <p className='text-muted-foreground text-xs'>
            {t('低于该角色的用户无法修改头像；Root 永远可用')}
          </p>
          <div className='flex flex-wrap gap-1.5'>
            {[
              { v: '1', label: t('普通用户及以上') },
              { v: '10', label: t('管理员及以上') },
              { v: '100', label: t('仅 Root') },
            ].map((o) => (
              <button
                key={o.v}
                type='button'
                onClick={() => setMinRole(o.v)}
                className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                  minRole === o.v
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'hover:bg-accent'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>

        {/* ---- 体积限制 ---- */}
        <div className='space-y-2 border-t pt-4'>
          <Label className='text-sm font-medium'>{t('头像链接长度上限（字符）')}</Label>
          <Input
            value={maxKB}
            onChange={(e) => setMaxKB(e.target.value)}
            className='h-9 max-w-[200px]'
            inputMode='numeric'
          />
          <p className='text-muted-foreground text-xs'>
            {t('头像使用图片直链，由浏览器直接加载，不经过本站服务器')}
          </p>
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
