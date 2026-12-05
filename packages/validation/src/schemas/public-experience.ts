// ============================================
// packages/validation/src/schemas/public-experience.ts
//
// Shared Zod contracts for Public Experience:
//   - Shareable Product Showcases (live inventory/price projection, zero internal leaks)
//   - Public Booking Pages & Services (manual | automatic approval, holds, idempotency)
//   - Availability Rules & Exceptions
//   - Shareable Links & QR dispatch
//   - Industry Archetype Defaults (AVAILABLE_OFF_BY_DEFAULT)
// ============================================

import { z } from 'zod'

export const SHOWCASE_STATUSES = ['draft', 'active', 'archived'] as const
export type ShowcaseStatus = (typeof SHOWCASE_STATUSES)[number]

export const SHOWCASE_LAYOUTS = ['grid', 'list', 'menu'] as const
export type ShowcaseLayout = (typeof SHOWCASE_LAYOUTS)[number]

export const STOCK_DISPLAY_MODES = ['none', 'status', 'count'] as const
export type StockDisplayMode = (typeof STOCK_DISPLAY_MODES)[number]

export const BOOKING_CONFIRMATION_MODES = ['manual', 'automatic'] as const
export type BookingConfirmationMode = (typeof BOOKING_CONFIRMATION_MODES)[number]

export const PRICE_DISPLAY_MODES = ['live', 'hidden', 'from'] as const
export type PriceDisplayMode = (typeof PRICE_DISPLAY_MODES)[number]

export const AVAILABILITY_EXCEPTION_TYPES = ['holiday', 'block', 'extra'] as const
export type AvailabilityExceptionType = (typeof AVAILABILITY_EXCEPTION_TYPES)[number]

export const PUBLIC_LINK_TARGET_TYPES = ['showcase', 'booking_page'] as const
export type PublicLinkTargetType = (typeof PUBLIC_LINK_TARGET_TYPES)[number]

export const VISIBILITY_MODES = ['public', 'link_only'] as const
export type VisibilityMode = (typeof VISIBILITY_MODES)[number]

export const PUBLIC_BOOKING_STATUSES = [
  'scheduled',
  'held',
  'pending',
  'confirmed',
  'completed',
  'cancelled',
  'declined',
  'expired',
  'no_show',
] as const
export type PublicBookingStatus = (typeof PUBLIC_BOOKING_STATUSES)[number]

export const PUBLIC_EXPERIENCE_ARCHETYPES = [
  'showcase_first',
  'qr_menu',
  'appointment_first',
  'capacity_booking',
  'quote_only',
  'restricted',
] as const
export type PublicExperienceArchetype = (typeof PUBLIC_EXPERIENCE_ARCHETYPES)[number]

export const slugSchema = z
  .string()
  .trim()
  .min(3)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)

export const showcaseContactCtaSchema = z
  .object({
    phone: z.string().trim().max(32).optional(),
    whatsapp: z.string().trim().max(32).optional(),
    orderEnabled: z.boolean().optional(),
    ctaLabel: z.string().trim().max(80).optional(),
  })
  .strict()

export const createShowcaseSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: slugSchema,
  status: z.enum(SHOWCASE_STATUSES).default('draft'),
  visibilityMode: z.enum(VISIBILITY_MODES).default('public'),
  layout: z.enum(SHOWCASE_LAYOUTS).default('grid'),
  showPrice: z.boolean().default(true),
  stockDisplay: z.enum(STOCK_DISPLAY_MODES).default('status'),
  contactCta: showcaseContactCtaSchema.default({}),
  branchId: z.string().uuid().nullable().optional(),
})

export const updateShowcaseSchema = createShowcaseSchema.partial()

export const showcaseItemInputSchema = z.object({
  productId: z.string().uuid(),
  sortOrder: z.number().int().min(0).default(0),
  categoryOverride: z.string().trim().max(80).nullable().optional(),
  customTitle: z.string().trim().max(160).nullable().optional(),
  customImages: z.array(z.string().trim().max(500)).max(10).default([]),
  priceOverride: z.number().int().nonnegative().nullable().optional(),
})

export const upsertShowcaseItemsSchema = z.object({
  items: z.array(showcaseItemInputSchema).max(500),
})

export const bookingCollectFieldsSchema = z
  .object({
    name: z.boolean().default(true),
    phone: z.boolean().default(true),
    notes: z.boolean().default(true),
  })
  .strict()

export const createBookingPageSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: slugSchema,
  status: z.enum(SHOWCASE_STATUSES).default('draft'),
  visibilityMode: z.enum(VISIBILITY_MODES).default('public'),
  confirmationMode: z.enum(BOOKING_CONFIRMATION_MODES).default('manual'),
  leadTimeMin: z.number().int().min(0).max(43_200).default(60),
  horizonDays: z.number().int().min(1).max(365).default(30),
  holdTtlSec: z.number().int().min(60).max(3600).default(300),
  pendingExpireMin: z.number().int().min(5).max(10_080).default(1440),
  requirePhoneOtp: z.boolean().default(false),
  collectFields: bookingCollectFieldsSchema.default({ name: true, phone: true, notes: true }),
  cancelPolicy: z.string().trim().max(500).nullable().optional(),
  timezone: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .refine(
      (tz) => {
        try {
          Intl.DateTimeFormat(undefined, { timeZone: tz })
          return true
        } catch {
          return false
        }
      },
      { message: 'Invalid IANA timezone identifier' },
    )
    .optional(),
  branchId: z.string().uuid().nullable().optional(),
  // Opt-in contact channels (5 Dec 2026). Stored normalised: WhatsApp digits only,
  // Telegram username without '@'. Null clears. Persian/Arabic digits are folded.
  contactWhatsapp: z
    .string()
    .trim()
    .transform((raw) => foldDigits(raw).replace(/[^0-9]/g, ''))
    .pipe(z.string().regex(/^[0-9]{7,15}$/, 'WhatsApp number: 7–15 digits, with country code'))
    .nullable()
    .optional(),
  contactTelegram: z
    .string()
    .trim()
    .transform((raw) => raw.replace(/^@/, ''))
    .pipe(z.string().regex(/^[A-Za-z0-9_]{5,32}$/, 'Telegram username: 5–32 letters, digits or _'))
    .nullable()
    .optional(),
})

/** Persian (۰–۹) and Arabic-Indic (٠–٩) digits → ASCII. */
function foldDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const code = digit.charCodeAt(0)
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660)
  })
}

export const updateBookingPageSchema = createBookingPageSchema.partial()

export const bookingPageServiceInputSchema = z.object({
  serviceProductId: z.string().uuid(),
  resourceId: z.string().uuid().nullable().optional(),
  durationMin: z.number().int().min(5).max(1440).default(30),
  bufferBeforeMin: z.number().int().min(0).max(240).default(0),
  bufferAfterMin: z.number().int().min(0).max(240).default(0),
  priceDisplay: z.enum(PRICE_DISPLAY_MODES).default('live'),
  allowedStaffIds: z.array(z.string().uuid()).max(100).default([]),
  sortOrder: z.number().int().min(0).default(0),
})

export const upsertBookingPageServicesSchema = z.object({
  services: z.array(bookingPageServiceInputSchema).max(100),
})

export const availabilityRuleInputSchema = z
  .object({
    staffEmployeeId: z.string().uuid().nullable().optional(),
    resourceId: z.string().uuid().nullable().optional(),
    weekday: z.number().int().min(0).max(6),
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(1).max(1440),
    branchId: z.string().uuid().nullable().optional(),
  })
  .refine((v) => v.endMinute > v.startMinute, {
    message: 'endMinute must be greater than startMinute',
  })
  .refine((v) => Boolean(v.staffEmployeeId || v.resourceId), {
    message: 'Either staffEmployeeId or resourceId is required',
  })

export const availabilityExceptionInputSchema = z
  .object({
    staffEmployeeId: z.string().uuid().nullable().optional(),
    resourceId: z.string().uuid().nullable().optional(),
    branchId: z.string().uuid().nullable().optional(),
    startAt: z.string().datetime(),
    endAt: z.string().datetime(),
    type: z.enum(AVAILABILITY_EXCEPTION_TYPES),
    reason: z.string().trim().max(300).nullable().optional(),
  })
  .refine((v) => new Date(v.endAt).getTime() > new Date(v.startAt).getTime(), {
    message: 'endAt must be after startAt',
  })

/** The widest window one public request may ask for: a month view plus its edges. */
export const PUBLIC_SLOTS_MAX_DAYS = 42

export const publicSlotsQuerySchema = z
  .object({
    serviceProductId: z.string().uuid(),
    staffEmployeeId: z.string().uuid().optional(),
    dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  // No unbounded work from an anonymous caller (Part C): one month view at most.
  .refine(
    (q) => {
      const days =
        (Date.parse(`${q.dateTo}T00:00:00Z`) - Date.parse(`${q.dateFrom}T00:00:00Z`)) / 86_400_000
      return Number.isFinite(days) && days >= 0 && days <= PUBLIC_SLOTS_MAX_DAYS
    },
    { message: 'dateTo must be on or after dateFrom and at most 42 days later', path: ['dateTo'] },
  )

export const publicHoldBookingSchema = z.object({
  serviceProductId: z.string().uuid(),
  staffEmployeeId: z.string().uuid().nullable().optional(),
  resourceId: z.string().uuid().nullable().optional(),
  startTime: z.string().datetime(),
  idempotencyKey: z.string().trim().min(8).max(128),
  honeypot: z.string().max(0).optional(),
})

export const publicCreateBookingSchema = z.object({
  serviceProductId: z.string().uuid(),
  staffEmployeeId: z.string().uuid().nullable().optional(),
  resourceId: z.string().uuid().nullable().optional(),
  startTime: z.string().datetime(),
  customerName: z.string().trim().min(1).max(120),
  customerPhone: z.string().trim().min(6).max(32),
  notes: z.string().trim().max(500).optional(),
  otpCode: z.string().trim().min(4).max(10).optional(),
  holdToken: z.string().trim().min(8).max(128).optional(),
  idempotencyKey: z.string().trim().min(8).max(128),
  honeypot: z.string().max(0).optional(),
})

export const publicCancelBookingSchema = z.object({
  reason: z.string().trim().max(300).optional(),
})

export const bookingDecisionSchema = z.object({
  reason: z.string().trim().max(300).optional(),
})

export const createPublicLinkSchema = z.object({
  targetType: z.enum(PUBLIC_LINK_TARGET_TYPES),
  targetId: z.string().uuid(),
  channel: z.enum(['link', 'whatsapp', 'sms', 'qr']).default('link'),
  locale: z.enum(['fa', 'af', 'en']).default('fa'),
  expiresInDays: z.number().int().min(1).max(365).nullable().optional(),
  branchId: z.string().uuid().nullable().optional(),
})

export const sendPublicLinkSchema = z.object({
  recipientPhone: z.string().trim().min(6).max(32),
  channel: z.enum(['whatsapp', 'sms']),
  customMessage: z.string().trim().max(500).optional(),
})

/** Whitelisted public showcase item DTO — strictly omits cost, margin, and internal IDs. */
export const publicShowcaseItemDtoSchema = z.object({
  itemId: z.string().uuid(),
  title: z.string(),
  category: z.string().nullable(),
  images: z.array(z.string()),
  priceMinor: z.number().int().nullable(),
  currency: z.string().nullable(),
  stockStatus: z.enum(['in_stock', 'low_stock', 'out_of_stock', 'hidden']),
  stockCount: z.number().nullable(),
  unit: z.string().nullable(),
  metadata: z
    .object({
      weightGrams: z.number().nullable().optional(),
      purityKarat: z.number().nullable().optional(),
    })
    .optional(),
})

export type PublicShowcaseItemDto = z.infer<typeof publicShowcaseItemDtoSchema>
export type CreateShowcaseInput = z.infer<typeof createShowcaseSchema>
export type UpdateShowcaseInput = z.infer<typeof updateShowcaseSchema>
export type ShowcaseItemInput = z.infer<typeof showcaseItemInputSchema>
export type CreateBookingPageInput = z.infer<typeof createBookingPageSchema>
export type UpdateBookingPageInput = z.infer<typeof updateBookingPageSchema>
export type BookingPageServiceInput = z.infer<typeof bookingPageServiceInputSchema>
export type AvailabilityRuleInput = z.infer<typeof availabilityRuleInputSchema>
export type AvailabilityExceptionInput = z.infer<typeof availabilityExceptionInputSchema>
export type PublicCreateBookingInput = z.infer<typeof publicCreateBookingSchema>
export type CreatePublicLinkInput = z.infer<typeof createPublicLinkSchema>
