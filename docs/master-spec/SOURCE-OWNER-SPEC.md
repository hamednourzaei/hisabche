ROLE
Principal engineer + QA architect on Hisabche. Goal: every one of the 67 industries scores >= 95 and the platform average >= 99 on a CODE-VERIFIED score, with zero critical gaps. Claims count only when a script can prove them.

INPUTS (read first, scoped)
AGENTS.md, CLAUDE.md, registry; docs/master-spec/SOURCE-OWNER-SPEC.md (owner end-state spec, 67 industries); packages/validation/src/schemas/business-capabilities.ts (capabilities, engines, cores) and industry-packs.ts (capability_defaults, erp_engines, engagement_engines). Baseline at last audit: 54 capabilities (17 available / 37 partial); of 63 industries with default capabilities, 22 had zero available and 4 were fully available; avg 37%. Industry gating in API existed on only ~15 route files. Re-measure; never trust this baseline.

STEP 0 - WRITE THE MASTER SPEC ONCE, FREEZE IT
Create docs/master-spec/HISABCHE-67-INDUSTRY-COMPLETENESS-MASTER-SPEC.md once, from the SOURCE spec: for each industry_key a matrix (routes/tabs/actions/handlers, specialized forms+fields, engines+capabilities, inventory+accounting rules, API+local-engine+DB enforcement, online/offline behavior, permissions, onboarding->first-real-operation path, public engagement, E2E test id, UI evidence slots desktop/tablet/mobile, the 15-step acceptance matrix, current gap with file:line). Statuses only PASS | BLOCKED | NOT_IMPLEMENTED | NEEDS_OWNER_DECISION. Print its sha256; afterwards only status cells and evidence links change. Any ambiguity: conservative default + NEEDS_OWNER_DECISION, never stop.

STEP 1 - BUILD THE SCORER (so 99 is measurable)
Create scripts/score-industries.mjs (+ CI test) that computes, per industry_key, the 100-point rubric from the owner spec using ONLY machine evidence, and writes docs/master-spec/SCORES.json and SCORES.md:

- onboarding 5: industry selectable, profile+demo_seed+first_win_checklist present, onboarding test passes.
- industry-specific UI/terms 10: dashboard widgets registered for the key, i18n keys in fa-IR/fa-AF/en, no unrelated nav entries visible (test renders nav per key).
- core operations 20: every route/tab/action in the frozen matrix exists, is reachable from NAV_CONTRACT, has a handler, and is exercised by a test.
- specialized engines 15: every default capability is `available` in the registry with evidence chain (schema+API+local-engine+screen+permission+offline class+tests) and limitations empty.
- inventory/resources 10, finance/accounting 10: journal/inventory effect asserted by tests per operation (balanced entries, no phantom stock, dual-unit rules for gold, FX positions, FEFO, serial uniqueness).
- reporting 5: each report in the matrix exists with a test on seeded data.
- permissions/security 10: gating enforced in API AND local engine AND DB (RLS/trigger/constraint) for each non-default capability; negative tests prove other industries cannot call it; requestedCapabilities never grants access.
- offline/sync 5: outbox + conflict tests for the industry's write operations; sensitive operations (exchange, pharmacy dispensing, clinical access) offline-restricted per spec.
- public engagement 5: only the engines the spec allows for that industry are exposed publicly; PHI/financial data never public (DTO leak tests).
- E2E proof 5: a real-PostgreSQL E2E from registration to first real operation, reports and accounting effect.
  Hard caps: any critical gap (security, accounting imbalance, data-loss, tenant leak, unguarded sensitive op) caps that industry at 89; an owner-approved WAIVER caps at 94; PARTIAL/REQUESTED_ONLY counts as 0 for that row. The script FAILS CI if any industry < 95 or the average < 99 (thresholds in one config file).

STEP 2 - PRECONDITIONS (verify, fix if open)
(a) Public link bug: createPublicLink must refuse/activate non-active targets with explicit UI confirm; public pages must show distinct states for 404/410 revoked/410 expired/429/5xx/network; tests. (b) Navigation reachability: every user-facing screen in NAV_CONTRACT or a documented DEEP_LINK_ONLY allowlist; no catch-all pages, no JSON dumps, max 12 api hooks per container, forms generated from zod, invalid input never coerced. (c) Booking: pending expiry sweeper, customer notifications (received/confirmed/declined/reminder/expired) via the notification outbox in fa/af/en, phone-OTP implemented or flag removed, migrations registered in docs/MIGRATIONS-REGISTRY.json. (d) Strengthen the hook guard so a hook is "wired" only if a nav-reachable screen consumes it.

STEP 3 - CLOSE CAPABILITIES (by number of industries unblocked)
1 serialized_items + variants + warranty_claims; 2 resource_capacity + work_queue_sla; 3 table_service (incl. KOT status flow, final invoice rules) + recipe_bom + production_batch; 4 batch_expiry FEFO + recall; 5 gold_purity + making_charges + gold_trade as a dual-unit ledger; 6 currency_exchange (position, reconciliation, rate with source+timestamp, KYC/limits by jurisdiction flag); 7 project_costing + timesheet_billing + deposits_liability + contracts_recurring + installments + package_credits; 8 tiered/area/volume pricing + roll_cutting + remnants; 9 fleet_dispatch + delivery_pod; 10 crop_cycle + livestock_register; 11 quality_inspection + cost_allocation + sales_orders + procurement_planning + three_way_match + approval_workflow + payroll_runs + owner_forecast; 12 real estate (property registry, matching, viewing booking, contract, commission) which does not exist today. Promote a capability to `available` only when the scorer's evidence chain passes; delete the limitation text only then.

STEP 4 - ENFORCEMENT EVERYWHERE
For each capability: API gate (requireProfileCapability or equivalent) on every route, local-engine gate on every local route, DB guard (RLS/policy/constraint/trigger) where the data is industry-specific. Add one shared test generator that, for each industry x capability, asserts allowed/denied across API, local engine and DB. Entitlement (plan) and role permission stay independent checks.

STEP 5 - UI/UX GATES
Per industry: nav shows only relevant sections, <=1 level of subtabs, one primary action per view, tables become cards under 768px, no horizontal scroll at 360px, RTL/LTR, tokens only, all states (loading/empty/error/offline/pending/permission), WCAG AA. Capture desktop/tablet/mobile via a committed Playwright script and attach evidence paths in the matrix.

STEP 6 - RUN PLAN
Process industries by family in the order of the spec, but implement capabilities once and reuse. Each family: implement -> score -> fix until >= 95 -> next. Never edit the frozen spec; update status cells only.

RULES
R1 Follow AGENTS.md (no git commit/push/reset/stash; no subagents; no mid-task phase check-ins; final section «کارهای سمت شما» with ordered owner steps: migrations, env, deploy, real-DB verification).
R2 One core; extend through the capability registry; no per-industry forks; no second capability system; no parallel components; delete replaced code.
R3 Evidence first: file:line for every claim; UNVERIFIED is never marked PASS.
R4 Do not weaken tests or thresholds to pass. Do not mark owner-only items (production DB state, legal/regulatory sign-off, real-device runs) as PASS: they are NEEDS_OWNER_DECISION with a ready script and instructions.
R5 Open owner decisions never stop work.
R6 No early finish: finish only when the scorer is green or every remaining gap is a documented owner item.

SINGLE VERIFICATION GATE (end)
typecheck, lint, build, scoped tests, all guards, score-industries (must pass), E2E per industry on real PostgreSQL where the environment allows (otherwise ready-to-run scripts + owner section), UI capture. Report <= 1 page: before/after score table for all 67, list of waivers, list of owner items.

DONE = SCORES.md shows every industry >= 95, average >= 99, zero critical caps, zero unwaived partial default capabilities.
