'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { apiErrorMessage } from '@hisabche/api'
import { Button, EmptyState, Input, Skeleton } from '@/components/ui'
import { ErrorState } from '@/components/admin-shell/admin-ui'
import { useAdminAppReports, useResolveAppReport } from '@/hooks/use-admin-oauth-apps'
import { type AdminReport } from '@/hooks/use-admin-oauth-apps'
import { APP_REPORT_REASONS } from '@hisabche/validation'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime } from '@/lib/admin-format'
import { closed } from './oauth-shared'

export function ReportsTab() {
  const t = useTranslations()
  const [status, setStatus] = useState<'open' | 'resolved' | 'dismissed'>('open')
  const { data = [], isLoading, isError, refetch } = useAdminAppReports(status)
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {(['open', 'resolved', 'dismissed'] as const).map((option) => (
          <Button
            key={option}
            size="sm"
            variant={status === option ? 'default' : 'outline'}
            onClick={() => setStatus(option)}
          >
            {t(`admin.oauthApps.reportStatus.${option}`)}
          </Button>
        ))}
      </div>
      {isError ? (
        <ErrorState message={t('admin.error.generic')} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-2xl" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <EmptyState title={t('admin.oauthApps.noReports')} />
      ) : (
        <ul className="space-y-2">
          {data.map((r) => (
            <ReportRow key={r.id} report={r} />
          ))}
        </ul>
      )}
    </div>
  )
}

function ReportRow({ report: r }: { report: AdminReport }) {
  const dateLocale = useAdminLocale()
  const t = useTranslations()
  const resolve = useResolveAppReport()
  const [note, setNote] = useState('')
  return (
    <li className="space-y-2 rounded-2xl border border-border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-medium">{r.appName}</span>
        <span>{closed(t, APP_REPORT_REASONS, 'marketplace.reason', r.reason)}</span>
        <span className="text-muted-foreground">{r.reporter}</span>
        <time
          className="text-xs text-muted-foreground"
          dateTime={r.created_at}
          suppressHydrationWarning
        >
          {adminDateTime(r.created_at, dateLocale)}
        </time>
      </div>
      {r.details ? <p className="whitespace-pre-line text-xs">{r.details}</p> : null}
      {r.status === 'open' ? (
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-[200px] flex-1 space-y-1">
            <span className="block text-xs text-muted-foreground">
              {t('admin.oauthApps.resolutionNote')}
            </span>
            <Input
              value={note}
              maxLength={1000}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          <Button
            disabled={resolve.isPending}
            onClick={() => resolve.mutate({ id: r.id, status: 'resolved', note })}
          >
            {t('admin.oauthApps.resolve')}
          </Button>
          <Button
            variant="outline"
            disabled={resolve.isPending}
            onClick={() => resolve.mutate({ id: r.id, status: 'dismissed', note })}
          >
            {t('admin.oauthApps.dismiss')}
          </Button>
        </div>
      ) : r.resolution_note ? (
        <p className="text-xs text-muted-foreground">{r.resolution_note}</p>
      ) : null}
      <p className="text-xs text-muted-foreground">{t('admin.oauthApps.reportHint')}</p>
      {resolve.isError ? (
        <p role="alert" className="text-xs text-destructive">
          {apiErrorMessage(resolve.error, t('admin.error.generic'))}
        </p>
      ) : null}
    </li>
  )
}
