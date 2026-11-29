# HISABCHE V108 — Entry, Authentication & Workspace Screen Specifications (`R3`)

**Run ID:** `v108-r3-2026-11-29`  
**Scope:** `W001`–`W025` (`V108 §11`)

---

## SCREEN-ENTRY-01 — Public Landing & Pricing Entry

```text
SCREEN ID: SCREEN-ENTRY-01
Route: /[lang] (fa, af, en)
Platform: Web (Next.js App Router)
Locale: fa-IR, fa-AF, en
Source files:
  - apps/web/app/[lang]/page.tsx
  - packages/ui/src/components/ui/landing/landing-page.tsx
  - packages/ui/src/components/ui/landing/landing-shell.tsx
  - packages/ui/src/components/ui/landing/pricing-scene.tsx
  - packages/ui/src/components/ui/landing/faq-scene.tsx
  - packages/ui/src/components/ui/landing/security-scene.tsx
Purpose: Public entry, value proposition, live plan pricing, FAQ, and signup/login entry CTA.
Entry conditions: Public (any visitor). Locale enforced via apps/web/proxy.ts (localePrefix: 'always').
Exit conditions: Navigates to /[lang]/signup, /[lang]/login, /[lang]/docs, /[lang]/contact, or /[lang]/legal/*.
Authentication: None
Workspace guard: None
Onboarding guard: None
Subscription guard: None
Capability guard: None
Permission guard: None

FIELDS: None (read-only informational + CTA navigation; plan tabs month/year & online/offline in PricingScene).

INTERACTIONS:
- Control: Primary Signup CTA / Header Login CTA / Pricing CTA / FAQ <details> accordions / Mobile Sheet Nav
- Accessible role/name: Native <a>, <button>, <details>/<summary>, Radix Sheet dialog
- Visible when: Always on /[lang]
- Enabled when: Always
- Handler: Next <Link> / PricingScene tab state + usePlans() query
- Client behavior: Static Server Components for hero/modules/chapters/security/compare/FAQ/footer; PricingScene hydrates client-side and queries GET /api/billing/plans.
- API behavior: GET /api/billing/plans (public exact path)
- Database effect: Read-only
- Business effect: Presents plan tiers & entry funnel
- Offline behavior: Not offline-cached on Web
- Error behavior: PricingScene renders no invented fallback numbers when price === undefined
- Success feedback: Renders live plan price from server

STATES:
- Empty: N/A (static sections always render; unloaded prices omit numbers)
- Loading: PricingScene omits numeric price until usePlans resolves
- Error: Fails gracefully without fabricated numbers
- Offline: Standard browser network state
- Permission denied: N/A
- Success: All sections rendered with JSON-LD FAQPage & SoftwareApplication

ACCESSIBILITY:
- Focus order: Header -> Hero CTA -> Chapters -> Pricing Tabs -> FAQ <details> -> Footer
- Keyboard behavior: Native <details> & Radix Tabs keyboard accessible
- Screen-reader announcement: dir="rtl|ltr", semantic landmarks
- Validation announcement: N/A

RESPONSIVE:
- 360x800, 390x844, 768x1024, 1366x768, 1920x1080 (covered by V102 Playwright 76/76 & mobile-first audit)

LOCALIZATION:
- RTL: fa, af | LTR: en | Digits: formatNumber per locale
- Open defects logged: W002 (faq.dev1A), W003 (faq.pay2A), W005 (faq.offline2A), W007 (iOS schema), W008 (client-only pricing), W009/W010 (pricing-scene limits vs plan-limit-defaults), W011 (Toman vs USD/AFN).

BACKEND:
- HTTP method: GET
- Endpoint: /api/billing/plans
- Zod request/response: Public plan catalog
- Guards: Public exact route
- Service: backend/src/services/billing.service.ts
- Tables: plan_limit_settings (optional overrides)
- Transaction/Idempotency/Audit/Rate limit: Read-only

PERSISTENCE: N/A (Web public)
TESTS:
- Unit/Component: packages/ui/src/__tests__/landing-claims.test.ts, landing-i18n-keys.test.ts, landing-client-message-keys.test.ts (93/93 PASS)
- Playwright: BROWSER_PUBLIC AVAILABLE (verified in R0); full live run tracked in R1/R8

STATUS: PARTIAL (Open content/pricing mismatches W002, W003, W005, W007-W011)
```

---

## SCREEN-AUTH-01 — Login Screen

```text
SCREEN ID: SCREEN-AUTH-01
Route: /[lang]/login (Web) | #/login (Desktop/Mobile App-Shell)
Platform: Web, Windows Desktop (Electron), Android Mobile (Expo WebView Shell)
Locale: fa-IR, fa-AF, en
Source files:
  - apps/web/app/[lang]/login/page.tsx
  - packages/ui/src/components/ui/auth/containers/auth-container.tsx
  - packages/ui/src/components/ui/auth/AuthShell.tsx
  - packages/app-shell/src/features/auth/login-page.tsx
  - packages/store/src/slices/auth.slice.ts
  - backend/src/routes/auth.routes.ts
Purpose: Authenticate user with email & password (or MFA challenge when enabled), establish cookie/token session, and route to safeRedirect or onboarding.
Entry conditions: Unauthenticated user or 401 session expiry redirect preserving /[lang].
Exit conditions: Authenticated -> safeRedirect (default /[lang]/dashboard), which triggers onboarding/workspace gate if incomplete.
Authentication: Public endpoint
Workspace/Onboarding/Subscription/Capability/Permission guards: None on login

FIELDS:
- email: string, required, email format (loginSchema)
- password: string, required (loginSchema)

INTERACTIONS:
- Control: Submit login, toggle password visibility, flip to signup, forgot-password link, demo login button
- Accessible role/name: form submit button, password toggle button, links
- Visible when: Always on /login
- Enabled when: Not loading (isLoading === false)
- Handler: onLoginSubmit -> useAuthStore().login() | handleSwitch -> /signup | onDemoLogin
- Client behavior: Zod validation via zodResolver(loginSchema), open-redirect guard (!rawRedirect.startsWith('//'))
- API behavior: POST /api/auth/login (with X-Auth-Transport: cookie on Web for HttpOnly hisabche_rt refresh cookie; token body on Desktop/Mobile)
- Database effect: Supabase Auth signInWithPassword + read profiles/workspace_members; failed logins recorded via AdminSecurityService / LOGIN_FAILED_EVENT
- Business effect: Issues accessToken + refreshToken (or HttpOnly cookie) + sanitized user with onboardingCompleted flag
- Offline behavior: Web requires online; Desktop/Mobile use cached offline session & local lock where licensed
- Error behavior: Displays localized error message from server; never swallows 401/429
- Success feedback: Navigates to localized redirectTarget

STATES: Loading (button spinner), Error (serverError banner), Offline (network error / offline fallback on native), Success (redirect)
ACCESSIBILITY: Labelled inputs (#login-email, #login-password), error alerts, keyboard form submit
RESPONSIVE: 360x800..1920x1080 verified in auth-locale-preservation & Web E2E
LOCALIZATION: RTL (fa/af), LTR (en), locale preserved across flip/forgot-password/redirect (V102-002 fix)

BACKEND:
- HTTP method: POST
- Endpoint: /api/auth/login
- Zod request/response: loginSchema / sessionBody
- Guards: Rate limit (auth.routes.ts)
- Service: Supabase Auth + sanitizeUser + AdminSecurityService
- Audit event: LOGIN_FAILED_EVENT on failure

TESTS:
- Unit/API: backend auth-mfa-verify-http.test.ts, auth-and-storage-independence.test.ts PASS; packages/ui auth-locale-preservation.test.tsx (4/4 PASS)
- REAL_PG / BROWSER_AUTH: BLOCKED on Windows host (REAL_PG unavailable)

STATUS: PASS (Web/API unit/contract) / NEEDS_OWNER_DECISION (D6 verification channel, D7 MFA policy)
```

---

## SCREEN-AUTH-02 — Signup Screen

```text
SCREEN ID: SCREEN-AUTH-02
Route: /[lang]/signup (Web)
Platform: Web (Desktop/Mobile share AuthShell or link to signup)
Locale: fa-IR, fa-AF, en
Source files:
  - apps/web/app/[lang]/signup/page.tsx
  - packages/ui/src/components/ui/auth/containers/auth-container.tsx
  - packages/ui/src/components/ui/auth/AuthShell.tsx
  - backend/src/routes/auth.routes.ts
Purpose: Register new user account and initial business name, then route to verification or onboarding.
Entry conditions: Public
Exit conditions: Authenticated -> redirectTarget (triggers /[lang]/onboarding because onboardingCompleted === false and hasNoWorkspace === true).

FIELDS:
- fullName: string, required, min 2 (signup.errors.fullName)
- businessName: string, required, min 2 (signup.errors.businessName)
- phone: string, optional
- email: string, required, valid email (signup.errors.emailRequired / emailInvalid)
- password: string, required, min 8, max 128 (signup.errors.passwordMin)

BACKEND:
- Endpoint: POST /api/auth/signup (rate-limited: auth.routes.ts:494)
- Zod request: signUpSchema
- Guard: Rate limit + email uniqueness via Supabase Auth
- Defect/Gap noted: D6 (Email verification active; FAQ fallback text in faq-scene.tsx:63 erroneously mentioned mobile number OTP). No CAPTCHA/Turnstile widget in AuthContainer (W018).
STATUS: PARTIAL (W018 CAPTCHA/lockout details, D6 owner decision)
```

---

## SCREEN-AUTH-03 — Forgot & Reset Password + MFA

```text
SCREEN ID: SCREEN-AUTH-03
Routes: /[lang]/forgot-password | /[lang]/reset-password | MFA step in Auth / Settings
Source files:
  - apps/web/app/[lang]/forgot-password/ForgotPasswordClient.tsx
  - apps/web/app/[lang]/reset-password/ResetPasswordClient.tsx
  - backend/src/routes/auth.routes.ts (/forgot-password, /reset-password, /mfa/status, /mfa/enroll, /mfa/verify, /mfa/recover, /mfa/policy)
  - backend/src/services/password-reset.service.ts
Guards: mfaRateLimit on MFA endpoints (auth.routes.ts:1003); locale preserved via useLocalePush (V102-004 fix).
Defect/Gap noted: D7 (MFA policy for privileged roles optional vs mandatory).
STATUS: PASS (V102-001 regex /^\d{6}$/ & V102-004 locale fixes verified by unit/HTTP tests) / NEEDS_OWNER_DECISION (D7)
```

---

## SCREEN-AUTH-04 — Invitation Acceptance

```text
SCREEN ID: SCREEN-AUTH-04
Route: /[lang]/accept-invite?token=...
Source files:
  - apps/web/app/[lang]/accept-invite/page.tsx
  - backend/src/routes/workspace.routes.ts (POST /api/workspaces/accept-invite)
Behavior: Extracts ?token=..., checks auth state (redirects to /[lang]/login?redirect=/accept-invite?token=... if unauthenticated), submits accept-invite, handles expired/invalid token errors cleanly, redirects with useLocalePush.
STATUS: PASS (Source + V102-004 locale fix verified; BROWSER_AUTH BLOCKED on Windows)
```

---

## SCREEN-AUTH-05 — Workspace Selection, Zero-Workspace & Onboarding Gate

```text
SCREEN ID: SCREEN-AUTH-05
Routes: Protected routes under apps/web/app/[lang]/(dashboard)/ & packages/app-shell/src/app/app.tsx
Source files:
  - apps/web/app/[lang]/(dashboard)/dashboard-layout.tsx
  - packages/app-shell/src/features/auth/require-auth.tsx
  - backend/src/middleware/auth.middleware.ts
  - backend/src/middleware/workspace.middleware.ts
  - backend/src/middleware/onboarding.middleware.ts
  - backend/src/routes/workspace.routes.ts
Guard Chain Verified:
  1. Client layout: !isAuthenticated -> /[lang]/login; (!isOnboardingComplete || hasNoWorkspace === true) -> /[lang]/onboarding; !workspaceId && hasNoWorkspace !== false -> renders blocking preparingWorkspace state (never mounts dashboard).
  2. Server API: authenticate -> requireWorkspaceContext (sets request.tenancy from workspace_members, rejects invalid/non-member) -> requireOnboardingComplete (428 ONBOARDING_REQUIRED on analytics/dashboard, 503 fail-closed on DB read error) -> requireSubscription/Entitlement -> requireCapability(cap).
Gaps noted (W022, W024, W025):
  - No self-service end-user session list / revoke-all endpoint in auth.routes.ts (only platform admin GET/POST /api/admin/sessions in admin-security.routes.ts).
  - No self-service DELETE /api/auth/account endpoint (account deletion handled via /legal/data-deletion request workflow; workspace export via GET /api/workspaces/:id/export-bundle).
  - Lost-device unsynced recovery policy requires D15 owner decision (W024).
STATUS: PASS (Guard chain & zero-workspace gate) / PARTIAL (W018, W022, W024, W025)
```
