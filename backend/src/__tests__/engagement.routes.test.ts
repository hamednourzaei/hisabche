// ============================================
// backend/src/__tests__/engagement.routes.test.ts
//
// HTTP integration tests (Fastify app.inject) for Core C10:
// 10 Customer Engagement Micro-Engines & Public Portal (/api/public/p/:slug/*)
// ============================================

import Fastify from 'fastify'
import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_ENGAGEMENT_SETTINGS } from '@hisabche/validation'

vi.mock('../middleware/auth.middleware', () => ({
  authenticate: async (request: { user?: { id: string } }) => {
    request.user = { id: 'user-owner-1' }
  },
}))

let mockedRole: 'owner' | 'seller' = 'owner'

vi.mock('../middleware/workspace.middleware', () => ({
  requireWorkspaceContext: async (request: {
    tenancy?: { workspaceId: string; userId: string; role: string }
  }) => {
    request.tenancy = {
      workspaceId: '11111111-1111-4111-8111-111111111111',
      userId: 'user-owner-1',
      role: mockedRole,
    }
  },
}))

vi.mock('../middleware/authorize.middleware', () => ({
  requireCapability: () => async () => {},
}))

import { buildEngagementRoutes } from '../routes/engagement.routes'
import { EngagementError, type EngagementService } from '../services/engagement/engagement.service'

describe('engagement routes (Fastify app.inject)', () => {
  it('enforces OWNER-only on engagement toggles and returns default-OFF settings', async () => {
    const fakeService = {
      getSettings: vi.fn(async () => ({
        workspaceId: '11111111-1111-4111-8111-111111111111',
        slug: 'ali-auto',
        settings: DEFAULT_ENGAGEMENT_SETTINGS,
        livePulseState: { color: 'OFFLINE', waitMinutes: null, remainingCount: null },
      })),
      updateSettings: vi.fn(async (_t, slug, settings) => ({
        workspaceId: '11111111-1111-4111-8111-111111111111',
        slug,
        settings,
        livePulseState: { color: 'QUIET', waitMinutes: 5, remainingCount: null },
      })),
      getPublicPortalHome: vi.fn(async () => ({
        slug: 'ali-auto',
        livePulse: {
          enabled: false,
          color: 'OFFLINE',
          waitMinutes: null,
          remainingCount: null,
          note: null,
        },
        features: {
          instantInquiry: false,
          decisionGuide: false,
          groupBuying: false,
          notifyMe: false,
        },
      })),
      getPublicApproval: vi.fn(async () => {
        throw new EngagementError(403, 'ENGAGEMENT_FEATURE_DISABLED')
      }),
    } as unknown as EngagementService

    const app = Fastify()
    await app.register(buildEngagementRoutes(fakeService))

    const getRes = await app.inject({ method: 'GET', url: '/api/settings/engagement' })
    expect(getRes.statusCode).toBe(200)
    expect(getRes.json().settings.instantInquiry.enabled).toBe(false)
    expect(getRes.json().settings.visualApproval.defaultExpiryHours).toBe(24)
    expect(getRes.json().settings.decisionGuide.maxResults).toBe(3)

    mockedRole = 'seller'
    const cashierPut = await app.inject({
      method: 'PUT',
      url: '/api/settings/engagement',
      payload: { slug: 'ali-auto', settings: {} },
    })
    expect(cashierPut.statusCode).toBe(403)
    expect(cashierPut.json().error).toBe('OWNER_ONLY_ENGAGEMENT_TOGGLES')

    mockedRole = 'owner'
    const ownerPut = await app.inject({
      method: 'PUT',
      url: '/api/settings/engagement',
      payload: { slug: 'ali-auto', settings: { instantInquiry: { enabled: true } } },
    })
    expect(ownerPut.statusCode).toBe(200)

    const publicHome = await app.inject({ method: 'GET', url: '/api/public/p/ali-auto' })
    expect(publicHome.statusCode).toBe(200)
    expect(publicHome.json().features.instantInquiry).toBe(false)

    const disabledApproval = await app.inject({
      method: 'GET',
      url: '/api/public/p/ali-auto/approve/tok-12345678',
    })
    expect(disabledApproval.statusCode).toBe(403)
  })
})
