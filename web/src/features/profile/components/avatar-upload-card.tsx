import { Loader2, Pencil, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { getUserAvatarFallback, getUserAvatarStyle, getUserAvatarUrl } from '@/lib/avatar'

import type { UserProfile } from '../types'

interface Props {
  profile: UserProfile | null
  onUpdated: () => void
}

export function AvatarUploadCard({ profile, onUpdated }: Props) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)

  const avatarUrl = getUserAvatarUrl(profile)
  const name = profile?.display_name || profile?.username || ''
  const fallback = getUserAvatarFallback(name)
  const fallbackStyle = getUserAvatarStyle(name)

  const submit = async (value: string, okMsg: string) => {
    setBusy(true)
    try {
      const res = await api.put('/api/user/setting', {
        notify_type: 'email',
        quota_warning_threshold: 0,
        accept_unset_model_ratio_model: false,
        record_ip_log: false,
        avatar: value,
      })
      const body = res.data as { success?: boolean; message?: string }
      if (body.success === false) {
        toast.error(body.message || t('Update failed'))
        return
      }
      toast.success(okMsg)
      setEditing(false)
      setDraft('')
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

  const openEdit = () => {
    setDraft('')
    setEditing(true)
  }

  const doSave = () => {
    const v = draft.trim()
    if (!v) {
      toast.error(t('请填写图片链接'))
      return
    }
    if (!/^https?:\/\//i.test(v)) {
      toast.error(t('请填写 http:// 或 https:// 开头的图片链接'))
      return
    }
    void submit(v, t('头像已更新'))
  }

  return (
    <>
      <div className='flex items-center gap-4'>
        <Avatar className='size-14'>
          {avatarUrl ? (
            <AvatarImage src={avatarUrl} alt={name} className='object-cover' />
          ) : null}
          <AvatarFallback className='text-base font-semibold text-white' style={fallbackStyle}>
            {fallback}
          </AvatarFallback>
        </Avatar>

        <div className='flex flex-wrap gap-2'>
          <Button type='button' size='sm' variant='outline' onClick={openEdit}>
            <Pencil className='mr-1.5 h-3.5 w-3.5' />
            {avatarUrl ? t('更换头像') : t('设置头像')}
          </Button>
          {avatarUrl ? (
            <Button
              type='button'
              size='sm'
              variant='ghost'
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 className='mr-1.5 h-3.5 w-3.5' />
              {t('清除')}
            </Button>
          ) : null}
        </div>
      </div>

      {/* 编辑头像弹窗 */}
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle>{t('设置头像')}</DialogTitle>
          </DialogHeader>
          <div className='space-y-3 py-2'>
            <p className='text-muted-foreground text-xs'>
              {t('粘贴图片直链，浏览器会直接加载并本地缓存，不经过本站服务器')}
            </p>
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder='https://…/avatar.png'
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !busy) doSave()
              }}
            />
            {draft.trim() && /^https?:\/\//i.test(draft.trim()) ? (
              <div className='flex items-center gap-2 rounded-md border p-2'>
                <img
                  src={draft.trim()}
                  alt=''
                  className='h-10 w-10 rounded-full object-cover'
                  onError={(e) => {
                    ;(e.target as HTMLImageElement).style.opacity = '0.2'
                  }}
                  onLoad={(e) => {
                    ;(e.target as HTMLImageElement).style.opacity = '1'
                  }}
                />
                <span className='text-muted-foreground flex-1 truncate text-xs'>
                  {t('预览（加载失败会变暗）')}
                </span>
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant='outline' onClick={() => setEditing(false)} disabled={busy}>
              {t('取消')}
            </Button>
            <Button onClick={doSave} disabled={busy}>
              {busy ? <Loader2 className='h-4 w-4 animate-spin' /> : t('保存')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 清除确认 */}
      <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
        <DialogContent className='sm:max-w-sm'>
          <DialogHeader>
            <DialogTitle>{t('清除头像')}</DialogTitle>
          </DialogHeader>
          <p className='text-muted-foreground text-sm'>
            {t('确定要清除头像吗？清除后将显示默认字母头像。')}
          </p>
          <DialogFooter>
            <Button variant='outline' onClick={() => setConfirmClear(false)} disabled={busy}>
              {t('取消')}
            </Button>
            <Button
              variant='destructive'
              disabled={busy}
              onClick={() => {
                setConfirmClear(false)
                void submit('', t('头像已清除'))
              }}
            >
              {busy ? <Loader2 className='h-4 w-4 animate-spin' /> : t('确认清除')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
