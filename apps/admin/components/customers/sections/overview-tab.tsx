'use client'

// ============================================
// overview-tab.tsx
// ============================================

import { useTranslations } from 'next-intl'
import type { Workspace360Data } from '@/hooks/use-admin-customers'
import type { AdminLocale } from '@/components/admin-shell/admin-nav'

import { TabsContent } from '@/components/ui'
import { adminDate, adminDateTime, adminNumber, UNKNOWN_VALUE } from '@/lib/admin-format'

import { WorkspaceUsageSection } from '../workspace-usage-section'

export interface OverviewTabProps {
  workspaceId: string | null
  data: Workspace360Data
  dateLocale: AdminLocale
}

export function OverviewTab({ workspaceId, data, dateLocale }: OverviewTabProps) {
  const t = useTranslations()
  const ws = data.workspace
  return (
    <TabsContent value="overview" className="space-y-4 mt-4 text-xs">
      <div className="p-4 rounded-xl bg-muted/40 space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <span className="text-muted-foreground">{t('admin.customers.workspaceName')}:</span>
          <span className="font-semibold text-foreground">{ws?.name}</span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <span className="text-muted-foreground">{t('admin.customers.workspaceId')}:</span>
          <span dir="ltr" className="font-mono text-muted-foreground">
            {ws?.id}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <span className="text-muted-foreground">{t('admin.customers.createdAt')}:</span>
          <span className="tabular-nums text-muted-foreground">
            {adminDateTime(ws?.created_at, dateLocale)}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <span className="text-muted-foreground">{t('admin.customers.tabs.members')}:</span>
          <span className="tabular-nums text-muted-foreground">
            {adminNumber(data.members.length, dateLocale)}
          </span>
        </div>
      </div>

      {/* V63 #84 — what this business uses */}
      {workspaceId ? <WorkspaceUsageSection workspaceId={workspaceId} /> : null}

      {/* Honest Entitlements / Subscription State */}
      <div className="p-4 rounded-xl border border-border space-y-2">
        <div className="font-bold text-sm text-foreground">
          {t('admin.customers.subscriptionsSection')}
        </div>
        {data.subscriptions.length === 0 ? (
          <p className="text-muted-foreground">{t('admin.customers.noActiveSub')}</p>
        ) : (
          <div className="space-y-1">
            {data.subscriptions.map((subItem, i) => {
              const sub = subItem as {
                plan?: string
                status?: string
                is_trial?: boolean
                period_end?: string
              }
              return (
                <div
                  key={typeof subItem.id === 'string' ? subItem.id : i}
                  className="space-y-1 rounded-lg bg-muted/50 p-2"
                >
                  <div className="flex justify-between font-mono">
                    <span>{sub.plan ?? UNKNOWN_VALUE}</span>
                    <span>{sub.status ?? UNKNOWN_VALUE}</span>
                  </div>
                  {sub.is_trial === true ? (
                    <div className="text-muted-foreground">{t('admin.subscriptions.trial')}</div>
                  ) : null}
                  {sub.period_end ? (
                    <div className="tabular-nums text-muted-foreground">
                      {t('admin.subscriptions.periodEnd')}: {adminDate(sub.period_end, dateLocale)}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </TabsContent>
  )
}
