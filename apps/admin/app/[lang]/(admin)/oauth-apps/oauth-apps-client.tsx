// ============================================
// apps/admin/app/[lang]/(admin)/oauth-apps/oauth-apps-client.tsx
//
// The OAuth/marketplace moderation screen: one tab strip over five tab
// components, each in its own file under ./sections.
// ============================================

'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'

import { Button } from '@/components/ui'

import { AppsTab } from './sections/apps-tab'
import { PublishersTab } from './sections/publishers-tab'
import { ReportsTab } from './sections/reports-tab'
import { ReviewsTab } from './sections/reviews-tab'
import { VersionsTab } from './sections/versions-tab'

const TABS = ['versions', 'apps', 'publishers', 'reports', 'reviews'] as const
type Tab = (typeof TABS)[number]

export function OAuthAppsClient() {
  const t = useTranslations()
  const [tab, setTab] = useState<Tab>('versions')

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {TABS.map((option) => (
          <Button
            key={option}
            size="sm"
            variant={tab === option ? 'default' : 'outline'}
            onClick={() => setTab(option)}
          >
            {t(`admin.oauthApps.tabs.${option}`)}
          </Button>
        ))}
      </div>
      {tab === 'versions' && <VersionsTab />}
      {tab === 'apps' && <AppsTab />}
      {tab === 'publishers' && <PublishersTab />}
      {tab === 'reports' && <ReportsTab />}
      {tab === 'reviews' && <ReviewsTab />}
    </div>
  )
}
