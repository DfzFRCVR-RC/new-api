import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'

import type { UserProfile } from '../types'

interface ProfileInfoCardProps {
  profile: UserProfile | null
  onUpdated: () => void
}

export function ProfileInfoCard({ profile, onUpdated }: ProfileInfoCardProps) {
  const { t } = useTranslation()
  const [name, setName] = useState(profile?.display_name || '')
  const [busy, setBusy] = useState(false)

  const current = profile?.display_name || ''

  const save = async () => {
    const v = name.trim()
    if (!v) {
      toast.error(t('显示名不能为空'))
      return
    }
    if ([...v].length > 20) {
      toast.error(t('显示名最多 20 个字符'))
      return
    }
    if (v === current) {
      toast.info(t('没有变化'))
      return
    }
    setBusy(true)
    try {
      await api.put('/api/user/self', { display_name: v })
      toast.success(t('显示名已更新'))
      onUpdated()
    } catch (err) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        t('Update failed')
      toast.error(msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className='space-y-3'>
      <div className='flex gap-2'>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('显示名')}
          className='h-9 text-sm'
          maxLength={20}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !busy) void save()
          }}
        />
        <Button type='button' size='sm' disabled={busy} onClick={() => void save()}>
          {busy ? <Loader2 className='h-4 w-4 animate-spin' /> : t('保存')}
        </Button>
      </div>
      <p className='text-muted-foreground text-xs'>
        {t('用户名（登录用）不可修改，这里改的是显示名，最多 20 个字符')}
      </p>
    </div>
  )
}
