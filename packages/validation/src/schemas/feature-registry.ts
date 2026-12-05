// ============================================
// packages/validation/src/schemas/feature-registry.ts
//
// The feature registry — ONE row per feature of the product.
//
// ⚠️ WHY A REGISTRY
//
// A feature is built once; WHO may use it and WHERE it runs are data. A
// feature that only the cloud may use must not need a change in the offline
// architecture, the local engine, or a `plan ===` branch in the UI — it needs
// one row here, one guard on its route, and one hook at its button.
//
// The rows come from the capability matrix (docs/offline/01-CAPABILITY-MATRIX.md,
// audited 19 Oct 2026) as the entitlement contract recorded them
// (docs/offline/entitlement/00-CONTRACT.md §14.2). The matrix's classes are
// the origin: `L`/`L*` → the local engine can run it, `C` → the cloud runs
// it.
//
// ⚠️ THREE AXES, NEVER MERGED
//
//   role permission → `requireCapability` (authorization.domain) — untouched
//   plan entitlement → THIS file
//   execution mode  → the `execution` column of THIS file
//
// The word «capability» already means ROLE permission in this repository, so
// the plan axis is called feature/entitlement everywhere.
//
// ⚠️ THE PLANS ARE LISTED CHEAPEST-FIRST
//
// `FREE` (0) < `OFFLINE` (12,000,000/yr) < `ONLINE_500` (30,000,000) <
// `ONLINE_1000` (40,000,000) < `ONLINE_1500` (45,000,000) — the prices are
// the owner's (20 Oct 2026), stored in IRR and shown in تومان. The first
// plan in the list that unlocks a feature is therefore the cheapest one, and
// the resolver names it.
// ============================================

/** The owner's five plans. */
export type FeaturePlan = 'FREE' | 'OFFLINE' | 'ONLINE_500' | 'ONLINE_1000' | 'ONLINE_1500'

/** Where a feature can run. */
export type FeatureExecution = 'local' | 'server' | 'hybrid'

/** The edition a plan belongs to: the cloud plans, or the local one. */
export type PlanEdition = 'cloud' | 'local'

/** Every plan, cheapest first. */
export const ALL_PLANS: readonly FeaturePlan[] = [
  'FREE',
  'OFFLINE',
  'ONLINE_500',
  'ONLINE_1000',
  'ONLINE_1500',
]

/** The cloud plans, cheapest first. */
export const ONLINE_PLANS: readonly FeaturePlan[] = ['ONLINE_500', 'ONLINE_1000', 'ONLINE_1500']

/** Which edition a plan belongs to. */
export function planEdition(plan: FeaturePlan): PlanEdition {
  return plan === 'OFFLINE' ? 'local' : 'cloud'
}

export interface FeatureDefinition {
  /**
   * Where the feature runs.
   *
   * - `local` — the local engine runs it (on the device or, for the cloud
   *   plans, the server's own rules).
   * - `server` — it needs the cloud; offline the device refuses it with
   *   `REQUIRES_ONLINE`.
   * - `hybrid` — a local part and a server part, both named below.
   */
  execution: FeatureExecution
  /** The plans that include the feature, cheapest first. */
  plans: readonly FeaturePlan[]
  /** For a hybrid feature: what the local part can do on its own. */
  local?: string
  /** For a hybrid feature: what still needs the server. */
  server?: string
  /**
   * True for the features that must keep working in every state — reading,
   * printing, backup and export. Principle 6: a plan that ends never takes
   * the person's own records with it.
   */
  alwaysAllowed?: boolean
}

const ALL: readonly FeaturePlan[] = ALL_PLANS
const CLOUD: readonly FeaturePlan[] = ['FREE', 'ONLINE_500', 'ONLINE_1000', 'ONLINE_1500']

/**
 * The registry.
 *
 * The rows are the product's features as the capability matrix recorded them.
 * A new feature is ONE row here — not a branch in the UI, not a change in
 * the engine, not a second list of names somewhere else.
 */
export const FEATURE_REGISTRY = {
  // ─── Dashboard ──────────────────────────────────────────────────────────
  'dashboard.kpi': { execution: 'local', plans: ALL },
  'dashboard.sales_chart': { execution: 'local', plans: ALL },
  'dashboard.activity': { execution: 'local', plans: ALL },
  'dashboard.work_queue': {
    execution: 'hybrid',
    plans: ALL,
    local: 'the queue of the local device',
    server: 'the approvals another person must act on',
  },
  'dashboard.ai_insight': { execution: 'local', plans: ALL },
  'dashboard.manufacturing_card': { execution: 'server', plans: CLOUD },
  'dashboard.currency_rates': { execution: 'local', plans: ALL },
  'dashboard.low_stock_variants': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'dashboard.today_sessions': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'dashboard.package_credits_low': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'dashboard.open_repair_tickets': { execution: 'local', plans: ALL, alwaysAllowed: true },

  // ─── Invoices ───────────────────────────────────────────────────────────
  'invoice.list': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'invoice.detail': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'invoice.related': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'invoice.create': { execution: 'local', plans: ALL },
  'invoice.edit': { execution: 'local', plans: ALL },
  'invoice.delete': { execution: 'local', plans: ALL },
  'invoice.number': { execution: 'local', plans: ALL },
  'invoice.print': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'payment.record': { execution: 'local', plans: ALL },
  'payment.cancel': { execution: 'local', plans: ALL },
  'invoice.installment': { execution: 'local', plans: ALL },
  'invoice.late_fee': { execution: 'local', plans: ALL },
  'accounting.post_to_ledger': { execution: 'local', plans: ALL },
  'invoice.recurring': { execution: 'server', plans: CLOUD },
  'invoice.approval': { execution: 'server', plans: CLOUD },

  // ─── Inventory ──────────────────────────────────────────────────────────
  'product.list': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'product.detail': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'product.upsert': { execution: 'local', plans: ALL },
  'product.opening_stock': { execution: 'local', plans: ALL },
  'product.barcode': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'product.barcode_lookup': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'product.images': {
    execution: 'hybrid',
    plans: ALL,
    local: 'the file on the device',
    server: 'the copy in the object storage',
  },
  'unit.manage': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'warehouse.overview': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'warehouse.detail': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'warehouse.upsert': { execution: 'local', plans: ALL },
  'stock.transfer': { execution: 'local', plans: ALL },
  'stock.assign_unassigned': { execution: 'local', plans: ALL },
  'stock.placement': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'stock.storage_locations': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'stock.history': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'stock.batches': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'inventory.costing_method': {
    execution: 'hybrid',
    plans: ALL,
    local: 'reading the method the device uses',
    server: 'changing it (refused once the books have documents)',
  },
  'product.notes': { execution: 'local', plans: ALL, alwaysAllowed: true },
  // ⚠️ «Manufacture from product» (§4.3) and «Produce» (§4.7) are the SAME
  // capability — the matrix lists it under both areas. One row, or a feature
  // with two verdicts.

  // ─── Customers ──────────────────────────────────────────────────────────
  'customer.list': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'customer.detail': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'customer.upsert': { execution: 'local', plans: ALL },
  // Delete asks the server whether the customer has invoices or payments.
  'customer.delete': { execution: 'server', plans: CLOUD },
  // The list's credit/debt after returns is read from the server; without it the list shows what it always did.
  'customer.return_effects': { execution: 'server', plans: CLOUD, alwaysAllowed: true },
  'customer.accounting': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'customer.risk': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'customer.crm': { execution: 'local', plans: ALL, alwaysAllowed: true },
  // «پیگیری و کمپین» (the outreach tab of /customers): follow-up tasks, campaigns and
  // stale opportunities. The device has no engine for them, so the offline edition
  // does not OFFER the tab — it is not shown as a page that answers «not available».
  'customer.outreach': { execution: 'server', plans: CLOUD },
  'customer.terms': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'customer.documents': { execution: 'server', plans: CLOUD },
  'customer.portal_link': { execution: 'server', plans: CLOUD },

  // ─── Accounting ─────────────────────────────────────────────────────────
  'accounting.chart': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'accounting.journal': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'accounting.trial_balance': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'accounting.reports': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'accounting.profit_report': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'accounting.general_ledger': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'accounting.evidence': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'accounting.unvalued_stock': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'accounting.financing': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'accounting.period_close': { execution: 'local', plans: ALL },
  'accounting.period_lock': { execution: 'server', plans: CLOUD },

  // ─── Till (POS) ─────────────────────────────────────────────────────────
  'till.session': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'till.open_close': { execution: 'local', plans: ALL },
  'till.cash_movement': { execution: 'local', plans: ALL },
  'till.order': { execution: 'local', plans: ALL },
  'till.opening_capital': { execution: 'local', plans: ALL },
  'till.ledger': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'till.labels': { execution: 'local', plans: ALL },
  'till.suspend': { execution: 'local', plans: ALL },
  'till.shift_history': { execution: 'local', plans: ALL, alwaysAllowed: true },

  // ─── Manufacturing (C in v1 — the owner's 19 Oct 2026 amendment) ─────────
  'manufacturing.bom': { execution: 'server', plans: CLOUD, alwaysAllowed: true },
  'manufacturing.definition': { execution: 'server', plans: CLOUD },
  'manufacturing.produce': { execution: 'server', plans: CLOUD },
  'manufacturing.runs': { execution: 'server', plans: CLOUD, alwaysAllowed: true },
  'manufacturing.work_orders': { execution: 'server', plans: CLOUD },
  'manufacturing.report': { execution: 'server', plans: CLOUD, alwaysAllowed: true },

  // ─── Stock count ────────────────────────────────────────────────────────
  'stockcount.list': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'stockcount.create': { execution: 'local', plans: ALL },
  'stockcount.record_line': { execution: 'local', plans: ALL },
  'stockcount.complete': { execution: 'local', plans: ALL },
  'stockcount.cancel': { execution: 'local', plans: ALL },

  // ─── Team and payroll ───────────────────────────────────────────────────
  'employee.list': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'employee.upsert': { execution: 'local', plans: ALL },
  'hr.attendance': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'hr.shifts': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'hr.leaves': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'hr.payroll': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'governance.permission_matrix': { execution: 'server', plans: CLOUD },
  // Re-posting a paid salary to the ledger: the device books it when it settles it.
  'hr.payroll_rebook': { execution: 'server', plans: CLOUD },
  'hr.attendance_devices': { execution: 'server', plans: CLOUD },
  'hr.attendance_links': { execution: 'server', plans: CLOUD },
  'team.members': { execution: 'server', plans: CLOUD },

  // ─── Settings, onboarding, sync, data ───────────────────────────────────
  'settings.books_currency': { execution: 'local', plans: ALL },
  'settings.time_zone': { execution: 'local', plans: ALL },
  'settings.workspace_profile': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'settings.operational_profile_edit': { execution: 'local', plans: ALL },
  // V53 D4: the server's authoritative copy of the workspace profile. READING it is always allowed;
  // CHANGING it is a separate feature, because a feature that is «always allowed» must not also write.
  'settings.business_profile': { execution: 'server', plans: ALL, alwaysAllowed: true },
  'settings.business_profile_edit': { execution: 'server', plans: ALL },
  'settings.business_stamp': { execution: 'local', plans: ALL },
  'settings.hardware': { execution: 'local', plans: ALL },
  'settings.currencies': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'data.backup': {
    execution: 'hybrid',
    plans: ALL,
    local: 'the backup the device writes',
    server: 'the cloud snapshot',
    alwaysAllowed: true,
  },
  // A RESTORE WRITES. The same rule that splits settings.business_profile from
  // settings.business_profile_edit applies here: reading your backup never
  // stops, but filling a workspace from one is a separate, entitled operation.
  // Keeping both under one always-allowed feature would let an expired workspace
  // replace its books through a route that was only meant to be a read.
  'data.restore': { execution: 'local', plans: ALL },
  'sync.queue': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'sync.push_pull': { execution: 'server', plans: CLOUD },
  'sync.overview': { execution: 'server', plans: CLOUD },
  'sync.conflicts': { execution: 'server', plans: CLOUD },
  'data.migration': {
    execution: 'hybrid',
    plans: ALL,
    local: 'the import the device performs',
    server: 'the import the server performs',
  },
  'activity.feed': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'audit.trail': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'approvals.workflows': { execution: 'server', plans: CLOUD },
  'analysis.reports': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'analysis.benchmark': { execution: 'server', plans: CLOUD },

  // ─── The pages that are C by nature ─────────────────────────────────────
  'ai.assistant': { execution: 'server', plans: CLOUD },
  'ai.cashflow_forecast': { execution: 'server', plans: CLOUD },
  'ocr.receipt': { execution: 'server', plans: CLOUD },
  'bank.import': { execution: 'server', plans: CLOUD },
  'developer.keys': { execution: 'server', plans: CLOUD },
  'marketplace.apps': { execution: 'server', plans: CLOUD },
  'storefront.public': { execution: 'server', plans: CLOUD },
  'billing.portal': { execution: 'server', plans: CLOUD },

  // ─── Added by the endpoint matrix (offline-endpoint-matrix.ts) ──────────
  // Every endpoint the client calls belongs to a feature. These are the
  // features that had no row; the cloud-only ones are listed for what they are.
  'branch.manage': { execution: 'local', plans: ALL },
  'auth.cloud_session': { execution: 'server', plans: CLOUD },
  'blog.public': { execution: 'server', plans: CLOUD },
  'automation.rules': { execution: 'server', plans: CLOUD },
  'asset.fixed': { execution: 'server', plans: CLOUD },
  'budget.manage': { execution: 'local', plans: ALL },
  'custom.fields': { execution: 'server', plans: CLOUD },
  'custom.reports': { execution: 'server', plans: CLOUD },
  'expiry.batches': { execution: 'server', plans: CLOUD },
  'notes.entity': { execution: 'server', plans: CLOUD },
  'pricing.price_lists': { execution: 'local', plans: ALL },
  'pricing.promotions': { execution: 'local', plans: ALL },
  'project.manage': { execution: 'server', plans: CLOUD },
  'purchase.orders': { execution: 'local', plans: ALL },
  'referral.program': { execution: 'server', plans: CLOUD },
  'saved.views': { execution: 'server', plans: CLOUD },
  'timesheet.manage': { execution: 'server', plans: CLOUD },
  'activity.entity_timeline': { execution: 'server', plans: CLOUD, alwaysAllowed: true },
  'settings.currency_catalogue': { execution: 'server', plans: CLOUD },
  'settings.custom_units': { execution: 'server', plans: CLOUD },
  'stock.auto_shelf': { execution: 'server', plans: CLOUD },
  'unit.conversion': { execution: 'server', plans: CLOUD },
  'accounting.tax_return': { execution: 'server', plans: CLOUD, alwaysAllowed: true },
  'accounting.legacy_transactions': { execution: 'server', plans: CLOUD },
  'inventory.insights': { execution: 'local', plans: ALL, alwaysAllowed: true },
  'product.variants': { execution: 'local', plans: ALL },
  'trade.metal_rates': { execution: 'local', plans: ALL },
  'product.fitments': { execution: 'local', plans: ALL },
  'trade.vehicles': { execution: 'local', plans: ALL },
  'trade.warranties': { execution: 'local', plans: ALL },
  // The device RECORDS the return document with the same reference function the server is measured
  // against (golden vectors) and queues it; stock, cost and ledger move when the server applies it.
  'invoice.returns': { execution: 'local', plans: ALL },
  // Paying the customer back needs the cap read under a lock the device cannot hold: online only.
  'invoice.return_refund': { execution: 'server', plans: ALL },
  'order.deposits': { execution: 'local', plans: ALL },
  // advances-02: pre-sale / pre-purchase — the supplier side's functions live
  // only on the server, so the whole feature is online.
  'order.advances': { execution: 'server', plans: ALL },
  // Owner request (8 Nov 2026): the guide steps a person has seen live on the
  // server. Offline, the device copy answers alone.
  'ui.guide_progress': { execution: 'server', plans: ALL },
  // 9 Nov 2026: the KPIs a person adds to their dashboard live on the server.
  'ui.dashboard_kpis': { execution: 'server', plans: ALL },
  // 9 Nov 2026 (user-state-01): a person's saved invoice drafts and theme live
  // on the server; offline the device copy answers alone.
  'ui.personal_state': { execution: 'server', plans: ALL },
  // 10 Nov 2026: «ثبت ضایعات» — a stock movement out with its reason.
  'inventory.waste': { execution: 'server', plans: ALL },
  // 10 Nov 2026 — the QA document's business packs. Each is a part of the one
  // core a kind of business uses; all live on the server (their migrations
  // are server tables), so offline they say «needs the online edition».
  'inventory.variant_stock': { execution: 'server', plans: ALL },
  'inventory.transfer_requests': { execution: 'server', plans: ALL },
  'inventory.serial_holds': { execution: 'server', plans: ALL },
  // The device's unit serials (v21, V55 P2): received, listed, and claimed on a
  // recorded sale — local rows, local routes (packages/local-engine/src/routes/serials.ts).
  'inventory.serial_items': { execution: 'local', plans: ALL },
  // V55 final completion: the device's expiry batches (v22) — the same shared
  // FEFO rule the server keeps, executed on the device.
  'inventory.batch_items': { execution: 'local', plans: ALL },
  // V58: Postgres functions on the server; no device engine yet.
  'inventory.reservations': { execution: 'server', plans: ALL },
  'stock.bin_move': { execution: 'server', plans: ALL },
  'hr.leave_policy': { execution: 'server', plans: ALL },
  'hr.payslip': { execution: 'server', plans: ALL, alwaysAllowed: true },
  'operations.repairs': { execution: 'server', plans: ALL },
  'operations.salon_setup': { execution: 'server', plans: ALL },
  'operations.resource_bookings': { execution: 'local', plans: ALL },
  'hr.commission': { execution: 'server', plans: ALL },
  'finance.currency_exchange': { execution: 'server', plans: ALL },
  'trade.appointments': { execution: 'server', plans: CLOUD },
  // A booking made, held or moved on the device (5 Dec 2026): the local engine's
  // routes/appointments.ts, queued to the same server routes.
  'trade.appointments_device': { execution: 'local', plans: CLOUD },
  'operations.service_delivery': { execution: 'local', plans: ALL },
  // Suspending ONE package GRANT is a manager's decision recorded on the server (append-only events): online only.
  'operations.pkg_suspension': { execution: 'server', plans: ALL },
  'trade.agriculture': { execution: 'server', plans: CLOUD },
  'trade.freight': { execution: 'server', plans: CLOUD },
  'trade.courier': { execution: 'server', plans: CLOUD },
  'trade.delivery_notes': { execution: 'server', plans: CLOUD },
  // WP-19: the device closes parcels at the door with no signal, so courier
  // delivery and the fleet register have their OWN local features (the server
  // features above stay `online_required` for the route family they own).
  'logistics.parcel': { execution: 'local', plans: ALL },
  'logistics.dispatch': { execution: 'local', plans: ALL },
  // V60 Slice 6 — split-feature fixes + wired sales orders + package grants (no offline engine yet).
  'sales.orders': { execution: 'server', plans: ALL },
  'operations.package_grants': { execution: 'server', plans: ALL },
  'accounting.variant_report': { execution: 'server', plans: ALL, alwaysAllowed: true },
  'invoice.exchange': { execution: 'server', plans: ALL },
  'trade.gold_ledger': { execution: 'server', plans: ALL },
  'inventory.serial_returns': { execution: 'server', plans: ALL },
  'commerce.contracts': { execution: 'server', plans: ALL },
  'purchase.three_way_match': { execution: 'server', plans: ALL },
  'operations.quality': { execution: 'server', plans: ALL },
  'payments.cheques': { execution: 'server', plans: ALL },
  'payments.gateway_settlement': { execution: 'server', plans: ALL },
  'hr.expense_claims': { execution: 'server', plans: ALL },
  // V61 audit (12 Nov 2026): the screens for routes that had no client.
  'purchase.rfq': { execution: 'server', plans: ALL },
  'hr.org_chart': { execution: 'server', plans: ALL },
  'inventory.consignment': { execution: 'server', plans: ALL },
  'product.bundles': { execution: 'server', plans: ALL },
  'crm.rfm': { execution: 'server', plans: ALL, alwaysAllowed: true },
  'data.snapshots': { execution: 'server', plans: ALL },
  // Owner decision (12 Nov 2026): sales per seller, a read.
  'sales.by_seller': { execution: 'server', plans: ALL, alwaysAllowed: true },
  'pos.gift_cards': { execution: 'server', plans: ALL },
  'pos.store_credit': { execution: 'server', plans: ALL },
  'crm.loyalty': { execution: 'server', plans: ALL },
} as const satisfies Record<string, FeatureDefinition>

/** The key of a feature in the registry. */
export type FeatureKey = keyof typeof FEATURE_REGISTRY

/** Every feature key, in the registry's order. */
export const FEATURE_KEYS = Object.keys(FEATURE_REGISTRY) as FeatureKey[]

/**
 * Is this string a feature key?
 *
 * The guard that keeps a typo from silently unlocking everything.
 */
export function isFeatureKey(value: unknown): value is FeatureKey {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(FEATURE_REGISTRY, value)
}

/** The row of a feature. */
export function featureDefinition(feature: FeatureKey): FeatureDefinition {
  return FEATURE_REGISTRY[feature]
}

/**
 * The cheapest plan that includes the feature, or null when no plan does.
 *
 * The rows are listed cheapest-first, so this is the first match.
 */
export function cheapestPlanFor(feature: FeatureKey): FeaturePlan | null {
  return FEATURE_REGISTRY[feature].plans[0] ?? null
}

/**
 * The cheapest plan of the given edition that includes the feature.
 *
 * A feature that belongs to the other edition only (an offline-only feature
 * while the workspace is in the cloud) is `null` here — and that is what
 * separates `REQUIRES_UPGRADE` from `NOT_ENTITLED`.
 */
export function cheapestPlanForEdition(
  feature: FeatureKey,
  edition: PlanEdition,
): FeaturePlan | null {
  return FEATURE_REGISTRY[feature].plans.find((plan) => planEdition(plan) === edition) ?? null
}
