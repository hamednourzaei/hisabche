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
  interCompanyLoanSchema,
  planWavePicking,
  projectPocInputSchema,
  reverseChargeVatSchema,
  runWhatIfFinancialSimulation,
  whatIfSimulationSchema,
} from '../schemas/universal-core'

describe('OMEGA V2 Core Gap Domain Engines', () => {
  it('computes workflow approval delay penalty with grace and cap', () => {
    const res = calculateApprovalDelayPenalty({
      slaHours: 24,
      elapsedHours: 32,
      graceHours: 2,
      penaltyPerHourMinor: 500,
      maxPenaltyMinor: 2500,
    })
    expect(res.breached).toBe(true)
    expect(res.breachHours).toBe(6)
    expect(res.penaltyMinor).toBe(2500)
  })

  it('computes reverse-charge VAT and tax jurisdiction', () => {
    const vat = calculateReverseChargeVat({
      netBaseMinor: 100_000,
      vatRateBps: 1500,
      recoverableBps: 10000,
    })
    expect(vat.outputVatMinor).toBe(15_000)
    expect(vat.netVatPayableMinor).toBe(0)
    expect(vat.cashPaidToSupplierMinor).toBe(100_000)

    const jur = determineTaxJurisdiction({
      sellerCountry: 'AF',
      buyerCountry: 'AE',
      supplyType: 'services',
      buyerVatRegistered: true,
    })
    expect(jur.regime).toBe('CROSS_BORDER_REVERSE_CHARGE')
    expect(jur.reverseChargeApplies).toBe(true)
  })

  it('computes asset revaluation and maintenance/ROA', () => {
    const rev = computeAssetRevaluation({
      carryingAmountMinor: 80_000,
      fairValueMinor: 65_000,
      previousRevaluationSurplusMinor: 10_000,
    })
    expect(rev.ociSurplusCreditMinor).toBe(-10_000)
    expect(rev.pnlImpairmentDebitMinor).toBe(5_000)

    const roa = computeAssetMaintenanceAndRoa({
      netIncomeFromAssetMinor: 20_000,
      averageAssetValueMinor: 200_000,
      scheduledOperatingHours: 1000,
      downtimeHours: 50,
      lastServiceHours: 500,
      serviceIntervalHours: 250,
      currentHours: 760,
    })
    expect(roa.roaBps).toBe(1000)
    expect(roa.downtimeBps).toBe(500)
    expect(roa.maintenanceDue).toBe(true)
  })

  it('computes project PoC, EVM, retainage, and inter-project billing', () => {
    const poc = calculateProjectPocRevenue({
      contractValueMinor: 1_000_000,
      costsIncurredToDateMinor: 300_000,
      estimatedTotalCostMinor: 600_000,
      previouslyRecognizedRevenueMinor: 200_000,
    })
    expect(poc.completionBps).toBe(5000)
    expect(poc.currentPeriodRevenueMinor).toBe(300_000)

    const evm = calculateProjectEvm({
      budgetAtCompletionMinor: 1_000_000,
      plannedValueMinor: 500_000,
      earnedValueMinor: 400_000,
      actualCostMinor: 500_000,
    })
    expect(evm.cpiBps).toBe(8000)
    expect(evm.estimateAtCompletionMinor).toBe(1_250_000)

    const ret = calculateProjectRetainage({
      grossBillingMinor: 100_000,
      retainageBps: 1000,
      releasedRetainageMinor: 0,
    })
    expect(ret.retainedMinor).toBe(10_000)
    expect(ret.netBillableMinor).toBe(90_000)

    const ipb = calculateInterProjectBilling({
      sourceProjectId: 'p1',
      targetProjectId: 'p2',
      directCostMinor: 50_000,
      markupBps: 1000,
    })
    expect(ipb.totalChargeMinor).toBe(55_000)
  })

  it('computes multi-branch pricing, inter-company loan, stock rebalance, wave picking, cross-docking', () => {
    expect(
      computeRegionalBranchPrice({ basePriceMinor: 10_000, regionalAdjustmentBps: 1500 })
        .effectivePriceMinor,
    ).toBe(11_500)

    const loan = computeInterCompanyLoan({
      principalMinor: 120_000,
      annualRateBps: 0,
      termMonths: 12,
    })
    expect(loan.monthlyPaymentMinor).toBe(10_000)
    expect(loan.totalRepaymentMinor).toBe(120_000)

    const rebal = computeBranchStockRebalance({
      branches: [
        { branchId: 'b1', onHandQty: 30, targetQty: 10 },
        { branchId: 'b2', onHandQty: 2, targetQty: 12 },
      ],
    })
    expect(rebal.transfers).toEqual([{ fromBranchId: 'b1', toBranchId: 'b2', quantity: 10 }])

    const waves = planWavePicking({
      maxOrdersPerWave: 1,
      lines: [
        { orderId: 'o1', sku: 'S1', zone: 'A', binCode: 'A1', quantity: 2 },
        { orderId: 'o2', sku: 'S2', zone: 'B', binCode: 'B1', quantity: 3 },
      ],
    })
    expect(waves.waveCount).toBe(2)

    const xd = allocateCrossDocking({
      inboundSku: 'S1',
      inboundQuantity: 10,
      urgentDemandOrders: [
        { orderId: 'o1', requestedQty: 6, priority: 1 },
        { orderId: 'o2', requestedQty: 6, priority: 2 },
      ],
    })
    expect(xd.crossDockedQty).toBe(10)
    expect(xd.putawayRemainderQty).toBe(0)
  })

  it('computes what-if simulation, workforce demand, balanced scorecard, ESG, and HSE', () => {
    const sim = runWhatIfFinancialSimulation({
      baselineRevenueMinor: 100_000,
      baselineCogsMinor: 60_000,
      baselineOpexMinor: 20_000,
      revenueDeltaBps: 1000,
      cogsDeltaBps: 0,
      opexDeltaBps: 0,
    })
    expect(sim.netImpactMinor).toBe(10_000)

    const wf = forecastWorkforceDemand({
      projectedUnits: 95,
      unitsPerWorkerShift: 10,
      currentScheduledWorkers: 8,
    })
    expect(wf.requiredWorkers).toBe(10)
    expect(wf.gapWorkers).toBe(2)

    expect(
      computeBalancedScorecard({
        financialScoreBps: 8000,
        customerScoreBps: 8000,
        processScoreBps: 8000,
        learningScoreBps: 8000,
      }).compositeScoreBps,
    ).toBe(8000)

    expect(
      computeEsgScorecard({
        environmentalScoreBps: 9000,
        socialScoreBps: 8000,
        governanceScoreBps: 7000,
      }).overallEsgBps,
    ).toBe(8100)

    const hse = evaluateHseCompliance({
      recordableIncidents: 1,
      lostTimeIncidents: 0,
      totalHoursWorked: 200_000,
      workersTotal: 50,
      workersWithValidPpe: 45,
    })
    expect(hse.trir).toBe(1)
    expect(hse.ppeComplianceBps).toBe(9000)
  })

  it('handles boundary values, zero denominators, and large-integer minor units without float drift', () => {
    // 50 billion minor units (e.g. IRR/AFN scale)
    const largeVat = calculateReverseChargeVat({
      netBaseMinor: 50_000_000_000,
      vatRateBps: 1000,
      recoverableBps: 5000,
    })
    expect(largeVat.outputVatMinor).toBe(5_000_000_000)
    expect(largeVat.recoverableInputVatMinor).toBe(2_500_000_000)
    expect(largeVat.netVatPayableMinor).toBe(2_500_000_000)
    expect(Number.isSafeInteger(largeVat.netVatPayableMinor)).toBe(true)

    // Zero denominator guards
    const zeroPoc = calculateProjectPocRevenue({
      contractValueMinor: 1_000_000,
      costsIncurredToDateMinor: 0,
      estimatedTotalCostMinor: 0,
      previouslyRecognizedRevenueMinor: 0,
    })
    expect(zeroPoc.completionBps).toBe(0)
    expect(zeroPoc.currentPeriodRevenueMinor).toBe(0)

    const zeroRoa = computeAssetMaintenanceAndRoa({
      netIncomeFromAssetMinor: 10_000,
      averageAssetValueMinor: 0,
      scheduledOperatingHours: 0,
      downtimeHours: 0,
      lastServiceHours: 0,
      serviceIntervalHours: 100,
      currentHours: 50,
    })
    expect(zeroRoa.roaBps).toBeNull()
    expect(zeroRoa.downtimeBps).toBe(0)
    expect(zeroRoa.maintenanceDue).toBe(false)

    // Revaluation round-trip invariant: OCI reversal + P&L loss == carrying - fairValue
    const imp = computeAssetRevaluation({
      carryingAmountMinor: 100_000,
      fairValueMinor: 72_500,
      previousRevaluationSurplusMinor: 12_500,
    })
    expect(-imp.ociSurplusCreditMinor + imp.pnlImpairmentDebitMinor).toBe(27_500)

    // Zero-delta what-if simulation invariant
    const neutral = runWhatIfFinancialSimulation({
      baselineRevenueMinor: 250_000,
      baselineCogsMinor: 150_000,
      baselineOpexMinor: 40_000,
      revenueDeltaBps: 0,
      cogsDeltaBps: 0,
      opexDeltaBps: 0,
    })
    expect(neutral.netImpactMinor).toBe(0)
  })

  it('rejects negative and out-of-range inputs via Zod schemas', () => {
    expect(() =>
      reverseChargeVatSchema.parse({ netBaseMinor: -100, vatRateBps: 1500, recoverableBps: 10000 }),
    ).toThrow()
    expect(() =>
      reverseChargeVatSchema.parse({ netBaseMinor: 1000, vatRateBps: 1500, recoverableBps: 12000 }),
    ).toThrow()
    expect(() =>
      projectPocInputSchema.parse({
        contractValueMinor: -1,
        costsIncurredToDateMinor: 0,
        estimatedTotalCostMinor: 100,
        previouslyRecognizedRevenueMinor: 0,
      }),
    ).toThrow()
    expect(() =>
      interCompanyLoanSchema.parse({ principalMinor: 1000, annualRateBps: 500, termMonths: 0 }),
    ).toThrow()
    expect(() =>
      whatIfSimulationSchema.parse({
        baselineRevenueMinor: -500,
        baselineCogsMinor: 100,
        baselineOpexMinor: 50,
        revenueDeltaBps: 0,
        cogsDeltaBps: 0,
        opexDeltaBps: 0,
      }),
    ).toThrow()
  })
})
