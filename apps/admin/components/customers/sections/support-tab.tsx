'use client'

// ============================================
// support-tab.tsx
// ============================================

import { useTranslations } from 'next-intl'
import type { Workspace360Data } from '@/hooks/use-admin-customers'
import type { AdminLocale } from '@/components/admin-shell/admin-nav'

import { Badge, Button, TabsContent } from '@/components/ui'
import { adminDateTime } from '@/lib/admin-format'

export interface SupportTabProps {
  data: Workspace360Data
  dateLocale: AdminLocale
  onOpenSupport: () => void
}

export function SupportTab({ data, dateLocale, onOpenSupport }: SupportTabProps) {
  const t = useTranslations()
  return (
    <TabsContent value="support" className="space-y-4 mt-4 text-xs">
      <div className="flex justify-between items-center">
        <p className="text-muted-foreground">{t('admin.customers.supportNotice')}</p>
        <Button size="sm" onClick={() => onOpenSupport()}>
          {t('admin.customers.openSupportSession')}
        </Button>
      </div>

      {data.supportSessions.length === 0 ? (
        <p className="text-center text-muted-foreground py-4">
          {t('admin.customers.noSupportSessions')}
        </p>
      ) : (
        <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
          {data.supportSessions.map((s) => (
            <div key={s.id} className="p-3 space-y-1">
              <div className="flex justify-between font-medium">
                <span>{s.admin_email}</span>
                <Badge variant={s.is_revoked ? 'destructive' : 'default'} className="text-xs">
                  {s.is_revoked ? t('admin.customers.revoked') : t('admin.customers.activeSession')}
                </Badge>
              </div>
              <div className="text-muted-foreground">{s.reason}</div>
              <div className="text-xs text-muted-foreground tabular-nums">
                {t('admin.customers.expiresAt')} {adminDateTime(s.expires_at, dateLocale)}
              </div>
            </div>
          ))}
        </div>
      )}
    </TabsContent>
  )
}
