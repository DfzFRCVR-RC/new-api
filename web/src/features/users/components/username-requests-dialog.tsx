import { Check, Loader2, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'

interface Row {
  id: number
  user_id: number
  old_username: string
  new_username: string
  reason: string
  created_at: number
}

export function UsernameRequestsDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const { t } = useTranslation()
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(false)
  const [notes, setNotes] = useState<Record<number, string>>({})
  const [busyId, setBusyId] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.get('/api/user/username/requests', { skipErrorHandler: true })
      setRows((res.data as { data?: Row[] }).data ?? [])
    } catch {
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (open) void load()
  }, [open, load])

  const review = async (id: number, approve: boolean) => {
    setBusyId(id)
    try {
      const res = await api.post('/api/user/username/review', {
        id,
        approve,
        review_note: notes[id] ?? '',
      })
      const body = res.data as { success?: boolean; message?: string }
      if (body.success === false) {
        toast.error(body.message || t('操作失败'))
        return
      }
      toast.success(approve ? t('已通过') : t('已拒绝'))
      void load()
    } catch (err) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        t('操作失败')
      toast.error(msg)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>{t('用户名修改申请')}</DialogTitle>
        </DialogHeader>

        <div className='max-h-[60vh] space-y-3 overflow-y-auto py-2'>
          {loading ? (
            <div className='text-muted-foreground flex items-center gap-2 text-sm'>
              <Loader2 className='h-4 w-4 animate-spin' />
              {t('加载中…')}
            </div>
          ) : rows.length === 0 ? (
            <p className='text-muted-foreground text-sm'>{t('暂无待审批申请')}</p>
          ) : (
            rows.map((r) => (
              <div key={r.id} className='rounded-lg border p-3'>
                <div className='flex flex-wrap items-center gap-2 text-sm'>
                  <span className='font-mono'>{r.old_username}</span>
                  <span className='text-muted-foreground'>→</span>
                  <span className='font-mono font-medium'>{r.new_username}</span>
                  <span className='text-muted-foreground text-xs'>#{r.user_id}</span>
                </div>
                {r.reason ? (
                  <p className='text-muted-foreground mt-1 text-xs'>
                    {t('理由')}：{r.reason}
                  </p>
                ) : null}
                <div className='mt-2 flex flex-wrap gap-2'>
                  <Input
                    value={notes[r.id] ?? ''}
                    onChange={(e) => setNotes((p) => ({ ...p, [r.id]: e.target.value }))}
                    placeholder={t('审批备注（可选）')}
                    className='h-8 max-w-xs text-xs'
                    maxLength={200}
                  />
                  <Button size='sm' disabled={busyId === r.id} onClick={() => void review(r.id, true)}>
                    {busyId === r.id ? (
                      <Loader2 className='mr-1 h-3.5 w-3.5 animate-spin' />
                    ) : (
                      <Check className='mr-1 h-3.5 w-3.5' />
                    )}
                    {t('通过')}
                  </Button>
                  <Button
                    size='sm'
                    variant='outline'
                    disabled={busyId === r.id}
                    onClick={() => void review(r.id, false)}
                  >
                    <X className='mr-1 h-3.5 w-3.5' />
                    {t('拒绝')}
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
