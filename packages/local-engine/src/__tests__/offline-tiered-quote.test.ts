// ============================================
// packages/local-engine/src/__tests__/offline-tiered-quote.test.ts
//
// tiered_pricing — the device's POST /promotions/quote answers with the SAME
// number the server's PromotionService.quote does, because both call the one
// pricing engine in @hisabche/validation (quotePrice / quoteTieredPrice).
//
// Each case computes its expectation directly from the shared domain on the
// same inputs, then asserts the engine returned exactly that — parity, not a
// second formula.
// ============================================

import { beforeEach, describe, expect, it } from 'vitest'
import {
  businessDayOf,
  priceListPricing,
  promotionsFor,
  quotePrice,
  quoteTieredPrice,
  toSavedPromotion,
  type PromotionRow,
} from '@hisabche/validation'
import { createTestDb, TEST_WAREHOUSE_ID, createTestEngine } from './test-db'

describe('offline tiered quote parity (POST /promotions/quote)', () => {
  let db: ReturnType<typeof createTestDb>
  let engine: ReturnType<typeof createTestEngine>

  beforeEach(() => {
    db = createTestDb()
    engine = createTestEngine(db)
  })

  async function seedProduct(sellPrice: number) {
    const res = await engine.request({
      method: 'POST',
      path: '/products',
      body: {
        name: 'برنج ۵۰ کیلو',
        buyPrice: sellPrice - 200,
        sellPrice,
        unit: 'piece',
        quantity: 1000,
        warehouseId: TEST_WAREHOUSE_ID,
      },
    })
    expect(res.status).toBe(201)
    return (res.data as { id: string }).id
  }

  it('selects the highest earned tier and falls back to base below the minimum', async () => {
    const productId = await seedProduct(2500)
    const breaks = [
      { minQty: 10, unitPrice: 2300 },
      { minQty: 50, unitPrice: 2100 },
    ]
    const today = businessDayOf(new Date(), 'Asia/Kabul')
    const base = { productId, baseUnitPrice: 2500, listPrices: [] }

    for (const [quantity, expectedTier] of [
      [5, null],
      [10, 10],
      [60, 50],
    ] as const) {
      const res = await engine.request({
        method: 'POST',
        path: '/promotions/quote',
        body: { productId, quantity, currency: 'AFN', quantityBreaks: breaks },
      })
      expect(res.status).toBe(200)
      const expected = quoteTieredPrice(
        { productId, kind: 'sale', customerId: null, priceListId: null, quantity },
        base,
        breaks,
        [],
        today,
      )
      const data = res.data as {
        unitPriceMinor: number
        tierMinQty: number | null
        currency: string
      }
      expect(data.unitPriceMinor).toBe(expected.unitPriceMinor)
      expect(data.tierMinQty).toBe(expectedTier)
      expect(data.currency).toBe('AFN')
    }
  })

  it('applies a live promotion on top of the earned tier, exactly as the domain does', async () => {
    const productId = await seedProduct(2500)
    const promoRes = await engine.request({
      method: 'POST',
      path: '/promotions',
      body: {
        name: 'ده درصد',
        kind: 'percentage',
        value: 10,
        stacking: 'exclusive',
        productIds: null,
        customerIds: null,
        validFrom: null,
        validTo: null,
      },
    })
    expect(promoRes.status).toBe(201)
    const breaks = [{ minQty: 10, unitPrice: 2000 }]
    const quantity = 20
    const res = await engine.request({
      method: 'POST',
      path: '/promotions/quote',
      body: { productId, quantity, currency: 'AFN', quantityBreaks: breaks },
    })
    expect(res.status).toBe(200)

    const today = businessDayOf(new Date(), 'Asia/Kabul')
    const rows = db.all<PromotionRow>(
      'SELECT id, name, kind, value, currency, stacking, product_ids, customer_ids, valid_from, valid_to, is_active, created_at FROM promotion WHERE is_active = 1',
    )
    const promotions = promotionsFor(rows.map(toSavedPromotion), 'AFN')
    const expected = quoteTieredPrice(
      { productId, kind: 'sale', customerId: null, priceListId: null, quantity },
      { productId, baseUnitPrice: 2500, listPrices: [] },
      breaks,
      promotions,
      today,
    )
    const data = res.data as { unitPriceMinor: number; applied: unknown[] }
    expect(data.unitPriceMinor).toBe(expected.unitPriceMinor)
    expect(data.applied.length).toBe(expected.applied.length)
    // 2000 tier less 10% = 1800 → 180000 minor.
    expect(data.unitPriceMinor).toBe(180000)
  })

  it('a customer price list override beats the tier, online rule unchanged', async () => {
    const productId = await seedProduct(2500)
    const custRes = await engine.request({
      method: 'POST',
      path: '/customers',
      body: { fullName: 'مشتری عمده' },
    })
    expect(custRes.status).toBe(201)
    const customerId = (custRes.data as { id: string }).id

    const listRes = await engine.request({
      method: 'POST',
      path: '/price-lists',
      body: { name: 'عمده', currency: 'AFN', validFrom: null, validTo: null },
    })
    expect(listRes.status).toBe(201)
    const listId = (listRes.data as { id: string }).id
    const itemsRes = await engine.request({
      method: 'PUT',
      path: `/price-lists/${listId}/items`,
      body: { items: [{ productId, unitPrice: 1900 }] },
    })
    expect(itemsRes.status).toBe(200)
    const assignRes = await engine.request({
      method: 'PUT',
      path: `/price-lists/customers/${customerId}`,
      body: { priceListId: listId },
    })
    expect(assignRes.status).toBe(200)

    const breaks = [{ minQty: 10, unitPrice: 2000 }]
    const quantity = 20
    const res = await engine.request({
      method: 'POST',
      path: '/promotions/quote',
      body: { productId, customerId, quantity, currency: 'AFN', quantityBreaks: breaks },
    })
    expect(res.status).toBe(200)
    const data = res.data as { unitPriceMinor: number; tierMinQty: number | null }
    // The list prices the product at 1900, which beats the 2000 tier.
    expect(data.unitPriceMinor).toBe(190000)

    // Parity against the domain with the same list the engine read.
    const today = businessDayOf(new Date(), 'Asia/Kabul')
    const list = {
      id: listId,
      name: 'عمده',
      currency: 'AFN',
      validFrom: null,
      validTo: null,
      isActive: true,
      prices: [{ productId, unitPrice: 1900 }],
    }
    const onList = priceListPricing(list, productId, 'AFN', today)
    const expected = quoteTieredPrice(
      { productId, kind: 'sale', customerId, priceListId: onList.priceListId, quantity },
      { productId, baseUnitPrice: 2500, listPrices: onList.listPrices },
      breaks,
      [],
      today,
    )
    expect(data.unitPriceMinor).toBe(expected.unitPriceMinor)
  })

  it('refuses a product of another workspace and an invalid ladder', async () => {
    const productId = await seedProduct(2500)
    const missing = await engine.request({
      method: 'POST',
      path: '/promotions/quote',
      body: {
        productId: '99999999-9999-4999-8999-999999999999',
        quantity: 1,
        currency: 'AFN',
      },
    })
    expect(missing.status).toBe(404)

    const badQty = await engine.request({
      method: 'POST',
      path: '/promotions/quote',
      body: { productId, quantity: 0, currency: 'AFN' },
    })
    expect(badQty.status).toBe(400)

    const tooMany = await engine.request({
      method: 'POST',
      path: '/promotions/quote',
      body: {
        productId,
        quantity: 1,
        currency: 'AFN',
        quantityBreaks: Array.from({ length: 26 }, (_, i) => ({
          minQty: i + 1,
          unitPrice: 100,
        })),
      },
    })
    expect(tooMany.status).toBe(400)
  })

  it('a plain quote (no ladder) matches quotePrice exactly', async () => {
    const productId = await seedProduct(2500)
    const quantity = 3
    const res = await engine.request({
      method: 'POST',
      path: '/promotions/quote',
      body: { productId, quantity, currency: 'AFN' },
    })
    expect(res.status).toBe(200)
    const today = businessDayOf(new Date(), 'Asia/Kabul')
    const expected = quotePrice(
      { productId, kind: 'sale', customerId: null, priceListId: null, quantity },
      { productId, baseUnitPrice: 2500, listPrices: [] },
      [],
      today,
    )
    expect((res.data as { unitPriceMinor: number }).unitPriceMinor).toBe(expected.unitPriceMinor)
  })
})
