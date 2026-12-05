// ============================================
// backend/src/workers/invoice-posting-recovery.worker.ts
//
// Posting completeness (owner, 5 Dec 2026 — Part C, step 1).
//
// An invoice is ONE write (header, items, stock movements, creation payments).
// Its journal is booked right after, by costing → ledger → markPosted. When that
// second half fails, the invoice exists with `document_status` ≠ 'posted' and
// only a replayed request (same key) or a person pressing «post to ledger»
// finished it. A web user who saw an error never replays.
//
// This pass finishes it: the same `postToLedger` → `bookToLedger` path a replay
// and the manual button use — idempotent per document (journal_entries check),
// so running twice, or alongside a replay, books nothing twice.
//
// ⚠️ BOUNDED. Candidates only: sale/purchase, not cancelled, not awaiting
// approval, not posted, total > 0, older than SETTLE_MINUTES (the request that
// created it may still be posting) and younger than WINDOW_DAYS; at most
// BATCH per pass. A document the ledger keeps skipping (a missing account) is
// named in `unresolved` each pass — it needs a person, not more retries.
// ============================================

import { supabase } from '../db'
import InvoiceService from '../services/invoice.service'
import { SYSTEM_ACTOR } from '../services/system-actor'
import { AWAITING_APPROVAL_STATUS } from '../services/workflow/approval-gate.domain'
import type { TenancyContext } from '../services/tenancy.service'

export const POSTING_RECOVERY = {
  SETTLE_MINUTES: 10,
  WINDOW_DAYS: 7,
  BATCH: 50,
} as const

export interface PostingRecoveryResult {
  /** The pass could not run (e.g. the J3 document_status column is missing). */
  unavailable: string | null
  candidates: number
  posted: number
  alreadyPosted: number
  unresolved: Array<{ invoiceId: string; workspaceId: string; status: string; detail: string }>
}

/** The context the recovery acts under: the system, as the workspace owner. */
export function postingRecoveryContext(workspaceId: string): TenancyContext {
  return { workspaceId, userId: SYSTEM_ACTOR, role: 'owner' } as unknown as TenancyContext
}

export async function runInvoicePostingRecovery(
  now: Date = new Date(),
  service: Pick<InvoiceService, 'postToLedger'> = new InvoiceService(),
): Promise<PostingRecoveryResult> {
  const settledBefore = new Date(now.getTime() - POSTING_RECOVERY.SETTLE_MINUTES * 60_000)
  const windowStart = new Date(now.getTime() - POSTING_RECOVERY.WINDOW_DAYS * 86_400_000)

  const { data, error } = await supabase
    .from('invoices')
    .select('id, workspace_id')
    .in('type', ['sale', 'purchase'])
    // The same two statuses bookToLedger refuses — never a second definition.
    .not('status', 'in', `(cancelled,${AWAITING_APPROVAL_STATUS})`)
    .or('document_status.is.null,document_status.eq.draft')
    .gt('total', 0)
    .lt('created_at', settledBefore.toISOString())
    .gte('created_at', windowStart.toISOString())
    .order('created_at', { ascending: true })
    .limit(POSTING_RECOVERY.BATCH)

  const result: PostingRecoveryResult = {
    unavailable: null,
    candidates: 0,
    posted: 0,
    alreadyPosted: 0,
    unresolved: [],
  }
  if (error) {
    // 42703 = no document_status yet (J3 migration not applied): nothing can be
    // told apart, so nothing is touched — and the reason is returned, not hidden.
    result.unavailable = error.code === '42703' ? 'DOCUMENT_STATUS_MISSING' : error.message
    return result
  }

  const rows = (data ?? []) as Array<{ id: string; workspace_id: string }>
  result.candidates = rows.length
  for (const row of rows) {
    try {
      const outcome = await service.postToLedger(row.id, postingRecoveryContext(row.workspace_id))
      if (outcome.status === 'posted') result.posted++
      else if (outcome.status === 'already_posted') result.alreadyPosted++
      else
        result.unresolved.push({
          invoiceId: row.id,
          workspaceId: row.workspace_id,
          status: outcome.status,
          detail:
            outcome.status === 'skipped'
              ? outcome.missing.join(', ')
              : outcome.status === 'not_postable'
                ? outcome.reason
                : '',
        })
    } catch (err) {
      result.unresolved.push({
        invoiceId: row.id,
        workspaceId: row.workspace_id,
        status: 'error',
        detail: err instanceof Error ? err.message.slice(0, 200) : 'POSTING_FAILED',
      })
    }
  }
  return result
}
