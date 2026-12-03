'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { FileSearch } from 'lucide-react'
import {
  useAuditCleanup,
  useAuditEntityHistory,
  useAuditExport,
  useAuditStats,
  useAuditUserHistory,
  useMyCapabilities,
  useSaveSoD,
  useSoD,
  useSoDOverrides,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { StructuredDataView } from '../unwired/structured-kv'

export function GovernanceAuditPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canAudit = caps.can('audit.read') === true || caps.can('permissions.manage') === true
  const [entityType, setEntityType] = useState('invoice')
  const [entityId, setEntityId] = useState('')
  const [userId, setUserId] = useState('')

  const stats = useAuditStats(canAudit)
  const entityHistory = useAuditEntityHistory(entityType, entityId, canAudit && Boolean(entityId))
  const userHistory = useAuditUserHistory(userId, canAudit && Boolean(userId))
  const exportAudit = useAuditExport()
  const cleanupAudit = useAuditCleanup()
  const sod = useSoD()
  const saveSoD = useSaveSoD()
  const sodOverrides = useSoDOverrides()

  if (!canAudit) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileSearch className="size-4" aria-hidden="true" />
          <span>{t('workbench.sections.audit')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Input
            value={entityType}
            onChange={(e) => setEntityType(e.target.value)}
            placeholder="invoice"
          />
          <Input
            value={entityId}
            onChange={(e) => setEntityId(e.target.value)}
            placeholder={t('workbench.fields.entityId')}
          />
          <Input
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            placeholder={t('workbench.fields.userId')}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={exportAudit.isPending}
            onClick={() => void exportAudit.mutateAsync({ format: 'csv' })}
          >
            {t('workbench.actions.export')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={cleanupAudit.isPending}
            onClick={() => void cleanupAudit.mutateAsync({ retentionDays: 365 })}
          >
            {t('workbench.actions.cleanup')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={saveSoD.isPending}
            onClick={() => void saveSoD.mutateAsync({ mode: 'off', disabledRules: [] })}
          >
            {t('common.save')}
          </Button>
        </div>
        <StructuredDataView
          data={
            entityHistory.data ?? userHistory.data ?? stats.data ?? sod.data ?? sodOverrides.data
          }
        />
      </CardContent>
    </Card>
  )
}
