'use client'

// ============================================
// members-tab.tsx
// ============================================

import { useTranslations } from 'next-intl'
import type { Workspace360Data } from '@/hooks/use-admin-customers'
import type { AdminLocale } from '@/components/admin-shell/admin-nav'

import { Badge, Button, EmptyState, TabsContent } from '@/components/ui'
import { adminDate } from '@/lib/admin-format'

import type { UserAction } from './types'

export interface MembersTabProps {
  data: Workspace360Data
  dateLocale: AdminLocale
  onUserAction: (userId: string, action: UserAction) => void
}

export function MembersTab({ data, dateLocale, onUserAction }: MembersTabProps) {
  const t = useTranslations()
  return (
    <TabsContent value="members" className="space-y-4 mt-4 text-xs">
      {data.members.length === 0 ? (
        <EmptyState title={t('admin.customers.noMembers')} />
      ) : (
        <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
          {data.members.map((m) => (
            <div
              key={m.id}
              className="p-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between hover:bg-muted/30"
            >
              <div>
                <div className="font-mono font-medium text-foreground">{m.email ?? m.user_id}</div>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline" className="text-xs uppercase">
                    {m.role}
                  </Badge>
                  <span className="text-muted-foreground tabular-nums text-xs">
                    {adminDate(m.created_at, dateLocale)}
                  </span>
                </div>
              </div>

              {/* User Actions */}
              <div className="flex flex-wrap gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => onUserAction(m.user_id, 'revoke_sessions')}
                >
                  {t('admin.customers.revokeSessions')}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => onUserAction(m.user_id, 'reset_mfa')}
                >
                  {t('admin.customers.resetMfa')}
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => onUserAction(m.user_id, 'suspend')}
                >
                  {t('admin.customers.suspendUser')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </TabsContent>
  )
}
