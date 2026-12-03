# Hisabche Public Experience Acceptance

- **Status:** `IMPLEMENTED_NOT_LIVE_VERIFIED` (Backend, Validation, UI, and Docker `postgres:17` SQL/RPCs verified; awaiting live Supabase migration + deployment)

## Acceptance Matrix

| Capability                                       | Verification Evidence                                                                                                                                                   | Status                            |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Hold Lifecycle (`HELD` -> `PENDING`/`CONFIRMED`) | `hold_public_slot` + `convert_hold_to_public_booking` in `public-experience-02-migration.sql`; Docker `postgres:17` race (`23P01`) + `public-experience.routes.test.ts` | `PASS (Local + PG17)`             |
| Idempotent Booking Token                         | `deriveIdempotentPublicToken` HMAC-SHA256 in `appointment.service.ts`; verified in `public-experience.routes.test.ts`                                                   | `PASS`                            |
| Phone OTP Enforcement                            | Fail-closed `503 PHONE_OTP_PROVIDER_UNCONFIGURED` in `public-experience.service.ts` when `require_phone_otp = true`                                                     | `BLOCKED (External SMS Provider)` |
| Safe Cancellation (`notes` preserved)            | `cancel_public_booking_by_token` RPC verified in Docker `postgres:17`                                                                                                   | `PASS (Local + PG17)`             |
| Resource-Only Availability & Timezone            | `booking_page_services.resource_id`, `slot-engine.ts` `held` support, IANA timezone check                                                                               | `PASS`                            |
| Scoped Public Links & QR                         | `resolvePublicLinkToken` targetType/targetId check + `visibility_mode` + selectable `locale`                                                                            | `PASS`                            |
| Atomic Config Updates                            | `upsert_showcase_items`, `upsert_booking_page_services`, `replace_availability_rules` RPCs; rollback verified in Docker `postgres:17`                                   | `PASS (Local + PG17)`             |
| Owner UI & Industry Gating                       | `PublicExperienceHubContainer` + `public-experience.test.tsx` (`3/3`)                                                                                                   | `PASS`                            |
