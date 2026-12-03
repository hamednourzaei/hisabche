# Tracked-File Secret Scan Report

- **Date:** `2026-12-03`
- **Scope:** All `git ls-files` tracked files in HEAD (`11,056` files)
- **Status:** `PASS` (0 production secrets in HEAD; historical `.env.*` tracked in `SECRET-ROTATION-CHECKLIST.md`)

## Checks Performed

1. **`.env*` Tracking Check (`git ls-files ".env*"`):**
   - Result: Only `.env.example` is tracked in HEAD. `.env.production`, `.env.staging`, and `.env` are absent from HEAD.
2. **`.gitignore` Gate Check:**
   - Lines `48–59`, `87`: `.env`, `**/.env`, `.env.local`, `.env.production`, `.env.staging`, `.env.*`, `**/.env.*`, `.env.migrate`, `.env.*.local`, `.env*.local` are ignored; only `!.env.example` and `!**/.env.example` are whitelisted.
3. **Pattern Scan (`private_key_pem`, `stripe_live_key`, `aws_access_key`, `supabase_jwt_prod_like`):**
   - `1` match found: `backend/src/__tests__/setup.ts:32` (`FAKE_SERVICE_JWT` — unsigned synthetic test fixture `test-signature-not-valid`, `isTest: true`).
   - `0` real/production secrets found in any tracked source or test file.
