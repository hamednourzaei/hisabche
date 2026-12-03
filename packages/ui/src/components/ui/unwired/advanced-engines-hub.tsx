'use client'

import { useTranslations } from 'next-intl'
import { useMyCapabilities } from '@hisabche/api'
import { PageShellHeader, PageTemplate } from '../page-template'
import { Card, CardContent } from '../card'
import { AdvancedOpsEnginesPanel } from './advanced-ops-engines-panel'
import { AdvancedOmegaEnginesPanel } from './advanced-omega-engines-panel'

export function AdvancedEnginesHubContainer() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canRead = caps.can('report.operational.read') === true

  if (!canRead) {
    return (
      <PageTemplate template="hub">
        <PageShellHeader title={t('engines.title')} subtitle={t('engines.subtitle')} />
        <Card>
          <CardContent className="py-8 text-center text-sm text-[hsl(var(--fg-secondary))]">
            {t('common.forbidden')}
          </CardContent>
        </Card>
      </PageTemplate>
    )
  }

  return (
    <PageTemplate template="hub">
      <PageShellHeader title={t('engines.title')} subtitle={t('engines.subtitle')} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AdvancedOpsEnginesPanel />
        <AdvancedOmegaEnginesPanel />
      </div>
    </PageTemplate>
  )
}
