// ============================================
// apps/admin/app/[lang]/(admin)/wallet/wallet-client.tsx
//
// The wallet screen: three tabs (top-up queue, payment methods, business
// wallets), each in its own file under ./sections.
// ============================================

'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'

import { Button } from '@/components/ui'

import { BusinessesTab } from './sections/businesses-tab'
import { MethodsTab } from './sections/methods-tab'
import { QueueTab } from './sections/queue-tab'

const TABS = ['queue', 'methods', 'businesses'] as const
type Tab = (typeof TABS)[number]

export function WalletClient() {
  const t = useTranslations()
  const [tab, setTab] = useState<Tab>('queue')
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
            {t(`admin.wallet.tabs.${option}`)}
          </Button>
        ))}
      </div>
      {tab === 'queue' && <QueueTab />}
      {tab === 'methods' && <MethodsTab />}
      {tab === 'businesses' && <BusinessesTab />}
    </div>
  )
}
