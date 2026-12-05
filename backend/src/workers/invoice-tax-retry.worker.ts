// ============================================
// backend/src/workers/invoice-tax-retry.worker.ts
//
// Tax failure auto-retry (owner, 5 Dec 2026 — Part C).
//
// An invoice whose tax could not be frozen at creation carries
// `tax_status = 'failed'` (docs/invoice-tax-status-01-migration.sql). Its ledger
// is already right (it booked the tax derived from the lines); what is missing
// is the frozen snapshot and the breakdown the tax return reads. This pass
// retries them through InvoiceService.retryTax — idempotent — so a tax core
// that was down for a minute does not leave a hole in a tax return.
//
// ⚠️ BOUNDED, like the posting recovery: only failed ones, older than
// SETTLE_MINUTES, younger than WINDOW_DAYS, at most BATCH per pass. One that
// keeps failing is named in `unresolved` every pass — it needs a person (a
// tax rule that cannot evaluate), not more retries.
// ============================================

import { supabase } from '../db'
import InvoiceService from '../services/invoice.service'
import { postingRecoveryContext } from './invoice-posting-recovery.worker'

export const TAX_RETRY = {
  SETTLE_MINUTES: 10,
  WINDOW_DAYS: 30,
  BATCH: 50,
} as const

export interface TaxRetryResult {
  /** The pass could not run (the tax_status column is missing). */
  unavailable: string | null
  candidates: number
  computed: number
  unresolved: Array<{ invoiceId: string; workspaceId: string; detail: string }>
}

export async function runInvoiceTaxRetry(
  now: Date = new Date(),
  service: Pick<InvoiceService, 'retryTax'> = new InvoiceService(),
): Promise<TaxRetryResult> {
  const settledBefore = new Date(now.getTime() - TAX_RETRY.SETTLE_MINUTES * 60_000)
  const windowStart = new Date(now.getTime() - TAX_RETRY.WINDOW_DAYS * 86_400_000)
  const result: TaxRetryResult = { unavailable: null, candidates: 0, computed: 0, unresolved: [] }

  const { data, error } = await supabase
    .from('invoices')
    .select('id, workspace_id')
    .eq('tax_status', 'failed')
    .lt('created_at', settledBefore.toISOString())
    .gte('created_at', windowStart.toISOString())
    .order('created_at', { ascending: true })
    .limit(TAX_RETRY.BATCH)
  if (error) {
    result.unavailable = error.code === '42703' ? 'TAX_STATUS_MISSING' : error.message
    return result
  }

  const rows = (data ?? []) as Array<{ id: string; workspace_id: string }>
  result.candidates = rows.length
  for (const row of rows) {
    try {
      const outcome = await service.retryTax(postingRecoveryContext(row.workspace_id), row.id)
      if (outcome === 'computed') result.computed++
    } catch (err) {
      result.unresolved.push({
        invoiceId: row.id,
        workspaceId: row.workspace_id,
        detail: err instanceof Error ? err.message.slice(0, 200) : 'TAX_RETRY_FAILED',
      })
    }
  }
  return result
}
