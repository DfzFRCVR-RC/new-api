import { Loader2, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { getUserAvatarFallback, getUserAvatarStyle, getUserAvatarUrl } from '@/lib/avatar'

import type { UserProfile } from '../types'

interface AvatarUploadCardProps {
  profile: UserProfile | null
  onUpdated: () => void
}

export function AvatarUploadCard({ profile, onUpdated }: AvatarUploadCardProps) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState('')
  const [previewError, setPreviewError] = useState(false)

  const avatarUrl = getUserAvatarUrl(profile)
  const name = profile?.display_name || profile?.username || ''
  const fallback = getUserAvatarFallback(name)
  const fallbackStyle = getUserAvatarStyle(name)

  const shown = draft.trim() || avatarUrl
  const showImage = shown && !previewError

  const submit = async (value: string, okMsg: string) => {
    const v = value.trim()
    if (v && !/^https?:\/\//i.test(v)) {
      toast.error(t('请填写 http:// 或 https:// 开头的图片链接'))
      return
    }
    if (v.length > 2048) {
      toast.error(t('链接过长'))
      return
    }
    setBusy(true)
    try {
      await api.put('/api/user/setting', {
        notify_type: 'email',
        quota_warning_threshold: 0,
        accept_unset_model_ratio_model: false,
        record_ip_log: false,
        avatar: v,
      })
      toast.success(okMsg)
      setDraft('')
      setPreviewError(false)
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
      <div className='flex items-start gap-4'>
        <Avatar className='size-16'>
          {showImage ? (
            <AvatarImage
              src={shown}
              alt={name}
              className='object-cover'
              onLoadingStatusChange={(status) => {
                if (status === 'error') setPreviewError(true)
              }}
            />
          ) : null}
          <AvatarFallback className='text-lg font-semibold text-white' style={fallbackStyle}>
            {fallback}
          </AvatarFallback>
        </Avatar>

        <div className='flex-1 space-y-2'>
          <div className='flex gap-2'>
            <Input
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value)
                setPreviewError(false)
              }}
              placeholder={t('粘贴图片直链，如 https://…/avatar.png')}
              className='h-9 text-sm'
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !busy) void submit(draft, t('头像已更新'))
              }}
            />
            <Button
              type='button'
              size='sm'
              disabled={busy || !draft.trim()}
              onClick={() => void submit(draft, t('头像已更新'))}
            >
              {busy ? <Loader2 className='h-4 w-4 animate-spin' /> : t('保存')}
            </Button>
          </div>

          <div className='flex items-center gap-2'>
            <p className='text-muted-foreground flex-1 text-xs'>
              {t('图片由浏览器直接加载并本地缓存，不经过本站服务器')}
            </p>
            {avatarUrl ? (
              <Button
                type='button'
                variant='ghost'
                size='sm'
                className='h-7 px-2 text-xs'
                disabled={busy}
                onClick={() => void submit('', t('头像已清除'))}
              >
                <Trash2 className='mr-1 h-3 w-3' />
                {t('清除')}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}
