// ============================================
// Migrating a cache that is already on somebody's machine.
//
// ⚠️ `CREATE TABLE IF NOT EXISTS` IS NOT A MIGRATION.
//
// It creates a table on a fresh install and does NOTHING on a device that
// already has one — so a column added to the schema exists for new users and
// is missing for everybody else. The app then writes SQL naming a column the
// local database has never heard of, and every read of that table fails on
// exactly the machines that have been running longest.
//
// `schema_version` was already being written to `meta` on both hosts. Nothing
// ever read it back. This is what reads it.
//
// The statements are plain SQL and each host runs them with its own driver,
// the same arrangement as `local-sql.ts`.
// ============================================

import { BOOKS_STOCK_STATEMENTS } from './local-books-schema'
import { SALES_SIDE_ALTERS, SALES_SIDE_STATEMENTS } from './local-sales-schema'
import { SCHEMA_VERSION } from './local-schema'
import {
  COURIER_DELIVERY_STATEMENTS,
  FX_TRADE_DRAFT_STATEMENTS,
  CONTRACT_STATEMENTS,
  SALES_ORDER_DRAFT_STATEMENTS,
  PROJECT_TIME_STATEMENTS,
  ROLL_STATEMENTS,
  DELIVERY_VEHICLE_STATEMENTS,
  ORDER_DEPOSIT_ALTERS,
  ORDER_DEPOSIT_MOVEMENT_STATEMENTS,
  PACKAGE_CREDIT_LEDGER_STATEMENTS,
  PACKAGE_DEFERRED_REVENUE_ALTERS,
  RETURN_DEDUCTIONS_STATEMENTS,
  RETURNS_CORE_ALTERS,
  SERIALS_STATEMENTS,
  BATCHES_STATEMENTS,
  REPAIR_TICKETS_STATEMENTS,
  EXTENDED_LOCAL_OPS_STATEMENTS,
  PAYMENT_GATEWAY_EVENTS_STATEMENTS,
  INVOICE_DRAFTS_STATEMENTS,
  VERTICAL_OPS_STATEMENTS,
  APPOINTMENTS_STATEMENTS,
  APPOINTMENT_PARTICIPANTS_STATEMENTS,
  APPOINTMENT_CLASS_ALTERS,
  SERVICE_CANCELLATION_REASON_ALTERS,
  SERVICE_DELIVERY_AUDIT_ALTERS,
  SERVICE_DELIVERY_STATEMENTS,
  SESSION_SUBJECT_PARTICIPANT_ALTERS,
  UNIVERSAL_CORE_ALTERS,
  UNIVERSAL_CORE_STATEMENTS,
} from './local-universal-core-schema'

export interface LocalMigration {
  /** The version this migration brings the cache UP TO. */
  to: number
  /**
   * ⚠️ Every statement must be safe to run twice.
   *
   * A migration that fails halfway leaves the version unchanged, so the next
   * launch runs it again from the top — and SQLite has no transactional DDL
   * to lean on for some of these.
   */
  statements: readonly string[]
}

/**
 * v2 — optimistic concurrency.
 *
 * Without a local `version` the client cannot tell the server which copy it
 * edited, so `/api/sync/push` has nothing to compare and every conflicting
 * edit resolves as last-write-wins, silently. Defaulting to 1 is correct for
 * rows already cached: the next pull overwrites it with the server's number.
 */
const V1_TABLES = [
  'product',
  'customer',
  'invoice',
  'invoice_item',
  'transaction',
  'inventory_movement',
  'employee',
] as const

const ADD_VERSION: LocalMigration = {
  to: 2,
  statements: V1_TABLES.map(
    (table) => `ALTER TABLE "${table}" ADD COLUMN version INTEGER NOT NULL DEFAULT 1`,
  ),
}

/**
 * v3 — Offline Edition.
 *
 * 1. Creates all newly introduced tables (local identity, inventory, costing,
 *    payments, ledger, accounts, exchange rates).
 * 2. Adds universal tenancy (workspace_id), soft-delete (deleted_at), and
 *    audit/sync columns to existing tables.
 * 3. Migrates money columns from floating point REAL to INTEGER minor units.
 */
const V3_OFFLINE_SCHEMA: LocalMigration = {
  to: 3,
  statements: [
    // ─── 1. Create New Offline Tables ─────────────────────────────
    `CREATE TABLE IF NOT EXISTS local_user (
      id TEXT PRIMARY KEY,
      email TEXT,
      full_name TEXT NOT NULL,
      phone TEXT,
      role TEXT NOT NULL DEFAULT 'owner',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS local_workspace (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      base_currency TEXT NOT NULL,
      time_zone TEXT NOT NULL DEFAULT 'Asia/Kabul',
      logo_url TEXT,
      stamp_url TEXT,
      signature_url TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS invoice_counter (
      workspace_id TEXT NOT NULL,
      prefix TEXT NOT NULL,
      next INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (workspace_id, prefix)
    )`,

    `CREATE TABLE IF NOT EXISTS warehouse (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      name TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      branch_id TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      origin TEXT NOT NULL DEFAULT 'local',
      sync_state TEXT NOT NULL DEFAULT 'local_only'
    )`,
    `CREATE INDEX IF NOT EXISTS idx_warehouse_workspace ON warehouse(workspace_id)`,

    `CREATE TABLE IF NOT EXISTS product_stock (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      warehouse_id TEXT NOT NULL,
      qty REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      origin TEXT NOT NULL DEFAULT 'local',
      sync_state TEXT NOT NULL DEFAULT 'local_only'
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_product_stock_unique ON product_stock(workspace_id, product_id, warehouse_id)`,

    `CREATE TABLE IF NOT EXISTS branch (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      parent_branch_id TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      origin TEXT NOT NULL DEFAULT 'local',
      sync_state TEXT NOT NULL DEFAULT 'local_only'
    )`,
    `CREATE INDEX IF NOT EXISTS idx_branch_workspace ON branch(workspace_id)`,

    `CREATE TABLE IF NOT EXISTS shelf (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      warehouse_id TEXT NOT NULL,
      code TEXT NOT NULL,
      name TEXT,
      kind TEXT NOT NULL DEFAULT 'bin',
      parent_id TEXT,
      capacity TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      origin TEXT NOT NULL DEFAULT 'local',
      sync_state TEXT NOT NULL DEFAULT 'local_only'
    )`,
    `CREATE INDEX IF NOT EXISTS idx_shelf_warehouse ON shelf(warehouse_id)`,

    `CREATE TABLE IF NOT EXISTS cost_layer (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      warehouse_id TEXT,
      source_type TEXT NOT NULL,
      source_id TEXT,
      source_line TEXT,
      received_qty REAL NOT NULL DEFAULT 0,
      remaining_qty REAL NOT NULL DEFAULT 0,
      unit_cost INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL,
      entry_date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      origin TEXT NOT NULL DEFAULT 'local',
      sync_state TEXT NOT NULL DEFAULT 'local_only'
    )`,
    `CREATE INDEX IF NOT EXISTS idx_cost_layer_fifo ON cost_layer(workspace_id, product_id, entry_date, created_at)`,

    `CREATE TABLE IF NOT EXISTS cost_consumption (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      layer_id TEXT,
      product_id TEXT NOT NULL,
      warehouse_id TEXT,
      consumer_type TEXT NOT NULL,
      consumer_id TEXT,
      consumer_line TEXT,
      quantity REAL NOT NULL DEFAULT 0,
      unit_cost INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL,
      is_shortfall INTEGER NOT NULL DEFAULT 0,
      entry_date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      origin TEXT NOT NULL DEFAULT 'local',
      sync_state TEXT NOT NULL DEFAULT 'local_only'
    )`,
    `CREATE INDEX IF NOT EXISTS idx_cost_consumption_consumer ON cost_consumption(consumer_type, consumer_id)`,

    `CREATE TABLE IF NOT EXISTS payment (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      payment_number TEXT,
      direction TEXT NOT NULL,
      party_type TEXT NOT NULL,
      party_id TEXT,
      amount INTEGER NOT NULL,
      currency TEXT NOT NULL,
      method TEXT NOT NULL DEFAULT 'cash',
      entry_date TEXT NOT NULL,
      reference TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'posted',
      journal_entry_id TEXT,
      branch_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      origin TEXT NOT NULL DEFAULT 'local',
      sync_state TEXT NOT NULL DEFAULT 'local_only'
    )`,
    `CREATE INDEX IF NOT EXISTS idx_payment_workspace ON payment(workspace_id, entry_date DESC)`,

    `CREATE TABLE IF NOT EXISTS payment_allocation (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      payment_id TEXT NOT NULL,
      invoice_id TEXT NOT NULL,
      amount INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      origin TEXT NOT NULL DEFAULT 'local',
      sync_state TEXT NOT NULL DEFAULT 'local_only'
    )`,
    `CREATE INDEX IF NOT EXISTS idx_payment_allocation_payment ON payment_allocation(payment_id)`,
    `CREATE INDEX IF NOT EXISTS idx_payment_allocation_invoice ON payment_allocation(invoice_id)`,

    `CREATE TABLE IF NOT EXISTS account (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      role TEXT,
      parent_id TEXT,
      is_group INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      origin TEXT NOT NULL DEFAULT 'local',
      sync_state TEXT NOT NULL DEFAULT 'local_only'
    )`,
    `CREATE INDEX IF NOT EXISTS idx_account_code ON account(workspace_id, code)`,

    `CREATE TABLE IF NOT EXISTS journal_entry (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      entry_number TEXT,
      date TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      reference TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      source_type TEXT,
      source_id TEXT,
      reversal_of TEXT,
      posted_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      origin TEXT NOT NULL DEFAULT 'local',
      sync_state TEXT NOT NULL DEFAULT 'local_only'
    )`,
    `CREATE INDEX IF NOT EXISTS idx_journal_entry_date ON journal_entry(workspace_id, date DESC)`,

    `CREATE TABLE IF NOT EXISTS journal_line (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      journal_id TEXT NOT NULL,
      account_id TEXT NOT NULL,
      debit INTEGER NOT NULL DEFAULT 0,
      credit INTEGER NOT NULL DEFAULT 0,
      description TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      origin TEXT NOT NULL DEFAULT 'local',
      sync_state TEXT NOT NULL DEFAULT 'local_only',
      CONSTRAINT chk_journal_line_debit_credit CHECK (debit >= 0 AND credit >= 0 AND NOT (debit > 0 AND credit > 0))
    )`,
    `CREATE INDEX IF NOT EXISTS idx_journal_line_journal ON journal_line(journal_id)`,
    `CREATE INDEX IF NOT EXISTS idx_journal_line_account ON journal_line(workspace_id, account_id)`,

    `CREATE TABLE IF NOT EXISTS exchange_rate (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      currency_code TEXT NOT NULL,
      rate REAL NOT NULL,
      rate_date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      origin TEXT NOT NULL DEFAULT 'local',
      sync_state TEXT NOT NULL DEFAULT 'local_only'
    )`,
    `CREATE INDEX IF NOT EXISTS idx_exchange_rate_date ON exchange_rate(workspace_id, currency_code, rate_date DESC)`,

    `CREATE TABLE IF NOT EXISTS inventory_settings (
      workspace_id TEXT PRIMARY KEY,
      costing_method TEXT NOT NULL DEFAULT 'fifo',
      negative_stock TEXT NOT NULL DEFAULT 'block',
      updated_at TEXT NOT NULL
    )`,

    // ─── 2. Add Missing Columns to Existing Tables ────────────────
    `ALTER TABLE product ADD COLUMN workspace_id TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE product ADD COLUMN wholesale_price INTEGER DEFAULT 0`,
    `ALTER TABLE product ADD COLUMN image_url TEXT`,
    `ALTER TABLE product ADD COLUMN created_at TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE product ADD COLUMN deleted_at TEXT`,
    `ALTER TABLE product ADD COLUMN origin TEXT NOT NULL DEFAULT 'local'`,
    `ALTER TABLE product ADD COLUMN sync_state TEXT NOT NULL DEFAULT 'local_only'`,
    `CREATE INDEX IF NOT EXISTS idx_product_workspace ON product(workspace_id)`,

    `ALTER TABLE customer ADD COLUMN workspace_id TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE customer ADD COLUMN notes TEXT`,
    `ALTER TABLE customer ADD COLUMN declared_role TEXT`,
    `ALTER TABLE customer ADD COLUMN created_at TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE customer ADD COLUMN deleted_at TEXT`,
    `ALTER TABLE customer ADD COLUMN origin TEXT NOT NULL DEFAULT 'local'`,
    `ALTER TABLE customer ADD COLUMN sync_state TEXT NOT NULL DEFAULT 'local_only'`,
    `CREATE INDEX IF NOT EXISTS idx_customer_workspace ON customer(workspace_id)`,

    `ALTER TABLE invoice ADD COLUMN workspace_id TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE invoice ADD COLUMN external_number TEXT`,
    `ALTER TABLE invoice ADD COLUMN supplier_id TEXT`,
    `ALTER TABLE invoice ADD COLUMN branch_id TEXT`,
    `ALTER TABLE invoice ADD COLUMN due_date TEXT`,
    `ALTER TABLE invoice ADD COLUMN exchange_rate REAL`,
    `ALTER TABLE invoice ADD COLUMN created_at TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE invoice ADD COLUMN deleted_at TEXT`,
    `ALTER TABLE invoice ADD COLUMN origin TEXT NOT NULL DEFAULT 'local'`,
    `ALTER TABLE invoice ADD COLUMN sync_state TEXT NOT NULL DEFAULT 'local_only'`,
    `CREATE INDEX IF NOT EXISTS idx_invoice_workspace ON invoice(workspace_id)`,
    `CREATE INDEX IF NOT EXISTS idx_invoice_number ON invoice(workspace_id, invoice_number)`,

    `ALTER TABLE invoice_item ADD COLUMN workspace_id TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE invoice_item ADD COLUMN unit TEXT`,
    `ALTER TABLE invoice_item ADD COLUMN unit_label TEXT`,
    `ALTER TABLE invoice_item ADD COLUMN weight_grams REAL DEFAULT 0`,
    `ALTER TABLE invoice_item ADD COLUMN buy_price INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE invoice_item ADD COLUMN notes TEXT`,
    `ALTER TABLE invoice_item ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE invoice_item ADD COLUMN created_at TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE invoice_item ADD COLUMN deleted_at TEXT`,
    `ALTER TABLE invoice_item ADD COLUMN origin TEXT NOT NULL DEFAULT 'local'`,
    `ALTER TABLE invoice_item ADD COLUMN sync_state TEXT NOT NULL DEFAULT 'local_only'`,
    `CREATE INDEX IF NOT EXISTS idx_invoice_item_workspace ON invoice_item(workspace_id)`,

    `ALTER TABLE "transaction" ADD COLUMN workspace_id TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE "transaction" ADD COLUMN created_at TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE "transaction" ADD COLUMN deleted_at TEXT`,
    `ALTER TABLE "transaction" ADD COLUMN origin TEXT NOT NULL DEFAULT 'local'`,
    `ALTER TABLE "transaction" ADD COLUMN sync_state TEXT NOT NULL DEFAULT 'local_only'`,

    `ALTER TABLE inventory_movement ADD COLUMN workspace_id TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE inventory_movement ADD COLUMN created_at TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE inventory_movement ADD COLUMN deleted_at TEXT`,
    `ALTER TABLE inventory_movement ADD COLUMN origin TEXT NOT NULL DEFAULT 'local'`,
    `ALTER TABLE inventory_movement ADD COLUMN sync_state TEXT NOT NULL DEFAULT 'local_only'`,

    `ALTER TABLE employee ADD COLUMN workspace_id TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE employee ADD COLUMN created_at TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE employee ADD COLUMN deleted_at TEXT`,
    `ALTER TABLE employee ADD COLUMN origin TEXT NOT NULL DEFAULT 'local'`,
    `ALTER TABLE employee ADD COLUMN sync_state TEXT NOT NULL DEFAULT 'local_only'`,

    // ─── 3. Convert Existing Floating Money to Integer Minor Units ─
    // Marker in meta ensures conversion runs at most once even if retried.
    `INSERT OR IGNORE INTO meta (key, value) VALUES ('v3_money_migrated', '0')`,
    `UPDATE product SET buy_price = CAST(ROUND(buy_price * 100) AS INTEGER), sell_price = CAST(ROUND(sell_price * 100) AS INTEGER) WHERE (SELECT value FROM meta WHERE key = 'v3_money_migrated') = '0'`,
    `UPDATE customer SET opening_balance = CAST(ROUND(opening_balance * 100) AS INTEGER) WHERE (SELECT value FROM meta WHERE key = 'v3_money_migrated') = '0'`,
    `UPDATE invoice SET subtotal = CAST(ROUND(subtotal * 100) AS INTEGER), discount_total = CAST(ROUND(discount_total * 100) AS INTEGER), tax_total = CAST(ROUND(tax_total * 100) AS INTEGER), total = CAST(ROUND(total * 100) AS INTEGER), paid_amount = CAST(ROUND(paid_amount * 100) AS INTEGER) WHERE (SELECT value FROM meta WHERE key = 'v3_money_migrated') = '0'`,
    `UPDATE invoice_item SET unit_price = CAST(ROUND(unit_price * 100) AS INTEGER), discount = CAST(ROUND(discount * 100) AS INTEGER), total_price = CAST(ROUND(total_price * 100) AS INTEGER) WHERE (SELECT value FROM meta WHERE key = 'v3_money_migrated') = '0'`,
    `UPDATE "transaction" SET amount = CAST(ROUND(amount * 100) AS INTEGER) WHERE (SELECT value FROM meta WHERE key = 'v3_money_migrated') = '0'`,
    `UPDATE employee SET salary = CAST(ROUND(salary * 100) AS INTEGER) WHERE (SELECT value FROM meta WHERE key = 'v3_money_migrated') = '0'`,
    `UPDATE meta SET value = '1' WHERE key = 'v3_money_migrated'`,
  ],
}

/**
 * v4 — the outbox knows who made the change.
 *
 * A queued row is somebody's work. Without an owner, the next account to sign
 * in on this device sends it under its own token, and the change lands in
 * another business's books.
 *
 * ⚠️ THE COLUMNS ARE NULLABLE ON PURPOSE. The rows already on a device were
 * written before this version, and their owner is NOT GUESSED: they stay
 * "owner unknown" until a person says whose they are.
 */
const V4_OUTBOX_OWNER: LocalMigration = {
  to: 4,
  statements: [
    `ALTER TABLE sync_queue ADD COLUMN user_id TEXT`,
    `ALTER TABLE sync_queue ADD COLUMN workspace_id TEXT`,
  ],
}

/**
 * v5 — the people side runs on the device.
 *
 * The employee cache row was a name, a phone and a salary. The server's
 * employee has a code, a hire date, a department, a status and a bank — and an
 * offline employee list, payroll or attendance sheet has to say the same
 * thing. The new tables (payroll, leave, work_shift, shift_assignment,
 * attendance, budget, …) are created by CREATE_STATEMENTS; this adds the columns
 * to the one table that already existed on a device.
 *
 * ⚠️ NULLABLE ON PURPOSE. The rows already cached were written without these
 * fields and are NOT back-filled: an employee with no first_name shows the
 * cached full_name — unknown stays unknown, it is not guessed.
 */
const V5_PEOPLE_SIDE: LocalMigration = {
  to: 5,
  statements: [
    `ALTER TABLE employee ADD COLUMN employee_code TEXT`,
    `ALTER TABLE employee ADD COLUMN first_name TEXT`,
    `ALTER TABLE employee ADD COLUMN last_name TEXT`,
    `ALTER TABLE employee ADD COLUMN father_name TEXT`,
    `ALTER TABLE employee ADD COLUMN national_id TEXT`,
    `ALTER TABLE employee ADD COLUMN passport_number TEXT`,
    `ALTER TABLE employee ADD COLUMN date_of_birth TEXT`,
    `ALTER TABLE employee ADD COLUMN gender TEXT`,
    `ALTER TABLE employee ADD COLUMN marital_status TEXT`,
    `ALTER TABLE employee ADD COLUMN email TEXT`,
    `ALTER TABLE employee ADD COLUMN emergency_contact TEXT`,
    `ALTER TABLE employee ADD COLUMN address TEXT`,
    `ALTER TABLE employee ADD COLUMN city TEXT`,
    `ALTER TABLE employee ADD COLUMN province TEXT`,
    `ALTER TABLE employee ADD COLUMN department_id TEXT`,
    `ALTER TABLE employee ADD COLUMN position TEXT`,
    `ALTER TABLE employee ADD COLUMN employment_type TEXT`,
    `ALTER TABLE employee ADD COLUMN hire_date TEXT`,
    `ALTER TABLE employee ADD COLUMN termination_date TEXT`,
    `ALTER TABLE employee ADD COLUMN status TEXT`,
    `ALTER TABLE employee ADD COLUMN salary_currency TEXT`,
    `ALTER TABLE employee ADD COLUMN bank_account TEXT`,
    `ALTER TABLE employee ADD COLUMN bank_name TEXT`,
    `ALTER TABLE employee ADD COLUMN notes TEXT`,
  ],
}

/**
 * v6 — the sales side that used to be online-only.
 *
 * Installment plans, late fees, price lists and promotions run on the device
 * now (offline endpoint matrix), so their tables exist here. The statements are
 * the SAME list a fresh install creates (local-sales-schema), so a migrated
 * cache and a new one cannot differ.
 */
const V6_SALES_SIDE: LocalMigration = {
  to: 6,
  statements: [...SALES_SIDE_STATEMENTS, ...SALES_SIDE_ALTERS],
}

/**
 * v7 — the books and the stock side that used to be online-only.
 *
 * Purchase orders, stock counts and the rest of what the offline endpoint matrix
 * moved onto the device. The statements are the SAME list a fresh install
 * creates (local-books-schema), so a migrated cache and a new one cannot differ.
 */
const V7_BOOKS_AND_STOCK: LocalMigration = {
  to: 7,
  statements: [...BOOKS_STOCK_STATEMENTS],
}

/**
 * v8 — the industry profile and the per-product units, offline.
 *
 * `business_types` is the SAME comma-separated value the server stores on the
 * profile, so a device can resolve the profile with no network. The timestamp
 * is what makes «latest explicit user write wins» decidable during sync.
 *
 * `product_units` is the table `toBaseQuantity` reads. It is created here as
 * well as in CREATE_STATEMENTS: a device that already has a cache never runs
 * the CREATE list again.
 *
 * Additive and idempotent: ALTER TABLE on an existing column is recognised by
 * `isAlreadyApplied`, and every CREATE is `IF NOT EXISTS`.
 */
const V8_INDUSTRY_AND_UNITS: LocalMigration = {
  to: 8,
  statements: [
    `ALTER TABLE local_workspace ADD COLUMN business_types TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE local_workspace ADD COLUMN business_types_updated_at TEXT`,
    `CREATE TABLE IF NOT EXISTS product_units (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL DEFAULT '',
      product_id TEXT NOT NULL,
      unit_code TEXT NOT NULL,
      conversion_factor_to_base REAL NOT NULL DEFAULT 1,
      is_base_unit INTEGER NOT NULL DEFAULT 0,
      is_purchase_default INTEGER NOT NULL DEFAULT 0,
      is_sale_default INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT '',
      deleted_at TEXT,
      origin TEXT NOT NULL DEFAULT 'local',
      sync_state TEXT NOT NULL DEFAULT 'local_only'
    )`,
    `CREATE INDEX IF NOT EXISTS idx_product_units_product ON product_units(workspace_id, product_id)`,
  ],
}

/**
 * v9 — Universal Business Core.
 *
 * Adds credit_limit_mode to local_workspace, and creates offline tables for:
 * product_variants, metal_rates, auto_fitments, vehicle_attributes, warranties,
 * invoice_returns, invoice_return_lines, and order_deposits.
 */
const V9_UNIVERSAL_CORE: LocalMigration = {
  to: 9,
  statements: [...UNIVERSAL_CORE_ALTERS, ...UNIVERSAL_CORE_STATEMENTS],
}

/**
 * v10 — the return document is complete on the device.
 *
 * What the shop kept, why, the caller's key and the condition of each line are stored, and the deductions
 * get their table. Existing return rows keep their meaning: nothing is converted (the migration test
 * proves a v9 row survives untouched).
 */
const V10_RETURNS_CORE: LocalMigration = {
  to: 10,
  statements: [...RETURNS_CORE_ALTERS, ...RETURN_DEDUCTIONS_STATEMENTS],
}

/**
 * v11 — a stock movement remembers WHERE it went.
 *
 * A transfer is identified by its movement id; the server compares product, quantity, source AND destination when the
 * same id arrives twice. The device kept only the first two, so a retry naming another destination read as «already
 * done». Nullable and additive: movements recorded before v11 have no pair and are compared on product and quantity,
 * as before — nothing is guessed for them.
 */
const V11_MOVEMENT_PLACES: LocalMigration = {
  to: 11,
  statements: [
    `ALTER TABLE inventory_movement ADD COLUMN from_warehouse_id TEXT`,
    `ALTER TABLE inventory_movement ADD COLUMN to_warehouse_id TEXT`,
  ],
}

/**
 * v12 — Offering type polymorphism (goods vs service vs package).
 *
 * Adds offering_type to product on the device so offline execution knows
 * whether a line moves physical stock and consumes cost layers. Existing
 * rows default to 'goods'.
 */
const V12_OFFERING_TYPE: LocalMigration = {
  to: 12,
  statements: [`ALTER TABLE product ADD COLUMN offering_type TEXT NOT NULL DEFAULT 'goods'`],
}

/**
 * v12 -> v13: Package credit and entitlement ledger (M3).
 */
const V13_PACKAGE_CREDIT_LEDGER: LocalMigration = {
  to: 13,
  statements: [...PACKAGE_CREDIT_LEDGER_STATEMENTS],
}

/**
 * v13 -> v14: Service delivery and attendance core (M4).
 */
const V14_SERVICE_DELIVERY: LocalMigration = {
  to: 14,
  statements: [...SERVICE_DELIVERY_STATEMENTS],
}

/**
 * v14 -> v15: service delivery audit - a free session keeps its reason, and the ledger holds at most one consume and one
 * reversal per service session.
 */
const V15_SERVICE_DELIVERY_AUDIT: LocalMigration = {
  to: 15,
  statements: [...SERVICE_DELIVERY_AUDIT_ALTERS],
}

/**
 * v15 -> v16: a cancelled service session keeps why it was cancelled.
 */
const V16_SERVICE_CANCELLATION_REASON: LocalMigration = {
  to: 16,
  statements: [...SERVICE_CANCELLATION_REASON_ALTERS],
}

/**
 * v16 -> v17 (M5): the GRANT remembers its deferred amount and term, a package product has a term, and the device keeps
 * the allocation and suspension tables the shared allocation rule reads.
 */
const V17_PACKAGE_DEFERRED_REVENUE: LocalMigration = {
  to: 17,
  statements: [...PACKAGE_DEFERRED_REVENUE_ALTERS],
}

/**
 * v17 -> v18: an order deposit can be applied to an invoice or refunded.
 *
 * The deposit gains the currency it was taken in, whether its receipt reached
 * the ledger, and the entry that booked it; the two movement tables record what
 * was ASKED FOR on this device. A deposit written before v18 keeps
 * `currency = NULL` — UNKNOWN, refused rather than guessed.
 */
const V18_ORDER_DEPOSIT_MOVEMENTS: LocalMigration = {
  to: 18,
  statements: [...ORDER_DEPOSIT_ALTERS, ...ORDER_DEPOSIT_MOVEMENT_STATEMENTS],
}

/**
 * v18 -> v19: a sale the server refused for the customer's CREDIT LIMIT stays visible on its own row.
 *
 * V53 OD-3: the device cannot decide the credit question — it does not know the limit or what the customer
 * already owes. The server answers, and this column records that answer on the local invoice:
 *
 *   NULL                nothing to say: an ordinary sale (including one the server accepted)
 *   pending_validation  the server refused it for credit; the sale waits for an approver with a reason
 *   rejected            refused again after the approver's attempt — it must be edited or cancelled
 *   validated           the server accepted it (kept when the pulled row cannot carry the state)
 *
 * `NULL` is not «ok» and not «refused»: it is «no credit question was asked», which is the truth for every
 * row written before this migration. A pending or rejected row is NOT a final sale: the local dashboard
 * leaves it out of revenue (see the reports queries).
 */
const V19_CREDIT_STATUS: LocalMigration = {
  to: 19,
  statements: [
    `ALTER TABLE invoice ADD COLUMN credit_status TEXT`,
    `CREATE INDEX IF NOT EXISTS idx_invoice_credit_status ON invoice(credit_status)`,
  ],
}
/**
 * v19 -> v20: a line keeps the VARIANT it sold, bought or moved (V55 P2).
 *
 * The server has carried `variant_id` on invoice items, stock movements and
 * (now) purchase-order lines; the device kept dropping it, so an offline sale
 * of «black L» reached the server as a sale of the parent product and the
 * variant's stock stayed on the shelf. The column is TEXT — the local tables
 * key rows by TEXT ids (the server's uuids are read back as strings).
 *
 * Every row written before v20 keeps `variant_id = NULL`: UNKNOWN, never
 * re-mapped (§12) — exactly like the server's legacy rows.
 */
const V20_VARIANT_IDENTITY: LocalMigration = {
  to: 20,
  statements: [
    `ALTER TABLE invoice_item ADD COLUMN variant_id TEXT`,
    `ALTER TABLE inventory_movement ADD COLUMN variant_id TEXT`,
    `ALTER TABLE purchase_order_item ADD COLUMN variant_id TEXT`,
    `CREATE INDEX IF NOT EXISTS idx_invoice_item_variant ON invoice_item(variant_id) WHERE variant_id IS NOT NULL`,
    `CREATE INDEX IF NOT EXISTS idx_movement_variant ON inventory_movement(variant_id) WHERE variant_id IS NOT NULL`,
  ],
}

/**
 * v20 -> v21: the device tracks its SERIALS (V55 P2, serialized_items).
 *
 * The server's `stock_serials` had no local copy, so a phone shop offline
 * could sell «one of the model» but never name the IMEI that left, and the
 * fitment join (which references this table since v9) could not run at all.
 * Every statement is CREATE IF NOT EXISTS: a cache at v20 gains the table,
 * a fresh device that already has it from the base schema loses nothing.
 */
const V21_SERIAL_IDENTITY: LocalMigration = {
  to: 21,
  statements: [...SERIALS_STATEMENTS],
}

/**
 * v21 -> v22: the device tracks its EXPIRY BATCHES (V55 final completion,
 * batch_expiry offline).
 *
 * The server's `stock_batches` / `lot_allocations` had no local copy, so a
 * pharmacy offline could not receive a delivery against its batch number,
 * could not see which carton expires first, and could not sell FROM the
 * soonest-expiring batch (FEFO) — the offline sale consumed only the
 * product-level quantity. Both tables mirror the server's schema with TEXT
 * ids. Every statement is CREATE IF NOT EXISTS: a cache at v21 gains the
 * tables, a fresh device that already has them from the base schema loses
 * nothing.
 */
const V22_BATCH_IDENTITY: LocalMigration = {
  to: 22,
  statements: [...BATCHES_STATEMENTS],
}

/**
 * v22 -> v23: versioned Operational DNA + onboarding progress on local_workspace
 * so offline edits and cross-device sync share optimistic concurrency (`operational_dna_version`).
 */
const V23_OPERATIONAL_PROFILE: LocalMigration = {
  to: 23,
  statements: [
    `CREATE TABLE IF NOT EXISTS local_workspace (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL DEFAULT '',
      base_currency TEXT NOT NULL DEFAULT '',
      time_zone TEXT NOT NULL DEFAULT 'Asia/Kabul',
      business_types TEXT NOT NULL DEFAULT '',
      business_types_updated_at TEXT,
      credit_limit_mode TEXT NOT NULL DEFAULT 'warn',
      logo_url TEXT,
      stamp_url TEXT,
      signature_url TEXT,
      created_at TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT ''
    )`,
    `ALTER TABLE local_workspace ADD COLUMN operational_dna TEXT`,
    `ALTER TABLE local_workspace ADD COLUMN operational_dna_version INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE local_workspace ADD COLUMN onboarding_progress TEXT`,
  ],
}

/**
 * v23 -> v24: append-only local service delivery status transition audit log
 * mirroring salon-02-migration.sql (`service_delivery_status_audit`).
 */
const V24_SERVICE_STATUS_AUDIT: LocalMigration = {
  to: 24,
  statements: [
    `CREATE TABLE IF NOT EXISTS service_delivery_status_audit (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL DEFAULT '',
      session_id TEXT NOT NULL,
      from_status TEXT,
      to_status TEXT NOT NULL,
      actor_id TEXT,
      changed_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_service_delivery_audit_session ON service_delivery_status_audit(workspace_id, session_id, changed_at DESC)`,
  ],
}

const V25_REPAIR_TICKETS: LocalMigration = {
  to: 25,
  statements: [...REPAIR_TICKETS_STATEMENTS],
}

/**
 * v25 -> v26: the identity a pulled row needs (V70.2).
 *
 * `product_variants` and `repair_tickets` were created without `version`, and
 * `repair_tickets` without `origin`/`sync_state` too. The pull now carries all
 * four tables, and a row stored without its `version` is a row whose first
 * offline edit the server refuses as a version conflict — exactly the bug the
 * snapshot path was fixed for (#153).
 */
const V26_PULL_IDENTITY: LocalMigration = {
  to: 26,
  statements: [
    `ALTER TABLE product_variants ADD COLUMN version INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE repair_tickets ADD COLUMN version INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE repair_tickets ADD COLUMN origin TEXT NOT NULL DEFAULT 'local'`,
    `ALTER TABLE repair_tickets ADD COLUMN sync_state TEXT NOT NULL DEFAULT 'local_only'`,
  ],
}

/**
 * v26 -> v27: cost layers know the variant they belong to (WP-01).
 *
 * The server marked a cost layer with the variant it was bought for
 * (`docs/variant-cost-layers-migration.sql`). A device that kept costing every
 * size from one pool would report a different profit for the same sale online
 * and offline. The rule is strict on both: a variant sale consumes only layers
 * of that variant; an unassigned (NULL) layer is not a shared pool.
 */
const V27_VARIANT_COST_LAYERS: LocalMigration = {
  to: 27,
  statements: [
    `ALTER TABLE cost_layer ADD COLUMN variant_id TEXT`,
    `ALTER TABLE cost_consumption ADD COLUMN variant_id TEXT`,
    `CREATE INDEX IF NOT EXISTS idx_cost_layer_variant ON cost_layer(workspace_id, product_id, variant_id, entry_date, created_at)`,
  ],
}

/**
 * v27 -> v28: a recalled carton cannot be sold (WP-05).
 *
 * The server marked a batch as blocked (`docs/batch-recall-migration.sql`). A
 * device that did not know the fact would sell a recalled carton offline while
 * the same sale online was refused — one shelf, two answers. The columns are
 * the server's, and the shared `planAllocation` core reads them on both sides.
 */
const V28_BATCH_RECALL: LocalMigration = {
  to: 28,
  statements: [
    `ALTER TABLE stock_batches ADD COLUMN recalled_at TEXT`,
    `ALTER TABLE stock_batches ADD COLUMN recalled_reason TEXT`,
    `ALTER TABLE stock_batches ADD COLUMN recalled_by TEXT`,
    `CREATE INDEX IF NOT EXISTS idx_stock_batches_recalled ON stock_batches(workspace_id, recalled_at) WHERE recalled_at IS NOT NULL`,
  ],
}

/**
 * v28 -> v29: a line can record «پرت برش» (WP-03).
 *
 * The server stores what left the shelf beside the sold quantity
 * (`docs/line-cut-loss-01-migration.sql`). A device that dropped the figure
 * would take only the sold metres off the shelf while the same invoice online
 * took the offcut too — the two shelves disagree the moment someone syncs.
 */
const V29_LINE_CUT_LOSS: LocalMigration = {
  to: 29,
  statements: [`ALTER TABLE invoice_item ADD COLUMN cut_loss_quantity REAL DEFAULT 0`],
}

/**
 * v29 -> v30: courier deliveries and the fleet register (WP-19).
 *
 * A device that closed a parcel offline stored the proof only in the outbox;
 * it had no local row to show the driver or the cashier until the server
 * answered. Both tables are created with IF NOT EXISTS: a fresh cache already
 * has them from the base schema, an older cache gains them here.
 */
const V30_DELIVERY_LOGISTICS: LocalMigration = {
  to: 30,
  statements: [...COURIER_DELIVERY_STATEMENTS, ...DELIVERY_VEHICLE_STATEMENTS],
}

/**
 * v30 -> v31: offline sales-order drafts (WP-13).
 *
 * Without local tables a rep cannot write an order without signal; the app
 * either refuses it or invents one. The draft moves no stock and no money —
 * the server still confirms both when it is submitted.
 */
const V31_SALES_ORDER_DRAFTS: LocalMigration = {
  to: 31,
  statements: [...SALES_ORDER_DRAFT_STATEMENTS],
}

/**
 * v31 -> v32: offline project time and milestones (WP-15).
 *
 * The device records time and readiness; the server still owns the invoice.
 */
const V32_PROJECT_TIME: LocalMigration = {
  to: 32,
  statements: [...PROJECT_TIME_STATEMENTS],
}

/**
 * v32 -> v33: offline roll identity and movement log (WP-04).
 *
 * The roll is the stock batch: a partial sale shortens it, a return restores
 * it, and waste is recorded with the cut. The server still owns the invoice.
 */
const V33_ROLL_CUTTING: LocalMigration = {
  to: 33,
  statements: [...ROLL_STATEMENTS],
}

/**
 * v33 -> v34: offline FX trade drafts (WP-07).
 *
 * The device writes a draft with a locked rate; it moves NO cash and posts NO
 * journal. The server still owns confirmation, KYC and accounting.
 */
const V34_FX_TRADE_DRAFTS: LocalMigration = {
  to: 34,
  statements: [...FX_TRADE_DRAFT_STATEMENTS],
}

/** v34 -> v35: offline recurring contracts (WP-17). */
const V35_CONTRACTS: LocalMigration = {
  to: 35,
  statements: [...CONTRACT_STATEMENTS],
}

/**
 * v35 -> v36: identity for the five newly pulled entities (sync coverage).
 *
 * A pulled row is stored with the server's version — it is the token the next
 * edit sends back as expectedVersion. Without a local column the upsert drops
 * it and the first offline edit of a cost layer, a batch, a serial, a settings
 * row or a chart-of-accounts row is refused as a version conflict.
 *
 * inventory_settings had no id at all (it is keyed by workspace_id). The
 * generic upsert writes by id, so the row gains a stable id and a unique
 * index; the workspace key stays the primary key and keeps every existing
 * caller valid. Existing rows are backfilled once.
 */
const V36_SYNC_ENTITY_COVERAGE: LocalMigration = {
  to: 36,
  statements: [
    `ALTER TABLE cost_layer ADD COLUMN version INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE account ADD COLUMN version INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE account ADD COLUMN kind TEXT`,
    `ALTER TABLE stock_serials ADD COLUMN version INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE stock_batches ADD COLUMN version INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE inventory_settings ADD COLUMN version INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE inventory_settings ADD COLUMN id TEXT`,
    `UPDATE inventory_settings SET id = lower(hex(randomblob(16))) WHERE id IS NULL`,
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_settings_id ON inventory_settings(id)`,
  ],
}

/**
 * v36 -> v37 (M4.5): a session knows WHO it is for (customer or employee), its
 * free-text type, and everyone in it. The same facts the server's
 * docs/service-delivery-05-session-subject-participants-migration.sql adds; the
 * backfill names each historical session's customer in the relation too.
 */
const V37_SESSION_SUBJECT_PARTICIPANTS: LocalMigration = {
  to: 37,
  statements: [...SESSION_SUBJECT_PARTICIPANT_ALTERS],
}

/**
 * v38 — order_deposits party identity (supplier advances / pre_purchase).
 *
 * Adds supplier_id so pre_purchase records store the real supplier ID instead
 * of placing it in customer_id.
 */
const V38_ORDER_DEPOSIT_PARTY_IDENTITY: LocalMigration = {
  to: 38,
  statements: [`ALTER TABLE order_deposits ADD COLUMN supplier_id TEXT;`],
}

/**
 * v39 — the KIND of an order deposit.
 *
 * `order_deposits` is a pulled table, and the pull can only write the columns
 * it knows about. Without `source_type` a supplier advance (pre_purchase) came
 * down as a plain sales deposit with `customer_id = NULL`, and the customer
 * screen could offer it to an invoice whose customer is also NULL — a walk-in.
 * The device cannot MOVE a supplier advance (that needs the `supplier_advances`
 * account and the server's apply/refund), so it refuses it explicitly instead.
 */
const V39_ORDER_DEPOSIT_SOURCE_TYPE: LocalMigration = {
  to: 39,
  statements: [
    `ALTER TABLE order_deposits ADD COLUMN source_type TEXT NOT NULL DEFAULT 'sales_order';`,
  ],
}

/**
 * v40 — offline payment processor lifecycle & extended local ops tables.
 */
const V40_EXTENDED_LOCAL_OPS: LocalMigration = {
  to: 40,
  statements: [...EXTENDED_LOCAL_OPS_STATEMENTS],
}

/**
 * v41 — append-only payment gateway & processor event trail.
 */
const V41_PAYMENT_GATEWAY_EVENTS: LocalMigration = {
  to: 41,
  statements: [...PAYMENT_GATEWAY_EVENTS_STATEMENTS],
}

/**
 * v42 — personal invoice drafts persisted on device for CORE 01 parity.
 */
const V42_INVOICE_DRAFTS: LocalMigration = {
  to: 42,
  statements: [...INVOICE_DRAFTS_STATEMENTS],
}

/**
 * v43 — single-core vertical operations table for the 13 industry workflows.
 */
/**
 * v43 -> v44 (owner, 5 Dec 2026): bookings offline, and a service's usual
 * session length on the device's product.
 */
const V44_APPOINTMENTS: LocalMigration = {
  to: 44,
  statements: [
    'ALTER TABLE product ADD COLUMN session_duration_min INTEGER',
    ...APPOINTMENTS_STATEMENTS,
  ],
}

/** v44 -> v45 (5 Dec 2026): a group class's students offline, and a booking's class fields. */
const V45_CLASS_PARTICIPANTS: LocalMigration = {
  to: 45,
  statements: [...APPOINTMENT_CLASS_ALTERS, ...APPOINTMENT_PARTICIPANTS_STATEMENTS],
}

const V43_VERTICAL_OPS: LocalMigration = {
  to: 43,
  statements: [...VERTICAL_OPS_STATEMENTS],
}

export const LOCAL_MIGRATIONS: readonly LocalMigration[] = [
  ADD_VERSION,
  V3_OFFLINE_SCHEMA,
  V4_OUTBOX_OWNER,
  V5_PEOPLE_SIDE,
  V6_SALES_SIDE,
  V7_BOOKS_AND_STOCK,
  V8_INDUSTRY_AND_UNITS,
  V9_UNIVERSAL_CORE,
  V10_RETURNS_CORE,
  V11_MOVEMENT_PLACES,
  V12_OFFERING_TYPE,
  V13_PACKAGE_CREDIT_LEDGER,
  V14_SERVICE_DELIVERY,
  V15_SERVICE_DELIVERY_AUDIT,
  V16_SERVICE_CANCELLATION_REASON,
  V17_PACKAGE_DEFERRED_REVENUE,
  V18_ORDER_DEPOSIT_MOVEMENTS,
  V19_CREDIT_STATUS,
  V20_VARIANT_IDENTITY,
  V21_SERIAL_IDENTITY,
  V22_BATCH_IDENTITY,
  V23_OPERATIONAL_PROFILE,
  V24_SERVICE_STATUS_AUDIT,
  V25_REPAIR_TICKETS,
  V26_PULL_IDENTITY,
  V27_VARIANT_COST_LAYERS,
  V28_BATCH_RECALL,
  V29_LINE_CUT_LOSS,
  V30_DELIVERY_LOGISTICS,
  V31_SALES_ORDER_DRAFTS,
  V32_PROJECT_TIME,
  V33_ROLL_CUTTING,
  V34_FX_TRADE_DRAFTS,
  V35_CONTRACTS,
  V36_SYNC_ENTITY_COVERAGE,
  V37_SESSION_SUBJECT_PARTICIPANTS,
  V38_ORDER_DEPOSIT_PARTY_IDENTITY,
  V39_ORDER_DEPOSIT_SOURCE_TYPE,
  V40_EXTENDED_LOCAL_OPS,
  V41_PAYMENT_GATEWAY_EVENTS,
  V42_INVOICE_DRAFTS,
  V43_VERTICAL_OPS,
  V44_APPOINTMENTS,
  V45_CLASS_PARTICIPANTS,
]

/**
 * The statements needed to bring a cache at `from` up to the current version.
 *
 * ⚠️ A cache NEWER than this build gets nothing rather than being downgraded:
 * an older app opening a newer cache must not drop a column the newer app is
 * still writing to — the user may launch that one again tomorrow.
 */
export function migrationsFrom(from: number): readonly LocalMigration[] {
  if (from >= SCHEMA_VERSION) return []
  return LOCAL_MIGRATIONS.filter((migration) => migration.to > from)
}

/**
 * `duplicate column name` means the migration already ran — on a device whose
 * version row was lost, or where a half-applied run is being repeated.
 *
 * ⚠️ Recognised and IGNORED, not caught blindly: a genuine failure (a missing
 * table, a locked database) must still surface, or the cache silently stays
 * one version behind and every later migration is skipped too.
 */
export function isAlreadyApplied(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return /duplicate column name/i.test(message)
}
