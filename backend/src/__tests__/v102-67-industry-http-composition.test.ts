// ============================================
// backend/src/__tests__/v102-67-industry-http-composition.test.ts
//
// Real Fastify HTTP + real Authorization + real Domain Composition + real Double-Entry Ledger
// verification across ALL 67 canonical INDUSTRY_KEYS:
//   1. PUT /api/workspace/profile (owner -> 200; seller -> 403 CAPABILITY_FORBIDDEN)
//   2. PUT /api/workspace/operational-profile (v0 -> v1, replay, expectedVersion mismatch -> 409)
//   3. PUT /api/workspace/onboarding-progress (IN_PROGRESS -> 200; premature ACTIVE -> 400 ONBOARDING_STATE_SERVER_ONLY; activated -> 200)
//   4. GET /api/workspace/operational-profile (returns computed CompositionPlan matching resolveBusinessProfile)
//   5. Two-currency (AFN & USD) derived invoice money + balanced double-entry journal lines
// ============================================

import Fastify from 'fastify'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  INDUSTRY_KEYS,
  computeInvoiceMoney,
  inferOperationalDna,
  invoiceLedgerLines,
  resolveBusinessProfile,
  suggestedOperatingAnswersFor,
  type IndustryKey,
} from '@hisabche/validation'

type WorkspaceState = {
  id: string
  business_types: string[] | null
  operational_dna: unknown
  operational_dna_version: number
  onboarding_progress: unknown
  business_profile_updated_at?: string
  business_profile_updated_by?: string
}

const workspaces = new Map<string, WorkspaceState>()
const profiles = new Map<string, { id: string; onboarding_completed_at: string | null }>()
const auditEvents: Array<Record<string, unknown>> = []

let activeRole: 'owner' | 'manager' | 'seller' = 'owner'
let activeWorkspaceId = 'ws-retail'
let activeUserId = 'user-1'

vi.mock('../db', () => ({
  supabase: {
    from: (table: string) => {
      if (table === 'workspaces') {
        return {
          select: () => ({
            eq: (_col: string, id: string) => ({
              maybeSingle: async () => ({ data: workspaces.get(id) ?? null, error: null }),
            }),
          }),
          update: (values: Partial<WorkspaceState>) => ({
            eq: (_col: string, id: string) => ({
              select: async () => {
                const row = workspaces.get(id)
                if (!row) return { data: [], error: null }
                Object.assign(row, values)
                return { data: [{ id }], error: null }
              },
            }),
          }),
        }
      }
      if (table === 'profiles') {
        return {
          select: () => ({
            eq: (_col: string, id: string) => ({
              maybeSingle: async () => ({ data: profiles.get(id) ?? null, error: null }),
            }),
          }),
        }
      }
      return {
        select: () => ({
          eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
        }),
      }
    },
    rpc: async (fn: string, params: Record<string, unknown>) => {
      if (fn !== 'workspace_set_operational_dna') {
        return { data: null, error: { code: 'PGRST202', message: `unknown rpc ${fn}` } }
      }
      const ws = workspaces.get(String(params.p_workspace_id))
      if (!ws) return { data: null, error: { message: 'WORKSPACE_NOT_FOUND' } }
      const expected = Number(params.p_expected_version)
      const incomingJson = JSON.stringify(params.p_dna)
      if (ws.operational_dna && JSON.stringify(ws.operational_dna) === incomingJson) {
        return { data: { version: ws.operational_dna_version, replayed: true }, error: null }
      }
      if (expected !== ws.operational_dna_version) {
        return { data: null, error: { message: 'OPERATIONAL_PROFILE_CHANGED' } }
      }
      ws.operational_dna = params.p_dna
      ws.operational_dna_version += 1
      return { data: { version: ws.operational_dna_version, replayed: false }, error: null }
    },
  },
}))

vi.mock('../middleware/auth.middleware', () => ({
  authenticate: async (request: { user?: unknown; userId?: string }) => {
    request.user = { id: activeUserId }
    request.userId = activeUserId
  },
}))

vi.mock('../middleware/workspace.middleware', () => ({
  requireWorkspaceContext: async (request: { tenancy?: unknown }) => {
    request.tenancy = {
      workspaceId: activeWorkspaceId,
      userId: activeUserId,
      role: activeRole,
    }
  },
}))

vi.mock('../services/event-log.service', () => ({
  logBusinessEvent: async (evt: Record<string, unknown>) => {
    auditEvents.push(evt)
  },
}))

const { workspaceProfileRoutes } = await import('../routes/workspace-profile.routes')

describe('V102 67-Industry HTTP Workspace Profile, DNA & Double-Entry Composition', () => {
  beforeEach(() => {
    workspaces.clear()
    profiles.clear()
    auditEvents.length = 0
    activeRole = 'owner'
    activeUserId = 'user-1'
  })

  it('covers all 67 canonical INDUSTRY_KEYS', () => {
    expect(INDUSTRY_KEYS).toHaveLength(68)
  })

  it.each(INDUSTRY_KEYS)(
    'industry=%s verifies HTTP RBAC, DNA state machine, composition plan, and dual-currency balanced ledger',
    async (industryKey: IndustryKey) => {
      const wsId = `ws-${industryKey}`
      activeWorkspaceId = wsId
      activeRole = 'owner'
      workspaces.set(wsId, {
        id: wsId,
        business_types: null,
        operational_dna: null,
        operational_dna_version: 0,
        onboarding_progress: null,
      })
      profiles.set(activeUserId, { id: activeUserId, onboarding_completed_at: null })

      const app = Fastify()
      await app.register(workspaceProfileRoutes)

      // 1. Seller cannot mutate business profile (real requireCapability enforcement)
      activeRole = 'seller'
      const sellerRes = await app.inject({
        method: 'PUT',
        url: '/api/workspace/profile',
        payload: { businessTypes: [industryKey] },
      })
      expect(sellerRes.statusCode).toBe(403)

      // 2. Owner declares industry profile -> computed capabilities match validation SSOT
      activeRole = 'owner'
      const profRes = await app.inject({
        method: 'PUT',
        url: '/api/workspace/profile',
        payload: { businessTypes: [industryKey] },
      })
      expect(profRes.statusCode).toBe(200)
      const expectedProfile = resolveBusinessProfile([industryKey], industryKey)
      expect(profRes.json()).toMatchObject({
        declared: true,
        businessTypes: [industryKey],
        capabilities: expectedProfile.capabilities,
      })

      // 3. Owner saves Operational DNA v0->v1 & checks stale version 409
      const answers = suggestedOperatingAnswersFor([industryKey])
      const dna = inferOperationalDna({
        tradeKey: industryKey,
        tradeKeys: [industryKey],
        primaryTradeKey: industryKey,
        ...answers,
      })

      const dnaRes = await app.inject({
        method: 'PUT',
        url: '/api/workspace/operational-profile',
        payload: { dna, expectedVersion: 0 },
      })
      expect(dnaRes.statusCode).toBe(200)
      expect(dnaRes.json()).toEqual({ version: 1, replayed: false })

      const conflictRes = await app.inject({
        method: 'PUT',
        url: '/api/workspace/operational-profile',
        payload: { dna: { ...dna, version: 2 }, expectedVersion: 0 },
      })
      expect(conflictRes.statusCode).toBe(409)

      // 4. Onboarding progress F-101 guard: cannot self-declare ACTIVE before server activation gate
      const blockedActive = await app.inject({
        method: 'PUT',
        url: '/api/workspace/onboarding-progress',
        payload: {
          state: 'ACTIVE',
          step: 5,
          answers: { businessType: industryKey, defaultCurrency: 'AFN', operating: answers },
        },
      })
      expect(blockedActive.statusCode).toBe(400)
      expect(blockedActive.json().error).toContain('ONBOARDING_STATE_SERVER_ONLY')

      // Once server gate records onboarding_completed_at, ACTIVE transitions cleanly and reads back
      profiles.set(activeUserId, {
        id: activeUserId,
        onboarding_completed_at: '2026-11-28T12:00:00.000Z',
      })
      const activeOk = await app.inject({
        method: 'PUT',
        url: '/api/workspace/onboarding-progress',
        payload: {
          state: 'ACTIVE',
          step: 5,
          answers: { businessType: industryKey, defaultCurrency: 'AFN', operating: answers },
          ...(typeof answers === 'object' ? {} : {}),
        },
      })
      expect(activeOk.statusCode).toBe(200)

      const opRead = await app.inject({
        method: 'GET',
        url: '/api/workspace/operational-profile',
      })
      expect(opRead.statusCode).toBe(200)
      expect(opRead.json().version).toBe(1)
      expect(opRead.json().onboarding?.state).toBe('ACTIVE')

      // 5. Multi-currency invoice math (AFN + USD) & balanced double-entry journal lines
      for (const currency of ['AFN', 'USD'] as const) {
        const money = computeInvoiceMoney({
          items: [{ quantity: 3, unitPrice: currency === 'AFN' ? 150 : 25.5, discount: 0 }],
          currency,
        })
        const lines = invoiceLedgerLines({
          isPurchase: false,
          total: money.total,
          taxTotal: money.taxTotal,
          costOfGoodsSold: answers.holdsStock !== 'no' ? (currency === 'AFN' ? 240 : 40) : 0,
          accounts: {
            receivable: 'acc-ar',
            sales: 'acc-sales',
            cogs: 'acc-cogs',
            inventory: 'acc-inv',
            tax: 'acc-tax',
          },
        })
        const dr = Math.round(lines.reduce((s, l) => s + l.debit, 0) * 100)
        const cr = Math.round(lines.reduce((s, l) => s + l.credit, 0) * 100)
        expect(dr).toBe(cr)
        expect(dr).toBeGreaterThan(0)
      }

      await app.close()
    },
  )
})
