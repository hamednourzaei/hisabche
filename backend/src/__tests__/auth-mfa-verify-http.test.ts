import Fastify from 'fastify'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const verifyMock = vi.fn()

vi.mock('../db', () => ({
  createAuthClient: () => ({}),
  supabase: {
    from: () => ({}),
    auth: {
      admin: {
        getUserById: async () => ({ data: { user: null }, error: null }),
        signOut: async () => ({ error: null }),
      },
    },
  },
}))

vi.mock('../middleware/auth.middleware', () => ({
  authenticate: async (request: {
    userId?: string
    accessToken?: string
    headers?: Record<string, string>
  }) => {
    request.userId = '22222222-2222-4222-8222-222222222222'
    request.accessToken = 'user-token'
  },
  invalidateAuthToken: vi.fn(),
}))

vi.mock('../middleware/workspace.middleware', () => ({
  requireWorkspaceContext: async (request: { tenancy?: unknown }) => {
    request.tenancy = {
      workspaceId: '11111111-1111-4111-8111-111111111111',
      userId: '22222222-2222-4222-8222-222222222222',
      role: 'owner',
    }
  },
}))

vi.mock('../services/authorization/workspace-2fa.service', () => ({
  workspace2faService: {
    verify: (...args: unknown[]) => verifyMock(...args),
  },
}))

vi.mock('../middleware/cache.middleware', () => ({
  cacheMiddleware: () => async () => undefined,
  clearCache: async () => undefined,
}))

vi.mock('../services/admin/admin-security.service', () => ({
  AdminSecurityService: class {},
}))

const { authRoutes } = await import('../routes/auth.routes')

describe('POST /api/auth/mfa/verify HTTP TOTP validation', () => {
  beforeEach(() => {
    verifyMock.mockReset()
  })

  it('accepts a valid 6-digit numeric TOTP code and returns AAL2 session', async () => {
    verifyMock.mockResolvedValue({
      ok: true,
      session: {
        access_token: 'aal2-access',
        refresh_token: 'aal2-refresh',
        expires_at: 9999999999,
      },
      recoveryCodes: ['AAAAA-BBBBB'],
    })

    const app = Fastify()
    await app.register(authRoutes)

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/mfa/verify',
      headers: { authorization: 'Bearer user-token' },
      payload: { factorId: 'factor-1', code: '123456' },
    })

    expect(res.statusCode).toBe(200)
    expect(verifyMock).toHaveBeenCalledWith(
      expect.objectContaining({ workspaceId: '11111111-1111-4111-8111-111111111111' }),
      'user-token',
      'factor-1',
      '123456',
    )
    expect(res.json()).toMatchObject({
      recoveryCodes: ['AAAAA-BBBBB'],
    })
  })

  it('rejects non-digit or wrong-length codes with 400 (prevents literal d{6} regression)', async () => {
    const app = Fastify()
    await app.register(authRoutes)

    for (const badCode of ['dddddd', '12345', '1234567', '12ab56', '']) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/mfa/verify',
        headers: { authorization: 'Bearer user-token' },
        payload: { factorId: 'factor-1', code: badCode },
      })
      expect(res.statusCode).toBe(400)
    }

    expect(verifyMock).not.toHaveBeenCalled()
  })
})
