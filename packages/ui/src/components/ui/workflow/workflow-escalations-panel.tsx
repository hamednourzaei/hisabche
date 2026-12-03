'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { GitPullRequest } from 'lucide-react'
import {
  useMyCapabilities,
  useStartWorkflowInstance,
  useWorkflowEscalations,
  useWorkflowInstanceAction,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { StructuredDataView } from '../unwired/structured-kv'

export function WorkflowEscalationsPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canWorkflow = caps.can('workflow.read') === true || caps.can('approval.read') === true
  const [templateId, setTemplateId] = useState('')
  const [instanceId, setInstanceId] = useState('')

  const escalations = useWorkflowEscalations(canWorkflow)
  const startInstance = useStartWorkflowInstance()
  const actInstance = useWorkflowInstanceAction('rollback')

  if (!canWorkflow) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <GitPullRequest className="size-4" aria-hidden="true" />
          <span>{t('workbench.sections.workflows')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Input
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value)}
            placeholder={t('workbench.fields.templateId')}
          />
          <Input
            value={instanceId}
            onChange={(e) => setInstanceId(e.target.value)}
            placeholder={t('workbench.fields.instanceId')}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            disabled={!templateId.trim() || startInstance.isPending}
            onClick={() =>
              void startInstance.mutateAsync({
                workflow_id: templateId.trim(),
                entity_type: 'invoice',
                entity_id: instanceId.trim() || templateId.trim(),
              })
            }
          >
            {t('common.start')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!instanceId.trim() || actInstance.isPending}
            onClick={() => void actInstance.mutateAsync({ id: instanceId.trim() })}
          >
            {t('workbench.actions.rollback')}
          </Button>
        </div>
        <StructuredDataView data={escalations.data} />
      </CardContent>
    </Card>
  )
}
