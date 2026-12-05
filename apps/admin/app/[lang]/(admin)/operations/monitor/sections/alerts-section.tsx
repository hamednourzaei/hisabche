'use client'

// Current alert evaluations. Editing a threshold is handed back to the shell,
// which owns the step-up dialog.
import { useTranslations } from 'next-intl'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from '@/components/ui'
import type { MonitorAlertEvaluationItem, MonitorAlertRuleItem } from '@/hooks/use-admin-monitor'

import { AlertRow } from '../monitor-detail'

export function AlertsSection({
  alerts,
  onEdit,
}: {
  alerts: MonitorAlertEvaluationItem[]
  onEdit: (rule: MonitorAlertRuleItem, threshold: number) => void
}) {
  const t = useTranslations()

  return (
    <div className="space-y-6">
      {/* ── Alerts ──────────────────────────────────────────────── */}
      <Card>
        <CardHeader className="text-start">
          <CardTitle>{t('admin.operations.monitor.alerts')}</CardTitle>
          <CardDescription>{t('admin.operations.monitor.alertsDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {alerts.length === 0 ? (
            <EmptyState title={t('admin.operations.monitor.noAlerts')} />
          ) : (
            alerts.map((evaluation) => (
              <AlertRow
                key={`${evaluation.rule.id}:${evaluation.coreId}`}
                evaluation={evaluation}
                onEdit={onEdit}
              />
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
