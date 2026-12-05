'use client'

// ============================================
// System health — the real probes, one card each.
// ============================================

import { useTranslations } from 'next-intl'

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Skeleton,
} from '@/components/ui'
import { useAdminSystemHealth } from '@/hooks/use-admin-ops'

// ─── TAB 1: SYSTEM HEALTH (REAL PROBES) ─────────────────────────────

export function SystemHealthTabContent() {
  const t = useTranslations()
  const { data, isLoading, isError, refetch } = useAdminSystemHealth()
  const probes = data?.probes ?? []

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="text-start">
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>{t('admin.operations.healthProbesTitle')}</CardTitle>
              <CardDescription>{t('admin.operations.healthProbesDesc')}</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              {t('admin.operations.refreshProbes')}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-24 rounded-xl" />
              ))}
            </div>
          ) : isError ? (
            <EmptyState title={t('admin.operations.healthError')} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {probes.map((p) => (
                <div
                  key={p.component}
                  className="p-4 rounded-xl border border-border bg-card space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground text-sm">{p.component}</span>
                    <ProbeStatusBadge status={p.status} />
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {p.latencyMs !== null ? (
                      <span className="font-mono tabular-nums">{p.latencyMs} ms</span>
                    ) : (
                      <span>—</span>
                    )}
                  </div>
                  {p.details && (
                    <div className="text-xs text-muted-foreground truncate">{p.details}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function ProbeStatusBadge({ status }: { status: string }) {
  let variant: 'default' | 'secondary' | 'destructive' | 'outline' = 'secondary'
  if (status === 'HEALTHY') variant = 'default'
  if (status === 'DOWN') variant = 'destructive'
  if (status === 'DEGRADED') variant = 'outline'
  return (
    <Badge variant={variant} className="text-xs">
      {status}
    </Badge>
  )
}
