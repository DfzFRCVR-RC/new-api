import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

import { SettingsSection } from '../components/settings-section'
import { useUpdateOption } from '../hooks/use-update-option'

export type AppearanceValues = {
  background_image: string
  background_opacity: number
  background_blur: number
  background_fixed: boolean
  font_family: string
  font_url: string
  font_weight: string
}

export function AppearanceSection({ defaults }: { defaults: AppearanceValues }) {
  const { t } = useTranslation()
  const updateOption = useUpdateOption()

  const [bg, setBg] = useState(defaults.background_image ?? '')
  const [opacity, setOpacity] = useState(String(defaults.background_opacity ?? 1))
  const [blur, setBlur] = useState(String(defaults.background_blur ?? 0))
  const [fixed, setFixed] = useState(defaults.background_fixed ?? true)
  const [family, setFamily] = useState(defaults.font_family ?? '')
  const [fontUrl, setFontUrl] = useState(defaults.font_url ?? '')
  const [weight, setWeight] = useState(defaults.font_weight ?? '')

  useEffect(() => {
    setBg(defaults.background_image ?? '')
    setOpacity(String(defaults.background_opacity ?? 1))
    setBlur(String(defaults.background_blur ?? 0))
    setFixed(defaults.background_fixed ?? true)
    setFamily(defaults.font_family ?? '')
    setFontUrl(defaults.font_url ?? '')
    setWeight(defaults.font_weight ?? '')
  }, [defaults])

  const save = async () => {
    const o = Number(opacity)
    const b = Number(blur)
    if (!Number.isFinite(o) || o < 0 || o > 1) {
      toast.error(t('不透明度需在 0 到 1 之间'))
      return
    }
    if (!Number.isFinite(b) || b < 0) {
      toast.error(t('模糊半径必须是非负数'))
      return
    }
    try {
      await updateOption.mutateAsync({ key: 'appearance.background_image', value: bg.trim() })
      await updateOption.mutateAsync({ key: 'appearance.background_opacity', value: o })
      await updateOption.mutateAsync({ key: 'appearance.background_blur', value: Math.floor(b) })
      await updateOption.mutateAsync({ key: 'appearance.background_fixed', value: fixed })
      await updateOption.mutateAsync({ key: 'appearance.font_family', value: family.trim() })
      await updateOption.mutateAsync({ key: 'appearance.font_url', value: fontUrl.trim() })
      await updateOption.mutateAsync({ key: 'appearance.font_weight', value: weight.trim() })
      toast.success(t('已保存，刷新页面生效'))
    } catch {
      toast.error(t('保存失败'))
    }
  }

  return (
    <SettingsSection title={t('外观自定义')}>
      <div className='space-y-6'>
        <div className='space-y-3'>
          <p className='text-sm font-medium'>{t('背景图')}</p>

          <div className='space-y-1.5'>
            <Label className='text-xs'>{t('背景图链接')}</Label>
            <Input
              value={bg}
              onChange={(e) => setBg(e.target.value)}
              placeholder={t('留空 = 不设置，如 https://…/bg.jpg')}
              className='h-9'
            />
          </div>

          <div className='flex flex-wrap gap-4'>
            <div className='space-y-1.5'>
              <Label className='text-xs'>{t('不透明度（0-1）')}</Label>
              <Input
                value={opacity}
                onChange={(e) => setOpacity(e.target.value)}
                className='h-9 w-28'
                inputMode='decimal'
              />
            </div>
            <div className='space-y-1.5'>
              <Label className='text-xs'>{t('模糊半径（px）')}</Label>
              <Input
                value={blur}
                onChange={(e) => setBlur(e.target.value)}
                className='h-9 w-28'
                inputMode='numeric'
              />
            </div>
            <div className='flex items-end gap-2 pb-2'>
              <Switch checked={fixed} onCheckedChange={setFixed} />
              <Label className='text-xs'>{t('固定背景（不随滚动）')}</Label>
            </div>
          </div>
        </div>

        <div className='space-y-3 border-t pt-4'>
          <p className='text-sm font-medium'>{t('字体')}</p>

          <div className='space-y-1.5'>
            <Label className='text-xs'>{t('字体文件链接（woff2 / woff / ttf）')}</Label>
            <Input
              value={fontUrl}
              onChange={(e) => setFontUrl(e.target.value)}
              placeholder={t('留空 = 使用默认字体')}
              className='h-9'
            />
          </div>

          <div className='space-y-1.5'>
            <Label className='text-xs'>{t('字体族名（font-family）')}</Label>
            <Input
              value={family}
              onChange={(e) => setFamily(e.target.value)}
              placeholder={t('如 "Noto Sans SC", sans-serif')}
              className='h-9'
            />
          </div>

          <div className='space-y-1.5'>
            <Label className='text-xs'>{t('字体粗细（可选）')}</Label>
            <Input
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder={t('如 400 / 500 / normal')}
              className='h-9 w-40'
            />
          </div>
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
