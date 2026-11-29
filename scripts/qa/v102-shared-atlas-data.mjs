// ============================================
// scripts/qa/v102-shared-atlas-data.mjs
//
// Canonical 35-column V102 Interaction Atlas row definitions for every shared
// product module, grounded strictly in verified repository source files.
// ============================================

export const V102_COLUMNS = [
  'Layer',
  'Journey',
  'Screen',
  'Route / Hash Route',
  'Component Tree',
  'Control / Element ID',
  'Type',
  'Visible When',
  'Enabled When',
  'Label Key',
  'fa-IR Copy',
  'fa-AF Copy',
  'en Copy',
  'Keyboard / A11y / Locator',
  'Handler File:Line',
  'Client Action / Store Chain',
  'Validation Schema (Client + Server)',
  'API Method + Path',
  'Middleware / Guards',
  'Backend Service / Function',
  'DB Tables Read',
  'DB Tables Written',
  'Financial / Stock / Ledger / Audit Effect',
  'Tx / Idempotency Mechanism',
  'Optimistic vs Server State',
  'Error State',
  'Empty / Loading State',
  'Offline Support Mode',
  'Outbox / Conflict Behavior',
  'Mobile WebView / Native Bridge',
  'Desktop Electron IPC / Local Engine',
  'Plan / Entitlement / Step-Up Gate',
  'Verification Method',
  'Test File Reference',
  'Status & Notes',
]

export function escapeMdCell(v) {
  return String(v ?? '—')
    .replace(/\r?\n+/g, ' ')
    .replace(/\|/g, '\\|')
    .trim()
}

export function render35Table(rows, i18nLookup) {
  const header = `| ${V102_COLUMNS.join(' | ')} |\n| ${V102_COLUMNS.map(() => '---').join(' | ')} |`
  const lines = rows.map((r) => {
    const tr =
      r.labelKey && !String(r.labelKey).startsWith('N/A')
        ? i18nLookup(r.labelKey)
        : { fa: 'N/A', af: 'N/A', en: 'N/A' }
    const vals = [
      r.layer,
      r.journey,
      r.screen,
      r.route,
      r.componentTree,
      r.controlId,
      r.type,
      r.visibleWhen,
      r.enabledWhen,
      r.labelKey ?? 'N/A',
      r.faOverride ?? tr.fa,
      r.afOverride ?? tr.af,
      r.enOverride ?? tr.en,
      r.locator,
      r.handler,
      r.clientChain,
      r.schemas,
      r.api,
      r.guards,
      r.service,
      r.dbRead,
      r.dbWrite,
      r.effects,
      r.txIdempotency,
      r.optimisticVsServer,
      r.errorState,
      r.emptyLoadingState,
      r.offlineMode,
      r.outboxBehavior,
      r.mobileBridge,
      r.desktopIpc,
      r.planStepUpGate,
      r.verificationMethod,
      r.testRef,
      r.statusNotes,
    ]
    return `| ${vals.map(escapeMdCell).join(' | ')} |`
  })
  return `${header}\n${lines.join('\n')}`
}

const D = {
  optimisticVsServer: 'Server-authoritative readback; TanStack Query invalidation',
  emptyLoadingStandard:
    'Skeleton while fetching; explicit empty state (error branch never masked as empty)',
  webDesktopMobile: 'Bundled WebView mounts @hisabche/app-shell -> @hisabche/ui',
  electronShared: 'Electron 31 preload/IPC + @hisabche/local-engine SQLite',
}

export function getSharedModuleDefinitions() {
  return [
    {
      file: 'public-auth.md',
      title: 'Public Landing, Auth, Recovery, MFA & Session Lifecycle',
      summary:
        'Covers `/[lang]`, `/[lang]/login`, `/[lang]/signup`, `/[lang]/forgot-password`, `/[lang]/reset-password`, `/[lang]/accept-invite`, `/api/auth/mfa/verify`, and logout across Web, Electron Desktop, and Android Mobile.',
      rows: [
        {
          layer: 'Public Web',
          journey: 'J-A01 Entry',
          screen: 'Landing Page',
          route: '`/[lang]` (`/fa`, `/af`, `/en`; `/` -> 307 locale redirect)',
          componentTree:
            'apps/web/app/[lang]/page.tsx -> LandingPage -> TopNav -> PublicAuthActions',
          controlId: 'LAND-SIGNUP-CTA',
          type: 'Link (`next/link`)',
          visibleWhen:
            'Always public; signed-in button switches after mount (`useSignedInAfterMount`)',
          enabledWhen: 'Always',
          labelKey: 'auth.signUp',
          locator: '`a[href*="/signup"]`',
          handler: 'packages/ui/src/components/ui/navigation/top-nav.tsx:57-175',
          clientChain: 'Prefetch link preserves `localePrefix` (`/${locale}/signup`)',
          schemas: 'None (ISR `revalidate = 3600`)',
          api: 'Static RSC HTML',
          guards: 'apps/web/proxy.ts (`localePrefix: always`, unknown `[lang]` -> 404)',
          service: 'Next.js App Router SSG/ISR',
          dbRead: 'None',
          dbWrite: 'None',
          effects: 'None',
          txIdempotency: 'Idempotent GET',
          optimisticVsServer: 'SSR static HTML + client mount auth state swap',
          errorState: '404 for unknown dotted paths or invalid `[lang]`',
          emptyLoadingState: 'SSR streamed HTML immediately available',
          offlineMode: 'Web-only marketing entry (Desktop/Mobile start at `#/login`)',
          outboxBehavior: 'N/A',
          mobileBridge: 'Mobile app boots directly to Expo WebView `#/login`',
          desktopIpc: 'Desktop app boots directly to `#/login` (file://)',
          planStepUpGate: 'Public unauthenticated',
          verificationMethod: 'Chromium Playwright live browser (1366x768, 390x844, 768x1024)',
          testRef: 'apps/web/e2e/i18n-paths.spec.ts, apps/web/e2e/v101-web-atlas-runtime.spec.ts',
          statusNotes:
            'PASS (29/29 i18n-paths + Chromium runtime checks executed on localhost:3039)',
        },
        {
          layer: 'Auth UI',
          journey: 'J-A02 Mode & Locale Switch',
          screen: 'Login / Signup Flip Card',
          route: '`/[lang]/login`, `/[lang]/signup`, `#/login`',
          componentTree: 'AuthContainer -> AuthShell -> BackButton / LoginForm / SignupForm',
          controlId: 'AUTH-FLIP-BACK-FORGOT',
          type: 'Flip Button + Back Button + Forgot Link',
          visibleWhen: 'Unauthenticated (`initialMode = login|signup`)',
          enabledWhen: 'Always',
          labelKey: 'auth.forgotPassword',
          locator: '`a[href$="/forgot-password"]`, `button[aria-label="Back to home"]`',
          handler:
            'packages/ui/src/components/ui/auth/AuthShell.tsx:283-315,725-820; auth-container.tsx:65-79; apps/web/app/[lang]/{forgot-password/ForgotPasswordClient.tsx,reset-password/ResetPasswordClient.tsx,accept-invite/page.tsx}',
          clientChain:
            '`useRouteLang()` + `useLocalePush()` + `localizePath("/signup"|"/login"|"/workspace"|"/", lang)` preserves `/fa`, `/af`, `/en` and unprefixed `/login` on Desktop/Mobile',
          schemas: 'None (client route transition)',
          api: 'None',
          guards:
            'V102-002 & V102-004 fixed literal `fa-IR|fa-AF` pathname regex & bare `router.push("/login"|"/workspace")` across Login/Forgot/Reset/Invite',
          service: 'Client navigation router',
          dbRead: 'None',
          dbWrite: 'None',
          effects: 'None',
          txIdempotency: 'N/A',
          optimisticVsServer: 'Local flip CSS transform (`is-flipped`)',
          errorState: 'Invalid redirect sanitized (`raw.startsWith("/") && !raw.startsWith("//")`)',
          emptyLoadingState: 'Instant render',
          offlineMode: 'Available on Desktop/Mobile (`#/login` offline sign-in)',
          outboxBehavior: 'N/A',
          mobileBridge: 'Unprefixed hash routes inside WebView',
          desktopIpc: 'react-router-dom shim (`packages/app-shell/src/shims/next-navigation.ts`)',
          planStepUpGate: 'Public',
          verificationMethod:
            'React Testing Library + Vitest + Production Web Playwright (`next build` + `next start`)',
          testRef:
            'packages/ui/src/__tests__/auth-locale-preservation.test.tsx; apps/web/e2e/v101-web-atlas-runtime.spec.ts',
          statusNotes:
            'PASS (V102-002 4/4 UI + V102-004 live Playwright 76/76 PASS preserving /af & /en)',
        },
        {
          layer: 'Auth Mutation',
          journey: 'J-A03 Signup & Workspace Bootstrap',
          screen: 'Signup Form',
          route: '`/[lang]/signup`',
          componentTree: 'AuthContainer -> SignupForm -> PhoneInput -> PrimaryButton',
          controlId: 'AUTH-SIGNUP-SUBMIT',
          type: 'Form Submit (`SignupInput`)',
          visibleWhen: '`flipped = true`',
          enabledWhen: '!isLoading && `signupSchema` valid',
          labelKey: 'auth.signUp',
          locator:
            '`#signup-fullName`, `#signup-businessName`, `#signup-email`, `#signup-password`',
          handler: 'packages/ui/src/components/ui/auth/containers/auth-container.tsx:140-154',
          clientChain:
            '`useAuthStore().signup()` -> `fetchWorkspace()` -> `router.push(localizePath(redirectTarget, lang))`',
          schemas:
            'packages/validation/src/schemas/auth.schema.ts (`signUpSchema`: min 8 max 128 password)',
          api: 'POST /api/auth/signup',
          guards:
            'Rate limit; email confirm; automatic initial workspace + owner membership creation (`auth.routes.ts:432-448`)',
          service: 'backend/src/routes/auth.routes.ts:344-455 -> WorkspaceService',
          dbRead: 'auth.users',
          dbWrite: 'auth.users, profiles, workspaces, workspace_members (owner)',
          effects:
            'Creates user, profile (`onboarding_completed_at=NULL`), workspace, trial Pro sub (7d)',
          txIdempotency: 'Duplicate email returns 409',
          optimisticVsServer: 'Server creates user/workspace + returns JWT/cookie session',
          errorState: 'Field errors & `serverError` banner (`ErrorBanner`)',
          emptyLoadingState: 'Spinner disabled button during submit',
          offlineMode:
            'Online required; offline Desktop/Mobile creates local workspace via `offline-first-run.ts`',
          outboxBehavior: 'N/A',
          mobileBridge: 'WebView session persisted in encrypted secure bridge storage',
          desktopIpc: 'IPC `secureSet` encrypted token vault (`safeStorage`)',
          planStepUpGate: 'Public signup',
          verificationMethod: 'Fastify schema/unit suite + Chromium signup validation check',
          testRef:
            'backend/src/__tests__/auth-response-schema.test.ts, apps/web/e2e/v101-web-atlas-runtime.spec.ts',
          statusNotes:
            'PASS (schema & form validation live; live Supabase user creation BLOCKED without DB)',
        },
        {
          layer: 'Auth Security',
          journey: 'J-A04 Step-Up TOTP MFA Verify',
          screen: 'Workspace 2FA Dialog / Settings',
          route: '`/[lang]/settings` (StepUpDialogHost)',
          componentTree: 'StepUpDialogHost -> TOTP Code Input -> Submit',
          controlId: 'AUTH-MFA-VERIFY',
          type: 'Dialog Submit (`POST /api/auth/mfa/verify`)',
          visibleWhen: 'Member holds Step-Up protected capability (`STEP_UP_ELIGIBLE`)',
          enabledWhen: 'Valid 6-digit numeric TOTP code (`/^\d{6}$/`)',
          labelKey: 'auth.signIn',
          locator: 'StepUp dialog 6-digit code field',
          handler: 'backend/src/routes/auth.routes.ts:1042-1068',
          clientChain: 'Submits `{ factorId, code }` -> refreshes AAL2 JWT token & recovery codes',
          schemas:
            '`z.object({ factorId: z.string().min(1).max(100), code: z.string().regex(/^\\d{6}$/) })`',
          api: 'POST /api/auth/mfa/verify',
          guards: '`authenticate`, `requireWorkspaceContext`, `mfaRateLimit`',
          service: 'backend/src/services/authorization/workspace-2fa.service.ts',
          dbRead: 'workspace_2fa_enrollments, Supabase GoTrue `/factors/verify`',
          dbWrite: 'workspace_2fa_enrollments (recovery_code_hashes sha256 only)',
          effects: 'Elevates session `aal: aal2`, `amr: [{method: totp}]` for 10m window',
          txIdempotency: 'Single-use recovery codes; TOTP replay gated upstream by GoTrue',
          optimisticVsServer: 'Strictly server verified',
          errorState:
            'V102 fix repaired broken literal `/^d{6}$/` regex -> now rejects `dddddd` (400) and accepts `123456` (200)',
          emptyLoadingState: 'Submitting state disabled button',
          offlineMode: 'Online required (`auth.routes.ts`)',
          outboxBehavior: 'N/A',
          mobileBridge: 'Supported when online',
          desktopIpc: 'Session updated via `StepUpDialogHost`',
          planStepUpGate:
            'Enforces `WORKSPACE_STEP_UP_REQUIRED` (403) on sensitive writes; API keys blocked (403)',
          verificationMethod: 'Fastify `app.inject()` HTTP regression test',
          testRef:
            'backend/src/__tests__/auth-mfa-verify-http.test.ts, backend/src/__tests__/workspace-step-up.test.ts',
          statusNotes:
            'PASS (V102 fixed regex `/^d{6}$/` -> `/^\\d{6}$/`, verified 2/2 HTTP + 18/18 unit)',
        },
        {
          layer: 'Session Guard',
          journey: 'J-A05 Safe Sign-Out',
          screen: 'App Shell / Dashboard Header',
          route: 'All authenticated routes',
          componentTree: 'DashboardLayout / AppShell -> Toolbar -> PendingLogoutDialog',
          controlId: 'AUTH-LOGOUT-GUARD',
          type: 'Action Button + Confirmation Dialog',
          visibleWhen: 'Signed in',
          enabledWhen: 'Always; prompts if `sync_queue` has pending rows for `userId`',
          labelKey: 'auth.signOut',
          locator: 'Sidebar / header logout control',
          handler:
            'packages/store/src/slices/auth.slice.ts:431-443; app-shell/src/features/auth/auth.store.ts',
          clientChain:
            'Checks `bridge().db.queue()` -> blocks if `userId` has unsent work unless `{ force: true }` -> keeps SQLite device cache untouched',
          schemas: 'None',
          api: 'POST /api/auth/logout',
          guards:
            '`authenticate` (`supabase.auth.admin.signOut(token)` + `invalidateAuthToken(token)`)',
          service: 'backend/src/middleware/auth.middleware.ts',
          dbRead: 'SQLite `sync_queue` (client)',
          dbWrite:
            'Clears session/cookie (`hisabche-auth`); preserves SQLite local business rows & queue',
          effects: 'Revokes JWT upstream & in sha256 auth cache; zero loss of offline invoices',
          txIdempotency: 'Idempotent logout',
          optimisticVsServer: 'Client clears auth state after guard confirmation',
          errorState: 'Displays `pendingLogoutCount` warning before force sign-out',
          emptyLoadingState: 'N/A',
          offlineMode: 'Works 100% offline with queue preservation',
          outboxBehavior:
            'Unsent mutations remain safely in `sync_queue` tagged with creator `userId`',
          mobileBridge: 'WebView preserves expo-sqlite queue rows on logout',
          desktopIpc:
            'Desktop keeps SQLite database file + `sync_queue` intact across sign-out/re-login',
          planStepUpGate: 'Authenticated user',
          verificationMethod: 'Desktop/App-Shell Jest unit suite + Backend revocation unit tests',
          testRef:
            'packages/app-shell/src/features/auth/__tests__/logout-pending.test.ts, backend/src/__tests__/auth-session-revocation.test.ts',
          statusNotes: 'PASS (verified pending logout count + data preservation on force sign-out)',
        },
      ],
    },
    {
      file: 'onboarding.md',
      title: 'Zero-Workspace Routing, 6-Step Wizard & 15-Axis Operational DNA',
      summary:
        'Covers fail-closed zero-workspace/incomplete-onboarding gates (`dashboard-layout.tsx`, `require-auth.tsx`, `onboarding.middleware.ts`), the 6-step onboarding flow (`MAX_INDUSTRY_SELECTION=12`), `suggestedOperatingAnswersFor`, `inferOperationalDna`, and server activation gate.',
      rows: [
        {
          layer: 'Routing Gate',
          journey: 'J-B01 Zero-Workspace Fail-Closed',
          screen: 'Dashboard Layout / AppShell Gate',
          route: '`/[lang]/(dashboard)/*`, `#/*`',
          componentTree: 'Web `DashboardLayout` / AppShell `RequireAuth`',
          controlId: 'GATE-ZERO-WS',
          type: 'Layout Effect & PreHandler Guard',
          visibleWhen: 'Signed in without `workspaceId` or `onboardingCompleted !== true`',
          enabledWhen: 'Always active',
          labelKey: 'onboarding.ready',
          locator: 'Redirect to `/[lang]/onboarding` or `#/onboarding`',
          handler:
            'apps/web/app/[lang]/(dashboard)/dashboard-layout.tsx:254-271,649-658; app-shell/src/features/auth/require-auth.tsx:54-75',
          clientChain:
            'Resolves `fetchWorkspace()` + `evaluateOfflineOnboarding()`; blocks rendering children while `workspaceId` unresolved',
          schemas: '`evaluateOnboardingGateForUser`',
          api: 'GET /api/workspaces, GET /api/workspace/operational-profile',
          guards:
            '`requireWorkspaceContext`, `requireOnboardingComplete` (428 `ONBOARDING_REQUIRED`)',
          service: 'backend/src/services/onboarding/activation-gate.service.ts',
          dbRead: 'profiles, workspace_members, workspaces',
          dbWrite: 'None (redirect gate)',
          effects:
            'Prevents operational API reads/writes before workspace + currency + profile setup',
          txIdempotency: 'Fails closed on DB read error (`DatabaseError`)',
          optimisticVsServer:
            'Fails closed; failed workspace fetch never counts as completed or empty',
          errorState:
            'Network failure preserves offline local session if locally completed (`F-109`)',
          emptyLoadingState: 'Blocking spinner while checking workspace membership',
          offlineMode: 'Desktop/Mobile allow offline workspace creation via `/workspaces` POST',
          outboxBehavior: 'N/A',
          mobileBridge: 'Expo SQLite `local_workspace` table',
          desktopIpc:
            'SQLite `local_workspace` + Zustand `useOnboardingStore` scoped via `claimForUser(userId)`',
          planStepUpGate:
            'Authenticated user; F-101 blocks spoofing `ACTIVE` state prior to server gate',
          verificationMethod: 'Backend HTTP + Activation Gate unit + Store owner isolation tests',
          testRef:
            'backend/src/__tests__/onboarding-activation-gate.test.ts, onboarding-ten-scenarios.e2e.test.ts, packages/store/src/slices/__tests__/onboarding-owner.test.ts',
          statusNotes:
            'PASS (verified F-101 guard + multi-account wizard isolation + 10 onboarding scenarios)',
        },
        {
          layer: 'Wizard UI',
          journey: 'J-C01 Industry Selection & Primary Trade',
          screen: 'Onboarding Step 1 (`BusinessTypeStep`)',
          route: '`/[lang]/onboarding`, `#/onboarding`',
          componentTree: 'OnboardingContainer -> OnboardingPage -> BusinessTypeStep',
          controlId: 'OB-STEP1-TRADE-GRID',
          type: 'Searchable Multi-Select Grid (67 keys, max 12)',
          visibleWhen: '`step === 1`',
          enabledWhen:
            '`selected.length <= MAX_INDUSTRY_SELECTION` (12); note required when `other`',
          labelKey: 'onboarding.ready',
          locator: '`[data-option-key="<industryKey>"]`',
          handler:
            'packages/ui/src/components/ui/onboarding/containers/onboarding-container.tsx:109-166',
          clientChain:
            'Updates `useOnboardingStore`, calls `canonicalIndustryTypes()`, derives `primaryIndustryKeyOf()`, pre-fills `suggestedOperatingAnswersFor()`',
          schemas:
            '`MAX_INDUSTRY_SELECTION = 12` (`packages/validation/src/schemas/industry-profiles.ts:223`)',
          api: 'PUT /api/workspace/onboarding-progress (800ms debounced autosave)',
          guards:
            '`authenticate`, `requireWorkspaceContext`, `requireCapability("workspace.manage")`, `savedAt` recency check (`F-039`)',
          service: 'backend/src/services/workspace-profile.ts:setOnboardingProgress',
          dbRead: 'workspaces (onboarding_progress)',
          dbWrite: 'workspaces.onboarding_progress JSONB (`IN_PROGRESS`, `savedAt`)',
          effects: 'Persists cross-device draft without altering auth/capabilities prematurely',
          txIdempotency:
            'Optimistic `savedAt` timestamp rejects stale slower saves (`409 ONBOARDING_PROGRESS_STALE`)',
          optimisticVsServer: 'Local store immediate + debounced server draft sync',
          errorState:
            'Visible `autosaveIssue` banner on server failure (`failed|unavailable`, never silent)',
          emptyLoadingState: 'Zero results filter state when search mismatches',
          offlineMode: 'Works offline via SQLite `local_workspace.onboarding_progress`',
          outboxBehavior: 'Synced / saved locally in SQLite & store',
          mobileBridge: 'Works identically inside WebView',
          desktopIpc: 'Routes through `PUT /workspace/onboarding-progress` local engine',
          planStepUpGate: 'Owner / `workspace.manage` capability',
          verificationMethod:
            'UI Registry Parity guard + LocalEngine + Backend HTTP 67-industry suites',
          testRef:
            'packages/ui/src/__tests__/industry-profile-registry.test.ts, v102-67-industry-journey.test.ts, v102-67-industry-http-composition.test.ts',
          statusNotes:
            'PASS (67/67 industries verified parity between @hisabche/validation and @hisabche/ui-contract)',
        },
        {
          layer: 'DNA Inference & Activation',
          journey: 'J-C02 Scale, Book Currency, DNA Questions & Activate',
          screen:
            'Onboarding Steps 2–5 (`StoreSize`, `CurrencyStep`, `OperatingStep`, `CompleteStep`)',
          route: '`/[lang]/onboarding`, `#/onboarding`',
          componentTree:
            'OnboardingContainer -> CurrencyPicker / OperatingQuestions / CompositionPlanSummary / CompleteStep',
          controlId: 'OB-STEP5-ACTIVATE',
          type: 'Single-Flight Submit Button (`onboarding.enter`)',
          visibleWhen: '`step === 5`',
          enabledWhen: '`!submitting && !inFlight.current && defaultCurrency !== ""`',
          labelKey: 'onboarding.enter',
          locator: 'Submit button with localized `onboarding.enter` text',
          handler:
            'packages/ui/src/components/ui/onboarding/containers/onboarding-container.tsx:297-465',
          clientChain:
            'Single-flight atomic sequence: (1) create workspace or `PUT /finance/currency/base`, (2) `setWorkspaceProfile`, (3) `setOperationalDna` (`expectedVersion`), (4) `PATCH /auth/profile` (`onboardingCompleted: true`), (5) `setOnboardingProgress(ACTIVE)` -> push `/dashboard`',
          schemas: '`operationalDnaSchema`, `onboardingProgressSchema`, `baseCurrencySchema`',
          api: 'PUT /api/finance/currency/base, PUT /api/workspace/profile, PUT /api/workspace/operational-profile, PATCH /api/auth/profile, PUT /api/workspace/onboarding-progress',
          guards:
            '`workspace.manage`, `gateAllowsActivation`, F-101 state guard, optimistic version locking (`expectedVersion`)',
          service: 'workspace-profile.ts, activation-gate.service.ts, base-currency.ts',
          dbRead: 'profiles, workspace_members, workspaces, operational_profiles',
          dbWrite:
            'workspaces (`base_currency`, `business_types`, `operational_dna`, `operational_dna_version`, `onboarding_progress`), profiles (`onboarding_completed_at`)',
          effects:
            'Freezes `base_currency` once first ledger/invoice exists (`BASE_CURRENCY_LOCKED`), computes non-persisted `CompositionPlan` dynamically',
          txIdempotency: 'In-flight ref lock + DNA `expectedVersion` replay idempotency',
          optimisticVsServer:
            'Activation waits for positive server confirmation; missing prereqs surface exact keys',
          errorState:
            'Surfaces `PREREQUISITE_KEY` or `BASE_CURRENCY_LOCKED` without fake completion',
          emptyLoadingState: 'Button shows `onboarding.saving` while activating',
          offlineMode:
            'Local SQLite saves profile/DNA/currency; server activation required for cloud features',
          outboxBehavior: 'Updates `local_workspace` offline with version bump check',
          mobileBridge: 'WebView + local-engine',
          desktopIpc: 'Electron SQLite + local-engine',
          planStepUpGate:
            'Owner / `workspace.manage`; Pro 7-day trial starts cleanly on workspace creation',
          verificationMethod:
            'Backend HTTP 67-industry test + LocalEngine 67-industry SQLite test + activation-gate tests',
          testRef:
            'backend/src/__tests__/v102-67-industry-http-composition.test.ts, onboarding-activation-gate.test.ts, packages/local-engine/src/__tests__/v102-67-industry-journey.test.ts',
          statusNotes: 'PASS (67/67 industries verified HTTP + SQLite DNA inference & F-101 guard)',
        },
      ],
    },
    {
      file: 'navigation-shell.md',
      title: 'Navigation Contract, Shell Chrome, Command Palette & Route Parity',
      summary:
        'Documents `NAV_CONTRACT`, `MORE_GROUPS_CONTRACT`, `NAV_MODULE`, `DISABLED_PAGES`, `SideNav`, `TopNav`, `BottomNav`, `CommandPalette`, and cross-platform parity between `apps/web/app/[lang]` and `packages/app-shell/src/app/app.tsx`.',
      rows: [
        {
          layer: 'Shell Chrome',
          journey: 'J-N01 Primary & Secondary Navigation',
          screen: 'Dashboard Sidebar / Mobile Bottom Nav',
          route: 'All `(dashboard)` & `app-shell` routes',
          componentTree: 'DashboardLayout -> SideNav / BottomNav / AppShell -> Sidebar',
          controlId: 'NAV-SIDEBAR-ITEMS',
          type: 'Navigation Links (`NAV_ITEMS`, `MORE_GROUPS`)',
          visibleWhen:
            '!`isPageDisabled(path)` && !`isNavLocked(path, blockedModules)` && !hidden by user customizer',
          enabledWhen: 'Always',
          labelKey: 'nav.today',
          locator: '`nav a[href*="/dashboard"]`, `nav button`',
          handler:
            'packages/ui/src/lib/menu/nav-items.ts:66-135; ui-contract/src/navigation.ts:77-565',
          clientChain:
            '`useNavigation()` / `useLocalePush()` filters `DISABLED_PAGES` (`/market-seller`, `/marketplace`) & applies `NAV_MODULE` locks',
          schemas: '`NAV_CONTRACT`, `MORE_GROUPS_CONTRACT`',
          api: 'GET /api/governance/my-capabilities',
          guards:
            'Backend enforces real RBAC regardless of UI hiding (`routeDenied` renders `<NoAccessNotice/>`)',
          service: 'backend/src/services/authorization/',
          dbRead: 'workspace_members, role_capabilities, member_module_blocks',
          dbWrite: 'None',
          effects: 'None (pure presentation filter + server authorization)',
          txIdempotency: 'N/A',
          optimisticVsServer:
            'Defaults to conservative capability check (`under-showing` when loading)',
          errorState:
            'Blocked direct URL renders localized `<NoAccessNotice>` (never crashes error boundary)',
          emptyLoadingState:
            'Core nav items remain accessible (`/dashboard`, `/settings` in `MENU_ALWAYS`)',
          offlineMode: 'Local engine serves `/governance/my-capabilities` offline',
          outboxBehavior: 'N/A',
          mobileBridge:
            'Android bottom tab bar consumes identical `@hisabche/ui-contract` contract',
          desktopIpc: 'AppShell `Sidebar` + keyboard shortcut `Cmd/Ctrl+K` CommandPalette',
          planStepUpGate: 'Module visibility bound to role + capability + `PackRouteGate`',
          verificationMethod: 'Route parity guard + nav contract + disabled-pages tests',
          testRef:
            'packages/ui/src/__tests__/route-parity.test.ts, packages/app-shell/src/__tests__/, apps/web/e2e/i18n-paths.spec.ts',
          statusNotes: 'PASS (single navigation contract shared by Web, Desktop, and Mobile)',
        },
        {
          layer: 'Hub Framework',
          journey: 'J-N02 Shared Tab & URL State',
          screen: 'All Hub Pages (`HubTabs` + `SegmentedControl`)',
          route: '`?tab=<id>&view=<section>`',
          componentTree: 'HubTabs -> SegmentedControl -> useHubTab -> useHubSection -> PageHub',
          controlId: 'HUB-TABS-SHARED',
          type: 'WAI-ARIA Tablist + Adaptive Pill Strip',
          visibleWhen: '`offered.length >= 2` (single tab hides bar, sets `data-guide-tab` meta)',
          enabledWhen: 'Target module not locked in `NAV_MODULE`',
          labelKey: 'nav.more',
          locator: '`[data-hub-tabs] [role="tab"]`',
          handler: 'packages/ui/src/components/ui/hub-tabs.tsx:39-100',
          clientChain:
            '`useFitRow` shrinks pill padding dynamically on narrow widths; URL query updates without resetting route state',
          schemas: 'Hub tab literal arrays (`SALES_HUB_TABS`, `WAREHOUSE_HUB_TABS`, etc.)',
          api: 'Lazy loads child container on active tab only',
          guards: '`isNavLocked` + `look.shows()` user customizer',
          service: 'Child containers fetch their own endpoints',
          dbRead: 'Depends on active section',
          dbWrite: 'Optional user UI preferences (`/api/me/state`)',
          effects:
            'Prevents React hook mismatch (#300) by wrapping conditional tabs as standalone elements',
          txIdempotency: 'Idempotent URL state updates',
          optimisticVsServer: 'Client URL sync (`{ scroll: false }`)',
          errorState: 'Unknown `?tab=` / `?view=` safely defaults to first permitted tab',
          emptyLoadingState: 'Suspense fallback `role="status"` per lazy tab',
          offlineMode:
            'Online-only tabs/sections cleanly swapped with `<CloudRequiredNotice>` or omitted via `useActionAvailability`',
          outboxBehavior: 'N/A',
          mobileBridge: 'Scrollable RTL/LTR adaptive strip inside WebView',
          desktopIpc: 'Works over HashRouter (`createHashRouter`) cleanly',
          planStepUpGate: 'Pack & capability filtered per tab',
          verificationMethod: 'Vitest hub tests + RTL/overflow verification',
          testRef: 'packages/ui/src/__tests__/accounting-hub.test.ts, approvals-hub.test.ts',
          statusNotes:
            'PASS (enforces one hub architecture with zero overflow at 360px and 1366px)',
        },
      ],
    },
    {
      file: 'dashboard.md',
      title: 'Dashboard Overview, KPIs, Display FX Basis, Insights & DNA Cards',
      summary:
        'Documents the laptop-first 1366x768 command bar, 4-metric KPI strip (`KpiGrid`/`KpiCard` with `valueFontClass`), Trend Chart/Funnel toggle, urgency-differentiated AI Insights, Work Queue (`null !== 0`), FX custom conversion units, and DNA-triggered industry cards.',
      rows: [
        {
          layer: 'Operational UI',
          journey: 'J-D01 KPI Band & Navigation',
          screen: 'Main Dashboard (`/dashboard`)',
          route: '`/[lang]/dashboard`, `#/`',
          componentTree: 'DashboardContainer -> DashboardView -> KpiGrid -> KpiCard',
          controlId: 'DASH-KPI-GRID',
          type: 'Interactive KPI Summary Cards (Sales, Debt, Advances, Stock Value)',
          visibleWhen: '`look.shows("kpis")` & group NOT in server `hiddenFigures`',
          enabledWhen: 'Always clickable once loaded',
          labelKey: 'dashboard.totalSales',
          locator: '`[data-guide="dashboard-kpis"]`',
          handler:
            'packages/ui/src/components/ui/dashboard/containers/dashboard-container.tsx:375-425; dashboard-view.tsx:665-758',
          clientChain:
            '`useDashboardData()` -> formats via `fmtInBasis()` -> `onNavigate(invoiceListHref|"/warehouse"|"/invoices?type=pre_sale")`',
          schemas: '`DashboardKPIsSchema` (`backend/src/routes/analytics.routes.ts:65-121`)',
          api: 'GET /api/analytics/dashboard',
          guards:
            '`authenticate`, `requireWorkspaceContext`, `requireOnboardingComplete`, member-scoped `cacheMiddleware` (30s TTL)',
          service:
            'AnalyticsService.getDashboardKpis + OrderDepositService.openAdvances + `maskDashboardKpis`',
          dbRead: 'invoices, customers, products, warehouse_stock, order_deposits',
          dbWrite: 'None',
          effects:
            'Multi-currency sums NEVER blended without FX rate (`unconvertedInvoices` banner shown); negative stock products reported separately',
          txIdempotency: 'Read-only member-isolated cache key',
          optimisticVsServer:
            'Server-computed minor units in books currency; `valueFontClass` shrinks text smoothly instead of truncating digits',
          errorState:
            '`openAdvancesUnread: true` renders "خوانده نشد" (`unknown-is-not-zero`), never zero',
          emptyLoadingState: 'Card skeleton loaders while `kpiLoading`',
          offlineMode:
            'Computes KPIs locally from SQLite via `local-engine/src/routes/dashboard.ts`',
          outboxBehavior:
            'Displays `pendingInvoicesLabel` from local outbox (`null` when unknown on cloud)',
          mobileBridge: 'Responsive 2-col -> 1-col stacked layout in WebView',
          desktopIpc: 'Local SQLite dashboard aggregation when offline',
          planStepUpGate:
            'Role figure-group visibility (`hiddenDashboardGroups`) enforced server-side before Zod serialization',
          verificationMethod:
            'Backend schema & visibility tests + UI KPI / unknown-is-not-zero tests',
          testRef:
            'packages/ui/src/__tests__/one-kpi-card.test.ts, unknown-is-not-zero.test.ts, personal-view.test.ts',
          statusNotes:
            'PASS (verified zero hardcoded currency, server-side masking, and 1366x768 layout budget)',
        },
        {
          layer: 'Operational UI',
          journey: 'J-D02 FX Display Basis & Custom Units',
          screen: 'Dashboard Display Toolbar',
          route: '`/[lang]/dashboard`',
          componentTree: 'DashboardContainer -> DisplayBasisPicker + ExchangeRateDialog',
          controlId: 'DASH-DISPLAY-BASIS',
          type: 'Currency/Unit Picker + Blurred Dialog (`Dialog`)',
          visibleWhen: 'Dashboard mounted',
          enabledWhen:
            '`!display.isLoading`; unit delete disabled offline (`useActionAvailability("settings.custom_units")`)',
          labelKey: 'display.exchangeButton',
          locator: '`button:has-text("display.exchangeButton")`, `[data-edit-rate]`',
          handler:
            'packages/ui/src/components/ui/dashboard/containers/dashboard-container.tsx:183-374',
          clientChain:
            'Switches UI display conversion factor non-destructively (missing rate prints `"نرخ ثبت نشده"`, never `0`)',
          schemas: 'Custom unit & FX rate validation',
          api: 'GET/POST/DELETE /api/currencies/custom-units, GET/PUT /api/currencies/rates',
          guards:
            '`authenticate`, `requireWorkspaceContext`, `requireCapability("currency.manage")`',
          service: 'Currency / MetalRates service',
          dbRead: 'exchange_rates, custom_units',
          dbWrite: 'exchange_rates, custom_units',
          effects: 'Display-only conversion; never rewrites historical closed accounting books',
          txIdempotency: 'Window confirm + mutation error inline `role="alert"`',
          optimisticVsServer: D.optimisticVsServer,
          errorState: '`unitError` banner via `apiErrorMessage`',
          emptyLoadingState: 'Falls back to missing-rate label',
          offlineMode: 'FX unit reads local; deletes online-required',
          outboxBehavior: 'Synced via `exchange_rate` delta entity',
          mobileBridge: D.webDesktopMobile,
          desktopIpc: D.electronShared,
          planStepUpGate: 'Authenticated workspace member; delete gated by `settings.custom_units`',
          verificationMethod: 'UI unit tests for display basis & custom units',
          testRef:
            'packages/ui/src/__tests__/dashboard-exchange-rate-form.test.tsx, display-basis-currency-names.test.tsx, display-basis-picker-hydration.test.tsx',
          statusNotes:
            'PASS (non-destructive display conversion verified; missing rate never zeros)',
        },
        {
          layer: 'Operational UI',
          journey: 'J-D03 Industry DNA Conditional Cards & Work Queue',
          screen: 'Dashboard Industry & Queue Grid',
          route: '`/[lang]/dashboard`',
          componentTree:
            'DashboardContainer -> WorkQueueContainer / ManufacturingDashboardCard / LowStockVariantsCard / TodaySessionsCard / PackageCreditsLowCard / OpenRepairTicketsCard / SalonOperationsCard',
          controlId: 'DASH-DNA-CARDS',
          type: 'Lazy Data-Backed Dashboard Panels',
          visibleWhen:
            '`profile.dashboard` / `dna.archetypeHint` matches & `look.shows(...)` & role holds required capability',
          enabledWhen: 'Capability present (`invoice.read` / `payroll.read`)',
          labelKey: 'dashboard.setupGapsPrompt',
          locator: '`[data-dna-setup-gaps]`, `[data-guide="work-queue"]`',
          handler:
            'packages/ui/src/components/ui/dashboard/containers/dashboard-container.tsx:238-529',
          clientChain:
            'Each card runs its real hook -> renders empty reason or real rows -> click pushes directly to target hub `?tab=`',
          schemas:
            'Respective endpoint DTOs (`WorkflowInstances`, `Conflicts`, `RepairTickets`, `ServiceDelivery`, `Variants`)',
          api: 'GET /api/v1/workflows/instances, /api/sync/conflicts, /api/repair-tickets, /api/service-delivery/sessions, /api/package-credits/low, /api/variants/low-stock',
          guards:
            'Hooks only fire when `enabled` capability + visibility hold (`under-showing` rule)',
          service: 'WorkQueue, ServiceDelivery, RepairTicket, Variant, Manufacturing services',
          dbRead:
            'workflow_instances, sync_conflicts, repair_tickets, service_delivery_sessions, product_variants',
          dbWrite: 'None',
          effects: 'Zero fake counts: failed fetches evaluate to `null` and hide metric',
          txIdempotency: 'Read-only queries',
          optimisticVsServer: D.optimisticVsServer,
          errorState: 'Null metric hides item rather than printing `"0"`',
          emptyLoadingState: D.emptyLoadingStandard,
          offlineMode:
            'Variants, sessions, repair tickets, package credits read local SQLite offline',
          outboxBehavior: '`pendingCount` read live from `useSyncStore()`',
          mobileBridge: D.webDesktopMobile,
          desktopIpc: D.electronShared,
          planStepUpGate: 'Gated strictly by server capabilities (`useMyCapabilities()`)',
          verificationMethod: 'UI industry dashboard & setup gaps guard tests',
          testRef: 'packages/ui/src/__tests__/industry-dashboard-parts.test.ts, setup-gaps.test.ts',
          statusNotes:
            'PASS (hooks hoisted safely before any branch; verified setup gaps & conditional cards)',
        },
      ],
    },
    {
      file: 'sales-invoices.md',
      title: 'Sales & Purchases Hub, Invoice Builder, Pricing & Invoice Detail',
      summary:
        'Documents `/invoices` (`SalesHubContainer` with `invoices` and `pricing` tabs; old `/purchasing` & `/orders` consolidated cleanly), unified 4-document `InvoicesView`, blurred centered emerald dialogs, two-stage Invoice Builder + barcode/scale parsing, and Invoice Detail lifecycle.',
      rows: [
        {
          layer: 'Commercial Hub',
          journey: 'J-S01 Unified Invoices & Advances List',
          screen: 'Sales Hub (`/invoices`)',
          route: '`/[lang]/invoices?tab=invoices&type=all|sale|purchase|advances`',
          componentTree: 'SalesHubContainer -> InvoicesContainer -> InvoicesView -> DataTable',
          controlId: 'SALES-UNIFIED-TABLE',
          type: 'HubTabs + SegmentedControl + Filterable DataTable + Split Chooser',
          visibleWhen: '`NAV_MODULE["/invoices"]` unblocked',
          enabledWhen: 'Create gated by `invoice.create` & `!subscriptionLocked`',
          labelKey: 'salesHub.tabs.invoices',
          locator: '`[data-guide="sales-hub"] [role="tab"]`, `DataTable`',
          handler:
            'packages/ui/src/components/ui/invoices/containers/sales-hub-container.tsx:44-100; invoices-container.tsx:31-201',
          clientChain:
            'Normalizes `asList<T>()` + merges pre-sale/pre-purchase advances cleanly; links customer names to `/customers/:id`',
          schemas: '`invoiceFilterSchema`, `advanceStatusSchema`',
          api: 'GET /api/invoices, GET /api/advances, DELETE /api/invoices/:id',
          guards:
            '`authenticate`, `requireWorkspaceContext`, `requireCapability("invoice.read"|"invoice.delete")`, `requireActiveSubscription` on writes',
          service:
            'InvoiceService.list, OrderDepositService.list, InvoiceService.delete (`reverse_invoice`)',
          dbRead: 'invoices, order_deposits, branches, warehouses, customers, suppliers',
          dbWrite: 'invoices, invoice_items, stock_movements, journal_entries (on delete reversal)',
          effects:
            'Single-core reversal restores FIFO cost layers & stock and reverses ledger balance',
          txIdempotency: 'Server RPC `reverse_invoice` atomic',
          optimisticVsServer:
            'Server-derived list & `statsSummary` (never reduces a 100-row page into KPI total!)',
          errorState: 'SOD / validation refusals displayed via `apiErrorMessage`',
          emptyLoadingState: 'Skeleton rows + EmptyState with New CTA',
          offlineMode:
            'Creates/views invoices & advances offline in SQLite; delete is `online_only`',
          outboxBehavior:
            'Creates queued with `x-hisabche-queue: 1`; temp `OFF-` number swapped on server ack',
          mobileBridge: D.webDesktopMobile,
          desktopIpc: D.electronShared,
          planStepUpGate:
            '`subscription.middleware.ts` blocks new mutations with `402 SUBSCRIPTION_EXPIRED` when expired',
          verificationMethod: 'UI invoice list + Backend reversal & HTTP tests',
          testRef:
            'packages/ui/src/__tests__/one-kpi-card.test.ts, backend/src/__tests__/reverse-invoice.test.ts',
          statusNotes:
            'PASS (duplicate orders/purchasing views eliminated into single unified hub)',
        },
        {
          layer: 'Commercial Write',
          journey: 'J-S02 Promotions & Price Lists Modal',
          screen: 'Sales Hub Pricing Tab (`/invoices?tab=pricing`)',
          route: '`/[lang]/invoices?tab=pricing`',
          componentTree:
            'SalesHubContainer -> PromotionsContainer -> Centered Blurred Emerald Dialog',
          controlId: 'SALES-PROMO-MODAL',
          type: 'Primary Emerald Gradient CTA -> Centered Blurred Modal Form',
          visibleWhen: '`active === "pricing"` & `!isNavLocked("/promotions", blocked)`',
          enabledWhen: 'Capability `invoice.create` / pricing write',
          labelKey: 'salesHub.tabs.pricing',
          locator: '`button` (`+ تخفیف تازه`), `[role="dialog"]`',
          handler: 'packages/ui/src/components/ui/promotions/promotions-container.tsx',
          clientChain:
            'Opens centered backdrop-blurred `<Dialog>` (`V102` responsive max-width) -> submits rule -> invalidates pricing queries',
          schemas: 'Promotion & price list Zod schemas',
          api: 'POST /api/promotions, POST /api/price-lists',
          guards:
            '`authenticate`, `requireWorkspaceContext`, `requireCapability("pricing.manage")` (`seller` -> 403)',
          service: 'Pricing / Promotions service',
          dbRead: 'promotions, price_lists, price_list_items',
          dbWrite: 'promotions, price_lists, price_list_items',
          effects: 'Server applies price list / discount math during `InvoiceService.create`',
          txIdempotency: '`Idempotency-Key` + `concurrency-safety-map` registered',
          optimisticVsServer: D.optimisticVsServer,
          errorState: '`apiErrorFields` mapped onto exact form inputs',
          emptyLoadingState: 'Empty table prompt to create first promotion',
          offlineMode:
            'Offline pricing engine (`local-engine/src/routes/pricing.ts`) resolves local price lists',
          outboxBehavior: 'Synced via `price_list` & `promotion` push rules',
          mobileBridge: D.webDesktopMobile,
          desktopIpc: D.electronShared,
          planStepUpGate: 'Restricted from `seller` role cleanly (`403`)',
          verificationMethod: 'LocalEngine seller RBAC guard + UI dialog structure',
          testRef:
            'packages/local-engine/src/__tests__/local-auth.test.ts, apps/web/e2e/business-day.spec.ts',
          statusNotes: 'PASS (centered blurred modal verified & seller forbidden test passing)',
        },
        {
          layer: 'Invoice Transaction',
          journey: 'J-S03 Invoice Builder -> Preview -> Finalize (Dual-Currency)',
          screen: 'Invoice Builder & Preview',
          route: '`/[lang]/invoices/new`, `/[lang]/invoices/new/preview`',
          componentTree:
            'InvoiceBuilderContainer -> InvoiceBuilderPage -> InvoiceExchangeRate / BarcodeScanDialog -> InvoicePreviewContainer',
          controlId: 'INVB-SUBMIT',
          type: 'Multi-Line Builder + Camera/Wedge Scanner + Preview Submit',
          visibleWhen: '`invoice.create` permitted',
          enabledWhen:
            'Valid lines; credit invoice requires party; FX currency != bookCurrency requires explicit `exchangeRate`',
          labelKey: 'nav.recordSale',
          locator: '`[data-guide="invoice-builder"]`, scan button, finalize button',
          handler:
            'packages/ui/src/components/ui/invoice-builder/containers/invoice-builder-container.tsx:68-100',
          clientChain:
            'Draft stored in `useInvoiceDraftStore`; `computeInvoiceMoney` previews in invoice currency; submits `{ ...draft, Idempotency-Key }`',
          schemas:
            '`createInvoiceSchema`, `computeInvoiceMoney` (`packages/validation/src/schemas/invoice-math.ts`)',
          api: 'POST /api/invoices',
          guards:
            '`authenticate`, `requireWorkspaceContext`, `requireCapability("invoice.create")`, credit limit check, plan quota `assertWithinLimit`',
          service:
            'InvoiceService.create -> Postgres RPC `invoice_write_document` -> `applyCosting` -> `ledger.postDocument`',
          dbRead: 'warehouses, customers, products, cost_layers, approvals, subscriptions',
          dbWrite:
            'invoices, invoice_items, stock_movements, cost_consumptions, journal_entries, journal_lines, payments, payment_allocations',
          effects:
            'Server IGNORES client total and derives exact minor sums; consumes FIFO/AVCO layers; posts balanced Dr Receivable / Cr Sales+Tax / Dr COGS / Cr Inventory',
          txIdempotency:
            '`client_request_id` replay returns existing invoice + `23505` race recovery',
          optimisticVsServer:
            'Client preview derived from same `@hisabche/validation` math; server owns number & ledger commit',
          errorState:
            '`INVOICE_CREDIT_NEEDS_PARTY`, `INVOICE_EXCHANGE_RATE_REQUIRED`, `OversoldWarning`, `CreditLimitWarning`',
          emptyLoadingState: 'Empty line row placeholder',
          offlineMode:
            'Available 100% offline via `local-engine/src/routes/invoices.ts` (`OFF-<dev>-<seq>`)',
          outboxBehavior:
            'Single SQLite tx commits invoice + stock + local ledger + `sync_queue` entry; reconciled on server reconnect',
          mobileBridge: 'Native camera barcode scanner RPC -> fills line item',
          desktopIpc:
            'USB hardware barcode wedge listener + local SQLite tx + ESC/POS print bridge',
          planStepUpGate:
            'Enforces `PLAN_LIMIT` quota on invoices (`assertWithinLimit`) + workflow approvals',
          verificationMethod:
            'Backend derived-money tests + LocalEngine 67-industry invoice + FX tests',
          testRef:
            'backend/src/__tests__/invoice-derived-money.test.ts, packages/local-engine/src/__tests__/v102-67-industry-journey.test.ts',
          statusNotes:
            'PASS (tampered totals rejected across all 67 industries; dual-currency FX enforced)',
        },
        {
          layer: 'Invoice Lifecycle',
          journey: 'J-S04 Payments, Returns, Refunds, Ledger Posting & Print',
          screen: 'Invoice Detail (`/invoices/:id`)',
          route: '`/[lang]/invoices/:id`',
          componentTree:
            'InvoiceDetailContainer -> InvoiceDetailPage -> InvoiceReturnsDialog / InvoiceReturnRefundDialog / InvoiceEvidencePanel / InvoicePDFDownload',
          controlId: 'INVD-ACTIONS-HUB',
          type: 'Record/Cancel Payment + Returns + Refunds + Post Ledger + PDF/Print',
          visibleWhen: 'Invoice readable (`invoice.read`)',
          enabledWhen: 'Permitted by role + `!isSubscriptionLocked()` + `!isCancelled`',
          labelKey: 'nav.getPaid',
          locator: '`[data-action="pdf"]`, Record payment, Return, Cancel payment dialogs',
          handler:
            'packages/ui/src/components/ui/invoice-detail/containers/invoice-detail-container.tsx:1-100',
          clientChain:
            'Opens blurred `<Dialog size="sm">` (zero `window.prompt()`); calls payment/return/ledger hooks -> `invalidateMoneyCaches()`',
          schemas: '`createPaymentSchema`, `createInvoiceReturnSchema`, `refundReturnSchema`',
          api: 'POST /api/payments, POST /api/payments/:id/cancel, POST /api/invoices/:id/returns, POST /api/invoices/:id/returns/:rid/refund, POST /api/invoices/:id/post-to-ledger',
          guards:
            '`payment.record`, `payment.cancel`, `invoice.create`, `ledger.post`, `requireActiveSubscription`',
          service: 'PaymentsService, InvoiceReturnService, AccountingService (`postDocument`)',
          dbRead:
            'invoices, payments, payment_allocations, cost_consumptions, journal_entries, workflows',
          dbWrite:
            'payments, payment_allocations, invoice_returns, stock_movements, journal_entries, journal_lines',
          effects:
            'Restores inventory & reverses COGS/AR deterministically on return/cancel; never fabricates unknown profit (`null` -> `"قابل محاسبه نیست"`)',
          txIdempotency:
            'RPC transactions + idempotent invoice ledger post marker (`status: skipped|posted`)',
          optimisticVsServer: D.optimisticVsServer,
          errorState: '`reasonText()` maps `ACCOUNTING_PERIOD_LOCKED` & over-return errors cleanly',
          emptyLoadingState: 'Detail skeleton while loading',
          offlineMode:
            'Cash payment & returns run offline in `local-engine`; PDF/print local; gateway webhooks online-only',
          outboxBehavior:
            'Payment & return mutations queued cleanly in parent-child order (`createPushGate`)',
          mobileBridge: 'Android share/PDF export & Bluetooth ESC/POS receipt print',
          desktopIpc:
            'Electron silent/HTML/ESC-POS thermal printing (`print.html` / `print.escPos`)',
          planStepUpGate: 'Locked on expired subscription; payment cancel audited permanently',
          verificationMethod: 'Backend HTTP/webhook tests + return & unknown-is-not-zero guards',
          testRef:
            'backend/src/__tests__/p0-remediation-sync-reconcile.test.ts, v100-p0-payment-gateway-webhook.test.ts, unknown-is-not-zero.test.ts',
          statusNotes:
            'PASS (V101-001 webhook replay hardening + zero prompt() dialogs + unknown=null verified)',
        },
      ],
    },
    {
      file: 'warehouse-inventory.md',
      title: 'Warehouse Hub, Product Catalogue, Stock Transfers, Cycle Counts & Manufacturing',
      summary:
        'Documents `/warehouse` (`WarehouseTabsContainer` with `stock` & `expiry` tabs + 9 sections + Hook #300 guard), `/warehouse/:id` (15-unit identity preservation), `/stock-count`, `/operations`, and `/manufacturing` (BOM & Work Orders).',
      rows: [
        {
          layer: 'Inventory Hub',
          journey: 'J-W01 Stock, Catalogue, Shelf Map, Reorder & Consignments',
          screen: 'Warehouse Hub (`/warehouse`)',
          route:
            '`/[lang]/warehouse?tab=stock|expiry&view=warehouses|products|shelfMap|transfers|holds|reorder|deadStock|rfqs|consignments`',
          componentTree:
            'WarehouseTabsContainer -> WarehouseHub -> HubTabs -> SegmentedControl -> WarehouseContainer / ProductListContainer / ExpiryContainer / OpsSectionContainer',
          controlId: 'WH-HUB-SWITCH',
          type: '2-Tab Hub + 9-Section Overflow Bar (`BarCount = 4`)',
          visibleWhen:
            '`NAV_MODULE["/warehouse"]` (`inventory`) unblocked; section customizable via wrench',
          enabledWhen: 'Always',
          labelKey: 'warehouseHub.tabs.stock',
          locator: '`[data-guide="warehouse-page"] [role="tab"]`',
          handler:
            'packages/ui/src/components/ui/warehouse/containers/warehouse-tabs-container.tsx:106-337',
          clientChain:
            'Mounts `<WarehouseStockTab />` as element (prevents React #300 hook mismatch); redirects legacy `?tab=products` & `?view=map` via `useLocaleReplace()`',
          schemas: '`WAREHOUSE_HUB_TABS`, `STOCK_SECTIONS`',
          api: 'GET /api/warehouses/overview, GET /api/products, GET /api/warehouses/map, GET /api/stock-transfers, GET /api/inventory/holds, GET /api/rfqs, GET /api/consignments, GET /api/expiry',
          guards: '`inventory.read` / `product.read`; per-module capability filters',
          service: 'WarehouseService, ProductService, InventoryOpsService, ExpiryService',
          dbRead:
            'warehouses, products, warehouse_stock, shelves, product_batches, stock_reservations, transfer_requests',
          dbWrite:
            'products, warehouses, warehouse_stock, stock_movements, shelves, transfer_requests',
          effects:
            'Multi-warehouse quantities partitioned per `(workspace_id, warehouse_id, product_id)`',
          txIdempotency:
            'RPC atomic stock transfer; negative stock triggers non-blocking conflict log rather than silent zero',
          optimisticVsServer: D.optimisticVsServer,
          errorState:
            '`ShelfOverflowNotice` warns cleanly on shelf capacity breach; API errors surface inline',
          emptyLoadingState: 'Section-level EmptyState (`add product` / `add warehouse`)',
          offlineMode:
            'Warehouse, products (`preferDevice: true`), shelves, and stock transfers work offline in SQLite',
          outboxBehavior:
            'Product/transfer changes enqueued to `sync_queue`; `dirty = 1` guarded on pull',
          mobileBridge: 'Barcode lookup & offline catalogue search inside WebView',
          desktopIpc: D.electronShared,
          planStepUpGate:
            'Write actions gated by subscription + capability (`product.write`, `stock.adjust`)',
          verificationMethod: 'UI hub tests + LocalEngine 67-industry stock/service tests',
          testRef:
            'packages/ui/src/__tests__/warehouse-list-edit.test.ts, branch-and-warehouse-places.test.ts, v102-67-industry-journey.test.ts',
          statusNotes:
            'PASS (React #300 guard intact + `/warehouse?view=reorder` single-hub consolidation verified)',
        },
        {
          layer: 'Inventory Detail',
          journey: 'J-W02 Product Detail & 15-Unit Identity Preservation',
          screen: 'Product Detail (`/warehouse/:id`)',
          route: '`/[lang]/warehouse/:id`',
          componentTree:
            'WarehouseDetailContainer -> ProductDetailPage -> ProductUnitsPanel / ProductSerialsPanel / ProductExpiryPanel / VariantStockPanel / ProductManufacturingPanel',
          controlId: 'WH-DETAIL-FORM',
          type: 'Detail View + Unit Picker + Stock History Drawer',
          visibleWhen: 'Valid product ID in workspace',
          enabledWhen: '`product.write` / `product.delete`',
          labelKey: 'warehouseHub.sections.products',
          locator: '`ProductDetailPage` inputs, `StockHistoryDrawer`',
          handler:
            'packages/ui/src/components/ui/warehouse-detail/containers/warehouse-detail-container.tsx:55-100',
          clientChain:
            '`toUnitType(unit)` preserves all 15+ unit codes (`gram`, `ton`, `dozen`, etc.) without silently coercing to `piece` (`T2` fix); margin computed via `@hisabche/validation`',
          schemas: '`updateProductSchema`, `unitSchema`',
          api: 'GET/PATCH/DELETE /api/products/:id, GET /api/products/:id/stock-history?limit=200',
          guards: '`product.read`, `product.write`, `product.delete`',
          service: 'ProductService, InventoryCostingService',
          dbRead:
            'products, product_units, product_variants, serial_numbers, cost_layers, stock_movements (capped 200 noted explicitly via `HISTORY_LIMIT`)',
          dbWrite: 'products, product_units, serial_numbers, cost_layers',
          effects:
            'Opening stock mints initial FIFO/AVCO `cost_layer`; delete blocked cleanly when product referenced in invoices (`productDeleteRefusal`)',
          txIdempotency: 'Optimistic version + conflict guard on offline edit',
          optimisticVsServer:
            'Server confirms unit/price edits; cost history discloses 200-row cap honestly',
          errorState: '`barcodeTakenMessage` + `isProductInUse` refusal',
          emptyLoadingState:
            'Product skeleton + unknown cost rendered as null (`cost-unknown-is-not-zero`)',
          offlineMode:
            'Product edits, serials, variants, units & history work offline via `local-engine`',
          outboxBehavior:
            'Product mutations route via `pushVersioned` when non-financial, `domain` on stock/price',
          mobileBridge: 'Device storage for offline catalog & images hybrid sync',
          desktopIpc: D.electronShared,
          planStepUpGate:
            'Costing method (`FIFO|AVCO`) locked after first financial document on server',
          verificationMethod: 'Backend costing & unit tests + LocalEngine offline costing tests',
          testRef:
            'packages/ui/src/__tests__/cost-unknown-is-not-zero.test.ts, packages/local-engine/src/__tests__/engine.test.ts',
          statusNotes: 'PASS (T2 unit coercion defect closed; cost layers FIFO & AVCO verified)',
        },
        {
          layer: 'Cycle Count & Manufacturing',
          journey: 'J-W03 Physical Stock Count & BOM Production Runs',
          screen: 'Stock Count (`/stock-count`) & Manufacturing (`/manufacturing`)',
          route: '`/[lang]/stock-count`, `/[lang]/manufacturing`',
          componentTree:
            'CycleCountContainer -> CycleCountView / ManufacturingContainer -> ProductionEditor / ProductionHistory',
          controlId: 'WH-COUNT-MFG',
          type: 'Count Session + BOM Produce Workflow',
          visibleWhen:
            'Count always under ops; Manufacturing online or local Pack enabled (`actionAvailability("manufacturing.bom")`)',
          enabledWhen: '`stocktake.write/complete`, `manufacturing.produce`',
          labelKey: 'warehouseHub.tabs.stock',
          locator: '`StartCountForm`, `CreateWorkOrderDialog`, Produce CTA',
          handler: 'cycle-count-container.tsx:27-99; manufacturing-container.tsx:45-100',
          clientChain:
            'CycleCount resolves `readProducts()` safely + passes `fmtIntlDate()` calendar by language; Manufacturing switches to `CloudRequiredNotice` gracefully if offline unavailable',
          schemas: '`cycleCountSchema`, `bomSchema`, `workOrderSchema`',
          api: 'POST /api/cycle-counts, POST /api/cycle-counts/:id/complete, GET/POST /api/boms, POST /api/work-orders/:id/produce',
          guards: '`stocktake.*`, `manufacturing.*`, `PackRouteGate("operations"|"manufacturing")`',
          service: 'CycleCountService, ManufacturingService',
          dbRead: 'cycle_counts, cycle_count_lines, products, boms, work_orders, cost_layers',
          dbWrite:
            'stock_movements, cost_layers, cost_consumptions, journal_entries (shrinkage/production WIP)',
          effects:
            'Cycle count posts shrinkage/overage adjustment; Produce consumes raw cost layers & mints finished batch cost',
          txIdempotency: 'Status state-machine prevents completing same count or work order twice',
          optimisticVsServer: D.optimisticVsServer,
          errorState:
            '`manufacturingErrorText` & `record/complete.error` inline alerts (insufficient raw stock refused)',
          emptyLoadingState:
            'Explicit loading & unfound SKU truncated id fallback (`productId.slice(0,8)`)',
          offlineMode:
            'Cycle count local-engine available; Manufacturing online-only (`actionAvailability` renders `CloudRequiredNotice`)',
          outboxBehavior: 'Cycle count queued when local-engine active',
          mobileBridge:
            'Mounted via AppShell route `/stock-count` & `/manufacturing` (`PackRouteGate`)',
          desktopIpc: D.electronShared,
          planStepUpGate: 'Provision accounts option requires accounting permissions',
          verificationMethod: 'Cycle count & manufacturing unit/route tests',
          testRef:
            'packages/ui/src/__tests__/calendar-follows-language.test.ts, manufacturing tests',
          statusNotes: 'PASS (online-only `CloudRequiredNotice` prevents blank screen offline)',
        },
      ],
    },
    {
      file: 'customers-suppliers.md',
      title: 'Customers, Suppliers, Service Sessions, Repair Tickets, Salon, Contracts & Outreach',
      summary:
        'Documents `/customers` (`CustomersHubContainer` 3 tabs: `customers`, `sessions`, `outreach`), `/customers/:id` (Customer 360 ledger), trade capability gating (`profileAllows`), repair tickets, salon commissions, recurring contracts, CRM outreach, and `/portal/:token`.',
      rows: [
        {
          layer: 'CRM & Services Hub',
          journey: 'J-C01 Party Directory & Trade-Gated Service Sections',
          screen: 'Customers Hub (`/customers`)',
          route:
            '`/[lang]/customers?tab=customers|sessions|outreach&view=all|contracts|sessions|repairs|salonSetup|commission|followUp|campaigns|stale|rfm`',
          componentTree:
            'CustomersHubContainer -> HubTabs -> SegmentedControl -> CustomersContainer / ServiceDeliveryContainer / RepairTicketsSection / ContractsSection / CrmContainer',
          controlId: 'CUST-HUB-TABS',
          type: '3-Tab Hub + Trade-Filtered Subsections (`profileAllows`)',
          visibleWhen:
            '`NAV_MODULE["/customers"]` unblocked; `sessions` requires `invoice.read`; `repairs`/`salonSetup`/`commission`/`contracts` gated by declared trade capability (unless `isGeneric`); `outreach` hidden when offline (`useActionAvailability("customer.outreach")`)',
          enabledWhen: 'Capability permitted',
          labelKey: 'customersHub.tabs.customers',
          locator: '`[data-guide="customers-page"] [role="tab"]`',
          handler:
            'packages/ui/src/components/ui/customers/containers/customers-hub-container.tsx:114-300',
          clientChain:
            '`useCustomersData({role})` + `useHubTab` + `useHubSection` switches sub-containers cleanly without fabricating capabilities',
          schemas: '`CUSTOMER_ROLES`, `SESSION_SECTIONS`, `OUTREACH_SECTIONS`',
          api: 'GET /api/customers, /api/service-delivery/*, /api/repair-tickets, /api/salon/*, /api/contracts, /api/crm/*, /api/campaigns',
          guards:
            '`authenticate`, `requireWorkspaceContext`, capability & profile capability gates (`profile.middleware.ts`)',
          service:
            'CustomerService, ServiceDeliveryService, RepairTicketService, SalonService, CrmService',
          dbRead:
            'customers, invoices, order_deposits, service_delivery_sessions, repair_tickets, contracts, crm_tasks, campaigns',
          dbWrite:
            'customers, service_delivery_sessions, repair_tickets, package_credit_ledger, contracts, crm_tasks',
          effects:
            'Opening balance & party role (`buyer|seller`); Package credit grant & service delivery release deferred revenue to sales ledger',
          txIdempotency:
            'Idempotent customer/session writes; repair ticket transitions validated strictly',
          optimisticVsServer: D.optimisticVsServer,
          errorState:
            '`isError` throws error banner cleanly (never renders empty customer list on 500)',
          emptyLoadingState: 'Role-specific empty state + `?add=true` modal trigger from Cmd+K',
          offlineMode:
            'Customers, service delivery sessions, package credits & repair tickets work in SQLite offline; CRM/campaigns hidden (`online_required`)',
          outboxBehavior:
            'Customers use `dirty = 1` SQLite guard + `pushVersioned` when non-financial',
          mobileBridge: D.webDesktopMobile,
          desktopIpc: D.electronShared,
          planStepUpGate:
            'Commission view hidden without `payroll.read`; profile gates prevent unrelated trade clutter',
          verificationMethod:
            'Backend customer/service/repair tests + LocalEngine 67-industry suite',
          testRef:
            'backend/src/__tests__/service-delivery-http.test.ts, v59-1-clothing-routes-http.test.ts, v102-67-industry-journey.test.ts',
          statusNotes:
            'PASS (offline outreach cleanly omitted rather than dead 501; sessions & repair tickets verified)',
        },
        {
          layer: 'Party 360 & Portal',
          journey: 'J-C02 Customer 360 Statement, Delete Guard & Portal Link',
          screen: 'Customer Detail (`/customers/:id`) & Public Portal (`/portal/:token`)',
          route: '`/[lang]/customers/:id`, `/[lang]/portal/:token`',
          componentTree:
            'Customer360Container -> CustomerDetailView -> PaymentModal / PackageGrantsPanel / PublicPortalContainer',
          controlId: 'CUST-DETAIL-360',
          type: 'Ledger Statement + Payment Modal + Shareable Portal Token',
          visibleWhen: 'Valid `customer.id` in workspace',
          enabledWhen: '`customer.delete` online-only; `payment.record` for settling invoices',
          labelKey: 'customersHub.tabs.customers',
          locator: 'Customer ledger table, `+ اعطای اعتبار` blurred dialog, Portal URL button',
          handler:
            'packages/ui/src/components/ui/customers/containers/customer-360-container.tsx; customer-container.tsx',
          clientChain:
            'Loads party statement across invoices/payments/deposits (`countsAgainstDeposit`) & copies 64-hex token portal link',
          schemas: '`grantPackageCreditSchema`, `customerPortalSchema`',
          api: 'GET /api/customers/:id/accounting, DELETE /api/customers/:id, POST /api/package-credits/grants, GET /api/public/portal/:token',
          guards: '`customer.read`, `customer.delete` (online), public token 64-hex rate-limited',
          service: 'CustomerService, PaymentsService, CustomerPortalService',
          dbRead: 'customers, invoices, payments, order_deposits, package_credit_ledger',
          dbWrite: 'payments, package_credit_ledger, customer_portal_tokens',
          effects:
            'Balance grouped per currency (never mixed); deleting party with open invoices/payments refused',
          txIdempotency: 'Package grants reject duplicates/negatives',
          optimisticVsServer: D.optimisticVsServer,
          errorState: 'Expired/revoked portal token returns uniform `404` without workspace leak',
          emptyLoadingState: 'Statement empty notice when party has no ledger entries',
          offlineMode:
            'Statement & party balance available offline (`local-engine/src/routes/payments.ts`); delete & portal links online-only',
          outboxBehavior: 'Payment collections enqueued deterministically',
          mobileBridge: D.webDesktopMobile,
          desktopIpc: D.electronShared,
          planStepUpGate: 'Portal strips sensitive cost/margin fields (`no buy_price`)',
          verificationMethod: 'Offline customer read tests + public portal security tests',
          testRef:
            'packages/api/src/__tests__/offline-customer-read.test.ts, backend/src/__tests__/secret-never-returned.test.ts',
          statusNotes:
            'PASS (secret/cost leakage prevention & multi-currency balance separation verified)',
        },
      ],
    },
    {
      file: 'accounting-till.md',
      title: 'Accounting Hub (Books, Treasury, Reports), Double-Entry Ledger & POS Till / Exchange',
      summary:
        'Documents `/accounting` (`AccountingPage` with `books`, `treasury`, `reports` tabs + `PostUnpostedAction` + Step-Up `MonthEndTab`) and `/till` (`TillContainer` with multi-currency tills + Exchange Saraf tab + Loyalty).',
      rows: [
        {
          layer: 'Financial Ledger Hub',
          journey: 'J-F01 Chart of Accounts, Journal Entries, Reports & Month-End Lock',
          screen: 'Accounting Hub (`/accounting`)',
          route:
            '`/[lang]/accounting?tab=books|treasury|reports&view=accounts|journal|monthEnd|bank|cheques|assets|financing|trialBalance|balanceSheet|incomeStatement|budgets`',
          componentTree:
            'BranchScopeProvider -> AccountingPage -> PageHub -> AccountsTab / JournalTab / MonthEndTab / TrialBalanceTab / BalanceSheetTab / IncomeStatementTab / BankContainer / AssetsContainer / BudgetsContainer',
          controlId: 'ACC-HUB-POST-UNPOSTED',
          type: 'PageHub + Idempotent Batch Poster + Period Lock',
          visibleWhen:
            '`NAV_MODULE["/accounting"]` unblocked; `bank`/`assets`/`budgets` per `ACCOUNTING_SECTION_SOURCE`',
          enabledWhen: '`ledger.read`, `ledger.post`, `ledger.lock_period`',
          labelKey: 'accountingHub.tabs.books',
          locator: '`[data-guide="accounting-page"]`, `PostUnpostedAction` button',
          handler: 'packages/ui/src/components/ui/accounting/AccountingPage.tsx:48-251',
          clientChain:
            'Normalizes legacy `?tab=journal|incomeStatement` via `accountingAddressOf()`; `PostUnpostedAction` streams batch summary (`checked/posted/withoutCost/skipped`)',
          schemas: '`createAccountSchema`, `createJournalEntrySchema`, `periodLockSchema`',
          api: 'GET/POST /api/accounting/accounts, /api/accounting/journal, POST /api/accounting/journal/:id/reverse, GET /api/accounting/trial-balance, POST /api/invoices/post-unposted, PUT /api/accounting/period-lock',
          guards:
            '`ledger.post`, `ledger.lock_period` (Step-Up TOTP AAL2 protected by default!), `evaluatePeriodLock`',
          service:
            'AccountingService (`ledger.postDocument` / `reverseDocument` / `getProfitReport`), BankService, AssetsService, BudgetsService',
          dbRead:
            'accounts, journal_entries, journal_lines, bank_statements, fixed_assets, budgets, accounting_period_locks',
          dbWrite:
            'accounts, journal_entries, journal_lines, period_locks, audit_logs (immutable! DELETE banned by SQL law)',
          effects:
            'Every journal entry strictly enforces `sum(debit) === sum(credit)` in integer minor units; reports grouped strictly by currency',
          txIdempotency:
            '`PostUnposted` idempotent per invoice (`posted` marker); reversals insert counter-entries rather than deleting lines',
          optimisticVsServer: D.optimisticVsServer,
          errorState:
            'Unbalanced journal `400`; locked period write `409 ACCOUNTING_PERIOD_LOCKED`; uncosted items flagged rather than zeroed',
          emptyLoadingState:
            'Trial balance / profit report explicit unavailable state when cost unknown',
          offlineMode:
            'Accounts, journal, trial balance, profit report & period lock enforcement work offline in SQLite (`local-engine/src/routes/accounting.ts`); bank/assets sync/online as flagged',
          outboxBehavior:
            'Journal & account creations enqueued cleanly; server validates period lock & balance on sync',
          mobileBridge: D.webDesktopMobile,
          desktopIpc: D.electronShared,
          planStepUpGate:
            '`ledger.lock_period` triggers workspace Step-Up TOTP verification (`AAL2`)',
          verificationMethod:
            'Accounting rule guards + multi-currency + reversal tests + 67-industry Trial Balance checks',
          testRef:
            'backend/src/__tests__/trial-balance-sides.test.ts, packages/ui/src/__tests__/accounting-hub.test.ts, v102-67-industry-journey.test.ts',
          statusNotes:
            'PASS (double-entry debit===credit & unknown-is-not-zero verified across all 67 industries)',
        },
        {
          layer: 'POS Cash Counter',
          journey: 'J-F02 Multi-Currency Till & Exchange Saraf Desk',
          screen: 'Till Hub (`/till`)',
          route: '`/[lang]/till?tab=till|exchange&till=<id>`',
          componentTree:
            'TillContainer -> PageHub -> TillDrawer -> TillView / ExchangeSection / TillLoyaltyPanel',
          controlId: 'TILL-SESSION-ACTIONS',
          type: 'PageHub + 4-Cell KPI Strip + Till Session & Cash Drawer',
          visibleWhen:
            '`NAV_MODULE["/till"]` unblocked; `exchange` customizable via `hub:till` wrench',
          enabledWhen: '`payment.record` / `payment.read`',
          labelKey: 'tillHub.tabs.till',
          locator: '`[data-guide="till-page"]`, Open/Suspend/Close till buttons',
          handler: 'packages/ui/src/components/ui/till/containers/till-container.tsx:47-389',
          clientChain:
            'Tracks per-currency cash drawer (`availableCurrencies` over open tills + `bookCurrency`), handles `POS_LABEL_MIGRATION_REQUIRED` / `POS_LABEL_INVALID` explicitly',
          schemas:
            '`openPosSessionSchema`, `cashMovementSchema`, `closePosSessionSchema`, `exchangeTradeSchema`',
          api: 'POST /api/pos/sessions, POST /api/pos/sessions/:id/cash, POST /api/pos/sessions/:id/suspend, POST /api/pos/sessions/:id/close, /api/exchange/*',
          guards: '`till.open_close`, `payment.record`, `requireActiveSubscription`',
          service: 'PosService (`local-ledger`), ExchangeService',
          dbRead: 'pos_sessions, pos_cash_movements, till_labels, fx_trades, loyalty_ledger',
          dbWrite: 'pos_sessions, pos_cash_movements, journal_entries, journal_lines, fx_trades',
          effects:
            'Closing session reconciles counted vs expected cash variance per currency & posts irreversible ledger entry (`reversal-ledger` exempt)',
          txIdempotency: 'One open/close idempotent session state machine per cash drawer',
          optimisticVsServer: D.optimisticVsServer,
          errorState:
            'Surface exact domain codes (`POS_LABEL_MIGRATION_REQUIRED`) via `apiErrorMessage`',
          emptyLoadingState:
            'Till list skeleton (`h-7 w-20`); empty till state prompts opening session',
          offlineMode:
            'Till open, cash movement, opening capital, suspend & close run 100% offline (`local-engine/src/routes/till.ts`)',
          outboxBehavior: 'Till events queued to outbox (`pos_cash_movement`, `pos_session close`)',
          mobileBridge: 'WebView POS till flow + Bluetooth thermal cash drawer receipt',
          desktopIpc: D.electronShared,
          planStepUpGate: 'Subscription & capability enforced',
          verificationMethod: 'Multi-currency POS till & till data path guards',
          testRef:
            'packages/ui/src/__tests__/till-data-paths.test.ts, pos-till-multi-currency.guard.test.ts',
          statusNotes:
            'PASS (fixed URLs, multi-currency segregation & irreversible close verified)',
        },
      ],
    },
    {
      file: 'team-payroll.md',
      title: 'Team, Branches Hierarchy, Sellers, Attendance Links, Timesheets & Payroll',
      summary:
        'Documents `/team-and-payroll` (`TeamAndPayrollContainer` with `team` & `pay` tabs), custom role profiles, `/team-and-payroll/:id` (`PayrollOutcome`), `ExpenseClaimsSection`, and public self-attendance `/my-attendance/:token`.',
      rows: [
        {
          layer: 'Workforce Hub',
          journey: 'J-P01 Team, Branches, Org Chart, Sellers & Attendance',
          screen: 'Team & Payroll Hub (`/team-and-payroll`)',
          route:
            '`/[lang]/team-and-payroll?tab=team|pay&view=employees|branches|orgChart|sellers|attendance|timesheets|expenses`',
          componentTree:
            'TeamAndPayrollContainer -> HubTabs -> SegmentedControl -> OfflineGate -> TeamAndPayrollView / BranchTreeView / AttendanceSheet / ExpenseClaimsSection / TimesheetsContainer / OrgChartSection / SellersSection',
          controlId: 'TEAM-HUB-MAIN',
          type: 'Hub + Section Forms (`Employee`, `BranchForm`) + `OfflineGate`',
          visibleWhen:
            '`NAV_MODULE["/team-and-payroll"]` unblocked; `timesheets` gated by `/timesheets` module lock',
          enabledWhen:
            '`employee.write`, `branch.manage`, `payroll.write`; wrapped in `<OfflineGate feature={SECTION_FEATURE[...]} />`',
          labelKey: 'teamHub.tabs.team',
          locator: '`Add Employee`, `Add Branch`, `teamHub` tabs',
          handler:
            'packages/ui/src/components/ui/team-and-payroll/containers/team-and-payroll-container.tsx:99-300',
          clientChain:
            'Calls mutation hooks during render (`FIXED` from historic invalid hook crash); filters `permissionProfiles` strictly to `isCustom === true`; navigates to `/team-and-payroll/${id}`',
          schemas:
            '`createEmployeeSchema`, `createBranchSchema`, `createPayrollSchema`, `expenseClaimSchema`',
          api: 'GET/POST /api/employees, GET/POST /api/branches, GET /api/branches/tree, POST /api/members/direct, GET/POST /api/attendance, /api/timesheets, /api/expense-claims',
          guards:
            '`member.manage` (step-up eligible!), `employee.read/write`, `payroll.read/write`, custom role `can()` bounds',
          service: 'HumanResourcesService, BranchService, PayrollService',
          dbRead:
            'employees, branches, workspace_members, permission_roles, attendance, timesheets, expense_claims',
          dbWrite:
            'employees, branches, workspace_members, payrolls, attendance, expense_claims, journal_lines',
          effects:
            'Payroll posting writes salary expense & cash/payable GL lines; rejects unknown fields/roles cleanly via `useServerFieldErrors`',
          txIdempotency:
            'Direct member invite idempotency + period payroll lock against double pay',
          optimisticVsServer: D.optimisticVsServer,
          errorState:
            '`employeeFieldsMessage` avoids duplicate error banner when inline field error rendered',
          emptyLoadingState: 'Separate reads for branch dropdown vs tree head-counts',
          offlineMode:
            'Employees/payroll reads local; member creation & cloud workflows gated cleanly by `OfflineGate`',
          outboxBehavior: 'Versioned sync for non-financial employee updates',
          mobileBridge: D.webDesktopMobile,
          desktopIpc: D.electronShared,
          planStepUpGate:
            'Seat limits (`limits.users`) enforced in Billing service; `member.manage` step-up eligible',
          verificationMethod: 'HR routes, employee-branch migration, & attendance self HTTP suites',
          testRef: 'backend/src/__tests__/attendance-self-http.test.ts, workspace-step-up.test.ts',
          statusNotes:
            'PASS (hooks fixed, `/human-resources/:id` -> `/team-and-payroll/:id` redirect parity verified)',
        },
        {
          layer: 'Employee Self-Service',
          journey: 'J-P02 Workplace-Timezone Attendance Token Check-In',
          screen: 'Public Attendance (`/my-attendance/:token`)',
          route: '`/[lang]/my-attendance/:token`, `#/my-attendance/:token`',
          componentTree: 'AttendanceSelfContainer -> Employee Check-In / Out Form',
          controlId: 'HR-SELF-ATTEND',
          type: 'Public Cryptographic Link Action',
          visibleWhen: 'Valid active token',
          enabledWhen: 'Unrevoked token & device fingerprint bound',
          labelKey: 'teamHub.tabs.pay',
          locator: 'Check-in / Check-out action buttons',
          handler:
            'packages/ui/src/components/ui/team-and-payroll/containers/attendance-self-container.tsx',
          clientChain:
            'Submits check-in/out using server workplace timezone (never trusting device clock!)',
          schemas: 'Self attendance token schema',
          api: 'GET/POST /api/public/attendance/:token',
          guards:
            'Rate limit + device lock + workspace timezone lookup (`workspace-time-zone-context`)',
          service: 'AttendanceLinkService',
          dbRead: 'attendance_links, workspaces (timezone)',
          dbWrite: 'attendance_records',
          effects: 'Records verified timestamp in workspace timezone; feeds payroll hours',
          txIdempotency: 'First-come device lock prevents duplicate proxy check-ins',
          optimisticVsServer: 'Server clock exclusively',
          errorState: 'Expired/revoked token returns 404 uniform error',
          emptyLoadingState: 'Status indicator while submitting',
          offlineMode: 'Online token endpoint (`public`)',
          outboxBehavior: 'N/A',
          mobileBridge: 'Web & App-Shell public route `/my-attendance/:token`',
          desktopIpc: 'Supported route in AppShell',
          planStepUpGate: '64-hex token',
          verificationMethod: 'HTTP + UI attendance tests',
          testRef:
            'backend/src/__tests__/attendance-self-http.test.ts, packages/ui/src/__tests__/attendance-self.test.ts',
          statusNotes: 'PASS (timezone authority & token revocation verified)',
        },
      ],
    },
    {
      file: 'offline-sync.md',
      title: 'Offline-First SQLite Engine, Outbox Sync, Conflict Resolution & Cloud Migration',
      summary:
        'Documents `/data-and-sync`, `local-engine` (60 SQLite routes), `@hisabche/app-bridge` (`buildUpserts` + `dirty = 0` protection), Electron `database.ts` (`setCachedWorkspace` + `upsertMany` `dirty = 0` protection), and `@hisabche/app-shell` `SyncEngine` (HSB/JSON push/pull/rehydrate).',
      rows: [
        {
          layer: 'Data Hub UI',
          journey: 'J-O01 Sync Center, Conflicts, Backups & Migration Import',
          screen: 'Data & Sync Hub (`/data-and-sync`)',
          route: '`/[lang]/data-and-sync?view=status|conflicts|migration`',
          componentTree:
            'DataHubContainer -> PageHub -> DataAndSyncContainer / SyncCenterContainer / ConflictsContainer / SnapshotsSection / DataMigrationContainer',
          controlId: 'DATA-SYNC-HUB',
          type: 'Always-Unlocked Sync & Recovery Hub',
          visibleWhen: 'Never hidden in `NAV_MODULE` so users can always recover sync/conflicts',
          enabledWhen:
            '`SnapshotsSection` offered to `owner|admin|manager`; import requires `data.import`',
          labelKey: 'dataHub.tabs.overview',
          locator: 'Sync now button, Conflict resolve actions, Backup export',
          handler:
            'packages/ui/src/components/ui/data-and-sync/containers/data-hub-container.tsx:49-116',
          clientChain:
            'Triggers manual `runSync()`, renders `sync-conflicts` diff, downloads backup JSON/MD (`restorable: false`), runs dry-run restore preview, or imports CSV through `InvoiceService/ProductService/CustomerService.create`',
          schemas: '`syncPushSchema`, `conflictResolveSchema`, `migrationImportSchema`',
          api: 'POST /api/sync/push, GET /api/sync/pull, GET /api/sync/snapshot, GET /api/conflicts, POST /api/conflicts/:id/resolve, GET /api/workspaces/backup, POST /api/workspaces/:id/export-restore-preview',
          guards:
            '`authenticate`, `requireWorkspaceContext`, per-entity `SYNC_WRITE_CAPABILITY` (`sync.service.ts`), `SyncDeleteRefused` (`N-30`: deletes never via push!)',
          service: 'SyncService, CloudMigrationService, BackupService',
          dbRead: 'sync_mutations, sync_conflicts, all delta entities',
          dbWrite:
            'sync_mutations, sync_conflicts, target entity tables (via single-core services only)',
          effects:
            'CSV/cloud migration routes ALL money/stock imports through `InvoiceService.create` / `ProductService.create` / `CustomerService.create` — never raw balance guesses; missing currency/warehouse refused',
          txIdempotency:
            'Every outbox item carries deterministic `clientId` -> `client_request_id` idempotency; `expectedVersion` triggers `409` conflict record rather than LWW overwrite',
          optimisticVsServer:
            'Local SQLite immediate (`dirty=1`, `OFF-...`); server assigns authoritative numbers/versions & emits HSB/JSON pull changelog',
          errorState:
            '4xx rejects item (`REJECTED: ...`) awaiting manual resolution; transient failures retry up to `MAX_ATTEMPTS = 5` & reset on reconnect',
          emptyLoadingState:
            'Clear queue & conflict counters; truncated 10,000-row sync overview explicitly flagged (`truncated: true`)',
          offlineMode: 'Core recovery screen accessible offline',
          outboxBehavior:
            'Strict FIFO causal `createPushGate` ordering (parent `create` before child)',
          mobileBridge: 'WebView <-> Expo SQLite RPC bridge (`webview-rpc.ts`)',
          desktopIpc:
            'Electron IPC handlers (`db.query`, `db.upsertMany`, `db.removeMany`, `db.enqueue`, `db.claim`, `db.setWorkspace`)',
          planStepUpGate:
            'Cloud sync runs in `online` edition; `offline` edition uses `cloud-migration` upgrade path',
          verificationMethod:
            'App-shell chaos scenarios + HSB binary pull + Android bridge + LocalEngine tests',
          testRef:
            'packages/app-shell/src/features/sync/__tests__/sync-scenarios.test.ts, sync-pull.test.ts, sync-outcome.test.ts',
          statusNotes:
            'PASS (cursor advances ONLY after page SQLite commit; failures leave cursor intact)',
        },
        {
          layer: 'SQLite Residency Guard',
          journey: 'J-O02 Repeated Login, Workspace Switch & Dirty Row Protection',
          screen: 'Desktop Main DB & Mobile App-Bridge SQLite',
          route: 'Background IPC / `setWorkspace` & `upsertMany`',
          componentTree:
            'apps/desktop/electron/main/db/database.ts & packages/app-bridge/src/local-sql.ts',
          controlId: 'SQLITE-DIRTY-GUARD',
          type: 'Persistence Storage & Conflict Invariant',
          visibleWhen: 'Background sync / workspace switch / re-login',
          enabledWhen: 'Always active on all 7 mutable entity tables carrying `dirty` column',
          labelKey: 'N/A (internal persistence guard — unsynced state shown via `sync.*`)',
          faOverride: 'N/A (محافظت داخلی SQLite از سطرهای تغییریافته آفلاین)',
          afOverride: 'N/A (محافظت داخلی SQLite از ردیف‌های تغییریافته آفلاین)',
          enOverride: 'N/A (Internal SQLite guard preserving dirty=1 offline rows)',
          locator: '`database.ts:826-851,1049-1085`, `local-sql.ts:175-200`',
          handler:
            'apps/desktop/electron/main/db/database.ts:840-845; packages/app-bridge/src/local-sql.ts:190-198',
          clientChain:
            'V102 hardening added `WHERE <table>.dirty = 0` to `ON CONFLICT(id) DO UPDATE SET ...` on all tables declaring `dirty` (`product`, `customer`, `invoice`, `invoice_item`, `transaction`, `inventory_movement`, `employee`), matching `removeMany` `AND dirty = 0`',
          schemas: '`localTableSchema`, `WRITABLE_COLUMNS`',
          api: 'Local IPC (`db:upsert-many`, `db:set-workspace`, `db:remove-many`)',
          guards:
            '`authenticateAndAuthorize("record.update"|"record.delete")` on Electron IPC (`register.ts:149-192`)',
          service:
            'Electron `database.ts` + AppBridge `buildUpserts()` + SyncEngine `useWorkspaceCache()`',
          dbRead: 'meta (`workspace_id`, `synced:*`), sync_cursor, sync_queue, entity tables',
          dbWrite:
            'Cached entity rows (`dirty = 0` only during pull upsert!), `sync_cursor`, `meta`',
          effects:
            'Repeated same-workspace login preserves cache/queue; switching workspaces purges prior tenant rows cleanly while REFUSING purge (`blockedByPendingMutations`) if `sync_queue` has pending rows; pulls NEVER overwrite `dirty = 1` offline accounting edits',
          txIdempotency: 'Atomic `db.transaction` on workspace purge & batch upsert',
          optimisticVsServer: 'Local unsent `dirty = 1` rows win locally until pushed & reconciled',
          errorState:
            '`blockedByPendingMutations > 0` aborts switch and keeps cache + queue intact',
          emptyLoadingState: 'Fresh install has `current === null`, allowing first workspace claim',
          offlineMode: 'Always active offline',
          outboxBehavior:
            'Queued rows wait for creator `userId` sign-in (`sync_queue.workspace_id` scoped)',
          mobileBridge: 'Same `buildUpserts()` SQL builder protects Android expo-sqlite',
          desktopIpc:
            'Electron `upsertMany` protects `dirty = 1` rows on `node:sqlite` / `better-sqlite3`',
          planStepUpGate: 'IPC capability verified per channel',
          verificationMethod:
            'Desktop Jest (`node:sqlite` real DB) + App-Bridge Vitest + LocalEngine 67-industry suite',
          testRef:
            'apps/desktop/electron/main/db/__tests__/workspace-cache.test.ts, packages/app-bridge/src/__tests__/contract.test.ts',
          statusNotes:
            'PASS (V102 fixed blind pull overwrite on `dirty=1` rows — 10/10 Desktop DB tests + 65/65 app-bridge tests passing)',
        },
      ],
    },
    {
      file: 'billing-settings.md',
      title: 'Billing, 7-Day Pro Trial, Wallet, Referrals, Offline Licenses & Settings',
      summary:
        'Documents `/billing` (`BillingHubContainer`: Plan/Trial/Upgrade/Wallet/Referrals/TCO/Offline License, online-only gate) and `/settings` (`SettingsHubContainer`: General/Brand Assets/Units/Timezone/2FA Step-Up + Integrations Developers/Marketplace gated panels).',
      rows: [
        {
          layer: 'Billing & Subscription',
          journey: 'J-B01 Trial, Expiry Lock (`402`), Upgrades & Wallet',
          screen: 'Billing Hub (`/billing`)',
          route: '`/[lang]/billing?tab=plan|money&view=wallet|referrals`',
          componentTree:
            'BillingHubContainer -> CloudRequiredNotice / PageHub -> BillingContainer / WalletContainer / ReferralsContainer',
          controlId: 'BILL-UPGRADE-WALLET',
          type: 'PageHub (`plan`, `money`) + Plan Upgrade / Wallet Payment Forms',
          visibleWhen:
            '`billing` nav item (`CloudRequiredNotice` rendered fullscreen when offline)',
          enabledWhen: 'Online & `!isPending`',
          labelKey: 'billingHub.tabs.plan',
          locator: '`[data-guide="billing-page"]`',
          handler:
            'packages/ui/src/components/ui/billing/containers/billing-hub-container.tsx:40-100; backend/src/services/billing.service.ts:688-792',
          clientChain:
            'Reports trial days from server `totalDays` (`TRIAL_DAYS = 7` + `GRACE_PERIOD_DAYS = 7`, never hardcoded in UI progress bar); upgrades stay `pending` until Admin approval; wallet pays upgrade atomically',
          schemas: '`createSubscriptionOrderSchema`, `upgradeRequestSchema`, `tcoEstimateSchema`',
          api: 'GET /api/billing/subscription, GET /api/billing/usage, GET /api/billing/trial-status, POST /api/billing/upgrade, POST /api/wallet/pay-upgrade, GET /api/referrals/overview, POST /api/billing/offline-license, POST /api/billing/tco-estimate',
          guards:
            '`authenticate`, `requireWorkspaceContext` on usage/license (`workspace.manage`); `subscription.middleware.ts` enforces `402 SUBSCRIPTION_EXPIRED` on writes when trial/period+grace lapsed',
          service: 'BillingService, SubscriptionUpgradeService, OfflineLicenseService',
          dbRead:
            'subscriptions, subscription_upgrade_requests, wallet_accounts, workspace_plan_overrides',
          dbWrite:
            'subscriptions, subscription_upgrade_requests, offline_licenses, wallet_transactions, audit_logs',
          effects:
            'Expired subscription locks workspace mutations with `402` while leaving `/api/auth/`, `/api/billing/`, `/api/wallet/`, and read-only views accessible; TCO calculated in integer minor units',
          txIdempotency:
            'Upgrades require admin verification (`verify-payment` + `approve`); offline licenses Ed25519 signed & revocable (`NOT_IMPLEMENTED` note: configurable dynamic trial duration UI is not implemented, `TRIAL_DAYS=7` constant used)',
          optimisticVsServer:
            'Strict server state (`SubscriptionLockNotice` clears immediately once renewed)',
          errorState:
            '`LICENSE_SIGNING_NOT_CONFIGURED` (503) / `PLAN_LIMITS_NOT_CONFIGURED` (503) never spoofed',
          emptyLoadingState: 'Pending upgrade banner & usage meter ratios (`/ ∞` fixed)',
          offlineMode: 'Strictly `online_required` (`CloudRequiredNotice`)',
          outboxBehavior: 'N/A',
          mobileBridge: 'Displays `CloudRequiredNotice` in offline edition',
          desktopIpc: 'Offline license file verified offline by Electron shell',
          planStepUpGate: 'Enforces `PLAN_LIMIT` quotas (`invoices`, `users`, `aiMonthly`) cleanly',
          verificationMethod: 'Backend subscription expiry & workspace scoping HTTP suites',
          testRef:
            'backend/src/__tests__/subscription-expiry-lock.test.ts, billing-workspace-scoping.test.ts, subscription-workspace-tenancy.test.ts',
          statusNotes:
            'PASS (23/23 expiry-lock HTTP tests passing; trial duration configurability recorded NOT_IMPLEMENTED)',
        },
        {
          layer: 'Workspace Settings',
          journey: 'J-ST01 General Config, Brand Assets, Custom Units & Integrations',
          screen: 'Settings Hub (`/settings`)',
          route: '`/[lang]/settings?tab=general|integrations&view=developers|marketplace`',
          componentTree:
            'SettingsHubContainer -> PageHub -> SettingsPage / DevelopersContainer / MarketplaceContainer',
          controlId: 'SETTINGS-GENERAL-HUB',
          type: 'PageHub + Profile/Currency/Timezone/Brand Forms + Desktop Host Slot',
          visibleWhen:
            '`MENU_ALWAYS` includes `/settings`; `developers/storefront` & `developers/oauth` hidden via `DISABLED_PANELS`',
          enabledWhen: '`workspace.manage` for workspace mutations; online-gated per setting',
          labelKey: 'settingsHub.tabs.general',
          locator: '`SettingsHub` tabs, `DevelopersContainer`, Desktop local DB slot',
          handler: 'packages/ui/src/components/ui/settings/settings-hub-container.tsx:39-100',
          clientChain:
            'Desktop/Mobile AppShell injects custom local-DB & updater `general` panel into the SAME `SettingsHubContainer`; Web uses `SettingsPage`',
          schemas: 'Update profile, currency, timezone, brand assets, developer API key scopes',
          api: 'PUT /api/workspaces/:id, POST/DELETE /api/workspaces/:id/brand-assets, GET/POST /api/developer/keys, GET /api/updates',
          guards:
            '`workspace.manage`, AppSec path traversal check on storage, API key scope narrowing on `requireWorkspaceContext`',
          service: 'WorkspaceService, BrandAssetService, DeveloperService',
          dbRead: 'workspaces, custom_units, developer_api_keys',
          dbWrite: 'workspaces, custom_units, developer_api_keys, workspace_2fa_policies',
          effects:
            'Brand image upload/delete updates logo/stamp/signature on PDFs/invoices; language toggle updates `NEXT_LOCALE` + RTL/LTR dir immediately',
          txIdempotency:
            'Delete confirm dialogs + CSRF/CORS header checks (`hisabche-publishable-key`)',
          optimisticVsServer: D.optimisticVsServer,
          errorState:
            '`disabled-pages-door` keeps `DISABLED_PAGES` & `DISABLED_PANELS` locked server & client side',
          emptyLoadingState: 'Skeleton sections while fetching',
          offlineMode:
            'Language, theme, metal display unit & Desktop SQLite DB backup/diagnostics run locally offline',
          outboxBehavior: 'Settings sync via workspace profile',
          mobileBridge: 'WebView + native biometric/PIN lock preferences (`device-pin-lock`)',
          desktopIpc:
            'Injects local SQLite encryption status, SQLCipher mode & auto-updater status',
          planStepUpGate: 'Workspace 2FA policy & API key creation protected',
          verificationMethod:
            'Design token, disabled-pages, API key scoping, & settings key checks',
          testRef:
            'packages/ui/src/__tests__/design-token-existence.test.ts, disabled-pages-door.test.ts, apps/desktop tests',
          statusNotes: 'PASS (CORS headers, panel gates & Desktop settings parity verified)',
        },
      ],
    },
    {
      file: 'admin-governance.md',
      title:
        'Approvals, Workspace Governance, Audit Trail, AI Assistant & Platform Admin (`apps/admin`)',
      summary:
        'Documents `/approvals`, `/governance`, `/activities`, `/audit`, `/assistant`, and the 27-page Platform Admin console under `apps/admin/app/[lang]/(admin)/` (`platformAdminGuard`, `requireAdminPermission`, Step-Up TOTP).',
      rows: [
        {
          layer: 'Workspace Governance',
          journey: 'J-G01 Workflow Approvals, Permissions Matrix & Immutable Audit Log',
          screen:
            'Approvals (`/approvals`), Governance (`/governance`), Activities (`/activities`), Audit (`/audit`), Assistant (`/assistant`)',
          route:
            '`/[lang]/approvals`, `/[lang]/governance`, `/[lang]/activities`, `/[lang]/audit`, `/[lang]/assistant`',
          componentTree:
            'ApprovalsHubContainer / GovernanceHubContainer / AuditContainer / AiAssistantContainer',
          controlId: 'GOV-APPROVALS-AUDIT',
          type: 'Workflow Inbox + Role×Capability Matrix + Append-Only Audit + AI Workspace Chat',
          visibleWhen:
            '`NAV_MODULE` unblocked; `/audit` requires `report.operational.read`; chain verdict card hidden silently only on `401|403`',
          enabledWhen: '`workflow.manage`, `member.manage`, `ledger.read`, AI configured',
          labelKey: 'governance.tab_approvals',
          locator: '`GovernanceHubContainer` tabs, `AuditIntegrityCard`, `AiAssistantPanel`',
          handler:
            'governance-hub-container.tsx:33-94; approvals-hub-container.tsx:36-94; audit-container.tsx:49-100; ai-assistant-container.tsx:57-100',
          clientChain:
            'Governance separates workspace approvals & custom RBAC permissions; `AuditContainer` calls workspace-scoped `GET /api/audit/workspace` (`G4` fix, never platform-wide `/audit/logs`!) + verifies SHA-256 hash chain; AI page shows clear unconfigured instructions instead of blank screen',
          schemas: '`workflowTemplateSchema`, `permissionMatrixSchema`, `aiChatSchema`',
          api: 'GET/POST /api/v1/workflows/*, GET/PUT /api/governance/permissions, GET /api/audit/workspace, GET /api/audit/verify, POST /api/ai/chat',
          guards:
            '`authenticate`, `requireWorkspaceContext`, `requireCapability`, `ai-status-never-reads-key`, append-only audit SQL triggers (`DELETE` forbidden)',
          service: 'WorkflowService, PermissionService, AuditService, AiChatService',
          dbRead: 'workflows, workflow_instances, role_capabilities, audit_logs, ai_usage',
          dbWrite:
            'workflows, workflow_instances, role_capabilities, member_module_blocks, audit_logs',
          effects:
            'SOD enforcement & cryptographic hash-chained audit trail; AI chat obeys `aiMonthly` workspace quota & never leaks API keys',
          txIdempotency:
            'Workflow approve/reject state transition lock (`approved|rejected|cancelled` final)',
          optimisticVsServer: D.optimisticVsServer,
          errorState:
            '503/500 on audit verify displayed cleanly (only 401/403 hides verify card); AI offline renders `CloudRequiredNotice`',
          emptyLoadingState: 'Empty queue links directly to `workflows` tab (`onDefineWorkflow`)',
          offlineMode: 'Workflows/Permissions/AI gated online-required in offline edition',
          outboxBehavior: 'Local work queue reads open conflicts',
          mobileBridge: D.webDesktopMobile,
          desktopIpc: D.electronShared,
          planStepUpGate:
            'Role permission edits & Step-Up policy changes guarded by `member.manage` + AAL2',
          verificationMethod: 'Backend RBAC, audit hash chain, AI secret isolation & UI hub tests',
          testRef:
            'backend/src/__tests__/authorization-scope-applied.test.ts, audit-workspace-columns.test.ts, ai-status-never-reads-key.test.ts',
          statusNotes: 'PASS (G4 workspace audit leak closure & AI secret-free status verified)',
        },
        {
          layer: 'Platform Admin',
          journey:
            'J-AD01 Platform Operations, Billing Approvals, Security, Offline Fleet & CMS (`apps/admin`)',
          screen: 'Admin Control Plane (`apps/admin`: 27 Routes)',
          route:
            '`apps/admin`: `/dashboard`, `/workspaces`, `/customers`, `/users`, `/subscriptions`, `/revenue`, `/wallet`, `/billing`, `/security`, `/audit-logs`, `/offline`, `/operations`, `/servers`, `/ai`, `/market`, `/oauth-apps`, `/product`, `/content`, `/blog/*`, `/cms/*`, `/wall`',
          componentTree:
            'apps/admin/app/[lang]/(admin)/dashboard/dashboard-client.tsx -> Admin Shell + Resource Panels',
          controlId: 'ADMIN-CONTROL-PLANE',
          type: 'Platform Operator Console (Admin-Only)',
          visibleWhen:
            'Valid platform admin session + allowlisted admin permissions (`requireAdminPermission`)',
          enabledWhen:
            'Permitted by admin RBAC (`billing.upgrade_requests.decide`, `billing.plans.write`, etc.)',
          labelKey: 'app.name',
          locator: '`apps/admin` HubTabs, Admin approve/reject & plan limit controls',
          handler:
            'apps/admin/app/[lang]/(admin)/dashboard/dashboard-client.tsx:1-100; backend/src/routes/admin*.routes.ts',
          clientChain:
            'Admin React Query hooks call `/api/admin/*` endpoints with cookie/bearer session & Step-Up verification',
          schemas:
            '`decisionSchema`, `planLimitsSchema`, `gatewayConfigSchema`, `adminOfflineLicenseSchema`',
          api: 'GET /api/admin/metrics, GET/POST /api/admin/upgrade-requests/:id/approve|reject, PUT /api/admin/plan-limits/:plan, GET/PUT /api/admin/gateways, /api/admin/monitor/*, /api/admin/offline/*, /api/admin/security/*, /api/admin/ai/*',
          guards:
            '`authenticate`, `platformAdminGuard`, `requireAdminPermission(...)`, `requireRowWorkspaceId` & `parseTargetWorkspaceInput` (appsec V100 fix)',
          service:
            'AdminControlPlaneService, AdminBillingService, AdminSecurityService, AdminInsightsService, AdminMonitorService',
          dbRead:
            'workspaces, users, subscriptions, subscription_upgrade_requests, admin_audit_logs, payment_gateways, monitor_alerts',
          dbWrite:
            'subscriptions, workspace_plan_overrides, offline_licenses, payment_gateways, cms_pages, blog_posts, admin_audit_logs',
          effects:
            'Approving upgrade activates workspace subscription & invalidates all `subscription-access:` caches; purging workspace atomically removes tenant data under admin audit',
          txIdempotency:
            'Admin upgrade decision single-transition state machine (`pending -> approved|rejected`)',
          optimisticVsServer:
            'Zero mock fallbacks (`ErrorState` + retry shown when admin session or API fails)',
          errorState:
            '`NO_SESSION` routes to `/${locale}/login`; `PLAN_LIMITS_NOT_CONFIGURED` answers `503`',
          emptyLoadingState: 'Skeleton cards & explicit `EmptyState` across queues',
          offlineMode:
            'Admin portal is strictly cloud web (`apps/admin`), issues Ed25519 offline licenses for desktop fleet',
          outboxBehavior: 'N/A (platform operator plane)',
          mobileBridge: 'N/A',
          desktopIpc: 'Generates signed offline licenses consumed by Electron offline edition',
          planStepUpGate:
            '`platformAdminGuard` + granular admin permissions + Step-Up / IP allowlist support',
          verificationMethod:
            'Admin Vitest suite (10/10 files, 97/97 tests) + Backend admin HTTP security tests',
          testRef:
            'apps/admin/src/__tests__/admin-redesign.guard.test.ts, gateway-config.test.ts, workspace-purge-wiring.test.ts, monitor-wiring.test.ts',
          statusNotes:
            'PASS (unit/wiring 10/10 files, 97/97 tests passing; V100 `AdminControlPlaneService` tenancy fix verified)',
        },
      ],
    },
  ]
}
