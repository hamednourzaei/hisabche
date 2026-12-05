'use client'

import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { HubTabs, Skeleton, useHubTab } from '@/components/ui'

import { ServersClient } from '../servers/servers-client'
import { InfrastructurePanel } from './infrastructure-panel'
import { CapacityPanel } from './capacity/capacity-panel'
import { EmailDeliveryPanel } from './email-delivery-panel'
import { AdminChangeOrdersPanel } from '@/components/ops/admin-change-orders-panel'
import { MaintenancePanel } from './maintenance-panel'
import { MigrationsPanel } from './migrations-panel'
import { AdminExtensionsPanel } from '@/components/admin-extensions-panel'
import { TabSections } from '@/components/admin-shell/tab-sections'

import { AnnouncementsTabContent } from './sections/announcements-tab'
import { BackgroundJobsTabContent } from './sections/jobs-tab'
import { SystemHealthTabContent } from './sections/health-tab'

/**
 * The monitor draws the whole observability surface (charts, a live stream, ~30
 * derived values). Loading it with the hub pull it into the first paint of every
 * operations screen; loading it on demand keeps that cost on the one tab that
 * needs it, and the skeleton is what the person sees while it arrives.
 */
const LazyMonitorPanel = dynamic(
  () => import('./monitor/monitor-panel').then((module) => module.MonitorPanel),
  { ssr: false, loading: () => <MonitorSkeleton /> },
)

function MonitorSkeleton() {
  const t = useTranslations()
  return (
    <div className="space-y-3" aria-busy="true" aria-label={t('admin.operations.monitor.loading')}>
      <Skeleton className="h-16 w-full rounded-xl" />
      <Skeleton className="h-48 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
  )
}

const OPERATIONS_TABS = [
  'health',
  'monitor',
  'capacity',
  'servers',
  'jobs',
  'announcements',
] as const
type OperationsTab = (typeof OPERATIONS_TABS)[number]

export function OperationsClient() {
  const t = useTranslations()
  const [tab, setTab] = useHubTab<OperationsTab>(OPERATIONS_TABS)

  return (
    <div className="space-y-6">
      <HubTabs
        label={t('admin.hubs.operations.title')}
        items={[
          { id: 'health', label: t('admin.hubs.operations.health') },
          { id: 'monitor', label: t('admin.operations.monitor.tabLabel') },
          { id: 'capacity', label: t('admin.operations.capacity.tabLabel') },
          { id: 'servers', label: t('admin.hubs.operations.servers') },
          { id: 'jobs', label: t('admin.hubs.operations.jobs') },
          { id: 'announcements', label: t('admin.hubs.operations.announcements') },
        ]}
        active={tab}
        onSelect={setTab}
      />

      {tab === 'health' && (
        <TabSections
          label={t('admin.hubs.operations.health')}
          sections={[
            {
              id: 'probes',
              label: t('admin.insights.sections.probes'),
              render: () => <SystemHealthTabContent />,
            },
            {
              id: 'migrations',
              label: t('admin.insights.sections.migrations'),
              render: () => <MigrationsPanel />,
            },
          ]}
        />
      )}
      {tab === 'monitor' && <LazyMonitorPanel />}
      {tab === 'capacity' && <CapacityPanel />}
      {tab === 'servers' && (
        <TabSections
          label={t('admin.hubs.operations.servers')}
          sections={[
            {
              id: 'instances',
              label: t('admin.insights.sections.instances'),
              render: () => <ServersClient />,
            },
            {
              id: 'infrastructure',
              label: t('admin.insights.sections.infrastructure'),
              render: () => <InfrastructurePanel />,
            },
          ]}
        />
      )}
      {tab === 'jobs' && (
        <TabSections
          label={t('admin.hubs.operations.jobs')}
          sections={[
            {
              id: 'jobs',
              label: t('admin.insights.sections.jobs'),
              render: () => <BackgroundJobsTabContent />,
            },
            {
              id: 'email',
              label: t('admin.insights.sections.email'),
              render: () => <EmailDeliveryPanel />,
            },
            {
              id: 'change_orders',
              label: t('admin.insights.sections.changeOrders'),
              render: () => <AdminChangeOrdersPanel />,
            },
          ]}
        />
      )}
      {tab === 'announcements' && (
        <TabSections
          label={t('admin.hubs.operations.announcements')}
          sections={[
            {
              id: 'announcements',
              label: t('admin.insights.sections.announcements'),
              render: () => <AnnouncementsTabContent />,
            },
            {
              id: 'maintenance',
              label: t('admin.insights.sections.maintenance'),
              render: () => <MaintenancePanel />,
            },
          ]}
        />
      )}
      <AdminExtensionsPanel />
    </div>
  )
}

// The extension switchboard is shell-level: rendering it inside the
// announcements tab mounted it twice whenever that tab was open.
