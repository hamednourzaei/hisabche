import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const ROOT = join(__dirname, '..', '..', '..', '..')

const apiSpies = vi.hoisted(() => ({
  showcasesEnabled: [] as boolean[],
  bookingPagesEnabled: [] as boolean[],
  pendingEnabled: [] as boolean[],
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'fa',
}))

vi.mock('@hisabche/api', () => ({
  // `@hisabche/store` wires its auth/session helpers through these exports at
  // import time; the real module is replaced by this mock.
  apiClient: {},
  registerTokenGetter: () => undefined,
  markTokenReady: () => undefined,
  setOnUnauthorized: () => undefined,
  setRefreshSession: () => undefined,
  setOnSubscriptionExpired: () => undefined,
  setActiveWorkspaceId: () => undefined,
  apiErrorMessage: (_e: unknown, fallback: string) => fallback,
  useMyCapabilities: () => ({
    isLoading: false,
    can: (cap: string) => cap === 'publiclink.send' || cap === 'booking.view_own',
  }),
  useWorkspaceProfile: () => ({ data: { businessTypes: [] }, isLoading: false }),
  useShowcases: (enabled = true) => {
    apiSpies.showcasesEnabled.push(enabled)
    return { data: [], isLoading: false }
  },
  useShowcaseItems: () => ({ data: [], isLoading: false }),
  useBookingPages: (enabled = true) => {
    apiSpies.bookingPagesEnabled.push(enabled)
    return { data: [], isLoading: false }
  },
  useBookingPageServices: () => ({ data: [], isLoading: false }),
  useProducts: () => ({ data: { products: [] }, isLoading: false }),
  useProduct: () => ({ data: undefined }),
  useAvailability: () => ({ data: { rules: [], exceptions: [] }, isLoading: false }),
  usePublicLinks: () => ({ data: [], isLoading: false }),
  usePendingBookings: (enabled = true) => {
    apiSpies.pendingEnabled.push(enabled)
    return { data: [], isLoading: false }
  },
  useCreateShowcase: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateShowcase: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpsertShowcaseItems: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreateBookingPage: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateBookingPage: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpsertBookingPageServices: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreateAvailabilityException: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteAvailabilityException: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useReplaceAvailabilityRules: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreatePublicLink: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeletePublicLink: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRevokePublicLink: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSendPublicLink: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDecidePublicBooking: () => ({ mutateAsync: vi.fn(), isPending: false }),
  usePublicShowcase: () => ({
    data: {
      slug: 'spring',
      name: 'ویترین بهاره',
      layout: 'grid',
      showPrice: true,
      stockDisplay: 'status',
      contactCta: { whatsapp: '09120000000' },
      items: [
        {
          itemId: 'item-1',
          title: 'محصول نمونه',
          category: 'دسته ۱',
          images: [],
          priceMinor: 1_500_000,
          currency: 'IRT',
          stockStatus: 'in_stock',
          stockCount: null,
          unit: 'عدد',
        },
      ],
      total: 1,
      page: 1,
      limit: 24,
    },
    isLoading: false,
    isError: false,
    error: null,
  }),
  usePublicBookingPage: () => ({
    data: {
      slug: 'salon',
      name: 'رزرو آنلاین',
      confirmationMode: 'manual',
      leadTimeMin: 60,
      horizonDays: 30,
      requirePhoneOtp: false,
      collectFields: { name: true, phone: true, notes: true },
      cancelPolicy: null,
      timezone: 'Asia/Tehran',
      contact: { whatsapp: '93700123456', telegram: null },
      services: [
        {
          serviceProductId: 'svc-1',
          title: 'اصلاح و استایل',
          durationMin: 30,
          priceDisplay: 'live',
          priceMinor: 500_000,
          currency: 'IRT',
          allowedStaffIds: [],
        },
      ],
    },
    isLoading: false,
    isError: false,
  }),
  usePublicBookingSlots: () => ({
    data: {
      slug: 'salon',
      timezone: 'Asia/Tehran',
      slots: [
        {
          startTime: '2026-12-10T06:30:00.000Z',
          endTime: '2026-12-10T07:00:00.000Z',
          dateLocal: '2026-12-10',
          startMinuteLocal: 10 * 60,
          endMinuteLocal: 10 * 60 + 30,
          staffEmployeeId: null,
          resourceId: null,
        },
      ],
    },
    isLoading: false,
  }),
  useCreatePublicBooking: () => ({ mutateAsync: vi.fn(), isPending: false, isError: false }),
}))

import { PublicShowcaseView } from '../components/ui/public-experience/public-showcase-view'
import { PublicBookingView } from '../components/ui/public-experience/public-booking-view'
import { PublicExperienceHubContainer } from '../components/ui/public-experience/public-experience-hub'

afterEach(() => {
  cleanup()
  apiSpies.showcasesEnabled.length = 0
  apiSpies.bookingPagesEnabled.length = 0
  apiSpies.pendingEnabled.length = 0
})

describe('Public Experience UI & i18n', () => {
  it('an opted-in WhatsApp number becomes a prefilled wa.me link; an empty channel is not shown', () => {
    render(<PublicBookingView slug="salon" />)
    const links = [...document.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '')
    expect(links.some((href) => href.startsWith('https://wa.me/93700123456?text='))).toBe(true)
    expect(links.some((href) => href.startsWith('https://t.me/'))).toBe(false)
  })

  it('renders PublicShowcaseView and PublicBookingView cleanly at mobile width', () => {
    render(<PublicShowcaseView slug="spring" />)
    expect(screen.getByText('ویترین بهاره')).toBeTruthy()
    expect(screen.getByText('محصول نمونه')).toBeTruthy()
    cleanup()

    render(<PublicBookingView slug="salon" />)
    expect(screen.getByText('رزرو آنلاین')).toBeTruthy()
    expect(screen.getByText('10:00')).toBeTruthy()
  })

  it('mounts only permitted tabs in PublicExperienceHubContainer for employee role', () => {
    render(<PublicExperienceHubContainer />)
    expect(screen.queryByText('hub.tabs.showcases')).toBeNull()
    expect(screen.getByText('hub.tabs.links')).toBeTruthy()
    expect(screen.getByText('hub.tabs.approvals')).toBeTruthy()
    expect(apiSpies.pendingEnabled.at(-1)).toBe(true)
  })

  it('keeps publicExperience i18n keys synchronized across fa, af, and en', () => {
    const fa = JSON.parse(readFileSync(join(ROOT, 'packages/i18n/messages/fa/common.json'), 'utf8'))
    const af = JSON.parse(readFileSync(join(ROOT, 'packages/i18n/messages/af/common.json'), 'utf8'))
    const en = JSON.parse(readFileSync(join(ROOT, 'packages/i18n/messages/en/common.json'), 'utf8'))
    expect(Object.keys(fa.publicExperience)).toEqual(Object.keys(en.publicExperience))
    expect(Object.keys(af.publicExperience)).toEqual(Object.keys(en.publicExperience))
  })
})
