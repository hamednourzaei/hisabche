'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { apiErrorMessage } from '@hisabche/api'
import { Button, EmptyState, Input, Skeleton } from '@/components/ui'
import { ErrorState } from '@/components/admin-shell/admin-ui'
import { useAdminAppReviews, useSetReviewHidden } from '@/hooks/use-admin-oauth-apps'
import { type AdminReview } from '@/hooks/use-admin-oauth-apps'

export function ReviewsTab() {
  const t = useTranslations()
  const [hidden, setHidden] = useState(false)
  const { data = [], isLoading, isError, refetch } = useAdminAppReviews(hidden)
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={!hidden ? 'default' : 'outline'}
          onClick={() => setHidden(false)}
        >
          {t('admin.oauthApps.visibleReviews')}
        </Button>
        <Button size="sm" variant={hidden ? 'default' : 'outline'} onClick={() => setHidden(true)}>
          {t('admin.oauthApps.hiddenReviews')}
        </Button>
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
        <EmptyState title={t('admin.oauthApps.noReviews')} />
      ) : (
        <ul className="space-y-2">
          {data.map((r) => (
            <ReviewRow key={r.id} review={r} />
          ))}
        </ul>
      )}
    </div>
  )
}

function ReviewRow({ review: r }: { review: AdminReview }) {
  const t = useTranslations()
  const setHidden = useSetReviewHidden()
  const [reason, setReason] = useState('')
  return (
    <li className="space-y-2 rounded-2xl border border-border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-medium">{r.appName}</span>
        <span className="tabular-nums">{'★'.repeat(r.rating)}</span>
        <span className="text-muted-foreground">{r.reviewer}</span>
      </div>
      {r.body ? <p className="whitespace-pre-line text-xs">{r.body}</p> : null}
      {r.hidden_reason ? <p className="text-xs text-muted-foreground">{r.hidden_reason}</p> : null}
      <div className="flex flex-wrap items-end gap-2">
        {!r.hidden_at ? (
          <label className="min-w-[200px] flex-1 space-y-1">
            <span className="block text-xs text-muted-foreground">
              {t('admin.oauthApps.hideReason')}
            </span>
            <Input
              value={reason}
              maxLength={500}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
        ) : null}
        <Button
          variant="outline"
          disabled={setHidden.isPending}
          onClick={() => setHidden.mutate({ id: r.id, hidden: !r.hidden_at, reason })}
        >
          {r.hidden_at ? t('admin.oauthApps.unhide') : t('admin.oauthApps.hide')}
        </Button>
      </div>
      {setHidden.isError ? (
        <p role="alert" className="text-xs text-destructive">
          {apiErrorMessage(setHidden.error, t('admin.error.generic'))}
        </p>
      ) : null}
    </li>
  )
}
