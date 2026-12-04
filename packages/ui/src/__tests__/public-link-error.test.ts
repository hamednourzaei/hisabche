// Every public-page failure is classified once, so the showcase and the booking
// page can never show the same «not found» for six different causes.
import { describe, expect, it } from 'vitest'

import {
  PUBLIC_LINK_ERROR_COPY,
  publicLinkErrorKind,
} from '../components/ui/public-experience/public-link-error'

describe('publicLinkErrorKind', () => {
  it('reads the backend code first: revoked and expired are not «not found»', () => {
    expect(publicLinkErrorKind({ code: 'PUBLIC_LINK_REVOKED' })).toBe('revoked')
    expect(publicLinkErrorKind({ code: 'PUBLIC_LINK_EXPIRED' })).toBe('expired')
    expect(publicLinkErrorKind({ code: 'PUBLIC_LINK_NOT_FOUND' })).toBe('not_found')
    expect(publicLinkErrorKind({ code: 'PUBLIC_LINK_REQUIRED' })).toBe('link_required')
    expect(publicLinkErrorKind({ code: 'PUBLIC_LINK_SCOPE_MISMATCH' })).toBe('link_required')
  })

  it('reads the code from the response body when the client wraps it', () => {
    expect(
      publicLinkErrorKind({ response: { status: 410, data: { code: 'PUBLIC_LINK_REVOKED' } } }),
    ).toBe('revoked')
  })

  it('a 429 is «too many requests», never «not found»', () => {
    expect(publicLinkErrorKind({ response: { status: 429 } })).toBe('rate_limited')
  })

  it('a 5xx is «service unavailable», not a missing page', () => {
    expect(publicLinkErrorKind({ response: { status: 500 } })).toBe('server')
    expect(publicLinkErrorKind({ status: 503 })).toBe('server')
  })

  it('a dropped connection says so instead of blaming the business', () => {
    expect(publicLinkErrorKind({ code: 'ERR_NETWORK' })).toBe('network')
    expect(publicLinkErrorKind({})).toBe('network')
    expect(publicLinkErrorKind(null)).toBe('network')
  })

  it('anything else stays unknown rather than guessed', () => {
    expect(publicLinkErrorKind({ response: { status: 422 } })).toBe('unknown')
    expect(publicLinkErrorKind({ code: 'SOMETHING_ELSE', response: { status: 400 } })).toBe(
      'unknown',
    )
  })
})

describe('PUBLIC_LINK_ERROR_COPY', () => {
  it('gives every kind its own sentence', () => {
    const keys = Object.values(PUBLIC_LINK_ERROR_COPY).map((entry) => entry.key)
    expect(new Set(keys).size).toBe(keys.length)
    expect(Object.keys(PUBLIC_LINK_ERROR_COPY)).toHaveLength(8)
  })

  it('points at a namespace that exists in the messages', () => {
    for (const entry of Object.values(PUBLIC_LINK_ERROR_COPY)) {
      expect(['publicShowcase', 'publicExperience']).toContain(entry.namespace)
      expect(entry.key.startsWith('errors.')).toBe(true)
    }
  })
})
