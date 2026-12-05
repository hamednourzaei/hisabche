// ============================================
// packages/api/src/hooks/public-experience.ts
//
// React Query hooks for Public Experience:
//   - Staff/Owner: Showcases, Booking Pages, Availability, Links + QR, Approvals
//   - Public (unauthenticated): Showcase read, Booking page + slots, Book, Status, Cancel
// ============================================

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
import apiClient from '../lib/client'
import { asList } from '../lib/as-list'
import { useAuthReady } from './useAuthReady'

export interface ShowcaseRecord {
  id: string
  workspace_id: string
  name: string
  slug: string
  status: 'draft' | 'active' | 'archived'
  layout: 'grid' | 'list' | 'menu'
  show_price: boolean
  stock_display: 'none' | 'status' | 'count'
  contact_cta: { phone?: string; whatsapp?: string; orderEnabled?: boolean; ctaLabel?: string }
  branch_id: string | null
  created_at: string
}

export interface BookingPageRecord {
  id: string
  /** Opt-in contact channels (absent before docs/booking-page-contact-01-migration.sql). */
  contact_whatsapp?: string | null | undefined
  contact_telegram?: string | null | undefined
  workspace_id: string
  name: string
  slug: string
  status: 'draft' | 'active' | 'archived'
  confirmation_mode: 'manual' | 'automatic'
  lead_time_min: number
  horizon_days: number
  hold_ttl_sec: number
  pending_expire_min: number
  require_phone_otp: boolean
  timezone: string
  cancel_policy: string | null
  created_at: string
}

export interface PublicLinkRecord {
  id: string
  target_type: 'showcase' | 'booking_page'
  target_id: string
  expires_at: string | null
  revoked_at: string | null
  channel: string
  view_count: number
  last_viewed_at: string | null
  created_at: string
}

export interface PendingBookingRecord {
  id: string
  booking_page_id: string | null
  service_product_id: string
  staff_employee_id: string | null
  customer_snapshot: { name?: string; phone?: string } | null
  start_time: string
  end_time: string
  status: string
  hold_expires_at: string | null
  notes: string | null
  created_at: string
}

export interface PublicShowcaseResponse {
  slug: string
  name: string
  layout: 'grid' | 'list' | 'menu'
  showPrice: boolean
  stockDisplay: 'none' | 'status' | 'count'
  contactCta: { phone?: string; whatsapp?: string; orderEnabled?: boolean; ctaLabel?: string }
  items: PublicShowcaseItemDto[]
  total: number
  page: number
  limit: number
  linkWarning: boolean | null
  linkStatus: 'valid' | 'expired' | 'revoked' | 'none'
}

export interface PublicBookingPageResponse {
  slug: string
  name: string
  confirmationMode: 'manual' | 'automatic'
  leadTimeMin: number
  horizonDays: number
  requirePhoneOtp: boolean
  collectFields: { name: boolean; phone: boolean; notes: boolean }
  cancelPolicy: string | null
  timezone: string
  /** Opt-in contact channels; absent on a server without them. */
  contact?: { whatsapp: string | null; telegram: string | null } | undefined
  linkWarning: boolean | null
  linkStatus: 'valid' | 'expired' | 'revoked' | 'none'
  services: Array<{
    serviceProductId: string
    title: string
    durationMin: number
    priceDisplay: 'live' | 'hidden' | 'from'
    priceMinor: number | null
    currency: string | null
    allowedStaffIds: string[]
  }>
}

export interface PublicSlotOption {
  startTime: string
  endTime: string
  dateLocal: string
  startMinuteLocal: number
  endMinuteLocal: number
  staffEmployeeId: string | null
  resourceId: string | null
}

export const publicExperienceKeys = {
  all: ['public-experience'] as const,
  showcases: () => [...publicExperienceKeys.all, 'showcases'] as const,
  bookingPages: () => [...publicExperienceKeys.all, 'booking-pages'] as const,
  availability: () => [...publicExperienceKeys.all, 'availability'] as const,
  links: () => [...publicExperienceKeys.all, 'links'] as const,
  pendingBookings: (staffId?: string) =>
    [...publicExperienceKeys.all, 'pending-bookings', staffId ?? 'all'] as const,
  publicShowcase: (slug: string, page: number, linkToken?: string) =>
    ['public', 'showcase', slug, page, linkToken ?? ''] as const,
  publicBookingPage: (slug: string, linkToken?: string) =>
    ['public', 'booking-page', slug, linkToken ?? ''] as const,
  publicSlots: (
    slug: string,
    serviceId: string,
    staffId: string,
    dateFrom: string,
    dateTo: string,
  ) => ['public', 'slots', slug, serviceId, staffId, dateFrom, dateTo] as const,
  publicBookingStatus: (token: string) => ['public', 'booking-status', token] as const,
}

// ─── Staff / Owner Authenticated Hooks ───────────────────────────────────────

export function useShowcases(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: publicExperienceKeys.showcases(),
    queryFn: async () => asList<ShowcaseRecord>((await apiClient.get('/showcases')).data?.data),
    enabled: ready && enabled,
  })
}

export function useCreateShowcase() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreateShowcaseInput) =>
      (await apiClient.post<{ data: ShowcaseRecord }>('/showcases', input)).data.data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: publicExperienceKeys.showcases() }),
  })
}

export function useUpdateShowcase() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...patch }: UpdateShowcaseInput & { id: string }) =>
      (await apiClient.patch<{ data: ShowcaseRecord }>(`/showcases/${id}`, patch)).data.data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: publicExperienceKeys.showcases() }),
  })
}

export function useShowcaseItems(showcaseId: string, enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: [...publicExperienceKeys.showcases(), 'items', showcaseId] as const,
    queryFn: async () =>
      asList<{
        id: string
        product_id: string
        sort_order: number
        category_override: string | null
        custom_title: string | null
        price_override: number | null
      }>((await apiClient.get(`/showcases/${showcaseId}/items`)).data?.data),
    enabled: ready && enabled && Boolean(showcaseId),
  })
}

export function useUpsertShowcaseItems() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ showcaseId, items }: { showcaseId: string; items: ShowcaseItemInput[] }) =>
      (await apiClient.put(`/showcases/${showcaseId}/items`, { items })).data.data,
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: publicExperienceKeys.showcases() })
      void qc.invalidateQueries({
        queryKey: [...publicExperienceKeys.showcases(), 'items', vars.showcaseId],
      })
    },
  })
}

export function useBookingPages(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: publicExperienceKeys.bookingPages(),
    queryFn: async () =>
      asList<BookingPageRecord>((await apiClient.get('/booking-pages')).data?.data),
    enabled: ready && enabled,
  })
}

export function useCreateBookingPage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreateBookingPageInput) =>
      (await apiClient.post<{ data: BookingPageRecord }>('/booking-pages', input)).data.data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: publicExperienceKeys.bookingPages() }),
  })
}

export function useUpdateBookingPage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...patch }: UpdateBookingPageInput & { id: string }) =>
      (await apiClient.patch<{ data: BookingPageRecord }>(`/booking-pages/${id}`, patch)).data.data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: publicExperienceKeys.bookingPages() }),
  })
}

export function useBookingPageServices(bookingPageId: string, enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: [...publicExperienceKeys.bookingPages(), 'services', bookingPageId] as const,
    queryFn: async () =>
      asList<{
        id: string
        service_product_id: string
        resource_id: string | null
        duration_min: number
        buffer_before_min: number
        buffer_after_min: number
        price_display: 'live' | 'hidden' | 'from'
        allowed_staff_ids: string[]
        sort_order: number
      }>((await apiClient.get(`/booking-pages/${bookingPageId}/services`)).data?.data),
    enabled: ready && enabled && Boolean(bookingPageId),
  })
}

export function useUpsertBookingPageServices() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      bookingPageId,
      services,
    }: {
      bookingPageId: string
      services: BookingPageServiceInput[]
    }) => (await apiClient.put(`/booking-pages/${bookingPageId}/services`, { services })).data.data,
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: publicExperienceKeys.bookingPages() })
      void qc.invalidateQueries({
        queryKey: [...publicExperienceKeys.bookingPages(), 'services', vars.bookingPageId],
      })
    },
  })
}

export function useAvailability(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: publicExperienceKeys.availability(),
    queryFn: async () =>
      (
        await apiClient.get<{
          data: {
            rules: AvailabilityRuleInput[]
            exceptions: Array<AvailabilityExceptionInput & { id: string }>
          }
        }>('/availability')
      ).data.data,
    enabled: ready && enabled,
  })
}

export function useReplaceAvailabilityRules() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (rules: AvailabilityRuleInput[]) =>
      (await apiClient.put('/availability/rules', { rules })).data.data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: publicExperienceKeys.availability() }),
  })
}

export function useCreateAvailabilityException() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: AvailabilityExceptionInput) =>
      (await apiClient.post('/availability/exceptions', input)).data.data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: publicExperienceKeys.availability() }),
  })
}

export function useDeleteAvailabilityException() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      (await apiClient.delete(`/availability/exceptions/${id}`)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: publicExperienceKeys.availability() }),
  })
}

export function usePublicLinks(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: publicExperienceKeys.links(),
    queryFn: async () =>
      asList<PublicLinkRecord>((await apiClient.get('/public-links')).data?.data),
    enabled: ready && enabled,
  })
}

export function useCreatePublicLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreatePublicLinkInput) =>
      (
        await apiClient.post<{
          data: {
            link: PublicLinkRecord
            token: string
            shareUrl: string
            qrSvg: string
            qrDataUrl: string
          }
        }>('/public-links', input)
      ).data.data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: publicExperienceKeys.links() }),
  })
}

export function useRevokePublicLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await apiClient.post(`/public-links/${id}/revoke`, {})).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: publicExperienceKeys.links() }),
  })
}

export function useDeletePublicLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await apiClient.delete(`/public-links/${id}`)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: publicExperienceKeys.links() }),
  })
}

export function useSendPublicLink() {
  return useMutation({
    mutationFn: async ({
      linkId,
      recipientPhone,
      channel,
      customMessage,
    }: {
      linkId: string
      recipientPhone: string
      channel: 'whatsapp' | 'sms'
      customMessage?: string | undefined
    }) =>
      (
        await apiClient.post<{
          data: { sent: boolean; channel: string; dispatchUrl: string }
        }>(`/public-links/${linkId}/send`, { recipientPhone, channel, customMessage })
      ).data.data,
  })
}

export function usePendingBookings(enabled = true, staffEmployeeId?: string) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: publicExperienceKeys.pendingBookings(staffEmployeeId),
    queryFn: async () =>
      asList<PendingBookingRecord>(
        (
          await apiClient.get('/bookings/pending', {
            params: staffEmployeeId ? { staffEmployeeId } : undefined,
          })
        ).data?.data,
      ),
    enabled: ready && enabled,
  })
}

export function useDecidePublicBooking() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      decision,
      reason,
    }: {
      id: string
      decision: 'approve' | 'decline'
      reason?: string | undefined
    }) =>
      decision === 'approve'
        ? (await apiClient.post(`/bookings/${id}/approve`, { reason })).data.data
        : (await apiClient.post(`/bookings/${id}/decline`, { reason })).data.data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: publicExperienceKeys.all }),
  })
}

// ─── Public (Unauthenticated) Hooks ──────────────────────────────────────────

export function usePublicShowcase(slug: string, page = 1, linkToken?: string) {
  return useQuery({
    queryKey: publicExperienceKeys.publicShowcase(slug, page, linkToken),
    queryFn: async () =>
      (
        await apiClient.get<PublicShowcaseResponse>(`/public/showcase/${slug}`, {
          params: { page, limit: 24, ...(linkToken ? { l: linkToken } : {}) },
        })
      ).data,
    enabled: Boolean(slug),
    retry: false,
  })
}

export function usePublicBookingPage(slug: string, linkToken?: string) {
  return useQuery({
    queryKey: publicExperienceKeys.publicBookingPage(slug, linkToken),
    queryFn: async () =>
      (
        await apiClient.get<PublicBookingPageResponse>(`/public/booking-page/${slug}`, {
          params: linkToken ? { l: linkToken } : undefined,
        })
      ).data,
    enabled: Boolean(slug),
    retry: false,
  })
}

export function usePublicBookingSlots(
  slug: string,
  params: { serviceProductId: string; staffEmployeeId?: string; dateFrom: string; dateTo: string },
) {
  return useQuery({
    queryKey: publicExperienceKeys.publicSlots(
      slug,
      params.serviceProductId,
      params.staffEmployeeId ?? 'any',
      params.dateFrom,
      params.dateTo,
    ),
    queryFn: async () =>
      (
        await apiClient.get<{ slug: string; timezone: string; slots: PublicSlotOption[] }>(
          `/public/booking-page/${slug}/slots`,
          { params },
        )
      ).data,
    enabled: Boolean(slug && params.serviceProductId && params.dateFrom && params.dateTo),
  })
}

export function useCreatePublicBooking(slug: string) {
  return useMutation({
    mutationFn: async (input: PublicCreateBookingInput) =>
      (
        await apiClient.post<{
          appointmentId: string
          status: string
          confirmationMode: 'manual' | 'automatic'
          startTime: string
          endTime: string
          bookingToken: string
        }>(`/public/booking-page/${slug}/book`, input)
      ).data,
  })
}

export function usePublicBookingStatus(token: string) {
  return useQuery({
    queryKey: publicExperienceKeys.publicBookingStatus(token),
    queryFn: async () =>
      (
        await apiClient.get<{
          appointmentId: string
          status: string
          startTime: string
          endTime: string
          holdExpiresAt: string | null
          declineReason: string | null
          customerName: string | null
        }>(`/public/booking/${token}`)
      ).data,
    enabled: Boolean(token),
    retry: false,
  })
}

export function useCancelPublicBooking(token: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (reason?: string) =>
      (await apiClient.post(`/public/booking/${token}/cancel`, { reason })).data,
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: publicExperienceKeys.publicBookingStatus(token) }),
  })
}
