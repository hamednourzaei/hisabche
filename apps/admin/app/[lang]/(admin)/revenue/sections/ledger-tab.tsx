'use client'

import { useTranslations } from 'next-intl'
import { Badge, DataTable, EmptyState, Skeleton, TableColumn } from '@/components/ui'
import { useAdminBillingLedger } from '@/hooks/use-admin-billing'
import { type BillingLedgerItem } from '@/hooks/use-admin-billing'
import { ErrorState, useAdminTableT } from '@/components/admin-shell/admin-ui'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime, adminMoney, UNKNOWN_VALUE } from '@/lib/admin-format'

// ─── BILLING LEDGER TAB ─────────────────────────────────────────────

export function BillingLedgerTabContent() {
  const t = useTranslations()
  const { data, isLoading, isError, refetch } = useAdminBillingLedger({ limit: 50 })
  const entries = data?.entries ?? []
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const columns: TableColumn<BillingLedgerItem>[] = [
    {
      id: 'when',
      labelKey: 'admin.revenue.when',
      render: (e) => (
        <span className="tabular-nums text-muted-foreground">
          {adminDateTime(e.created_at, locale)}
        </span>
      ),
      sortValue: (e) => e.created_at,
    },
    {
      id: 'type',
      labelKey: 'admin.revenue.type',
      render: (e) => <LedgerBadge type={e.entry_type} />,
      sortValue: (e) => e.entry_type,
    },
    {
      id: 'workspace',
      labelKey: 'admin.revenue.workspace',
      showFrom: 'md',
      render: (e) =>
        e.workspace_id ? (
          <span className="font-mono text-xs text-muted-foreground">
            {e.workspace_id.slice(0, 8)}…<span className="sr-only">{e.workspace_id}</span>
          </span>
        ) : (
          UNKNOWN_VALUE
        ),
    },
    {
      id: 'amount',
      labelKey: 'admin.revenue.amount',
      align: 'end',
      render: (e) => (
        <span
          className={
            e.amount_irr >= 0
              ? 'tabular-nums font-semibold text-success'
              : 'tabular-nums font-semibold text-destructive'
          }
        >
          {e.amount_irr >= 0 ? '+' : ''}
          {adminMoney(e.amount_irr, 'IRR', locale)}
        </span>
      ),
      sortValue: (e) => e.amount_irr,
    },
    {
      id: 'description',
      labelKey: 'admin.revenue.description',
      showFrom: 'lg',
      render: (e) => (
        <span className="block max-w-[200px] truncate text-muted-foreground">
          {e.description ?? UNKNOWN_VALUE}
        </span>
      ),
    },
    {
      id: 'actor',
      labelKey: 'admin.revenue.actor',
      showFrom: 'lg',
      render: (e) => <span className="text-muted-foreground">{e.actor_email}</span>,
      sortValue: (e) => e.actor_email,
    },
    {
      id: 'idempotency',
      labelKey: 'admin.revenue.idempotencyKey',
      showFrom: 'lg',
      render: (e) => (
        <span className="block max-w-[100px] truncate font-mono text-xs text-muted-foreground">
          {e.idempotency_key ?? UNKNOWN_VALUE}
        </span>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      {isLoading && (
        <div className="space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      )}

      {isError && !isLoading && (
        <ErrorState message={t('admin.revenue.ledgerError')} onRetry={() => void refetch()} />
      )}

      {!isLoading && !isError && (
        <DataTable
          tableId="admin-billing-ledger"
          t={tableT}
          rows={entries}
          columns={columns}
          rowKey={(e) => e.id}
          caption={t('admin.hubs.revenue.ledger')}
          minWidthClass="min-w-[860px]"
          emptyState={
            <EmptyState
              title={t('admin.revenue.emptyLedger')}
              description={t('admin.revenue.emptyLedgerHint')}
            />
          }
        />
      )}
    </div>
  )
}

export function LedgerBadge({ type }: { type: string }) {
  let variant: 'default' | 'secondary' | 'destructive' | 'outline' = 'secondary'
  if (type === 'PAYMENT' || type === 'UPGRADE_CREDIT') variant = 'default'
  if (type === 'REFUND') variant = 'destructive'
  if (type === 'ADJUSTMENT') variant = 'outline'
  return (
    <Badge variant={variant} className="text-xs">
      {type}
    </Badge>
  )
}
