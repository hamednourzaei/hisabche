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

// This suite asserts the link and the public DTO. AuditService writes through the
// real client; in a unit run that is a DNS lookup to a documentation host, so its
// latency — not its result — was the only thing it contributed here.
vi.mock('../services/audit.service', () => ({
  AuditService: class {
    async log(): Promise<void> {
      return undefined
    }
  },
}))

describe('Public Experience HTTP routes', () => {
  const buildApp = async (overrides?: {
    getPublicShowcaseBySlug?: PublicExperienceService['getPublicShowcaseBySlug']
    holdPublicSlot?: PublicExperienceService['holdPublicSlot']
    bookPublicSlot?: PublicExperienceService['bookPublicSlot']
    resolvePublicLinkToken?: PublicExperienceService['resolvePublicLinkToken']
    deletePublicLink?: PublicExperienceService['deletePublicLink']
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
          linkWarning: null,
          linkStatus: 'none' as const,
        })),
      resolvePublicLinkToken:
        overrides?.resolvePublicLinkToken ??
        vi.fn(async () => ({ valid: true, targetType: 'showcase' as const, targetId: 'id-1' })),
      holdPublicSlot:
        overrides?.holdPublicSlot ??
        vi.fn(async (_slug, input) => ({
          appointmentId: '77777777-7777-4777-8777-777777777777',
          status: 'held',
          startTime: input.startTime,
          endTime: '2026-12-10T10:30:00.000Z',
          holdExpiresAt: '2026-12-10T10:05:00.000Z',
          holdToken: 'hold-tok-default',
        })),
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
      deletePublicLink:
        overrides?.deletePublicLink ??
        vi.fn(async (_workspaceId: string, _actorId: string, id: string) => ({
          deleted: true,
          id,
        })),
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

  it('reads real product columns (quantity, min_stock_level) and workspace base_currency end-to-end', async () => {
    const { PublicExperienceService } =
      await import('../services/public-experience/public-experience.service')
    const REAL_PRODUCT_COLS = new Set([
      'id',
      'workspace_id',
      'name',
      'category',
      'sell_price',
      'quantity',
      'min_stock_level',
      'unit',
      'image_url',
      'is_active',
    ])

    const dbState = {
      workspaces: [{ id: '11111111-1111-4111-8111-111111111111', base_currency: 'IRT' }],
      showcases: [
        {
          id: '55555555-5555-4555-8555-555555555555',
          workspace_id: '11111111-1111-4111-8111-111111111111',
          name: 'حسابچه گالری',
          slug: 'gallery',
          status: 'active',
          layout: 'grid',
          show_price: true,
          stock_display: 'count',
          contact_cta: {},
        },
      ],
      showcase_items: [
        {
          id: '22222222-2222-4222-8222-222222222222',
          workspace_id: '11111111-1111-4111-8111-111111111111',
          showcase_id: '55555555-5555-4555-8555-555555555555',
          product_id: '33333333-3333-4333-8333-333333333333',
          sort_order: 0,
          category_override: null,
          custom_title: null,
          custom_images: [],
          price_override: null,
        },
      ],
      products: [
        {
          id: '33333333-3333-4333-8333-333333333333',
          workspace_id: '11111111-1111-4111-8111-111111111111',
          name: 'لپ‌تاپ',
          category: 'الکترونیک',
          sell_price: 45_000_000,
          quantity: 5,
          min_stock_level: 2,
          unit: 'عدد',
          image_url: null,
          is_active: true,
        },
      ],
      booking_pages: [
        {
          id: 'bp-1',
          workspace_id: '11111111-1111-4111-8111-111111111111',
          slug: 'clinic',
          name: 'کلینیک',
          status: 'active',
          confirmation_mode: 'manual',
          lead_time_min: 30,
          horizon_days: 14,
          require_phone_otp: false,
          collect_fields: [],
          cancel_policy: null,
        },
      ],
      booking_page_services: [
        {
          id: '44444444-4444-4444-8444-444444444444',
          workspace_id: '11111111-1111-4111-8111-111111111111',
          booking_page_id: 'bp-1',
          service_product_id: '33333333-3333-4333-8333-333333333333',
          duration_min: 30,
          buffer_before_min: 0,
          buffer_after_min: 0,
          price_display: true,
          allowed_staff_ids: [],
          sort_order: 0,
        },
      ],
      public_links: [] as Array<Record<string, unknown>>,
    }

    const makeBuilder = (table: keyof typeof dbState) => {
      const filters: Array<[string, unknown, 'eq' | 'in']> = []
      let selectCols = ''
      let pendingInsert: Record<string, unknown> | null = null
      let pendingUpdate: Record<string, unknown> | null = null
      let pendingDelete = false

      const run = () => {
        if (pendingInsert) {
          const row = { id: 'lnk-1', view_count: 0, ...pendingInsert }
          dbState[table].push(row as never)
          return { data: row, error: null, count: 1 }
        }
        let rows = [...(dbState[table] as Array<Record<string, unknown>>)]
        for (const [col, val, op] of filters) {
          rows =
            op === 'eq'
              ? rows.filter((r) => r[col] === val)
              : rows.filter((r) => (val as unknown[]).includes(r[col]))
        }
        if (pendingDelete) {
          const arr = dbState[table] as Array<Record<string, unknown>>
          for (let index = arr.length - 1; index >= 0; index--) {
            if (rows.includes(arr[index]!)) arr.splice(index, 1)
          }
          return { data: rows, error: null, count: rows.length }
        }
        if (pendingUpdate) {
          for (const r of rows) Object.assign(r, pendingUpdate)
          return { data: rows, error: null, count: rows.length }
        }
        if (table === 'products' && selectCols) {
          for (const col of selectCols
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)) {
            if (!REAL_PRODUCT_COLS.has(col)) {
              return {
                data: null,
                error: { message: `column products.${col} does not exist` },
                count: null,
              }
            }
          }
        }
        return { data: rows, error: null, count: rows.length }
      }

      const builder: Record<string, unknown> = {
        select: (cols: string) => {
          selectCols = cols
          return builder
        },
        insert: (row: Record<string, unknown>) => {
          pendingInsert = row
          return builder
        },
        update: (patch: Record<string, unknown>) => {
          pendingUpdate = patch
          return builder
        },
        delete: () => {
          pendingDelete = true
          return builder
        },
        eq: (col: string, val: unknown) => {
          filters.push([col, val, 'eq'])
          return builder
        },
        in: (col: string, vals: unknown[]) => {
          filters.push([col, vals, 'in'])
          return builder
        },
        order: () => builder,
        range: () => builder,
        maybeSingle: async () => {
          const res = run()
          if (res.error) return { data: null, error: res.error }
          const arr = Array.isArray(res.data) ? res.data : [res.data]
          return { data: arr[0] ?? null, error: null }
        },
        single: async () => {
          const res = run()
          if (res.error) return { data: null, error: res.error }
          const arr = Array.isArray(res.data) ? res.data : [res.data]
          return { data: arr[0] ?? null, error: null }
        },
        then: (resolve: (v: unknown) => void) => resolve(run()),
      }
      return builder
    }

    const fakeDb = {
      from: (t: keyof typeof dbState) => makeBuilder(t),
      // The real function lives in docs/plan-limits-atomicity-01-migration.sql; here it
      // only has to write the row the route then hands back.
      rpc: async (name: string, args: Record<string, unknown>) => {
        if (name !== 'create_public_link_within_limit') {
          return { data: null, error: { code: 'PGRST202', message: `RPC ${name} not found` } }
        }
        const row: Record<string, unknown> = {
          id: 'lnk-1',
          workspace_id: args.p_workspace_id,
          target_type: args.p_target_type,
          target_id: args.p_target_id,
          token_hash: args.p_token_hash,
          expires_at: args.p_expires_at ?? null,
          revoked_at: null,
          created_by: args.p_actor_id,
          channel: args.p_channel ?? 'link',
          branch_id: args.p_branch_id ?? null,
          view_count: 0,
          last_viewed_at: null,
          created_at: new Date().toISOString(),
        }
        dbState.public_links.push(row)
        return { data: row, error: null }
      },
    }
    const realService = new PublicExperienceService(fakeDb as never)
    const app = Fastify()
    await app.register(
      buildPublicExperienceRoutes(realService, {} as unknown as AppointmentService),
    )

    const linkRes = await app.inject({
      method: 'POST',
      url: '/api/public-links',
      payload: {
        targetType: 'showcase',
        targetId: '55555555-5555-4555-8555-555555555555',
        channel: 'qr',
      },
    })
    expect(linkRes.statusCode).toBe(201)
    const createdUrl = new URL(linkRes.json().data.shareUrl, 'https://hisabche.com')
    const token = createdUrl.searchParams.get('l')
    expect(token).toBeTruthy()

    const showcaseRes = await app.inject({
      method: 'GET',
      url: `/api/public/showcase/gallery?page=1&limit=24&l=${encodeURIComponent(token!)}`,
    })
    expect(showcaseRes.statusCode).toBe(200)
    const scBody = showcaseRes.json()
    expect(scBody.name).toBe('حسابچه گالری')
    expect(scBody.items).toHaveLength(1)
    expect(scBody.items[0].priceMinor).toBe(45_000_000)
    expect(scBody.items[0].currency).toBe('IRT')
    expect(scBody.items[0].stockStatus).toBe('in_stock')
    expect(scBody.items[0].stockCount).toBe(5)

    const bpRes = await app.inject({
      method: 'GET',
      url: '/api/public/booking-page/clinic',
    })
    expect(bpRes.statusCode).toBe(200)
    expect(bpRes.json().services[0].currency).toBe('IRT')

    // Deleting is scoped to the workspace the caller was verified into: another
    // workspace presenting the same id is a different row, and the row survives.
    const linkId = String(dbState.public_links[0]?.id)
    expect(linkId).toBe('lnk-1')
    await expect(
      realService.deletePublicLink('99999999-9999-4999-8999-999999999999', 'actor-x', linkId),
    ).rejects.toMatchObject({ statusCode: 404, code: 'PUBLIC_LINK_NOT_FOUND' })
    expect(dbState.public_links).toHaveLength(1)

    await expect(
      realService.deletePublicLink('11111111-1111-4111-8111-111111111111', 'actor-y', linkId),
    ).resolves.toEqual({ deleted: true, id: linkId })
    expect(dbState.public_links).toHaveLength(0)
  })

  it('POST /hold delegates to holdPublicSlot (held status, no fake customer) and rejects scoped link mismatches', async () => {
    const holdSpy = vi.fn(async () => ({
      appointmentId: '77777777-7777-4777-8777-777777777777',
      status: 'held',
      startTime: '2026-12-10T10:00:00.000Z',
      endTime: '2026-12-10T10:30:00.000Z',
      holdExpiresAt: '2026-12-10T10:05:00.000Z',
      holdToken: 'hold-tok-1',
    }))
    const bookSpy = vi.fn()
    const { PublicExperienceError } =
      await import('../services/public-experience/public-experience.service')
    const getShowcaseSpy = vi.fn(async (_slug: string, _p = 1, _l = 24, token?: string) => {
      if (token === 'wrong-target-token') {
        throw new PublicExperienceError(403, 'PUBLIC_LINK_SCOPE_MISMATCH', 'Link does not match')
      }
      return {
        slug: 'showcase-1',
        name: 'S1',
        layout: 'grid',
        showPrice: true,
        stockDisplay: 'status',
        contactCta: {},
        items: [],
        total: 0,
        page: 1,
        limit: 24,
        linkWarning: false,
        linkStatus: 'valid' as const,
      }
    })

    const app = await buildApp({
      holdPublicSlot: holdSpy,
      bookPublicSlot: bookSpy,
      getPublicShowcaseBySlug: getShowcaseSpy,
    })

    const holdRes = await app.inject({
      method: 'POST',
      url: '/api/public/booking-page/salon-1/hold',
      payload: {
        serviceProductId: '44444444-4444-4444-8444-444444444444',
        startTime: '2026-12-10T10:00:00.000Z',
        idempotencyKey: 'hold-key-1234',
      },
    })
    expect(holdRes.statusCode).toBe(201)
    expect(holdRes.json().status).toBe('held')
    expect(holdSpy).toHaveBeenCalledTimes(1)
    expect(bookSpy).not.toHaveBeenCalled()

    const mismatchRes = await app.inject({
      method: 'GET',
      url: '/api/public/showcase/showcase-1?l=wrong-target-token',
    })
    expect(mismatchRes.statusCode).toBe(403)
    expect(mismatchRes.json().code).toBe('PUBLIC_LINK_SCOPE_MISMATCH')
  })

  it('derives deterministic idempotent booking tokens and fails closed when requirePhoneOtp is enabled without SMS provider', async () => {
    const { deriveIdempotentPublicToken, hashPublicToken } =
      await import('../services/crm/appointment.service')
    const t1 = deriveIdempotentPublicToken('ws-1', 'idem-abc-123', 'booking')
    const t2 = deriveIdempotentPublicToken('ws-1', 'idem-abc-123', 'booking')
    const tOtherWs = deriveIdempotentPublicToken('ws-2', 'idem-abc-123', 'booking')
    expect(t1.rawToken).toBe(t2.rawToken)
    expect(hashPublicToken(t1.rawToken)).toBe(t1.tokenHash)
    expect(t1.rawToken).not.toBe(tOtherWs.rawToken)

    const { PublicExperienceService } =
      await import('../services/public-experience/public-experience.service')
    const fakeDb = {
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: 'page-otp',
                  workspace_id: 'ws-1',
                  slug: 'otp-salon',
                  status: 'active',
                  require_phone_otp: true,
                  confirmation_mode: 'manual',
                },
                error: null,
              }),
            }),
          }),
        }),
      }),
    }
    const svc = new PublicExperienceService(fakeDb as never)
    await expect(
      svc.bookPublicSlot('otp-salon', {
        serviceProductId: '44444444-4444-4444-8444-444444444444',
        startTime: '2026-12-10T10:00:00.000Z',
        customerName: 'Ali',
        customerPhone: '09120000001',
        otpCode: '123456',
        idempotencyKey: 'otp-idem-key-1',
      }),
    ).rejects.toMatchObject({ statusCode: 503, code: 'PHONE_OTP_PROVIDER_UNCONFIGURED' })
  })

  it('DELETE /api/public-links/:id needs publiclink.create: a seller is refused and nothing is deleted', async () => {
    const del = vi.fn(async (_ws: string, _actor: string, id: string) => ({ deleted: true, id }))
    const app = await buildApp({ deletePublicLink: del })

    const res = await app.inject({
      method: 'DELETE',
      url: '/api/public-links/88888888-8888-4888-8888-888888888888',
      headers: { 'x-test-role': 'seller' },
    })

    expect(res.statusCode).toBe(403)
    expect(res.json()).toMatchObject({
      code: 'CAPABILITY_REQUIRED',
      capability: 'publiclink.create',
      role: 'seller',
      requiredRole: 'manager',
    })
    expect(del).not.toHaveBeenCalled()
  })

  it('a manager deletes with the verified workspace and user, never a workspace from the request', async () => {
    const del = vi.fn(async (_ws: string, _actor: string, id: string) => ({ deleted: true, id }))
    const app = await buildApp({ deletePublicLink: del })
    const id = '88888888-8888-4888-8888-888888888888'

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/public-links/${id}`,
      headers: { 'x-test-role': 'manager', 'x-test-user': 'user-9' },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ data: { deleted: true, id } })
    expect(del).toHaveBeenCalledWith('11111111-1111-4111-8111-111111111111', 'user-9', id)
  })

  it('a delete with a non-uuid link id is refused at the boundary, before any work', async () => {
    const del = vi.fn(async (_ws: string, _actor: string, id: string) => ({ deleted: true, id }))
    const app = await buildApp({ deletePublicLink: del })

    const res = await app.inject({
      method: 'DELETE',
      url: '/api/public-links/not-a-uuid',
      headers: { 'x-test-role': 'manager' },
    })

    expect(res.statusCode).toBe(400)
    expect(del).not.toHaveBeenCalled()
  })
})
