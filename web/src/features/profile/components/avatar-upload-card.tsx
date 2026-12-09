import { ImagePlus, Loader2, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { getUserAvatarFallback, getUserAvatarStyle, getUserAvatarUrl } from '@/lib/avatar'

import type { UserProfile } from '../types'

interface AvatarUploadCardProps {
  profile: UserProfile | null
  onUpdated: () => void
  /** 最大体积（KB），由后端设置下发；缺省 512 */
  maxSizeKB?: number
}

/** 把文件读成 data URI */
function readAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('读取文件失败'))
    reader.readAsDataURL(file)
  })
}

export function AvatarUploadCard({
  profile,
  onUpdated,
  maxSizeKB = 512,
}: AvatarUploadCardProps) {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const avatarUrl = getUserAvatarUrl(profile)
  const name = profile?.display_name || profile?.username || ''
  const fallback = getUserAvatarFallback(name)
  const fallbackStyle = getUserAvatarStyle(name)

  const submit = async (value: string, okMsg: string) => {
    setBusy(true)
    try {
      await api.put('/api/user/self', { avatar: value })
      toast.success(okMsg)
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

  const handlePick = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error(t('请选择图片文件'))
      return
    }
    if (file.size > maxSizeKB * 1024) {
      toast.error(t('图片不能超过 {{n}} KB', { n: maxSizeKB }))
      return
    }
    try {
      const dataUrl = await readAsDataURL(file)
      await submit(dataUrl, t('头像已更新'))
    } catch {
      toast.error(t('图片读取失败'))
    }
  }

  return (
    <div className='space-y-3'>
      <div className='flex items-center gap-4'>
        <Avatar className='size-16'>
          {avatarUrl ? <AvatarImage src={avatarUrl} alt={name} className='object-cover' /> : null}
          <AvatarFallback className='text-lg font-semibold text-white' style={fallbackStyle}>
            {fallback}
          </AvatarFallback>
        </Avatar>

        <div className='flex flex-1 flex-col gap-2'>
          <div className='flex flex-wrap gap-2'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              {busy ? (
                <Loader2 className='mr-1.5 h-4 w-4 animate-spin' />
              ) : (
                <ImagePlus className='mr-1.5 h-4 w-4' />
              )}
              {t('上传头像')}
            </Button>

            {avatarUrl ? (
              <Button
                type='button'
                variant='ghost'
                size='sm'
                disabled={busy}
                onClick={() => submit('', t('头像已清除'))}
              >
                <Trash2 className='mr-1.5 h-4 w-4' />
                {t('清除')}
              </Button>
            ) : null}
          </div>

          <p className='text-muted-foreground text-xs'>
            {t('支持 PNG / JPEG / WebP，不超过 {{n}} KB', { n: maxSizeKB })}
          </p>
        </div>
      </div>

      <input
        ref={inputRef}
        type='file'
        accept='image/png,image/jpeg,image/webp'
        className='hidden'
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void handlePick(file)
          e.target.value = ''
        }}
      />
    </div>
  )
}
