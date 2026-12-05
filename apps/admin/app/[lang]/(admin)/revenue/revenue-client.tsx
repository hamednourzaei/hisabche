// ============================================
// apps/admin/app/[lang]/(admin)/revenue/revenue-client.tsx
//
// The revenue hub: one HubTabs strip over five tabs. The three table tabs live
// in ./sections; wallet and gateways were already their own modules.
// ============================================

'use client'

import { useTranslations } from 'next-intl'

import { HubTabs, useHubTab } from '@/components/ui'
import { TabSections } from '@/components/admin-shell/tab-sections'
import { AdminGatewayEventsPanel } from '@/components/ops/admin-gateway-events-panel'
import { AdminFinancialIntegrityPanel } from '@/components/ops/admin-financial-integrity-panel'

import { WalletClient } from '../wallet/wallet-client'
import { GatewaysPanel } from './gateways/gateways-panel'
import { GatewayAnalyticsPanel } from './gateways/gateway-analytics-panel'
import { BillingLedgerTabContent } from './sections/ledger-tab'
import { MakerCheckerTabContent } from './sections/maker-checker-tab'
import { PlanPricesCatalog } from './sections/plans-tab'

const REVENUE_TABS = ['plans', 'ledger', 'maker_checker', 'wallet', 'gateways'] as const
type RevenueTab = (typeof REVENUE_TABS)[number]

export function RevenueClient() {
  const t = useTranslations()
  const [tab, setTab] = useHubTab<RevenueTab>(REVENUE_TABS)

  return (
    <div className="space-y-6">
      <HubTabs
        label={t('admin.hubs.revenue.title')}
        items={[
          { id: 'plans', label: t('admin.hubs.revenue.plans') },
          { id: 'ledger', label: t('admin.hubs.revenue.ledger') },
          { id: 'maker_checker', label: t('admin.hubs.revenue.makerChecker') },
          { id: 'wallet', label: t('admin.hubs.revenue.wallet') },
          { id: 'gateways', label: t('admin.hubs.revenue.gateways') },
        ]}
        active={tab}
        onSelect={setTab}
      />

      {tab === 'plans' && <PlanPricesCatalog />}

      {tab === 'ledger' && (
        <TabSections
          label={t('admin.hubs.revenue.ledger')}
          sections={[
            {
              id: 'ledger',
              label: t('admin.insights.sections.billingLedger'),
              render: () => <BillingLedgerTabContent />,
            },
            {
              id: 'reconcile',
              label: t('admin.insights.sections.financialIntegrity'),
              render: () => <AdminFinancialIntegrityPanel />,
            },
          ]}
        />
      )}

      {tab === 'maker_checker' && <MakerCheckerTabContent />}

      {tab === 'wallet' && <WalletClient />}

      {tab === 'gateways' && (
        <TabSections
          label={t('admin.hubs.revenue.gateways')}
          sections={[
            {
              id: 'gateways',
              label: t('admin.insights.sections.gateways'),
              render: () => <GatewaysPanel />,
            },
            {
              id: 'analytics',
              label: t('admin.insights.sections.gatewayAnalytics'),
              render: () => <GatewayAnalyticsPanel />,
            },
            {
              id: 'events',
              label: t('admin.insights.sections.gatewayEvents'),
              render: () => <AdminGatewayEventsPanel />,
            },
          ]}
        />
      )}
    </div>
  )
}
