// ============================================
// backend/src/services/effective-subscription.ts
//
// WHICH ROW IS «THE» SUBSCRIPTION OF A WORKSPACE — one rule, one place.
//
// The console and the customer disagreed because the readers disagreed:
//
//   • `AdminService.listWorkspaces` read the EARLIEST row
//     (`created_at asc`, first one wins),
//   • `EntitlementService.resolveWorkspaceEntitlement` and
//     `PlanLimitsService.readSubscriptionPlan` read the NEWEST
//     (`created_at desc`, limit 1).
//
// A workspace that had ever been given a second subscription row therefore had
// one plan on the operator's screen and another plan enforced for the customer.
// That is exactly the «request succeeded but the plan did not change» report,
// and no cache flush can repair it, because the two readers were not looking at
// the same row.
//
// The rule is now: THE NEWEST ROW WINS. It is the row the enforcement readers
// already used, so the console had to move — not the enforcement. Ties on
// `created_at` (same transaction, same millisecond) are broken by the larger id,
// so the answer is deterministic even then. A legacy row without a workspace
// (`workspace_id IS NULL`) belongs to its owner and never overrides a row the
// workspace owns; the caller keeps that fallback.
// ============================================

export interface EffectiveCandidate {
  id: string
  created_at?: string | null
}

/**
 * The effective row out of the rows that belong to ONE workspace.
 *
 * Returns `null` for an empty list — «no subscription» is a real answer and
 * must not be invented.
 */
export function pickEffectiveSubscription<T extends EffectiveCandidate>(
  rows: readonly T[],
): T | null {
  let best: T | null = null

  for (const row of rows) {
    if (!best) {
      best = row
      continue
    }
    const candidate = row.created_at ?? ''
    const current = best.created_at ?? ''
    // ISO-8601 compares lexicographically; a missing timestamp sorts last.
    if (candidate > current || (candidate === current && row.id > best.id)) best = row
  }

  return best
}

/** Group rows by a key and keep the effective row of each group. */
export function effectiveBy<T extends EffectiveCandidate>(
  rows: readonly T[],
  key: (row: T) => string | null | undefined,
): Map<string, T> {
  const groups = new Map<string, T[]>()
  for (const row of rows) {
    const id = key(row)
    if (!id) continue
    const bucket = groups.get(id)
    if (bucket) bucket.push(row)
    else groups.set(id, [row])
  }

  const out = new Map<string, T>()
  for (const [id, bucket] of groups) {
    const effective = pickEffectiveSubscription(bucket)
    if (effective) out.set(id, effective)
  }
  return out
}
