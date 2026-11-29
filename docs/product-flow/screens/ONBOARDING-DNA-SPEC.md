# HISABCHE V108 — Onboarding & Operational DNA Specification (`R4`)

**Run ID:** `v108-r4-2026-11-29`  
**Scope:** `W026`–`W038` (`V108 §12`)

---

## 1. Screen Specification — `SCREEN-ONBOARDING-01`

```text
SCREEN ID: SCREEN-ONBOARDING-01
Route: /[lang]/onboarding (Web) | #/onboarding (App-Shell)
Platform: Web, Windows Desktop, Android Mobile
Locale: fa-IR, fa-AF, en
Source files:
  - packages/ui/src/components/ui/onboarding/containers/onboarding-container.tsx
  - packages/ui/src/components/ui/onboarding/onboarding-page.tsx
  - packages/ui/src/components/ui/onboarding/operating-questions.tsx
  - packages/ui/src/components/ui/onboarding/composition-plan-summary.tsx
  - packages/ui/src/hooks/use-operational-dna.ts
  - packages/validation/src/schemas/operational-dna.ts
  - packages/validation/src/schemas/industry-profiles.ts
  - backend/src/routes/workspace-profile.routes.ts
  - backend/src/services/onboarding/activation-gate.service.ts
Purpose: Configure initial business profile, base currency, scale, operating answers, and Operational DNA before opening the operational dashboard.
Entry conditions: Authenticated user with onboardingCompleted === false OR hasNoWorkspace === true.
Exit conditions: Coordinated server activation succeeds (currency -> workspace profile -> DNA -> PATCH /api/auth/profile) -> readback positive -> navigates to /[lang]/dashboard.
Authentication: Required
Workspace/Onboarding guards: Exempt from onboarding-complete block; activation evaluated server-side by evaluateOnboardingGateForUser.

STEPS IN ACTUAL SOURCE (Steps 0–5):
  Step 0: Welcome (WelcomeStep)
  Step 1: Business Type & Primary Trade Selection (SearchableOptionList over 67 INDUSTRY_KEYS + 'other', max MAX_INDUSTRY_SELECTION=12)
  Step 2: Business Size ('solo'|'small'|'medium'|'large') + Business Note (required when 'other' selected)
  Step 3: Base Currency (CurrencyPicker -> useSetBaseCurrency, immutable once ledger entries exist)
  Step 4: Operating Questions (OperatingQuestions -> suggestedOperatingAnswersFor -> inferOperationalDna)
  Step 5: Review & Activation (CompleteStep -> single-flight submit + autosave/completion error visibility)

TARGET COVERAGE RECONCILIATION (§12.1):
  - Welcome, Industry search, 'other' trade, Business size, Base currency, Operating questions, Review & Initialization: IMPLEMENTED IN WIZARD (Steps 0–5).
  - Branches/Warehouses, Calendar/Fiscal Year (Solar Hijri/Gregorian), Tax Profile, Business/Invoice Identity, Opening Balances: IMPLEMENTED POST-ONBOARDING in /settings, /accounting, /team-and-payroll, /warehouse (not steps inside the 6-step wizard). Opening balances persist as traceable journal/bank/stock records when entered in /accounting & /warehouse.
  - Initial Local Data Hydration: Implemented on Desktop/Mobile via @hisabche/local-engine + SyncEngine pull.

BACKEND & INTEGRITY:
  - Autosave: PUT /api/workspace/onboarding-progress (debounced 800ms, sequence-guarded, visible autosaveNotice on error)
  - Profile & DNA: PUT /api/workspace/profile, PUT /api/workspace/operational-profile (optimistic lock expectedVersion)
  - Activation Gate: PATCH /api/auth/profile -> evaluateOnboardingGateForUser (checks profileFullName, profileBusinessName, hasWorkspace, workspaceBusinessName, defaultCurrency; throws on unreadable state)
  - Industry Change Safety (§12.4): PUT /api/workspace/profile writes profile columns only; never mutates permissions, historical invoices, journals, stock movements, or audit history.

TESTS:
  - @hisabche/validation: 106/106 files, 1,277/1,277 PASS (includes operational-dna.test.ts, onboarding-gate.test.ts, industry-profiles.test.ts, dna-multi-industry.test.ts)
  - @hisabche/backend: operational-profile.test.ts (19/19 PASS), workspace-profile.test.ts (23/23 PASS)
  - REAL_PG / BROWSER_AUTH: BLOCKED on Windows host

STATUS: PASS (Wizard + Server Activation + DNA Engine) / PARTIAL (W026-W031 post-onboarding setup paths & W035 copy alignment)
```

---

## 2. Operational DNA Resolution Chain (`§12.3`)

```text
Onboarding Answers (businessTypes, operatingAnswers)
  └─> Industry Registry (packages/validation/src/schemas/industry-profiles.ts: INDUSTRY_KEYS, primaryIndustryKeyOf)
       └─> Operational DNA (packages/validation/src/schemas/operational-dna.ts: inferOperationalDna, 15 orthogonal axes, versioned in workspace_profiles)
            └─> Capability Resolution (resolveDnaCapabilities -> capabilities, partialCapabilities, unsupported, diagnostics)
                 └─> UI Composition (useOperationalDna -> Navigation emphasis, TERMINOLOGY_PROFILES, DASHBOARD_CARD_ORDER, Invoice columns, Units)
                      └─> Local Engine Parity (packages/local-engine/src/routes/workspace-profile.ts)
```

### Four-Layer Separation Verified

1. **Product capability availability:** `CAPABILITIES[key].status` (`4 available`, `36 partial`, `13 planned`).
2. **Industry activation:** `OperationalDna` / `profileFor(types)` (UI emphasis, terminology, defaults — **never** grants security permissions).
3. **Subscription entitlement:** `entitlement.middleware.ts` + `subscription.middleware.ts` + `plan-limit-defaults.ts`.
4. **User authorization:** `request.tenancy.role` + `requireCapability(...)` (`authorize.middleware.ts`) enforced server-side.
