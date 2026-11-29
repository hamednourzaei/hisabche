// ============================================
// packages/local-engine/src/__tests__/v102-67-industry-journey.test.ts
//
// Real SQLite + Local Engine verification across ALL 67 INDUSTRY_KEYS:
//   1. Workspace profile + 15-axis Operational DNA + expectedVersion conflict
//   2. Onboarding progress persistence
//   3. Customer & product/service creation using each industry's own defaults
//   4. Queued offline invoice with tampered-total rejection (derived by server/engine)
//   5. Two-currency support (AFN books + USD with frozen FX rate + refusal without rate)
//   6. Double-entry Trial Balance equality (Debit === Credit)
//   7. Outbox sync_queue workspace isolation + cross-workspace zero leak
// ============================================

import { buildUpserts } from '@hisabche/app-bridge'
import {
  INDUSTRY_KEYS,
  inferOperationalDna,
  resolveBusinessProfile,
  suggestedOperatingAnswersFor,
  type IndustryKey,
} from '@hisabche/validation'
import { describe, expect, it } from 'vitest'
import {
  createTestDb,
  createTestEngine,
  TEST_USER_ID,
  TEST_WAREHOUSE_ID,
  TEST_WORKSPACE_ID,
} from './test-db'

const OTHER_WORKSPACE_ID = '99999999-9999-4999-8999-999999999999'

describe('V102 67-Industry Local Engine SQLite + Offline Sync Journey', () => {
  it('registers all 67 canonical industry keys', () => {
    expect(INDUSTRY_KEYS).toHaveLength(67)
  })

  it.each(INDUSTRY_KEYS)(
    'industry=%s completes DNA -> catalog -> multi-currency invoice -> balanced ledger -> outbox isolation',
    async (industryKey: IndustryKey) => {
      const db = createTestDb()
      try {
        const engine = createTestEngine(db)
        const answers = suggestedOperatingAnswersFor([industryKey])
        const profile = resolveBusinessProfile([industryKey], industryKey)
        const dna = inferOperationalDna({
          tradeKey: industryKey,
          tradeKeys: [industryKey],
          primaryTradeKey: industryKey,
          ...answers,
        })

        // 1. Declare workspace profile & 15-axis Operational DNA + progress
        const profRes = await engine.request<{ declared: boolean; businessTypes: string[] }>({
          method: 'PUT',
          path: '/workspace/profile',
          body: { businessTypes: [industryKey] },
        })
        expect(profRes.status).toBe(200)
        expect(profRes.data.declared).toBe(true)
        expect(profRes.data.businessTypes).toEqual([industryKey])

        const dnaRes = await engine.request<{ version: number; replayed: boolean }>({
          method: 'PUT',
          path: '/workspace/operational-profile',
          body: { dna, expectedVersion: 0 },
        })
        expect(dnaRes.status).toBe(200)
        expect(dnaRes.data.version).toBe(1)

        const staleConflict = await engine.request<{ code: string }>({
          method: 'PUT',
          path: '/workspace/operational-profile',
          body: { dna: { ...dna, version: 2 }, expectedVersion: 0 },
        })
        expect(staleConflict.status).toBe(409)

        const progRes = await engine.request({
          method: 'PUT',
          path: '/workspace/onboarding-progress',
          body: {
            state: 'ACTIVE',
            step: 5,
            answers: {
              businessType: industryKey,
              storeSize: 'small',
              defaultCurrency: 'AFN',
              operating: answers,
              primaryTradeKey: industryKey,
            },
          },
        })
        expect(progRes.status).toBe(200)

        // 2. Seller role refused on workspace profile mutation
        const sellerDeny = await engine.request({
          method: 'PUT',
          path: '/workspace/profile',
          headers: { 'x-user-role': 'seller' },
          body: { businessTypes: [industryKey] },
        })
        expect(sellerDeny.status).toBe(403)

        // 3. Create customer in this workspace with queue outbox
        const custRes = await engine.request<{ id: string }>({
          method: 'POST',
          path: '/customers',
          headers: { 'x-hisabche-queue': '1', 'x-user-id': TEST_USER_ID },
          body: { fullName: `مشتری ${industryKey}`, openingBalance: 0 },
        })
        expect(custRes.status).toBe(201)
        const customerId = custRes.data.id

        // 4. Stock-holding vs service-only behavior
        const holdsStock = answers.holdsStock !== 'no'
        let productId: string | undefined
        if (holdsStock) {
          const prodRes = await engine.request<{ id: string; unit: string }>({
            method: 'POST',
            path: '/products',
            headers: { 'x-hisabche-queue': '1', 'x-user-id': TEST_USER_ID },
            body: {
              name: `کالای ${industryKey}`,
              unit: profile.productDefaults.unit,
              buyPrice: 100,
              sellPrice: 150,
              quantity: 10,
              warehouseId: TEST_WAREHOUSE_ID,
            },
          })
          expect(prodRes.status).toBe(201)
          productId = prodRes.data.id
        }

        // 5. Primary AFN sale invoice (queued) with tampered client totalPrice=9999
        const saleQty = holdsStock ? 4 : 2
        const saleUnitPrice = holdsStock ? 150 : 250
        const expectedTotal = saleQty * saleUnitPrice
        const invRes = await engine.request<{
          id: string
          invoiceNumber: string
          total: number
          items: Array<{ totalPrice: number }>
        }>({
          method: 'POST',
          path: '/invoices',
          headers: { 'x-hisabche-queue': '1', 'x-user-id': TEST_USER_ID },
          body: {
            type: 'sale',
            customerId,
            currency: 'AFN',
            warehouseId: TEST_WAREHOUSE_ID,
            items: [
              {
                ...(productId ? { productId } : {}),
                productName: `${holdsStock ? 'کالای' : 'خدمت'} ${industryKey}`,
                quantity: saleQty,
                unit: profile.productDefaults.unit,
                unitPrice: saleUnitPrice,
                totalPrice: 9999,
              },
            ],
          },
        })
        expect(invRes.status).toBe(201)
        expect(invRes.data.total).toBe(expectedTotal)
        expect(invRes.data.items[0]?.totalPrice).toBe(expectedTotal)
        expect(invRes.data.invoiceNumber).toMatch(/^OFF-/)

        if (holdsStock && productId) {
          const stockAfter = db.get<{ quantity: number }>(
            'SELECT quantity FROM product WHERE id = ?',
            [productId],
          )
          expect(stockAfter?.quantity).toBe(6)
        }

        // 6. Second currency (USD) requires exchangeRate & works with frozen rate
        const missingRateRes = await engine.request<{ code: string }>({
          method: 'POST',
          path: '/invoices',
          body: {
            type: 'sale',
            customerId,
            currency: 'USD',
            warehouseId: TEST_WAREHOUSE_ID,
            items: [{ productName: `USD ${industryKey}`, quantity: 1, unitPrice: 100 }],
          },
        })
        expect(missingRateRes.status).toBe(400)
        expect(missingRateRes.data.code).toBe('INVOICE_EXCHANGE_RATE_REQUIRED')

        const fxPurchaseRes = await engine.request<{
          currency: string
          exchangeRate: number
          total: number
        }>({
          method: 'POST',
          path: '/invoices',
          headers: { 'x-hisabche-queue': '1', 'x-user-id': TEST_USER_ID },
          body: {
            type: 'purchase',
            currency: 'USD',
            exchangeRate: 70,
            warehouseId: TEST_WAREHOUSE_ID,
            items: [{ productName: `USD Supply ${industryKey}`, quantity: 2, unitPrice: 50 }],
          },
        })
        expect(fxPurchaseRes.status).toBe(201)
        expect(fxPurchaseRes.data.currency).toBe('USD')
        expect(fxPurchaseRes.data.exchangeRate).toBe(70)
        expect(fxPurchaseRes.data.total).toBe(100)

        // 7. Double-entry trial balance invariant
        const tbRes = await engine.request<{ totalDebit: number; totalCredit: number }>({
          method: 'GET',
          path: '/accounting/trial-balance',
        })
        expect(tbRes.status).toBe(200)
        expect(tbRes.data.totalDebit).toBe(tbRes.data.totalCredit)
        expect(tbRes.data.totalDebit).toBeGreaterThan(0)

        // 8. Outbox queue attribution & cross-tenant isolation
        const queueRows = db.all<{ entity: string; workspace_id: string | null }>(
          'SELECT entity, workspace_id FROM sync_queue',
        )
        expect(queueRows.some((q) => q.entity === 'invoice')).toBe(true)
        for (const q of queueRows) {
          expect(q.workspace_id).toBe(TEST_WORKSPACE_ID)
        }

        const otherTenantCustomers = await engine.request<{ code: string }>({
          method: 'GET',
          path: '/customers',
          headers: { 'x-workspace-id': OTHER_WORKSPACE_ID },
        })
        expect(otherTenantCustomers.status).toBe(403)
        expect(otherTenantCustomers.data.code).toBe('WORKSPACE_MISMATCH')

        // 9. Pull overwrite SQLite guard contract check on mutable table
        const [invUpsert] = buildUpserts('invoice', [
          { id: invRes.data.id, total: expectedTotal, dirty: 0 },
        ])
        expect(invUpsert?.sql).toContain('WHERE "invoice".dirty = 0')
      } finally {
        db.close()
      }
    },
  )
})
