'use client'

import { useTranslations } from 'next-intl'
import { Card, EmptyState } from '@/components/ui'

// ─── TAB 7: MIGRATION CENTER ────────────────────────────────────────

export function MigrationCenterTabContent() {
  const t = useTranslations()
  return (
    <Card className="p-8">
      <EmptyState
        title={t('admin.hubs.offline.migration')}
        description={t('admin.offline.migrationNotice')}
      />
    </Card>
  )
}
