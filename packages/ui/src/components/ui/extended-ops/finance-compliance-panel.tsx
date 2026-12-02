'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { toIsoDay } from '@hisabche/formatting'
import {
  apiErrorMessage,
  useAllocateWaitlist,
  useConsolidatedSummary,
  useCreateChangeOrder,
  useDecideChangeOrder,
  useESignContract,
  useEvaluateContractGuarantee,
  useEvaluateFxKyc,
  useEvaluateNoShowFee,
  useMatchBankTransactions,
  useOmegaEsgScorecard,
  useOmegaFraudScan,
  useOmegaIfrs16Schedule,
  useOmegaProjectPoc,
  useOmegaRecords,
  useOmegaReverseChargeVat,
  useProjectChangeOrders,
  useReconcileCrossCore,
  useScheduleSubscriptionCycle,
  useVatCurrencySummary,
} from '@hisabche/api'
import { profileAllowsCapability, type CapabilityKey } from '@hisabche/validation'
import { useBookCurrency } from '../../../hooks/use-book-currency'
import { useBusinessProfile } from '../../../hooks/use-business-profile'
import { Button } from '../button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../dialog'
import { Input } from '../input'
import { ExpressCard, ExpressResultBox } from './express-card'

export function FinanceCompliancePanel({
  compactTrigger = false,
}: { compactTrigger?: boolean } = {}) {
  const t = useTranslations('extendedOps')
  const tCommon = useTranslations('common')
  const [open, setOpen] = useState(false)
  const bookCurrency = useBookCurrency()
  const currency = bookCurrency || ''
  const { profile, declared, businessTypes } = useBusinessProfile()
  const allows = (capability: CapabilityKey) =>
    profileAllowsCapability(profile, capability, { declared, businessTypes })
  const showFxKyc = !declared || allows('currency_exchange')
  const showChangeOrders = !declared || allows('project_costing')
  const showContractEsign =
    !declared || allows('contracts_recurring') || allows('deposits_liability')
  const showWaitlist = !declared || allows('resource_capacity') || allows('clinical_record')

  const vatSummary = useVatCurrencySummary()
  const bankMatch = useMatchBankTransactions()
  const fxKyc = useEvaluateFxKyc()
  const consolidate = useConsolidatedSummary()
  const changeOrder = useCreateChangeOrder()
  const contractESign = useESignContract()
  const subCycle = useScheduleSubscriptionCycle()
  const guarantee = useEvaluateContractGuarantee()
  const waitlist = useAllocateWaitlist()
  const noShow = useEvaluateNoShowFee()
  const reconcileCrossCore = useReconcileCrossCore()
  const decideChangeOrder = useDecideChangeOrder()

  const omegaFraud = useOmegaFraudScan()
  const omegaIfrs = useOmegaIfrs16Schedule()
  const omegaReverseVat = useOmegaReverseChargeVat()
  const omegaProjectPoc = useOmegaProjectPoc()
  const omegaEsg = useOmegaEsgScorecard()
  const omegaEnabled = !compactTrigger || open
  const omegaFraudRecords = useOmegaRecords('fraud_scans', omegaEnabled)
  const omegaIfrsRecords = useOmegaRecords('ifrs16_leases', omegaEnabled)

  const [netMinor, setNetMinor] = useState('100000')
  const [vatMinor, setVatMinor] = useState('10000')
  const [refCode, setRefCode] = useState('TRX-1001')
  const [fxReqMinor, setFxReqMinor] = useState('100000')
  const [dailyCapMinor, setDailyCapMinor] = useState('500000')
  const [projectId, setProjectId] = useState('')
  const changeOrdersQuery = useProjectChangeOrders(projectId.trim() || null)
  const [changeDelta, setChangeDelta] = useState('25000')
  const [contractId, setContractId] = useState('')
  const [signerName, setSignerName] = useState('')

  const gridBody = (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <ExpressCard title={t('finance.vatTitle')}>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Input
            type="number"
            inputMode="numeric"
            value={netMinor}
            onChange={(e) => setNetMinor(e.target.value)}
            placeholder={t('finance.netAmount')}
            className="min-h-[44px]"
          />
          <Input
            type="number"
            inputMode="numeric"
            value={vatMinor}
            onChange={(e) => setVatMinor(e.target.value)}
            placeholder={t('finance.vatAmount')}
            className="min-h-[44px]"
          />
        </div>
        <Button
          type="button"
          className="min-h-[44px] w-full"
          disabled={!currency || vatSummary.isPending}
          onClick={() =>
            vatSummary.mutate([
              {
                currency,
                kind: 'sale',
                netMinor: Math.max(0, Number(netMinor) || 0),
                vatMinor: Math.max(0, Number(vatMinor) || 0),
              },
            ])
          }
        >
          {t('finance.computeVat')}
        </Button>
        <ExpressResultBox
          label={t('common.result')}
          data={vatSummary.data}
          error={vatSummary.error ? apiErrorMessage(vatSummary.error, t('common.error')) : null}
        />
      </ExpressCard>

      <ExpressCard title={t('finance.bankMatchTitle')}>
        <Input
          value={refCode}
          onChange={(e) => setRefCode(e.target.value)}
          placeholder={t('finance.referenceCode')}
          className="min-h-[44px]"
        />
        <Button
          type="button"
          className="min-h-[44px] w-full"
          disabled={!currency || bankMatch.isPending}
          onClick={() => {
            const today = toIsoDay(new Date())
            const cleanRef = refCode.trim()
            bankMatch.mutate({
              maxDateDiffDays: 3,
              feed: [
                { id: 'feed-1', date: today, currency, amountMinor: 50000, reference: cleanRef },
              ],
              candidates: [
                { id: 'cand-1', date: today, currency, amountMinor: 50000, reference: cleanRef },
              ],
            })
          }}
        >
          {t('finance.runBankMatch')}
        </Button>
        <ExpressResultBox
          label={t('common.result')}
          data={bankMatch.data}
          error={bankMatch.error ? apiErrorMessage(bankMatch.error, t('common.error')) : null}
        />
      </ExpressCard>

      {showFxKyc ? (
        <ExpressCard title={t('finance.fxKycTitle')}>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Input
              type="number"
              inputMode="numeric"
              value={fxReqMinor}
              onChange={(e) => setFxReqMinor(e.target.value)}
              placeholder={t('finance.requestedAmount')}
              className="min-h-[44px]"
            />
            <Input
              type="number"
              inputMode="numeric"
              value={dailyCapMinor}
              onChange={(e) => setDailyCapMinor(e.target.value)}
              placeholder={t('finance.dailyCap')}
              className="min-h-[44px]"
            />
          </div>
          <Button
            type="button"
            className="min-h-[44px] w-full"
            disabled={fxKyc.isPending}
            onClick={() =>
              fxKyc.mutate({
                dailyAccumulatedMinor: 0,
                requestedMinor: Math.max(1, Number(fxReqMinor) || 1),
                kycThresholdMinor: Math.round((Number(dailyCapMinor) || 500000) / 2),
                dailyCapMinor: Math.max(1, Number(dailyCapMinor) || 500000),
                hasVerifiedIdDocument: true,
              })
            }
          >
            {t('finance.evaluateKyc')}
          </Button>
          <ExpressResultBox
            label={t('common.result')}
            data={fxKyc.data}
            error={fxKyc.error ? apiErrorMessage(fxKyc.error, t('common.error')) : null}
          />
        </ExpressCard>
      ) : null}

      <ExpressCard title={t('finance.consolidateTitle')}>
        {showChangeOrders ? (
          <>
            <Input
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              placeholder={t('finance.projectId')}
              className="min-h-[44px]"
            />
            <Input
              type="number"
              inputMode="numeric"
              value={changeDelta}
              onChange={(e) => setChangeDelta(e.target.value)}
              placeholder={t('finance.changeOrderDelta')}
              className="min-h-[44px]"
            />
          </>
        ) : null}
        <Button
          type="button"
          className="min-h-[44px] w-full"
          disabled={!currency}
          onClick={() => {
            consolidate.mutate([
              {
                entityId: 'hq',
                currency,
                revenueMinor: 500000,
                expenseMinor: 300000,
                intercompanyEliminationMinor: 20000,
              },
            ])
            if (projectId.trim()) {
              changeOrder.mutate({
                projectId: projectId.trim(),
                title: 'Change Order',
                originalBudgetMinor: 1000000,
                deltaMinor: Number(changeDelta) || 0,
                estimatedCostDeltaMinor: 0,
                approved: false,
              })
            }
          }}
        >
          {t('finance.runConsolidation')}
        </Button>
        <ExpressResultBox
          label={t('common.result')}
          data={
            consolidate.data || changeOrder.data || changeOrdersQuery.data || decideChangeOrder.data
              ? {
                  consolidated: consolidate.data ?? null,
                  changeOrder: changeOrder.data ?? null,
                  persistedOrders: changeOrdersQuery.data ?? null,
                  lastDecision: decideChangeOrder.data ?? null,
                }
              : null
          }
        />
        {Array.isArray(changeOrdersQuery.data) && changeOrdersQuery.data.length > 0 ? (
          <div className="space-y-1 pt-1">
            {changeOrdersQuery.data.slice(0, 3).map((co) => {
              const orderId = String(co.id ?? '')
              const status = String(co.status ?? 'pending')
              return (
                <div
                  key={orderId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[hsl(var(--border-default))] px-2 py-1 text-xs"
                >
                  <span className="truncate font-medium">
                    {String(co.title ?? orderId)} ({status})
                  </span>
                  {(status === 'pending_approval' || status === 'pending') && projectId.trim() ? (
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-[36px] px-2 text-xs"
                        onClick={() =>
                          decideChangeOrder.mutate({
                            projectId: projectId.trim(),
                            orderId,
                            decision: 'approved',
                          })
                        }
                      >
                        {t('finance.approveOrder')}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-[36px] px-2 text-xs"
                        onClick={() =>
                          decideChangeOrder.mutate({
                            projectId: projectId.trim(),
                            orderId,
                            decision: 'rejected',
                          })
                        }
                      >
                        {t('finance.rejectOrder')}
                      </Button>
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        ) : null}
      </ExpressCard>

      {showContractEsign ? (
        <ExpressCard title={t('finance.contractEsignTitle')}>
          <Input
            value={contractId}
            onChange={(e) => setContractId(e.target.value)}
            placeholder={t('finance.contractId')}
            className="min-h-[44px]"
          />
          <Input
            value={signerName}
            onChange={(e) => setSignerName(e.target.value)}
            placeholder={t('finance.signerName')}
            className="min-h-[44px]"
          />
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px] w-full"
            disabled={!contractId.trim()}
            onClick={() => {
              const cid = contractId.trim()
              const today = toIsoDay(new Date())
              subCycle.mutate({
                contractId: cid,
                currentPeriodEnd: today,
                cycleDays: 30,
                graceDays: 5,
                amountMinor: 50000,
              })
              guarantee.mutate({
                guaranteeNumber: 'BG-01',
                amountMinor: 250000,
                contractValueMinor: 1000000,
                expiresAt: '2027-12-31',
                asOfIso: today,
              })
              if (signerName.trim().length >= 2) {
                contractESign.mutate({
                  contractId: cid,
                  signerName: signerName.trim(),
                  documentSha256: 'a'.repeat(64),
                })
              }
            }}
          >
            {t('finance.signContract')}
          </Button>
          <ExpressResultBox
            label={t('common.result')}
            data={
              subCycle.data || guarantee.data || contractESign.data
                ? {
                    subscription: subCycle.data ?? null,
                    guarantee: guarantee.data ?? null,
                    eSign: contractESign.data ?? null,
                  }
                : null
            }
          />
        </ExpressCard>
      ) : null}

      {showWaitlist ? (
        <ExpressCard title={t('finance.waitlistTitle')}>
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px] w-full"
            onClick={() => {
              waitlist.mutate({
                capacity: 5,
                confirmedIds: ['c1', 'c2'],
                waitlistIds: [],
                applicantId: 'c3',
              })
              noShow.mutate({
                depositMinor: 5000,
                noShowFeeMinor: 2000,
                hoursBeforeAppointment: 4,
                freeCancelWindowHours: 24,
              })
            }}
          >
            {t('finance.evaluateWaitlist')}
          </Button>
          <ExpressResultBox
            label={t('common.result')}
            data={
              waitlist.data || noShow.data
                ? { waitlist: waitlist.data ?? null, noShowFee: noShow.data ?? null }
                : null
            }
          />
        </ExpressCard>
      ) : null}

      <ExpressCard title={t('finance.reconcileTitle')}>
        <Button
          type="button"
          className="min-h-[44px] w-full"
          disabled={reconcileCrossCore.isPending}
          onClick={() => reconcileCrossCore.mutate()}
        >
          {t('finance.reconcileBtn')}
        </Button>
        <ExpressResultBox
          label={t('common.result')}
          data={reconcileCrossCore.data ?? null}
          error={
            reconcileCrossCore.error
              ? apiErrorMessage(reconcileCrossCore.error, t('common.error'))
              : null
          }
        />
      </ExpressCard>

      <ExpressCard title={t('omega.fraudTitle')}>
        <p className="text-xs text-[hsl(var(--fg-secondary))]">
          {t('omega.savedCount')}:{' '}
          {(omegaFraudRecords.data as { records?: unknown[] } | undefined)?.records?.length ?? 0}
        </p>
        <Button
          type="button"
          className="min-h-[44px] w-full"
          disabled={omegaFraud.isPending}
          onClick={() => omegaFraud.mutate({ approvalThresholdMinor: 100_000, persist: true })}
        >
          {t('omega.fraudBtn')}
        </Button>
        <ExpressResultBox
          label={t('common.result')}
          data={omegaFraud.data ?? null}
          error={omegaFraud.error ? apiErrorMessage(omegaFraud.error, t('common.error')) : null}
        />
      </ExpressCard>

      <ExpressCard title={t('omega.ifrsTitle')}>
        <p className="text-xs text-[hsl(var(--fg-secondary))]">
          {t('omega.savedCount')}:{' '}
          {(omegaIfrsRecords.data as { records?: unknown[] } | undefined)?.records?.length ?? 0}
        </p>
        <Button
          type="button"
          className="min-h-[44px] w-full"
          disabled={omegaIfrs.isPending}
          onClick={() =>
            omegaIfrs.mutate({
              periodicPaymentMinor: Math.max(1000, Number(netMinor) || 50_000),
              termMonths: 24,
              annualDiscountRateBps: 500,
              persist: true,
            })
          }
        >
          {t('omega.ifrsBtn')}
        </Button>
        <ExpressResultBox
          label={t('common.result')}
          data={omegaIfrs.data ?? null}
          error={omegaIfrs.error ? apiErrorMessage(omegaIfrs.error, t('common.error')) : null}
        />
      </ExpressCard>

      <ExpressCard title={t('omega.reverseVatTitle')}>
        <Button
          type="button"
          className="min-h-[44px] w-full"
          disabled={omegaReverseVat.isPending}
          onClick={() =>
            omegaReverseVat.mutate({
              netBaseMinor: Math.max(0, Number(netMinor) || 100_000),
              vatRateBps: 1500,
              recoverableBps: 10000,
            })
          }
        >
          {t('omega.reverseVatBtn')}
        </Button>
        <ExpressResultBox
          label={t('common.result')}
          data={omegaReverseVat.data ?? null}
          error={
            omegaReverseVat.error ? apiErrorMessage(omegaReverseVat.error, t('common.error')) : null
          }
        />
      </ExpressCard>

      {showChangeOrders ? (
        <ExpressCard title={t('omega.projectPocTitle')}>
          <Button
            type="button"
            className="min-h-[44px] w-full"
            disabled={omegaProjectPoc.isPending}
            onClick={() =>
              omegaProjectPoc.mutate({
                contractValueMinor: Math.max(1000, Number(netMinor) || 500_000),
                costsIncurredToDateMinor: Math.max(0, Number(vatMinor) || 100_000),
                estimatedTotalCostMinor: 400_000,
                previouslyRecognizedRevenueMinor: 0,
              })
            }
          >
            {t('omega.projectPocBtn')}
          </Button>
          <ExpressResultBox
            label={t('common.result')}
            data={omegaProjectPoc.data ?? null}
            error={
              omegaProjectPoc.error
                ? apiErrorMessage(omegaProjectPoc.error, t('common.error'))
                : null
            }
          />
        </ExpressCard>
      ) : null}

      <ExpressCard title={t('omega.esgTitle')}>
        <Button
          type="button"
          className="min-h-[44px] w-full"
          disabled={omegaEsg.isPending}
          onClick={() =>
            omegaEsg.mutate({
              environmentalScoreBps: 8500,
              socialScoreBps: 8000,
              governanceScoreBps: 9000,
            })
          }
        >
          {t('omega.esgBtn')}
        </Button>
        <ExpressResultBox
          label={t('common.result')}
          data={omegaEsg.data ?? null}
          error={omegaEsg.error ? apiErrorMessage(omegaEsg.error, t('common.error')) : null}
        />
      </ExpressCard>
    </div>
  )

  if (compactTrigger) {
    return (
      <section data-extended-panel="finance-compliance" className="pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[hsl(var(--color-primary)/0.25)] bg-[hsl(var(--color-primary)/0.04)] px-3.5 py-2.5">
          <h3 className="text-xs sm:text-sm font-semibold text-[hsl(var(--fg-primary))]">
            {t('finance.sectionTitle')}
          </h3>
          <Button
            type="button"
            size="sm"
            onClick={() => setOpen(true)}
            className="bg-[image:var(--gradient-brand)] text-white shadow-sm hover:opacity-95 min-h-[44px] sm:min-h-[36px] rounded-xl px-4"
          >
            {tCommon('open')}
          </Button>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent size="xl">
            <DialogHeader className="relative z-10 border-b border-[hsl(var(--border-default)/0.6)] pb-3 pe-10">
              <DialogTitle>{t('finance.sectionTitle')}</DialogTitle>
            </DialogHeader>
            <div className="relative z-10 pt-1">{gridBody}</div>
          </DialogContent>
        </Dialog>
      </section>
    )
  }

  return (
    <section data-extended-panel="finance-compliance" className="mt-4 space-y-3">
      <h3 className="text-base font-bold text-[hsl(var(--fg-primary))]">
        {t('finance.sectionTitle')}
      </h3>
      {gridBody}
    </section>
  )
}
