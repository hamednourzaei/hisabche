'use client'

import { useTranslations } from 'next-intl'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  Skeleton,
} from '@/components/ui'
import { useAdminOfflineFleetHealth } from '@/hooks/use-admin-offline'

// ─── TAB 6: FLEET HEALTH & SIGNING KEY ──────────────────────────────

export function FleetHealthTabContent() {
  const t = useTranslations()
  const { data, isLoading } = useAdminOfflineFleetHealth()
  const health = data?.health

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="text-start">
          <CardTitle>{t('admin.offline.fleetHealthTitle')}</CardTitle>
          <CardDescription>{t('admin.offline.fleetHealthDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Skeleton className="h-20 rounded-xl" />
              <Skeleton className="h-20 rounded-xl" />
              <Skeleton className="h-20 rounded-xl" />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl border border-border bg-card space-y-1">
                <div className="text-xs text-muted-foreground">
                  {t('admin.offline.activeLicences')}
                </div>
                <div className="text-2xl font-bold text-foreground tabular-nums">
                  {health?.activeLicences ?? 0}
                </div>
              </div>
              <div className="p-4 rounded-xl border border-border bg-card space-y-1">
                <div className="text-xs text-muted-foreground">
                  {t('admin.offline.bannedLicences')}
                </div>
                <div className="text-2xl font-bold text-destructive tabular-nums">
                  {health?.bannedLicences ?? 0}
                </div>
              </div>
              <div className="p-4 rounded-xl border border-border bg-card space-y-1">
                <div className="text-xs text-muted-foreground">
                  {t('admin.offline.activeDevices')}
                </div>
                <div className="text-2xl font-bold text-foreground tabular-nums">
                  {health?.activeDevices ?? 0}
                </div>
              </div>
              <div className="p-4 rounded-xl border border-border bg-card space-y-1">
                <div className="text-xs text-muted-foreground">{t('admin.offline.signingKey')}</div>
                <div className="text-sm font-mono font-bold text-foreground">{health?.keyId}</div>
                <Badge
                  variant={health?.signingConfigured ? 'default' : 'destructive'}
                  className="text-xs"
                >
                  {health?.signingConfigured
                    ? t('admin.offline.signingConfigured')
                    : t('admin.offline.signingMissing')}
                </Badge>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
