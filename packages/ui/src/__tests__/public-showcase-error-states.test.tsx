// The public showcase must say WHY it cannot open: revoked, expired, missing,
// rate-limited, service down, or no connection. One generic sentence for all of
// them is the defect this file guards.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ error: null as unknown }))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'fa',
}))

vi.mock('@hisabche/api', () => ({
  usePublicShowcase: () => ({
    data: undefined,
    isLoading: false,
    isError: true,
    error: state.error,
  }),
}))

import { PublicShowcaseView } from '../components/ui/public-experience/public-showcase-view'

beforeEach(() => {
  state.error = null
})

afterEach(cleanup)

const renderWith = (error: unknown) => {
  state.error = error
  render(<PublicShowcaseView slug="gallery" />)
}

describe('PublicShowcaseView error copy', () => {
  it('a revoked link says «revoked»', () => {
    renderWith({ response: { status: 410, data: { code: 'PUBLIC_LINK_REVOKED' } } })
    expect(screen.getByText('errors.linkRevoked')).toBeTruthy()
    expect(screen.queryByText('errors.linkNotFound')).toBeNull()
  })

  it('an expired link says «expired», not «revoked»', () => {
    renderWith({ code: 'PUBLIC_LINK_EXPIRED' })
    expect(screen.getByText('errors.linkExpired')).toBeTruthy()
    expect(screen.queryByText('errors.linkRevoked')).toBeNull()
  })

  it('a 429 asks the visitor to wait instead of pretending the page is gone', () => {
    renderWith({ response: { status: 429 } })
    expect(screen.getByText('errors.rateLimited')).toBeTruthy()
    expect(screen.queryByText('errors.linkNotFound')).toBeNull()
  })

  it('a 5xx says the service is unavailable', () => {
    renderWith({ response: { status: 503 } })
    expect(screen.getByText('errors.server')).toBeTruthy()
  })

  it('a dropped connection says the connection failed', () => {
    renderWith({ code: 'ERR_NETWORK' })
    expect(screen.getByText('errors.network')).toBeTruthy()
  })
})
