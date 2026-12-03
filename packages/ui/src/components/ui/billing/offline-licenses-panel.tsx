'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { KeyRound } from 'lucide-react'
import {
  useMyCapabilities,
  useOfflineLicenseAction,
  useOfflineLicenseLogs,
  useOfflineLicenseReviewQueue,
  useOfflineLicenseRevocations,
  useOfflineLicenses,
  useCreateOfflineLicense,
  useRevokeOfflineLicense,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { StructuredDataView } from '../unwired/structured-kv'

export function OfflineLicensesPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canManage = caps.can('billing.manage') === true
  const [licenseId, setLicenseId] = useState('')
  const [deviceFingerprint, setDeviceFingerprint] = useState('')

  const licenses = useOfflineLicenses(canManage)
  const revocations = useOfflineLicenseRevocations(canManage)
  const logs = useOfflineLicenseLogs(canManage)
  const reviewQueue = useOfflineLicenseReviewQueue(canManage)
  const createLicense = useCreateOfflineLicense()
  const revokeLicense = useRevokeOfflineLicense()
  const licenseAction = useOfflineLicenseAction('activate-seat')

  if (!canManage) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="size-4" aria-hidden="true" />
          <span>{t('workbench.sections.offlineLicenses')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Input
            value={licenseId}
            onChange={(e) => setLicenseId(e.target.value)}
            placeholder={t('workbench.fields.licenseId')}
          />
          <Input
            value={deviceFingerprint}
            onChange={(e) => setDeviceFingerprint(e.target.value)}
            placeholder={t('workbench.fields.deviceId')}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            disabled={createLicense.isPending}
            onClick={() => void createLicense.mutateAsync({ seats: 1 })}
          >
            {t('common.create')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={!licenseId.trim() || revokeLicense.isPending}
            onClick={() => void revokeLicense.mutateAsync({ licenseId: licenseId.trim() })}
          >
            {t('workbench.actions.revoke')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!licenseId.trim() || !deviceFingerprint.trim() || licenseAction.isPending}
            onClick={() =>
              void licenseAction.mutateAsync({
                id: licenseId.trim(),
                deviceFingerprint: deviceFingerprint.trim(),
              })
            }
          >
            {t('workbench.actions.activateSeat')}
          </Button>
        </div>
        <StructuredDataView
          data={{
            licenses: Array.isArray(licenses.data) ? licenses.data.length : 0,
            revocations: Array.isArray(revocations.data) ? revocations.data.length : 0,
            logs: Array.isArray(logs.data) ? logs.data.length : 0,
            reviewQueue: Array.isArray(reviewQueue.data) ? reviewQueue.data.length : 0,
          }}
        />
      </CardContent>
    </Card>
  )
}
