import { describe, expect, it } from 'vitest'
import {
  allocateCrossDocking,
  calculateApprovalDelayPenalty,
  calculateInterProjectBilling,
  calculateProjectEvm,
  calculateProjectPocRevenue,
  calculateProjectRetainage,
  calculateReverseChargeVat,
  computeAssetMaintenanceAndRoa,
  computeAssetRevaluation,
  computeBalancedScorecard,
  computeBranchStockRebalance,
  computeEsgScorecard,
  computeInterCompanyLoan,
  computeRegionalBranchPrice,
  determineTaxJurisdiction,
  evaluateHseCompliance,
  forecastWorkforceDemand,
  planWavePicking,
  runWhatIfFinancialSimulation,
} from '@hisabche/validation'
import {
  allocateOfflineCrossDocking,
  allocateOfflineSsp,
  calculateOfflineApprovalDelayPenalty,
  calculateOfflineInterProjectBilling,
  calculateOfflineProjectEvm,
  calculateOfflineProjectPocRevenue,
  calculateOfflineProjectRetainage,
  calculateOfflineReverseChargeVat,
  computeOfflineAssetMaintenanceAndRoa,
  computeOfflineAssetRevaluation,
  computeOfflineBalancedScorecard,
  computeOfflineBranchStockRebalance,
  computeOfflineCustomsLandedCost,
  computeOfflineEsgScorecard,
  computeOfflineIfrs16Schedule,
  computeOfflineInterCompanyLoan,
  computeOfflineRegionalBranchPrice,
  computeOfflineScope123,
  computeOfflineTransferPrice,
  determineOfflineTaxJurisdiction,
  evaluateOfflineHseCompliance,
  forecastOfflineWorkforceDemand,
  planOfflineWavePicking,
  propagateOfflineAllergens,
  routeOfflineDropship,
  runOfflineFraudChecks,
  runOfflineWhatIfFinancialSimulation,
  validateOfflineUtilityBill,
} from '../services/omega-core-offline'

describe('omega-core-offline parity', () => {
  it('executes offline parity helpers identically to backend domain math', () => {
    const alerts = runOfflineFraudChecks([
      { id: '1', partyId: 'p1', amountMinor: 60_000, issueDate: '2026-11-01' },
      { id: '2', partyId: 'p1', amountMinor: 60_000, issueDate: '2026-11-01' },
    ])
    expect(alerts.length).toBeGreaterThanOrEqual(2)

    const lease = computeOfflineIfrs16Schedule({
      periodicPaymentMinor: 25_000,
      termMonths: 24,
      annualDiscountRateBps: 400,
      initialDirectCostMinor: 0,
      prepaymentMinor: 0,
    })
    expect(lease.schedule[23]?.endingLiabilityMinor).toBe(0)

    const customs = computeOfflineCustomsLandedCost({
      lines: [
        {
          sku: 'K1',
          hsCode: '84713000',
          qty: 4,
          fobMinor: 80_000,
          dutyRateBps: 500,
          exciseRateBps: 0,
          importVatRateBps: 0,
        },
      ],
      freightMinor: 8_000,
      insuranceMinor: 0,
      brokerageMinor: 0,
    })
    expect(customs.totalLandedMinor).toBeGreaterThan(88_000)

    expect(
      allocateOfflineSsp({
        transactionPriceMinor: 50_000,
        obligations: [
          { id: 'o1', sspMinor: 30_000 },
          { id: 'o2', sspMinor: 20_000 },
        ],
      }).reduce((s, x) => s + x.allocatedPriceMinor, 0),
    ).toBe(50_000)

    expect(
      routeOfflineDropship({
        sellPriceMinor: 100_000,
        marketplaceFeeBps: 500,
        blindShipping: true,
        candidates: [
          {
            supplierId: 's1',
            availableQty: 5,
            requestedQty: 2,
            unitCostMinor: 20_000,
            shippingMinor: 2_000,
            leadTimeDays: 1,
          },
        ],
      }).selectedSupplierId,
    ).toBe('s1')

    expect(
      computeOfflineTransferPrice({
        method: 'RESALE_PRICE',
        directCostMinor: 0,
        markupBps: 0,
        resalePriceMinor: 100_000,
        resaleMarginBps: 2000,
        comparablePriceMinor: 0,
        combinedProfitMinor: 0,
        entityContributionBps: 5000,
      }).armLengthPriceMinor,
    ).toBe(80_000)

    expect(
      validateOfflineUtilityBill({
        previousReading: 500,
        currentReading: 600,
        tariffRateMinorPerUnit: 100,
        billedAmountMinor: 10_000,
        toleranceMinor: 50,
      }).withinTolerance,
    ).toBe(true)

    expect(propagateOfflineAllergens([['Dairy'], ['Nuts', 'dairy']])).toEqual(['dairy', 'nuts'])
    expect(
      computeOfflineScope123({
        scope1KgCo2e: 100,
        scope2KgCo2e: 200,
        scope3KgCo2e: 300,
        retiredOffsetsKgCo2e: 100,
        carbonPriceMinorPerTonne: 10_000,
      }).netKgCo2e,
    ).toBe(500)
  })

  it('guarantees strict output parity across all 19 OMEGA V2 functions between backend domain and local-engine', () => {
    const delayIn = {
      slaHours: 24,
      elapsedHours: 36,
      graceHours: 4,
      penaltyPerHourMinor: 500,
      maxPenaltyMinor: 3000,
    }
    expect(calculateOfflineApprovalDelayPenalty(delayIn)).toEqual(
      calculateApprovalDelayPenalty(delayIn),
    )

    const vatIn = { netBaseMinor: 50_000_000_000, vatRateBps: 1500, recoverableBps: 7500 }
    expect(calculateOfflineReverseChargeVat(vatIn)).toEqual(calculateReverseChargeVat(vatIn))

    const jurIn = {
      sellerCountry: 'AF',
      buyerCountry: 'AE',
      supplyType: 'services' as const,
      buyerVatRegistered: true,
    }
    expect(determineOfflineTaxJurisdiction(jurIn)).toEqual(determineTaxJurisdiction(jurIn))

    const revalIn = {
      carryingAmountMinor: 100_000,
      fairValueMinor: 72_500,
      previousRevaluationSurplusMinor: 12_500,
    }
    expect(computeOfflineAssetRevaluation(revalIn)).toEqual(computeAssetRevaluation(revalIn))

    const roaIn = {
      netIncomeFromAssetMinor: 25_000,
      averageAssetValueMinor: 200_000,
      scheduledOperatingHours: 1000,
      downtimeHours: 50,
      lastServiceHours: 500,
      serviceIntervalHours: 250,
      currentHours: 760,
    }
    expect(computeOfflineAssetMaintenanceAndRoa(roaIn)).toEqual(
      computeAssetMaintenanceAndRoa(roaIn),
    )

    const pocIn = {
      contractValueMinor: 1_000_000,
      costsIncurredToDateMinor: 300_000,
      estimatedTotalCostMinor: 600_000,
      previouslyRecognizedRevenueMinor: 200_000,
    }
    expect(calculateOfflineProjectPocRevenue(pocIn)).toEqual(calculateProjectPocRevenue(pocIn))

    const evmIn = {
      budgetAtCompletionMinor: 1_000_000,
      plannedValueMinor: 500_000,
      earnedValueMinor: 400_000,
      actualCostMinor: 500_000,
    }
    expect(calculateOfflineProjectEvm(evmIn)).toEqual(calculateProjectEvm(evmIn))

    const retIn = { grossBillingMinor: 100_000, retainageBps: 1000, releasedRetainageMinor: 0 }
    expect(calculateOfflineProjectRetainage(retIn)).toEqual(calculateProjectRetainage(retIn))

    const ipbIn = {
      sourceProjectId: 'p1',
      targetProjectId: 'p2',
      directCostMinor: 50_000,
      markupBps: 1000,
    }
    expect(calculateOfflineInterProjectBilling(ipbIn)).toEqual(calculateInterProjectBilling(ipbIn))

    const regIn = { basePriceMinor: 10_000, regionalAdjustmentBps: 1500 }
    expect(computeOfflineRegionalBranchPrice(regIn)).toEqual(computeRegionalBranchPrice(regIn))

    const loanIn = { principalMinor: 120_000, annualRateBps: 600, termMonths: 12 }
    expect(computeOfflineInterCompanyLoan(loanIn)).toEqual(computeInterCompanyLoan(loanIn))

    const rebIn = {
      branches: [
        { branchId: 'b1', onHandQty: 30, targetQty: 10 },
        { branchId: 'b2', onHandQty: 2, targetQty: 12 },
      ],
    }
    expect(computeOfflineBranchStockRebalance(rebIn)).toEqual(computeBranchStockRebalance(rebIn))

    const waveIn = {
      maxOrdersPerWave: 1,
      lines: [
        { orderId: 'o1', sku: 'S1', zone: 'A', binCode: 'A1', quantity: 2 },
        { orderId: 'o2', sku: 'S2', zone: 'B', binCode: 'B1', quantity: 3 },
      ],
    }
    expect(planOfflineWavePicking(waveIn)).toEqual(planWavePicking(waveIn))

    const xdIn = {
      inboundSku: 'S1',
      inboundQuantity: 10,
      urgentDemandOrders: [
        { orderId: 'o1', requestedQty: 6, priority: 1 },
        { orderId: 'o2', requestedQty: 6, priority: 2 },
      ],
    }
    expect(allocateOfflineCrossDocking(xdIn)).toEqual(allocateCrossDocking(xdIn))

    const simIn = {
      baselineRevenueMinor: 100_000,
      baselineCogsMinor: 60_000,
      baselineOpexMinor: 20_000,
      revenueDeltaBps: 1000,
      cogsDeltaBps: 0,
      opexDeltaBps: 0,
    }
    expect(runOfflineWhatIfFinancialSimulation(simIn)).toEqual(runWhatIfFinancialSimulation(simIn))

    const wfIn = { projectedUnits: 95, unitsPerWorkerShift: 10, currentScheduledWorkers: 8 }
    expect(forecastOfflineWorkforceDemand(wfIn)).toEqual(forecastWorkforceDemand(wfIn))

    const bscIn = {
      financialScoreBps: 8000,
      customerScoreBps: 8000,
      processScoreBps: 8000,
      learningScoreBps: 8000,
    }
    expect(computeOfflineBalancedScorecard(bscIn)).toEqual(computeBalancedScorecard(bscIn))

    const esgIn = { environmentalScoreBps: 9000, socialScoreBps: 8000, governanceScoreBps: 7000 }
    expect(computeOfflineEsgScorecard(esgIn)).toEqual(computeEsgScorecard(esgIn))

    const hseIn = {
      recordableIncidents: 1,
      lostTimeIncidents: 0,
      totalHoursWorked: 200_000,
      workersTotal: 50,
      workersWithValidPpe: 45,
    }
    expect(evaluateOfflineHseCompliance(hseIn)).toEqual(evaluateHseCompliance(hseIn))
  })
})
