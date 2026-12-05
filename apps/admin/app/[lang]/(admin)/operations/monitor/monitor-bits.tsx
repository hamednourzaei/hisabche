'use client'

// Shared value rendering for the monitor tab. A number that could not be read
// stays «—»; an open percentile bucket says «≥ n» rather than an exact claim.
import { useTranslations } from 'next-intl'
import { formatBytes } from '@hisabche/formatting'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { Badge } from '@/components/ui'
import type { AdminLocale } from '@/components/admin-shell/admin-nav'
import { adminNumber, UNKNOWN_VALUE } from '@/lib/admin-format'
import type { CoreStatus, MonitorRange, PercentileEstimate } from '@/hooks/use-admin-monitor'

export const RANGES: readonly MonitorRange[] = ['1h', '24h', '7d', '30d', '90d']
export const CORE_GROUPS = [
  'identity',
  'commerce',
  'finance',
  'operations',
  'people',
  'industry',
  'sync',
  'intelligence',
  'platform',
] as const

/** Shared formatter; null stays UNKNOWN — the formatter itself never sees null. */
export function bytes(value: number | null, locale: string): string {
  return value === null || !Number.isFinite(value) ? UNKNOWN_VALUE : formatBytes(value, locale)
}

export function percent(value: number, total: number): string {
  if (total <= 0) return UNKNOWN_VALUE
  return `${((value / total) * 100).toFixed(2)}%`
}

export function percentileText(estimate: PercentileEstimate | null, locale: AdminLocale): string {
  if (!estimate) return UNKNOWN_VALUE
  const value = adminNumber(estimate.value, locale)
  return estimate.atLeast ? `≥ ${value}` : value
}

const STATUS_VARIANT: Record<CoreStatus, 'default' | 'outline' | 'destructive' | 'secondary'> = {
  healthy: 'default',
  warning: 'outline',
  critical: 'destructive',
  unknown: 'secondary',
}

export function CoreStatusBadge({ status }: { status: CoreStatus }) {
  const t = useTranslations()
  return (
    <Badge variant={STATUS_VARIANT[status]} className="text-xs">
      {t(`admin.operations.monitor.status.${status}`)}
    </Badge>
  )
}

export function StateBadge({ state }: { state: string }) {
  const t = useTranslations()
  const variant =
    state === 'breaching'
      ? 'destructive'
      : state === 'pending'
        ? 'outline'
        : state === 'ok'
          ? 'default'
          : 'secondary'
  return (
    <Badge variant={variant} className="text-xs">
      {t(`admin.operations.monitor.state.${state}`)}
    </Badge>
  )
}

export function TrendMark({ trend }: { trend: number | null }) {
  if (trend === null) return <Minus className="size-3.5 text-muted-foreground" aria-hidden="true" />
  if (trend > 0)
    return (
      <ArrowUpRight className="size-3.5 text-[hsl(var(--color-destructive))]" aria-hidden="true" />
    )
  if (trend < 0)
    return (
      <ArrowDownRight className="size-3.5 text-[hsl(var(--color-success))]" aria-hidden="true" />
    )
  return <Minus className="size-3.5 text-muted-foreground" aria-hidden="true" />
}
