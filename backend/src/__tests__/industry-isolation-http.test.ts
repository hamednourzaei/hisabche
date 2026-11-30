import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { INDUSTRY_KEYS, PROFILES, type IndustryKey } from '@hisabche/validation'
import { FakeDatabase, createFakeDb, fakeId } from './helpers/fake-supabase'

const db = new FakeDatabase()
const OWNER = { id: '11111111-1111-4111-8111-111111111111', token: 'token-iso-owner' }
const WS_MECH = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
const WS_FX = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2'
const WS_MATRIX = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3'

const users = new Map<string, { id: string }>([[OWNER.token, { id: OWNER.id }]])

vi.mock('../db', () => createFakeDb(db, users))

let app: FastifyInstance

function headersFor(workspaceId: string) {
  return {
    authorization: `Bearer ${OWNER.token}`,
    'x-workspace-id': workspaceId,
  }
}

function seedBaseWorld(matrixIndustry: IndustryKey | null = 'clinic') {
  db.tables.clear()
  db.failures.clear()
  db.rpcs.clear()
  db.queries.length = 0

  db.seed('workspaces', [
    { id: WS_MECH, name: 'Mechanic Shop', base_currency: 'AFN', business_types: ['mechanic'] },
    { id: WS_FX, name: 'FX Desk', base_currency: 'AFN', business_types: ['currencyExchange'] },
    {
      id: WS_MATRIX,
      name: 'Matrix Workspace',
      base_currency: 'AFN',
      business_types: matrixIndustry ? [matrixIndustry] : null,
    },
  ])

  for (const wsId of [WS_MECH, WS_FX, WS_MATRIX]) {
    db.seed('workspace_members', [
      {
        id: fakeId('wm'),
        workspace_id: wsId,
        user_id: OWNER.id,
        role: 'owner',
        has_access: true,
        suspended_at: null,
        joined_at: '2026-01-01T00:00:00Z',
      },
    ])
  }
}

beforeAll(async () => {
  const { buildServer } = await import('../index')
  app = await buildServer()
  await app.ready()
})

afterAll(async () => {
  await app?.close()
})

describe('67-Industry Backend HTTP Core Isolation & Negative 403 Enforcement', () => {
  beforeEach(() => {
    seedBaseWorld('clinic')
  })

  it('prevents cross-industry API access between mechanic, currencyExchange, and clinic even with owner role', async () => {
    // 1. Declared mechanic workspace (PROFILES.mechanic.capabilities was [], MUST NOT bypass!)
    const mechRepair = await app.inject({
      method: 'GET',
      url: '/api/repair-tickets',
      headers: headersFor(WS_MECH),
    })
    expect(mechRepair.statusCode).not.toBe(403)

    for (const deniedReq of [
      { method: 'GET' as const, url: '/api/fx/rates', cap: 'currency_exchange' },
      { method: 'GET' as const, url: '/api/service-resources', cap: 'resource_capacity' },
      { method: 'GET' as const, url: '/api/contracts', cap: 'contracts_recurring' },
      { method: 'GET' as const, url: '/api/agriculture/crops', cap: 'crop_cycle' },
      { method: 'GET' as const, url: '/api/rolls', cap: 'roll_cutting' },
      { method: 'GET' as const, url: '/api/metal-rates/latest', cap: 'gold_purity' },
      { method: 'GET' as const, url: '/api/boms', cap: 'recipe_bom' },
      { method: 'GET' as const, url: '/api/deliveries/fleet', cap: 'fleet_dispatch' },
      {
        method: 'GET' as const,
        url: '/api/vertical-ops?capabilityKey=clinical_record',
        cap: 'clinical_record',
      },
    ]) {
      const res = await app.inject({
        method: deniedReq.method,
        url: deniedReq.url,
        headers: headersFor(WS_MECH),
      })
      expect(res.statusCode, `mechanic -> ${deniedReq.url}`).toBe(403)
      expect(res.json()).toMatchObject({
        code: 'CAPABILITY_NOT_ENABLED',
        capability: deniedReq.cap,
      })
    }

    // 2. Same owner token switching to currencyExchange workspace (no cross-workspace leak!)
    const fxRates = await app.inject({
      method: 'GET',
      url: '/api/fx/rates',
      headers: headersFor(WS_FX),
    })
    expect(fxRates.statusCode).not.toBe(403)

    for (const deniedUrl of [
      '/api/repair-tickets',
      '/api/service-resources',
      '/api/service-delivery/sessions',
      '/api/deliveries/courier',
      '/api/agriculture/livestock',
      '/api/boms',
      '/api/vertical-ops?capabilityKey=room_nights',
    ]) {
      const res = await app.inject({
        method: 'GET',
        url: deniedUrl,
        headers: headersFor(WS_FX),
      })
      expect(res.statusCode, `currencyExchange -> ${deniedUrl}`).toBe(403)
      expect(res.json()).toMatchObject({ code: 'CAPABILITY_NOT_ENABLED' })
    }

    // 3. Declared clinic workspace: clinical_record OK, fuel_tank / fx / repair DENIED
    const clinicOk = await app.inject({
      method: 'GET',
      url: '/api/vertical-ops?capabilityKey=clinical_record',
      headers: headersFor(WS_MATRIX),
    })
    expect(clinicOk.statusCode).not.toBe(403)

    const clinicFuel = await app.inject({
      method: 'POST',
      url: '/api/vertical-ops',
      headers: headersFor(WS_MATRIX),
      payload: {
        capabilityKey: 'fuel_tank_reconciliation',
        referenceCode: 'T-1',
        title: 'Dip',
      },
    })
    expect(clinicFuel.statusCode).toBe(403)
    expect(clinicFuel.json()).toMatchObject({
      code: 'CAPABILITY_NOT_ENABLED',
      capability: 'fuel_tank_reconciliation',
    })
  })

  it('fixes mobilePhones repair ticket parity: allows repair-tickets while still denying FX and salon', async () => {
    seedBaseWorld('mobilePhones')
    const repairOk = await app.inject({
      method: 'GET',
      url: '/api/repair-tickets',
      headers: headersFor(WS_MATRIX),
    })
    expect(repairOk.statusCode).not.toBe(403)

    const fxDenied = await app.inject({
      method: 'GET',
      url: '/api/fx/rates',
      headers: headersFor(WS_MATRIX),
    })
    expect(fxDenied.statusCode).toBe(403)

    const salonDenied = await app.inject({
      method: 'GET',
      url: '/api/service-resources',
      headers: headersFor(WS_MATRIX),
    })
    expect(salonDenied.statusCode).toBe(403)
  })

  it.each(INDUSTRY_KEYS)(
    'industry=%s enforces HTTP 403 boundaries on FX, Repair Tickets, Salon, and Contracts',
    async (industryKey: IndustryKey) => {
      seedBaseWorld(industryKey)
      // V8 (30 Nov 2026): the backend authorizes ENABLED capabilities only. A
      // requested-only capability must now be a 403 with `state: 'REQUESTED'`.
      const caps = new Set(PROFILES[industryKey].capabilities)

      const checks = [
        { url: '/api/fx/rates', cap: 'currency_exchange' as const },
        { url: '/api/repair-tickets', cap: 'work_queue_sla' as const },
        { url: '/api/service-resources', cap: 'resource_capacity' as const },
        { url: '/api/contracts', cap: 'contracts_recurring' as const },
      ]

      for (const chk of checks) {
        const res = await app.inject({
          method: 'GET',
          url: chk.url,
          headers: headersFor(WS_MATRIX),
        })
        if (caps.has(chk.cap)) {
          expect(res.statusCode, `${industryKey} should allow ${chk.url}`).not.toBe(403)
        } else {
          expect(res.statusCode, `${industryKey} MUST reject ${chk.url}`).toBe(403)
          const body = res.json() as { code: string; capability: string; state: string }
          expect(body).toMatchObject({ code: 'CAPABILITY_NOT_ENABLED', capability: chk.cap })
          const requestedOnly =
            PROFILES[industryKey].requestedCapabilities.includes(chk.cap) && !caps.has(chk.cap)
          expect(body.state).toBe(requestedOnly ? 'REQUESTED' : 'DISABLED')
        }
      }
    },
  )
})
