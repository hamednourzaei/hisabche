// Creating an invoice on hisabche.com failed with:
//   "Request header field idempotency-key is not allowed by
//    Access-Control-Allow-Headers in preflight response."
// The API client sends `Idempotency-Key`; the CORS allow-list did not name it.
// Every non-safelisted header the shared API client sends must be allowed.
//
// There are TWO allow-lists (index.ts): `APP_CORS` for the authenticated app,
// and `STOREFRONT_CORS` for `/api/public/*` and `/api/wall/*`, which answer any
// origin WITHOUT credentials. This file used to read only the first
// `allowedHeaders` in the file, so the public one could lose a header the
// shared client sends on a public page and every test stayed green.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { isPublicApiPath } from '../routes/storefront.routes'

const ROOT = join(__dirname, '../../..')
const index = readFileSync(join(ROOT, 'backend/src/index.ts'), 'utf8')

/**
 * The headers named by one named `FastifyCorsOptions` block.
 *
 * Sliced from its `const NAME: FastifyCorsOptions = {` to the first 2-space
 * `}`, then only the `allowedHeaders` array inside it. Throwing on a missing
 * block is deliberate: a renamed constant must fail this test, not silently
 * scan a different list.
 */
function corsBlock(name: string): { headers: string[]; text: string } {
  const start = index.indexOf(`const ${name}: FastifyCorsOptions = {`)
  if (start < 0) throw new Error(`CORS block ${name} not found in backend/src/index.ts`)
  const end = index.indexOf('\n  }', start)
  if (end < 0) throw new Error(`CORS block ${name} is not closed at two-space indentation`)
  const text = index.slice(start, end)

  const list = text.match(/allowedHeaders:\s*\[([\s\S]*?)\]/)?.[1]
  if (list === undefined) throw new Error(`CORS block ${name} names no allowedHeaders`)
  return {
    headers: [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]!.toLowerCase()),
    text,
  }
}

const APP = corsBlock('APP_CORS')
const STOREFRONT = corsBlock('STOREFRONT_CORS')

// Headers a browser sends without asking (CORS-safelisted), or that are not
// request headers at all.
const SAFELISTED = new Set(['accept', 'accept-language', 'content-language', 'content-type'])

// The headers the shared client (packages/api) puts on EVERY request,
// authenticated or public: the bearer token, the business, and the idempotency
// key a retried write carries.
const EVERY_REQUEST = ['authorization', 'x-workspace-id', 'idempotency-key'] as const

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) return name === '__tests__' ? [] : files(p)
    return /\.tsx?$/.test(name) ? [p] : []
  })
}

describe('CORS allow-list covers the headers the web client sends', () => {
  const sent = new Set<string>()
  // 12 Nov 2026 (V63 audit): the admin app is a browser client too; its wall
  // sent `x-wall-token`, which the list did not name.
  const clientFiles = [
    ...files(join(ROOT, 'packages/api/src')),
    ...['hooks', 'lib', 'app'].flatMap((dir) => files(join(ROOT, 'apps/admin', dir))),
  ]
  for (const file of clientFiles) {
    const src = readFileSync(file, 'utf8')
    for (const m of src.matchAll(/headers(?:\[\s*|:\s*\{\s*)'([A-Za-z][A-Za-z-]+)'/g))
      sent.add(m[1]!.toLowerCase())
  }

  it('found the client headers', () => {
    expect(sent).toContain('idempotency-key')
  })

  it('the authenticated app allows every non-safelisted header', () => {
    expect([...sent].filter((h) => !SAFELISTED.has(h) && !APP.headers.includes(h))).toEqual([])
  })

  it('the authenticated app keeps credentials, so the session cookie rides along', () => {
    expect(APP.text).toContain('credentials: true')
  })
})

describe('the public allow-list is guarded too', () => {
  it('answers the three headers every request carries', () => {
    const missing = EVERY_REQUEST.filter((header) => !STOREFRONT.headers.includes(header))
    expect(missing).toEqual([])
  })

  it('keeps the publishable key and the wall token - the only credentials a public page has', () => {
    expect(STOREFRONT.text).toContain('PUBLISHABLE_KEY_HEADER')
    expect(STOREFRONT.headers).toContain('x-wall-token')
  })

  it('never allows credentials: a customer website must not receive the operator session', () => {
    expect(STOREFRONT.text).toContain('credentials: false')
    expect(STOREFRONT.text).not.toContain('credentials: true')
  })

  it('is chosen for public and wall paths only', () => {
    // The delegator is what makes the split real; without it both lists are dead code.
    expect(index).toContain("isPublicApiPath(request.url ?? '') ? STOREFRONT_CORS : APP_CORS")

    for (const url of [
      '/api/public/showcase/spring',
      '/api/public/booking-page/clinic?x=1',
      '/api/wall/display',
    ]) {
      expect(isPublicApiPath(url), url).toBe(true)
    }

    for (const url of [
      '/api/invoices',
      // The staff route is /api/public-links, NOT under /api/public/ — a prefix
      // test without the trailing slash would open the authenticated endpoint
      // to any origin.
      '/api/public-links',
      '/api/public-links/8f00/revoke',
      '/api/admin/plan-limits',
      '/api/wall',
    ]) {
      expect(isPublicApiPath(url), url).toBe(false)
    }
  })
})
