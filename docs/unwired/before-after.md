# Unwired Routes, Orphan Hooks & UI Refactor — Measured Before / After

## Summary Metrics (Measured)

| Metric                                                       | Before                  | After                          | Evidence Command / Path                                                        |
| ------------------------------------------------------------ | ----------------------- | ------------------------------ | ------------------------------------------------------------------------------ |
| Total backend routes scanned                                 | 1,251                   | 1,251                          | `node scripts/audit-unwired-routes.mjs --strict`                               |
| Unexplained unwired routes (`--strict`)                      | 89                      | **0**                          | `node scripts/audit-unwired-routes.mjs --strict` (exit 0)                      |
| Orphan exported `use*` hooks (`packages/api/src/hooks/`)     | 104                     | **0** (with workbench deleted) | `packages/ui/src/__tests__/all-hooks-wired-guard.test.ts`                      |
| Catch-all workbench (`capabilities-workbench-container.tsx`) | 1,208 lines / 145 hooks | **Deleted (0)**                | Decomposed into domain panels (`<= 12` hooks each)                             |
| App-shell routes unreachable from `NAV_CONTRACT`             | 4 unlinked              | **0**                          | `packages/ui/src/__tests__/route-reachability-guard.test.ts`                   |
| `audit-ui-code.mjs` `tailwindPaletteFileCount`               | 8                       | 7                              | `node scripts/ui-refactor/audit-ui-code.mjs` (4 remaining are JSDoc/bell)      |
| `audit-ui-code.mjs` `hoverOnlyCount`                         | 7                       | 7                              | Decorative `group-hover:text-*` / `scale-*` only; 0 hidden `opacity-0` actions |
| Playwright visual capture + `axe` JSON                       | PENDING                 | **PENDING**                    | Run `node scripts/ui-refactor/capture-baseline.mjs` against running web server |

## Delivered Domain Screens & Panels

- **Nav-reachable dedicated hubs (`packages/ui-contract/src/navigation.ts`):**
  - `/public-experience` -> `PublicExperienceHubContainer`
  - `/table-service` -> `TableServiceContainer`
  - `/rolls` -> `RollsContainer`
  - `/advanced-engines` -> `AdvancedEnginesHubContainer` (`AdvancedOpsEnginesPanel` + `AdvancedOmegaEnginesPanel`)
- **Decomposed domain panels mounted inside existing hubs (`<= 12` hooks each):**
  - `GovernanceRolesPanel`, `GovernanceAuditPanel` (`PermissionsContainer`)
  - `AnalysisInsightsPanel` (`AnalysisContainer`)
  - `CustomerBalanceOpsPanel`, `CustomerCrmOpsPanel` (`CustomersHubContainer`)
  - `WarehouseInsightsPanel`, `WarehouseReceivingPanel` (`WarehouseTabsContainer`)
  - `BillingDevicesPanel`, `OfflineLicensesPanel` (`BillingHubContainer`)
  - `SecurityDataPanel`, `AiWorkspacePanel` (`SettingsPage`)
  - `SalesDraftsPanel`, `InvoiceRevisionsPanel` (`SalesHubContainer`)
  - `AccountingTreasuryPanel` (`AccountingPage`)
  - `ProjectsOpsPanel`, `ProjectsBillingPanel` (`ManufacturingContainer`)
  - `HrAttendanceDepartmentsPanel` (`TeamAndPayrollContainer`)
  - `WorkflowEscalationsPanel` (`ApprovalsHubContainer`)
