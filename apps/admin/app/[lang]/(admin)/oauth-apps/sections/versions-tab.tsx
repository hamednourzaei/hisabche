'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { apiErrorMessage } from '@hisabche/api'
import { Button, EmptyState, Input, Skeleton } from '@/components/ui'
import { ErrorState } from '@/components/admin-shell/admin-ui'
import { useAdminAppVersions, useDecideAppVersion } from '@/hooks/use-admin-oauth-apps'
import { type AdminVersion } from '@/hooks/use-admin-oauth-apps'
import { APP_RISK_FLAGS } from '@hisabche/validation'
import { closed } from './oauth-shared'

export function VersionsTab() {
  const t = useTranslations()
  const { data = [], isLoading, isError, refetch } = useAdminAppVersions()
  if (isError)
    return <ErrorState message={t('admin.error.generic')} onRetry={() => void refetch()} />
  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-2xl" />
        ))}
      </div>
    )
  }
  if (data.length === 0) return <EmptyState title={t('admin.oauthApps.noVersions')} />
  return (
    <ul className="space-y-2">
      {data.map((v) => (
        <VersionRow key={v.id} version={v} />
      ))}
    </ul>
  )
}

function VersionRow({ version: v }: { version: AdminVersion }) {
  const t = useTranslations()
  const decide = useDecideAppVersion()
  const [note, setNote] = useState('')
  const blocked = v.flags.some((f) => f.flag === 'LOCALHOST_REDIRECT')
  return (
    <li className="space-y-2 rounded-2xl border border-border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-medium">{v.appName}</span>
        <span dir="ltr" className="font-mono">
          {v.previousVersion ? `${v.previousVersion} → ` : ''}
          {v.version}
        </span>
        <span className="text-muted-foreground">
          {t('oauth.publisher')}: {v.publisher ?? t('oauth.unknownPublisher')}{' '}
          {v.publisherVerified ? `· ${t('oauth.verified')}` : ''}
        </span>
      </div>
      <p className="whitespace-pre-line text-xs">{v.changelog}</p>
      <div className="text-xs">
        <span className="text-muted-foreground">{t('oauth.redirectUris')}: </span>
        <span dir="ltr">{v.redirect_uris.join(' · ')}</span>
      </div>
      <div className="text-xs">
        <span className="text-muted-foreground">{t('oauth.scopes')}: </span>
        <code dir="ltr">{v.requested_scopes.join(' ')}</code>
      </div>
      {v.webhook_url ? (
        <div className="text-xs">
          <span className="text-muted-foreground">{t('oauth.manage.webhookUrl')}: </span>
          <code dir="ltr">
            {v.webhook_url} ({v.webhook_events.join(', ')})
          </code>
        </div>
      ) : null}
      {v.flags.length > 0 ? (
        <ul className="space-y-1 rounded-lg border border-border p-2 text-xs" data-risk-flags="">
          {v.flags.map((f) => (
            <li key={f.flag}>
              ⚠ {closed(t, APP_RISK_FLAGS, 'oauth.risk', f.flag)}
              {f.detail.length > 0 ? (
                <code dir="ltr" className="ms-2">
                  {f.detail.join(' ')}
                </code>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">{t('admin.oauthApps.noFlags')}</p>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-[200px] flex-1 space-y-1">
          <span className="block text-xs text-muted-foreground">{t('oauth.reviewNote')}</span>
          <Input value={note} maxLength={1000} onChange={(event) => setNote(event.target.value)} />
        </label>
        <Button
          disabled={decide.isPending || blocked}
          onClick={() => decide.mutate({ id: v.id, decision: 'publish', note })}
        >
          {t('admin.oauthApps.publish')}
        </Button>
        <Button
          variant="outline"
          disabled={decide.isPending}
          onClick={() => decide.mutate({ id: v.id, decision: 'reject', note })}
        >
          {t('admin.oauthApps.reject')}
        </Button>
      </div>
      {blocked ? (
        <p className="text-xs text-destructive">{t('oauth.error.VERSION_HAS_LOCALHOST')}</p>
      ) : null}
      {decide.isError ? (
        <p role="alert" className="text-xs text-destructive">
          {apiErrorMessage(decide.error, t('admin.error.generic'))}
        </p>
      ) : null}
    </li>
  )
}
