// ============================================
// packages/validation/src/schemas/engagement-policy.ts
//
// Core C10 — Customer Engagement & Public Link Policy
// All 10 engagement engine families are OFF and private by default.
// ============================================

import { z } from 'zod'

export const ENGAGEMENT_ENGINE_KEYS = [
  'instant_inquiry',
  'visual_approval',
  'live_pulse',
  'decision_guide',
  'digital_passport',
  'group_consultation',
  'notify_me',
  'confirmation_card',
  'group_buying',
  'peer_trade_network',
] as const

export type EngagementEngineKey = (typeof ENGAGEMENT_ENGINE_KEYS)[number]

export const engagementSettingsSchema = z.object({
  instantInquiry: z.object({
    enabled: z.boolean().default(false),
    priceMode: z.enum(['HIDDEN', 'RANGE', 'EXACT']).default('HIDDEN'),
    phoneGateRequired: z.boolean().default(true),
    hideCostBreakdown: z.literal(true).default(true),
  }),
  visualApproval: z.object({
    enabled: z.boolean().default(false),
    watermarkEnabled: z.boolean().default(true),
    defaultExpiryHours: z.number().int().min(1).max(720).default(24),
    hideInternalPrice: z.literal(true).default(true),
  }),
  livePulse: z.object({
    enabled: z.boolean().default(false),
    displayMode: z.enum(['COLOR_ONLY', 'WAIT_MINUTES']).default('COLOR_ONLY'),
    showAvailability: z.boolean().default(false),
    showWaitingTime: z.boolean().default(false),
    hideExactQuantity: z.boolean().default(true),
    autoDisableOnOverload: z.boolean().default(true),
  }),
  decisionGuide: z.object({
    enabled: z.boolean().default(false),
    filterUnavailableItems: z.boolean().default(true),
    showPrices: z.boolean().default(false),
    maxResults: z.number().int().min(1).max(20).default(3),
  }),
  digitalPassport: z.object({
    enabled: z.boolean().default(false),
    hidePurchasePrice: z.literal(true).default(true),
    showSerialOrBatch: z.boolean().default(true),
    allowOwnershipTransfer: z.boolean().default(false),
  }),
  groupConsultation: z.object({
    enabled: z.boolean().default(false),
    allowVoting: z.boolean().default(false),
    hideIndividualPrices: z.boolean().default(true),
    lockChangesAfterApproval: z.boolean().default(true),
  }),
  notifyMe: z.object({
    enabled: z.boolean().default(false),
    prioritizeVip: z.boolean().default(true),
    showQueuePosition: z.boolean().default(false),
    requestExpiryDays: z.number().int().min(1).max(180).default(30),
    hideIncomingStockQuantity: z.literal(true).default(true),
  }),
  confirmationCard: z.object({
    enabled: z.boolean().default(false),
    showItemizedPrice: z.boolean().default(false),
    attachPaymentCardNumber: z.enum(['OFF', 'MANUAL', 'AUTO']).default('MANUAL'),
    lockAfterCustomerConfirm: z.boolean().default(true),
  }),
  groupBuying: z.object({
    enabled: z.boolean().default(false),
    showParticipantCount: z.boolean().default(false),
    showProgressBarWithoutNames: z.boolean().default(true),
    autoCloseAtCapacity: z.boolean().default(true),
    hideParticipantIdentities: z.literal(true).default(true),
  }),
  peerTradeNetwork: z.object({
    enabled: z.boolean().default(false),
    requireOwnerApproval: z.boolean().default(true),
    availabilityOnlyVisibility: z.boolean().default(true),
    hideInventoryCountAndPrice: z.literal(true).default(true),
    onlineOnlyAccess: z.literal(true).default(true),
  }),
})

export type EngagementSettings = z.infer<typeof engagementSettingsSchema>

export const DEFAULT_ENGAGEMENT_SETTINGS: EngagementSettings = engagementSettingsSchema.parse({
  instantInquiry: {},
  visualApproval: {},
  livePulse: {},
  decisionGuide: {},
  digitalPassport: {},
  groupConsultation: {},
  notifyMe: {},
  confirmationCard: {},
  groupBuying: {},
  peerTradeNetwork: {},
})

export function isEngagementFeatureEnabled(
  settings: EngagementSettings | undefined | null,
  feature: keyof EngagementSettings,
): boolean {
  if (!settings) return false
  return settings[feature]?.enabled === true
}

export interface PublicTokenState {
  revokedAt?: string | null | undefined
  expiresAt?: string | null | undefined
}

export function isPublicTokenValid(
  token: PublicTokenState | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!token) return false
  if (token.revokedAt) return false
  if (!token.expiresAt) return false
  const expiryMs = Date.parse(token.expiresAt)
  if (!Number.isFinite(expiryMs)) return false
  return expiryMs > nowMs
}

export interface InternalApprovalRecord {
  id: string
  title: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED'
  mediaUrls: readonly string[]
  customerPriceMinor: number | null
  purchasePriceMinor?: number | null | undefined
  costPriceMinor?: number | null | undefined
  marginMinor?: number | null | undefined
  internalNotes?: string | null | undefined
  staffOnlyAttachments?: readonly string[] | undefined
}

export interface PublicApprovalProjection {
  id: string
  title: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED'
  mediaUrls: readonly string[]
  customerPriceMinor: number | null
}

/**
 * Strips all internal cost, margin, purchase price, and staff-only fields
 * before projecting an approval record to a public token route.
 */
export function projectPublicApprovalPayload(
  record: InternalApprovalRecord,
  settings: EngagementSettings = DEFAULT_ENGAGEMENT_SETTINGS,
): PublicApprovalProjection {
  return {
    id: record.id,
    title: record.title,
    status: record.status,
    mediaUrls: record.mediaUrls,
    customerPriceMinor: settings.visualApproval.hideInternalPrice
      ? null
      : record.customerPriceMinor,
  }
}

export interface PublicInquiryPriceResult {
  visible: boolean
  mode: 'HIDDEN' | 'RANGE' | 'EXACT'
  exactMinor: number | null
  minMinor: number | null
  maxMinor: number | null
  phoneGateRequired: boolean
}

export function projectPublicInquiryPrice(
  settings: EngagementSettings | undefined | null,
  sellPriceMinor: number | null,
  rangeMinMinor: number | null = null,
  rangeMaxMinor: number | null = null,
): PublicInquiryPriceResult {
  const cfg = settings?.instantInquiry ?? DEFAULT_ENGAGEMENT_SETTINGS.instantInquiry
  if (!cfg.enabled || cfg.priceMode === 'HIDDEN') {
    return {
      visible: false,
      mode: 'HIDDEN',
      exactMinor: null,
      minMinor: null,
      maxMinor: null,
      phoneGateRequired: cfg.phoneGateRequired,
    }
  }
  if (cfg.priceMode === 'RANGE') {
    return {
      visible: true,
      mode: 'RANGE',
      exactMinor: null,
      minMinor: rangeMinMinor ?? sellPriceMinor,
      maxMinor: rangeMaxMinor ?? sellPriceMinor,
      phoneGateRequired: cfg.phoneGateRequired,
    }
  }
  return {
    visible: true,
    mode: 'EXACT',
    exactMinor: sellPriceMinor,
    minMinor: null,
    maxMinor: null,
    phoneGateRequired: cfg.phoneGateRequired,
  }
}

export type LivePulseColor = 'QUIET' | 'MODERATE' | 'BUSY' | 'OFFLINE'

export interface InternalLivePulseState {
  color: LivePulseColor
  waitMinutes: number | null
  remainingCount: number | null
  note?: string | null | undefined
  overloaded?: boolean | undefined
}

export interface PublicLivePulseProjection {
  enabled: boolean
  color: LivePulseColor
  waitMinutes: number | null
  remainingCount: number | null
  note: string | null
}

export function projectLivePulse(
  settings: EngagementSettings | undefined | null,
  state: InternalLivePulseState,
): PublicLivePulseProjection {
  const cfg = settings?.livePulse ?? DEFAULT_ENGAGEMENT_SETTINGS.livePulse
  if (!cfg.enabled || (cfg.autoDisableOnOverload && state.overloaded)) {
    return { enabled: false, color: 'OFFLINE', waitMinutes: null, remainingCount: null, note: null }
  }
  return {
    enabled: true,
    color: state.color,
    waitMinutes:
      cfg.displayMode === 'WAIT_MINUTES' && cfg.showWaitingTime ? state.waitMinutes : null,
    remainingCount: cfg.hideExactQuantity ? null : state.remainingCount,
    note: state.note ?? null,
  }
}

export interface InternalDigitalPassportRecord {
  id: string
  title: string
  serialOrBatch?: string | null | undefined
  purchasePriceMinor?: number | null | undefined
  instructions?: string | null | undefined
  ownerPhoneMasked?: string | null | undefined
}

export interface PublicDigitalPassportProjection {
  id: string
  title: string
  serialOrBatch: string | null
  instructions: string | null
  allowOwnershipTransfer: boolean
}

export function projectDigitalPassport(
  record: InternalDigitalPassportRecord,
  settings: EngagementSettings = DEFAULT_ENGAGEMENT_SETTINGS,
): PublicDigitalPassportProjection {
  const cfg = settings.digitalPassport
  return {
    id: record.id,
    title: record.title,
    serialOrBatch: cfg.showSerialOrBatch ? (record.serialOrBatch ?? null) : null,
    instructions: record.instructions ?? null,
    allowOwnershipTransfer: cfg.enabled && cfg.allowOwnershipTransfer,
  }
}

export interface GroupBasketItem {
  id: string
  label: string
  quantity: number
  unitPriceMinor: number | null
  upVotes: number
  downVotes: number
}

export interface PublicGroupConsultationProjection {
  id: string
  title: string
  allowVoting: boolean
  locked: boolean
  items: readonly GroupBasketItem[]
}

export function projectGroupConsultation(
  id: string,
  title: string,
  hostApproved: boolean,
  items: readonly GroupBasketItem[],
  isPayer: boolean,
  settings: EngagementSettings = DEFAULT_ENGAGEMENT_SETTINGS,
): PublicGroupConsultationProjection {
  const cfg = settings.groupConsultation
  const hideUnit = cfg.hideIndividualPrices && !isPayer
  return {
    id,
    title,
    allowVoting: cfg.enabled && cfg.allowVoting,
    locked: cfg.lockChangesAfterApproval && hostApproved,
    items: items.map((item) => ({
      ...item,
      unitPriceMinor: hideUnit ? null : item.unitPriceMinor,
    })),
  }
}

export interface PublicGroupBuyProjection {
  id: string
  title: string
  capacity: number
  currentCount: number | null
  progressPercent: number
  isClosed: boolean
}

export function projectGroupBuyProgress(
  id: string,
  title: string,
  capacity: number,
  currentCount: number,
  settings: EngagementSettings = DEFAULT_ENGAGEMENT_SETTINGS,
): PublicGroupBuyProjection {
  const cfg = settings.groupBuying
  const safeCap = Math.max(1, capacity)
  const clamped = Math.max(0, Math.min(currentCount, safeCap))
  const isClosed = cfg.autoCloseAtCapacity && clamped >= safeCap
  return {
    id,
    title,
    capacity: safeCap,
    currentCount: cfg.showParticipantCount ? clamped : null,
    progressPercent: cfg.showProgressBarWithoutNames ? Math.round((clamped / safeCap) * 100) : 0,
    isClosed,
  }
}

export interface PublicPeerAvailabilityProjection {
  status: 'AVAILABLE' | 'OUT_OF_STOCK' | 'UNAVAILABLE'
}

export function projectPeerAvailability(
  settings: EngagementSettings | undefined | null,
  linkApprovedAndActive: boolean,
  inStock: boolean,
): PublicPeerAvailabilityProjection {
  const cfg = settings?.peerTradeNetwork ?? DEFAULT_ENGAGEMENT_SETTINGS.peerTradeNetwork
  if (!cfg.enabled || (cfg.requireOwnerApproval && !linkApprovedAndActive)) {
    return { status: 'UNAVAILABLE' }
  }
  return { status: inStock ? 'AVAILABLE' : 'OUT_OF_STOCK' }
}

export const engagementInquiryCreateSchema = z
  .object({
    itemId: z.string().uuid().optional(),
    customerName: z.string().trim().min(1).max(120).optional(),
    customerPhone: z.string().trim().min(5).max(32).optional(),
    budgetMinor: z.number().int().nonnegative().optional(),
    answers: z.record(z.string(), z.string().max(200)).optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict()

export const engagementVisualApprovalCreateSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    mediaUrls: z.array(z.string().trim().min(1).max(1000)).min(1).max(10),
    customerPriceMinor: z.number().int().nonnegative().nullable().optional(),
    purchasePriceMinor: z.number().int().nonnegative().nullable().optional(),
    expiryHours: z.number().int().min(1).max(720).optional(),
  })
  .strict()

export const engagementNotifyMeCreateSchema = z
  .object({
    itemLabel: z.string().trim().min(1).max(200),
    productId: z.string().uuid().optional(),
    customerName: z.string().trim().max(120).optional(),
    customerPhone: z.string().trim().min(5).max(32),
    isVip: z.boolean().optional(),
    expiryDays: z.number().int().min(1).max(180).optional(),
  })
  .strict()

export const engagementConfirmationCardCreateSchema = z
  .object({
    sourceType: z.enum(['VOICE', 'CHAT', 'TEXT']).default('TEXT'),
    rawMessage: z.string().trim().min(1).max(4000),
    customerPhone: z.string().trim().max(32).optional(),
    items: z
      .array(
        z.object({
          label: z.string().trim().min(1).max(200),
          quantity: z.number().positive(),
          unitPriceMinor: z.number().int().nonnegative().nullable().optional(),
        }),
      )
      .min(1)
      .max(100),
    totalMinor: z.number().int().nonnegative(),
  })
  .strict()

export const engagementGroupSessionCreateSchema = z
  .object({
    mode: z.enum(['CONSULTATION', 'GROUP_BUY']),
    title: z.string().trim().min(1).max(200),
    capacity: z.number().int().min(2).max(5000).optional(),
    items: z
      .array(
        z.object({
          id: z.string().trim().min(1).max(64),
          label: z.string().trim().min(1).max(200),
          quantity: z.number().positive(),
          unitPriceMinor: z.number().int().nonnegative().nullable().optional(),
        }),
      )
      .min(1)
      .max(100),
  })
  .strict()

export const engagementPeerLinkCreateSchema = z
  .object({
    peerWorkspaceId: z.string().uuid(),
    peerName: z.string().trim().min(1).max(120),
  })
  .strict()
