// ============================================
// backend/src/services/payments/payments.repository.ts
//
// The only file in the payments core that knows Supabase and column names.
// ============================================

import { supabase } from '../../db'
import {
  IdempotencyUnavailableError,
  isMissingIdempotencySupport,
} from '../../utils/client-request'
import { ConflictError, DatabaseError } from '../../errors/database.error'
import { baseCurrencyOf } from '../base-currency'
import type { TenancyContext } from '../tenancy.service'

import type { AllocationRequest, OpenInvoice, PartyType, PaymentDirection } from './payments.domain'
import { returnEffectOfInvoice, saleReturnsOf } from '@hisabche/validation'
import type {
  PartyInvoiceRow,
  PartyLineRow,
  PartyPaymentRow,
  PartyReturnRow,
} from '@hisabche/validation'
import { rowOf, rowsOf, rowText } from '../../utils/db-row'

const PAGE = 1000

/** Reads a query page by page until a short page; stops on the first error. */
async function readAll<Row>(
  label: string,
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: Row[] | null; error: { message: string } | null }>,
): Promise<Row[]> {
  const rows: Row[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1)
    if (error) throw new DatabaseError(`Failed to fetch ${label}`, error)
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE) return rows
  }
}

const RETURN_COLUMNS =
  'id, original_invoice_id, return_type, return_number, return_date, grand_total_minor'

/**
 * One page of `invoice_returns`. `refunded_minor` (invoice-return-05) is read
 * with the rest; a database that has not run that migration answers 42703 and is
 * read again without it — no refund has ever been paid there, so «0 refunded» is
 * the truth, not a guess.
 */
async function selectReturnPage(workspaceId: string, from: number, invoiceIds?: readonly string[]) {
  const page = (columns: string) => {
    const query = supabase
      .from('invoice_returns')
      .select(columns)
      .eq('workspace_id', workspaceId)
      .eq('return_type', 'sale_return')
    return (invoiceIds ? query.in('original_invoice_id', [...invoiceIds]) : query)
      .order('return_date', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1)
  }
  const withRefund = await page(`${RETURN_COLUMNS}, refunded_minor`)
  if (withRefund.error?.code === '42703') return page(RETURN_COLUMNS)
  return withRefund
}

/**
 * The sale returns of the given invoices, all pages. A database that has not
 * run docs/invoice-return-01-migration.sql has no `invoice_returns` table: that
 * is «no returns», not a failed statement.
 */
async function readSaleReturns(
  workspaceId: string,
  invoiceIds: readonly string[],
): Promise<Array<Omit<PartyReturnRow, 'currency'>>> {
  const rows: Array<Omit<PartyReturnRow, 'currency'>> = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await selectReturnPage(workspaceId, from, invoiceIds)
    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') return []
      throw new DatabaseError('Failed to fetch party returns', error)
    }
    rows.push(...((data ?? []) as unknown as Array<Omit<PartyReturnRow, 'currency'>>))
    if (!data || data.length < PAGE) return rows
  }
}

/** Every sale return of a workspace, all pages (the customers list reads the effects of all of them). */
async function readAllSaleReturns(
  workspaceId: string,
): Promise<Array<Omit<PartyReturnRow, 'currency'>>> {
  const rows: Array<Omit<PartyReturnRow, 'currency'>> = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await selectReturnPage(workspaceId, from)
    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') return []
      throw new DatabaseError('Failed to fetch returns', error)
    }
    rows.push(...((data ?? []) as unknown as Array<Omit<PartyReturnRow, 'currency'>>))
    if (!data || data.length < PAGE) return rows
  }
}

export interface ReturnEffectRow {
  customerId: string
  /** Empty = the books currency. */
  currency: string
  /** Debt the returns cancelled (comes off what the customer owes). */
  applied: number
  /** Returns on money already paid: what the business now owes the customer. */
  credit: number
  /** Invoices that were still owed and whose whole remaining debt the returns cancelled. */
  closedInvoices: number
}

export interface PaymentRow {
  id: string
  paymentNumber: string | null
  direction: PaymentDirection
  partyType: PartyType
  partyId: string | null
  amount: number
  currency: string
  method: string
  entryDate: string
  reference: string
  notes: string
  status: 'draft' | 'posted' | 'cancelled'
  journalEntryId: string | null
  createdAt: string | null
  allocations: Array<{ id: string; invoiceId: string; amount: number }>
}

export function domainErrorCode(error: unknown): string | null {
  const message = (error as { message?: string } | null)?.message ?? ''
  return /\b([A-Z][A-Z_]{6,})\b/.exec(message)?.[1] ?? null
}

function mapPayment(value: unknown, fallbackCurrency = ''): PaymentRow {
  const raw = rowOf(value) ?? {}
  return {
    id: String(raw.id),
    paymentNumber: rowText(raw.payment_number),
    // The table's CHECK constraints keep these three to their unions.
    direction: raw.direction as PaymentDirection,
    partyType: raw.party_type as PartyType,
    partyId: rowText(raw.party_id),
    amount: Number(raw.amount) || 0,
    currency: rowText(raw.currency) ?? fallbackCurrency,
    method: rowText(raw.method) ?? 'cash',
    entryDate: String(raw.entry_date ?? '').slice(0, 10),
    reference: rowText(raw.reference) ?? '',
    notes: rowText(raw.notes) ?? '',
    status: (rowText(raw.status) ?? 'posted') as PaymentRow['status'],
    journalEntryId: rowText(raw.journal_entry_id),
    createdAt: rowText(raw.created_at),
    allocations: rowsOf(raw.allocations).map((a) => ({
      id: String(a.id),
      invoiceId: String(a.invoice_id),
      amount: Number(a.amount) || 0,
    })),
  }
}

const PAYMENT_COLUMNS = `
  id, payment_number, direction, party_type, party_id, amount, currency, method,
  entry_date, reference, notes, status, journal_entry_id, created_at,
  allocations:payment_allocations(id, invoice_id, amount)
`

export class PaymentsRepository {
  async listPayments(
    workspaceId: string,
    filters: { partyId?: string; direction?: PaymentDirection; limit?: number } = {},
  ): Promise<PaymentRow[]> {
    let query = supabase
      .from('payments')
      .select(PAYMENT_COLUMNS)
      .eq('workspace_id', workspaceId)
      .order('entry_date', { ascending: false })
      .limit(Math.min(filters.limit ?? 50, 200))

    if (filters.partyId) query = query.eq('party_id', filters.partyId)
    if (filters.direction) query = query.eq('direction', filters.direction)

    const { data, error } = await query
    if (error) throw new DatabaseError('Failed to fetch payments', error)
    const rows = data ?? []
    const fallbackCurrency = rows.some((r) => !rowText(rowOf(r)?.currency))
      ? await baseCurrencyOf(workspaceId)
      : ''
    return rows.map((r) => mapPayment(r, fallbackCurrency))
  }

  /** The payment a keyed request already recorded, in this workspace. */
  async paymentIdByClientRequestId(workspaceId: string, key: string): Promise<string | null> {
    const { data, error } = await supabase
      .from('payments')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('client_request_id', key)
      .maybeSingle()
    if (error) {
      if (isMissingIdempotencySupport(error)) throw new IdempotencyUnavailableError('payment')
      throw new DatabaseError('Failed to look up the request', error)
    }
    return (data as { id: string } | null)?.id ?? null
  }

  /**
   * The refund this payment paid, if it is one. A database without invoice-return-05 has no
   * refunds, so a missing table is «no», not a failed lookup.
   */
  async refundOfPayment(workspaceId: string, paymentId: string): Promise<string | null> {
    const { data, error } = await supabase
      .from('invoice_return_refunds')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('payment_id', paymentId)
      .eq('status', 'paid')
      .maybeSingle()
    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') return null
      throw new DatabaseError('Failed to look up the refund of a payment', error)
    }
    return (data as { id: string } | null)?.id ?? null
  }

  async getPayment(workspaceId: string, id: string): Promise<PaymentRow | null> {
    const { data, error } = await supabase
      .from('payments')
      .select(PAYMENT_COLUMNS)
      .eq('workspace_id', workspaceId)
      .eq('id', id)
      .maybeSingle()

    if (error) throw new DatabaseError('Failed to fetch payment', error)
    if (!data) return null
    const fallbackCurrency = !rowText(rowOf(data)?.currency)
      ? await baseCurrencyOf(workspaceId)
      : ''
    return mapPayment(data, fallbackCurrency)
  }

  /**
   * The invoices a party still owes on.
   *
   * Read from `invoice_outstanding`, which subtracts the allocations from the
   * total. Reading `paid_amount` instead would trust a cached number that a
   * plain invoice PATCH can set to anything.
   */
  async openInvoicesFor(
    workspaceId: string,
    partyType: PartyType,
    partyId: string,
  ): Promise<OpenInvoice[]> {
    const partyColumn = partyType === 'customer' ? 'customer_id' : 'supplier_id'
    const invoiceType = partyType === 'customer' ? 'sale' : 'purchase'

    // ⚠️ EVERY open invoice, not the first PostgREST page. This read feeds the
    // auto-allocation of a payment and the party's outstanding balance; a
    // `.limit`-less select stops at the server's max-rows (1000) and the rest
    // of the debt quietly disappears — a payment would be told there is
    // nothing left to settle while the customer still owes it.
    const rows = await readAll<{
      invoice_id: string
      invoice_number: string | null
      total: number
      allocated: number
      due_date: string | null
      invoice_date: string | null
      type: string
      currency: string | null
    }>('open invoices', (from, to) =>
      supabase
        .from('invoice_outstanding')
        .select(
          'invoice_id, invoice_number, total, allocated, due_date, invoice_date, type, currency',
        )
        .eq('workspace_id', workspaceId)
        .eq(partyColumn, partyId)
        .eq('type', invoiceType)
        .gt('outstanding', 0)
        .order('due_date', { ascending: true })
        // Deterministic pages: `due_date` repeats, and PostgreSQL may order
        // equal dates differently between two calls otherwise.
        .order('invoice_id', { ascending: true })
        .range(from, to),
    )

    return this.netOfReturns(
      workspaceId,
      rows.map((row) => ({
        invoiceId: row.invoice_id,
        invoiceNumber: row.invoice_number ?? '',
        total: Number(row.total) || 0,
        allocated: Number(row.allocated) || 0,
        dueDate: String(row.due_date ?? '').slice(0, 10),
        invoiceDate: String(row.invoice_date ?? '').slice(0, 10),
        currency: row.currency ? String(row.currency) : null,
      })),
    )
  }

  /**
   * Open invoices addressed BY ID, with the party each one belongs to.
   *
   * ---------------------------------------------------------------------
   * T9 — WHY THIS EXISTS ALONGSIDE `openInvoicesFor`
   *
   * `openInvoicesFor` answers «what does this customer still owe», which is
   * the right question when a shopkeeper says «he paid me 500». It cannot
   * answer «settle THIS invoice», because it filters by party — and a cash
   * sale to a walk-in has `customer_id IS NULL`, so `.eq('customer_id', null)`
   * matches nothing and the allocation is refused as unknown.
   *
   * That is why recording payment at invoice creation had no working path,
   * and why `paid_amount` was being written directly instead — the defect
   * behind «مبلغ پرداخت‌شده با مجموع پرداخت‌ها یکی نیست».
   *
   * ⚠️ `customerId` / `supplierId` COME BACK ON PURPOSE. The caller must
   * check that an invoice addressed by id actually belongs to the party being
   * credited. Without that check, an explicit allocation could apply one
   * customer's money to another customer's debt — inside the same workspace,
   * so RLS would never see it.
   */
  /**
   * The rate each of these invoices was booked at (books currency per one unit
   * of its own). Null = this database keeps no rate on invoices
   * (invoice-exchange-rate-01 not run). An invoice with none contributes NaN,
   * which the caller reads as «no single rate».
   */
  async invoiceExchangeRates(
    workspaceId: string,
    invoiceIds: readonly string[],
  ): Promise<number[] | null> {
    const unique = [...new Set(invoiceIds.filter(Boolean))]
    if (unique.length === 0) return []
    const { data, error } = await supabase
      .from('invoices')
      .select('id, exchange_rate')
      .eq('workspace_id', workspaceId)
      .in('id', unique)
    if (error) {
      if (['42703', 'PGRST204'].includes(error.code ?? '')) return null
      throw new DatabaseError('Failed to read the rate of the settled invoices', error)
    }
    return ((data ?? []) as Array<{ exchange_rate?: number | string | null }>).map((row) =>
      Number(row.exchange_rate),
    )
  }

  /**
   * The rate each of these invoices was booked at, by invoice. An invoice in
   * the books currency (or made before rates were kept) is absent from the
   * map. null = this database keeps no rate on invoices at all.
   */
  async invoiceRatesById(
    workspaceId: string,
    invoiceIds: readonly string[],
  ): Promise<Map<string, number> | null> {
    const unique = [...new Set(invoiceIds.filter(Boolean))]
    if (unique.length === 0) return new Map()
    const { data, error } = await supabase
      .from('invoices')
      .select('id, exchange_rate')
      .eq('workspace_id', workspaceId)
      .in('id', unique)
    if (error) {
      if (['42703', 'PGRST204'].includes(error.code ?? '')) return null
      throw new DatabaseError('Failed to read the rate of the settled invoices', error)
    }
    const rates = new Map<string, number>()
    for (const row of (data ?? []) as Array<{
      id: string
      exchange_rate?: number | string | null
    }>) {
      const rate = Number(row.exchange_rate)
      if (rate > 0 && Number.isFinite(rate)) rates.set(row.id, rate)
    }
    return rates
  }

  async hasApprovedWorkflow(
    workspaceId: string,
    entityType: string,
    entityId: string,
  ): Promise<boolean> {
    const { data, error } = await supabase
      .from('workflow_instances')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('entity_type', entityType)
      .eq('entity_id', entityId)
      .eq('status', 'approved')
      .limit(1)
    if (error) return false
    return (data ?? []).length > 0
  }

  async openInvoicesByIds(
    workspaceId: string,
    invoiceIds: readonly string[],
  ): Promise<
    Array<OpenInvoice & { customerId: string | null; supplierId: string | null; type: string }>
  > {
    const unique = [...new Set(invoiceIds.filter(Boolean))]
    if (unique.length === 0) return []

    const { data, error } = await supabase
      .from('invoice_outstanding')
      .select(
        'invoice_id, invoice_number, total, allocated, due_date, invoice_date, type, customer_id, supplier_id, currency',
      )
      // The tenancy boundary. An id from another workspace simply does not
      // come back, so it is reported as unknown rather than settled.
      .eq('workspace_id', workspaceId)
      .in('invoice_id', unique)
      .gt('outstanding', 0)

    if (error) throw new DatabaseError('Failed to fetch invoices for allocation', error)

    return this.netOfReturns(
      workspaceId,
      (data ?? []).map((row) => ({
        invoiceId: row.invoice_id,
        invoiceNumber: row.invoice_number ?? '',
        total: Number(row.total) || 0,
        allocated: Number(row.allocated) || 0,
        dueDate: String(row.due_date ?? '').slice(0, 10),
        invoiceDate: String(row.invoice_date ?? '').slice(0, 10),
        customerId: row.customer_id ?? null,
        supplierId: row.supplier_id ?? null,
        type: String(row.type ?? ''),
        currency: row.currency ? String(row.currency) : null,
      })),
    )
  }

  /**
   * The purchase order each settled purchase invoice was booked from.
   *
   * A supplier payment must not settle an invoice whose goods never arrived —
   * or arrived at another price — until the three-way match is approved. That
   * match is computed by `PurchasingService.evaluateThreeWayMatchForPo`, and
   * this read is what tells the payment path which order to re-check. An
   * invoice with no order is not gated: there is nothing to match it against.
   *
   * A database that predates `invoices.purchase_order_id` keeps no order to
   * match (42703 / PGRST204) and the invoice is not gated, exactly as before
   * this read existed. Any other failure throws: a gate that cannot read its
   * own evidence must not report «matched».
   */
  async purchaseOrderIdsOf(
    workspaceId: string,
    invoiceIds: readonly string[],
  ): Promise<Map<string, string>> {
    const unique = [...new Set(invoiceIds.filter(Boolean))]
    if (unique.length === 0) return new Map()

    const { data, error } = await supabase
      .from('invoices')
      .select('id, type, purchase_order_id')
      .eq('workspace_id', workspaceId)
      .in('id', unique)

    if (error) {
      if (['42703', 'PGRST204'].includes(error.code ?? '')) return new Map()
      throw new DatabaseError('Failed to read the purchase order of the settled invoices', error)
    }

    const orders = new Map<string, string>()
    const rows = (data ?? []) as Array<{
      id: string
      type?: string | null
      purchase_order_id?: string | null
    }>
    for (const row of rows) {
      if (row.type === 'purchase' && row.purchase_order_id) {
        orders.set(row.id, row.purchase_order_id)
      }
    }
    return orders
  }

  /** Every open invoice in the workspace, for the aging report. */
  async allOpenInvoices(workspaceId: string, invoiceType: 'sale' | 'purchase') {
    const { data, error } = await supabase
      .from('invoice_outstanding')
      .select(
        'invoice_id, invoice_number, total, allocated, due_date, invoice_date, customer_id, supplier_id, currency',
      )
      .eq('workspace_id', workspaceId)
      .eq('type', invoiceType)
      .gt('outstanding', 0)

    if (error) throw new DatabaseError('Failed to fetch open invoices', error)

    return this.netOfReturns(
      workspaceId,
      (data ?? []).map((row) => ({
        invoiceId: row.invoice_id,
        invoiceNumber: row.invoice_number ?? '',
        total: Number(row.total) || 0,
        allocated: Number(row.allocated) || 0,
        dueDate: String(row.due_date ?? '').slice(0, 10),
        invoiceDate: String(row.invoice_date ?? '').slice(0, 10),
        partyId: (invoiceType === 'sale' ? row.customer_id : row.supplier_id) ?? null,
        currency: row.currency ? String(row.currency) : null,
      })),
    )
  }

  /**
   * Open invoices as they stand AFTER their returns.
   *
   * `invoice_outstanding` is total − allocations, so a returned unpaid invoice
   * still read as fully owed: it was offered for collection, aged, and could
   * take a payment for goods the customer had already sent back. The part of a
   * return that cancels debt comes off the total; an invoice with nothing left
   * owed is dropped. Only sale returns exist, so purchase rows pass through.
   */
  private async netOfReturns<
    T extends { invoiceId: string; total: number; allocated: number; currency?: string | null },
  >(workspaceId: string, rows: T[]): Promise<T[]> {
    if (rows.length === 0) return rows
    const returns = saleReturnsOf(
      await this.returnsOfInvoices(
        workspaceId,
        rows.map((row) => ({ id: row.invoiceId, currency: row.currency ?? '' })),
      ),
    )
    if (returns.length === 0) return rows

    const returnedOn = new Map<string, number>()
    for (const entry of returns) {
      returnedOn.set(entry.invoiceId, (returnedOn.get(entry.invoiceId) ?? 0) + entry.amount)
    }
    return rows.flatMap((row) => {
      const returned = returnedOn.get(row.invoiceId)
      if (!returned) return [row]
      const effect = returnEffectOfInvoice(row.total, row.allocated, returned)
      if (effect.outstanding <= 0) return []
      return [{ ...row, total: Math.round((row.total - effect.applied) * 100) / 100 }]
    })
  }

  async recordPayment(
    ctx: TenancyContext,
    payment: {
      paymentNumber: string | null
      direction: PaymentDirection
      partyType: PartyType
      partyId: string | null
      amount: number
      currency: string
      method: string
      entryDate: string
      reference: string
      notes: string
    },
    allocations: AllocationRequest[],
    clientRequestId: string | null = null,
    /** The till this cash enters or leaves, and by how much in ITS currency. */
    till: { sessionId: string; amountMinor: number } | null = null,
    /** What a bank or money changer kept, in the payment's currency. */
    fee: number | null = null,
  ): Promise<{ id: string; replayed: boolean }> {
    // Keyed: the wrapper calls `payments_record` and stamps the key in the
    // same transaction (docs/offline-idempotency-migration.sql).
    // At a till: one more wrapper, which checks the till is open and writes
    // payment, allocations and till in ONE transaction
    // (docs/till-payments-01-migration.sql).
    // With a fee: the widest wrapper, which takes the till too (or none) and
    // stamps the fee in the same transaction
    // (docs/opening-capital-and-fees-01-migration.sql).
    const fn = fee
      ? 'payments_record_with_fee'
      : till
        ? 'payments_record_at_till'
        : clientRequestId
          ? 'payments_record_keyed'
          : 'payments_record'
    const { data, error } = await supabase.rpc(fn, {
      ...(fee
        ? {
            p_client_request_id: clientRequestId,
            p_session_id: till?.sessionId ?? null,
            p_till_amount_minor: till?.amountMinor ?? null,
            p_fee_amount: fee,
          }
        : till
          ? {
              p_client_request_id: clientRequestId,
              p_session_id: till.sessionId,
              p_till_amount_minor: till.amountMinor,
            }
          : clientRequestId
            ? { p_client_request_id: clientRequestId }
            : {}),
      p_workspace_id: ctx.workspaceId,
      p_user_id: ctx.userId,
      p_payment: {
        payment_number: payment.paymentNumber,
        direction: payment.direction,
        party_type: payment.partyType,
        party_id: payment.partyId,
        amount: payment.amount,
        currency: payment.currency,
        method: payment.method,
        entry_date: payment.entryDate,
        reference: payment.reference,
        notes: payment.notes,
        status: 'posted',
      },
      p_allocations: allocations.map((a) => ({ invoice_id: a.invoiceId, amount: a.amount })),
    })

    // The function is not there: the migration has not been run. Said as
    // that — recording the payment WITHOUT its till would be a silent lie.
    if (error && fee && ['PGRST202', '42883'].includes(error.code ?? '')) {
      throw new ConflictError('PAYMENT_FEE_NOT_CONFIGURED')
    }
    if (error && till && ['PGRST202', '42883'].includes(error.code ?? '')) {
      throw new ConflictError('PAYMENT_TILL_NOT_CONFIGURED')
    }
    if (error) throw error
    if (clientRequestId || till || fee) {
      // payments_record_keyed / _at_till answer { payment_id, replayed }.
      const keyed = (data ?? {}) as { payment_id?: string; replayed?: boolean }
      if (!keyed.payment_id) throw new DatabaseError('Keyed payment returned no id', null)
      return { id: keyed.payment_id, replayed: keyed.replayed === true }
    }
    return { id: data as string, replayed: false }
  }

  /** The fee stored on a payment; 0 when none, or when this database keeps none. */
  async feeOf(workspaceId: string, paymentId: string): Promise<number> {
    const { data, error } = await supabase
      .from('payments')
      .select('fee_amount')
      .eq('workspace_id', workspaceId)
      .eq('id', paymentId)
      .maybeSingle()
    if (error) {
      if (['42703', 'PGRST204'].includes(error.code ?? '')) return 0
      throw new DatabaseError('Failed to read the fee of the payment', error)
    }
    return Number((data as { fee_amount?: number | string | null } | null)?.fee_amount) || 0
  }

  async cancelPayment(ctx: TenancyContext, paymentId: string): Promise<{ unallocated: number }> {
    const { data, error } = await supabase.rpc('payments_cancel', {
      p_workspace_id: ctx.workspaceId,
      p_payment_id: paymentId,
    })

    if (error) throw error
    return { unallocated: Number((data as Record<string, unknown>)?.unallocated) || 0 }
  }

  async attachJournalEntry(workspaceId: string, paymentId: string, entryId: string) {
    const { error } = await supabase
      .from('payments')
      .update({ journal_entry_id: entryId, updated_at: new Date().toISOString() })
      .eq('workspace_id', workspaceId)
      .eq('id', paymentId)

    if (error) throw new DatabaseError('Failed to link the payment to its journal entry', error)
  }

  async lastPaymentSequence(workspaceId: string, year: number): Promise<number> {
    const { data, error } = await supabase
      .from('payments')
      .select('payment_number')
      .eq('workspace_id', workspaceId)
      .like('payment_number', `PMT-${year}-%`)
      .order('payment_number', { ascending: false })
      .limit(1)

    if (error) throw new DatabaseError('Failed to read payment numbering', error)

    const match = /^PMT-\d{4}-(\d{6})$/.exec((data?.[0]?.payment_number as string) ?? '')
    return match ? Number(match[1]) : 0
  }

  /** Movements that make up a party's ledger: their invoices and payments. */
  /**
   * Every invoice and posted payment of one party — ALL of them.
   *
   * ⚠️ PAGED, NOT `.limit(1000)`. The statement used to read the first 1000
   * rows and build a running balance from them: a party past that point got a
   * wrong closing balance with no error (CLAUDE.md pattern 4). Pages of 1000
   * are read until one comes back short.
   *
   * ⚠️ Cancelled invoices are excluded: a cancelled bill is not debt.
   */
  async partyMovements(workspaceId: string, partyType: PartyType, partyId: string) {
    const [invoices, payments] = await Promise.all([
      readAll<PartyInvoiceRow>('party invoices', (from, to) =>
        supabase
          .from('invoices')
          .select('id, invoice_number, type, status, total, paid_amount, date, due_date, currency')
          .eq('workspace_id', workspaceId)
          .or(`customer_id.eq.${partyId},supplier_id.eq.${partyId}`)
          .neq('status', 'cancelled')
          .order('date', { ascending: true })
          .order('id', { ascending: true })
          .range(from, to),
      ),
      readAll<PartyPaymentRow>('party payments', (from, to) =>
        supabase
          .from('payments')
          .select('id, payment_number, direction, amount, entry_date, currency, method, reference')
          .eq('workspace_id', workspaceId)
          .eq('party_id', partyId)
          .eq('status', 'posted')
          .order('entry_date', { ascending: true })
          .order('id', { ascending: true })
          .range(from, to),
      ),
    ])

    // Sale returns of this customer's invoices. They credit the customer in the
    // ledger, so the statement and the balance must see them.
    const returns =
      partyType === 'customer' ? await this.returnsOfInvoices(workspaceId, invoices) : []

    // Only customers carry an opening balance (customers.opening_balance).
    let openingBalance = 0
    if (partyType === 'customer') {
      const { data, error } = await supabase
        .from('customers')
        .select('opening_balance')
        .eq('workspace_id', workspaceId)
        .eq('id', partyId)
        .maybeSingle()
      if (error) throw new DatabaseError('Failed to fetch opening balance', error)
      openingBalance = Number(data?.opening_balance) || 0
    }

    return {
      invoices,
      payments,
      returns,
      openingBalance,
    }
  }

  /**
   * The sale returns of the given invoices, each carrying its invoice's
   * currency. A database without the returns migration answers «none».
   */
  async returnsOfInvoices(
    workspaceId: string,
    invoices: readonly { id: string; currency?: string | number | null | undefined }[],
  ): Promise<PartyReturnRow[]> {
    const currencyOf = new Map<string, string>(
      invoices.map((invoice) => [invoice.id, String(invoice.currency ?? '')]),
    )
    const ids = [...currencyOf.keys()]
    const returns: PartyReturnRow[] = []
    for (let i = 0; i < ids.length; i += 200) {
      const rows = await readSaleReturns(workspaceId, ids.slice(i, i + 200))
      for (const row of rows) {
        returns.push({ ...row, currency: currencyOf.get(row.original_invoice_id) ?? '' })
      }
    }
    return returns
  }

  /**
   * What the sale returns did to each customer, per currency. Only customers who
   * HAVE a return appear, so a list that adds this changes nothing for anyone
   * else. The split of one return into debt cancelled and credit created is the
   * shared `returnEffectOfInvoice`.
   */
  async saleReturnEffects(workspaceId: string): Promise<ReturnEffectRow[]> {
    const returns = await readAllSaleReturns(workspaceId)
    if (returns.length === 0) return []

    const invoiceIds = [...new Set(returns.map((entry) => entry.original_invoice_id))]
    const invoices = new Map<
      string,
      { customerId: string; total: number; paid: number; currency: string }
    >()
    for (let i = 0; i < invoiceIds.length; i += 200) {
      const { data, error } = await supabase
        .from('invoices')
        .select('id, customer_id, total, paid_amount, currency')
        .eq('workspace_id', workspaceId)
        .eq('type', 'sale')
        .neq('status', 'cancelled')
        .in('id', invoiceIds.slice(i, i + 200))
      if (error) throw new DatabaseError('Failed to fetch returned invoices', error)
      for (const row of (data ?? []) as Array<Record<string, unknown>>) {
        if (!row.customer_id) continue
        invoices.set(String(row.id), {
          customerId: String(row.customer_id),
          total: Number(row.total) || 0,
          paid: Number(row.paid_amount) || 0,
          currency: row.currency ? String(row.currency) : '',
        })
      }
    }

    const returnedOn = new Map<string, number>()
    const refundedOn = new Map<string, number>()
    for (const entry of saleReturnsOf(
      returns.map((row) => ({
        ...row,
        currency: invoices.get(row.original_invoice_id)?.currency ?? '',
      })),
    )) {
      returnedOn.set(entry.invoiceId, (returnedOn.get(entry.invoiceId) ?? 0) + entry.amount)
      refundedOn.set(
        entry.invoiceId,
        (refundedOn.get(entry.invoiceId) ?? 0) + (entry.refunded ?? 0),
      )
    }

    const effects = new Map<string, ReturnEffectRow>()
    for (const [invoiceId, returned] of returnedOn) {
      const invoice = invoices.get(invoiceId)
      if (!invoice) continue
      const effect = returnEffectOfInvoice(
        invoice.total,
        invoice.paid,
        returned,
        refundedOn.get(invoiceId) ?? 0,
      )
      const key = `${invoice.customerId}|${invoice.currency}`
      const row = effects.get(key) ?? {
        customerId: invoice.customerId,
        currency: invoice.currency,
        applied: 0,
        credit: 0,
        closedInvoices: 0,
      }
      row.applied = Math.round((row.applied + effect.applied) * 100) / 100
      row.credit = Math.round((row.credit + effect.credit) * 100) / 100
      if (effect.applied > 0 && effect.outstanding <= 0) row.closedInvoices += 1
      effects.set(key, row)
    }
    return [...effects.values()]
  }

  /** A customer's sale returns, wherever the caller has no invoice list yet (the balance). */
  async saleReturnsOfCustomer(workspaceId: string, customerId: string): Promise<PartyReturnRow[]> {
    const invoices = await readAll<{ id: string; currency?: string }>(
      'customer invoices for returns',
      (from, to) =>
        supabase
          .from('invoices')
          .select('id, currency')
          .eq('workspace_id', workspaceId)
          .eq('customer_id', customerId)
          .eq('type', 'sale')
          .neq('status', 'cancelled')
          .order('id', { ascending: true })
          .range(from, to),
    )
    return this.returnsOfInvoices(workspaceId, invoices)
  }

  /** Every line of the given invoices, in chunks of ids and pages of rows. */
  async invoiceLines(workspaceId: string, invoiceIds: string[]) {
    const lines: PartyLineRow[] = []
    for (let i = 0; i < invoiceIds.length; i += 200) {
      const chunk = invoiceIds.slice(i, i + 200)
      lines.push(
        ...(await readAll<PartyLineRow>('invoice lines', (from, to) =>
          supabase
            .from('invoice_items')
            .select('invoice_id, product_id, product_name, unit, unit_label, quantity, total_price')
            .eq('workspace_id', workspaceId)
            .in('invoice_id', chunk)
            .order('id', { ascending: true })
            .range(from, to),
        )),
      )
    }
    return lines
  }
}
