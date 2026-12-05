// ============================================
// Concurrency Safety Layer — the map (#142, 26 Sep 2026)
//
// For every route that moves money or stock: what stops two copies of the same
// request (double-click, client retry, two devices, two API instances) from
// doing the work twice or interleaving. Each claim carries EVIDENCE — a file
// and a piece of text that must be in it — and
// `__tests__/concurrency-safety-map.test.ts` fails if the evidence is gone or a
// new mutating route in a covered file is not listed. A mechanism nobody can
// point to in the code is not a mechanism (CLAUDE.md §7.1).
//
// Mechanisms:
//   idempotency-key     caller-made key, stored under a UNIQUE/PK; a repeat returns the first result
//   db-function         one Postgres function via `.rpc()` — one transaction, row locks inside
//   conditional-update  `UPDATE … WHERE status = <what was read>`: only one caller matches a row
//   unique-constraint   a UNIQUE index refuses the second write (e.g. one ledger entry per source)
//   lease               a time-limited claim on an entity (sync drafts, scheduled jobs)
//   state-idempotent    repeating the request leaves the same state (set status = X)
//   last-write-wins     settings / master data: no money or stock moves; the later edit stands
//   check-then-write    read-then-insert: sequential repeats are refused, a truly simultaneous pair is not
//
// `gap` is a known hazard written down instead of hidden (§13). It is not a
// failure of the guard; removing it without a fix is.
//
// worker_threads: NO route uses them. CPU-heavy work (PDF, backup .xlsx/.md)
// runs inline on the request; the per-instance in-flight counter and
// `/ready` are what shed load. Listed so nobody assumes otherwise.
//
// Background work (not routes): scheduled jobs claim `(task, slot)` via
// `claim_scheduled_run`; job/event/email queues claim with
// `FOR UPDATE SKIP LOCKED` (`claim_background_jobs`, `claim_event_log`,
// `claim_email_outbox`) — see services/distributed-work.ts, email-outbox.ts.
// ============================================

export type Mechanism =
  | 'idempotency-key'
  | 'db-function'
  | 'conditional-update'
  | 'unique-constraint'
  | 'lease'
  | 'state-idempotent'
  | 'last-write-wins'
  | 'check-then-write'

export interface Evidence {
  /** Relative to the repository root. */
  file: string
  /** Text that must appear in that file. */
  text: string
}

export interface RouteSafety {
  /** The route file (backend/src/routes/…) the handler is declared in. */
  routeFile: string
  /** `METHOD path` exactly as declared in that file (prefix not included). */
  route: string
  mechanisms: readonly Mechanism[]
  evidence: readonly Evidence[]
  gap?: string
}

const SVC = 'backend/src/services'
const RT = 'backend/src/routes'
const SQL = 'docs/SETUP-COMPLETE.sql'

export const CONCURRENCY_SAFETY_MAP: readonly RouteSafety[] = [
  // ─── Rolls / cutting (WP-04) ─────────────────────────────────────────────
  {
    routeFile: 'roll-cutting.routes.ts',
    route: 'POST /api/rolls',
    mechanisms: ['idempotency-key'],
    evidence: [
      { file: `${SVC}/inventory/roll-cutting.service.ts`, text: "rpc('roll_create'" },
      {
        file: 'docs/roll-cutting-01-migration.sql',
        text: 'CREATE UNIQUE INDEX IF NOT EXISTS idx_rolls_request',
      },
    ],
  },
  {
    routeFile: 'roll-cutting.routes.ts',
    route: 'POST /api/rolls/:id/consume',
    mechanisms: ['db-function', 'idempotency-key'],
    evidence: [
      { file: `${SVC}/inventory/roll-cutting.service.ts`, text: "rpc('roll_apply_movement'" },
      {
        file: 'docs/roll-cutting-01-migration.sql',
        text: 'CREATE OR REPLACE FUNCTION public.roll_apply_movement(',
      },
      {
        file: 'docs/roll-cutting-01-migration.sql',
        text: 'CREATE UNIQUE INDEX IF NOT EXISTS idx_roll_movements_request',
      },
    ],
  },
  {
    routeFile: 'roll-cutting.routes.ts',
    route: 'POST /api/rolls/:id/cut',
    mechanisms: ['db-function', 'idempotency-key'],
    evidence: [
      { file: `${SVC}/inventory/roll-cutting.service.ts`, text: "rpc('roll_apply_movement'" },
      {
        file: 'docs/roll-cutting-01-migration.sql',
        text: 'CREATE OR REPLACE FUNCTION public.roll_apply_movement(',
      },
    ],
  },
  {
    routeFile: 'roll-cutting.routes.ts',
    route: 'POST /api/rolls/:id/return',
    mechanisms: ['db-function', 'idempotency-key'],
    evidence: [
      { file: `${SVC}/inventory/roll-cutting.service.ts`, text: "rpc('roll_apply_movement'" },
      {
        file: 'docs/roll-cutting-01-migration.sql',
        text: 'CREATE OR REPLACE FUNCTION public.roll_apply_movement(',
      },
    ],
  },
  // ─── Invoices ────────────────────────────────────────────────────────────
  {
    routeFile: 'invoice.routes.ts',
    route: 'POST /api/invoices',
    mechanisms: ['idempotency-key', 'db-function'],
    evidence: [
      { file: `${RT}/invoice.routes.ts`, text: 'readClientRequestId' },
      { file: `${SVC}/invoice.service.ts`, text: "invoiceError.code === '23505'" },
      // Header, lines, details and stock in one transaction.
      { file: `${SVC}/invoice.service.ts`, text: "supabase.rpc('invoice_write_document'" },
      {
        file: 'docs/invoice-write-document-migration.sql',
        text: 'CREATE OR REPLACE FUNCTION public.invoice_write_document(',
      },
    ],
  },
  {
    routeFile: 'invoice.routes.ts',
    route: 'POST /api/invoices/post-unposted',
    mechanisms: ['unique-constraint'],
    evidence: [{ file: SQL, text: 'journal_entries_source_key' }],
  },
  {
    routeFile: 'invoice.routes.ts',
    route: 'POST /api/invoices/:id/post-to-ledger',
    mechanisms: ['unique-constraint'],
    evidence: [{ file: SQL, text: 'journal_entries_source_key' }],
  },
  {
    // The cost a sale is given late: one ledger entry per sale, keyed by a
    // UUID derived from the invoice, and one consumption per invoice line.
    routeFile: 'invoice.routes.ts',
    route: 'POST /api/invoices/:id/cost',
    mechanisms: ['unique-constraint'],
    evidence: [{ file: SQL, text: 'journal_entries_source_key' }],
  },
  {
    routeFile: 'invoice.routes.ts',
    route: 'PATCH /api/invoices/:id',
    mechanisms: ['conditional-update', 'db-function'],
    evidence: [
      { file: `${SVC}/invoice.service.ts`, text: 'INVOICE_VERSION_REQUIRED' },
      {
        file: `${SVC}/invoice.service.ts`,
        text: "throw new ConflictError('INVOICE_VERSION_CONFLICT')",
      },
      {
        file: 'docs/invoice-write-document-migration.sql',
        text: "RAISE EXCEPTION 'INVOICE_VERSION_CONFLICT' USING ERRCODE = '40001'",
      },
    ],
  },
  {
    routeFile: 'invoice.routes.ts',
    route: 'DELETE /api/invoices/:id',
    mechanisms: ['state-idempotent'],
    evidence: [
      {
        file: `${SVC}/invoice.service.ts`,
        text: "await supabase.from('invoice_items').delete().eq('invoice_id', id)",
      },
    ],
    gap: 'Items and header are two deletes, not one transaction.',
  },

  // ─── Payments (prefix /api/payments) and the transactions list ──────────
  {
    routeFile: 'payments.routes.ts',
    route: 'POST /',
    mechanisms: ['idempotency-key', 'db-function'],
    evidence: [
      { file: `${RT}/payments.routes.ts`, text: 'readClientRequestId' },
      { file: `${SVC}/payments/payments.repository.ts`, text: 'payments_record_keyed' },
    ],
  },
  {
    routeFile: 'payments.routes.ts',
    route: 'POST /:id/cancel',
    mechanisms: ['db-function'],
    evidence: [
      { file: `${SVC}/payments/payments.repository.ts`, text: "supabase.rpc('payments_cancel'" },
    ],
  },
  {
    routeFile: 'transaction.routes.ts',
    route: 'POST /api/transactions',
    mechanisms: ['idempotency-key'],
    evidence: [{ file: `${RT}/transaction.routes.ts`, text: 'readClientRequestId' }],
  },
  {
    routeFile: 'transaction.routes.ts',
    route: 'DELETE /api/transactions/:id',
    mechanisms: ['db-function'],
    evidence: [
      { file: `${RT}/transaction.routes.ts`, text: 'paymentsService.cancelPayment(' },
      { file: `${SVC}/payments/payments.repository.ts`, text: "supabase.rpc('payments_cancel'" },
    ],
  },

  // ─── Till / POS (prefix /api/pos) ────────────────────────────────────────
  {
    routeFile: 'pos.routes.ts',
    route: 'POST /sessions',
    mechanisms: ['unique-constraint'],
    evidence: [{ file: SQL, text: 'pos_sessions_one_open' }],
  },
  {
    routeFile: 'pos.routes.ts',
    route: 'POST /sessions/:id/orders',
    mechanisms: ['idempotency-key', 'db-function'],
    evidence: [
      { file: `${SVC}/pos/pos.service.ts`, text: "supabase.rpc('pos_record_order'" },
      { file: SQL, text: 'pos_orders_ref_key' },
    ],
  },
  {
    routeFile: 'pos.routes.ts',
    route: 'POST /orders/:id/void',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${SVC}/pos/pos.service.ts`, text: ".update({ status: 'voided' })" },
      // Only a completed order moves, so two voids at once are still one.
      { file: `${SVC}/pos/pos.service.ts`, text: ".eq('status', 'completed')" },
    ],
  },
  {
    routeFile: 'pos.routes.ts',
    route: 'POST /sessions/:id/cash',
    mechanisms: ['idempotency-key'],
    evidence: [
      { file: `${RT}/pos.routes.ts`, text: 'movementId: z.string().uuid().optional()' },
      { file: `${SVC}/pos/pos.service.ts`, text: "error?.code === '23505' && input.movementId" },
      // Made once per form fill and kept until the server has recorded the
      // movement — a new id per click made a retry a second movement.
      {
        file: 'packages/ui/src/components/ui/till/till-view.tsx',
        text: 'setMovementRequestId((current) => current || crypto.randomUUID())',
      },
      {
        file: 'packages/ui/src/components/ui/till/till-view.tsx',
        text: 'movementId: movementRequestId,',
      },
    ],
  },
  {
    routeFile: 'pos.routes.ts',
    route: 'POST /sessions/:id/bank-transfer',
    mechanisms: ['idempotency-key'],
    evidence: [
      { file: `${SVC}/pos/pos.service.ts`, text: "{ onConflict: 'id', ignoreDuplicates: true }" },
    ],
  },
  {
    routeFile: 'pos.routes.ts',
    route: 'POST /opening-capital',
    mechanisms: ['idempotency-key'],
    evidence: [{ file: `${SVC}/pos/pos.service.ts`, text: "sourceType: 'opening_capital'," }],
  },
  {
    routeFile: 'pos.routes.ts',
    route: 'POST /sessions/:id/close',
    mechanisms: ['conditional-update'],
    evidence: [
      {
        file: `${SVC}/pos/pos.service.ts`,
        text: ".in('status', ['open', 'closing', 'suspended'])",
      },
    ],
  },
  {
    routeFile: 'pos.routes.ts',
    route: 'POST /sessions/:id/suspend',
    mechanisms: ['conditional-update'],
    evidence: [{ file: `${SVC}/pos/pos.service.ts`, text: ".eq('status', session.status)" }],
  },
  {
    routeFile: 'pos.routes.ts',
    route: 'POST /sessions/:id/resume',
    mechanisms: ['conditional-update'],
    evidence: [{ file: `${SVC}/pos/pos.service.ts`, text: ".eq('status', session.status)" }],
  },
  {
    // The till's NAME: one text column on one row, no money and no derived
    // figure. Two people renaming at once leave the later name — which is the
    // right answer for a label.
    routeFile: 'pos.routes.ts',
    route: 'PATCH /sessions/:id/label',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/pos/pos.service.ts`, text: '.update({ label })' }],
  },
  {
    // Removing a till that was never used. The status rides in the WHERE, so
    // one closed in the meantime is left alone; an order arriving in the same
    // gap is stopped by the foreign key from `pos_orders`.
    routeFile: 'pos.routes.ts',
    route: 'DELETE /sessions/:id',
    mechanisms: ['conditional-update'],
    evidence: [{ file: `${SVC}/pos/pos.service.ts`, text: ".in('status', ['open', 'suspended'])" }],
  },

  // ─── Offline sync ────────────────────────────────────────────────────────
  {
    routeFile: 'sync.routes.ts',
    route: 'POST /api/sync/push',
    mechanisms: ['idempotency-key'],
    evidence: [
      {
        file: `${SVC}/sync.service.ts`,
        text: 'Idempotency by mutation_id, enforced by a PRIMARY KEY',
      },
    ],
  },
  {
    routeFile: 'sync.routes.ts',
    route: 'POST /api/sync/lease',
    mechanisms: ['lease'],
    evidence: [{ file: `${SVC}/sync.service.ts`, text: 'leaseHeldByOther' }],
  },
  {
    routeFile: 'sync.routes.ts',
    route: 'DELETE /api/sync/lease',
    mechanisms: ['lease'],
    evidence: [{ file: `${RT}/sync.routes.ts`, text: 'syncService.releaseLease(' }],
  },

  // ─── Billing ─────────────────────────────────────────────────────────────
  {
    routeFile: 'billing.routes.ts',
    route: 'POST /api/billing/upgrade',
    mechanisms: ['db-function'],
    evidence: [
      {
        file: `${SVC}/subscription-upgrade.service.ts`,
        text: "rpc('create_subscription_upgrade_request'",
      },
    ],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'POST /api/billing/upgrade-requests/:id/cancel',
    mechanisms: ['db-function'],
    evidence: [
      {
        file: `${SVC}/subscription-upgrade.service.ts`,
        text: "rpc('cancel_subscription_upgrade_request'",
      },
    ],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'POST /api/admin/upgrade-requests/:id/approve',
    mechanisms: ['db-function'],
    evidence: [
      {
        file: `${SVC}/subscription-upgrade.service.ts`,
        text: "rpc('approve_subscription_upgrade'",
      },
    ],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'POST /api/admin/upgrade-requests/:id/reject',
    mechanisms: ['db-function'],
    evidence: [
      { file: `${SVC}/subscription-upgrade.service.ts`, text: "rpc('reject_subscription_upgrade'" },
    ],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'POST /api/billing/cancel',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/billing.routes.ts`, text: 'billingService.cancel(' }],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'PUT /api/admin/plan-limits/:plan',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/plan-limits.service.ts`, text: 'savePlanSettings' }],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'PUT /api/admin/workspace-limits/:workspaceId',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/plan-limits.service.ts`, text: 'saveWorkspaceOverride' }],
  },
  {
    routeFile: 'admin-security.routes.ts',
    route: 'POST /api/admin/accounts',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin/admin-security.service.ts`, text: 'upsertAdminAccount' }],
  },
  {
    routeFile: 'admin-security.routes.ts',
    route: 'POST /api/admin/sessions/:userId/revoke',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin/admin-security.service.ts`, text: 'revokeAdminSession' }],
  },
  {
    routeFile: 'admin-security.routes.ts',
    route: 'POST /api/admin/security/step-up',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin/admin-security.service.ts`, text: 'logSecurityEvent' }],
  },
  {
    routeFile: 'admin-security.routes.ts',
    route: 'POST /api/admin/security/ip-allowlist',
    mechanisms: ['unique-constraint'],
    evidence: [
      { file: `${SVC}/admin/admin-ip-allowlist.service.ts`, text: 'addEntry' },
      { file: `${SVC}/admin/admin-ip-allowlist.service.ts`, text: 'insert' },
    ],
  },
  {
    routeFile: 'admin-security.routes.ts',
    route: 'DELETE /api/admin/security/ip-allowlist/:id',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${SVC}/admin/admin-ip-allowlist.service.ts`, text: 'removeEntry' }],
  },
  // ─── AI administration (V63 · A) ─────────────────────────────────────
  {
    routeFile: 'admin-ai.routes.ts',
    route: 'PUT /api/admin/ai/fallbacks',
    mechanisms: ['db-function'],
    evidence: [{ file: `${SVC}/admin/admin-ai.service.ts`, text: 'ai_fallbacks_replace' }],
  },
  {
    routeFile: 'admin-ai.routes.ts',
    route: 'PUT /api/admin/ai/prices',
    mechanisms: ['unique-constraint'],
    evidence: [{ file: `${SVC}/admin/admin-ai.service.ts`, text: "onConflict: 'provider,model'" }],
  },
  {
    routeFile: 'admin-ai.routes.ts',
    route: 'DELETE /api/admin/ai/prices/:id',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${SVC}/admin/admin-ai.service.ts`, text: 'deletePrice' }],
  },
  {
    routeFile: 'admin-ai.routes.ts',
    route: 'PUT /api/admin/ai/budgets',
    mechanisms: ['db-function'],
    evidence: [{ file: `${SVC}/admin/admin-ai.service.ts`, text: 'ai_budget_save' }],
  },
  {
    routeFile: 'admin-ai.routes.ts',
    route: 'PUT /api/admin/ai/budgets/workspace/:workspaceId',
    mechanisms: ['db-function'],
    evidence: [{ file: `${SVC}/admin/admin-ai.service.ts`, text: 'ai_budget_save' }],
  },
  {
    routeFile: 'admin-ai.routes.ts',
    route: 'DELETE /api/admin/ai/budgets/:id',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${SVC}/admin/admin-ai.service.ts`, text: 'deleteBudget' }],
  },
  {
    routeFile: 'admin-customers.routes.ts',
    route: 'POST /api/admin/users/:id/action',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin/admin-customers.service.ts`, text: 'manageUser' }],
  },
  {
    routeFile: 'admin-customers.routes.ts',
    route: 'POST /api/admin/workspaces/:id/support-sessions',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin/admin-customers.service.ts`, text: 'createSupportSession' }],
  },
  {
    routeFile: 'admin-customers.routes.ts',
    route: 'POST /api/admin/workspaces/:id/notes',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin/admin-customers.service.ts`, text: 'addNote' }],
  },
  {
    routeFile: 'admin-customers.routes.ts',
    route: 'POST /api/admin/data-requests',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin/admin-customers.service.ts`, text: 'createDataRequest' }],
  },
  {
    routeFile: 'admin-customers.routes.ts',
    route: 'DELETE /api/admin/workspaces/:id',
    mechanisms: ['db-function'],
    evidence: [
      { file: `${SVC}/admin/admin-customers.service.ts`, text: "rpc('purge_workspace'" },
      { file: 'docs/workspace-purge-migration.sql', text: 'WORKSPACE_NAME_MISMATCH' },
    ],
  },
  {
    routeFile: 'admin.routes.ts',
    route: 'PATCH /api/admin/memberships/:membershipId',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin.service.ts`, text: 'updateMemberRole' }],
  },
  {
    routeFile: 'admin.routes.ts',
    route: 'DELETE /api/admin/memberships/:membershipId',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/admin/admin-billing.service.ts`, text: 'proposeActionRequest' }],
  },
  {
    routeFile: 'admin.routes.ts',
    route: 'PATCH /api/admin/subscriptions/:id/plan',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin.service.ts`, text: 'updateSubscriptionPlan' }],
  },
  {
    routeFile: 'admin.routes.ts',
    route: 'PATCH /api/admin/subscriptions/:id/status',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin.service.ts`, text: 'updateSubscriptionStatus' }],
  },
  {
    routeFile: 'admin.routes.ts',
    route: 'POST /api/admin/subscriptions/:id/renew',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin.service.ts`, text: 'renewSubscription' }],
  },
  {
    routeFile: 'admin.routes.ts',
    route: 'PUT /api/admin/workspaces/:id/subscription',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin.service.ts`, text: 'ensureWorkspaceSubscription' }],
  },
  // ─── Public Experience ───────────────────────────────────────────────────
  {
    routeFile: 'public-experience.routes.ts',
    route: 'POST /api/public/booking-page/:slug/hold',
    mechanisms: ['db-function', 'idempotency-key'],
    evidence: [{ file: `${SVC}/crm/appointment.service.ts`, text: "rpc('create_public_booking'" }],
  },
  {
    routeFile: 'public-experience.routes.ts',
    route: 'POST /api/public/booking-page/:slug/book',
    mechanisms: ['db-function', 'idempotency-key'],
    evidence: [{ file: `${SVC}/crm/appointment.service.ts`, text: "rpc('create_public_booking'" }],
  },
  {
    routeFile: 'public-experience.routes.ts',
    route: 'POST /api/public/booking/:token/cancel',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/crm/appointment.service.ts`, text: 'cancelPublicBookingByToken' }],
  },
  {
    routeFile: 'public-experience.routes.ts',
    route: 'POST /api/showcases',
    mechanisms: ['last-write-wins'],
    evidence: [
      { file: `${SVC}/public-experience/public-experience.service.ts`, text: 'createShowcase' },
    ],
  },
  {
    routeFile: 'public-experience.routes.ts',
    route: 'PATCH /api/showcases/:id',
    mechanisms: ['last-write-wins'],
    evidence: [
      { file: `${SVC}/public-experience/public-experience.service.ts`, text: 'updateShowcase' },
    ],
  },
  {
    routeFile: 'public-experience.routes.ts',
    route: 'PUT /api/showcases/:id/items',
    mechanisms: ['last-write-wins'],
    evidence: [
      {
        file: `${SVC}/public-experience/public-experience.service.ts`,
        text: 'upsertShowcaseItems',
      },
    ],
  },
  {
    routeFile: 'public-experience.routes.ts',
    route: 'POST /api/booking-pages',
    mechanisms: ['last-write-wins'],
    evidence: [
      { file: `${SVC}/public-experience/public-experience.service.ts`, text: 'createBookingPage' },
    ],
  },
  {
    routeFile: 'public-experience.routes.ts',
    route: 'PATCH /api/booking-pages/:id',
    mechanisms: ['last-write-wins'],
    evidence: [
      { file: `${SVC}/public-experience/public-experience.service.ts`, text: 'updateBookingPage' },
    ],
  },
  {
    routeFile: 'public-experience.routes.ts',
    route: 'PUT /api/booking-pages/:id/services',
    mechanisms: ['last-write-wins'],
    evidence: [
      {
        file: `${SVC}/public-experience/public-experience.service.ts`,
        text: 'upsertBookingPageServices',
      },
    ],
  },
  {
    routeFile: 'public-experience.routes.ts',
    route: 'PUT /api/availability/rules',
    mechanisms: ['last-write-wins'],
    evidence: [
      {
        file: `${SVC}/public-experience/public-experience.service.ts`,
        text: 'replaceAvailabilityRules',
      },
    ],
  },
  {
    routeFile: 'public-experience.routes.ts',
    route: 'POST /api/availability/exceptions',
    mechanisms: ['last-write-wins'],
    evidence: [
      {
        file: `${SVC}/public-experience/public-experience.service.ts`,
        text: 'createAvailabilityException',
      },
    ],
  },
  {
    routeFile: 'public-experience.routes.ts',
    route: 'DELETE /api/availability/exceptions/:id',
    mechanisms: ['last-write-wins'],
    evidence: [
      {
        file: `${SVC}/public-experience/public-experience.service.ts`,
        text: 'deleteAvailabilityException',
      },
    ],
  },
  {
    routeFile: 'public-experience.routes.ts',
    route: 'POST /api/public-links',
    mechanisms: ['last-write-wins'],
    evidence: [
      { file: `${SVC}/public-experience/public-experience.service.ts`, text: 'createPublicLink' },
    ],
  },
  {
    routeFile: 'public-experience.routes.ts',
    route: 'POST /api/public-links/:id/revoke',
    mechanisms: ['last-write-wins'],
    evidence: [
      { file: `${SVC}/public-experience/public-experience.service.ts`, text: 'revokePublicLink' },
    ],
  },
  {
    routeFile: 'public-experience.routes.ts',
    route: 'POST /api/public-links/:id/send',
    mechanisms: ['last-write-wins'],
    evidence: [
      { file: `${SVC}/public-experience/public-experience.service.ts`, text: 'sendPublicLink' },
    ],
  },
  // Pre-existing gap found by the map guard at HEAD: the hard delete was
  // declared without an entry. A repeat cannot remove a second time — the row
  // is already gone and the second call writes no audit row — so the state is
  // the same; only the 404 response differs.
  {
    routeFile: 'public-experience.routes.ts',
    route: 'DELETE /api/public-links/:id',
    mechanisms: ['state-idempotent'],
    evidence: [
      {
        file: `${SVC}/public-experience/public-experience.service.ts`,
        text: ".delete()\n      .eq('id', linkId)\n      .eq('workspace_id', workspaceId)",
      },
    ],
  },
  {
    routeFile: 'public-experience.routes.ts',
    route: 'POST /api/bookings/:id/approve',
    mechanisms: ['db-function'],
    evidence: [{ file: `${SVC}/crm/appointment.service.ts`, text: "rpc('decide_public_booking'" }],
  },
  {
    routeFile: 'public-experience.routes.ts',
    route: 'POST /api/bookings/:id/decline',
    mechanisms: ['db-function'],
    evidence: [{ file: `${SVC}/crm/appointment.service.ts`, text: "rpc('decide_public_booking'" }],
  },
  {
    routeFile: 'admin-billing.routes.ts',
    route: 'POST /api/admin/billing/prices',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin/admin-billing.service.ts`, text: 'setPlanPrice' }],
  },
  {
    routeFile: 'admin-billing.routes.ts',
    route: 'POST /api/admin/workspaces/:id/billing-ledger',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/admin/admin-billing.service.ts`, text: 'recordLedgerEntry' }],
  },
  {
    routeFile: 'admin-billing.routes.ts',
    route: 'POST /api/admin/billing/action-requests',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin/admin-billing.service.ts`, text: 'proposeActionRequest' }],
  },
  {
    routeFile: 'admin-billing.routes.ts',
    route: 'POST /api/admin/billing/action-requests/:id/decide',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/admin/admin-billing.service.ts`, text: 'decideActionRequest' }],
  },
  {
    // Each issue is a NEW licence with its own id: a repeated click makes a
    // second licence (revocable), never overwrites the first.
    routeFile: 'admin-offline.routes.ts',
    route: 'POST /api/admin/offline/licences',
    mechanisms: ['unique-constraint'],
    evidence: [
      { file: `${SVC}/offline-license.service.ts`, text: 'issueDeviceLicense' },
      { file: 'docs/entitlement-01-migration.sql', text: 'license_id    uuid PRIMARY KEY' },
    ],
  },
  {
    routeFile: 'admin-offline.routes.ts',
    route: 'POST /api/admin/offline/licences/:id/revoke',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/offline-license.service.ts`, text: 'revokeLicense' }],
  },
  {
    routeFile: 'admin-offline.routes.ts',
    route: 'POST /api/admin/offline/devices/:id/release',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/offline-license.service.ts`, text: 'releaseDevice' }],
  },
  {
    routeFile: 'admin-offline.routes.ts',
    route: 'POST /api/admin/offline/bans/:id/lift',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/offline-license.service.ts`, text: 'unbanLicense' }],
  },
  {
    routeFile: 'admin-offline.routes.ts',
    route: 'POST /api/admin/offline/reviews/:id/decide',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/offline-license.service.ts`, text: 'reportTier1Violation' }],
  },
  {
    routeFile: 'admin-ops.routes.ts',
    route: 'POST /api/admin/ops/flags',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin/admin-ops.service.ts`, text: 'upsertFeatureFlag' }],
  },
  {
    routeFile: 'admin-ops.routes.ts',
    route: 'POST /api/admin/ops/jobs/:id/retry',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin/admin-ops.service.ts`, text: 'retryJob' }],
  },
  {
    routeFile: 'admin-ops.routes.ts',
    route: 'POST /api/admin/ops/announcements',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin/admin-ops.service.ts`, text: 'createAnnouncement' }],
  },
  {
    routeFile: 'admin-ops.routes.ts',
    route: 'POST /api/admin/ops/export-csv',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin/admin-security.service.ts`, text: 'logSecurityEvent' }],
  },
  {
    routeFile: 'admin-ops.routes.ts',
    route: 'PATCH /api/admin/ops/support-tickets/:id/status',
    mechanisms: ['db-function'],
    evidence: [
      { file: `${SVC}/admin/admin-control-plane.service.ts`, text: 'transition_support_ticket' },
    ],
  },
  {
    routeFile: 'admin-ops.routes.ts',
    route: 'POST /api/admin/ops/support-tickets/evaluate-sla',
    mechanisms: ['db-function'],
    evidence: [
      { file: `${SVC}/workflow/support-sla.service.ts`, text: 'sweep_support_ticket_slas' },
    ],
  },
  {
    routeFile: 'admin-ops.routes.ts',
    route: 'POST /api/admin/ops/reconcile-workspace',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${SVC}/admin/admin-control-plane.service.ts`, text: 'reconcileWorkspaceCrossCore' },
    ],
  },
  {
    routeFile: 'admin-ops.routes.ts',
    route: 'POST /api/admin/ops/change-orders/:id/decide',
    mechanisms: ['db-function'],
    evidence: [
      {
        file: `${SVC}/admin/admin-control-plane.service.ts`,
        text: 'decide_project_change_order_v2',
      },
    ],
  },
  {
    routeFile: 'admin-infrastructure.routes.ts',
    route: 'PUT /api/admin/infrastructure/settings',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/admin/admin-infrastructure.service.ts`, text: 'updateSettings' }],
  },
  // ─── V63 #68 — the maintenance switch (one reserved feature_flags row) ──
  {
    routeFile: 'admin-insights.routes.ts',
    route: 'PUT /api/admin/ops/maintenance',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: 'backend/src/runtime/maintenance-mode.ts', text: "{ onConflict: 'key' }" }],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'POST /api/billing/offline-license',
    mechanisms: ['check-then-write'],
    evidence: [
      {
        file: `${SVC}/offline-license.service.ts`,
        text: "from('offline_licenses')",
      },
    ],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'POST /api/billing/offline-license/:licenseId/revoke',
    mechanisms: ['state-idempotent'],
    evidence: [
      {
        file: `${SVC}/offline-license.service.ts`,
        text: "from('offline_licenses')",
      },
    ],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'POST /api/billing/devices/activate',
    mechanisms: ['state-idempotent'],
    evidence: [
      {
        file: `${SVC}/offline-license.service.ts`,
        text: "from('devices')",
      },
    ],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'POST /api/billing/devices/:deviceId/release',
    mechanisms: ['state-idempotent'],
    evidence: [
      {
        file: `${SVC}/offline-license.service.ts`,
        text: "from('devices')",
      },
    ],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'POST /api/billing/offline-license/activate-seat',
    mechanisms: ['check-then-write'],
    evidence: [
      {
        file: `${SVC}/offline-license.service.ts`,
        text: 'activateSeat(',
      },
    ],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'POST /api/billing/offline-license/connect',
    mechanisms: ['state-idempotent'],
    evidence: [
      {
        file: `${SVC}/offline-license.service.ts`,
        text: 'connectDevice(',
      },
    ],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'POST /api/billing/offline-license/tier1-report',
    mechanisms: ['check-then-write'],
    evidence: [
      {
        file: `${SVC}/offline-license.service.ts`,
        text: 'reportTier2Signal(',
      },
    ],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'POST /api/billing/offline-license/tier2-report',
    mechanisms: ['check-then-write'],
    evidence: [
      {
        file: `${SVC}/offline-license.service.ts`,
        text: 'reportTier2Signal(',
      },
    ],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'POST /api/billing/orders',
    mechanisms: ['idempotency-key'],
    evidence: [
      {
        file: `${SVC}/subscription-order.service.ts`,
        text: 'input.idempotencyKey',
      },
    ],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'POST /api/billing/orders/:id/verify-payment',
    mechanisms: ['state-idempotent'],
    evidence: [
      {
        file: `${SVC}/subscription-order.service.ts`,
        text: "order.status === 'paid'",
      },
    ],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'POST /api/billing/orders/claim',
    mechanisms: ['db-function'],
    evidence: [
      {
        file: `${SVC}/subscription-order.service.ts`,
        text: "'canonical_provision_workspace'",
      },
    ],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'POST /api/billing/orders/provision',
    mechanisms: ['db-function'],
    evidence: [
      {
        file: `${SVC}/subscription-order.service.ts`,
        text: "'canonical_provision_workspace'",
      },
    ],
  },

  // ─── Warehouses ──────────────────────────────────────────────────────────
  {
    routeFile: 'warehouse.routes.ts',
    route: 'POST /api/warehouses',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${RT}/warehouse.routes.ts`, text: "'/api/warehouses'" }],
  },
  {
    routeFile: 'warehouse.routes.ts',
    route: 'PATCH /api/warehouses/:id',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${RT}/warehouse.routes.ts`, text: "'/api/warehouses/:id'" }],
  },
  {
    routeFile: 'warehouse.routes.ts',
    route: 'DELETE /api/warehouses/:id',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/warehouse.routes.ts`, text: "'/api/warehouses/:id'" }],
  },
  {
    routeFile: 'warehouse.routes.ts',
    route: 'POST /api/stock-transfers',
    mechanisms: ['idempotency-key', 'db-function'],
    evidence: [
      { file: `${RT}/warehouse.routes.ts`, text: 'idempotencyKey: readClientRequestId(request)' },
      {
        file: `${SVC}/warehouse.service.ts`,
        text: "supabase.rpc('warehouse_transfer_stock_keyed'",
      },
      {
        file: 'docs/stock-transfer-idempotency-migration.sql',
        text: 'EXCEPTION WHEN unique_violation THEN',
      },
    ],
  },
  {
    routeFile: 'warehouse.routes.ts',
    route: 'POST /api/warehouses/:id/assign',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/warehouse.routes.ts`, text: "'/api/warehouses/:id/assign'" }],
  },

  // ─── The map of a warehouse ───────────────────────────────────────────────
  {
    routeFile: 'warehouse-map.routes.ts',
    route: 'POST /api/warehouses/:id/locations',
    // Two people label a shelf `A-01` at the same moment: the unique index
    // refuses the second, and the route answers «this code is taken» rather
    // than storing a duplicate the map could not tell apart.
    mechanisms: ['unique-constraint'],
    evidence: [
      { file: `${RT}/warehouse-map.routes.ts`, text: "'/api/warehouses/:id/locations'" },
      {
        file: 'docs/warehouse-map-01-migration.sql',
        text: 'CREATE UNIQUE INDEX IF NOT EXISTS storage_locations_code_per_warehouse',
      },
      {
        file: `${SVC}/inventory/warehouse-map.service.ts`,
        text: "throw new ConflictError('STORAGE_LOCATION_CODE_TAKEN')",
      },
    ],
  },
  {
    routeFile: 'warehouse-map.routes.ts',
    route: 'PATCH /api/storage-locations/:id',
    // Master data: naming a shelf or moving its rectangle. No money and no
    // stock moves, so the later edit stands — and the location is never
    // deleted, only retired.
    mechanisms: ['last-write-wins'],
    evidence: [
      { file: `${RT}/warehouse-map.routes.ts`, text: "'/api/storage-locations/:id'" },
      {
        file: `${SVC}/inventory/warehouse-map.service.ts`,
        text: 'patch.is_active = input.isActive',
      },
    ],
  },
  {
    routeFile: 'warehouse-map.routes.ts',
    route: 'POST /api/storage-locations/:id/place',
    // One Postgres function, row locks inside: two devices placing the same
    // product cannot both pass «the warehouse holds 12». Repeating the same
    // save leaves the same quantity.
    mechanisms: ['db-function', 'state-idempotent'],
    evidence: [
      { file: `${RT}/warehouse-map.routes.ts`, text: "'/api/storage-locations/:id/place'" },
      {
        file: `${SVC}/inventory/warehouse-map.service.ts`,
        text: "supabase.rpc('storage_place_stock'",
      },
      { file: 'docs/warehouse-map-01-migration.sql', text: 'FOR UPDATE;' },
      {
        file: 'docs/warehouse-map-01-migration.sql',
        text: 'ON CONFLICT (location_id, product_id) DO UPDATE',
      },
    ],
  },

  {
    routeFile: 'warehouse-map.routes.ts',
    route: 'POST /api/storage-locations/move',
    // One Postgres function, one transaction: one UPDATE on the source and one
    // UPSERT on the destination under row locks (docs/storage-bin-transfer-01-
    // migration.sql). Two devices moving the same placement cannot both pass
    // «the source holds N», and what leaves the source arrives or neither
    // happens. Repeating the same move lands the same quantity.
    mechanisms: ['db-function', 'state-idempotent'],
    evidence: [
      { file: `${RT}/warehouse-map.routes.ts`, text: "'/api/storage-locations/move'" },
      {
        file: `${SVC}/inventory/warehouse-map.service.ts`,
        text: "supabase.rpc('storage_move_stock'",
      },
      { file: 'docs/storage-bin-transfer-01-migration.sql', text: 'FOR UPDATE;' },
      {
        file: 'docs/storage-bin-transfer-01-migration.sql',
        text: 'ON CONFLICT (location_id, product_id)',
      },
    ],
  },

  {
    routeFile: 'warehouse-map.routes.ts',
    route: 'PUT /api/storage-locations/:id/auto-shelf',
    // One setting row per (warehouse, product), upserted on its key: saving
    // the same choice twice leaves the same row; two choices = the last one.
    mechanisms: ['unique-constraint', 'state-idempotent'],
    evidence: [
      { file: `${RT}/warehouse-map.routes.ts`, text: "'/api/storage-locations/:id/auto-shelf'" },
      {
        file: `${SVC}/inventory/warehouse-map.service.ts`,
        text: "{ onConflict: 'warehouse_id,product_id' }",
      },
      {
        file: 'docs/shelf-capacity-01-migration.sql',
        text: 'PRIMARY KEY (warehouse_id, product_id)',
      },
    ],
  },

  // ─── Purchasing ──────────────────────────────────────────────────────────
  {
    routeFile: 'purchasing.routes.ts',
    route: 'POST /api/purchase-orders',
    mechanisms: ['idempotency-key', 'db-function'],
    evidence: [
      { file: `${RT}/purchasing.routes.ts`, text: 'idempotencyKey: readClientRequestId(request)' },
      {
        file: `${SVC}/purchasing.service.ts`,
        text: "sourceIdOf(workspaceId, 'purchase_order', key)",
      },
      { file: `${SVC}/purchasing.service.ts`, text: "supabase.rpc('purchase_order_write'" },
    ],
  },
  {
    routeFile: 'purchasing.routes.ts',
    route: 'PATCH /api/purchase-orders/:id',
    mechanisms: ['conditional-update'],
    evidence: [
      { file: `${SVC}/purchasing.service.ts`, text: "query = query.neq('status', 'received')" },
      {
        file: 'packages/validation/src/schemas/purchasing.schema.ts',
        text: 'settablePurchaseOrderStatusSchema',
      },
    ],
  },
  {
    routeFile: 'purchasing.routes.ts',
    route: 'POST /api/purchase-orders/:id/receive',
    mechanisms: ['conditional-update', 'unique-constraint'],
    evidence: [
      { file: `${SVC}/purchasing.service.ts`, text: ".eq('status', priorStatus)" },
      { file: SQL, text: 'cost_layers_source_key' },
    ],
  },
  {
    routeFile: 'purchasing.routes.ts',
    route: 'POST /api/purchase-orders/from-suggestions',
    mechanisms: ['idempotency-key', 'unique-constraint'],
    evidence: [
      { file: `${SVC}/purchasing.service.ts`, text: 'createDraftPurchaseOrdersFromSuggestions' },
      {
        file: `${SVC}/purchasing.service.ts`,
        text: "sourceIdOf(workspaceId, 'purchase_order', key)",
      },
    ],
  },

  // ─── Accounting (prefix /api/accounting) ─────────────────────────────────
  {
    routeFile: 'accounting.routes.ts',
    route: 'POST /accounts',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${RT}/accounting.routes.ts`, text: "'/accounts'" }],
  },
  {
    routeFile: 'accounting.routes.ts',
    route: 'PATCH /accounts/:id',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${RT}/accounting.routes.ts`, text: "'/accounts/:id'" }],
  },
  {
    routeFile: 'accounting.routes.ts',
    route: 'POST /journal',
    mechanisms: ['idempotency-key', 'db-function', 'unique-constraint'],
    evidence: [
      { file: `${RT}/accounting.routes.ts`, text: 'idempotencyKey: readClientRequestId(request)' },
      {
        file: `${SVC}/accounting/accounting.service.ts`,
        text: "sourceIdOf(ctx.workspaceId, 'manual', options.idempotencyKey)",
      },
      {
        file: `${SVC}/accounting/accounting.repository.ts`,
        text: "supabase.rpc('accounting_post_journal_entry'",
      },
      { file: SQL, text: 'journal_entries_source_key' },
    ],
  },
  {
    routeFile: 'accounting.routes.ts',
    route: 'POST /journal/:id/post',
    mechanisms: ['conditional-update'],
    evidence: [
      {
        file: `${SVC}/accounting/accounting.service.ts`,
        text: "setEntryStatus(ctx.workspaceId, id, 'draft', 'posted'",
      },
    ],
  },
  {
    routeFile: 'accounting.routes.ts',
    route: 'POST /journal/:id/reverse',
    mechanisms: ['unique-constraint'],
    evidence: [
      { file: `${SVC}/accounting/accounting.service.ts`, text: "sourceType: 'reversal'" },
      { file: SQL, text: 'journal_entries_source_key' },
    ],
  },
  {
    routeFile: 'accounting.routes.ts',
    route: 'PUT /period-lock',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/accounting/accounting.service.ts`, text: 'async setPeriodLock(' }],
  },
  {
    routeFile: 'accounting.routes.ts',
    route: 'POST /year-end/close',
    mechanisms: ['check-then-write', 'unique-constraint'],
    evidence: [
      { file: `${SVC}/accounting/accounting.service.ts`, text: 'YEAR_END_ALREADY_CLOSED' },
      {
        file: `${SVC}/accounting/accounting.service.ts`,
        text: "sourceIdOf(ctx.workspaceId, 'year_end_close', plan.from, plan.to)",
      },
      { file: SQL, text: 'journal_entries_source_key' },
    ],
  },
  {
    // Capability #69 — the month-end package.
    //
    // ⚠️ EVERY STEP IS INDIVIDUALLY IDEMPOTENT, and that is the whole claim
    // here — there is no transaction spanning the five engines, because a
    // transaction across depreciation, revaluation, repost, the year-end close
    // and a period lock is not something Postgres can give across those
    // boundaries. What it has instead:
    //
    //   depreciation   posted_at IS NULL, plus the ledger's already_posted
    //   revaluation    upsert on (workspace_id, as_of); reverses the last run
    //   cost repost    planRepost emits nothing when the recomputation agrees,
    //                  and the source id is stable per document+line+product
    //   year-end       the same check-then-write + unique index as above
    //   period lock    setPeriodLock re-reads the whole set before writing
    //
    // ⚠️ `check-then-write` is listed FIRST and honestly, because it is the
    // weakest of the seven and it is what stops a second caller from opening a
    // run at all. Two genuinely simultaneous runs could still interleave; every
    // individual step above would then find its work already done. That is a
    // materially weaker guarantee than `db-function` gives elsewhere in this
    // map, and the reason is stated rather than glossed (§13).
    routeFile: 'accounting.routes.ts',
    route: 'POST /month-end',
    mechanisms: ['check-then-write', 'state-idempotent'],
    evidence: [
      // The stop condition: a failed step withholds the lock.
      {
        file: `${SVC}/accounting/month-end.domain.ts`,
        text: "code: 'MONTH_END_STEP_FAILED'",
      },
      // Depreciation: the query that makes a second run find nothing to do.
      {
        file: `${SVC}/assets/assets.service.ts`,
        text: ".is('posted_at', null)",
      },
      // Revaluation: one row per workspace+date, so a re-run replaces it.
      { file: SQL, text: 'fx_revaluations' },
      // Repost: an adjustment exists only when the recomputation disagrees.
      {
        file: `${SVC}/inventory-costing/repost.domain.ts`,
        text: 'if (differenceMinor !== 0)',
      },
    ],
  },
  // ─── Activities ──────────────────────────────────────────────────────────
  {
    routeFile: 'activity.routes.ts',
    route: 'PATCH /api/v1/activities/mark-read',
    mechanisms: ['db-function'],
    evidence: [
      {
        file: `${SVC}/activity.service.ts`,
        text: "supabase.rpc('activity_mark_read'",
      },
      {
        file: 'docs/activity-reads-01-migration.sql',
        text: 'CREATE OR REPLACE FUNCTION public.activity_mark_read(',
      },
    ],
  },
  {
    routeFile: 'activity.routes.ts',
    route: 'PATCH /api/v1/activities/mark-all-read',
    mechanisms: ['db-function'],
    evidence: [
      {
        file: `${SVC}/activity.service.ts`,
        text: "supabase.rpc('activity_mark_all_read'",
      },
      {
        file: 'docs/activity-reads-01-migration.sql',
        text: 'CREATE OR REPLACE FUNCTION public.activity_mark_all_read(',
      },
    ],
  },
  {
    routeFile: 'activity.routes.ts',
    route: 'DELETE /api/v1/activities/:id',
    mechanisms: ['state-idempotent'],
    evidence: [
      {
        file: `${SVC}/activity.service.ts`,
        text: '.delete()',
      },
    ],
  },
  // ─── Cloud Migration ──────────────────────────────────────────────────
  {
    routeFile: 'cloud-migration.routes.ts',
    route: 'POST /api/cloud-migration/jobs',
    mechanisms: ['check-then-write'],
    evidence: [
      {
        file: `${SVC}/cloud-migration/cloud-migration.service.ts`,
        text: 'MIGRATION_TARGET_WORKSPACE_NOT_EMPTY',
      },
    ],
  },
  {
    routeFile: 'cloud-migration.routes.ts',
    route: 'POST /api/cloud-migration/jobs/:id/chunk',
    mechanisms: ['lease', 'idempotency-key'],
    evidence: [
      {
        file: `${SVC}/cloud-migration/cloud-migration.service.ts`,
        text: 'claimJob',
      },
      {
        file: `${SVC}/cloud-migration/cloud-migration.service.ts`,
        text: 'makeKey',
      },
    ],
  },
  {
    routeFile: 'cloud-migration.routes.ts',
    route: 'POST /api/cloud-migration/jobs/:id/reconcile',
    mechanisms: ['lease'],
    evidence: [
      {
        file: `${SVC}/cloud-migration/cloud-migration.service.ts`,
        text: 'claimJob',
      },
    ],
  },
  {
    routeFile: 'cloud-migration.routes.ts',
    route: 'POST /api/cloud-migration/jobs/:id/confirm',
    mechanisms: ['state-idempotent'],
    evidence: [
      {
        file: 'docs/cloud-migration-01-migration.sql',
        text: 'fn_cloud_migration_jobs_status_guard',
      },
    ],
  },
  // ─── Invoice Returns ─────────────────────────────────────────────────────
  {
    routeFile: 'invoice-return.routes.ts',
    route: 'POST /api/invoices/:id/returns',
    mechanisms: ['db-function'],
    evidence: [
      {
        file: `${SVC}/sales/invoice-return.service.ts`,
        text: "rpc('invoice_return_create'",
      },
    ],
  },
  {
    routeFile: 'invoice-return.routes.ts',
    route: 'POST /api/invoices/:id/returns/:returnId/refunds',
    mechanisms: ['idempotency-key', 'db-function', 'conditional-update'],
    evidence: [
      {
        file: `${SVC}/sales/invoice-return.service.ts`,
        text: "rpc('invoice_return_refund_reserve'",
      },
      {
        // One refund at a time per invoice: the cap is an invoice-level figure.
        file: 'docs/invoice-return-05-core-migration.sql',
        text: 'pg_advisory_xact_lock(hashtextextended(v_ret.original_invoice_id::text, 1))',
      },
      {
        // A reservation is a status in a WHERE: pending -> paid | failed, once.
        file: 'docs/invoice-return-05-core-migration.sql',
        text: "IF v_refund.status = 'pending' THEN",
      },
      {
        file: 'docs/invoice-return-05-core-migration.sql',
        text: 'invoice_return_refunds_request_idx',
      },
    ],
  },
  {
    routeFile: 'invoice-return.routes.ts',
    route: 'POST /api/invoices/:id/exchange',
    mechanisms: ['idempotency-key', 'db-function'],
    evidence: [
      {
        file: `${RT}/invoice-return.routes.ts`,
        text: "'/api/invoices/:id/exchange'",
      },
      {
        file: `${SVC}/sales/invoice-return.service.ts`,
        text: "rpc('invoice_return_create'",
      },
    ],
  },
  // ─── Order Deposits ──────────────────────────────────────────────────────
  {
    routeFile: 'order-deposit.routes.ts',
    route: 'POST /api/advances',
    // advances-02: a pre-sale / pre-purchase is a deposit that is its own
    // document. The id is fixed before the insert, so a retry with the same id
    // hits the primary key and answers with the first row; the receipt entry
    // is keyed by that id.
    mechanisms: ['unique-constraint', 'idempotency-key'],
    evidence: [
      {
        file: `${SVC}/sales/order-deposit.service.ts`,
        text: 'const id = input.id ?? (isAdvance ? randomUUID() : undefined)',
      },
      {
        file: 'docs/accounting-core-migration.sql',
        text: 'ON journal_entries (workspace_id, source_type, source_id)',
      },
    ],
  },
  {
    routeFile: 'order-deposit.routes.ts',
    route: 'POST /api/advances/:id/finalize',
    // Finalization converts the advance into an invoice once and links applied_invoice_id.
    // Repeating the call returns the existing invoice without creating duplicates.
    mechanisms: ['check-then-write', 'state-idempotent'],
    evidence: [
      {
        file: `${SVC}/sales/order-deposit.service.ts`,
        text: 'if (advance.applied_invoice_id)',
      },
      {
        file: `${SVC}/sales/order-deposit.service.ts`,
        text: 'update({ applied_invoice_id: invoice.id })',
      },
    ],
  },
  {
    routeFile: 'order-deposit.routes.ts',
    route: 'POST /api/orders/:id/deposits',
    // P1 (V53): the receipt is booked as a liability with a ledger entry keyed
    // by the deposit id, so a retry can never book the same money twice.
    mechanisms: ['check-then-write', 'unique-constraint'],
    evidence: [
      {
        file: `${SVC}/sales/order-deposit.service.ts`,
        text: "from('order_deposits')",
      },
      {
        file: `${SVC}/sales/order-deposit.service.ts`,
        text: "sourceType: 'order_deposit'",
      },
      {
        file: 'docs/accounting-core-migration.sql',
        text: 'ON journal_entries (workspace_id, source_type, source_id)',
      },
    ],
    gap: 'Simultaneous duplicate deposit posts can still insert two order_deposits rows; the ledger entry stays one per deposit, never two.',
  },
  {
    routeFile: 'order-deposit.routes.ts',
    route: 'POST /api/orders/:id/deposits/:depositId/post',
    // Recovery only: the ledger entry is keyed by the deposit id, so posting
    // twice returns the first entry and writes nothing.
    mechanisms: ['unique-constraint', 'state-idempotent'],
    evidence: [
      {
        file: `${SVC}/sales/order-deposit.service.ts`,
        text: "sourceType: 'order_deposit'",
      },
      {
        file: 'docs/accounting-core-migration.sql',
        text: 'ON journal_entries (workspace_id, source_type, source_id)',
      },
    ],
  },
  {
    routeFile: 'order-deposit.routes.ts',
    route: 'POST /api/orders/:id/deposits/:depositId/apply',
    // ONE Postgres function: it locks the deposit row, reads the real remaining
    // balance, writes the payment + allocation and the journal entry, and the
    // idempotency key is UNIQUE per deposit.
    mechanisms: ['db-function', 'idempotency-key'],
    evidence: [
      {
        file: `${SVC}/sales/order-deposit.service.ts`,
        text: "rpc('order_deposit_apply'",
      },
      {
        file: 'docs/order-deposit-apply-refund-01-migration.sql',
        text: 'FROM public.order_deposits\n   WHERE id = p_deposit_id AND workspace_id = p_workspace_id\n   FOR UPDATE',
      },
      {
        file: 'docs/order-deposit-apply-refund-01-migration.sql',
        text: 'order_deposit_applications_idem_key',
      },
    ],
  },
  {
    routeFile: 'order-deposit.routes.ts',
    route: 'POST /api/orders/:id/deposits/:depositId/refund',
    mechanisms: ['db-function', 'idempotency-key'],
    evidence: [
      {
        file: `${SVC}/sales/order-deposit.service.ts`,
        // advances-02: the same locked function family; a pre-purchase uses its mirror.
        text: "const fn = kind === 'pre_purchase' ? 'supplier_advance_refund' : 'order_deposit_refund'",
      },
      {
        file: 'docs/order-deposit-apply-refund-01-migration.sql',
        text: 'order_deposit_refunds_idem_key',
      },
    ],
  },
  // ─── Installments ────────────────────────────────────────────────────────
  {
    routeFile: 'installments.routes.ts',
    route: 'PUT /api/invoices/:id/installments',
    mechanisms: ['db-function'],
    evidence: [
      {
        file: `${SVC}/commerce/installment.service.ts`,
        text: "rpc('installments_save'",
      },
    ],
  },
  {
    routeFile: 'installments.routes.ts',
    route: 'DELETE /api/invoices/:id/installments',
    mechanisms: ['db-function'],
    evidence: [
      {
        file: `${SVC}/commerce/installment.service.ts`,
        text: "rpc('installments_save'",
      },
    ],
  },
  // ─── Late Fees ───────────────────────────────────────────────────────────
  {
    routeFile: 'late-fees.routes.ts',
    route: 'PUT /api/late-fees/policy',
    mechanisms: ['state-idempotent', 'unique-constraint'],
    evidence: [
      {
        file: `${SVC}/commerce/late-fee.service.ts`,
        text: "onConflict: 'workspace_id'",
      },
    ],
  },
  {
    routeFile: 'late-fees.routes.ts',
    route: 'POST /api/invoices/:id/late-fees',
    mechanisms: ['unique-constraint'],
    evidence: [
      {
        file: `${SVC}/commerce/late-fee.service.ts`,
        text: "error.code === '23505'",
      },
    ],
  },
  // ─── Orders ──────────────────────────────────────────────────────────────
  {
    routeFile: 'orders.routes.ts',
    route: 'POST /api/orders',
    mechanisms: ['idempotency-key'],
    evidence: [
      {
        file: `${RT}/orders.routes.ts`,
        text: 'readClientRequestId(request)',
      },
    ],
  },
  {
    routeFile: 'orders.routes.ts',
    route: 'POST /api/orders/:id/confirm',
    mechanisms: ['db-function'],
    evidence: [
      {
        file: `${SVC}/orders/orders.repository.ts`,
        text: "rpc('transition_sales_order'",
      },
    ],
  },
  {
    routeFile: 'orders.routes.ts',
    route: 'POST /api/orders/:id/accept-quote',
    mechanisms: ['db-function'],
    evidence: [
      {
        file: `${SVC}/orders/orders.repository.ts`,
        text: "rpc('transition_sales_order'",
      },
    ],
  },
  {
    routeFile: 'orders.routes.ts',
    route: 'POST /api/orders/:id/deliver',
    mechanisms: ['db-function', 'idempotency-key'],
    evidence: [
      {
        file: `${SVC}/orders/orders.repository.ts`,
        text: "rpc('deliver_sales_order_partial'",
      },
    ],
  },
  {
    routeFile: 'orders.routes.ts',
    route: 'POST /api/orders/:id/cancel',
    mechanisms: ['db-function'],
    evidence: [
      {
        file: `${SVC}/orders/orders.repository.ts`,
        text: "rpc('transition_sales_order'",
      },
    ],
  },
  {
    routeFile: 'orders.routes.ts',
    route: 'POST /api/orders/:id/fulfill',
    mechanisms: ['db-function'],
    evidence: [
      {
        file: `${SVC}/orders/orders.repository.ts`,
        text: "rpc('transition_sales_order'",
      },
    ],
  },
  {
    routeFile: 'orders.routes.ts',
    route: 'POST /api/orders/:id/invoice',
    mechanisms: ['db-function'],
    evidence: [
      {
        file: `${SVC}/orders/orders.repository.ts`,
        text: "rpc('transition_sales_order'",
      },
    ],
  },
  {
    routeFile: 'orders.routes.ts',
    route: 'PUT /api/storefront/settings',
    mechanisms: ['last-write-wins'],
    evidence: [
      {
        file: `${RT}/orders.routes.ts`,
        text: 'saveSettings',
      },
    ],
  },
  // ─── Products ────────────────────────────────────────────────────────────
  {
    routeFile: 'product.routes.ts',
    route: 'POST /api/products',
    mechanisms: ['idempotency-key'],
    evidence: [
      {
        file: `${RT}/product.routes.ts`,
        text: 'readClientRequestId(request)',
      },
    ],
  },
  {
    routeFile: 'product.routes.ts',
    route: 'PATCH /api/products/:id',
    mechanisms: ['last-write-wins'],
    evidence: [
      {
        file: `${SVC}/product.service.ts`,
        text: 'async update',
      },
    ],
  },
  {
    routeFile: 'product.routes.ts',
    route: 'DELETE /api/products/:id',
    mechanisms: ['conditional-update'],
    evidence: [
      {
        file: `${SVC}/product.service.ts`,
        text: 'async delete',
      },
    ],
  },
  {
    routeFile: 'product.routes.ts',
    route: 'POST /api/products/:id/barcodes',
    mechanisms: ['unique-constraint'],
    evidence: [
      {
        file: `${SVC}/product.service.ts`,
        text: 'addBarcode',
      },
    ],
  },
  {
    // «ثبت ضایعات» (10 Nov 2026): the warehouse's stock is read, then one
    // movement is appended. Two records at the same instant could both pass
    // the read — the second is then visible as stock below zero, never lost.
    routeFile: 'product.routes.ts',
    route: 'POST /api/products/:id/waste',
    mechanisms: ['check-then-write'],
    evidence: [
      {
        file: `${SVC}/product.service.ts`,
        text: 'async recordWaste',
      },
    ],
  },
  {
    routeFile: 'product.routes.ts',
    route: 'DELETE /api/products/:id/barcodes/:barcodeId',
    mechanisms: ['state-idempotent'],
    evidence: [
      {
        file: `${SVC}/product.service.ts`,
        text: 'removeBarcode',
      },
    ],
  },
  // ─── Package Credits (M3) ──────────────────────────────────────────────
  {
    routeFile: 'package-credits.routes.ts',
    route: 'POST /api/package-credits/consume',
    mechanisms: ['idempotency-key', 'db-function'],
    evidence: [
      { file: `${RT}/package-credits.routes.ts`, text: 'readClientRequestId' },
      {
        file: `${SVC}/package-credits/package-credits.service.ts`,
        text: "this.db.rpc('package_credit_consume'",
      },
      {
        file: 'docs/package-credit-ledger-01-migration.sql',
        text: 'CREATE OR REPLACE FUNCTION public.package_credit_consume(',
      },
    ],
  },
  {
    routeFile: 'package-credits.routes.ts',
    route: 'POST /api/package-credits/grant',
    mechanisms: ['idempotency-key', 'unique-constraint'],
    evidence: [
      { file: `${RT}/package-credits.routes.ts`, text: 'readClientRequestId' },
      { file: `${SVC}/package-credits/package-credits.service.ts`, text: "entry_type: 'GRANT'" },
      { file: 'docs/package-credit-ledger-01-migration.sql', text: 'uq_pkg_credit_idempotency' },
    ],
  },
  {
    routeFile: 'package-credits.routes.ts',
    route: 'POST /api/package-credits/reverse',
    mechanisms: ['idempotency-key', 'unique-constraint'],
    evidence: [
      { file: `${RT}/package-credits.routes.ts`, text: 'readClientRequestId' },
      { file: `${SVC}/package-credits/package-credits.service.ts`, text: "entry_type: 'REVERSAL'" },
      { file: 'docs/package-credit-ledger-01-migration.sql', text: 'uq_pkg_credit_idempotency' },
    ],
  },
  {
    routeFile: 'package-credits.routes.ts',
    route: 'POST /api/package-credits/expire',
    mechanisms: ['idempotency-key', 'state-idempotent'],
    evidence: [
      { file: `${RT}/package-credits.routes.ts`, text: 'readClientRequestId' },
      { file: `${SVC}/package-credits/package-credits.service.ts`, text: "entry_type: 'EXPIRE'" },
    ],
  },
  {
    routeFile: 'package-credits.routes.ts',
    route: 'POST /api/package-credits/grants/:grantId/suspension',
    // An append-only EVENT: a second SUSPEND while suspended, or a RESUME with nothing suspended, changes no state (the
    // intervals are derived from the events, so a duplicate or racing pair yields the same answer).
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/package-credits.routes.ts`, text: 'recordSuspension' },
      { file: `${SVC}/package-credits/package-grants.service.ts`, text: 'recordSuspension' },
      { file: 'docs/package-deferred-revenue-01-migration.sql', text: 'trg_pkg_susp_immutable' },
    ],
  },
  {
    routeFile: 'package-credits.routes.ts',
    route: 'POST /api/package-credits/adjust',
    mechanisms: ['idempotency-key', 'unique-constraint'],
    evidence: [
      { file: `${RT}/package-credits.routes.ts`, text: 'readClientRequestId' },
      {
        file: `${SVC}/package-credits/package-credits.service.ts`,
        text: "entry_type: 'ADJUSTMENT'",
      },
      { file: 'docs/package-credit-ledger-01-migration.sql', text: 'uq_pkg_credit_idempotency' },
    ],
  },
  // ─── Service Delivery (M4) ──────────────────────────────────────────────
  {
    routeFile: 'service-delivery.routes.ts',
    route: 'POST /api/service-delivery/sessions',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/service-delivery.routes.ts`, text: 'service.create' },
      {
        file: `${SVC}/service-delivery/service-delivery.service.ts`,
        text: 'calculateSessionDurationMinutes',
      },
    ],
  },
  {
    routeFile: 'service-delivery.routes.ts',
    route: 'POST /api/service-delivery/sessions/:id/deliver',
    // One transaction with the session row locked; the identity of a delivery is the SESSION (delivery_<id>), not the
    // request header; the ledger refuses a second consume for one session.
    mechanisms: ['db-function', 'state-idempotent', 'unique-constraint'],
    evidence: [
      {
        file: `${SVC}/service-delivery/service-delivery.service.ts`,
        text: "this.db.rpc('service_delivery_deliver'",
      },
      {
        file: 'docs/service-delivery-02-atomic-migration.sql',
        text: 'CREATE OR REPLACE FUNCTION public.service_delivery_deliver(',
      },
      { file: 'docs/service-delivery-02-atomic-migration.sql', text: 'FOR UPDATE' },
      {
        file: 'docs/service-delivery-02-atomic-migration.sql',
        text: 'uq_pkg_credit_service_consume',
      },
    ],
  },
  {
    routeFile: 'service-delivery.routes.ts',
    route: 'POST /api/service-delivery/sessions/:id/cancel',
    mechanisms: ['db-function', 'state-idempotent', 'unique-constraint'],
    evidence: [
      {
        file: `${SVC}/service-delivery/service-delivery.service.ts`,
        text: "this.db.rpc('service_delivery_cancel'",
      },
      {
        file: 'docs/service-delivery-03-cancellation-reason-migration.sql',
        text: 'CREATE OR REPLACE FUNCTION public.service_delivery_cancel(',
      },
      {
        file: 'docs/service-delivery-02-atomic-migration.sql',
        text: 'uq_pkg_credit_service_reversal',
      },
    ],
  },
  {
    // V54 5.5 «حاضر شد» / «نیامد»: one UPDATE whose WHERE names the statuses the
    // move may start from — two taps cannot both win; the same move again is a
    // replay read back, not a second write. No money moves on this route.
    routeFile: 'service-delivery.routes.ts',
    route: 'POST /api/service-delivery/sessions/:id/status',
    mechanisms: ['conditional-update', 'state-idempotent'],
    evidence: [
      {
        file: `${SVC}/service-delivery/service-delivery.service.ts`,
        text: ".in('status', [...sessionStatusMoveSources(target)])",
      },
      {
        file: `${SVC}/service-delivery/service-delivery.service.ts`,
        text: 'if (now.status === target) return { session: now, replayed: true }',
      },
    ],
  },
  {
    // service-delivery-05: one person joins. The partial unique index refuses a
    // second assignment of the same person; a retry reads the winner back.
    routeFile: 'service-delivery.routes.ts',
    route: 'POST /api/service-delivery/sessions/:id/participants',
    mechanisms: ['unique-constraint', 'state-idempotent'],
    evidence: [
      {
        file: `${SVC}/service-delivery/service-delivery.service.ts`,
        text: 'async addParticipant(',
      },
      {
        file: 'docs/service-delivery-05-session-subject-participants-migration.sql',
        text: 'uq_sd_participant_customer',
      },
    ],
  },
  {
    // service-delivery-05: the delete trigger promotes the oldest remaining
    // participant when the primary leaves and refuses to remove the last one.
    routeFile: 'service-delivery.routes.ts',
    route: 'DELETE /api/service-delivery/sessions/:id/participants/:participantId',
    mechanisms: ['db-function', 'state-idempotent'],
    evidence: [
      {
        file: `${SVC}/service-delivery/service-delivery.service.ts`,
        text: 'async removeParticipant(',
      },
      {
        file: 'docs/service-delivery-05-session-subject-participants-migration.sql',
        text: 'SESSION_PRIMARY_PARTICIPANT_REQUIRED',
      },
    ],
  },

  // ─── QA document business packs (10 Nov 2026) ──────────────────────────
  {
    // The grid is one insert; cells are identified by their attributes, so a
    // retry after success creates nothing (they are all «already there»).
    routeFile: 'variant.routes.ts',
    route: 'POST /api/products/:id/variants/matrix',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${SVC}/product/variant.service.ts`, text: 'expandVariantMatrix(' }],
  },
  {
    // Stock is read, then one insert (assign = both rows in ONE insert).
    // Two moves at the same instant can both pass the read; the second then
    // shows as a negative variant, never lost — same rule as waste.
    routeFile: 'variant.routes.ts',
    route: 'POST /api/products/:id/variants/:variantId/stock',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/product/variant.service.ts`, text: 'checkVariantStockMove(' }],
  },
  {
    routeFile: 'variant.routes.ts',
    route: 'POST /api/products/:id/variants',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/product/variant.service.ts`, text: 'async createVariant' }],
  },
  {
    routeFile: 'warehouse.routes.ts',
    route: 'POST /api/transfer-requests',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/warehouse/transfer.service.ts`, text: "status: 'requested'" }],
  },
  {
    // Status in the WHERE; the stock leg at receive is one KEYED transfer per
    // line (transfer-<id>-<line>), so a retried receive moves nothing twice.
    routeFile: 'warehouse.routes.ts',
    route: 'POST /api/transfer-requests/:id/action',
    mechanisms: ['conditional-update', 'idempotency-key'],
    evidence: [
      { file: `${SVC}/warehouse/transfer.service.ts`, text: ".eq('status', current.status)" },
      {
        file: `${SVC}/warehouse/transfer.service.ts`,
        text: 'idempotencyKey: `transfer-${id}-${line.id}`',
      },
    ],
  },
  {
    routeFile: 'repair.routes.ts',
    route: 'POST /api/repair-tickets',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/repair/repair-ticket.service.ts`, text: "from('repair_tickets')" }],
  },
  {
    routeFile: 'repair.routes.ts',
    route: 'POST /api/repair-tickets/:id/status',
    mechanisms: ['db-function', 'conditional-update'],
    evidence: [
      { file: `${SVC}/repair/repair-ticket.service.ts`, text: "rpc('repair_ticket_move'" },
      { file: 'docs/retail-ops-01-migration.sql', text: 'AND status = p_from;' },
    ],
  },
  {
    // V71 QC: a check is one append-only quality event; a FAIL then moves the ticket through the
    // same conditional `repair_ticket_move`. Two clicks write two events — the latest decides,
    // and the handover trigger reads that latest one (repair-quality-01).
    routeFile: 'repair.routes.ts',
    route: 'POST /api/repair-tickets/:id/quality-check',
    mechanisms: ['check-then-write', 'conditional-update'],
    evidence: [
      { file: `${SVC}/repair/repair-ticket.service.ts`, text: "if (ticket.status !== 'ready')" },
      { file: 'docs/repair-quality-01-migration.sql', text: 'ORDER BY q.occurred_at DESC' },
    ],
  },
  {
    routeFile: 'repair.routes.ts',
    route: 'POST /api/repair-tickets/:id/approve',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/repair/repair-ticket.service.ts`, text: 'async approve' }],
  },
  {
    routeFile: 'repair.routes.ts',
    route: 'POST /api/repair-tickets/:id/parts',
    mechanisms: ['idempotency-key', 'db-function'],
    evidence: [
      { file: `${SVC}/repair/repair-ticket.service.ts`, text: 'reservations.reserve(' },
      { file: 'docs/stock-reservations-01-migration.sql', text: 'stock_reserve' },
    ],
  },
  {
    routeFile: 'repair.routes.ts',
    route: 'POST /api/repair-tickets/:id/parts/:partId/consume',
    mechanisms: ['conditional-update', 'idempotency-key'],
    evidence: [
      { file: `${SVC}/repair/repair-ticket.service.ts`, text: "eq('status', 'reserved')" },
      { file: `${SVC}/repair/repair-ticket.service.ts`, text: 'costing.recordIssue' },
    ],
  },
  {
    routeFile: 'repair.routes.ts',
    route: 'POST /api/repair-tickets/:id/parts/:partId/release',
    mechanisms: ['conditional-update'],
    evidence: [{ file: `${SVC}/repair/repair-ticket.service.ts`, text: 'reservations.release(' }],
  },
  {
    routeFile: 'repair.routes.ts',
    route: 'POST /api/repair-tickets/:id/bill',
    mechanisms: ['idempotency-key'],
    evidence: [
      { file: `${SVC}/repair/repair-ticket.service.ts`, text: 'repair-bill-' },
      { file: `${RT}/repair.routes.ts`, text: 'readClientRequestId(request)' },
    ],
  },
  {
    routeFile: 'exchange.routes.ts',
    route: 'PUT /api/fx/settings',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/exchange/exchange.service.ts`, text: "onConflict: 'workspace_id'" }],
  },
  {
    // The board is history: each rate is a new row; the latest wins by time.
    routeFile: 'exchange.routes.ts',
    route: 'POST /api/fx/rates',
    mechanisms: ['last-write-wins'],
    evidence: [
      { file: `${SVC}/exchange/exchange.service.ts`, text: "from('fx_rate_board').insert(" },
    ],
  },
  {
    // «Not more than is held» under a lock per workspace and currency, and
    // the Idempotency-Key is a unique index the function checks first.
    routeFile: 'exchange.routes.ts',
    route: 'POST /api/fx/trades',
    mechanisms: ['idempotency-key', 'db-function'],
    evidence: [
      { file: `${RT}/exchange.routes.ts`, text: 'readClientRequestId(r)' },
      { file: 'docs/exchange-03-migration.sql', text: 'pg_advisory_xact_lock' },
      { file: 'docs/exchange-01-migration.sql', text: 'fx_trades_request_key' },
    ],
  },
  {
    routeFile: 'exchange.routes.ts',
    route: 'POST /api/fx/trades/:id/resolve-review',
    mechanisms: ['db-function', 'conditional-update'],
    evidence: [
      {
        file: `${SVC}/exchange/exchange.service.ts`,
        text: "rpc('fx_trade_resolve_pending_review'",
      },
      { file: 'docs/exchange-03-migration.sql', text: 'FOR UPDATE;' },
    ],
  },
  {
    routeFile: 'exchange.routes.ts',
    route: 'POST /api/fx/trades/:id/void',
    mechanisms: ['db-function', 'conditional-update'],
    evidence: [
      { file: `${SVC}/exchange/exchange.service.ts`, text: "rpc('fx_trade_void_with_ledger'" },
      { file: 'docs/exchange-03-migration.sql', text: 'FOR UPDATE;' },
    ],
  },
  {
    routeFile: 'exchange.routes.ts',
    route: 'POST /api/fx/remittances',
    mechanisms: ['idempotency-key', 'unique-constraint'],
    evidence: [
      { file: `${RT}/exchange.routes.ts`, text: 'service.createRemittance(' },
      { file: 'docs/exchange-01-migration.sql', text: 'remittances_request_key' },
    ],
  },
  {
    routeFile: 'exchange.routes.ts',
    route: 'POST /api/fx/remittances/:id/status',
    mechanisms: ['db-function', 'conditional-update'],
    evidence: [
      { file: `${SVC}/exchange/exchange.service.ts`, text: "rpc('remittance_payout_with_ledger'" },
      { file: 'docs/exchange-03-migration.sql', text: 'FOR UPDATE;' },
    ],
  },
  {
    routeFile: 'exchange.routes.ts',
    route: 'POST /api/fx/remittances/settle',
    mechanisms: ['idempotency-key', 'db-function'],
    evidence: [
      { file: `${RT}/exchange.routes.ts`, text: 'readClientRequestId(r)' },
      { file: 'docs/exchange-03-migration.sql', text: 'fx_agent_settlements_request_key' },
    ],
  },
  {
    routeFile: 'exchange.routes.ts',
    route: 'POST /api/fx/reconciliations',
    mechanisms: ['idempotency-key', 'db-function'],
    evidence: [
      { file: `${RT}/exchange.routes.ts`, text: 'readClientRequestId(r)' },
      { file: 'docs/exchange-02-migration.sql', text: 'pg_advisory_xact_lock' },
      { file: 'docs/exchange-02-migration.sql', text: 'fx_cashbox_reconciliations_request_key' },
    ],
  },
  {
    routeFile: 'salon.routes.ts',
    route: 'POST /api/service-resources',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/salon/salon.service.ts`, text: "from('service_resources')" }],
  },
  {
    routeFile: 'salon.routes.ts',
    route: 'PATCH /api/service-resources/:id',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/salon/salon.service.ts`, text: 'async updateResource' }],
  },
  {
    // The catalog row and its recipe are ONE upsert (the recipe is a column).
    routeFile: 'salon.routes.ts',
    route: 'PUT /api/service-catalog/:id',
    mechanisms: ['last-write-wins'],
    evidence: [
      { file: `${SVC}/salon/salon.service.ts`, text: "onConflict: 'workspace_id,product_id'" },
    ],
  },
  {
    routeFile: 'salon.routes.ts',
    route: 'PUT /api/provider-commissions/rates',
    mechanisms: ['last-write-wins'],
    evidence: [
      { file: `${SVC}/salon/salon.service.ts`, text: "onConflict: 'workspace_id,employee_id'" },
    ],
  },
  {
    routeFile: 'salon.routes.ts',
    route: 'POST /api/resource-bookings',
    mechanisms: ['unique-constraint'],
    evidence: [
      { file: 'docs/resource-capacity-01-migration.sql', text: 'resource_bookings_no_overlap' },
    ],
  },
  {
    routeFile: 'salon.routes.ts',
    route: 'POST /api/resource-bookings/:id/release',
    mechanisms: ['conditional-update'],
    evidence: [{ file: `${SVC}/salon/salon.service.ts`, text: 'async releaseResourceBooking' }],
  },
  {
    routeFile: 'quality.routes.ts',
    route: 'POST /api/quality-events',
    mechanisms: ['idempotency-key', 'db-function'],
    evidence: [
      { file: 'docs/quality-events-01-migration.sql', text: 'quality_events_no_update_delete' },
      { file: `${SVC}/quality/quality.service.ts`, text: 'async recordQualityEvent' },
    ],
  },
  {
    routeFile: 'quality.routes.ts',
    route: 'POST /api/warranty-claims',
    mechanisms: ['idempotency-key', 'unique-constraint'],
    evidence: [
      { file: `${SVC}/quality/quality.service.ts`, text: 'async submitWarrantyClaim' },
      {
        file: 'docs/warranty-claim-idempotency-migration.sql',
        text: 'warranty_claims_client_request_idx',
      },
    ],
  },
  {
    routeFile: 'accounting.routes.ts',
    route: 'PUT /overhead-policy',
    mechanisms: ['last-write-wins'],
    evidence: [
      { file: `${SVC}/accounting/overhead-allocation.service.ts`, text: 'async savePolicy' },
    ],
  },
  {
    routeFile: 'accounting.routes.ts',
    route: 'POST /overhead-runs',
    mechanisms: ['idempotency-key', 'unique-constraint'],
    evidence: [
      { file: `${SVC}/accounting/overhead-allocation.service.ts`, text: 'async runAllocation' },
    ],
  },
  {
    routeFile: 'accounting.routes.ts',
    route: 'POST /overhead-runs/:id/reverse',
    mechanisms: ['idempotency-key'],
    evidence: [
      { file: `${SVC}/accounting/overhead-allocation.service.ts`, text: 'async reverseRun' },
    ],
  },
  {
    routeFile: 'accounting.routes.ts',
    route: 'POST /accrual-schedules',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/accounting/accrual-schedules.service.ts`, text: 'async create' }],
  },
  {
    routeFile: 'accounting.routes.ts',
    route: 'POST /accrual-schedules/run',
    mechanisms: ['idempotency-key'],
    evidence: [{ file: `${SVC}/accounting/accrual-schedules.service.ts`, text: 'async runDue' }],
  },
  {
    routeFile: 'accounting.routes.ts',
    route: 'POST /chart-templates/apply',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${RT}/accounting.routes.ts`, text: "'/chart-templates/apply'" }],
  },
  {
    routeFile: 'accounting.routes.ts',
    route: 'POST /budget-check',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${RT}/accounting.routes.ts`, text: "'/budget-check'" }],
  },
  {
    routeFile: 'payments.routes.ts',
    route: 'POST /cheques',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/payments/cheques.service.ts`, text: 'async create' }],
  },
  {
    routeFile: 'payments.routes.ts',
    route: 'POST /cheques/:id/transition',
    mechanisms: ['conditional-update'],
    evidence: [{ file: `${SVC}/payments/cheques.service.ts`, text: 'async transition' }],
  },
  {
    routeFile: 'warehouse.routes.ts',
    route: 'POST /api/warehouses/consignments',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${RT}/warehouse.routes.ts`, text: "'/api/warehouses/consignments'" }],
  },
  {
    routeFile: 'purchasing.routes.ts',
    route: 'POST /api/rfqs',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/purchasing/rfq-contracts.service.ts`, text: 'async createRfq' }],
  },
  {
    routeFile: 'purchasing.routes.ts',
    route: 'POST /api/rfqs/:id/quotations',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/purchasing/rfq-contracts.service.ts`, text: 'async addQuotation' }],
  },
  {
    routeFile: 'purchasing.routes.ts',
    route: 'POST /api/quotations/:id/choose',
    mechanisms: ['conditional-update'],
    evidence: [
      { file: `${SVC}/purchasing/rfq-contracts.service.ts`, text: 'async chooseQuotation' },
    ],
  },
  {
    routeFile: 'purchasing.routes.ts',
    route: 'POST /api/purchase-contracts/prices',
    mechanisms: ['last-write-wins'],
    evidence: [
      {
        file: `${SVC}/purchasing/rfq-contracts.service.ts`,
        text: 'async upsertPurchaseContractPrice',
      },
    ],
  },
  {
    routeFile: 'product.routes.ts',
    route: 'PUT /api/products/:id/bundle-items',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${RT}/product.routes.ts`, text: "'/api/products/:id/bundle-items'" }],
  },
  {
    routeFile: 'product.routes.ts',
    route: 'PATCH /api/products/:id/translations',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${RT}/product.routes.ts`, text: "'/api/products/:id/translations'" }],
  },
  {
    routeFile: 'appointment.routes.ts',
    route: 'POST /api/appointments',
    mechanisms: ['conditional-update'],
    evidence: [
      {
        file: `${SVC}/crm/appointment.service.ts`,
        // The exclusion constraint is the last word on a concurrent clash.
        text: "code === '23P01'",
      },
    ],
  },
  {
    routeFile: 'appointment.routes.ts',
    route: 'PATCH /api/appointments/:id/status',
    mechanisms: ['conditional-update'],
    evidence: [
      {
        file: `${SVC}/crm/appointment.service.ts`,
        text: ".in('status', appointmentStatesLeadingTo(status))",
      },
    ],
  },
  {
    routeFile: 'appointment.routes.ts',
    route: 'PATCH /api/appointments/:id/reschedule',
    mechanisms: ['conditional-update'],
    evidence: [
      {
        file: `${SVC}/crm/appointment.service.ts`,
        text: ".in('status', ['scheduled', 'confirmed'])",
      },
    ],
  },
  {
    routeFile: 'appointment.routes.ts',
    route: 'POST /api/appointments/classes',
    mechanisms: ['db-function'],
    evidence: [
      { file: `${SVC}/crm/class-session.service.ts`, text: "rpc('create_class_sessions'" },
    ],
  },
  {
    routeFile: 'appointment.routes.ts',
    route: 'POST /api/appointments/series/:groupId/cancel',
    mechanisms: ['conditional-update'],
    evidence: [{ file: `${SVC}/crm/class-session.service.ts`, text: 'async cancelSeries' }],
  },
  {
    routeFile: 'appointment.routes.ts',
    route: 'POST /api/appointments/series/:groupId/shift',
    mechanisms: ['db-function'],
    evidence: [{ file: `${SVC}/crm/class-session.service.ts`, text: "rpc('shift_class_series'" }],
  },
  {
    routeFile: 'appointment.routes.ts',
    route: 'POST /api/appointments/:id/participants',
    mechanisms: ['unique-constraint'],
    evidence: [{ file: `${SVC}/crm/class-session.service.ts`, text: "'23505'" }],
  },
  {
    routeFile: 'appointment.routes.ts',
    route: 'PUT /api/appointments/:id/participants/:customerId/attendance',
    mechanisms: ['unique-constraint', 'idempotency-key'],
    evidence: [
      {
        file: `${SVC}/crm/class-session.service.ts`,
        text: "onConflict: 'appointment_id,customer_id'",
      },
      { file: `${SVC}/crm/class-session.service.ts`, text: 'class-attendance-' },
    ],
  },
  {
    routeFile: 'transport.routes.ts',
    route: 'POST /api/transport/trips',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/transport/transport.service.ts`, text: 'async createFreightTrip' }],
  },
  {
    routeFile: 'transport.routes.ts',
    route: 'POST /api/deliveries/courier',
    mechanisms: ['last-write-wins'],
    evidence: [
      { file: `${SVC}/transport/transport.service.ts`, text: 'async createCourierDelivery' },
    ],
  },
  {
    routeFile: 'transport.routes.ts',
    route: 'POST /api/deliveries/courier/:id/progress-cod',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/transport/transport.service.ts`, text: 'progressCodStage' }],
  },
  {
    routeFile: 'transport.routes.ts',
    route: 'POST /api/deliveries/courier/:id/settle-cod',
    mechanisms: ['idempotency-key'],
    evidence: [
      { file: `${RT}/transport.routes.ts`, text: 'readClientRequestId' },
      {
        file: `${SVC}/transport/transport.service.ts`,
        text: 'clientRequestId: input.clientRequestId',
      },
    ],
  },
  {
    routeFile: 'transport.routes.ts',
    route: 'POST /api/deliveries/courier/:id/assign',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/transport/transport.service.ts`, text: 'dispatchIssues({' }],
  },
  {
    routeFile: 'transport.routes.ts',
    route: 'POST /api/deliveries/courier/:id/close',
    mechanisms: ['idempotency-key'],
    evidence: [
      { file: `${RT}/transport.routes.ts`, text: 'readClientRequestId' },
      {
        file: `${SVC}/transport/transport.service.ts`,
        text: 'const requestKey = input.clientRequestId',
      },
      { file: 'docs/delivery-logistics-01-migration.sql', text: 'courier_deliveries_request_idx' },
    ],
  },
  {
    routeFile: 'transport.routes.ts',
    route: 'POST /api/deliveries/fleet',
    mechanisms: ['unique-constraint'],
    evidence: [
      {
        file: `${SVC}/transport/transport.service.ts`,
        text: "throw new ConflictError('VEHICLE_PLATE_TAKEN')",
      },
      { file: 'docs/delivery-logistics-01-migration.sql', text: 'delivery_vehicles_plate_idx' },
    ],
  },
  {
    routeFile: 'transport.routes.ts',
    route: 'POST /api/deliveries/fleet/:id/service',
    mechanisms: ['last-write-wins'],
    evidence: [
      { file: `${SVC}/transport/transport.service.ts`, text: 'async recordVehicleService' },
    ],
  },
  {
    routeFile: 'transport.routes.ts',
    route: 'POST /api/deliveries/notes',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${SVC}/transport/transport.service.ts`, text: 'async createDeliveryNote' }],
  },
  {
    routeFile: 'transport.routes.ts',
    route: 'POST /api/deliveries/notes/:id/pod',
    mechanisms: ['check-then-write'],
    evidence: [
      { file: `${SVC}/transport/transport.service.ts`, text: 'pod_recorded_at: recordedAt' },
    ],
  },
  {
    routeFile: 'workspace.routes.ts',
    route: 'POST /api/workspaces/restore',
    mechanisms: ['check-then-write'],
    evidence: [{ file: 'backend/src/routes/workspace.routes.ts', text: 'RESTORE_LOCAL_ONLY' }],
  },
  {
    routeFile: 'workspace.routes.ts',
    route: 'POST /api/workspaces',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/workspace.service.ts`, text: 'async createWorkspace(' }],
  },
  {
    routeFile: 'workspace.routes.ts',
    route: 'PATCH /api/workspaces/:id',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/workspace.service.ts`, text: 'async updateWorkspace(' }],
  },
  {
    routeFile: 'workspace.routes.ts',
    route: 'PATCH /api/workspaces/:id/members/role',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/workspace.service.ts`, text: 'async updateMemberRole(' }],
  },
  {
    routeFile: 'workspace.routes.ts',
    route: 'DELETE /api/workspaces/:id/members/:memberId',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/workspace.service.ts`, text: 'async removeMember(' }],
  },
  {
    routeFile: 'workspace.routes.ts',
    route: 'POST /api/workspaces/:id/leave',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/workspace.service.ts`, text: 'async leaveWorkspace(' }],
  },
  {
    routeFile: 'workspace.routes.ts',
    route: 'POST /api/workspaces/:id/invites',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/workspace.service.ts`, text: 'async createInvite(' }],
  },
  {
    routeFile: 'workspace.routes.ts',
    route: 'POST /api/workspaces/accept-invite',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/workspace.service.ts`, text: 'async acceptInvite(' }],
  },
  {
    routeFile: 'workspace.routes.ts',
    route: 'POST /api/workspaces/:id/members/direct',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/workspace.service.ts`, text: 'async createMemberDirect(' }],
  },
  {
    routeFile: 'workspace.routes.ts',
    route: 'PATCH /api/workspaces/:id/members/suspension',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/workspace.service.ts`, text: 'async setMemberSuspension(' }],
  },
  {
    routeFile: 'workspace.routes.ts',
    route: 'DELETE /api/workspaces/:id/invites/:inviteId',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/workspace.service.ts`, text: 'async cancelInvite(' }],
  },
  {
    routeFile: 'workspace.routes.ts',
    route: 'POST /api/workspaces/:id/brand-assets/:assetType',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/brand-asset.service.ts`, text: 'replaceBrandAsset' }],
  },
  {
    routeFile: 'workspace.routes.ts',
    route: 'DELETE /api/workspaces/:id/brand-assets/:assetType',
    mechanisms: ['check-then-write'],
    evidence: [{ file: `${SVC}/brand-asset.service.ts`, text: 'deleteBrandAsset' }],
  },
  // ─── STEP-B stateless / compute routes on covered files ──────────────────
  {
    routeFile: 'product.routes.ts',
    route: 'POST /api/products/:id/barcode-label',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/product.routes.ts`, text: "'/api/products/:id/barcode-label'" }],
  },
  {
    routeFile: 'quality.routes.ts',
    route: 'POST /api/quality-events/inspect',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/quality.routes.ts`, text: "'/api/quality-events/inspect'" }],
  },
  {
    routeFile: 'repair.routes.ts',
    route: 'POST /api/repair-tickets/imei/check',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/repair.routes.ts`, text: "'/api/repair-tickets/imei/check'" }],
  },
  {
    routeFile: 'transport.routes.ts',
    route: 'POST /api/deliveries/cod/reconcile-batch',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/transport.routes.ts`, text: "'/api/deliveries/cod/reconcile-batch'" },
    ],
  },
  {
    routeFile: 'purchasing.routes.ts',
    route: 'POST /api/purchase-orders/supplier-score',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/purchasing.routes.ts`, text: "'/api/purchase-orders/supplier-score'" },
    ],
  },
  {
    routeFile: 'purchasing.routes.ts',
    route: 'POST /api/purchase-orders/landed-cost-allocate',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/purchasing.routes.ts`, text: "'/api/purchase-orders/landed-cost-allocate'" },
    ],
  },
  // ─── STEP-A / STEP-C stateless / compute routes on covered files ─────────
  {
    routeFile: 'exchange.routes.ts',
    route: 'POST /api/exchange/trade-in/quote',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/exchange.routes.ts`, text: "'/api/exchange/trade-in/quote'" }],
  },
  {
    routeFile: 'exchange.routes.ts',
    route: 'POST /api/fx/kyc/evaluate',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/exchange.routes.ts`, text: "'/api/fx/kyc/evaluate'" }],
  },
  {
    routeFile: 'transport.routes.ts',
    route: 'POST /api/transport/fleet/compliance',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/transport.routes.ts`, text: "'/api/transport/fleet/compliance'" }],
  },
  {
    routeFile: 'accounting.routes.ts',
    route: 'POST /consolidated-summary',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/accounting.routes.ts`, text: "'/consolidated-summary'" }],
  },
  {
    routeFile: 'billing.routes.ts',
    route: 'POST /api/billing/tco-estimate',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/billing.routes.ts`, text: "'/api/billing/tco-estimate'" }],
  },
  {
    routeFile: 'orders.routes.ts',
    route: 'POST /api/orders/table-service/bill-summary',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/orders.routes.ts`, text: "'/api/orders/table-service/bill-summary'" },
    ],
  },
  {
    routeFile: 'orders.routes.ts',
    route: 'POST /api/orders/layaway',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/orders.routes.ts`, text: "'/api/orders/layaway'" }],
  },
  {
    routeFile: 'appointment.routes.ts',
    route: 'POST /api/appointments/waitlist/allocate',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/appointment.routes.ts`, text: "'/api/appointments/waitlist/allocate'" },
    ],
  },
  {
    routeFile: 'appointment.routes.ts',
    route: 'POST /api/appointments/no-show-fee',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/appointment.routes.ts`, text: "'/api/appointments/no-show-fee'" }],
  },
  {
    routeFile: 'workspace.routes.ts',
    route: 'POST /api/workspaces/:id/export-restore-preview',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/workspace.routes.ts`, text: "'/api/workspaces/:id/export-restore-preview'" },
    ],
  },
  {
    routeFile: 'payments.routes.ts',
    route: 'POST /:id/processor-state',
    mechanisms: ['db-function', 'idempotency-key'],
    evidence: [
      { file: `${RT}/payments.routes.ts`, text: "'/:id/processor-state'" },
      { file: `${RT}/payments.routes.ts`, text: "'transition_payment_processor_state'" },
    ],
  },
  {
    routeFile: 'payments.routes.ts',
    route: 'POST /:id/reconcile-settlement',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/payments.routes.ts`, text: "'/:id/reconcile-settlement'" }],
  },
  {
    routeFile: 'accounting.routes.ts',
    route: 'POST /reconcile-cross-core',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/accounting.routes.ts`, text: "'/reconcile-cross-core'" }],
  },
  {
    routeFile: 'vertical-ops.routes.ts',
    route: 'POST /api/vertical-ops',
    mechanisms: ['db-function', 'idempotency-key'],
    evidence: [
      { file: `${SVC}/vertical-ops.service.ts`, text: "rpc('record_vertical_operation'" },
      {
        file: 'docs/specialized-vertical-ops-01-migration.sql',
        text: 'CREATE UNIQUE INDEX IF NOT EXISTS idx_vertical_ops_idemp',
      },
    ],
  },
  {
    routeFile: 'vertical-ops.routes.ts',
    route: 'PATCH /api/vertical-ops/:id',
    mechanisms: ['conditional-update', 'state-idempotent'],
    evidence: [
      { file: `${SVC}/vertical-ops.service.ts`, text: ".eq('workspace_id', tenancy.workspaceId)" },
    ],
  },
  // ─── Restaurant table service (V8 Wave 4) ───────────────────────────────
  // Two waiters, one table: the partial unique index on open sessions is the
  // final word, and `table_session_open` locks the table row before it decides.
  {
    routeFile: 'table-service.routes.ts',
    route: 'POST /api/table-service/tables',
    mechanisms: ['unique-constraint'],
    evidence: [
      {
        file: 'docs/restaurant-tables-01-migration.sql',
        text: 'CREATE UNIQUE INDEX IF NOT EXISTS idx_restaurant_tables_name',
      },
    ],
  },
  {
    routeFile: 'table-service.routes.ts',
    route: 'POST /api/table-service/sessions',
    mechanisms: ['db-function', 'idempotency-key', 'unique-constraint'],
    evidence: [
      { file: `${SVC}/table-service.service.ts`, text: "rpc('table_session_open'" },
      {
        file: 'docs/restaurant-tables-01-migration.sql',
        text: 'CREATE UNIQUE INDEX IF NOT EXISTS idx_table_sessions_open',
      },
    ],
  },
  {
    routeFile: 'table-service.routes.ts',
    route: 'PATCH /api/table-service/sessions/:id',
    mechanisms: ['db-function', 'conditional-update'],
    evidence: [{ file: `${SVC}/table-service.service.ts`, text: "rpc('table_session_advance'" }],
  },
  {
    routeFile: 'table-service.routes.ts',
    route: 'DELETE /api/table-service/sessions/:id',
    mechanisms: ['db-function', 'state-idempotent'],
    evidence: [{ file: `${SVC}/table-service.service.ts`, text: "rpc('table_session_close'" }],
  },
  // ─── Core C10 Engagement Micro-Engines ────────────────────────────────────
  {
    routeFile: 'engagement.routes.ts',
    route: 'PUT /api/settings/engagement',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${RT}/engagement.routes.ts`, text: "'/api/settings/engagement'" }],
  },
  {
    routeFile: 'engagement.routes.ts',
    route: 'PUT /api/engagement/live-pulse',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${RT}/engagement.routes.ts`, text: "'/api/engagement/live-pulse'" }],
  },
  {
    routeFile: 'engagement.routes.ts',
    route: 'POST /api/engagement/visual-approvals',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/engagement.routes.ts`, text: "'/api/engagement/visual-approvals'" }],
  },
  {
    routeFile: 'engagement.routes.ts',
    route: 'POST /api/engagement/notify-me',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/engagement.routes.ts`, text: "'/api/engagement/notify-me'" }],
  },
  {
    routeFile: 'engagement.routes.ts',
    route: 'POST /api/engagement/notify-me/:id/notify',
    mechanisms: ['conditional-update'],
    evidence: [
      { file: `${RT}/engagement.routes.ts`, text: "'/api/engagement/notify-me/:id/notify'" },
    ],
  },
  {
    routeFile: 'engagement.routes.ts',
    route: 'POST /api/engagement/confirmation-cards',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/engagement.routes.ts`, text: "'/api/engagement/confirmation-cards'" },
    ],
  },
  {
    routeFile: 'engagement.routes.ts',
    route: 'POST /api/engagement/confirmation-cards/:id/lock',
    mechanisms: ['conditional-update'],
    evidence: [
      { file: `${RT}/engagement.routes.ts`, text: "'/api/engagement/confirmation-cards/:id/lock'" },
    ],
  },
  {
    routeFile: 'engagement.routes.ts',
    route: 'POST /api/engagement/group-sessions',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/engagement.routes.ts`, text: "'/api/engagement/group-sessions'" }],
  },
  {
    routeFile: 'engagement.routes.ts',
    route: 'POST /api/engagement/peer-links',
    mechanisms: ['last-write-wins'],
    evidence: [{ file: `${RT}/engagement.routes.ts`, text: "'/api/engagement/peer-links'" }],
  },
  {
    routeFile: 'engagement.routes.ts',
    route: 'DELETE /api/engagement/peer-links/:id',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/engagement.routes.ts`, text: "'/api/engagement/peer-links/:id'" }],
  },
  {
    routeFile: 'engagement.routes.ts',
    route: 'POST /api/engagement/peer-links/check',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/engagement.routes.ts`, text: "'/api/engagement/peer-links/check'" }],
  },
  {
    routeFile: 'engagement.routes.ts',
    route: 'POST /api/public/p/:slug/book',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/engagement.routes.ts`, text: "'/api/public/p/:slug/book'" }],
  },
  {
    routeFile: 'engagement.routes.ts',
    route: 'POST /api/public/p/:slug/inquire',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/engagement.routes.ts`, text: "'/api/public/p/:slug/inquire'" }],
  },
  {
    routeFile: 'engagement.routes.ts',
    route: 'POST /api/public/p/:slug/approve/:token',
    mechanisms: ['conditional-update'],
    evidence: [
      { file: `${RT}/engagement.routes.ts`, text: "'/api/public/p/:slug/approve/:token'" },
    ],
  },
  {
    routeFile: 'engagement.routes.ts',
    route: 'POST /api/public/p/:slug/group/:token',
    mechanisms: ['db-function'],
    evidence: [
      { file: `${SVC}/engagement/engagement.service.ts`, text: "rpc('engagement_join_group_buy'" },
    ],
  },
  {
    routeFile: 'engagement.routes.ts',
    route: 'POST /api/public/p/:slug/passport/:token/transfer',
    mechanisms: ['state-idempotent'],
    evidence: [
      {
        file: `${RT}/engagement.routes.ts`,
        text: "'/api/public/p/:slug/passport/:token/transfer'",
      },
    ],
  },
  // ─── Core Ops Extensions ──────────────────────────────────────────────────
  {
    routeFile: 'core-ops-extensions.routes.ts',
    route: 'POST /api/ops/joint-cost/allocate',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/core-ops-extensions.routes.ts`, text: "'/api/ops/joint-cost/allocate'" },
    ],
  },
  {
    routeFile: 'core-ops-extensions.routes.ts',
    route: 'POST /api/ops/cold-storage-logs',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/core-ops-extensions.routes.ts`, text: "'/api/ops/cold-storage-logs'" },
    ],
  },
  {
    routeFile: 'core-ops-extensions.routes.ts',
    route: 'POST /api/ops/checklists',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/core-ops-extensions.routes.ts`, text: "'/api/ops/checklists'" }],
  },
  {
    routeFile: 'core-ops-extensions.routes.ts',
    route: 'POST /api/ops/shelf-labels',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/core-ops-extensions.routes.ts`, text: "'/api/ops/shelf-labels'" }],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/fraud-scan',
    mechanisms: ['state-idempotent'],
    evidence: [{ file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/fraud-scan'" }],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/ifrs16-schedule',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/ifrs16-schedule'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/customs-landed-cost',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/customs-landed-cost'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/ssp-allocate',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/ssp-allocate'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/dropship-route',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/dropship-route'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/transfer-price',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/transfer-price'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/utility-validate',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/utility-validate'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/carbon-scope',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/carbon-scope'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/minority-interest',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/minority-interest'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/allergens-propagate',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/allergens-propagate'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/approval-delay-penalty',
    mechanisms: ['state-idempotent'],
    evidence: [
      {
        file: `${RT}/omega-core-engines.routes.ts`,
        text: "'/api/ops/omega/approval-delay-penalty'",
      },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/reverse-charge-vat',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/reverse-charge-vat'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/tax-jurisdiction',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/tax-jurisdiction'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/asset-revaluation',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/asset-revaluation'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/asset-maintenance-roa',
    mechanisms: ['state-idempotent'],
    evidence: [
      {
        file: `${RT}/omega-core-engines.routes.ts`,
        text: "'/api/ops/omega/asset-maintenance-roa'",
      },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/project-poc',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/project-poc'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/project-evm',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/project-evm'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/project-retainage',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/project-retainage'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/inter-project-billing',
    mechanisms: ['state-idempotent'],
    evidence: [
      {
        file: `${RT}/omega-core-engines.routes.ts`,
        text: "'/api/ops/omega/inter-project-billing'",
      },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/regional-branch-price',
    mechanisms: ['state-idempotent'],
    evidence: [
      {
        file: `${RT}/omega-core-engines.routes.ts`,
        text: "'/api/ops/omega/regional-branch-price'",
      },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/inter-company-loan',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/inter-company-loan'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/branch-stock-rebalance',
    mechanisms: ['state-idempotent'],
    evidence: [
      {
        file: `${RT}/omega-core-engines.routes.ts`,
        text: "'/api/ops/omega/branch-stock-rebalance'",
      },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/wave-picking',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/wave-picking'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/cross-docking',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/cross-docking'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/what-if-simulation',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/what-if-simulation'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/workforce-demand',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/workforce-demand'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/balanced-scorecard',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/balanced-scorecard'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/esg-scorecard',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/esg-scorecard'" },
    ],
  },
  {
    routeFile: 'omega-core-engines.routes.ts',
    route: 'POST /api/ops/omega/hse-compliance',
    mechanisms: ['state-idempotent'],
    evidence: [
      { file: `${RT}/omega-core-engines.routes.ts`, text: "'/api/ops/omega/hse-compliance'" },
    ],
  },
  // ─── Operational calendar (Wave C) ───────────────────────────────────────
  // A client-made id is the idempotency key: an offline retry that carries the
  // same id hits the primary key, and the service returns the row it already
  // has instead of creating a second event.
  {
    routeFile: 'operational-calendar.routes.ts',
    route: 'POST /api/operational-events',
    mechanisms: ['idempotency-key', 'unique-constraint'],
    evidence: [
      {
        file: `${SVC}/operations/operational-calendar.service.ts`,
        text: '...(input.id ? { id: input.id } : {}),',
      },
      {
        file: 'docs/operational-calendar-01-migration.sql',
        text: 'CREATE UNIQUE INDEX IF NOT EXISTS operational_events_source_uniq',
      },
    ],
  },
  // Title/notes/assignee: no money and no stock move; the later edit stands.
  {
    routeFile: 'operational-calendar.routes.ts',
    route: 'PATCH /api/operational-events/:id',
    mechanisms: ['last-write-wins'],
    evidence: [
      {
        file: `${SVC}/operations/operational-calendar.service.ts`,
        text: ".update(payload)\n      .eq('id', id)\n      .eq('workspace_id', ctx.workspaceId)",
      },
    ],
  },
  // The lock is taken inside the function, BEFORE the window is validated, so
  // two managers dragging the same event cannot overwrite each other.
  {
    routeFile: 'operational-calendar.routes.ts',
    route: 'POST /api/operational-events/:id/reschedule',
    mechanisms: ['db-function'],
    evidence: [
      {
        file: `${SVC}/operations/operational-calendar.service.ts`,
        text: "rpc('reschedule_operational_event'",
      },
      {
        file: 'docs/operational-calendar-01-migration.sql',
        text: '   FOR UPDATE;',
      },
    ],
  },
  // Cancelling twice leaves the same state, not a second write.
  {
    routeFile: 'operational-calendar.routes.ts',
    route: 'POST /api/operational-events/:id/cancel',
    mechanisms: ['state-idempotent'],
    evidence: [
      {
        file: `${SVC}/operations/operational-calendar.service.ts`,
        text: ".update({ status: 'cancelled' })",
      },
    ],
  },
  // Soft delete: the row stays, archived_at is set; a repeat sets nothing new.
  {
    routeFile: 'operational-calendar.routes.ts',
    route: 'DELETE /api/operational-events/:id',
    mechanisms: ['state-idempotent'],
    evidence: [
      {
        file: `${SVC}/operations/operational-calendar.service.ts`,
        text: '.update({ archived_at: new Date().toISOString() })',
      },
    ],
  },
]

/** Route files whose every mutating handler must appear above. */
export const COVERED_ROUTE_FILES: readonly string[] = [
  ...new Set(CONCURRENCY_SAFETY_MAP.map((entry) => entry.routeFile)),
]
