'use client'

import { useTranslations } from 'next-intl'
import { Card, EmptyState } from '@/components/ui'

// ─── TAB 8: RECONCILIATION ──────────────────────────────────────────

export function ReconciliationTabContent() {
  const t = useTranslations()
  return (
    <Card className="p-8">
      <EmptyState
        title={t('admin.hubs.offline.reconciliation')}
        description={t('admin.offline.reconciliationNotice')}
      />
    </Card>
  )
}
