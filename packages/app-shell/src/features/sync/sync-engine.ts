// ============================================
// Sync engine (desktop).
//
// Two directions, deliberately separate:
//   pull  server → SQLite: products, customers and invoices by the change-log
//         cursor; a full rebuild through /sync/snapshot on first run or when
//         the server says the cursor fell off the log (`mustRehydrate`)
//   push  SQLite sync_queue → server, one idempotency key per queued row;
//         money goes through the domain routes, never the row writer
//
// Pages travel as Hisabche Sync Binary when the server speaks it (`Accept`)
// and as JSON when it does not — an older server answers JSON and this reads
// it the same way. A WebSocket (`startSyncStream`) wakes the engine when the
// workspace moves; it carries no data, so losing it only delays a sync.
//
// The queue shape mirrors the mobile outbox (clientId / entity / operation /
// payload / attempts / status) so the two can be unified later without a
// data migration.
// ============================================

import { creditRefusalOf, REJECTED_PREFIX, type CommittedEntry } from './outbox-stage'
import type { QueryClient } from '@tanstack/react-query'
import {
  invoiceKeys,
  customerKeys,
  productKeys,
  dashboardKeys,
  getToken,
  getAppEdition,
  type ApiError,
  localRequest,
} from '@hisabche/api'
import { decodePullPage, decodeSnapshotPage, HSB_CONTENT_TYPE } from '@hisabche/sync/wire'
import { connectSyncStream, streamUrl, type StreamHandle } from '@hisabche/sync/stream'
import {
  clampBackfillPage,
  planPackBackfill,
  resolveOfflineSerialSyncConflict,
  syncEntitiesForPacks,
  type OfflineSerialConflict,
  type PackId,
} from '@hisabche/validation'

import { useCurrencyStore, useWorkspaceStore } from '@hisabche/store'

import { API_BASE_URL, apiClient } from '@/shared/lib/api'
import { bridge } from '@/shared/lib/bridge'
import { currentOutboxOwner, headersForEntry, isOwnedBy } from './outbox-owner'
import { hasPulledEverything, loadSyncedTables, markTableSynced } from './device-sync-state'
import { useSyncStore } from '@hisabche/store'
import {
  createPushGate,
  routeFor,
  stripFinancialFields,
  type LocalTable,
  type QueueEntry,
} from '@hisabche/app-bridge'

export const MAX_ATTEMPTS = 5

const num = (value: unknown): number =>
  typeof value === 'number' ? value : Number(value ?? 0) || 0
const str = (value: unknown): string | null => (typeof value === 'string' ? value : null)
const nowIso = (): string => new Date().toISOString()

// ============================================
// Pull
//
// ⚠️ WHAT THIS REPLACED, TWICE.
//
// 1. Every sync fetched `page: 1, limit: 200` of each list. The list endpoints
//    cap `limit` at 100 and ignore `page`, so the offline copy held the newest
//    100 products and customers and never the rest.
// 2. The rebuild then walked the REST list endpoints — which do not return
//    `version`. Every row landed at the local default, so the first offline
//    edit of anything the server had ever changed was refused as a version
//    conflict. Invoices were a newest-100 window, re-downloaded on each sync.
//
// Now: a rebuild walks `/sync/snapshot` (the lean pull columns, `version`
// included, keyset by id, every invoice), starting from the head read BEFORE
// the walk so a change made during it is pulled again rather than missed; after
// that only the change log travels. Customers are rebuilt first so an invoice
// can take its customer's name from the device.
// ============================================

/** Rebuild order matters: invoices read their customer's name from the device. */
/**
 * The tables a sale needs, and nothing else.
 *
 * The app is usable once these are on the device: the products to sell, the
 * customers to sell them to, the warehouse the stock sits in and the stock
 * itself. Everything else (the invoices, the branches, the rates) can arrive
 * in the background without anyone waiting for it.
 */
const ESSENTIAL_ENTITIES = ['product', 'customer', 'warehouse', 'product_stock'] as const

/** The rest of the operational set, filled in the background. */
const BACKGROUND_ENTITIES = [
  'invoice',
  'branch',
  'exchange_rate',
  // Customer advances, then the movements that consume them. A device that had
  // only the receipt would offer the whole amount again on the next sale.
  'order_deposits',
  'order_deposit_applications',
  'order_deposit_refunds',
  // V70.2 — the four tables that had a local home and no way to reach it.
  // Background, not essential: a sale can be made before a variant or a repair
  // ticket arrives, but a session delivered on the other shift, a package
  // credit already spent and a ticket already opened must arrive at all.
  'product_variants',
  'service_delivery_sessions',
  'package_credit_ledger',
  'repair_tickets',
  // A teacher's bookings (5 Dec 2026, docs/appointments-sync-01): the calendar
  // opens offline. Written on the device by the local appointment routes.
  'appointments',
  // A group class's students and attendance (docs/appointments-sync-02).
  'appointment_participants',
  // Sync entity coverage: the server can now emit change-log rows for these
  // five. They are READ-ONLY on the device — the mapper below stores the
  // server's version so a reader can show it, not so the device can edit it.
  'cost_layer',
  'stock_batches',
  'stock_serials',
  'inventory_settings',
  'account',
] as const

const DELTA_ENTITIES = [...ESSENTIAL_ENTITIES, ...BACKGROUND_ENTITIES] as const
type DeltaEntity = (typeof DELTA_ENTITIES)[number]

/** Entities retired with is_active = 0 rather than removed (a queued change may reference them). */
const RETIRED_NOT_REMOVED: ReadonlySet<DeltaEntity> = new Set(['customer', 'product'])

const SNAPSHOT_PAGE = 500
const SNAPSHOT_MAX_PAGES = 1000
const DELTA_PAGE = 500
const DELTA_MAX_PAGES = 200

/**
 * Server rows (snake_case, the lean pull columns) → local SQLite rows.
 *
 * ⚠️ `version` IS CARRIED. It is the optimistic-concurrency token an offline
 * edit sends back as `expectedVersion`; a row stored without it is an edit the
 * server will refuse.
 */
const FROM_LOG: Record<DeltaEntity, (r: Record<string, unknown>) => Record<string, unknown>> = {
  product: (r) => ({
    id: r.id,
    name: str(r.name) ?? '',
    barcode: str(r.barcode),
    sku: str(r.sku),
    category: str(r.category),
    quantity: num(r.quantity),
    unit: str(r.unit),
    min_stock_level: num(r.min_stock_level),
    buy_price: num(r.buy_price),
    sell_price: num(r.sell_price),
    offering_type: str(r.offering_type) ?? 'goods',
    // A service's usual length (null = not stated); never invented.
    session_duration_min:
      r.session_duration_min === null || r.session_duration_min === undefined
        ? null
        : num(r.session_duration_min),
    // `deleted_at` was read here too; no such column exists (a delete is a
    // `delete` change), so it was always undefined. Guard: sync-pull-columns.test.ts.
    is_active: r.is_active === false ? 0 : 1,
    updated_at: str(r.updated_at) ?? nowIso(),
    version: num(r.version) || 1,
    dirty: 0,
  }),
  customer: (r) => ({
    id: r.id,
    full_name: str(r.full_name) ?? '',
    phone: str(r.phone),
    email: str(r.email),
    address: typeof r.address === 'string' ? r.address : JSON.stringify(r.address ?? null),
    opening_balance: num(r.opening_balance),
    type: str(r.type),
    is_active: r.is_active === false ? 0 : 1,
    updated_at: str(r.updated_at) ?? nowIso(),
    version: num(r.version) || 1,
    dirty: 0,
  }),
  warehouse: (r) => ({
    id: r.id,
    workspace_id: str(r.workspace_id) ?? '',
    name: str(r.name) ?? '',
    location: str(r.location) ?? '',
    branch_id: str(r.branch_id),
    is_active: r.is_active === false ? 0 : 1,
    updated_at: str(r.updated_at) ?? nowIso(),
    sync_state: 'synced',
    origin: 'server',
  }),
  branch: (r) => ({
    id: r.id,
    workspace_id: str(r.workspace_id) ?? '',
    code: str(r.code) ?? '',
    name: str(r.name) ?? '',
    parent_branch_id: str(r.parent_branch_id),
    is_active: r.is_active === false ? 0 : 1,
    updated_at: str(r.updated_at) ?? nowIso(),
    sync_state: 'synced',
    origin: 'server',
  }),
  exchange_rate: (r) => ({
    id: r.id,
    workspace_id: str(r.workspace_id) ?? '',
    currency_code: str(r.currency_code) ?? '',
    rate: num(r.rate),
    rate_date: str(r.rate_date) ?? nowIso(),
    updated_at: str(r.updated_at) ?? nowIso(),
    sync_state: 'synced',
    origin: 'server',
  }),
  product_stock: (r) => ({
    id: r.id,
    workspace_id: str(r.workspace_id) ?? '',
    product_id: str(r.product_id) ?? '',
    warehouse_id: str(r.warehouse_id) ?? '',
    // The server counts in `quantity`; the device counts in `qty`.
    qty: num(r.quantity),
    updated_at: str(r.updated_at) ?? nowIso(),
    sync_state: 'synced',
    origin: 'server',
  }),
  invoice: (r) => ({
    id: r.id,
    invoice_number: str(r.invoice_number),
    type: str(r.type) ?? 'sale',
    customer_id: str(r.customer_id),
    date: str(r.date) ?? nowIso(),
    subtotal: num(r.subtotal),
    discount_total: num(r.discount_total),
    tax_total: num(r.tax_total),
    total: num(r.total),
    paid_amount: num(r.paid_amount),
    payment_method: str(r.payment_method),
    // A row that names no currency is in the books currency — the one this
    // device was told by the server, not a currency named in this file.
    currency: str(r.currency) ?? useCurrencyStore.getState().primaryCurrency,
    status: str(r.status) ?? 'pending',
    notes: str(r.notes),
    updated_at: str(r.updated_at) ?? nowIso(),
    version: num(r.version) || 1,
    dirty: 0,
  }),
  // ─── Customer advances ───────────────────────────────────────
  //
  // ⚠️ THE RECEIPT ROW ALONE IS NOT THE BALANCE. What is left of a deposit is
  // the receipt minus its applications and refunds, so all three entities are
  // pulled; a device with only the first would offer spent money again.
  order_deposits: (r) => ({
    id: r.id,
    workspace_id: str(r.workspace_id) ?? '',
    order_id: str(r.order_id) ?? '',
    customer_id: str(r.customer_id) ?? '',
    amount_minor: num(r.amount_minor),
    payment_method: str(r.payment_method) ?? 'cash',
    applied_invoice_id: str(r.applied_invoice_id),
    // NULL stays NULL: an unknown currency is not «the books currency».
    currency: str(r.currency),
    posting_status: str(r.posting_status),
    // ⚠️ `journal_entry_id` IS ABSENT ON PURPOSE. It names an entry in the
    // books that wrote the receipt; writing the server's id over the one this
    // device's own ledger holds would point at an entry it does not have.
    created_at: str(r.created_at) ?? nowIso(),
    updated_at: str(r.created_at) ?? nowIso(),
    origin: 'server',
    sync_state: 'synced',
  }),
  order_deposit_applications: (r) => ({
    id: r.id,
    workspace_id: str(r.workspace_id) ?? '',
    deposit_id: str(r.deposit_id) ?? '',
    invoice_id: str(r.invoice_id) ?? '',
    amount_minor: num(r.amount_minor),
    currency: str(r.currency) ?? '',
    idempotency_key: str(r.idempotency_key) ?? '',
    // ⚠️ NO `payment_id` ON A PULLED MOVEMENT. It names a payment in the
    // server's books that this device does not have; `countsAgainstDeposit`
    // only counts a movement whose payment is posted, so filling it in would
    // hide the application and offer the same money again.
    sync_status: 'posted',
    created_by: str(r.created_by),
    created_at: str(r.created_at) ?? nowIso(),
    updated_at: str(r.created_at) ?? nowIso(),
    origin: 'server',
    sync_state: 'synced',
  }),
  order_deposit_refunds: (r) => ({
    id: r.id,
    workspace_id: str(r.workspace_id) ?? '',
    deposit_id: str(r.deposit_id) ?? '',
    amount_minor: num(r.amount_minor),
    currency: str(r.currency) ?? '',
    method: str(r.method) ?? 'cash',
    reason: str(r.reason) ?? '',
    idempotency_key: str(r.idempotency_key) ?? '',
    sync_status: 'posted',
    created_by: str(r.created_by),
    created_at: str(r.created_at) ?? nowIso(),
    updated_at: str(r.created_at) ?? nowIso(),
    origin: 'server',
    sync_state: 'synced',
  }),
  // ─── V70.2: the four pulled tables ───────────────────────────────────────
  //
  // ⚠️ `version` IS WRITTEN WHERE THE LOCAL TABLE HAS IT (`product_variants`
  // and `repair_tickets`, migration v26). The session and the credit ledger
  // predate the version column locally, so a version sent for them would be
  // dropped by `WRITABLE_COLUMNS` — and neither is writable from a device
  // anyway (the server refuses the write, not the column).
  product_variants: (r) => ({
    id: r.id,
    workspace_id: str(r.workspace_id) ?? '',
    version: num(r.version) || 1,
    template_product_id: str(r.template_product_id) ?? '',
    sku: str(r.sku) ?? '',
    barcode: str(r.barcode),
    // jsonb on the server, TEXT on the device: a raw string is already JSON.
    attributes:
      typeof r.attributes === 'string' ? r.attributes : JSON.stringify(r.attributes ?? []),
    price_override_minor: r.price_override_minor === null ? null : num(r.price_override_minor),
    cost_override_minor: r.cost_override_minor === null ? null : num(r.cost_override_minor),
    is_active: r.is_active === false ? 0 : 1,
    created_at: str(r.created_at) ?? nowIso(),
    // The server's variant table has no `updated_at`; the local one wants a
    // value, and `created_at` is the truth we have.
    updated_at: str(r.created_at) ?? nowIso(),
    origin: 'server',
    sync_state: 'synced',
  }),
  service_delivery_sessions: (r) => ({
    id: r.id,
    workspace_id: str(r.workspace_id) ?? '',
    customer_id: str(r.customer_id) ?? '',
    subject_type: str(r.subject_type) ?? 'customer',
    employee_id: str(r.employee_id),
    session_type: str(r.session_type),
    service_offering_id: str(r.service_offering_id) ?? '',
    practitioner_id: str(r.practitioner_id),
    branch_id: str(r.branch_id),
    session_date: str(r.session_date) ?? '',
    start_time: str(r.start_time) ?? '',
    end_time: str(r.end_time) ?? '',
    duration_minutes: num(r.duration_minutes),
    status: str(r.status) ?? 'scheduled',
    settlement_method: str(r.settlement_method) ?? 'package_credit',
    package_credit_id: str(r.package_credit_id),
    invoice_id: str(r.invoice_id),
    client_notes: str(r.client_notes),
    internal_notes: str(r.internal_notes),
    created_at: str(r.created_at) ?? nowIso(),
    updated_at: str(r.updated_at) ?? nowIso(),
    origin: 'server',
    sync_state: 'synced',
  }),
  package_credit_ledger: (r) => ({
    id: r.id,
    workspace_id: str(r.workspace_id) ?? '',
    customer_id: str(r.customer_id) ?? '',
    package_product_id: str(r.package_product_id) ?? '',
    entry_type: str(r.entry_type) ?? '',
    // CREDITS, not money: the balance is derived from every entry, so a
    // rounded quantity would make the device show credits the customer does
    // not have.
    quantity: num(r.quantity),
    unit: str(r.unit),
    source_document_type: str(r.source_document_type),
    source_document_id: str(r.source_document_id),
    source_line_id: str(r.source_line_id),
    reference_entry_id: str(r.reference_entry_id),
    idempotency_key: str(r.idempotency_key),
    notes: str(r.notes),
    expires_at: str(r.expires_at),
    effective_date: str(r.effective_date) ?? '',
    created_at: str(r.created_at) ?? nowIso(),
    updated_at: str(r.updated_at) ?? nowIso(),
    origin: 'server',
    sync_state: 'synced',
  }),
  appointments: (r) => ({
    id: r.id,
    workspace_id: str(r.workspace_id) ?? '',
    version: num(r.version) || 1,
    customer_id: str(r.customer_id),
    staff_employee_id: str(r.staff_employee_id),
    service_product_id: str(r.service_product_id) ?? '',
    start_time: str(r.start_time) ?? '',
    end_time: str(r.end_time) ?? '',
    status: str(r.status) ?? 'scheduled',
    notes: str(r.notes),
    class_kind: str(r.class_kind),
    meeting_url: str(r.meeting_url),
    recurrence_group_id: str(r.recurrence_group_id),
    created_at: str(r.created_at) ?? nowIso(),
    // The pull carries no updated_at for a booking (docs/appointments-sync-01).
    updated_at: str(r.created_at) ?? nowIso(),
    origin: 'server',
    sync_state: 'synced',
  }),
  appointment_participants: (r) => ({
    id: r.id,
    workspace_id: str(r.workspace_id) ?? '',
    version: num(r.version) || 1,
    appointment_id: str(r.appointment_id) ?? '',
    customer_id: str(r.customer_id) ?? '',
    attendance: str(r.attendance) ?? 'expected',
    invoice_id: str(r.invoice_id),
    marked_at: str(r.marked_at),
    created_at: str(r.created_at) ?? nowIso(),
    origin: 'server',
    sync_state: 'synced',
  }),
  repair_tickets: (r) => ({
    id: r.id,
    workspace_id: str(r.workspace_id) ?? '',
    version: num(r.version) || 1,
    number: num(r.number),
    customer_id: str(r.customer_id) ?? '',
    serial_id: str(r.serial_id),
    device_label: str(r.device_label) ?? '',
    problem: str(r.problem) ?? '',
    status: str(r.status) ?? 'received',
    // The server decides warranty from the serial; the device only displays it.
    under_warranty: r.under_warranty === true ? 1 : 0,
    estimate_minor: r.estimate_minor === null ? null : num(r.estimate_minor),
    currency: str(r.currency),
    technician_employee_id: str(r.technician_employee_id),
    promised_on: str(r.promised_on),
    invoice_id: str(r.invoice_id),
    created_by: str(r.created_by) ?? '',
    created_at: str(r.created_at) ?? nowIso(),
    updated_at: str(r.updated_at) ?? nowIso(),
    closed_at: str(r.closed_at),
    origin: 'server',
    sync_state: 'synced',
  }),
  cost_layer: (r) => ({
    id: r.id,
    workspace_id: str(r.workspace_id) ?? '',
    version: num(r.version) || 1,
    product_id: str(r.product_id) ?? '',
    variant_id: str(r.variant_id),
    warehouse_id: str(r.warehouse_id),
    source_type: str(r.source_type) ?? '',
    source_id: str(r.source_id),
    source_line: str(r.source_line),
    received_qty: num(r.received_qty),
    remaining_qty: num(r.remaining_qty),
    unit_cost: num(r.unit_cost),
    currency: str(r.currency) ?? '',
    entry_date: str(r.entry_date) ?? '',
    created_at: str(r.created_at) ?? nowIso(),
    origin: 'server',
    sync_state: 'synced',
  }),
  stock_batches: (r) => ({
    id: r.id,
    workspace_id: str(r.workspace_id) ?? '',
    version: num(r.version) || 1,
    product_id: str(r.product_id) ?? '',
    batch_number: str(r.batch_number) ?? '',
    expiry_date: str(r.expiry_date),
    manufactured_date: str(r.manufactured_date),
    received_qty: num(r.received_qty),
    remaining_qty: num(r.remaining_qty),
    cost_layer_id: str(r.cost_layer_id),
    warehouse_id: str(r.warehouse_id),
    received_on: str(r.received_on) ?? '',
    recalled_at: str(r.recalled_at),
    recalled_reason: str(r.recalled_reason),
    created_at: str(r.created_at) ?? nowIso(),
    origin: 'server',
    sync_state: 'synced',
  }),
  stock_serials: (r) => ({
    id: r.id,
    workspace_id: str(r.workspace_id) ?? '',
    version: num(r.version) || 1,
    product_id: str(r.product_id) ?? '',
    serial_number: str(r.serial_number) ?? '',
    status: str(r.status) ?? 'in_stock',
    batch_id: str(r.batch_id),
    cost_layer_id: str(r.cost_layer_id),
    unit_cost_minor: num(r.unit_cost_minor),
    warehouse_id: str(r.warehouse_id),
    received_on: str(r.received_on) ?? '',
    invoice_id: str(r.invoice_id),
    sold_on: str(r.sold_on),
    created_at: str(r.created_at) ?? nowIso(),
    origin: 'server',
    sync_state: 'synced',
  }),
  inventory_settings: (r) => ({
    id: r.id,
    workspace_id: str(r.workspace_id) ?? '',
    version: num(r.version) || 1,
    costing_method: str(r.costing_method) ?? 'fifo',
    negative_stock: str(r.negative_stock) ?? 'block',
    updated_at: str(r.updated_at) ?? nowIso(),
    origin: 'server',
    sync_state: 'synced',
  }),
  account: (r) => ({
    id: r.id,
    workspace_id: str(r.workspace_id) ?? '',
    version: num(r.version) || 1,
    code: str(r.code) ?? '',
    name: str(r.name) ?? '',
    type: str(r.type) ?? '',
    role: str(r.role),
    kind: str(r.kind),
    parent_id: str(r.parent_id),
    is_group: r.is_group === true ? 1 : 0,
    is_active: r.is_active === false ? 0 : 1,
    created_at: str(r.created_at) ?? nowIso(),
    origin: 'server',
    sync_state: 'synced',
  }),
}

/** Accept header: binary preferred, JSON understood. */
const HSB_ACCEPT = `${HSB_CONTENT_TYPE}, application/json;q=0.5`

/** GET a sync endpoint as bytes and return its body, binary or JSON. */
async function getSyncBody<T>(
  path: string,
  params: Record<string, unknown>,
  decodeBinary: (bytes: Uint8Array) => T,
): Promise<T> {
  const response = await apiClient.get<ArrayBuffer>(path, {
    params,
    headers: { Accept: HSB_ACCEPT },
    responseType: 'arraybuffer',
  })
  const bytes = new Uint8Array(response.data)
  const type = String((response.headers as Record<string, unknown>)['content-type'] ?? '')
  if (type.includes(HSB_CONTENT_TYPE)) return decodeBinary(bytes)
  return JSON.parse(new TextDecoder().decode(bytes)) as T
}

const cursorKey = (workspaceId: string) => `hisabche.desktop.syncCursor:${workspaceId}`

export function readCursor(workspaceId: string): number | null {
  try {
    const raw = localStorage.getItem(cursorKey(workspaceId))
    const value = raw === null ? NaN : Number(raw)
    return Number.isInteger(value) && value >= 0 ? value : null
  } catch {
    return null
  }
}

function writeCursor(workspaceId: string, cursor: number): void {
  try {
    localStorage.setItem(cursorKey(workspaceId), String(cursor))
  } catch {
    // A lost cursor costs one snapshot on the next pull, nothing more.
  }
}

export interface PullPage {
  changes: Array<{
    syncVersion?: number | undefined
    entityType: string
    entityId: string
    operation: 'create' | 'update' | 'delete'
    data: Record<string, unknown> | null
  }>
  nextCursor: number
  hasMore: boolean
  mustRehydrate: boolean
}

interface SnapshotPage {
  rows: Array<Record<string, unknown>>
  nextAfter: string | null
  hasMore: boolean
}

/** Invoices carry no customer name: keep the device's, or read the local customer's. */
async function attachCustomerNames(rows: Array<Record<string, unknown>>): Promise<void> {
  const desktop = bridge()
  if (!desktop) return
  for (const row of rows) {
    const {
      rows: [local],
    } = await desktop.db.query<Record<string, unknown>>({
      table: 'invoice',
      where: { id: String(row.id) },
      limit: 1,
    })
    let name = str(local?.customer_name)
    if (!name && typeof row.customer_id === 'string') {
      const {
        rows: [customer],
      } = await desktop.db.query<Record<string, unknown>>({
        table: 'customer',
        where: { id: row.customer_id },
        limit: 1,
      })
      name = str(customer?.full_name)
    }
    if (name) row.customer_name = name
  }
}

/**
 * Make the device's lines of each invoice exactly the server's (the server
 * sends them as `items` on every invoice row). Lines the server no longer has
 * are removed — except one with an unsent local edit (`dirty`), which
 * removeMany keeps. A row without an `items` array (an older server) leaves
 * the device's lines untouched rather than reading as «no lines».
 */
async function storeInvoiceItems(invoices: Array<Record<string, unknown>>): Promise<number> {
  const desktop = bridge()
  if (!desktop) return 0
  let written = 0
  for (const invoice of invoices) {
    if (!Array.isArray(invoice.items)) continue
    const invoiceId = String(invoice.id)
    const updatedAt = str(invoice.updated_at) ?? nowIso()
    const items = (invoice.items as Array<Record<string, unknown>>).map((item) => ({
      id: item.id,
      invoice_id: invoiceId,
      product_id: str(item.product_id),
      product_name: str(item.product_name) ?? '',
      quantity: num(item.quantity),
      // WP-03 — «پرت برش». A pulled invoice that dropped it would cancel on the
      // device by putting back only the sold metres, while the server put back
      // the offcut too: the same invoice, two different shelves.
      cut_loss_quantity: num(item.cut_loss_quantity),
      unit_price: num(item.unit_price),
      discount: num(item.discount),
      total_price: num(item.total_price),
      updated_at: updatedAt,
      dirty: 0,
    }))
    const keep = new Set(items.map((item) => String(item.id)))
    const { rows: local } = await desktop.db.query<Record<string, unknown>>({
      table: 'invoice_item',
      where: { invoice_id: invoiceId },
      limit: 1000,
    })
    const stale = local.map((row) => String(row.id)).filter((id) => !keep.has(id))
    if (stale.length > 0) await desktop.db.removeMany('invoice_item', stale)
    if (items.length > 0) written += await desktop.db.upsertMany('invoice_item', items)
  }
  return written
}

/** The lines of invoices the server deleted (their header is gone too). */
async function removeInvoiceItems(invoiceIds: string[]): Promise<void> {
  const desktop = bridge()
  if (!desktop) return
  for (const invoiceId of invoiceIds) {
    const { rows: local } = await desktop.db.query<Record<string, unknown>>({
      table: 'invoice_item',
      where: { invoice_id: invoiceId },
      limit: 1000,
    })
    if (local.length > 0)
      await desktop.db.removeMany(
        'invoice_item',
        local.map((row) => String(row.id)),
      )
  }
}

/**
 * D3: drop the device-written projection of an invoice the server accepted.
 *
 * The local engine owns those two tables, so the delete is ONE transaction
 * there. Nothing is compensated here: the pull that follows brings the
 * server's row with the official number, and stock and balances are rebuilt
 * from the pulled rows.
 */
/**
 * Delete the device's own projection of a sale the server now owns (D3).
 *
 * Best-effort on purpose: the push has ALREADY succeeded when this runs, so a
 * cleanup that fails must never turn a delivered change into «will retry» —
 * that would resend an invoice the server already has. The pull that follows
 * brings the server's row over the projection, and the next sync deletes it.
 */
async function discardInvoiceProjection(invoiceId: string): Promise<void> {
  try {
    // Through the shared door, which stamps the signed-in user and the queue
    // marker: the engine names nobody on its own.
    await localRequest('DELETE', `/invoices/${invoiceId}/projection`)
  } catch {
    // Reconciled by the pull; never fatal to the push.
  }
}

/**
 * Confirm server acceptance of an invoice (V68.5):
 * Updates the local row with the official server invoice_number and id in ONE transaction.
 */
async function confirmServerInvoice(
  clientId: string,
  serverId: string,
  invoiceNumber: string,
): Promise<boolean> {
  try {
    const res = await localRequest<{ confirmed?: boolean }>(
      'POST',
      `/invoices/${clientId}/confirm-server`,
      { serverId, invoiceNumber },
    )
    return Boolean(res?.confirmed)
  } catch {
    return false
  }
}

/**
 * Confirm server acceptance of a payment (V70 §8), the mirror of
 * `confirmServerInvoice`: the server's id and number land on the device's row
 * and everything hung on the device id moves with it, in ONE transaction.
 *
 * Best-effort: the push already succeeded. A failure here leaves the device row
 * under its own id; it is never turned into «will retry», which would resend a
 * payment the server already has (the key would replay it, but the row must
 * not look unsent).
 */
async function confirmServerPayment(
  clientId: string,
  serverId: string,
  paymentNumber: string | null,
): Promise<boolean> {
  try {
    const res = await localRequest<{ confirmed?: boolean }>(
      'POST',
      `/payments/${clientId}/confirm-server`,
      { serverId, ...(paymentNumber ? { paymentNumber } : {}) },
    )
    return Boolean(res?.confirmed)
  } catch {
    return false
  }
}

/**
 * Write the SERVER's answer about credit onto the local invoice row (V53 OD-3).
 *
 * The device never decides this: `pending_validation` and `rejected` are set only from a refusal the server
 * actually sent, and the row stays out of revenue until it says `validated`. Failure to write is not fatal —
 * the outbox stage still tells the truth about the sale — and it must not stop the next queue entry.
 */
async function markCreditStatus(
  invoiceId: string,
  status: 'pending_validation' | 'rejected',
): Promise<void> {
  try {
    await localRequest('POST', `/invoices/${invoiceId}/credit-status`, { status })
  } catch {
    // The pull may already have replaced the projection with the server's row.
  }
}

/** Every row of one entity, walking /sync/snapshot to the end. */
/**
 * Who is in a session (M4.5). The server attaches each session's participants
 * to its pull row; the device stores them in its own relation so an offline
 * screen reads the same group the server knows. Rows without the attachment
 * (a server that has not run service-delivery-05) write nothing — the session
 * itself still lands.
 */
async function storeSessionParticipants(rawRows: Array<Record<string, unknown>>): Promise<number> {
  const desktop = bridge()
  if (!desktop) return 0
  const rows: Array<Record<string, unknown>> = []
  for (const raw of rawRows) {
    const parts = raw.participants
    if (!Array.isArray(parts)) continue
    for (const entry of parts) {
      const part = entry as Record<string, unknown>
      const id = str(part.id)
      if (!id) continue
      rows.push({
        id,
        workspace_id: str(raw.workspace_id) ?? '',
        session_id: str(raw.id) ?? '',
        participant_type: str(part.participant_type) ?? 'customer',
        customer_id: str(part.customer_id),
        employee_id: str(part.employee_id),
        created_at: str(part.created_at) ?? nowIso(),
        origin: 'server',
        sync_state: 'synced',
      })
    }
  }
  if (rows.length === 0) return 0
  return desktop.db.upsertMany('service_delivery_session_participants', rows)
}

async function snapshotEntity(entity: DeltaEntity): Promise<number> {
  const desktop = bridge()
  if (!desktop) return 0
  let after: string | null = null
  let written = 0
  for (let page = 0; page < SNAPSHOT_MAX_PAGES; page++) {
    const body: SnapshotPage = await getSyncBody<SnapshotPage>(
      '/sync/snapshot',
      { entity, limit: SNAPSHOT_PAGE, ...(after ? { after } : {}) },
      decodeSnapshotPage,
    )
    const rows = body.rows.map(FROM_LOG[entity])
    if (entity === 'invoice') await attachCustomerNames(rows)
    if (rows.length > 0) written += await desktop.db.upsertMany(entity, rows)
    if (entity === 'invoice') written += await storeInvoiceItems(body.rows)
    if (entity === 'service_delivery_sessions') written += await storeSessionParticipants(body.rows)
    if (!body.hasMore || !body.nextAfter) break
    after = body.nextAfter
  }
  return written
}

async function rehydrate(workspaceId: string | null): Promise<number> {
  // The head is read FIRST: whatever changes while the snapshot runs lies
  // after it and is pulled again next time instead of being skipped.
  // `null` when the head cannot be read: the walk still runs, and the next
  // pull covers whatever changed meanwhile.
  let head: number | null = null
  try {
    const { data } = await apiClient.get<{ cursor: number }>('/sync/cursor')
    head = Number.isInteger(data.cursor) ? data.cursor : null
  } catch {
    // Kept as `null` — nothing to advance the cursor to.
  }

  let written = 0
  for (const entity of DELTA_ENTITIES) {
    // The staged bootstrap (F2): the person sees which table is being
    // prepared and how many are done.
    pullProgress = {
      entity,
      done: (pullProgress?.done ?? 0) + 1,
      total: DELTA_ENTITIES.length,
    }
    publishStages()
    written += await snapshotEntity(entity)
    // The device knows this table now. A reader that asks before this point
    // gets "not available offline", never an empty list.
    markTableSynced(entity, workspaceId, nowIso())
  }
  pullProgress = null
  publishStages()
  // Only a complete rebuild may start the log: a head recorded after a
  // partial one would skip whatever the failed page held.
  if (workspaceId && head !== null) writeCursor(workspaceId, head)
  return written
}

/**
 * Deposit movements: one logical move, one row.
 *
 * ⚠️ THE DEVICE THAT MADE A MOVE RECOGNISES ITS OWN ECHO HERE.
 *
 * A device cannot hold the row lock the server's `order_deposit_apply` holds,
 * so it writes the movement itself (a local id, a local payment, a local
 * ledger entry) and then asks the server to do the same thing with the same
 * idempotency key. The server writes its own row under its own id. Pulling
 * that row onto the device that made the move would be the same money counted
 * twice — the balance would show 40 000 applied out of a 40 000 application
 * that only happened once.
 *
 * The idempotency key IS the identity of the move (it is what the server
 * deduplicates on), so a row that matches one this device already holds by
 * key and differs only by id is its own echo: skipped, not written.
 *
 * Other devices have no row with that key and accept the server's row — which
 * is exactly how a deposit taken at one counter becomes visible at the next.
 */
async function dropOwnDepositMovements(
  entity: DeltaEntity,
  rows: Array<Record<string, unknown>>,
): Promise<Array<Record<string, unknown>>> {
  if (entity !== 'order_deposit_applications' && entity !== 'order_deposit_refunds') {
    return rows
  }
  const desktop = bridge()
  if (!desktop) return rows

  const kept: Array<Record<string, unknown>> = []
  for (const row of rows) {
    const {
      rows: [held],
    } = await desktop.db.query<Record<string, unknown>>({
      table: entity,
      where: {
        workspace_id: String(row.workspace_id ?? ''),
        deposit_id: String(row.deposit_id ?? ''),
        idempotency_key: String(row.idempotency_key ?? ''),
      },
      limit: 1,
    })
    if (held && String(held.id) !== String(row.id)) continue
    kept.push(row)
  }
  return kept
}

/** Apply one page of the change log to SQLite. */
export async function applyChanges(page: PullPage): Promise<number> {
  const desktop = bridge()
  if (!desktop) return 0

  let written = 0
  for (const entity of DELTA_ENTITIES) {
    const mine = page.changes.filter((change) => change.entityType === entity)
    if (mine.length === 0) continue

    const upserts = await dropOwnDepositMovements(
      entity,
      mine
        .filter((change) => change.operation !== 'delete' && change.data)
        .map((change) => FROM_LOG[entity](change.data as Record<string, unknown>)),
    )
    if (entity === 'invoice') await attachCustomerNames(upserts)

    // ⚠️ `data: null` on a non-delete means ONLY «the row is gone since» — the
    // server fails the whole pull on a read error instead of sending null
    // (P0, 27 Sep 2026). Before that fix a transient database error landed
    // here and retired live products.
    const goneIds = mine
      .filter((change) => change.operation === 'delete' || !change.data)
      .map((change) => change.entityId)

    if (RETIRED_NOT_REMOVED.has(entity)) {
      // Retired rather than erased: offline screens filter on is_active, and a
      // queued local change may still reference the row.
      for (const id of goneIds) {
        const {
          rows: [local],
        } = await desktop.db.query<Record<string, unknown>>({
          table: entity,
          where: { id },
          limit: 1,
        })
        if (local) upserts.push({ ...local, is_active: 0, updated_at: nowIso(), dirty: 0 })
      }
    } else if (goneIds.length > 0) {
      // Invoices have no soft-delete column: a server-deleted invoice is
      // removed — unless this device still holds an unsent edit to it.
      await desktop.db.removeMany(entity, goneIds)
      written += goneIds.length
      if (entity === 'invoice') await removeInvoiceItems(goneIds)
    }

    if (upserts.length > 0) written += await desktop.db.upsertMany(entity, upserts)
    if (entity === 'invoice') {
      written += await storeInvoiceItems(
        mine
          .filter((change) => change.operation !== 'delete' && change.data)
          .map((change) => change.data as Record<string, unknown>),
      )
    }
    if (entity === 'service_delivery_sessions') {
      written += await storeSessionParticipants(
        mine
          .filter((change) => change.operation !== 'delete' && change.data)
          .map((change) => change.data as Record<string, unknown>),
      )
    }
  }
  return written
}

const PACK_STORAGE_KEY = 'hisabche:installed-packs'

export function getInstalledPacksForSync(): readonly PackId[] {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(PACK_STORAGE_KEY) : null
    if (raw) {
      const parsed = JSON.parse(raw) as unknown
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as PackId[]
      }
    }
  } catch {
    // ignore
  }
  return ['core']
}

async function pullDelta(workspaceId: string, from: number): Promise<number> {
  let cursor = from
  let written = 0
  const entityTypes = syncEntitiesForPacks(getInstalledPacksForSync()).join(',')
  for (let round = 0; round < DELTA_MAX_PAGES; round++) {
    const data = await getSyncBody<PullPage>(
      '/sync/pull',
      { cursor, limit: DELTA_PAGE, entityTypes },
      decodePullPage,
    )
    if (data.mustRehydrate) return written + (await rehydrate(workspaceId))

    written += await applyChanges(data)
    // Advanced only AFTER the page is committed locally: a crash replays it.
    cursor = data.nextCursor
    writeCursor(workspaceId, cursor)
    if (!data.hasMore) break
  }
  return written
}

/**
 * Backfill entities for newly installed packs from cursor 0 up to the shared
 * cursor C without re-pulling already-installed pack entities.
 */
export async function backfillNewlyInstalledPacks(
  workspaceId: string,
  previousPacks: readonly PackId[],
  nextPacks: readonly PackId[],
): Promise<number> {
  const sharedCursor = readCursor(workspaceId) ?? 0
  const plan = planPackBackfill({ sharedCursor, previousPacks, nextPacks })
  if (plan.kind !== 'delta_backfill') return 0

  let cursor = 0
  let written = 0
  const entityParam = plan.entityTypes.join(',')
  for (let round = 0; round < DELTA_MAX_PAGES; round++) {
    const data = await getSyncBody<PullPage>(
      '/sync/pull',
      { cursor, limit: DELTA_PAGE, entityTypes: entityParam },
      decodePullPage,
    )
    if (data.mustRehydrate) {
      for (const entity of plan.entityTypes) {
        if ((DELTA_ENTITIES as readonly string[]).includes(entity)) {
          written += await snapshotEntity(entity as DeltaEntity)
        }
      }
      return written
    }

    const { rows, reachedTarget } = clampBackfillPage(data.changes, plan.upToCursor, data.hasMore)
    if (rows.length > 0) {
      written += await applyChanges({ ...data, changes: rows })
    }
    cursor = data.nextCursor
    if (reachedTarget) break
  }
  return written
}

/**
 * Bring the device up to the server.
 *
 * A failure is thrown, not swallowed into a fallback: the cursor stays where
 * the last committed page put it, and the next sync (interval, reconnect,
 * stream wake) retries from there. The old fallback re-downloaded everything
 * on any error, which on a bad connection is the most expensive thing to do.
 */
export async function pullAll(): Promise<number> {
  if (typeof getAppEdition === 'function' && getAppEdition() === 'offline') return 0
  const workspaceId = useWorkspaceStore.getState().workspaceId ?? null
  const stored = workspaceId ? readCursor(workspaceId) : null
  if (workspaceId && stored !== null) {
    // ⚠️ A CURSOR IS NOT PROOF THE ROWS ARE HERE. It lives in localStorage; the
    // rows live in SQLite and are purged when the cache is pointed at another
    // workspace. A device that came back to this workspace with its old cursor
    // pulled only the changes since — onto empty tables. The device's own
    // stamps (written next to the rows, purged with them) decide: no stamps,
    // no delta. A host without stamps keeps the cursor's word, as before.
    if (!bridge()?.db.syncedTables) return pullDelta(workspaceId, stored)
    if (!hasPulledEverything(workspaceId)) await loadSyncedTables(workspaceId)
    if (hasPulledEverything(workspaceId)) return pullDelta(workspaceId, stored)
  }
  return rehydrate(workspaceId)
}

// ============================================
// Wake-up stream
// ============================================

/**
 * Keep a wake-up connection open for the active workspace. Every CURSOR the
 * server sends past this device's cursor runs a sync. Returns a stop handle.
 */
export function startSyncStream(workspaceId: string, onWake: () => void): StreamHandle {
  if (typeof getAppEdition === 'function' && getAppEdition() === 'offline') {
    return {
      stop() {},
      get connected() {
        return false
      },
    }
  }
  return connectSyncStream({
    url: streamUrl(API_BASE_URL, workspaceId),
    getToken: () => getToken(),
    getCursor: () => readCursor(workspaceId) ?? 0,
    onWake: (_reason, cursor) => {
      if (cursor > (readCursor(workspaceId) ?? 0)) onWake()
    },
  })
}

// ============================================
// Push
// ============================================

export const ENDPOINT_BY_ENTITY: Partial<Record<LocalTable, string>> = {
  invoice: '/invoices',
  customer: '/customers',
  product: '/products',
  transaction: '/transactions',
  payment: '/payments',
  inventory_movement: '/stock-transfers',
  price_list: '/price-lists',
  promotion: '/promotions',
  account: '/accounting/accounts',
  journal_entry: '/accounting/journal',
  package_credit_ledger: '/package-credits/consume',
  service_delivery_sessions: '/service-delivery/sessions',
  courier_deliveries: '/deliveries/courier',
  delivery_vehicles: '/deliveries/fleet',
  appointments: '/appointments',
  appointment_participants: '/appointments',
  local_assets: '/finance/assets',
  local_crop_cycles: '/agriculture/crops',
  local_livestock_groups: '/agriculture/livestock',
  local_approval_queue: '/v1/workflows/instances',
}

function isPermanent(status: number): boolean {
  return status >= 400 && status < 500 && status !== 408 && status !== 429
}

/**
 * V61 §2.5 — Two devices sold the same serial offline: flag PENDING_REVIEW
 * instead of silently overwriting or retrying forever.
 */
export function handleSerialSyncConflict(input: {
  serialNumber: string
  conflictingInvoiceId: string | null
}): OfflineSerialConflict | null {
  return resolveOfflineSerialSyncConflict({
    serialNumber: input.serialNumber,
    serverStatus: 'sold',
    conflictingInvoiceId: input.conflictingInvoiceId,
  })
}

export interface OfflineBookingConflict {
  readonly bookingId: string
  readonly resourceId: string
  readonly startAt: string
  readonly endAt: string
  readonly conflictState: 'PENDING_REVIEW'
  readonly reason: 'RESOURCE_SLOT_OVERLAP'
}

/**
 * V61 §2.8 — Two devices booked the same resource slot offline: flag
 * PENDING_REVIEW instead of dropping or double-booking.
 */
export function handleBookingSyncConflict(input: {
  bookingId: string
  resourceId: string
  startAt: string
  endAt: string
}): OfflineBookingConflict {
  return {
    bookingId: input.bookingId,
    resourceId: input.resourceId,
    startAt: input.startAt,
    endAt: input.endAt,
    conflictState: 'PENDING_REVIEW',
    reason: 'RESOURCE_SLOT_OVERLAP',
  }
}

async function pushEntry(entry: QueueEntry): Promise<unknown> {
  // ⚠️ WHICH ROAD IS DECIDED IN THE CONTRACT, NOT HERE.
  //
  // `POST /api/sync/push` writes the row with optimistic concurrency and no
  // domain logic. That is exactly right for a customer's phone number and
  // exactly wrong for an invoice: a total written straight to the table is an
  // invoice that moved no stock and booked no revenue. `routeFor` draws the
  // line by financial effect and defaults to the domain when unsure.
  const route = routeFor({
    entity: entry.entity,
    operation: entry.operation,
    payload: entry.payload,
  })

  if (route === 'versioned') {
    await pushVersioned(entry)
    return
  }

  // ⚠️ THE ROW'S OWN WORKSPACE, NEVER THE ACTIVE ONE. A change made in
  // another business goes to that business's books, even while another
  // business is open on this device.
  const headers = headersForEntry(entry)

  // ─── Domain Pushes with Custom Parameterized Routes ─────────
  if (entry.entity === 'package_credit_ledger') {
    const payload = entry.payload as Record<string, unknown>
    const entryType = String(payload.entry_type ?? payload.entryType ?? '')
    if (entryType === 'GRANT') {
      // A grant is made by the INVOICE that sold the package, on the server. Sending it as a ledger command used to land on the
      // consume endpoint below and spend the credit instead of granting it: refuse it, permanently and visibly.
      const refusal = new Error('PACKAGE_GRANT_TRAVELS_WITH_THE_INVOICE') as Error & {
        permanent: boolean
      }
      refusal.permanent = true
      throw refusal
    }
    if (entryType === 'REVERSAL') {
      await apiClient.post('/package-credits/reverse', entry.payload, { headers })
    } else if (entryType === 'EXPIRE') {
      await apiClient.post('/package-credits/expire', entry.payload, { headers })
    } else if (entryType === 'ADJUSTMENT') {
      await apiClient.post('/package-credits/adjust', entry.payload, { headers })
    } else {
      await apiClient.post('/package-credits/consume', entry.payload, { headers })
    }
    return
  }

  if (entry.entity === 'service_delivery_sessions') {
    const payload = entry.payload as Record<string, unknown>
    const sessionId = String(payload.id ?? '')
    // M4.5: a person joined or left offline. These ride the session entity (no
    // second sync engine); the server re-checks workspace and subject type.
    const add = payload.participantAdd as Record<string, unknown> | undefined
    if (add) {
      await apiClient.post(`/service-delivery/sessions/${sessionId}/participants`, add, { headers })
      return
    }
    const remove = payload.participantRemove as Record<string, unknown> | undefined
    if (remove) {
      await apiClient.delete(
        `/service-delivery/sessions/${sessionId}/participants/${String(remove.participantId ?? '')}`,
        { headers },
      )
      return
    }
    if (payload.status === 'delivered') {
      await apiClient.post(`/service-delivery/sessions/${sessionId}/deliver`, entry.payload, {
        headers,
      })
    } else if (payload.status === 'cancelled') {
      await apiClient.post(`/service-delivery/sessions/${sessionId}/cancel`, entry.payload, {
        headers,
      })
    } else if (
      payload.status === 'in_progress' ||
      payload.status === 'no_show' ||
      payload.status === 'checked_in'
    ) {
      // «حاضر شد» / «نیامد» made offline. Without this branch the row fell to
      // the create call below and the server answered with a second session
      // or a conflict instead of moving the one that exists.
      await apiClient.post(`/service-delivery/sessions/${sessionId}/status`, entry.payload, {
        headers,
      })
    } else {
      await apiClient.post('/service-delivery/sessions', entry.payload, { headers })
    }
    return
  }

  // WP-19: Courier deliveries with POD/COD/fleet
  if (entry.entity === 'courier_deliveries') {
    const payload = entry.payload as Record<string, unknown>
    const deliveryId = String(payload.id ?? '')
    // A delivery that was closed offline (delivered or failed) goes to /close
    if (payload.status === 'delivered' || payload.status === 'failed') {
      await apiClient.post(`/deliveries/courier/${deliveryId}/close`, entry.payload, { headers })
      return
    }
    // A delivery that was assigned to a vehicle goes to /assign
    if (payload.vehicle_id || payload.planned_on) {
      await apiClient.post(`/deliveries/courier/${deliveryId}/assign`, entry.payload, { headers })
      return
    }
    // Otherwise it's a new courier delivery
    await apiClient.post('/deliveries/courier', entry.payload, { headers })
    return
  }

  if ((entry.entity as string) === 'resource_bookings') {
    const payload = entry.payload as Record<string, unknown>
    try {
      await apiClient.post('/resource-bookings', entry.payload, { headers })
    } catch (error) {
      if ((error as Partial<ApiError>).status === 409) {
        const conflict = handleBookingSyncConflict({
          bookingId: String(payload.id ?? entry.clientId),
          resourceId: String(payload.resourceId ?? ''),
          startAt: String(payload.startAt ?? ''),
          endAt: String(payload.endAt ?? ''),
        })
        const err = new Error('RESOURCE_SLOT_OVERLAP') as Error & {
          permanent: boolean
          conflict: OfflineBookingConflict
        }
        err.permanent = true
        err.conflict = conflict
        throw err
      }
      throw error
    }
    return
  }

  if (entry.entity === 'stock_serials') {
    const payload = entry.payload as Record<string, unknown>
    try {
      await apiClient.post('/operations/serials/issue', entry.payload, { headers })
    } catch (error) {
      const apiErr = error as Partial<ApiError> & { data?: { conflictingInvoiceId?: string } }
      if (apiErr.status === 409) {
        const serials = Array.isArray(payload.serialNumbers)
          ? (payload.serialNumbers as string[])
          : []
        const conflict = handleSerialSyncConflict({
          serialNumber: serials[0] ?? String(payload.serialNumber ?? ''),
          conflictingInvoiceId: apiErr.data?.conflictingInvoiceId ?? null,
        })
        const err = new Error('DUPLICATE_OFFLINE_SERIAL_SALE') as Error & {
          permanent: boolean
          conflict: OfflineSerialConflict | null
        }
        err.permanent = true
        err.conflict = conflict
        throw err
      }
      throw error
    }
    return
  }

  if (entry.entity === 'invoice_returns') {
    const payload = entry.payload as Record<string, unknown>
    const invoiceId = String(payload.originalInvoiceId ?? payload.id ?? '')
    if (!invoiceId) throw new Error('MISSING_INVOICE_ID:invoice_returns')
    await apiClient.post(`/invoices/${invoiceId}/returns`, entry.payload, { headers })
    return
  }

  // A deposit that was applied to an invoice, or paid back, on the device.
  //
  // ⚠️ THE DOMAIN ENDPOINT, NOT A ROW WRITER. What settles an invoice is one
  // locked Postgres transaction (docs/order-deposit-apply-refund-01-migration.sql):
  // it re-reads the remaining balance, writes the payment, the allocation, the
  // ledger entry and the audit row together. The device's queue carries only
  // WHAT was asked for and the idempotency key the server deduplicates on, so a
  // retried delivery returns the first result instead of settling twice.
  if (entry.entity === 'order_deposits') {
    const payload = entry.payload as Record<string, unknown>
    const orderId = String(payload.orderId ?? '')
    if (!orderId) throw new Error('MISSING_DEPOSIT_ORDER_ID:order_deposits')

    // The receipt itself. `id` is the deposit's own id, the one the device
    // already stored: the server writes THAT row, so pulling it back later
    // updates the device's deposit instead of creating a second one.
    if (payload.movement === 'receipt') {
      const id = String(payload.id ?? entry.clientId ?? '')
      if (!id) throw new Error('MISSING_DEPOSIT_ID:order_deposits')
      await apiClient.post(
        `/orders/${orderId}/deposits`,
        {
          id,
          customerId: payload.customerId,
          amountMinor: payload.amountMinor,
          ...(payload.paymentMethod ? { paymentMethod: payload.paymentMethod } : {}),
          ...(payload.date ? { date: payload.date } : {}),
          ...(payload.sourceType === 'service_session' ? { sourceType: 'service_session' } : {}),
        },
        { headers },
      )
      return
    }

    const depositId = String(payload.depositId ?? '')
    if (!depositId) throw new Error('MISSING_DEPOSIT_ID:order_deposits')

    if (payload.movement === 'apply') {
      await apiClient.post(
        `/orders/${orderId}/deposits/${depositId}/apply`,
        {
          invoiceId: payload.invoiceId,
          amountMinor: payload.amountMinor,
          idempotencyKey: payload.idempotencyKey,
          ...(payload.date ? { date: payload.date } : {}),
        },
        { headers },
      )
      return
    }

    if (payload.movement === 'refund') {
      await apiClient.post(
        `/orders/${orderId}/deposits/${depositId}/refund`,
        {
          amountMinor: payload.amountMinor,
          reason: payload.reason,
          idempotencyKey: payload.idempotencyKey,
          ...(payload.method ? { method: payload.method } : {}),
          ...(payload.date ? { date: payload.date } : {}),
        },
        { headers },
      )
      return
    }

    const refusal = new Error('MISSING_DEPOSIT_MOVEMENT:order_deposits') as Error & {
      permanent: boolean
    }
    refusal.permanent = true
    throw refusal
  }

  if (entry.entity === 'pos_cash_movement') {
    const payload = entry.payload as Record<string, unknown>
    const sessionId = String(payload.sessionId ?? '')
    if (!sessionId) throw new Error('MISSING_SESSION_ID:pos_cash_movement')
    await apiClient.post(`/pos/sessions/${sessionId}/cash`, entry.payload, { headers })
    return
  }

  if (entry.entity === 'pos_session') {
    const payload = entry.payload as Record<string, unknown>
    const sessionId = String(payload.id ?? payload.sessionId ?? '')
    if (!sessionId) throw new Error('MISSING_SESSION_ID:pos_session')
    if (entry.operation === 'update' && payload.action === 'close') {
      await apiClient.post(`/pos/sessions/${sessionId}/close`, entry.payload, { headers })
      return
    }
  }

  if (entry.entity === 'price_list' && entry.operation === 'update') {
    const payload = entry.payload as Record<string, unknown>
    const id = String(payload.id ?? '')
    if (payload.items) {
      await apiClient.put(`/price-lists/${id}/items`, { items: payload.items }, { headers })
      return
    }
    if (payload.isActive !== undefined) {
      await apiClient.patch(
        `/price-lists/${id}/active`,
        { isActive: payload.isActive },
        { headers },
      )
      return
    }
  }

  if (entry.entity === 'promotion' && entry.operation === 'update') {
    const payload = entry.payload as Record<string, unknown>
    const id = String(payload.id ?? '')
    await apiClient.patch(`/promotions/${id}/active`, { isActive: payload.isActive }, { headers })
    return
  }

  if (entry.entity === 'journal_entry' && entry.operation === 'update') {
    const payload = entry.payload as Record<string, unknown>
    const id = String(payload.id ?? '')
    if (payload.action === 'reverse') {
      await apiClient.post(`/accounting/journal/${id}/reverse`, payload, { headers })
      return
    }
  }

  // A booking changed on the device (5 Dec 2026): a status or a move goes to
  // its own route, which keeps the state machine and the clash rule. The
  // create carries the device's id, so these find the same row.
  // An attendance mark made offline: the server records it and issues the
  // student's invoice once (keyed by the participant), exactly as online.
  if (entry.entity === 'appointment_participants') {
    const payload = entry.payload as Record<string, unknown>
    const appointmentId = String(payload.appointmentId ?? '')
    const customerId = String(payload.customerId ?? '')
    if (!appointmentId || !customerId)
      throw new Error('MISSING_ATTENDANCE_KEYS:appointment_participants')
    await apiClient.put(
      `/appointments/${appointmentId}/participants/${customerId}/attendance`,
      { attendance: payload.attendance },
      { headers },
    )
    return
  }

  if (entry.entity === 'appointments' && entry.operation === 'update') {
    const payload = entry.payload as Record<string, unknown>
    const id = String(payload.id ?? '')
    if (!id) throw new Error('MISSING_APPOINTMENT_ID:appointments')
    if (payload.action === 'status') {
      await apiClient.patch(`/appointments/${id}/status`, { status: payload.status }, { headers })
      return
    }
    if (payload.action === 'reschedule') {
      await apiClient.patch(
        `/appointments/${id}/reschedule`,
        {
          startTime: payload.startTime,
          endTime: payload.endTime,
          ...(payload.allowOverlap ? { allowOverlap: true } : {}),
        },
        { headers },
      )
      return
    }
    const unknown = new Error('UNKNOWN_APPOINTMENT_ACTION:appointments')
    ;(unknown as unknown as { permanent: boolean }).permanent = true
    throw unknown
  }

  if (entry.entity === 'local_manufacturing_defs') {
    await apiClient.put('/manufacturing/definitions', entry.payload, { headers })
    return
  }

  const endpoint = ENDPOINT_BY_ENTITY[entry.entity]
  if (!endpoint) {
    const err = new Error(`NO_ENDPOINT:${entry.entity}`)
    ;(err as unknown as { permanent: boolean }).permanent = true
    throw err
  }

  if (entry.operation === 'create') {
    const res = await apiClient.post(endpoint, entry.payload, { headers })
    return res?.data
  }
  if (entry.operation === 'update') {
    await apiClient.patch(`${endpoint}/${String(entry.payload.id)}`, entry.payload, { headers })
    return
  }
  if (entry.entity === 'payment' && entry.operation === 'delete') {
    try {
      await apiClient.post(`${endpoint}/${String(entry.payload.id)}/cancel`, entry.payload, {
        headers,
      })
    } catch (error) {
      if ((error as Partial<ApiError>).status === 404) return
      throw error
    }
    return
  }
  try {
    await apiClient.delete(`${endpoint}/${String(entry.payload.id)}`, { headers })
  } catch (error) {
    // A replayed delete whose first attempt already landed finds nothing to
    // delete. The goal — the row is gone — is met; it is not a failure.
    if ((error as Partial<ApiError>).status === 404) return
    throw error
  }
  return undefined
}

import { deriveStableBatchId, getPersistentDeviceId } from './sync-identity'

/**
 * A descriptive edit, with the version the device believed.
 *
 * ⚠️ THIS IS THE ONLY PATH THAT CAN REFUSE. Without `expectedVersion` the
 * server has nothing to compare and two devices editing one customer resolve
 * as last-write-wins, silently — the losing edit leaving no trace anywhere.
 * With it, the server files a conflict and answers 409, and `/conflicts`
 * finally has something to show.
 */
async function pushVersioned(entry: QueueEntry): Promise<void> {
  const local = entry.payload as { id?: unknown; version?: unknown }
  const entityId = String(local.id ?? '')
  if (!entityId) throw new Error(`NO_ENTITY_ID:${entry.entity}`)

  const version = Number(local.version ?? 0)

  const mutation: Record<string, unknown> = {
    // Stable across every retry — the same clientId the domain road sends as
    // its Idempotency-Key, so one logical write has one identity either way.
    mutationId: entry.clientId,
    entityType: entry.entity,
    entityId,
    operation: entry.operation,
    // ⚠️ Stripped again here. `routeFor` already refused a payload carrying
    // money; this is what makes it impossible rather than merely intended.
    payload: stripFinancialFields(entry.payload),
    ...(version > 0 ? { expectedVersion: version } : {}),
  }

  const batchId = deriveStableBatchId(entry.clientId)
  const deviceId = getPersistentDeviceId()

  await apiClient.post(
    '/sync/push',
    {
      deviceId,
      batchId,
      mutations: [mutation],
    },
    { headers: headersForEntry(entry) },
  )
}

let running = false
let again = false

// ─── What the sync page shows, stage by stage (outbox-stage.ts) ────────────
// In memory, on purpose: «sending» is only true while this process sends, and
// a delivered change leaves the outbox — the recent ones are kept here so the
// page can say «ثبت شد» for this session instead of the row just vanishing.
const inFlight = new Set<string>()
/** The bootstrap's progress: which table is being prepared, and how many are done. */
let pullProgress: { entity: string; done: number; total: number } | null = null
const COMMITTED_KEPT = 20
let committed: CommittedEntry[] = []
const stageListeners = new Set<() => void>()
let stageSnapshot = {
  inFlight: new Set<string>(),
  committed: [] as CommittedEntry[],
  progress: null as { entity: string; done: number; total: number } | null,
}

function publishStages(): void {
  stageSnapshot = {
    inFlight: new Set(inFlight),
    committed: [...committed],
    progress: pullProgress,
  }
  for (const listener of stageListeners) listener()
}

/** For useSyncExternalStore: a stable snapshot until something changes. */
export function subscribeStages(listener: () => void): () => void {
  stageListeners.add(listener)
  return () => stageListeners.delete(listener)
}
export function stagesSnapshot() {
  return stageSnapshot
}

export type SyncLifecycleStatus =
  'success' | 'partial' | 'failed' | 'running' | 'offline' | 'conflict'

export interface SyncFailureRecord {
  clientId: string
  entity: string
  operation: string
  message: string
  permanent: boolean
  conflict: boolean
}

export interface SyncRunOutcome {
  ok: boolean
  status: SyncLifecycleStatus
  pushOk: boolean
  pullOk: boolean
  pushedCount: number
  pushFailureCount: number
  pulledCount: number
  conflictCount: number
  failures: SyncFailureRecord[]
  error?: string
}

/**
 * Drain the queue then refresh server state. Safe to call concurrently: a
 * call that arrives while a sync runs is not dropped — it schedules exactly
 * one more run afterwards, so a stream wake during a long pull still lands.
 */
export async function runSync(queryClient: QueryClient): Promise<SyncRunOutcome> {
  if (typeof getAppEdition === 'function' && getAppEdition() === 'offline') {
    return {
      ok: false,
      status: 'offline',
      pushOk: false,
      pullOk: false,
      pushedCount: 0,
      pushFailureCount: 0,
      pulledCount: 0,
      conflictCount: 0,
      failures: [],
      error: 'OFFLINE_EDITION',
    }
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      status: 'offline',
      pushOk: false,
      pullOk: false,
      pushedCount: 0,
      pushFailureCount: 0,
      pulledCount: 0,
      conflictCount: 0,
      failures: [],
      error: 'NAVIGATOR_OFFLINE',
    }
  }
  const desktop = bridge()
  if (!desktop) {
    return {
      ok: false,
      status: 'failed',
      pushOk: false,
      pullOk: false,
      pushedCount: 0,
      pushFailureCount: 0,
      pulledCount: 0,
      conflictCount: 0,
      failures: [],
      error: 'BRIDGE_UNAVAILABLE',
    }
  }
  if (running) {
    again = true
    return {
      ok: false,
      status: 'running',
      pushOk: true,
      pullOk: true,
      pushedCount: 0,
      pushFailureCount: 0,
      pulledCount: 0,
      conflictCount: 0,
      failures: [],
    }
  }

  running = true
  let pushedCount = 0
  let pushFailureCount = 0
  let conflictCount = 0
  let pulledCount = 0
  let pullOk = true
  let firstError: string | undefined
  const failures: SyncFailureRecord[] = []
  try {
    const queue = await desktop.db.queue()

    // 17B: When sync runs upon reconnect, reset attempts for transient failures
    // while keeping permanent rejections (starts with REJECTED_PREFIX) frozen.
    for (const entry of queue) {
      if (entry.attempts >= MAX_ATTEMPTS && !entry.lastError?.startsWith(REJECTED_PREFIX)) {
        await desktop.db.enqueue({
          entity: entry.entity,
          operation: entry.operation,
          clientId: entry.clientId,
          payload: entry.payload,
          userId: entry.userId,
          workspaceId: entry.workspaceId,
        })
        entry.attempts = 0
        entry.status = 'pending'
        entry.lastError = null
      }
    }

    // An entry never goes before the create it refers to (push-order.ts): a
    // failed customer create keeps its invoice WAITING, not failed.
    const gate = createPushGate(queue)

    // ⚠️ ONLY THE ACCOUNT THAT MADE THE CHANGE SENDS IT. A row with no owner
    // is never sent: it waits in the sync centre until a person says whose
    // it is. A row of another account is not this person's to send.
    const owner = currentOutboxOwner()

    for (const entry of queue) {
      if (!isOwnedBy(entry, owner.userId, owner.workspaceId)) continue
      if (entry.attempts >= MAX_ATTEMPTS) continue
      // Refused by the server: resending the same request gets the same answer.
      // It waits for a person (the sync page's retry re-queues it fresh).
      if (entry.lastError?.startsWith(REJECTED_PREFIX)) continue
      const blockedByRef = gate.blockedBy(entry)
      if (blockedByRef) {
        const permBlocked = gate.permanentlyBlockedBy?.(entry)
        if (permBlocked) {
          pushFailureCount += 1
          conflictCount += 1
          const depMsg = `BLOCKED_BY_DEPENDENCY:${permBlocked}`
          firstError ??= depMsg
          failures.push({
            clientId: entry.clientId,
            entity: entry.entity,
            operation: entry.operation,
            message: depMsg,
            permanent: true,
            conflict: true,
          })
          // A dependency failed permanently (rejected or exceeded max retries).
          // Mark this entry so it is visible in the sync centre rather than waiting indefinitely.
          await desktop.db.resolveQueue(
            entry.clientId,
            'failed',
            `${REJECTED_PREFIX}BLOCKED_BY_DEPENDENCY:${permBlocked}`,
          )
        }
        continue
      }

      if (desktop?.db?.claim) {
        const claimed = await desktop.db.claim(entry.clientId, 'app-shell-sync-engine', 30_000)
        if (!claimed) continue
      }

      inFlight.add(entry.clientId)
      publishStages()
      try {
        const pushResult = (await pushEntry(entry)) as Record<string, unknown> | undefined
        await desktop.db.resolveQueue(entry.clientId, 'done')
        pushedCount += 1
        // D3: the server owns this invoice now.
        if (entry.entity === 'invoice' && entry.operation === 'create') {
          const serverId = typeof pushResult?.id === 'string' ? pushResult.id : null
          const invoiceNumber =
            typeof pushResult?.invoice_number === 'string'
              ? pushResult.invoice_number
              : typeof pushResult?.invoiceNumber === 'string'
                ? pushResult.invoiceNumber
                : null

          // The official number lands on the device's own row at once; when
          // it cannot (an older engine, a row the pull already replaced), the
          // projection goes and the pull brings the server's row — never both.
          const confirmed =
            serverId && invoiceNumber
              ? await confirmServerInvoice(entry.clientId, serverId, invoiceNumber)
              : false
          if (!confirmed) await discardInvoiceProjection(entry.clientId)
        }
        // V70 §8: a payment the device recorded first now carries the server's id.
        if (entry.entity === 'payment' && entry.operation === 'create') {
          const serverId = typeof pushResult?.id === 'string' ? pushResult.id : null
          const paymentNumber =
            typeof pushResult?.paymentNumber === 'string'
              ? pushResult.paymentNumber
              : typeof pushResult?.payment_number === 'string'
                ? pushResult.payment_number
                : null
          if (serverId) await confirmServerPayment(entry.clientId, serverId, paymentNumber)
        }
        gate.markSent(entry)
        committed = [
          {
            clientId: entry.clientId,
            entity: entry.entity,
            operation: entry.operation,
            committedAt: new Date().toISOString(),
          },
          ...committed,
        ].slice(0, COMMITTED_KEPT)
      } catch (error) {
        const apiError = error as Partial<ApiError>
        const message = apiError.message ?? 'SYNC_FAILED'
        pushFailureCount += 1
        firstError ??= message
        // ⚠️ A REFUSAL IS WRITTEN AS ONE (27 Sep 2026). It used to be stored
        // exactly like a network drop, so the page could not tell «goes again
        // by itself» from «someone must look». The marker is what makes
        // stageOf() answer «rejected».
        // Exception: INVOICE_REFERENCE_MISSING occurs when a referenced offline customer
        // or product has not landed yet. It must remain retriable, not permanently frozen.
        const isMissingRef =
          message.includes('INVOICE_REFERENCE_MISSING') ||
          (apiError as Record<string, unknown>)?.code === 'INVOICE_REFERENCE_MISSING' ||
          message.includes('REFERENCE_MISSING')
        const permanent = Boolean(
          (apiError.status && isPermanent(apiError.status) && !isMissingRef) ||
          (error as { permanent?: boolean })?.permanent ||
          message.startsWith('NO_ENDPOINT'),
        )
        const isConflict = apiError.status === 409 || permanent
        if (isConflict) conflictCount += 1
        failures.push({
          clientId: entry.clientId,
          entity: entry.entity,
          operation: entry.operation,
          message,
          permanent,
          conflict: isConflict,
        })
        // V53 OD-3: a CREDIT refusal is not a dead sale. The whole invoice stays in the outbox and the local
        // row says so, so nobody reads it as a final sale or as «revenue» before the server approves it.
        // A refusal AFTER an approver's attempt (the payload carries `creditOverride`) is the server's final
        // «no»: the sale must be edited or cancelled, never re-sent on a guess.
        const creditRefusal = creditRefusalOf(`${REJECTED_PREFIX}${message}`)
        if (creditRefusal && entry.entity === 'invoice' && entry.operation === 'create') {
          const attempted = Boolean((entry.payload as Record<string, unknown>)?.creditOverride)
          await markCreditStatus(entry.clientId, attempted ? 'rejected' : 'pending_validation')
        }
        await desktop.db.resolveQueue(
          entry.clientId,
          'failed',
          permanent ? `${REJECTED_PREFIX}${message}` : message,
        )
      } finally {
        inFlight.delete(entry.clientId)
        publishStages()
      }
    }

    try {
      pulledCount = await pullAll()
    } catch (err) {
      pullOk = false
      firstError ??= err instanceof Error ? err.message : String(err)
    }
    const pushOk = pushFailureCount === 0
    const ok = pushOk && pullOk
    const status: SyncLifecycleStatus = ok
      ? 'success'
      : conflictCount > 0
        ? 'conflict'
        : pushedCount > 0 || (pushOk && !pullOk)
          ? 'partial'
          : 'failed'
    if (status === 'success') {
      // Only advance the visible synced watermark when both push and pull succeeded.
      useSyncStore.getState().setLastSynced(Date.now())
    }
    await invalidateAll(queryClient)
    if (again) {
      again = false
      return await runSync(queryClient)
    }
    return {
      ok,
      status,
      pushOk,
      pullOk,
      pushedCount,
      pushFailureCount,
      pulledCount,
      conflictCount,
      failures,
      ...(firstError ? { error: firstError } : {}),
    }
  } finally {
    running = false
  }
}

async function invalidateAll(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: invoiceKeys.all }),
    queryClient.invalidateQueries({ queryKey: customerKeys.all }),
    queryClient.invalidateQueries({ queryKey: productKeys.all }),
    queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
  ])
}

export async function resetTransientFailuresOnReconnect(): Promise<void> {
  const desktop = bridge()
  if (!desktop) return
  const queue = await desktop.db.queue()
  for (const entry of queue) {
    if (entry.attempts >= MAX_ATTEMPTS && !entry.lastError?.startsWith(REJECTED_PREFIX)) {
      await desktop.db.enqueue({
        entity: entry.entity,
        operation: entry.operation,
        clientId: entry.clientId,
        payload: entry.payload,
        userId: entry.userId,
        workspaceId: entry.workspaceId,
      })
    }
  }
}
