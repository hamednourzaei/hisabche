# Admin Route Inventory

> Source of truth: the file tree under `apps/admin/app/[lang]/**`, `apps/admin/components/admin-shell/admin-nav.ts`,
> and `docs/registry/ui-routes.md` (`UI-RTE-ADM-001..027`).
> Commit at audit start: `7eb5ad9a` (`main`). Date: 2026-12-05.

## 1. Count reconciliation

| Claim                        | Evidence                                                              | Result             |
| ---------------------------- | --------------------------------------------------------------------- | ------------------ |
| "27 admin routes" (registry) | 25 pages under `app/[lang]/(admin)/**` + `/login` + `/wall`           | **27 — CONFIRMED** |
| Rendered pages               | 17 (8 hubs, 5 blog/CMS editors, 3 CMS sub-pages, login, wall)         | 17                 |
| Redirect-only routes         | 10 (server `redirect()` to the owning hub + tab)                      | 10                 |
| 8 hubs in the sidebar        | `ADMIN_NAV` in `components/admin-shell/admin-nav.ts`                  | **8 — CONFIRMED**  |
| Legacy → hub mapping         | `ROUTE_HUB_MAP` (19 entries; covers `/cms/*` too)                     | **CONFIRMED**      |
| Tabs                         | 53 tab ids across 11 client components (`TABS` array / `tab === '…'`) | **53**             |

A tab is `?tab=`, not a route, so tab count does not inflate the route count.

## 2. Every route, its component, its status

`IMPLEMENTED` = renders real data from a real endpoint; critical actions are governed and read back.
`PARTIAL` = renders, but one action class is limited by a documented server/storage gap.
`REDIRECT` = the route exists only to preserve an old URL; the surface lives at the target.

| #   | Route             | Page file                         | Component            | Status      | Surface / target                                                                                                      |
| --- | ----------------- | --------------------------------- | -------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------- |
| 1   | `/dashboard`      | `(admin)/dashboard/page.tsx`      | `AdminDashboardPage` | IMPLEMENTED | dashboard: `overview, revenue, alerts`                                                                                |
| 2   | `/customers`      | `(admin)/customers/page.tsx`      | `CustomersPage`      | IMPLEMENTED | customers: `workspaces, upgrade_requests, plan_limits, devices, support, trial_abuse`                                 |
| 3   | `/revenue`        | `(admin)/revenue/page.tsx`        | `RevenuePage`        | IMPLEMENTED | revenue: `plans, ledger, maker_checker, wallet, gateways`                                                             |
| 4   | `/offline`        | `(admin)/offline/page.tsx`        | `OfflinePage`        | IMPLEMENTED | offline: `licences, devices, log, bans, reviews, fleet, migration, reconciliation`                                    |
| 5   | `/product`        | `(admin)/product/page.tsx`        | `ProductPage`        | IMPLEMENTED | product: `features, ai, oauth, market`                                                                                |
| 6   | `/operations`     | `(admin)/operations/page.tsx`     | `OperationsPage`     | IMPLEMENTED | operations: `health, monitor, capacity, servers, jobs, announcements`                                                 |
| 7   | `/content`        | `(admin)/content/page.tsx`        | `ContentPage`        | IMPLEMENTED | content: `blog, pages, media, globals`                                                                                |
| 8   | `/security`       | `(admin)/security/page.tsx`       | `SecurityPage`       | IMPLEMENTED | security: `audit, roles, sessions, events, network, posture`                                                          |
| 9   | `/blog/new`       | `(admin)/blog/new/page.tsx`       | `AdminBlogNewPage`   | IMPLEMENTED | editor                                                                                                                |
| 10  | `/blog/[id]`      | `(admin)/blog/[id]/page.tsx`      | `AdminBlogPostPage`  | IMPLEMENTED | editor + SEO + AI draft                                                                                               |
| 11  | `/cms/pages`      | `(admin)/cms/pages/page.tsx`      | `CmsPagesList`       | IMPLEMENTED | content `?tab=pages`                                                                                                  |
| 12  | `/cms/pages/new`  | `(admin)/cms/pages/new/page.tsx`  | `NewCmsPage`         | IMPLEMENTED | editor                                                                                                                |
| 13  | `/cms/pages/[id]` | `(admin)/cms/pages/[id]/page.tsx` | `EditCmsPage`        | IMPLEMENTED | editor                                                                                                                |
| 14  | `/cms/globals`    | `(admin)/cms/globals/page.tsx`    | `CmsGlobalsPage`     | IMPLEMENTED | content `?tab=globals`                                                                                                |
| 15  | `/cms/media`      | `(admin)/cms/media/page.tsx`      | `CmsMediaPage`       | PARTIAL     | content `?tab=media` — no storage bucket provisioned; the panel says so instead of offering a fake upload             |
| 16  | `/login`          | `[lang]/login/page.tsx`           | `AdminLoginPage`     | IMPLEMENTED | admin-auth (outside the shell)                                                                                        |
| 17  | `/wall`           | `[lang]/wall/page.tsx`            | `WallPage`           | IMPLEMENTED | unattended monitor display, wall-token auth                                                                           |
| 18  | `/workspaces`     | `(admin)/workspaces/page.tsx`     | —                    | REDIRECT    | `/customers?tab=workspaces`                                                                                           |
| 19  | `/users`          | `(admin)/users/page.tsx`          | —                    | REDIRECT    | `/customers` (users live inside the workspaces tab; no second tab by contract)                                        |
| 20  | `/subscriptions`  | `(admin)/subscriptions/page.tsx`  | —                    | REDIRECT    | `/customers?tab=workspaces` (upgrade requests: `?tab=upgrade_requests`)                                               |
| 21  | `/servers`        | `(admin)/servers/page.tsx`        | —                    | REDIRECT    | `/operations?tab=servers`                                                                                             |
| 22  | `/ai`             | `(admin)/ai/page.tsx`             | —                    | REDIRECT    | `/product?tab=ai`                                                                                                     |
| 23  | `/oauth-apps`     | `(admin)/oauth-apps/page.tsx`     | —                    | REDIRECT    | `/product?tab=oauth`                                                                                                  |
| 24  | `/market`         | `(admin)/market/page.tsx`         | —                    | REDIRECT    | `/product?tab=market` (panel is PARTIAL: seller/listing moderation only; no order/dispute surface exists server-side) |
| 25  | `/wallet`         | `(admin)/wallet/page.tsx`         | —                    | REDIRECT    | `/revenue?tab=wallet`                                                                                                 |
| 26  | `/blog`           | `(admin)/blog/page.tsx`           | —                    | REDIRECT    | `/content?tab=blog`                                                                                                   |
| 27  | `/audit-logs`     | `(admin)/audit-logs/page.tsx`     | —                    | REDIRECT    | `/security?tab=audit`                                                                                                 |

`layout.tsx` files (`app/[lang]/layout.tsx`, `(admin)/layout.tsx`, `(admin)/dashboard-layout.tsx`) are shells, not routes.

## 3. Status totals

| Status               |             Count | Routes                                                              |
| -------------------- | ----------------: | ------------------------------------------------------------------- |
| IMPLEMENTED          |                15 | 1–14, 16, 17 (with `/cms/media` marked PARTIAL)                     |
| PARTIAL              | 1 route + 1 panel | `/cms/media`; market panel inside `/market`'s redirect target       |
| REDIRECT             |                10 | 18–27                                                               |
| BROKEN               |                 0 | —                                                                   |
| MISSING              |                 0 | —                                                                   |
| BLOCKED              |                 0 | —                                                                   |
| NEEDS_OWNER_DECISION |         0 pending | media bucket + marketplace orders are product choices, not blockers |

## 4. Tab inventory (53 ids)

| Where                             | Tab ids                                                                  |
| --------------------------------- | ------------------------------------------------------------------------ |
| dashboard                         | overview, revenue, alerts                                                |
| customers                         | workspaces, upgrade_requests, plan_limits, devices, support, trial_abuse |
| revenue                           | plans, ledger, maker_checker, wallet, gateways                           |
| offline                           | licences, devices, log, bans, reviews, fleet, migration, reconciliation  |
| product                           | features, ai, oauth, market                                              |
| operations                        | health, monitor, capacity, servers, jobs, announcements                  |
| content                           | blog, pages, media, globals                                              |
| security                          | audit, roles, sessions, events, network, posture                         |
| wallet panel (mounted in revenue) | queue, methods, businesses                                               |
| OAuth panel (mounted in product)  | versions, apps, publishers, reports, reviews                             |
| blog panel (mounted in content)   | posts, comments, taxonomy                                                |

## 5. What is deliberately absent

- **No `/users` tab.** Users render inside `customers?tab=workspaces`; a second tab is forbidden by
  `src/__tests__/customers-hub-unification.test.ts` (one page, one list, no duplicate).
- **No ninth hub.** `admin-nav.ts` documents that its 8 ids are a guard-tested contract.
- **No `/subscriptions/create` or `/plans/assign` page.** Activation is an action on the workspace row
  (`PUT /admin/workspaces/:id/subscription`, `PATCH /admin/subscriptions/:id/*`), not a separate flow.
- **No `/cms/media/upload` route.** Uploading without a bucket would be a fake action.
