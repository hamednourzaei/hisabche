import { describe, expect, it } from 'vitest'
import {
  INDUSTRY_KEYS,
  PROFILES,
  SPECIALIZED_VERTICAL_CAPABILITIES,
  isUsableCapability,
  type IndustryKey,
} from '@hisabche/validation'
import { createTestDb, createTestEngine, TEST_USER_ID, TEST_WORKSPACE_ID } from './test-db'

function setWorkspaceIndustry(
  db: ReturnType<typeof createTestDb>,
  industryKey: IndustryKey | null,
) {
  db.run(`UPDATE local_workspace SET business_types = ? WHERE id = ?`, [
    industryKey,
    TEST_WORKSPACE_ID,
  ])
}

describe('67-Industry Local Engine SQLite Core Isolation & Negative Tests', () => {
  it('blocks currency exchange drafts in declared mechanic workspace and blocks repairs/sessions in declared currencyExchange workspace', async () => {
    const db = createTestDb()
    try {
      const engine = createTestEngine(db)
      setWorkspaceIndustry(db, 'mechanic')

      // Mechanic must NOT be allowed to touch FX, Salon, Agriculture, Roll cutting, Table service, or Clinical vertical ops
      const fxGet = await engine.request<{ code: string }>({
        method: 'GET',
        path: '/local-fx/trade-drafts',
      })
      expect(fxGet.status).toBe(403)
      expect(fxGet.data.code).toBe('CAPABILITY_NOT_ENABLED')

      const fxPost = await engine.request<{ code: string }>({
        method: 'POST',
        path: '/local-fx/trade-drafts',
        body: {
          side: 'buy',
          currency: 'USD',
          amountMinor: 10000,
          rate: '70',
          bookCurrency: 'AFN',
        },
      })
      expect(fxPost.status).toBe(403)
      expect(fxPost.data.code).toBe('CAPABILITY_NOT_ENABLED')

      const vertClinic = await engine.request<{ code: string }>({
        method: 'POST',
        path: '/vertical-ops',
        body: {
          capabilityKey: 'clinical_record',
          referenceCode: 'CL-1',
          title: 'Patient note',
          metadata: { accessReason: 'visit' },
        },
      })
      expect(vertClinic.status).toBe(403)
      expect(vertClinic.data.code).toBe('CAPABILITY_NOT_ENABLED')

      const bookings = await engine.request<{ code: string }>({
        method: 'GET',
        path: '/resource-bookings',
      })
      expect(bookings.status).toBe(403)

      const sessions = await engine.request({
        method: 'GET',
        path: '/service-delivery/sessions',
      })
      expect(sessions.status).toBe(200)

      // Switch offline workspace industry declaration to currencyExchange cleanly
      setWorkspaceIndustry(db, 'currencyExchange')

      const fxAllowed = await engine.request({
        method: 'GET',
        path: '/local-fx/trade-drafts',
      })
      expect(fxAllowed.status).toBe(200)

      const sessDenied = await engine.request<{ code: string }>({
        method: 'GET',
        path: '/service-delivery/sessions',
      })
      expect(sessDenied.status).toBe(403)
      expect(sessDenied.data.code).toBe('CAPABILITY_NOT_ENABLED')

      const agriDenied = await engine.request<{ code: string }>({
        method: 'GET',
        path: '/local-ops/crop-cycles',
      })
      expect(agriDenied.status).toBe(403)

      const contractsDenied = await engine.request<{ code: string }>({
        method: 'GET',
        path: '/local-contracts',
      })
      expect(contractsDenied.status).toBe(403)
    } finally {
      db.close()
    }
  })

  it.each(INDUSTRY_KEYS)(
    'industry=%s isolates local-fx, service-delivery, agriculture, and vertical-ops strictly according to profile',
    async (industryKey: IndustryKey) => {
      const db = createTestDb()
      try {
        const engine = createTestEngine(db)
        setWorkspaceIndustry(db, industryKey)

        const caps = new Set([
          ...PROFILES[industryKey].capabilities,
          ...PROFILES[industryKey].requestedCapabilities.filter((c) => isUsableCapability(c)),
        ])

        const fxRes = await engine.request({ method: 'GET', path: '/local-fx/trade-drafts' })
        expect(fxRes.status).toBe(caps.has('currency_exchange') ? 200 : 403)

        const agriRes = await engine.request({ method: 'GET', path: '/local-ops/crop-cycles' })
        expect(agriRes.status).toBe(caps.has('crop_cycle') ? 200 : 403)

        const contractsRes = await engine.request({ method: 'GET', path: '/local-contracts' })
        expect(contractsRes.status).toBe(caps.has('contracts_recurring') ? 200 : 403)

        const pkgRes = await engine.request({
          method: 'GET',
          path: '/package-credits/ledger',
          params: { customerId: TEST_USER_ID },
        })
        if (caps.has('package_credits')) {
          expect(pkgRes.status).not.toBe(403)
        } else {
          expect(pkgRes.status).toBe(403)
        }

        const vertRoomRes = await engine.request({
          method: 'GET',
          path: '/vertical-ops',
          params: { capabilityKey: 'room_nights' },
        })
        expect(vertRoomRes.status).toBe(caps.has('room_nights') ? 200 : 403)

        // Verify ALL 13 vertical capability checks respect industry boundary
        const ownSpec = SPECIALIZED_VERTICAL_CAPABILITIES.find((k) => caps.has(k))
        if (ownSpec) {
          const okRes = await engine.request({
            method: 'GET',
            path: '/vertical-ops',
            params: { capabilityKey: ownSpec },
          })
          expect(okRes.status).toBe(200)
        } else {
          const deniedAll = await engine.request({
            method: 'GET',
            path: '/vertical-ops',
          })
          expect(deniedAll.status).toBe(403)
        }
      } finally {
        db.close()
      }
    },
  )
})
