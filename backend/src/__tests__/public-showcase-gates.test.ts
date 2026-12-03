import { createHash } from 'node:crypto'
import Fastify from 'fastify'
import { describe, expect, it, vi } from 'vitest'
import { buildPublicExperienceRoutes } from '../routes/public-experience.routes'
import { PublicExperienceService } from '../services/public-experience/public-experience.service'

const hashPublicToken = (raw: string) => createHash('sha256').update(raw).digest('hex')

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
      workspaceId: req.headers['x-test-workspace'] ?? '11111111-1111-4111-8111-111111111111',
      role: req.headers['x-test-role'] ?? 'owner',
      userId: req.headers['x-test-user'] ?? 'user-1',
    }
  },
}))

type Row = Record<string, unknown>

function createFakeDb(seed: {
  showcases: Row[]
  showcase_items: Row[]
  products: Row[]
  booking_pages: Row[]
  booking_page_services: Row[]
  public_links: Row[]
  workspaces: Row[]
}) {
  const tables: Record<string, Row[]> = {
    showcases: seed.showcases,
    showcase_items: seed.showcase_items,
    products: seed.products,
    booking_pages: seed.booking_pages,
    booking_page_services: seed.booking_page_services,
    public_links: seed.public_links,
    workspaces: seed.workspaces,
  }

  return {
    from(table: string) {
      const filters: Array<(row: Row) => boolean> = []
      let updatePatch: Row | null = null

      const apply = () => (tables[table] ?? []).filter((r) => filters.every((f) => f(r)))

      const builder: Record<string, unknown> = {
        select() {
          return builder
        },
        update(patch: Row) {
          updatePatch = patch
          return builder
        },
        eq(col: string, val: unknown) {
          filters.push((r) => r[col] === val)
          return builder
        },
        in(col: string, vals: unknown[]) {
          filters.push((r) => vals.includes(r[col]))
          return builder
        },
        order() {
          return builder
        },
        range(fromIdx: number, toIdx: number) {
          const rows = apply()
          return Promise.resolve({
            data: rows.slice(fromIdx, toIdx + 1),
            count: rows.length,
            error: null,
          })
        },
        async maybeSingle() {
          const rows = apply()
          return { data: rows[0] ?? null, error: null }
        },
        then(resolve: (val: unknown) => void) {
          const rows = apply()
          if (updatePatch) {
            for (const row of rows) Object.assign(row, updatePatch)
          }
          resolve({ data: rows, count: rows.length, error: null })
        },
      }
      return builder
    },
  }
}

describe('Phase 0 — Public Showcase & Booking Visibility Gates', () => {
  const VALID_TOKEN = 'valid-token-12345678'
  const EXPIRED_TOKEN = 'expired-token-12345678'
  const REVOKED_TOKEN = 'revoked-token-12345678'
  const UNKNOWN_TOKEN = 'unknown-token-12345678'

  const buildHarness = () => {
    const db = createFakeDb({
      workspaces: [
        { id: 'ws-1', base_currency: 'AFN' },
        { id: 'ws-2', base_currency: 'AFN' },
      ],
      showcases: [
        {
          id: 'sc-public',
          workspace_id: 'ws-1',
          name: 'Bahar Public Showcase',
          slug: 'baharslug',
          status: 'active',
          visibility_mode: 'public',
          layout: 'grid',
          show_price: true,
          stock_display: 'status',
          contact_cta: {},
        },
        {
          id: 'sc-link-only',
          workspace_id: 'ws-1',
          name: 'Private Link Showcase',
          slug: 'privateslug',
          status: 'active',
          visibility_mode: 'link_only',
          layout: 'grid',
          show_price: true,
          stock_display: 'status',
          contact_cta: {},
        },
        {
          id: 'sc-inactive',
          workspace_id: 'ws-1',
          name: 'Draft Showcase',
          slug: 'draftslug',
          status: 'draft',
          visibility_mode: 'public',
          layout: 'grid',
          show_price: true,
          stock_display: 'status',
          contact_cta: {},
        },
        {
          id: 'sc-other-tenant',
          workspace_id: 'ws-2',
          name: 'Other Tenant Draft',
          slug: 'other-tenant-draft',
          status: 'archived',
          visibility_mode: 'link_only',
          layout: 'grid',
          show_price: true,
          stock_display: 'status',
          contact_cta: {},
        },
      ],
      showcase_items: [
        {
          id: '22222222-2222-4222-8222-222222222221',
          showcase_id: 'sc-public',
          workspace_id: 'ws-1',
          product_id: 'prod-1',
          sort_order: 1,
          category_override: null,
          custom_title: null,
          custom_images: [],
          price_override: null,
        },
        {
          id: '22222222-2222-4222-8222-222222222222',
          showcase_id: 'sc-link-only',
          workspace_id: 'ws-1',
          product_id: 'prod-1',
          sort_order: 1,
          category_override: null,
          custom_title: null,
          custom_images: [],
          price_override: null,
        },
      ],
      products: [
        {
          id: 'prod-1',
          workspace_id: 'ws-1',
          name: 'Saffron 1g',
          category: 'Spices',
          sell_price: 500,
          quantity: 12,
          min_stock_level: 2,
          unit: 'pack',
          image_url: null,
          is_active: true,
        },
      ],
      booking_pages: [
        {
          id: 'bp-public',
          workspace_id: 'ws-1',
          name: 'Public Booking',
          slug: 'book-public',
          status: 'active',
          visibility_mode: 'public',
          confirmation_mode: 'manual',
          lead_time_min: 60,
          horizon_days: 14,
          require_phone_otp: false,
          collect_fields: { name: true, phone: true, notes: false },
          cancel_policy: null,
          timezone: 'Asia/Tehran',
        },
        {
          id: 'bp-link-only',
          workspace_id: 'ws-1',
          name: 'Link Only Booking',
          slug: 'book-private',
          status: 'active',
          visibility_mode: 'link_only',
          confirmation_mode: 'manual',
          lead_time_min: 60,
          horizon_days: 14,
          require_phone_otp: false,
          collect_fields: { name: true, phone: true, notes: false },
          cancel_policy: null,
          timezone: 'Asia/Tehran',
        },
      ],
      booking_page_services: [],
      public_links: [
        {
          id: 'lnk-valid',
          target_type: 'showcase',
          target_id: 'sc-public',
          token_hash: hashPublicToken(VALID_TOKEN),
          expires_at: new Date(Date.now() + 86_400_000).toISOString(),
          revoked_at: null,
          view_count: 0,
        },
        {
          id: 'lnk-private-valid',
          target_type: 'showcase',
          target_id: 'sc-link-only',
          token_hash: hashPublicToken('private-valid-token-12345'),
          expires_at: new Date(Date.now() + 86_400_000).toISOString(),
          revoked_at: null,
          view_count: 0,
        },
        {
          id: 'lnk-expired',
          target_type: 'showcase',
          target_id: 'sc-public',
          token_hash: hashPublicToken(EXPIRED_TOKEN),
          expires_at: new Date(Date.now() - 60_000).toISOString(),
          revoked_at: null,
          view_count: 0,
        },
        {
          id: 'lnk-private-expired',
          target_type: 'showcase',
          target_id: 'sc-link-only',
          token_hash: hashPublicToken('private-expired-token-123'),
          expires_at: new Date(Date.now() - 60_000).toISOString(),
          revoked_at: null,
          view_count: 0,
        },
        {
          id: 'lnk-revoked',
          target_type: 'showcase',
          target_id: 'sc-public',
          token_hash: hashPublicToken(REVOKED_TOKEN),
          expires_at: null,
          revoked_at: new Date(Date.now() - 60_000).toISOString(),
          view_count: 0,
        },
        {
          id: 'lnk-bp-expired',
          target_type: 'booking_page',
          target_id: 'bp-public',
          token_hash: hashPublicToken('bp-expired-token-123456'),
          expires_at: new Date(Date.now() - 60_000).toISOString(),
          revoked_at: null,
          view_count: 0,
        },
      ],
    })

    const service = new PublicExperienceService(db as never)
    const app = Fastify()
    void app.register(buildPublicExperienceRoutes(service))
    return app
  }

  it('public + no token -> 200, linkWarning: null, linkStatus: none', async () => {
    const app = buildHarness()
    const res = await app.inject({ method: 'GET', url: '/api/public/showcase/baharslug' })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.linkWarning).toBeNull()
    expect(body.linkStatus).toBe('none')
    expect(body.items).toHaveLength(1)
  })

  it('public + valid token -> 200, linkWarning: false, linkStatus: valid', async () => {
    const app = buildHarness()
    const res = await app.inject({
      method: 'GET',
      url: `/api/public/showcase/baharslug?l=${VALID_TOKEN}`,
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.linkWarning).toBe(false)
    expect(body.linkStatus).toBe('valid')
  })

  it('public + invalid/expired token -> 200, linkWarning: true, linkStatus: expired', async () => {
    const app = buildHarness()
    const resUnknown = await app.inject({
      method: 'GET',
      url: `/api/public/showcase/baharslug?l=${UNKNOWN_TOKEN}`,
    })
    expect(resUnknown.statusCode).toBe(200)
    expect(resUnknown.json().linkWarning).toBe(true)
    expect(resUnknown.json().linkStatus).toBe('expired')

    const resExpired = await app.inject({
      method: 'GET',
      url: `/api/public/showcase/baharslug?l=${EXPIRED_TOKEN}`,
    })
    expect(resExpired.statusCode).toBe(200)
    expect(resExpired.json().linkWarning).toBe(true)
    expect(resExpired.json().linkStatus).toBe('expired')
  })

  it('public + revoked token -> 200, linkWarning: true, linkStatus: revoked', async () => {
    const app = buildHarness()
    const res = await app.inject({
      method: 'GET',
      url: `/api/public/showcase/baharslug?l=${REVOKED_TOKEN}`,
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().linkWarning).toBe(true)
    expect(res.json().linkStatus).toBe('revoked')
  })

  it('link_only + no token -> 403 PUBLIC_LINK_REQUIRED', async () => {
    const app = buildHarness()
    const res = await app.inject({ method: 'GET', url: '/api/public/showcase/privateslug' })
    expect(res.statusCode).toBe(403)
    expect(res.json().code).toBe('PUBLIC_LINK_REQUIRED')
  })

  it('link_only + valid token -> 200, linkWarning: false', async () => {
    const app = buildHarness()
    const res = await app.inject({
      method: 'GET',
      url: '/api/public/showcase/privateslug?l=private-valid-token-12345',
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().linkWarning).toBe(false)
    expect(res.json().linkStatus).toBe('valid')
  })

  it('link_only + expired token -> 410 PUBLIC_LINK_EXPIRED', async () => {
    const app = buildHarness()
    const res = await app.inject({
      method: 'GET',
      url: '/api/public/showcase/privateslug?l=private-expired-token-123',
    })
    expect(res.statusCode).toBe(410)
    expect(res.json().code).toBe('PUBLIC_LINK_EXPIRED')
  })

  it('inactive slug and cross-tenant inactive slug -> 404 SHOWCASE_NOT_FOUND', async () => {
    const app = buildHarness()
    const resDraft = await app.inject({ method: 'GET', url: '/api/public/showcase/draftslug' })
    expect(resDraft.statusCode).toBe(404)
    expect(resDraft.json().code).toBe('SHOWCASE_NOT_FOUND')

    const resCrossTenant = await app.inject({
      method: 'GET',
      url: '/api/public/showcase/other-tenant-draft',
    })
    expect(resCrossTenant.statusCode).toBe(404)
    expect(resCrossTenant.json().code).toBe('SHOWCASE_NOT_FOUND')
  })

  it('booking page mirrors visibility gates (public + expired -> 200 linkWarning, link_only -> 403)', async () => {
    const app = buildHarness()
    const resPublic = await app.inject({
      method: 'GET',
      url: '/api/public/booking-page/book-public?l=bp-expired-token-123456',
    })
    expect(resPublic.statusCode).toBe(200)
    expect(resPublic.json().linkWarning).toBe(true)
    expect(resPublic.json().linkStatus).toBe('expired')

    const resPrivate = await app.inject({
      method: 'GET',
      url: '/api/public/booking-page/book-private',
    })
    expect(resPrivate.statusCode).toBe(403)
    expect(resPrivate.json().code).toBe('PUBLIC_LINK_REQUIRED')
  })

  it('short token (< 8 chars) is handled gracefully without raw VALIDATION_ERROR', async () => {
    const app = buildHarness()
    const resPublic = await app.inject({
      method: 'GET',
      url: '/api/public/showcase/baharslug?l=abc',
    })
    expect(resPublic.statusCode).toBe(200)
    expect(resPublic.json().linkWarning).toBe(true)
    expect(resPublic.json().linkStatus).toBe('expired')

    const resPrivate = await app.inject({
      method: 'GET',
      url: '/api/public/showcase/privateslug?l=abc',
    })
    expect(resPrivate.statusCode).toBe(404)
    expect(resPrivate.json().code).toBe('PUBLIC_LINK_NOT_FOUND')
  })
})
