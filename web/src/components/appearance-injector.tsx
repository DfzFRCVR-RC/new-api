import { useEffect } from 'react'

import { useSystemConfigStore } from '@/stores/system-config-store'

const STYLE_ID = 'custom-appearance-style'
const FONT_STYLE_ID = 'custom-font-face'

/**
 * 把管理员配置的外观（背景图 / 字体文件）注入到页面。
 * 全部为空时不产生任何副作用，保持原样。
 */
export function AppearanceInjector() {
  const config = useSystemConfigStore((s) => s.config)
  const ap = config.appearance
  const glassOn = config.glassTheme
  const glassAccent = config.glassAccent
  const glassRadius = config.glassRadius

  // 液态玻璃主题开关
  useEffect(() => {
    const html = document.documentElement
    if (glassOn) html.setAttribute('data-glass', 'on')
    else html.removeAttribute('data-glass')
  }, [glassOn])

  // 主色与圆角
  useEffect(() => {
    if (!glassOn) return
    const html = document.documentElement
    const accent = (glassAccent || '').trim()

    if (/^#[0-9a-fA-F]{6}$/.test(accent)) {
      html.style.setProperty('--glass-primary', accent)
      // 生成浅色版（选中态背景用）
      const r = parseInt(accent.slice(1, 3), 16)
      const g = parseInt(accent.slice(3, 5), 16)
      const b = parseInt(accent.slice(5, 7), 16)
      html.style.setProperty('--glass-primary-soft', `rgba(${r},${g},${b},0.14)`)
      html.style.setProperty('--glass-primary-mid', `rgba(${r},${g},${b},0.20)`)
    } else {
      html.style.removeProperty('--glass-primary')
      html.style.removeProperty('--glass-primary-soft')
      html.style.removeProperty('--glass-primary-mid')
    }

    if (glassRadius && glassRadius > 0) {
      html.style.setProperty('--glass-radius', `${glassRadius}px`)
      html.style.setProperty('--glass-radius-sm', `${Math.round(glassRadius * 0.7)}px`)
    } else {
      html.style.removeProperty('--glass-radius')
      html.style.removeProperty('--glass-radius-sm')
    }
  }, [glassOn, glassAccent, glassRadius])

  useEffect(() => {
    if (!ap) return

    // ---- 字体 ----
    let fontStyle = document.getElementById(FONT_STYLE_ID) as HTMLStyleElement | null
    if (!fontStyle) {
      fontStyle = document.createElement('style')
      fontStyle.id = FONT_STYLE_ID
      document.head.appendChild(fontStyle)
    }

    const fontUrl = (ap.font_url || '').trim()
    const fontName = (ap.font_name || '').trim() || 'CustomSiteFont'

    if (fontUrl) {
      const fmt = /\.otf(\?|$)/i.test(fontUrl)
        ? 'opentype'
        : /\.ttf(\?|$)/i.test(fontUrl)
          ? 'truetype'
          : 'woff2'
      fontStyle.textContent = `
        @font-face {
          font-family: "${fontName}";
          src: url("${fontUrl.replace(/"/g, '\\"')}") format("${fmt}");
          font-display: swap;
        }
      `
    } else {
      fontStyle.textContent = ''
    }

    // ---- 背景 + 字体应用 ----
    let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null
    if (!style) {
      style = document.createElement('style')
      style.id = STYLE_ID
      document.head.appendChild(style)
    }

    const rules: string[] = []

    const bg = (ap.background_image || '').trim()

    // 标记：有自定义背景图时，玻璃主题的背景让位
    if (bg) document.documentElement.setAttribute('data-bg', 'custom')
    else document.documentElement.removeAttribute('data-bg')

    if (bg) {
      const opacity =
        typeof ap.background_opacity === 'number' ? ap.background_opacity : 1
      const fixed = ap.background_fixed !== false
      const blur = typeof ap.background_blur === 'number' ? ap.background_blur : 0
      // 单独一层固定定位的图，铺在所有内容下面；内容层不加 z-index，
      // 避免被 bg-background 之类的不透明底色盖住。
      rules.push(`
        html, html body {
          background-color: transparent !important;
          background-image: none !important;
        }
        #custom-bg-layer {
          position: fixed;
          inset: 0;
          z-index: 0;
          background-image: url("${bg.replace(/"/g, '\\"')}");
          background-size: cover;
          background-position: center;
          background-repeat: no-repeat;
          background-attachment: ${fixed ? 'fixed' : 'scroll'};
          opacity: ${opacity};
          filter: ${blur > 0 ? `blur(${blur}px)` : 'none'};
          pointer-events: none;
        }
        /* 让内容层浮在背景层之上，但不改它们的层叠顺序 */
        html body > #root,
        html body > #app {
          position: relative;
          z-index: 1;
        }
      `)
    }

    if (fontUrl) {
      rules.push(`
        html, body, button, input, textarea, select {
          font-family: "${fontName}", ui-sans-serif, system-ui, sans-serif !important;
        }
      `)
    }

    style.textContent = rules.join('\n')

    // 单独的背景层，挂在 body 第一位，内容层用 z-index 1 压上去
    let layer = document.getElementById('custom-bg-layer')
    if (bg && !layer) {
      layer = document.createElement('div')
      layer.id = 'custom-bg-layer'
      layer.setAttribute('aria-hidden', 'true')
      document.body.insertBefore(layer, document.body.firstChild)
    } else if (!bg && layer) {
      layer.remove()
    }
  }, [
    ap?.background_image,
    ap?.background_opacity,
    ap?.background_blur,
    ap?.background_fixed,
    ap?.font_url,
    ap?.font_name,
  ])

  return null
}
