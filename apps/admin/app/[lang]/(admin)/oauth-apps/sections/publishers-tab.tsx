'use client'

import { useTranslations } from 'next-intl'
import { Button, EmptyState, Skeleton } from '@/components/ui'
import { ErrorState } from '@/components/admin-shell/admin-ui'
import { useAdminPublishers, useSetPublisherVerified } from '@/hooks/use-admin-oauth-apps'

export function PublishersTab() {
  const t = useTranslations()
  const { data = [], isLoading, isError, refetch } = useAdminPublishers()
  const verify = useSetPublisherVerified()
  if (isError)
    return <ErrorState message={t('admin.error.generic')} onRetry={() => void refetch()} />
  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full rounded-2xl" />
        ))}
      </div>
    )
  }
  if (data.length === 0) return <EmptyState title={t('admin.oauthApps.noPublishers')} />
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">{t('admin.oauthApps.verifyHint')}</p>
      <ul className="space-y-2">
        {data.map((p) => (
          <li
            key={p.workspace_id}
            className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-4 text-sm"
          >
            <span className="font-medium">{p.display_name}</span>
            <span className="text-muted-foreground">{p.workspaceName}</span>
            {p.website_url ? (
              <a
                href={p.website_url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                dir="ltr"
                className="text-xs underline-offset-4 hover:underline"
              >
                {p.website_url}
              </a>
            ) : null}
            <span className="ms-auto text-xs">
              {p.verified_at ? t('oauth.verified') : t('oauth.notVerified')}
            </span>
            <Button
              variant={p.verified_at ? 'outline' : 'default'}
              disabled={verify.isPending}
              onClick={() =>
                verify.mutate({ workspaceId: p.workspace_id, verified: !p.verified_at })
              }
            >
              {p.verified_at ? t('admin.oauthApps.unverify') : t('admin.oauthApps.verify')}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}
