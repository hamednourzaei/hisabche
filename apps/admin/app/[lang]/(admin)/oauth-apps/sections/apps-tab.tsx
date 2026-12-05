'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { apiErrorMessage } from '@hisabche/api'
import { Button, EmptyState, Input, Skeleton } from '@/components/ui'
import { ErrorState } from '@/components/admin-shell/admin-ui'
import {
  OAUTH_APP_STATUSES,
  useAdminAppStats,
  useAdminOAuthApps,
  useSetAppStatus,
} from '@/hooks/use-admin-oauth-apps'
import { type AdminOAuthApp, type OAuthAppStatus } from '@/hooks/use-admin-oauth-apps'
import { APP_HEALTH_LEVELS } from '@hisabche/validation'
import { closed } from './oauth-shared'

export function AppsTab() {
  const t = useTranslations()
  const [status, setStatus] = useState<OAuthAppStatus>('published')
  const { data = [], isLoading, isError, refetch } = useAdminOAuthApps(status)
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {OAUTH_APP_STATUSES.map((option) => (
          <Button
            key={option}
            size="sm"
            variant={status === option ? 'default' : 'outline'}
            onClick={() => setStatus(option)}
          >
            {t(`oauth.status.${option}`)}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{t('admin.oauthApps.hint')}</p>
      {isError ? (
        <ErrorState message={t('admin.error.generic')} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <EmptyState title={t('admin.oauthApps.empty')} />
      ) : (
        <ul className="space-y-2">
          {data.map((app) => (
            <AppRow key={app.id} app={app} />
          ))}
        </ul>
      )}
    </div>
  )
}

function AppRow({ app }: { app: AdminOAuthApp }) {
  const t = useTranslations()
  const setStatus = useSetAppStatus()
  const [note, setNote] = useState('')
  const [revoke, setRevoke] = useState(false)
  const [showStats, setShowStats] = useState(false)
  const stats = useAdminAppStats(showStats ? app.id : null)

  return (
    <li className="space-y-2 rounded-2xl border border-border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-medium">{app.name}</span>
        <span className="text-muted-foreground">
          {t('oauth.publisher')}: {app.publisher ?? t('oauth.unknownPublisher')}{' '}
          {app.publisherVerified ? `· ${t('oauth.verified')}` : ''}
        </span>
        <code dir="ltr" className="select-all font-mono text-xs">
          {app.client_id}
        </code>
      </div>
      {app.review_note ? (
        <p className="text-xs text-muted-foreground">
          {t('oauth.reviewNote')}: {app.review_note}
        </p>
      ) : null}
      <Button variant="outline" size="sm" onClick={() => setShowStats(!showStats)}>
        {t('oauth.manage.analytics')}
      </Button>
      {showStats && stats.data ? (
        <p className="text-xs" data-app-stats="">
          {t('oauth.manage.health')}:{' '}
          {closed(t, APP_HEALTH_LEVELS, 'oauth.health', stats.data.health.level)} ·{' '}
          {t('oauth.manage.activeInstalls')}: {stats.data.installs.active} ·{' '}
          {t('oauth.manage.requests24h')}: {stats.data.requests24h} ·{' '}
          {t('oauth.manage.serverErrors24h')}: {stats.data.serverErrors24h} ·{' '}
          {t('oauth.manage.failedDeliveries24h')}: {stats.data.failedDeliveries24h}
        </p>
      ) : null}
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-[200px] flex-1 space-y-1">
          <span className="block text-xs text-muted-foreground">{t('oauth.reviewNote')}</span>
          <Input value={note} maxLength={1000} onChange={(event) => setNote(event.target.value)} />
        </label>
        {app.status === 'suspended' ? (
          <Button
            disabled={setStatus.isPending}
            onClick={() =>
              setStatus.mutate({
                id: app.id,
                action: 'reinstate',
                revokeInstallations: false,
                note,
              })
            }
          >
            {t('admin.oauthApps.reinstate')}
          </Button>
        ) : (
          <>
            <label className="flex items-center gap-1 text-xs">
              <input
                type="checkbox"
                checked={revoke}
                onChange={(e) => setRevoke(e.target.checked)}
              />
              {t('admin.oauthApps.revokeInstallations')}
            </label>
            <Button
              variant="outline"
              disabled={setStatus.isPending}
              onClick={() =>
                setStatus.mutate({
                  id: app.id,
                  action: 'suspend',
                  revokeInstallations: revoke,
                  note,
                })
              }
            >
              {t('admin.oauthApps.suspend')}
            </Button>
          </>
        )}
      </div>
      {setStatus.isError ? (
        <p role="alert" className="text-xs text-destructive">
          {apiErrorMessage(setStatus.error, t('admin.error.generic'))}
        </p>
      ) : null}
    </li>
  )
}
