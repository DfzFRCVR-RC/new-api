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

const SITE_SECTIONS = [
  {
    id: 'username',
    titleKey: '用户名修改',
    build: (settings: SiteSettings) => (
      <UsernameSection
        defaults={{
          allow_user_apply: (settings['username.allow_user_apply'] as unknown as boolean) ?? true,
          allow_admin_direct:
            (settings['username.allow_admin_direct'] as unknown as boolean) ?? true,
          min_length: (settings['username.min_length'] as unknown as number) ?? 3,
          max_length: (settings['username.max_length'] as unknown as number) ?? 20,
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
          background_image: (settings['appearance.background_image'] as unknown as string) ?? '',
          background_opacity:
            (settings['appearance.background_opacity'] as unknown as number) ?? 1,
          background_blur: (settings['appearance.background_blur'] as unknown as number) ?? 0,
          background_fixed:
            (settings['appearance.background_fixed'] as unknown as boolean) ?? true,
          font_url: (settings['appearance.font_url'] as unknown as string) ?? '',
          font_name: (settings['appearance.font_name'] as unknown as string) ?? '',
        }}
      />
    ),
  },
  {
    id: 'avatar',
    titleKey: 'Avatar Settings',
    build: (settings: SiteSettings) => (
      <AvatarSection
        defaults={{
          'avatar.enabled': settings['avatar.enabled'] as unknown as boolean,
          'avatar.max_size_kb': settings['avatar.max_size_kb'] as unknown as number,
          'avatar.allowed_groups': (settings['avatar.allowed_groups'] as unknown as string) ?? '',
          'avatar.allowed_user_ids': (settings['avatar.allowed_user_ids'] as unknown as string) ?? '',
          'avatar.denied_user_ids': (settings['avatar.denied_user_ids'] as unknown as string) ?? '',
          'avatar.allow_base64': settings['avatar.allow_base64'] as unknown as boolean,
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
