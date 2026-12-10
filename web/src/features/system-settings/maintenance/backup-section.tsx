import { Download, Loader2, ShieldAlert, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api } from '@/lib/api'

import { SettingsSection } from '../components/settings-section'

type BackupStatus = {
  supported: boolean
  database_type: string
  min_password: number
  max_upload_mb: number
  counts?: { users: number; channels: number; tokens: number }
}

type BackupManifest = {
  version: number
  created_at: number
  system_name: string
  database_type: string
  table_count: number
}

function formatTime(unix: number): string {
  if (!unix) return '-'
  return new Date(unix * 1000).toLocaleString()
}

export function BackupSection() {
  const { t } = useTranslation()
  const [status, setStatus] = useState<BackupStatus | null>(null)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [exporting, setExporting] = useState(false)

  const [file, setFile] = useState<File | null>(null)
  const [restorePassword, setRestorePassword] = useState('')
  const [manifest, setManifest] = useState<BackupManifest | null>(null)
  const [inspecting, setInspecting] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void (async () => {
      try {
        const res = await api.get('/api/backup/status', {
          skipErrorHandler: true,
          disableDuplicate: true,
        })
        setStatus((res.data as { data?: BackupStatus }).data ?? null)
      } catch {
        setStatus(null)
      }
    })()
  }, [])

  const exportBackup = async () => {
    if (password.length < 6) {
      toast.error(t('口令至少需要 6 位'))
      return
    }
    if (password !== confirmPassword) {
      toast.error(t('两次输入的口令不一致'))
      return
    }
    setExporting(true)
    try {
      const res = await api.post('/api/backup/export', { password }, {
        responseType: 'blob',
        skipErrorHandler: true,
        timeout: 300000,
      })
      const blob = res.data as Blob
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      const stamp = new Date()
        .toISOString()
        .replace(/[:T]/g, '-')
        .slice(0, 19)
      link.href = url
      link.download = `newapi-backup-${stamp}.miaobk`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      toast.success(t('备份已开始下载，请连同口令一起保管好'))
      setPassword('')
      setConfirmPassword('')
    } catch {
      toast.error(t('导出失败，请重试'))
    } finally {
      setExporting(false)
    }
  }

  const inspect = async () => {
    if (!file) {
      toast.error(t('请先选择备份文件'))
      return
    }
    if (restorePassword.length < 6) {
      toast.error(t('口令至少需要 6 位'))
      return
    }
    setInspecting(true)
    setManifest(null)
    try {
      const form = new FormData()
      form.append('file', file)
      form.append('password', restorePassword)
      const res = await api.post('/api/backup/inspect', form, {
        skipErrorHandler: true,
        timeout: 300000,
      })
      const data = (res.data as { data?: BackupManifest }).data
      if (!data) throw new Error('empty')
      setManifest(data)
      toast.success(t('口令正确，可以恢复'))
    } catch {
      toast.error(t('口令错误或文件已损坏'))
    } finally {
      setInspecting(false)
    }
  }

  const restore = async () => {
    if (!file || !manifest) return
    if (confirmText !== 'RESTORE') {
      toast.error(t('请输入 RESTORE 确认'))
      return
    }
    setRestoring(true)
    try {
      const form = new FormData()
      form.append('file', file)
      form.append('password', restorePassword)
      form.append('confirm', 'RESTORE')
      await api.post('/api/backup/restore', form, {
        skipErrorHandler: true,
        timeout: 600000,
      })
      toast.success(t('恢复完成，即将重新登录'))
      setTimeout(() => {
        window.location.href = '/sign-in'
      }, 1500)
    } catch {
      toast.error(t('恢复失败，原数据已保留'))
    } finally {
      setRestoring(false)
    }
  }

  if (status && !status.supported) {
    return (
      <SettingsSection title={t('备份与恢复')}>
        <div className='text-muted-foreground flex items-start gap-2 rounded-lg border p-3 text-sm'>
          <ShieldAlert className='mt-0.5 h-4 w-4 shrink-0' />
          <span>
            {t('当前数据库是')} {status.database_type}
            {t('，自助备份只支持 SQLite。请使用数据库自带的导出工具。')}
          </span>
        </div>
      </SettingsSection>
    )
  }

  return (
    <SettingsSection title={t('备份与恢复')}>
      <div className='space-y-8'>
        {/* ---- 导出 ---- */}
        <div className='space-y-3'>
          <div>
            <p className='text-sm font-medium'>{t('导出备份')}</p>
            <p className='text-muted-foreground mt-1 text-xs'>
              {t('打包整库数据（用户、渠道、密钥、配置、订阅等全部内容），用口令加密后直接下载到本机。')}
              {status?.counts
                ? ` ${t('当前')} ${status.counts.users} ${t('个用户')}、${status.counts.channels} ${t('个渠道')}、${status.counts.tokens} ${t('个密钥')}。`
                : ''}
            </p>
          </div>
          <div className='flex flex-wrap gap-4'>
            <div className='space-y-1.5'>
              <Label className='text-xs'>{t('设置口令')}</Label>
              <Input
                type='password'
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('至少 6 位')}
                className='h-9 w-48'
                autoComplete='new-password'
              />
            </div>
            <div className='space-y-1.5'>
              <Label className='text-xs'>{t('确认口令')}</Label>
              <Input
                type='password'
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t('再输入一次')}
                className='h-9 w-48'
                autoComplete='new-password'
              />
            </div>
          </div>
          <p className='text-muted-foreground text-xs'>
            {t('口令丢了就打不开备份，请和文件分开保存。')}
          </p>
          <Button onClick={() => void exportBackup()} disabled={exporting} className='gap-1.5'>
            {exporting ? (
              <Loader2 className='h-4 w-4 animate-spin' />
            ) : (
              <Download className='h-4 w-4' />
            )}
            {exporting ? t('正在打包…') : t('生成并下载')}
          </Button>
        </div>

        {/* ---- 恢复 ---- */}
        <div className='space-y-3 border-t pt-6'>
          <div>
            <p className='text-sm font-medium'>{t('从备份恢复')}</p>
            <p className='text-muted-foreground mt-1 text-xs'>
              {t('在另一台装了同一项目的机器上上传备份文件，输入当时的口令即可恢复全部配置。恢复前会自动保留一份当前数据。')}
            </p>
          </div>

          <input
            ref={fileInput}
            type='file'
            accept='.miaobk,.bak,.bin,application/octet-stream'
            className='hidden'
            onChange={(e) => {
              const picked = e.target.files?.[0] ?? null
              setFile(picked)
              setManifest(null)
              setConfirmText('')
            }}
          />

          <div className='flex flex-wrap items-center gap-2'>
            <Button variant='outline' onClick={() => fileInput.current?.click()} className='gap-1.5'>
              <Upload className='h-4 w-4' />
              {t('选择备份文件')}
            </Button>
            <span className='text-muted-foreground text-xs'>
              {file ? `${file.name}（${(file.size / 1024 / 1024).toFixed(1)} MB）` : t('尚未选择')}
            </span>
          </div>

          <div className='flex flex-wrap items-end gap-3'>
            <div className='space-y-1.5'>
              <Label className='text-xs'>{t('备份口令')}</Label>
              <Input
                type='password'
                value={restorePassword}
                onChange={(e) => setRestorePassword(e.target.value)}
                placeholder={t('当初设置的口令')}
                className='h-9 w-48'
                autoComplete='off'
              />
            </div>
            <Button
              variant='secondary'
              onClick={() => void inspect()}
              disabled={inspecting || !file}
              className='h-9'
            >
              {inspecting ? t('校验中…') : t('校验口令')}
            </Button>
          </div>

          {manifest ? (
            <div className='space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm'>
              <p className='font-medium'>{t('备份信息')}</p>
              <dl className='text-muted-foreground grid grid-cols-2 gap-1 text-xs'>
                <dt>{t('站点名称')}</dt>
                <dd>{manifest.system_name || '-'}</dd>
                <dt>{t('备份时间')}</dt>
                <dd>{formatTime(manifest.created_at)}</dd>
                <dt>{t('数据表数量')}</dt>
                <dd>{manifest.table_count}</dd>
                <dt>{t('数据库类型')}</dt>
                <dd>{manifest.database_type}</dd>
              </dl>
              <p className='text-xs text-amber-600 dark:text-amber-500'>
                {t('恢复会覆盖当前全部数据，且不可撤销。')}
              </p>
              <div className='flex flex-wrap items-end gap-3 pt-1'>
                <div className='space-y-1.5'>
                  <Label className='text-xs'>{t('输入 RESTORE 确认')}</Label>
                  <Input
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder='RESTORE'
                    className='h-9 w-40 font-mono'
                  />
                </div>
                <Button
                  variant='destructive'
                  onClick={() => void restore()}
                  disabled={restoring || confirmText !== 'RESTORE'}
                >
                  {restoring ? t('恢复中…') : t('开始恢复')}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </SettingsSection>
  )
}
