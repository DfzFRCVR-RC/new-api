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
import { SettingsPage } from '../components/settings-page'
import type { SiteSettings } from '../types'
import {
  SITE_DEFAULT_SECTION,
  getSiteSectionContent,
  getSiteSectionMeta,
} from './section-registry.tsx'

const defaultSiteSettings: SiteSettings = {
  Notice: '',
  SystemName: 'New API',
  Logo: '',
  Footer: '',
  About: '',
  HomePageContent: '',
  ServerAddress: '',
  TaskPublicAddress: '',
  'general_setting.docs_link': '',
  'legal.user_agreement': '',
  'legal.privacy_policy': '',
  HeaderNavModules: '',
  SidebarModulesAdmin: '',
  // 头像设置
  'avatar.enabled': true,
  'avatar.max_size_kb': 512,
  'avatar.allowed_groups': '',
  'avatar.allowed_user_ids': '',
  'avatar.denied_user_ids': '',
  'avatar.allow_base64': false,
  'avatar.min_role': 1,
  // 用户名设置
  'username.allow_user_apply': true,
  'username.allow_admin_direct': true,
  'username.min_length': 3,
  'username.max_length': 20,
  'username.allow_user_withdraw': true,
  'username.notify_on_review': false,
  // 外观设置
  'telegram_bot.enabled': false,
  'telegram_bot.token': '',
  'telegram_bot.public': false,
  'telegram_bot.login_enabled': false,
  'glass.enabled': false,
  'glass.accent': '#007AFF',
  'glass.radius': 28,
  'appearance.background_image': '',
  'appearance.background_opacity': 1,
  'appearance.background_blur': 0,
  'appearance.background_fixed': true,
  'appearance.font_url': '',
  'appearance.font_name': '',
}

export function SiteSettings() {
  return (
    <SettingsPage
      routePath='/_authenticated/system-settings/site/$section'
      defaultSettings={defaultSiteSettings}
      defaultSection={SITE_DEFAULT_SECTION}
      getSectionContent={getSiteSectionContent}
      getSectionMeta={getSiteSectionMeta}
    />
  )
}
