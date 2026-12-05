'use client'

import { useTranslations } from 'next-intl'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  DataTable,
  EmptyState,
  Skeleton,
  TableColumn,
} from '@/components/ui'
import { useAdminPlanPrices } from '@/hooks/use-admin-billing'
import { type PlanPriceItem } from '@/hooks/use-admin-billing'
import { useAdminTableT } from '@/components/admin-shell/admin-ui'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDate, adminMoney, UNKNOWN_VALUE } from '@/lib/admin-format'

// ─── PLAN PRICES CATALOGUE ──────────────────────────────────────────

export function PlanPricesCatalog() {
  const t = useTranslations()
  const { data, isLoading } = useAdminPlanPrices()
  const prices = data?.prices ?? []
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const columns: TableColumn<PlanPriceItem>[] = [
    {
      id: 'plan',
      labelKey: 'admin.revenue.plan',
      locked: true,
      render: (p) => <span className="font-mono font-bold text-foreground">{p.plan}</span>,
      sortValue: (p) => p.plan,
    },
    {
      id: 'toman',
      labelKey: 'admin.revenue.priceToman',
      render: (p) => (
        <span className="font-semibold tabular-nums text-foreground">
          {adminMoney(p.amount_irr / 10, 'IRT', locale)}
        </span>
      ),
      sortValue: (p) => p.amount_irr,
    },
    {
      id: 'irr',
      labelKey: 'admin.revenue.priceIrr',
      showFrom: 'md',
      render: (p) => (
        <span className="font-mono tabular-nums text-muted-foreground">
          {adminMoney(p.amount_irr, 'IRR', locale)}
        </span>
      ),
      sortValue: (p) => p.amount_irr,
    },
    {
      id: 'from',
      labelKey: 'admin.revenue.effectiveFrom',
      showFrom: 'md',
      render: (p) => (
        <span className="tabular-nums text-muted-foreground">
          {adminDate(p.effective_from, locale)}
        </span>
      ),
      sortValue: (p) => p.effective_from,
    },
    {
      id: 'until',
      labelKey: 'admin.revenue.effectiveUntil',
      showFrom: 'lg',
      render: (p) => (
        <span className="tabular-nums text-muted-foreground">
          {p.effective_until
            ? adminDate(p.effective_until, locale)
            : t('admin.revenue.effectiveUntilOpen')}
        </span>
      ),
      sortValue: (p) => p.effective_until,
    },
    {
      id: 'createdBy',
      labelKey: 'admin.revenue.createdBy',
      showFrom: 'lg',
      render: (p) => <span className="text-muted-foreground">{p.created_by ?? UNKNOWN_VALUE}</span>,
      sortValue: (p) => p.created_by,
    },
  ]

  return (
    <Card>
      <CardHeader className="text-start">
        <CardTitle>{t('admin.revenue.priceCatalogTitle')}</CardTitle>
        <CardDescription>{t('admin.revenue.priceCatalogDesc')}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-12 rounded-xl" />
            ))}
          </div>
        ) : prices.length === 0 ? (
          <EmptyState
            title={t('admin.revenue.noPrices')}
            description={t('admin.revenue.defaultPricesActive')}
          />
        ) : (
          <DataTable
            tableId="admin-plan-prices"
            t={tableT}
            rows={prices}
            columns={columns}
            rowKey={(p) => p.id}
            caption={t('admin.revenue.priceCatalogTitle')}
            emptyState={
              <EmptyState
                title={t('admin.revenue.noPrices')}
                description={t('admin.revenue.defaultPricesActive')}
              />
            }
          />
        )}
      </CardContent>
    </Card>
  )
}
