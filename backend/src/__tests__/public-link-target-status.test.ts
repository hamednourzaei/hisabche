// ============================================
// A public link is only worth creating — or sending — for a target that is
// actually live. A showcase is born `draft`; a link created against it opens
// «not found» for every visitor. These tests pin the guard on both paths.
// ============================================

import { describe, expect, it, vi } from 'vitest'

import { PublicExperienceService } from '../services/public-experience/public-experience.service'

// The audit writer uses the module-level Supabase client, not the injected db.
// Without this, the success paths try to reach a real host and time out.
vi.mock('../services/audit.service', () => ({
  AuditService: class {
    async log() {
      return undefined
    }
  },
}))

const WS = '11111111-1111-4111-8111-111111111111'
const ACTOR = '99999999-9999-4999-8999-999999999999'

type Row = Record<string, unknown>

function makeDb(input: { showcaseStatus?: string; bookingStatus?: string; link?: Row | null }) {
  const rows: Record<string, Row[]> = {
    showcases: [
      { id: 'sc-1', workspace_id: WS, slug: 'gallery', status: input.showcaseStatus ?? 'active' },
    ],
    booking_pages: [
      { id: 'bp-1', workspace_id: WS, slug: 'clinic', status: input.bookingStatus ?? 'active' },
    ],
    public_links: input.link ? [input.link] : [],
  }

  const builder = (table: string) => {
    const filters: Array<[string, unknown]> = []
    let inserted: Row | null = null
    const b = {
      select: () => b,
      eq: (col: string, val: unknown) => {
        filters.push([col, val])
        return b
      },
      order: () => b,
      insert: (row: Row) => {
        inserted = row
        return b
      },
      maybeSingle: async () => {
        if (inserted) return { data: inserted, error: null }
        const match = (rows[table] ?? []).find((row) =>
          filters.every(([col, val]) => row[col] === val),
        )
        return { data: match ?? null, error: null }
      },
      then: (resolve: (value: unknown) => unknown) => resolve({ data: [], error: null }),
    }
    // Deliberately no `.limit`: readSubscriptionPlan() answers 'SKIP', so the
    // ceiling is unlimited and the test exercises the target guard, not billing.
    return b
  }

  return {
    from: (table: string) => builder(table),
    rpc: async (name: string, args: Row) => {
      if (name !== 'create_public_link_within_limit') {
        return { data: null, error: { code: 'PGRST202', message: `RPC ${name} not found` } }
      }
      return { data: [{ id: 'lnk-1', ...args }], error: null }
    },
  }
}

const create = (status: string, targetType: 'showcase' | 'booking_page' = 'showcase') => {
  const db = makeDb({ showcaseStatus: status, bookingStatus: status })
  const svc = new PublicExperienceService(db as never)
  return svc.createPublicLink(WS, ACTOR, {
    targetType,
    targetId: targetType === 'showcase' ? 'sc-1' : 'bp-1',
    channel: 'link',
  } as never)
}

const send = (targetStatus: string, targetType: 'showcase' | 'booking_page' = 'showcase') => {
  const db = makeDb({
    showcaseStatus: targetStatus,
    bookingStatus: targetStatus,
    link: {
      id: 'lnk-1',
      workspace_id: WS,
      target_type: targetType,
      target_id: targetType === 'showcase' ? 'sc-1' : 'bp-1',
      revoked_at: null,
      expires_at: null,
    },
  })
  const svc = new PublicExperienceService(db as never)
  return svc.sendPublicLink(WS, ACTOR, 'lnk-1', {
    recipientPhone: '0700000000',
    channel: 'whatsapp',
  })
}

describe('a public link needs a live target', () => {
  it('refuses to create a link for a draft showcase, and says which status blocked it', async () => {
    await expect(create('draft')).rejects.toMatchObject({
      statusCode: 409,
      code: 'PUBLIC_TARGET_NOT_ACTIVE',
      extra: { targetStatus: 'draft' },
    })
  })

  it('refuses an archived booking page the same way', async () => {
    await expect(create('archived', 'booking_page')).rejects.toMatchObject({
      statusCode: 409,
      code: 'PUBLIC_TARGET_NOT_ACTIVE',
    })
  })

  it('creates the link once the target is active, with the slug in the share URL', async () => {
    const created = await create('active')
    expect(created.shareUrl).toContain('/fa/p/gallery/showcase')
    expect(created.shareUrl).toContain('?l=')
  })

  it('refuses to send a link whose target went back to draft', async () => {
    await expect(send('draft')).rejects.toMatchObject({
      statusCode: 409,
      code: 'PUBLIC_TARGET_NOT_ACTIVE',
    })
  })

  it('sends for an active target', async () => {
    const result = await send('active')
    expect(result.sent).toBe(true)
    expect(result.dispatchUrl.startsWith('https://wa.me/')).toBe(true)
  })
})
