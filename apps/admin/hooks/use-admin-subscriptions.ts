'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient, asList } from '@hisabche/api'

/**
 * Admin subscription management.
 *
 * Endpoints (verified against backend/src/routes/admin.routes.ts and
 * AdminService — not assumed):
 *
 *   GET   /admin/subscriptions?plan=&status=&limit=&offset=
 *         -> { subscriptions, total, limit, offset }
 *   PATCH /admin/subscriptions/:id/plan    { plan, reason? }
 *   PATCH /admin/subscriptions/:id/status  { status, reason? }
 *
 * Both mutations are audited server-side with before/after snapshots and the
 * acting admin. There is no client-side write of any kind.
 *
 * ⚠️ NOT IMPLEMENTED HERE: date-bucketed expiry ("expires in 3 days / 7 days /
 * 30 days"). `listPastDueSubscriptions` filters on `status = 'past_due'`, not
 * on `period_end`, and `listSubscriptions` has no date filter. Bucketing a
 * paged list client-side would only bucket the page in front of you and would
 * quietly under-report — so it is absent rather than wrong. It needs a backend
 * date-range filter first.
 */

/** The real enums from packages/validation — a closed vocabulary, not strings. */
export const PLANS = ['free', 'pro', 'enterprise'] as const
export const STATUSES = ['active', 'trial', 'expired', 'cancelled', 'past_due'] as const

export type Plan = (typeof PLANS)[number]
export type SubscriptionStatus = (typeof STATUSES)[number]

export interface AdminSubscription {
  id: string
  user_id: string | null
  workspace_id: string | null
  plan: string
  status: string
  is_trial: boolean | null
  trial_used: boolean | null
  trial_started_at: string | null
  trial_ends_at: string | null
  period_start: string | null
  period_end: string | null
  cancel_at_period_end: boolean | null
  stripe_customer_id: string | null
  stripe_subscription_id: string | null
  created_at: string
  updated_at: string
}

export interface SubscriptionListParams {
  plan?: Plan
  status?: SubscriptionStatus
  limit?: number
  offset?: number
}

export interface AdminSubscriptionList {
  subscriptions: AdminSubscription[]
  total: number
  limit: number
  offset: number
}

export const adminSubscriptionKeys = {
  all: ['admin', 'subscriptions'] as const,
  list: (params: SubscriptionListParams) => [...adminSubscriptionKeys.all, 'list', params] as const,
}

export function useAdminSubscriptions(params: SubscriptionListParams) {
  return useQuery<AdminSubscriptionList>({
    queryKey: adminSubscriptionKeys.list(params),
    queryFn: async () => {
      const response = await apiClient.get('/admin/subscriptions', { params })
      return response.data
    },
    placeholderData: keepPreviousData,
    staleTime: 1000 * 30,
    retry: false,
  })
}

/** The server's before/after envelope for every governed subscription write. */
export interface SubscriptionMutationResult {
  subscription: AdminSubscription
  previous: Record<string, unknown>
}

/**
 * Raised when the server answered 2xx but the row it returned does not show
 * the change the operator asked for. An HTTP 200 is not the outcome; the stored
 * row is. The dialog maps this code to a translated message.
 */
export const SUBSCRIPTION_EFFECT_NOT_VERIFIED = 'SUBSCRIPTION_EFFECT_NOT_VERIFIED'

function stepUpHeaders(stepUpTimestamp: string) {
  return { headers: { 'X-Admin-Step-Up-Timestamp': stepUpTimestamp } }
}

/**
 * Change a subscription's plan.
 *
 * `reason` is written into the audit record by the operator, and the step-up
 * timestamp proves the TOTP check the backend requires for this write. Both are
 * mandatory here because the route refuses the request without them in
 * production.
 */
export function useUpdateSubscriptionPlan() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      subscriptionId,
      plan,
      reason,
      stepUpTimestamp,
    }: {
      subscriptionId: string
      plan: Plan
      reason: string
      stepUpTimestamp: string
    }) => {
      const response = await apiClient.patch(
        `/admin/subscriptions/${subscriptionId}/plan`,
        { plan, reason },
        stepUpHeaders(stepUpTimestamp),
      )
      const result = response.data as SubscriptionMutationResult
      if (result.subscription?.plan !== plan) {
        throw new Error(SUBSCRIPTION_EFFECT_NOT_VERIFIED)
      }
      return result
    },
    onSuccess: () => invalidateSubscriptionSurfaces(queryClient),
  })
}

export function useUpdateSubscriptionStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      subscriptionId,
      status,
      reason,
      stepUpTimestamp,
    }: {
      subscriptionId: string
      status: SubscriptionStatus
      reason: string
      stepUpTimestamp: string
    }) => {
      const response = await apiClient.patch(
        `/admin/subscriptions/${subscriptionId}/status`,
        { status, reason },
        stepUpHeaders(stepUpTimestamp),
      )
      const result = response.data as SubscriptionMutationResult
      if (result.subscription?.status !== status) {
        throw new Error(SUBSCRIPTION_EFFECT_NOT_VERIFIED)
      }
      return result
    },
    onSuccess: () => invalidateSubscriptionSurfaces(queryClient),
  })
}

/**
 * Renew the CURRENT plan for another period.
 *
 * This is the action the plan dropdown used to swallow: choosing the plan the
 * workspace already has returned early and did nothing, so «تمدید با همین پلن»
 * had no path at all.
 */
export function useRenewSubscription() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      subscriptionId,
      reason,
      stepUpTimestamp,
    }: {
      subscriptionId: string
      reason: string
      stepUpTimestamp: string
    }) => {
      const response = await apiClient.post(
        `/admin/subscriptions/${subscriptionId}/renew`,
        { reason },
        stepUpHeaders(stepUpTimestamp),
      )
      const result = response.data as SubscriptionMutationResult
      const previousEnd = String(result.previous?.period_end ?? '')
      const nextEnd = result.subscription?.period_end ?? ''
      if (
        !nextEnd ||
        Date.parse(nextEnd) <= Date.parse(previousEnd || '1970-01-01') ||
        result.subscription?.status !== 'active'
      ) {
        throw new Error(SUBSCRIPTION_EFFECT_NOT_VERIFIED)
      }
      return result
    },
    onSuccess: () => invalidateSubscriptionSurfaces(queryClient),
  })
}

/** Every surface that renders subscription state, in one place. */
function invalidateSubscriptionSurfaces(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: adminSubscriptionKeys.all })
  // The workspace list shows each workspace's plan.
  void queryClient.invalidateQueries({ queryKey: ['admin', 'workspaces'] })
  void queryClient.invalidateQueries({ queryKey: ['admin', 'metrics'] })
  // Mission-control panels read expiry buckets from the same rows.
  void queryClient.invalidateQueries({ queryKey: ['admin', 'past-due'] })
}

// ─── Upgrade requests: the approval queue ─────────────────────────────────
//
// A member's «request upgrade» lands here. Approving runs ONE transaction on
// the server (approve_subscription_upgrade): the plan becomes active from now
// for that workspace only, and the log records it with its period end.
//
//   GET  /admin/upgrade-requests?status=pending|approved|rejected|cancelled|all
//   POST /admin/upgrade-requests/:id/approve  { amountMinor?, note? }
//   POST /admin/upgrade-requests/:id/reject   { note? }

export interface AdminUpgradeRequest {
  id: string
  workspace_id: string
  requested_by: string
  current_plan: string
  requested_plan: 'pro' | 'enterprise'
  billing_interval: 'month' | 'year'
  /** Minor units; null = not priced by the product (enterprise). */
  amount_minor: number | null
  currency: string | null
  payment_method: 'card_to_card' | 'gateway' | 'manual' | null
  payment_reference: string | null
  member_note: string | null
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  admin_note: string | null
  created_at: string
  decided_at: string | null
}

export type UpgradeRequestStatusFilter = AdminUpgradeRequest['status'] | 'all'

export function useAdminUpgradeRequests(status: UpgradeRequestStatusFilter) {
  return useQuery({
    queryKey: [...adminSubscriptionKeys.all, 'upgrade-requests', status] as const,
    queryFn: async ({ signal }): Promise<AdminUpgradeRequest[]> => {
      const { data } = await apiClient.get('/admin/upgrade-requests', {
        params: { status },
        signal,
      })
      return asList<AdminUpgradeRequest>(data)
    },
  })
}

export function useDecideUpgradeRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      decision: 'approve' | 'reject'
      amountMinor?: number | null
      note?: string
      stepUpTimestamp: string
      /** What the approval is supposed to produce; the row is read back to prove it. */
      expectedPlan?: 'pro' | 'enterprise'
    }) => {
      const body: Record<string, unknown> = {}
      if (input.decision === 'approve' && input.amountMinor !== undefined)
        body.amountMinor = input.amountMinor
      if (input.note?.trim()) body.note = input.note.trim()
      const { data } = await apiClient.post(
        `/admin/upgrade-requests/${input.id}/${input.decision}`,
        body,
        stepUpHeaders(input.stepUpTimestamp),
      )

      // A 2xx only says the request was accepted. The customer's actual plan is
      // the outcome, so it is read back before the UI may say «done».
      if (input.decision === 'approve') {
        const subscriptionId = String((data as { subscriptionId?: string }).subscriptionId ?? '')
        if (!subscriptionId) throw new Error(SUBSCRIPTION_EFFECT_NOT_VERIFIED)
        const detail = await apiClient.get(`/admin/subscriptions/${subscriptionId}`)
        const subscription = (detail.data as { subscription?: AdminSubscription }).subscription
        if (
          !subscription ||
          (input.expectedPlan !== undefined && subscription.plan !== input.expectedPlan)
        ) {
          throw new Error(SUBSCRIPTION_EFFECT_NOT_VERIFIED)
        }
        return { ...(data as Record<string, unknown>), subscription }
      }

      return data
    },
    onSuccess: () => invalidateSubscriptionSurfaces(queryClient),
  })
}

export function useEnsureWorkspaceSubscription() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      workspaceId,
      plan,
      status,
      reason,
      stepUpTimestamp,
    }: {
      workspaceId: string
      plan?: Plan
      status?: SubscriptionStatus
      reason: string
      stepUpTimestamp: string
    }) => {
      const response = await apiClient.put(
        `/admin/workspaces/${workspaceId}/subscription`,
        {
          ...(plan ? { plan } : {}),
          ...(status ? { status } : {}),
          reason,
        },
        stepUpHeaders(stepUpTimestamp),
      )
      const result = response.data as SubscriptionMutationResult
      if (plan && result.subscription?.plan !== plan) {
        throw new Error(SUBSCRIPTION_EFFECT_NOT_VERIFIED)
      }
      if (status && result.subscription?.status !== status) {
        throw new Error(SUBSCRIPTION_EFFECT_NOT_VERIFIED)
      }
      return result
    },
    onSuccess: () => invalidateSubscriptionSurfaces(queryClient),
  })
}
