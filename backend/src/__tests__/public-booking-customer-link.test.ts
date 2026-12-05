// An approved visitor becomes a customer — after the approval, never instead of
// it (5 Dec 2026). The function lives in docs/public-booking-customer-01-migration.sql
// (proven on real PostgreSQL in public-booking-customer-01.pg.test.ts); this pins
// how the service calls it and what it reports.

import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../services/audit.service', () => ({
  AuditService: class {
    log() {
      return Promise.resolve()
    }
  },
}))
vi.mock('../services/notification.service', () => ({
  NotificationService: class {
    create() {
      return Promise.resolve()
    }
  },
}))

import { AppointmentService } from '../services/crm/appointment.service'

const WS = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const APPT = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const ACTOR = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'

function fakeDb(link: { data: unknown; error: { code: string } | null }) {
  const calls: string[] = []
  const chain: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'upsert', 'insert', 'maybeSingle']) {
    chain[m] = () => chain
  }
  chain.then = (resolve: (v: unknown) => unknown) =>
    Promise.resolve({ data: null, error: null }).then(resolve)
  const db = {
    from: () => chain,
    rpc: (name: string) => {
      calls.push(name)
      if (name === 'decide_public_booking') {
        return Promise.resolve({ data: { id: APPT, status: 'confirmed' }, error: null })
      }
      return Promise.resolve(link)
    },
  } as unknown as SupabaseClient
  return { db, calls }
}

describe('public booking → customer', () => {
  it('approving links the visitor and returns how', async () => {
    const { db, calls } = fakeDb({
      data: { outcome: 'created', customer_id: 'cus-new' },
      error: null,
    })
    const row = await new AppointmentService(db).decidePublicBooking(WS, APPT, ACTOR, 'approve')
    expect(calls).toEqual(['decide_public_booking', 'link_public_booking_customer'])
    expect(row).toMatchObject({
      status: 'confirmed',
      customerLink: { outcome: 'created', customerId: 'cus-new' },
    })
  })

  it('before the migration runs, the approval still stands and says the link is unavailable', async () => {
    const { db } = fakeDb({ data: null, error: { code: 'PGRST202' } })
    const row = await new AppointmentService(db).decidePublicBooking(WS, APPT, ACTOR, 'approve')
    expect(row).toMatchObject({ status: 'confirmed', customerLink: { outcome: 'unavailable' } })
  })

  it('an ambiguous phone is reported with its candidates, nothing chosen', async () => {
    const { db } = fakeDb({
      data: { outcome: 'ambiguous', candidates: ['c1', 'c2'] },
      error: null,
    })
    const link = await new AppointmentService(db).linkPublicBookingCustomer(WS, APPT, ACTOR)
    expect(link).toEqual({ outcome: 'ambiguous', customerId: null, candidates: ['c1', 'c2'] })
  })

  it('declining never creates a customer', async () => {
    const { db, calls } = fakeDb({ data: null, error: null })
    await new AppointmentService(db).decidePublicBooking(WS, APPT, ACTOR, 'decline', 'full')
    expect(calls).toEqual(['decide_public_booking'])
  })
})
