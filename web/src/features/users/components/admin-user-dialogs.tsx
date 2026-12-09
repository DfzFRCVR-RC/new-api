import { Loader2 } from 'lucide-react'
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

type Props = {
  open: boolean
  onOpenChange: (v: boolean) => void
  userId: number
  username: string
  onDone: () => void
}

/** 管理员：修改用户名 */
export function AdminChangeUsernameDialog({ open, onOpenChange, userId, username, onDone }: Props) {
  const { t } = useTranslation()
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) setValue('')
  }, [open])

  const submit = async () => {
    const v = value.trim()
    if (!v) {
      toast.error(t('请输入新用户名'))
      return
    }
    setBusy(true)
    try {
      const res = await api.post('/api/user/username/change', {
        user_id: userId,
        new_username: v,
      })
      const body = res.data as { success?: boolean; message?: string }
      if (body.success === false) {
        toast.error(body.message || t('修改失败'))
        return
      }
      toast.success(t('用户名已修改'))
      onOpenChange(false)
      onDone()
    } catch (err) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        t('修改失败')
      toast.error(msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>{t('修改用户名')}</DialogTitle>
        </DialogHeader>
        <div className='space-y-3 py-2'>
          <p className='text-muted-foreground text-xs'>
            {t('当前用户名：')}
            <span className='font-mono'>{username}</span>
          </p>
          <div className='space-y-1.5'>
            <Label className='text-xs'>{t('新用户名')}</Label>
            <Input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={t('3-20 位，支持中文/字母/数字/_-。')}
              maxLength={20}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)} disabled={busy}>
            {t('取消')}
          </Button>
          <Button onClick={() => void submit()} disabled={busy}>
            {busy ? <Loader2 className='h-4 w-4 animate-spin' /> : t('保存')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** 管理员：设置 / 清除用户头像 */
export function AdminSetAvatarDialog({ open, onOpenChange, userId, username, onDone }: Props) {
  const { t } = useTranslation()
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [current, setCurrent] = useState('')

  useEffect(() => {
    if (!open) return
    setValue('')
    void (async () => {
      try {
        const res = await api.get(`/api/user/${userId}`, { skipErrorHandler: true })
        const d = (res.data as { data?: { setting?: string } })?.data
        let av = ''
        if (d?.setting) {
          try {
            av = (JSON.parse(d.setting) as { avatar?: string }).avatar ?? ''
          } catch {
            av = ''
          }
        }
        setCurrent(av)
      } catch {
        setCurrent('')
      }
    })()
  }, [open, userId])

  const submit = async (avatar: string) => {
    setBusy(true)
    try {
      const res = await api.post('/api/user/avatar/set', { user_id: userId, avatar })
      const body = res.data as { success?: boolean; message?: string }
      if (body.success === false) {
        toast.error(body.message || t('操作失败'))
        return
      }
      toast.success(avatar ? t('头像已设置') : t('头像已清除'))
      onOpenChange(false)
      onDone()
    } catch (err) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        t('操作失败')
      toast.error(msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{t('设置头像')}</DialogTitle>
        </DialogHeader>
        <div className='space-y-3 py-2'>
          <p className='text-muted-foreground text-xs'>
            {t('用户：')}
            <span className='font-mono'>{username}</span>
            {current ? (
              <>
                {' '}
                · {t('当前已设置头像')}
              </>
            ) : null}
          </p>

          {current ? (
            <div className='flex items-center gap-3 rounded-md border p-2'>
              <img
                src={current}
                alt=''
                className='h-10 w-10 rounded-full object-cover'
                onError={(e) => {
                  ;(e.target as HTMLImageElement).style.display = 'none'
                }}
              />
              <span className='text-muted-foreground flex-1 truncate text-xs'>{current}</span>
            </div>
          ) : null}

          <div className='space-y-1.5'>
            <Label className='text-xs'>{t('头像图片直链')}</Label>
            <Input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={t('https://…/avatar.png，留空并点「清除」可移除')}
            />
          </div>
        </div>
        <DialogFooter className='gap-2'>
          <Button variant='outline' onClick={() => onOpenChange(false)} disabled={busy}>
            {t('取消')}
          </Button>
          {current ? (
            <Button variant='ghost' disabled={busy} onClick={() => void submit('')}>
              {t('清除头像')}
            </Button>
          ) : null}
          <Button onClick={() => void submit(value.trim())} disabled={busy}>
            {busy ? <Loader2 className='h-4 w-4 animate-spin' /> : t('保存')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
