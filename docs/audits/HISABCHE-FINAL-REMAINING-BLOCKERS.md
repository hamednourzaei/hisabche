# Hisabche Final Remaining Blockers

## 1. `SEC-P0-01` — `.env.production` & `.env.staging` in Git History

- **Status:** `BLOCKED — PENDING_OWNER_SECURITY_CONFIRMATION`
- **Observed:** `git ls-files '*.env*' '**/*.env*'` is empty in `HEAD`, and `.gitignore` excludes `**/.env*` except `!.env.example`, but `git log --all --name-only` still lists `.env.production` and `.env.staging` in historical commits (`f9a3e68f`, `c95f6e2a`, `33d7ca2d`, `579fb126`, `3f73c40d`, `f19a35e6`).
- **Owner Actions Required:**
  1. Rotate Supabase database password, `service_role` key, and any other credentials that were present in `.env.production` / `.env.staging`.
  2. Clean Git history locally (`git filter-repo --invert-paths --path .env.production --path .env.staging --force`) and force-push (`git push --force --all`).
  3. Update deployment / CI environment secrets.

## 2. `OTP-EXT-01` — External SMS OTP Provider for `requirePhoneOtp`

- **Status:** `BLOCKED` / `NEEDS_OWNER_DECISION`
- **Observed:** `SmsProviderAdapter` in `backend/src/services/messaging/messaging-outbox.service.ts` is `UNCONFIGURED_SMS_PROVIDER`. `bookPublicSlot()` now fails closed (`503 PHONE_OTP_PROVIDER_UNCONFIGURED`) whenever `requirePhoneOtp` is enabled.
- **Owner Action Required:** Configure an SMS provider (e.g., Kavenegar / Twilio) and implement `SmsProviderAdapter` + OTP challenge storage if phone OTP is required in production.

## 3. `DB-MIG-01` — Pending Human Execution of Migration 02 on Live Supabase

- **Status:** `IMPLEMENTED_NOT_LIVE_VERIFIED` (`Post-migration verification query generated — PENDING HUMAN CONFIRMATION`)
- **Files:** `docs/public-experience-02-migration.sql`, `docs/VERIFY-public-experience-02.sql`
- **Verified Locally:** Executed idempotently against real Docker `postgres:17` (`DOCKER_PG17_PROOF_OK`).

## 4. `ENV-WIN-01` — Windows `embedded-postgres` (`initdb.exe`) & `turbo.exe` (`0xC0000142`)

- **Status:** `BLOCKED_EXTERNAL` (Windows endpoint protection / DLL policy on `initdb.exe` and `turbo.exe`, exit `3221225794`).
- **Mitigation:** Direct `pnpm --filter ...` scripts and Docker `postgres:17` run cleanly on this host; Linux CI runs `embedded-postgres`.

## 5. `DEPLOY-VERCEL-01` — Vercel Deployment Account Restriction

- **Status:** `BLOCKED_EXTERNAL` (account/billing restriction reported in CI, separate from code).
