# HISABCHE — COMPLETE PRODUCT, ARCHITECTURE & INDUSTRY WORKFLOW IMPLEMENTATION

## Master Execution Prompt v11.0 — 67 Industries · 60 Architectures · 20 Shared Engines · Unified Online/Offline UX

## 0.1 PHASE A — Write the plan into the repo FIRST (before product code)

**Execution mode:** Source-driven, implementation-first, run-to-completion  
**Product:** Hisabche — Offline-First Business Operating System  
**Platforms:** Web, Android, Windows Desktop  
**Primary languages:** fa-IR, fa-AF, en  
**Architecture target:** One shared business system, one domain model, one local-first engine, one synchronization protocol, one permission system, industry-specific composition.

---

# 0.2 YOUR ROLE AND THE REQUIRED OUTCOME

Act as the principal software architect, senior full-stack engineer, domain specialist, product designer, UX architect, database engineer, security engineer, and QA lead responsible for completing Hisabche.

Your responsibility is to implement the complete product experience described in this specification inside the EXISTING Hisabche repository.

This is not a greenfield project.

Hisabche already contains application routes, UI components, backend endpoints, domain modules, local database infrastructure, synchronization, permissions, industry configuration, financial logic, and other shared systems.

You MUST inspect the actual repository and extend the existing implementation.

The objective is to achieve:

- One coherent business operating system for 67 industries.
- A complete and consistent user journey from registration to daily business operations.
- Industry-specific dashboards, navigation, forms, workflows, and actions.
- All 60 architecture decisions integrated into the existing platform.
- Ten shared ERP engine families, composed according to industry needs.
- Ten customer-facing engagement engine families, configurable by each workspace owner.
- Identical business rules and operational semantics across Android and Windows.
- Local-first functionality with reliable server synchronization.
- Safe transfer from offline/local operation to online/synchronized operation.
- Complete owner and subordinate permission management.
- A clean, compact, professional, responsive UI.
- Functional routes, tabs, subtabs, buttons, forms, actions, APIs, and local-engine operations.
- Evidence-backed verification of real workflows.

**Do not interpret completion as creating documentation, adding navigation links, or rendering attractive mock screens. The actual user workflows must work end-to-end.**

## 0.3 Definition of success

A feature is complete only when all relevant layers work:

1. The feature is discoverable in the correct industry and user context.
2. Its navigation and route resolve correctly.
3. Its UI has real data and correct loading, empty, success, and error states.
4. Its forms validate correctly.
5. Its buttons execute real actions.
6. Its backend authorization is enforced.
7. Its domain rules are correct.
8. Its local operation works when allowed.
9. Its synchronization behavior is correct.
10. Its audit and history behavior is correct.
11. Its permissions are configurable.
12. Its tests demonstrate the behavior.

A visible button with no functional handler is not complete.

A working API with no usable UI is not complete.

A UI that works online but silently fails offline is not complete when offline support is required.

A capability shown in an industry profile is not proof that its workflow works.

---

# 1. NON-NEGOTIABLE REPOSITORY RULES

## 1.4 Inspect before editing

Start by examining the repository itself.

Do not trust old audit reports, architecture documents, generated status tables, previous AI responses, or assumptions about implementation.

The source code is the authority.

Inspect at minimum:

- Root workspace configuration.
- `apps/web`.
- `apps/mobile`.
- `apps/desktop`.
- Fastify backend and API route registration.
- `packages/local-engine`.
- Existing domain packages.
- Existing UI packages.
- Existing authentication and authorization.
- Existing industry registry.
- Existing capability resolver.
- Existing RBAC and workspace permission system.
- Existing financial ledger and accounting logic.
- Existing inventory and costing logic.
- Existing booking and scheduling functionality.
- Existing customer and CRM functionality.
- Existing notification and outbox infrastructure.
- Existing print and document infrastructure.
- Existing attachment and file storage.
- Existing local database schemas and migrations.
- Existing tests and E2E infrastructure.
- Existing i18n and design tokens.

Use CLI-first inspection:

```bash
git status --short
git log -5 --oneline
tree -L 3
rg -n "industry|capability|permission|outbox|sync|booking|ledger|inventory" .
```

Use focused searches instead of dumping the entire repository.

Read the relevant source files before changing them.

Never overwrite or discard user changes.

## 1.5 Existing systems are canonical

The following are existing systems to inspect and reuse. Their presence must be verified in source:

- Local Engine.
- Local repositories and database adapters.
- Transactional Outbox.
- Sync protocol.
- Sync Center.
- Cursor synchronization.
- Conflict handling.
- Device identity and trust.
- Industry Registry.
- Capability Resolver.
- Permission and RBAC system.
- Workspace membership.
- Financial Ledger.
- Accounting and journal entries.
- Inventory and costing.
- Customer records.
- Booking and scheduling.
- Notification delivery.
- Attachments.
- Printing.
- Backup and restore.
- Audit history.

Do not create a second implementation of any existing responsibility.

Forbidden without an evidence-backed architectural decision:

- A second synchronization engine.
- A second Outbox.
- A second capability resolver.
- A second industry registry.
- A second permission engine.
- A second financial ledger.
- A second inventory engine.
- A second booking engine.
- A second customer identity system.
- A second notification queue.
- A second ORM.
- A parallel repository architecture.
- Duplicate domain models with different meanings.

If an existing module is incomplete, extend it.

If it is incorrectly designed, repair it with the smallest safe change.

If an existing abstraction is already correct, reuse it without refactoring it unnecessarily.

## 1.6 Technology restrictions

Preserve the current stack and pinned compatibility requirements.

- Turborepo.
- Next.js and React versions already pinned.
- Fastify.
- PostgreSQL and Supabase.
- Drizzle.
- Existing WatermelonDB/SQLite architecture.
- TanStack Query.
- Zustand.
- Zod.
- Existing shared UI packages.
- Existing Electron architecture.
- Existing Expo and React Native versions.

Do not upgrade Expo or React Native.

Do not enable React Native New Architecture.

Do not introduce Prisma, Redis, or another ORM.

Do not replace working infrastructure because a new library looks attractive.

## 1.7 Code quality

Mandatory:

- Strict TypeScript.
- No `any`.
- No `@ts-ignore`.
- No `eslint-disable`.
- No unsafe type assertions to bypass validation.
- No duplicated business logic.
- No hidden fallback to fake data.
- No hardcoded UI colors.
- No hardcoded user-facing strings.
- No direct database access from presentation components.
- No business calculations inside React components.
- No unvalidated external payloads.
- No authorization based only on client-side state.
- No silent swallowing of errors.
- No arbitrary local/server state overwrites.

Keep functions small and focused. Prefer functions under 20 lines where practical, without creating meaningless one-line abstractions.

Use existing shared components from `packages/ui` and established package boundaries.

## 1.8 Git, deployment, and database safety

- Do not commit.
- Do not push.
- Do not deploy.
- Do not modify production data.
- Do not run destructive production SQL.
- Do not read or expose `.env` files or secrets.
- Do not print access tokens, private keys, credentials, or customer data.
- Do not execute destructive Git commands.
- Do not silently reset user modifications.

Database changes must be backward-compatible.

For this task, follow the repository's migration safety convention:

- Migration proposal: `docs/*-migration.sql`.
- Verification SQL: `docs/VERIFY-*.sql`.
- Real PostgreSQL integration tests: `*.pg.test.ts`.
- Use a disposable local PostgreSQL database for execution.
- Never execute unapproved production DDL.

If a business/legal decision genuinely requires owner input, record `NEEDS_OWNER_DECISION` and continue with independent work.

Do not use it as an excuse to stop the project.

---

# 2. SOURCE DOCUMENTS AND PRODUCT REQUIREMENTS

Inspect and preserve the relevant source materials already available in the repository.

Expected architecture inputs may include:

```text
docs/architecture/inputs/
  ARCH-60.md
  INDUSTRY-67-TABLE.md
  ENGINES-10x67.md
  ENGAGEMENT-10x67.md
  INDUSTRY-67-V2-SPEC.md
  AUDIT-CONFIRMED.md
```

Also inspect:

- Existing industry profile definitions.
- Existing route inventory.
- Existing backend route inventory.
- Existing UI inventory.
- Existing architecture decisions.
- Existing product and UX specifications.
- Existing self-service onboarding and trial specifications.
- Existing Sync and Local Engine documentation.

If an expected file does not exist, search for its equivalent before creating anything.

Do not fabricate missing source documents.

## 2.1 Preserve the complete 60-architecture scope

The target architecture contains three groups:

| Architecture group                                                     |  Count | Responsibility                         |
| ---------------------------------------------------------------------- | -----: | -------------------------------------- |
| Local-first, synchronization, data integrity and financial correctness |     20 | Shared Android/Windows operating model |
| Device security, offline resilience, recovery and precision            |     20 | Reliable and secure local operation    |
| Booking, customer self-service and industry extensibility              |     20 | Customer and industry workflows        |
| **Total**                                                              | **60** | One coherent platform                  |

The 60 architectures are design decisions and behavior contracts, not 60 new software modules.

For every architecture:

1. Find the existing implementation.
2. Identify its actual source files and functions.
3. Identify its dependencies.
4. Determine whether it is complete, partial, missing, unsafe, or not applicable.
5. Implement only the real gap.
6. Add tests proving its behavior.
7. Update the architecture documentation.

Never assume an architecture is complete merely because a similarly named module exists.

---

# 3. PRODUCT ARCHITECTURE: ONE PLATFORM, 67 INDUSTRY COMPOSITIONS

## 3.1 The central product principle

Hisabche must not become 67 independent applications.

It must be:

**One shared platform + configurable industry profiles + composable capabilities + role-aware UX.**

The following must be shared wherever domain semantics are shared:

- Authentication.
- Workspace management.
- Customers.
- Products and services.
- Sales.
- Invoices.
- Purchases.
- Inventory.
- Accounting.
- Cash.
- Employees.
- Notifications.
- Reports.
- Sync.
- Settings.
- Permissions.
- Attachments.
- Printing.
- Audit history.
- Public customer access.

Industry differences must be represented through configuration, capabilities, domain extensions, and workflow composition.

## 3.2 Industry profile contract

Each industry profile must define:

```text
industry_key
display_name
description
default_navigation
enabled_capabilities
optional_capabilities
restricted_capabilities
dashboard_widgets
workflow_definitions
entity_extensions
form_definitions
document_templates
report_definitions
booking_policy
offline_policy
role_presets
permission_requirements
customer_engagement_settings
industry_specific_actions
validation_rules
```

Use the existing Industry Registry and Capability Resolver.

Do not build another registry.

The profile must not grant authorization.

A requested capability is not permission.

The backend must independently enforce user, workspace, role, capability, resource, and business-state restrictions.

## 3.3 Capability visibility decision

A feature can be visible only if all applicable conditions are satisfied:

```text
Industry supports capability
AND workspace enabled capability
AND user role has permission
AND subscription/trial policy allows it
AND required dependencies are satisfied
AND platform supports the operation
```

If a feature is unavailable:

- Hide it by default when irrelevant.
- If the user needs to understand why it is unavailable, show a clear explanation in the appropriate configuration context.
- Never show a large collection of disabled buttons to ordinary users.
- Never make a feature appear functional when it is not.

---

# 4. COMPLETE USER JOURNEY AND APPLICATION WORKFLOW

Implement the entire user journey, not isolated pages.

## 4.1 Registration and account creation

Expected journey:

```text
Public Landing
  → Registration
  → Authentication
  → Account Verification
  → Workspace Discovery
  → Workspace Creation or Invitation Acceptance
  → Industry Selection
  → Business Identity
  → Currency and Locale
  → Initial Business Configuration
  → Owner Setup
  → Trial Activation
  → Guided Onboarding
  → Industry Dashboard
```

Requirements:

- New registration must enter the existing self-service lifecycle.
- Trial activation must use the existing configurable trial system.
- Do not hardcode trial duration.
- A newly registered user with zero workspaces must not be sent to a normal business dashboard.
- A user invited into a workspace must follow the invitation flow.
- A user with multiple workspaces must have a clear workspace selection path.
- Repeated refreshes must not lose onboarding progress.
- Failed onboarding steps must be resumable.
- No duplicate workspace creation from repeated requests.

## 4.2 Workspace onboarding

The onboarding must be industry-aware.

Common steps:

1. Business name and identity.
2. Country, timezone, locale, and currency.
3. Industry selection.
4. Branch configuration.
5. Business hours.
6. Initial roles and staff.
7. Products or services.
8. Customers and suppliers, when relevant.
9. Opening balances, if supported and correctly authorized.
10. Printing configuration.
11. Offline device setup.
12. Public customer features.
13. Owner review and completion.

Do not force irrelevant steps.

Examples:

- A consulting business should not be forced to create a warehouse.
- A grocery store should not be forced to configure appointment scheduling.
- A clinic must not expose patient-sensitive fields to ordinary customer workflows.
- A transport business should configure vehicles and routes where applicable.
- A jewellery business must configure weight and purity semantics.

Each step must have:

- Validation.
- Save and resume.
- Back/next.
- Progress.
- Permission checks.
- Error handling.
- Offline behavior where supported.
- Completion state.
- Audit trail where appropriate.

## 4.3 Guided onboarding and contextual product education

Build on the existing onboarding/guide infrastructure.

The guide must:

- Be localized in fa-IR, fa-AF, and en.
- Explain the actual page or feature currently being used.
- Use small, non-blocking guidance cards.
- Avoid full-screen tutorials for routine operations.
- Allow users to close a guide.
- Persist completed and dismissed states.
- Resume incomplete guides.
- Avoid repeatedly showing completed guidance.
- Respect role and industry.
- Never introduce a second tutorial state system.

Example:

```text
First visit to Sales:
  Explain how to create a sale.
  Explain customer selection.
  Explain product selection.
  Explain payment and finalization.
  Explain offline pending-sync state.
```

Guidance must be contextual, not a generic sequence unrelated to the current page.

## 4.4 Trial and subscription lifecycle

Use the existing trial and subscription infrastructure.

During an active trial:

- Features included in the trial are usable.
- Trial status is visible without obstructing work.
- The owner can view plan information.
- The user can continue operating normally.

At expiry:

- Display a clear centered expiry modal.
- Provide the existing billing/payment request path.
- Preserve business data.
- Preserve backup/export access.
- Preserve account, billing, and sign-out access.
- Lock only operational functionality according to the existing subscription policy.
- Never delete data because a trial expired.

After approval or verified payment:

- Activate the existing entitlement.
- Update the workspace state.
- Notify the owner.
- Display the appropriate online or offline activation experience.
- Do not fabricate payment verification.

## 4.5 Daily operation

After onboarding:

```text
Industry Dashboard
  → Primary Business Action
  → Operational Workflow
  → Financial/Inventory/Resource Effects
  → Customer Communication
  → Sync and Audit
  → Reporting
```

The dashboard must show useful, real, permission-filtered data.

It must not be a decorative grid of unrelated KPI cards.

## 4.6 End-of-day and operational close

Where applicable:

- Cashier shift closing.
- Cash reconciliation.
- Inventory discrepancies.
- Outstanding orders.
- Pending approvals.
- Unsent Outbox operations.
- Pending attachments.
- Delayed notifications.
- Unresolved conflicts.
- Operational warnings.
- Daily reports.

Never finalize an accounting period or shift without the required validation and permissions.

---

# 5. CANONICAL ROUTE AND NAVIGATION CONTRACT

Do not blindly create new routes.

First inventory the real existing routes and map the logical route families below to them.

Preserve existing URL contracts unless there is a clear, documented migration requirement.

The following is the target product route map, not an instruction to create duplicate pages.

## 5.1 Public routes

| Logical route       | Purpose                  | Important actions                             |
| ------------------- | ------------------------ | --------------------------------------------- |
| `/`                 | Public landing           | Register, sign in, learn about product        |
| `/register`         | Account creation         | Create account                                |
| `/login`            | Authentication           | Sign in, recovery                             |
| `/verify`           | Verification             | Verify identity                               |
| `/invite/[token]`   | Workspace invitation     | Accept or reject                              |
| `/public/[token]`   | Public business link     | View allowed public content                   |
| `/booking/[token]`  | Customer booking journey | Select service/resource/time, request booking |
| `/track/[token]`    | Customer status tracking | View permitted status                         |
| `/quote/[token]`    | Public quotation         | Review, approve, reject                       |
| `/approval/[token]` | Visual approval          | Review evidence and approve                   |
| `/portal/[token]`   | Customer portal          | View permitted customer records               |

Every public route must be independently authorized and privacy-safe.

Never expose internal workspace repositories through a public endpoint.

## 5.2 Authenticated application routes

Map these logical route families to existing routes:

| Route family     | Purpose                 | Main tabs/subsections                             |
| ---------------- | ----------------------- | ------------------------------------------------- |
| `/dashboard`     | Industry-aware overview | Overview, activity, alerts, widgets               |
| `/sales`         | Sales and POS           | New sale, history, returns, shifts                |
| `/invoices`      | Invoice lifecycle       | All, drafts, issued, overdue, paid, cancelled     |
| `/customers`     | Customer management     | Directory, segments, balances, activity           |
| `/products`      | Product/service catalog | Items, categories, variants, pricing              |
| `/inventory`     | Stock management        | Overview, movements, batches, transfers, counts   |
| `/purchases`     | Procurement             | Requests, suppliers, orders, receipts, returns    |
| `/bookings`      | Reservations            | Calendar, list, resources, policies, waiting list |
| `/operations`    | Industry workflows      | Active jobs, queues, schedules, tasks             |
| `/accounting`    | Financial records       | Ledger, journal, receivables, payables, periods   |
| `/cash`          | Cash and till           | Cashbook, shifts, exchange where authorized       |
| `/reports`       | Reporting               | Sales, finance, stock, customers, operations      |
| `/employees`     | Workforce               | Staff, roles, shifts, attendance, payroll         |
| `/notifications` | Notification center     | Inbox, sent, failed, preferences                  |
| `/sync-center`   | Local-first state       | Queue, conflicts, devices, transfer, diagnostics  |
| `/settings`      | Workspace configuration | Business, branches, roles, capabilities, devices  |

Use contextual subtabs rather than creating dozens of top-level sidebar items.

## 5.3 Owner Control Center

The owner needs a dedicated configuration experience, integrated with existing settings and permissions.

Sections:

- Business profile.
- Industry configuration.
- Branches.
- Users and invitations.
- Roles and permissions.
- Capability settings.
- Customer engagement settings.
- Booking policies.
- Financial controls.
- Inventory rules.
- Document and print templates.
- Notifications.
- Device trust.
- Offline policy.
- Sync and backup.
- Subscription and billing.
- Audit history.

Do not expose every configuration option to ordinary employees.

## 5.4 Route inventory and route completion

For every existing route, document:

```text
route_id
route_path
route_owner
industry_scope
required_capabilities
required_permissions
layout
page_components
tabs
subtabs
filters
forms
fields
buttons
action_handlers
backend_endpoints
local_engine_operations
offline_policy
data_dependencies
empty_state
loading_state
error_state
success_state
audit_events
tests
```

Each UI button must map to a real action contract.

---

# 6. UI/UX DESIGN SYSTEM AND INFORMATION ARCHITECTURE

## 6.1 Design objective

Hisabche should look and feel like a mature business product.

Design direction:

- Professional.
- Compact.
- Calm.
- Clear.
- Information-dense but not crowded.
- Fast to operate.
- Consistent.
- Accessible.
- RTL-first.
- Mobile-friendly.
- Suitable for weak internet and low-end devices.

Use strong information hierarchy and restrained visual styling.

Do not use generic AI-generated dashboard patterns.

Do not add unnecessary gradients, glass effects, giant cards, decorative icons, or oversized empty spaces.

## 6.2 Global navigation rules

Desktop:

- Use a compact sidebar.
- Display only the most important modules.
- Use meaningful grouping.
- Support collapse where the existing layout allows it.
- Keep owner-only configuration separate from daily operations.
- Use contextual breadcrumbs where useful.

Mobile:

- Use a compact primary navigation with approximately 4–5 frequent destinations.
- Put less frequent destinations in a drawer or secondary navigation.
- Keep primary business actions reachable.
- Avoid desktop-style dense sidebars.

Do not show all 20 engines as separate navigation items.

Do not show all capabilities in the sidebar.

## 6.3 UI density contract

These are product design constraints, not arbitrary visual suggestions.

| Element                   | Target                                           |
| ------------------------- | ------------------------------------------------ |
| Main sidebar destinations | Approximately 8–12                               |
| Primary CTA per page      | One                                              |
| Visible secondary actions | Approximately 2–4                                |
| Other actions             | Contextual menu or detail view                   |
| Dashboard KPI cards       | Usually 4–6 maximum                              |
| Mobile KPI cards          | Usually 2–3                                      |
| Tabs per page             | Preferably 5–7 maximum                           |
| Subtabs                   | Only when information architecture requires them |
| Desktop target viewport   | 1366×768                                         |
| Main operational content  | Should remain usable without excessive scrolling |

A page that requires the user to scroll through oversized KPI cards before reaching its main operation must be redesigned.

Use compact tables, meaningful filters, expandable details, and progressive disclosure.

## 6.4 Page composition

A standard page should follow this hierarchy:

```text
Page Header
  - Title
  - Context / short description
  - Primary action
  - Secondary actions

Optional KPI / Status Summary
  - Only meaningful metrics

Primary Navigation / Tabs
  - Relevant sections only

Filters / Search
  - Contextual filters

Main Content
  - Table, board, calendar, form, or workflow

Contextual Details
  - Drawer, modal, side panel, or detail route

Feedback
  - Loading, empty, success, error, offline, pending-sync
```

Do not force every page into the same layout if the workflow requires a different composition.

Examples:

- POS needs speed and minimal distractions.
- Calendar needs a time-oriented layout.
- Inventory needs a dense table and stock context.
- Jewellery requires dual monetary and weight balances.
- Restaurant needs table and kitchen workflow views.
- Repair operations need a work-order queue and status lifecycle.
- Transport requires routes, vehicles, trips, and delivery status.

## 6.5 Component rules

Reuse shared UI primitives.

Prefer:

- DataTable.
- FilterBar.
- SearchableSelect.
- StatusBadge.
- SummaryStrip.
- DetailDrawer.
- ConfirmDialog.
- FormSection.
- EmptyState.
- InlineError.
- PermissionGate.
- SyncStateIndicator.
- AuditTimeline.
- PrintPreview.
- ResponsiveActionMenu.

Do not duplicate equivalent components across pages.

Do not create a new component when an existing shared component already supports the required behavior.

## 6.6 Design tokens and internationalization

All colors must use existing design tokens.

All user-visible text must use localization keys.

Support:

- fa-IR.
- fa-AF.
- en.

Requirements:

- RTL and LTR correctness.
- CSS logical properties.
- Correct mixed-language rendering.
- Correct number and currency formatting.
- Locale-aware dates and time.
- Accessible labels.
- Keyboard navigation.
- Proper focus management.
- No clipped dialogs.
- No horizontal overflow.
- No hardcoded Persian or English labels inside components.

---

# 7. INDUSTRY-SPECIFIC UI AND WORKFLOW REQUIREMENTS

All 67 industry profiles must receive a real workflow definition.

Do not merely change the dashboard title.

For each industry, create a complete composition containing:

1. Default navigation.
2. Dashboard widgets.
3. Main operational workflow.
4. Relevant shared modules.
5. Industry-specific tabs and subtabs.
6. Industry-specific forms and fields.
7. Primary actions.
8. Secondary actions.
9. Required permissions.
10. Financial effects.
11. Inventory/resource effects.
12. Booking or scheduling behavior where relevant.
13. Customer-facing capabilities.
14. Offline policy.
15. Reports.
16. Printing and documents.
17. Empty/loading/error states.
18. Tests proving relevant capabilities.
19. Negative tests proving irrelevant capabilities are absent.

## 7.1 The 67 industry profiles

Use the exact existing industry keys and names from the source repository and source documents.

Do not rename keys casually.

The following industry scope must be covered:

|   # | Industry             | Required domain specialization                                                               |
| --: | -------------------- | -------------------------------------------------------------------------------------------- |
|   1 | `retail`             | POS, barcode, shelf pricing, returns, cashier shifts, product reservation                    |
|   2 | `wholesale`          | Tiered pricing, credit limits, bulk orders, receivables, supplier orders                     |
|   3 | `grocery`            | Product units, weighted barcode, expiry when enabled, shelf replenishment                    |
|   4 | `bakery`             | Recipes, production batches, flour consumption, waste, pre-orders                            |
|   5 | `butcher`            | Carcass intake, joint-cost allocation, cutting, bone waste, scale labels                     |
|   6 | `restaurant`         | Tables, menu, modifiers, KDS, split bills, reservations                                      |
|   7 | `cafe`               | Drink modifiers, recipe costing, barista workflow, loyalty                                   |
|   8 | `fruitVegetable`     | Gross/tare/net weight, grading, daily waste, commission                                      |
|   9 | `dairy`              | FEFO, density conversion, reusable containers, recurring delivery                            |
|  10 | `nuts`               | Weight-based sales, mixes, precision, custom-amount sales                                    |
|  11 | `spices`             | Bulk-to-package conversion, grinding loss, batch and expiry                                  |
|  12 | `jewellery`          | Metal weight, purity, dual balances, KYC restrictions, gold pricing                          |
|  13 | `watches`            | Serial tracking, warranty, repairs, authenticity                                             |
|  14 | `currencyExchange`   | Multi-currency till, rates, spread validation, KYC, online-only execution                    |
|  15 | `clothing`           | Size/color variants, bundle splitting, exchange, branch availability                         |
|  16 | `fabric`             | Meter-based sales, dye lots, remnants, cutting                                               |
|  17 | `fabricRoll`         | Roll tracking, roll/meter balances, packing lists, reservations                              |
|  18 | `shoes`              | Size/color matrix, pairs, carton splitting, size alternatives                                |
|  19 | `carpet`             | Unique carpet identity, dimensions, area, installment/cheque workflows                       |
|  20 | `tailoring`          | Customer measurements, customer-owned fabric, deposits, production stages                    |
|  21 | `mobilePhones`       | IMEI1/IMEI2, serials, warranty, used-device ownership records                                |
|  22 | `computers`          | Serial tracking, hardware specifications, upgrades, diagnostic reports                       |
|  23 | `computerComponents` | Compatibility, component bundles, assembly quotation                                         |
|  24 | `electronics`        | Serial tracking, warranty, installation work orders                                          |
|  25 | `itServices`         | SLA, projects, tickets, timesheets, billable time                                            |
|  26 | `hardware`           | Product units, weight reconciliation, cutting fees, steel references                         |
|  27 | `buildingMaterials`  | Bulk units, weighbridge, transport cost, staged delivery                                     |
|  28 | `paint`              | Color codes, formula cards, base paint and pigment consumption                               |
|  29 | `timber`             | Volume calculations, cutting plans, saw waste                                                |
|  30 | `glass`              | Dimensions, area, minimum charge, installation and breakage                                  |
|  31 | `construction`       | Project costing, budgets, progress billing, site expenses                                    |
|  32 | `manufacturing`      | Versioned BOM, WIP, quality control, MRP and production capacity                             |
|  33 | `autoParts`          | OEM lookup, fitment, cross-reference, brand-specific costing                                 |
|  34 | `carDealer`          | VIN, consignment, vehicle costs, trade-in, reservation                                       |
|  35 | `mechanic`           | Work orders, technicians, service bays, parts, labor, service reminders                      |
|  36 | `fuel`               | Tank reconciliation, pump meters, shift closing, fuel coupons                                |
|  37 | `furniture`          | Configurable variants, custom manufacturing, deposits, delivery                              |
|  38 | `kitchenware`        | Product catalog, sets, variants, barcode, warranty where applicable                          |
|  39 | `homeAppliances`     | Serial numbers, warranty, installation, delivery                                             |
|  40 | `stationery`         | Fast POS, units, bundles, school/office recurring orders                                     |
|  41 | `toys`               | Age/category classification, variants, bundles, seasonal demand                              |
|  42 | `giftShop`           | Gift cards, personalized messages, engraving, occasion orders                                |
|  43 | `pharmacy`           | Batch/expiry, restricted permissions, prescription-related controls where legally applicable |
|  44 | `cosmetics`          | Batch/expiry where relevant, shades, brands, promotions                                      |
|  45 | `healthClinic`       | Practitioners, rooms, appointments, restricted clinical information                          |
|  46 | `barber`             | Staff schedules, chairs, service duration, walk-ins, appointments                            |
|  47 | `beautySalon`        | Staff, chairs, service packages, appointments, deposits                                      |
|  48 | `optician`           | Frame catalog, prescriptions, lenses, fitting, lab workflow                                  |
|  49 | `agriculture`        | Seasonal production, harvest, field costs, equipment, buyer contracts                        |
|  50 | `livestock`          | Animal groups, feed, production, veterinary records, mortality                               |
|  51 | `seedsFertilizer`    | Seasonal kits, batch/expiry, supplier comparison, safe stock handling                        |
|  52 | `flowers`            | Perishable stock, subscriptions, delivery routes, occasion demand                            |
|  53 | `transport`          | Vehicles, drivers, trips, routes, fleet maintenance                                          |
|  54 | `freightTransport`   | Cargo, weight/volume, freight pricing, waybills, claims                                      |
|  55 | `passengerTransport` | Routes, trips, seat inventory, tickets, cancellation                                         |
|  56 | `courier`            | Parcels, zones, dispatch, proof of delivery, COD reconciliation                              |
|  57 | `travelAgency`       | Tours, flights/hotels where integrated, packages, visa documents                             |
|  58 | `realEstate`         | Property listings, visits, contracts, commissions, document vault                            |
|  59 | `printing`           | Print jobs, materials, quantities, machine scheduling, waste                                 |
|  60 | `photography`        | Sessions, shoots, editing revisions, delivery, copyright consent                             |
|  61 | `education`          | Courses, classes, teachers, attendance, tuition, student credits                             |
|  62 | `laundry`            | Garment intake, damage evidence, cleaning stages, delivery                                   |
|  63 | `repairs`            | Repair intake, diagnosis, parts, labor, warranty, rework                                     |
|  64 | `wedding`            | Event dates, halls, vendors, deposits, budgets, schedules                                    |
|  65 | `security`           | Contracts, sites, guards, shifts, patrols, equipment                                         |
|  66 | `consulting`         | Retainers, projects, billable time, milestones, deliverables                                 |
|  67 | `other`              | Configurable general business workflow using only selected capabilities                      |

The table is a scope checklist, not permission to invent unsupported domain behavior.

For every profile, preserve the original source's detailed requirements and existing industry-specific ideas.

## 7.2 Industry-specific UX examples

### Jewellery

Dashboard:

- Monetary balance.
- Metal weight balance.
- Metal purity distribution.
- Daily weight movement.
- Pending approvals.
- Unsettled customer balances.

Tabs:

- Overview.
- Sales.
- Purchases.
- Metal inventory.
- Weights and purity.
- Customers.
- Accounting.
- Reports.

Actions:

- New jewellery sale.
- Record metal purchase.
- Convert purity.
- Register customer-owned metal.
- Transfer metal between branches.
- Review weight discrepancy.

Never combine weight profit with monetary profit.

### Restaurant

Dashboard:

- Occupied tables.
- Available tables.
- Active orders.
- Kitchen delays.
- Reservations.
- Daily sales.

Tabs:

- Floor.
- Orders.
- Kitchen.
- Menu.
- Reservations.
- Customers.
- Reports.

Actions:

- Open table.
- Add item.
- Send to kitchen.
- Split bill.
- Transfer table.
- Close order.
- Reserve table.

The kitchen state must be connected to the real order lifecycle.

### Mechanic

Dashboard:

- Vehicles waiting.
- Work in progress.
- Jobs awaiting approval.
- Parts shortages.
- Completed jobs.
- Technician workload.

Tabs:

- Work queue.
- Work orders.
- Vehicles.
- Technicians.
- Service bays.
- Parts.
- Customers.
- Reports.

Actions:

- Register vehicle.
- Open work order.
- Record diagnosis.
- Request customer approval.
- Allocate technician and bay.
- Consume parts.
- Record labor.
- Complete job.
- Create invoice.

### Pharmacy

Dashboard:

- Expiring batches.
- Low stock.
- Restricted actions requiring approval.
- Sales summary.

Tabs:

- POS.
- Products.
- Batches.
- Expiry.
- Suppliers.
- Customers, where legally appropriate.
- Reports.

Actions must respect pharmacy-specific permissions and applicable legal restrictions.

Never assume a normal retail permission is sufficient for sensitive pharmacy operations.

### Education

Dashboard:

- Active classes.
- Today's sessions.
- Attendance.
- Tuition balances.
- Upcoming enrollments.

Tabs:

- Students.
- Courses.
- Classes.
- Teachers.
- Attendance.
- Payments.
- Reports.

Actions:

- Enroll student.
- Schedule class.
- Record attendance.
- Reschedule session.
- Record payment.
- Issue permitted documents.

### Laundry

Dashboard:

- Garments received.
- In cleaning.
- Ready for pickup.
- Delayed orders.
- Delivery queue.

Tabs:

- Intake.
- Processing.
- Quality check.
- Ready.
- Delivery.
- Customers.
- Reports.

Actions:

- Receive garment.
- Photograph pre-existing damage.
- Tag items.
- Move to cleaning stage.
- Record quality check.
- Notify customer.
- Complete delivery.

These examples establish the expected depth. Apply the same level of domain specificity to all 67 industries.

---

# 8. THE 10 SHARED ERP ENGINE FAMILIES

Implement these as reusable capabilities inside the existing platform.

Do not make 10 unrelated top-level modules.

Each engine must be composed only where relevant and enabled.

## Engine 1 — Recurring Billing and Contract Revenue

Capabilities:

- Recurring invoices.
- Contract schedules.
- Subscription periods.
- Renewal and expiry.
- Automatic invoice generation.
- Failed renewal handling.
- Contract status.
- Receivable integration.
- Audit history.

Industry examples:

- Consulting retainers.
- Education subscriptions.
- Laundry subscriptions.
- Transport contracts.
- Security contracts.
- Corporate supply contracts.

## Engine 2 — Dynamic Pricing and Promotion

Capabilities:

- Tiered pricing.
- Volume discounts.
- Time-based pricing.
- Seasonal pricing.
- Customer-specific pricing.
- Margin guardrails.
- Approval thresholds.
- Price history.
- Simulation before publishing.

Never allow a pricing rule to silently override restricted owner policies.

## Engine 3 — Supplier RFQ and Procurement Intelligence

Capabilities:

- Supplier requests.
- Multiple quotations.
- Price comparison.
- Quality comparison.
- Delivery-time comparison.
- Purchase approval.
- Supplier score.
- Purchase order conversion.
- Goods receipt integration.

## Engine 4 — Quality, NPS, RMA and Complaint Management

Capabilities:

- Customer feedback.
- Complaint lifecycle.
- Return authorization.
- Repair/rework.
- Quality inspection.
- Evidence attachments.
- Root-cause classification.
- Resolution tracking.
- Supplier/employee quality indicators.

## Engine 5 — CRM Retention, Loyalty and Referrals

Capabilities:

- Customer segments.
- Purchase history.
- Customer retention.
- Referral codes.
- Loyalty rewards.
- Birthday/occasion reminders.
- Inactive-customer recovery.
- Consent management.
- Communication history.

## Engine 6 — Dispatch and Last-Mile Operations

Capabilities:

- Delivery jobs.
- Dispatch queue.
- Zones.
- Driver assignment.
- Route planning.
- Proof of delivery.
- Delivery failure.
- COD reconciliation.
- Delivery notifications.

## Engine 7 — Wallet, Gift Card and Store Credit

Use the existing financial ledger.

Capabilities:

- Gift cards.
- Store credit.
- Customer credit balance.
- Prepaid services.
- Refund credit.
- Expiry policy where legally and commercially appropriate.
- Liability tracking.
- Redemption history.

Wallet balances are liabilities, not artificial sales revenue.

Do not create a separate ledger.

## Engine 8 — Asset Maintenance and Preventive Maintenance

Capabilities:

- Asset register.
- Asset ownership.
- Service schedules.
- Maintenance requests.
- Preventive maintenance.
- Parts consumption.
- Service history.
- Downtime.
- Maintenance cost.

## Engine 9 — Compliance and Document Vault

Capabilities:

- Business documents.
- License records.
- Expiry reminders.
- Document versioning.
- Access restrictions.
- Approval records.
- Secure attachments.
- Audit history.

## Engine 10 — Predictive BI and Anomaly Detection

Capabilities:

- Sales trends.
- Stock movement.
- Demand forecasting.
- Slow-moving inventory.
- Margin anomalies.
- Unusual cash movements.
- Operational delays.
- Capacity utilization.
- Forecast confidence.
- Explainable warnings.

Predictive output must be labeled as a forecast or signal, never as an established fact.

Do not introduce expensive background processing without evidence and a clear execution strategy.

## 8.1 Engine composition matrix

Use the source `ENGINES-10x67.md` as the detailed source of truth.

The target is:

- 10 shared engine families.
- 67 industry profiles.
- 670 industry-engine mapping cells.

Each cell must be classified:

```text
REQUIRED
OPTIONAL
NOT_APPLICABLE
PLATFORM_GAP
NEEDS_OWNER_DECISION
```

For every applicable cell, define:

- Capability key.
- UI location.
- Relevant workflow.
- Required permissions.
- Data dependencies.
- Backend operation.
- Local operation.
- Offline policy.
- Audit events.
- Acceptance test.

Do not force all 10 engines into all 67 industries.

---

# 9. THE 10 CUSTOMER ENGAGEMENT ENGINE FAMILIES

These are customer-facing experiences built on existing customer, booking, public-link, notification, media, and permission infrastructure.

They are not 10 new unrelated application systems.

Every feature must be privacy-by-default and owner-configurable.

## Engine 1 — Public Link Service

Customer-facing links for:

- Booking.
- Order tracking.
- Quotes.
- Visual approvals.
- Service status.
- Documents.
- Customer portal.

Requirements:

- Unpredictable tokens.
- Expiry.
- Revocation.
- Scope restrictions.
- Rate limits.
- Audit.
- No public workspace browsing.
- No internal data exposure.

## Engine 2 — Customer Identity and Consent

Capabilities:

- Phone-based identity where appropriate.
- Minimal guest identity.
- Consent.
- Communication preferences.
- Ownership verification.
- Secure booking tracking.
- Customer merge protection.

## Engine 3 — Media and Evidence

Capabilities:

- Customer-visible photos.
- Work evidence.
- Before/after images.
- Watermark.
- Expiry.
- Visibility rules.
- Internal/private attachment separation.
- File size and type restrictions.

Never expose purchase prices, internal notes, or private documents through public media links.

## Engine 4 — Live Status Projection

Capabilities:

- Order status.
- Repair status.
- Delivery status.
- Booking status.
- Production status.
- Estimated waiting time where reliable.

Show only the minimum public status.

Realtime is a signal, not the source of truth.

## Engine 5 — Three-Question Decision Guide

A lightweight customer decision flow.

Examples:

- Select service.
- Select urgency.
- Select preferred time.

Then show relevant services, availability, or contact options.

It must be configurable by industry and must not expose unavailable or restricted products.

## Engine 6 — Demand Registry

Capabilities:

- Notify-me requests.
- Find-for-me requests.
- Waitlists.
- Aggregated demand.
- Demand expiration.
- Owner review.
- Stock or service availability notification.

Do not reveal private incoming stock or other customers' requests.

## Engine 7 — Inbound Inquiry and Card Builder

Capabilities:

- Structured inquiry cards.
- Customer message parsing.
- Item and service selection.
- Confirmation summary.
- Owner review.
- Optional voice transcription through a separately approved provider.

Voice transcription must be ONLINE_ONLY unless a verified local implementation exists.

Do not claim voice processing works when no provider is configured.

## Engine 8 — Instant Inquiry and Price Range

Capabilities:

- Exact price where safe.
- Price range.
- Availability inquiry.
- Phone verification gate.
- Contact request.
- Owner-controlled disclosure.

Never reveal cost breakdown, supplier pricing, or internal margin.

## Engine 9 — Visual Approval Room

Capabilities:

- Before/after images.
- Design proofs.
- Repair evidence.
- Customer approval.
- Rejection and revision.
- Watermark.
- Expiring link.
- Approval history.

## Engine 10 — Live Pulse and Group Demand

Capabilities:

- Public service availability.
- Aggregated demand.
- Group-buy progress.
- Group consultation.
- Voting.
- Participant limits.
- Owner-controlled visibility.
- Safe cancellation/refund workflows.

Never reveal participant identities or private prices without explicit consent and authorization.

## 9.1 Owner configuration for engagement features

Provide a coherent owner settings interface.

Do not expose these settings to ordinary users.

The owner must be able to configure:

| Feature group      | Owner controls                                                                     |
| ------------------ | ---------------------------------------------------------------------------------- |
| Instant inquiry    | Exact/range price, phone gate, hide cost breakdown                                 |
| Visual approval    | Watermark, expiry, visible evidence, hide internal price                           |
| Live pulse         | Show availability, show waiting time, hide quantity, auto-disable                  |
| Decision guide     | Questions, unavailable-item filtering, price visibility, result count              |
| Digital passport   | Hide purchase price, serial/batch visibility, ownership transfer                   |
| Group consultation | Basket grouping, voting, hide individual prices, lock changes                      |
| Notify-me          | Queue visibility, VIP handling, request expiry, stock privacy                      |
| Confirmation card  | Itemized or total price, editable fields, confirmation lock                        |
| Group buying       | Participant count, progress, capacity, closing, refund policy                      |
| Peer trade network | Invitation, approval, availability-only visibility, revocation, online-only access |

Each setting must have:

- Owner permission.
- Default value.
- Validation.
- Effective date where applicable.
- Audit record.
- Correct public projection behavior.
- Negative privacy tests.

Use the existing source `ENGAGEMENT-10x67.md` as the detailed 670-cell reference.

---

# 10. BOOKING AND SCHEDULING WORKFLOW

Booking is optional per industry and workspace.

It is not mandatory for all 67 industries.

Use the existing booking domain if present.

## 10.1 Shared booking model

Conceptual entities:

- Booking.
- Bookable Resource.
- Availability.
- Reservation Policy.
- Time Window.
- Hold.
- Customer.
- Booking Status.
- Booking Event.
- Deposit/Payment Reference.

Resources may represent:

- Restaurant tables.
- Doctors.
- Rooms.
- Chairs.
- Technicians.
- Service bays.
- Vehicles.
- Bus seats.
- Classes.
- Event halls.
- Delivery windows.

## 10.2 Public booking journey

```text
Open Public Link
  → Select Service
  → Select Resource/Quantity
  → View Available Slots
  → Select Slot
  → Enter Minimal Customer Details
  → Verify Ownership if Required
  → Optional Hold
  → Confirm Request
  → Server Atomic Reservation
  → Confirmation
  → Notification
  → Customer Tracking
```

## 10.3 Booking safety rules

- Availability is a projection, not the final authority.
- Final reservation must be server-authoritative.
- Capacity verification and reservation must be atomic.
- Use appropriate PostgreSQL locking or exclusion constraints.
- Prevent double booking.
- Return a clear `409 SLOT_CONFLICT` when the selected capacity is no longer available.
- Use idempotency.
- Support expiring holds.
- Support multi-resource booking.
- Enforce resource capacity.
- Enforce business timezone.
- Preserve booking history.
- Validate every state transition.
- Prevent unauthorized cancellation or modification.
- Use existing ledger for deposits and refunds.
- Do not recognize a deposit as revenue automatically.
- Notification failure must not undo a successful booking.

## 10.4 Booking lifecycle

```text
REQUESTED
  → HELD
  → CONFIRMED
  → IN_PROGRESS
  → COMPLETED
```

Alternative terminal or exceptional states:

```text
REJECTED
CANCELLED
EXPIRED
NO_SHOW
```

Every transition requires:

- Actor.
- Timestamp.
- Valid previous state.
- Permission.
- Audit event.
- Appropriate side effects.

## 10.5 Offline booking policy

Distinguish:

- Local draft.
- Booking request queued for approval.
- Server-confirmed booking.

A device without connectivity must never claim that a globally exclusive slot has been finally reserved unless the architecture explicitly guarantees that exclusivity.

Use the existing operation policy:

- `OFFLINE_ALLOWED`.
- `DEFERRED_APPROVAL`.
- `ONLINE_ONLY`.

The public customer booking gateway and final atomic slot confirmation are ONLINE_ONLY.

---

# 11. THE 40 LOCAL-FIRST, OFFLINE SECURITY AND RESILIENCE REQUIREMENTS

Preserve and implement the full 40 architecture scope from the source material.

At minimum, prove these behavior contracts:

## 11.1 Shared Local-First behavior

- Android and Windows read from their local database.
- UI does not switch business behavior depending on connectivity.
- Local writes are transactional.
- Domain rules are shared.
- Repositories use consistent contracts.
- The same operation produces equivalent results across platforms.

## 11.2 Transactional Outbox

A local operation and its Outbox message must commit together.

A failed transaction must leave neither a partially created domain operation nor a missing synchronization message.

Use the existing Outbox schema and protocol.

## 11.3 Idempotency

Every syncable operation must have a stable operation identity.

Server processing must persist the result atomically with the domain mutation.

Repeated delivery must not duplicate:

- Invoices.
- Payments.
- Stock movements.
- Journal entries.
- Bookings.
- Customer requests.
- Notifications that must be unique.

## 11.4 Dependency and causal ordering

Use the existing protocol and identifiers.

Where required, support explicit dependencies such as:

```text
depends_on_operation_id
```

Do not process a dependent operation before its prerequisite.

A permanently invalid aggregate must not block unrelated aggregates.

Use per-aggregate quarantine where appropriate.

## 11.5 Conflict resolution

Use domain-specific policies.

Examples:

- Financial records: immutable or compensating operations.
- Inventory: controlled movement and reconciliation.
- Customer profiles: field-level or policy-based conflict.
- Draft forms: safe local merge where possible.
- Booking: server-authoritative concurrency.
- Sensitive approvals: explicit human decision.

Never resolve financial conflicts using blind last-write-wins.

## 11.6 Device trust and offline authorization

- Device enrollment.
- Device identity.
- Device revocation.
- Session validation.
- Offline entitlement verification.
- Permission expiry handling.
- Sensitive operation restrictions.
- Revalidation after reconnection.

Use asymmetric Ed25519 signatures where the source architecture requires signed offline entitlements.

Private signing keys must remain server-side.

Never embed private signing keys in mobile or desktop applications.

## 11.7 Tenant isolation

Enforce workspace boundaries on the backend.

Test:

- Cross-workspace reads.
- Cross-workspace updates.
- Cross-workspace public links.
- Cross-workspace attachments.
- Cross-workspace booking.
- Cross-workspace search.
- Cross-workspace exports.

UI filtering is not a security boundary.

## 11.8 Incremental synchronization

Use the existing cursor contract.

Where appropriate, use a stable compound cursor such as:

```text
(updated_at, id)
```

Prove:

- No skipped records.
- No duplicate application.
- Stable pagination.
- Correct deletion/tombstone behavior.
- Safe retry.
- Correct behavior after clock skew.
- Correct behavior after device restart.
- Correct behavior during interrupted synchronization.

## 11.9 Local hydration

Do not download the entire server dataset.

Hydrate only the required operational dataset according to existing rules:

- Active products/services.
- Permitted customers.
- Required inventory.
- Recent and open invoices.
- Relevant balances.
- Employees needed by the user.
- Required currencies and rates.
- Assigned resources.
- Relevant configuration.
- Required attachments.

Hydration must be:

- Resumable.
- Versioned.
- Tenant-scoped.
- Permission-aware.
- Hash-verified where required.
- Safe around pending local writes.

Never overwrite newer local unsynchronized records with stale server snapshots.

## 11.10 Attachment synchronization

- Upload state.
- Download state.
- Retry.
- Hash verification.
- Resumable transfers where supported.
- Permission checks.
- Visibility rules.
- File size limits.
- Safe local caching.
- No public exposure of internal attachments.

## 11.11 Precision and money

- Never use floating-point arithmetic for financial calculations.
- Use the existing Decimal/integer money implementation.
- Currency precision must be currency-specific.
- Commodity unit precision must be unit-specific.
- Weight and monetary balances must remain distinct.
- Rounding rules must be explicit.
- Use largest-remainder allocation where applicable.
- Do not introduce fixed four-decimal assumptions for all currencies and units.
- Do not introduce arbitrary currency conversion multipliers.
- Keep SQLite and PostgreSQL results aligned with golden fixtures.

## 11.12 Local database evolution and recovery

- Safe migrations.
- Versioned schemas.
- Backward compatibility where required.
- WAL-safe backup behavior.
- Encrypted backup where supported.
- Verified restoration.
- Recovery after process termination.
- Recovery after device restart.
- Recovery after storage interruption.
- No accidental deletion of financial or audit records.

Local cache cleanup must never be confused with deletion of business records.

## 11.13 Realtime

Realtime is a signal.

The database and synchronization protocol remain the source of truth.

Use existing Realtime/notification mechanisms to wake clients or invalidate views.

Do not create an independent business state from transient socket events.

---

# 12. OFFLINE-TO-ONLINE DATA TRANSFER

Implement the existing offline-license and residency lifecycle without creating another synchronization system.

Target lifecycle:

```text
CLOUD
  → HYDRATING_TO_DEVICE
  → DEVICE
  → RETURNING_TO_CLOUD
  → CLOUD
```

The actual state names and transitions must be reconciled with the existing implementation before editing.

## 12.1 Transfer to local/device operation

Required workflow:

1. Verify owner permission.
2. Verify device trust.
3. Verify entitlement.
4. Verify local storage.
5. Create a recoverable backup.
6. Create a versioned snapshot.
7. Include manifest and hashes.
8. Verify required data.
9. Preserve pending local operations.
10. Confirm transfer.
11. Change operational mode only after successful validation.
12. Show the resulting mode and sync status.

Do not delete the cloud copy.

Do not silently remove business data.

## 12.2 Return to cloud operation

Required workflow:

1. Verify owner authorization.
2. Create local backup.
3. Validate local database integrity.
4. Validate pending Outbox operations.
5. Create a versioned snapshot.
6. Transfer snapshot safely.
7. Validate hashes.
8. Perform server-side dry run.
9. Detect conflicts.
10. Present owner decisions for permitted conflicts.
11. Apply changes atomically.
12. Reconcile financial and inventory invariants.
13. Confirm server state.
14. Switch to cloud mode only after successful verification.
15. Preserve the local backup.

No partial transfer may be presented as complete.

## 12.3 Operational modes

Use the existing or equivalent canonical modes:

```text
LOCAL_ONLY
SYNCED
ONLINE_ONLY
```

Each operation must declare its policy.

Never assume that every feature can run offline.

Never assume that every feature must be disabled offline.

---

# 13. ROLE, PERMISSION AND OWNER CONTROL SYSTEM

Use the existing RBAC and workspace membership system.

The owner must be able to configure subordinate access.

Do not build a parallel authorization engine.

## 13.1 Default role presets

Support the existing role system and, where compatible, presets such as:

- Owner.
- Manager.
- Accountant.
- Cashier.
- Warehouse.
- Staff.
- Custom role.

Presets are templates, not hardcoded authorization bypasses.

## 13.2 Permission dimensions

Where the existing permission model supports them, permission decisions should distinguish:

- View.
- Create.
- Edit.
- Delete/void.
- Approve.
- Reject.
- Override.
- Configure.
- Export.
- Manage access.

Support resource scope where required:

- Workspace.
- Branch.
- Department.
- Assigned records.
- Own records.

## 13.3 Sensitive capabilities

Sensitive capabilities require explicit permissions and backend enforcement.

Examples:

```text
clinical.*
pharmacy.*
currency_exchange.*
booking.*
serialized_items.*
financial.*
payroll.*
customer_sensitive.*
document_vault.*
peer_trade.*
```

Never infer permission from industry membership.

Never infer permission from UI visibility.

Never trust `requestedCapabilities` as authorization.

## 13.4 Approval policies

Support maker-checker behavior where applicable:

- Cash adjustments.
- Large discounts.
- Financial overrides.
- Stock corrections.
- Refunds.
- High-value transfers.
- Sensitive document access.
- Restricted operations.

Approval must be a real state transition with audit evidence.

---

# 14. BUTTON, FORM AND ACTION CONTRACT

Every button in the product must have a defined behavior.

Create or extend a source-driven UI action inventory.

For every button, record:

```text
action_id
route_id
page_id
component
label_key
visibility_condition
industry_scope
required_capability
required_permission
confirmation_requirement
input_contract
handler
backend_endpoint
domain_command
local_engine_operation
offline_policy
idempotency_policy
success_state
error_states
audit_event
tests
```

## 14.1 Button categories

### Primary actions

Examples:

- New sale.
- New invoice.
- Receive stock.
- Create booking.
- Create work order.
- Add customer.
- Record payment.

Only one dominant primary action should appear in the main page header.

### Secondary actions

Examples:

- Export.
- Print.
- Refresh.
- Import.
- View history.
- Open details.

Show only relevant actions.

### Destructive actions

Examples:

- Delete draft.
- Cancel booking.
- Void invoice.
- Remove user.
- Revoke device.
- Reject request.

Require the correct permission and confirmation.

For financial records, prefer controlled reversal or compensation rather than destructive deletion.

### Approval actions

Examples:

- Approve.
- Reject.
- Request changes.
- Escalate.

Require a valid workflow state and approval permission.

### Offline-sensitive actions

Every action must communicate its true status:

- Saved locally.
- Pending synchronization.
- Requires approval.
- Online only.
- Failed.
- Conflict detected.

Never display a success message that implies server confirmation when only a local write succeeded.

## 14.2 Forms

Every form must define:

- Fields.
- Field types.
- Required/optional status.
- Validation.
- Defaults.
- Conditional visibility.
- Industry scope.
- Permissions.
- Local persistence.
- Backend command.
- Success behavior.
- Failure behavior.
- Offline behavior.
- Audit event.

Do not create universal forms containing irrelevant fields from all industries.

Use industry-specific form composition over shared form infrastructure.

## 14.3 Modal and drawer behavior

Use modals for focused, short actions.

Use drawers for contextual detail or editing where the user needs to preserve the underlying page context.

Use full pages for complex workflows.

Do not place entire complex workflows inside enormous modal dialogs.

---

# 15. PUBLIC CUSTOMER EXPERIENCE

The public experience is a separate security boundary from the internal business application.

It should be mobile-first, lightweight, and understandable without requiring the customer to learn Hisabche.

Depending on the industry, customers may:

- View business information.
- View available products/services.
- Request a quotation.
- Book a service.
- Reserve an item.
- Submit an order.
- Track an order.
- Approve a design.
- Review evidence.
- Submit feedback.
- Request a callback.
- Join a waitlist.
- Receive notifications.
- View permitted documents.

Only expose customer-facing features that are enabled by the owner and supported by the industry.

Every public request must enforce:

- Token scope.
- Expiration.
- Rate limiting.
- Tenant isolation.
- Minimal data disclosure.
- Ownership verification when needed.
- Audit.
- Abuse prevention.

Never expose:

- Other customers.
- Internal cost.
- Purchase price.
- Margin.
- Internal notes.
- Staff-only records.
- Private inventory details.
- Sensitive clinical data.
- Financial ledgers.

---

# 16. REPORTS AND BUSINESS INTELLIGENCE

Reports must be industry-aware and permission-aware.

Shared report families:

- Sales.
- Purchases.
- Profit and margin.
- Cash.
- Receivables.
- Payables.
- Inventory.
- Stock movement.
- Customer retention.
- Supplier performance.
- Employee activity.
- Operational efficiency.
- Booking performance.
- Sync health.
- Audit.

Industry-specific examples:

- Jewellery: weight profit and monetary profit separately.
- Restaurant: table turnover, food cost, kitchen delay.
- Mechanic: technician utilization, parts consumption, rework.
- Transport: vehicle utilization, fuel, route cost.
- Education: attendance, tuition, retention.
- Laundry: turnaround time, lost/damaged garments.
- Manufacturing: yield, WIP, waste, quality failures.
- Agriculture: harvest, input cost, seasonal profitability.

All reports must use real data.

Do not substitute fake charts when data is missing.

Show a truthful empty state.

---

# 17. PERFORMANCE AND LOW-END DEVICE EXPERIENCE

Design for low-end Android devices and unstable connectivity.

Performance targets are engineering goals, not claims of achieved performance.

Use:

- Pagination.
- Keyset pagination where appropriate.
- Indexed filters.
- Bounded lists.
- Virtualization where supported.
- Compact payloads.
- Local reads.
- Incremental hydration.
- Efficient query invalidation.
- Short database transactions.
- Scoped caching.
- Bounded Outbox processing.
- Lazy loading for expensive views.

Avoid:

- Downloading entire datasets.
- Unbounded queries.
- Large dashboard requests.
- Repeated polling where existing event signaling works.
- Rendering hundreds of rows without virtualization.
- Excessive re-renders.
- Oversized images.
- Blocking UI during synchronization.

Aspirational performance targets:

| Area               | Target                                        |
| ------------------ | --------------------------------------------- |
| API p95            | Under 300 ms for normal indexed operations    |
| Dashboard KPI      | Under 500 ms after required data is available |
| Mobile             | Smooth operation on low-end Android           |
| Desktop            | Compact and responsive at 1366×768            |
| Offline read/write | Must not wait for network                     |
| Sync               | Incremental and recoverable                   |

Measure before optimizing.

Do not claim targets were achieved without measurements.

---

# 18. REQUIRED DOCUMENTATION — BUT IMPLEMENTATION MUST CONTINUE

Before substantial implementation, generate source-derived inventories.

These documents are living engineering artifacts, not the final deliverable.

Expected documents:

```text
docs/architecture/
  HISABCHE-SYSTEM-ARCHITECTURE.md
  EXISTING-CORE-MAP.md
  DOMAIN-MODULE-MAP.md
  UI-ROUTE-INVENTORY.md
  BACKEND-ROUTE-INVENTORY.md
  UI-ACTION-INVENTORY.md
  INDUSTRY-67-WORKFLOW-MATRIX.md
  INDUSTRY-67-NAVIGATION-MATRIX.md
  INDUSTRY-67-FORM-MATRIX.md
  INDUSTRY-67-PERMISSION-MATRIX.md
  INDUSTRY-67-OFFLINE-MATRIX.md
  ARCHITECTURE-60-TRACEABILITY.md
  ERP-ENGINES-10x67-MATRIX.md
  ENGAGEMENT-ENGINES-10x67-MATRIX.md
  BOOKING-WORKFLOW-CONTRACT.md
  ONLINE-OFFLINE-TRANSFER-CONTRACT.md
  OWNER-CONTROL-CENTER.md
  UI-DESIGN-CONTRACT.md
  IMPLEMENTATION-DECISIONS.md
  ACCEPTANCE-CRITERIA.md
  IMPLEMENTATION-STATUS.md
  PROGRESS.md
```

Do not create duplicate documents if equivalent authoritative documents already exist.

## 18.1 Route documentation requirements

For every actual route, record:

- Exact path.
- Source file.
- Layout.
- Data dependencies.
- Tabs.
- Subtabs.
- Buttons.
- Forms.
- Permissions.
- Capabilities.
- Backend routes.
- Local operations.
- Offline behavior.
- Error states.
- Tests.

## 18.2 Backend documentation requirements

For every backend route, record:

- HTTP method.
- Exact path.
- Handler.
- Schema.
- Authentication.
- Workspace scope.
- Permission.
- Capability.
- Database operations.
- Transaction boundaries.
- Idempotency.
- Audit.
- Rate limit.
- Error contract.
- Related UI action.
- Tests.

## 18.3 Reuse verification

Before implementing any feature:

```bash
pnpm docs:check-reuse <keywords>
```

Use the actual repository command if available.

If it does not exist, inspect the repository's documentation validation tooling and use its equivalent.

Never create a parallel implementation because a feature is hard to locate.

---

# 19. IMPLEMENTATION PHASES

Do not stop after creating the documents.

Continue through implementation and verification.

## Phase 0 — Repository discovery and protection

Tasks:

1. Inspect Git state.
2. Inspect workspace structure.
3. Inspect current route inventory.
4. Inspect backend endpoints.
5. Inspect current domain modules.
6. Inspect Local Engine and Sync.
7. Inspect Industry Registry and Capability Resolver.
8. Inspect permission system.
9. Inspect existing tests.
10. Identify source documents.
11. Create the initial progress record.

Deliverable:

- Source-derived architecture map.
- Route and action inventory.
- Reuse map.
- Gap list.
- No unnecessary code changes.

## Phase 1 — Shared workflow and UI foundation

Implement missing foundations only:

- Correct registration-to-workspace flow.
- Correct onboarding routing.
- Industry-aware navigation.
- Shared page composition.
- Consistent form/action contracts.
- Permission-aware rendering.
- Shared empty/loading/error states.
- Offline/sync state indicators.
- Responsive layouts.
- Localization and RTL corrections.

Do not build a parallel shell.

## Phase 2 — Core operational workflows

Verify and complete:

- Customers.
- Products/services.
- Sales.
- Invoices.
- Purchases.
- Inventory.
- Cash.
- Accounting.
- Employees.
- Reports.

Every workflow must work through UI, backend, and local engine where supported.

## Phase 3 — 60 architecture integration

Map every architecture to actual code.

Prioritize:

- Transactional local writes.
- Outbox correctness.
- Idempotency.
- Conflict handling.
- Tenant isolation.
- Server-authoritative financial commits.
- Precision.
- Device trust.
- Cursor synchronization.
- Hydration.
- Recovery.
- Attachment sync.

Implement only missing or defective behavior.

## Phase 4 — Booking and customer self-service

Complete:

- Booking lifecycle.
- Public gateway.
- Availability projection.
- Atomic reservation.
- Holds.
- Multi-resource scheduling.
- Booking policies.
- Deposits.
- Customer identity.
- Customer tracking.
- Notifications.
- Public privacy tests.

## Phase 5 — Ten ERP engine families

Integrate the ten engine families using existing domain systems.

For each engine:

1. Verify existing support.
2. Map applicable industries.
3. Implement missing behavior.
4. Add UI.
5. Add permissions.
6. Add local/offline behavior.
7. Add backend behavior.
8. Add tests.

## Phase 6 — Ten engagement engine families

Implement customer-facing experiences.

Use owner configuration.

Use public-link security and privacy projections.

Verify expiry, revocation, visibility, and permissions.

## Phase 7 — Complete all 67 industry workflows

Implement by domain family to maximize reuse.

Suggested order:

1. Retail and general commerce.
2. Food and perishable inventory.
3. Weight, precious materials, and commodity businesses.
4. Clothing, fabric, and serialized products.
5. Hardware, construction, and manufacturing.
6. Vehicles and repairs.
7. Professional and technical services.
8. Healthcare and regulated businesses.
9. Agriculture and livestock.
10. Transport, delivery, and travel.
11. Property and events.
12. Education, laundry, printing, photography, and general services.

For every industry, complete the full workflow and test it.

Do not mark an industry complete because its dashboard renders.

## Phase 8 — Owner configuration and permissions

Verify:

- Role presets.
- Custom roles.
- Capability configuration.
- Sensitive actions.
- Approval workflows.
- Branch restrictions.
- Device restrictions.
- Engagement controls.
- Booking policies.
- Audit.

## Phase 9 — Full integration and acceptance

Run the verification matrix in Section 20.

Fix actual defects.

Do not downgrade tests to make the suite pass.

---

# 20. REQUIRED ACCEPTANCE TESTS

The final implementation must prove real business behavior.

## 20.1 Registration and onboarding

- New registration.
- Verification.
- Zero-workspace user.
- Workspace creation.
- Invitation acceptance.
- Multiple workspace selection.
- Industry selection.
- Trial activation.
- Onboarding resume.
- Refresh during onboarding.
- Permission restrictions.
- Correct dashboard routing.

## 20.2 UI route and action coverage

For every actual route:

- Route resolves.
- Required permission enforced.
- Industry visibility correct.
- Tabs work.
- Subtabs work.
- Filters work.
- Forms validate.
- Buttons execute.
- Success state correct.
- Error state correct.
- Empty state correct.
- Offline state correct.
- Mobile layout correct.

No dead buttons.

No fake interactions.

No placeholder workflows reported as complete.

## 20.3 Industry isolation

For all 67 industries:

- Required capabilities visible.
- Optional capabilities configurable.
- Irrelevant capabilities absent.
- Sensitive capabilities restricted.
- Forms contain only relevant fields.
- Actions are industry-correct.
- Backend rejects unsupported operations.
- Cross-industry regressions are tested.

The same mechanic-specific action must not appear in a pharmacy or school merely because a shared page component renders it.

## 20.4 Offline and synchronization

Test Android and Windows:

1. Start online.
2. Hydrate required data.
3. Disconnect.
4. Create an invoice.
5. Add items.
6. Update customer data where permitted.
7. Record a payment where policy permits.
8. Print.
9. Restart application.
10. Reconnect.
11. Sync.
12. Retry the same operations.
13. Interrupt sync.
14. Resume sync.
15. Introduce a legitimate conflict.
16. Resolve the conflict.
17. Verify server and local data.

Prove:

- No lost invoices.
- No duplicate invoices.
- No duplicate payments.
- No duplicate journal entries.
- No lost stock movements.
- No stale snapshot overwrites.
- No incorrect financial balances.
- No invalid booking confirmations.

## 20.5 Booking concurrency

Simulate concurrent requests for the same exclusive capacity.

Expected:

- Exactly one successful reservation where capacity is one.
- Other conflicting requests receive a valid conflict response.
- No double booking.
- No duplicate deposit.
- No duplicate notification caused by retries.

## 20.6 Financial correctness

Test:

- Multiple currencies.
- Currency-specific precision.
- Commodity-specific precision.
- Discounts.
- Taxes where applicable.
- Partial payments.
- Refunds.
- Deposits.
- Credit.
- Rounding.
- Split bills.
- Weight and money separation.
- Branch transfers.
- Financial reversal.

Compare SQLite and PostgreSQL outcomes using golden fixtures.

## 20.7 Permission and privacy tests

Test every sensitive permission family.

Prove that:

- A hidden button does not grant authorization.
- A direct API call without permission is rejected.
- Cross-tenant access is rejected.
- Expired public links are rejected.
- Revoked links are rejected.
- Private attachments cannot be fetched publicly.
- Public status projections do not reveal internal data.
- Owner settings cannot be changed by staff without permission.

## 20.8 Industry acceptance

All 67 industry profiles require:

- Positive tests for applicable capabilities.
- Negative tests for irrelevant capabilities.
- Route and action coverage.
- At least one representative end-to-end workflow.
- Correct financial/resource effects.
- Correct offline policy.
- Correct permission behavior.

Do not claim all 67 are production-ready based only on registry tests.

---

# 21. STATUS AND EVIDENCE MODEL

Use these statuses consistently:

| Status                 | Meaning                                                            |
| ---------------------- | ------------------------------------------------------------------ |
| `COMPLETE`             | Implementation exists and required evidence passes                 |
| `PARTIAL`              | Some behavior exists but requirements remain                       |
| `PLATFORM_GAP`         | Required shared platform capability is missing                     |
| `UNSAFE`               | Behavior creates security, financial, or data-integrity risk       |
| `PLACEHOLDER`          | UI or API exists without complete implementation                   |
| `MISSING`              | No implementation found                                            |
| `NOT_APPLICABLE`       | Feature genuinely does not apply                                   |
| `NEEDS_OWNER_DECISION` | Genuine unresolved product/business/legal decision                 |
| `BLOCKED_EXTERNAL`     | External dependency prevents verification                          |
| `VERIFIED`             | A specific test or execution has demonstrated the claimed behavior |

Never use `VERIFIED` merely because code exists.

Every completion claim must have evidence:

```text
source_file
function_or_component
test_file
test_name
execution_command
execution_result
remaining_limitations
```

Keep `PROGRESS.md` current.

It must show:

- Completed work.
- Current phase.
- Files changed.
- Tests run.
- Test results.
- Known failures.
- Remaining work.
- Decisions required.
- Next executable tasks.

---

# 22. FINAL DELIVERABLES

At completion, provide:

## 22.1 Product and architecture

- 60-architecture traceability matrix.
- 67-industry workflow matrix.
- 67-industry navigation matrix.
- 67-industry forms matrix.
- 67-industry permission matrix.
- 67-industry offline matrix.
- 10×67 ERP engine matrix.
- 10×67 engagement engine matrix.
- Booking workflow documentation.
- Online/offline transfer documentation.

## 22.2 UI and routes

- Exact route inventory.
- Exact tab/subtab inventory.
- Button/action inventory.
- Form/field inventory.
- Role visibility matrix.
- Public customer route inventory.
- UI density and responsive verification.

## 22.3 Implementation

- Actual source changes.
- Backend changes.
- Local Engine changes where necessary.
- UI changes.
- Industry configuration changes.
- Migrations proposed under the required safe convention.
- Tests.
- Updated documentation.

## 22.4 QA evidence

Report:

- TypeScript results.
- Lint results.
- Unit tests.
- Integration tests.
- PostgreSQL tests.
- UI tests.
- E2E tests.
- Industry coverage.
- Permission coverage.
- Offline/online results.
- Booking concurrency results.
- Performance measurements where executed.

Separate:

- Implemented.
- Tested.
- Verified.
- Not verified.
- Blocked.

Do not invent numbers or successful test results.

---

# 23. FINAL EXECUTION RULES

1. Work autonomously with one primary agent.
2. Do not create parallel agents or competing architecture plans.
3. Do not stop after the audit.
4. Do not stop after documentation.
5. Do not stop after building navigation.
6. Do not replace real behavior with mock data.
7. Do not mark an industry complete without an actual workflow.
8. Do not create 67 separate applications.
9. Do not create 20 separate ERP modules merely to match the architecture list.
10. Do not expose all capabilities to all industries.
11. Do not expose all settings to all roles.
12. Do not treat frontend visibility as backend authorization.
13. Do not treat local save as server confirmation.
14. Do not treat availability as a guaranteed booking.
15. Do not treat a deposit as automatically recognized revenue.
16. Do not use blind last-write-wins for financial records.
17. Do not overwrite unsynchronized local changes.
18. Do not delete business data during mode transitions.
19. Do not claim a test passed unless it actually ran.
20. Do not claim production readiness without evidence.

If one area is blocked, continue independent work.

If an implementation decision is unclear, inspect existing patterns and source documents first.

If the repository contains an existing correct implementation, reuse it.

If a requirement conflicts with existing architecture, document the conflict and choose the smallest safe, backward-compatible solution.

## 23.1 Final product quality gate

Before declaring completion, answer these questions with evidence:

- Can a new user register and create the correct industry workspace without owner intervention?
- Does the user land on the correct industry dashboard?
- Does each industry show only relevant modules, tabs, forms, and actions?
- Can the owner configure subordinate permissions?
- Are sensitive capabilities enforced by the backend?
- Do the 67 industry workflows work through actual UI and backend operations?
- Are the 60 architecture requirements mapped to real source implementations?
- Are the 20 engine families composed without duplicate systems?
- Are customer-facing engagement features private by default?
- Does public booking prevent double booking?
- Do Android and Windows use the same domain rules?
- Can users continue permitted work offline?
- Can local operations synchronize safely?
- Can offline data return to cloud without losing or duplicating records?
- Are financial and inventory invariants preserved?
- Are all visible buttons functional?
- Are the pages compact and usable at 1366×768?
- Are RTL, LTR, fa-IR, fa-AF, and English supported?
- Are the important flows tested with real PostgreSQL?
- Are all completion claims supported by execution evidence?

If any answer is no, the relevant scope is not complete.

**The final objective is not a larger Hisabche. It is a coherent, reliable, industry-aware operating system in which every visible feature has a real purpose, every action has a valid execution path, every permission has an enforcement point, and every offline/online transition preserves business truth.**

Begin with repository inspection, create the source-derived inventories, and continue through implementation and verification until all executable work is complete. Do not commit, push, deploy, or modify production data.
