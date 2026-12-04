// ============================================
// One classifier for every public-page failure.
//
// A public visitor sees a page, not an HTTP status. «Not found», «revoked»,
// «expired», «too many requests», «the service is down» and «no internet» are
// six different sentences — showing one generic «not found» for all of them is
// the bug this module exists to prevent. The mapping is here, once, so the
// showcase and the booking page can never drift apart again.
// ============================================

export type PublicLinkErrorKind =
  | 'revoked'
  | 'expired'
  | 'not_found'
  | 'link_required'
  | 'rate_limited'
  | 'server'
  | 'network'
  | 'unknown'

interface ErrorShape {
  code?: unknown
  status?: unknown
  response?: { status?: unknown; data?: { code?: unknown } }
}

const string = (value: unknown): string => (typeof value === 'string' ? value : '')

export function publicLinkErrorKind(error: unknown): PublicLinkErrorKind {
  const e = (error ?? {}) as ErrorShape
  const code = string(e.code) || string(e.response?.data?.code)
  const status =
    typeof e.response?.status === 'number'
      ? e.response.status
      : typeof e.status === 'number'
        ? e.status
        : 0

  if (code === 'PUBLIC_LINK_REVOKED') return 'revoked'
  if (code === 'PUBLIC_LINK_EXPIRED') return 'expired'
  if (code === 'PUBLIC_LINK_NOT_FOUND' || status === 404) return 'not_found'
  if (
    code === 'PUBLIC_LINK_REQUIRED' ||
    code === 'PUBLIC_LINK_SCOPE_MISMATCH' ||
    status === 401 ||
    status === 403
  ) {
    return 'link_required'
  }
  if (status === 429) return 'rate_limited'
  if (status >= 500) return 'server'
  // A dropped connection has no status and no response body. Say so, instead of
  // pretending the business deleted the page.
  if (
    code === 'ERR_NETWORK' ||
    code === 'ECONNABORTED' ||
    code === 'ETIMEDOUT' ||
    e.response === undefined
  ) {
    return 'network'
  }
  return 'unknown'
}

/** The message key for a kind, and the namespace that owns it. */
export const PUBLIC_LINK_ERROR_COPY: Record<
  PublicLinkErrorKind,
  { namespace: 'publicShowcase' | 'publicExperience'; key: string }
> = {
  revoked: { namespace: 'publicShowcase', key: 'errors.linkRevoked' },
  expired: { namespace: 'publicShowcase', key: 'errors.linkExpired' },
  not_found: { namespace: 'publicShowcase', key: 'errors.linkNotFound' },
  link_required: { namespace: 'publicShowcase', key: 'errors.linkRequired' },
  rate_limited: { namespace: 'publicExperience', key: 'errors.rateLimited' },
  server: { namespace: 'publicExperience', key: 'errors.server' },
  network: { namespace: 'publicExperience', key: 'errors.network' },
  unknown: { namespace: 'publicExperience', key: 'errors.notFound' },
}
