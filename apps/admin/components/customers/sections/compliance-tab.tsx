'use client'

// ============================================
// compliance-tab.tsx
// ============================================

import { useTranslations } from 'next-intl'
import type { Workspace360Data } from '@/hooks/use-admin-customers'
import type { AdminLocale } from '@/components/admin-shell/admin-nav'

import { Badge, EmptyState, TabsContent } from '@/components/ui'
import { adminDate } from '@/lib/admin-format'

export interface ComplianceTabProps {
  data: Workspace360Data
  dateLocale: AdminLocale
}

export function ComplianceTab({ data, dateLocale }: ComplianceTabProps) {
  const t = useTranslations()
  return (
    <TabsContent value="compliance" className="space-y-4 mt-4 text-xs">
      {data.dataRequests.length === 0 ? (
        <EmptyState
          title={t('admin.customers.noDataRequests')}
          description={t('admin.customers.noDataRequestsHint')}
        />
      ) : (
        <div className="space-y-2">
          {data.dataRequests.map((r) => (
            <div key={r.id} className="p-3 rounded-xl border border-border bg-card space-y-1">
              <div className="flex justify-between items-center">
                <Badge variant="outline" className="font-mono text-xs">
                  {r.request_type}
                </Badge>
                <Badge
                  variant={r.status === 'COMPLETED' ? 'default' : 'secondary'}
                  className="text-xs"
                >
                  {r.status}
                </Badge>
              </div>
              <div className="text-muted-foreground">
                {t('admin.customers.slaDue')} {adminDate(r.sla_due_at, dateLocale)}
              </div>
              {r.legal_hold && (
                <div className="text-destructive font-medium text-xs">
                  ⚠️ {t('admin.customers.legalHoldActive')}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </TabsContent>
  )
}
