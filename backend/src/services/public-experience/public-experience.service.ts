// ============================================
// backend/src/services/public-experience/public-experience.service.ts
//
// Canonical service for Public Experience:
//   - Shareable Showcases (live product/stock projection, zero internal leaks)
//   - Public Booking Pages, Services & Availability
//   - Shareable Links + QR code generation + Audit logging
// ============================================

import type { SupabaseClient } from '@supabase/supabase-js'
import QRCode from 'qrcode'
import type {
  AvailabilityExceptionInput,
  AvailabilityRuleInput,
  BookingPageServiceInput,
  CreateBookingPageInput,
  CreatePublicLinkInput,
  CreateShowcaseInput,
  PublicCreateBookingInput,
  PublicShowcaseItemDto,
  ShowcaseItemInput,
  UpdateBookingPageInput,
  UpdateShowcaseInput,
} from '@hisabche/validation'
import { getAvailableSlots, publicShowcaseItemDtoSchema } from '@hisabche/validation'
import { supabase } from '../../db'
import { AuditService } from '../audit.service'
import {
  assertPublicExperienceAllowed,
  planLimitErrorFromRpc,
  resolvePublicLinkCeiling,
} from '../plan-limits.service'
import {
  AppointmentService,
  generatePublicToken,
  hashPublicToken,
} from '../crm/appointment.service'

export class PublicExperienceError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message?: string,
    public readonly extra?: Record<string, unknown>,
  ) {
    super(message ?? code)
    this.name = 'PublicExperienceError'
  }
}

const phoneWindow = new Map<string, { count: number; resetAt: number }>()

function checkPhoneRateLimit(scope: string, phone: string, max = 5, windowMs = 60_000): void {
  const key = `${scope}:${phone.replace(/\s+/g, '')}`
  const now = Date.now()
  const entry = phoneWindow.get(key)
  if (!entry || entry.resetAt <= now) {
    phoneWindow.set(key, { count: 1, resetAt: now + windowMs })
    return
  }
  if (entry.count >= max) {
    throw new PublicExperienceError(429, 'PHONE_RATE_LIMITED', 'Too many requests for this phone')
  }
  entry.count += 1
}

export class PublicExperienceService {
  private readonly auditService = new AuditService()
  private readonly appointmentService: AppointmentService

  constructor(private readonly db: SupabaseClient = supabase) {
    this.appointmentService = new AppointmentService(db)
  }

  private async readWorkspaceCurrency(workspaceId: string): Promise<string | null> {
    const { data } = await this.db
      .from('workspaces')
      .select('base_currency')
      .eq('id', workspaceId)
      .maybeSingle()
    const currency = (data as { base_currency?: string | null } | null)?.base_currency
    return typeof currency === 'string' && currency.trim() !== '' ? currency : null
  }

  // ─── Showcases (Authenticated) ───────────────────────────────────────────

  async listShowcases(workspaceId: string) {
    const { data, error } = await this.db
      .from('showcases')
      .select('*')
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false })
    if (error) throw new PublicExperienceError(500, 'SHOWCASE_LIST_FAILED', error.message)
    return data ?? []
  }

  async createShowcase(workspaceId: string, actorId: string, input: CreateShowcaseInput) {
    await assertPublicExperienceAllowed(workspaceId, this.db)
    const { data, error } = await this.db
      .from('showcases')
      .insert({
        workspace_id: workspaceId,
        name: input.name,
        slug: input.slug,
        status: input.status,
        visibility_mode: input.visibilityMode ?? 'public',
        layout: input.layout,
        show_price: input.showPrice,
        stock_display: input.stockDisplay,
        contact_cta: input.contactCta,
        branch_id: input.branchId ?? null,
        created_by: actorId,
      })
      .select('*')
      .single()
    if (error) {
      if (error.code === '23505') {
        throw new PublicExperienceError(409, 'SLUG_ALREADY_TAKEN', 'Slug is already in use')
      }
      throw new PublicExperienceError(500, 'SHOWCASE_CREATE_FAILED', error.message)
    }
    return data
  }

  async updateShowcase(workspaceId: string, id: string, input: UpdateShowcaseInput) {
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if (input.name !== undefined) patch.name = input.name
    if (input.slug !== undefined) patch.slug = input.slug
    if (input.status !== undefined) patch.status = input.status
    if (input.visibilityMode !== undefined) patch.visibility_mode = input.visibilityMode
    if (input.layout !== undefined) patch.layout = input.layout
    if (input.showPrice !== undefined) patch.show_price = input.showPrice
    if (input.stockDisplay !== undefined) patch.stock_display = input.stockDisplay
    if (input.contactCta !== undefined) patch.contact_cta = input.contactCta
    if (input.branchId !== undefined) patch.branch_id = input.branchId

    const { data, error } = await this.db
      .from('showcases')
      .update(patch)
      .eq('id', id)
      .eq('workspace_id', workspaceId)
      .select('*')
      .maybeSingle()
    if (error) throw new PublicExperienceError(500, 'SHOWCASE_UPDATE_FAILED', error.message)
    if (!data) throw new PublicExperienceError(404, 'SHOWCASE_NOT_FOUND')
    return data
  }

  async getShowcaseItems(workspaceId: string, showcaseId: string) {
    const { data, error } = await this.db
      .from('showcase_items')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('showcase_id', showcaseId)
      .order('sort_order', { ascending: true })
    if (error) throw new PublicExperienceError(500, 'SHOWCASE_ITEMS_READ_FAILED', error.message)
    return data ?? []
  }

  async upsertShowcaseItems(
    workspaceId: string,
    showcaseId: string,
    items: readonly ShowcaseItemInput[],
  ) {
    const { data, error } = await this.db.rpc('upsert_showcase_items', {
      p_workspace_id: workspaceId,
      p_showcase_id: showcaseId,
      p_items: items,
    })
    if (error) {
      if (error.message?.includes('SHOWCASE_NOT_FOUND')) {
        throw new PublicExperienceError(404, 'SHOWCASE_NOT_FOUND')
      }
      if (error.message?.includes('PRODUCT_NOT_IN_WORKSPACE')) {
        throw new PublicExperienceError(400, 'PRODUCT_NOT_IN_WORKSPACE')
      }
      if (error.code === '23505') {
        throw new PublicExperienceError(409, 'DUPLICATE_SHOWCASE_ITEM')
      }
      throw new PublicExperienceError(500, 'SHOWCASE_ITEMS_SAVE_FAILED', error.message)
    }
    return data ?? []
  }

  // ─── Public Showcase Read (Whitelisted DTO, Live Inventory/Price) ────────

  async getPublicShowcaseBySlug(slug: string, page = 1, limit = 24, linkToken?: string) {
    const { data: showcase, error } = await this.db
      .from('showcases')
      .select(
        'id, workspace_id, name, slug, status, visibility_mode, layout, show_price, stock_display, contact_cta',
      )
      .eq('slug', slug)
      .eq('status', 'active')
      .maybeSingle()

    if (error) throw new PublicExperienceError(500, 'SHOWCASE_READ_FAILED', error.message)
    if (!showcase) throw new PublicExperienceError(404, 'SHOWCASE_NOT_FOUND')

    const { linkWarning, linkStatus } = await this.resolveVisibilityAccess(
      String(showcase.visibility_mode ?? 'public'),
      { targetType: 'showcase', targetId: String(showcase.id) },
      linkToken,
    )

    const safeLimit = Math.min(Math.max(1, limit), 100)
    const offset = (Math.max(1, page) - 1) * safeLimit

    const {
      data: rawItems,
      count,
      error: itemsErr,
    } = await this.db
      .from('showcase_items')
      .select(
        'id, product_id, sort_order, category_override, custom_title, custom_images, price_override',
        { count: 'exact' },
      )
      .eq('showcase_id', showcase.id)
      .eq('workspace_id', showcase.workspace_id)
      .order('sort_order', { ascending: true })
      .range(offset, offset + safeLimit - 1)

    if (itemsErr)
      throw new PublicExperienceError(500, 'SHOWCASE_ITEMS_READ_FAILED', itemsErr.message)

    const productIds = (rawItems ?? []).map((i) => i.product_id as string)
    const productsById = new Map<string, Record<string, unknown>>()
    if (productIds.length > 0) {
      // Strictly select public-safe columns (NEVER buy_price / cost / margin).
      const { data: products, error: prodErr } = await this.db
        .from('products')
        .select(
          'id, name, category, sell_price, quantity, min_stock_level, unit, image_url, is_active',
        )
        .eq('workspace_id', showcase.workspace_id)
        .in('id', productIds)
      if (prodErr) throw new PublicExperienceError(500, 'PRODUCTS_READ_FAILED', prodErr.message)
      for (const p of products ?? []) {
        productsById.set(p.id as string, p as Record<string, unknown>)
      }
    }

    const workspaceCurrency =
      showcase.show_price === false
        ? null
        : await this.readWorkspaceCurrency(showcase.workspace_id as string)

    const items: PublicShowcaseItemDto[] = []
    for (const row of rawItems ?? []) {
      const prod = productsById.get(row.product_id as string)
      if (!prod || prod.is_active === false) continue

      const stockQty = Number(prod.quantity ?? 0)
      const minStock = Number(prod.min_stock_level ?? 0)
      const stockMode = showcase.stock_display as 'none' | 'status' | 'count'
      const stockStatus: PublicShowcaseItemDto['stockStatus'] =
        stockMode === 'none'
          ? 'hidden'
          : stockQty <= 0
            ? 'out_of_stock'
            : stockQty <= minStock
              ? 'low_stock'
              : 'in_stock'

      const customImages = Array.isArray(row.custom_images) ? (row.custom_images as string[]) : []
      const fallbackImage =
        typeof prod.image_url === 'string' && prod.image_url ? [prod.image_url] : []

      const dto = publicShowcaseItemDtoSchema.parse({
        itemId: row.id as string,
        title: (row.custom_title as string | null) ?? String(prod.name ?? ''),
        category:
          (row.category_override as string | null) ?? (prod.category as string | null) ?? null,
        images: customImages.length > 0 ? customImages : fallbackImage,
        priceMinor:
          showcase.show_price === false
            ? null
            : typeof row.price_override === 'number'
              ? row.price_override
              : typeof prod.sell_price === 'number'
                ? Math.round(prod.sell_price)
                : null,
        currency: showcase.show_price === false ? null : workspaceCurrency,
        stockStatus,
        stockCount: stockMode === 'count' ? stockQty : null,
        unit: (prod.unit as string | null) ?? null,
      })
      items.push(dto)
    }

    return {
      slug: showcase.slug as string,
      name: showcase.name as string,
      layout: showcase.layout as string,
      showPrice: Boolean(showcase.show_price),
      stockDisplay: showcase.stock_display as string,
      contactCta: showcase.contact_cta ?? {},
      items,
      total: count ?? items.length,
      page,
      limit: safeLimit,
      linkWarning,
      linkStatus,
    }
  }

  // ─── Booking Pages & Availability (Authenticated) ────────────────────────

  async listBookingPages(workspaceId: string) {
    const { data, error } = await this.db
      .from('booking_pages')
      .select('*')
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false })
    if (error) throw new PublicExperienceError(500, 'BOOKING_PAGE_LIST_FAILED', error.message)
    return data ?? []
  }

  async createBookingPage(workspaceId: string, actorId: string, input: CreateBookingPageInput) {
    await assertPublicExperienceAllowed(workspaceId, this.db)
    const currency = await this.readWorkspaceCurrency(workspaceId)
    const defaultTimezone = currency === 'AFN' ? 'Asia/Kabul' : 'Asia/Tehran'
    const { data, error } = await this.db
      .from('booking_pages')
      .insert({
        workspace_id: workspaceId,
        name: input.name,
        slug: input.slug,
        status: input.status,
        visibility_mode: input.visibilityMode ?? 'public',
        confirmation_mode: input.confirmationMode,
        lead_time_min: input.leadTimeMin,
        horizon_days: input.horizonDays,
        hold_ttl_sec: input.holdTtlSec,
        pending_expire_min: input.pendingExpireMin,
        require_phone_otp: input.requirePhoneOtp,
        collect_fields: input.collectFields,
        cancel_policy: input.cancelPolicy ?? null,
        timezone: input.timezone ?? defaultTimezone,
        branch_id: input.branchId ?? null,
        created_by: actorId,
        // Written only when the owner filled them: before
        // docs/booking-page-contact-01-migration.sql runs, the columns do not
        // exist and an unconditional key would break every page creation.
        ...(input.contactWhatsapp ? { contact_whatsapp: input.contactWhatsapp } : {}),
        ...(input.contactTelegram ? { contact_telegram: input.contactTelegram } : {}),
      })
      .select('*')
      .single()
    if (error) {
      if (error.code === '23505') {
        throw new PublicExperienceError(409, 'SLUG_ALREADY_TAKEN', 'Slug is already in use')
      }
      throw new PublicExperienceError(500, 'BOOKING_PAGE_CREATE_FAILED', error.message)
    }
    return data
  }

  async updateBookingPage(workspaceId: string, id: string, input: UpdateBookingPageInput) {
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if (input.name !== undefined) patch.name = input.name
    if (input.slug !== undefined) patch.slug = input.slug
    if (input.status !== undefined) patch.status = input.status
    if (input.visibilityMode !== undefined) patch.visibility_mode = input.visibilityMode
    if (input.confirmationMode !== undefined) patch.confirmation_mode = input.confirmationMode
    if (input.leadTimeMin !== undefined) patch.lead_time_min = input.leadTimeMin
    if (input.horizonDays !== undefined) patch.horizon_days = input.horizonDays
    if (input.holdTtlSec !== undefined) patch.hold_ttl_sec = input.holdTtlSec
    if (input.pendingExpireMin !== undefined) patch.pending_expire_min = input.pendingExpireMin
    if (input.requirePhoneOtp !== undefined) patch.require_phone_otp = input.requirePhoneOtp
    if (input.collectFields !== undefined) patch.collect_fields = input.collectFields
    if (input.cancelPolicy !== undefined) patch.cancel_policy = input.cancelPolicy
    if (input.timezone !== undefined) patch.timezone = input.timezone
    if (input.branchId !== undefined) patch.branch_id = input.branchId
    if (input.contactWhatsapp !== undefined) patch.contact_whatsapp = input.contactWhatsapp
    if (input.contactTelegram !== undefined) patch.contact_telegram = input.contactTelegram

    const { data, error } = await this.db
      .from('booking_pages')
      .update(patch)
      .eq('id', id)
      .eq('workspace_id', workspaceId)
      .select('*')
      .maybeSingle()
    if (error) throw new PublicExperienceError(500, 'BOOKING_PAGE_UPDATE_FAILED', error.message)
    if (!data) throw new PublicExperienceError(404, 'BOOKING_PAGE_NOT_FOUND')
    return data
  }

  async getBookingPageServices(workspaceId: string, bookingPageId: string) {
    const { data, error } = await this.db
      .from('booking_page_services')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('booking_page_id', bookingPageId)
      .order('sort_order', { ascending: true })
    if (error) throw new PublicExperienceError(500, 'BOOKING_SERVICES_READ_FAILED', error.message)
    return data ?? []
  }

  async upsertBookingPageServices(
    workspaceId: string,
    bookingPageId: string,
    services: readonly BookingPageServiceInput[],
  ) {
    const { data, error } = await this.db.rpc('upsert_booking_page_services', {
      p_workspace_id: workspaceId,
      p_booking_page_id: bookingPageId,
      p_services: services,
    })
    if (error) {
      if (error.message?.includes('BOOKING_PAGE_NOT_FOUND')) {
        throw new PublicExperienceError(404, 'BOOKING_PAGE_NOT_FOUND')
      }
      if (error.message?.includes('SERVICE_PRODUCT_NOT_IN_WORKSPACE')) {
        throw new PublicExperienceError(400, 'SERVICE_PRODUCT_NOT_IN_WORKSPACE')
      }
      if (error.code === '23505') {
        throw new PublicExperienceError(409, 'DUPLICATE_BOOKING_SERVICE')
      }
      throw new PublicExperienceError(500, 'BOOKING_SERVICES_SAVE_FAILED', error.message)
    }
    return data ?? []
  }

  async getAvailability(workspaceId: string) {
    const [rulesRes, exRes] = await Promise.all([
      this.db
        .from('availability_rules')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('weekday', { ascending: true }),
      this.db
        .from('availability_exceptions')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('start_at', { ascending: true }),
    ])
    if (rulesRes.error)
      throw new PublicExperienceError(500, 'AVAILABILITY_READ_FAILED', rulesRes.error.message)
    if (exRes.error)
      throw new PublicExperienceError(500, 'EXCEPTIONS_READ_FAILED', exRes.error.message)
    return {
      rules: rulesRes.data ?? [],
      exceptions: exRes.data ?? [],
    }
  }

  async replaceAvailabilityRules(workspaceId: string, rules: readonly AvailabilityRuleInput[]) {
    const { data, error } = await this.db.rpc('replace_availability_rules', {
      p_workspace_id: workspaceId,
      p_rules: rules,
    })
    if (error) throw new PublicExperienceError(500, 'AVAILABILITY_SAVE_FAILED', error.message)
    return data ?? []
  }

  async createAvailabilityException(workspaceId: string, input: AvailabilityExceptionInput) {
    const { data, error } = await this.db
      .from('availability_exceptions')
      .insert({
        workspace_id: workspaceId,
        staff_employee_id: input.staffEmployeeId ?? null,
        resource_id: input.resourceId ?? null,
        branch_id: input.branchId ?? null,
        start_at: input.startAt,
        end_at: input.endAt,
        type: input.type,
        reason: input.reason ?? null,
      })
      .select('*')
      .single()
    if (error) throw new PublicExperienceError(500, 'EXCEPTION_CREATE_FAILED', error.message)
    return data
  }

  async deleteAvailabilityException(workspaceId: string, id: string) {
    const { error } = await this.db
      .from('availability_exceptions')
      .delete()
      .eq('id', id)
      .eq('workspace_id', workspaceId)
    if (error) throw new PublicExperienceError(500, 'EXCEPTION_DELETE_FAILED', error.message)
    return { deleted: true }
  }

  // ─── Public Booking Page & Slot Resolution ───────────────────────────────

  private async loadActiveBookingPage(slug: string) {
    const { data: page, error } = await this.db
      .from('booking_pages')
      .select('*')
      .eq('slug', slug)
      .eq('status', 'active')
      .maybeSingle()
    if (error) throw new PublicExperienceError(500, 'BOOKING_PAGE_READ_FAILED', error.message)
    if (!page) throw new PublicExperienceError(404, 'BOOKING_PAGE_NOT_FOUND')
    return page as Record<string, unknown>
  }

  async getPublicBookingPage(slug: string, linkToken?: string) {
    const page = await this.loadActiveBookingPage(slug)
    await this.appointmentService.expireStalePublicBookings().catch(() => 0)
    const { linkWarning, linkStatus } = await this.resolveVisibilityAccess(
      String(page.visibility_mode ?? 'public'),
      { targetType: 'booking_page', targetId: String(page.id) },
      linkToken,
    )
    const { data: services, error: svcErr } = await this.db
      .from('booking_page_services')
      .select(
        'id, service_product_id, resource_id, duration_min, buffer_before_min, buffer_after_min, price_display, allowed_staff_ids, sort_order',
      )
      .eq('booking_page_id', page.id)
      .eq('workspace_id', page.workspace_id)
      .order('sort_order', { ascending: true })
    if (svcErr) throw new PublicExperienceError(500, 'BOOKING_SERVICES_READ_FAILED', svcErr.message)

    const productIds = (services ?? []).map((s) => s.service_product_id as string)
    const prodMap = new Map<
      string,
      { name: string; sell_price: number | null; currency: string | null }
    >()
    const workspaceCurrency = await this.readWorkspaceCurrency(page.workspace_id as string)
    if (productIds.length > 0) {
      const { data: prods } = await this.db
        .from('products')
        .select('id, name, sell_price')
        .eq('workspace_id', page.workspace_id)
        .in('id', productIds)
      for (const p of prods ?? []) {
        prodMap.set(p.id as string, {
          name: String(p.name ?? ''),
          sell_price: typeof p.sell_price === 'number' ? Math.round(p.sell_price) : null,
          currency: workspaceCurrency,
        })
      }
    }

    return {
      slug: page.slug as string,
      name: page.name as string,
      confirmationMode: page.confirmation_mode as 'manual' | 'automatic',
      leadTimeMin: Number(page.lead_time_min),
      horizonDays: Number(page.horizon_days),
      requirePhoneOtp: Boolean(page.require_phone_otp),
      collectFields: page.collect_fields,
      cancelPolicy: (page.cancel_policy as string | null) ?? null,
      timezone: String(page.timezone ?? 'Asia/Tehran'),
      // Opt-in only: absent column (migration pending) or empty value = not shown.
      contact: {
        whatsapp: typeof page.contact_whatsapp === 'string' ? page.contact_whatsapp : null,
        telegram: typeof page.contact_telegram === 'string' ? page.contact_telegram : null,
      },
      linkWarning,
      linkStatus,
      services: (services ?? []).map((s) => {
        const prod = prodMap.get(s.service_product_id as string)
        const priceDisplay = s.price_display as 'live' | 'hidden' | 'from'
        return {
          serviceProductId: s.service_product_id as string,
          resourceId: (s.resource_id as string | null) ?? null,
          title: prod?.name ?? '',
          durationMin: Number(s.duration_min),
          priceDisplay,
          priceMinor: priceDisplay === 'hidden' ? null : (prod?.sell_price ?? null),
          currency: priceDisplay === 'hidden' ? null : (prod?.currency ?? null),
          allowedStaffIds: (s.allowed_staff_ids as string[]) ?? [],
        }
      }),
    }
  }

  async getPublicSlots(
    slug: string,
    query: {
      serviceProductId: string
      staffEmployeeId?: string | undefined
      dateFrom: string
      dateTo: string
    },
  ) {
    const page = await this.loadActiveBookingPage(slug)
    await this.appointmentService.expireStalePublicBookings().catch(() => 0)
    const { data: serviceRow, error: serviceError } = await this.db
      .from('booking_page_services')
      .select('*')
      .eq('booking_page_id', page.id)
      .eq('workspace_id', page.workspace_id)
      .eq('service_product_id', query.serviceProductId)
      .maybeSingle()
    // A failed read is a 500, never "this service is not offered" (404).
    if (serviceError)
      throw new PublicExperienceError(500, 'BOOKING_SERVICE_READ_FAILED', serviceError.message)
    if (!serviceRow) throw new PublicExperienceError(404, 'BOOKING_SERVICE_NOT_FOUND')

    const rangeStart = new Date(`${query.dateFrom}T00:00:00Z`)
    rangeStart.setUTCDate(rangeStart.getUTCDate() - 1)
    const rangeEnd = new Date(`${query.dateTo}T23:59:59Z`)
    rangeEnd.setUTCDate(rangeEnd.getUTCDate() + 1)

    const [rulesRes, exRes, bookingsRes] = await Promise.all([
      this.db.from('availability_rules').select('*').eq('workspace_id', page.workspace_id),
      this.db
        .from('availability_exceptions')
        .select('*')
        .eq('workspace_id', page.workspace_id)
        .lt('start_at', rangeEnd.toISOString())
        .gt('end_at', rangeStart.toISOString()),
      this.db
        .from('appointments')
        .select('staff_employee_id, resource_id, start_time, end_time, status, hold_expires_at')
        .eq('workspace_id', page.workspace_id)
        .in('status', ['scheduled', 'held', 'confirmed', 'pending'])
        .lt('start_time', rangeEnd.toISOString())
        .gt('end_time', rangeStart.toISOString()),
    ])

    // ⚠️ A FAILED READ IS NOT A FREE CALENDAR (5 Dec 2026). If the bookings read
    // failed, every hour would look open to a visitor and invite a double booking;
    // if the rules read failed, the page would show nothing as if closed.
    if (rulesRes.error)
      throw new PublicExperienceError(500, 'AVAILABILITY_READ_FAILED', rulesRes.error.message)
    if (exRes.error)
      throw new PublicExperienceError(500, 'EXCEPTIONS_READ_FAILED', exRes.error.message)
    if (bookingsRes.error)
      throw new PublicExperienceError(500, 'BOOKINGS_READ_FAILED', bookingsRes.error.message)

    const rulesList = rulesRes.data ?? []
    const configuredResourceId =
      (serviceRow.resource_id as string | null) ??
      (rulesList.find((r) => !r.staff_employee_id && r.resource_id)?.resource_id as
        string | null) ??
      null

    const slots = getAvailableSlots({
      page: {
        timezone: String(page.timezone ?? 'Asia/Tehran'),
        leadTimeMin: Number(page.lead_time_min ?? 60),
        horizonDays: Number(page.horizon_days ?? 30),
        branchId: (page.branch_id as string | null) ?? null,
      },
      service: {
        serviceProductId: query.serviceProductId,
        durationMin: Number(serviceRow.duration_min ?? 30),
        bufferBeforeMin: Number(serviceRow.buffer_before_min ?? 0),
        bufferAfterMin: Number(serviceRow.buffer_after_min ?? 0),
        allowedStaffIds: (serviceRow.allowed_staff_ids as string[]) ?? [],
        resourceId: configuredResourceId,
      },
      staffEmployeeId: query.staffEmployeeId ?? 'any',
      dateRange: { from: query.dateFrom, to: query.dateTo },
      rules: (rulesRes.data ?? []).map((r) => ({
        staffEmployeeId: (r.staff_employee_id as string | null) ?? null,
        resourceId: (r.resource_id as string | null) ?? null,
        weekday: Number(r.weekday),
        startMinute: Number(r.start_minute),
        endMinute: Number(r.end_minute),
        branchId: (r.branch_id as string | null) ?? null,
      })),
      exceptions: (exRes.data ?? []).map((ex) => ({
        staffEmployeeId: (ex.staff_employee_id as string | null) ?? null,
        resourceId: (ex.resource_id as string | null) ?? null,
        branchId: (ex.branch_id as string | null) ?? null,
        startAt: String(ex.start_at),
        endAt: String(ex.end_at),
        type: ex.type as 'holiday' | 'block' | 'extra',
      })),
      existingBookings: (bookingsRes.data ?? []).map((b) => ({
        staffEmployeeId: (b.staff_employee_id as string | null) ?? null,
        resourceId: (b.resource_id as string | null) ?? null,
        startTime: String(b.start_time),
        endTime: String(b.end_time),
        status: b.status as
          | 'scheduled'
          | 'held'
          | 'pending'
          | 'confirmed'
          | 'completed'
          | 'cancelled'
          | 'declined'
          | 'expired'
          | 'no_show',
        holdExpiresAt: (b.hold_expires_at as string | null) ?? null,
      })),
      now: new Date(),
    })

    return {
      slug: page.slug as string,
      timezone: String(page.timezone ?? 'Asia/Tehran'),
      slots,
    }
  }

  async holdPublicSlot(
    slug: string,
    input: {
      serviceProductId: string
      staffEmployeeId?: string | null | undefined
      startTime: string
      idempotencyKey: string
      honeypot?: string | undefined
    },
  ) {
    if (input.honeypot && input.honeypot.length > 0) {
      throw new PublicExperienceError(400, 'INVALID_SUBMISSION')
    }

    const page = await this.loadActiveBookingPage(slug)
    await this.appointmentService.expireStalePublicBookings().catch(() => 0)
    const dayStr = input.startTime.slice(0, 10)
    const slotCheck = await this.getPublicSlots(slug, {
      serviceProductId: input.serviceProductId,
      staffEmployeeId: input.staffEmployeeId ?? undefined,
      dateFrom: dayStr,
      dateTo: dayStr,
    })

    const matched = slotCheck.slots.find(
      (s) => new Date(s.startTime).getTime() === new Date(input.startTime).getTime(),
    )
    if (!matched) {
      throw new PublicExperienceError(409, 'SLOT_UNAVAILABLE', 'Selected slot is no longer free', {
        alternatives: slotCheck.slots.slice(0, 5),
      })
    }

    const holdTtlSec = Number(page.hold_ttl_sec ?? 300)
    const holdExpiresAt = new Date(Date.now() + holdTtlSec * 1000).toISOString()

    try {
      const held = await this.appointmentService.holdPublicSlot({
        workspaceId: page.workspace_id as string,
        bookingPageId: page.id as string,
        serviceProductId: input.serviceProductId,
        staffEmployeeId: matched.staffEmployeeId,
        resourceId: matched.resourceId,
        startTime: matched.startTime,
        endTime: matched.endTime,
        holdExpiresAt,
        idempotencyKey: input.idempotencyKey,
      })

      return {
        appointmentId: String(held.appointment.id ?? ''),
        status: String(held.appointment.status ?? 'held'),
        startTime: matched.startTime,
        endTime: matched.endTime,
        holdExpiresAt: String(held.appointment.hold_expires_at ?? holdExpiresAt),
        holdToken: held.holdToken,
      }
    } catch (err) {
      const code = (err as { code?: string })?.code
      if (code === 'SLOT_CONFLICT') {
        const refreshed = await this.getPublicSlots(slug, {
          serviceProductId: input.serviceProductId,
          staffEmployeeId: input.staffEmployeeId ?? undefined,
          dateFrom: dayStr,
          dateTo: dayStr,
        })
        throw new PublicExperienceError(409, 'SLOT_CONFLICT', 'Slot just held or booked', {
          alternatives: refreshed.slots.slice(0, 5),
        })
      }
      if (code === 'HOLD_EXPIRED') {
        throw new PublicExperienceError(410, 'HOLD_EXPIRED', 'Hold has expired')
      }
      throw err
    }
  }

  async bookPublicSlot(slug: string, input: PublicCreateBookingInput) {
    if (input.honeypot && input.honeypot.length > 0) {
      throw new PublicExperienceError(400, 'INVALID_SUBMISSION')
    }
    checkPhoneRateLimit(`book:${slug}`, input.customerPhone)

    const page = await this.loadActiveBookingPage(slug)
    await this.appointmentService.expireStalePublicBookings().catch(() => 0)
    if (page.require_phone_otp === true) {
      throw new PublicExperienceError(
        503,
        'PHONE_OTP_PROVIDER_UNCONFIGURED',
        'Phone OTP verification is required by this booking page, but no SMS OTP provider is configured',
      )
    }

    const confirmationMode = page.confirmation_mode as 'manual' | 'automatic'
    const bookingStatus = confirmationMode === 'automatic' ? 'confirmed' : 'pending'
    const pendingExpireMin = Number(page.pending_expire_min ?? 1440)
    const holdExpiresAt =
      bookingStatus === 'pending'
        ? new Date(Date.now() + pendingExpireMin * 60_000).toISOString()
        : null

    if (input.holdToken) {
      try {
        const converted = await this.appointmentService.convertHoldToPublicBooking({
          workspaceId: page.workspace_id as string,
          holdToken: input.holdToken,
          customerSnapshot: {
            name: input.customerName,
            phone: input.customerPhone,
          },
          status: bookingStatus,
          holdExpiresAt,
          idempotencyKey: input.idempotencyKey,
          notes: input.notes,
          notifyUserId: page.created_by as string,
        })
        return {
          appointmentId: String(converted.appointment.id ?? ''),
          status: String(converted.appointment.status ?? bookingStatus),
          confirmationMode,
          startTime: String(converted.appointment.start_time ?? input.startTime),
          endTime: String(converted.appointment.end_time ?? input.startTime),
          bookingToken: converted.bookingToken,
        }
      } catch (err) {
        const code = (err as { code?: string })?.code
        if (code === 'HOLD_EXPIRED') {
          throw new PublicExperienceError(410, 'HOLD_EXPIRED', 'Hold expired before confirmation')
        }
        if (code === 'HOLD_NOT_FOUND') {
          throw new PublicExperienceError(
            404,
            'HOLD_NOT_FOUND',
            'Hold token is invalid or inactive',
          )
        }
        throw err
      }
    }

    const dayStr = input.startTime.slice(0, 10)
    const slotCheck = await this.getPublicSlots(slug, {
      serviceProductId: input.serviceProductId,
      staffEmployeeId: input.staffEmployeeId ?? undefined,
      dateFrom: dayStr,
      dateTo: dayStr,
    })

    const matched = slotCheck.slots.find(
      (s) => new Date(s.startTime).getTime() === new Date(input.startTime).getTime(),
    )
    if (!matched) {
      throw new PublicExperienceError(409, 'SLOT_UNAVAILABLE', 'Selected slot is no longer free', {
        alternatives: slotCheck.slots.slice(0, 5),
      })
    }

    try {
      const created = await this.appointmentService.createPublicBooking({
        workspaceId: page.workspace_id as string,
        bookingPageId: page.id as string,
        serviceProductId: input.serviceProductId,
        staffEmployeeId: matched.staffEmployeeId,
        resourceId: matched.resourceId,
        customerSnapshot: {
          name: input.customerName,
          phone: input.customerPhone,
        },
        startTime: matched.startTime,
        endTime: matched.endTime,
        status: bookingStatus,
        holdExpiresAt,
        idempotencyKey: input.idempotencyKey,
        notes: input.notes,
        notifyUserId: page.created_by as string,
      })

      // An automatically confirmed visitor needs no approval to become a customer.
      if (String(created.appointment.status ?? bookingStatus) === 'confirmed') {
        await this.appointmentService.linkPublicBookingCustomer(
          page.workspace_id as string,
          String(created.appointment.id ?? ''),
          null,
        )
      }

      return {
        appointmentId: String(created.appointment.id ?? ''),
        status: String(created.appointment.status ?? bookingStatus),
        confirmationMode,
        startTime: matched.startTime,
        endTime: matched.endTime,
        bookingToken: created.bookingToken,
      }
    } catch (err) {
      const code = (err as { code?: string })?.code
      if (code === 'SLOT_CONFLICT') {
        const refreshed = await this.getPublicSlots(slug, {
          serviceProductId: input.serviceProductId,
          staffEmployeeId: input.staffEmployeeId ?? undefined,
          dateFrom: dayStr,
          dateTo: dayStr,
        })
        throw new PublicExperienceError(409, 'SLOT_CONFLICT', 'Slot just booked', {
          alternatives: refreshed.slots.slice(0, 5),
        })
      }
      throw err
    }
  }

  // ─── Shareable Links & QR ────────────────────────────────────────────────

  async listPublicLinks(workspaceId: string) {
    const { data, error } = await this.db
      .from('public_links')
      .select(
        'id, workspace_id, target_type, target_id, expires_at, revoked_at, created_by, channel, branch_id, view_count, last_viewed_at, created_at',
      )
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false })
    if (error) throw new PublicExperienceError(500, 'PUBLIC_LINKS_LIST_FAILED', error.message)
    return data ?? []
  }

  async createPublicLink(
    workspaceId: string,
    actorId: string,
    input: CreatePublicLinkInput,
    baseUrl = process.env.PUBLIC_APP_URL || 'https://hisabche.com',
  ) {
    const maxLinks = await resolvePublicLinkCeiling(workspaceId, this.db)
    const table = input.targetType === 'showcase' ? 'showcases' : 'booking_pages'
    const { data: target } = await this.db
      .from(table)
      .select('id, slug, status')
      .eq('id', input.targetId)
      .eq('workspace_id', workspaceId)
      .maybeSingle()
    if (!target) throw new PublicExperienceError(404, 'TARGET_NOT_FOUND')
    if (target.status !== 'active') {
      throw new PublicExperienceError(
        409,
        'PUBLIC_TARGET_NOT_ACTIVE',
        'Target must be active before a public link can be created',
        {
          targetStatus: target.status ?? 'unknown',
        },
      )
    }

    const { rawToken, tokenHash } = generatePublicToken()
    const expiresAt =
      input.expiresInDays != null
        ? new Date(Date.now() + input.expiresInDays * 86_400_000).toISOString()
        : null

    // Count + INSERT happen in ONE transaction inside this function: two requests
    // arriving together can no longer both pass the ceiling check (see
    // docs/plan-limits-atomicity-01-migration.sql).
    const { data, error } = await this.db.rpc('create_public_link_within_limit', {
      p_workspace_id: workspaceId,
      p_actor_id: actorId,
      p_target_type: input.targetType,
      p_target_id: input.targetId,
      p_token_hash: tokenHash,
      p_expires_at: expiresAt,
      p_channel: input.channel,
      p_branch_id: input.branchId ?? null,
      p_max_links: maxLinks,
    })

    if (error) {
      const limitError = planLimitErrorFromRpc(error)
      if (limitError) throw limitError
      throw new PublicExperienceError(500, 'PUBLIC_LINK_CREATE_FAILED', error.message)
    }

    const link = (Array.isArray(data) ? data[0] : data) as {
      id: string
      [key: string]: unknown
    } | null
    if (!link) throw new PublicExperienceError(500, 'PUBLIC_LINK_CREATE_FAILED', 'empty result')

    const slug = target.slug as string
    const routeSegment = input.targetType === 'showcase' ? 'showcase' : 'book'
    const locale = input.locale ?? 'fa'
    const normalizedBase = baseUrl.replace(/\/+$/, '')
    const shareUrl = `${normalizedBase}/${locale}/p/${slug}/${routeSegment}?l=${encodeURIComponent(rawToken)}`
    const qrSvg = await QRCode.toString(shareUrl, { type: 'svg', margin: 1 })
    const qrDataUrl = await QRCode.toDataURL(shareUrl, { width: 320, margin: 1 })

    await this.auditService
      .log({
        userId: actorId,
        workspaceId,
        action: 'create',
        entityType: 'public_link',
        entityId: String(link.id),
        newData: { targetType: input.targetType, targetId: input.targetId, channel: input.channel },
      })
      .catch(() => null)

    return {
      link,
      token: rawToken,
      shareUrl,
      qrSvg,
      qrDataUrl,
    }
  }

  async revokePublicLink(workspaceId: string, actorId: string, linkId: string) {
    const { data, error } = await this.db
      .from('public_links')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', linkId)
      .eq('workspace_id', workspaceId)
      .select('id, revoked_at')
      .maybeSingle()
    if (error) throw new PublicExperienceError(500, 'PUBLIC_LINK_REVOKE_FAILED', error.message)
    if (!data) throw new PublicExperienceError(404, 'PUBLIC_LINK_NOT_FOUND')

    await this.auditService
      .log({
        userId: actorId,
        workspaceId,
        action: 'update',
        entityType: 'public_link',
        entityId: linkId,
        newData: { revoked: true },
      })
      .catch(() => null)

    return data
  }

  async deletePublicLink(workspaceId: string, actorId: string, linkId: string) {
    const { data, error } = await this.db
      .from('public_links')
      .delete()
      .eq('id', linkId)
      .eq('workspace_id', workspaceId)
      .select('id')
      .maybeSingle()
    if (error) throw new PublicExperienceError(500, 'PUBLIC_LINK_DELETE_FAILED', error.message)
    if (!data) throw new PublicExperienceError(404, 'PUBLIC_LINK_NOT_FOUND')

    await this.auditService
      .log({
        userId: actorId,
        workspaceId,
        action: 'delete',
        entityType: 'public_link',
        entityId: linkId,
      })
      .catch(() => null)

    return { deleted: true, id: linkId }
  }

  private async resolveVisibilityAccess(
    visibilityMode: string,
    target: { targetType: 'showcase' | 'booking_page'; targetId: string },
    linkToken?: string,
  ): Promise<{
    linkWarning: boolean | null
    linkStatus: 'valid' | 'expired' | 'revoked' | 'none'
  }> {
    if (visibilityMode === 'link_only') {
      if (!linkToken) {
        throw new PublicExperienceError(
          403,
          'PUBLIC_LINK_REQUIRED',
          'A valid share link is required',
        )
      }
      await this.resolvePublicLinkToken(linkToken, target)
      return { linkWarning: false, linkStatus: 'valid' }
    }

    if (!linkToken) {
      return { linkWarning: null, linkStatus: 'none' }
    }

    try {
      await this.resolvePublicLinkToken(linkToken, target)
      return { linkWarning: false, linkStatus: 'valid' }
    } catch (err) {
      if (err instanceof PublicExperienceError && err.code === 'PUBLIC_LINK_REVOKED') {
        return { linkWarning: true, linkStatus: 'revoked' }
      }
      if (
        err instanceof PublicExperienceError &&
        (err.code === 'PUBLIC_LINK_EXPIRED' ||
          err.code === 'PUBLIC_LINK_NOT_FOUND' ||
          err.code === 'PUBLIC_LINK_SCOPE_MISMATCH')
      ) {
        return { linkWarning: true, linkStatus: 'expired' }
      }
      throw err
    }
  }

  async resolvePublicLinkToken(
    rawToken: string,
    expected?: { targetType: 'showcase' | 'booking_page'; targetId: string },
  ) {
    const tokenHash = hashPublicToken(rawToken)
    const { data: link, error } = await this.db
      .from('public_links')
      .select('id, target_type, target_id, expires_at, revoked_at, view_count')
      .eq('token_hash', tokenHash)
      .maybeSingle()
    if (error) throw new PublicExperienceError(500, 'PUBLIC_LINK_READ_FAILED', error.message)
    if (!link) throw new PublicExperienceError(404, 'PUBLIC_LINK_NOT_FOUND')
    if (link.revoked_at) throw new PublicExperienceError(410, 'PUBLIC_LINK_REVOKED')
    if (link.expires_at && new Date(String(link.expires_at)).getTime() <= Date.now()) {
      throw new PublicExperienceError(410, 'PUBLIC_LINK_EXPIRED')
    }
    if (
      expected &&
      (link.target_type !== expected.targetType || link.target_id !== expected.targetId)
    ) {
      throw new PublicExperienceError(
        403,
        'PUBLIC_LINK_SCOPE_MISMATCH',
        'Link does not match target',
      )
    }

    await this.db
      .from('public_links')
      .update({
        view_count: Number(link.view_count ?? 0) + 1,
        last_viewed_at: new Date().toISOString(),
      })
      .eq('id', link.id)

    return {
      valid: true,
      targetType: link.target_type as 'showcase' | 'booking_page',
      targetId: link.target_id as string,
    }
  }

  async sendPublicLink(
    workspaceId: string,
    actorId: string,
    linkId: string,
    input: {
      recipientPhone: string
      channel: 'whatsapp' | 'sms'
      customMessage?: string | undefined
    },
  ) {
    const { data: link } = await this.db
      .from('public_links')
      .select('id, target_type, target_id, revoked_at, expires_at')
      .eq('id', linkId)
      .eq('workspace_id', workspaceId)
      .maybeSingle()
    if (!link) throw new PublicExperienceError(404, 'PUBLIC_LINK_NOT_FOUND')
    if (link.revoked_at) throw new PublicExperienceError(410, 'PUBLIC_LINK_REVOKED')

    // The link can be old; the target may have been archived since. Sending it
    // would hand the customer a URL that opens «not found».
    const targetTable = link.target_type === 'showcase' ? 'showcases' : 'booking_pages'
    const { data: target } = await this.db
      .from(targetTable)
      .select('id, status')
      .eq('id', link.target_id)
      .eq('workspace_id', workspaceId)
      .maybeSingle()
    if (!target) throw new PublicExperienceError(404, 'TARGET_NOT_FOUND')
    if (target.status !== 'active') {
      throw new PublicExperienceError(
        409,
        'PUBLIC_TARGET_NOT_ACTIVE',
        'Target must be active before a public link can be sent',
        { targetStatus: target.status ?? 'unknown' },
      )
    }

    const sentAt = new Date().toISOString()
    await this.auditService
      .log({
        userId: actorId,
        workspaceId,
        action: 'create',
        entityType: 'public_link_send',
        entityId: linkId,
        newData: {
          channel: input.channel,
          targetType: link.target_type,
          targetId: link.target_id,
          sentAt,
          recipientLast4: input.recipientPhone.slice(-4),
        },
      })
      .catch(() => null)

    const cleanPhone = input.recipientPhone.replace(/\D/g, '')
    const msg = input.customMessage ?? ''
    const dispatchUrl =
      input.channel === 'whatsapp'
        ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`
        : `sms:${cleanPhone}?body=${encodeURIComponent(msg)}`

    return {
      sent: true,
      channel: input.channel,
      dispatchUrl,
      sentAt,
    }
  }
}

export const publicExperienceService = new PublicExperienceService()
