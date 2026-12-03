'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Wallet } from 'lucide-react'
import {
  useConsumePackageCredit,
  useCustomerBalance,
  useExpirePackageCredit,
  useLateFeePolicy,
  useMyCapabilities,
  useOrderDeposits,
  usePackageCreditLedger,
  usePartyActivity,
  useReversePackageCredit,
  useTransactionBalance,
  useUpdateCustomer,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { StructuredDataView } from '../unwired/structured-kv'

export function CustomerBalanceOpsPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canRead = caps.can('customer.read') === true
  const [customerId, setCustomerId] = useState('')
  const [txId, setTxId] = useState('')
  const [creditId, setCreditId] = useState('')

  const balance = useCustomerBalance(customerId || undefined)
  const txBalance = useTransactionBalance(txId || undefined)
  const partyActivity = usePartyActivity('customer', customerId || undefined)
  const lateFee = useLateFeePolicy(canRead)
  const deposits = useOrderDeposits(txId || undefined)
  const credits = usePackageCreditLedger(customerId || undefined)
  const updateCustomer = useUpdateCustomer()
  const consumeCredit = useConsumePackageCredit()
  const expireCredit = useExpirePackageCredit()
  const reverseCredit = useReversePackageCredit()

  if (!canRead) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Wallet className="size-4" aria-hidden="true" />
          <span>{t('workbench.sections.customerBalance')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Input
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            placeholder={t('workbench.fields.customerId')}
          />
          <Input
            value={txId}
            onChange={(e) => setTxId(e.target.value)}
            placeholder={t('workbench.fields.transactionId')}
          />
          <Input
            value={creditId}
            onChange={(e) => setCreditId(e.target.value)}
            placeholder={t('workbench.fields.creditId')}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!customerId.trim() || updateCustomer.isPending}
            onClick={() => void updateCustomer.mutateAsync({ id: customerId.trim() })}
          >
            {t('common.update')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!creditId.trim() || consumeCredit.isPending}
            onClick={() =>
              void consumeCredit.mutateAsync({
                customerId: customerId.trim(),
                packageProductId: creditId.trim(),
                quantity: 1,
              })
            }
          >
            {t('workbench.actions.consume')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!creditId.trim() || expireCredit.isPending}
            onClick={() =>
              void expireCredit.mutateAsync({
                customerId: customerId.trim(),
                packageProductId: creditId.trim(),
              })
            }
          >
            {t('workbench.actions.expire')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!creditId.trim() || reverseCredit.isPending}
            onClick={() => void reverseCredit.mutateAsync({ referenceEntryId: creditId.trim() })}
          >
            {t('workbench.actions.reverse')}
          </Button>
        </div>
        <StructuredDataView
          data={
            balance.data ??
            txBalance.data ??
            partyActivity.data ??
            credits.data ??
            deposits.data ??
            lateFee.data
          }
        />
      </CardContent>
    </Card>
  )
}
