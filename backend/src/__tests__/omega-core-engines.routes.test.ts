import Fastify from 'fastify'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../middleware/auth.middleware', () => ({
  authenticate: async (request: { user?: { id: string } }) => {
    request.user = { id: 'user-owner-1' }
  },
}))

vi.mock('../middleware/workspace.middleware', () => ({
  requireWorkspaceContext: async (request: {
    tenancy?: { workspaceId: string; userId: string; role: string }
  }) => {
    request.tenancy = {
      workspaceId: '11111111-1111-4111-8111-111111111111',
      userId: 'user-owner-1',
      role: 'owner',
    }
  },
}))

vi.mock('../middleware/authorize.middleware', () => ({
  requireCapability: () => async () => {},
}))

vi.mock('../middleware/profile-capability.middleware', () => ({
  requireProfileCapability: () => async () => {},
  requireAnyProfileCapability: () => async () => {},
}))

import { omegaCoreEnginesRoutes } from '../routes/omega-core-engines.routes'

describe('omegaCoreEnginesRoutes (HTTP inject)', () => {
  it('executes all 8 OMEGA core engine endpoints cleanly', async () => {
    const app = Fastify()
    await app.register(omegaCoreEnginesRoutes)

    const fraudRes = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/fraud-scan',
      payload: {
        approvalThresholdMinor: 100_000,
        invoices: [
          { id: 'i1', partyId: 'p1', amountMinor: 60_000, issueDate: '2026-11-01' },
          { id: 'i2', partyId: 'p1', amountMinor: 60_000, issueDate: '2026-11-02' },
        ],
        userCapabilities: [{ userId: 'u1', capabilities: ['invoice.write', 'workflow.approve'] }],
      },
    })
    expect(fraudRes.statusCode).toBe(200)
    expect(fraudRes.json().scannedCount).toBe(2)
    expect(fraudRes.json().alerts.length).toBeGreaterThanOrEqual(2)

    const ifrsRes = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/ifrs16-schedule',
      payload: { periodicPaymentMinor: 50_000, termMonths: 24, annualDiscountRateBps: 500 },
    })
    expect(ifrsRes.statusCode).toBe(200)
    expect(ifrsRes.json().classification).toBe('ON_BALANCE_SHEET_ROU')
    expect(ifrsRes.json().schedule).toHaveLength(24)

    const customsRes = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/customs-landed-cost',
      payload: {
        lines: [{ sku: 'X1', hsCode: '84713000', qty: 10, fobMinor: 100_000, dutyRateBps: 500 }],
        freightMinor: 10_000,
      },
    })
    expect(customsRes.statusCode).toBe(200)
    expect(customsRes.json().totalLandedMinor).toBeGreaterThan(110_000)

    const sspRes = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/ssp-allocate',
      payload: {
        transactionPriceMinor: 90_000,
        obligations: [
          { id: 'a', sspMinor: 60_000 },
          { id: 'b', sspMinor: 40_000 },
        ],
      },
    })
    expect(sspRes.statusCode).toBe(200)
    expect(sspRes.json().allocations).toHaveLength(2)

    const dsRes = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/dropship-route',
      payload: {
        sellPriceMinor: 100_000,
        marketplaceFeeBps: 500,
        candidates: [
          {
            supplierId: 'sup-1',
            availableQty: 5,
            requestedQty: 2,
            unitCostMinor: 30_000,
            shippingMinor: 5_000,
            leadTimeDays: 2,
          },
        ],
      },
    })
    expect(dsRes.statusCode).toBe(200)
    expect(dsRes.json().selectedSupplierId).toBe('sup-1')

    const tpRes = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/transfer-price',
      payload: { method: 'COST_PLUS', directCostMinor: 40_000, markupBps: 2500 },
    })
    expect(tpRes.statusCode).toBe(200)
    expect(tpRes.json().armLengthPriceMinor).toBe(50_000)

    const utilRes = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/utility-validate',
      payload: {
        previousReading: 100,
        currentReading: 200,
        tariffRateMinorPerUnit: 100,
        billedAmountMinor: 10_000,
      },
    })
    expect(utilRes.statusCode).toBe(200)
    expect(utilRes.json().withinTolerance).toBe(true)

    const carbonRes = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/carbon-scope',
      payload: { scope1KgCo2e: 500, scope2KgCo2e: 500, retiredOffsetsKgCo2e: 200 },
    })
    expect(carbonRes.statusCode).toBe(200)
    expect(carbonRes.json().netKgCo2e).toBe(800)

    const nciRes = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/minority-interest',
      payload: {
        subsidiaryNetIncomeMinor: 100_000,
        subsidiaryEquityMinor: 500_000,
        parentOwnershipBps: 7500,
      },
    })
    expect(nciRes.statusCode).toBe(200)
    expect(nciRes.json().minorityOwnershipBps).toBe(2500)
    expect(nciRes.json().minorityIncomeShareMinor).toBe(25_000)

    const allergenRes = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/allergens-propagate',
      payload: {
        ingredientAllergens: [
          ['Gluten', 'Milk'],
          ['milk', 'Nuts'],
        ],
      },
    })
    expect(allergenRes.statusCode).toBe(200)
    expect(allergenRes.json().allergens).toEqual(['gluten', 'milk', 'nuts'])

    const vatRes = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/reverse-charge-vat',
      payload: { netBaseMinor: 100_000, vatRateBps: 1500, recoverableBps: 10000 },
    })
    expect(vatRes.statusCode).toBe(200)
    expect(vatRes.json().outputVatMinor).toBe(15_000)

    const pocRes = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/project-poc',
      payload: {
        contractValueMinor: 1_000_000,
        costsIncurredToDateMinor: 250_000,
        estimatedTotalCostMinor: 500_000,
      },
    })
    expect(pocRes.statusCode).toBe(200)
    expect(pocRes.json().completionBps).toBe(5000)

    const xdRes = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/cross-docking',
      payload: {
        inboundSku: 'SKU-1',
        inboundQuantity: 5,
        urgentDemandOrders: [{ orderId: 'o1', requestedQty: 3, priority: 1 }],
      },
    })
    expect(xdRes.statusCode).toBe(200)
    expect(xdRes.json().crossDockedQty).toBe(3)
    expect(xdRes.json().putawayRemainderQty).toBe(2)

    const esgRes = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/esg-scorecard',
      payload: { environmentalScoreBps: 8000, socialScoreBps: 7000, governanceScoreBps: 9000 },
    })
    expect(esgRes.statusCode).toBe(200)
    expect(esgRes.json().overallEsgBps).toBe(8000)

    await app.close()
  })
})
