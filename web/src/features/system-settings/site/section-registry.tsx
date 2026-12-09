/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { SystemInfoSection } from '../general/system-info-section'
import { AppearanceSection } from '../maintenance/appearance-section'
import { AvatarSection } from '../maintenance/avatar-section'
import { TelegramBotSection } from '../maintenance/telegram-bot-section'
import { UsernameSection } from '../maintenance/username-section'
import {
  parseHeaderNavModules,
  parseSidebarModulesAdmin,
  serializeHeaderNavModules,
  serializeSidebarModulesAdmin,
} from '../maintenance/config'
import { HeaderNavigationSection } from '../maintenance/header-navigation-section'
import { NoticeSection } from '../maintenance/notice-section'
import { SidebarModulesSection } from '../maintenance/sidebar-modules-section'
import type { SiteSettings } from '../types'
import { createSectionRegistry } from '../utils/section-registry'


/** 把字符串/布尔/数字安全转成布尔 */
function toBool(v: unknown, fallback: boolean): boolean {
  if (typeof v === 'boolean') return v
  if (typeof v === 'number') return v !== 0
  if (typeof v === 'string') {
    const s = v.trim().toLowerCase()
    if (s === 'true' || s === '1') return true
    if (s === 'false' || s === '0' || s === '') return false
  }
  return fallback
}

/** 把字符串/数字安全转成数字 */
function toNum(v: unknown, fallback: number): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v)
    if (Number.isFinite(n)) return n
  }
  return fallback
}

/** 转成字符串 */
function toStr(v: unknown, fallback = ''): string {
  if (typeof v === 'string') return v
  if (v === null || v === undefined) return fallback
  return String(v)
}

const SITE_SECTIONS = [
  {
    id: 'telegram-bot',
    titleKey: 'Telegram 机器人',
    build: (settings: SiteSettings) => (
      <TelegramBotSection
        defaults={{
          enabled: toBool(settings['telegram_bot.enabled'], false),
          token: toStr(settings['telegram_bot.token']),
          public: toBool(settings['telegram_bot.public'], false),
          login_enabled: toBool(settings['telegram_bot.login_enabled'], false),
        }}
      />
    ),
  },
  {
    id: 'username',
    titleKey: '用户名修改',
    build: (settings: SiteSettings) => (
      <UsernameSection
        defaults={{
          allow_user_apply: toBool(settings['username.allow_user_apply'], true),
          allow_admin_direct: toBool(settings['username.allow_admin_direct'], true),
          min_length: toNum(settings['username.min_length'], 3),
          max_length: toNum(settings['username.max_length'], 20),
          allow_user_withdraw: toBool(settings['username.allow_user_withdraw'], true),
          notify_on_review: toBool(settings['username.notify_on_review'], false),
        }}
      />
    ),
  },
  {
    id: 'appearance',
    titleKey: '外观自定义',
    build: (settings: SiteSettings) => (
      <AppearanceSection
        defaults={{
          glass_theme: toBool(settings['glass.enabled'], false),
          glass_accent: toStr(settings['glass.accent']) || '#007AFF',
          glass_radius: toNum(settings['glass.radius'], 28),
          background_image: toStr(settings['appearance.background_image']),
          background_opacity: toNum(settings['appearance.background_opacity'], 1),
          background_blur: toNum(settings['appearance.background_blur'], 0),
          background_fixed: toBool(settings['appearance.background_fixed'], true),
          font_url: toStr(settings['appearance.font_url']),
          font_name: toStr(settings['appearance.font_name']),
        }}
      />
    ),
  },
  {
    id: 'avatar',
    titleKey: '头像设置',
    build: (settings: SiteSettings) => (
      <AvatarSection
        defaults={{
          'avatar.enabled': toBool(settings['avatar.enabled'], true),
          'avatar.max_size_kb': toNum(settings['avatar.max_size_kb'], 512),
          'avatar.allowed_groups': toStr(settings['avatar.allowed_groups']),
          'avatar.allowed_user_ids': toStr(settings['avatar.allowed_user_ids']),
          'avatar.denied_user_ids': toStr(settings['avatar.denied_user_ids']),
          'avatar.allow_base64': toBool(settings['avatar.allow_base64'], false),
          'avatar.min_role': toNum(settings['avatar.min_role'], 1),
        }}
      />
    ),
  },
  {
    id: 'system-info',
    titleKey: 'System Information',
    build: (settings: SiteSettings) => (
      <SystemInfoSection
        defaultValues={{
          SystemName: settings.SystemName,
          Logo: settings.Logo,
          Footer: settings.Footer,
          About: settings.About,
          HomePageContent: settings.HomePageContent,
          ServerAddress: settings.ServerAddress,
          TaskPublicAddress: settings.TaskPublicAddress,
          general_setting: {
            docs_link: settings['general_setting.docs_link'],
          },
          legal: {
            user_agreement: settings['legal.user_agreement'],
            privacy_policy: settings['legal.privacy_policy'],
          },
        }}
      />
    ),
  },
  {
    id: 'notice',
    titleKey: 'System Notice',
    build: (settings: SiteSettings) => (
      <NoticeSection defaultValue={settings.Notice ?? ''} />
    ),
  },
  {
    id: 'header-navigation',
    titleKey: 'Header navigation',
    build: (settings: SiteSettings) => {
      const headerNavConfig = parseHeaderNavModules(settings.HeaderNavModules)
      const headerNavSerialized = serializeHeaderNavModules(headerNavConfig)
      return (
        <HeaderNavigationSection
          config={headerNavConfig}
          initialSerialized={headerNavSerialized}
        />
      )
    },
  },
  {
    id: 'sidebar-modules',
    titleKey: 'Sidebar modules',
    build: (settings: SiteSettings) => {
      const sidebarConfig = parseSidebarModulesAdmin(
        settings.SidebarModulesAdmin
      )
      const sidebarSerialized = serializeSidebarModulesAdmin(sidebarConfig)
      return (
        <SidebarModulesSection
          config={sidebarConfig}
          initialSerialized={sidebarSerialized}
        />
      )
    },
  },
] as const

export type SiteSectionId = (typeof SITE_SECTIONS)[number]['id']

const siteRegistry = createSectionRegistry<SiteSectionId, SiteSettings>({
  sections: SITE_SECTIONS,
  defaultSection: 'system-info',
  basePath: '/system-settings/site',
  urlStyle: 'path',
})

export const SITE_SECTION_IDS = siteRegistry.sectionIds
export const SITE_DEFAULT_SECTION = siteRegistry.defaultSection
export const getSiteSectionNavItems = siteRegistry.getSectionNavItems
export const getSiteSectionContent = siteRegistry.getSectionContent
export const getSiteSectionMeta = siteRegistry.getSectionMeta
