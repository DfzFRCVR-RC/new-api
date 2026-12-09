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

  // 液态玻璃主题开关
  useEffect(() => {
    const html = document.documentElement
    if (glassOn) html.setAttribute('data-glass', 'on')
    else html.removeAttribute('data-glass')
  }, [glassOn])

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
    if (bg) {
      const opacity = typeof ap.background_opacity === 'number' ? ap.background_opacity : 1
      const blur = typeof ap.background_blur === 'number' ? ap.background_blur : 0
      const fixed = ap.background_fixed !== false
      rules.push(`
        html body::before {
          content: '';
          position: fixed;
          inset: 0;
          z-index: -1;
          background-image: url("${bg.replace(/"/g, '\\"')}");
          background-size: cover;
          background-position: center;
          background-repeat: no-repeat;
          background-attachment: ${fixed ? 'fixed' : 'scroll'};
          opacity: ${opacity};
          filter: ${blur > 0 ? `blur(${blur}px)` : 'none'};
          pointer-events: none;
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
