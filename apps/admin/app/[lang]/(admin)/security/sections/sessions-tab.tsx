'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Button, DataTable, EmptyState, Skeleton, TableColumn } from '@/components/ui'
import { useAdminSessions, useRevokeAdminSession } from '@/hooks/use-admin-security'
import { type AdminSessionItem } from '@/hooks/use-admin-security'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime } from '@/lib/admin-format'
import { ErrorState, useAdminTableT } from '@/components/admin-shell/admin-ui'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'

// ─── TAB 3: ACTIVE SESSIONS ─────────────────────────────────────────

export function SessionsTabContent() {
  const t = useTranslations()
  const { data, isLoading, isError, refetch } = useAdminSessions()
  const { mutateAsync: revokeSession } = useRevokeAdminSession()
  const [targetSession, setTargetSession] = useState<AdminSessionItem | null>(null)

  const sessions = data?.sessions ?? []
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const columns: TableColumn<AdminSessionItem>[] = [
    {
      id: 'admin',
      labelKey: 'admin.security.adminUser',
      locked: true,
      render: (sess) => <span className="font-medium text-foreground">{sess.adminEmail}</span>,
      sortValue: (sess) => sess.adminEmail,
    },
    {
      id: 'session',
      labelKey: 'admin.security.sessionId',
      render: (sess) => <span className="font-mono text-xs text-muted-foreground">{sess.id}</span>,
    },
    {
      id: 'signIn',
      labelKey: 'admin.security.lastSignIn',
      showFrom: 'md',
      render: (sess) => (
        <span className="text-xs tabular-nums text-muted-foreground">
          {adminDateTime(sess.lastSignInAt, locale)}
        </span>
      ),
      sortValue: (sess) => sess.lastSignInAt,
    },
    {
      id: 'created',
      labelKey: 'admin.security.createdAt',
      showFrom: 'md',
      render: (sess) => (
        <span className="text-xs tabular-nums text-muted-foreground">
          {adminDateTime(sess.createdAt, locale)}
        </span>
      ),
      sortValue: (sess) => sess.createdAt,
    },
    {
      id: 'actions',
      labelKey: 'admin.security.actions',
      align: 'end',
      locked: true,
      render: (sess) => (
        <Button
          variant="destructive"
          size="sm"
          aria-label={t('admin.security.revokeSessionFor', { email: sess.adminEmail })}
          onClick={() => setTargetSession(sess)}
        >
          {t('admin.security.revokeSession')}
        </Button>
      ),
    },
  ]

  const handleRevokeConfirm = async ({
    stepUpTimestamp,
  }: {
    stepUpTimestamp: string
    reason?: string
  }) => {
    if (!targetSession) return
    await revokeSession({
      userId: targetSession.userId,
      stepUpTimestamp,
    })
    void refetch()
  }

  return (
    <div className="space-y-4">
      {isLoading && (
        <div className="space-y-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      )}

      {isError && !isLoading && (
        <ErrorState message={t('admin.security.sessionsError')} onRetry={() => void refetch()} />
      )}

      {!isLoading && !isError && (
        <DataTable
          tableId="admin-sessions"
          t={tableT}
          rows={sessions}
          columns={columns}
          rowKey={(sess) => sess.id}
          caption={t('admin.hubs.security.sessions')}
          minWidthClass="min-w-[720px]"
          emptyState={
            <EmptyState
              title={t('admin.security.noSessions')}
              description={t('admin.security.noSessionsHint')}
            />
          }
        />
      )}

      {/* Step-up Dialog for Revocation */}
      <StepUpDialog
        open={Boolean(targetSession)}
        onOpenChange={(open) => !open && setTargetSession(null)}
        title={t('admin.security.revokeConfirmTitle')}
        description={t('admin.security.revokeConfirmDesc', {
          email: targetSession?.adminEmail ?? '',
        })}
        destructive
        requireReason
        reasonLabel={t('admin.security.revokeReason')}
        confirmLabel={t('admin.security.confirmRevoke')}
        onConfirm={handleRevokeConfirm}
      />
    </div>
  )
}
