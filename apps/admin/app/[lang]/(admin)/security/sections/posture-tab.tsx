'use client'

import { useTranslations } from 'next-intl'
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from '@/components/ui'
import { useAdminPosture } from '@/hooks/use-admin-security'
import { type AdminPostureCheckItem } from '@/hooks/use-admin-security'
import { ErrorState } from '@/components/admin-shell/admin-ui'

// ─── TAB 6: SECURITY POSTURE (V63 · S-6) ────────────────────────────

export function PostureTabContent() {
  const t = useTranslations()
  const { data, isLoading, isError, refetch } = useAdminPosture()
  const checks = data?.checks ?? []

  const statusLabel = (check: AdminPostureCheckItem): string => {
    if (check.status === 'pass') return t('admin.security.posture.pass')
    if (check.status === 'fail') return t('admin.security.posture.fail')
    return t('admin.security.posture.unknown')
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>{t('admin.security.posture.title')}</CardTitle>
          <CardDescription>{t('admin.security.posture.description')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading && (
            <div className="space-y-2">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          )}

          {isError && !isLoading && (
            <ErrorState
              message={t('admin.security.posture.error')}
              onRetry={() => void refetch()}
            />
          )}

          {!isLoading && !isError && (
            <>
              <p className="text-sm text-muted-foreground">
                {t('admin.security.posture.summary', {
                  pass: data?.summary.pass ?? 0,
                  fail: data?.summary.fail ?? 0,
                  unknown: data?.summary.unknown ?? 0,
                })}
              </p>

              <ul className="space-y-2">
                {checks.map((check) => (
                  <li key={check.id} className="rounded-xl border border-border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs text-muted-foreground">{check.id}</span>
                      <Badge
                        variant={
                          check.status === 'pass'
                            ? 'default'
                            : check.status === 'fail'
                              ? 'destructive'
                              : 'outline'
                        }
                      >
                        {statusLabel(check)}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-foreground">{check.evidence}</p>
                    {check.action && (
                      <p className="mt-1 text-xs text-muted-foreground">{check.action}</p>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
