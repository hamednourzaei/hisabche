# Hisabche Route, Navigation & Surface Inventory (Web, Desktop, Mobile, Admin, Backend, Local-Engine)

> **Generated:** 2026-11-28 via `scripts/qa/generate-v100-discovery.mjs`
> **Navigation Contract:** `packages/ui-contract/src/navigation.ts` (`17` destinations, `23` command items, mobile primary bar = `[today, get-paid, stock]`)

## 1. Web Authenticated Dashboard Routes (`apps/web/app/[lang]/(dashboard)/`) — 30 routes

| Web Path                        | App-Shell Mirror        | In Sidebar/Nav? | Runtime Status                             | Source Page File                                                 |
| ------------------------------- | ----------------------- | --------------- | ------------------------------------------ | ---------------------------------------------------------------- |
| `/[lang]/accounting`            | `/accounting`           | Yes             | `ACTIVE`                                   | `apps/web/app/[lang]/(dashboard)/accounting/page.tsx`            |
| `/[lang]/activities`            | `/activities`           | Yes             | `ACTIVE`                                   | `apps/web/app/[lang]/(dashboard)/activities/page.tsx`            |
| `/[lang]/analysis`              | `/analysis`             | Yes             | `ACTIVE`                                   | `apps/web/app/[lang]/(dashboard)/analysis/page.tsx`              |
| `/[lang]/approvals`             | `/approvals`            | Yes             | `ACTIVE`                                   | `apps/web/app/[lang]/(dashboard)/approvals/page.tsx`             |
| `/[lang]/assistant`             | `/assistant`            | Yes             | `ACTIVE`                                   | `apps/web/app/[lang]/(dashboard)/assistant/page.tsx`             |
| `/[lang]/audit`                 | `/audit`                | No              | `ACTIVE (Deep-link / URL / Command only)`  | `apps/web/app/[lang]/(dashboard)/audit/page.tsx`                 |
| `/[lang]/billing`               | `/billing`              | Yes             | `ACTIVE`                                   | `apps/web/app/[lang]/(dashboard)/billing/page.tsx`               |
| `/[lang]/customers/[id]`        | `/customers/:id`        | No              | `ACTIVE (Deep-link / URL / Command only)`  | `apps/web/app/[lang]/(dashboard)/customers/[id]/page.tsx`        |
| `/[lang]/customers`             | `/customers`            | Yes             | `ACTIVE`                                   | `apps/web/app/[lang]/(dashboard)/customers/page.tsx`             |
| `/[lang]/dashboard`             | `/dashboard`            | Yes             | `ACTIVE`                                   | `apps/web/app/[lang]/(dashboard)/dashboard/page.tsx`             |
| `/[lang]/data-and-sync`         | `/data-and-sync`        | Yes             | `ACTIVE`                                   | `apps/web/app/[lang]/(dashboard)/data-and-sync/page.tsx`         |
| `/[lang]/developers`            | `/developers`           | No              | `ACTIVE (Deep-link / URL / Command only)`  | `apps/web/app/[lang]/(dashboard)/developers/page.tsx`            |
| `/[lang]/governance`            | `/governance`           | Yes             | `ACTIVE`                                   | `apps/web/app/[lang]/(dashboard)/governance/page.tsx`            |
| `/[lang]/invoices/[id]`         | `/invoices/:id`         | No              | `ACTIVE (Deep-link / URL / Command only)`  | `apps/web/app/[lang]/(dashboard)/invoices/[id]/page.tsx`         |
| `/[lang]/invoices/new`          | `/invoices/new`         | No              | `ACTIVE (Deep-link / URL / Command only)`  | `apps/web/app/[lang]/(dashboard)/invoices/new/page.tsx`          |
| `/[lang]/invoices/new/preview`  | `/invoices/new/preview` | No              | `ACTIVE (Deep-link / URL / Command only)`  | `apps/web/app/[lang]/(dashboard)/invoices/new/preview/page.tsx`  |
| `/[lang]/invoices`              | `/invoices`             | Yes             | `ACTIVE`                                   | `apps/web/app/[lang]/(dashboard)/invoices/page.tsx`              |
| `/[lang]/manufacturing`         | `/manufacturing`        | Yes             | `ACTIVE`                                   | `apps/web/app/[lang]/(dashboard)/manufacturing/page.tsx`         |
| `/[lang]/market-seller`         | `/market-seller`        | Yes             | `DISABLED (307 -> /settings via proxy.ts)` | `apps/web/app/[lang]/(dashboard)/market-seller/page.tsx`         |
| `/[lang]/marketplace`           | `/marketplace`          | No              | `DISABLED (307 -> /settings via proxy.ts)` | `apps/web/app/[lang]/(dashboard)/marketplace/page.tsx`           |
| `/[lang]/onboarding`            | `/onboarding`           | No              | `ACTIVE (Deep-link / URL / Command only)`  | `apps/web/app/[lang]/(dashboard)/onboarding/page.tsx`            |
| `/[lang]/operations`            | `/operations`           | No              | `ACTIVE (Deep-link / URL / Command only)`  | `apps/web/app/[lang]/(dashboard)/operations/page.tsx`            |
| `/[lang]/settings`              | `/settings`             | Yes             | `ACTIVE`                                   | `apps/web/app/[lang]/(dashboard)/settings/page.tsx`              |
| `/[lang]/stock-count`           | `/stock-count`          | No              | `ACTIVE (Deep-link / URL / Command only)`  | `apps/web/app/[lang]/(dashboard)/stock-count/page.tsx`           |
| `/[lang]/sync-center`           | `/sync-center`          | No              | `ACTIVE (Deep-link / URL / Command only)`  | `apps/web/app/[lang]/(dashboard)/sync-center/page.tsx`           |
| `/[lang]/team-and-payroll/[id]` | `/team-and-payroll/:id` | No              | `ACTIVE (Deep-link / URL / Command only)`  | `apps/web/app/[lang]/(dashboard)/team-and-payroll/[id]/page.tsx` |
| `/[lang]/team-and-payroll`      | `/team-and-payroll`     | Yes             | `ACTIVE`                                   | `apps/web/app/[lang]/(dashboard)/team-and-payroll/page.tsx`      |
| `/[lang]/till`                  | `/till`                 | Yes             | `ACTIVE`                                   | `apps/web/app/[lang]/(dashboard)/till/page.tsx`                  |
| `/[lang]/warehouse/[id]`        | `/warehouse/:id`        | No              | `ACTIVE (Deep-link / URL / Command only)`  | `apps/web/app/[lang]/(dashboard)/warehouse/[id]/page.tsx`        |
| `/[lang]/warehouse`             | `/warehouse`            | Yes             | `ACTIVE`                                   | `apps/web/app/[lang]/(dashboard)/warehouse/page.tsx`             |

> **Recent Route Cleanup Confirmed:** `/invoices?tab=orders` was removed from `SalesHubContainer` (`SALES_HUB_TABS = ['invoices', 'pricing']`) and `guide-catalog.ts` (`invoices-orders` removed); procurement & reorder workflows unify under `/warehouse?view=reorder`.

## 2. Web Public, Auth & Shared Token Routes — 37 routes

| Public Path                                | Source File                                                     |
| ------------------------------------------ | --------------------------------------------------------------- |
| `/[lang]/about`                            | `apps/web/app/[lang]/about/page.tsx`                            |
| `/[lang]/accept-invite`                    | `apps/web/app/[lang]/accept-invite/page.tsx`                    |
| `/[lang]/blog/[slug]`                      | `apps/web/app/[lang]/blog/[slug]/page.tsx`                      |
| `/[lang]/blog/category/[slug]`             | `apps/web/app/[lang]/blog/category/[slug]/page.tsx`             |
| `/[lang]/blog/category/[slug]/page/[page]` | `apps/web/app/[lang]/blog/category/[slug]/page/[page]/page.tsx` |
| `/[lang]/blog`                             | `apps/web/app/[lang]/blog/page.tsx`                             |
| `/[lang]/blog/page/[page]`                 | `apps/web/app/[lang]/blog/page/[page]/page.tsx`                 |
| `/[lang]/blog/tag/[slug]`                  | `apps/web/app/[lang]/blog/tag/[slug]/page.tsx`                  |
| `/[lang]/blog/tag/[slug]/page/[page]`      | `apps/web/app/[lang]/blog/tag/[slug]/page/[page]/page.tsx`      |
| `/[lang]/contact`                          | `apps/web/app/[lang]/contact/page.tsx`                          |
| `/[lang]/docs/[slug]`                      | `apps/web/app/[lang]/docs/[slug]/page.tsx`                      |
| `/[lang]/docs`                             | `apps/web/app/[lang]/docs/page.tsx`                             |
| `/[lang]/features/[slug]`                  | `apps/web/app/[lang]/features/[slug]/page.tsx`                  |
| `/[lang]/feedback/[token]`                 | `apps/web/app/[lang]/feedback/[token]/page.tsx`                 |
| `/[lang]/forgot-password`                  | `apps/web/app/[lang]/forgot-password/page.tsx`                  |
| `/[lang]/legal/accessibility`              | `apps/web/app/[lang]/legal/accessibility/page.tsx`              |
| `/[lang]/legal/cookies`                    | `apps/web/app/[lang]/legal/cookies/page.tsx`                    |
| `/[lang]/legal/copyright`                  | `apps/web/app/[lang]/legal/copyright/page.tsx`                  |
| `/[lang]/legal/data-deletion`              | `apps/web/app/[lang]/legal/data-deletion/page.tsx`              |
| `/[lang]/legal/disclaimer`                 | `apps/web/app/[lang]/legal/disclaimer/page.tsx`                 |
| `/[lang]/legal/gdpr`                       | `apps/web/app/[lang]/legal/gdpr/page.tsx`                       |
| `/[lang]/legal/privacy`                    | `apps/web/app/[lang]/legal/privacy/page.tsx`                    |
| `/[lang]/legal/refund`                     | `apps/web/app/[lang]/legal/refund/page.tsx`                     |
| `/[lang]/legal/security`                   | `apps/web/app/[lang]/legal/security/page.tsx`                   |
| `/[lang]/legal/terms`                      | `apps/web/app/[lang]/legal/terms/page.tsx`                      |
| `/[lang]/login`                            | `apps/web/app/[lang]/login/page.tsx`                            |
| `/[lang]/market/[seller]/[listing]`        | `apps/web/app/[lang]/market/[seller]/[listing]/page.tsx`        |
| `/[lang]/market/[seller]`                  | `apps/web/app/[lang]/market/[seller]/page.tsx`                  |
| `/[lang]/market`                           | `apps/web/app/[lang]/market/page.tsx`                           |
| `/[lang]/my-attendance/[token]`            | `apps/web/app/[lang]/my-attendance/[token]/page.tsx`            |
| `/[lang]/oauth/authorize`                  | `apps/web/app/[lang]/oauth/authorize/page.tsx`                  |
| `/[lang]/`                                 | `apps/web/app/[lang]/page.tsx`                                  |
| `/[lang]/portal/[token]`                   | `apps/web/app/[lang]/portal/[token]/page.tsx`                   |
| `/[lang]/public-invoice/[token]`           | `apps/web/app/[lang]/public-invoice/[token]/page.tsx`           |
| `/[lang]/public-task/[token]`              | `apps/web/app/[lang]/public-task/[token]/page.tsx`              |
| `/[lang]/reset-password`                   | `apps/web/app/[lang]/reset-password/page.tsx`                   |
| `/[lang]/signup`                           | `apps/web/app/[lang]/signup/page.tsx`                           |

## 3. Permanent Redirects (Next.js `next.config.js` + App-Shell Parity) — 32 rules

| Legacy / Alias Path     | Destination                                 |
| ----------------------- | ------------------------------------------- |
| `/image/avif`           | `/image/webp`                               |
| `/crm`                  | `/customers?tab=outreach`                   |
| `/sales-followup`       | `/customers?tab=outreach`                   |
| `/tasks`                | `/customers?tab=outreach`                   |
| `/campaigns`            | `/customers?tab=outreach&view=campaigns`    |
| `/customer-list`        | `/customers`                                |
| `/product-list`         | `/warehouse?tab=products`                   |
| `/expiry`               | `/warehouse?tab=expiry`                     |
| `/human-resources`      | `/team-and-payroll`                         |
| `/human-resources/:id`  | `/team-and-payroll/:id`                     |
| `/timesheets`           | `/team-and-payroll?tab=pay&view=timesheets` |
| `/permissions`          | `/governance?tab=permissions`               |
| `/purchasing`           | `/invoices?type=purchase`                   |
| `/promotions`           | `/invoices?tab=pricing`                     |
| `/bank`                 | `/accounting?tab=treasury`                  |
| `/assets`               | `/accounting?tab=treasury&view=assets`      |
| `/budgets`              | `/accounting?tab=reports&view=budgets`      |
| `/workflow-templates`   | `/approvals?tab=workflows`                  |
| `/conflicts`            | `/data-and-sync?view=conflicts`             |
| `/data-migration`       | `/data-and-sync?view=migration`             |
| `/wallet`               | `/billing?tab=money`                        |
| `/referrals`            | `/billing?tab=money&view=referrals`         |
| `/accounting-workspace` | `/accounting`                               |
| `/sales-workspace`      | `/invoices`                                 |
| `/inventory-workspace`  | `/warehouse`                                |
| `/inventory`            | `/warehouse`                                |
| `/people-workspace`     | `/team-and-payroll`                         |
| `/quick-invoice`        | `/invoices/new`                             |
| `/orders`               | `/settings`                                 |
| `/cash`                 | `/till`                                     |
| `/reports`              | `/accounting?tab=reports`                   |
| `/team`                 | `/team-and-payroll`                         |

## 4. Hub Tabs & Sections (9 Unified Hubs)

| Hub Route           | Container Source                                                                           | Detected Tab/Section Tokens                                 |
| ------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| `/invoices`         | `packages/ui/src/components/ui/invoices/containers/sales-hub-container.tsx`                |                                                             |
| `/warehouse`        | `packages/ui/src/components/ui/warehouse/containers/warehouse-tabs-container.tsx`          |                                                             |
| `/accounting`       | `packages/ui/src/components/ui/accounting/AccountingPage.tsx`                              | `books`, `treasury`, `reports`                              |
| `/customers`        | `packages/ui/src/components/ui/customers/containers/customers-hub-container.tsx`           |                                                             |
| `/till`             | `packages/ui/src/components/ui/till/containers/till-container.tsx`                         | `till`, `exchange`                                          |
| `/team-and-payroll` | `packages/ui/src/components/ui/team-and-payroll/containers/team-and-payroll-container.tsx` |                                                             |
| `/data-and-sync`    | `packages/ui/src/components/ui/data-and-sync/containers/data-hub-container.tsx`            | `overview`, `status`, `conflicts`, `migration`, `snapshots` |
| `/settings`         | `packages/ui/src/components/ui/settings/settings-hub-container.tsx`                        | `general`, `integrations`, `developers`, `marketplace`      |
| `/billing`          | `packages/ui/src/components/ui/billing/containers/billing-hub-container.tsx`               | `plan`, `money`, `wallet`, `referrals`                      |

## 5. Admin Portal Routes (`apps/admin/app/[lang]/`) — 27 routes

- `/[lang]/ai` (`apps/admin/app/[lang]/(admin)/ai/page.tsx`)
- `/[lang]/audit-logs` (`apps/admin/app/[lang]/(admin)/audit-logs/page.tsx`)
- `/[lang]/blog/[id]` (`apps/admin/app/[lang]/(admin)/blog/[id]/page.tsx`)
- `/[lang]/blog/new` (`apps/admin/app/[lang]/(admin)/blog/new/page.tsx`)
- `/[lang]/blog` (`apps/admin/app/[lang]/(admin)/blog/page.tsx`)
- `/[lang]/cms/globals` (`apps/admin/app/[lang]/(admin)/cms/globals/page.tsx`)
- `/[lang]/cms/media` (`apps/admin/app/[lang]/(admin)/cms/media/page.tsx`)
- `/[lang]/cms/pages/[id]` (`apps/admin/app/[lang]/(admin)/cms/pages/[id]/page.tsx`)
- `/[lang]/cms/pages/new` (`apps/admin/app/[lang]/(admin)/cms/pages/new/page.tsx`)
- `/[lang]/cms/pages` (`apps/admin/app/[lang]/(admin)/cms/pages/page.tsx`)
- `/[lang]/content` (`apps/admin/app/[lang]/(admin)/content/page.tsx`)
- `/[lang]/customers` (`apps/admin/app/[lang]/(admin)/customers/page.tsx`)
- `/[lang]/dashboard` (`apps/admin/app/[lang]/(admin)/dashboard/page.tsx`)
- `/[lang]/market` (`apps/admin/app/[lang]/(admin)/market/page.tsx`)
- `/[lang]/oauth-apps` (`apps/admin/app/[lang]/(admin)/oauth-apps/page.tsx`)
- `/[lang]/offline` (`apps/admin/app/[lang]/(admin)/offline/page.tsx`)
- `/[lang]/operations` (`apps/admin/app/[lang]/(admin)/operations/page.tsx`)
- `/[lang]/product` (`apps/admin/app/[lang]/(admin)/product/page.tsx`)
- `/[lang]/revenue` (`apps/admin/app/[lang]/(admin)/revenue/page.tsx`)
- `/[lang]/security` (`apps/admin/app/[lang]/(admin)/security/page.tsx`)
- `/[lang]/servers` (`apps/admin/app/[lang]/(admin)/servers/page.tsx`)
- `/[lang]/subscriptions` (`apps/admin/app/[lang]/(admin)/subscriptions/page.tsx`)
- `/[lang]/users` (`apps/admin/app/[lang]/(admin)/users/page.tsx`)
- `/[lang]/wallet` (`apps/admin/app/[lang]/(admin)/wallet/page.tsx`)
- `/[lang]/workspaces` (`apps/admin/app/[lang]/(admin)/workspaces/page.tsx`)
- `/[lang]/login` (`apps/admin/app/[lang]/login/page.tsx`)
- `/[lang]/wall` (`apps/admin/app/[lang]/wall/page.tsx`)

## 6. Desktop & Mobile Shell Architecture Parity

- **Desktop (`apps/desktop`):** Loads `@hisabche/app-shell/src/app/app.tsx` HashRouter (`73` route definitions incl. redirects), IPC handlers in `apps/desktop/electron/main/ipc/register.ts`, local SQLite + `@hisabche/local-engine` (`60` route modules).
- **Android Mobile (`apps/mobile`):** Single native WebView host (`apps/mobile/app/_layout.tsx` -> `apps/mobile/src/host/shell-webview.tsx`) rendering bundled `assets/shell/index.html` built from `@hisabche/app-shell`, backed by Expo SQLite + background outbox drain + hardware back button & NetInfo online/offline events.

## 7. Backend API Route Modules (`backend/src/routes/*.ts`) — 130 files

| Route File                                            | Imported in `backend/src/index.ts`? | Local-Engine Counterpart Files (60 total) |
| ----------------------------------------------------- | ----------------------------------- | ----------------------------------------- |
| `backend/src/routes/accounting.routes.ts`             | YES                                 | —                                         |
| `backend/src/routes/activity.routes.ts`               | YES                                 | —                                         |
| `backend/src/routes/admin-ai.routes.ts`               | YES                                 | —                                         |
| `backend/src/routes/admin-billing.routes.ts`          | YES                                 | —                                         |
| `backend/src/routes/admin-customers.routes.ts`        | YES                                 | —                                         |
| `backend/src/routes/admin-gateways.routes.ts`         | YES                                 | —                                         |
| `backend/src/routes/admin-infrastructure.routes.ts`   | YES                                 | —                                         |
| `backend/src/routes/admin-insights.routes.ts`         | YES                                 | —                                         |
| `backend/src/routes/admin-monitor.routes.ts`          | YES                                 | —                                         |
| `backend/src/routes/admin-offline.routes.ts`          | YES                                 | —                                         |
| `backend/src/routes/admin-ops.routes.ts`              | YES                                 | —                                         |
| `backend/src/routes/admin-secrets.routes.ts`          | YES                                 | —                                         |
| `backend/src/routes/admin-security.routes.ts`         | YES                                 | —                                         |
| `backend/src/routes/admin.routes.ts`                  | YES                                 | —                                         |
| `backend/src/routes/agriculture.routes.ts`            | YES                                 | —                                         |
| `backend/src/routes/ai-chat.routes.ts`                | YES                                 | —                                         |
| `backend/src/routes/ai-pipeline.routes.ts`            | YES                                 | —                                         |
| `backend/src/routes/ai.routes.ts`                     | YES                                 | —                                         |
| `backend/src/routes/analysis.routes.ts`               | YES                                 | —                                         |
| `backend/src/routes/analytics.routes.ts`              | YES                                 | —                                         |
| `backend/src/routes/appointment.routes.ts`            | YES                                 | —                                         |
| `backend/src/routes/attendance-device.routes.ts`      | YES                                 | —                                         |
| `backend/src/routes/attendance-link.routes.ts`        | YES                                 | —                                         |
| `backend/src/routes/attendance.routes.ts`             | YES                                 | —                                         |
| `backend/src/routes/audit.routes.ts`                  | YES                                 | —                                         |
| `backend/src/routes/auth.routes.ts`                   | YES                                 | —                                         |
| `backend/src/routes/automation.routes.ts`             | YES                                 | —                                         |
| `backend/src/routes/billing.routes.ts`                | YES                                 | —                                         |
| `backend/src/routes/blog.routes.ts`                   | YES                                 | —                                         |
| `backend/src/routes/branch.routes.ts`                 | YES                                 | —                                         |
| `backend/src/routes/campaigns.routes.ts`              | YES                                 | —                                         |
| `backend/src/routes/capacity.routes.ts`               | YES                                 | —                                         |
| `backend/src/routes/cloud-migration.routes.ts`        | YES                                 | —                                         |
| `backend/src/routes/cms.routes.ts`                    | YES                                 | —                                         |
| `backend/src/routes/compensation.routes.ts`           | YES                                 | —                                         |
| `backend/src/routes/conflict.routes.ts`               | YES                                 | —                                         |
| `backend/src/routes/contracts.routes.ts`              | YES                                 | —                                         |
| `backend/src/routes/crm.routes.ts`                    | YES                                 | —                                         |
| `backend/src/routes/currencies.routes.ts`             | YES                                 | —                                         |
| `backend/src/routes/custom-fields.routes.ts`          | YES                                 | —                                         |
| `backend/src/routes/custom-reports.routes.ts`         | YES                                 | —                                         |
| `backend/src/routes/customer-portal.routes.ts`        | YES                                 | —                                         |
| `backend/src/routes/customer-profile.routes.ts`       | YES                                 | —                                         |
| `backend/src/routes/customer.routes.ts`               | YES                                 | —                                         |
| `backend/src/routes/cycle-count.routes.ts`            | YES                                 | —                                         |
| `backend/src/routes/dashboard-kpis.routes.ts`         | YES                                 | —                                         |
| `backend/src/routes/database-ha.routes.ts`            | YES                                 | —                                         |
| `backend/src/routes/debug.routes.ts`                  | YES                                 | —                                         |
| `backend/src/routes/developer.routes.ts`              | YES                                 | —                                         |
| `backend/src/routes/email-otp.routes.ts`              | YES                                 | —                                         |
| `backend/src/routes/escalation.routes.ts`             | YES                                 | —                                         |
| `backend/src/routes/event.routes.ts`                  | YES                                 | —                                         |
| `backend/src/routes/exchange.routes.ts`               | YES                                 | —                                         |
| `backend/src/routes/finance-ops.routes.ts`            | YES                                 | —                                         |
| `backend/src/routes/financing.routes.ts`              | YES                                 | —                                         |
| `backend/src/routes/fitment.routes.ts`                | YES                                 | —                                         |
| `backend/src/routes/governance.routes.ts`             | YES                                 | —                                         |
| `backend/src/routes/guide-progress.routes.ts`         | YES                                 | —                                         |
| `backend/src/routes/human-resources.routes.ts`        | YES                                 | —                                         |
| `backend/src/routes/ingest.routes.ts`                 | YES                                 | —                                         |
| `backend/src/routes/installments.routes.ts`           | YES                                 | —                                         |
| `backend/src/routes/intelligence-forecast.routes.ts`  | YES                                 | —                                         |
| `backend/src/routes/intelligence.routes.ts`           | YES                                 | —                                         |
| `backend/src/routes/inventory-costing.routes.ts`      | YES                                 | —                                         |
| `backend/src/routes/inventory-insights.routes.ts`     | YES                                 | —                                         |
| `backend/src/routes/inventory-reservations.routes.ts` | YES                                 | —                                         |
| `backend/src/routes/invoice-pdf.routes.ts`            | YES                                 | —                                         |
| `backend/src/routes/invoice-public.routes.ts`         | YES                                 | —                                         |
| `backend/src/routes/invoice-return.routes.ts`         | YES                                 | —                                         |
| `backend/src/routes/invoice.routes.ts`                | YES                                 | —                                         |
| `backend/src/routes/late-fees.routes.ts`              | YES                                 | —                                         |
| `backend/src/routes/loyalty-credit.routes.ts`         | YES                                 | —                                         |
| `backend/src/routes/manufacturing.routes.ts`          | YES                                 | —                                         |
| `backend/src/routes/market-public.routes.ts`          | YES                                 | —                                         |
| `backend/src/routes/market.routes.ts`                 | YES                                 | —                                         |
| `backend/src/routes/marketplace.routes.ts`            | YES                                 | —                                         |
| `backend/src/routes/mcp.routes.ts`                    | YES                                 | —                                         |
| `backend/src/routes/metal-rates.routes.ts`            | YES                                 | —                                         |
| `backend/src/routes/migration.routes.ts`              | YES                                 | —                                         |
| `backend/src/routes/notes.routes.ts`                  | YES                                 | —                                         |
| `backend/src/routes/notification.routes.ts`           | YES                                 | —                                         |
| `backend/src/routes/oauth.routes.ts`                  | YES                                 | —                                         |
| `backend/src/routes/odata.routes.ts`                  | YES                                 | —                                         |
| `backend/src/routes/operations.routes.ts`             | YES                                 | —                                         |
| `backend/src/routes/order-deposit.routes.ts`          | YES                                 | —                                         |
| `backend/src/routes/orders.routes.ts`                 | YES                                 | —                                         |
| `backend/src/routes/package-credits.routes.ts`        | YES                                 | —                                         |
| `backend/src/routes/payment-webhook.routes.ts`        | YES                                 | —                                         |
| `backend/src/routes/payments.routes.ts`               | YES                                 | —                                         |
| `backend/src/routes/payroll-pdf.routes.ts`            | YES                                 | —                                         |
| `backend/src/routes/permission.routes.ts`             | YES                                 | —                                         |
| `backend/src/routes/personalization.routes.ts`        | YES                                 | —                                         |
| `backend/src/routes/pos.routes.ts`                    | YES                                 | —                                         |
| `backend/src/routes/price-lists.routes.ts`            | YES                                 | —                                         |
| `backend/src/routes/product-images.routes.ts`         | YES                                 | —                                         |
| `backend/src/routes/product-units.routes.ts`          | YES                                 | —                                         |
| `backend/src/routes/product.routes.ts`                | YES                                 | —                                         |
| `backend/src/routes/project.routes.ts`                | YES                                 | —                                         |
| `backend/src/routes/promotions.routes.ts`             | YES                                 | —                                         |
| `backend/src/routes/purchasing.routes.ts`             | YES                                 | —                                         |
| `backend/src/routes/quality.routes.ts`                | YES                                 | —                                         |
| `backend/src/routes/referral.routes.ts`               | YES                                 | —                                         |
| `backend/src/routes/repair.routes.ts`                 | YES                                 | —                                         |
| `backend/src/routes/roll-cutting.routes.ts`           | YES                                 | —                                         |
| `backend/src/routes/rules.routes.ts`                  | YES                                 | —                                         |
| `backend/src/routes/salon.routes.ts`                  | YES                                 | —                                         |
| `backend/src/routes/sandbox.routes.ts`                | YES                                 | —                                         |
| `backend/src/routes/saved-views.routes.ts`            | YES                                 | —                                         |
| `backend/src/routes/service-delivery.routes.ts`       | YES                                 | —                                         |
| `backend/src/routes/snapshots.routes.ts`              | YES                                 | —                                         |
| `backend/src/routes/storefront.routes.ts`             | YES                                 | —                                         |
| `backend/src/routes/supplier.routes.ts`               | YES                                 | —                                         |
| `backend/src/routes/sync-stream.routes.ts`            | YES                                 | —                                         |
| `backend/src/routes/sync.routes.ts`                   | YES                                 | —                                         |
| `backend/src/routes/system-metrics.routes.ts`         | YES                                 | —                                         |
| `backend/src/routes/tax.routes.ts`                    | YES                                 | —                                         |
| `backend/src/routes/transaction.routes.ts`            | YES                                 | —                                         |
| `backend/src/routes/translate.routes.ts`              | YES                                 | —                                         |
| `backend/src/routes/transport.routes.ts`              | YES                                 | —                                         |
| `backend/src/routes/units.routes.ts`                  | YES                                 | —                                         |
| `backend/src/routes/updates.routes.ts`                | YES                                 | —                                         |
| `backend/src/routes/user-state.routes.ts`             | YES                                 | —                                         |
| `backend/src/routes/variant.routes.ts`                | YES                                 | —                                         |
| `backend/src/routes/wallet.routes.ts`                 | YES                                 | —                                         |
| `backend/src/routes/warehouse-map.routes.ts`          | YES                                 | —                                         |
| `backend/src/routes/warehouse.routes.ts`              | YES                                 | —                                         |
| `backend/src/routes/warranty.routes.ts`               | YES                                 | —                                         |
| `backend/src/routes/workflow.routes.ts`               | YES                                 | —                                         |
| `backend/src/routes/workspace-profile.routes.ts`      | YES                                 | —                                         |
| `backend/src/routes/workspace.routes.ts`              | YES                                 | —                                         |

### Local-Engine Route Modules (`packages/local-engine/src/routes/*.ts`)

- `packages/local-engine/src/routes/accounting.ts`
- `packages/local-engine/src/routes/agriculture.ts`
- `packages/local-engine/src/routes/analysis.ts`
- `packages/local-engine/src/routes/approvals-local.ts`
- `packages/local-engine/src/routes/assets.ts`
- `packages/local-engine/src/routes/attendance.ts`
- `packages/local-engine/src/routes/backup.ts`
- `packages/local-engine/src/routes/batches.ts`
- `packages/local-engine/src/routes/bookings.ts`
- `packages/local-engine/src/routes/branches.ts`
- `packages/local-engine/src/routes/budgets.ts`
- `packages/local-engine/src/routes/contracts.ts`
- `packages/local-engine/src/routes/cost-layers.ts`
- `packages/local-engine/src/routes/costing.ts`
- `packages/local-engine/src/routes/courier-deliveries.ts`
- `packages/local-engine/src/routes/customers.ts`
- `packages/local-engine/src/routes/dashboard.ts`
- `packages/local-engine/src/routes/derived-id.ts`
- `packages/local-engine/src/routes/employees.ts`
- `packages/local-engine/src/routes/exchange-rates.ts`
- `packages/local-engine/src/routes/feed.ts`
- `packages/local-engine/src/routes/fitments.ts`
- `packages/local-engine/src/routes/fx-trade-drafts.ts`
- `packages/local-engine/src/routes/import.ts`
- `packages/local-engine/src/routes/insights.ts`
- `packages/local-engine/src/routes/installments.ts`
- `packages/local-engine/src/routes/invoice-returns.ts`
- `packages/local-engine/src/routes/invoices.ts`
- `packages/local-engine/src/routes/local-ledger.ts`
- `packages/local-engine/src/routes/manufacturing-local.ts`
- `packages/local-engine/src/routes/me.ts`
- `packages/local-engine/src/routes/metal-rates.ts`
- `packages/local-engine/src/routes/order-deposits.ts`
- `packages/local-engine/src/routes/package-allocation.ts`
- `packages/local-engine/src/routes/package-credits.ts`
- `packages/local-engine/src/routes/payments.ts`
- `packages/local-engine/src/routes/payroll.ts`
- `packages/local-engine/src/routes/people-common.ts`
- `packages/local-engine/src/routes/pricing.ts`
- `packages/local-engine/src/routes/products.ts`
- `packages/local-engine/src/routes/projects.ts`
- `packages/local-engine/src/routes/purchasing.ts`
- `packages/local-engine/src/routes/report-sources.ts`
- `packages/local-engine/src/routes/reports.ts`
- `packages/local-engine/src/routes/rolls.ts`
- `packages/local-engine/src/routes/sales-orders.ts`
- `packages/local-engine/src/routes/serials.ts`
- `packages/local-engine/src/routes/service-delivery.ts`
- `packages/local-engine/src/routes/shelves.ts`
- `packages/local-engine/src/routes/stock-insights.ts`
- `packages/local-engine/src/routes/table-service.ts`
- `packages/local-engine/src/routes/tax.ts`
- `packages/local-engine/src/routes/till.ts`
- `packages/local-engine/src/routes/transfers.ts`
- `packages/local-engine/src/routes/units.ts`
- `packages/local-engine/src/routes/variants.ts`
- `packages/local-engine/src/routes/warehouses.ts`
- `packages/local-engine/src/routes/warranties.ts`
- `packages/local-engine/src/routes/workspace-profile.ts`
- `packages/local-engine/src/routes/workspace.ts`
