'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Laptop } from 'lucide-react'
import {
  useBillingDeviceAction,
  useBillingDevices,
  useBillingUpgradeCredit,
  useClaimSubscriptionOrder,
  useCreateSubscriptionOrder,
  useMyCapabilities,
  useProvisionFromOrder,
  useSaveBillingConfig,
  useVerifyBillingOrderPayment,
} from '@hisabche/api'
import { useBookCurrency } from '../../../hooks/use-book-currency'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { StructuredDataView } from '../unwired/structured-kv'

export function BillingDevicesPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const bookCurrency = useBookCurrency() as Parameters<
    ReturnType<typeof useCreateSubscriptionOrder>['mutateAsync']
  >[0]['currency']
  const canBilling = caps.can('billing.manage') === true || caps.can('billing.read') === true
  const [deviceId, setDeviceId] = useState('')
  const [orderId, setOrderId] = useState('')
  const [planCode, setPlanCode] = useState('pro')

  const devices = useBillingDevices(canBilling)
  const deviceAction = useBillingDeviceAction('release')
  const upgradeCredit = useBillingUpgradeCredit(canBilling)
  const verifyPayment = useVerifyBillingOrderPayment()
  const createOrder = useCreateSubscriptionOrder()
  const claimOrder = useClaimSubscriptionOrder()
  const saveConfig = useSaveBillingConfig()
  const provisionOrder = useProvisionFromOrder()

  if (!canBilling) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Laptop className="size-4" aria-hidden="true" />
          <span>{t('workbench.sections.billingDevices')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Input
            value={deviceId}
            onChange={(e) => setDeviceId(e.target.value)}
            placeholder={t('workbench.fields.deviceId')}
          />
          <Input
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
            placeholder={t('workbench.fields.orderId')}
          />
          <Input value={planCode} onChange={(e) => setPlanCode(e.target.value)} placeholder="pro" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!deviceId.trim() || deviceAction.isPending}
            onClick={() => void deviceAction.mutateAsync({ deviceId: deviceId.trim() })}
          >
            {t('workbench.actions.releaseDevice')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={createOrder.isPending}
            onClick={() =>
              void createOrder.mutateAsync({
                plan:
                  planCode === 'enterprise' ? 'enterprise' : planCode === 'free' ? 'free' : 'pro',
                currency: bookCurrency,
                paymentMethod: 'manual',
                billingInterval: 'month',
                metadata: {},
              })
            }
          >
            {t('common.create')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!orderId.trim() || verifyPayment.isPending}
            onClick={() => void verifyPayment.mutateAsync({ id: orderId.trim() })}
          >
            {t('workbench.actions.verifyPayment')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!orderId.trim() || claimOrder.isPending}
            onClick={() =>
              void claimOrder.mutateAsync({
                claimToken: orderId.trim(),
                workspaceName: 'Workspace',
                baseCurrency: bookCurrency,
                timeZone: 'UTC',
              })
            }
          >
            {t('workbench.actions.claim')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!orderId.trim() || provisionOrder.isPending}
            onClick={() =>
              void provisionOrder.mutateAsync({
                orderId: orderId.trim(),
                workspaceName: 'Workspace',
                baseCurrency: bookCurrency,
                timeZone: 'UTC',
              })
            }
          >
            {t('workbench.actions.provision')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={saveConfig.isPending}
            onClick={() =>
              void saveConfig.mutateAsync({
                projectId: orderId.trim() || 'default',
                method: 'hourly',
                defaultRateMinor: 0,
              })
            }
          >
            {t('common.save')}
          </Button>
        </div>
        <StructuredDataView data={upgradeCredit.data ?? devices.data} />
      </CardContent>
    </Card>
  )
}
