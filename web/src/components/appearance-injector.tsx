import { useEffect } from 'react'

import { useSystemConfig } from '@/stores/system-config-store'

const STYLE_ID = 'custom-appearance-style'
const LINK_ID = 'custom-font-link'

type Appearance = {
  background_image?: string
  background_opacity?: number
  background_blur?: number
  background_fixed?: boolean
  font_family?: string
  font_url?: string
  font_weight?: string
}

/**
 * 把管理员配置的外观（背景图 / 字体）注入到页面。
 * 全部为空时不产生任何副作用，保持原样。
 */
export function AppearanceInjector() {
  const config = useSystemConfig() as unknown as { appearance?: Appearance }
  const ap = config?.appearance

  useEffect(() => {
    if (!ap) return

    // ---- 字体文件 ----
    const fontUrl = (ap.font_url || '').trim()
    let link = document.getElementById(LINK_ID) as HTMLLinkElement | null
    if (fontUrl) {
      if (!link) {
        link = document.createElement('link')
        link.id = LINK_ID
        link.rel = 'stylesheet'
        document.head.appendChild(link)
      }
      if (link.href !== fontUrl) link.href = fontUrl
    } else if (link) {
      link.remove()
    }

    // ---- 样式 ----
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

    const family = (ap.font_family || '').trim()
    const weight = (ap.font_weight || '').trim()
    if (family || weight) {
      const decl: string[] = []
      if (family) decl.push(`font-family: ${family} !important;`)
      if (weight) decl.push(`font-weight: ${weight} !important;`)
      rules.push(`
        html, body, button, input, textarea, select {
          ${decl.join('\n')}
        }
      `)
    }

    style.textContent = rules.join('\n')
  }, [
    ap?.background_image,
    ap?.background_opacity,
    ap?.background_blur,
    ap?.background_fixed,
    ap?.font_family,
    ap?.font_url,
    ap?.font_weight,
  ])

  return null
}
