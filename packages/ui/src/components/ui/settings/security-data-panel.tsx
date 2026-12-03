'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Lock } from 'lucide-react'
import {
  useCloudMigrationJob,
  useCloudMigrationJobAction,
  useCreateCloudMigrationJob,
  useEmailOtpStatus,
  useLockConfirmationCard,
  useMigration,
  useMyCapabilities,
  useRequestEmailOtp,
  useVerifyEmailOtp,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { StructuredDataView } from '../unwired/structured-kv'

export function SecurityDataPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canManage = caps.can('settings.manage') === true || caps.can('permissions.manage') === true
  const [jobId, setJobId] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [cardId, setCardId] = useState('')

  const otpStatus = useEmailOtpStatus(canManage)
  const requestOtp = useRequestEmailOtp()
  const verifyOtp = useVerifyEmailOtp()
  const migration = useMigration(jobId || null)
  const cloudJob = useCloudMigrationJob(jobId || undefined)
  const createCloudJob = useCreateCloudMigrationJob()
  const cloudJobAction = useCloudMigrationJobAction('confirm')
  const lockCard = useLockConfirmationCard()

  if (!canManage) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lock className="size-4" aria-hidden="true" />
          <span>{t('workbench.sections.securityData')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Input value={otpCode} onChange={(e) => setOtpCode(e.target.value)} placeholder="OTP" />
          <Input
            value={jobId}
            onChange={(e) => setJobId(e.target.value)}
            placeholder={t('workbench.fields.jobId')}
          />
          <Input
            value={cardId}
            onChange={(e) => setCardId(e.target.value)}
            placeholder={t('workbench.fields.cardId')}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={requestOtp.isPending}
            onClick={() => void requestOtp.mutateAsync({})}
          >
            {t('workbench.actions.requestOtp')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!otpCode.trim() || verifyOtp.isPending}
            onClick={() => void verifyOtp.mutateAsync({ code: otpCode.trim() })}
          >
            {t('workbench.actions.verifyOtp')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={createCloudJob.isPending}
            onClick={() => void createCloudJob.mutateAsync({ source: 'sqlite' })}
          >
            {t('workbench.actions.startMigration')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!jobId.trim() || cloudJobAction.isPending}
            onClick={() => void cloudJobAction.mutateAsync({ id: jobId.trim() })}
          >
            {t('common.confirm')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!cardId.trim() || lockCard.isPending}
            onClick={() => void lockCard.mutateAsync(cardId.trim())}
          >
            {t('workbench.actions.lockCard')}
          </Button>
        </div>
        <StructuredDataView data={cloudJob.data ?? otpStatus.data ?? migration.data} />
      </CardContent>
    </Card>
  )
}
