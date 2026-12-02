// ============================================
// backend/src/services/engagement/engagement.service.ts
//
// Core C10 — 10 Customer Engagement Micro-Engines Service
// Enforces workspace_id tenancy, owner-toggle default-OFF privacy,
// and atomic group-buy RPC transitions.
// ============================================

import crypto from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  DEFAULT_ENGAGEMENT_SETTINGS,
  engagementSettingsSchema,
  isPublicTokenValid,
  projectDigitalPassport,
  projectGroupBuyProgress,
  projectGroupConsultation,
  projectLivePulse,
  projectPeerAvailability,
  projectPublicApprovalPayload,
  projectPublicInquiryPrice,
  type EngagementSettings,
  type GroupBasketItem,
  type InternalLivePulseState,
} from '@hisabche/validation'
import type { TenancyContext } from '../tenancy.service'
import { supabase } from '../../db'
import {
  applyGroupVote,
  computeDaysExpiryIso,
  computeExpiryIso,
  runDecisionGuideFilter,
  type DecisionGuideCandidate,
} from './engagement.domain'

export class EngagementError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message?: string,
  ) {
    super(message ?? code)
    this.name = 'EngagementError'
  }
}

export interface WorkspaceEngagementRecord {
  workspaceId: string
  slug: string
  settings: EngagementSettings
  livePulseState: InternalLivePulseState
}

export interface InquiryRecord {
  id: string
  workspaceId: string
  itemId: string | null
  customerName: string | null
  customerPhone: string | null
  budgetMinor: number | null
  answers: Record<string, string>
  notes: string | null
  status: 'OPEN' | 'QUOTED' | 'CONVERTED' | 'CLOSED'
  createdAt: string
}

export interface VisualApprovalRecord {
  id: string
  workspaceId: string
  token: string
  title: string
  mediaUrls: string[]
  customerPriceMinor: number | null
  purchasePriceMinor: number | null
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED'
  revisionNote: string | null
  expiresAt: string
  revokedAt: string | null
  decidedAt: string | null
  createdAt: string
}

export interface DemandQueueRecord {
  id: string
  workspaceId: string
  productId: string | null
  itemLabel: string
  customerName: string | null
  customerPhone: string
  isVip: boolean
  status: 'WAITING' | 'NOTIFIED' | 'EXPIRED' | 'FULFILLED'
  expiresAt: string
  notifiedAt: string | null
  createdAt: string
}

export interface GroupSessionRecord {
  id: string
  workspaceId: string
  token: string
  mode: 'CONSULTATION' | 'GROUP_BUY'
  title: string
  capacity: number
  currentCount: number
  hostApproved: boolean
  isClosed: boolean
  items: GroupBasketItem[]
  participantTokens: string[]
  createdAt: string
}

export interface ConfirmationCardRecord {
  id: string
  workspaceId: string
  token: string
  sourceType: 'VOICE' | 'CHAT' | 'TEXT'
  rawMessage: string
  customerPhone: string | null
  items: Array<{ label: string; quantity: number; unitPriceMinor?: number | null | undefined }>
  totalMinor: number
  status: 'DRAFT' | 'CONFIRMED' | 'LOCKED'
  lockedAfterConfirm: boolean
  confirmedAt: string | null
  createdAt: string
}

export interface PeerLinkRecord {
  id: string
  workspaceId: string
  peerWorkspaceId: string
  peerName: string
  status: 'ACTIVE' | 'REVOKED'
  revokedAt: string | null
  createdAt: string
}

function generateToken(): string {
  return crypto.randomBytes(24).toString('hex')
}

export class EngagementService {
  constructor(private readonly db: SupabaseClient | null = supabase) {}

  private requireDb(): SupabaseClient {
    if (!this.db) {
      throw new EngagementError(503, 'ENGAGEMENT_DB_NOT_CONFIGURED')
    }
    return this.db
  }

  async getSettings(tenancy: TenancyContext): Promise<WorkspaceEngagementRecord> {
    const db = this.requireDb()
    const { data, error } = await db
      .from('workspace_engagement_settings')
      .select('workspace_id, slug, settings, live_pulse_state')
      .eq('workspace_id', tenancy.workspaceId)
      .maybeSingle()
    if (error) throw new EngagementError(500, 'ENGAGEMENT_READ_FAILED', error.message)
    if (!data) {
      return {
        workspaceId: tenancy.workspaceId,
        slug: tenancy.workspaceId.slice(0, 8),
        settings: DEFAULT_ENGAGEMENT_SETTINGS,
        livePulseState: { color: 'OFFLINE', waitMinutes: null, remainingCount: null },
      }
    }
    const parsed = engagementSettingsSchema.safeParse(data.settings ?? {})
    return {
      workspaceId: data.workspace_id as string,
      slug: data.slug as string,
      settings: parsed.success ? parsed.data : DEFAULT_ENGAGEMENT_SETTINGS,
      livePulseState: (data.live_pulse_state as InternalLivePulseState | null) ?? {
        color: 'OFFLINE',
        waitMinutes: null,
        remainingCount: null,
      },
    }
  }

  async updateSettings(
    tenancy: TenancyContext,
    slug: string,
    settingsInput: unknown,
  ): Promise<WorkspaceEngagementRecord> {
    const db = this.requireDb()
    const settings = engagementSettingsSchema.parse(settingsInput)
    const cleanSlug = slug.trim().toLowerCase()
    const { data, error } = await db
      .from('workspace_engagement_settings')
      .upsert(
        {
          workspace_id: tenancy.workspaceId,
          slug: cleanSlug,
          settings,
          updated_by: tenancy.userId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'workspace_id' },
      )
      .select('workspace_id, slug, settings, live_pulse_state')
      .single()
    if (error) throw new EngagementError(400, 'ENGAGEMENT_SETTINGS_UPDATE_FAILED', error.message)
    return {
      workspaceId: data.workspace_id as string,
      slug: data.slug as string,
      settings: engagementSettingsSchema.parse(data.settings),
      livePulseState: (data.live_pulse_state as InternalLivePulseState | null) ?? {
        color: 'OFFLINE',
        waitMinutes: null,
        remainingCount: null,
      },
    }
  }

  async updateLivePulse(
    tenancy: TenancyContext,
    state: InternalLivePulseState,
  ): Promise<WorkspaceEngagementRecord> {
    const db = this.requireDb()
    const current = await this.getSettings(tenancy)
    const { data, error } = await db
      .from('workspace_engagement_settings')
      .upsert(
        {
          workspace_id: tenancy.workspaceId,
          slug: current.slug,
          settings: current.settings,
          live_pulse_state: state,
          updated_by: tenancy.userId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'workspace_id' },
      )
      .select('workspace_id, slug, settings, live_pulse_state')
      .single()
    if (error) throw new EngagementError(500, 'LIVE_PULSE_UPDATE_FAILED', error.message)
    return {
      workspaceId: data.workspace_id as string,
      slug: data.slug as string,
      settings: engagementSettingsSchema.parse(data.settings),
      livePulseState: data.live_pulse_state as InternalLivePulseState,
    }
  }

  async getOverview(tenancy: TenancyContext) {
    const [config, inquiries, approvals, notifyMe, cards, groups, peers] = await Promise.all([
      this.getSettings(tenancy),
      this.listInquiries(tenancy),
      this.listVisualApprovals(tenancy),
      this.listNotifyMe(tenancy),
      this.listConfirmationCards(tenancy),
      this.listGroupSessions(tenancy),
      this.listPeerLinks(tenancy),
    ])
    return {
      slug: config.slug,
      settings: config.settings,
      livePulseState: config.livePulseState,
      counts: {
        inquiries: inquiries.length,
        visualApprovals: approvals.length,
        notifyMe: notifyMe.length,
        confirmationCards: cards.length,
        groupSessions: groups.length,
        peerLinks: peers.filter((p) => p.status === 'ACTIVE').length,
      },
    }
  }

  async listInquiries(tenancy: TenancyContext): Promise<InquiryRecord[]> {
    const db = this.requireDb()
    const { data, error } = await db
      .from('engagement_inquiries')
      .select('*')
      .eq('workspace_id', tenancy.workspaceId)
      .order('created_at', { ascending: false })
      .limit(200)
    if (error) throw new EngagementError(500, 'INQUIRIES_READ_FAILED', error.message)
    return (data ?? []).map((r) => ({
      id: r.id as string,
      workspaceId: r.workspace_id as string,
      itemId: (r.item_id as string | null) ?? null,
      customerName: (r.customer_name as string | null) ?? null,
      customerPhone: (r.customer_phone as string | null) ?? null,
      budgetMinor: (r.budget_minor as number | null) ?? null,
      answers: (r.answers as Record<string, string> | null) ?? {},
      notes: (r.notes as string | null) ?? null,
      status: r.status as InquiryRecord['status'],
      createdAt: r.created_at as string,
    }))
  }

  async listVisualApprovals(tenancy: TenancyContext): Promise<VisualApprovalRecord[]> {
    const db = this.requireDb()
    const { data, error } = await db
      .from('engagement_visual_approvals')
      .select('*')
      .eq('workspace_id', tenancy.workspaceId)
      .order('created_at', { ascending: false })
      .limit(200)
    if (error) throw new EngagementError(500, 'APPROVALS_READ_FAILED', error.message)
    return (data ?? []).map((r) => this.mapApproval(r))
  }

  async createVisualApproval(
    tenancy: TenancyContext,
    input: {
      title: string
      mediaUrls: string[]
      customerPriceMinor?: number | null | undefined
      purchasePriceMinor?: number | null | undefined
      expiryHours?: number | undefined
    },
  ): Promise<VisualApprovalRecord> {
    const db = this.requireDb()
    const config = await this.getSettings(tenancy)
    const hours = input.expiryHours ?? config.settings.visualApproval.defaultExpiryHours
    const { data, error } = await db
      .from('engagement_visual_approvals')
      .insert({
        workspace_id: tenancy.workspaceId,
        token: generateToken(),
        title: input.title,
        media_urls: input.mediaUrls,
        customer_price_minor: input.customerPriceMinor ?? null,
        purchase_price_minor: input.purchasePriceMinor ?? null,
        status: 'PENDING',
        expires_at: computeExpiryIso(hours),
        created_by: tenancy.userId,
      })
      .select('*')
      .single()
    if (error) throw new EngagementError(500, 'APPROVAL_CREATE_FAILED', error.message)
    return this.mapApproval(data)
  }

  async listNotifyMe(tenancy: TenancyContext): Promise<DemandQueueRecord[]> {
    const db = this.requireDb()
    const { data, error } = await db
      .from('engagement_demand_queue')
      .select('*')
      .eq('workspace_id', tenancy.workspaceId)
      .order('is_vip', { ascending: false })
      .order('created_at', { ascending: true })
      .limit(200)
    if (error) throw new EngagementError(500, 'NOTIFY_ME_READ_FAILED', error.message)
    return (data ?? []).map((r) => this.mapDemand(r))
  }

  async createNotifyMe(
    tenancy: TenancyContext,
    input: {
      itemLabel: string
      productId?: string | undefined
      customerName?: string | undefined
      customerPhone: string
      isVip?: boolean | undefined
      expiryDays?: number | undefined
    },
  ): Promise<DemandQueueRecord> {
    const db = this.requireDb()
    const config = await this.getSettings(tenancy)
    const days = input.expiryDays ?? config.settings.notifyMe.requestExpiryDays
    const { data, error } = await db
      .from('engagement_demand_queue')
      .insert({
        workspace_id: tenancy.workspaceId,
        product_id: input.productId ?? null,
        item_label: input.itemLabel,
        customer_name: input.customerName ?? null,
        customer_phone: input.customerPhone,
        is_vip: input.isVip ?? false,
        status: 'WAITING',
        expires_at: computeDaysExpiryIso(days),
      })
      .select('*')
      .single()
    if (error) throw new EngagementError(500, 'NOTIFY_ME_CREATE_FAILED', error.message)
    return this.mapDemand(data)
  }

  async markNotifyMeNotified(tenancy: TenancyContext, id: string): Promise<DemandQueueRecord> {
    const db = this.requireDb()
    const { data, error } = await db
      .from('engagement_demand_queue')
      .update({ status: 'NOTIFIED', notified_at: new Date().toISOString() })
      .eq('id', id)
      .eq('workspace_id', tenancy.workspaceId)
      .select('*')
      .maybeSingle()
    if (error) throw new EngagementError(500, 'NOTIFY_ME_UPDATE_FAILED', error.message)
    if (!data) throw new EngagementError(404, 'NOTIFY_ME_NOT_FOUND')
    return this.mapDemand(data)
  }

  async listConfirmationCards(tenancy: TenancyContext): Promise<ConfirmationCardRecord[]> {
    const db = this.requireDb()
    const { data, error } = await db
      .from('engagement_chat_confirm_cards')
      .select('*')
      .eq('workspace_id', tenancy.workspaceId)
      .order('created_at', { ascending: false })
      .limit(200)
    if (error) throw new EngagementError(500, 'CONFIRMATION_CARDS_READ_FAILED', error.message)
    return (data ?? []).map((r) => this.mapCard(r))
  }

  async createConfirmationCard(
    tenancy: TenancyContext,
    input: {
      sourceType: 'VOICE' | 'CHAT' | 'TEXT'
      rawMessage: string
      customerPhone?: string | undefined
      items: Array<{ label: string; quantity: number; unitPriceMinor?: number | null | undefined }>
      totalMinor: number
    },
  ): Promise<ConfirmationCardRecord> {
    const db = this.requireDb()
    const config = await this.getSettings(tenancy)
    const { data, error } = await db
      .from('engagement_chat_confirm_cards')
      .insert({
        workspace_id: tenancy.workspaceId,
        token: generateToken(),
        source_type: input.sourceType,
        raw_message: input.rawMessage,
        customer_phone: input.customerPhone ?? null,
        items: input.items,
        total_minor: input.totalMinor,
        status: 'DRAFT',
        locked_after_confirm: config.settings.confirmationCard.lockAfterCustomerConfirm,
        created_by: tenancy.userId,
      })
      .select('*')
      .single()
    if (error) throw new EngagementError(500, 'CONFIRMATION_CARD_CREATE_FAILED', error.message)
    return this.mapCard(data)
  }

  async lockConfirmationCard(tenancy: TenancyContext, id: string): Promise<ConfirmationCardRecord> {
    const db = this.requireDb()
    const { data, error } = await db
      .from('engagement_chat_confirm_cards')
      .update({ status: 'LOCKED', confirmed_at: new Date().toISOString() })
      .eq('id', id)
      .eq('workspace_id', tenancy.workspaceId)
      .select('*')
      .maybeSingle()
    if (error) throw new EngagementError(500, 'CONFIRMATION_CARD_LOCK_FAILED', error.message)
    if (!data) throw new EngagementError(404, 'CONFIRMATION_CARD_NOT_FOUND')
    return this.mapCard(data)
  }

  async listGroupSessions(tenancy: TenancyContext): Promise<GroupSessionRecord[]> {
    const db = this.requireDb()
    const { data, error } = await db
      .from('engagement_group_sessions')
      .select('*')
      .eq('workspace_id', tenancy.workspaceId)
      .order('created_at', { ascending: false })
      .limit(200)
    if (error) throw new EngagementError(500, 'GROUP_SESSIONS_READ_FAILED', error.message)
    return (data ?? []).map((r) => this.mapGroup(r))
  }

  async createGroupSession(
    tenancy: TenancyContext,
    input: {
      mode: 'CONSULTATION' | 'GROUP_BUY'
      title: string
      capacity?: number | undefined
      items: Array<{
        id: string
        label: string
        quantity: number
        unitPriceMinor?: number | null | undefined
      }>
    },
  ): Promise<GroupSessionRecord> {
    const db = this.requireDb()
    const normalizedItems: GroupBasketItem[] = input.items.map((item) => ({
      id: item.id,
      label: item.label,
      quantity: item.quantity,
      unitPriceMinor: item.unitPriceMinor ?? null,
      upVotes: 0,
      downVotes: 0,
    }))
    const { data, error } = await db
      .from('engagement_group_sessions')
      .insert({
        workspace_id: tenancy.workspaceId,
        token: generateToken(),
        mode: input.mode,
        title: input.title,
        capacity: input.capacity ?? 10,
        current_count: 0,
        host_approved: false,
        is_closed: false,
        items: normalizedItems,
        participant_tokens: [],
        created_by: tenancy.userId,
      })
      .select('*')
      .single()
    if (error) throw new EngagementError(500, 'GROUP_SESSION_CREATE_FAILED', error.message)
    return this.mapGroup(data)
  }

  async listPeerLinks(tenancy: TenancyContext): Promise<PeerLinkRecord[]> {
    const db = this.requireDb()
    const { data, error } = await db
      .from('engagement_peer_links')
      .select('*')
      .eq('workspace_id', tenancy.workspaceId)
      .order('created_at', { ascending: false })
      .limit(200)
    if (error) throw new EngagementError(500, 'PEER_LINKS_READ_FAILED', error.message)
    return (data ?? []).map((r) => this.mapPeer(r))
  }

  async createPeerLink(
    tenancy: TenancyContext,
    input: { peerWorkspaceId: string; peerName: string },
  ): Promise<PeerLinkRecord> {
    if (input.peerWorkspaceId === tenancy.workspaceId) {
      throw new EngagementError(400, 'PEER_SELF_LINK_FORBIDDEN')
    }
    const db = this.requireDb()
    const { data, error } = await db
      .from('engagement_peer_links')
      .upsert(
        {
          workspace_id: tenancy.workspaceId,
          peer_workspace_id: input.peerWorkspaceId,
          peer_name: input.peerName,
          status: 'ACTIVE',
          revoked_at: null,
          created_by: tenancy.userId,
        },
        { onConflict: 'workspace_id,peer_workspace_id' },
      )
      .select('*')
      .single()
    if (error) throw new EngagementError(500, 'PEER_LINK_CREATE_FAILED', error.message)
    return this.mapPeer(data)
  }

  async revokePeerLink(tenancy: TenancyContext, id: string): Promise<PeerLinkRecord> {
    const db = this.requireDb()
    const { data, error } = await db
      .from('engagement_peer_links')
      .update({ status: 'REVOKED', revoked_at: new Date().toISOString() })
      .eq('id', id)
      .eq('workspace_id', tenancy.workspaceId)
      .select('*')
      .maybeSingle()
    if (error) throw new EngagementError(500, 'PEER_LINK_REVOKE_FAILED', error.message)
    if (!data) throw new EngagementError(404, 'PEER_LINK_NOT_FOUND')
    return this.mapPeer(data)
  }

  async checkPeerAvailability(tenancy: TenancyContext, peerWorkspaceId: string, inStock: boolean) {
    const db = this.requireDb()
    const config = await this.getSettings(tenancy)
    const { data } = await db
      .from('engagement_peer_links')
      .select('status')
      .eq('workspace_id', tenancy.workspaceId)
      .eq('peer_workspace_id', peerWorkspaceId)
      .maybeSingle()
    const active = data?.status === 'ACTIVE'
    return projectPeerAvailability(config.settings, active, inStock)
  }

  // ─── Public Portal Methods (/api/public/p/:slug/*) ────────────────────────

  private async getBySlug(slug: string): Promise<WorkspaceEngagementRecord> {
    const db = this.requireDb()
    const { data, error } = await db
      .from('workspace_engagement_settings')
      .select('workspace_id, slug, settings, live_pulse_state')
      .eq('slug', slug.trim().toLowerCase())
      .maybeSingle()
    if (error) throw new EngagementError(500, 'PUBLIC_PORTAL_READ_FAILED', error.message)
    if (!data) throw new EngagementError(404, 'PUBLIC_PORTAL_NOT_FOUND')
    const parsed = engagementSettingsSchema.safeParse(data.settings ?? {})
    return {
      workspaceId: data.workspace_id as string,
      slug: data.slug as string,
      settings: parsed.success ? parsed.data : DEFAULT_ENGAGEMENT_SETTINGS,
      livePulseState: (data.live_pulse_state as InternalLivePulseState | null) ?? {
        color: 'OFFLINE',
        waitMinutes: null,
        remainingCount: null,
      },
    }
  }

  async getPublicPortalHome(slug: string) {
    const ws = await this.getBySlug(slug)
    return {
      slug: ws.slug,
      livePulse: projectLivePulse(ws.settings, ws.livePulseState),
      features: {
        instantInquiry: ws.settings.instantInquiry.enabled,
        decisionGuide: ws.settings.decisionGuide.enabled,
        groupBuying: ws.settings.groupBuying.enabled,
        notifyMe: ws.settings.notifyMe.enabled,
      },
    }
  }

  async submitPublicInquiry(
    slug: string,
    input: {
      itemId?: string | undefined
      customerName?: string | undefined
      customerPhone?: string | undefined
      budgetMinor?: number | undefined
      answers?: Record<string, string> | undefined
      notes?: string | undefined
      candidates?: readonly DecisionGuideCandidate[] | undefined
      sellPriceMinor?: number | null | undefined
    },
  ) {
    const ws = await this.getBySlug(slug)
    const cfg = ws.settings.instantInquiry
    const guideCfg = ws.settings.decisionGuide
    if (!cfg.enabled && !guideCfg.enabled) {
      throw new EngagementError(403, 'ENGAGEMENT_FEATURE_DISABLED')
    }
    if (cfg.enabled && cfg.phoneGateRequired && !input.customerPhone) {
      throw new EngagementError(400, 'PHONE_REQUIRED_FOR_INQUIRY')
    }

    const db = this.requireDb()
    const { data, error } = await db
      .from('engagement_inquiries')
      .insert({
        workspace_id: ws.workspaceId,
        item_id: input.itemId ?? null,
        customer_name: input.customerName ?? null,
        customer_phone: input.customerPhone ?? null,
        budget_minor: input.budgetMinor ?? null,
        answers: input.answers ?? {},
        notes: input.notes ?? null,
        status: 'OPEN',
      })
      .select('id, created_at')
      .single()
    if (error) throw new EngagementError(500, 'PUBLIC_INQUIRY_FAILED', error.message)

    const price = projectPublicInquiryPrice(ws.settings, input.sellPriceMinor ?? null)
    const recommendations =
      guideCfg.enabled && input.candidates
        ? runDecisionGuideFilter(input.candidates, input.answers ?? {}, ws.settings)
        : []

    return {
      inquiryId: data.id as string,
      createdAt: data.created_at as string,
      price,
      recommendations,
    }
  }

  async getPublicApproval(slug: string, token: string) {
    const ws = await this.getBySlug(slug)
    if (!ws.settings.visualApproval.enabled) {
      throw new EngagementError(403, 'ENGAGEMENT_FEATURE_DISABLED')
    }
    const db = this.requireDb()
    const { data, error } = await db
      .from('engagement_visual_approvals')
      .select('*')
      .eq('workspace_id', ws.workspaceId)
      .eq('token', token)
      .maybeSingle()
    if (error) throw new EngagementError(500, 'PUBLIC_APPROVAL_READ_FAILED', error.message)
    if (!data) throw new EngagementError(404, 'APPROVAL_NOT_FOUND')
    const rec = this.mapApproval(data)
    if (!isPublicTokenValid({ expiresAt: rec.expiresAt, revokedAt: rec.revokedAt })) {
      throw new EngagementError(404, 'APPROVAL_TOKEN_EXPIRED')
    }
    return projectPublicApprovalPayload(
      {
        id: rec.id,
        title: rec.title,
        status: rec.status,
        mediaUrls: rec.mediaUrls,
        customerPriceMinor: rec.customerPriceMinor,
        purchasePriceMinor: rec.purchasePriceMinor,
      },
      ws.settings,
    )
  }

  async decidePublicApproval(
    slug: string,
    token: string,
    decision: 'APPROVED' | 'REVISION_REQUESTED',
    revisionNote?: string | undefined,
  ) {
    const existing = await this.getPublicApproval(slug, token)
    const ws = await this.getBySlug(slug)
    const db = this.requireDb()
    const { data, error } = await db
      .from('engagement_visual_approvals')
      .update({
        status: decision,
        revision_note: revisionNote ?? null,
        decided_at: new Date().toISOString(),
      })
      .eq('id', existing.id)
      .eq('workspace_id', ws.workspaceId)
      .select('*')
      .single()
    if (error) throw new EngagementError(500, 'PUBLIC_APPROVAL_DECIDE_FAILED', error.message)
    const rec = this.mapApproval(data)
    return projectPublicApprovalPayload(
      {
        id: rec.id,
        title: rec.title,
        status: rec.status,
        mediaUrls: rec.mediaUrls,
        customerPriceMinor: rec.customerPriceMinor,
      },
      ws.settings,
    )
  }

  async getPublicGroup(slug: string, token: string, isPayer: boolean = false) {
    const ws = await this.getBySlug(slug)
    const db = this.requireDb()
    const { data, error } = await db
      .from('engagement_group_sessions')
      .select('*')
      .eq('workspace_id', ws.workspaceId)
      .eq('token', token)
      .maybeSingle()
    if (error) throw new EngagementError(500, 'PUBLIC_GROUP_READ_FAILED', error.message)
    if (!data) throw new EngagementError(404, 'GROUP_SESSION_NOT_FOUND')
    const rec = this.mapGroup(data)

    if (rec.mode === 'GROUP_BUY') {
      if (!ws.settings.groupBuying.enabled) {
        throw new EngagementError(403, 'ENGAGEMENT_FEATURE_DISABLED')
      }
      return {
        mode: 'GROUP_BUY' as const,
        projection: projectGroupBuyProgress(
          rec.id,
          rec.title,
          rec.capacity,
          rec.currentCount,
          ws.settings,
        ),
      }
    }

    if (!ws.settings.groupConsultation.enabled) {
      throw new EngagementError(403, 'ENGAGEMENT_FEATURE_DISABLED')
    }
    return {
      mode: 'CONSULTATION' as const,
      projection: projectGroupConsultation(
        rec.id,
        rec.title,
        rec.hostApproved,
        rec.items,
        isPayer,
        ws.settings,
      ),
    }
  }

  async actPublicGroup(
    slug: string,
    token: string,
    input: {
      action: 'VOTE' | 'JOIN'
      itemId?: string | undefined
      vote?: 'UP' | 'DOWN' | undefined
      participantToken?: string | undefined
    },
  ) {
    const ws = await this.getBySlug(slug)
    const db = this.requireDb()
    const { data: sessionRow, error } = await db
      .from('engagement_group_sessions')
      .select('*')
      .eq('workspace_id', ws.workspaceId)
      .eq('token', token)
      .maybeSingle()
    if (error) throw new EngagementError(500, 'PUBLIC_GROUP_ACT_FAILED', error.message)
    if (!sessionRow) throw new EngagementError(404, 'GROUP_SESSION_NOT_FOUND')
    const rec = this.mapGroup(sessionRow)

    if (input.action === 'JOIN') {
      if (rec.mode !== 'GROUP_BUY' || !ws.settings.groupBuying.enabled) {
        throw new EngagementError(403, 'ENGAGEMENT_FEATURE_DISABLED')
      }
      const pToken = input.participantToken ?? generateToken()
      const { data: rpcData, error: rpcErr } = await db.rpc('engagement_join_group_buy', {
        p_session_id: rec.id,
        p_participant_token: pToken,
      })
      if (rpcErr) {
        if (rpcErr.message.includes('GROUP_BUY_FULL')) {
          throw new EngagementError(409, 'GROUP_BUY_FULL')
        }
        throw new EngagementError(500, 'GROUP_BUY_JOIN_FAILED', rpcErr.message)
      }
      const row = Array.isArray(rpcData) ? rpcData[0] : rpcData
      return {
        mode: 'GROUP_BUY' as const,
        projection: projectGroupBuyProgress(
          rec.id,
          rec.title,
          Number(row?.capacity ?? rec.capacity),
          Number(row?.current_count ?? rec.currentCount),
          ws.settings,
        ),
      }
    }

    if (rec.mode !== 'CONSULTATION' || !ws.settings.groupConsultation.enabled) {
      throw new EngagementError(403, 'ENGAGEMENT_FEATURE_DISABLED')
    }
    if (!ws.settings.groupConsultation.allowVoting) {
      throw new EngagementError(403, 'GROUP_VOTING_DISABLED')
    }
    if (ws.settings.groupConsultation.lockChangesAfterApproval && rec.hostApproved) {
      throw new EngagementError(409, 'GROUP_CONSULTATION_LOCKED')
    }
    if (!input.itemId || !input.vote) {
      throw new EngagementError(400, 'INVALID_VOTE_PAYLOAD')
    }
    const updatedItems = applyGroupVote(rec.items, input.itemId, input.vote)
    const { error: updErr } = await db
      .from('engagement_group_sessions')
      .update({ items: updatedItems })
      .eq('id', rec.id)
      .eq('workspace_id', ws.workspaceId)
    if (updErr) throw new EngagementError(500, 'GROUP_VOTE_FAILED', updErr.message)
    return {
      mode: 'CONSULTATION' as const,
      projection: projectGroupConsultation(
        rec.id,
        rec.title,
        rec.hostApproved,
        updatedItems,
        false,
        ws.settings,
      ),
    }
  }

  async getPublicPassport(slug: string, token: string) {
    const ws = await this.getBySlug(slug)
    if (!ws.settings.digitalPassport.enabled) {
      throw new EngagementError(403, 'ENGAGEMENT_FEATURE_DISABLED')
    }
    const db = this.requireDb()
    const { data, error } = await db
      .from('engagement_public_links')
      .select('id, target_id, expires_at, revoked_at')
      .eq('workspace_id', ws.workspaceId)
      .eq('engine_key', 'digital_passport')
      .eq('token', token)
      .maybeSingle()
    if (error) throw new EngagementError(500, 'PUBLIC_PASSPORT_READ_FAILED', error.message)
    if (!data) throw new EngagementError(404, 'PASSPORT_NOT_FOUND')
    if (
      !isPublicTokenValid({
        expiresAt: data.expires_at as string,
        revokedAt: (data.revoked_at as string | null) ?? null,
      })
    ) {
      throw new EngagementError(404, 'PASSPORT_TOKEN_EXPIRED')
    }
    return projectDigitalPassport(
      {
        id: data.id as string,
        title: `Passport #${(data.target_id as string | null)?.slice(0, 8) ?? (data.id as string).slice(0, 8)}`,
        serialOrBatch: (data.target_id as string | null) ?? null,
        purchasePriceMinor: null,
      },
      ws.settings,
    )
  }

  async transferPublicPassport(slug: string, token: string, newOwnerPhone: string) {
    const ws = await this.getBySlug(slug)
    if (
      !ws.settings.digitalPassport.enabled ||
      !ws.settings.digitalPassport.allowOwnershipTransfer
    ) {
      throw new EngagementError(403, 'OWNERSHIP_TRANSFER_DISABLED')
    }
    const passport = await this.getPublicPassport(slug, token)
    return {
      passportId: passport.id,
      transferredToMasked: newOwnerPhone.slice(-4).padStart(newOwnerPhone.length, '*'),
      status: 'TRANSFER_REQUESTED' as const,
    }
  }

  private mapApproval(r: Record<string, unknown>): VisualApprovalRecord {
    return {
      id: r.id as string,
      workspaceId: r.workspace_id as string,
      token: r.token as string,
      title: r.title as string,
      mediaUrls: (r.media_urls as string[] | null) ?? [],
      customerPriceMinor: (r.customer_price_minor as number | null) ?? null,
      purchasePriceMinor: (r.purchase_price_minor as number | null) ?? null,
      status: r.status as VisualApprovalRecord['status'],
      revisionNote: (r.revision_note as string | null) ?? null,
      expiresAt: r.expires_at as string,
      revokedAt: (r.revoked_at as string | null) ?? null,
      decidedAt: (r.decided_at as string | null) ?? null,
      createdAt: r.created_at as string,
    }
  }

  private mapDemand(r: Record<string, unknown>): DemandQueueRecord {
    return {
      id: r.id as string,
      workspaceId: r.workspace_id as string,
      productId: (r.product_id as string | null) ?? null,
      itemLabel: r.item_label as string,
      customerName: (r.customer_name as string | null) ?? null,
      customerPhone: r.customer_phone as string,
      isVip: Boolean(r.is_vip),
      status: r.status as DemandQueueRecord['status'],
      expiresAt: r.expires_at as string,
      notifiedAt: (r.notified_at as string | null) ?? null,
      createdAt: r.created_at as string,
    }
  }

  private mapGroup(r: Record<string, unknown>): GroupSessionRecord {
    return {
      id: r.id as string,
      workspaceId: r.workspace_id as string,
      token: r.token as string,
      mode: r.mode as GroupSessionRecord['mode'],
      title: r.title as string,
      capacity: Number(r.capacity ?? 10),
      currentCount: Number(r.current_count ?? 0),
      hostApproved: Boolean(r.host_approved),
      isClosed: Boolean(r.is_closed),
      items: (r.items as GroupBasketItem[] | null) ?? [],
      participantTokens: (r.participant_tokens as string[] | null) ?? [],
      createdAt: r.created_at as string,
    }
  }

  private mapCard(r: Record<string, unknown>): ConfirmationCardRecord {
    return {
      id: r.id as string,
      workspaceId: r.workspace_id as string,
      token: r.token as string,
      sourceType: r.source_type as ConfirmationCardRecord['sourceType'],
      rawMessage: r.raw_message as string,
      customerPhone: (r.customer_phone as string | null) ?? null,
      items: (r.items as ConfirmationCardRecord['items'] | null) ?? [],
      totalMinor: Number(r.total_minor ?? 0),
      status: r.status as ConfirmationCardRecord['status'],
      lockedAfterConfirm: Boolean(r.locked_after_confirm),
      confirmedAt: (r.confirmed_at as string | null) ?? null,
      createdAt: r.created_at as string,
    }
  }

  private mapPeer(r: Record<string, unknown>): PeerLinkRecord {
    return {
      id: r.id as string,
      workspaceId: r.workspace_id as string,
      peerWorkspaceId: r.peer_workspace_id as string,
      peerName: r.peer_name as string,
      status: r.status as PeerLinkRecord['status'],
      revokedAt: (r.revoked_at as string | null) ?? null,
      createdAt: r.created_at as string,
    }
  }
}

export const engagementService = new EngagementService()
