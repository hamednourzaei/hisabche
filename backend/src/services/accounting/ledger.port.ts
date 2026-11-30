// ============================================
// backend/src/services/accounting/ledger.port.ts
//
// The ONLY thing another module may know about the ledger.
//
// Invoicing, payments, inventory and payroll all need to book entries, and
// none of them should know that a sale is a debit to receivables and a credit
// to revenue, let alone which account carries either. They describe what
// happened in accounting terms and hand it over; the core decides whether it
// may be written.
//
// Before this existed, invoice.service.ts built journal rows by hand against
// the literal account codes '1000', '1200', '2000', '4000' and '5000'. A
// business that numbered its chart of accounts differently got no entries at
// all, and silently — the poster returned early on a missing code.
// ============================================

import type { AccountRole } from '@hisabche/validation'

import type { DraftLine } from './accounting.domain'
import type { TenancyContext } from '../tenancy.service'

/** What produced an entry. Part of the idempotency key for automatic posting. */
export type LedgerSourceType =
  | 'invoice'
  | 'payment'
  | 'stock_adjustment'
  | 'payroll'
  // A till session posts once, on close, keyed by the session id — so a
  // close retried after a lost response cannot post the day's takings twice.
  | 'pos_session'
  // A depreciation period. Keyed by (asset, period) so a run six weeks late
  // posts the four entries it owes and no more.
  | 'depreciation'
  // An unrealised exchange difference. Each run reverses the last one.
  | 'fx_revaluation'
  // A backdated cost recalculation. Its own entry, never a rewrite of the
  // entries it corrects.
  | 'cost_repost'
  // Cash moved between a till and the bank. Keyed by the transfer id the client
  // generated once, so a retried transfer posts nothing new.
  | 'till_transfer'
  // What the business started with. Cash: keyed by the id the client made
  // once. Goods: keyed by the product, so a product's opening stock is booked
  // once however many warehouses it sits in.
  | 'opening_capital'
  | 'opening_stock'
  // V58: one production run. Keyed by the work-order id, so a retried
  // completion (or a replay after a lost response) books the run's value
  // transfer once. Materials and finished goods move inside the inventory
  // account, so the entry nets to «inventory up by the labor and overhead
  // the run absorbed».
  | 'manufacturing'
  // P1 (V53): money received before the sale. Keyed by the deposit id, so a
  // retried deposit posts one entry, and the deposit is never booked as revenue.
  | 'order_deposit'
  // V59.1: FX & hawala lifecycle events post book-currency entries atomically.
  | 'fx_trade'
  | 'remittance_payout'
  | 'fx_agent_settlement'
  | 'overhead_allocation'
  | 'manual'
  | 'reversal'

export interface LedgerPostingRequest {
  sourceType: LedgerSourceType
  /** The document this entry accounts for. null only for manual entries. */
  sourceId: string | null
  /** The ACCOUNTING date — the day the event belongs to, not today. */
  date: string
  description: string
  reference?: string | undefined
  lines: DraftLine[]
}

export type LedgerPostingOutcome =
  /** Written. */
  | { status: 'posted'; entryId: string; entryNumber: string }
  /** This document was already booked; nothing was written a second time. */
  | { status: 'already_posted'; entryId: string }
  /**
   * The chart of accounts cannot express this posting yet. Reported rather
   * than thrown, so a shop that has not finished setting up its accounts can
   * still issue invoices — but the caller is told, instead of the failure
   * disappearing into a swallowed catch as it used to.
   */
  | { status: 'skipped'; reason: 'missing_accounts'; missing: AccountRole[] }

export interface LedgerPort {
  /** Book a document. Safe to call twice for the same source. */
  postDocument(ctx: TenancyContext, request: LedgerPostingRequest): Promise<LedgerPostingOutcome>

  /**
   * Reverse whatever a document booked, on `date`. Used when an invoice is
   * cancelled: the original entry stays, and a mirror entry cancels it out.
   */
  reverseDocument(
    ctx: TenancyContext,
    sourceType: LedgerSourceType,
    sourceId: string,
    options: { date?: string | undefined; reason: string },
  ): Promise<LedgerPostingOutcome | { status: 'nothing_to_reverse' }>

  /**
   * What the POSTED entries of these documents put on one account: debits less
   * credits. Read from the ledger itself, so a caller can post the difference
   * between what the books hold and what they should — and a retry posts
   * nothing twice.
   */
  postedOnAccount(
    ctx: TenancyContext,
    sources: ReadonlyArray<{ sourceType: LedgerSourceType; sourceId: string }>,
    accountId: string,
    /** The currency the account is kept in. Omit for the workspace's books currency. */
    currency?: string,
  ): Promise<number>

  /** The account ids behind the roles a caller needs, by role not by code. */
  resolveAccountsByRole(
    ctx: TenancyContext,
    roles: AccountRole[],
  ): Promise<{ accounts: Partial<Record<AccountRole, string>>; missing: AccountRole[] }>

  /**
   * Like `resolveAccountsByRole`, but first creates the standard account for any
   * role that has none. Automatic posting uses this so a workspace with no
   * chart of accounts still gets its entries instead of being silently skipped.
   */
  ensureAccountsForRoles(
    ctx: TenancyContext,
    roles: AccountRole[],
  ): Promise<{ accounts: Partial<Record<AccountRole, string>>; missing: AccountRole[] }>
}
