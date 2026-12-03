import Fastify from 'fastify'
import { describe, expect, it, vi } from 'vitest'
import { buildPublicExperienceRoutes } from '../routes/public-experience.routes'
import type { PublicExperienceService } from '../services/public-experience/public-experience.service'
import type { AppointmentService } from '../services/crm/appointment.service'

vi.mock('../middleware/auth.middleware', () => ({
  authenticate: async (req: { headers: Record<string, string>; userId?: string }) => {
    req.userId = req.headers['x-test-user'] ?? 'user-1'
  },
}))

vi.mock('../middleware/workspace.middleware', () => ({
  requireWorkspaceContext: async (req: {
    headers: Record<string, string>
    tenancy?: { workspaceId: string; role: string; userId: string }
  }) => {
    req.tenancy = {
      workspaceId: '11111111-1111-4111-8111-111111111111',
      role: req.headers['x-test-role'] ?? 'owner',
      userId: req.headers['x-test-user'] ?? 'user-1',
    }
  },
}))

describe('Public Experience HTTP routes', () => {
  const buildApp = async (overrides?: {
    getPublicShowcaseBySlug?: PublicExperienceService['getPublicShowcaseBySlug']
    bookPublicSlot?: PublicExperienceService['bookPublicSlot']
    resolvePublicLinkToken?: PublicExperienceService['resolvePublicLinkToken']
  }) => {
    const app = Fastify()
    const mockService = {
      getPublicShowcaseBySlug:
        overrides?.getPublicShowcaseBySlug ??
        vi.fn(async () => ({
          slug: 'spring',
          name: 'Spring Catalog',
          layout: 'grid',
          showPrice: true,
          stockDisplay: 'status',
          contactCta: { whatsapp: '09120000000' },
          items: [
            {
              itemId: '22222222-2222-4222-8222-222222222222',
              title: 'Gold Ring',
              category: 'Jewellery',
              images: [],
              priceMinor: 25_000_000,
              currency: 'IRT',
              stockStatus: 'in_stock' as const,
              stockCount: null,
              unit: 'piece',
            },
          ],
          total: 1,
          page: 1,
          limit: 24,
        })),
      resolvePublicLinkToken:
        overrides?.resolvePublicLinkToken ??
        vi.fn(async () => ({ valid: true, targetType: 'showcase' as const, targetId: 'id-1' })),
      bookPublicSlot:
        overrides?.bookPublicSlot ??
        vi.fn(async (_slug, input) => ({
          appointmentId: '33333333-3333-4333-8333-333333333333',
          status: input.customerName === 'Auto' ? 'confirmed' : 'pending',
          confirmationMode:
            input.customerName === 'Auto' ? ('automatic' as const) : ('manual' as const),
          startTime: input.startTime,
          endTime: '2026-12-10T10:30:00.000Z',
          bookingToken: 'tok-1234567890',
        })),
      listShowcases: vi.fn(async () => []),
      createShowcase: vi.fn(async () => ({ id: 'sc-1' })),
    } as unknown as PublicExperienceService

    const mockAppts = {
      listPendingBookings: vi.fn(async () => []),
      decidePublicBooking: vi.fn(async () => ({ id: 'bk-1', status: 'confirmed' })),
    } as unknown as AppointmentService

    await app.register(buildPublicExperienceRoutes(mockService, mockAppts))
    return app
  }

  it('returns whitelisted showcase DTO without leaking buy_price, cost, margin, or workspace_id', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/public/showcase/spring' })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.items[0].title).toBe('Gold Ring')
    const raw = JSON.stringify(body)
    expect(raw).not.toContain('buy_price')
    expect(raw).not.toContain('cost')
    expect(raw).not.toContain('margin')
    expect(raw).not.toContain('workspace_id')
  })

  it('creates pending vs confirmed public bookings per mode', async () => {
    const app = await buildApp()
    const manual = await app.inject({
      method: 'POST',
      url: '/api/public/booking-page/salon-1/book',
      payload: {
        serviceProductId: '44444444-4444-4444-8444-444444444444',
        startTime: '2026-12-10T10:00:00.000Z',
        customerName: 'Ali',
        customerPhone: '09120000001',
        idempotencyKey: 'idem-manual-1',
      },
    })
    expect(manual.statusCode).toBe(201)
    expect(manual.json().status).toBe('pending')

    const auto = await app.inject({
      method: 'POST',
      url: '/api/public/booking-page/salon-1/book',
      payload: {
        serviceProductId: '44444444-4444-4444-8444-444444444444',
        startTime: '2026-12-10T10:00:00.000Z',
        customerName: 'Auto',
        customerPhone: '09120000002',
        idempotencyKey: 'idem-auto-1',
      },
    })
    expect(auto.statusCode).toBe(201)
    expect(auto.json().status).toBe('confirmed')
  })

  it('enforces capability matrix (viewer denied showcase.manage and booking.approve)', async () => {
    const app = await buildApp()
    const deniedShowcase = await app.inject({
      method: 'POST',
      url: '/api/showcases',
      headers: { 'x-test-role': 'viewer' },
      payload: { name: 'Test', slug: 'test-slug' },
    })
    expect(deniedShowcase.statusCode).toBe(403)

    const deniedApprove = await app.inject({
      method: 'POST',
      url: '/api/bookings/55555555-5555-4555-8555-555555555555/approve',
      headers: { 'x-test-role': 'seller' },
      payload: {},
    })
    expect(deniedApprove.statusCode).toBe(403)
  })

  it('prevents double-booking on concurrent POST requests (1 succeeds 201, 1 gets 409 SLOT_CONFLICT)', async () => {
    let taken = false
    const app = await buildApp({
      bookPublicSlot: vi.fn(async (_slug, input) => {
        if (taken) {
          const { PublicExperienceError } =
            await import('../services/public-experience/public-experience.service')
          throw new PublicExperienceError(409, 'SLOT_CONFLICT', 'Slot just booked', {
            alternatives: [],
          })
        }
        taken = true
        return {
          appointmentId: '66666666-6666-4666-8666-666666666666',
          status: 'confirmed',
          confirmationMode: 'automatic' as const,
          startTime: input.startTime,
          endTime: '2026-12-10T10:30:00.000Z',
          bookingToken: 'tok-race-1',
        }
      }),
    })

    const req = (key: string) =>
      app.inject({
        method: 'POST',
        url: '/api/public/booking-page/salon-1/book',
        payload: {
          serviceProductId: '44444444-4444-4444-8444-444444444444',
          startTime: '2026-12-10T10:00:00.000Z',
          customerName: 'Racer',
          customerPhone: '09120000009',
          idempotencyKey: key,
        },
      })

    const [r1, r2] = await Promise.all([req('race-key-1'), req('race-key-2')])
    const statuses = [r1.statusCode, r2.statusCode].sort()
    expect(statuses).toEqual([201, 409])
  })
})
