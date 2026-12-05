// The repair/replay posting books the same tax as the first posting (5 Dec 2026).
//
// `create()` passes `taxTotal: money.taxTotal` to createAccountingEntries;
// `bookToLedger` — used by a replayed request, the manual «post to ledger» and
// the posting-recovery tick — passed none, so a recovered invoice put its whole
// total in revenue and booked no tax liability.

import { describe, expect, it, vi } from 'vitest'
import { FakeDatabase, createFakeDb } from './helpers/fake-supabase'

const db = new FakeDatabase()
vi.mock('../db', () => createFakeDb(db, new Map()))

import type { TenancyContext } from '../services/tenancy.service'

const ctx = {
  workspaceId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  userId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  role: 'owner',
} as unknown as TenancyContext

interface Internals {
  getById: (id: string, ctx: TenancyContext) => Promise<Record<string, unknown>>
  storedExchangeRate: (workspaceId: string, id: string) => Promise<number>
  applyCosting: (...args: unknown[]) => Promise<number>
  createAccountingEntries: (
    ctx: TenancyContext,
    id: string,
    data: Record<string, unknown>,
  ) => Promise<{ status: string }>
  markPosted: (ctx: TenancyContext, id: string) => Promise<void>
  bookToLedger: (id: string, ctx: TenancyContext) => Promise<{ status: string }>
}

describe('bookToLedger', () => {
  it('books the tax the invoice froze, exactly as the first posting does', async () => {
    const { InvoiceService } = await import('../services/invoice.service')
    const service = new InvoiceService() as unknown as Internals
    vi.spyOn(service, 'getById').mockResolvedValue({
      status: 'issued',
      type: 'sale',
      items: [],
      currency: 'AFN',
      date: '2026-12-01',
      total: 1150,
      tax_total: 150,
      invoice_number: 'INV-1',
    })
    vi.spyOn(service, 'storedExchangeRate').mockResolvedValue(1)
    vi.spyOn(service, 'applyCosting').mockResolvedValue(0)
    const entries = vi
      .spyOn(service, 'createAccountingEntries')
      .mockResolvedValue({ status: 'already_posted' })
    vi.spyOn(service, 'markPosted').mockResolvedValue(undefined)

    await service.bookToLedger('inv-1', ctx)

    expect(entries).toHaveBeenCalledTimes(1)
    expect(entries.mock.calls[0]?.[2]).toMatchObject({ total: 1150, taxTotal: 150 })
  })

  it('an invoice with no tax books a zero tax, not a missing one', async () => {
    const { InvoiceService } = await import('../services/invoice.service')
    const service = new InvoiceService() as unknown as Internals
    vi.spyOn(service, 'getById').mockResolvedValue({
      status: 'issued',
      type: 'sale',
      items: [],
      currency: 'AFN',
      date: '2026-12-01',
      total: 1000,
      invoice_number: 'INV-2',
    })
    vi.spyOn(service, 'storedExchangeRate').mockResolvedValue(1)
    vi.spyOn(service, 'applyCosting').mockResolvedValue(0)
    const entries = vi
      .spyOn(service, 'createAccountingEntries')
      .mockResolvedValue({ status: 'already_posted' })
    vi.spyOn(service, 'markPosted').mockResolvedValue(undefined)

    await service.bookToLedger('inv-2', ctx)
    expect(entries.mock.calls[0]?.[2]).toMatchObject({ taxTotal: 0 })
  })
})
