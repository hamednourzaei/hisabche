// The booking-status page is public too: a revoked/expired/rate-limited request
// must not all read «not found».
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ error: null as unknown }))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'fa',
}))

vi.mock('@hisabche/api', () => ({
  usePublicBookingStatus: () => ({
    data: undefined,
    isLoading: false,
    isError: true,
    error: state.error,
  }),
  useCancelPublicBooking: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

import { PublicBookingStatusView } from '../components/ui/public-experience/public-booking-status-view'

beforeEach(() => {
  state.error = null
})

afterEach(cleanup)

const renderWith = (error: unknown) => {
  state.error = error
  render(<PublicBookingStatusView token="tok-1" />)
}

describe('PublicBookingStatusView error copy', () => {
  it('a revoked link says «revoked»', () => {
    renderWith({ response: { status: 410, data: { code: 'PUBLIC_LINK_REVOKED' } } })
    expect(screen.getByText('errors.linkRevoked')).toBeTruthy()
  })

  it('an expired link says «expired»', () => {
    renderWith({ code: 'PUBLIC_LINK_EXPIRED' })
    expect(screen.getByText('errors.linkExpired')).toBeTruthy()
  })

  it('a 429 asks the visitor to wait', () => {
    renderWith({ response: { status: 429 } })
    expect(screen.getByText('errors.rateLimited')).toBeTruthy()
  })

  it('a 5xx says the service is unavailable', () => {
    renderWith({ response: { status: 502 } })
    expect(screen.getByText('errors.server')).toBeTruthy()
  })

  it('a dropped connection says the connection failed', () => {
    renderWith({ code: 'ERR_NETWORK' })
    expect(screen.getByText('errors.network')).toBeTruthy()
  })
})
