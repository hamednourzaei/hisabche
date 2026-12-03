# Hisabche Final Integrity Report

- **Date:** 2026-12-03
- **Baseline HEAD:** `main` @ `f9a3e68f` (`fixed adminpanel 34`)
- **Overall Status:** `VERIFIED_WITH_LIMITATIONS` (Code/Tests/Docker-PG17 `PASS`; Live Production & P0 Secret Rotation `BLOCKED — PENDING_OWNER_SECURITY_CONFIRMATION`)
- **Previous Score:** `72 / 100`
- **Final Score:** `84 / 100` (**+12** delta)

---

## Score Breakdown (Phase 12 Weighting)

| Domain                          | Weight  | Score  | Evidence                                                                                                                                                                                                  |
| ------------------------------- | ------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Architecture and shared engines | 15      | 14     | Single-core `AppointmentService`, `getAvailableSlots`, `PublicExperienceService`, `PageTemplate`; zero duplicate engines                                                                                  |
| 67-industry correctness         | 15      | 13     | `industry-isolation-67` (138/138), `industry-isolation-ui` (70/70), `industry-isolation-offline` (68/68), `industry-isolation-http` (69/69) PASS; Hub industry gating wired                               |
| Backend and API integrity       | 12      | 11     | Real `held` lifecycle, deterministic HMAC idempotent tokens, `cancel_public_booking_by_token`, fail-closed OTP, server-resolved `resourceId`, `public-experience.routes.test.ts` (7/7 PASS)               |
| PostgreSQL and data consistency | 12      | 10     | `public-experience-02-migration.sql` + `VERIFY-public-experience-02.sql` + `public-experience-02.pg.test.ts` proved on Docker `postgres:17` (`DOCKER_PG17_PROOF_OK`); pending human execution on Supabase |
| Security and tenant isolation   | 12      | 8      | Scoped `resolvePublicLinkToken`, `visibility_mode`, `notes` preservation; `-4` for `SEC-P0-01` `.env.production`/`.env.staging` in Git history awaiting owner rotation + history rewrite                  |
| Offline and synchronization     | 10      | 9      | `industry-isolation-offline` (68/68 PASS); `CONSUMER-REGISTRY.json` FRESH                                                                                                                                 |
| Web UI and UX                   | 8       | 7      | `PublicExperienceHubContainer` upgraded (item/service loading, multi-service merge, edit toggles, timezone/locale selectors, toast feedback); `public-experience.test.tsx` (3/3 PASS)                     |
| Windows and Desktop             | 5       | 4      | `@hisabche/desktop` type-check; shared UI parity                                                                                                                                                          |
| Android and Mobile              | 5       | 4      | `@hisabche/mobile` type-check; shared validation/API parity                                                                                                                                               |
| CI/CD and Production readiness  | 6       | 4      | `pending-ledger`, `generate-registry`, `generate-consumer-registry` all `OK` (exit 0); awaiting owner commit/push/deploy & Vercel account unblock                                                         |
| **Total**                       | **100** | **84** | **Threshold >= 80 met (Production acceptance still gated on owner security confirmation & live migration)**                                                                                               |

---

## Repaired Issues

1. **Real Hold Lifecycle (`BOOK-P1-01`):** `POST /api/public/booking-page/:slug/hold` now calls `PublicExperienceService.holdPublicSlot()` -> `hold_public_slot` RPC, creating a `'held'` appointment with `customer_id = NULL`, `customer_snapshot = NULL`, `hold_expires_at`, and zero owner notification, convertible via `convert_hold_to_public_booking`.
2. **Idempotent Booking Token (`BOOK-P1-02`):** `AppointmentService.createPublicBooking()` and `convertHoldToPublicBooking()` use `deriveIdempotentPublicToken(workspaceId, idempotencyKey)` (HMAC-SHA256) so retries return the exact valid `bookingToken` without storing raw tokens in DB.
3. **Fail-Closed Phone OTP (`BOOK-P1-03`):** `bookPublicSlot()` rejects with `503 PHONE_OTP_PROVIDER_UNCONFIGURED` when `require_phone_otp = true` because `UNCONFIGURED_SMS_PROVIDER` has no active SMS provider.
4. **Safe Cancellation & State Machine (`BOOK-P1-04`):** `cancel_public_booking_by_token` records `cancel_reason` + `cancelled_at` without touching `notes`, and is idempotent on already-cancelled bookings.
5. **Resource-Only Capacity & Timezone (`AVAIL-P1-01`, `TZ-P2-01`):** Added `booking_page_services.resource_id`, server-side resource resolution in `getPublicSlots()`, `held` support in `slot-engine.ts`, IANA timezone validation, and `AFN -> Asia/Kabul` / `IRT -> Asia/Tehran` default + UI selector.
6. **Scoped Public Links & Locale (`LINK-P1-01`):** `resolvePublicLinkToken()` verifies `targetType` and `targetId` match the requested slug, `visibility_mode` (`public` | `link_only`) is enforced, and `createPublicLink()` uses `input.locale` (`fa` | `af` | `en`).
7. **Atomic Config RPCs (`ATOM-P1-01`):** `upsert_showcase_items`, `upsert_booking_page_services`, and `replace_availability_rules` run atomically in PostgreSQL and roll back on invalid/foreign IDs.
8. **Owner UI & Industry Gating (`UI-P1-01`, `IND-P2-01`):** `PublicExperienceHubContainer` loads existing showcase items and booking services (never wiping previous services), adds status/visibility/price/timezone/locale controls and toast feedback, and gates tabs via `PUBLIC_EXPERIENCE_BY_INDUSTRY`.
9. **Migration Ledger & Registries (`CI-P1-01`):** Regenerated `docs/MIGRATIONS-PENDING.md`, `docs/MIGRATIONS-REGISTRY.json`, and `docs/architecture/CONSUMER-REGISTRY.json` — all `--check` gates exit `0`.
