# Admin Component Inventory

> Evidence: `apps/admin/components/**` (28 files), `@hisabche/ui` primitives, and the guard tests
> `no-duplicated-primitives.guard.test.ts` and `admin-redesign.guard.test.ts`.

## 1. Shell components (`components/admin-shell/`)

| File                  | LOC | Responsibility                                                                    | Shared?                                     |
| --------------------- | --: | --------------------------------------------------------------------------------- | ------------------------------------------- |
| `admin-nav.ts`        | 198 | The 8 hubs, groups, legacy→hub map, endpoint + description keys                   | single source for sidebar + command palette |
| `admin-sidebar.tsx`   | 171 | Desktop rail + mobile Sheet, active state from `activeNavItem`                    | yes                                         |
| `admin-header.tsx`    | 123 | Locale switcher, session, command-palette trigger                                 | yes                                         |
| `command-palette.tsx` |  82 | Jump to hub + `?tab=` from `ADMIN_NAV.defaultTab`                                 | yes                                         |
| `tab-sections.tsx`    |  49 | `?view=` switch under a hub tab (`SegmentedControl` + `useHubSection`)            | yes                                         |
| `admin-ui.tsx`        |  38 | `useAdminTableT()` adapter + `ErrorState` (`role="alert"`, retry)                 | yes                                         |
| `step-up-dialog.tsx`  | 228 | The only TOTP + reason dialog; `preview` slot; server-mirrored reason length (≥3) | yes                                         |

`PageShellHeader` is not used in admin; the page title/description come from `ADMIN_NAV`
(`titleKey` / `descriptionKey`) rendered by `dashboard-layout.tsx`, so there is exactly one header
definition per hub. Recorded as a deliberate difference from web, not a duplicate.

## 2. Feature components (`components/**`, outside the shell)

| File                                        | LOC | Role                                                                            |
| ------------------------------------------- | --: | ------------------------------------------------------------------------------- |
| `blog/post-editor-client.tsx`               | 685 | Blog editor (title, body, media, publish)                                       |
| `blog/blog-editor.tsx`                      | 607 | Editor fields + preview                                                         |
| `blog/blog-admin-client.tsx`                | 547 | Blog hub: posts / comments / taxonomy                                           |
| `customers/workspace-360-sheet.tsx`         | 443 | Workspace 360 drawer: identity, members, usage, billing, notes, support session |
| `workspaces/workspace-row.tsx`              | 371 | The one workspace row: plan/status actions open `SubscriptionChangeDialog`      |
| `blog/ai-article-button.tsx`                | 297 | AI draft generation (step-up)                                                   |
| `ops/admin-support-ops-panel.tsx`           | 276 | Support tickets + SLA                                                           |
| `workspaces/subscription-change-dialog.tsx` | 258 | Governed reset / plan / status / renewal with preview + read-back               |
| `members/member-list.tsx`                   | 252 | Workspace members + role change                                                 |
| `ops/admin-devices-ops-panel.tsx`           | 200 | Offline devices                                                                 |
| `ops/admin-change-orders-panel.tsx`         | 198 | Maker-checker change orders                                                     |
| `ops/admin-financial-integrity-panel.tsx`   | 180 | Ledger integrity                                                                |
| `ops/admin-gateway-events-panel.tsx`        | 180 | Gateway event log                                                               |
| `blog/seo-panel.tsx`                        | 178 | SEO fields                                                                      |
| `ops/admin-capabilities-panel.tsx`          | 175 | Capability snapshot                                                             |
| `admin-extensions-panel.tsx`                | 169 | V63 capability surfaces                                                         |
| `cms/cms-page-editor-client.tsx`            | 168 | CMS page editor                                                                 |
| `cms/cms-globals-client.tsx`                | 164 | CMS globals                                                                     |
| `cms/cms-pages-client.tsx`                  | 155 | CMS pages list                                                                  |
| `members/remove-member-dialog.tsx`          |  81 | Destructive member removal (typed confirmation)                                 |
| `customers/workspace-usage-section.tsx`     |  75 | Usage block inside 360                                                          |
| `cms/cms-media-client.tsx`                  |  32 | Honest empty state; no fake upload                                              |

## 3. Primitives reused from `@hisabche/ui` (no local copies)

| Primitive                                        | Admin usage                                                                                              |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `DataTable`                                      | 24 admin files render through it; 0 raw `<table>` (`admin-redesign.guard.test.ts`)                       |
| `HubTabs` + `useHubTab`                          | all 8 hubs                                                                                               |
| `SegmentedControl` + `useHubSection`             | `tab-sections.tsx`, V63 second lists                                                                     |
| `EmptyState`, `Skeleton`, `Pagination`           | loading / empty / paging                                                                                 |
| `Dialog`/`AlertDialog`, `Sheet`                  | 7 dialog tags, 6 sheets, 5 dedicated dialog components                                                   |
| `Button`, `Input`, `Textarea`, `Label`, `Select` | 0 raw `<select>` (sentinel `inherit` in plan limits)                                                     |
| `StatusBadge` / tokens                           | status colours use `text-warning`, `text-destructive`, `bg-*`/`15` — no hex outside `tailwind.config.ts` |

## 4. Duplication audit

| Check                                     | Result                                                                                                         |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Second subscription-dialog implementation | none — `workspace-row.tsx` and `upgrade-requests-panel.tsx` both use `StepUpDialog`/`SubscriptionChangeDialog` |
| Second date/number formatter              | none — `lib/admin-format.ts` (`adminDate`, `adminMoney`)                                                       |
| Second table wrapper                      | none — `no-duplicated-primitives.guard.test.ts`                                                                |
| Raw `<table>` / `<select>`                | 0 / 0                                                                                                          |
| `any`, `@ts-ignore`, `eslint-disable`     | 0 occurrences in `apps/admin`                                                                                  |
| Icon-only buttons without a label         | 0 (static scan: 63 `aria-label`, 11 `sr-only`)                                                                 |

## 5. Known gaps (not duplication)

1. **No shared `AdminMetric`/`AdminPageHeader`.** Titles come from `ADMIN_NAV`; stat cards are hand-built per
   dashboard panel. Extracting them would touch every hub at once — deliberately not done in this pass
   (see `ADMIN-FINDINGS.md` `ARCH-01`).
2. **Four large files remain** (`monitor-panel.tsx` 1677, `ai-client.tsx` 1448, `offline-client.tsx` 1110,
   `security-client.tsx` 929). They are cohesive by tab but long; splitting them would move code that
   contract tests read by file path (`monitor-wiring.test.ts`, `admin-redesign.guard.test.ts`), so it is a
   scheduled refactor with its own verification, not a silent one (`ARCH-02`).
