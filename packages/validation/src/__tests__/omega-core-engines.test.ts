import { describe, expect, it } from 'vitest'
import {
  allocateTransactionPriceBySsp,
  calculateCustomsDutyAndLandedCost,
  calculateMinorityInterest,
  calculateScope123Emissions,
  calculateTransferPrice,
  classifyAndScheduleIfrs16Lease,
  computeBenfordAnalysis,
  detectDuplicateInvoices,
  detectSodViolations,
  detectSplitTransactions,
  detectSuspiciousRounding,
  propagateRecipeAllergens,
  routeDropshipOrder,
  validateUtilityBill,
} from '../schemas/universal-core/omega-core-engines.domain'

describe('OMEGA 500 Core Engines Domain', () => {
  it('Domain 18: detects duplicate invoices, split transactions, rounding, Benford, and SoD conflicts', () => {
    const invoices = [
      { id: 'inv-1', partyId: 'sup-1', amountMinor: 60_000, issueDate: '2026-11-01' },
      { id: 'inv-2', partyId: 'sup-1', amountMinor: 60_000, issueDate: '2026-11-02' },
      { id: 'inv-3', partyId: 'sup-2', amountMinor: 90_000, issueDate: '2026-11-05' },
      { id: 'inv-4', partyId: 'sup-2', amountMinor: 80_000, issueDate: '2026-11-05' },
    ]
    expect(detectDuplicateInvoices(invoices, 3)).toHaveLength(1)
    expect(detectSplitTransactions(invoices, 100_000, 1)).toHaveLength(2)
    expect(detectSuspiciousRounding(invoices, 10_000)).toHaveLength(4)

    const sod = detectSodViolations([
      { userId: 'u-1', capabilities: ['invoice.write', 'workflow.approve'] },
      { userId: 'u-2', capabilities: ['invoice.read'] },
    ])
    expect(sod).toHaveLength(1)
    expect(sod[0]?.entityIds).toEqual(['u-1'])

    expect(computeBenfordAnalysis([100, 200, 300]).sufficientSample).toBe(false)
    expect(computeBenfordAnalysis([100, 200, 300]).maxDeviationBps).toBeNull()
  })

  it('Domain 40: schedules IFRS 16 ROU & lease liability to zero and honors short-term exemption', () => {
    const exempt = classifyAndScheduleIfrs16Lease({
      periodicPaymentMinor: 100_000,
      termMonths: 12,
      annualDiscountRateBps: 600,
      initialDirectCostMinor: 0,
      prepaymentMinor: 0,
    })
    expect(exempt.classification).toBe('SHORT_TERM_EXEMPT')
    expect(exempt.initialLiabilityMinor).toBe(0)

    const rou = classifyAndScheduleIfrs16Lease({
      periodicPaymentMinor: 100_000,
      termMonths: 24,
      annualDiscountRateBps: 600,
      initialDirectCostMinor: 12_000,
      prepaymentMinor: 0,
    })
    expect(rou.classification).toBe('ON_BALANCE_SHEET_ROU')
    expect(rou.initialLiabilityMinor).toBeGreaterThan(2_200_000)
    expect(rou.schedule).toHaveLength(24)
    expect(rou.schedule[23]?.endingLiabilityMinor).toBe(0)
    expect(rou.schedule[23]?.endingRouMinor).toBe(0)
    const sumDepr = rou.schedule.reduce((s, r) => s + r.rouDepreciationMinor, 0)
    expect(sumDepr).toBe(rou.initialRouMinor)
  })

  it('Domain 49 & 28: computes customs landed cost and ASC 606 SSP allocation with exact minor-unit sums', () => {
    const customs = calculateCustomsDutyAndLandedCost({
      lines: [
        {
          sku: 'A',
          hsCode: '84713000',
          qty: 10,
          fobMinor: 100_000,
          dutyRateBps: 500,
          exciseRateBps: 0,
          importVatRateBps: 1000,
        },
        {
          sku: 'B',
          hsCode: '85171200',
          qty: 5,
          fobMinor: 200_000,
          dutyRateBps: 1000,
          exciseRateBps: 0,
          importVatRateBps: 1000,
        },
      ],
      freightMinor: 30_000,
      insuranceMinor: 3_000,
      brokerageMinor: 5_000,
    })
    expect(customs.sharedChargesMinor).toBe(38_000)
    expect(customs.lines.reduce((s, l) => s + l.allocatedSharedChargesMinor, 0)).toBe(38_000)
    expect(customs.totalLandedMinor).toBeGreaterThan(338_000)

    const ssp = allocateTransactionPriceBySsp({
      transactionPriceMinor: 100_001,
      obligations: [
        { id: 'hw', sspMinor: 80_000 },
        { id: 'svc', sspMinor: 40_000 },
      ],
    })
    expect(ssp.reduce((s, x) => s + x.allocatedPriceMinor, 0)).toBe(100_001)
  })

  it('Domain 21/22 & 14/15: routes dropship supplier, computes net margin, minority interest & transfer price', () => {
    const routed = routeDropshipOrder({
      sellPriceMinor: 150_000,
      marketplaceFeeBps: 1000,
      blindShipping: true,
      candidates: [
        {
          supplierId: 's1',
          availableQty: 2,
          requestedQty: 5,
          unitCostMinor: 10_000,
          shippingMinor: 1_000,
          leadTimeDays: 1,
        },
        {
          supplierId: 's2',
          availableQty: 10,
          requestedQty: 5,
          unitCostMinor: 20_000,
          shippingMinor: 5_000,
          leadTimeDays: 2,
        },
        {
          supplierId: 's3',
          availableQty: 10,
          requestedQty: 5,
          unitCostMinor: 18_000,
          shippingMinor: 4_000,
          leadTimeDays: 3,
        },
      ],
    })
    expect(routed.selectedSupplierId).toBe('s3')
    expect(routed.marketplaceFeeMinor).toBe(15_000)
    expect(routed.netMarginMinor).toBe(150_000 - 94_000 - 15_000)

    const nci = calculateMinorityInterest(100_000, 1_000_000, 8000)
    expect(nci.minorityOwnershipBps).toBe(2000)
    expect(nci.minorityIncomeShareMinor).toBe(20_000)
    expect(nci.minorityEquityShareMinor).toBe(200_000)

    expect(
      calculateTransferPrice({
        method: 'COST_PLUS',
        directCostMinor: 50_000,
        markupBps: 1500,
        resalePriceMinor: 0,
        resaleMarginBps: 0,
        comparablePriceMinor: 0,
        combinedProfitMinor: 0,
        entityContributionBps: 5000,
      }).armLengthPriceMinor,
    ).toBe(57_500)
  })

  it('Domain 13, 48, 50: validates utility bills, propagates allergens, and computes Scope 1/2/3 carbon', () => {
    const util = validateUtilityBill({
      previousReading: 1000,
      currentReading: 1250,
      tariffRateMinorPerUnit: 500,
      billedAmountMinor: 125_000,
      toleranceMinor: 100,
    })
    expect(util.validReading).toBe(true)
    expect(util.consumptionUnits).toBe(250)
    expect(util.varianceMinor).toBe(0)
    expect(util.withinTolerance).toBe(true)

    expect(
      propagateRecipeAllergens([
        ['Gluten', 'Dairy'],
        ['dairy', 'Nuts'],
      ]),
    ).toEqual(['dairy', 'gluten', 'nuts'])

    const co2 = calculateScope123Emissions({
      scope1KgCo2e: 1200,
      scope2KgCo2e: 800,
      scope3KgCo2e: 500,
      retiredOffsetsKgCo2e: 500,
      carbonPriceMinorPerTonne: 20_000,
    })
    expect(co2.grossKgCo2e).toBe(2500)
    expect(co2.netKgCo2e).toBe(2000)
    expect(co2.shadowCarbonCostMinor).toBe(40_000)
  })
})
