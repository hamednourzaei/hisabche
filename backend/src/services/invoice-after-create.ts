// ============================================
// backend/src/services/invoice-after-create.ts
//
// The after-sale side effects as one job (Part C step 1, 5 Dec 2026):
// InvoiceService.scheduleAfterCreate writes it, the job-scheduler plugin runs
// it through InvoiceService.runAfterCreate. The payload is checked here before
// anything acts on it — a job row is data, not a trusted call.
// ============================================

import { z } from 'zod'

export const INVOICE_AFTER_CREATE_JOB = 'INVOICE_AFTER_CREATE'

export interface InvoiceAfterCreate {
  invoiceId: string
  /** The sale's stock movements, to check for a breach below zero; null = not a sale. */
  negativeStock: Array<{ product_id: string; quantity: number }> | null
  /** A purchase that was booked: shelve its goods and refresh buy prices. */
  shelve: boolean
}

export const invoiceAfterCreatePayloadSchema = z.object({
  invoiceId: z.string().uuid(),
  workspaceId: z.string().uuid(),
  userId: z.string().min(1),
  role: z.string().min(1),
  negativeStock: z
    .array(z.object({ product_id: z.string().min(1), quantity: z.number() }))
    .max(1000)
    .nullable(),
  shelve: z.boolean(),
})
