# Public Experience Coverage Ledger

Baseline: `c95f6e2a` · Migration: [public-experience-01-migration.sql](file:///c:/Users/hamed/Desktop/hisabche/docs/public-experience-01-migration.sql)

## 1. Database Tables & Constraints

| Table / Extension                | Purpose                                                                   | RLS & Isolation                                                 | Double-Booking / Integrity Guard                                                                             |
| -------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `public.showcases`               | Shareable product showcase headers                                        | RLS enabled (`workspace_id`), `REVOKE ALL` from `anon`/`PUBLIC` | `showcases_slug_uq`, `status IN ('draft','active','archived')`                                               |
| `public.showcase_items`          | Product references + sort/override metadata                               | RLS enabled (`workspace_id`), `FK ON DELETE CASCADE`            | `UNIQUE (showcase_id, product_id)`, live `products` join                                                     |
| `public.booking_pages`           | Booking page config (`manual \| automatic`, timezone, lead time, horizon) | RLS enabled (`workspace_id`)                                    | `booking_pages_slug_uq`, `confirmation_mode IN ('manual','automatic')`                                       |
| `public.booking_page_services`   | Service duration, buffers, price display, allowed staff                   | RLS enabled (`workspace_id`), `FK ON DELETE CASCADE`            | `UNIQUE (booking_page_id, service_product_id)`                                                               |
| `public.availability_rules`      | Weekly working hours per staff or resource                                | RLS enabled (`workspace_id`)                                    | `availability_rules_owner_chk` (`staff_employee_id` or `resource_id`)                                        |
| `public.availability_exceptions` | Holidays, blocks, extra shifts                                            | RLS enabled (`workspace_id`)                                    | `availability_exceptions_range_chk` (`end_at > start_at`)                                                    |
| `public.public_links`            | Hashed share tokens, expiry, revocation, view counters                    | RLS enabled (`workspace_id`)                                    | `public_links_token_hash_uq` (SHA-256 of >=128-bit CSPRNG token)                                             |
| `public.appointments` (extended) | Single core for internal + public bookings                                | Existing tenant isolation + `workspace_id`                      | `appointments_no_staff_overlap`, `appointments_no_resource_overlap`, `appointments_workspace_idempotency_uq` |

## 2. API Endpoints

| Method & Path                                                                                                                          | Auth / Capability                                            | Offline Matrix                  | Purpose / Notes                                                              |
| -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------- | ---------------------------------------------------------------------------- |
| `GET /api/public/showcase/:slug`                                                                                                       | Public (rate-limited, optional link token)                   | `online_required`               | Paginated showcase + live `products` DTO                                     |
| `GET /api/public/booking-page/:slug`                                                                                                   | Public (rate-limited, optional link token)                   | `online_required`               | Public booking page config & services                                        |
| `GET /api/public/booking-page/:slug/slots`                                                                                             | Public (rate-limited)                                        | `online_required`               | Free slots from `getAvailableSlots`                                          |
| `POST /api/public/booking-page/:slug/hold`                                                                                             | Public (rate-limited, idempotencyKey)                        | `online_required`               | Temporary hold via `create_public_booking` RPC                               |
| `POST /api/public/booking-page/:slug/book`                                                                                             | Public (rate-limited, phone limit, honeypot, idempotencyKey) | `online_required`               | Real appointment (`pending` or `confirmed`)                                  |
| `POST /api/public/p/:slug/book`                                                                                                        | Public (rewired)                                             | `online_required`               | Creates real appointment when structured payload sent; keeps legacy fallback |
| `GET /api/public/booking/:token`                                                                                                       | Public (CSPRNG token hash)                                   | `online_required`               | Whitelisted booking status DTO                                               |
| `POST /api/public/booking/:token/cancel`                                                                                               | Public (CSPRNG token hash)                                   | `online_required`               | Cancels active public booking                                                |
| `GET /api/showcases`, `POST /api/showcases`, `PATCH /api/showcases/:id`, `PUT /api/showcases/:id/items`                                | `product.read` / `showcase.manage`                           | `online_required`               | Showcase CRUD & inventory item picker                                        |
| `GET /api/booking-pages`, `POST /api/booking-pages`, `PATCH /api/booking-pages/:id`, `PUT /api/booking-pages/:id/services`             | `booking.view_own` / `bookingpage.manage`                    | `online_required`               | Booking page CRUD & services                                                 |
| `GET /api/availability`, `PUT /api/availability/rules`, `POST /api/availability/exceptions`, `DELETE /api/availability/exceptions/:id` | `booking.view_own` / `availability.manage_own`               | `online_required`               | Working hours & exceptions                                                   |
| `GET /api/public-links`, `POST /api/public-links`, `POST /api/public-links/:id/revoke`, `POST /api/public-links/:id/send`              | `publiclink.send` / `publiclink.create`                      | `online_required` / `available` | Tokenized links, QR SVG/PNG, WhatsApp/SMS dispatch                           |
| `GET /api/bookings/pending`, `POST /api/bookings/:id/approve`, `POST /api/bookings/:id/decline`                                        | `booking.view_own` / `booking.approve`                       | `online_required` / `available` | Staff/owner approval inbox & atomic RPC decision                             |

## 3. Permissions Matrix

| Capability                | Min Role  | Mode    | Offline Policy          | Enforced In                                                                             |
| ------------------------- | --------- | ------- | ----------------------- | --------------------------------------------------------------------------------------- |
| `showcase.manage`         | `manager` | `write` | `online_only`           | `authorization-contract.ts`, `public-experience.routes.ts`, `public-experience-hub.tsx` |
| `bookingpage.manage`      | `manager` | `write` | `online_only`           | `authorization-contract.ts`, `public-experience.routes.ts`, `public-experience-hub.tsx` |
| `publiclink.create`       | `manager` | `write` | `allow_when_role_holds` | `authorization-contract.ts`, `public-experience.routes.ts`, `public-experience-hub.tsx` |
| `publiclink.send`         | `seller`  | `write` | `online_only`           | `authorization-contract.ts`, `public-experience.routes.ts`, `public-experience-hub.tsx` |
| `booking.approve`         | `manager` | `write` | `allow_when_role_holds` | `authorization-contract.ts`, `public-experience.routes.ts`, `public-experience-hub.tsx` |
| `booking.view_own`        | `viewer`  | `read`  | `allow_when_role_holds` | `authorization-contract.ts`, `public-experience.routes.ts`, `public-experience-hub.tsx` |
| `booking.view_all`        | `manager` | `read`  | `allow_when_role_holds` | `authorization-contract.ts`, `public-experience.routes.ts`, `public-experience-hub.tsx` |
| `availability.manage_own` | `seller`  | `write` | `online_only`           | `authorization-contract.ts`, `public-experience.routes.ts`, `public-experience-hub.tsx` |

## 4. UI Screens

| Screen / Route                                                 | Platform                    | Component                      | Capabilities / Access                                                                                                                  |
| -------------------------------------------------------------- | --------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `/[lang]/(dashboard)/public-experience` & `/public-experience` | Web + Desktop (`app-shell`) | `PublicExperienceHubContainer` | Gated per tab (`showcase.manage`, `bookingpage.manage`, `publiclink.create`, `publiclink.send`, `booking.approve`, `booking.view_own`) |
| `/[lang]/p/[slug]/showcase`                                    | Web Public                  | `PublicShowcaseView`           | Public unauthenticated (360px+ RTL/LTR)                                                                                                |
| `/[lang]/p/[slug]/book`                                        | Web Public                  | `PublicBookingView`            | Public unauthenticated (service -> staff -> date -> slots -> book)                                                                     |
| `/[lang]/p/booking/[token]`                                    | Web Public                  | `PublicBookingStatusView`      | Public tokenized status + cancel                                                                                                       |

## 5. Archetypes & All 67 Industries (`PUBLIC_EXPERIENCE_BY_INDUSTRY`)

Every industry defaults to `available_off` or `not_applicable` until explicitly enabled by the owner.

| #   | Industry Key         | Archetype           | Showcase         | Booking          | Reason / Policy                                                      |
| --- | -------------------- | ------------------- | ---------------- | ---------------- | -------------------------------------------------------------------- |
| 1   | `retail`             | `showcase_first`    | `available_off`  | `not_applicable` | Product catalog showcase; no appointment slots                       |
| 2   | `wholesale`          | `showcase_first`    | `available_off`  | `not_applicable` | B2B product showcase; no appointment slots                           |
| 3   | `grocery`            | `showcase_first`    | `available_off`  | `not_applicable` | Grocery product catalog; no appointment slots                        |
| 4   | `bakery`             | `qr_menu`           | `available_off`  | `available_off`  | QR menu + optional custom cake/order pickup slot                     |
| 5   | `butcher`            | `showcase_first`    | `available_off`  | `not_applicable` | Daily cuts showcase; no appointment slots                            |
| 6   | `restaurant`         | `qr_menu`           | `available_off`  | `available_off`  | QR menu + optional table booking                                     |
| 7   | `cafe`               | `qr_menu`           | `available_off`  | `available_off`  | QR menu + optional table booking                                     |
| 8   | `fruitVegetable`     | `showcase_first`    | `available_off`  | `not_applicable` | Fresh produce catalog; no appointment slots                          |
| 9   | `dairy`              | `showcase_first`    | `available_off`  | `not_applicable` | Dairy catalog; no appointment slots                                  |
| 10  | `nuts`               | `showcase_first`    | `available_off`  | `not_applicable` | Nuts & dried fruit catalog; no appointment slots                     |
| 11  | `spices`             | `showcase_first`    | `available_off`  | `not_applicable` | Spices catalog; no appointment slots                                 |
| 12  | `jewellery`          | `showcase_first`    | `available_off`  | `not_applicable` | Showcase with weight/purity metadata; cost hidden                    |
| 13  | `watches`            | `showcase_first`    | `available_off`  | `not_applicable` | Watch showcase; no appointment slots                                 |
| 14  | `currencyExchange`   | `restricted`        | `not_applicable` | `not_applicable` | FX compliance policy prohibits public showcase/booking               |
| 15  | `clothing`           | `showcase_first`    | `available_off`  | `not_applicable` | Apparel showcase; no appointment slots                               |
| 16  | `fabric`             | `showcase_first`    | `available_off`  | `not_applicable` | Fabric showcase; no appointment slots                                |
| 17  | `fabricRoll`         | `showcase_first`    | `available_off`  | `not_applicable` | Roll showcase; no appointment slots                                  |
| 18  | `shoes`              | `showcase_first`    | `available_off`  | `not_applicable` | Footwear showcase; no appointment slots                              |
| 19  | `carpet`             | `showcase_first`    | `available_off`  | `not_applicable` | Carpet showcase; no appointment slots                                |
| 20  | `tailoring`          | `appointment_first` | `available_off`  | `available_off`  | Fitting appointments; measurements remain private                    |
| 21  | `mobilePhones`       | `showcase_first`    | `available_off`  | `not_applicable` | Phone catalog; no appointment slots                                  |
| 22  | `computers`          | `showcase_first`    | `available_off`  | `not_applicable` | Computer catalog; no appointment slots                               |
| 23  | `computerComponents` | `showcase_first`    | `available_off`  | `not_applicable` | Parts catalog; no appointment slots                                  |
| 24  | `electronics`        | `showcase_first`    | `available_off`  | `not_applicable` | Electronics catalog; no appointment slots                            |
| 25  | `itServices`         | `appointment_first` | `available_off`  | `available_off`  | Service & consultation booking                                       |
| 26  | `hardware`           | `showcase_first`    | `available_off`  | `not_applicable` | Hardware catalog; no appointment slots                               |
| 27  | `buildingMaterials`  | `showcase_first`    | `available_off`  | `not_applicable` | Materials catalog; no appointment slots                              |
| 28  | `paint`              | `showcase_first`    | `available_off`  | `not_applicable` | Paint catalog; no appointment slots                                  |
| 29  | `timber`             | `quote_only`        | `available_off`  | `not_applicable` | Custom quote inquiry via `/inquire`; no time slots                   |
| 30  | `glass`              | `quote_only`        | `available_off`  | `not_applicable` | Custom cut quote inquiry via `/inquire`; no time slots               |
| 31  | `construction`       | `quote_only`        | `available_off`  | `not_applicable` | Project quote inquiry via `/inquire`; no time slots                  |
| 32  | `manufacturing`      | `quote_only`        | `available_off`  | `not_applicable` | Custom manufacturing quote via `/inquire`; no time slots             |
| 33  | `autoParts`          | `showcase_first`    | `available_off`  | `not_applicable` | Auto parts catalog; no appointment slots                             |
| 34  | `carDealer`          | `showcase_first`    | `available_off`  | `not_applicable` | Vehicle showcase; no appointment slots                               |
| 35  | `mechanic`           | `capacity_booking`  | `available_off`  | `available_off`  | Service bay capacity booking                                         |
| 36  | `fuel`               | `restricted`        | `not_applicable` | `not_applicable` | Regulated fuel compliance; disabled publicly                         |
| 37  | `furniture`          | `showcase_first`    | `available_off`  | `not_applicable` | Furniture catalog; no appointment slots                              |
| 38  | `kitchenware`        | `showcase_first`    | `available_off`  | `not_applicable` | Kitchenware catalog; no appointment slots                            |
| 39  | `homeAppliances`     | `showcase_first`    | `available_off`  | `not_applicable` | Appliances catalog; no appointment slots                             |
| 40  | `stationery`         | `showcase_first`    | `available_off`  | `not_applicable` | Stationery catalog; no appointment slots                             |
| 41  | `toys`               | `showcase_first`    | `available_off`  | `not_applicable` | Toys catalog; no appointment slots                                   |
| 42  | `giftShop`           | `showcase_first`    | `available_off`  | `not_applicable` | Gift catalog; no appointment slots                                   |
| 43  | `pharmacy`           | `restricted`        | `not_applicable` | `not_applicable` | Prescription/clinical restriction disables public showcase & booking |
| 44  | `cosmetics`          | `showcase_first`    | `available_off`  | `not_applicable` | Cosmetics showcase; no appointment slots                             |
| 45  | `clinic`             | `appointment_first` | `available_off`  | `available_off`  | Appointment booking with minimal PII (zero medical data)             |
| 46  | `barber`             | `appointment_first` | `available_off`  | `available_off`  | Staff & service slot booking                                         |
| 47  | `beautySalon`        | `appointment_first` | `available_off`  | `available_off`  | Staff & service slot booking                                         |
| 48  | `optician`           | `appointment_first` | `available_off`  | `available_off`  | Frame showcase + eye-exam appointment booking                        |
| 49  | `agriculture`        | `quote_only`        | `available_off`  | `not_applicable` | Quote/inquiry flow; no time slots                                    |
| 50  | `livestock`          | `quote_only`        | `available_off`  | `not_applicable` | Quote/inquiry flow; no time slots                                    |
| 51  | `seedsFertilizer`    | `showcase_first`    | `available_off`  | `not_applicable` | Agro-input catalog; no appointment slots                             |
| 52  | `flowers`            | `showcase_first`    | `available_off`  | `not_applicable` | Flower catalog; no appointment slots                                 |
| 53  | `transport`          | `quote_only`        | `available_off`  | `not_applicable` | Quote/inquiry flow; no time slots                                    |
| 54  | `freightTransport`   | `quote_only`        | `available_off`  | `not_applicable` | Freight quote/inquiry flow; no time slots                            |
| 55  | `passengerTransport` | `quote_only`        | `available_off`  | `not_applicable` | Trip inquiry flow; no time slots                                     |
| 56  | `courier`            | `quote_only`        | `available_off`  | `not_applicable` | Dispatch quote/inquiry flow; no time slots                           |
| 57  | `travelAgency`       | `appointment_first` | `available_off`  | `available_off`  | Consultation appointment booking                                     |
| 58  | `realEstate`         | `appointment_first` | `available_off`  | `available_off`  | Property viewing appointment booking                                 |
| 59  | `printing`           | `quote_only`        | `available_off`  | `not_applicable` | Print job quote via `/inquire`; no time slots                        |
| 60  | `photography`        | `appointment_first` | `available_off`  | `available_off`  | Session appointment booking                                          |
| 61  | `education`          | `appointment_first` | `available_off`  | `available_off`  | Class/tutoring appointment booking                                   |
| 62  | `laundry`            | `capacity_booking`  | `available_off`  | `available_off`  | Capacity-based drop-off/pickup booking                               |
| 63  | `repairs`            | `capacity_booking`  | `available_off`  | `available_off`  | Bench/technician capacity booking                                    |
| 64  | `wedding`            | `appointment_first` | `available_off`  | `available_off`  | Event consultation & fitting booking                                 |
| 65  | `security`           | `quote_only`        | `available_off`  | `not_applicable` | Site survey quote via `/inquire`; no time slots                      |
| 66  | `consulting`         | `appointment_first` | `available_off`  | `available_off`  | Consultation appointment booking                                     |
| 67  | `other`              | `quote_only`        | `available_off`  | `not_applicable` | Generic inquiry fallback; no time slots                              |
