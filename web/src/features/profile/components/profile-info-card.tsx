import { Loader2, Pencil } from 'lucide-react'
import { useState } from 'react'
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
import { api } from '@/lib/api'

import type { UserProfile } from '../types'

interface Props {
  profile: UserProfile | null
  onUpdated: () => void
}

export function ProfileInfoCard({ profile, onUpdated }: Props) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  const current = profile?.display_name || ''

  const openEdit = () => {
    setName(current)
    setOpen(true)
  }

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
      setOpen(false)
      return
    }
    setBusy(true)
    try {
      const res = await api.put('/api/user/self', { display_name: v })
      const body = res.data as { success?: boolean; message?: string }
      if (body.success === false) {
        toast.error(body.message || t('Update failed'))
        return
      }
      toast.success(t('显示名已更新'))
      setOpen(false)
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
    <>
      <div className='flex items-center justify-between gap-3'>
        <div className='min-w-0'>
          <p className='text-sm'>
            <span className='text-muted-foreground'>{t('当前显示名：')}</span>
            <span className='font-medium'>{current || '—'}</span>
          </p>
          <p className='text-muted-foreground mt-1 text-xs'>
            {t('用户名（登录用）不可修改，这里改的是显示名')}
          </p>
        </div>
        <Button type='button' size='sm' variant='outline' onClick={openEdit}>
          <Pencil className='mr-1.5 h-3.5 w-3.5' />
          {t('修改')}
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>{t('修改显示名')}</DialogTitle>
          </DialogHeader>
          <div className='space-y-2 py-2'>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('最多 20 个字符')}
              maxLength={20}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !busy) void save()
              }}
            />
            <p className='text-muted-foreground text-xs'>
              {t('已输入 {{n}} / 20', { n: [...name].length })}
            </p>
          </div>
          <DialogFooter>
            <Button variant='outline' onClick={() => setOpen(false)} disabled={busy}>
              {t('取消')}
            </Button>
            <Button onClick={() => void save()} disabled={busy}>
              {busy ? <Loader2 className='h-4 w-4 animate-spin' /> : t('保存')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
