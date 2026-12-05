'use client'

// ============================================
// Announcements — what the banner is saying today.
// ============================================

import { useTranslations } from 'next-intl'

import { Badge, Card, EmptyState, Skeleton } from '@/components/ui'
import { useAdminAnnouncements } from '@/hooks/use-admin-ops'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime } from '@/lib/admin-format'

// ─── TAB 4: ANNOUNCEMENTS & MAINTENANCE ──────────────────────────────

export function AnnouncementsTabContent() {
  const dateLocale = useAdminLocale()
  const t = useTranslations()
  const { data, isLoading, isError } = useAdminAnnouncements()
  const announcements = data?.announcements ?? []

  return (
    <div className="space-y-4">
      {isLoading && (
        <div className="space-y-2">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      )}

      {isError && !isLoading && (
        <Card className="p-8">
          <EmptyState title={t('admin.operations.announcementsError')} />
        </Card>
      )}

      {!isLoading && !isError && announcements.length === 0 && (
        <Card className="p-8">
          <EmptyState
            title={t('admin.operations.noAnnouncements')}
            description={t('admin.operations.noAnnouncementsHint')}
          />
        </Card>
      )}

      {!isLoading && !isError && announcements.length > 0 && (
        <div className="space-y-3">
          {announcements.map((a) => (
            <Card key={a.id} className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-semibold text-foreground text-sm">{a.title}</div>
                <Badge
                  variant={
                    a.level === 'MAINTENANCE' || a.level === 'CRITICAL' ? 'destructive' : 'default'
                  }
                  className="text-xs"
                >
                  {a.level}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground whitespace-pre-wrap">{a.message}</p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1 border-t border-border">
                <span>
                  {t('admin.operations.startsAt')} {adminDateTime(a.starts_at, dateLocale)}
                </span>
                {a.ends_at && (
                  <span>
                    | {t('admin.operations.endsAt')} {adminDateTime(a.ends_at, dateLocale)}
                  </span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
