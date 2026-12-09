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
  glass_theme: boolean
  glass_accent: string
  glass_radius: number
  background_image: string
  background_opacity: number
  background_blur: number
  background_fixed: boolean
  font_url: string
  font_name: string
}

export function AppearanceSection({ defaults }: { defaults: AppearanceValues }) {
  const { t } = useTranslation()
  const updateOption = useUpdateOption()

  const [glassTheme, setGlassTheme] = useState(defaults.glass_theme ?? false)
  const [accent, setAccent] = useState(defaults.glass_accent || '#007AFF')
  const [radius, setRadius] = useState(String(defaults.glass_radius ?? 28))
  const [bg, setBg] = useState(defaults.background_image ?? '')
  const [opacity, setOpacity] = useState(String(defaults.background_opacity ?? 1))
  const [blur, setBlur] = useState(String(defaults.background_blur ?? 0))
  const [fixed, setFixed] = useState(defaults.background_fixed ?? true)
  const [fontUrl, setFontUrl] = useState(defaults.font_url ?? '')
  const [fontName, setFontName] = useState(defaults.font_name ?? '')

  useEffect(() => {
    setGlassTheme(defaults.glass_theme ?? false)
    setAccent(defaults.glass_accent || '#007AFF')
    setRadius(String(defaults.glass_radius ?? 28))
    setBg(defaults.background_image ?? '')
    setOpacity(String(defaults.background_opacity ?? 1))
    setBlur(String(defaults.background_blur ?? 0))
    setFixed(defaults.background_fixed ?? true)
    setFontUrl(defaults.font_url ?? '')
    setFontName(defaults.font_name ?? '')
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
      await updateOption.mutateAsync({ key: 'glass.enabled', value: glassTheme, silent: true } as never)
      await updateOption.mutateAsync({ key: 'glass.accent', value: accent, silent: true } as never)
      await updateOption.mutateAsync({ key: 'glass.radius', value: Number(radius) || 28, silent: true } as never)
      await updateOption.mutateAsync({ key: 'appearance.background_image', value: bg.trim(), silent: true } as never)
      await updateOption.mutateAsync({ key: 'appearance.background_opacity', value: o, silent: true } as never)
      await updateOption.mutateAsync({ key: 'appearance.background_blur', value: Math.floor(b), silent: true } as never)
      await updateOption.mutateAsync({ key: 'appearance.background_fixed', value: fixed, silent: true } as never)
      await updateOption.mutateAsync({ key: 'appearance.font_url', value: fontUrl.trim(), silent: true } as never)
      await updateOption.mutateAsync({ key: 'appearance.font_name', value: fontName.trim() } as never)
      toast.success(t('已保存，刷新页面生效'))
    } catch {
      toast.error(t('保存失败'))
    }
  }

  return (
    <SettingsSection title={t('外观自定义')}>
      <div className='space-y-6'>
        <div className='flex items-start justify-between gap-4 rounded-lg border p-3'>
          <div className='space-y-1'>
            <Label className='text-sm font-medium'>{t('液态玻璃主题')}</Label>
            <p className='text-muted-foreground text-xs'>
              {t('启用后界面改为半透明玻璃风格（iOS 蓝）。默认关闭，保持原生外观')}
            </p>
          </div>
          <Switch checked={glassTheme} onCheckedChange={setGlassTheme} />
        </div>

        {glassTheme ? (
          <div className='space-y-3 rounded-lg border p-3'>
            <div className='space-y-2'>
              <Label className='text-sm'>{t('主色调')}</Label>
              <div className='flex flex-wrap items-center gap-2'>
                {[
                  { name: t('iOS 蓝'), color: '#007AFF' },
                  { name: t('粉'), color: '#FF6B9D' },
                  { name: t('紫'), color: '#A855F7' },
                  { name: t('青'), color: '#06B6D4' },
                  { name: t('绿'), color: '#34C759' },
                  { name: t('橙'), color: '#FF9500' },
                  { name: t('红'), color: '#FF3B30' },
                  { name: t('灰'), color: '#8E8E93' },
                ].map((c) => (
                  <button
                    key={c.color}
                    type='button'
                    onClick={() => setAccent(c.color)}
                    title={c.name}
                    className={`h-8 w-8 rounded-full transition-transform ${
                      accent.toLowerCase() === c.color.toLowerCase()
                        ? 'ring-2 ring-offset-2 ring-offset-background scale-110'
                        : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.color, boxShadow: `0 2px 8px ${c.color}55` }}
                  />
                ))}
                <div className='flex items-center gap-1.5'>
                  <input
                    type='color'
                    value={accent}
                    onChange={(e) => setAccent(e.target.value)}
                    className='h-8 w-8 cursor-pointer rounded border-0 bg-transparent p-0'
                  />
                  <Input
                    value={accent}
                    onChange={(e) => setAccent(e.target.value)}
                    className='h-8 w-28 font-mono text-xs'
                    placeholder='#007AFF'
                  />
                </div>
              </div>
            </div>

            <div className='space-y-1.5'>
              <Label className='text-xs'>{t('圆角大小（px）')}</Label>
              <Input
                value={radius}
                onChange={(e) => setRadius(e.target.value)}
                className='h-8 w-24'
                inputMode='numeric'
              />
            </div>
          </div>
        ) : null}

        <div className='space-y-3 border-t pt-4'>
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
            <Label className='text-xs'>{t('字体文件链接')}</Label>
            <Input
              value={fontUrl}
              onChange={(e) => setFontUrl(e.target.value)}
              placeholder={t('支持 woff2 / woff / ttf / otf，留空 = 使用默认字体')}
              className='h-9'
            />
          </div>

          <div className='space-y-1.5'>
            <Label className='text-xs'>{t('字体名称（可选）')}</Label>
            <Input
              value={fontName}
              onChange={(e) => setFontName(e.target.value)}
              placeholder={t('随便起个名字即可，留空自动使用默认名')}
              className='h-9 max-w-xs'
            />
            <p className='text-muted-foreground text-xs'>
              {t('这个名称只是给字体起个标识，不会显示在页面上')}
            </p>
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
