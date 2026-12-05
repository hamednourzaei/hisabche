'use client'

import { useTranslations } from 'next-intl'
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  EmptyState,
  Skeleton,
  TableColumn,
} from '@/components/ui'
import { useAdminAccounts } from '@/hooks/use-admin-security'
import { type AdminAccountItem } from '@/hooks/use-admin-security'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDate } from '@/lib/admin-format'
import { ErrorState, useAdminTableT } from '@/components/admin-shell/admin-ui'
import { PermissionMatrix } from '../permission-matrix'

// ─── TAB 2: ROLES & ACCOUNTS ────────────────────────────────────────

export function RolesTabContent() {
  const t = useTranslations()

  const {
    data: accountsData,
    isLoading: accountsLoading,
    isError: accountsError,
    refetch: refetchAccounts,
  } = useAdminAccounts()

  const accounts = accountsData?.accounts ?? []
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const accountColumns: TableColumn<AdminAccountItem>[] = [
    {
      id: 'email',
      labelKey: 'admin.security.email',
      locked: true,
      render: (acc) => <span className="font-medium text-foreground">{acc.email}</span>,
      sortValue: (acc) => acc.email,
    },
    {
      id: 'role',
      labelKey: 'admin.security.role',
      render: (acc) => (
        <Badge variant="outline" className="font-mono text-xs">
          {acc.role}
        </Badge>
      ),
      sortValue: (acc) => acc.role,
    },
    {
      id: 'status',
      labelKey: 'admin.security.status',
      render: (acc) => (
        <Badge variant={acc.isActive ? 'default' : 'secondary'} className="text-xs">
          {acc.isActive ? t('admin.security.active') : t('admin.security.inactive')}
        </Badge>
      ),
      sortValue: (acc) => (acc.isActive ? 1 : 0),
    },
    {
      id: 'created',
      labelKey: 'admin.security.created',
      render: (acc) => (
        <span className="text-xs tabular-nums text-muted-foreground">
          {adminDate(acc.createdAt, locale)}
        </span>
      ),
      sortValue: (acc) => acc.createdAt,
    },
  ]

  return (
    <div className="space-y-6">
      {/* V63 #52 — permissions × the seven fixed roles, from the catalogue the guard reads */}
      <PermissionMatrix />

      {/* Admin Accounts Table */}
      <Card>
        <CardHeader className="text-start">
          <CardTitle>{t('admin.security.adminAccountsTitle')}</CardTitle>
          <CardDescription>{t('admin.security.adminAccountsDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          {accountsLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-14 rounded-[var(--radius-md)]" />
              ))}
            </div>
          ) : accountsError ? (
            <ErrorState
              message={t('admin.security.accountsLoadError')}
              onRetry={() => void refetchAccounts()}
            />
          ) : (
            <DataTable
              tableId="admin-accounts"
              t={tableT}
              rows={accounts}
              columns={accountColumns}
              rowKey={(acc) => acc.id}
              caption={t('admin.security.adminAccountsTitle')}
              minWidthClass="min-w-[560px]"
              emptyState={
                <EmptyState
                  title={t('admin.security.noAccounts')}
                  description={t('admin.security.noAccountsHint')}
                />
              }
            />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
