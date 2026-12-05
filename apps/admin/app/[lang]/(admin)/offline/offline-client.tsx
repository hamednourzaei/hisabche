// ============================================
// apps/admin/app/[lang]/(admin)/offline/offline-client.tsx
//
// The offline hub: one HubTabs strip over eight tab components, each in its own
// file under ./sections so this screen keeps only the tab wiring.
// ============================================

'use client'

import { useTranslations } from 'next-intl'

import { HubTabs, useHubTab } from '@/components/ui'

import { AutomaticBansTabContent } from './sections/bans-tab'
import { DevicesTabContent } from './sections/devices-tab'
import { FleetHealthTabContent } from './sections/fleet-tab'
import { LicencesTabContent } from './sections/licences-tab'
import { LicenseLogTabContent } from './sections/log-tab'
import { MigrationCenterTabContent } from './sections/migration-tab'
import { ReconciliationTabContent } from './sections/reconciliation-tab'
import { ReviewQueueTabContent } from './sections/reviews-tab'

const OFFLINE_TABS = [
  'licences',
  'devices',
  'log',
  'bans',
  'reviews',
  'fleet',
  'migration',
  'reconciliation',
] as const
type OfflineTab = (typeof OFFLINE_TABS)[number]

export function OfflineClient() {
  const t = useTranslations()
  const [tab, setTab] = useHubTab<OfflineTab>(OFFLINE_TABS)

  return (
    <div className="space-y-6">
      <HubTabs
        label={t('admin.hubs.offline.title')}
        items={[
          { id: 'licences', label: t('admin.hubs.offline.licences') },
          { id: 'devices', label: t('admin.hubs.offline.devices') },
          { id: 'log', label: t('admin.hubs.offline.log') },
          { id: 'bans', label: t('admin.hubs.offline.bans') },
          { id: 'reviews', label: t('admin.hubs.offline.reviews') },
          { id: 'fleet', label: t('admin.hubs.offline.fleet') },
          { id: 'migration', label: t('admin.hubs.offline.migration') },
          { id: 'reconciliation', label: t('admin.hubs.offline.reconciliation') },
        ]}
        active={tab}
        onSelect={setTab}
      />

      {tab === 'licences' && <LicencesTabContent />}
      {tab === 'devices' && <DevicesTabContent />}
      {tab === 'log' && <LicenseLogTabContent />}
      {tab === 'bans' && <AutomaticBansTabContent />}
      {tab === 'reviews' && <ReviewQueueTabContent />}
      {tab === 'fleet' && <FleetHealthTabContent />}
      {tab === 'migration' && <MigrationCenterTabContent />}
      {tab === 'reconciliation' && <ReconciliationTabContent />}
    </div>
  )
}
