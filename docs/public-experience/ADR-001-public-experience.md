# ADR-001: Public Experience — Shareable Showcases & Public Booking Pages

**Status:** ACCEPTED (2026-12-03)  
**Baseline:** `c95f6e2a`  
**Owner:** Principal Engineer + Product Architect

## 1. Verified Ground Truth

- `backend/src/routes/engagement.routes.ts:300-314` (`POST /api/public/p/:slug/book`) calls `EngagementService.submitPublicInquiry()` (`backend/src/services/engagement/engagement.service.ts:614-666`), inserting `engagement_inquiries` (`status: 'OPEN'`) and returning `{ status: 'BOOKING_REQUESTED', ... }`. It does **not** create an `appointments` row.
- `backend/src/services/crm/appointment.service.ts:27-84` (`AppointmentService.createAppointment`) requires `customerId`, `staffEmployeeId`, `serviceProductId`, checks SQL overlap (`neq('status', 'cancelled')`), inserts `status: 'scheduled'`, and catches `23P01`.
- `docs/universal-core-migration.sql:120-132` defines `public.appointments` (`status IN ('scheduled', 'confirmed', 'completed', 'cancelled', 'no_show')`).
- `docs/appointment-conflict-02-migration.sql:65-72` adds `appointments_no_staff_overlap` (`EXCLUDE USING gist (workspace_id WITH =, staff_employee_id WITH =, tstzrange(start_time, end_time) WITH &&) WHERE (status <> 'cancelled' AND staff_employee_id IS NOT NULL)`).
- `backend/src/services/engagement/engagement.service.ts:600-612` (`getPublicPortalHome`) returns only `livePulse` and 4 feature flags (`instantInquiry`, `decisionGuide`, `groupBuying`, `notifyMe`).
- `backend/src/routes/storefront.routes.ts:187-219` (`GET /api/public/v1/catalog/qr-whatsapp`) returns `{ items, qrMenuPath, whatsappUrl, tableNumber }` with no QR image.
- `packages/validation/src/authorization-contract.ts:72-570` defines `CAPABILITY_CONTRACTS` and `ROLE_PRESETS` without `showcase.manage`, `bookingpage.manage`, `publiclink.create`, `publiclink.send`, `booking.approve`, `booking.view_own`, `booking.view_all`, or `availability.manage_own`.

## 2. Architecture Decisions (One Core, Expand/Contract)

1. **Single Booking Core:** Extend `public.appointments` and `AppointmentService` rather than building a second booking table or engine. Add `pending`, `declined`, `expired` to `appointments.status`, plus `source`, `booking_page_id`, `resource_id`, `customer_snapshot`, `hold_expires_at`, `idempotency_key`, `confirmed_by`, `confirmed_at`, `declined_by`, `declined_at`, `decline_reason`, `cancellation_token_hash`.
2. **DB-Level Concurrency & Double-Booking Guard:** Replace `appointments_no_staff_overlap` with active-status-only exclusion constraints (`status IN ('scheduled', 'confirmed', 'pending')`) for both `staff_employee_id` and `resource_id`, so `declined`, `expired`, `cancelled`, and `no_show` never block future slots. Provide atomic Postgres RPCs (`create_public_booking`, `decide_public_booking`, `expire_stale_public_bookings`) with `FOR UPDATE` locking and idempotency keys.
3. **Pure Slot Engine (`packages/validation`):** Implement `getAvailableSlots(...)` as a pure, deterministic, timezone-aware (`Intl.DateTimeFormat` + DST-safe UTC conversion) function shared by server validation and UI tests. No slot is returned that creation would reject.
4. **Live Product Data in Showcases:** `showcase_items` references `products.id` (`product_id`) and reads price/stock/image live at query time with strict DTO whitelisting (never exposing `buy_price`, `cost`, `margin`, or raw stock when `stock_display !== 'count'`).
5. **Security & Permissions:** Add the 8 required capabilities to `CAPABILITY_CONTRACTS` and `ROLE_PRESETS`. Public tokens use >=128-bit CSPRNG entropy (`randomBytes(24).toString('base64url')`), stored as SHA-256 hashes, with expiration and revocation. Public endpoints are rate-limited per IP and phone, Zod-validated, and registered as `online_required` in `offline-endpoint-matrix.ts`.
6. **Declarative 67-Industry Defaults:** Extend `industry-packs.ts` (`AVAILABLE_OFF_BY_DEFAULT`) with `public_experience` archetype metadata (`showcase-first`, `qr-menu`, `appointment-first`, `capacity-booking`, `quote-only`, `restricted`). Feature is **OFF by default** until explicitly enabled by the workspace owner.
