# Hisabche — Comprehensive Environment Variables Guide (Backend & Web)

> Generated from source references in `backend/src/`, `apps/web/`, `packages/api/src/`, `packages/store/src/`, and `packages/ui/src/`.
> No `.env*` files were read. Fill real secrets only in your deployment/hosting secret manager (never commit them).

---

## 1. Minimum Required for Production

### Backend (`backend/`)

- `NODE_ENV=production`
- `PORT` / `HOST`
- `FRONTEND_URL`
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `JWT_SECRET` (or `SUPABASE_JWT_SECRET` / `SUPABASE_JWT_PUBLIC_KEY`)
- `ADMIN_ALLOWED_EMAILS`
- `REDIS_URL` (recommended for rate limiting, cache & fencing)
- `STORAGE_PROVIDER` + `STORAGE_SIGNING_SECRET` + `BRAND_ASSET_SIGNING_SECRET` (plus `S3_*` if `s3`)
- `OFFLINE_LICENSE_PRIVATE_KEY` (if issuing offline desktop licences)

### Web (`apps/web/`)

- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_ENCRYPTION_KEY` (>= 16 chars; **required** in `NODE_ENV=production`)
- `REVALIDATE_SECRET` (if using on-demand ISR revalidation)

---

## 2. Backend Environment Variables (`backend/src/`)

### 2.1 Core Server & Runtime

| Variable            | Required    | Purpose                                         |
| ------------------- | ----------- | ----------------------------------------------- |
| `NODE_ENV`          | Yes         | `development` \| `test` \| `production`         |
| `PORT`              | Yes         | HTTP server port (default `10000` in dev)       |
| `HOST`              | Recommended | Bind host (e.g. `0.0.0.0` in containers)        |
| `FRONTEND_URL`      | Yes         | Canonical web app origin for CORS & redirects   |
| `TZ`                | Optional    | Process timezone (e.g. `UTC`)                   |
| `GIT_COMMIT_SHA`    | Optional    | Build/release commit SHA exposed in diagnostics |
| `RENDER`            | Platform    | Set by Render hosting environment               |
| `RENDER_API_KEY`    | Optional    | Render API token for ops/automation hooks       |
| `RENDER_SERVICE_ID` | Optional    | Render service identifier                       |
| `RENDER_GIT_COMMIT` | Platform    | Render commit SHA fallback                      |

### 2.2 Database & Supabase

| Variable                    | Required | Purpose                                                     |
| --------------------------- | -------- | ----------------------------------------------------------- |
| `SUPABASE_URL`              | Yes      | Primary Supabase project URL                                |
| `SUPABASE_ANON_KEY`         | Yes      | Supabase anon/public key                                    |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes      | Supabase service-role key (server-only)                     |
| `SUPABASE_SERVICE_KEY`      | Fallback | Legacy alias for `SUPABASE_SERVICE_ROLE_KEY`                |
| `SUPABASE_REPLICA_URL`      | Optional | Read-replica URL for read scaling & lag checks              |
| `HISABCHE_PG_URL`           | Optional | Direct Postgres connection string (when used by DB tooling) |

### 2.3 Authentication, JWT & Admin Security

| Variable                       | Required    | Purpose                                                  |
| ------------------------------ | ----------- | -------------------------------------------------------- |
| `JWT_SECRET`                   | Yes         | Symmetric JWT secret for token verification/signing      |
| `SUPABASE_JWT_SECRET`          | Recommended | Supabase JWT secret for verifying Supabase-issued tokens |
| `SUPABASE_JWT_PUBLIC_KEY`      | Optional    | Asymmetric JWT public key (JWKS/PEM)                     |
| `JWT_EXPECTED_ISSUER`          | Recommended | Expected `iss` claim in JWTs                             |
| `JWT_EXPECTED_AUDIENCE`        | Recommended | Expected `aud` claim in JWTs                             |
| `ADMIN_ALLOWED_EMAILS`         | Yes         | Comma-separated allowlist of platform admin emails       |
| `ADMIN_ABSOLUTE_TIMEOUT_HOURS` | Optional    | Max platform admin session lifetime (hours)              |
| `ADMIN_IDLE_TIMEOUT_MINUTES`   | Optional    | Platform admin idle timeout (minutes)                    |
| `EMAIL_OTP_ENABLED`            | Optional    | Enable/disable email OTP verification (`true`/`false`)   |

### 2.4 Redis, Cache & Rate Limiting

| Variable                    | Required    | Purpose                                                  |
| --------------------------- | ----------- | -------------------------------------------------------- |
| `REDIS_URL`                 | Recommended | Redis connection string for caching, rate limits & locks |
| `CACHE_DEFAULT_TTL`         | Optional    | Default cache TTL in seconds                             |
| `CACHE_SHORT_TTL`           | Optional    | Short-lived cache TTL in seconds                         |
| `CACHE_LONG_TTL`            | Optional    | Long-lived cache TTL in seconds                          |
| `RATE_LIMIT_INSTANCE_COUNT` | Optional    | Instance count divisor for per-node rate limits          |
| `ARCJET_KEY`                | Optional    | Arcjet bot/abuse protection key                          |

### 2.5 Storage & Signed Assets

| Variable                     | Required   | Purpose                                    |
| ---------------------------- | ---------- | ------------------------------------------ |
| `STORAGE_PROVIDER`           | Yes        | `local` \| `s3`                            |
| `STORAGE_LOCAL_ROOT`         | If `local` | Local filesystem root for uploaded files   |
| `PUBLIC_STORAGE_URL`         | Optional   | Public base URL for stored objects         |
| `STORAGE_SIGNING_SECRET`     | Yes        | HMAC secret for signed file/download URLs  |
| `BRAND_ASSET_SIGNING_SECRET` | Yes        | HMAC secret for brand/logo signed URLs     |
| `S3_ENDPOINT`                | If `s3`    | S3-compatible endpoint URL                 |
| `S3_REGION`                  | If `s3`    | S3 bucket region                           |
| `S3_ACCESS_KEY_ID`           | If `s3`    | S3 access key                              |
| `S3_SECRET_ACCESS_KEY`       | If `s3`    | S3 secret key                              |
| `S3_PUBLIC_BASE_URL`         | If `s3`    | Public CDN/bucket base URL                 |
| `S3_FORCE_PATH_STYLE`        | Optional   | `true` for MinIO / path-style S3 endpoints |

### 2.6 Email, AI & Search Integrations

| Variable            | Required | Purpose                                    |
| ------------------- | -------- | ------------------------------------------ |
| `RESEND_API_KEY`    | Optional | Resend API key for transactional email     |
| `FROM_EMAIL`        | Optional | Default sender email address               |
| `FROM_NAME`         | Optional | Default sender display name                |
| `OPENAI_API_KEY`    | Optional | OpenAI provider key                        |
| `ANTHROPIC_API_KEY` | Optional | Anthropic provider key                     |
| `AI_API_KEY`        | Optional | Generic AI provider fallback key           |
| `TAVILY_API_KEY`    | Optional | Tavily web search key (AI assistant tools) |

### 2.7 Payments & Webhooks

| Variable                        | Required   | Purpose                                         |
| ------------------------------- | ---------- | ----------------------------------------------- |
| `STRIPE_WEBHOOK_SECRET`         | If Stripe  | Stripe webhook signing secret                   |
| `PAYMENT_WEBHOOK_SECRET`        | If gateway | Payment gateway webhook HMAC secret             |
| `PAYMENT_WEBHOOK_SECRET_TESTGW` | Dev/Test   | Test payment gateway webhook secret             |
| `BLOG_REVALIDATE_URL`           | Optional   | Web URL triggered to revalidate blog pages      |
| `REVALIDATE_SECRET`             | Optional   | Shared secret for blog/CMS revalidation webhook |

### 2.8 Offline Licensing, HA/DR Fencing & Health Guardrails

| Variable                         | Required   | Purpose                                                  |
| -------------------------------- | ---------- | -------------------------------------------------------- |
| `OFFLINE_LICENSE_PRIVATE_KEY`    | If offline | Ed25519 private key for signing desktop offline licences |
| `WRITER_FENCING_SECRET`          | HA/DR      | Secret for signing writer fencing tokens                 |
| `WRITER_CLUSTER_KEY`             | HA/DR      | Cluster identifier for distributed writer lease          |
| `PRIMARY_WRITER_ID`              | HA/DR      | Node ID of the primary writer                            |
| `INITIAL_WRITER_EPOCH`           | HA/DR      | Initial fencing epoch number                             |
| `FENCING_REQUIRE_DISTRIBUTED`    | HA/DR      | Require distributed lease (`true`/`false`)               |
| `FENCING_ALLOW_LOCAL_ONLY`       | HA/DR      | Allow local-only fallback lease (`true`/`false`)         |
| `MAX_REPLICA_LAG_MS`             | HA/DR      | Max allowed read-replica lag before fail-closed          |
| `MAX_REPLICA_MEASUREMENT_AGE_MS` | HA/DR      | Max age of replica lag sample before fail-closed         |
| `MAX_EVENT_LOOP_DELAY_MS`        | Optional   | Event-loop lag backpressure threshold                    |
| `MAX_HEAP_USED_BYTES`            | Optional   | Heap pressure threshold (bytes)                          |
| `MAX_RSS_BYTES`                  | Optional   | RSS memory pressure threshold (bytes)                    |
| `PRESSURE_RETRY_AFTER_SECONDS`   | Optional   | `Retry-After` header value under backpressure            |
| `NGINX_RELOAD_WEBHOOK_URL`       | Optional   | Edge reload webhook URL                                  |
| `NGINX_RELOAD_WEBHOOK_SECRET`    | Optional   | Edge reload webhook secret                               |

### 2.9 Testing & Local Tooling (Non-Production)

| Variable                                                                                                                                                                 | Purpose                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| `VITEST`                                                                                                                                                                 | Set automatically by Vitest                           |
| `HISABCHE_TEST_PG_URL`                                                                                                                                                   | External Postgres URL for `*.pg.test.ts`              |
| `HISABCHE_ALLOW_EXTERNAL_TEST_PG`                                                                                                                                        | Opt-in flag to run pg tests against external Postgres |
| `HISABCHE_TEST_PG_DISPOSABLE`                                                                                                                                            | Confirms external test DB is disposable               |
| `HISABCHE_PG_TMP`                                                                                                                                                        | Temp directory for embedded-postgres                  |
| `PGLITE_DIR`                                                                                                                                                             | Directory for PGlite test state                       |
| `HISABCHE_BENCHMARK_ISOLATED`                                                                                                                                            | Benchmark isolation flag                              |
| `HISABCHE_BENCHMARK_KILL_SWITCH`                                                                                                                                         | Safety kill switch for benchmark runners              |
| `JOURNEY_API_PORT`                                                                                                                                                       | Port override for journey tests                       |
| `FORWARD_FIX_MODE`                                                                                                                                                       | Migration/tooling mode flag                           |
| `ROLE`                                                                                                                                                                   | Test/seed role override                               |
| `ADVANCES01_DOCS`, `AUDITHASH_DOCS`, `CREDIT_DOCS`, `CYCLE02_DOCS`, `CYCLE03_DOCS`, `INVOICE_PAYMENT_DOCS`, `PACKAGE_DEFERRED_REVENUE`, `RETURN05_DOCS`, `SYNCPULL_DOCS` | Guard-test flags referencing `docs/*-migration.sql`   |

---

## 3. Web Environment Variables (`apps/web/` & Shared Packages)

### 3.1 Public Client Variables (`NEXT_PUBLIC_*`)

| Variable                         | Required   | Purpose                                                            |
| -------------------------------- | ---------- | ------------------------------------------------------------------ |
| `NEXT_PUBLIC_API_URL`            | Yes        | Primary backend API base URL (e.g. `https://api.hisabche.com/api`) |
| `NEXT_PUBLIC_API_FALLBACK_URL`   | Optional   | Fallback API base URL                                              |
| `NEXT_PUBLIC_SUPABASE_URL`       | Yes        | Supabase project URL for browser auth/client                       |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`  | Yes        | Supabase anon key                                                  |
| `NEXT_PUBLIC_ENCRYPTION_KEY`     | Yes (Prod) | Client auth storage encryption key (**>= 16 chars** in production) |
| `NEXT_PUBLIC_LANDING_3D_ENABLED` | Optional   | Enable/disable 3D landing hero (`true`/`false`)                    |
| `NEXT_PUBLIC_POSTHOG_KEY`        | Optional   | PostHog analytics project key                                      |
| `NEXT_PUBLIC_POSTHOG_HOST`       | Optional   | PostHog ingest host URL                                            |

### 3.2 Server-Side & Internal Web Routes (`apps/web/`)

| Variable            | Required | Purpose                                   |
| ------------------- | -------- | ----------------------------------------- |
| `NODE_ENV`          | Yes      | `development` \| `test` \| `production`   |
| `BLOG_API_URL`      | Optional | Backend/CMS URL for SSR blog fetching     |
| `MARKET_API_URL`    | Optional | Backend URL for SSR marketplace pages     |
| `ADMIN_BASE_URL`    | Optional | Admin portal URL for cross-links          |
| `REVALIDATE_SECRET` | Optional | Secret token checked by `/api/revalidate` |

### 3.3 Platform, Build & E2E Testing

| Variable                                                                     | Purpose                                      |
| ---------------------------------------------------------------------------- | -------------------------------------------- |
| `NEXT_BUILD_ID`, `NEXT_PHASE`                                                | Next.js build metadata                       |
| `VERCEL_DEPLOYMENT_ID`, `VERCEL_GIT_COMMIT_SHA`                              | Set automatically on Vercel                  |
| `E2E_BASE_URL`, `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`                      | Playwright E2E test credentials & target URL |
| `JOURNEY_API_URL`, `JOURNEY_WEB_URL`, `JOURNEY_SCREENSHOT_DIR`               | Journey test runner settings                 |
| `CRAWL_BASE_URL`, `CRAWL_CONCURRENCY`, `CRAWL_DELAY_MS`, `CRAWL_MAX_RETRIES` | Web link/SEO crawler script settings         |
