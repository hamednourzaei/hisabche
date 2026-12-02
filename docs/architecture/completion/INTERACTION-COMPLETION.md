# Interaction Completion & Surface Reconciliation

> **Last Verified Commit:** `23e78bed` | **Date:** `2026-12-02`  
> Reconciles `docs/product-flow/INTERACTION-ATLAS-INDEX.md`, `docs/registry/ui-actions.md`, `docs/registry/ui-routes.md`, and `docs/registry/duplicates-register.md`.

---

## 1. UI Surface & Action Coverage

- **Registered Routes (`docs/registry/ui-routes.md`):** `169 / 169` verified (`FRESH @ 23e78bed`, `dead_paths=0`).
- **Registered Interactive Controls (`docs/registry/ui-actions.md`):** `1,389 / 1,389` verified (`FRESH @ 23e78bed`, `0` unverified).
- **Shared Components (`docs/registry/ui-components.md`):** `553` total (`547` verified, `3` `DUPLICATE_CANDIDATE`, `3` `DEPRECATED`).
- **API Hook <-> Backend Route Cross-Check:** `291 / 291` API route literals matched (`0` unmatched).

---

## 2. V108 Interaction Defects Reconciliation

| Defect ID         | Original Finding                                                                                        | Current Source Verification (`2026-12-02`)                                                                                                                                    | Status     |
| ----------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| `V108-DEF-R2-001` | `window.confirm` in `dashboard-container.tsx:192`                                                       | `Select-String` across `packages/ui/src/components/ui/**/*.tsx` found **0** `window.confirm` calls                                                                            | `RESOLVED` |
| `V108-DEF-R2-002` | `window.confirm` in `customer-detail-container.tsx:269`                                                 | **0** `window.confirm` calls found                                                                                                                                            | `RESOLVED` |
| `V108-DEF-R2-003` | `window.confirm` in `customer-profile-panel.tsx:469`                                                    | **0** `window.confirm` calls found                                                                                                                                            | `RESOLVED` |
| `V108-DEF-R2-004` | `window.confirm` in `warehouse-dialogs.tsx:469`                                                         | **0** `window.confirm` calls found                                                                                                                                            | `RESOLVED` |
| `V108-DEF-R2-005` | `faq.{pay2A,offline2A,acc1A,dev1A,dev2A}` & `pricing-scene.tsx` diverging from `plan-limit-defaults.ts` | `pricing-scene.tsx` matches `FREE: 50 lifetime, 1 user; pro/enterprise: unlimited` + live `usePlans()`; `faq.dev2A` in `fa`/`af`/`en` aligned (`@hisabche/i18n` `29/29` pass) | `RESOLVED` |

---

## 3. Open Duplicates & Governance Items (`docs/registry/duplicates-register.md`)

- `DUP-001`..`DUP-009`, `DUP-013`, `DUP-014`, `DUP-016`: `VERIFIED` (complementary contracts, intentional wrappers/barrels, or backward-compat aliases).
- `DUP-010`..`DUP-012`: `VERIFIED` (3 unmounted `DEPRECATED` `app-shell` wrappers removed from disk and `ui-components.md`).
- `DUP-015` (`/marketplace` & `/market-seller` hidden via `DISABLED_PAGES`): `NEEDS_OWNER_DECISION`.
- **Limitation:** Authenticated Playwright DOM crawl remains `BLOCKED_EXTERNAL` (`BROWSER_AUTH` / live Supabase).
