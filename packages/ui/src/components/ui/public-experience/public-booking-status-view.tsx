'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useCancelPublicBooking, usePublicBookingStatus } from '@hisabche/api'
import { Badge } from '../badge'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { publicLinkErrorKind } from './public-link-error'

export function PublicBookingStatusView({ token }: { token: string }) {
  const t = useTranslations('publicExperience')
  const locale = useLocale()
  const statusQuery = usePublicBookingStatus(token)
  const cancelMutation = useCancelPublicBooking(token)

  if (statusQuery.isLoading) {
    return (
      <main className="mx-auto max-w-xl p-4">
        <div className="h-40 animate-pulse rounded-2xl bg-[hsl(var(--surface-muted))]" />
      </main>
    )
  }

  if (statusQuery.isError || !statusQuery.data) {
    const kind = statusQuery.isError ? publicLinkErrorKind(statusQuery.error) : 'not_found'
    const msg = t(
      kind === 'revoked'
        ? 'errors.linkRevoked'
        : kind === 'expired'
          ? 'errors.linkExpired'
          : kind === 'rate_limited'
            ? 'errors.rateLimited'
            : kind === 'server'
              ? 'errors.server'
              : kind === 'network'
                ? 'errors.network'
                : 'errors.notFound',
    )
    return (
      <main className="mx-auto max-w-xl p-4">
        <Card>
          <CardHeader>
            <CardTitle>{t('booking.statusTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-[hsl(var(--fg-secondary))]">{msg}</CardContent>
        </Card>
      </main>
    )
  }

  const booking = statusQuery.data
  const canCancel = ['scheduled', 'pending', 'confirmed'].includes(booking.status)

  return (
    <main className="mx-auto max-w-xl p-4">
      <Card>
        <CardHeader>
          <CardTitle>{t('booking.statusTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="flex items-center justify-between">
            <span>{t('booking.statusLabel')}</span>
            <Badge>{t(`booking.status.${booking.status}`)}</Badge>
          </div>
          <p className="text-xs text-[hsl(var(--fg-secondary))]">
            {new Date(booking.startTime).toLocaleString(locale)}
          </p>
          {booking.declineReason ? (
            <p className="rounded-xl bg-[hsl(var(--surface-muted))] p-3 text-xs">
              {booking.declineReason}
            </p>
          ) : null}
          {canCancel ? (
            <Button
              type="button"
              variant="destructive"
              className="min-h-[44px] w-full"
              disabled={cancelMutation.isPending}
              onClick={() => void cancelMutation.mutateAsync(undefined)}
            >
              {t('booking.cancelButton')}
            </Button>
          ) : null}
        </CardContent>
      </Card>
    </main>
  )
}
