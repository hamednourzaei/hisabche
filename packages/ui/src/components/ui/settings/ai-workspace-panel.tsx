'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Sparkles } from 'lucide-react'
import {
  useAiConfig,
  useCmsRemoteContent,
  useCreateWorkspace,
  useMyCapabilities,
  useSaveAiConfig,
  useSetAiQuota,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { StructuredDataView } from '../unwired/structured-kv'

export function AiWorkspacePanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canManage = caps.can('settings.manage') === true
  const [wsName, setWsName] = useState('')

  const aiConfig = useAiConfig()
  const saveAiConfig = useSaveAiConfig()
  const setAiQuota = useSetAiQuota()
  const createWorkspace = useCreateWorkspace()
  const cmsContent = useCmsRemoteContent()

  if (!canManage) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="size-4" aria-hidden="true" />
          <span>{t('workbench.sections.aiWorkspace')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Input
            className="max-w-xs"
            value={wsName}
            onChange={(e) => setWsName(e.target.value)}
            placeholder={t('workbench.fields.workspaceName')}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!wsName.trim() || createWorkspace.isPending}
            onClick={() => void createWorkspace.mutateAsync({ name: wsName.trim() })}
          >
            {t('workbench.actions.createWorkspace')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={saveAiConfig.isPending}
            onClick={() =>
              void saveAiConfig.mutateAsync({
                provider: 'openai',
                model: 'gpt-4o-mini',
                systemPrompt: '',
                topupContact: '',
                isEnabled: true,
              })
            }
          >
            {t('common.save')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={setAiQuota.isPending}
            onClick={() =>
              void setAiQuota.mutateAsync({
                workspaceId: wsName.trim() || 'default',
                monthlyLimit: 100,
              })
            }
          >
            {t('workbench.actions.setQuota')}
          </Button>
        </div>
        <StructuredDataView data={aiConfig.data ?? cmsContent.content} />
      </CardContent>
    </Card>
  )
}
