'use client'

import { useTranslations } from 'next-intl'
import { useUsage } from '@hisabche/api'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Progress } from '../progress'

export function UsageWidget() {
  const t = useTranslations()
  const { data, isLoading } = useUsage()

  if (isLoading) return <div>{t('billing.loading')}</div>
  if (!data) return null

  const { usage, limits, plan, isTrial } = data

  const getProgress = (used: number, limit: number | null) => {
    if (limit === null) return 100
    return Math.min((used / limit) * 100, 100)
  }

  const showWarning = !isTrial && plan === 'free'

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium">{t('billing.usage.title')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {showWarning && (
          <div className="rounded-[var(--radius-sm)] border border-[hsl(var(--color-warning)/0.3)] bg-[hsl(var(--color-warning)/0.12)] p-2 text-xs text-[hsl(var(--color-warning))]">
            ⚠️ {t('billing.usage.freeWarning')}
          </div>
        )}

        <div>
          <div className="flex justify-between text-sm">
            <span>{t('billing.usage.invoices')}</span>
            <span>
              {usage.invoices} / {limits.invoices ?? '∞'}
            </span>
          </div>
          <Progress value={getProgress(usage.invoices, limits.invoices)} className="h-2" />
        </div>

        <div>
          <div className="flex justify-between text-sm">
            <span>{t('billing.usage.users')}</span>
            <span>
              {usage.users} / {limits.users ?? '∞'}
            </span>
          </div>
          <Progress value={getProgress(usage.users, limits.users)} className="h-2" />
        </div>

        <div>
          <div className="flex justify-between text-sm">
            <span>{t('billing.usage.workspaces')}</span>
            <span>
              {usage.workspaces} / {limits.workspaces ?? '∞'}
            </span>
          </div>
          <Progress value={getProgress(usage.workspaces, limits.workspaces)} className="h-2" />
        </div>
      </CardContent>
    </Card>
  )
}
