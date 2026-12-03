import axios, { AxiosInstance, AxiosError, type AxiosAdapter } from 'axios'
import { getToken, tokenReady, setOfflineTokenMode } from './tokenProvider'
import { getActiveWorkspaceId, whenWorkspaceKnown } from './active-workspace'
import { endpointAvailability } from '@hisabche/validation'
import {
  activeBaseUrl,
  canReplay,
  configureEdgeFailover,
  edgeFailoverConfig,
  isEdgeFailure,
  markEdgeDown,
} from './edge-failover'
import { readStorage, writeStorage, STORAGE_KEYS } from '../storage'
// Side-effect import: auto-registers the browser adapter when localStorage
// exists. On React Native the host app registers a SecureStore adapter.
import '../storage/web'

// ============================================
// Types
// ============================================
export interface ApiResponse<T = unknown> {
  data: T
  message?: string
  status: number
}

export interface ApiError {
  message: string
  code: string
  status: number
  details?: Record<string, string[]> | undefined
  /** PLAN_LIMIT_REACHED: which ceiling, how high, how much is used. */
  limit?: { feature: string; limit: number; used: number } | undefined
  /** BARCODE_AMBIGUOUS: every product carrying the scanned barcode. */
  candidates?: unknown[] | undefined
  /**
   * ⚠️ The status and body again, in the shape every screen reads
   * (`error.response.status`, `error.response.data`). This object replaced the
   * axios error, so 26 screens reading that shape never saw a 503 («not
   * configured») or a 403, and `apiErrorMessage`/`apiErrorFields` never saw the
   * server's message (live audit #33: a storefront that was simply not set up
   * read «دریافت اطلاعات انجام نشد»).
   */
  response?: { status: number; data: unknown } | undefined
}

export type AppEdition = 'offline' | 'cloud'

export interface LocalTransportRequest {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  path: string
  params?: Record<string, string | number | boolean | undefined | null> | undefined
  body?: unknown | undefined
  headers?: Record<string, string | undefined> | undefined
}

export interface LocalTransportResponse<T = unknown> {
  status: number
  data: T
  headers?: Record<string, string> | undefined
}

export type LocalTransportAdapter = (req: LocalTransportRequest) => Promise<LocalTransportResponse>

// ============================================
// Client Setup
// ============================================
// Guarded against a renderer without Node globals: the Electron renderer has no
// `process`, so this package must not crash on import there. Host apps that
// need a different base URL re-point `apiClient.defaults.baseURL` after import.
const env: Record<string, string | undefined> = typeof process !== 'undefined' ? process.env : {}

/**
 * Read a build-time public env var.
 *
 * Both bundlers substitute these by matching the *literal* text
 * `process.env.NEXT_PUBLIC_…` / `process.env.EXPO_PUBLIC_…` in the source, so
 * each one has to be written out in full. Reading them through the `env` object
 * above would leave the value `undefined` in any browser or native bundle,
 * where there is no real `process` to fall back on.
 *
 * The `typeof process` guard keeps this safe in the Electron renderer, which
 * has no Node globals.
 */
function publicEnv(): string | undefined {
  const fromNext = typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_API_URL : undefined
  const fromExpo = typeof process !== 'undefined' ? process.env.EXPO_PUBLIC_API_URL : undefined

  return normalizeBaseUrl(fromNext || fromExpo)
}

/**
 * Clean a base URL coming from configuration.
 *
 * Exported because host apps re-point `apiClient.defaults.baseURL` from their
 * own config sources; each one has to sanitise the same way or the fix only
 * covers whichever path happens to run.
 *
 * Trims surrounding whitespace: `set VAR=http://host/api && cmd` in Windows
 * cmd.exe swallows the space before `&&` into the value, which turns every
 * request path into `/api%20/auth/login`. A trailing slash is stripped for the
 * same class of reason — it produces `//auth/login`.
 */
export function normalizeBaseUrl(value: string | undefined | null): string | undefined {
  const trimmed = value?.trim()
  if (!trimmed) return undefined

  return trimmed.replace(/\/+$/, '')
}

// Mobile sets EXPO_PUBLIC_API_URL per EAS profile (staging for development and
// preview builds). Before this was read, every mobile build — including local
// `expo start` — talked to the production API regardless of profile.
/**
 * Does this URL address a collection rather than one record?
 *
 * A trailing id segment — uuid, or a bare number — means "one thing", and a
 * pagination default has no meaning there. Everything else is treated as a
 * collection, so a new list endpoint keeps the default without extra wiring.
 */
const ID_SEGMENT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$|^\d+$/i

export function isCollectionUrl(url: string | undefined): boolean {
  if (!url) return false

  const path = url.split('?')[0]?.replace(/\/$/, '') ?? ''
  const lastSegment = path.split('/').pop() ?? ''

  return !ID_SEGMENT.test(lastSegment)
}

const BASE_URL = publicEnv() || 'https://api.hisabche.com/api'

/**
 * The DIRECT Render address, used when the Cloudflare edge fails
 * (lib/edge-failover.ts). Written out literally for the same bundler reason as
 * publicEnv(). Unset → no failover, and nothing else changes.
 */
function publicFallbackEnv(): string | undefined {
  const fromNext =
    typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_API_FALLBACK_URL : undefined
  const fromExpo =
    typeof process !== 'undefined' ? process.env.EXPO_PUBLIC_API_FALLBACK_URL : undefined
  return normalizeBaseUrl(fromNext || fromExpo)
}

{
  const fallback = publicFallbackEnv()
  if (fallback) configureEdgeFailover({ primary: BASE_URL, fallback })
}
const isDev = env.NODE_ENV !== 'production'

// حداکثر زمانی که یک درخواست منتظر آماده شدن Auth Store می‌ماند (میلی‌ثانیه)
const TOKEN_READY_TIMEOUT_MS = 2000

const devLog = (...args: unknown[]) => {
  if (isDev) console.log(...args)
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
})

// ============================================
// Edition & Transport Setup
// ============================================
let currentEdition: AppEdition =
  (readStorage(STORAGE_KEYS.edition) as AppEdition) === 'offline' ? 'offline' : 'cloud'

if (currentEdition === 'offline') {
  setOfflineTokenMode(true)
}

export function setAppEdition(edition: AppEdition): void {
  currentEdition = edition
  writeStorage(STORAGE_KEYS.edition, edition)
  if (edition === 'offline') {
    setOfflineTokenMode(true)
  }
}

export function getAppEdition(): AppEdition {
  return currentEdition
}

let localTransportAdapter: LocalTransportAdapter | null = null

export function registerLocalTransport(adapter: LocalTransportAdapter): void {
  localTransportAdapter = adapter
}

type SyncRequestedListener = () => void
const syncRequestedListeners = new Set<SyncRequestedListener>()

/**
 * Signal that a local write just landed and should be pushed to the server soon.
 */
export function requestSyncSoon(): void {
  for (const listener of syncRequestedListeners) {
    try {
      listener()
    } catch {
      // safe broadcast
    }
  }
}

/**
 * Listen for sync requests triggered by local-first writes.
 */
export function onSyncRequested(listener: SyncRequestedListener): () => void {
  syncRequestedListeners.add(listener)
  return () => {
    syncRequestedListeners.delete(listener)
  }
}

export type SyncCoordinatorLifecycleState =
  'success' | 'partial' | 'failed' | 'running' | 'offline' | 'conflict'

export interface SyncCoordinatorOutcome {
  ok: boolean
  status?: SyncCoordinatorLifecycleState | undefined
  pushedCount?: number | undefined
  pushFailureCount?: number | undefined
  pulledCount?: number | undefined
  conflictCount?: number | undefined
  error?: string | undefined
}

type SyncCoordinator = () => Promise<boolean | SyncCoordinatorOutcome>
let registeredSyncCoordinator: SyncCoordinator | null = null

/** Register the host's push+pull sync coordinator so Sync Center executes real sync. */
export function registerSyncCoordinator(coordinator: SyncCoordinator): () => void {
  registeredSyncCoordinator = coordinator
  return () => {
    if (registeredSyncCoordinator === coordinator) registeredSyncCoordinator = null
  }
}

export async function runRegisteredSyncDetailed(): Promise<
  Omit<SyncCoordinatorOutcome, 'status'> & {
    status: SyncCoordinatorLifecycleState | 'no_coordinator'
  }
> {
  if (!registeredSyncCoordinator) {
    requestSyncSoon()
    return { ok: false, status: 'no_coordinator' }
  }
  try {
    const raw = await registeredSyncCoordinator()
    if (typeof raw === 'boolean') {
      return { ok: raw, status: raw ? 'success' : 'failed' }
    }
    return {
      ...raw,
      status: raw.status ?? (raw.ok ? 'success' : 'failed'),
    }
  } catch (err) {
    return {
      ok: false,
      status: 'failed',
      error: err instanceof Error ? err.message : String(err),
    }
  }
}

/** Runs the registered push+pull sync coordinator and reports honest outcome. */
export async function runRegisteredSync(): Promise<'synced' | 'failed' | 'no_coordinator'> {
  const res = await runRegisteredSyncDetailed()
  if (res.status === 'no_coordinator') return 'no_coordinator'
  return res.status === 'success' || res.ok ? 'synced' : 'failed'
}

/**
 * Header the local engine reads to decide whether a write must ALSO be queued
 * for the server. Set by `localRequest` alone; the offline edition never sends
 * it (there is no server to sync to), so its behaviour is unchanged.
 */
export const LOCAL_QUEUE_HEADER = 'x-hisabche-queue'

/**
 * The account that made the change, for the outbox row F1 stamps (D2). The
 * host's adapter supplies it from the same `currentOutboxOwner()` the device
 * queue uses — one source for «who did this».
 */
export const LOCAL_OWNER_HEADER = 'x-hisabche-user-id'

/**
 * Write to the device's local engine from the CLOUD edition.
 *
 * An offline sale has to be written by the one local engine — invoice, lines,
 * stock, party balance, KPI projection — AND the outbox row that asks the sync
 * engine to send it, in one SQLite transaction. This is that door: it calls
 * the host's registered local transport directly, whatever the edition is.
 *
 * Returns `null` when no host adapter is registered (the web build), so the
 * caller keeps its previous path instead of losing the sale.
 */
export async function localRequest<T = unknown>(
  method: LocalTransportRequest['method'],
  path: string,
  body?: unknown,
  params?: LocalTransportRequest['params'],
): Promise<T | null> {
  if (!localTransportAdapter) return null

  const headers: Record<string, string | undefined> = {}
  if (currentEdition !== 'offline') headers[LOCAL_QUEUE_HEADER] = '1'
  const workspaceId = getActiveWorkspaceId()
  if (workspaceId) headers[WORKSPACE_HEADER] = workspaceId
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const res = await localTransportAdapter({
    method,
    path,
    headers,
    body,
    ...(params ? { params } : {}),
  })
  if (res.status >= 200 && res.status < 300) return res.data as T

  const message =
    typeof res.data === 'object' && res.data !== null && 'error' in res.data
      ? String((res.data as Record<string, unknown>).error)
      : `Local request failed with status code ${res.status}`
  const error = new Error(message) as Error & { response?: { status: number; data: unknown } }
  error.response = { status: res.status, data: res.data }
  throw error
}

/**
 * The adapter used when the edition is NOT offline.
 *
 * ⚠️ THE HOST ADAPTER MUST BE REGISTERED, NOT ASSIGNED.
 *
 * The shell used to write `apiClient.defaults.adapter = hostAdapter`, which
 * REPLACED the switch below: the offline branch was gone, and every request
 * in the offline edition went to the cloud through the main-process proxy
 * instead of the local engine. The button «نسخه‌ی محلی» therefore asked the
 * internet for a workspace, got nothing, and did nothing.
 *
 * A host (Electron main process, React Native host) registers its adapter
 * here; the edition decides which one runs.
 */
let fallbackAdapter: AxiosAdapter | null = null

export function registerFallbackTransport(adapter: AxiosAdapter): void {
  fallbackAdapter = adapter
}

const defaultAxiosAdapter = axios.getAdapter(apiClient.defaults.adapter)

// ============================================
// The offline gate, before the request
//
// The offline endpoint matrix (@hisabche/validation) says which endpoints the
// device runs. One it does not run is refused HERE, before the engine, with the
// same 501 body the engine would give — and announced to whoever listens (the
// shell's notice), so the person is told «this needs the online edition» instead
// of reading a failed list. The engine's own 501 stays as the second line.
// ============================================

export interface OfflineRefusal {
  feature: string
  availability: 'online_required' | 'not_supported'
  method: string
  path: string
}

const refusalListeners = new Set<(refusal: OfflineRefusal) => void>()

/** Listen for requests the offline gate refused. Returns the unsubscribe. */
export function onOfflineRefusal(listener: (refusal: OfflineRefusal) => void): () => void {
  refusalListeners.add(listener)
  return () => {
    refusalListeners.delete(listener)
  }
}

apiClient.defaults.adapter = async (config) => {
  if (currentEdition === 'offline' && localTransportAdapter) {
    const method = (config.method?.toUpperCase() || 'GET') as LocalTransportRequest['method']

    let path = config.url || '/'
    if (path.startsWith('http://') || path.startsWith('https://')) {
      try {
        const u = new URL(path)
        path = u.pathname + u.search
      } catch {
        // keep path as is
      }
    }

    let body = config.data
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body)
      } catch {
        // keep body as string
      }
    }

    const headers: Record<string, string | undefined> = {}
    if (config.headers) {
      if (typeof config.headers.toJSON === 'function') {
        Object.assign(headers, config.headers.toJSON())
      } else {
        for (const [k, v] of Object.entries(config.headers)) {
          if (typeof v === 'string') {
            headers[k] = v
          } else if (v !== undefined && v !== null) {
            headers[k] = String(v)
          }
        }
      }
    }

    if (config.headers?.['Idempotency-Key']) {
      headers['Idempotency-Key'] = String(config.headers['Idempotency-Key'])
    }
    if (config.headers?.[WORKSPACE_HEADER]) {
      headers[WORKSPACE_HEADER] = String(config.headers[WORKSPACE_HEADER])
    }
    if (config.headers?.['Accept-Language']) {
      headers['Accept-Language'] = String(config.headers['Accept-Language'])
    }

    const params = config.params as
      Record<string, string | number | boolean | undefined | null> | undefined

    const verdict = endpointAvailability(method, path)
    if (verdict && verdict.status !== 'available') {
      const refusal: OfflineRefusal = {
        feature: verdict.feature,
        availability: verdict.status,
        method,
        path,
      }
      refusalListeners.forEach((listener) => listener(refusal))
      const data = {
        error: 'This feature is not available offline',
        code: 'OFFLINE_NOT_AVAILABLE',
        message: 'This feature is not available offline',
        details: { availability: verdict.status },
        feature: verdict.feature,
      }
      return Promise.reject(
        new AxiosError(data.error, '501', config, null, {
          data,
          status: 501,
          statusText: '501',
          headers: {},
          config,
        }),
      )
    }

    const res = await localTransportAdapter({
      method,
      path,
      params,
      body,
      headers,
    })

    if (res.status >= 200 && res.status < 300) {
      return {
        data: res.data,
        status: res.status,
        statusText: res.status === 201 ? 'Created' : 'OK',
        headers: res.headers ?? {},
        config,
      }
    }

    const axiosError = new AxiosError(
      typeof res.data === 'object' && res.data !== null && 'error' in res.data
        ? String((res.data as Record<string, unknown>).error)
        : `Request failed with status code ${res.status}`,
      String(res.status),
      config,
      null,
      {
        data: res.data,
        status: res.status,
        statusText: String(res.status),
        headers: res.headers ?? {},
        config,
      },
    )
    return Promise.reject(axiosError)
  }

  return (fallbackAdapter ?? defaultAxiosAdapter)(config)
}

// ============================================
// Helpers
// ============================================
// ✅ callback برای ۴۰۱ — بدون import از Store
let onUnauthorized: (() => void) | null = null

export function setOnUnauthorized(callback: () => void): void {
  onUnauthorized = callback
}

/**
 * Exchanges the stored refresh token for a new access token and returns it,
 * or null when the session cannot be renewed. Registered by the store, like
 * `onUnauthorized`, so this package never imports the store.
 */
let refreshSession: (() => Promise<string | null>) | null = null

export function setRefreshSession(fn: () => Promise<string | null>): void {
  refreshSession = fn
}

// Single flight: ten requests failing together trigger ONE refresh, not ten —
// Supabase rotates refresh tokens, so parallel refreshes would invalidate
// each other and log the user out.
let refreshInFlight: Promise<string | null> | null = null

function refreshOnce(): Promise<string | null> {
  if (!refreshSession) return Promise.resolve(null)
  if (!refreshInFlight) {
    refreshInFlight = refreshSession()
      .catch(() => null)
      .finally(() => {
        refreshInFlight = null
      })
  }
  return refreshInFlight
}

/**
 * The server asks for a fresh authenticator code before a sensitive action
 * (workspace two-step policy, V61 B.2.25). The UI registers ONE handler — a
 * dialog — that resolves to the new access token, or null when the person
 * cancels. Registered like `setRefreshSession`, so this package never imports
 * the store or the UI.
 */
export const STEP_UP_REQUIRED_CODE = 'WORKSPACE_STEP_UP_REQUIRED'

let stepUpHandler: ((capability: string | null) => Promise<string | null>) | null = null

export function setStepUpHandler(
  handler: ((capability: string | null) => Promise<string | null>) | null,
): void {
  stepUpHandler = handler
}

// One dialog for a burst of refused requests, like refreshOnce.
let stepUpInFlight: Promise<string | null> | null = null

function stepUpOnce(capability: string | null): Promise<string | null> {
  if (!stepUpHandler) return Promise.resolve(null)
  if (!stepUpInFlight) {
    stepUpInFlight = stepUpHandler(capability)
      .catch(() => null)
      .finally(() => {
        stepUpInFlight = null
      })
  }
  return stepUpInFlight
}

/**
 * The server's code for a write refused because the workspace's subscription
 * has ended (HTTP 402). Stable — the backend guard in
 * `backend/src/middleware/subscription.middleware.ts` sends exactly this.
 */
/** The header the server reads the requested workspace from (workspace.middleware.ts). */
export const WORKSPACE_HEADER = 'x-workspace-id'

export const SUBSCRIPTION_EXPIRED_CODE = 'SUBSCRIPTION_EXPIRED'

// Same shape as onUnauthorized: the store registers it, so this package never
// imports the store (which imports this package).
let onSubscriptionExpired: (() => void) | null = null

export function setOnSubscriptionExpired(callback: () => void): void {
  onSubscriptionExpired = callback
}

// ✅ صبر با سقف زمانی؛ اگر Store هیچ‌وقت آماده نشد (مثلاً کاربر مهمان)،
// درخواست بعد از timeout بدون توکن ارسال می‌شود (نه اینکه برای همیشه بلاک بماند)
function waitForTokenReady(): Promise<void> {
  return Promise.race([
    tokenReady,
    new Promise<void>((resolve) => setTimeout(resolve, TOKEN_READY_TIMEOUT_MS)),
  ])
}

/**
 * Whether a JWT's `exp` is past or within 30 seconds. Reads the payload we
 * already hold — not a security check; the server still verifies every token.
 * A token with no readable `exp` is left alone (no answer is not an answer).
 */
export function isExpiring(token: string, now: number = Date.now()): boolean {
  try {
    const payload = token.split('.')[1]
    if (!payload) return false
    const { exp } = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as {
      exp?: unknown
    }
    return typeof exp === 'number' && exp * 1000 - now < 30_000
  } catch {
    return false
  }
}

// ============================================
// Request Interceptor
// ============================================
apiClient.interceptors.request.use(
  async (config) => {
    const requestUrl = String(config.url ?? '')
    const isPublicEndpoint = /^(?:https?:\/\/[^/]+)?\/?(?:api\/)?public(?:\/|\?|$)/.test(requestUrl)

    // In offline edition (or unauthenticated /public/* routes), token readiness,
    // edge failover, and token refresh are skipped so public pages never leak JWTs.
    if (currentEdition !== 'offline' && !isPublicEndpoint) {
      // ✅ صبر می‌کنیم تا Store توکن‌گیر را ثبت کند (یا سقف زمانی برسد)
      // این کار جلوی 401 کاذب ناشی از race بین mount شدن صفحه و hydrate شدن session را می‌گیرد
      await waitForTokenReady()

      // The edge failed recently → the direct Render address (edge-failover.ts).
      const base = activeBaseUrl(config.baseURL ?? apiClient.defaults.baseURL)
      if (base !== undefined) config.baseURL = base

      // ⚠️ RENEW BEFORE SENDING, NOT AFTER THE 401.
      //
      // Supabase's auth log showed ~36 `GET /user` → 403 "token is expired" in
      // 13 seconds: every request of a page went out with the stale token, each
      // was verified and refused, and only then did one refresh happen. A token
      // whose `exp` has passed (or is about to) is renewed first — through the
      // same single-flight refresh, so ten requests cause one renewal.
      const current = getToken()
      const isAuthRoute = /\/auth\/(login|signup|refresh|logout)(\/|\?|$)/.test(
        String(config.url ?? ''),
      )
      if (current && !isAuthRoute && refreshSession && isExpiring(current)) {
        await refreshOnce().catch(() => null)
      }

      // ✅ فقط از Token Provider می‌خوانیم
      const token = getToken()
      // A retry after a refresh already carries the renewed token; the store may
      // not have been written yet, and overwriting it here would resend the
      // expired one and end the session for no reason.
      const retried = (config as { _retriedAfterRefresh?: boolean })._retriedAfterRefresh === true

      const keepRenewed = retried && Boolean(config.headers.Authorization)

      if (token && !keepRenewed) {
        config.headers.Authorization = `Bearer ${token}`
      } else {
        devLog('[API Client] no token — unauthenticated request')
      }
    }

    // ⚠️ WHICH BUSINESS — on every request.
    //
    // The server accepts a requested workspace in `x-workspace-id` and checks
    // it against the membership. Nothing ever sent it. With ONE workspace the
    // server picks it; with two it refuses every request («an explicit
    // workspace must be selected», 403). Creating a sandbox gives a person
    // their second workspace — so pressing «محیط آزمایشی» locked the owner
    // out of the sandbox AND of their real books, on every screen, and the
    // notice with the way back is itself read through a refused request.
    //
    // A request, not an authorization: the server still decides.
    if (!isPublicEndpoint) {
      const workspace = getActiveWorkspaceId()
      if (workspace && !config.headers[WORKSPACE_HEADER])
        config.headers[WORKSPACE_HEADER] = workspace
    }

    // ✅ زبان از لایه‌ی storage خوانده می‌شود (localStorage روی وب،
    // SecureStore روی موبایل) — این فایل دیگر پلتفرم را نمی‌شناسد.
    config.headers['Accept-Language'] = readStorage(STORAGE_KEYS.language) || 'fa-AF'

    // ✅ FIX: قبلاً limit=50 روی axios instance به‌صورت گلوبال ست شده بود و
    // به تمام درخواست‌ها (حتی POST) اضافه می‌شد. حالا فقط برای GETِ
    // مجموعه‌ای، و فقط وقتی خودِ درخواست limit مشخص نکرده باشد.
    //
    // A single-item read is not a collection: `GET /invoices/:id?limit=50` was
    // reaching production, where the stray parameter became part of the server
    // cache key and made an item read look like a list read.
    if (
      config.method?.toLowerCase() === 'get' &&
      config.params?.limit === undefined &&
      isCollectionUrl(config.url)
    ) {
      config.params = { ...config.params, limit: 50 }
    }

    return config
  },
  (error) => Promise.reject(error),
)

// ============================================
// Response Interceptor
// ============================================
apiClient.interceptors.response.use(
  (response) => response,
  (
    error: AxiosError<{
      message?: string
      code?: string
      details?: Record<string, string[]>
    }>,
  ) => {
    // ⚠️ A request WE cancelled (AbortController / React Query's signal) is
    // passed through untouched. Wrapped like other failures it had no
    // response, so it read as NETWORK_ERROR — which the offline paths treat as
    // "the device is offline, queue it / read the device database".
    if (axios.isCancel(error)) return Promise.reject(error)

    // ─── The Cloudflare edge failed → the direct address (edge-failover.ts) ─
    if (currentEdition !== 'offline') {
      const failover = edgeFailoverConfig()
      const sent = error.config as (typeof error.config & { _edgeRetried?: boolean }) | undefined
      if (
        failover &&
        sent &&
        !sent._edgeRetried &&
        normalizeBaseUrl(sent.baseURL) === failover.primary &&
        isEdgeFailure({
          hasResponse: Boolean(error.response),
          status: error.response?.status,
          contentType: String(error.response?.headers?.['content-type'] ?? ''),
          code: error.code,
        })
      ) {
        markEdgeDown()
        if (canReplay(sent.method, sent.headers as Record<string, unknown> | undefined)) {
          sent._edgeRetried = true
          sent.baseURL = failover.fallback
          return apiClient.request(sent)
        }
      }
    }

    const responseData = error.response?.data as Record<string, unknown> | undefined

    // ─── Expired access token → renew once, retry once (cloud edition only) ──
    if (currentEdition !== 'offline') {
      const original = error.config as
        (typeof error.config & { _retriedAfterRefresh?: boolean }) | undefined
      if (
        error.response?.status === 401 &&
        original &&
        !original._retriedAfterRefresh &&
        // Only the credential endpoints themselves are excluded: a 401 from
        // /auth/login is a wrong password, not an expired session. /auth/me IS
        // renewed — it is what a reload after an hour calls first.
        !/\/auth\/(login|signup|refresh|logout)(\/|\?|$)/.test(String(original.url ?? ''))
      ) {
        original._retriedAfterRefresh = true
        return refreshOnce().then((token) => {
          if (!token) {
            onUnauthorized?.()
            return Promise.reject({
              message: (responseData?.error as string | undefined) || 'Session expired',
              code: (responseData?.code as string | undefined) || 'UNAUTHORIZED',
              status: 401,
            } satisfies ApiError)
          }
          original.headers = original.headers ?? {}
          ;(original.headers as Record<string, string>).Authorization = `Bearer ${token}`
          return apiClient.request(original)
        })
      }
    }

    // ─── A sensitive action needs a fresh authenticator code → ask, retry once ─
    {
      const sent = error.config as
        (typeof error.config & { _retriedAfterStepUp?: boolean }) | undefined
      if (
        error.response?.status === 403 &&
        responseData?.code === STEP_UP_REQUIRED_CODE &&
        sent &&
        !sent._retriedAfterStepUp &&
        stepUpHandler
      ) {
        sent._retriedAfterStepUp = true
        const capability =
          typeof responseData?.capability === 'string' ? responseData.capability : null
        return stepUpOnce(capability).then((token) => {
          if (!token) {
            return Promise.reject({
              message: (responseData?.error as string | undefined) || 'Two-step code required',
              code: STEP_UP_REQUIRED_CODE,
              status: 403,
            } satisfies ApiError)
          }
          sent.headers = sent.headers ?? {}
          ;(sent.headers as Record<string, string>).Authorization = `Bearer ${token}`
          return apiClient.request(sent)
        })
      }
    }

    // ─── Sent before the business was known → send again once it is ─────────
    // The server refuses a request without `x-workspace-id` when the person has
    // more than one business (WORKSPACE_FORBIDDEN, 403). The first burst after a
    // fresh sign-in leaves before the workspace list has answered, so those
    // reads stayed 403 until a manual reload. Only a request that carried NO
    // workspace is replayed, once; a stale id the server rejected is not.
    {
      const sent = error.config as
        (typeof error.config & { _retriedWithWorkspace?: boolean }) | undefined
      if (
        error.response?.status === 403 &&
        responseData?.code === 'WORKSPACE_FORBIDDEN' &&
        sent &&
        !sent._retriedWithWorkspace &&
        !sent.headers?.[WORKSPACE_HEADER]
      ) {
        sent._retriedWithWorkspace = true
        // Replayed even when no workspace arrives: the flag above makes that
        // second refusal take the normal path below, wrapped like any other error.
        return whenWorkspaceKnown(5000).then((workspace) => {
          sent.headers = sent.headers ?? {}
          if (workspace) (sent.headers as Record<string, string>)[WORKSPACE_HEADER] = workspace
          return apiClient.request(sent)
        })
      }
    }

    const apiError: ApiError = {
      // ✅ FIX: اکثر route های بک‌اند خطا رو با کلید `error` برمی‌گردونن
      // (مثلاً { error: 'Wrong email' })، نه `message` — قبلاً این‌جا
      // فقط responseData?.message چک می‌شد، پس همیشه به پیام عمومی
      // axios ("Request failed with status code 400") سقوط می‌کرد و
      // پیام واقعی سرور هیچ‌وقت به کاربر نمی‌رسید.
      message:
        (typeof responseData?.error === 'string' ? responseData.error : undefined) ||
        (typeof responseData?.message === 'string' ? responseData.message : undefined) ||
        error.message ||
        'An unexpected error occurred',
      // ⚠️ No response at all is not a server error. It used to arrive as
      // status 500 / UNKNOWN_ERROR — indistinguishable from the server failing
      // — so nothing could decide "the network is down, queue it".
      code:
        (typeof responseData?.code === 'string' ? responseData.code : undefined) ||
        (error.response ? 'UNKNOWN_ERROR' : 'NETWORK_ERROR'),
      status: error.response?.status || 500,
      ...(responseData?.details
        ? { details: responseData.details as Record<string, string[]> }
        : {}),
      ...(error.response
        ? { response: { status: error.response.status, data: responseData } }
        : {}),
      ...(responseData?.code === 'PLAN_LIMIT_REACHED'
        ? {
            limit: {
              feature: String(responseData.feature ?? ''),
              limit: Number(responseData.limit ?? 0),
              used: Number(responseData.used ?? 0),
            },
          }
        : {}),
      // BARCODE_AMBIGUOUS: the products the cashier must choose between.
      ...(responseData?.code === 'BARCODE_AMBIGUOUS' && Array.isArray(responseData.products)
        ? { candidates: responseData.products as unknown[] }
        : {}),
    }

    if (currentEdition !== 'offline') {
      // ✅ ۴۰۱ → فقط callback صدا می‌شود (بدون logout، بدون loop)
      // ✅ بدون گیت پلتفرم — callback فقط وقتی ثبت شده باشد صدا می‌شود،
      // پس روی سرور بی‌اثر و روی موبایل (که window دارد ولی مرورگر نیست) درست است.
      if (apiError.status === 401) {
        devLog('[API Client] 401 — triggering onUnauthorized callback')
        onUnauthorized?.()
      }

      // 402 alone is not enough: only the subscription lock raises the notice,
      // so an unrelated 402 is never explained as "your subscription ended".
      if (apiError.status === 402 && apiError.code === SUBSCRIPTION_EXPIRED_CODE) {
        onSubscriptionExpired?.()
      }
    }

    return Promise.reject(apiError)
  },
)

export default apiClient
