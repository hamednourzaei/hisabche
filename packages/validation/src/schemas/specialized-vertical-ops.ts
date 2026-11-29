// ============================================
// packages/validation/src/schemas/specialized-vertical-ops.ts
//
// Single-Core Vertical Operations Validation & Pure Domain Rules
// Covers all 13 specialized business capabilities cleanly without duplicating
// core financial/invoice/ledger tables:
//   room_nights, pharmacy_prescription, pharmacy_dispensing, insurance_claims,
//   optical_prescription, lens_order, laundry_item_tracking,
//   fuel_tank_reconciliation, print_job, travel_booking, supplier_settlement,
//   clinical_record, health_data_access
// ============================================

import { z } from 'zod'
import { uuidSchema } from './common.schema'

export const SPECIALIZED_VERTICAL_CAPABILITIES = [
  'room_nights',
  'pharmacy_prescription',
  'pharmacy_dispensing',
  'insurance_claims',
  'optical_prescription',
  'lens_order',
  'laundry_item_tracking',
  'fuel_tank_reconciliation',
  'print_job',
  'travel_booking',
  'supplier_settlement',
  'clinical_record',
  'health_data_access',
] as const

export type SpecializedVerticalCapability = (typeof SPECIALIZED_VERTICAL_CAPABILITIES)[number]

export const specializedVerticalCapabilitySchema = z.enum(SPECIALIZED_VERTICAL_CAPABILITIES)

export const VERTICAL_OP_STATUSES = [
  'open',
  'in_progress',
  'completed',
  'verified',
  'settled',
  'cancelled',
] as const

export type VerticalOpStatus = (typeof VERTICAL_OP_STATUSES)[number]

export const verticalOpStatusSchema = z.enum(VERTICAL_OP_STATUSES)

export interface VerticalCapabilitySpec {
  readonly key: SpecializedVerticalCapability
  readonly defaultStatus: VerticalOpStatus
  readonly allowedStatuses: readonly VerticalOpStatus[]
  readonly tracksAmount: boolean
  readonly tracksQuantity: boolean
  readonly requiresAccessReason?: boolean
}

export const VERTICAL_CAPABILITY_SPECS: Readonly<
  Record<SpecializedVerticalCapability, VerticalCapabilitySpec>
> = {
  room_nights: {
    key: 'room_nights',
    defaultStatus: 'open',
    allowedStatuses: ['open', 'in_progress', 'completed', 'settled', 'cancelled'],
    tracksAmount: true,
    tracksQuantity: true,
  },
  pharmacy_prescription: {
    key: 'pharmacy_prescription',
    defaultStatus: 'open',
    allowedStatuses: ['open', 'verified', 'completed', 'cancelled'],
    tracksAmount: false,
    tracksQuantity: true,
  },
  pharmacy_dispensing: {
    key: 'pharmacy_dispensing',
    defaultStatus: 'completed',
    allowedStatuses: ['open', 'completed', 'verified', 'cancelled'],
    tracksAmount: true,
    tracksQuantity: true,
  },
  insurance_claims: {
    key: 'insurance_claims',
    defaultStatus: 'open',
    allowedStatuses: ['open', 'in_progress', 'verified', 'settled', 'cancelled'],
    tracksAmount: true,
    tracksQuantity: false,
  },
  optical_prescription: {
    key: 'optical_prescription',
    defaultStatus: 'verified',
    allowedStatuses: ['open', 'verified', 'completed', 'cancelled'],
    tracksAmount: false,
    tracksQuantity: false,
  },
  lens_order: {
    key: 'lens_order',
    defaultStatus: 'open',
    allowedStatuses: ['open', 'in_progress', 'completed', 'cancelled'],
    tracksAmount: true,
    tracksQuantity: true,
  },
  laundry_item_tracking: {
    key: 'laundry_item_tracking',
    defaultStatus: 'open',
    allowedStatuses: ['open', 'in_progress', 'completed', 'settled', 'cancelled'],
    tracksAmount: true,
    tracksQuantity: true,
  },
  fuel_tank_reconciliation: {
    key: 'fuel_tank_reconciliation',
    defaultStatus: 'verified',
    allowedStatuses: ['open', 'verified', 'settled', 'cancelled'],
    tracksAmount: false,
    tracksQuantity: true,
  },
  print_job: {
    key: 'print_job',
    defaultStatus: 'open',
    allowedStatuses: ['open', 'in_progress', 'completed', 'settled', 'cancelled'],
    tracksAmount: true,
    tracksQuantity: true,
  },
  travel_booking: {
    key: 'travel_booking',
    defaultStatus: 'open',
    allowedStatuses: ['open', 'in_progress', 'completed', 'settled', 'cancelled'],
    tracksAmount: true,
    tracksQuantity: true,
  },
  supplier_settlement: {
    key: 'supplier_settlement',
    defaultStatus: 'open',
    allowedStatuses: ['open', 'verified', 'settled', 'cancelled'],
    tracksAmount: true,
    tracksQuantity: false,
  },
  clinical_record: {
    key: 'clinical_record',
    defaultStatus: 'open',
    allowedStatuses: ['open', 'in_progress', 'completed', 'verified'],
    tracksAmount: false,
    tracksQuantity: false,
  },
  health_data_access: {
    key: 'health_data_access',
    defaultStatus: 'verified',
    allowedStatuses: ['verified'],
    tracksAmount: false,
    tracksQuantity: false,
    requiresAccessReason: true,
  },
}

const metadataValueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()])

export const createVerticalOpSchema = z
  .object({
    capabilityKey: specializedVerticalCapabilitySchema,
    referenceCode: z.string().trim().min(1).max(80),
    title: z.string().trim().min(1).max(200),
    partyId: uuidSchema.nullish(),
    relatedRecordId: uuidSchema.nullish(),
    amountMinor: z.number().int().min(0).nullish(),
    currency: z
      .string()
      .trim()
      .min(3)
      .max(6)
      .transform((c) => c.toUpperCase())
      .nullish(),
    quantityMilli: z.number().int().min(0).nullish(),
    status: verticalOpStatusSchema.optional(),
    eventDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    metadata: z.record(z.string().min(1).max(64), metadataValueSchema).optional(),
    clientRequestId: z.string().trim().min(1).max(120).optional(),
  })
  .superRefine((val, ctx) => {
    const spec = VERTICAL_CAPABILITY_SPECS[val.capabilityKey]
    if (val.status && !spec.allowedStatuses.includes(val.status)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['status'],
        message: `Status "${val.status}" is not allowed for capability "${val.capabilityKey}"`,
      })
    }
    if (spec.requiresAccessReason) {
      const reason = val.metadata?.accessReason
      if (typeof reason !== 'string' || reason.trim().length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['metadata', 'accessReason'],
          message: 'Health data access events require an explicit accessReason',
        })
      }
    }
  })

export type CreateVerticalOpInput = z.infer<typeof createVerticalOpSchema>

export const updateVerticalOpStatusSchema = z.object({
  status: verticalOpStatusSchema,
  notes: z.string().trim().max(300).optional(),
})

export type UpdateVerticalOpStatusInput = z.infer<typeof updateVerticalOpStatusSchema>

/** Computes fuel dip reconciliation variance in integer milli-liters (closing - (opening - metered)). */
export function computeFuelVarianceMilli(input: {
  openingDipMilli: number
  closingDipMilli: number
  meteredSalesMilli: number
}): number {
  const expectedClosing = input.openingDipMilli - input.meteredSalesMilli
  return input.closingDipMilli - expectedClosing
}
