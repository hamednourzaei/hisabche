import Fastify from 'fastify'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const USER_ID = '11111111-1111-4111-8111-111111111111'
const USER_EMAIL = 'owner@hisabche.test'

let ownedWorkspaces: Array<{ id: string }> = []
let memberCountByWs: Record<string, number> = {}
const signOutMock = vi.fn(async () => ({ error: null }))
const deleteUserMock = vi.fn(async () => ({ error: null }))
const invalidateAuthTokenMock = vi.fn(async () => undefined)
const logSecurityEventMock = vi.fn(async () => undefined)

vi.mock('../db', () => ({
  createAuthClient: () => ({}),
  supabase: {
    auth: {
      admin: {
        getUserById: async (id: string) =>
          id === USER_ID
            ? {
                data: {
                  user: {
                    id: USER_ID,
                    email: USER_EMAIL,
                    created_at: '2026-10-01T00:00:00.000Z',
                    last_sign_in_at: '2026-11-29T08:00:00.000Z',
                  },
                },
                error: null,
              }
            : { data: { user: null }, error: { message: 'Not found' } },
        signOut: signOutMock,
        deleteUser: deleteUserMock,
      },
    },
    from: (table: string) => {
      if (table === 'workspaces') {
        return {
          select: () => ({
            eq: async () => ({ data: ownedWorkspaces, error: null }),
          }),
        }
      }
      if (table === 'workspace_members') {
        return {
          select: () => ({
            eq: async (_col: string, wsId: string) => ({
              count: memberCountByWs[wsId] ?? 1,
              error: null,
            }),
          }),
        }
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
      }
    },
  },
}))

vi.mock('../middleware/auth.middleware', () => ({
  authenticate: async (req: { userId?: string; accessToken?: string }) => {
    req.userId = USER_ID
    req.accessToken = 'jwt-token-sample'
  },
  invalidateAuthToken: invalidateAuthTokenMock,
}))

vi.mock('../services/admin/admin-security.service', () => ({
  AdminSecurityService: {
    logSecurityEvent: logSecurityEventMock,
  },
}))

const { authRoutes } = await import('../routes/auth.routes')

describe('self-service sessions and account deletion routes (W022/W025)', () => {
  beforeEach(() => {
    ownedWorkspaces = []
    memberCountByWs = {}
    signOutMock.mockClear()
    deleteUserMock.mockClear()
    invalidateAuthTokenMock.mockClear()
    logSecurityEventMock.mockClear()
  })

  async function build() {
    const app = Fastify()
    await app.register(authRoutes)
    return app
  }

  it('GET /api/auth/sessions returns session details and blocking workspace count', async () => {
    ownedWorkspaces = [{ id: 'ws-team' }, { id: 'ws-solo' }]
    memberCountByWs = { 'ws-team': 3, 'ws-solo': 1 }
    const app = await build()
    const res = await app.inject({ method: 'GET', url: '/api/auth/sessions' })
    expect(res.statusCode).toBe(200)
    expect(res.json().session).toMatchObject({
      userId: USER_ID,
      email: USER_EMAIL,
      blockingWorkspaceCount: 1,
    })
  })

  it('POST /api/auth/sessions/revoke-all globally signs out and invalidates token cache', async () => {
    const app = await build()
    const res = await app.inject({ method: 'POST', url: '/api/auth/sessions/revoke-all' })
    expect(res.statusCode).toBe(200)
    expect(res.json().success).toBe(true)
    expect(signOutMock).toHaveBeenCalledWith('jwt-token-sample', 'global')
    expect(invalidateAuthTokenMock).toHaveBeenCalledWith('jwt-token-sample')
  })

  it('DELETE /api/auth/account rejects mismatched email and multi-member owned workspaces', async () => {
    ownedWorkspaces = [{ id: 'ws-team' }]
    memberCountByWs = { 'ws-team': 2 }
    const app = await build()

    const mismatch = await app.inject({
      method: 'DELETE',
      url: '/api/auth/account',
      payload: { confirmEmail: 'wrong@hisabche.test' },
    })
    expect(mismatch.statusCode).toBe(400)
    expect(mismatch.json().code).toBe('CONFIRMATION_MISMATCH')
    expect(deleteUserMock).not.toHaveBeenCalled()

    const blocked = await app.inject({
      method: 'DELETE',
      url: '/api/auth/account',
      payload: { confirmEmail: USER_EMAIL },
    })
    expect(blocked.statusCode).toBe(409)
    expect(blocked.json().code).toBe('WORKSPACE_HAS_OTHER_MEMBERS')
    expect(deleteUserMock).not.toHaveBeenCalled()
  })

  it('DELETE /api/auth/account deletes solo owner account after confirmation', async () => {
    ownedWorkspaces = [{ id: 'ws-solo' }]
    memberCountByWs = { 'ws-solo': 1 }
    const app = await build()

    const res = await app.inject({
      method: 'DELETE',
      url: '/api/auth/account',
      payload: { confirmEmail: USER_EMAIL },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().deleted).toBe(true)
    expect(deleteUserMock).toHaveBeenCalledWith(USER_ID)
    expect(invalidateAuthTokenMock).toHaveBeenCalledWith('jwt-token-sample')
  })
})
