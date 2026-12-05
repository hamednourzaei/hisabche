// ============================================
// apps/admin/app/[lang]/(admin)/security/security-client.tsx
//
// The security hub: one HubTabs strip over six tab components, each in its own
// file under ./sections so this screen keeps only the tab wiring.
// ============================================

'use client'

import { useTranslations } from 'next-intl'

import { HubTabs, useHubTab } from '@/components/ui'
import { TabSections } from '@/components/admin-shell/tab-sections'

import { CertificatesPanel } from './certificates-panel'
import { FailedLoginsPanel } from './failed-logins-panel'
import { AuditTabContent } from './sections/audit-tab'
import { EventsTabContent } from './sections/events-tab'
import { NetworkTabContent } from './sections/network-tab'
import { PostureTabContent } from './sections/posture-tab'
import { RolesTabContent } from './sections/roles-tab'
import { SessionsTabContent } from './sections/sessions-tab'

const SECURITY_TABS = ['audit', 'roles', 'sessions', 'events', 'network', 'posture'] as const
type SecurityTab = (typeof SECURITY_TABS)[number]

export function SecurityClient() {
  const t = useTranslations()
  const [tab, setTab] = useHubTab<SecurityTab>(SECURITY_TABS)

  return (
    <div className="space-y-6">
      <HubTabs
        label={t('admin.hubs.security.title')}
        items={[
          { id: 'audit', label: t('admin.hubs.security.audit') },
          { id: 'roles', label: t('admin.hubs.security.roles') },
          { id: 'sessions', label: t('admin.hubs.security.sessions') },
          { id: 'events', label: t('admin.hubs.security.events') },
          { id: 'network', label: t('admin.hubs.security.network') },
          { id: 'posture', label: t('admin.hubs.security.posture') },
        ]}
        active={tab}
        onSelect={setTab}
      />

      {tab === 'audit' && <AuditTabContent />}
      {tab === 'roles' && <RolesTabContent />}
      {tab === 'sessions' && <SessionsTabContent />}
      {tab === 'events' && (
        <TabSections
          label={t('admin.hubs.security.events')}
          sections={[
            {
              id: 'events',
              label: t('admin.insights.sections.events'),
              render: () => <EventsTabContent />,
            },
            {
              id: 'failed_logins',
              label: t('admin.insights.sections.failedLogins'),
              render: () => <FailedLoginsPanel />,
            },
          ]}
        />
      )}
      {tab === 'network' && <NetworkTabContent />}
      {tab === 'posture' && (
        <TabSections
          label={t('admin.hubs.security.posture')}
          sections={[
            {
              id: 'checks',
              label: t('admin.insights.sections.checks'),
              render: () => <PostureTabContent />,
            },
            {
              id: 'certificates',
              label: t('admin.insights.sections.certificates'),
              render: () => <CertificatesPanel />,
            },
          ]}
        />
      )}
    </div>
  )
}
