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
import { Settings } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { TitledCard } from '@/components/ui/titled-card'

import type { UserProfile } from '../types'
import { AvatarUploadCard } from './avatar-upload-card'
import { CollapsibleSection } from './collapsible-section'
import { ProfileInfoCard } from './profile-info-card'
import { TelegramBindCard } from './telegram-bind-card'
import { SudoModeCard } from './sudo-mode-card'
import { UsernameApplyCard } from './username-apply-card'
import { NotificationTab } from './tabs/notification-tab'

// ============================================================================
// Profile Settings Card Component
// ============================================================================

interface ProfileSettingsCardProps {
  profile: UserProfile | null
  loading: boolean
  onProfileUpdate: () => void
  quotaRemindEnabled: boolean
  quotaRemindThreshold: number
}

export function ProfileSettingsCard({
  profile,
  loading,
  onProfileUpdate,
  quotaRemindEnabled,
  quotaRemindThreshold,
}: ProfileSettingsCardProps) {
  const { t } = useTranslation()
  // 通知方式里点 Telegram（未绑定）时，自动展开绑定区
  const [tgSectionOpen, setTgSectionOpen] = useState(false)
  const isAdmin = (profile?.role ?? 0) >= 10

  if (loading) {
    return (
      <Card data-card-hover='false' className='gap-0 overflow-hidden py-0'>
        <CardHeader className='border-b p-3 !pb-3 sm:p-5 sm:!pb-5'>
          <Skeleton className='h-6 w-32' />
          <Skeleton className='mt-2 h-4 w-48' />
        </CardHeader>
        <CardContent className='space-y-4 p-3 sm:p-5'>
          {['notifications', 'threshold', 'preferences'].map((key) => (
            <Skeleton key={key} className='h-20 w-full' />
          ))}
        </CardContent>
      </Card>
    )
  }

  return (
    <TitledCard
      title={t('Settings')}
      description={t('Settings & Preferences')}
      icon={<Settings className='h-4 w-4' />}
      iconTone='info'
      disableHoverEffect
    >
      <CollapsibleSection title={t('头像')} description={t('使用图片直链，浏览器直接加载')}>
        <AvatarUploadCard profile={profile} onUpdated={onProfileUpdate} />
      </CollapsibleSection>
      <CollapsibleSection title={t('显示名')} description={t('可修改的展示名称')}>
        <ProfileInfoCard profile={profile} onUpdated={onProfileUpdate} />
      </CollapsibleSection>
      <CollapsibleSection
        title={t('用户名')}
        description={t('在这里申请改名，提交后等管理员审批')}
        defaultOpen
      >
        <UsernameApplyCard username={profile?.username} />
      </CollapsibleSection>
      {isAdmin ? (
        <CollapsibleSection
          title={t('管理员模式')}
          description={t('输一次密码，5 分钟内敏感操作免验证')}
        >
          <SudoModeCard />
        </CollapsibleSection>
      ) : null}
      <CollapsibleSection
        title={t('Telegram 机器人')}
        description={t('绑定后可在机器人里操作账号')}
        open={tgSectionOpen}
        onOpenChange={setTgSectionOpen}
      >
        <TelegramBindCard />
      </CollapsibleSection>
      <div className='px-3 pt-4 pb-4 sm:px-5 sm:pt-5 sm:pb-5'>
        <NotificationTab
          profile={profile}
          onUpdate={onProfileUpdate}
          quotaRemindEnabled={quotaRemindEnabled}
          quotaRemindThreshold={quotaRemindThreshold}
          onRequestTelegramBind={() => setTgSectionOpen(true)}
        />
      </div>
    </TitledCard>
  )
}
