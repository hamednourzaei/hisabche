// ============================================
// backend/src/services/invoice.service.ts
// Hisabche v3.2 — با JOIN customers + Notification + Activity (full)
// FIXED (v3.2): workspaceId به createActivity اضافه شد (خطای build:
// Property 'workspaceId' is missing in type 'CreateActivityInput').
// از تابع resolveWorkspaceId موجود در همین کلاس استفاده شده تا با
// همان منطقی که برای notification استفاده می‌شود هماهنگ باشد.
//
// ✅ RESOLVED: the duplicate activity noted here is fixed. invoice.routes.ts
// no longer records its own activity for invoice creation — this service is
// the single owner, because it is the only layer that knows the resolved
// party name, the workspace id and the transaction type (sale | purchase).
// ============================================

import { baseCurrencyOf } from './base-currency'
import { documentDayOf } from '../utils/local-day'
import { createHash, randomUUID } from 'node:crypto'
import { PaymentsService, type CreationPaymentWrite } from './payments/payments.service'
import { assertMayUseWarehouse } from './inventory/warehouse-access'
import { supabase } from '../db'
import { rowOf, rowsOf, type DbRow } from '../utils/db-row'
import type { PostgrestError } from '@supabase/supabase-js'
import { holds, sod } from './authorization'
import { creditLimitModeOf, creditLimitOf } from './credit-limit'
import { serializeBy } from '../utils/keyed-lock'
import { scopes } from './authorization/scope.service'
import { OUTSTANDING_OR_FILTER } from './invoices/outstanding.domain'
import { fetchInvoiceSummaryAggregate } from './aggregates/analytics-aggregates'
import { summarizeInvoices, type InvoiceSummaryRow } from './invoices/invoice-list-summary.domain'
import { toBaseQuantity, type ProductUnitOption } from './inventory/unit-conversion.domain'
import { conflicts } from './conflict'
import { detectBreaches } from './pos/negative-stock.domain'
import { wakeJobPoller } from './distributed-work'
import { INVOICE_AFTER_CREATE_JOB, type InvoiceAfterCreate } from './invoice-after-create'
import { netReversal, type MovementRow } from './invoices/stock-reversal.domain'
import { selectAllPages } from '../utils/fetch-all-pages'
import { WorkflowService } from '../services/workflow.service'
import { NotificationService } from '../services/notification.service'
import {
  CreateInvoice,
  UpdateInvoice,
  InvoiceFilters,
  applyPrice,
  computeInvoiceMoney,
  computeItemTotalRounded,
  creationPaymentRequestKey,
  creationPaymentTranches,
  cutLossIssue,
  movesStock,
  quoteGoldItemPrice,
  stockQuantityOfLine,
  type AccountRole,
  type GoldLineSnapshot,
  type InvoiceItem,
} from '@hisabche/validation'
import { roundMajor } from '../utils/money-units'
import { ledger, type DraftLine } from './accounting'
import {
  computePackageDeferrals,
  inBooksCurrency,
  invoiceLedgerLines,
} from './accounting/invoice-posting.domain'
import { costing } from './inventory-costing'
import { rules } from './rules'
import { tax } from './tax'
import { ConflictError, DatabaseError, NotFoundError, isFailedRead } from '../errors/database.error'
import { ValidationError } from '../errors/validation.error'
import { ForbiddenError } from '../errors/auth.error'
import {
  AWAITING_APPROVAL_STATUS,
  decideApproval,
  mayPostDocument,
  type ApprovalOutcome,
} from './workflow/approval-gate.domain'
import { memoryCache } from '../utils/pagination'
import { ActivityService } from './activity.service'
import type { TenancyContext } from './tenancy.service'
import { requireWorkspace } from './tenancy.service'
import { logBusinessEvent } from './event-log.service'
import { WarehouseMapService } from './inventory/warehouse-map.service'
import { latestBuyPrices } from './inventory/buy-price.domain'
import { applyKeyset, decodeCursor, encodeCursor } from '../utils/keyset-cursor'
import { IdempotencyUnavailableError, isMissingIdempotencySupport } from '../utils/client-request'
import {
  InvoiceSellerNotInstalledError,
  isMissingSellerColumn,
  resolveSellerOverride,
} from './invoice-seller'
import { assertWithinLimit } from './plan-limits.service'
import {
  checkVariantBinding,
  checkVariantSalesAvailability,
  countsTowardsInvoiceQuota,
  evaluateCreditLimit,
  lateCostKeyFromDigest,
  type VariantStockRowLike,
} from '@hisabche/validation'

// ============================================
// ✅ OPTIMIZED: فقط ستون‌های مورد نیاز
// ============================================

const INVOICE_LIST_COLUMNS = `
  id, 
  invoice_number, 
  type, 
  customer_id, 
  supplier_id,
  date, 
  due_date, 
  subtotal, 
  discount_total, 
  tax_total,
  total, 
  paid_amount, 
  currency, 
  payment_method, 
  status, 
  created_at,
  updated_at
`

// Nested details are selected with the item, never in a follow-up query —
// N items must not become N+1 round-trips. Ordered so the invoice renders the
// components in the order the user typed them.
const INVOICE_ITEM_DETAILS_COLUMNS = `
  invoice_item_details (
    id, title, quantity, amount, unit, unit_label, weight_grams, sort_order
  )
`

/** Item columns that `docs/unified-sale-purchase-migration.sql` adds. */
const INVOICE_ITEM_UNIT_COLUMNS = 'unit, unit_label, weight_grams, cut_loss_quantity,'

/**
 * Does this error mean "the schema does not have that yet" rather than "the
 * query is wrong"?
 *
 *   42703   — undefined_column (Postgres)
 *   PGRST200 — PostgREST could not find the relationship between two tables
 *
 * Both are what a database that has not run a migration returns for a column
 * or embedded table the code already knows about.
 */
function isMissingSchemaError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  if (error.code === '42703' || error.code === 'PGRST200') return true
  return /does not exist|could not find|schema cache/i.test(error.message ?? '')
}

/**
 * Which optional schema pieces this database actually has.
 *
 * Probed once per process rather than per request: without this, every read
 * would pay a failed round-trip before falling back. Reset is deliberately not
 * exposed — a migration lands with a deploy, and a deploy restarts the process.
 */
const schemaSupport = {
  publicToken: true,
  itemDetails: true,
  itemUnits: true,
  /**
   * Whether the customer embed can name its foreign key explicitly.
   * `customers!fk_invoices_customer` is faster to resolve but depends on the
   * constraint being named exactly that; falling back to the inferred
   * relationship keeps the read working if it is not.
   */
  namedCustomerFk: true,
}

// ============================================

/**
 * Is this document's business date inside [from, to)?
 *
 * ⚠️ A MISSING OR UNPARSEABLE DATE IS , NOT TODAY.
 * The comparison it replaces was a bare  on a nullable column, where
 *  is silently false — so the bug was invisible. Being explicit
 * keeps the same safe answer while saying out loud that it was a decision.
 */
function isOnDay(value: unknown, from: Date, to: Date): boolean {
  if (typeof value !== 'string' || value === '') return false
  const at = new Date(value)
  if (Number.isNaN(at.getTime())) return false
  return at >= from && at < to
}

/**
 * The list filters, stated once. The page query, its count and the summary
 * scan must select the same invoices — a count or a total over a different set
 * than the table is the drift the count query already suffered once.
 */
interface InvoiceFilterable<Q> {
  eq(column: string, value: string): Q
  ilike(column: string, pattern: string): Q
  or(filter: string): Q
  gte(column: string, value: string | number): Q
  lte(column: string, value: string | number): Q
}

function applyInvoiceListFilters<Q extends InvoiceFilterable<Q>>(
  query: Q,
  filters: InvoiceFilters,
): Q {
  let q = query
  if (filters.search) q = q.ilike('invoice_number', `%${filters.search}%`)
  if (filters.type) q = q.eq('type', filters.type)
  if (filters.status) q = q.eq('status', filters.status)
  if (filters.branchId) q = q.eq('branch_id', filters.branchId)
  if (filters.warehouseId) q = q.eq('warehouse_id', filters.warehouseId)
  // H1 — the rule is imported, not restated. See outstanding.domain.ts.
  if (filters.outstanding) q = q.or(OUTSTANDING_OR_FILTER)
  if (filters.partyId)
    q = q.or(`customer_id.eq.${filters.partyId},supplier_id.eq.${filters.partyId}`)
  if (filters.customerId) q = q.eq('customer_id', filters.customerId)
  if (filters.supplierId) q = q.eq('supplier_id', filters.supplierId)
  if (filters.currency) q = q.eq('currency', filters.currency)
  if (filters.dateFrom) q = q.gte('date', filters.dateFrom)
  if (filters.dateTo) q = q.lte('date', filters.dateTo)
  if (filters.minTotal !== undefined) q = q.gte('total', filters.minTotal)
  if (filters.maxTotal !== undefined) q = q.lte('total', filters.maxTotal)
  return q
}

/** What posting an invoice to the ledger actually did. */
export type LedgerPostResult =
  /**
   * `uncostedProducts`: sold lines whose cost could not be drawn from stock
   * layers (stock entered without a purchase). Revenue IS booked; their cost
   * of goods sold is NOT, and the products are named so it can be fixed.
   */
  | { status: 'posted'; uncostedProducts?: string[] | undefined }
  | { status: 'already_posted' }
  | { status: 'nothing_to_post' }
  | { status: 'skipped'; missing: string[] }
  | { status: 'not_postable'; reason: string }

/** A list from a row that may carry it under either key, or not at all. */
/**
 * One component of an invoice line ("گردنبند" → زنجیر / سنگ / اجرت), as the helpers below read it.
 */
/** An invoice as read back: every stored column, plus the customer's name resolved. */
export type InvoiceRecord = DbRow & {
  id: string
  customerName: string | null
  customer: DbRow | null
}

interface InvoiceLineDetail {
  title?: string | undefined
  quantity?: number | undefined
  amount?: number | undefined
  unit?: string | undefined
  unitLabel?: string | null | undefined
  weightGrams?: number | null | undefined
  sortOrder?: number | undefined
}

/**
 * An invoice line as the line helpers read it: the validated request line, or a stored line
 * re-read for an edit or a reversal. Only the fields used here — every one is read and checked
 * where it is used. (13 Nov 2026: these helpers took `any[]`.)
 */
interface InvoiceLine {
  id?: string | undefined
  productId?: string | null | undefined
  variantId?: string | null | undefined
  productName?: string | undefined
  quantity: number
  unit?: string | undefined
  unitLabel?: string | null | undefined
  weightGrams?: number | null | undefined
  /**
   * «پرت برش» — what left the shelf with this line and was not sold (WP-03).
   * In the line's unit. Stock and cost of goods sold read it; money never does.
   */
  cutLossQuantity?: number | null | undefined
  unitPrice?: number | undefined
  discount?: number | undefined
  totalPrice?: number | undefined
  notes?: string | null | undefined
  details?: InvoiceLineDetail[] | undefined
  goldSnapshot?: GoldLineSnapshot | undefined
  warehouseId?: string | null | undefined
  categoryId?: string | null | undefined
}

/** A stored value as text, or null when absent. */
function textOrNull(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value)
}

/** A stored line (either naming) as the line helpers read it. */
function storedLine(item: DbRow): InvoiceLine {
  const details = Array.isArray(item.details) ? (item.details as InvoiceLineDetail[]) : undefined
  return {
    ...(item.id === undefined || item.id === null ? {} : { id: String(item.id) }),
    productId: textOrNull(item.productId ?? item.product_id),
    variantId: textOrNull(item.variantId ?? item.variant_id),
    warehouseId: textOrNull(item.warehouseId ?? item.warehouse_id),
    quantity: Number(item.quantity) || 0,
    // A re-read line carries its cut loss so a late cost posting consumes the
    // same units the sale did (WP-03).
    cutLossQuantity: Number(item.cutLossQuantity ?? item.cut_loss_quantity) || 0,
    ...(item.unitPrice !== undefined || item.unit_price !== undefined
      ? { unitPrice: Number(item.unitPrice ?? item.unit_price) || 0 }
      : {}),
    discount: Number(item.discount) || 0,
    ...(details ? { details } : {}),
  }
}

/**
 * The ledger key of the cost a sale was given after it was posted.
 *
 * ⚠️ A UUID, derived from the invoice id. `journal_entries.source_id` is a
 * uuid column: a readable key like «invoice:<id>:late-cost» is refused by
 * Postgres, and the in-memory test database accepts it without a word. The
 * same invoice always yields the same key, which is what makes the entry
 * idempotent and lets a deletion find it.
 */
export function lateCostKey(invoiceId: string): string {
  const hex = createHash('sha256').update(`late-cost:${invoiceId}`).digest('hex')
  return lateCostKeyFromDigest(hex)
}

/** Shelves: only the purchase auto-fill is used here. */
const shelves = new WarehouseMapService()

export interface CreateInvoiceOptions {
  clientRequestId?: string | null
  isImport?: boolean | undefined
  isSystemGenerated?: boolean | undefined
  /**
   * Why a person with `credit.override` is letting this sale past the customer's credit limit (V53 OD-3).
   * Without a reason — or without the permission — a sale over the limit is refused.
   */
  creditOverrideReason?: string | null | undefined
}

export class InvoiceService {
  private workflowService: WorkflowService
  private notificationService: NotificationService
  private activityService: ActivityService
  /**
   * T9 — the only writer of settlement. Invoice creation asks THIS to record
   * money; it never writes `paid_amount` itself.
   */
  private payments: PaymentsService

  constructor() {
    this.workflowService = new WorkflowService()
    this.notificationService = new NotificationService()
    this.activityService = new ActivityService()
    this.payments = new PaymentsService()
  }

  // ─── ✅ تابع دریافت نام نمایشی کاربر ──────────────────────────────────
  private async getUserDisplayName(userId: string): Promise<string> {
    try {
      // 1. از جدول profiles
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('full_name, display_name')
        .eq('id', userId)
        .maybeSingle()

      if (!profileError) {
        if (profile?.full_name) return profile.full_name
        if (profile?.display_name) return profile.display_name
      }

      // 2. از جدول users (اگر وجود دارد)
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('email, raw_user_meta_data')
        .eq('id', userId)
        .maybeSingle()

      if (!userError && user) {
        if (user.raw_user_meta_data?.full_name) {
          return user.raw_user_meta_data.full_name
        }
        if (user.email) {
          return user.email.split('@')[0] || user.email
        }
      }

      // 3. Fallback: 8 کاراکتر اول userId
      return userId.slice(0, 8)
    } catch (error) {
      console.error(`[InvoiceService] Error getting user name for ${userId}:`, error)
      return userId.slice(0, 8)
    }
  }

  // ─── ✅ دریافت workspaceId ──────────────────────────────────────────────
  //
  // ⚠️ SECURITY — this used to end `?? userId`, handing back the USER's id as
  // a workspace id. That is a fabricated tenancy boundary living in the same
  // UUID space as real workspace ids, and it was written onto activity and
  // notification rows.
  //
  // It now delegates to requireWorkspace(), the single resolver, which fails
  // closed: no membership throws rather than inventing one, revoked and
  // suspended members are excluded, and a multi-workspace user is refused
  // rather than silently assigned whichever row PostgreSQL returned first.
  //
  // This private helper remains only for the call sites in this file that
  // still take a bare userId. As each is converted to accept a TenancyContext
  // from the route, it goes away.
  private async resolveWorkspaceId(userId: string): Promise<string> {
    const ctx = await requireWorkspace(userId)
    return ctx.workspaceId
  }

  // ─── List Invoices — با JOIN customers ───
  async list(ctx: TenancyContext, filters: InvoiceFilters) {
    const { workspaceId } = ctx
    const {
      search,
      type,
      status,
      customerId,
      supplierId,
      partyId,
      currency,
      dateFrom,
      dateTo,
      outstanding,
      minTotal,
      maxTotal,
      includeSummary,
      limit = 20,
      cursor,
      page = 1,
      sortBy = 'created_at',
      sortDirection = 'desc',
    } = filters

    const cacheKey = `invoices:${workspaceId}:${JSON.stringify(filters)}`
    const cached = await memoryCache.get(cacheKey)
    if (cached) return cached

    const maxLimit = Math.min(limit, 100)
    const fetchLimit = maxLimit + 1

    let query = supabase
      .from('invoices')
      .select(
        `
        id,
        invoice_number,
        type,
        customer_id,
        supplier_id,
        date,
        due_date,
        subtotal,
        discount_total,
        tax_total,
        total,
        paid_amount,
        currency,
        payment_method,
        status,
        created_at,
        updated_at,
        public_token,
        customer:customers!fk_invoices_customer (
          id,
          full_name,
          phone,
          email
        ),
        supplier:suppliers!invoices_supplier_id_fkey (
          id,
          name,
          phone,
          email
        ),
        invoice_items ( quantity )
      `,
      )
      .eq('workspace_id', workspaceId)
      .order(sortBy, { ascending: sortDirection === 'asc' })
      // Tiebreak: the keyset cursor is (sort value, id).
      .order('id', { ascending: sortDirection === 'asc' })

    const keyset = cursor ? decodeCursor(cursor, sortBy) : null

    // ✅ FIX: رابط کاربری فاکتورها صفحه‌محور است (قبلی/بعدی + «۱ / ۳») و
    // پارامتر page را می‌فرستد، ولی این سرویس فقط cursor را می‌شناخت و page
    // را کاملاً نادیده می‌گرفت — یعنی هر بار همان صفحه‌ی اول برمی‌گشت و
    // دکمه‌های صفحه‌بندی هیچ کاری نمی‌کردند. حالا وقتی cursor نباشد از
    // offset استفاده می‌شود. (cursor برای مصرف‌کننده‌های infinite-scroll
    // دست‌نخورده باقی می‌ماند.)
    if (!keyset && page > 1) {
      const offset = (page - 1) * maxLimit
      query = query.range(offset, offset + maxLimit)
    } else {
      query = query.limit(fetchLimit)
    }

    query = applyInvoiceListFilters(query, filters)

    if (keyset) query = applyKeyset(query, sortBy, sortDirection, keyset)

    // ✅ FIX: کوئری شمارش هیچ‌کدام از فیلترها را اعمال نمی‌کرد و همیشه کل
    // فاکتورهای کاربر را می‌شمرد؛ در نتیجه با فیلتر/جستجو تعداد صفحات
    // («۱ / ۳») غلط می‌شد و کاربر به صفحه‌هایی می‌رفت که خالی بودند.
    // وقتی فیلتری فعال است از شمارش دقیق استفاده می‌شود چون تخمین
    // (estimated) برای زیرمجموعه‌های فیلترشده قابل اتکا نیست.
    const hasFilters =
      Boolean(
        search ||
        type ||
        status ||
        outstanding ||
        customerId ||
        supplierId ||
        partyId ||
        currency ||
        dateFrom ||
        dateTo,
      ) ||
      minTotal !== undefined ||
      maxTotal !== undefined

    let countQuery = supabase
      .from('invoices')
      .select('id', { count: hasFilters ? 'exact' : 'estimated', head: true })
      .eq('workspace_id', workspaceId)

    if (search) countQuery = countQuery.ilike('invoice_number', `%${search}%`)
    if (type) countQuery = countQuery.eq('type', type)
    if (status) countQuery = countQuery.eq('status', status)
    // Same filter on the count, or the pager offers pages the list cannot fill.
    if (outstanding) countQuery = countQuery.or(OUTSTANDING_OR_FILTER)
    if (partyId) countQuery = countQuery.or(`customer_id.eq.${partyId},supplier_id.eq.${partyId}`)
    if (customerId) countQuery = countQuery.eq('customer_id', customerId)
    if (supplierId) countQuery = countQuery.eq('supplier_id', supplierId)
    if (currency) countQuery = countQuery.eq('currency', currency)
    if (dateFrom) countQuery = countQuery.gte('date', dateFrom)
    if (dateTo) countQuery = countQuery.lte('date', dateTo)
    if (minTotal !== undefined) countQuery = countQuery.gte('total', minTotal)
    if (maxTotal !== undefined) countQuery = countQuery.lte('total', maxTotal)

    const [queryResult, countResult, summary] = await Promise.all([
      query,
      countQuery,
      includeSummary ? this.summarizeList(workspaceId, filters) : Promise.resolve(undefined),
    ])

    const { data, error } = queryResult
    if (error) {
      console.error('Invoice list error:', error)
      throw new DatabaseError('Failed to fetch invoices', error)
    }

    const hasMore = (data?.length || 0) > maxLimit
    const items = hasMore ? data.slice(0, maxLimit) : data
    const last =
      items && items.length > 0 ? (items[items.length - 1] as Record<string, unknown>) : null
    const nextCursor = hasMore && last ? encodeCursor(last, sortBy) : null

    const invoices = rowsOf(items).map((inv) => {
      const party = this.partyOf(inv)
      return {
        ...inv,
        customerName: party.name,
        customer: party.party,
        itemsSent: rowsOf(inv.invoice_items).reduce((sum, i) => sum + (Number(i.quantity) || 0), 0),
      }
    })

    const result = {
      invoices,
      nextCursor,
      hasMore,
      total: countResult.count || 0,
      limit: maxLimit,
      // Additive, and only when asked: every other caller of this list keeps
      // the exact response it had, and does not pay for a full scan.
      ...(summary ? { summary } : {}),
    }

    await memoryCache.set(cacheKey, result, 60)
    return result
  }

  /**
   * The stat-card figures over EVERY invoice matching the filters.
   *
   * Paged through in ordered 1000-row pages rather than one unbounded select:
   * PostgREST caps a response at its max-rows setting and returns the short
   * page without an error, which would bring back exactly the silent
   * truncation this exists to remove. See invoice-list-summary.domain.ts.
   */
  private async summarizeList(workspaceId: string, filters: InvoiceFilters) {
    const PAGE = 1000
    const rows: InvoiceSummaryRow[] = []

    for (let from = 0; ; from += PAGE) {
      let pageQuery = supabase
        .from('invoices')
        .select('total, status, date, created_at, currency')
        .eq('workspace_id', workspaceId)
        .order('id', { ascending: true })
        .range(from, from + PAGE - 1)
      pageQuery = applyInvoiceListFilters(pageQuery, filters)
      const { data: page, error } = await pageQuery

      if (error) throw new DatabaseError('Failed to summarize invoices', error)

      rows.push(...((page ?? []) as InvoiceSummaryRow[]))
      if (!page || page.length < PAGE) break
    }

    return summarizeInvoices(rows, new Date())
  }

  /**
   * Turn off the one optional schema piece the error is complaining about.
   *
   * Returns false when there is nothing left to drop, which ends the retry
   * loop and lets the real error surface rather than spinning.
   */
  private degradeSchemaSupport(error: { message?: string }): boolean {
    const message = error.message ?? ''

    if (schemaSupport.publicToken && /public_token/.test(message)) {
      schemaSupport.publicToken = false
      console.warn('[InvoiceService] public_token missing — run invoice-public-share-migration.sql')
      return true
    }

    if (schemaSupport.itemDetails && /invoice_item_details/.test(message)) {
      schemaSupport.itemDetails = false
      console.warn(
        '[InvoiceService] invoice_item_details missing — run unified-sale-purchase-migration.sql. ' +
          'Nested line-item details will not be returned until it is applied.',
      )
      return true
    }

    if (
      schemaSupport.itemUnits &&
      /unit_label|weight_grams|cut_loss_quantity|\bunit\b/.test(message)
    ) {
      schemaSupport.itemUnits = false
      console.warn(
        '[InvoiceService] item unit columns missing — run unified-sale-purchase-migration.sql ' +
          'and docs/line-cut-loss-01-migration.sql. ' +
          'Units, weights and cut losses will not be returned until they are applied.',
      )
      return true
    }

    if (schemaSupport.namedCustomerFk && /fk_invoices_customer|customers/.test(message)) {
      schemaSupport.namedCustomerFk = false
      console.warn(
        '[InvoiceService] fk_invoices_customer not resolvable — falling back to the inferred ' +
          'customer relationship. Check the foreign key name on invoices.customer_id.',
      )
      return true
    }

    // Unrecognised schema error: drop everything optional once, then give up.
    if (
      schemaSupport.publicToken ||
      schemaSupport.itemDetails ||
      schemaSupport.itemUnits ||
      schemaSupport.namedCustomerFk
    ) {
      schemaSupport.publicToken = false
      schemaSupport.itemDetails = false
      schemaSupport.itemUnits = false
      schemaSupport.namedCustomerFk = false
      console.warn(
        '[InvoiceService] unrecognised schema error, dropping optional columns:',
        message,
      )
      return true
    }

    return false
  }

  /**
   * Column list for a single invoice, built from what this database actually
   * has.
   *
   * Every optional piece here is added by a migration that may not have run on
   * a given environment yet: `public_token` by the public-share migration,
   * and the item unit columns plus `invoice_item_details` by the unified
   * sale/purchase migration. Selecting a column Postgres does not have is an
   * error, not an empty result — so an un-migrated database made this method
   * throw NotFound for invoices that plainly exist.
   */
  private invoiceSelect(): string {
    const itemColumns = `
          id,
          invoice_id,
          product_id,
          product_name,
          quantity,
          ${schemaSupport.itemUnits ? INVOICE_ITEM_UNIT_COLUMNS : ''}
          unit_price,
          discount,
          total_price,
          notes
          ${schemaSupport.itemDetails ? `,${INVOICE_ITEM_DETAILS_COLUMNS}` : ''}
    `

    return `
        ${schemaSupport.publicToken ? 'public_token,' : ''}
        id,
        invoice_number,
        type,
        customer_id,
        supplier_id,
        date,
        due_date,
        subtotal,
        discount_total,
        tax_total,
        total,
        paid_amount,
        currency,
        payment_method,
        status,
        notes,
        reference,
        user_id,
        created_at,
        updated_at,
        customer:customers${schemaSupport.namedCustomerFk ? '!fk_invoices_customer' : ''} (
          id,
          full_name,
          phone,
          email,
          address
        ),
        supplier:suppliers!invoices_supplier_id_fkey (
          id,
          name,
          phone,
          email,
          address
        ),
        invoice_items (${itemColumns})
      `
  }

  /**
   * The party on an invoice, whichever side it belongs to.
   *
   * A purchase names a supplier; a sale names a customer. The read path used to
   * resolve only `customers`, so a purchase's name, phone and print header were
   * blank even though `supplier_id` was set. A document has exactly ONE party,
   * so both are mapped into the existing `customer` field the screens already
   * read — no second naming engine, and a purchase prints like any other
   * document.
   */
  private partyOf(invoice: DbRow): { name: string | null; party: DbRow | null } {
    const customer = rowOf(invoice.customer)
    if (customer) {
      return {
        name: customer.full_name ? String(customer.full_name) : null,
        party: customer,
      }
    }

    const supplier = rowOf(invoice.supplier)
    if (!supplier) return { name: null, party: null }
    const name = supplier.name ? String(supplier.name) : null
    return { name, party: name ? { ...supplier, full_name: name } : supplier }
  }

  // ─── Get Invoice By ID ───
  async getById(id: string, ctx: TenancyContext): Promise<InvoiceRecord> {
    const { workspaceId } = ctx
    // The select string is built at runtime, so Supabase cannot infer a row
    // type from it — same reason the previous implementation used `any` here.
    const read = async (): Promise<{ data: DbRow | null; error: PostgrestError | null }> =>
      supabase
        .from('invoices')
        .select(this.invoiceSelect())
        .eq('id', id)
        .eq('workspace_id', workspaceId)
        .single()

    let { data, error } = await read()

    // A schema error means this database is behind on a migration, not that
    // the invoice is missing. Narrow what we ask for, remember it for the rest
    // of the process, and retry — degraded data beats a 404 on a record that
    // exists, and beats a 500 on a create that already succeeded.
    while (error && isMissingSchemaError(error) && this.degradeSchemaSupport(error)) {
      ;({ data, error } = await read())
    }

    if (isFailedRead(error)) throw new DatabaseError('Failed to read invoice', error)
    if (!data) {
      throw new NotFoundError('Invoice')
    }

    const party = this.partyOf(data)
    return {
      ...data,
      id: String(data.id),
      customerName: party.name,
      customer: party.party,
    }
  }

  // ─── Get Invoice for public (unauthenticated) read-only view ─────────────
  // ⚠️ Looked up by `public_token` (unguessable uuid), NEVER by the
  // sequential/primary `id` — that would let anyone enumerate every
  // invoice by iterating ids. Only returns the fields InvoiceDocument
  // needs; no user_id / internal fields are exposed.
  //
  // Graceful fallback: until docs/invoice-public-share-migration.sql is
  // run, the `public_token` column doesn't exist yet. Postgres returns
  // error code 42703 (undefined_column) in that case — we catch it and
  // fall back to treating the given token as the raw invoice `id`
  // instead, so the feature still works (just with a guessable link)
  // until the migration lands.
  async getPublicByToken(token: string) {
    const columns = `
      id,
      public_token,
      invoice_number,
      date,
      due_date,
      subtotal,
      discount_total,
      tax_total,
      total,
      paid_amount,
      currency,
      status,
      notes,
      customer:customers!fk_invoices_customer ( full_name, phone, email, address ),
      supplier:suppliers!invoices_supplier_id_fkey ( name, phone, email, address ),
      invoice_items (
        id, product_name, quantity, unit, unit_label, weight_grams,
        unit_price, discount, total_price,
        ${INVOICE_ITEM_DETAILS_COLUMNS}
      )
    `

    const { data, error } = await supabase
      .from('invoices')
      .select(columns)
      .eq('public_token', token)
      .single()

    if (error && (error.code === '42703' || /public_token/.test(error.message || ''))) {
      // ⚠️ SECURITY — there was a fallback here that retried the lookup as
      // `.eq('id', token)` when the `public_token` column was missing.
      //
      // This route is UNAUTHENTICATED by design. Its entire safety argument is
      // that an invoice can only be reached through an unguessable share
      // token — invoice-public.routes.ts says so in its header. The fallback
      // turned it into "any invoice, by its id, with no authentication and no
      // workspace": exactly the enumeration the design claims to prevent. A
      // database that had not run the migration silently published every
      // invoice on the platform.
      //
      // It now fails closed. An unmigrated database serves no public invoices,
      // which is the right outcome — the feature is unavailable, not unsafe.
      console.error(
        '[InvoiceService] public_token column is missing — public invoice links are ' +
          'disabled until the migration runs. Refusing to fall back to id lookup.',
      )
      throw new NotFoundError('Invoice')
    }

    if (isFailedRead(error)) throw new DatabaseError('Failed to read invoice', error)
    if (!data) {
      throw new NotFoundError('Invoice')
    }

    return {
      id: data.id,
      invoiceNumber: data.invoice_number,
      date: data.date,
      dueDate: data.due_date,
      subtotal: data.subtotal,
      discountTotal: data.discount_total,
      taxTotal: data.tax_total,
      total: data.total,
      paidAmount: data.paid_amount,
      currency: data.currency,
      status: data.status,
      notes: data.notes,
      customer: this.partyOf(data).party,
      items: data.invoice_items || [],
    }
  }

  // ─── Create Invoice ──────────────────────────────────────────────────────
  /**
   * `branchId` is the branch the request resolved to, or null for a business
   * with no branches — which is most of them. It is stamped on the invoice so
   * a two-shop business can ask how each shop did; it is NOT a security
   * boundary, and it never widens what the workspace already authorized.
   */
  /** The invoice a keyed request already created, scoped to the workspace. */
  private async findByClientRequestId(workspaceId: string, clientRequestId: string) {
    const { data, error } = await supabase
      .from('invoices')
      .select(INVOICE_LIST_COLUMNS)
      .eq('workspace_id', workspaceId)
      .eq('client_request_id', clientRequestId)
      .maybeSingle()
    if (error) {
      if (isMissingIdempotencySupport(error)) throw new IdempotencyUnavailableError('invoice')
      throw new DatabaseError('Failed to look up the request', error)
    }
    const row = rowOf(data)
    // A COPY: `Object.assign(row, …)` mutated the object the client returned and broke the
    // write that followed (13 Nov 2026, invoice-line-total-derived).
    return row ? { ...row, id: String(row.id) } : null
  }

  /**
   * The customer named on an invoice, read in THIS workspace — or a refusal.
   *
   * ⚠️ BEFORE ANYTHING IS WRITTEN. This check used to sit after the invoice,
   * its items and the stock movements, and «compensated» a miss with a DELETE
   * (forbidden: supabase-js has no transactions). The tenancy filter is the
   * point: without it any customer id could be attached — a cross-workspace
   * write that also leaked the other shop's customer name.
   */
  private async verifiedCustomerName(
    workspaceId: string,
    customerId: string | null,
  ): Promise<string | null> {
    if (!customerId) return null
    const { data: customer } = await supabase
      .from('customers')
      .select('full_name')
      .eq('id', customerId)
      .eq('workspace_id', workspaceId)
      .maybeSingle()
    if (!customer) throw new NotFoundError('Customer')
    return (customer as { full_name: string }).full_name
  }

  private async verifiedSupplierName(
    workspaceId: string,
    supplierId: string | null,
  ): Promise<string | null> {
    if (!supplierId) return null
    const { data: supplier } = await supabase
      .from('suppliers')
      .select('name')
      .eq('id', supplierId)
      .eq('workspace_id', workspaceId)
      .maybeSingle()
    if (!supplier) throw new NotFoundError('Supplier')
    return (supplier as { name: string }).name
  }

  /**
   * V53 OD-3 — the credit check and the invoice that raises the debt are
   * ordered per customer.
   *
   * Across backend instances the guarantee is the database's: `assert_customer_credit`
   * (docs/credit-concurrency-01/02/03) takes an advisory lock per customer and
   * reads the receivable inside that lock. `serializeBy` below is only a
   * same-instance shortcut, so one instance does not queue work the database
   * would serialise anyway.
   *
   * ⚠️ When that function is missing, the fallback cannot order two instances.
   * In `block` mode a limited sale is therefore REFUSED (fail closed) instead
   * of being allowed on a guarantee that does not exist.
   */
  async create(
    ctx: TenancyContext,
    data: CreateInvoice,
    branchId: string | null = null,
    options: CreateInvoiceOptions = {},
  ) {
    const customerId = data.customerId ?? null
    if (!customerId || (data.type ?? 'sale') !== 'sale') {
      return this.createUnserialized(ctx, data, branchId, options)
    }
    return serializeBy(`invoice-credit:${ctx.workspaceId}:${customerId}`, () =>
      this.createUnserialized(ctx, data, branchId, options),
    )
  }

  private async createUnserialized(
    ctx: TenancyContext,
    data: CreateInvoice,
    branchId: string | null,
    options: CreateInvoiceOptions,
  ) {
    const { workspaceId, userId } = ctx
    const clientRequestId = options.clientRequestId ?? null
    // Multi-warehouse: an invoice may name the warehouse its goods move in.
    const invoiceWarehouseId = (data as { warehouseId?: string | null }).warehouseId ?? null
    // ═══════════════════════════════════════════════════════════════════════
    // ⚠️ A REPLAYED REQUEST RETURNS THE INVOICE IT ALREADY CREATED.
    //
    // The mobile outbox resends a queued sale with the same key until it sees
    // a response. Without this, a request whose RESPONSE was lost created the
    // sale again on every retry. Checked before the invoice number is taken
    // and before anything is written.
    // ═══════════════════════════════════════════════════════════════════════
    if (clientRequestId) {
      const existing = await this.findByClientRequestId(workspaceId, clientRequestId)
      if (existing) {
        await this.finishReplayedInvoice(ctx, String(existing.id), data, clientRequestId)
        return { ...existing, idempotentReplay: true }
      }
    }

    // Read AFTER a replayed request has been answered (a replay reads nothing
    // more and writes nothing), and BEFORE a number is taken: an invoice that
    // is going to be refused must not use one up.
    // ═══════════════════════════════════════════════════════════════════════
    // ⚠️ THE MONEY IS DERIVED FROM THE LINES BEFORE ANYTHING IS WRITTEN.
    //
    // `subtotal`, `discount_total`, `tax_total` and `total` used to be taken
    // straight from the request body, and `createAccountingEntries` booked the
    // ledger from that same `total`. Nothing recomputed the header.
    //
    // A request carrying items worth 5,000,000 and `"total": 1` therefore
    // removed the full stock, consumed the full cost layers, and booked
    // revenue of ONE — with COGS computed from the real consumed cost, making
    // the journal entry a guaranteed loss and the receivable wrong by the
    // difference. `"total": 0` was worse still: `createAccountingEntries`
    // returns early on a non-positive total, so the goods left the shelf and
    // nothing at all was booked.
    //
    // `computeInvoiceMoney` uses the same arithmetic as the grid's own
    // `summarize`, so the figure a person approved on screen is the figure
    // their books carry.
    //
    // ⚠️ THE CURRENCY IS SETTLED FIRST (owner decision F2-01, 19 Oct 2026).
    //
    // The rule rounds EVERY LINE to the invoice currency's smallest unit before
    // adding them up, so the total foots to the printed lines. That needs the
    // currency — named by the request, or the one this business keeps its books
    // in. This is the one read that cannot join the group below, because the
    // group also needs `money.total`; the other four still run together.
    // ═══════════════════════════════════════════════════════════════════════
    // Who sold it (owner decision, 12 Nov 2026): the issuer, unless the form
    // named another member — proven here, before a number is taken. Only the
    // override is stored; nothing is written when the issuer sold it.
    const sellerOverride = await resolveSellerOverride(ctx, data.sellerUserId)
    const booksCurrency = await baseCurrencyOf(workspaceId)
    const bookCurrency = data.currency || booksCurrency
    // ═══════════════════════════════════════════════════════════════════════
    // ⚠️ THE LINES ARE DERIVED ONCE, HERE, AND EVERY LATER STEP USES THEM.
    //
    // The header was already derived from the lines; the LINES were not. A
    // request could carry a header that footed and items that did not:
    // `invoice_items.total_price` was written from the request body
    // (`item.totalPrice || …`), and it is the figure the profit report, a
    // purchase's cost layer and the printed invoice all read. Its own
    // `totalPrice` is now recomputed from quantity, unitPrice, discount and
    // components, in the invoice's currency, and the request's value is
    // discarded — rule 3: the server derives the amount from the lines.
    //
    // The array is built ONCE so the header, the stored lines, the stock
    // movements and the cost layers cannot disagree about a cent.
    // ═══════════════════════════════════════════════════════════════════════
    const lines = this.withDerivedLineTotals(data.items ?? [], bookCurrency)
    // WP-03 — «پرت برش» is a SALE-side measurement. A purchase's goods arrive
    // intact and a piece is not cut; either one is refused before anything is
    // written, with the reason, rather than stored as a number nobody can act on.
    this.assertCutLoss(String(data.type ?? 'sale'), lines)
    const money = computeInvoiceMoney({
      items: lines,
      discountTotal: data.discountTotal,
      taxRate: data.taxRate,
      taxTotal: data.taxTotal,
      currency: bookCurrency,
    })

    const isPurchase = (data.type ?? 'sale') === 'purchase'
    // ⚠️ ONE PARTY, AND IT MUST BE THE RIGHT ONE.
    //
    // The guard used to refuse only when the wrong id was present and the right
    // one was missing. A purchase carrying BOTH ids passed: the header stored
    // `customer_id` beside `supplier_id`, so a supplier document appeared on a
    // customer's statement and could be settled by that customer's money. The
    // party is decided by `type`; any id from the other side is a mistake the
    // server refuses rather than a field it quietly drops.
    if (isPurchase && data.customerId) {
      throw new ValidationError('INVOICE_PARTY_WRONG_ROLE')
    }
    if (!isPurchase && data.supplierId) {
      throw new ValidationError('INVOICE_PARTY_WRONG_ROLE')
    }

    // ⚠️ SPEED (14 Oct): these reads do not depend on each other, and each is a
    // round trip to a database on another continent — run one after another
    // they made a single sale take ten seconds on the live site. Together they
    // cost one round trip. Nothing is written until every one has passed, and
    // the invoice number is still taken only after them.
    const [, customerName, approvalOutcome] = await Promise.all([
      (async () => {
        if (!invoiceWarehouseId) return
        await this.assertInvoiceWarehouse(workspaceId, invoiceWarehouseId)
        // …and be one this member's branches include. A seller of one branch does
        // not sell off another branch's shelves by naming its warehouse.
        await assertMayUseWarehouse(ctx, invoiceWarehouseId)
      })(),
      isPurchase
        ? this.verifiedSupplierName(workspaceId, data.supplierId ?? null)
        : this.verifiedCustomerName(workspaceId, data.customerId ?? null),
      // Only the DECISION — workflow instances start after the document exists.
      this.decideApprovalRoute(ctx, money.total, {
        type: data.type,
        currency: data.currency,
        customerId: data.customerId ?? null,
        // V61 decision 2: a threshold is one number in the books' currency —
        // «above 50,000» must catch a USD invoice worth that much too. A
        // foreign invoice without a rate has no book total (and is refused
        // below for the missing rate anyway).
        totalInBook:
          bookCurrency === booksCurrency
            ? money.total
            : Number((data as { exchangeRate?: number }).exchangeRate) > 0
              ? money.total * Number((data as { exchangeRate?: number }).exchangeRate)
              : undefined,
      }),
      // The plan's invoice ceiling — checked against the usage policy.
      // An import or system-generated invoice (late fee) does not count and is
      // never refused by the quota ceiling.
      (async () => {
        const counts = countsTowardsInvoiceQuota({
          type: data.type,
          status: (data as { status?: string }).status,
          isImport: Boolean(options.isImport || options.clientRequestId?.startsWith('mig-inv-')),
          isSystemGenerated: Boolean(
            options.isSystemGenerated ||
            options.clientRequestId?.includes('late_fee') ||
            options.clientRequestId?.includes('ingested_document'),
          ),
          clientRequestId,
        })
        if (counts) {
          await assertWithinLimit(workspaceId, 'invoices')
        }
      })(),
    ])

    // ─── ANOTHER CURRENCY NEEDS ITS RATE (13 October) ────────────────────────
    //
    // The ledger and the cost layers are kept in ONE currency. An invoice in
    // another one used to be booked figure for figure — ten units of gold
    // bought in toman entered the stock, the cost and the books as afghani.
    // So such an invoice says what one unit of its currency was worth in the
    // books currency that day, or it is not recorded at all.
    const exchangeRate =
      bookCurrency === booksCurrency ? 1 : Number((data as { exchangeRate?: number }).exchangeRate)
    if (!(exchangeRate > 0) || !Number.isFinite(exchangeRate)) {
      throw new ValidationError('INVOICE_EXCHANGE_RATE_REQUIRED')
    }
    // The rate is frozen ON the invoice (later postings read it back). A
    // database that cannot hold it cannot take a foreign-currency invoice.
    // The till named for this invoice's cash is asked NOW. A closed till found
    // only after the invoice was written would leave an invoice whose money
    // was said to be taken and is in no drawer.
    const tillCash = this.cashPaidAtCreation(data)
    const [canStoreRate] = await Promise.all([
      exchangeRate !== 1 ? this.canStoreExchangeRate() : Promise.resolve(true),
      data.tillSessionId && tillCash > 0
        ? this.payments.assertTillTakes(ctx, data.tillSessionId, {
            method: 'cash',
            amount: tillCash,
            currency: bookCurrency,
            rate: exchangeRate,
          })
        : Promise.resolve(),
    ])
    if (!canStoreRate) throw new ConflictError('INVOICE_EXCHANGE_RATE_NOT_CONFIGURED')

    // ═══════════════════════════════════════════════════════════════════════
    // ⚠️ THE CUSTOMER IS VERIFIED BEFORE ANYTHING IS WRITTEN.
    //
    // This check used to sit AFTER the invoice row, its items, their details
    // and `batchUpdateStock` had all been written — and on a miss it ran
    //
    //     await supabase.from('invoices').delete()...
    //
    // So `POST /api/invoices` with a valid product and a `customerId` from
    // another workspace deducted the stock, wrote `stock_movements` rows
    // pointing at the invoice, consumed the cost layers, and then deleted the
    // invoice. The movements' `reference_id` pointed at a row that no longer
    // existed, the goods were gone with no document explaining where, and the
    // consumed layers were never released.
    //
    // The compensating DELETE is also forbidden outright by this codebase's
    // fourth rule: supabase-js has no transactions, so it is not a rollback —
    // it is a second write that can fail on its own.
    //
    // Validating first makes all of that unreachable. Nothing to compensate.
    // ═══════════════════════════════════════════════════════════════════════
    // ⚠️ AN AMOUNT OWED NEEDS SOMEBODY WHO OWES IT (14 Oct). A sale with no
    // customer and nothing paid was accepted on the live site (INV-000084):
    // a receivable that belongs to nobody, which no statement can show and
    // nobody can be asked for. A cash sale with no customer is still fine —
    // only the part left owing needs a name. Checked before anything is read
    // or written, and before a number is used up.
    if (isPurchase) {
      if (!data.supplierId && this.paidAtCreation(data) < money.total - 0.000001) {
        throw new ValidationError('INVOICE_CREDIT_NEEDS_PARTY')
      }
    } else {
      if (!data.customerId && this.paidAtCreation(data) < money.total - 0.000001) {
        throw new ValidationError('INVOICE_CREDIT_NEEDS_PARTY')
      }
    }

    // ─── THE CUSTOMER'S CREDIT LIMIT (V53 OD-3 = C) ─────────────────────────
    //
    // The rule the invoice builder already calls, now enforced where it cannot be skipped: a sale that would
    // take the customer past the limit is refused in `block` mode unless someone holding `credit.override`
    // lets it through with a stated reason — which is then written to the invoice's history. Checked before a
    // number is used up and before anything is written.
    const creditOverride = isPurchase
      ? null
      : await this.assertWithinCreditLimit(ctx, {
          customerId: data.customerId ?? null,
          type: data.type ?? 'sale',
          owing: Math.max(0, money.total - this.paidAtCreation(data)) * exchangeRate,
          currency: bookCurrency,
          skip: Boolean(
            options.isImport ||
            options.isSystemGenerated ||
            options.clientRequestId?.startsWith('mig-inv-') ||
            options.clientRequestId?.includes('late_fee') ||
            options.clientRequestId?.includes('ingested_document'),
          ),
          overrideReason: options.creditOverrideReason ?? null,
        })

    // A new line names its variant when the product has them (V53 P2); a historical document is never re-checked.
    await this.assertVariantBindings(ctx.workspaceId, lines)

    const invoiceNumber = await this.generateInvoiceNumber()

    // ═══════════════════════════════════════════════════════════════════════
    // ⚠️ APPROVAL IS DECIDED BEFORE THE STOCK MOVES, NOT AFTER.
    //
    // This decision used to run AFTER the items block — which had already
    // called `batchUpdateStock`. So an invoice a rule routed to approval moved
    // the stock once at creation and `postApprovedInvoice` moved it AGAIN at
    // approval: a ten-unit sale removed twenty units, leaving two
    // `stock_movements` rows against one invoice and the ledger's inventory
    // account permanently disagreeing with the shelf.
    //
    // The held branch below claims «nothing was ever booked», and for the
    // ledger that was true — but the goods had already left. A REJECTED
    // invoice therefore took the stock with it and nothing gave it back.
    //
    // ⚠️ IT ALSO READ `data.total` — THE CLIENT'S NUMBER.
    //
    // The approval threshold was compared against a figure the request
    // supplied, so `"total": 1` on a five-million invoice walked past any
    // «anything above X needs a manager» rule. It reads the derived total now,
    // like the document and the ledger do.
    // ═══════════════════════════════════════════════════════════════════════
    //
    // ⚠️ AND BEFORE ANYTHING IS WRITTEN (27 Sep 2026). Only the DECISION is
    // made here, with reads; the workflow instances start after the document
    // exists (startApprovalWorkflows), so a failed write leaves no approval
    // pointing at an invoice that is not there.
    /** Held for approval: the goods must not move until somebody says so. */
    let isHeld = !mayPostDocument(approvalOutcome)

    // The ids are made HERE so every row of the document can be built before
    // anything is written, and written together (writeInvoiceDocument).
    const invoiceId = randomUUID()
    // The header's status follows the money the request actually brings, not
    // the client's `paidAmount` — a split payment has entries and may send 0
    // there. `payments_record` refines it to `paid`/`partial` when it runs.
    const paidNow = this.paidAtCreation(data)
    const settledStatus = money.total > 0 && paidNow >= money.total ? 'completed' : 'pending'
    const direction: 1 | -1 = data.type === 'purchase' ? 1 : -1

    // `bookCurrency` was settled above, before the money: an invoice that
    // names no currency is in the currency this business keeps its books in —
    // a stored value, not the letters 'AFN'.

    const header = {
      id: invoiceId,
      invoice_number: invoiceNumber,
      branch_id: branchId,
      type: data.type,
      date: data.date || new Date().toISOString(),
      due_date: data.dueDate || null,
      customer_id: isPurchase ? null : data.customerId || null,
      supplier_id: isPurchase ? data.supplierId || null : null,
      // ⚠️ DERIVED, NOT ACCEPTED. See `money` above.
      subtotal: money.subtotal,
      discount_total: money.discountTotal,
      discount_type: data.discountType || 'fixed',
      // The flat rate the client sent is kept for backward compatibility with
      // screens that still show it, but it decides nothing: the tax core
      // computes the real figures below and they overwrite these.
      tax_rate: data.taxRate || 0,
      tax_total: money.taxTotal,
      total: money.total,
      // ⚠️ T9 — ALWAYS ZERO AT INSERT, AND THAT IS THE FIX.
      //
      // This line used to read `paid_amount: data.paidAmount || 0`. Phase F
      // made `paid_amount` a projection of `SUM(payment_allocations)` and
      // closed the PATCH that wrote it — but this insert kept writing it, so
      // creation remained a second writer on a derived number.
      //
      // A real sale showed the consequence: `paid_amount` was ۱۸٬۰۰۰٬۰۰۰
      // with no payment behind it, and the drift warning built in H2 caught
      // it. The invoice claimed to be paid and the ledger had never seen a
      // rial of it.
      //
      // The money is recorded as an actual payment below, and this column
      // follows from the allocations the way every other screen expects.
      paid_amount: 0,
      payment_method: data.paymentMethod || 'cash',
      currency: bookCurrency,
      // Only on an invoice in another currency: the column comes with
      // invoice-exchange-rate-01 and an ordinary invoice must not need it.
      ...(exchangeRate !== 1 ? { exchange_rate: exchangeRate } : {}),
      // ⚠️ J3 — THIS LINE IS THE CONFLATION, and it is kept deliberately.
      //
      // `completed` is a DOCUMENT word being set by whether the invoice was
      // PAID at creation. `settlementDate()` then reads `status ===
      // 'completed'` to decide when it settled, which works only because of
      // that accident.
      //
      // It stays because every screen, filter and export reads this column,
      // and the deprecation flow is three releases: add beside → move
      // readers → remove. Changing it now would move a value under readers
      // that have not been converted.
      //
      // `document_status` below is the correct answer, written alongside.
      // Held for approval → the waiting status from the first moment;
      // there is no second write to set it any more.
      status: isHeld ? AWAITING_APPROVAL_STATUS : settledStatus,
      notes: data.notes || '',
      reference: data.reference || '',

      // ⚠️ J3 — `document_status` is deliberately NOT written here.
      //
      // Two reasons. The column defaults to NULL and `invoice_state` reads
      // NULL as `draft`, which is correct at insert time — nothing has been
      // posted yet.
      //
      // And putting it in this insert would make the ENTIRE create path fail
      // with 42703 on a database that has not run phase-j-03. Invoice
      // creation is the one thing that must never depend on an optional
      // column; it is set in a separate, tolerant write once the ledger has
      // actually been written (see `markPosted` below).

      // workspace_id is the tenancy boundary; user_id records the actor.
      workspace_id: workspaceId,
      user_id: userId,
      // Multi-warehouse: which warehouse this invoice's goods leave/arrive.
      // Only named when set, so creation works before the migration.
      ...(invoiceWarehouseId ? { warehouse_id: invoiceWarehouseId } : {}),
      // Named only when another member sold it, so a sale by its issuer keeps
      // working on a database that has not run invoices-seller-01.
      ...(sellerOverride ? { seller_user_id: sellerOverride } : {}),
      // Only a keyed request names the column, so unkeyed creation keeps
      // working on a database that has not run the idempotency migration.
      ...(clientRequestId ? { client_request_id: clientRequestId } : {}),
    }

    const itemRows = this.buildItemRows(lines, invoiceId, userId, ctx.workspaceId)
    // A purchase moves stock too — it just moves it the other way. ⚠️ NOT WHILE
    // THE DOCUMENT IS HELD: `postApprovedInvoice` moves it on approval, and
    // moving it here too moved every held invoice's stock twice.
    const movementRows =
      !isHeld && lines.length > 0
        ? await this.planStockMovements(
            lines,
            ctx,
            direction,
            invoiceId,
            invoiceWarehouseId ?? (await this.soleWarehouseId(workspaceId)),
          )
        : []

    // M5 SLICE D: Build atomic package credit grant rows BEFORE writing document
    const grantRows =
      direction === -1 && header.customer_id
        ? await this.buildPackageGrantRows(
            ctx,
            invoiceId,
            header.customer_id,
            lines,
            itemRows,
            data.date,
            exchangeRate,
          )
        : []

    // ─── THE MONEY IS PART OF THE DOCUMENT'S TRANSACTION ─────────────────
    //
    // Prepared here, but WRITTEN by `invoice_write_document` through the
    // payments core's own functions (`payments_record_keyed` /
    // `payments_record_at_till`). An invoice therefore cannot commit without
    // the payment rows and allocations that say the money was taken — the
    // failure window that used to leave an issued invoice and moved stock with
    // no payment behind them.
    //
    // A request without a key still gets one for THIS attempt, so the later
    // `recordCreationPayments` pass can find exactly these rows and book their
    // journal entries instead of writing a second payment.
    const paymentWrites = await this.payments.prepareCreationPayments(
      ctx,
      {
        invoiceId,
        direction: isPurchase ? 'out' : 'in',
        partyType: isPurchase ? 'supplier' : 'customer',
        partyId: (isPurchase ? data.supplierId : data.customerId) ?? null,
        entryDate: documentDayOf(data.date, ctx.timeZone),
        ...(data.currency ? { currency: data.currency } : {}),
        ...(exchangeRate !== 1 ? { exchangeRate } : {}),
        ...(data.tillSessionId ? { tillSessionId: data.tillSessionId } : {}),
        requestKey: clientRequestId ?? randomUUID(),
      },
      creationPaymentTranches(data),
    )

    // ═══════════════════════════════════════════════════════════════════════
    // ⚠️ ONE WRITE (27 Sep 2026 + M5 Slice D): header, items, their details,
    // stock movements, package credit grants AND the creation payments in one
    // transaction.
    // ═══════════════════════════════════════════════════════════════════════
    const invoiceError = await this.writeInvoiceDocument(ctx, {
      invoiceId,
      header,
      itemRows,
      detailRows: this.buildDetailRows(lines, itemRows),
      movementRows,
      grantRows,
      paymentRows: paymentWrites.map((write) => write.sql),
    })

    // Checked before the idempotency branch: a missing seller column is also a
    // 42703 and would otherwise read as «idempotency not installed».
    if (isMissingSellerColumn(invoiceError)) throw new InvoiceSellerNotInstalledError()
    if (invoiceError && clientRequestId) {
      // A concurrent copy of the same request won the insert: answer with its
      // invoice. The whole write of this attempt rolled back with it.
      if (invoiceError.code === '23505') {
        const winner = await this.findByClientRequestId(workspaceId, clientRequestId)
        if (winner) return { ...winner, idempotentReplay: true }
      }
      if (isMissingIdempotencySupport(invoiceError)) {
        throw new IdempotencyUnavailableError('invoice')
      }
    }
    // A line naming a product (or customer) that no longer exists — a draft
    // kept on the device after the record was deleted — is the client's
    // mistake to correct, not a server failure.
    if (invoiceError?.code === '23503') {
      throw new ValidationError(
        'INVOICE_REFERENCE_MISSING: a product or party on this invoice no longer exists',
      )
    }
    if (invoiceError) {
      if (invoiceError.code === '42P01' || invoiceError.code === 'PGRST205') {
        throw new DatabaseError(
          'PACKAGE_CREDIT_MIGRATION_REQUIRED: package_credit_ledger table missing. Run package-credit-ledger-01-migration.sql',
          invoiceError,
        )
      }
      throw new DatabaseError('Failed to create invoice', invoiceError)
    }

    const invoice = {
      id: invoiceId,
      invoice_number: invoiceNumber,
      total: money.total,
      currency: header.currency,
    }

    if (approvalOutcome.kind === 'hold') {
      const started = await this.startApprovalWorkflows(ctx, invoiceId, approvalOutcome.workflowIds)
      if (!started) {
        // ⚠️ POSTS ON FAILURE, LOUDLY — the rule routeForApproval always had.
        // A held invoice with no workflow instance can never be released, and
        // nothing would show that it is stuck; a posted one can be reversed.
        isHeld = false
        await this.batchUpdateStock(lines, ctx, direction, invoiceId)
        await supabase
          .from('invoices')
          .update({ status: settledStatus })
          .eq('id', invoiceId)
          .eq('workspace_id', workspaceId)
      }
    }

    // ─── ✅ ایجاد نوتیفیکیشن ──────────────────────────────────────────────
    //
    // ⚠️ NOT AWAITED: a notification never holds up the sale it reports, and
    // its failure never fails it (CLAUDE.md — notifications cannot undo a
    // write).
    //
    // ⚠️ ONE notification. A second one used to go to `customers.user_id` as
    // «صورت‌حساب جدید برای شما» — but that column records WHO CREATED the
    // customer, not a customer's own account, so every invoice notified the
    // person who raised it twice (seen live, 14 Oct). A customer with no
    // account gets nothing (§12: no guessed recipient).
    void this.notificationService
      .create(workspaceId, {
        user_id: userId,
        title: '✅ صورت‌حساب جدید ایجاد شد',
        // The amount travels in metadata and is written by the screen in the
        // reader's digits and currency name (live audit #40), not as «10000 AFN».
        body: `صورت‌حساب شماره ${invoice.invoice_number} ثبت شد.`,
        type: 'success',
        entity_type: 'invoice',
        entity_id: invoice.id,
        action_url: `/invoices/${invoice.id}`,
        metadata: {
          title_key: 'notifications.invoiceCreated',
          body_key: 'notifications.invoiceRegisteredBody',
          params: { number: invoice.invoice_number },
          invoice_number: invoice.invoice_number,
          total: invoice.total,
          currency: invoice.currency,
          customer_name: customerName,
        },
      })
      .catch((notifError: unknown) =>
        console.error('[InvoiceService] Failed to create notification:', notifError),
      )

    // ─── پس‌زمینه ──────────────────────────────────────────────────────────
    this.invalidateWorkspaceCache(workspaceId)

    // J5 — the half of `invoice.create-then-delete` that was missing.
    //
    // The rule has existed since SoD shipped and could never fire, because
    // nothing ever wrote down that this person raised this invoice. Awaited,
    // unlike the costing chain below: the index has to be in place before the
    // same request could conceivably come back to delete the row.
    await sod.recordAction(ctx, 'invoice.create', 'invoice', invoice.id)

    // Tax, computed by the tax core and FROZEN onto the document.
    //
    // Not `total × rate`: that cannot express a per-item rate, a tax-inclusive
    // retail price, a compound charge or withholding — and it gives a
    // different answer than the tax return does. The snapshot is what lets an
    // invoice written offline reproduce its own figures at sync instead of
    // being silently re-rated.
    // If tax computation fails, the created invoice is not lost (preventing phantom
    // duplicate invoices on retry): it is returned with taxStatus: 'failed' and
    // recorded durably so it can be retried.
    let taxWarning: { taxStatus: 'failed'; message: string } | undefined
    // Set when the invoice is committed but its journal could not be booked now.
    let postingWarning: { postingStatus: 'pending'; message: string } | undefined
    try {
      await this.applyTax(ctx, invoice.id, data)
    } catch (taxErr) {
      console.warn(`[InvoiceService] Tax computation failed for invoice ${invoice.id}:`, taxErr)
      taxWarning = {
        taxStatus: 'failed',
        message: taxErr instanceof Error ? taxErr.message : 'TAX_COMPUTE_FAILED',
      }
      // Recorded so workers/invoice-tax-retry finishes it (docs/invoice-tax-status-01).
      // Awaited but never thrown: the invoice is committed; a failed mark is logged.
      const { error: markError } = await supabase
        .from('invoices')
        .update({ tax_status: 'failed' })
        .eq('id', invoice.id)
        .eq('workspace_id', workspaceId)
      if (markError) {
        console.error(
          `[InvoiceService] tax failure of ${invoice.id} could not be recorded:`,
          markError,
        )
      }
    }

    // ─── After the sale, off the cashier's wait (Part C step 1, 5 Dec 2026) ───
    // M2's negative-stock flag (a sale), and a purchase's auto-shelving and
    // buy-price refresh: none is financial, none is shown in this response.
    // On the running server they become ONE job row and run at once on the job
    // runtime (claimed once across instances, retried); elsewhere — and if the
    // job cannot be written — they run here, inline, as they always did.
    await this.scheduleAfterCreate(ctx, {
      invoiceId,
      negativeStock:
        movementRows.length > 0 && direction === -1
          ? movementRows.map((row) => ({ product_id: row.product_id, quantity: row.quantity }))
          : null,
      shelve: !isHeld && direction === 1 && movementRows.length > 0,
    })

    // ─── G6 — APPROVAL DECIDES BEFORE ANYTHING IS BOOKED ─────────────────────
    //
    // AWAITED, and ordered before the ledger. These two used to run side by
    // side as unawaited chains: the journal entry was booked while the workflow
    // instance was still at step one, so «در انتظار تأیید» described a document
    // that had already had its full financial effect. Approving it changed a
    // status column; rejecting it changed a status column.
    if (!isHeld) {
      // A purchase's goods are in the warehouse now (committed above): put them
      // on each product's auto shelf, up to its capacity (shelf-capacity-01).
      // Once per invoice and product, inside one row-locked function; it never
      // throws, and it touches no stock, cost or ledger figure.
      // Costing FIRST, then the ledger: the journal entry needs the cost that
      // was actually consumed, and only the costing core can say what that was.
      // Chaining them also stops a failed costing run from booking a sale with
      // a made-up cost of goods.
      const uncosted: string[] = []
      try {
        const cogs = await this.applyCosting(
          ctx,
          invoice.id,
          String(data.type ?? 'sale'),
          lines,
          data.date,
          uncosted,
          exchangeRate,
        )
        const result = await this.createAccountingEntries(ctx, invoice.id, {
          ...data,
          type: data.type ?? 'sale',
          exchangeRate,
          invoiceNumber,
          // The SAME derived total the document carries. Booking
          // `data.total` here is what let a request say «total: 1» on a
          // five-million invoice and have the books believe it.
          total: money.total,
          costOfGoodsSold: cogs,
          taxTotal: money.taxTotal,
        })
        // J3 — `posted` is written HERE and nowhere earlier, because this is
        // the first moment it is true. An invoice marked posted whose ledger
        // write then failed would be a document claiming an effect it does not
        // have, which is exactly the drift V3 in the migration checks for.
        // ⚠️ ONLY WHEN SOMETHING WAS ACTUALLY BOOKED. This used to mark the
        // invoice posted even when the ledger SKIPPED it for a missing account,
        // so the document claimed an entry that did not exist.
        if (result.status === 'posted' || result.status === 'already_posted') {
          await this.markPosted(ctx, invoice.id)
        }
        if (uncosted.length > 0) {
          console.warn(
            `[InvoiceService] invoice ${invoice.id} posted without cost of goods for products without cost layers:`,
            uncosted,
          )
        }
      } catch (err) {
        // ⚠️ THE INVOICE IS ALREADY COMMITTED (5 Dec 2026, posting completeness).
        // Throwing here answered 500 for a sale that exists: the cashier read
        // «not saved» and raised it again. The document stays `document_status`
        // ≠ 'posted'; the posting-recovery tick finishes it through the same
        // idempotent bookToLedger a replay uses, and the response says so.
        console.error(`[InvoiceService] ledger posting deferred for invoice ${invoice.id}:`, err)
        postingWarning = {
          postingStatus: 'pending',
          message: err instanceof Error ? err.message : 'LEDGER_POSTING_FAILED',
        }
      }
    } else {
      // Held. The invoice exists and is visible — it is a draft, not a hidden
      // row — but nothing irreversible has happened to it. `postApprovedInvoice`
      // runs the costing, the ledger and the stock when the workflow approves.
      //
      // Rejection therefore needs no reversal: nothing was ever booked.
      // (Its waiting status was written with the header.)
      console.info(
        `[InvoiceService] invoice ${invoice.id} held for approval; ledger and stock deferred.`,
      )
    }

    // ─── T9 — the money, recorded as money ──────────────────────────────
    await this.recordCreationPayments(ctx, invoice.id, data, clientRequestId, paymentWrites)

    // Who raised it, when, for how much — the first line of its history.
    // Fire-and-forget by contract: a failed log never fails the invoice.
    void logBusinessEvent({
      userId: ctx.userId,
      workspaceId: ctx.workspaceId,
      entityType: 'invoice',
      entityId: invoice.id,
      action: 'created',
      title: `فاکتور ${invoiceNumber} صادر شد`,
      metadata: {
        invoiceNumber,
        type: data.type ?? 'sale',
        total: money.total,
        currency: bookCurrency,
        status: isHeld ? AWAITING_APPROVAL_STATUS : 'issued',
      },
      notify: false,
    })

    if (creditOverride) {
      void logBusinessEvent({
        userId: ctx.userId,
        workspaceId: ctx.workspaceId,
        entityType: 'invoice',
        entityId: invoice.id,
        action: 'credit_limit_overridden',
        title: `سقف اعتبار مشتری برای فاکتور ${invoiceNumber} عبور داده شد`,
        metadata: { ...creditOverride, invoiceNumber, currency: bookCurrency },
        notify: false,
      })
    }

    const created = await this.getById(invoice.id, ctx)
    if (taxWarning && created && typeof created === 'object') {
      ;(created as Record<string, unknown>).taxStatus = taxWarning.taxStatus
      ;(created as Record<string, unknown>).taxWarning = taxWarning.message
    }
    if (postingWarning && created && typeof created === 'object') {
      ;(created as Record<string, unknown>).postingStatus = postingWarning.postingStatus
      ;(created as Record<string, unknown>).postingWarning = postingWarning.message
    }
    return created
  }

  /**
   * Turn «this was paid at the counter» into real payment records.
   *
   * ---------------------------------------------------------------------
   * WHY THIS IS A SEPARATE STEP AND NOT PART OF THE INSERT
   *
   * A payment is its own document with its own ledger entry. Writing
   * `paid_amount` on the invoice row said the money existed without any
   * record of it arriving — no payment, no allocation, no journal entry, and
   * nothing to reverse if it turned out to be wrong.
   *
   * ---------------------------------------------------------------------
   * ⚠️ A FAILURE HERE DOES NOT DELETE THE INVOICE
   *
   * supabase-js has no transactions and a compensating DELETE is forbidden.
   * It is also the wrong thing: the invoice is real, the goods moved, the
   * ledger was written. What failed is the RECEIPT.
   *
   * So the error is raised to the caller with the invoice left in its true
   * state — created and unpaid. That is honest and repairable: the payment
   * can be added from the invoice's own payments panel. Swallowing the error
   * would put us back where we started, with an invoice whose paid amount
   * nobody can account for.
   */
  /**
   * Every line that names a product is bound to a valid variant, or to none when the product has none.
   * One read for all lines. A database without the variants table has no variants to require.
   */
  private async assertVariantBindings(
    workspaceId: string,
    lines: Array<{ productId?: string | null | undefined; variantId?: string | null | undefined }>,
  ): Promise<void> {
    const productIds = [
      ...new Set(lines.map((l) => l.productId).filter((id): id is string => !!id)),
    ]
    if (productIds.length === 0) return

    const { data, error } = await supabase
      .from('product_variants')
      .select('id, workspace_id, template_product_id, is_active')
      .eq('workspace_id', workspaceId)
      .in('template_product_id', productIds)
    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') {
        // No variants table: nothing can be required — but a line that names a variant cannot be honoured.
        if (lines.some((l) => l.variantId)) throw new ValidationError('VARIANT_NOT_FOUND')
        return
      }
      throw new DatabaseError('Failed to read product variants', error)
    }
    const rows = ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
      id: String(r.id),
      workspaceId: String(r.workspace_id),
      templateProductId: String(r.template_product_id),
      isActive: r.is_active !== false,
    }))
    for (const line of lines) {
      if (!line.productId) {
        if (line.variantId) throw new ValidationError('VARIANT_ON_PRODUCT_WITHOUT_VARIANTS')
        continue
      }
      const verdict = checkVariantBinding({
        workspaceId,
        productId: line.productId,
        variantId: line.variantId,
        variantsOfProduct: rows.filter((r) => r.templateProductId === line.productId),
      })
      if (!verdict.ok) throw new ValidationError(verdict.code)
    }
  }

  /**
   * The credit check. Returns `null` when nothing was passed, or the override record when a person with
   * `credit.override` let the sale through (the caller audits it once the invoice exists).
   *
   * Exposure is the Payments Core's receivable (the same figure the customer profile shows) plus what this
   * sale leaves owing, in the books currency (a foreign sale at the rate frozen on the invoice).
   */
  private async assertWithinCreditLimit(
    ctx: TenancyContext,
    input: {
      customerId: string | null
      type: string
      /** What this sale leaves owing, in the books currency. */
      owing: number
      /** The books currency the numbers above are in — the screen prints it beside the limit. */
      currency: string
      skip: boolean
      overrideReason: string | null
    },
  ): Promise<{
    reason: string
    overLimit: number
    projectedReceivable: number
    limit: number
  } | null> {
    if (input.skip || input.type !== 'sale' || !input.customerId || !(input.owing > 0)) return null

    // V53 4.4 P0: atomic credit check under a Postgres advisory lock, so two
    // concurrent sales for the same customer cannot both read the old receivable
    // and both pass. supabase-js has no transactions, so the check lives inside
    // `assert_customer_credit`, which takes pg_advisory_xact_lock and releases
    // it at transaction end (a failed posting releases it too). Falls back to
    // the per-process TypeScript path until the function is deployed.
    // The credit check compares in the shared 1/100 unit (`minor()` in
    // packages/validation money.ts), not in the currency's own minor unit:
    // `assert_customer_credit` converts the receivable and the limit to the
    // same unit. Changing this scale without the SQL function would break it.
    const amountMinor = Math.round(input.owing * 100)
    let verdict: {
      allowed: boolean
      code: string
      overLimitMinor: number
      projectedReceivableMinor: number
      creditLimitMinor: number
    } | null = null
    let useLegacyPath = true
    // Set only when the database says the function itself is absent. Any other
    // error already throws above; this flag decides whether the race-prone
    // per-process path may still be used.
    let functionMissing = false
    try {
      const { data, error } = await supabase.rpc('assert_customer_credit', {
        p_workspace_id: ctx.workspaceId,
        p_customer_id: input.customerId,
        p_amount_minor: amountMinor,
      })
      if (error) {
        // Missing function (not yet deployed / old server): per-process lock only (see serializeBy in
        // create()). Any OTHER database error is a failed read, never «no limit».
        if (
          !String(error.code ?? error.message ?? '').match(/42P01|42883|PGRST202|does not exist/)
        ) {
          throw new DatabaseError('Credit check failed', error)
        }
        functionMissing = true
      } else {
        // supabase-js returns an ARRAY of rows for a RETURNS TABLE function. No usable row means we
        // cannot claim an answer — the legacy path below decides, never a silent pass.
        const row = (Array.isArray(data) ? data[0] : data) as
          | {
              allowed: unknown
              code: unknown
              over_limit_minor: unknown
              projected_receivable_minor: unknown
              credit_limit_minor: unknown
            }
          | undefined
        if (row) {
          useLegacyPath = false
          verdict = {
            allowed: row.allowed === true,
            code: String(row.code ?? ''),
            overLimitMinor: Number(row.over_limit_minor ?? 0),
            projectedReceivableMinor: Number(row.projected_receivable_minor ?? 0),
            creditLimitMinor: Number(row.credit_limit_minor ?? 0),
          }
        }
      }
    } catch (error) {
      // Error ≠ «no limit»: a database that answered with an error must throw (unknown is not zero,
      // error and empty are two branches). Only a transport-level rpc failure — no answer at all —
      // falls back to the per-process TypeScript path, which does its own reads and throws on them.
      if (error instanceof DatabaseError) throw error
    }
    if (useLegacyPath) {
      // ⚠️ A BLOCKED CREDIT SALE NEEDS THE DATABASE LOCK.
      //
      // The per-process path below can only order requests handled by THIS
      // backend instance. Two instances would both read the old receivable and
      // both pass — the customer crosses the limit, and no later check exists.
      // `assert_customer_credit` holds an advisory lock across instances, so
      // when it is missing and the owner asked to BLOCK, the sale is refused
      // instead of being allowed on a guarantee that does not exist. `warn` and
      // `off` cannot authorise anything, so they keep working pre-migration.
      if (functionMissing) {
        const mode = await creditLimitModeOf(ctx.workspaceId)
        const limit = await creditLimitOf(ctx.workspaceId, input.customerId)
        if (mode === 'block' && limit !== null) {
          throw new DatabaseError(
            'CREDIT_MIGRATION_REQUIRED: apply docs/credit-concurrency-01-migration.sql ' +
              '(and -02) before a blocked credit sale. The per-process fallback cannot ' +
              'guarantee the limit across backend instances.',
            null,
          )
        }
      }
      verdict = await this.assertWithinCreditLimitLegacy(ctx, input, amountMinor)
    }

    if (!verdict || verdict.allowed) return null

    const detail = `${verdict.code}: over by ${verdict.overLimitMinor / 100}`
    // The SAME facts as structured data: a screen that only has the sentence cannot say «your limit is
    // 1,000, you already owe 600 and this sale adds 500» in the person's language.
    const refusal = {
      code: verdict.code,
      limit: verdict.creditLimitMinor / 100,
      // What the customer ALREADY owes (before this sale), not the projected total.
      exposure: Math.max(0, (verdict.projectedReceivableMinor - amountMinor) / 100),
      excess: verdict.overLimitMinor / 100,
      projected: verdict.projectedReceivableMinor / 100,
      currency: input.currency,
    }
    const reason = (input.overrideReason ?? '').trim()
    if (reason === '') throw new ConflictError(detail, refusal)
    // The reason alone is not enough: the PERMISSION decides who may pass the limit.
    if (!holds(ctx, 'credit.override')) throw new ForbiddenError('CREDIT_OVERRIDE_FORBIDDEN')
    if (reason.length < 3) throw new ValidationError('CREDIT_OVERRIDE_REASON_REQUIRED')

    return {
      reason: reason.slice(0, 500),
      overLimit: verdict.overLimitMinor / 100,
      projectedReceivable: verdict.projectedReceivableMinor / 100,
      limit: verdict.creditLimitMinor / 100,
    }
  }

  /** Fallback used while `assert_customer_credit` is not yet deployed. Same rule, process-level lock only. */
  private async assertWithinCreditLimitLegacy(
    ctx: TenancyContext,
    input: {
      customerId: string | null
      type: string
      owing: number
      currency: string
      skip: boolean
      overrideReason: string | null
    },
    amountMinor: number,
  ): Promise<{
    allowed: boolean
    code: string
    overLimitMinor: number
    projectedReceivableMinor: number
    creditLimitMinor: number
  } | null> {
    // The public caller only reaches here with a customer (its guard returns null otherwise).
    const customerId = input.customerId as string
    const mode = await creditLimitModeOf(ctx.workspaceId)
    if (mode === 'off')
      return {
        allowed: true,
        code: '',
        overLimitMinor: 0,
        projectedReceivableMinor: 0,
        creditLimitMinor: 0,
      }
    const limit = await creditLimitOf(ctx.workspaceId, customerId)
    if (limit === null)
      return {
        allowed: true,
        code: '',
        overLimitMinor: 0,
        projectedReceivableMinor: 0,
        creditLimitMinor: 0,
      }

    const summary = await this.payments.getPartySummary(ctx, 'customer', customerId)
    // 1/100 comparison unit — see `assert_customer_credit` (credit-concurrency-03).
    const cents = (value: number) => Math.round(value * 100)
    const verdict = evaluateCreditLimit({
      mode: 'block',
      currentReceivableMinor: cents(Math.max(0, summary.receivable)),
      newInvoiceAmountMinor: amountMinor,
      creditLimitMinor: cents(limit),
    })
    if (verdict.allowed) {
      return {
        allowed: true,
        code: '',
        overLimitMinor: 0,
        projectedReceivableMinor: 0,
        creditLimitMinor: 0,
      }
    }
    return {
      allowed: false,
      code: verdict.code,
      overLimitMinor: verdict.overLimitMinor,
      projectedReceivableMinor: verdict.totalProjectedReceivableMinor,
      creditLimitMinor: verdict.creditLimitMinor,
    }
  }

  /** What is settled at creation, in the invoice's currency; «نسیه» is not settled. */
  private paidAtCreation(data: CreateInvoice): number {
    return creationPaymentTranches(data).reduce((sum, payment) => sum + payment.amount, 0)
  }

  /** What of this invoice is being paid in CASH as it is created. */
  private cashPaidAtCreation(data: CreateInvoice): number {
    return creationPaymentTranches(data)
      .filter((payment) => payment.method === 'cash')
      .reduce((sum, payment) => sum + payment.amount, 0)
  }

  /**
   * Book the journal entry of every payment the document's transaction wrote.
   *
   * ⚠️ `prepared` IS NOT A SECOND WRITE. `invoice_write_document` already
   * committed these payments and their allocations with the invoice. What is
   * missing at this point is each payment's own ledger entry, which the
   * payment core owns. Calling `recordPayment` with the SAME idempotency key
   * finds the payment and replays it — it cannot create a second one.
   *
   * The replay path (`finishReplayedInvoice`) passes no list: it rebuilds the
   * same keys from the request key, so a first attempt that died after the
   * document still has its journal entries booked on the retry.
   */
  private async recordCreationPayments(
    ctx: TenancyContext,
    invoiceId: string,
    data: CreateInvoice,
    /** The request's own key: one deterministic payment key per tranche. */
    clientRequestId?: string | null,
    prepared?: readonly CreationPaymentWrite[],
  ): Promise<void> {
    if (prepared) {
      for (const write of prepared) {
        await this.payments.recordPayment(ctx, write.input, {
          clientRequestId: write.clientRequestId,
        })
      }
      return
    }

    // Each entry becomes its own payment: one row carrying a blended method
    // would make the till and the bank reconciliation both wrong.
    const tranches = creationPaymentTranches(data)
    if (tranches.length === 0) return

    // A purchase is money going OUT to a supplier; a sale is money coming IN.
    // Getting this backwards would put the payment on the wrong side of the
    // ledger and invert the party's balance.
    const isPurchase = data.type === 'purchase'
    const partyType = isPurchase ? ('supplier' as const) : ('customer' as const)
    const partyId = (isPurchase ? data.supplierId : data.customerId) ?? null

    let index = 0
    for (const tranche of tranches) {
      await this.payments.recordPayment(
        ctx,
        {
          direction: isPurchase ? 'out' : 'in',
          partyType,
          // null for a walk-in cash sale. `openInvoicesByIds` is what makes this
          // work — the party-based lookup filters `customer_id = null` and
          // matches nothing, which is why there was no working path before.
          partyId,
          amount: tranche.amount,
          entryDate: documentDayOf(data.date, ctx.timeZone),
          // None named = the books currency; the payments service decides it.
          ...(data.currency ? { currency: data.currency } : {}),
          // The money is booked at the rate its invoice was.
          ...(Number((data as { exchangeRate?: number }).exchangeRate) > 0
            ? { exchangeRate: Number((data as { exchangeRate?: number }).exchangeRate) }
            : {}),
          method: tranche.method,
          // Only the cash part reaches the till; a card or a transfer paid with
          // the same invoice is not money in a drawer.
          ...(data.tillSessionId && tranche.method === 'cash'
            ? { tillSessionId: data.tillSessionId }
            : {}),
          reference: tranche.reference,
          // What the person typed beside the amount (transfer number, bank…).
          notes: tranche.note,
          // Explicit: this money settles THIS invoice. Without it the payment
          // would auto-allocate oldest-first and could land on a different
          // invoice entirely.
          allocations: [{ invoiceId, amount: tranche.amount }],
        },
        clientRequestId
          ? { clientRequestId: creationPaymentRequestKey(clientRequestId, index) }
          : {},
      )
      index++
    }
  }

  // ─── Update Invoice ──────────────────────────────────────────────────────
  async update(id: string, ctx: TenancyContext, data: UpdateInvoice) {
    // Workspace alone is not enough here. Before this call, a seller could
    // edit an invoice another seller raised, and a member pinned to one branch
    // could edit another branch's — both by knowing an id. `assertMay` reads
    // the row's own branch and creator and refuses on either.
    await scopes.assertMay(ctx, 'invoice', id, 'invoice.update')

    const { workspaceId, userId } = ctx
    const currentInvoice = await this.getById(id, ctx)

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if (data.status !== undefined) updates.status = data.status

    // J3 — cancellation is the one status change that is unambiguously about
    // the DOCUMENT, so it is mirrored onto the document dimension.
    //
    // The other values are not mirrored, and that is the point of the split:
    // `completed` and `paid` describe settlement and are already derived from
    // `payment_allocations`; translating them here would put the conflation
    // back into the new column.
    //
    // Written through a separate tolerant call rather than added to `updates`,
    // so a database without the column does not fail the whole update.
    const cancelling = data.status === 'cancelled'

    // A cancelled document is one whose effects are gone, not one with a
    // different label. This used to change the status and leave the entry, the
    // stock and the payment exactly where they were. Done before the status is
    // written, so a refusal (closed period, shared payment) cancels nothing.
    if (cancelling && currentInvoice?.status !== 'cancelled') {
      const settledBy = await this.paymentsSettlingOnly(ctx, id)
      await this.reverseEffects(ctx, id, settledBy, 'لغو فاکتور')
    }

    // ─── PHASE F — `paidAmount` is no longer accepted from a PATCH ───────────
    //
    // It used to be written straight through: `updates.paid_amount =
    // data.paidAmount`. That let any client mark an invoice fully paid without
    // a single payment existing — no `payments` row, no allocation, no journal
    // entry, and a receivables report that disagreed with the cash.
    //
    // `paid_amount` is now a projection of `SUM(payment_allocations)`,
    // recomputed by a database trigger. Accepting it here would put a second
    // writer on a derived figure, which is the whole defect class Phases B–F
    // exist to close.
    //
    // Refused loudly rather than ignored: silently dropping a field the caller
    // sent tells them the money was recorded when it was discarded.
    if (data.paidAmount !== undefined) {
      throw new ValidationError(
        'INVOICE_PAID_AMOUNT_IS_DERIVED: record a payment through POST /api/payments; paid_amount is computed from payment allocations and cannot be set directly.',
      )
    }
    if (data.notes !== undefined) updates.notes = data.notes
    if (data.reference !== undefined) updates.reference = data.reference

    // ═══════════════════════════════════════════════════════════════════════
    // ⚠️ THE TOTAL IS DERIVED FROM THE LINES, ON EDIT TOO (27 Sep 2026).
    //
    // PATCH wrote `updates.total = data.total` — the client's number — and
    // editing the lines never recomputed it (CLAUDE.md rule 3). The header's
    // money now comes from the new lines, as on create; a `total` that does
    // not match them, or a `total` with no lines, is refused, not ignored.
    //
    // ⚠️ AND AN EDIT NAMES THE VERSION IT READ. Two people editing one invoice:
    // the second silently won. A line edit without `version` is refused; a
    // stale one is a 409, and nothing is written.
    // ═══════════════════════════════════════════════════════════════════════
    // The validated update payload's lines (`invoiceItemSchema`).
    const lines = (data as { items?: InvoiceItem[] }).items
    const editingLines = Array.isArray(lines) && lines.length > 0
    const expectedVersion = (data as { version?: number }).version

    if (data.total !== undefined && !editingLines) {
      throw new ValidationError(
        'INVOICE_TOTAL_IS_DERIVED: the total is computed from the lines; send the lines, not a total.',
      )
    }

    if (editingLines) {
      if (typeof expectedVersion !== 'number') {
        throw new ValidationError(
          'INVOICE_VERSION_REQUIRED: editing the lines needs the version you read, so another edit is not overwritten.',
        )
      }
      // The lines are rounded in the invoice's OWN currency (F2-01). It comes
      // from the row this edit read, not from the request: an edit cannot move
      // an invoice into another currency.
      const invoiceCurrency = String(
        (currentInvoice as { currency?: string } | null)?.currency ?? '',
      )
      if (!invoiceCurrency) {
        throw new DatabaseError('Invoice has no currency, so its lines cannot be re-totalled')
      }
      const money = computeInvoiceMoney({
        items: lines,
        discountTotal: data.discountTotal,
        taxRate: data.taxRate,
        taxTotal: data.taxTotal,
        currency: invoiceCurrency,
      })
      if (data.total !== undefined && Number(data.total) !== money.total) {
        throw new ValidationError(
          `INVOICE_TOTAL_IS_DERIVED: the lines add up to ${money.total}, not ${data.total}.`,
        )
      }
      // Lines, money, version check and stock — one transaction. The lines are
      // derived in the invoice's OWN currency, the one the header above was
      // totalled in, so a stored line and its header cannot disagree.
      await this.replaceInvoiceItems(
        id,
        lines,
        ctx,
        String(currentInvoice?.type ?? 'sale'),
        invoiceCurrency,
        {
          expectedVersion,
          moneyPatch: {
            subtotal: money.subtotal,
            discount_total: money.discountTotal,
            tax_total: money.taxTotal,
            total: money.total,
            updated_at: new Date().toISOString(),
          },
        },
      )
    }

    let metadataQuery = supabase
      .from('invoices')
      .update(updates)
      .eq('id', id)
      .eq('workspace_id', workspaceId)
    // A metadata-only edit that names its version gets the same protection.
    // (After a line edit the version has moved on — that write was ours.)
    if (!editingLines && typeof expectedVersion === 'number') {
      metadataQuery = metadataQuery.eq('version', expectedVersion)
    }
    const { data: invoice, error } = await metadataQuery.select(INVOICE_LIST_COLUMNS).maybeSingle()

    if (error) throw new DatabaseError('Failed to update invoice', error)
    if (!invoice) {
      if (!editingLines && typeof expectedVersion === 'number' && currentInvoice) {
        throw new ConflictError('INVOICE_VERSION_CONFLICT')
      }
      throw new NotFoundError('Invoice')
    }

    if (cancelling) await this.markCancelled(ctx, id)

    // ─── ✅ بررسی پرداخت ──────────────────────────────────────────────────
    const isNowPaid =
      (data.status === 'completed' || data.status === 'paid') &&
      currentInvoice.status !== 'completed' &&
      currentInvoice.status !== 'paid'

    const isFullyPaid =
      data.paidAmount !== undefined &&
      // A missing stored total reads NaN, so this stays false — never «paid» against a made-up 0.
      data.paidAmount >= (data.total ?? Number(currentInvoice.total))

    if (isNowPaid || isFullyPaid) {
      try {
        console.log(
          `[InvoiceService] Creating payment notification for invoice ${invoice.id} with workspaceId: ${workspaceId}`,
        )

        await this.notificationService.create(workspaceId, {
          user_id: userId,
          title: '💰 صورت‌حساب پرداخت شد',
          body: `صورت‌حساب شماره ${invoice.invoice_number} پرداخت شد.`,
          type: 'success',
          entity_type: 'invoice',
          entity_id: invoice.id,
          action_url: `/invoices/${invoice.id}`,
          metadata: {
            title_key: 'notifications.invoicePaid',
            body_key: 'notifications.invoicePaidBody',
            params: { number: invoice.invoice_number },
            invoice_number: invoice.invoice_number,
            total: invoice.total,
            currency: invoice.currency,
          },
        })
      } catch (notifError) {
        console.error('[InvoiceService] Failed to create payment notification:', notifError)
      }
    }

    this.invalidateWorkspaceCache(workspaceId)

    void logBusinessEvent({
      userId: ctx.userId,
      workspaceId,
      entityType: 'invoice',
      entityId: id,
      action: data.status === 'cancelled' ? 'cancelled' : 'updated',
      title:
        data.status === 'cancelled'
          ? `فاکتور ${currentInvoice?.invoiceNumber ?? ''} لغو شد`
          : `فاکتور ${currentInvoice?.invoiceNumber ?? ''} ویرایش شد`,
      metadata: { changed: Object.keys(data) },
      notify: false,
    })

    return invoice
  }

  // ─── Delete Invoice ──────────────────────────────────────────────────────
  async delete(
    id: string,
    ctx: TenancyContext,
    options: { override?: { reason: string } | undefined } = {},
  ): Promise<void> {
    const { workspaceId } = ctx

    // Checked BEFORE the line items go. Deleting the children first and then
    // discovering the actor may not have the parent would leave an invoice
    // with no lines and no way back.
    await scopes.assertMay(ctx, 'invoice', id, 'invoice.delete')

    // J5 — raising a document and removing it are the two halves of hiding a
    // sale. Same ordering rule as above: refused before anything is destroyed,
    // not after. Silent unless the workspace turned SoD on.
    await sod.assertAllowed(ctx, 'invoice.delete', 'invoice', id, options.override)

    // Written down BEFORE the delete succeeds, so a second attempt by the same
    // person is still seen even if the first half-failed. `recordAction` never
    // throws — a missing index weakens a future check, it does not fail work.
    // Decided BEFORE anything moves: a payment that also settles another
    // invoice cannot be undone as part of removing this one.
    const settledBy = await this.paymentsSettlingOnly(ctx, id)

    await sod.recordAction(ctx, 'invoice.delete', 'invoice', id)

    // ⚠️ THE DOCUMENT IS UNDONE BEFORE IT IS REMOVED. This used to be the two
    // deletes below and nothing else: the journal entry stayed in the books,
    // the goods stayed gone from the shelf, and the payment stayed received —
    // all three pointing at an invoice that no longer existed.
    await this.reverseEffects(ctx, id, settledBy, 'حذف فاکتور')

    // Rows that exist only as parts of this document go with it. Neither table
    // has a foreign key to `invoices`, so nothing removed them: the tax lines
    // of a deleted sale stayed in the tax report, and its instalment plan
    // stayed due.
    for (const part of ['invoice_tax_lines', 'invoice_installments'] as const) {
      const { error: partError } = await supabase
        .from(part)
        .delete()
        .eq('workspace_id', workspaceId)
        .eq('invoice_id', id)
      if (partError && !isMissingSchemaError(partError)) {
        throw new DatabaseError(`Failed to remove the invoice ${part}`, partError)
      }
    }

    await supabase.from('invoice_items').delete().eq('invoice_id', id)
    const { error } = await supabase
      .from('invoices')
      .delete()
      .eq('id', id)
      .eq('workspace_id', workspaceId)
    if (error) throw new DatabaseError('Failed to delete invoice', error)
    this.invalidateWorkspaceCache(workspaceId)

    void logBusinessEvent({
      userId: ctx.userId,
      workspaceId,
      entityType: 'invoice',
      entityId: id,
      action: 'deleted',
      title: 'فاکتور حذف شد',
      ...(options.override ? { metadata: { overrideReason: options.override.reason } } : {}),
      notify: false,
    })
  }

  /**
   * The payments that settle this invoice and nothing else.
   *
   * ⚠️ REFUSES a payment shared with another invoice. Cancelling it would
   * un-settle a document nobody asked to touch; leaving it would keep money
   * allocated to an invoice that is gone. Neither is this method's to choose,
   * so the person is told to deal with the payment first.
   */
  private async paymentsSettlingOnly(ctx: TenancyContext, invoiceId: string): Promise<string[]> {
    const { data: own, error: ownError } = await supabase
      .from('payment_allocations')
      .select('payment_id')
      .eq('workspace_id', ctx.workspaceId)
      .eq('invoice_id', invoiceId)

    if (ownError) {
      // Before the payments core is installed there is nothing to unwind.
      if (isMissingSchemaError(ownError)) return []
      throw new DatabaseError('Failed to read the invoice payments', ownError)
    }

    const paymentIds = [
      ...new Set(((own ?? []) as Array<{ payment_id: string }>).map((row) => row.payment_id)),
    ]
    if (paymentIds.length === 0) return []

    const { data: all, error: allError } = await supabase
      .from('payment_allocations')
      .select('payment_id, invoice_id')
      .eq('workspace_id', ctx.workspaceId)
      .in('payment_id', paymentIds)

    if (allError) throw new DatabaseError('Failed to read the payment allocations', allError)

    const shared = ((all ?? []) as Array<{ invoice_id: string }>).some(
      (row) => row.invoice_id !== invoiceId,
    )
    if (shared) throw new ConflictError('INVOICE_PAYMENT_SHARED')

    for (const paymentId of paymentIds) {
      await scopes.assertMay(ctx, 'payment', paymentId, 'payment.cancel')
    }
    return paymentIds
  }

  /**
   * Give back everything a posted invoice moved: its journal entry, its
   * payments, its stock and the cost layers it drew from.
   *
   * Each step is idempotent on its own (the ledger reverses a posted entry
   * once, the stock reversal is the negative of the NET recorded so far, a
   * cancelled payment holds no allocation), so a run that stopped half-way is
   * finished by running it again — never doubled.
   *
   * The ledger goes first: it is the step that can be refused (a closed
   * period, separation of duties), and refusing must leave nothing changed.
   *
   * A document that was never posted (held for approval) has nothing in any of
   * the four places, and every step is a no-op for it.
   */
  private async reverseEffects(
    ctx: TenancyContext,
    invoiceId: string,
    paymentIds: readonly string[],
    reason: string,
  ): Promise<void> {
    // A used package cannot be undone by reversing its sale (refuses BEFORE anything changes).
    await this.assertPackageInvoiceUnused(ctx, invoiceId)
    // A purchase whose goods were already sold, transferred or returned cannot be un-bought: refuse BEFORE anything changes.
    await costing.assertReceiptUntouched(ctx, 'invoice', invoiceId)
    await ledger.reverseDocument(ctx, 'invoice', invoiceId, { reason })
    // The cost a sale was given later is its own entry (costUncostedSale); it
    // goes with the sale.
    await ledger.reverseDocument(ctx, 'cost_repost', lateCostKey(invoiceId), { reason })

    for (const paymentId of paymentIds) {
      await this.payments.cancelPayment(ctx, paymentId, reason)
    }

    const giveBack = await this.reversalOfRecordedMovements(ctx, invoiceId)
    if (giveBack.length > 0) {
      const { error } = await supabase.from('stock_movements').insert(giveBack)
      if (error) throw new DatabaseError('Failed to return the invoice stock', error)
    }

    // A sale's consumed layers get their quantities back. A purchase's own layers are taken out of the valuation, but only
    // while none of them was drawn from (asserted above, re-checked in the database); an edit keeps its old limit.
    await costing.releaseDocument(ctx, 'invoice', invoiceId)
    await costing.voidReceipt(ctx, 'invoice', invoiceId)

    // M3: Reverse any package credit grants issued by this invoice
    await this.reversePackageCreditsForInvoice(ctx, invoiceId, reason)

    await this.releaseClaims(ctx, invoiceId)
  }

  /**
   * M5 SLICE D: Lookup which product IDs have offering_type = 'package'.
   * Fails loud if product read fails, never swallows errors.
   */
  private async findPackageProductIds(
    workspaceId: string,
    productIds: string[],
  ): Promise<Set<string>> {
    if (!productIds.length) return new Set()

    const { data: prods, error } = await supabase
      .from('products')
      .select('id, offering_type')
      .eq('workspace_id', workspaceId)
      .in('id', productIds)

    if (error) {
      throw new DatabaseError('Failed to fetch product offering types for invoice', error)
    }
    if (!prods) return new Set()

    return new Set(
      prods
        .filter((p: { offering_type?: string | null }) => p.offering_type === 'package')
        .map((p: { id: string }) => p.id),
    )
  }

  /**
   * M5 SLICE D: Build package credit grant rows to be committed atomically
   * inside the invoice write document transaction.
   *
   * Invariants:
   * 1. 1 package invoice line = 1 entitlement grant in package_credit_ledger.
   * 2. Idempotent on retries: idempotency_key is `invoice:<invoiceId>:<lineId>`.
   * 3. Committed atomically with invoice document; no orphan payment or swallowed errors.
   */
  private async buildPackageGrantRows(
    ctx: TenancyContext,
    invoiceId: string,
    customerId: string | null | undefined,
    lines: InvoiceLine[],
    itemRows: Array<{ id: string; product_id?: string; quantity?: number; unit?: string }>,
    effectiveDate?: string,
    exchangeRate = 1,
  ): Promise<Array<Record<string, unknown>>> {
    if (!customerId || !itemRows.length) return []

    const productIds = [...new Set(itemRows.map((r) => r.product_id).filter(Boolean))]
    if (!productIds.length) return []

    const packageProductIds = await this.findPackageProductIds(
      ctx.workspaceId,
      productIds as string[],
    )
    if (packageProductIds.size === 0) return []

    const now = new Date().toISOString()
    const effDate = effectiveDate ? String(effectiveDate).slice(0, 10) : now.split('T')[0]!

    // M5-1 / B2-4: the GRANT remembers its own deferred amount and the term it was sold with. Both exist only when the
    // owner has switched deferral on (PACKAGE_DEFERRED_REVENUE=on) - the SAME per-line number the journal credit sums.
    const deferring = InvoiceService.deferralEnabled()
    const deferral = deferring
      ? computePackageDeferrals(
          itemRows.map((row, index) => ({
            offeringType:
              row.product_id && packageProductIds.has(row.product_id) ? 'package' : null,
            quantity: Number(row.quantity) || 0,
            totalPrice:
              Number((lines[index] as { totalPrice?: number } | undefined)?.totalPrice) || 0,
          })),
          exchangeRate,
        )
      : null
    const terms = deferring
      ? await this.findPackageTerms(ctx.workspaceId, [...packageProductIds])
      : new Map<string, number | null>()
    const lineIndex = new Map(itemRows.map((row, index) => [row.id, index]))

    return itemRows
      .filter(
        (row) =>
          row.product_id && packageProductIds.has(row.product_id) && Number(row.quantity) > 0,
      )
      .map((row) => ({
        ...(deferral
          ? {
              deferred_amount: deferral.perLine[lineIndex.get(row.id) ?? -1] ?? 0,
              term_months: terms.get(row.product_id as string) ?? null,
            }
          : {}),
        id: randomUUID(),
        workspace_id: ctx.workspaceId,
        customer_id: customerId,
        package_product_id: row.product_id,
        entry_type: 'GRANT',
        quantity: Number(row.quantity),
        unit: row.unit ?? null,
        source_document_type: 'invoice',
        source_document_id: invoiceId,
        source_line_id: row.id,
        idempotency_key: `invoice:${invoiceId}:${row.id}`,
        effective_date: effDate,
        created_at: now,
        updated_at: now,
      }))
  }

  /**
   * M5: package deferral is the owner's switch. Off (the default) the sale books its revenue as it always did and the
   * GRANT carries no deferred amount; on, the package net goes to deferred revenue and is released per delivery.
   * It needs docs/package-deferred-revenue-01-migration.sql; without it the grant insert fails loudly.
   */
  private static deferralEnabled(): boolean {
    return process.env.PACKAGE_DEFERRED_REVENUE === 'on'
  }

  /** The term (1 / 6 / 12 months, or null) each package product is sold with. A database without the column has none. */
  private async findPackageTerms(
    workspaceId: string,
    productIds: string[],
  ): Promise<Map<string, number | null>> {
    const out = new Map<string, number | null>()
    if (productIds.length === 0) return out
    const { data, error } = await supabase
      .from('products')
      .select('id, package_term_months')
      .eq('workspace_id', workspaceId)
      .in('id', productIds)
    if (error) {
      if (error.code === '42703' || error.code === 'PGRST204') return out // column not migrated: no term
      throw new DatabaseError('Failed to read package terms', error)
    }
    for (const row of (data ?? []) as Array<{ id: string; package_term_months?: number | null }>) {
      out.set(row.id, row.package_term_months ?? null)
    }
    return out
  }

  /**
   * The deferred revenue a SALE must credit: exactly the sum of the deferred amounts its GRANTs recorded, in the books
   * currency. One source for the journal and the ledger, so they cannot disagree (B2-4). 0 when deferral is off, when the
   * invoice sold no package, or for a sale made before the cut-over.
   */
  private async deferredRevenueOfInvoice(ctx: TenancyContext, invoiceId: string): Promise<number> {
    if (!InvoiceService.deferralEnabled()) return 0
    const { data, error } = await supabase
      .from('package_credit_ledger')
      .select('deferred_amount')
      .eq('workspace_id', ctx.workspaceId)
      .eq('source_document_id', invoiceId)
      .eq('entry_type', 'GRANT')
      .is('deleted_at', null)
    if (error) throw new DatabaseError('Failed to read the deferred revenue of the invoice', error)
    const total = ((data ?? []) as Array<{ deferred_amount?: number | string | null }>).reduce(
      (sum, row) => sum + (Number(row.deferred_amount) || 0),
      0,
    )
    return roundMajor(total, await baseCurrencyOf(ctx.workspaceId))
  }

  /**
   * A package invoice whose credit has been (even partly) used cannot be deleted, cancelled or have its package line
   * edited: the sale's journal reversal would remove a liability that deliveries have already started releasing.
   * Pooled check on purpose (a consumption written before the allocation table names no GRANT): any net consumption of
   * the customer's package since the first GRANT of this invoice refuses. Correcting a used package is the M5-3 family.
   */
  private async assertPackageInvoiceUnused(ctx: TenancyContext, invoiceId: string): Promise<void> {
    const { data: grants, error } = await supabase
      .from('package_credit_ledger')
      .select('customer_id, package_product_id, effective_date')
      .eq('workspace_id', ctx.workspaceId)
      .eq('source_document_id', invoiceId)
      .eq('entry_type', 'GRANT')
      .is('deleted_at', null)
    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') return // no credit ledger: nothing was granted
      throw new DatabaseError('Failed to read the package grants of the invoice', error)
    }
    for (const grant of (grants ?? []) as Array<{
      customer_id: string
      package_product_id: string
      effective_date: string
    }>) {
      const { data: rows, error: readError } = await supabase
        .from('package_credit_ledger')
        .select('entry_type, quantity')
        .eq('workspace_id', ctx.workspaceId)
        .eq('customer_id', grant.customer_id)
        .eq('package_product_id', grant.package_product_id)
        .in('entry_type', ['CONSUME', 'REVERSAL'])
        .gte('effective_date', grant.effective_date)
        .is('deleted_at', null)
      if (readError)
        throw new DatabaseError('Failed to read the package use of the invoice', readError)
      const net = ((rows ?? []) as Array<{ entry_type: string; quantity: number | string }>).reduce(
        (sum, row) => sum + (row.entry_type === 'CONSUME' ? 1 : -1) * (Number(row.quantity) || 0),
        0,
      )
      if (net > 0) throw new ConflictError('PACKAGE_INVOICE_PARTLY_CONSUMED')
    }
  }

  /**
   * M3: Reverse any package credit grants issued by this invoice.
   */
  private async reversePackageCreditsForInvoice(
    ctx: TenancyContext,
    invoiceId: string,
    reason: string,
  ): Promise<void> {
    try {
      const { data: grants, error } = await supabase
        .from('package_credit_ledger')
        .select('*')
        .eq('workspace_id', ctx.workspaceId)
        .eq('source_document_id', invoiceId)
        .eq('entry_type', 'GRANT')
        .is('deleted_at', null)

      if (error || !grants || grants.length === 0) return

      const now = new Date().toISOString()
      const effDate = now.split('T')[0]!

      const reversals = rowsOf(grants).map((g) => ({
        id: randomUUID(),
        workspace_id: ctx.workspaceId,
        customer_id: g.customer_id,
        package_product_id: g.package_product_id,
        entry_type: 'ADJUSTMENT',
        quantity: -Number(g.quantity),
        unit: g.unit ?? null,
        source_document_type: 'invoice_deletion',
        source_document_id: invoiceId,
        source_line_id: g.source_line_id ?? null,
        reference_entry_id: g.id,
        idempotency_key: `reversal:invoice:${invoiceId}:${g.id}`,
        notes: reason || 'حذف فاکتور',
        effective_date: effDate,
        created_at: now,
        updated_at: now,
      }))

      const { error: revErr } = await supabase.from('package_credit_ledger').insert(reversals)
      if (revErr && revErr.code !== '23505') {
        console.warn(
          '[InvoiceService] Failed to reverse package credits on invoice deletion:',
          revErr.message,
        )
      }
    } catch (err) {
      console.warn('[InvoiceService] Error reversing package credits:', err)
    }
  }

  /**
   * Let go of what the invoice had CLAIMED: the serial numbers it sold and the
   * hours it billed.
   *
   * Both are single rows that say «taken by invoice X». With the invoice
   * undone they said it about a document that no longer counts — a unit that
   * is back on the shelf by quantity and still «sold» by serial, and working
   * hours that could never be billed again.
   *
   * A database without these features has nothing to release.
   */
  private async releaseClaims(ctx: TenancyContext, invoiceId: string): Promise<void> {
    const { error: serialError } = await supabase
      .from('stock_serials')
      .update({ status: 'in_stock', invoice_id: null, sold_on: null })
      .eq('workspace_id', ctx.workspaceId)
      .eq('invoice_id', invoiceId)
      .eq('status', 'sold')
    if (serialError && !isMissingSchemaError(serialError)) {
      throw new DatabaseError('Failed to return the serial numbers', serialError)
    }

    const { error: timeError } = await supabase
      .from('time_entries')
      .update({ invoice_id: null })
      .eq('workspace_id', ctx.workspaceId)
      .eq('invoice_id', invoiceId)
    if (timeError && !isMissingSchemaError(timeError)) {
      throw new DatabaseError('Failed to release the billed time', timeError)
    }
  }

  // ─── Invalidate Cache ────────────────────────────────────────────────────
  private invalidateWorkspaceCache(workspaceId: string) {
    memoryCache.invalidate(`dashboard:v2:${workspaceId}`)
    memoryCache.invalidate(`sales:${workspaceId}`)
    memoryCache.invalidate(`insights:${workspaceId}`)
    memoryCache.invalidate(`invoices:${workspaceId}`)
    memoryCache.invalidate(`customers:${workspaceId}`)
    memoryCache.invalidate(`products:${workspaceId}`)
  }

  // ─── Get Summary ─────────────────────────────────────────────────────────
  async getSummary(ctx: TenancyContext) {
    const { workspaceId } = ctx
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)

    // ⚠️ AGGREGATED IN POSTGRES FIRST. The row path below is capped by
    // PostgREST max-rows (1000) and runs only while `invoices_summary_kpis`
    // is not installed.
    const aggregate = await fetchInvoiceSummaryAggregate(workspaceId, today, tomorrow)
    if (aggregate) return aggregate

    const { data: allInvoices, error: invoicesError } = await supabase
      .from('invoices')
      // ⚠️ `date`, NOT `created_at`.
      //
      // `created_at` is NULLABLE and is null on real production rows: the
      // schema files declare `DEFAULT now()`, but they create the table with
      // `CREATE TABLE IF NOT EXISTS`, so on a database where `invoices`
      // already existed the default was never added and nothing failed.
      //
      // `null >= '2026-09-12T00:00:00Z'` is false, so every such invoice fell
      // out of the filter below and «فروش امروز» read zero on a day with
      // sales. Silent, and it looks exactly like a shop that sold nothing.
      //
      // `date` is `NOT NULL` and is the business date of the document, which
      // is the right thing to ask «was this sold today» about anyway — an
      // invoice entered tonight for yesterday's sale belongs to yesterday.
      .select('total, paid_amount, status, date, type')
      .eq('workspace_id', workspaceId)

    // §7 #3 — a failed read is not «no sales, no debt». These errors used to be
    // dropped, so a broken query rendered as a row of zeros.
    if (invoicesError) throw new DatabaseError('Failed to summarise invoices', invoicesError)

    const { data: products, error: productsError } = await supabase
      .from('products')
      .select('quantity, min_stock_level')
      .eq('workspace_id', workspaceId)

    if (productsError) throw new DatabaseError('Failed to count low stock', productsError)

    // «فروش امروز» و «بدهی» فقط از فروش می‌آیند. فاکتور خرید نه فروش است و نه
    // طلب ما از مشتری. فاکتورهای قدیمیِ بدون type فروش در نظر گرفته می‌شوند تا
    // معنایشان عوض نشود.
    const allRows = rowsOf(allInvoices)
    const invoices = allRows.filter((i) => i.type !== 'purchase')
    const purchases = allRows.filter((i) => i.type === 'purchase')

    const todaySales = invoices
      .filter((i) => isOnDay(i.date, today, tomorrow))
      .reduce((sum: number, i) => sum + (Number(i.total) || 0), 0)

    const todayPurchases = purchases
      .filter((i) => isOnDay(i.date, today, tomorrow))
      .reduce((sum: number, i) => sum + (Number(i.total) || 0), 0)

    const totalDebt = invoices
      .filter((i) => i.status !== 'paid')
      .reduce(
        (sum: number, i) =>
          sum + Math.max(0, (Number(i.total) || 0) - (Number(i.paid_amount) || 0)),
        0,
      )

    const totalPayable = purchases
      .filter((i) => i.status !== 'paid')
      .reduce(
        (sum: number, i) =>
          sum + Math.max(0, (Number(i.total) || 0) - (Number(i.paid_amount) || 0)),
        0,
      )

    const lowStockCount = rowsOf(products).filter((p) => {
      const min = Number(p.min_stock_level) || 0
      return min > 0 && (Number(p.quantity) || 0) <= min
    }).length

    return { todaySales, totalDebt, lowStockCount, todayPurchases, totalPayable }
  }

  // ─── Invoice document rows ───────────────────────────────────────────────
  /**
   * ⚠️ THE LINE TOTAL IS DERIVED HERE, AND THE REQUEST'S IS IGNORED.
   *
   * `total_price` was written from the request body — `item.totalPrice || …` —
   * so the one money figure on the document that nothing recomputed was the one
   * every later read uses: the profit report's `lineRevenues`, a purchase's cost
   * layer (`applyCosting`), the printed invoice. The header came from
   * `computeInvoiceMoney`, so a request could make them disagree.
   *
   * `withDerivedLineTotals` is the single derivation, and the same array is what
   * this writes, what the stock plan reads and what the costing consumes.
   */
  /**
   * WP-03 — refuse a cut loss that cannot mean anything, before a row is written.
   *
   * The two refusals are not stylistic:
   *
   *   · On a PURCHASE, goods arrive intact. A loss at receiving is a damaged
   *     delivery — a claim against the supplier with its own document — not a
   *     quantity missing from the shelf on the day of the sale.
   *   · On a COUNT unit («2 pieces, 1 cut away»), the piece that left is a stock
   *     adjustment. Recording it on a sale that never mentioned it takes stock
   *     off the shelf through a document whose money says otherwise.
   *
   * The rule itself lives in `measurement.domain.ts` (`cutLossIssue`), so the
   * grid, the server and the offline engine give one answer.
   */
  private assertCutLoss(type: string, lines: readonly InvoiceLine[]): void {
    for (const line of lines) {
      const cutLoss = Number(line.cutLossQuantity) || 0
      if (cutLoss <= 0) continue
      const issue = cutLossIssue(cutLoss, line.unit ?? null)
      if (issue)
        throw new ValidationError(`${issue}: line ${line.productName ?? line.productId ?? ''}`)
      if (type === 'purchase') {
        throw new ValidationError(
          `CUT_LOSS_ON_PURCHASE: line ${line.productName ?? line.productId ?? ''}`,
        )
      }
    }
  }

  private withDerivedLineTotals<T extends InvoiceLine>(items: T[], currency: string): T[] {
    return items.map((raw) => {
      let item = raw
      const snap = item.goldSnapshot as GoldLineSnapshot | undefined
      if (snap && Number.isInteger(snap.netWeightMg) && snap.netWeightMg > 0) {
        const productKey = item.productId || item.productName || 'gold-line'
        const quote = quoteGoldItemPrice(
          { productId: productKey, kind: 'sale', quantity: Number(item.quantity) || 1 },
          {
            karat: snap.karat as 24 | 22 | 21 | 18 | 14 | 9,
            netWeightMg: snap.netWeightMg,
            rateSnapshot: {
              rate24kMinorPerGram: snap.rate24kMinorPerGram,
              capturedAt: snap.capturedAt,
              capturedBy: snap.capturedBy,
            },
            makingChargeType: 'fixed',
            makingChargeValue: snap.makingChargeMinor,
          },
          undefined,
          [],
          snap.capturedAt,
        )
        const [applied] = applyPrice(
          [{ productId: productKey, quantity: Number(item.quantity) || 1 }],
          [quote],
        )
        const quotedUnitPrice =
          applied?.unitPrice != null ? roundMajor(applied.unitPrice, currency) : item.unitPrice
        item = {
          ...item,
          unitPrice: quotedUnitPrice,
          ...(applied?.goldSnapshot ? { goldSnapshot: applied.goldSnapshot } : {}),
        }
      }
      return { ...item, totalPrice: computeItemTotalRounded(item, currency) }
    })
  }

  /**
   * The item rows of an invoice, WITH their ids — made here so the details can
   * name their item and the whole document can be written in one call.
   *
   * `items` arrive with `totalPrice` ALREADY derived (`withDerivedLineTotals`);
   * this writes that value and never reads the request's.
   */
  private buildItemRows(
    items: InvoiceLine[],
    invoiceId: string,
    userId: string,
    workspaceId: string,
  ): Array<Record<string, unknown> & { id: string }> {
    return items.map((item) => ({
      id: randomUUID(),
      invoice_id: invoiceId,
      // ⚠️ The tenant column, on every line. It was left out here, so lines
      // written by this path had no workspace at all (15 on the live database,
      // FINDING-db-integrity A1) and no workspace filter could see them.
      workspace_id: workspaceId,
      product_id: item.productId,
      // Named only when the line carries a variant, so documents without one keep working before the migration.
      ...(item.variantId ? { variant_id: item.variantId } : {}),
      ...(item.goldSnapshot
        ? {
            metal_rate_24k_minor: item.goldSnapshot.rate24kMinorPerGram,
            metal_purity_karat: item.goldSnapshot.karat,
            metal_net_weight_mg: item.goldSnapshot.netWeightMg,
            making_charge_minor: item.goldSnapshot.makingChargeMinor,
            metal_rate_captured_at: item.goldSnapshot.capturedAt,
            metal_rate_captured_by: item.goldSnapshot.capturedBy,
          }
        : {}),
      product_name: item.productName || '',
      quantity: item.quantity,
      unit: item.unit || 'piece',
      unit_label: item.unitLabel ?? null,
      weight_grams: item.weightGrams ?? null,
      // ⚠️ NAMED ONLY WHEN THERE IS ONE. A document with no cut loss must keep
      // writing on a database that has not run the migration yet — and a column
      // that is silently defaulted to 0 could not be told apart from «the
      // migration dropped it». `writeInvoiceDocument` turns the resulting 42703
      // into «apply docs/line-cut-loss-01-migration.sql».
      ...(Number(item.cutLossQuantity) > 0
        ? { cut_loss_quantity: Number(item.cutLossQuantity) }
        : {}),
      unit_price: item.unitPrice,
      discount: item.discount || 0,
      total_price: item.totalPrice,
      notes: item.notes || '',
      user_id: userId,
    }))
  }

  /**
   * The nested components of each item ("گردنبند" → زنجیر / سنگ / اجرت).
   * Index i of `items` is index i of `itemRows`: both come from the same map.
   */
  private buildDetailRows(
    items: InvoiceLine[],
    itemRows: Array<{ id: string }>,
  ): Array<Record<string, unknown>> {
    return items.flatMap((item, index) => {
      const parentId = itemRows[index]?.id
      if (!parentId || !item.details?.length) return []

      return item.details.map((detail, order: number) => ({
        invoice_item_id: parentId,
        title: detail.title,
        quantity: detail.quantity ?? 1,
        amount: detail.amount ?? 0,
        unit: detail.unit || 'piece',
        unit_label: detail.unitLabel ?? null,
        weight_grams: detail.weightGrams ?? null,
        // Trust the client's explicit ordering, fall back to array position.
        sort_order: detail.sortOrder ?? order,
      }))
    })
  }

  /**
   * `unit_label` / `weight_grams` on a component are labels, not figures. A
   * database that has not run unified-sale-purchase-migration.sql lacks them;
   * that must not take the invoice down, so the write is retried without them.
   */
  private static isMissingDetailLabelColumn(
    error: { code?: string; message?: string } | null,
  ): boolean {
    if (!error) return false
    const missing = error.code === 'PGRST204' || error.code === '42703'
    return missing && /unit_label|weight_grams/.test(error.message ?? '')
  }

  private static withoutDetailLabels(rows: Array<Record<string, unknown>>) {
    return rows.map(({ unit_label: _label, weight_grams: _weight, ...rest }) => rest)
  }

  /**
   * Write an invoice's document — header (new invoices), items, their details,
   * the stock movements, package credit grants and the creation payments — in
   * ONE transaction (docs/invoice-write-document-migration.sql,
   * docs/invoice-write-grant-01-migration.sql,
   * docs/invoice-write-payment-01-migration.sql).
   *
   * `replaceItems`: an edit. The old lines are deleted and EXACTLY the stock
   * they moved is given back, from the recorded movements, in the same
   * transaction.
   *
   * Returns the error instead of throwing, so the caller can recognise a
   * replayed request (23505) or a missing idempotency column.
   *
   * Before the migration (PGRST202 / 42883) the same rows are written one
   * statement at a time, in the order the old code used — the half-state risk
   * of that path is the reason for the migration, not a new one.
   */
  private async writeInvoiceDocument(
    ctx: TenancyContext,
    doc: {
      invoiceId: string
      header?: Record<string, unknown> | undefined
      itemRows: Array<Record<string, unknown>>
      detailRows: Array<Record<string, unknown>>
      movementRows: Array<Record<string, unknown>>
      grantRows?: Array<Record<string, unknown>> | undefined
      /** Creation payments, written by the payments core inside this transaction. */
      paymentRows?: ReadonlyArray<Record<string, unknown>> | undefined
      replaceItems?: boolean | undefined
      /** Edit: the header's money, derived from the new lines. */
      headerPatch?: Record<string, unknown> | undefined
      /** Edit: the version the editor read — another edit in between is a 409. */
      expectedVersion?: number | undefined
    },
  ): Promise<{ code?: string; message?: string } | null> {
    const call = (detailRows: Array<Record<string, unknown>>) =>
      supabase.rpc('invoice_write_document', {
        p_workspace_id: ctx.workspaceId,
        p_invoice_id: doc.invoiceId,
        p_user_id: ctx.userId,
        p_header: doc.header ?? null,
        p_items: doc.itemRows,
        p_details: detailRows,
        p_movements: doc.movementRows,
        p_replace_items: doc.replaceItems === true,
        p_header_patch: doc.headerPatch ?? null,
        p_expected_version: doc.expectedVersion ?? null,
        // ⚠️ A 12-argument call must name BOTH p_grants and p_payments: the
        // function with payments has no defaults (PostgreSQL cannot resolve a
        // partially-named overload), and an empty grant array is the truthful
        // answer for a non-package sale.
        ...(doc.paymentRows && doc.paymentRows.length > 0
          ? { p_grants: doc.grantRows ?? [], p_payments: doc.paymentRows }
          : doc.grantRows && doc.grantRows.length > 0
            ? { p_grants: doc.grantRows }
            : {}),
      })

    let { error } = await call(doc.detailRows)
    if (InvoiceService.isMissingDetailLabelColumn(error)) {
      console.warn(
        '[InvoiceService] invoice_item_details lacks unit_label/weight_grams — run unified-sale-purchase-migration.sql',
      )
      ;({ error } = await call(InvoiceService.withoutDetailLabels(doc.detailRows)))
    }
    if (!error) return null

    // WP-03 — a cut loss was recorded and the database has no column for it.
    // The RPC names only the columns the rows carry, so this is a search_path
    // error and not something to swallow: a dropped cut loss is a shelf that
    // reads wrong forever. Nothing was written (the function is one call).
    if (
      (error.code === 'PGRST204' || error.code === '42703') &&
      (error.message ?? '').includes('cut_loss_quantity')
    ) {
      throw new DatabaseError(
        'CUT_LOSS_MIGRATION_REQUIRED: apply docs/line-cut-loss-01-migration.sql before ' +
          'recording a cut loss. Nothing was written.',
        error,
      )
    }

    // ⚠️ FAIL-CLOSED INTEGRITY GUARD (Target B / Rule 4)
    //
    // Multi-table invoice document writes MUST be atomic. supabase-js has no
    // client-side transaction mechanism. If the Postgres RPC function
    // invoice_write_document is missing (PGRST202 or 42883), silent stepwise
    // degradation is strictly forbidden because a partial failure leaves
    // orphan headers without stock movements or ledger lines.
    // Deployment order: a sale that takes money at creation names p_payments,
    // which exists only after invoice-write-payment-01. Refusing is the point:
    // the old path committed the invoice and then tried to record the money.
    if (
      (error.code === 'PGRST202' || error.code === '42883') &&
      (doc.paymentRows?.length ?? 0) > 0
    ) {
      throw new DatabaseError(
        'INVOICE_PAYMENT_ATOMIC_MIGRATION_REQUIRED: apply docs/invoice-write-payment-01-migration.sql (after invoice-write-document and invoice-write-grant-01) before taking money with a new invoice. Nothing was written.',
        error,
      )
    }
    // M5 deployment order: a sale WITH a package line names p_grants, which exists only after invoice-write-grant-01. The
    // refusal says exactly that (and a sale without a package line never names it, so it keeps working before the migration).
    if ((error.code === 'PGRST202' || error.code === '42883') && (doc.grantRows?.length ?? 0) > 0) {
      throw new DatabaseError(
        'PACKAGE_GRANT_MIGRATION_REQUIRED: apply docs/invoice-write-grant-01-migration.sql (after docs/invoice-write-document-migration.sql) before selling a package. Nothing was written.',
        error,
      )
    }
    if (error.code === 'PGRST202' || error.code === '42883') {
      throw new DatabaseError(
        'ATOMIC_RPC_REQUIRED: invoice_write_document RPC is missing. Apply docs/invoice-write-document-migration.sql. Stepwise un-atomic fallback is disabled to prevent orphan invoices.',
        error,
      )
    }

    // A payment rule refused the money (over-allocated, till closed, party
    // mismatch). The RPC rolled back the invoice with it, so this is the
    // person's input to correct, not a server failure.
    if (error.code === 'P0001' && /^PAYMENT_/.test(error.message ?? '')) {
      throw new ValidationError(error.message ?? 'PAYMENT_REFUSED')
    }

    return error
  }

  /** The pre-migration path. Same rows, one statement at a time. */
  private async writeInvoiceDocumentStepwise(
    ctx: TenancyContext,
    doc: {
      invoiceId: string
      header?: Record<string, unknown> | undefined
      itemRows: Array<Record<string, unknown>>
      detailRows: Array<Record<string, unknown>>
      movementRows: Array<Record<string, unknown>>
      replaceItems?: boolean | undefined
      headerPatch?: Record<string, unknown> | undefined
      expectedVersion?: number | undefined
    },
  ): Promise<{ code?: string; message?: string } | null> {
    if (!doc.header && doc.expectedVersion !== undefined) {
      // The version check, as a conditional update: no row → someone else
      // edited it first (or it is not in this workspace).
      const { data, error } = await supabase
        .from('invoices')
        .update({ ...(doc.headerPatch ?? {}), updated_at: new Date().toISOString() })
        .eq('id', doc.invoiceId)
        .eq('workspace_id', ctx.workspaceId)
        .eq('version', doc.expectedVersion)
        .select('id')
      if (error) return error
      if (!data || data.length === 0) {
        const exists = await supabase
          .from('invoices')
          .select('id')
          .eq('id', doc.invoiceId)
          .eq('workspace_id', ctx.workspaceId)
          .maybeSingle()
        if (exists.error) return exists.error
        return exists.data
          ? { code: '40001', message: 'INVOICE_VERSION_CONFLICT' }
          : { code: 'P0002', message: 'INVOICE_NOT_FOUND' }
      }
    }

    if (doc.header) {
      const { error } = await supabase.from('invoices').insert(doc.header)
      if (error) return error
    }

    if (doc.replaceItems) {
      const reversal = await this.reversalOfRecordedMovements(ctx, doc.invoiceId)
      if (reversal.length > 0) {
        const { error } = await supabase.from('stock_movements').insert(reversal)
        if (error) throw new DatabaseError("Failed to give back the edited lines' stock", error)
      }
      const { error } = await supabase
        .from('invoice_items')
        .delete()
        .eq('invoice_id', doc.invoiceId)
      if (error) throw new DatabaseError('Failed to remove the edited lines', error)
    }

    if (doc.itemRows.length > 0) {
      const { error } = await supabase.from('invoice_items').insert(doc.itemRows)
      if (error) {
        // ⚠️ THE INVOICE IS NOT DELETED (rule 4: no compensating DELETE). The
        // header stays, visible and correctable; the migration removes this
        // state entirely.
        throw new DatabaseError(
          `Invoice ${doc.invoiceId} was saved but its items could not be`,
          error,
        )
      }
    }

    if (doc.detailRows.length > 0) {
      let { error } = await supabase.from('invoice_item_details').insert(doc.detailRows)
      if (InvoiceService.isMissingDetailLabelColumn(error)) {
        ;({ error } = await supabase
          .from('invoice_item_details')
          .insert(InvoiceService.withoutDetailLabels(doc.detailRows)))
      }
      // No compensating DELETE here either — it used to delete the invoice.
      if (error) throw new DatabaseError('Failed to create invoice item details', error)
    }

    if (doc.movementRows.length > 0) {
      const { error } = await supabase.from('stock_movements').insert(doc.movementRows)
      // The movement is the only thing that moves stock: an unrecorded one
      // means the invoice exists and the goods never left (lesson 4).
      if (error) throw new DatabaseError('Failed to record stock movements', error)
    }
    return null
  }

  /**
   * The movements that give back EXACTLY what an invoice has moved so far: per
   * product and warehouse, the negative of the net of every movement recorded
   * against it. The same rule as the SQL function; used only before the
   * migration.
   *
   * ⚠️ This replaced re-deriving the stock from `invoice_items` WITHOUT the
   * line's unit — «2 cartons» (48 pieces) came back as 2.
   */
  private async reversalOfRecordedMovements(
    ctx: TenancyContext,
    invoiceId: string,
  ): Promise<Array<Record<string, unknown>>> {
    // variant-stock-01: the variant each movement moved is read too, so it is
    // given back to the same variant. Before the migration the column does not
    // exist (42703) and the movements are read without it.
    const readMovements = (columns: string) =>
      selectAllPages<MovementRow, { message: string; code?: string }>(
        (from, to) =>
          supabase
            .from('stock_movements')
            .select(columns)
            .eq('workspace_id', ctx.workspaceId)
            .eq('reference_type', 'invoice')
            .eq('reference_id', invoiceId)
            .order('id', { ascending: true })
            .range(from, to) as unknown as PromiseLike<{
            data: MovementRow[] | null
            error: { message: string; code?: string } | null
          }>,
      )
    const base = 'id, product_id, quantity, from_warehouse_id, to_warehouse_id'
    let movements = await readMovements(`${base}, variant_id`)
    if (
      movements.error &&
      (movements.error.code === '42703' || movements.error.code === 'PGRST204') &&
      (movements.error.message ?? '').includes('variant_id')
    ) {
      movements = await readMovements(base)
    }
    if (movements.error) {
      throw new DatabaseError('Failed to read the invoice stock movements', movements.error)
    }
    const recorded = movements.data ?? []
    return netReversal(recorded as MovementRow[]).map((m) => ({
      ...m,
      reference_type: 'invoice',
      reference_id: invoiceId,
      workspace_id: ctx.workspaceId,
      user_id: ctx.userId,
    }))
  }

  /**
   * Replace an invoice's items and their details.
   *
   * Delete-then-insert rather than diffing: an invoice's line set is small and
   * edited wholesale, and `ON DELETE CASCADE` removes the old details with the
   * old items, so no orphan can survive. Diffing would buy nothing here and
   * would add a class of bug (stale detail attached to a replaced item).
   */
  private async replaceInvoiceItems(
    invoiceId: string,
    items: InvoiceLine[],
    ctx: TenancyContext,
    type: string,
    /** The invoice's own currency: its new lines are rounded in it (F2-01). */
    currency: string,
    edit: { expectedVersion: number; moneyPatch: Record<string, unknown> },
  ): Promise<void> {
    // M5 SLICE D / A8: Protect package grants from un-atomic line replacement.
    // If this invoice already issued package grants or new lines include packages,
    // editing lines is strictly forbidden to preserve entitlement and liability integrity.
    const { data: existingGrants } = await supabase
      .from('package_credit_ledger')
      .select('id')
      .eq('workspace_id', ctx.workspaceId)
      .eq('source_document_id', invoiceId)
      .eq('entry_type', 'GRANT')
      .is('deleted_at', null)

    if (existingGrants && existingGrants.length > 0) {
      throw new ValidationError(
        'PACKAGE_INVOICE_LINES_LOCKED: Cannot replace lines on an invoice that issued package credit',
      )
    }

    const direction: 1 | -1 = type === 'purchase' ? 1 : -1
    // ⚠️ An EDITED line is derived exactly as a created one is. Without this,
    // the one write path that took `total_price` from the request would still
    // be reachable — on the edit screen instead of the create screen.
    const lines = this.withDerivedLineTotals(items, currency)
    // WP-03 — an edited line obeys the same cut-loss rule a created one does.
    this.assertCutLoss(type, lines)

    const newPkgIds = await this.findPackageProductIds(
      ctx.workspaceId,
      lines.flatMap((l) => (l.productId ? [l.productId] : [])),
    )
    if (newPkgIds.size > 0) {
      throw new ValidationError(
        'PACKAGE_LINE_EDIT_NOT_SUPPORTED: Cannot add or edit package lines via replace items',
      )
    }

    const warehouseId =
      (await this.invoiceWarehouseId(ctx.workspaceId, invoiceId)) ??
      (await this.soleWarehouseId(ctx.workspaceId))

    const itemRows = this.buildItemRows(lines, invoiceId, ctx.userId, ctx.workspaceId)
    const movementRows = await this.planStockMovements(
      lines,
      ctx,
      direction,
      invoiceId,
      warehouseId,
    )

    // ⚠️ ONE TRANSACTION (27 Sep 2026): version check, the header's money, the
    // old lines' stock given back EXACTLY (from the recorded movements — the
    // old code re-derived it without the line's unit, so «2 cartons» gave back
    // 2), the old lines removed, the new ones and their stock written. It used
    // to be six statements, and a failure on the insert left an invoice with
    // no lines and its stock already returned.
    const error = await this.writeInvoiceDocument(ctx, {
      invoiceId,
      itemRows,
      detailRows: this.buildDetailRows(lines, itemRows),
      movementRows,
      replaceItems: true,
      headerPatch: edit.moneyPatch,
      expectedVersion: edit.expectedVersion,
    })
    if (error) {
      if (error.code === '40001') throw new ConflictError('INVOICE_VERSION_CONFLICT')
      if (error.code === '55000') throw new ConflictError('INVOICE_FINALIZED')
      if (error.code === 'P0002') throw new NotFoundError('Invoice')
      throw new DatabaseError('Failed to replace invoice items', error)
    }

    if (direction === -1 && movementRows.length > 0) {
      await this.flagNegativeStock(ctx, invoiceId, movementRows)
    }

    // Give the consumed cost layers their quantities back. Without this an
    // edited sale keeps holding stock it no longer sells, and the layers it
    // drew from stay short for good.
    if (direction === -1) {
      await costing.releaseDocument(ctx, 'invoice', invoiceId)
    } else {
      // A purchase edit would have to unwind layers that later sales may
      // already have consumed. That is a revaluation, not a release, and it
      // belongs with the backdated-entry work rather than being faked here.
      console.warn(
        `[InvoiceService] purchase ${invoiceId} edited: existing cost layers were left as they are`,
      )
    }

    // The new lines carry new ids, so the costing keys differ from the ones
    // just released and the goods move again rather than being deduplicated
    // against the old document.
    await this.applyCosting(
      ctx,
      invoiceId,
      type,
      lines,
      undefined,
      undefined,
      await this.storedExchangeRate(ctx.workspaceId, invoiceId),
    )
  }

  // ─── Batch Update Stock ──────────────────────────────────────────────────
  /**
   * Apply an invoice's items to inventory.
   *
   * `direction` is +1 for a purchase (stock arrives) and -1 for a sale (stock
   * leaves). It is the ONLY thing that differs between the two transaction
   * types — the lookup, the movement rows and the write path are shared.
   *
   * ⚠️ `invoiceId` — H4.
   *
   * These rows were written with `reference_type: 'invoice'` and NO
   * `reference_id`. Every sale movement said it came from an invoice and could
   * not say which one. `purchasing.service` and `manufacturing.service` both
   * write their reference id; this was the only writer that did not, so a
   * product's stock history had a hole exactly where sales are.
   *
   * That matters more since Phase C: `stock_movements` IS the quantity now, so
   * when an on-hand figure looks wrong these rows are the only place the answer
   * lives — and half of them named no document.
   */
  /**
   * The warehouse a sale leaves from, when there is only one it could be.
   *
   * ---------------------------------------------------------------------------
   * ⚠️ SALES MOVED NO WAREHOUSE STOCK AT ALL.
   *
   * Movements written here carried neither `from_warehouse_id` nor
   * `to_warehouse_id`. The Phase C trigger maintains TWO figures from them:
   *
   *     products.quantity        ← updated for any non-transfer movement
   *     warehouse_stock.quantity ← updated ONLY when the movement names a warehouse
   *
   * `warehouse.service.ts` reads `warehouse_stock`. So selling reduced the
   * product total and left the warehouse figure untouched for ever — the shelf
   * said the goods were still there, and the two numbers drifted apart by
   * exactly everything that had ever been sold.
   *
   * ⚠️ AND THE AMBIGUOUS CASE IS NOT GUESSED.
   *
   * With several warehouses, nothing on an invoice line says which building the
   * goods left. Picking one would move stock in a warehouse the goods were
   * never in — a wrong figure in the source of truth, written confidently. With
   * exactly one warehouse there is no choice to make, and that is the only case
   * this resolves. Zero or several leaves the movement unattributed, exactly as
   * before, and the product total still moves.
   */
  /**
   * The warehouse an invoice names (multi-warehouse). null when it names none,
   * or before docs/multi-warehouse-migration.sql (missing column → none).
   */
  private async invoiceWarehouseId(
    workspaceId: string,
    invoiceId: string | undefined,
  ): Promise<string | null> {
    if (!invoiceId) return null
    const { data, error } = await supabase
      .from('invoices')
      .select('warehouse_id')
      .eq('workspace_id', workspaceId)
      .eq('id', invoiceId)
      .maybeSingle()
    if (error) {
      if (['42703', 'PGRST204'].includes(error.code ?? '')) return null
      throw new DatabaseError('Failed to read the invoice warehouse', error)
    }
    return (data as { warehouse_id?: string | null } | null)?.warehouse_id ?? null
  }

  /**
   * «قیمت خرید» = the last price paid (`buy-price.domain.ts`). Called once a
   * purchase's goods are in stock. Never throws: the invoice is already real,
   * and a price display must not undo it. Touches only `products.buy_price` —
   * no sale price, cost layer or journal.
   *
   * ⚠️ An invoice dated BEFORE another purchase of the same product (entered
   * late, or approved late) does not overwrite the newer price.
   */
  private async refreshBuyPrices(ctx: TenancyContext, invoiceId: string): Promise<void> {
    try {
      const { data: invoice, error } = await supabase
        .from('invoices')
        .select('id, date, currency, type')
        .eq('workspace_id', ctx.workspaceId)
        .eq('id', invoiceId)
        .maybeSingle()
      if (error || !invoice || invoice.type !== 'purchase') return

      const { data: items, error: itemsError } = await supabase
        .from('invoice_items')
        .select('product_id, quantity, unit_price, unit')
        .eq('invoice_id', invoiceId)
        .not('product_id', 'is', null)
      if (itemsError || !items || items.length === 0) return

      const ids = [...new Set(items.map((row: { product_id: string }) => String(row.product_id)))]
      let products = await supabase
        .from('products')
        .select('id, unit, currency')
        .eq('workspace_id', ctx.workspaceId)
        .in('id', ids)
      if (products.error && ['42703', 'PGRST204'].includes(products.error.code ?? '')) {
        products = (await supabase
          .from('products')
          .select('id, unit')
          .eq('workspace_id', ctx.workspaceId)
          .in('id', ids)) as typeof products
      }
      if (products.error || !products.data) return

      // Products bought again on a LATER date keep that later price.
      const newer = new Set<string>()
      if (invoice.date) {
        const { data: later, error: laterError } = await supabase
          .from('invoice_items')
          .select('product_id, invoices!inner(date, type, status, workspace_id)')
          .in('product_id', ids)
          .neq('invoice_id', invoiceId)
          .eq('invoices.workspace_id', ctx.workspaceId)
          .eq('invoices.type', 'purchase')
          .neq('invoices.status', 'cancelled')
          .gt('invoices.date', invoice.date)
        if (laterError) {
          console.error(
            '[InvoiceService] newer-purchase check failed:',
            invoiceId,
            laterError.message,
          )
          return
        }
        for (const row of later ?? []) newer.add(String((row as { product_id: string }).product_id))
      }

      const booksCurrency = await baseCurrencyOf(ctx.workspaceId)
      const rate = await this.storedExchangeRate(ctx.workspaceId, invoiceId)
      const prices = latestBuyPrices(
        {
          currency: invoice.currency ?? null,
          exchangeRate: rate,
          booksCurrency,
          lines: items.map((row: Record<string, unknown>) => ({
            productId: String(row.product_id),
            quantity: Number(row.quantity) || 0,
            unitPrice: Number(row.unit_price) || 0,
            unit: (row.unit as string | null) ?? null,
          })),
        },
        new Map(
          (
            products.data as Array<{ id: string; unit: string | null; currency?: string | null }>
          ).map((row) => [
            row.id,
            { id: row.id, unit: row.unit ?? null, currency: row.currency ?? null },
          ]),
        ),
      )

      for (const [productId, price] of prices) {
        if (newer.has(productId)) continue
        const { error: updateError } = await supabase
          .from('products')
          .update({ buy_price: price, updated_at: new Date().toISOString() })
          .eq('workspace_id', ctx.workspaceId)
          .eq('id', productId)
        if (updateError) {
          console.error('[InvoiceService] buy price update failed:', productId, updateError.message)
        }
      }
    } catch (err) {
      console.error('[InvoiceService] buy price refresh failed:', invoiceId, err)
    }
  }

  /** An amount of the invoice's currency, in the books currency, at the invoice's rate. */
  private static inBooksCurrency(amount: number, rate: number): number {
    return inBooksCurrency(amount, rate)
  }

  /** Does this database have somewhere to keep an invoice's rate? */
  private async canStoreExchangeRate(): Promise<boolean> {
    const { error } = await supabase.from('invoices').select('exchange_rate').limit(1)
    if (!error) return true
    if (['42703', 'PGRST204'].includes(error.code ?? '')) return false
    throw new DatabaseError('Failed to check the invoice exchange rate column', error)
  }

  /**
   * The rate an existing invoice was booked at. 1 for an invoice in the books
   * currency, for one made before rates were kept, and on a database without
   * the column — none of which has anything to convert.
   */
  private async storedExchangeRate(workspaceId: string, invoiceId: string): Promise<number> {
    const { data, error } = await supabase
      .from('invoices')
      .select('exchange_rate')
      .eq('workspace_id', workspaceId)
      .eq('id', invoiceId)
      .maybeSingle()
    if (error) {
      if (['42703', 'PGRST204'].includes(error.code ?? '')) return 1
      throw new DatabaseError('Failed to read the invoice exchange rate', error)
    }
    const rate = Number((data as { exchange_rate?: number | string | null } | null)?.exchange_rate)
    return rate > 0 ? rate : 1
  }

  /** A warehouse id from a request must belong to this workspace and not be deleted. */
  private async assertInvoiceWarehouse(workspaceId: string, warehouseId: string): Promise<void> {
    const { data, error } = await supabase
      .from('warehouses')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('id', warehouseId)
      .is('deleted_at', null)
      .maybeSingle()
    if (error) throw new DatabaseError('Failed to check the invoice warehouse', error)
    if (!data) throw new ValidationError('INVOICE_WAREHOUSE_NOT_FOUND')
  }

  private async soleWarehouseId(workspaceId: string): Promise<string | null> {
    const { data, error } = await supabase
      .from('warehouses')
      .select('id')
      .eq('workspace_id', workspaceId)
      // A deleted warehouse is not a place goods can leave from.
      .is('deleted_at', null)
      .limit(2)

    // A failed lookup is «unknown», not «none» — but both leave the movement
    // unattributed, which is the safe direction: the product total still moves
    // and no warehouse is debited on a guess.
    if (error || !data || data.length !== 1) return null

    return (data[0] as { id: string }).id
  }

  private async batchUpdateStock(
    items: InvoiceLine[],
    ctx: TenancyContext,
    direction: 1 | -1 = -1,
    invoiceId?: string | undefined,
  ) {
    if (!items || items.length === 0) return

    // Which warehouse the goods leave from / arrive at: the one the invoice
    // names, else the only one there is (never a guess among several).
    const warehouseId =
      (await this.invoiceWarehouseId(ctx.workspaceId, invoiceId)) ??
      (await this.soleWarehouseId(ctx.workspaceId))

    const movements = await this.planStockMovements(items, ctx, direction, invoiceId, warehouseId)

    if (movements.length > 0) {
      const { error: movementError } = await supabase.from('stock_movements').insert(movements)

      // This insert used to be fire-and-forget, which was survivable while
      // `products.quantity` was written separately. It is not survivable now:
      // the movement is the only thing that moves stock, so swallowing the
      // error means the invoice exists and the goods never left (lesson 4).
      if (movementError) {
        throw new DatabaseError('Failed to record stock movements', movementError)
      }

      // M2 — did this sale take stock below zero? BOTH sales stay recorded
      // (M2.4 forbids silent reject/overwrite/correction); a conflict goes to a
      // person. Read back rather than predicted: the quantity is maintained by
      // the projection trigger.
      if (direction === -1 && invoiceId) {
        await this.flagNegativeStock(ctx, invoiceId, movements)
      }
      // A purchase approved later: its goods arrive now — the auto shelf too.
      if (direction === 1 && invoiceId) {
        await shelves.autoShelveInvoice(ctx, invoiceId)
        await this.refreshBuyPrices(ctx, invoiceId)
      }
    }
  }

  /**
   * The stock movements an invoice's lines cause — built, not written, so the
   * create path can write them in the same transaction as the document.
   */
  private async planStockMovements(
    items: InvoiceLine[],
    ctx: TenancyContext,
    direction: 1 | -1,
    invoiceId: string | undefined,
    warehouseId: string | null,
  ): Promise<Array<{ product_id: string; quantity: number } & Record<string, unknown>>> {
    const { workspaceId, userId } = ctx
    if (!items || items.length === 0) return []

    const productIds = items.flatMap((item) => (item.productId ? [item.productId] : []))

    if (productIds.length === 0) return []

    // ⚠️ SECURITY — scoped to the workspace. Without this filter an invoice
    // could name another shop's product id and move THEIR inventory: the
    // update below writes a new quantity keyed only by product id. Products
    // outside this workspace simply do not enter productMap, so the filtered
    // map below silently skips them.
    const { data: products, error: productsError } = await supabase
      .from('products')
      .select('id, quantity, offering_type')
      .eq('workspace_id', workspaceId)
      .in('id', productIds)

    if (productsError) {
      throw new DatabaseError('Failed to fetch products for stock update', productsError)
    }

    const productMap = new Map()
    for (const product of products) {
      if (movesStock(product.offering_type)) {
        productMap.set(product.id, product.quantity)
      }
    }

    // ─── L1 — MULTI-UOM: the line's unit becomes the BASE quantity ──────────
    //
    // «2 cartons» must reach `stock_movements` as «48 pieces». The conversion
    // is here, in the service, and NOT in the UI — the spec's own warning. A
    // conversion enforced on screen is absent from the API, the importer, the
    // mobile app and every offline write that syncs in later.
    //
    // ⚠️ A product with NO declared units converts by 1, which is every
    // product that existed before L1. See unit-conversion.domain.ts: driving
    // this off `units.conversion_factor` instead would re-read every
    // historical «5 kg» line as 5000 and corrupt the source of truth for every
    // weighed product.
    const unitOptions = await this.loadProductUnits(workspaceId, productIds)

    // ─── PHASE C — the movement IS the update ────────────────────────────────
    //
    // This used to read each product's quantity, add the delta in Node, and
    // write the result back. Three defects in four lines, none of which raised
    // an error:
    //
    //   * read-then-write (lesson 14). Two concurrent sales of the last unit
    //     both read "1 available" and both wrote "0", so one unit was sold
    //     twice and the shortfall never appeared anywhere.
    //   * `Math.max(0, …)` clamped a shortfall to zero (lesson 15), destroying
    //     the only evidence that stock had been oversold.
    //   * it made `products.quantity` a fourth writer of a figure that
    //     purchasing and manufacturing were separately overwriting from the
    //     cost layers. Whichever ran last won.
    //
    // `stock_movements` is now the source of truth and the projection trigger
    // maintains `products.quantity` and `warehouse_stock` from it — inside the
    // database, so the increment is atomic and cannot be raced. Nothing here
    // needs to know the current quantity at all.
    //
    // A shortfall is no longer clamped: if a sale takes stock below zero, the
    // movement records that truthfully and the negative figure is visible.
    // That is information, not corruption — and it is how someone finds out
    // their count was wrong.

    const rows = items
      // Products outside this workspace never entered productMap, so naming
      // another shop's product id moves nothing (lesson 17).
      .filter(
        (item): item is InvoiceLine & { productId: string } =>
          Boolean(item.productId) && productMap.has(item.productId ?? ''),
      )
      .map((item) => {
        // L1 — the line's own unit, converted to the product's base.
        //
        // ⚠️ REFUSED, not silently passed through, when the unit is not one
        // the product declares: storing a carton count as a piece count is a
        // wrong quantity in the source of truth that nothing would flag.
        const converted = toBaseQuantity(
          // WP-03: the shelf loses what was sold AND what was cut away. The
          // invoice total stays on `quantity` alone.
          stockQuantityOfLine(item),
          item.unit ?? null,
          unitOptions.get(item.productId) ?? [],
        )

        if (!converted.ok) {
          throw new ValidationError(`${converted.code}: product ${item.productId}`)
        }

        return {
          product_id: item.productId,
          // The movement must name the transaction that caused it. Hardcoding
          // "sale" made every stock movement look like a sale in reports.
          type: direction === 1 ? 'purchase' : 'sale',
          quantity: direction * converted.baseQuantity,
          // variant-stock-01: the variant the line sells or buys moves too.
          // Named only when set, so documents without variants keep working
          // before the migration.
          ...(item.variantId ? { variant_id: item.variantId } : {}),
          reference_type: 'invoice',
          // H4 — WHICH invoice. Omitted before, so `reference_type` named a kind
          // of document and nothing could reach the document itself.
          //
          // `?? null` rather than dropping the key: an explicit null records
          // «this movement has no document» honestly, and is what the column
          // already holds for every historical row. Guessing one would be worse
          // (§12) — old rows stay unknown.
          reference_id: invoiceId ?? null,
          // A sale leaves a warehouse; a purchase arrives at one. Null when the
          // workspace has zero or several — see soleWarehouseId().
          ...(warehouseId
            ? direction === 1
              ? { to_warehouse_id: warehouseId }
              : { from_warehouse_id: warehouseId }
            : {}),
          workspace_id: workspaceId,
          user_id: userId,
        }
      })

    // ─── V55 P2 — the VARIANT must have the stock, not just the product ─────
    //
    // The costing core's locked consume refuses a sale the PRODUCT cannot
    // cover; until now nothing refused a sale a VARIANT cannot cover: selling
    // «black L» could quietly drain «white M»'s shelf. The refusal is made
    // here, from the movements that name the variant (the same source of truth
    // the variant stock screen reads), and only when the negative-stock policy
    // blocks — the same policy gate `mayIssue` keeps for the product.
    // Best-effort against a racing write by design: the locked consume remains
    // the race-proof guard at the product level.
    if (direction === -1) {
      const variantRows = rows.filter((row) => row.variant_id)
      if (variantRows.length > 0) {
        const settings = await costing.getSettings(ctx)
        if (settings.negativeStock === 'block') {
          const warehouseOf = (row: Record<string, unknown>): string | null =>
            (row['from_warehouse_id'] as string | null | undefined) ??
            (row['to_warehouse_id'] as string | null | undefined) ??
            null
          const demands = variantRows.map((row) => ({
            variantId: String(row.variant_id),
            warehouseId: warehouseOf(row as Record<string, unknown>),
            quantity: Math.abs(Number(row.quantity) || 0),
          }))
          const stock = await this.readVariantStock(workspaceId, [
            ...new Set(variantRows.map((row) => String(row.product_id))),
          ])
          const refusal = checkVariantSalesAvailability({ demands, stock })
          if (refusal) throw new ValidationError(refusal)
        }
      }
    }

    return rows
  }

  /**
   * What the movements say each variant of these products holds (variant ×
   * warehouse), one read per product — the same rpc the variant stock screen
   * uses. On a database before variant-stock-01 there is nothing to read, so
   * nothing is checked rather than a guess: the product-level consume remains
   * the guard, exactly as before this slice.
   */
  private async readVariantStock(
    workspaceId: string,
    productIds: string[],
  ): Promise<VariantStockRowLike[]> {
    const rows: VariantStockRowLike[] = []
    for (const productId of productIds) {
      const { data, error } = await supabase.rpc('product_variant_stock', {
        p_workspace_id: workspaceId,
        p_product_id: productId,
      })
      if (error) {
        const code = (error as { code?: string }).code ?? ''
        const message = (error as { message?: string }).message ?? ''
        const notReady =
          code === 'PGRST202' ||
          code === '42883' ||
          ((code === '42703' || code === 'PGRST204') && message.includes('variant_id'))
        if (notReady) continue
        throw new DatabaseError('Failed to read variant stock', error)
      }
      for (const row of (data ?? []) as Array<{
        variant_id: string
        warehouse_id: string | null
        quantity: number | string
      }>) {
        rows.push({
          variantId: row.variant_id,
          warehouseId: row.warehouse_id,
          quantity: Number(row.quantity) || 0,
        })
      }
    }
    return rows
  }

  /**
   * M2 — file a conflict for every product this sale pushed below zero.
   *
   * ⚠️ NEVER THROWS. The sale is already recorded and the money is already
   * taken; failing to FILE the conflict must not undo it. A swallowed error
   * here costs the warning, not the record — the negative stock is still
   * visible in the product list and in H4's movement history either way.
   */
  /** Queue the after-sale side effects as one job, or run them inline (see create()). */
  private async scheduleAfterCreate(ctx: TenancyContext, input: InvoiceAfterCreate): Promise<void> {
    if (!input.negativeStock && !input.shelve) return
    const wake = wakeJobPoller()
    if (wake) {
      const { error } = await supabase.from('background_jobs').insert({
        job_type: INVOICE_AFTER_CREATE_JOB,
        status: 'pending',
        payload: { ...input, workspaceId: ctx.workspaceId, userId: ctx.userId, role: ctx.role },
        scheduled_at: new Date().toISOString(),
        max_retries: 3,
      })
      if (!error) {
        wake()
        return
      }
      console.warn('[InvoiceService] after-sale job not queued; running inline:', error.message)
    }
    await this.runAfterCreate(ctx, input)
  }

  /** The after-sale side effects themselves; each is idempotent per invoice. */
  async runAfterCreate(ctx: TenancyContext, input: InvoiceAfterCreate): Promise<void> {
    if (input.negativeStock && input.negativeStock.length > 0) {
      await this.flagNegativeStock(ctx, input.invoiceId, input.negativeStock)
    }
    if (input.shelve) {
      await shelves.autoShelveInvoice(ctx, input.invoiceId)
      // «قیمت خرید» follows the last purchase (buy-price.domain.ts).
      await this.refreshBuyPrices(ctx, input.invoiceId)
    }
  }

  private async flagNegativeStock(
    ctx: TenancyContext,
    invoiceId: string,
    movements: { product_id: string; quantity: number }[],
  ): Promise<void> {
    try {
      const productIds = [...new Set(movements.map((m) => m.product_id))]

      const { data, error } = await supabase
        .from('products')
        .select('id, quantity')
        .eq('workspace_id', ctx.workspaceId)
        .in('id', productIds)
        .lt('quantity', 0)

      if (error || !data || data.length === 0) return

      const soldByProduct = new Map<string, number>()
      for (const movement of movements) {
        soldByProduct.set(
          movement.product_id,
          (soldByProduct.get(movement.product_id) ?? 0) + Math.abs(movement.quantity),
        )
      }

      const breaches = detectBreaches(
        data.map((product) => ({
          productId: String(product.id),
          onHandAfter: Number(product.quantity) || 0,
          quantitySold: soldByProduct.get(String(product.id)) ?? 0,
          // The online path has no «what the device believed» — it read the
          // live figure. Left null rather than filled with the current
          // quantity, which would be a fabricated belief (§12).
          deviceBelievedOnHand: null,
        })),
      )

      for (const breach of breaches) {
        // Keyed by the INVOICE, so re-saving the same invoice updates the same
        // conflict instead of filing another (M2.5).
        await conflicts.recordStockBreach(
          { workspaceId: ctx.workspaceId, userId: ctx.userId },
          { productId: breach.productId, mutationId: invoiceId, breach },
        )
      }
    } catch (err) {
      console.error('[Invoice] negative stock detected but the conflict was not filed:', err)
    }
  }

  /**
   * L1 — the units each product may be traded in.
   *
   * ⚠️ AN EMPTY MAP IS THE CORRECT ANSWER, NOT A FAILURE.
   *
   * `product_units` is opt-in: no rows means the product is single-unit and
   * its quantity is already the base, which is every product that existed
   * before L1. A missing TABLE means the same thing on a database that has not
   * run phase-l-02 — so a 42P01 returns an empty map rather than failing the
   * invoice. Refusing to sell because a units table is absent would be a far
   * worse failure than not converting.
   */
  private async loadProductUnits(
    workspaceId: string,
    productIds: string[],
  ): Promise<Map<string, ProductUnitOption[]>> {
    const byProduct = new Map<string, ProductUnitOption[]>()
    if (productIds.length === 0) return byProduct

    const { data, error } = await supabase
      .from('product_unit_options')
      .select(
        'product_id, unit_id, unit_code, conversion_factor_to_base, is_base_unit, is_purchase_default, is_sale_default',
      )
      .eq('workspace_id', workspaceId)
      .in('product_id', productIds)

    if (error) {
      const missing = error.code === '42P01' || error.code === 'PGRST205' || error.code === '42703'
      if (missing) return byProduct
      throw new DatabaseError('Failed to load product units', error)
    }

    for (const row of data ?? []) {
      const list = byProduct.get(row.product_id) ?? []
      list.push({
        unitId: String(row.unit_id),
        unitCode: String(row.unit_code),
        conversionFactorToBase: Number(row.conversion_factor_to_base) || 1,
        isBaseUnit: Boolean(row.is_base_unit),
        isPurchaseDefault: Boolean(row.is_purchase_default),
        isSaleDefault: Boolean(row.is_sale_default),
      })
      byProduct.set(row.product_id, list)
    }

    return byProduct
  }

  // ─── Tax ─────────────────────────────────────────────────────────────────
  /**
   * Compute the document's tax and freeze what produced it.
   *
   * Writes three things: the money figures in MINOR UNITS (so a hundred-line
   * invoice foots exactly), one `invoice_tax_lines` row per component (which
   * is what a return is filed from, written once and never recomputed on
   * read), and the snapshot itself.
   */
  /**
   * Freeze the tax of an invoice whose tax failed at creation (Part C, 5 Dec
   * 2026). The same applyTax the create runs — idempotent: the snapshot is an
   * UPDATE and the breakdown an UPSERT. The ledger is untouched: it booked the
   * tax derived from the lines when the invoice was written.
   */
  async retryTax(
    ctx: TenancyContext,
    invoiceId: string,
  ): Promise<'computed' | 'not_found' | 'not_failed'> {
    const { data: invoice, error } = await supabase
      .from('invoices')
      .select('id, type, date, customer_id, tax_status')
      .eq('workspace_id', ctx.workspaceId)
      .eq('id', invoiceId)
      .maybeSingle()
    if (error) throw new DatabaseError('Failed to read the invoice', error)
    if (!invoice) return 'not_found'
    const row = invoice as {
      type: string | null
      date: string | null
      customer_id: string | null
      tax_status: string | null
    }
    if (row.tax_status !== 'failed') return 'not_failed'

    const { data: items, error: itemsError } = await supabase
      .from('invoice_items')
      .select('id, product_id, quantity, unit_price, discount')
      .eq('invoice_id', invoiceId)
      .order('created_at', { ascending: true })
    if (itemsError) throw new DatabaseError('Failed to read the invoice items', itemsError)

    await this.applyTax(ctx, invoiceId, {
      type: row.type ?? 'sale',
      date: row.date ?? undefined,
      customerId: row.customer_id,
      items: ((items ?? []) as Array<Record<string, unknown>>).map((item) => ({
        id: String(item.id),
        productId: (item.product_id as string | null) ?? undefined,
        productName: '',
        quantity: Number(item.quantity) || 0,
        unitPrice: Number(item.unit_price) || 0,
        discount: Number(item.discount) || 0,
      })) as InvoiceLine[],
    })

    const { error: markError } = await supabase
      .from('invoices')
      .update({ tax_status: 'computed' })
      .eq('workspace_id', ctx.workspaceId)
      .eq('id', invoiceId)
      .eq('tax_status', 'failed')
    if (markError) throw new DatabaseError('Failed to record the computed tax', markError)
    return 'computed'
  }

  private async applyTax(
    ctx: TenancyContext,
    invoiceId: string,
    data: {
      type?: string | undefined
      date?: string | undefined
      items?: InvoiceLine[] | undefined
      customerId?: string | null | undefined
    },
  ): Promise<void> {
    const items = (data.items ?? []).filter((item) => Number(item?.quantity) > 0)
    if (items.length === 0) return

    const entryDate = documentDayOf(data.date ? String(data.date) : null, ctx.timeZone)

    const { computed, snapshot } = await tax.computeAndFreeze(ctx, {
      date: entryDate,
      lines: items.map((item, index) => ({
        lineId: String(item.id ?? index),
        productId: item.productId ?? null,
        categoryId: item.categoryId ?? null,
        quantity: Number(item.quantity) || 0,
        unitPrice: Number(item.unitPrice) || 0,
        discount: Number(item.discount) || 0,
      })),
    })

    // No rule matched any line: this workspace has not configured tax. That is
    // a legitimate state — not every shop here is registered — and it must not
    // write empty rows that would appear on a return as zero-rated turnover.
    const hasTax = computed.summary.length > 0
    if (!hasTax) return

    const { error } = await supabase
      .from('invoices')
      .update({
        net_minor: computed.netMinor,
        tax_minor: computed.taxMinor,
        withholding_minor: computed.withholdingMinor,
        total_minor: computed.totalMinor,
        rounding_residual_minor: computed.roundingResidualMinor,
        tax_snapshot: snapshot,
        tax_config_version: snapshot.configVersion,
      })
      .eq('id', invoiceId)
      .eq('workspace_id', ctx.workspaceId)

    if (error) throw new DatabaseError('Failed to store the computed tax', error)

    const direction = data.type === 'purchase' ? 'purchase' : 'sale'

    // Upserted on (invoice, component, rate) so a retry rewrites the same rows
    // rather than doubling the turnover on a tax return.
    const { error: linesError } = await supabase.from('invoice_tax_lines').upsert(
      computed.summary.map((row) => ({
        workspace_id: ctx.workspaceId,
        invoice_id: invoiceId,
        component_id: row.componentId,
        label_key: row.labelKey,
        treatment: row.treatment,
        rate: row.rate,
        base_minor: row.baseMinor,
        amount_minor: row.amountMinor,
        direction,
        entry_date: entryDate,
      })),
      { onConflict: 'workspace_id,invoice_id,component_id,rate' },
    )

    if (linesError) throw new DatabaseError('Failed to store the tax breakdown', linesError)
  }

  // ─── Costing ─────────────────────────────────────────────────────────────
  /**
   * Move the invoice's goods through the costing core and return what the sale
   * cost.
   *
   * A purchase RECEIVES: each line becomes a cost layer holding what was paid
   * for it, so a later sale can be priced from the purchase it actually drew
   * from.
   *
   * A sale ISSUES: the costing core consumes the oldest layers first and says
   * what they were worth. That figure — and nothing else — is the cost of
   * goods sold.
   *
   * Both directions are idempotent per invoice line, so a retry does not
   * receive the same goods twice or sell the same units twice.
   */
  private async applyCosting(
    ctx: TenancyContext,
    invoiceId: string,
    type: string,
    items: InvoiceLine[],
    date?: string,
    /**
     * When given, a sale line refused with INVENTORY_INSUFFICIENT_STOCK is
     * recorded here and skipped instead of aborting the whole posting.
     *
     * ⚠️ WHY. Stock entered directly (opening quantity, manual adjustment) has
     * no cost layer. Every sale of it threw here, the caller's `.catch` only
     * logged, and the invoice NEVER reached the ledger — so the accounting
     * screens stayed empty while sales were being made. Revenue is a fact the
     * books must hold; an unknown cost is reported, never invented.
     */
    uncosted?: string[],
    /**
     * Books currency per one unit of the invoice's currency. A purchase's cost
     * layer is held in the BOOKS currency, so the price paid is converted here.
     * (A sale's cost comes out of layers that already are.)
     */
    exchangeRate = 1,
  ): Promise<number> {
    const entryDate = documentDayOf(date ? String(date) : null, ctx?.timeZone)
    // Lines without a product are services; they hold no stock and cost
    // nothing to deliver from inventory.
    const stocked = (items ?? []).filter(
      (item): item is InvoiceLine & { productId: string } =>
        Boolean(item?.productId) && Number(item.quantity) > 0,
    )
    if (stocked.length === 0) return 0

    const productIds = [...new Set(stocked.map((item) => item.productId))]
    const { data: prods } = await supabase
      .from('products')
      .select('id, offering_type')
      .eq('workspace_id', ctx.workspaceId)
      .in('id', productIds)
    const movesStockMap = new Map(
      (prods ?? []).map((p: { id: string; offering_type?: string | null }) => [
        p.id,
        movesStock(p.offering_type),
      ]),
    )
    const physicalStocked = stocked.filter((item) => movesStockMap.get(item.productId) ?? true)
    if (physicalStocked.length === 0) return 0

    let costOfGoodsSold = 0

    for (const [index, item] of physicalStocked.entries()) {
      const quantity = Number(item.quantity) || 0
      // The line index makes two lines of the same product on one invoice
      // distinct, which is what keeps the idempotency key honest.
      const line = String(item.id ?? index)

      try {
        if (type === 'purchase') {
          const lineTotal = Number(item.totalPrice) || quantity * (Number(item.unitPrice) || 0)
          await costing.recordReceipt(ctx, {
            productId: item.productId,
            variantId: item.variantId ?? null,
            warehouseId: item.warehouseId ?? null,
            quantity,
            // What was actually paid per unit, after the line discount. The
            // list price would overstate the layer and every profit drawn
            // from it.
            unitCost: quantity > 0 ? (lineTotal * exchangeRate) / quantity : 0,
            entryDate,
            sourceType: 'invoice',
            sourceId: invoiceId,
            sourceLine: line,
          })
        } else {
          const result = await costing.recordIssue(ctx, {
            productId: item.productId,
            variantId: item.variantId ?? null,
            warehouseId: item.warehouseId ?? null,
            // WP-03: the sale issued what was sold plus what was cut away, so
            // the cost of the offcut is part of what this sale consumed. Money
            // never counted it — revenue stays on `quantity` — which is exactly
            // why the loss shows up as a lower margin instead of disappearing.
            quantity: stockQuantityOfLine(item),
            entryDate,
            consumerType: 'invoice',
            consumerId: invoiceId,
            consumerLine: line,
          })
          costOfGoodsSold += result.totalCost
        }
      } catch (err) {
        if (
          uncosted &&
          type !== 'purchase' &&
          String((err as Error)?.message ?? '').includes('INVENTORY_INSUFFICIENT_STOCK')
        ) {
          uncosted.push(String(item.productId))
          continue
        }
        // One line failing must not silently cost the whole invoice nothing.
        // The invoice already exists; what is reported here is that its books
        // are incomplete, which is a fact somebody has to see.
        console.error(`[InvoiceService] costing failed for invoice ${invoiceId} line ${line}:`, err)
        throw err
      }
    }

    return roundMajor(costOfGoodsSold, await baseCurrencyOf(ctx.workspaceId))
  }

  // ─── Accounting Entries ──────────────────────────────────────────────────
  /**
   * Book the invoice in the ledger, through the accounting core's port.
   *
   * What this method used to do, and no longer does:
   *
   *   It looked accounts up by the literal codes '1000', '1200', '2000',
   *   '4000' and '5000'. A shop that numbered its chart of accounts any other
   *   way got no entries at all, and was never told.
   *
   *   It stamped `user_id` on the journal rows and no workspace, so the very
   *   entries it wrote were invisible to the accounting screens, which read
   *   the ledger by workspace.
   *
   *   It inserted the header, inserted the lines, and DELETED the header if
   *   the second insert failed. A crash in between left a header with no lines
   *   in the books permanently.
   *
   *   It had no idempotency: posting the same invoice twice booked its revenue
   *   twice.
   *
   * All four are now the ledger's problem, which is where they belong. This
   * method only says what happened in accounting terms.
   */
  private async createAccountingEntries(
    ctx: TenancyContext,
    invoiceId: string,
    data: {
      type: string
      total: number
      taxTotal?: number | undefined
      items?: InvoiceLine[] | undefined
      invoiceNumber?: string | undefined
      date?: string | undefined
      /**
       * What the goods actually cost, from the consumed cost layers. Passed in
       * rather than computed here: this method has no business deciding which
       * purchase a sale drew from, and when it tried, it used the product's
       * CURRENT buy price for goods bought at a different one.
       */
      costOfGoodsSold?: number | undefined
      /** Books currency per one unit of the invoice's currency. 1 when they are the same. */
      exchangeRate?: number | undefined
    },
  ): Promise<LedgerPostResult> {
    const isPurchase = data.type === 'purchase'
    // The ledger is in the books currency: the invoice's total at its own rate.
    // (`costOfGoodsSold` is already in the books currency — it is read from
    // the cost layers.)
    const rate = Number(data.exchangeRate) > 0 ? Number(data.exchangeRate) : 1
    const total = InvoiceService.inBooksCurrency(Number(data.total) || 0, rate)
    if (total <= 0) return { status: 'nothing_to_post' }

    const taxAmount = Number(data.taxTotal ?? (data as Record<string, unknown>).tax_total) || 0
    const taxTotal = taxAmount > 0 ? InvoiceService.inBooksCurrency(taxAmount, rate) : 0

    // M5-1: the package net the GRANTs recorded as deferred - credited to deferred revenue, released per delivery.
    const deferredRevenue = isPurchase ? 0 : await this.deferredRevenueOfInvoice(ctx, invoiceId)

    const needed: AccountRole[] = isPurchase
      ? ['inventory', 'payable']
      : [
          'receivable',
          'sales',
          'cogs',
          'inventory',
          ...(taxTotal > 0 ? ['tax' as AccountRole] : []),
          ...(deferredRevenue > 0 ? ['deferred_revenue' as AccountRole] : []),
        ]

    const { accounts, missing } = await ledger.ensureAccountsForRoles(ctx, needed)

    if (missing.length > 0) {
      // Not an error the shopkeeper caused, and not a reason to refuse the
      // invoice — but it is not silence either. Their books will have a gap
      // until the chart of accounts names these roles.
      console.warn(
        `[InvoiceService] invoice ${invoiceId} not booked: no account for ${missing.join(', ')}`,
      )
      return { status: 'skipped', missing: missing.map(String) }
    }

    // The lines themselves: `invoiceLedgerLines` (pure, posted by the
    // inventory-avco-01 real-Postgres E2E exactly as here).
    const lines: DraftLine[] = invoiceLedgerLines({
      isPurchase,
      total,
      taxTotal: taxTotal > 0 ? taxTotal : undefined,
      costOfGoodsSold: data.costOfGoodsSold,
      ...(deferredRevenue > 0 ? { deferredRevenue } : {}),
      accounts,
    })

    const outcome = await ledger.postDocument(ctx, {
      sourceType: 'invoice',
      sourceId: invoiceId,
      date: documentDayOf(data.date, ctx?.timeZone),
      description: `${isPurchase ? 'فاکتور خرید' : 'فاکتور فروش'} ${
        data.invoiceNumber || invoiceId.slice(0, 8)
      }`,
      reference: data.invoiceNumber || invoiceId,
      lines,
    })

    if (outcome.status === 'skipped') {
      console.warn(
        `[InvoiceService] invoice ${invoiceId} not booked: ${outcome.missing.join(', ')}`,
      )
      return { status: 'skipped', missing: outcome.missing.map(String) }
    }
    return { status: outcome.status === 'already_posted' ? 'already_posted' : 'posted' }
  }

  /**
   * Post an existing invoice to the ledger — the retry for one whose automatic
   * posting at creation did not happen.
   *
   * ⚠️ WHY THIS EXISTS. Posting at creation runs after the response, and its
   * failures were only a console line: a missing receivable/sales account, a
   * closed period, anything. The invoice then said «not in the ledger» with no
   * reason and no way to try again. This returns the real reason and can be
   * re-run.
   *
   * Safe to repeat: costing is idempotent per invoice line, and the ledger
   * refuses a second entry for the same source (`already_posted`).
   */
  /**
   * Post every invoice in the workspace that has no journal entry yet.
   *
   * The history case: invoices issued while posting was being skipped (no
   * chart of accounts) never reached the ledger, so the journal, trial
   * balance, balance sheet and P&L stayed empty. Idempotent — an invoice
   * already booked comes back `already_posted` and nothing is written twice.
   * Read in ordered 1000-row pages so PostgREST's row cap cannot drop any.
   */
  /**
   * Book invoices that have no journal entry yet — ONE BATCH per call.
   *
   * ⚠️ WHY BATCHED. It used to walk every invoice in one request. Each posting
   * is several round trips (costing, accounts, the posting RPC), so a shop
   * with a few dozen invoices took longer than the client's 15-second
   * timeout: the button always answered «ثبت در دفتر انجام نشد» while the
   * server was still working. Now each call handles at most `batchSize`
   * invoices after `afterId` (ordered by id) and returns `nextCursor`; the
   * client repeats until it is null. The cursor — not «is it posted yet» — is
   * what guarantees progress, so an invoice that cannot be posted is reported
   * once and never loops.
   */
  async postAllUnposted(
    ctx: TenancyContext,
    options: { afterId?: string | null | undefined; batchSize?: number | undefined } = {},
  ): Promise<{
    /** Every invoice in this batch that was looked at. */
    checked: number
    /** Newly booked by THIS call. */
    posted: number
    /** Already had its journal entry (before, or booked by a concurrent call). */
    alreadyPosted: number
    /** Cancelled or awaiting approval — not postable by design. */
    excluded: number
    /**
     * Problems, each with the invoice id and a safe reason. `posted_without_cost`
     * is NOT a failure (the invoice is in posted) — it is the list of invoices
     * whose cost of goods could not be drawn from stock layers.
     */
    skipped: Array<{ invoiceId: string; status: string; detail: string }>
    nextCursor: string | null
  }> {
    const batchSize = Math.min(50, Math.max(1, options.batchSize ?? 25))

    let query = supabase
      .from('invoices')
      .select('id, status')
      .eq('workspace_id', ctx.workspaceId)
      .order('id', { ascending: true })
      .limit(batchSize)
    if (options.afterId) query = query.gt('id', options.afterId)

    const { data, error } = await query
    if (error) throw new DatabaseError('Failed to list invoices for posting', error)
    const rows = (data ?? []) as Array<{ id: string; status: string | null }>

    // Already booked ones are skipped without the costly posting path.
    const ids = rows.map((r) => r.id)
    const bookedIds = new Set<string>()
    if (ids.length > 0) {
      const { data: entries, error: entriesError } = await supabase
        .from('journal_entries')
        .select('source_id')
        .eq('workspace_id', ctx.workspaceId)
        .eq('source_type', 'invoice')
        .in('source_id', ids)
      if (entriesError) throw new DatabaseError('Failed to read posted invoices', entriesError)
      for (const e of (entries ?? []) as Array<{ source_id: string }>) bookedIds.add(e.source_id)
    }

    let posted = 0
    let alreadyPosted = 0
    let excluded = 0
    const skipped: Array<{ invoiceId: string; status: string; detail: string }> = []
    for (const row of rows) {
      if (row.status === 'cancelled' || row.status === AWAITING_APPROVAL_STATUS) {
        excluded++
        continue
      }
      if (bookedIds.has(row.id)) {
        alreadyPosted++
        continue
      }
      try {
        const result = await this.postToLedger(row.id, ctx)
        if (result.status === 'already_posted') {
          alreadyPosted++
        } else if (result.status === 'nothing_to_post') {
          excluded++
        } else if (result.status === 'posted') {
          posted++
          if (result.uncostedProducts && result.uncostedProducts.length > 0) {
            skipped.push({
              invoiceId: row.id,
              status: 'posted_without_cost',
              detail: result.uncostedProducts.join(', '),
            })
          }
        } else if (result.status === 'skipped')
          skipped.push({ invoiceId: row.id, status: 'skipped', detail: result.missing.join(', ') })
        else if (result.status === 'not_postable')
          skipped.push({ invoiceId: row.id, status: 'not_postable', detail: result.reason })
      } catch (err) {
        // One bad invoice must not stop the rest; its reason is reported.
        // A safe reason only: the operational code at the front of a domain
        // error (INVENTORY_…, ACCOUNTING_PERIOD_LOCKED, …). A database error's
        // message can name tables and columns and is logged, not returned.
        const message = err instanceof Error ? err.message : ''
        const code = /^[A-Z][A-Z_]{5,}/.exec(message)?.[0]
        console.error(`[InvoiceService] posting invoice ${row.id} failed:`, err)
        skipped.push({
          invoiceId: row.id,
          status: 'error',
          detail: code ?? 'POSTING_FAILED',
        })
      }
    }

    return {
      checked: rows.length,
      posted,
      alreadyPosted,
      excluded,
      skipped,
      nextCursor: rows.length === batchSize ? rows[rows.length - 1]!.id : null,
    }
  }

  /**
   * Give a sale the cost of goods it was booked without.
   *
   * ⚠️ WHY (INV-000077). A sale of stock that had no cost layer was posted with
   * revenue only. Once that stock has a cost (a purchase recorded late, or the
   * unvalued stock valued), this draws the sale's units from the layers and
   * posts the cost as ITS OWN ENTRY — the original entry is never rewritten.
   *
   * What is posted is the difference between the cost the layers now say and
   * the cost the ledger already holds for this sale, read from the ledger. So
   * a retry after a failure half-way posts exactly what is still missing, and
   * a second call posts nothing.
   */
  async costUncostedSale(
    id: string,
    ctx: TenancyContext,
  ): Promise<{
    status: 'costed' | 'nothing_to_cost' | 'still_uncosted' | 'not_postable' | 'ledger_incomplete'
    /** The cost the consumed layers hold for this sale now. */
    cost: number
    /** What this call added to the ledger. */
    posted: number
    /** Cost the layers hold that the ledger does not, and this call could not post. */
    unposted: number
    uncostedProducts: string[]
  }> {
    await scopes.assertMay(ctx, 'invoice', id, 'invoice.update')
    const invoice = await this.getById(id, ctx)
    const none = { cost: 0, posted: 0, unposted: 0, uncostedProducts: [] as string[] }

    const status = String(invoice?.status ?? '')
    if (
      String(invoice?.type ?? 'sale') !== 'sale' ||
      status === 'cancelled' ||
      status === AWAITING_APPROVAL_STATUS
    ) {
      return { status: 'not_postable', ...none }
    }

    const items = rowsOf(invoice.items ?? invoice.invoice_items).map((item) => ({
      id: textOrNull(item.id) ?? undefined,
      productId: textOrNull(item.productId ?? item.product_id),
      variantId: textOrNull(item.variantId ?? item.variant_id),
      warehouseId: textOrNull(item.warehouseId ?? item.warehouse_id),
      quantity: Number(item.quantity) || 0,
    }))
    const date = String(invoice?.date ?? '')

    const entryDate = documentDayOf(date, ctx?.timeZone)
    const drawn = new Set(
      (await costing.explainDocumentCost(ctx, 'invoice', id)).lines.map((row) =>
        String(row.consumerLine ?? ''),
      ),
    )

    // ⚠️ THE UNITS THIS SALE TOOK ARE GONE. The layers open today belong to the
    // stock still on the shelf; drawing an old sale from them would leave that
    // stock without a cost. So each line that never drew its cost is first
    // COVERED — by layers the shelf does not need, or by a layer of its own at
    // the product's purchase price — and only a covered line is issued.
    const uncosted: string[] = []
    const toIssue: typeof items = []
    const itemProductIds = [
      ...new Set(items.filter((i) => i.productId && i.quantity > 0).map((i) => i.productId)),
    ]
    const { data: itemProds } = await supabase
      .from('products')
      .select('id, offering_type')
      .eq('workspace_id', ctx.workspaceId)
      .in('id', itemProductIds)
    const movesMap = new Map(
      rowsOf(itemProds).map((p) => [String(p.id), movesStock(textOrNull(p.offering_type))]),
    )

    for (const [index, item] of items.entries()) {
      if (!item.productId || item.quantity <= 0 || movesMap.get(item.productId) === false) continue
      const line = String(item.id ?? index)
      if (drawn.has(line)) continue
      const { covered } = await costing.coverSoldUnits(ctx, {
        productId: item.productId,
        variantId: item.variantId ?? null,
        quantity: item.quantity,
        entryDate,
        sourceLine: `sale:${id}:${line}`,
      })
      if (covered) toIssue.push(item)
      else uncosted.push(String(item.productId))
    }
    await this.applyCosting(ctx, id, 'sale', toIssue, entryDate, uncosted)
    const cost = (await costing.explainDocumentCost(ctx, 'invoice', id)).totalCost
    const uncostedProducts = [...new Set(uncosted)]

    const { accounts, missing } = await ledger.ensureAccountsForRoles(ctx, ['cogs', 'inventory'])
    if (missing.length > 0 || !accounts.cogs || !accounts.inventory) {
      return { status: 'ledger_incomplete', cost, posted: 0, unposted: cost, uncostedProducts }
    }

    const key = lateCostKey(id)
    const booksCurrency = String(invoice?.currency || (await baseCurrencyOf(ctx.workspaceId)))
    const held = await ledger.postedOnAccount(
      ctx,
      [
        { sourceType: 'invoice', sourceId: id },
        { sourceType: 'cost_repost', sourceId: key },
      ],
      accounts.cogs,
      booksCurrency,
    )
    const owed = roundMajor(cost - held, booksCurrency)
    if (owed <= 0) {
      return {
        status: uncostedProducts.length > 0 ? 'still_uncosted' : 'nothing_to_cost',
        cost,
        posted: 0,
        unposted: 0,
        uncostedProducts,
      }
    }

    const outcome = await ledger.postDocument(ctx, {
      sourceType: 'cost_repost',
      sourceId: key,
      date: documentDayOf(date, ctx?.timeZone),
      description: `بهای تمام‌شده‌ی فاکتور فروش ${
        invoice?.invoiceNumber ?? invoice?.invoice_number ?? id.slice(0, 8)
      }`,
      reference: id,
      lines: [
        { accountId: accounts.cogs, debit: owed, credit: 0 },
        { accountId: accounts.inventory, debit: 0, credit: owed },
      ],
    })
    // One late-cost entry per sale. A second round of late costing finds the
    // key taken; what it could not post is said, never dropped.
    if (outcome.status !== 'posted') {
      return { status: 'ledger_incomplete', cost, posted: 0, unposted: owed, uncostedProducts }
    }
    void logBusinessEvent({
      userId: ctx.userId,
      workspaceId: ctx.workspaceId,
      entityType: 'invoice',
      entityId: id,
      action: 'cost_recorded',
      title: 'بهای تمام‌شده‌ی فاکتور در دفتر ثبت شد',
      metadata: { cost: owed, uncostedProducts },
      notify: false,
    }).catch((err) => console.error('[InvoiceService] logBusinessEvent failed:', err))

    return {
      status: uncostedProducts.length > 0 ? 'still_uncosted' : 'costed',
      cost,
      posted: owed,
      unposted: 0,
      uncostedProducts,
    }
  }

  /**
   * ⚠️ A RETRY FINISHES THE DOCUMENT IT ALREADY STARTED (audit C-01, 8 Nov 2026).
   *
   * Creating an invoice is not one transaction: `invoice_write_document` commits
   * the invoice, its lines and its stock movements; costing and the ledger run
   * after it. When the ledger step failed the request answered 500 — and the
   * client's retry, with the same idempotency key, was answered «already made»
   * from the replay branch, so the invoice stayed with stock moved and NO
   * journal entry until someone ran «post unposted» by hand.
   *
   * Now a replay of an invoice that is not posted runs the same booking as
   * «post to ledger». Both halves are idempotent (`inventory_consume_layers`
   * per consumer line; one journal entry per source document), so a retry
   * after a lost RESPONSE books nothing twice. A failure here throws again: the
   * client keeps the request queued instead of being told it is done.
   *
   * No capability check of its own: the caller already passed
   * `invoice.create` for this very request; this is that request, finished.
   */
  private async finishReplayedInvoice(
    ctx: TenancyContext,
    invoiceId: string,
    data: CreateInvoice,
    clientRequestId: string | null,
  ): Promise<void> {
    const { data: row, error } = await supabase
      .from('invoices')
      .select('status, document_status')
      .eq('id', invoiceId)
      .eq('workspace_id', ctx.workspaceId)
      .maybeSingle()
    if (error) {
      // Before the J3 migration there is no document_status. The ledger half
      // may still be missing, but re-booking is idempotent per document; the
      // money half does not depend on J3 at all.
      if (error.code === '42703') {
        await this.recordCreationPayments(ctx, invoiceId, data, clientRequestId)
        return
      }
      throw new DatabaseError('Failed to read the replayed invoice', error)
    }
    if (!row) return
    const status = String(row.status ?? '')
    if (status === 'cancelled' || status === AWAITING_APPROVAL_STATUS) return
    if (row.document_status !== 'posted') await this.bookToLedger(invoiceId, ctx)
    // ⚠️ THE MONEY IS PART OF THE CREATION, SO A REPLAY FINISHES IT TOO.
    // Each tranche carries a key derived from the request, so tranches already
    // recorded replay and the ones a failed first attempt never reached are
    // written now. Without this, a retry was told «done» while the invoice and
    // its payments disagreed.
    await this.recordCreationPayments(ctx, invoiceId, data, clientRequestId)
  }

  async postToLedger(id: string, ctx: TenancyContext): Promise<LedgerPostResult> {
    await scopes.assertMay(ctx, 'invoice', id, 'invoice.update')
    return this.bookToLedger(id, ctx)
  }

  /** Costing + journal entry for an invoice that exists. Idempotent. */
  private async bookToLedger(id: string, ctx: TenancyContext): Promise<LedgerPostResult> {
    const invoice = await this.getById(id, ctx)

    const status = String(invoice?.status ?? '')
    if (status === 'cancelled' || status === AWAITING_APPROVAL_STATUS) {
      return { status: 'not_postable', reason: status }
    }

    const type = String(invoice?.type ?? 'sale')
    const rawItems = rowsOf(invoice.items ?? invoice.invoice_items).map(storedLine)
    const booksCurrency = String(invoice?.currency || (await baseCurrencyOf(ctx.workspaceId)))
    const items = this.withDerivedLineTotals(rawItems, booksCurrency)
    const date = String(invoice?.date ?? '')

    const uncosted: string[] = []
    const exchangeRate = await this.storedExchangeRate(ctx.workspaceId, id)
    const cogs = await this.applyCosting(
      ctx,
      id,
      type,
      items,
      date || undefined,
      uncosted,
      exchangeRate,
    )
    const result = await this.createAccountingEntries(ctx, id, {
      type,
      exchangeRate,
      total: Number(invoice?.total) || 0,
      items,
      invoiceNumber: textOrNull(invoice.invoiceNumber ?? invoice.invoice_number) ?? undefined,
      ...(date ? { date } : {}),
      costOfGoodsSold: cogs,
      // ⚠️ THE TAX THE DOCUMENT FROZE (5 Dec 2026). create() books
      // `money.taxTotal`; this repair/replay path booked nothing, so a
      // recovered invoice put its whole total in revenue and no tax liability.
      taxTotal: Number(invoice?.tax_total ?? invoice?.taxTotal) || 0,
    })

    if (result.status === 'posted' || result.status === 'already_posted') {
      await this.markPosted(ctx, id)
    }
    if (result.status === 'posted') {
      void logBusinessEvent({
        userId: ctx.userId,
        workspaceId: ctx.workspaceId,
        entityType: 'invoice',
        entityId: id,
        action: 'posted_to_ledger',
        title: 'سند حسابداری فاکتور در دفتر ثبت شد',
        metadata: uncosted.length > 0 ? { uncostedProducts: [...new Set(uncosted)] } : {},
        notify: false,
      })
    }
    if (result.status === 'posted' && uncosted.length > 0) {
      return { status: 'posted', uncostedProducts: [...new Set(uncosted)] }
    }
    return result
  }

  // ─── Generate Invoice Number ─────────────────────────────────────────────
  private async generateInvoiceNumber(): Promise<string> {
    try {
      const { data, error } = await supabase.rpc('get_next_invoice_number')
      if (!error && data) {
        return `INV-${String(data).padStart(6, '0')}`
      }
    } catch {
      const timestamp = Date.now().toString(36).toUpperCase()
      const random = Math.random().toString(36).substring(2, 6).toUpperCase()
      return `INV-${timestamp}-${random}`
    }
    return `INV-${Date.now().toString(36).toUpperCase()}`
  }

  // ─── Try Start Workflow ──────────────────────────────────────────────────
  /**
   * G6 — route for approval, and say whether the document is HELD.
   *
   * ⚠️ RETURNS A DECISION NOW. It used to return `void` and be called
   * fire-and-forget beside the ledger chain, so the journal entry was booked
   * while the workflow instance was still at step one — «در انتظار تأیید» was a
   * label on a document that had already had its full financial effect.
   *
   * The caller awaits this and does not post when it says `hold`.
   */
  /**
   * Whether this invoice must wait for approval, and on which workflows.
   * READS ONLY — the instances are started by startApprovalWorkflows once the
   * document exists.
   */
  private async decideApprovalRoute(
    ctx: TenancyContext,
    total: number,
    data?: {
      type?: string | undefined
      currency?: string | undefined
      customerId?: string | null | undefined
      /** The total in the books' currency (total × the invoice's rate). */
      totalInBook?: number | undefined
    },
  ): Promise<ApprovalOutcome> {
    const { workspaceId } = ctx
    try {
      // ⚠️ TWO DEFECTS THIS REPLACES.
      //
      // The `workflows` query had NO WORKSPACE FILTER, so the first active
      // invoice workflow in the entire database started approvals on every
      // shop's invoices.
      //
      // And it was unconditional: `total` was accepted as an argument and then
      // never read, so "invoices over 5,000,000 need the manager" was
      // impossible to express — every invoice, of every size, went to
      // approval. Which chain, and whether one is needed at all, is now a
      // RULE the business writes, not a hardcoded "the first one we find".
      const decision = await rules.evaluate(ctx, 'invoice', {
        invoice: {
          total,
          total_book: data?.totalInBook,
          type: data?.type,
          currency: data?.currency,
        },
        customer: { id: data?.customerId },
      })

      if (!decision.requiresApproval) return { kind: 'post_now' }

      // Only templates that actually exist, in THIS workspace, and are active.
      // A rule naming a deleted or foreign template must not hold a document
      // hostage to an approval nobody can grant — see `decideApproval`.
      //
      // One query for all of them, not one per workflow (N+1). The rule's own
      // order is kept, since it decides which workflow starts first.
      const { data: workflows } =
        decision.workflowIds.length > 0
          ? await supabase
              .from('workflows')
              .select('id')
              .in('id', decision.workflowIds)
              .eq('workspace_id', workspaceId)
              .eq('entity_type', 'invoice')
              .eq('is_active', true)
              .is('deleted_at', null)
          : { data: [] as Array<{ id: string }> }
      const found = new Set((workflows ?? []).map((w: { id: string }) => w.id))
      const startable: string[] = decision.workflowIds.filter((id: string) => found.has(id))

      const outcome = decideApproval({
        requiresApproval: decision.requiresApproval,
        workflowIds: startable,
      })

      if (outcome.kind === 'post_now') {
        // A rule demanded approval and named nothing that can grant it. Posting
        // is the safer failure — holding would strand the document with no
        // route out — but it IS a misconfiguration and is said out loud.
        console.warn(
          `[InvoiceService] a rule required approval but no active workflow matched. Posting without approval.`,
        )
        return outcome
      }

      return outcome
    } catch (err) {
      // ⚠️ POSTS ON FAILURE, LOUDLY.
      //
      // If the approval routing itself breaks — the rules engine is down, the
      // workflow insert fails — the choice is between an invoice that posts
      // without the approval it should have had, and an invoice frozen forever
      // with no workflow instance and therefore no way for anyone to release
      // it.
      //
      // The second is worse: it is indistinguishable from "waiting on a
      // colleague" and there is no screen anywhere that would show the
      // difference. Posting leaves a wrong entry that CAN be reversed; the
      // freeze leaves a shop unable to invoice.
      console.error('[InvoiceService] approval routing failed:', err)
      return { kind: 'post_now' }
    }
  }

  /**
   * Start the approval workflows for a held invoice. `false` when they could
   * not be started — the caller then posts, loudly: a held invoice with no
   * workflow instance can never be released (see decideApprovalRoute).
   */
  private async startApprovalWorkflows(
    ctx: TenancyContext,
    invoiceId: string,
    workflowIds: string[],
  ): Promise<boolean> {
    try {
      for (const workflowId of workflowIds) {
        await this.workflowService.startWorkflow(ctx.workspaceId, {
          workflow_id: workflowId,
          entity_type: 'invoice',
          entity_id: invoiceId,
        })
      }
      return true
    } catch (err) {
      console.error(
        `[InvoiceService] approval workflow did not start for ${invoiceId}; posting:`,
        err,
      )
      return false
    }
  }

  /**
   * J3 — record that this document is now POSTED.
   *
   * Called only after the journal entry has actually been written. `posted` is
   * a claim about the ledger, and a document claiming it without an entry
   * behind it is the drift the migration's V3 query looks for.
   *
   * ⚠️ Tolerates the column being absent. On a database that has not run
   * phase-j-03 this is a no-op rather than an error: the invoice is posted
   * either way, and `invoice_state` falls back to reading the ledger directly.
   * Failing here would turn a missing optional column into a failed sale.
   */
  private async markPosted(ctx: TenancyContext, invoiceId: string): Promise<void> {
    await this.setDocumentStatus(ctx, invoiceId, 'posted')
  }

  /** J3 — a cancelled document, on the dimension that means it. */
  private async markCancelled(ctx: TenancyContext, invoiceId: string): Promise<void> {
    await this.setDocumentStatus(ctx, invoiceId, 'cancelled')
  }

  private async setDocumentStatus(
    ctx: TenancyContext,
    invoiceId: string,
    value: 'draft' | 'posted' | 'cancelled',
  ): Promise<void> {
    const { error } = await supabase
      .from('invoices')
      .update({ document_status: value })
      .eq('id', invoiceId)
      .eq('workspace_id', ctx.workspaceId)

    if (!error) return

    if (isMissingSchemaError(error)) {
      console.warn(
        '[InvoiceService] invoices.document_status not migrated; skipping. Run docs/phase-j-03-document-status-migration.sql.',
      )
      return
    }

    // Not fatal — the money is booked and that is what matters — but not
    // silent either: the column now disagrees with the ledger.
    console.error(
      `[InvoiceService] failed to set document_status=${value} on ${invoiceId}:`,
      error.message,
    )
  }

  /**
   * G6 — post a document whose approval has just completed.
   *
   * Called by the workflow service when an instance reaches `approved`. This is
   * the other half of the gate: without it, approving a document would move a
   * status column and still never book anything.
   *
   * Idempotent by construction — the ledger port is idempotent per
   * (sourceType, sourceId), so a replayed approval books nothing twice.
   */
  async postApprovedInvoice(ctx: TenancyContext, invoiceId: string): Promise<void> {
    const invoice = await this.getById(invoiceId, ctx)
    if (!invoice) throw new NotFoundError('Invoice')

    const raw: DbRow = invoice

    // ⚠️ `invoice_items`, and mapped to camelCase.
    //
    // `getById` returns the embed under its DATABASE name with database column
    // names, while `applyCosting` and `batchUpdateStock` both read
    // `item.productId`. Passing the rows through unmapped type-checks fine and
    // silently does nothing: every row fails the `item?.productId` filter, so
    // the costing consumes no layers and the stock never moves — an approved
    // invoice with no effect, which is the exact failure this whole gate
    // exists to prevent.
    const rawItems = rowsOf(raw.invoice_items ?? raw.items).map(storedLine)
    const fallbackCurrency = String(raw.currency || (await baseCurrencyOf(ctx.workspaceId)))
    const items = this.withDerivedLineTotals(rawItems, fallbackCurrency)

    const exchangeRate = await this.storedExchangeRate(ctx.workspaceId, invoiceId)
    const cogs = await this.applyCosting(
      ctx,
      invoiceId,
      String(raw.type ?? 'sale'),
      items,
      textOrNull(raw.date) ?? undefined,
      undefined,
      exchangeRate,
    )

    await this.createAccountingEntries(ctx, invoiceId, {
      exchangeRate,
      invoiceNumber: raw.invoice_number ?? raw.invoiceNumber,
      total: Number(raw.total) || 0,
      type: raw.type,
      date: raw.date,
      currency: raw.currency,
      customerId: raw.customer_id ?? raw.customerId,
      supplierId: raw.supplier_id ?? raw.supplierId,
      items,
      costOfGoodsSold: cogs,
    } as never)

    // Purchase adds, sale removes — the same direction rule `batchUpdateStock`
    // documents, applied at approval time instead of at creation time.
    await this.batchUpdateStock(items, ctx, raw.type === 'purchase' ? 1 : -1, invoiceId)

    // J3 — the document is posted now, and only now. Before approval it was a
    // draft with no ledger entry behind it, which is what made rejection free.
    await this.markPosted(ctx, invoiceId)

    this.invalidateWorkspaceCache(ctx.workspaceId)
  }
}

export default InvoiceService
