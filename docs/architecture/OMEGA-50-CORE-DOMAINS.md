# HISABCHE — OMEGA 50 CORE DOMAINS & 500 ENGINE CAPABILITIES SPECIFICATION

> **Generated:** 2026-12-02 | **Domains:** 50/50 | **Capabilities:** 500/500 (`CORE-01-001` .. `CORE-50-010`)
> **Architectural Rule:** Single shared core (`backend/`, `packages/validation/`, `packages/local-engine/`, `packages/api/`, `packages/ui/`). Zero parallel engines.

---

## Domain 01: Workflow Automation & Approvals (`workflow_approvals`)

1. **Domain Identifier:** `OMEGA-DOMAIN-01` (`workflow_approvals`)
2. **Domain Name:** Workflow Automation & Approvals
3. **Business Purpose:** Enforce multi-stage Maker-Checker governance, conditional document routing, SLA tracking, and auditable exception/rollback controls across financial and operational documents.
4. **Problems Solved:** Prevents unauthorized invoice discounts, unapproved purchase orders, silent overrides, and stalled approvals across branches.
5. **Business Entities & Data Models:** WorkflowDefinition, WorkflowStep, WorkflowInstance, ApprovalAction, ApprovalSlaRule, EscalationEvent, WorkflowArchive
6. **10 Individual Core Engines:** `CORE-01-001` through `CORE-01-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                               | Detailed Behavior & Business Problem                                                            | Owner Engine         | Offline Mode      | Status                  |
| :------------ | :-------------------------------------------- | :---------------------------------------------------------------------------------------------- | :------------------- | :---------------- | :---------------------- |
| `CORE-01-001` | Multi-stage Maker-Checker approval engine     | Enforces sequential/parallel multi-level approvals where creator cannot self-approve.           | `approvals_workflow` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-01-002` | Conditional document routing engine           | Routes documents to specific approvers based on amountMinor, branch, category, or margin rules. | `approvals_workflow` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-01-003` | Approval SLA and deadline scheduler           | Tracks step deadlines and marks overdue approvals for escalation.                               | `approvals_workflow` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-01-004` | Pending approval notification engine          | Dispatches alerts to assigned approvers via in-app notification center.                         | `approvals_workflow` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-01-005` | Approval delay and penalty calculation engine | Computes SLA breach delay durations and configurable penalty/escalation flags.                  | `approvals_workflow` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-01-006` | Privileged exception and override engine      | Allows owner/admin step-up override with mandatory reason and immutable audit entry.            | `approvals_workflow` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-01-007` | Workflow rollback engine                      | Safely reverts a workflow instance to an earlier step or draft before financial posting.        | `approvals_workflow` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-01-008` | External API integration during approval      | Triggers outbound webhook/connector validation during an approval step.                         | `approvals_workflow` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-01-009` | Automatic completed-workflow archival         | Archives closed workflow instances past retention window while preserving audit references.     | `approvals_workflow` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-01-010` | Approval-path simulation engine               | Dry-runs a candidate document payload against active rules to preview required approvers.       | `approvals_workflow` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |

8. **Input Data:** documentType, documentId, workspaceId, amountMinor, currency, actorId, actorRole, conditionContext, decision, overrideReason
9. **Output Data:** instanceId, currentStep, status (pending|approved|rejected|escalated|rolled_back|archived), slaDeadlineAt, auditTrail
10. **Business Rules & Invariants:** Maker cannot approve own document when Maker-Checker is enabled (Segregation of Duties). Every state transition and privileged override writes an immutable audit log with actor_id and workspace_id. Rolled-back workflows cannot leave partial financial postings committed.
11. **State Transitions:** `draft -> pending_approval -> (approved | rejected | escalated | rolled_back) -> archived`
12. **Domain Events:** `workflow.instance.started, workflow.step.approved, workflow.step.rejected, workflow.sla.breached, workflow.overridden, workflow.rolled_back`
13. **API & Service Responsibilities:** backend/src/services/workflow.service.ts + backend/src/routes/workflow.routes.ts + backend/src/routes/rules.routes.ts
14. **Database & Persistence Responsibilities:** workflows, workflow_steps, workflow_instances, workflow_actions, approval_rules (RLS workspace_id)
15. **Financial & Accounting Effects:** Blocks ledger posting or payment release until required approval status is reached; delay penalties post only via explicit ledger rule.
16. **Permission Requirements:** `workflow.read, workflow.write, workflow.approve, workflow.override (admin/owner)`
17. **Audit Requirements:** Full actor_id, role, timestamp, before/after state, and override reason logged in audit_logs.
18. **Online Behavior:** Full real-time routing, notifications, SLA timers, and external webhook/API callouts.
19. **Offline Behavior:** Local draft & pending approval queue stored in SQLite; final privileged overrides and multi-device approvals require server reconciliation.
20. **Synchronization & Conflict Behavior:** Outbox mutation with idempotency_key; server enforces optimistic version check on workflow_instances.
21. **UI Integration Points:** packages/ui Approvals inbox, Rule builder, Document detail approval bar, Notifications bell.
22. **Dependencies on Other Existing Engines:** `sales_invoice, procurement, workforce_payroll, costing_ledger`
23. **Applicable Industries:** retail, wholesale, construction, manufacturing, pharmacy, clinic, carDealer, realEstate, consulting, transport, freightTransport
24. **Explicitly Non-Applicable Industries:** other (solo micro-stall with approvals disabled)
25. **Failure & Recovery Behavior:** Failed external API hook during approval retries with exponential backoff and parks instance in review_required without corrupting financial state.
26. **Acceptance Criteria:** Maker cannot self-approve; SLA breach emits notification; dry-run simulation matches live routing.
27. **Required Tests:** `workflow.routes.test.ts, rules.routes.test.ts, omega-core-engines.test.ts`

---

## Domain 02: Fixed Assets & Maintenance (`fixed_assets`)

1. **Domain Identifier:** `OMEGA-DOMAIN-02` (`fixed_assets`)
2. **Domain Name:** Fixed Assets & Maintenance
3. **Business Purpose:** Manage fixed asset capitalization, multi-method depreciation, preventive maintenance schedules, custody transfers, downtime, and ROA.
4. **Problems Solved:** Eliminates off-book equipment loss, missed servicing, unrecorded depreciation expense, and unknown asset lifecycle cost.
5. **Business Entities & Data Models:** FixedAsset, DepreciationSchedule, MaintenancePlan, MaintenanceLog, AssetCustody, AssetTransfer, AssetRevaluation
6. **10 Individual Core Engines:** `CORE-02-001` through `CORE-02-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                                  | Detailed Behavior & Business Problem                                                        | Owner Engine    | Offline Mode      | Status                  |
| :------------ | :----------------------------------------------- | :------------------------------------------------------------------------------------------ | :-------------- | :---------------- | :---------------------- |
| `CORE-02-001` | Multi-method depreciation engine                 | Computes straight-line and declining-balance depreciation schedules in integer minor units. | `assets_rental` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-02-002` | Preventive maintenance scheduler                 | Schedules recurring asset servicing by calendar interval or usage hours.                    | `assets_rental` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-02-003` | Asset lifecycle cost engine                      | Aggregates acquisition, maintenance, spare parts, and downtime minus salvage value.         | `assets_rental` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-02-004` | Employee-assigned and entrusted asset tracking   | Tracks which employee holds custody of tools, laptops, or vehicles.                         | `assets_rental` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-02-005` | Inter-branch and inter-department asset transfer | Transfers asset location/custody between branches with audit trail.                         | `assets_rental` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-02-006` | Salvage value calculation                        | Enforces residual salvage floor so depreciation stops at salvageMinor.                      | `assets_rental` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-02-007` | Equipment spare-part replacement scheduler       | Links consumable spare parts to asset maintenance intervals.                                | `assets_rental` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-02-008` | Equipment downtime tracking                      | Records unplanned/planned downtime minutes and computes lost production cost.               | `assets_rental` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-02-009` | Asset revaluation                                | Adjusts carrying value and revaluation reserve with immutable ledger posting.               | `assets_rental` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-02-010` | Return on assets reporting                       | Computes ROA = netOperatingIncome / averageNetAssets.                                       | `assets_rental` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** assetCode, purchaseDate, costMinor, salvageMinor, usefulLifeMonths, method (straight_line|declining_balance|units_of_production), branchId, assigneeId, downtimeMinutes
9. **Output Data:** depreciationEntryMinor, bookValueMinor, maintenanceDueDate, roaPercent, downtimeCostMinor
10. **Business Rules & Invariants:** Accumulated depreciation never exceeds (costMinor - salvageMinor). Depreciation runs are idempotent per asset per fiscal period. All monetary values use integer minor units.
11. **State Transitions:** `acquired -> active -> (under_maintenance | transferred | revalued) -> disposed`
12. **Domain Events:** `asset.created, asset.depreciation.posted, asset.maintenance.scheduled, asset.transferred, asset.disposed`
13. **API & Service Responsibilities:** backend/src/services/assets/ + backend/src/routes/finance-ops.routes.ts
14. **Database & Persistence Responsibilities:** fixed_assets, asset_depreciation_schedules, asset_maintenance_logs (RLS workspace_id)
15. **Financial & Accounting Effects:** Posts periodic depreciation expense to accumulated depreciation; disposal posts gain/loss to ledger.
16. **Permission Requirements:** `accounting.read, accounting.write, asset.manage`
17. **Audit Requirements:** Every depreciation run, revaluation, custody change, and disposal records actor_id and journal_entry_id.
18. **Online Behavior:** Full depreciation batch posting, schedule generation, and disposal accounting.
19. **Offline Behavior:** Asset register lookup and maintenance checklist logging queued via outbox.
20. **Synchronization & Conflict Behavior:** Idempotent period-keyed depreciation runs prevent duplicate posting.
21. **UI Integration Points:** Accounting -> Fixed Assets tab, Operations -> Maintenance.
22. **Dependencies on Other Existing Engines:** `costing_ledger, workforce_payroll, inventory_catalog`
23. **Applicable Industries:** manufacturing, construction, transport, freightTransport, passengerTransport, clinic, restaurant, bakery, printing, agriculture, laundry
24. **Explicitly Non-Applicable Industries:** currencyExchange, consulting (when zero physical assets)
25. **Failure & Recovery Behavior:** Failed depreciation batch rolls back via Postgres RPC without partial journal entries.
26. **Acceptance Criteria:** Straight-line & declining-balance schedules sum exactly to depreciable base; double-run for same period is rejected/idempotent.
27. **Required Tests:** `finance-ops.routes.test.ts, omega-core-engines.test.ts`

---

## Domain 03: Quality Control & Compliance (`quality_compliance`)

1. **Domain Identifier:** `OMEGA-DOMAIN-03` (`quality_compliance`)
2. **Domain Name:** Quality Control & Compliance
3. **Business Purpose:** Provide dynamic QC checklists, IQC/IPQC/FQC inspection gates, NCR/CAPA tracking, waste rate calculation, and expiring license management.
4. **Problems Solved:** Prevents defective goods from reaching customers, tracks supplier defect rates, and prevents expired compliance permits.
5. **Business Entities & Data Models:** QualityEvent, QualityChecklist, NonConformanceReport, CapaAction, ComplianceLicense, DefectMetric
6. **10 Individual Core Engines:** `CORE-03-001` through `CORE-03-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                                     | Detailed Behavior & Business Problem                                                | Owner Engine     | Offline Mode      | Status                  |
| :------------ | :-------------------------------------------------- | :---------------------------------------------------------------------------------- | :--------------- | :---------------- | :---------------------- |
| `CORE-03-001` | Dynamic quality checklist engine                    | Evaluates configurable pass/fail/numeric checklist items per stage.                 | `quality_claims` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-03-002` | Non-conformance tracking (NCR)                      | Logs non-conforming materials/products with severity and disposition.               | `quality_claims` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-03-003` | Defect and waste rate calculation                   | Computes defect/scrap percentage in basis points from inspection & production runs. | `quality_claims` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-03-004` | Expiring license and compliance document management | Tracks trade/health/safety permits and alerts before expiry.                        | `quality_claims` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-03-005` | Corrective and preventive action engine (CAPA)      | Tracks root-cause, corrective action, owner, and verification closure for NCRs.     | `quality_claims` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-03-006` | Incoming quality control (IQC)                      | Inspects received purchase-order goods prior to putaway.                            | `quality_claims` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-03-007` | In-process quality control (IPQC)                   | Inspects WIP manufacturing batches between workstation steps.                       | `quality_claims` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-03-008` | Final quality control (FQC)                         | Inspects finished goods or completed repair tickets before customer handover.       | `quality_claims` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-03-009` | Quality audit trail                                 | Maintains immutable log of all inspection edits and overrides.                      | `quality_claims` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-03-010` | Standards compliance reporting                      | Exports ISO/hygiene/HACCP compliance summaries from QC and cold-storage logs.       | `quality_claims` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** inspectionStage (IQC|IPQC|FQC), targetType, targetId, checklistItems, passedCount, failedCount, defectReason, expiryDate
9. **Output Data:** qcStatus (pass|fail|quarantine), defectRateBps, ncrId, capaStatus, expiringLicenses
10. **Business Rules & Invariants:** Failed FQC/IQC cannot be silently released to sellable stock without quarantine disposition. Defect rate is computed in basis points (integer) without NaN on zero-sample inputs.
11. **State Transitions:** `pending -> inspecting -> (passed | ncr_opened -> capa_in_progress -> closed)`
12. **Domain Events:** `qc.inspection.completed, qc.ncr.opened, qc.capa.closed, compliance.license.expiring`
13. **API & Service Responsibilities:** backend/src/routes/quality.routes.ts + backend/src/routes/core-ops-extensions.routes.ts
14. **Database & Persistence Responsibilities:** quality_events, operational_checklists, cold_storage_logs (RLS workspace_id)
15. **Financial & Accounting Effects:** Quarantined/scrapped stock writes off inventory cost via stock-waste & ledger.
16. **Permission Requirements:** `inventory.read, product.write, quality.inspect`
17. **Audit Requirements:** Every QC verdict and CAPA closure records inspector_id, timestamp, and evidence.
18. **Online Behavior:** Full QC event logging, CAPA workflow, and compliance reporting.
19. **Offline Behavior:** Checklists and cold-storage/QC logs saved locally with outbox sync.
20. **Synchronization & Conflict Behavior:** Append-only inspection events with client-generated UUIDs.
21. **UI Integration Points:** Operations -> Quality & Checklists, Manufacturing -> QC Gate.
22. **Dependencies on Other Existing Engines:** `inventory_catalog, production_bom, procurement`
23. **Applicable Industries:** manufacturing, pharmacy, clinic, restaurant, bakery, butcher, dairy, grocery, autoParts, construction, printing
24. **Explicitly Non-Applicable Industries:** currencyExchange, barber
25. **Failure & Recovery Behavior:** Failed inspection automatically flags batch/lot as quarantined before stock release.
26. **Acceptance Criteria:** IQC/IPQC/FQC stages recorded; defect rate matches failed/total; checklist summary accurate.
27. **Required Tests:** `quality.routes.test.ts, core-ops-extensions.routes.test.ts`

---

## Domain 04: Business Intelligence & Forecasting (`bi_forecasting`)

1. **Domain Identifier:** `OMEGA-DOMAIN-04` (`bi_forecasting`)
2. **Domain Name:** Business Intelligence & Forecasting
3. **Business Purpose:** Deliver demand forecasting, cash flow forecasting, break-even analysis, anomaly detection, market basket cross-sell, churn prediction, profitability, what-if simulation, workforce demand, and Balanced Scorecard.
4. **Problems Solved:** Turns raw ledger, invoice, and stock movements into actionable owner decisions without exporting to spreadsheets.
5. **Business Entities & Data Models:** ForecastResult, BreakEvenReport, AnomalyAlert, CrossSellPair, ChurnScore, ProfitabilityBreakdown, ScorecardSnapshot
6. **10 Individual Core Engines:** `CORE-04-001` through `CORE-04-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                           | Detailed Behavior & Business Problem                                                   | Owner Engine        | Offline Mode      | Status                  |
| :------------ | :---------------------------------------- | :------------------------------------------------------------------------------------- | :------------------ | :---------------- | :---------------------- |
| `CORE-04-001` | Demand forecasting                        | Projects SKU demand using weighted moving average over sales velocity.                 | `forecast_insights` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-04-002` | Cash flow forecasting                     | Projects 30/60/90-day cash inflows/outflows from AR/AP/recurring schedules.            | `forecast_insights` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-04-003` | Break-even analysis                       | Computes break-even revenue and unit volume from fixed costs and contribution margin.  | `forecast_insights` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-04-004` | Financial anomaly detection               | Flags unusual expense spikes, margin drops, or out-of-pattern postings.                | `forecast_insights` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-04-005` | Basket and product association analysis   | Computes co-occurring product pairs (support & confidence) from invoices.              | `forecast_insights` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-04-006` | Customer churn prediction                 | Scores dormant/at-risk customers using RFM recency & frequency decay.                  | `forecast_insights` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-04-007` | Product and branch profitability analysis | Breaks down gross/net margin by product, variant, cost object, and currency.           | `forecast_insights` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-04-008` | What-if financial simulation              | Simulates price, volume, and cost changes against baseline margin and cash.            | `forecast_insights` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-04-009` | Workforce demand forecasting              | Estimates required shift headcount from historical hourly/daily transaction volume.    | `forecast_insights` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-04-010` | Balanced Scorecard performance engine     | Aggregates financial, customer, internal-process, and staff KPIs into a unified score. | `forecast_insights` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** workspaceId, dateRange, currency, horizonDays, fixedCostsMinor, contributionMarginBps, historicalSales
9. **Output Data:** projectedCashMinor, reorderQty, breakEvenRevenueMinor, crossSellPairs, churnRiskScore, scorecardKpis
10. **Business Rules & Invariants:** Unknown costs/margins remain null (never coerced to 0). Multi-currency reports never sum across currencies without explicit FX conversion.
11. **State Transitions:** `computed (read-only analytical projection)`
12. **Domain Events:** `bi.anomaly.detected, bi.forecast.generated`
13. **API & Service Responsibilities:** backend/src/routes/intelligence-forecast.routes.ts + backend/src/routes/analysis.routes.ts + backend/src/routes/analytics.routes.ts + backend/src/routes/core-ops-extensions.routes.ts
14. **Database & Persistence Responsibilities:** Read-only aggregation over invoices, invoice_items, journal_lines, stock_movements
15. **Financial & Accounting Effects:** Read-only; never mutates ledger balances.
16. **Permission Requirements:** `report.operational.read, report.financial.read`
17. **Audit Requirements:** Sensitive financial margin/profit reports require report.financial.read.
18. **Online Behavior:** Full cross-branch and historical multi-month analytics.
19. **Offline Behavior:** Local SQLite insights for reorder, dead-stock, cross-sell, and break-even on synced window.
20. **Synchronization & Conflict Behavior:** Read-only derived views; no outbox mutation needed.
21. **UI Integration Points:** Dashboard KPIs, Reports Hub, Inventory Insights, Customers Risk.
22. **Dependencies on Other Existing Engines:** `sales_invoice, costing_ledger, inventory_catalog, workforce_payroll`
23. **Applicable Industries:** ALL_67_INDUSTRIES (with relevant sub-metrics gated by profile)
24. **Explicitly Non-Applicable Industries:** None — core analytical layer (individual metrics gated by capability)
25. **Failure & Recovery Behavior:** Insufficient history returns explicit INSUFFICIENT_DATA / null instead of fabricated 0.
26. **Acceptance Criteria:** Break-even, cross-sell, cash forecast, and profit-report return exact integer minor units with currency grouping.
27. **Required Tests:** `analysis.routes.test.ts, intelligence-forecast.routes.test.ts, core-ops-extensions.routes.test.ts`

---

## Domain 05: Multi-Branch Management (`multi_branch`)

1. **Domain Identifier:** `OMEGA-DOMAIN-05` (`multi_branch`)
2. **Domain Name:** Multi-Branch Management
3. **Business Purpose:** Coordinate multi-branch hierarchies, branch financial consolidation, central expense allocation, inter-branch stock transfers, regional pricing, and offline branch sync.
4. **Problems Solved:** Prevents stock imbalances across stores, unallocated head-office expenses, and double-counted inter-branch revenue.
5. **Business Entities & Data Models:** Branch, BranchAssignment, InterBranchTransfer, RegionalPriceList, InterCompanyLoan, ConsolidationReport
6. **10 Individual Core Engines:** `CORE-05-001` through `CORE-05-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                                     | Detailed Behavior & Business Problem                                                    | Owner Engine        | Offline Mode      | Status                  |
| :------------ | :-------------------------------------------------- | :-------------------------------------------------------------------------------------- | :------------------ | :---------------- | :---------------------- |
| `CORE-05-001` | Branch financial consolidation                      | Aggregates branch trial balances into a workspace-level consolidated statement.         | `inventory_catalog` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-05-002` | Central expense allocation                          | Distributes head-office overhead across branches by revenue, headcount, or fixed ratio. | `inventory_catalog` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-05-003` | Automatic inter-branch inventory transfer documents | Generates balanced stock transfer out/in documents between branch warehouses.           | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-05-004` | Regional pricing engine                             | Applies branch/region-specific price lists over base catalog prices.                    | `inventory_catalog` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-05-005` | Inter-company loan tracking                         | Tracks principal, interest, and settlement balances between branches/entities.          | `inventory_catalog` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-05-006` | Inter-branch transaction elimination                | Eliminates reciprocal inter-branch sales/purchases during consolidation.                | `inventory_catalog` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-05-007` | Multi-branch inventory balancing                    | Recommends inter-branch stock transfers from overstocked to understocked branches.      | `inventory_catalog` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-05-008` | Multi-branch workforce management                   | Assigns employees and shifts across multiple branches.                                  | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-05-009` | Branch comparative reporting                        | Ranks branches side-by-side on revenue, margin, and stock turnover.                     | `inventory_catalog` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-05-010` | Offline branch-to-center synchronization            | Synchronizes branch SQLite outbox mutations to central PostgreSQL.                      | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |

8. **Input Data:** branchId, parentBranchId, sourceBranchId, targetBranchId, items, allocationRule, fxRateToBase
9. **Output Data:** branchTree, transferDocumentId, consolidatedTotals, allocatedExpenseMinor, balancedTransfers
10. **Business Rules & Invariants:** Every branch operation is scoped by workspace_id AND branch_id. Inter-branch stock transfers debit source warehouse and credit destination warehouse atomically.
11. **State Transitions:** `branch: active|archived; transfer: draft -> in_transit -> received -> reconciled`
12. **Domain Events:** `branch.created, branch.transfer.dispatched, branch.transfer.received, branch.consolidated`
13. **API & Service Responsibilities:** backend/src/routes/branch.routes.ts + backend/src/services/branch/ + backend/src/routes/accounting.routes.ts
14. **Database & Persistence Responsibilities:** branches, branch_assignments, stock_transfers (RLS workspace_id)
15. **Financial & Accounting Effects:** Central expense allocation & inter-branch eliminations post balanced journal entries.
16. **Permission Requirements:** `branch.read, branch.write, report.financial.read`
17. **Audit Requirements:** Branch assignments and transfers record actor_id and timestamps.
18. **Online Behavior:** Full branch tree, cross-branch transfer settlement, and group consolidation.
19. **Offline Behavior:** Local branch profile and outbox-queued branch transfers.
20. **Synchronization & Conflict Behavior:** Branch-scoped outbox sync with center.
21. **UI Integration Points:** Settings -> Branches, Warehouses -> Transfers, Accounting -> Consolidation.
22. **Dependencies on Other Existing Engines:** `inventory_catalog, costing_ledger, workforce_payroll, pricing_rates`
23. **Applicable Industries:** retail, wholesale, grocery, pharmacy, restaurant, clothing, autoParts, electronics, hardware, currencyExchange
24. **Explicitly Non-Applicable Industries:** other (single-location solo user)
25. **Failure & Recovery Behavior:** In-transit transfer retains inventory accountability until destination confirms receipt.
26. **Acceptance Criteria:** Branch tree resolves cleanly; inter-branch transfer preserves total workspace stock.
27. **Required Tests:** `branch.routes.test.ts, consolidation.test.ts`

---

## Domain 06: Treasury & Cash Flow (`treasury_cashflow`)

1. **Domain Identifier:** `OMEGA-DOMAIN-06` (`treasury_cashflow`)
2. **Domain Name:** Treasury & Cash Flow
3. **Business Purpose:** Manage cash flow forecasting, multi-currency cash positions, bank feeds, liquidity stress testing, loan schedules, payment batching, and intraday cash ledger.
4. **Problems Solved:** Prevents unexpected cash crunches, unmonitored bank/till balances, and fragmented multi-currency cash tracking.
5. **Business Entities & Data Models:** CashAccount, CashPosition, BankFeedStatement, LoanSchedule, PaymentBatch, IntradayCashEntry, LiquidityStressScenario
6. **10 Individual Core Engines:** `CORE-06-001` through `CORE-06-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                       | Detailed Behavior & Business Problem                                          | Owner Engine     | Offline Mode      | Status                  |
| :------------ | :------------------------------------ | :---------------------------------------------------------------------------- | :--------------- | :---------------- | :---------------------- |
| `CORE-06-001` | Cash flow forecasting                 | Projects inflows and outflows across AR, AP, and scheduled obligations.       | `costing_ledger` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-06-002` | Excess cash transfer management       | Creates sweep/transfer entries between till, bank, and reserve accounts.      | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-06-003` | Bank feed integration                 | Imports OFX/CSV/structured bank statements for matching and ledger sync.      | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-06-004` | Liquidity stress testing              | Simulates revenue drop and delayed AR scenarios against cash buffer.          | `costing_ledger` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-06-005` | Multi-currency cash position tracking | Reports real-time cash & bank balances grouped strictly by currency.          | `costing_ledger` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-06-006` | Loan and debt schedule management     | Generates principal/interest amortization schedules and tracks repayments.    | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-06-007` | Investment tracking                   | Tracks term deposits and short-term treasury instruments with maturity dates. | `costing_ledger` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-06-008` | Payment batching                      | Groups multiple supplier/payroll payouts into one approved batch.             | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-06-009` | Cash concentration                    | Consolidates branch till/sub-account surpluses into main treasury account.    | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-06-010` | Intraday cash ledger                  | Tracks real-time cash drawer/vault movements within the business day.         | `costing_ledger` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |

8. **Input Data:** accountId, currency, amountMinor, valueDate, loanPrincipalMinor, interestRateBps, stressShockBps
9. **Output Data:** multiCurrencyPosition, forecastedCashMinor, stressRunwayDays, batchPaymentStatus, intradayBalanceMinor
10. **Business Rules & Invariants:** Cash positions are never summed across currencies without explicit FX rate & base currency label. Payment batches are atomic and idempotent.
11. **State Transitions:** `batch: draft -> approved -> executing -> settled | failed`
12. **Domain Events:** `treasury.transfer.posted, treasury.batch.settled, treasury.stress.alert`
13. **API & Service Responsibilities:** backend/src/routes/finance-ops.routes.ts + backend/src/routes/accounting.routes.ts + backend/src/routes/payments.routes.ts
14. **Database & Persistence Responsibilities:** bank_statements, bank_statement_lines, payments, journal_entries
15. **Financial & Accounting Effects:** Every cash transfer, loan repayment, and payment batch posts balanced double-entry journals.
16. **Permission Requirements:** `accounting.read, accounting.write, payment.write`
17. **Audit Requirements:** All treasury transfers and payment batches log actor_id, timestamp, and journal reference.
18. **Online Behavior:** Bank feeds, payment batching, and cross-account cash concentration.
19. **Offline Behavior:** Local cash/till intraday ledger and cash count.
20. **Synchronization & Conflict Behavior:** Idempotent payment and till entries via outbox.
21. **UI Integration Points:** Accounting -> Treasury / Bank, Till -> Cash Drawer.
22. **Dependencies on Other Existing Engines:** `costing_ledger, exchange, contracts_recurring`
23. **Applicable Industries:** wholesale, retail, currencyExchange, construction, manufacturing, carDealer, realEstate, transport, freightTransport
24. **Explicitly Non-Applicable Industries:** None — core cash management applies broadly; stress testing/investments optional for micro-shops
25. **Failure & Recovery Behavior:** Failed payment batch item marks line failed without double-debiting cash account.
26. **Acceptance Criteria:** Multi-currency cash position groups strictly by currency; intraday ledger balances.
27. **Required Tests:** `finance-ops.routes.test.ts, accounting.routes.test.ts`

---

## Domain 07: Tax Engine (`tax_engine`)

1. **Domain Identifier:** `OMEGA-DOMAIN-07` (`tax_engine`)
2. **Domain Name:** Tax Engine
3. **Business Purpose:** Compute multi-jurisdiction taxes, exemptions, withholding taxes, reverse-charge VAT, product tax classes, tax returns, and tax audit trails.
4. **Problems Solved:** Prevents miscalculated VAT/sales tax, unrecorded withholding tax, and compliance penalties.
5. **Business Entities & Data Models:** TaxComponent, TaxRule, TaxExemption, WithholdingTaxEntry, TaxReturn, TaxAuditLog
6. **10 Individual Core Engines:** `CORE-07-001` through `CORE-07-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                    | Detailed Behavior & Business Problem                                           | Owner Engine     | Offline Mode      | Status                  |
| :------------ | :--------------------------------- | :----------------------------------------------------------------------------- | :--------------- | :---------------- | :---------------------- |
| `CORE-07-001` | Multi-jurisdiction tax calculation | Applies jurisdiction-specific tax components and compound/additive rules.      | `costing_ledger` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-07-002` | Tax return generation              | Aggregates taxable sales, purchases, and net tax payable for a period.         | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-07-003` | Reverse-charge VAT                 | Flags and posts self-assessed reverse-charge VAT on cross-border/B2B services. | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-07-004` | Tax exemption rules                | Applies customer/product exemption certificates with zero-tax audit reason.    | `costing_ledger` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-07-005` | Withholding tax tracking           | Deducts and tracks supplier/contractor withholding tax payable.                | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-07-006` | Tax jurisdiction determination     | Selects applicable tax jurisdiction from branch/customer/delivery address.     | `costing_ledger` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-07-007` | Tax audit trail                    | Tracks rule versions, overrides, and invoice tax drift checks.                 | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-07-008` | Product tax classification         | Maps products/services to standard, reduced, or exempt tax classes.            | `costing_ledger` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-07-009` | Dynamic tax rate matrix            | Resolves rate by effective date, jurisdiction, and tax class.                  | `costing_ledger` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-07-010` | Transfer-pricing tax adjustments   | Records tax base adjustments arising from inter-company transfer pricing.      | `costing_ledger` | `ONLINE_REQUIRED` | `MISSING`               |

8. **Input Data:** workspaceId, jurisdictionCode, productTaxClass, customerTaxStatus, lineNetMinor, taxRuleMatrix
9. **Output Data:** taxLines, totalTaxMinor, withholdingMinor, reverseChargeFlag, taxReturnSummary
10. **Business Rules & Invariants:** Tax rates are never invented; workspace tax config is authoritative. Tax rounding uses deterministic integer half-up/bankers rounding in minor units. Invoice tax drift check compares stored tax vs recalculated rule.
11. **State Transitions:** `tax_return: draft -> reviewed -> filed -> archived`
12. **Domain Events:** `tax.rule.updated, tax.return.generated, tax.drift.detected`
13. **API & Service Responsibilities:** backend/src/routes/tax.routes.ts + backend/src/services/tax/
14. **Database & Persistence Responsibilities:** tax_components, tax_rules, invoice_tax_lines (RLS workspace_id)
15. **Financial & Accounting Effects:** Posts output/input VAT and withholding liabilities to dedicated tax accounts.
16. **Permission Requirements:** `accounting.read, accounting.write, tax.manage`
17. **Audit Requirements:** Every tax rule change and return filing is logged with effective dates.
18. **Online Behavior:** Full tax return generation, drift detection, and rule management.
19. **Offline Behavior:** Offline invoice creation applies cached workspace tax rules deterministically.
20. **Synchronization & Conflict Behavior:** Tax config synced read-only to local SQLite; returns filed online.
21. **UI Integration Points:** Settings -> Tax Rules, Accounting -> Tax Return.
22. **Dependencies on Other Existing Engines:** `sales_invoice, purchasing, costing_ledger`
23. **Applicable Industries:** ALL_67_INDUSTRIES (when workspace enables tax regime)
24. **Explicitly Non-Applicable Industries:** Tax-exempt informal micro-traders (disabled by default until configured)
25. **Failure & Recovery Behavior:** Tax drift endpoint flags mismatched invoice tax lines before return filing.
26. **Acceptance Criteria:** Tax preview matches invoice tax lines; tax return aggregates input vs output tax by component.
27. **Required Tests:** `tax.routes.test.ts, tax-domain.test.ts`

---

## Domain 08: Contract Management (`contract_management`)

1. **Domain Identifier:** `OMEGA-DOMAIN-08` (`contract_management`)
2. **Domain Name:** Contract Management
3. **Business Purpose:** Manage contract lifecycles, auto-renewals, milestone billing, SLA penalties, versioning, clause libraries, e-signatures, obligations, and risk.
4. **Problems Solved:** Prevents missed contract renewals, unbilled milestones, untracked SLA penalties, and disconnected contract-to-invoice billing.
5. **Business Entities & Data Models:** Contract, ContractVersion, ContractMilestone, ContractClause, ContractObligation, SlaBreachEvent
6. **10 Individual Core Engines:** `CORE-08-001` through `CORE-08-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                  | Detailed Behavior & Business Problem                                             | Owner Engine          | Offline Mode      | Status                  |
| :------------ | :------------------------------- | :------------------------------------------------------------------------------- | :-------------------- | :---------------- | :---------------------- |
| `CORE-08-001` | Contract lifecycle management    | Manages creation, activation, pause, renewal, and termination of contracts.      | `contracts_recurring` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-08-002` | Automatic renewal triggers       | Evaluates renewal windows and notifies or auto-extends contracts.                | `contracts_recurring` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-08-003` | Milestone billing                | Converts completed contract milestones into draft/posted invoices.               | `contracts_recurring` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-08-004` | SLA penalty calculation          | Computes penalty deductions from recorded SLA breach events.                     | `contracts_recurring` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-08-005` | Contract version control         | Tracks numbered contract revisions and amendment diffs.                          | `contracts_recurring` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-08-006` | Contract clause library          | Stores reusable standard legal/commercial clauses for contract assembly.         | `contracts_recurring` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-08-007` | Electronic signature integration | Captures/verifies customer/party e-signature hash & timestamp.                   | `contracts_recurring` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-08-008` | Contract-finance integration     | Links contract schedule directly to AR/AP, revenue recognition, and deposits.    | `contracts_recurring` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-08-009` | Contract obligation tracking     | Tracks deliverables and compliance deadlines per party.                          | `contracts_recurring` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-08-010` | Contract risk analysis           | Scores contract exposure based on penalty caps, expiry, and counterparty credit. | `contracts_recurring` | `ONLINE_ENHANCED` | `MISSING`               |

8. **Input Data:** contractId, partyId, startDate, endDate, milestones, slaTerms, autoRenew, billingAmountMinor, currency
9. **Output Data:** contractStatus, nextBillingDate, milestoneInvoiceId, slaPenaltyMinor, obligationStatus
10. **Business Rules & Invariants:** Billed milestones cannot be double-billed. Contract termination preserves historical billed invoices and audit history.
11. **State Transitions:** `draft -> active -> (paused | renewed | breached | terminated | expired)`
12. **Domain Events:** `contract.created, contract.milestone.billed, contract.sla.breached, contract.renewed, contract.terminated`
13. **API & Service Responsibilities:** backend/src/routes/contracts.routes.ts + backend/src/services/contracts/
14. **Database & Persistence Responsibilities:** contracts, contract_milestones, contract_sla_events (RLS workspace_id)
15. **Financial & Accounting Effects:** Milestone billing and SLA penalties generate invoices/credit notes in ledger.
16. **Permission Requirements:** `contract.read, contract.write, invoice.write`
17. **Audit Requirements:** Contract versions, renewals, terminations, and SLA breaches are immutably logged.
18. **Online Behavior:** Full lifecycle, billing, SLA breach, and renewal automation.
19. **Offline Behavior:** Contract lookup and local milestone draft queue.
20. **Synchronization & Conflict Behavior:** Idempotent milestone billing via outbox.
21. **UI Integration Points:** Customers -> Contracts tab, Projects -> Milestones.
22. **Dependencies on Other Existing Engines:** `sales_invoice, costing_ledger, workflow_approvals`
23. **Applicable Industries:** construction, itServices, consulting, security, education, realEstate, wholesale, transport, freightTransport
24. **Explicitly Non-Applicable Industries:** bakery, fruitVegetable, barber
25. **Failure & Recovery Behavior:** Failed milestone billing rolls back without marking milestone as billed.
26. **Acceptance Criteria:** Milestone billing creates valid invoice; SLA breach computes exact penalty.
27. **Required Tests:** `contracts.routes.test.ts, contracts-recurring.test.ts`

---

## Domain 09: Project Accounting (`project_accounting`)

1. **Domain Identifier:** `OMEGA-DOMAIN-09` (`project_accounting`)
2. **Domain Name:** Project Accounting
3. **Business Purpose:** Track project WIP, percentage-of-completion (PoC) revenue, resource costs, change orders, profitability, EVM, retainage, and budget-vs-actual.
4. **Problems Solved:** Prevents under-billed projects, untracked scope creep (change orders), and hidden project cost overruns.
5. **Business Entities & Data Models:** Project, ProjectTask, ProjectCostLine, ChangeOrder, RetainageHold, EvmSnapshot
6. **10 Individual Core Engines:** `CORE-09-001` through `CORE-09-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                              | Detailed Behavior & Business Problem                                          | Owner Engine    | Offline Mode      | Status                  |
| :------------ | :------------------------------------------- | :---------------------------------------------------------------------------- | :-------------- | :---------------- | :---------------------- |
| `CORE-09-001` | Work-in-progress engine                      | Accumulates unbilled material, labor, and overhead costs in project WIP.      | `projects_time` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-09-002` | Percentage-of-completion revenue recognition | Computes earned revenue proportional to verified completion percentage.       | `projects_time` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-09-003` | Resource usage cost calculation              | Costs labor hours and equipment usage at configured rate cards.               | `projects_time` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-09-004` | Change-order impact calculation              | Adjusts project budget, timeline, and margin when scope changes are approved. | `projects_time` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-09-005` | Project profitability                        | Computes real-time project gross/net margin in integer minor units.           | `projects_time` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-09-006` | Earned Value Management                      | Computes PV, EV, AC, CPI, and SPI for project schedule/cost health.           | `projects_time` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-09-007` | Project expense allocation                   | Tags purchase bills and expenses directly to project cost centers.            | `projects_time` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-09-008` | Retainage accounting                         | Tracks withheld contract retainage percentage and release schedule.           | `projects_time` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-09-009` | Inter-project billing                        | Allocates shared resource/material charges across internal projects.          | `projects_time` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-09-010` | Project budget-versus-actual reporting       | Compares approved project budget lines against committed + actual spend.      | `projects_time` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |

8. **Input Data:** projectId, budgetMinor, actualCostMinor, plannedValueMinor, earnedValueMinor, percentCompleteBps, retainageBps
9. **Output Data:** wipBalanceMinor, recognizedRevenueMinor, cpi, spi, projectMarginMinor, retainageHeldMinor
10. **Business Rules & Invariants:** Project costs and budgets use integer minor units. Retainage held is tracked separately from earned receivable until release.
11. **State Transitions:** `planning -> active -> on_hold -> completed -> closed`
12. **Domain Events:** `project.created, project.cost.posted, project.change_order.approved, project.retainage.released`
13. **API & Service Responsibilities:** backend/src/routes/project.routes.ts + backend/src/services/project.service.ts + backend/src/routes/operations.routes.ts
14. **Database & Persistence Responsibilities:** projects, project_tasks, timesheets, project_expenses (RLS workspace_id)
15. **Financial & Accounting Effects:** Posts WIP, PoC revenue, and retainage entries to general ledger.
16. **Permission Requirements:** `project.read, project.write, report.financial.read`
17. **Audit Requirements:** Change orders and budget revisions record approver and cost impact.
18. **Online Behavior:** Full EVM, PoC, change-order, and retainage accounting.
19. **Offline Behavior:** Task updates and timesheet logging queued locally.
20. **Synchronization & Conflict Behavior:** Idempotent project task & timesheet sync.
21. **UI Integration Points:** Projects Hub, Timesheets, Project Profitability.
22. **Dependencies on Other Existing Engines:** `costing_ledger, workforce_payroll, contracts_recurring`
23. **Applicable Industries:** construction, itServices, consulting, printing, manufacturing, wedding
24. **Explicitly Non-Applicable Industries:** grocery, bakery, butcher, currencyExchange
25. **Failure & Recovery Behavior:** Zero-budget projects return null CPI/SPI instead of division-by-zero.
26. **Acceptance Criteria:** Project profitability = billed - (material + labor + allocated expense); EVM CPI/SPI accurate.
27. **Required Tests:** `project.routes.test.ts, project-costing.test.ts`

---

## Domain 10: Warehouse Management System (`wms_core`)

1. **Domain Identifier:** `OMEGA-DOMAIN-10` (`wms_core`)
2. **Domain Name:** Warehouse Management System
3. **Business Purpose:** Optimize warehouse operations: putaway, wave picking, cross-docking, bin replenishment, cycle counting, slotting, yard/dock scheduling, and multi-warehouse balancing.
4. **Problems Solved:** Eliminates lost bin inventory, slow picking, stockouts at pick faces, and inaccurate manual counts.
5. **Business Entities & Data Models:** Warehouse, StorageLocation, BinStock, CycleCount, PutawayRule, PickWave, DockSlot
6. **10 Individual Core Engines:** `CORE-10-001` through `CORE-10-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                     | Detailed Behavior & Business Problem                                                   | Owner Engine        | Offline Mode      | Status                  |
| :------------ | :---------------------------------- | :------------------------------------------------------------------------------------- | :------------------ | :---------------- | :---------------------- |
| `CORE-10-001` | Putaway strategy                    | Recommends optimal shelf/bin location for received goods based on rules/capacity.      | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-10-002` | Wave picking                        | Groups multiple sales orders into consolidated pick waves by zone/aisle.               | `inventory_catalog` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-10-003` | Cross-docking                       | Routes inbound PO items directly to outbound customer/branch orders bypassing storage. | `inventory_catalog` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-10-004` | Bin replenishment                   | Triggers internal moves from bulk reserve bins to forward pick bins.                   | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-10-005` | Automatic cycle counting            | Schedules and executes periodic blind/guided bin counts.                               | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-10-006` | Warehouse slotting optimization     | Scores fast-moving SKUs to prime ergonomic/low-travel bins.                            | `inventory_catalog` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-10-007` | Yard management                     | Tracks inbound/outbound trailers and yard staging spots.                               | `inventory_catalog` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-10-008` | Dock scheduling                     | Assigns receiving/shipping dock time slots to carriers.                                | `inventory_catalog` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-10-009` | Multi-warehouse inventory balancing | Suggests transfers across warehouses to satisfy regional demand.                       | `inventory_catalog` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-10-010` | Warehouse workforce management      | Tracks picker/packer productivity and task assignments.                                | `inventory_catalog` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** warehouseId, locationId, productId, qty, binCapacity, countQty, targetWarehouseId
9. **Output Data:** recommendedBinId, pickList, cycleVarianceQty, replenishmentTasks, slottingScore
10. **Business Rules & Invariants:** Bin quantities must reconcile with warehouse stock_levels. Cycle count completion adjusts stock strictly via approved inventory adjustment.
11. **State Transitions:** `cycle_count: open -> counting -> completed | cancelled`
12. **Domain Events:** `wms.putaway.completed, wms.bin.moved, wms.cycle_count.completed`
13. **API & Service Responsibilities:** backend/src/routes/warehouse-map.routes.ts + backend/src/routes/cycle-count.routes.ts + backend/src/routes/warehouse.routes.ts
14. **Database & Persistence Responsibilities:** warehouses, storage_locations, cycle_counts, cycle_count_lines (RLS workspace_id)
15. **Financial & Accounting Effects:** Cycle count variances post inventory shrinkage/gain to ledger.
16. **Permission Requirements:** `warehouse.read, warehouse.write, inventory.read`
17. **Audit Requirements:** Every bin move and cycle count adjustment logs actor_id and variance.
18. **Online Behavior:** Full warehouse map, cycle counting, and multi-warehouse balancing.
19. **Offline Behavior:** Local shelf/bin lookup and cycle count entry.
20. **Synchronization & Conflict Behavior:** Cycle count lines and bin moves synced via outbox.
21. **UI Integration Points:** Warehouses -> Map & Bins, Cycle Counts, Transfers.
22. **Dependencies on Other Existing Engines:** `inventory_catalog, delivery_logistics, workforce_payroll`
23. **Applicable Industries:** wholesale, retail, grocery, autoParts, buildingMaterials, hardware, pharmacy, manufacturing, electronics, furniture
24. **Explicitly Non-Applicable Industries:** consulting, barber, beautySalon, currencyExchange
25. **Failure & Recovery Behavior:** Cancelled cycle count leaves stock quantities untouched.
26. **Acceptance Criteria:** Putaway/move updates bin balances atomically; cycle count variance reconciles to stock.
27. **Required Tests:** `warehouse-map.routes.test.ts, cycle-count.routes.test.ts`

---

## Domain 11: Advanced Manufacturing — MRP / APS (`manufacturing_mrp`)

1. **Domain Identifier:** `OMEGA-DOMAIN-11` (`manufacturing_mrp`)
2. **Domain Name:** Advanced Manufacturing — MRP / APS
3. **Business Purpose:** Execute BOM/recipe explosion, MRP netting, finite-capacity workstation scheduling, shop-floor control, yield/scrap, by-product costing, subcontracting, and kanban.
4. **Problems Solved:** Prevents raw-material stockouts during production, untracked scrap losses, and inaccurate finished-goods COGS.
5. **Business Entities & Data Models:** BomDefinition, ProductionRun, Workstation, MrpPlan, SubcontractOrder, ScrapRecord
6. **10 Individual Core Engines:** `CORE-11-001` through `CORE-11-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                         | Detailed Behavior & Business Problem                                        | Owner Engine     | Offline Mode      | Status                  |
| :------------ | :-------------------------------------- | :-------------------------------------------------------------------------- | :--------------- | :---------------- | :---------------------- |
| `CORE-11-001` | Finite-capacity scheduling              | Schedules production orders against workstation capacity calendars.         | `production_bom` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-11-002` | MRP netting                             | Computes net material requirements = gross BOM demand - on_hand - on_order. | `production_bom` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-11-003` | Shop-floor control                      | Tracks workstation start/pause/complete progress for active runs.           | `production_bom` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-11-004` | Tool-life management                    | Tracks die/mold/tool usage cycles and triggers replacement alerts.          | `production_bom` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-11-005` | Production yield and waste              | Computes good output vs scrap/waste percentage per run.                     | `production_bom` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-11-006` | By-product costing                      | Allocates joint production costs across main and secondary outputs.         | `production_bom` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-11-007` | Subcontract manufacturing               | Tracks outsourced processing orders, sent materials, and service fees.      | `production_bom` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-11-008` | Kanban replenishment                    | Triggers replenishment signals when line-side buffer drops below threshold. | `production_bom` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-11-009` | Machine preventive maintenance triggers | Links machine run-hours to asset PM schedules.                              | `production_bom` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-11-010` | Production quality gates                | Requires IPQC/FQC pass before finished goods move to sellable stock.        | `production_bom` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |

8. **Input Data:** productId, bomId, targetQty, workstationId, rawMaterialsConsumed, scrapQty, byProducts, subcontractFeeMinor
9. **Output Data:** mrpShortages, scheduledStartEnd, unitCostMinor, yieldPercentBps, finishedStockIncrement
10. **Business Rules & Invariants:** Production run deducts raw materials via FIFO/AVCO cost layers and capitalizes finished goods at actual cost. Joint/by-product cost allocation sums strictly to 100% of allocable joint cost.
11. **State Transitions:** `planned -> released -> in_progress -> qc_gate -> completed | cancelled`
12. **Domain Events:** `mfg.run.started, mfg.material.consumed, mfg.scrap.recorded, mfg.run.completed`
13. **API & Service Responsibilities:** backend/src/routes/manufacturing.routes.ts + backend/src/services/manufacturing.service.ts + backend/src/routes/core-ops-extensions.routes.ts
14. **Database & Persistence Responsibilities:** boms, bom_items, manufacturing_runs, workstations, joint_cost_allocations
15. **Financial & Accounting Effects:** Moves inventory value from Raw Materials -> WIP -> Finished Goods; posts scrap expense.
16. **Permission Requirements:** `manufacturing.read, manufacturing.write, product.write`
17. **Audit Requirements:** Every production run records BOM version, operator_id, and exact cost layer movements.
18. **Online Behavior:** Full MRP netting, workstation scheduling, subcontracting, and run completion.
19. **Offline Behavior:** Local recipe/BOM lookup and simple production batch logging.
20. **Synchronization & Conflict Behavior:** Outbox-queued production runs reconciled against server cost layers.
21. **UI Integration Points:** Manufacturing Hub, BOM Editor, Production Runs.
22. **Dependencies on Other Existing Engines:** `inventory_catalog, costing_ledger, quality_claims, assets_rental`
23. **Applicable Industries:** manufacturing, bakery, butcher, dairy, restaurant, cafe, tailoring, printing, construction
24. **Explicitly Non-Applicable Industries:** currencyExchange, retail, pharmacy, travelAgency
25. **Failure & Recovery Behavior:** Failed production run rolls back material deductions and WIP entries atomically.
26. **Acceptance Criteria:** BOM explosion computes exact shortages; run completion posts balanced inventory & COGS entries.
27. **Required Tests:** `manufacturing.routes.test.ts, manufacturing-cost.test.ts`

---

## Domain 12: Fleet Telemetry (`fleet_telemetry`)

1. **Domain Identifier:** `OMEGA-DOMAIN-12` (`fleet_telemetry`)
2. **Domain Name:** Fleet Telemetry
3. **Business Purpose:** Track fleet trips, fuel consumption, driver scoring, geofencing/route deviation, vehicle usage cost, downtime, preventive maintenance, and tire lifecycle.
4. **Problems Solved:** Prevents fuel theft, unbilled fleet mileage, delayed deliveries, and unexpected vehicle breakdowns.
5. **Business Entities & Data Models:** Vehicle, Trip, TelemetryPing, FuelLog, DriverScore, TireRecord
6. **10 Individual Core Engines:** `CORE-12-001` through `CORE-12-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                | Detailed Behavior & Business Problem                                    | Owner Engine         | Offline Mode      | Status                  |
| :------------ | :----------------------------- | :---------------------------------------------------------------------- | :------------------- | :---------------- | :---------------------- |
| `CORE-12-001` | Telemetry ingestion            | Ingests GPS/odometer/speed pings from vehicle devices or mobile app.    | `delivery_logistics` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-12-002` | Fuel consumption analytics     | Computes liters/100km and flags abnormal fuel variance.                 | `delivery_logistics` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-12-003` | Driver behavior scoring        | Scores speeding, harsh braking, and on-time delivery adherence.         | `delivery_logistics` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-12-004` | Geofencing alerts              | Detects vehicle entry/exit against configured depot/customer geofences. | `delivery_logistics` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-12-005` | Fleet usage cost calculation   | Computes total cost per km/trip including fuel, toll, and depreciation. | `delivery_logistics` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-12-006` | Vehicle preventive maintenance | Triggers service alerts by odometer km or engine hours.                 | `delivery_logistics` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-12-007` | Route deviation alerts         | Flags trips straying beyond corridor threshold from planned route.      | `delivery_logistics` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-12-008` | Dynamic routing                | Orders delivery stops by distance/time-window priority.                 | `delivery_logistics` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-12-009` | Vehicle downtime cost          | Quantifies lost revenue and rental replacement cost during repair.      | `delivery_logistics` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-12-010` | Tire lifecycle management      | Tracks tire serials, tread depth, rotations, and cost per km.           | `delivery_logistics` | `OFFLINE_FIRST`   | `MISSING`               |

8. **Input Data:** vehicleId, driverId, tripId, odometerKm, fuelLiters, fuelCostMinor, gpsCoords, geofenceZone
9. **Output Data:** fuelEfficiencyKmPerL, costPerKmMinor, driverScore, geofenceAlert, maintenanceDueKm
10. **Business Rules & Invariants:** Odometer readings on a vehicle must be monotonically non-decreasing. COD collected on a trip must reconcile to trip settlement.
11. **State Transitions:** `trip: planned -> dispatched -> in_transit -> delivered -> settled`
12. **Domain Events:** `fleet.trip.dispatched, fleet.fuel.logged, fleet.geofence.breached, fleet.trip.settled`
13. **API & Service Responsibilities:** backend/src/routes/transport.routes.ts + backend/src/services/transport/
14. **Database & Persistence Responsibilities:** vehicles, transport_trips, courier_deliveries, fuel_logs (RLS workspace_id)
15. **Financial & Accounting Effects:** Posts trip revenue, driver allowances, fuel expenses, and COD settlements.
16. **Permission Requirements:** `transport.read, transport.write, delivery.write`
17. **Audit Requirements:** Trip dispatch, POD, COD settlement, and fuel logs record actor_id and timestamps.
18. **Online Behavior:** Real-time telemetry ingestion, geofencing, and dispatch.
19. **Offline Behavior:** Driver trip POD/COD capture and fuel log queued in SQLite outbox.
20. **Synchronization & Conflict Behavior:** Idempotent trip state transitions and COD settlement.
21. **UI Integration Points:** Operations -> Fleet & Dispatch, Courier Deliveries.
22. **Dependencies on Other Existing Engines:** `delivery_logistics, assets_rental, costing_ledger`
23. **Applicable Industries:** transport, freightTransport, passengerTransport, courier, wholesale, buildingMaterials, fuel
24. **Explicitly Non-Applicable Industries:** clothing, jewellery, barber, clinic, currencyExchange
25. **Failure & Recovery Behavior:** Offline GPS/POD events buffer locally and replay in chronological order on reconnect.
26. **Acceptance Criteria:** Trip COD settlement balances cash; fuel efficiency & cost/km compute without NaN.
27. **Required Tests:** `transport.routes.test.ts, logistics-and-fleet.test.ts`

---

## Domain 13: Energy & Utilities (`energy_utilities`)

1. **Domain Identifier:** `OMEGA-DOMAIN-13` (`energy_utilities`)
2. **Domain Name:** Energy & Utilities
3. **Business Purpose:** Track utility meter readings, allocate energy expenses to cost centers/branches, validate utility bills, log outages, and compute energy-related carbon.
4. **Problems Solved:** Prevents undetected utility billing overcharges, unallocated factory power costs, and unlogged generator/grid outages.
5. **Business Entities & Data Models:** UtilityMeter, MeterReading, UtilityBill, OutageLog, EnergyAllocation
6. **10 Individual Core Engines:** `CORE-13-001` through `CORE-13-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                  | Detailed Behavior & Business Problem                                         | Owner Engine   | Offline Mode      | Status                  |
| :------------ | :------------------------------- | :--------------------------------------------------------------------------- | :------------- | :---------------- | :---------------------- |
| `CORE-13-001` | Meter data integration           | Records periodic electricity, gas, and water meter readings.                 | `vertical_ops` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-13-002` | Energy expense allocation        | Allocates utility bills to branches, production lines, or cost centers.      | `vertical_ops` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-13-003` | Carbon emission calculation      | Converts kWh/fuel consumption into CO2e using configurable emission factors. | `vertical_ops` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-13-004` | Utility bill validation          | Checks billed units * tariff against actual meter consumption.               | `vertical_ops` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-13-005` | Load balancing                   | Schedules high-load equipment shifts outside peak tariff windows.            | `vertical_ops` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-13-006` | Demand response                  | Logs peak-shaving events and curtailable load credits.                       | `vertical_ops` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-13-007` | Renewable energy credit tracking | Tracks solar/REC generation certificates.                                    | `vertical_ops` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-13-008` | Sub-metering                     | Tracks machine-level or tenant-level sub-meter deltas.                       | `vertical_ops` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-13-009` | Outage logging                   | Logs grid/generator downtime start, end, and cause.                          | `vertical_ops` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-13-010` | Energy procurement               | Compares fixed vs spot utility supplier contracts.                           | `vertical_ops` | `ONLINE_REQUIRED` | `MISSING`               |

8. **Input Data:** meterId, readingValue, unit (kWh|m3|L), billingPeriod, billedAmountMinor, tariffRateMinor
9. **Output Data:** consumptionUnits, validatedBillVarianceMinor, allocatedExpenseMinor, estimatedCo2Kg
10. **Business Rules & Invariants:** Cumulative meter readings must be >= previous reading unless meter reset is flagged. Energy cost allocation sums to 100% of the validated bill.
11. **State Transitions:** `bill: ingested -> validated -> allocated -> posted`
12. **Domain Events:** `energy.reading.recorded, energy.bill.variance_detected, energy.outage.logged`
13. **API & Service Responsibilities:** Extended via vertical-ops / core-ops-extensions (additive)
14. **Database & Persistence Responsibilities:** vertical_ops_records / expense_allocations (RLS workspace_id)
15. **Financial & Accounting Effects:** Allocates utility expense across departments/branches in ledger.
16. **Permission Requirements:** `accounting.write, warehouse.write`
17. **Audit Requirements:** Meter readings and bill validations record actor_id and timestamp.
18. **Online Behavior:** Utility bill validation, tariff check, and multi-branch allocation.
19. **Offline Behavior:** Local meter reading and outage logging queued via outbox.
20. **Synchronization & Conflict Behavior:** Idempotent meter reading timestamps.
21. **UI Integration Points:** Operations -> Utilities & Energy (only for applicable industries).
22. **Dependencies on Other Existing Engines:** `costing_ledger, assets_rental, production_bom`
23. **Applicable Industries:** manufacturing, fuel, bakery, restaurant, laundry, agriculture, realEstate, construction
24. **Explicitly Non-Applicable Industries:** consulting, watches, jewellery, currencyExchange, travelAgency
25. **Failure & Recovery Behavior:** Out-of-range meter reading prompts confirmation before posting.
26. **Acceptance Criteria:** Consumption = current - previous; bill validation flags tariff discrepancy.
27. **Required Tests:** `omega-core-engines.test.ts`

---

## Domain 14: Legal Entity Consolidation (`legal_entity_consolidation`)

1. **Domain Identifier:** `OMEGA-DOMAIN-14` (`legal_entity_consolidation`)
2. **Domain Name:** Legal Entity Consolidation
3. **Business Purpose:** Consolidate multiple legal entities/workspaces with group CoA mapping, FX translation adjustment, inter-company eliminations, and minority interest.
4. **Problems Solved:** Prevents manual spreadsheet errors when owners operate multiple registered companies or holding groups.
5. **Business Entities & Data Models:** ConsolidationGroup, EntityNode, GroupCoaMapping, EliminationRule, MinorityInterestCalc, ConsolidatedStatement
6. **10 Individual Core Engines:** `CORE-14-001` through `CORE-14-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                         | Detailed Behavior & Business Problem                                        | Owner Engine     | Offline Mode      | Status                  |
| :------------ | :-------------------------------------- | :-------------------------------------------------------------------------- | :--------------- | :---------------- | :---------------------- |
| `CORE-14-001` | Inter-company transaction elimination   | Eliminates reciprocal inter-company receivables, payables, sales, and COGS. | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-14-002` | Foreign currency translation adjustment | Translates subsidiary balances at closing/average rates and records CTA.    | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-14-003` | Minority interest calculation           | Computes non-controlling interest share of equity and net income.           | `costing_ledger` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-14-004` | Consolidation tree                      | Models parent-subsidiary hierarchy and effective ownership percentages.     | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-14-005` | Group chart-of-accounts mapping         | Maps local entity account codes to standardized group CoA.                  | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-14-006` | Multi-entity journal entry              | Creates paired due-to/due-from entries across related entities.             | `costing_ledger` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-14-007` | Inter-company reconciliation            | Flags mismatched balances between paired entities before close.             | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-14-008` | Consolidated financial statements       | Generates group Balance Sheet and Income Statement.                         | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-14-009` | Transfer-pricing elimination            | Eliminates unrealized inter-company profit in ending inventory.             | `costing_ledger` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-14-010` | Ownership change management             | Handles mid-period acquisition/disposal ownership percentage changes.       | `costing_ledger` | `ONLINE_REQUIRED` | `MISSING`               |

8. **Input Data:** groupId, entityTrialBalances, ownershipPercentBps, fxRates, intercompanyPairs
9. **Output Data:** consolidatedBalanceSheet, consolidatedIncomeStatement, ctaMinor, minorityInterestMinor
10. **Business Rules & Invariants:** Consolidated debits must equal consolidated credits after eliminations and CTA. Ownership percentage must be 0..10000 bps.
11. **State Transitions:** `consolidation: draft -> eliminated -> translated -> locked`
12. **Domain Events:** `consolidation.executed, consolidation.locked`
13. **API & Service Responsibilities:** backend/src/routes/accounting.routes.ts (/consolidated-summary) + packages/validation/src/schemas/consolidation.domain.ts
14. **Database & Persistence Responsibilities:** workspaces, journal_entries, accounts (RLS workspace_id)
15. **Financial & Accounting Effects:** Produces group consolidated statements without mutating subsidiary ledgers.
16. **Permission Requirements:** `report.financial.read, accounting.write (group owner)`
17. **Audit Requirements:** Every elimination and translation adjustment is traceable to source entity.
18. **Online Behavior:** Requires server access across authorized group workspaces.
19. **Offline Behavior:** ONLINE_REQUIRED (multi-entity data resides on server).
20. **Synchronization & Conflict Behavior:** Read-only server aggregation.
21. **UI Integration Points:** Accounting -> Consolidation.
22. **Dependencies on Other Existing Engines:** `costing_ledger, exchange`
23. **Applicable Industries:** wholesale, construction, manufacturing, realEstate, freightTransport, carDealer
24. **Explicitly Non-Applicable Industries:** retail (single-entity), bakery, barber, tailoring, fruitVegetable
25. **Failure & Recovery Behavior:** Unbalanced entity trial balance blocks consolidation lock with exact discrepancy.
26. **Acceptance Criteria:** Eliminations deduct identically from debit & credit; minority interest = (100% - ownership) * netIncome.
27. **Required Tests:** `consolidation.test.ts, omega-core-engines.test.ts`

---

## Domain 15: Transfer Pricing (`transfer_pricing`)

1. **Domain Identifier:** `OMEGA-DOMAIN-15` (`transfer_pricing`)
2. **Domain Name:** Transfer Pricing
3. **Business Purpose:** Compute arm's-length inter-company transfer prices (CUP, Cost-Plus, Resale-Price, Profit-Split), loan interest, royalties, and adjustment entries.
4. **Problems Solved:** Ensures multi-entity groups price inter-company goods/services defensibly for tax compliance and subsidiary P&L fairness.
5. **Business Entities & Data Models:** TransferPricingPolicy, BenchmarkComparable, IntercompanyLoanTerm, TransferAdjustment
6. **10 Individual Core Engines:** `CORE-15-001` through `CORE-15-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                      | Detailed Behavior & Business Problem                                      | Owner Engine     | Offline Mode      | Status                  |
| :------------ | :----------------------------------- | :------------------------------------------------------------------------ | :--------------- | :---------------- | :---------------------- |
| `CORE-15-001` | Arm's-length pricing                 | Evaluates whether inter-company price falls within benchmark range.       | `costing_ledger` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-15-002` | Cost-plus pricing                    | Computes transfer price = directCostMinor * (1 + markupBps/10000).        | `costing_ledger` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-15-003` | Resale-price method                  | Computes transfer price = resalePriceMinor * (1 - resaleMarginBps/10000). | `costing_ledger` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-15-004` | Profit-split method                  | Splits combined operating profit across entities by contribution weights. | `costing_ledger` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-15-005` | Comparable uncontrolled price method | Compares internal transfer price against external third-party CUP.        | `costing_ledger` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-15-006` | Transfer-pricing documentation       | Generates structured local-file rationale summary per policy.             | `costing_ledger` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-15-007` | Inter-company loan interest          | Calculates arm's-length interest accrual on inter-company loans.          | `costing_ledger` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-15-008` | Royalty and licensing                | Computes IP/brand royalty fees as bps of net subsidiary sales.            | `costing_ledger` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-15-009` | Shared-service cost allocation       | Allocates HQ IT/HR/finance costs using driver keys.                       | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-15-010` | Transfer-pricing adjustment entries  | Generates balanced true-up journal entries for tax/book alignment.        | `costing_ledger` | `ONLINE_REQUIRED` | `MISSING`               |

8. **Input Data:** method (CUP|COST_PLUS|RESALE_PRICE|PROFIT_SPLIT), costMinor, markupBps, resalePriceMinor, grossMarginBps, comparablePriceMinor
9. **Output Data:** armLengthPriceMinor, varianceMinor, adjustmentJournalPreview, documentationSummary
10. **Business Rules & Invariants:** All transfer pricing outputs use integer minor units and deterministic rounding. Arm's-length method parameters are explicitly stored (never guessed).
11. **State Transitions:** `policy: active|archived; adjustment: proposed -> posted`
12. **Domain Events:** `transfer_pricing.calculated, transfer_pricing.adjusted`
13. **API & Service Responsibilities:** Extended via costing_ledger / consolidation domain
14. **Database & Persistence Responsibilities:** accounting_journals / policies (RLS workspace_id)
15. **Financial & Accounting Effects:** Posts year-end/period-end transfer pricing adjustment entries if approved.
16. **Permission Requirements:** `accounting.write, report.financial.read`
17. **Audit Requirements:** Stores method, comparables, and rationale for tax audit defense.
18. **Online Behavior:** ONLINE_REQUIRED for multi-entity policy & adjustment.
19. **Offline Behavior:** Pure calculation available locally via validation domain.
20. **Synchronization & Conflict Behavior:** Policy synced; adjustments posted online.
21. **UI Integration Points:** Accounting -> Consolidation / Transfer Pricing.
22. **Dependencies on Other Existing Engines:** `costing_ledger, tax_engine`
23. **Applicable Industries:** wholesale, manufacturing, construction, freightTransport
24. **Explicitly Non-Applicable Industries:** retail, grocery, bakery, barber, clinic, tailoring
25. **Failure & Recovery Behavior:** Missing comparable/markup returns validation error rather than 0.
26. **Acceptance Criteria:** CUP, Cost-Plus, Resale-Price, and Profit-Split produce exact integer minor unit prices.
27. **Required Tests:** `omega-core-engines.test.ts`

---

## Domain 16: Document Management (`document_management`)

1. **Domain Identifier:** `OMEGA-DOMAIN-16` (`document_management`)
2. **Domain Name:** Document Management
3. **Business Purpose:** Provide OCR document parsing, retention policies, e-signature workflows, versioning, full-text search, classification, routing, and access audit trails.
4. **Problems Solved:** Prevents lost supplier bills, untraceable contract edits, and unauthorized viewing of sensitive documents.
5. **Business Entities & Data Models:** DocumentRecord, DocumentRevision, RetentionPolicy, DocumentAccessLog, OcrExtraction
6. **10 Individual Core Engines:** `CORE-16-001` through `CORE-16-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                 | Detailed Behavior & Business Problem                                        | Owner Engine         | Offline Mode      | Status                  |
| :------------ | :------------------------------ | :-------------------------------------------------------------------------- | :------------------- | :---------------- | :---------------------- |
| `CORE-16-001` | OCR document parsing            | Extracts vendor, date, total, and line items from scanned receipts/bills.   | `approvals_workflow` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-16-002` | Document retention policies     | Enforces minimum retention period and legal hold flags.                     | `approvals_workflow` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-16-003` | Electronic signature workflow   | Manages signature requests, verification hash, and signed state.            | `approvals_workflow` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-16-004` | Document version control        | Maintains immutable version snapshots of edited documents.                  | `approvals_workflow` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-16-005` | Full-text search indexing       | Indexes document titles, tags, and extracted text for fast retrieval.       | `approvals_workflow` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-16-006` | Document classification         | Categorizes uploads into invoice, receipt, contract, license, or ID.        | `approvals_workflow` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-16-007` | Workflow-based document routing | Routes classified documents into Maker-Checker approval queues.             | `approvals_workflow` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-16-008` | Document access audit trail     | Logs every read, download, and share event on sensitive documents.          | `approvals_workflow` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-16-009` | Document approval               | Supports approve/reject sign-off directly on attached documents.            | `approvals_workflow` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-16-010` | Bulk document migration         | Imports and indexes batches of legacy documents during workspace migration. | `approvals_workflow` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** fileBuffer/url, documentType, workspaceId, retentionDays, actorId, searchQuery
9. **Output Data:** documentId, extractedFields, versionNumber, signedStatus, searchHits
10. **Business Rules & Invariants:** Retention lock prevents deletion before retentionDays expires. Every view/download of restricted documents writes an access audit entry.
11. **State Transitions:** `uploaded -> classified -> (pending_signature -> signed) -> archived`
12. **Domain Events:** `doc.uploaded, doc.ocr.parsed, doc.signed, doc.accessed`
13. **API & Service Responsibilities:** backend/src/routes/ingest.routes.ts + backend/src/routes/audit.routes.ts + packages/validation/src/schemas/document-revisions.ts
14. **Database & Persistence Responsibilities:** document_revisions, attachments, audit_logs (RLS workspace_id)
15. **Financial & Accounting Effects:** None directly; OCR feeds draft bills/expenses for human confirmation.
16. **Permission Requirements:** `document.read, document.write, audit.read`
17. **Audit Requirements:** Full version history and access log.
18. **Online Behavior:** Cloud storage, OCR parsing, and full-text search.
19. **Offline Behavior:** Local attachment queue and cached metadata.
20. **Synchronization & Conflict Behavior:** Attachment blobs queued and uploaded on reconnect.
21. **UI Integration Points:** Operations -> Documents / OCR Inbox, Entity Attachments.
22. **Dependencies on Other Existing Engines:** `approvals_workflow, compliance_vault`
23. **Applicable Industries:** ALL_67_INDUSTRIES (OCR/attachments broad; retention/e-sign for regulated/B2B)
24. **Explicitly Non-Applicable Industries:** None
25. **Failure & Recovery Behavior:** OCR extraction failure falls back cleanly to manual entry without losing file.
26. **Acceptance Criteria:** Revisions increment monotonically; access log captures actor_id.
27. **Required Tests:** `ingest.routes.test.ts, document-revisions.test.ts`

---

## Domain 17: Risk Management (`risk_management`)

1. **Domain Identifier:** `OMEGA-DOMAIN-17` (`risk_management`)
2. **Domain Name:** Risk Management
3. **Business Purpose:** Assess credit risk, operational risk register, market/FX exposure, liquidity risk, risk heatmaps, scenarios, counterparty risk, mitigations, and KRIs.
4. **Problems Solved:** Gives owners early warning of customer default, FX exposure, supplier concentration, and operational hazards.
5. **Business Entities & Data Models:** RiskRegisterEntry, CreditRiskScore, KriMetric, RiskMitigation, InsuranceLink
6. **10 Individual Core Engines:** `CORE-17-001` through `CORE-17-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name              | Detailed Behavior & Business Problem                                 | Owner Engine        | Offline Mode      | Status                  |
| :------------ | :--------------------------- | :------------------------------------------------------------------- | :------------------ | :---------------- | :---------------------- |
| `CORE-17-001` | Credit risk scoring          | Scores customer default risk from payment history and overdue aging. | `forecast_insights` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-17-002` | Operational risk register    | Logs operational risks with likelihood, impact, owner, and status.   | `forecast_insights` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-17-003` | Market exposure tracking     | Measures net open FX and commodity/gold price exposure.              | `forecast_insights` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-17-004` | Liquidity risk modeling      | Models cash runway under stressed receivable collection delays.      | `forecast_insights` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-17-005` | Risk heatmap                 | Maps likelihood x impact matrix across active risk register items.   | `forecast_insights` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-17-006` | Risk scenario analysis       | Evaluates financial impact of configurable shock scenarios.          | `forecast_insights` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-17-007` | Counterparty risk assessment | Assesses supplier & broker concentration and fulfillment risk.       | `forecast_insights` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-17-008` | Risk mitigation tracking     | Tracks mitigation action plans and residual risk reduction.          | `forecast_insights` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-17-009` | Key Risk Indicator engine    | Monitors numeric KRI thresholds (DSO, concentration, cash ratio).    | `forecast_insights` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-17-010` | Insurance policy integration | Links active insurance policies and coverage caps to risk items.     | `forecast_insights` | `ONLINE_REQUIRED` | `MISSING`               |

8. **Input Data:** customerId, exposureMinor, overdueDays, fxNetPositionMinor, probabilityScore, impactScore
9. **Output Data:** creditRiskTier, heatmapCell, kriStatus (green|amber|red), recommendedLimitMinor
10. **Business Rules & Invariants:** Risk score inputs and thresholds are deterministic and workspace-scoped.
11. **State Transitions:** `risk_entry: identified -> assessed -> mitigating -> monitored -> closed`
12. **Domain Events:** `risk.kri.breached, risk.credit.downgraded`
13. **API & Service Responsibilities:** backend/src/routes/analysis.routes.ts + backend/src/services/credit-limit.ts
14. **Database & Persistence Responsibilities:** customers, invoices, fx_positions, operational_risk_register (RLS workspace_id)
15. **Financial & Accounting Effects:** Feeds bad-debt provision and credit-limit blocks.
16. **Permission Requirements:** `report.operational.read, report.financial.read`
17. **Audit Requirements:** Risk overrides and credit limit changes are logged.
18. **Online Behavior:** Full portfolio risk, FX exposure, and KRI scoring.
19. **Offline Behavior:** Cached customer credit risk tier enforced during offline invoicing.
20. **Synchronization & Conflict Behavior:** Credit limits and risk tiers hydrated to local SQLite.
21. **UI Integration Points:** Customers -> Risk, Accounting -> Risk & Exposure.
22. **Dependencies on Other Existing Engines:** `costing_ledger, exchange, sales_invoice`
23. **Applicable Industries:** wholesale, currencyExchange, construction, carDealer, realEstate, freightTransport, manufacturing
24. **Explicitly Non-Applicable Industries:** bakery, cafe, barber
25. **Failure & Recovery Behavior:** Missing payment history yields UNKNOWN risk tier rather than false low risk.
26. **Acceptance Criteria:** Credit risk tier reflects overdue aging; KRI thresholds trigger amber/red accurately.
27. **Required Tests:** `analysis.routes.test.ts, customer-risk.test.ts`

---

## Domain 18: Fraud Detection (`fraud_detection`)

1. **Domain Identifier:** `OMEGA-DOMAIN-18` (`fraud_detection`)
2. **Domain Name:** Fraud Detection
3. **Business Purpose:** Detect duplicate invoices, split transactions, Benford's Law anomalies, suspicious rounding, fake suppliers, expense anomalies, and Segregation-of-Duties violations.
4. **Problems Solved:** Catches employee collusion, duplicate supplier billing, threshold-splitting to bypass approvals, and phantom vendors.
5. **Business Entities & Data Models:** FraudAlert, FraudRule, SodViolation, DuplicateCandidate, BenfordReport
6. **10 Individual Core Engines:** `CORE-18-001` through `CORE-18-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                  | Detailed Behavior & Business Problem                                                 | Owner Engine         | Offline Mode      | Status                  |
| :------------ | :------------------------------- | :----------------------------------------------------------------------------------- | :------------------- | :---------------- | :---------------------- |
| `CORE-18-001` | Anomaly detection                | Flags statistical outliers in transaction amounts and frequency.                     | `approvals_workflow` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-18-002` | Benford's Law analysis           | Compares leading-digit distribution of amounts against Benford expected frequencies. | `approvals_workflow` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-18-003` | Duplicate invoice detection      | Detects same supplier/customer + identical amount + close date invoices.             | `approvals_workflow` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-18-004` | Transaction splitting detection  | Detects multiple same-day transactions just below approval threshold.                | `approvals_workflow` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-18-005` | Fake supplier detection          | Flags suppliers sharing bank accounts, phones, or created/paid by same user.         | `approvals_workflow` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-18-006` | Expense pattern analysis         | Flags weekend/off-hours or repeated round-number expense claims.                     | `approvals_workflow` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-18-007` | Segregation-of-duties checking   | Detects users holding conflicting create+approve or vendor+pay capabilities.         | `approvals_workflow` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-18-008` | Suspicious rounding detection    | Flags excessive exact-hundred/thousand rounded invoice or expense entries.           | `approvals_workflow` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-18-009` | Behavioral biometric integration | Placeholder/external hook for keystroke/session anomaly signals.                     | `approvals_workflow` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-18-010` | Real-time fraud alerts           | Emits immediate owner alert on high-severity rule match.                             | `approvals_workflow` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** invoices, expenses, suppliers, approvalThresholdMinor, actorRoles, journalLines
9. **Output Data:** fraudAlerts, severity (low|medium|high|critical), benfordDeviation, sodViolations
10. **Business Rules & Invariants:** Fraud flags never silently delete or alter posted financial documents; they raise alerts for review. All checks run strictly within workspace_id.
11. **State Transitions:** `alert: open -> investigating -> confirmed_fraud | false_positive`
12. **Domain Events:** `fraud.alert.raised, fraud.sod.violation_detected`
13. **API & Service Responsibilities:** backend/src/routes/audit.routes.ts + backend/src/routes/exchange.routes.ts + extended analysis
14. **Database & Persistence Responsibilities:** audit_logs, invoices, suppliers, journal_entries
15. **Financial & Accounting Effects:** Read-only detection; blocks suspicious payout only when linked to Maker-Checker hold.
16. **Permission Requirements:** `audit.read, report.financial.read`
17. **Audit Requirements:** Alert resolution requires reviewer_id and resolution note.
18. **Online Behavior:** Full cross-history Benford, duplicate, split-tx, and SoD scan.
19. **Offline Behavior:** Local duplicate invoice & rounding check available as pure domain function.
20. **Synchronization & Conflict Behavior:** Alerts generated server-side and surfaced to owner.
21. **UI Integration Points:** Settings/Audit -> Fraud & Controls.
22. **Dependencies on Other Existing Engines:** `approvals_workflow, costing_ledger, procurement`
23. **Applicable Industries:** wholesale, retail, construction, manufacturing, currencyExchange, pharmacy, carDealer, realEstate, freightTransport
24. **Explicitly Non-Applicable Industries:** other (solo 1-person shop with no employees)
25. **Failure & Recovery Behavior:** Small sample sizes (< 30 tx) skip Benford chi-square and report INSUFFICIENT_SAMPLE.
26. **Acceptance Criteria:** Detects exact duplicate supplier+amount+date; detects split transactions just below approval threshold; detects same-user Maker/Checker.
27. **Required Tests:** `omega-core-engines.test.ts`

---

## Domain 19: Incentives & Commission (`incentives_commission`)

1. **Domain Identifier:** `OMEGA-DOMAIN-19` (`incentives_commission`)
2. **Domain Name:** Incentives & Commission
3. **Business Purpose:** Compute tiered, margin-based, team, and multi-currency sales commissions with targets, accrual/payout, clawbacks on returns, and territory mapping.
4. **Problems Solved:** Eliminates manual commission spreadsheets and ensures returned/unpaid invoices trigger accurate clawbacks.
5. **Business Entities & Data Models:** CommissionPlan, CommissionTier, SalesTarget, CommissionAccrual, CommissionClawback, TerritoryAssignment
6. **10 Individual Core Engines:** `CORE-19-001` through `CORE-19-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name               | Detailed Behavior & Business Problem                                             | Owner Engine        | Offline Mode      | Status                  |
| :------------ | :---------------------------- | :------------------------------------------------------------------------------- | :------------------ | :---------------- | :---------------------- |
| `CORE-19-001` | Tiered commission calculation | Applies progressive or cliff rate brackets across sales volume.                  | `workforce_payroll` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-19-002` | Revenue sharing               | Splits revenue share between partner/stylist/technician and business.            | `workforce_payroll` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-19-003` | Sales target tracking         | Tracks periodic quota attainment % per rep or branch.                            | `workforce_payroll` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-19-004` | Multi-currency commissions    | Accrues commissions grouped by transaction currency or converted at policy rate. | `workforce_payroll` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-19-005` | Accrual and payout            | Tracks accrued vs settled commissions into payroll.                              | `workforce_payroll` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-19-006` | Commission clawback           | Reverses earned commission when underlying invoice is returned or written off.   | `workforce_payroll` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-19-007` | Team commission distribution  | Splits pool commission across team members by weight.                            | `workforce_payroll` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-19-008` | Margin-based commission       | Computes commission on gross profit rather than gross revenue.                   | `workforce_payroll` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-19-009` | Commission audit trail        | Links every commission line to invoice, margin, and plan version.                | `workforce_payroll` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-19-010` | Sales territory mapping       | Assigns customers/regions to reps for automatic attribution.                     | `workforce_payroll` | `ONLINE_REQUIRED` | `MISSING`               |

8. **Input Data:** employeeId, invoiceId, netSalesMinor, grossMarginMinor, currency, planTiers, returnAmountMinor
9. **Output Data:** commissionMinor, effectiveRateBps, clawbackMinor, targetAttainmentBps
10. **Business Rules & Invariants:** Commission math uses integer minor units and basis points. Cancelled or returned invoices generate proportional clawback entries.
11. **State Transitions:** `accrual: pending -> earned -> approved -> paid | clawed_back`
12. **Domain Events:** `commission.accrued, commission.clawed_back, commission.paid`
13. **API & Service Responsibilities:** backend/src/routes/compensation.routes.ts + packages/validation/src/schemas/compensation-plan.ts
14. **Database & Persistence Responsibilities:** compensation_plans, commission_entries, payroll_runs (RLS workspace_id)
15. **Financial & Accounting Effects:** Accrues commission expense and payable; integrates with payroll payout.
16. **Permission Requirements:** `hr.read, payroll.write, report.financial.read`
17. **Audit Requirements:** Every accrual and clawback links to source invoice_id and plan_id.
18. **Online Behavior:** Full accrual, target attainment, and payroll payout.
19. **Offline Behavior:** Read-only commission estimate on local sales.
20. **Synchronization & Conflict Behavior:** Server-authoritative commission calculation on synced invoices.
21. **UI Integration Points:** HR -> Compensation & Commissions.
22. **Dependencies on Other Existing Engines:** `workforce_payroll, sales_invoice, costing_ledger`
23. **Applicable Industries:** retail, wholesale, carDealer, realEstate, electronics, mobilePhones, beautySalon, barber, travelAgency, itServices
24. **Explicitly Non-Applicable Industries:** fuel, bakery, grocery (flat hourly)
25. **Failure & Recovery Behavior:** Invoice void/return automatically creates negative commission adjustment.
26. **Acceptance Criteria:** Tiered and margin-based commissions compute exact minor units; return triggers clawback.
27. **Required Tests:** `compensation.routes.test.ts`

---

## Domain 20: Loyalty & Points (`loyalty_points`)

1. **Domain Identifier:** `OMEGA-DOMAIN-20` (`loyalty_points`)
2. **Domain Name:** Loyalty & Points
3. **Business Purpose:** Operate points earn/redemption, tiered loyalty, expiry, referrals, promo campaigns, loyalty liability accounting, and analytics.
4. **Problems Solved:** Drives repeat foot traffic while accurately accounting for unredeemed points as a balance-sheet liability.
5. **Business Entities & Data Models:** LoyaltyAccount, LoyaltyTransaction, LoyaltyTier, ReferralReward, GiftCard, StoreCredit
6. **10 Individual Core Engines:** `CORE-20-001` through `CORE-20-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name              | Detailed Behavior & Business Problem                                  | Owner Engine    | Offline Mode      | Status                  |
| :------------ | :--------------------------- | :-------------------------------------------------------------------- | :-------------- | :---------------- | :---------------------- |
| `CORE-20-001` | Points earn and redemption   | Awards points on paid sales and redeems points for invoice discounts. | `sales_invoice` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-20-002` | Tiered loyalty programs      | Promotes customers across Silver/Gold/VIP tiers by spend or points.   | `sales_invoice` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-20-003` | Expired points management    | Expires unused points past TTL and releases liability.                | `sales_invoice` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-20-004` | Referral rewards             | Credits referrer and referee upon first qualified purchase.           | `sales_invoice` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-20-005` | Promotional campaigns        | Applies multiplier/bonus points during scheduled promo windows.       | `sales_invoice` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-20-006` | Partner-network points       | Supports cross-merchant coalition point earn/burn.                    | `sales_invoice` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-20-007` | Loyalty liability accounting | Quantifies unredeemed points monetary value as deferred liability.    | `sales_invoice` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-20-008` | Personalized offers          | Suggests targeted promos based on customer RFM & basket history.      | `sales_invoice` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-20-009` | Gamification                 | Tracks milestone badges and streak rewards.                           | `sales_invoice` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-20-010` | Loyalty analytics            | Measures redemption rate, repeat purchase lift, and breakage.         | `sales_invoice` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** customerId, invoiceAmountMinor, pointsDelta, tierId, expiryDate, referralCode
9. **Output Data:** pointsBalance, discountMinor, tierName, liabilityMinor
10. **Business Rules & Invariants:** Points balance cannot go negative on redemption. Points redemption cannot exceed invoice payable total.
11. **State Transitions:** `points: earned -> active -> (redeemed | expired)`
12. **Domain Events:** `loyalty.points.earned, loyalty.points.redeemed, loyalty.points.expired, referral.rewarded`
13. **API & Service Responsibilities:** backend/src/routes/loyalty-credit.routes.ts + backend/src/routes/referral.routes.ts + backend/src/routes/promotions.routes.ts
14. **Database & Persistence Responsibilities:** loyalty_accounts, loyalty_transactions, gift_cards, store_credits (RLS workspace_id)
15. **Financial & Accounting Effects:** Tracks deferred loyalty liability and discount contra-revenue.
16. **Permission Requirements:** `customer.read, customer.write, invoice.write`
17. **Audit Requirements:** All point grants, redemptions, and expirations are append-only ledger rows.
18. **Online Behavior:** Real-time cross-branch points earn/redeem and referral tracking.
19. **Offline Behavior:** Local points balance display; redemption queues with conflict check.
20. **Synchronization & Conflict Behavior:** Append-only loyalty transactions reconciled server-side.
21. **UI Integration Points:** Customers -> Loyalty & Store Credit, POS/Till -> Redeem.
22. **Dependencies on Other Existing Engines:** `sales_invoice, costing_ledger`
23. **Applicable Industries:** retail, grocery, cafe, restaurant, bakery, clothing, shoes, cosmetics, pharmacy, beautySalon, barber, giftShop
24. **Explicitly Non-Applicable Industries:** construction, freightTransport, currencyExchange
25. **Failure & Recovery Behavior:** Insufficient points on sync flags conflict rather than over-discounting.
26. **Acceptance Criteria:** Earn/redeem balances reconcile; gift card & store credit cannot overdraw.
27. **Required Tests:** `loyalty-credit.routes.test.ts, loyalty-and-credit.test.ts`

---

## Domain 21: Omnichannel Inventory Synchronization (`omnichannel_sync`)

1. **Domain Identifier:** `OMEGA-DOMAIN-21` (`omnichannel_sync`)
2. **Domain Name:** Omnichannel Inventory Synchronization
3. **Business Purpose:** Synchronize available-to-promise inventory across POS, storefront, and marketplaces with safety stock, channel allocation, fee calc, and oversell prevention.
4. **Problems Solved:** Prevents selling the last unit simultaneously online and in-store and tracks true net margin after marketplace fees.
5. **Business Entities & Data Models:** ChannelAllocation, InventoryReservation, ChannelPriceRule, MarketplaceFeeRule
6. **10 Individual Core Engines:** `CORE-21-001` through `CORE-21-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                     | Detailed Behavior & Business Problem                                  | Owner Engine        | Offline Mode      | Status                  |
| :------------ | :---------------------------------- | :-------------------------------------------------------------------- | :------------------ | :---------------- | :---------------------- |
| `CORE-21-001` | Real-time inventory synchronization | Pushes stock delta updates to storefront and connected channels.      | `inventory_catalog` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-21-002` | Channel inventory allocation        | Reserves dedicated stock pools per sales channel.                     | `inventory_catalog` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-21-003` | Safety stock management             | Withholds configurable buffer units from online ATP.                  | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-21-004` | Marketplace fee calculation         | Computes platform commission + payment gateway fee in minor units.    | `inventory_catalog` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-21-005` | Unified order routing               | Routes online orders to nearest warehouse with available stock.       | `inventory_catalog` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-21-006` | Channel-specific pricing            | Applies channel price list overrides (POS vs Web vs Marketplace).     | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-21-007` | Overselling prevention              | Atomically reserves stock at order placement to prevent negative ATP. | `inventory_catalog` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-21-008` | Return synchronization              | Restocks returned online orders back into channel ATP.                | `inventory_catalog` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-21-009` | Cross-channel fulfillment           | Supports buy-online-pickup-in-store (BOPIS) and ship-from-store.      | `inventory_catalog` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-21-010` | Channel profitability               | Compares net revenue minus COGS, shipping, and channel fees.          | `inventory_catalog` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** productId, warehouseId, channelId, onHandQty, reservedQty, safetyStockQty, grossSaleMinor, feeBps
9. **Output Data:** atpQty, channelAllocatedQty, marketplaceFeeMinor, netChannelProfitMinor
10. **Business Rules & Invariants:** Sum of hard reservations + channel allocations cannot exceed sellable on-hand minus safety stock. Oversell prevention uses atomic reservation check.
11. **State Transitions:** `reservation: active -> fulfilled | released | expired`
12. **Domain Events:** `channel.stock.synced, reservation.created, channel.oversell.blocked`
13. **API & Service Responsibilities:** backend/src/routes/inventory-reservations.routes.ts + backend/src/routes/storefront.routes.ts + backend/src/routes/market.routes.ts
14. **Database & Persistence Responsibilities:** inventory_reservations, stock_levels, storefront_orders (RLS workspace_id)
15. **Financial & Accounting Effects:** Deducts marketplace fees to compute net channel profitability.
16. **Permission Requirements:** `inventory.read, product.write, orders.write`
17. **Audit Requirements:** Reservation creation and release logged with channel source.
18. **Online Behavior:** Real-time ATP reservation and storefront sync.
19. **Offline Behavior:** Local POS sells against local warehouse buffer; conflicts flagged on sync.
20. **Synchronization & Conflict Behavior:** Atomic server-side reservation check on sync.
21. **UI Integration Points:** Storefront Settings, Inventory -> Reservations.
22. **Dependencies on Other Existing Engines:** `inventory_catalog, sales_orders, pricing_rates`
23. **Applicable Industries:** retail, clothing, shoes, electronics, mobilePhones, cosmetics, stationery, giftShop, homeAppliances
24. **Explicitly Non-Applicable Industries:** barber, clinic, construction, fuel
25. **Failure & Recovery Behavior:** Expired unconfirmed reservations automatically release back to ATP.
26. **Acceptance Criteria:** Concurrent reservation cannot exceed available stock; marketplace fee math exact.
27. **Required Tests:** `inventory-reservations.routes.test.ts, storefront.routes.test.ts`

---

## Domain 22: Dropshipping (`dropshipping`)

1. **Domain Identifier:** `OMEGA-DOMAIN-22` (`dropshipping`)
2. **Domain Name:** Dropshipping
3. **Business Purpose:** Automate supplier routing, blind-shipping POs, dropship margin calculation, fulfillment tracking, and supplier return routing without holding warehouse stock.
4. **Problems Solved:** Enables merchants to fulfill direct-to-customer supplier orders cleanly with accurate margin and tracking.
5. **Business Entities & Data Models:** DropshipOrder, SupplierRoute, DropshipShipment, DropshipMargin
6. **10 Individual Core Engines:** `CORE-22-001` through `CORE-22-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                     | Detailed Behavior & Business Problem                                  | Owner Engine  | Offline Mode      | Status                  |
| :------------ | :---------------------------------- | :-------------------------------------------------------------------- | :------------ | :---------------- | :---------------------- |
| `CORE-22-001` | Supplier auto-routing               | Selects optimal dropship supplier by price, stock, and lead time.     | `procurement` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-22-002` | Blind shipping                      | Flags PO packing slip to display merchant brand instead of supplier.  | `procurement` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-22-003` | Purchase-order automation           | Auto-generates linked supplier PO when dropship sales order confirms. | `procurement` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-22-004` | Margin calculation                  | Computes net dropship margin = sell - supplierCost - shippingMinor.   | `procurement` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-22-005` | Fulfillment tracking                | Tracks supplier tracking number and delivery milestones.              | `procurement` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-22-006` | Customer order-status communication | Notifies customer of supplier dispatch and tracking.                  | `procurement` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-22-007` | Supplier return routing             | Routes customer RMA directly back to originating supplier.            | `procurement` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-22-008` | Multi-supplier fulfillment          | Splits a multi-line order across multiple dropship suppliers.         | `procurement` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-22-009` | Supplier inventory visibility       | Stores/queries supplier-reported available quantity.                  | `procurement` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-22-010` | Dropshipping profitability          | Aggregates net profit across dropship orders vs stocked orders.       | `procurement` | `ONLINE_ENHANCED` | `MISSING`               |

8. **Input Data:** salesOrderId, lines, supplierCandidates, customerAddress, blindShipFlag, supplierCostMinor, sellPriceMinor
9. **Output Data:** generatedPoId, selectedSupplierId, marginMinor, marginBps, trackingStatus
10. **Business Rules & Invariants:** Dropship orders do not decrement local warehouse stock_levels. Blind shipping strips supplier branding from customer packing slips.
11. **State Transitions:** `dropship: pending_po -> po_sent -> supplier_shipped -> delivered | returned`
12. **Domain Events:** `dropship.po.created, dropship.shipped, dropship.delivered`
13. **API & Service Responsibilities:** Extended via purchasing + sales_orders services
14. **Database & Persistence Responsibilities:** purchase_orders (fulfillment_mode=dropship), sales_orders
15. **Financial & Accounting Effects:** Posts revenue on delivery and AP to supplier without intermediate inventory asset.
16. **Permission Requirements:** `orders.write, purchasing.write`
17. **Audit Requirements:** Links sales_order_id <-> purchase_order_id <-> supplier_id.
18. **Online Behavior:** ONLINE_REQUIRED for supplier PO dispatch & tracking.
19. **Offline Behavior:** Margin & supplier selection domain helpers work locally.
20. **Synchronization & Conflict Behavior:** Sales order draft queued offline; supplier PO dispatched online.
21. **UI Integration Points:** Sales Orders -> Dropship Fulfillment.
22. **Dependencies on Other Existing Engines:** `sales_orders, procurement, costing_ledger`
23. **Applicable Industries:** wholesale, retail, electronics, furniture, homeAppliances, autoParts
24. **Explicitly Non-Applicable Industries:** bakery, cafe, restaurant, barber, clinic
25. **Failure & Recovery Behavior:** Supplier cancellation triggers re-routing to backup supplier or customer refund.
26. **Acceptance Criteria:** Auto-routing selects lowest landed-cost in-stock supplier; margin computed without touching stock.
27. **Required Tests:** `omega-core-engines.test.ts`

---

## Domain 23: Returns & RMA (`returns_rma`)

1. **Domain Identifier:** `OMEGA-DOMAIN-23` (`returns_rma`)
2. **Domain Name:** Returns & RMA
3. **Business Purpose:** Handle RMA authorization, reason coding, inspection/grading, restocking fee/cost calculation, refund vs exchange, and supplier return routing.
4. **Problems Solved:** Prevents untracked inventory leaks on returns, improper cash refunds, and lost warranty recovery from suppliers.
5. **Business Entities & Data Models:** RmaAuthorization, InvoiceReturn, ReturnLine, ReturnDisposition, RestockingFee
6. **10 Individual Core Engines:** `CORE-23-001` through `CORE-23-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                 | Detailed Behavior & Business Problem                                        | Owner Engine    | Offline Mode      | Status                  |
| :------------ | :------------------------------ | :-------------------------------------------------------------------------- | :-------------- | :---------------- | :---------------------- |
| `CORE-23-001` | Return authorization            | Issues tracked RMA authorization bounded by return policy window.           | `sales_invoice` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-23-002` | Return reason classification    | Categorizes defective, wrong-item, size-exchange, or buyer-remorse.         | `sales_invoice` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-23-003` | Inspection and grading          | Grades returned goods as A-grade resellable, refurbish, or scrap.           | `sales_invoice` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-23-004` | Restocking cost calculation     | Computes restocking fee deduction in integer minor units.                   | `sales_invoice` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-23-005` | Refund-versus-exchange decision | Routes settlement to cash refund, store credit, or immediate item exchange. | `sales_invoice` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-23-006` | RMA tracking                    | Tracks RMA lifecycle from request through final settlement.                 | `sales_invoice` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-23-007` | Supplier return routing         | Links defective customer returns to supplier credit/replacement.            | `sales_invoice` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-23-008` | Warranty-versus-return rules    | Routes in-warranty defects to repair/claim vs retail return.                | `sales_invoice` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-23-009` | Reverse logistics cost          | Tracks return shipping and inspection handling cost.                        | `sales_invoice` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-23-010` | RMA analytics                   | Reports return rate by SKU, supplier, and reason code.                      | `sales_invoice` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** invoiceId, returnLines, reasonCode, conditionGrade (resellable|damaged|scrap), refundMethod, restockingFeeBps
9. **Output Data:** returnId, refundMinor, restockedQty, scrappedQty, creditNoteId
10. **Business Rules & Invariants:** Cumulative returned quantity per invoice line cannot exceed original sold quantity. Return disposition determines whether cost returns to inventory asset or posts to scrap/write-off.
11. **State Transitions:** `rma: requested -> authorized -> inspected -> (refunded | exchanged | rejected)`
12. **Domain Events:** `rma.authorized, return.inspected, return.refunded, return.exchanged`
13. **API & Service Responsibilities:** backend/src/routes/invoice-return.routes.ts + backend/src/routes/warranty.routes.ts
14. **Database & Persistence Responsibilities:** invoice_returns, invoice_return_items, warranty_claims (RLS workspace_id)
15. **Financial & Accounting Effects:** Posts sales return contra-revenue, tax reversal, cash/store-credit refund, and inventory restock/scrap.
16. **Permission Requirements:** `invoice.return, warehouse.write, payment.write`
17. **Audit Requirements:** Every return, grade, and refund links to original invoice_id and inspector_id.
18. **Online Behavior:** Full RMA, exchange, refund, and supplier return routing.
19. **Offline Behavior:** Local invoice return & exchange supported in SQLite.
20. **Synchronization & Conflict Behavior:** Idempotent return document synced via outbox.
21. **UI Integration Points:** Invoices -> Return / Exchange, Operations -> RMA.
22. **Dependencies on Other Existing Engines:** `sales_invoice, inventory_catalog, quality_claims, costing_ledger`
23. **Applicable Industries:** retail, wholesale, clothing, shoes, electronics, mobilePhones, computers, autoParts, homeAppliances, furniture
24. **Explicitly Non-Applicable Industries:** barber, clinic, restaurant (dine-in void instead of physical RMA)
25. **Failure & Recovery Behavior:** Over-return attempt is rejected with 400/409 before any ledger mutation.
26. **Acceptance Criteria:** Return reverses proportional revenue/tax and updates inventory & customer balance.
27. **Required Tests:** `invoice-return.routes.test.ts, warranty.routes.test.ts`

---

## Domain 24: Serialization & Traceability (`serialization_traceability`)

1. **Domain Identifier:** `OMEGA-DOMAIN-24` (`serialization_traceability`)
2. **Domain Name:** Serialization & Traceability
3. **Business Purpose:** Track unique serial/IMEI/VIN numbers, batch/lot genealogy, expiry, warranty linkage, chain of custody, product recalls, and serialized valuation.
4. **Problems Solved:** Prevents IMEI/serial swaps, enables targeted recalls, and proves authenticity/warranty coverage.
5. **Business Entities & Data Models:** SerialUnit, SerialHold, LotTrail, RecallNotice, CustodyTransfer
6. **10 Individual Core Engines:** `CORE-24-001` through `CORE-24-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                    | Detailed Behavior & Business Problem                                         | Owner Engine        | Offline Mode      | Status                  |
| :------------ | :--------------------------------- | :--------------------------------------------------------------------------- | :------------------ | :---------------- | :---------------------- |
| `CORE-24-001` | Serial number generation           | Generates structured unique serial/IMEI/VIN sequences per product.           | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-24-002` | Batch and lot tracking             | Tracks supplier/production lot numbers across stock movements.               | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-24-003` | Product genealogy                  | Traces parent finished-good lots back to component/raw-material lots.        | `inventory_catalog` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-24-004` | Expiration tracking                | Stores manufacture and expiry dates per lot/serial.                          | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-24-005` | Warranty linkage                   | Binds warranty start/end automatically upon serial sale.                     | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-24-006` | Chain of custody                   | Logs every warehouse, branch, technician, and customer transfer of a serial. | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-24-007` | Product recall management          | Identifies all customers/invoices holding a recalled batch or serial.        | `inventory_catalog` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-24-008` | Serialized inventory valuation     | Values each serial unit at its exact acquisition cost.                       | `inventory_catalog` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-24-009` | Compliance traceability reporting  | Exports lot/serial custody reports for regulators.                           | `inventory_catalog` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-24-010` | Component-to-assembly traceability | Records consumed component serials inside manufacturing assemblies.          | `inventory_catalog` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** productId, serialNumber, batchId, warehouseId, consumerType, consumerId
9. **Output Data:** serialId, custodyChain, recallAffectedCustomers, serializedCostMinor
10. **Business Rules & Invariants:** A serial number is unique within (workspace_id, product_id) and cannot be sold twice concurrently. Serial holds expire deterministically or release on invoice completion/cancel.
11. **State Transitions:** `serial: available -> reserved/held -> sold -> (returned | warranty_claim | scrapped)`
12. **Domain Events:** `serial.created, serial.held, serial.issued, serial.returned, lot.recalled`
13. **API & Service Responsibilities:** backend/src/routes/operations.routes.ts (/serials/_, /lot-trail/_) + backend/src/routes/repair.routes.ts
14. **Database & Persistence Responsibilities:** product_serials, serial_holds, stock_batches (RLS workspace_id)
15. **Financial & Accounting Effects:** Links exact serial unit cost layer to COGS on sale.
16. **Permission Requirements:** `inventory.read, product.write, invoice.write`
17. **Audit Requirements:** Full chain of custody from PO receipt -> warehouse -> customer -> RMA.
18. **Online Behavior:** Full serial generation, holds, lot trail, and recall lookup.
19. **Offline Behavior:** Local serial lookup and issuance in SQLite.
20. **Synchronization & Conflict Behavior:** Unique serial conflict detection on sync.
21. **UI Integration Points:** Inventory -> Serials & Batches, Invoices -> Serial Picker.
22. **Dependencies on Other Existing Engines:** `inventory_catalog, quality_claims, sales_invoice`
23. **Applicable Industries:** mobilePhones, computers, computerComponents, electronics, watches, homeAppliances, carDealer, autoParts, pharmacy, manufacturing
24. **Explicitly Non-Applicable Industries:** bakery, cafe, fruitVegetable, barber, currencyExchange
25. **Failure & Recovery Behavior:** Expired serial holds are auto-released via release-expired endpoint.
26. **Acceptance Criteria:** Duplicate serial issue blocked; lot trail traces raw batch to customer.
27. **Required Tests:** `operations.routes.test.ts, serial-batch.test.ts`

---

## Domain 25: Batch & Expiry — FEFO (`batch_expiry_fefo`)

1. **Domain Identifier:** `OMEGA-DOMAIN-25` (`batch_expiry_fefo`)
2. **Domain Name:** Batch & Expiry — FEFO
3. **Business Purpose:** Enforce First-Expired-First-Out (FEFO) stock allocation, expiry alerts, shelf-life calculation, quarantine, expired disposal, lot costing, and expiry markdowns.
4. **Problems Solved:** Prevents selling expired medicine/food, minimizes spoilage write-offs, and enforces FEFO picking.
5. **Business Entities & Data Models:** StockBatch, FefoAllocationPlan, ExpiryAlert, QuarantineHold, ExpiredDisposition
6. **10 Individual Core Engines:** `CORE-25-001` through `CORE-25-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name               | Detailed Behavior & Business Problem                                          | Owner Engine        | Offline Mode      | Status                  |
| :------------ | :---------------------------- | :---------------------------------------------------------------------------- | :------------------ | :---------------- | :---------------------- |
| `CORE-25-001` | FEFO allocation               | Allocates sales/production issues strictly by earliest expiry date.           | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-25-002` | Expiration alerts             | Surfaces batches expiring within configurable warning windows (7/30/90 days). | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-25-003` | Shelf-life calculation        | Computes remaining shelf-life days and minimum customer acceptance threshold. | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-25-004` | Quarantine management         | Places suspect/recalled batches on quarantine hold blocking sale.             | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-25-005` | Expired inventory disposition | Writes off expired batch quantity and posts loss to ledger.                   | `inventory_catalog` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-25-006` | Batch quality control         | Links batch release to IQC/FQC inspection pass.                               | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-25-007` | Lot-level costing             | Tracks unit acquisition/production cost per batch.                            | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-25-008` | Recall and rework logic       | Supports batch recall isolation and rework recovery.                          | `inventory_catalog` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-25-009` | Expiry-based pricing          | Suggests progressive markdown discounts for near-expiry batches.              | `inventory_catalog` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-25-010` | Batch yield calculation       | Computes usable output ratio on perishable processing batches.                | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |

8. **Input Data:** productId, warehouseId, requestedQty, todayDate, batchExpiryDate, minShelfLifeDays
9. **Output Data:** allocatedBatches, expiringSoonList, quarantineStatus, writeOffCostMinor, suggestedMarkdownBps
10. **Business Rules & Invariants:** FEFO planner always allocates earliest-expiring non-quarantined, non-expired batches first. Expired or recalled batches are blocked from normal sales.
11. **State Transitions:** `batch: active -> expiring_soon -> quarantined -> (reworked | disposed)`
12. **Domain Events:** `batch.created, batch.fefo.allocated, batch.quarantined, batch.expired.disposed`
13. **API & Service Responsibilities:** backend/src/routes/operations.routes.ts (/batches/*, /expiry)
14. **Database & Persistence Responsibilities:** stock_batches, stock_movements (RLS workspace_id)
15. **Financial & Accounting Effects:** Disposing expired stock posts inventory write-off at exact lot cost.
16. **Permission Requirements:** `inventory.read, product.write, warehouse.write`
17. **Audit Requirements:** Batch quarantine, recall, and disposal log actor_id and quantity.
18. **Online Behavior:** Full FEFO plan/issue, recall, quarantine, and expiry alerts.
19. **Offline Behavior:** Local FEFO batch allocation and expiry check in SQLite.
20. **Synchronization & Conflict Behavior:** Batch quantities reconciled atomically on sync.
21. **UI Integration Points:** Operations -> Expiry & Batches, POS/Invoice -> Batch Picker.
22. **Dependencies on Other Existing Engines:** `inventory_catalog, costing_ledger, quality_claims`
23. **Applicable Industries:** pharmacy, grocery, bakery, butcher, dairy, fruitVegetable, nuts, spices, cosmetics, seedsFertilizer, flowers, restaurant, cafe
24. **Explicitly Non-Applicable Industries:** watches, clothing, furniture, hardware, currencyExchange
25. **Failure & Recovery Behavior:** Insufficient non-expired stock rejects FEFO issue with explicit shortage error.
26. **Acceptance Criteria:** FEFO selects earliest expiry first; quarantined/expired batches are excluded.
27. **Required Tests:** `operations.routes.test.ts, lot-allocation.test.ts`

---

## Domain 26: Warranty & Claims (`warranty_claims`)

1. **Domain Identifier:** `OMEGA-DOMAIN-26` (`warranty_claims`)
2. **Domain Name:** Warranty & Claims
3. **Business Purpose:** Register product warranties, process warranty claims, compute coverage windows, route claim approvals, account for warranty reserves, allocate replacement parts, and recover supplier warranties.
4. **Problems Solved:** Eliminates honoring expired warranties, unbilled out-of-warranty repairs, and unrecovered supplier defects.
5. **Business Entities & Data Models:** WarrantyRegistration, WarrantyClaim, WarrantyReserve, ReplacementAllocation, SupplierRecovery
6. **10 Individual Core Engines:** `CORE-26-001` through `CORE-26-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name              | Detailed Behavior & Business Problem                                    | Owner Engine     | Offline Mode      | Status                  |
| :------------ | :--------------------------- | :---------------------------------------------------------------------- | :--------------- | :---------------- | :---------------------- |
| `CORE-26-001` | Warranty registration        | Binds warranty terms to sold serial/invoice automatically or on demand. | `quality_claims` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-26-002` | Claim processing workflow    | Tracks intake, diagnostics, disposition, and closure of claims.         | `quality_claims` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-26-003` | Warranty period calculation  | Evaluates remaining warranty days from sale date and extended plans.    | `quality_claims` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-26-004` | Claim approval routing       | Routes high-value or borderline claims through Maker-Checker approval.  | `quality_claims` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-26-005` | Warranty reserve accounting  | Accrues estimated warranty liability % on serialized sales.             | `quality_claims` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-26-006` | Replacement part allocation  | Reserves and consumes warranty spare parts from inventory.              | `quality_claims` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-26-007` | Warranty cost tracking       | Aggregates parts + technician labor cost per warranty claim.            | `quality_claims` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-26-008` | Supplier warranty recovery   | Tracks back-to-back reimbursement claims against OEM/suppliers.         | `quality_claims` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-26-009` | Extended warranty management | Sells and tracks paid extended warranty add-on contracts.               | `quality_claims` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-26-010` | Claims analytics             | Reports failure rates by SKU, batch, and supplier.                      | `quality_claims` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** serialId, productId, saleDate, warrantyMonths, claimDate, defectDescription, partsUsedMinor
9. **Output Data:** isCovered, warrantyExpiryDate, claimStatus, reserveBalanceMinor, supplierRecoveryMinor
10. **Business Rules & Invariants:** Warranty claim cannot be approved as covered past expiryDate unless extended warranty exists. Replacement part issue deducts stock atomically.
11. **State Transitions:** `claim: submitted -> under_review -> approved -> (repaired | replaced) -> closed | rejected`
12. **Domain Events:** `warranty.registered, warranty.claim.opened, warranty.claim.approved, warranty.supplier.recovered`
13. **API & Service Responsibilities:** backend/src/routes/warranty.routes.ts + backend/src/routes/quality.routes.ts + backend/src/routes/repair.routes.ts
14. **Database & Persistence Responsibilities:** warranties, warranty_claims, repair_tickets (RLS workspace_id)
15. **Financial & Accounting Effects:** Posts warranty expense against warranty reserve; supplier recovery credits expense.
16. **Permission Requirements:** `warranty.read, warranty.write, repair.write`
17. **Audit Requirements:** Claim approvals and replacement part issues record actor_id and serial_id.
18. **Online Behavior:** Full claim workflow, reserve accounting, and supplier recovery.
19. **Offline Behavior:** Warranty lookup and claim intake queued via outbox.
20. **Synchronization & Conflict Behavior:** Idempotent claim intake via outbox.
21. **UI Integration Points:** Operations -> Warranties & Claims, Repair Tickets.
22. **Dependencies on Other Existing Engines:** `inventory_catalog, work_orders_repair, costing_ledger`
23. **Applicable Industries:** mobilePhones, computers, computerComponents, electronics, watches, homeAppliances, carDealer, autoParts, repairs, mechanic
24. **Explicitly Non-Applicable Industries:** bakery, grocery, fruitVegetable, barber, currencyExchange
25. **Failure & Recovery Behavior:** Rejected claims convert cleanly to billable repair tickets.
26. **Acceptance Criteria:** Coverage calculation honors saleDate + warrantyMonths; replacement part updates stock.
27. **Required Tests:** `warranty.routes.test.ts, quality.routes.test.ts`

---

## Domain 27: Subscription & Recurring Billing (`subscription_billing`)

1. **Domain Identifier:** `OMEGA-DOMAIN-27` (`subscription_billing`)
2. **Domain Name:** Subscription & Recurring Billing
3. **Business Purpose:** Automate recurring billing schedules, mid-cycle proration, dunning, subscription pause/resume, upgrades/downgrades, usage-based metering, and renewals.
4. **Problems Solved:** Prevents missed recurring invoices, manual proration errors, and silent involuntary churn.
5. **Business Entities & Data Models:** SubscriptionPlan, CustomerSubscription, BillingSchedule, ProrationCalc, UsageMeter
6. **10 Individual Core Engines:** `CORE-27-001` through `CORE-27-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                  | Detailed Behavior & Business Problem                                        | Owner Engine          | Offline Mode      | Status                  |
| :------------ | :------------------------------- | :-------------------------------------------------------------------------- | :-------------------- | :---------------- | :---------------------- |
| `CORE-27-001` | Billing schedule                 | Generates monthly/quarterly/annual recurring invoice schedules.             | `contracts_recurring` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-27-002` | Proration                        | Computes exact day-level credit/charge on mid-cycle upgrades or downgrades. | `contracts_recurring` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-27-003` | Dunning                          | Executes overdue payment reminder and retry sequences.                      | `contracts_recurring` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-27-004` | Subscription lifecycle           | Manages trial, active, past_due, paused, and cancelled transitions.         | `contracts_recurring` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-27-005` | Usage-based billing              | Meters variable consumption units and appends overage charges.              | `contracts_recurring` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-27-006` | Subscription revenue recognition | Recognizes subscription cash ratably over active service days.              | `contracts_recurring` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-27-007` | Payment retry policies           | Retries failed recurring charges according to configurable backoff.         | `contracts_recurring` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-27-008` | Subscription pause and resume    | Suspends billing and extends term during customer pause.                    | `contracts_recurring` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-27-009` | Upgrade and downgrade            | Switches plan tier immediately or at period end with proration.             | `contracts_recurring` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-27-010` | Renewal automation               | Auto-renews eligible contracts and issues renewal invoices.                 | `contracts_recurring` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |

8. **Input Data:** subscriptionId, planPriceMinor, cycleDays, usedDays, newPlanPriceMinor, usageUnits, unitRateMinor
9. **Output Data:** proratedAmountMinor, nextInvoiceDate, subscriptionStatus, renewalInvoiceId
10. **Business Rules & Invariants:** Proration computes exact integer minor units without float drift. Recurring billing runs are idempotent per (subscription_id, period_key).
11. **State Transitions:** `trial -> active -> (paused | past_due | upgraded | cancelled | expired)`
12. **Domain Events:** `subscription.created, subscription.billed, subscription.prorated, subscription.paused, subscription.renewed`
13. **API & Service Responsibilities:** backend/src/routes/contracts.routes.ts + backend/src/routes/automation.routes.ts + backend/src/routes/billing.routes.ts
14. **Database & Persistence Responsibilities:** contracts, recurring_schedules, subscription_orders, invoices (RLS workspace_id)
15. **Financial & Accounting Effects:** Generates recurring invoices and defers unearned revenue across service period.
16. **Permission Requirements:** `contract.write, invoice.write, billing.manage`
17. **Audit Requirements:** Plan changes, pauses, and automated renewals log actor/system and period key.
18. **Online Behavior:** Automated cron/worker billing, payment retries, and dunning.
19. **Offline Behavior:** Subscription schedule lookup and proration preview locally.
20. **Synchronization & Conflict Behavior:** Server-authoritative recurring invoice generation.
21. **UI Integration Points:** Customers -> Contracts & Recurring, Automations.
22. **Dependencies on Other Existing Engines:** `contracts_recurring, sales_invoice, costing_ledger`
23. **Applicable Industries:** itServices, education, security, consulting, realEstate, fitness/salon packages
24. **Explicitly Non-Applicable Industries:** bakery, butcher, fruitVegetable, barber
25. **Failure & Recovery Behavior:** Failed payment retry schedules exponential backoff before marking past_due.
26. **Acceptance Criteria:** Mid-cycle upgrade proration equals remaining days delta; double-billing same period is blocked.
27. **Required Tests:** `contracts.routes.test.ts, automation.routes.test.ts`

---

## Domain 28: Revenue Recognition (`revenue_recognition`)

1. **Domain Identifier:** `OMEGA-DOMAIN-28` (`revenue_recognition`)
2. **Domain Name:** Revenue Recognition
3. **Business Purpose:** Implement ASC 606 / IFRS 15 performance obligations, SSP allocation, contract assets/liabilities, deferred revenue schedules, milestone & multi-element recognition.
4. **Problems Solved:** Prevents premature recognition of upfront annual/project cash as immediate period profit.
5. **Business Entities & Data Models:** PerformanceObligation, SspAllocation, DeferredRevenueSchedule, ContractAssetLiability, RevRecAudit
6. **10 Individual Core Engines:** `CORE-28-001` through `CORE-28-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                  | Detailed Behavior & Business Problem                                        | Owner Engine     | Offline Mode      | Status                  |
| :------------ | :------------------------------- | :-------------------------------------------------------------------------- | :--------------- | :---------------- | :---------------------- |
| `CORE-28-001` | Performance obligation tracking  | Breaks contracts into distinct deliverable obligations.                     | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-28-002` | Transaction price allocation     | Allocates bundle price across obligations proportional to SSP.              | `costing_ledger` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-28-003` | Standalone selling price         | Stores and resolves SSP benchmarks for bundled goods/services.              | `costing_ledger` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-28-004` | Contract asset and liability     | Tracks unbilled AR (contract asset) and unearned cash (contract liability). | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-28-005` | Milestone revenue recognition    | Recognizes obligation revenue upon verified milestone acceptance.           | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-28-006` | Subscription revenue allocation  | Spreads recurring service revenue ratably across days/months.               | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-28-007` | Deferred revenue schedule        | Generates period-by-period waterfall of deferred vs recognized revenue.     | `costing_ledger` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-28-008` | Variable consideration           | Constrains rebates/bonuses/penalties in transaction price estimation.       | `costing_ledger` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-28-009` | Revenue recognition audit trail  | Links every recognition journal back to contract obligation and evidence.   | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-28-010` | Multi-element revenue sequencing | Coordinates mixed point-in-time hardware + over-time service recognition.   | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** contractId, transactionPriceMinor, obligations[{id, sspMinor, recognitionMethod}], deliveryDates
9. **Output Data:** allocatedPricesMinor, monthlyRecognitionSchedule, deferredBalanceMinor, recognizedMinor
10. **Business Rules & Invariants:** Sum of allocated obligation prices equals transactionPriceMinor exactly (remainder goes to largest/last obligation). Total recognized revenue across all periods never exceeds transactionPriceMinor.
11. **State Transitions:** `schedule: active -> recognizing -> completed | modified`
12. **Domain Events:** `revrec.allocated, revrec.period.recognized`
13. **API & Service Responsibilities:** backend/src/routes/accounting.routes.ts (/accrual-schedules*) + packages/validation/src/schemas/deferral.domain.ts
14. **Database & Persistence Responsibilities:** accrual_schedules, journal_entries, journal_lines (RLS workspace_id)
15. **Financial & Accounting Effects:** Dr Deferred Revenue (Contract Liability) / Cr Revenue per period.
16. **Permission Requirements:** `accounting.read, accounting.write, report.financial.read`
17. **Audit Requirements:** Every recognition run links to schedule_id and journal_entry_id.
18. **Online Behavior:** Full accrual schedule execution and ledger posting.
19. **Offline Behavior:** SSP allocation & schedule preview via pure domain module.
20. **Synchronization & Conflict Behavior:** Server-authoritative ledger recognition.
21. **UI Integration Points:** Accounting -> Accruals & Deferrals.
22. **Dependencies on Other Existing Engines:** `costing_ledger, contracts_recurring, projects_time`
23. **Applicable Industries:** itServices, consulting, construction, education, security, realEstate
24. **Explicitly Non-Applicable Industries:** grocery, bakery, butcher, barber, fruitVegetable
25. **Failure & Recovery Behavior:** Zero-SSP total rejects allocation instead of dividing by zero.
26. **Acceptance Criteria:** SSP allocation sums to exact transaction price; monthly deferral schedule balances to zero at end.
27. **Required Tests:** `deferral.test.ts, omega-core-engines.test.ts`

---

## Domain 29: Budgeting (`budgeting`)

1. **Domain Identifier:** `OMEGA-DOMAIN-29` (`budgeting`)
2. **Domain Name:** Budgeting
3. **Business Purpose:** Create operational/capital budgets, rolling forecasts, budget-vs-actual variance checks, approval workflows, revisions, and enforcement warnings.
4. **Problems Solved:** Prevents unmonitored departmental overspending and gives owners real-time budget-vs-actual visibility.
5. **Business Entities & Data Models:** Budget, BudgetLine, BudgetRevision, BudgetCheckResult, VarianceReport
6. **10 Individual Core Engines:** `CORE-29-001` through `CORE-29-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                   | Detailed Behavior & Business Problem                                     | Owner Engine     | Offline Mode      | Status                  |
| :------------ | :-------------------------------- | :----------------------------------------------------------------------- | :--------------- | :---------------- | :---------------------- |
| `CORE-29-001` | Budget creation                   | Builds period/account/department budget lines in integer minor units.    | `costing_ledger` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-29-002` | Rolling forecasts                 | Extends budget horizon forward each closed month with updated run-rates. | `costing_ledger` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-29-003` | Variance calculation              | Computes absolute and bps favorable/unfavorable variances.               | `costing_ledger` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-29-004` | Budget approval workflow          | Enforces submit -> approve governance before budget activation.          | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-29-005` | Budget-versus-actual reporting    | Compares ledger actuals against approved budget lines.                   | `costing_ledger` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-29-006` | What-if budgeting                 | Clones baseline budget to test growth/cost scenarios.                    | `costing_ledger` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-29-007` | Zero-based budgeting              | Requires line-item justification starting from zero each cycle.          | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-29-008` | Budget allocation                 | Distributes top-down annual budget across months and branches.           | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-29-009` | Budget revision tracking          | Preserves original baseline alongside numbered amendment revisions.      | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-29-010` | Capital and operational budgeting | Separates CapEx asset budgets from OpEx expense budgets.                 | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** budgetId, fiscalPeriod, accountId/costCenterId, budgetedMinor, actualMinor, committedMinor
9. **Output Data:** varianceMinor, varianceBps, utilizationBps, overBudgetFlag
10. **Business Rules & Invariants:** Approved budgets are immutable; changes create numbered BudgetRevision records. All budget amounts use integer minor units.
11. **State Transitions:** `draft -> submitted -> approved -> (revised | archived)`
12. **Domain Events:** `budget.submitted, budget.approved, budget.revised, budget.threshold.exceeded`
13. **API & Service Responsibilities:** backend/src/routes/operations.routes.ts (/budgets*) + backend/src/routes/accounting.routes.ts (/budget-check)
14. **Database & Persistence Responsibilities:** budgets, budget_lines, budget_revisions (RLS workspace_id)
15. **Financial & Accounting Effects:** Advisory or hard-block gate on expense/PO posting; never alters historical actuals.
16. **Permission Requirements:** `accounting.read, budget.write, budget.approve`
17. **Audit Requirements:** Every revision and approval records actor_id, old/new amounts, and reason.
18. **Online Behavior:** Full budget lifecycle, check, and variance reporting.
19. **Offline Behavior:** Local budget view and offline budget-vs-actual check in SQLite.
20. **Synchronization & Conflict Behavior:** Approved budgets synced to local SQLite.
21. **UI Integration Points:** Accounting -> Budgets & Variance.
22. **Dependencies on Other Existing Engines:** `costing_ledger, approvals_workflow, procurement`
23. **Applicable Industries:** construction, manufacturing, wholesale, consulting, education, clinic, realEstate, transport
24. **Explicitly Non-Applicable Industries:** other (informal micro-stall)
25. **Failure & Recovery Behavior:** Over-budget PO/expense returns explicit warning/block without corrupting transaction.
26. **Acceptance Criteria:** Budget approval locks baseline; revision creates audit trail; variance = actual - budget.
27. **Required Tests:** `operations.routes.test.ts, budget-rules.test.ts`

---

## Domain 30: Activity-Based Costing (`activity_based_costing`)

1. **Domain Identifier:** `OMEGA-DOMAIN-30` (`activity_based_costing`)
2. **Domain Name:** Activity-Based Costing
3. **Business Purpose:** Allocate indirect overhead via cost drivers, compute standard vs actual cost variances, job-order/process costing, joint-cost allocation, target & lifecycle costing.
4. **Problems Solved:** Prevents underpricing complex products/jobs that consume disproportionate machine/labor overhead.
5. **Business Entities & Data Models:** OverheadPolicy, OverheadRun, CostDriver, JointCostAllocation, StandardCostVariance
6. **10 Individual Core Engines:** `CORE-30-001` through `CORE-30-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name        | Detailed Behavior & Business Problem                                             | Owner Engine     | Offline Mode      | Status                  |
| :------------ | :--------------------- | :------------------------------------------------------------------------------- | :--------------- | :---------------- | :---------------------- |
| `CORE-30-001` | Activity-based costing | Assigns indirect activity pools to products/jobs via driver consumption.         | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-30-002` | Cost-driver mapping    | Maps overhead pools to labor hours, machine hours, units, or revenue.            | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-30-003` | Overhead allocation    | Executes and posts periodic overhead absorption runs with reversal support.      | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-30-004` | Standard costing       | Maintains baseline standard material/labor/overhead cost per SKU.                | `costing_ledger` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-30-005` | Standard-cost variance | Splits total variance into price variance and quantity/efficiency variance.      | `costing_ledger` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-30-006` | Job-order costing      | Accumulates direct materials, labor, and overhead per custom job/work-order.     | `costing_ledger` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-30-007` | Process costing        | Computes equivalent-unit cost across continuous production stages.               | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-30-008` | Joint-cost allocation  | Splits joint input cost across co-products/by-products by weight or sales value. | `costing_ledger` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-30-009` | Target costing         | Computes allowable unit cost = targetSellPrice - targetMargin.                   | `costing_ledger` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-30-010` | Lifecycle costing      | Aggregates R&D, production, warranty, and disposal cost over product life.       | `costing_ledger` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** poolCostMinor, driverBasis (labor_hours|machine_hours|units|revenue|weight), driverValues, standardCostMinor, actualCostMinor
9. **Output Data:** allocatedCostsMinor, overheadRatePerUnit, priceVarianceMinor, usageVarianceMinor
10. **Business Rules & Invariants:** Sum of allocated costs across targets equals poolCostMinor exactly (integer remainder reconciliation). Standard cost variances reconcile actual cost to standard cost.
11. **State Transitions:** `overhead_run: preview -> posted | reversed`
12. **Domain Events:** `costing.overhead.allocated, costing.overhead.reversed, costing.joint.allocated`
13. **API & Service Responsibilities:** backend/src/routes/accounting.routes.ts (/overhead-*) + backend/src/routes/core-ops-extensions.routes.ts (/joint-cost/allocate)
14. **Database & Persistence Responsibilities:** overhead_policies, overhead_runs, joint_cost_allocations, cost_layers (RLS workspace_id)
15. **Financial & Accounting Effects:** Posts overhead absorption and variance entries to ledger.
16. **Permission Requirements:** `accounting.read, accounting.write, product.write`
17. **Audit Requirements:** Overhead and joint-cost runs record policy, driver weights, and journal ID.
18. **Online Behavior:** Full overhead runs, reversals, and joint-cost persistence.
19. **Offline Behavior:** Pure joint-cost & ABC allocation calculators run locally.
20. **Synchronization & Conflict Behavior:** Outbox-queued joint-cost allocations; server overhead runs.
21. **UI Integration Points:** Accounting -> Overhead & Costing, Manufacturing -> Costing.
22. **Dependencies on Other Existing Engines:** `costing_ledger, production_bom, projects_time`
23. **Applicable Industries:** manufacturing, construction, butcher, bakery, dairy, printing, tailoring, itServices
24. **Explicitly Non-Applicable Industries:** currencyExchange, retail (simple buy-sell without overhead absorption)
25. **Failure & Recovery Behavior:** Overhead run reversal restores pre-run ledger balances atomically.
26. **Acceptance Criteria:** Allocated shares sum to exact input cost; zero total driver weight is rejected.
27. **Required Tests:** `accounting.routes.test.ts, core-ops-extensions.routes.test.ts`

---

## Domain 31: Pricing Optimization (`pricing_optimization`)

1. **Domain Identifier:** `OMEGA-DOMAIN-31` (`pricing_optimization`)
2. **Domain Name:** Pricing Optimization
3. **Business Purpose:** Manage dynamic pricing, minimum margin floors, bundle/promo/clearance/volume/customer-specific pricing, price elasticity, and price approval workflows.
4. **Problems Solved:** Prevents accidental below-cost sales, empowers tiered wholesale discounts, and protects gross margin.
5. **Business Entities & Data Models:** PriceList, PriceListItem, TierPriceRule, PromotionRule, MarginFloorPolicy
6. **10 Individual Core Engines:** `CORE-31-001` through `CORE-31-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name            | Detailed Behavior & Business Problem                                          | Owner Engine    | Offline Mode      | Status                  |
| :------------ | :------------------------- | :---------------------------------------------------------------------------- | :-------------- | :---------------- | :---------------------- |
| `CORE-31-001` | Dynamic pricing            | Adjusts selling price dynamically by stock level, expiry, or demand rules.    | `pricing_rates` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-31-002` | Competitor price ingestion | Stores benchmark competitor prices for margin/positioning comparison.         | `pricing_rates` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-31-003` | Price elasticity modeling  | Estimates demand sensitivity from historical price-vs-volume shifts.          | `pricing_rates` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-31-004` | Minimum margin enforcement | Blocks or requires approval when unit price yields margin below minMarginBps. | `pricing_rates` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-31-005` | Bundle pricing             | Prices multi-SKU product bundles with deterministic component allocation.     | `pricing_rates` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-31-006` | Promotional pricing        | Applies date-bounded percentage/fixed discounts and BOGO promos.              | `pricing_rates` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-31-007` | Clearance pricing          | Applies markdown schedules for dead-stock or near-expiry items.               | `pricing_rates` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-31-008` | Customer-specific pricing  | Assigns custom price lists to specific customers or customer groups.          | `pricing_rates` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-31-009` | Volume discounts           | Applies quantity-break tiered pricing automatically on invoice lines.         | `pricing_rates` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-31-010` | Pricing approval workflow  | Routes bulk price-list updates through Maker-Checker approval.                | `pricing_rates` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** productId, customerId, qty, costMinor, basePriceMinor, minMarginBps, competitorPriceMinor
9. **Output Data:** effectiveUnitPriceMinor, discountMinor, marginBps, marginFloorViolation
10. **Business Rules & Invariants:** Price calculation enforces minimum margin floor unless privileged override is granted. All prices are integer minor units.
11. **State Transitions:** `price_rule: draft -> pending_approval -> active -> expired`
12. **Domain Events:** `pricing.rule.updated, pricing.floor.blocked`
13. **API & Service Responsibilities:** backend/src/routes/price-lists.routes.ts + backend/src/routes/promotions.routes.ts
14. **Database & Persistence Responsibilities:** price_lists, price_list_items, promotions (RLS workspace_id)
15. **Financial & Accounting Effects:** Determines invoice line unit prices; never mutates historical posted invoices.
16. **Permission Requirements:** `product.read, product.write, pricing.approve`
17. **Audit Requirements:** Price changes and margin-floor overrides log actor_id and old/new price.
18. **Online Behavior:** Full price list, promo quote, and approval workflow.
19. **Offline Behavior:** Local tier/customer/promo pricing resolved in SQLite.
20. **Synchronization & Conflict Behavior:** Price lists hydrated to local SQLite.
21. **UI Integration Points:** Products -> Price Lists & Promotions.
22. **Dependencies on Other Existing Engines:** `pricing_rates, sales_invoice, approvals_workflow`
23. **Applicable Industries:** retail, wholesale, grocery, clothing, electronics, autoParts, pharmacy, cosmetics, buildingMaterials
24. **Explicitly Non-Applicable Industries:** currencyExchange (uses FX spread engine)
25. **Failure & Recovery Behavior:** Below-floor price blocks save unless manager override capability is present.
26. **Acceptance Criteria:** Volume tier + customer price list + promo stack deterministically; floor blocks below-cost.
27. **Required Tests:** `price-lists.routes.test.ts, promotions.routes.test.ts, tier-pricing.test.ts`

---

## Domain 32: Procurement Sourcing (`procurement_sourcing`)

1. **Domain Identifier:** `OMEGA-DOMAIN-32` (`procurement_sourcing`)
2. **Domain Name:** Procurement Sourcing
3. **Business Purpose:** Manage RFQs, supplier quote comparison, tenders, prequalification, contract negotiation, TCO, landed cost, and supplier award allocation.
4. **Problems Solved:** Eliminates opaque ad-hoc buying, missed supplier volume contracts, and unallocated freight/customs landed costs.
5. **Business Entities & Data Models:** RfqRequest, SupplierQuotation, PurchaseContractPrice, TenderEvent, AwardAllocation
6. **10 Individual Core Engines:** `CORE-32-001` through `CORE-32-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name               | Detailed Behavior & Business Problem                                 | Owner Engine  | Offline Mode      | Status                  |
| :------------ | :---------------------------- | :------------------------------------------------------------------- | :------------ | :---------------- | :---------------------- |
| `CORE-32-001` | RFQ creation                  | Issues multi-line Requests for Quotation to candidate suppliers.     | `procurement` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-32-002` | Supplier quote comparison     | Compares supplier bids side-by-side on price, lead time, and TCO.    | `procurement` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-32-003` | Tender management             | Manages sealed/open multi-round procurement tenders.                 | `procurement` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-32-004` | Supplier prequalification     | Tracks compliance/capacity vetting before inviting suppliers to bid. | `procurement` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-32-005` | Contract negotiation tracking | Records counter-offers and agreed contract price tiers.              | `procurement` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-32-006` | Procurement cost analysis     | Analyzes spend by category, supplier, and price variance.            | `procurement` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-32-007` | Category sourcing             | Groups SKUs into sourcing categories for consolidated buying.        | `procurement` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-32-008` | Sourcing event calendar       | Schedules upcoming contract renewals and tender deadlines.           | `procurement` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-32-009` | Total cost of ownership       | Computes TCO = unitPrice + freight + duty + defectRisk.              | `procurement` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-32-010` | Supplier award allocation     | Awards 100% or split percentages of an RFQ to winning suppliers.     | `procurement` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |

8. **Input Data:** rfqItems, supplierQuotes[{unitPriceMinor, leadDays, shippingMinor}], awardQuantities
9. **Output Data:** quoteComparisonMatrix, tcoMinor, selectedQuotationId, generatedPoId
10. **Business Rules & Invariants:** Awarded quotation cannot exceed requested RFQ quantity unless split-award is explicit. Three-way match reconciles PO <-> Goods Receipt <-> Supplier Bill.
11. **State Transitions:** `rfq: draft -> sent -> quotes_received -> awarded -> closed`
12. **Domain Events:** `rfq.created, rfq.quote.received, rfq.awarded, po.landed_cost.allocated`
13. **API & Service Responsibilities:** backend/src/routes/purchasing.routes.ts + backend/src/services/purchasing/
14. **Database & Persistence Responsibilities:** rfqs, rfq_quotations, purchase_orders, purchase_contracts (RLS workspace_id)
15. **Financial & Accounting Effects:** Contract prices and landed costs update inventory cost layers upon receipt.
16. **Permission Requirements:** `purchasing.read, purchasing.write`
17. **Audit Requirements:** RFQ awards and contract prices record actor_id and selection rationale.
18. **Online Behavior:** Full RFQ, quote comparison, award, and landed cost.
19. **Offline Behavior:** Draft PO creation queued via outbox.
20. **Synchronization & Conflict Behavior:** PO drafts synced via outbox.
21. **UI Integration Points:** Purchasing -> RFQs & Contracts, Purchase Orders.
22. **Dependencies on Other Existing Engines:** `procurement, inventory_catalog, costing_ledger`
23. **Applicable Industries:** wholesale, manufacturing, construction, retail, pharmacy, autoParts, buildingMaterials, restaurant
24. **Explicitly Non-Applicable Industries:** barber, currencyExchange, consulting
25. **Failure & Recovery Behavior:** Unchosen quotes remain archived for audit without creating POs.
26. **Acceptance Criteria:** RFQ quote comparison ranks by TCO; choosing quote creates PO with exact contract prices.
27. **Required Tests:** `purchasing.routes.test.ts, rfq-purchase-contracts.test.ts`

---

## Domain 33: Vendor Rating (`vendor_rating`)

1. **Domain Identifier:** `OMEGA-DOMAIN-33` (`vendor_rating`)
2. **Domain Name:** Vendor Rating
3. **Business Purpose:** Score supplier quality, on-time delivery, price competitiveness, compliance, scorecards, risk integration, and performance alerts.
4. **Problems Solved:** Gives buyers objective data to drop chronically late or high-defect suppliers.
5. **Business Entities & Data Models:** SupplierScorecard, DeliveryPerformanceMetric, QualityScoreMetric, SupplierAlert
6. **10 Individual Core Engines:** `CORE-33-001` through `CORE-33-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                      | Detailed Behavior & Business Problem                                 | Owner Engine  | Offline Mode      | Status                  |
| :------------ | :----------------------------------- | :------------------------------------------------------------------- | :------------ | :---------------- | :---------------------- |
| `CORE-33-001` | Supplier quality scoring             | Scores supplier IQC pass rate and return/defect incidence.           | `procurement` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-33-002` | Delivery performance tracking        | Measures on-time-in-full (OTIF) rate against PO promised dates.      | `procurement` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-33-003` | Price competitiveness scoring        | Benchmarks supplier unit price vs category median/other quotes.      | `procurement` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-33-004` | Supplier compliance                  | Tracks valid tax IDs, licenses, and quality certificates.            | `procurement` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-33-005` | Supplier scorecards                  | Produces unified 0-100 vendor scorecard per period.                  | `procurement` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-33-006` | Supplier risk integration            | Combines operational scorecard with concentration/financial risk.    | `procurement` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-33-007` | Supplier performance alerts          | Alerts buyers when OTIF or defect rate breaches threshold.           | `procurement` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-33-008` | Supplier consolidation analysis      | Identifies overlapping SKUs across vendors for volume consolidation. | `procurement` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-33-009` | Contract renewal scoring             | Surfaces historical scorecard during supplier contract renewal.      | `procurement` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-33-010` | Supplier portal data synchronization | Exchanges PO/ASN/scorecard status with external vendor portal.       | `procurement` | `ONLINE_REQUIRED` | `MISSING`               |

8. **Input Data:** supplierId, poCount, onTimeCount, defectRateBps, quotedVsMarketBps
9. **Output Data:** compositeScore (0..100), qualityScore, deliveryScore, priceScore, riskFlag
10. **Business Rules & Invariants:** Suppliers with zero deliveries report null/unrated rather than fabricated 100 or 0.
11. **State Transitions:** `scorecard: computed (read/snapshot)`
12. **Domain Events:** `supplier.score.updated, supplier.performance.alert`
13. **API & Service Responsibilities:** backend/src/routes/purchasing.routes.ts (/suppliers/scorecard, /supplier-score) + backend/src/routes/analysis.routes.ts (/suppliers)
14. **Database & Persistence Responsibilities:** suppliers, purchase_orders, quality_events (RLS workspace_id)
15. **Financial & Accounting Effects:** Read-only analytical rating.
16. **Permission Requirements:** `purchasing.read, report.operational.read`
17. **Audit Requirements:** Manual score adjustments log actor_id and reason.
18. **Online Behavior:** Full multi-PO scorecard and price competitiveness ranking.
19. **Offline Behavior:** Cached supplier rating visible on local PO draft.
20. **Synchronization & Conflict Behavior:** Scorecards hydrated read-only.
21. **UI Integration Points:** Purchasing -> Suppliers Scorecard.
22. **Dependencies on Other Existing Engines:** `procurement, quality_claims, forecast_insights`
23. **Applicable Industries:** wholesale, manufacturing, construction, retail, pharmacy, restaurant, autoParts
24. **Explicitly Non-Applicable Industries:** barber, currencyExchange, consulting
25. **Failure & Recovery Behavior:** Missing quality events default to delivery+price weighting with explicit note.
26. **Acceptance Criteria:** Composite score equals weighted sum of on-time, quality, and price sub-scores.
27. **Required Tests:** `purchasing.routes.test.ts, supplier-intelligence.test.ts`

---

## Domain 34: Workforce Scheduling (`workforce_scheduling`)

1. **Domain Identifier:** `OMEGA-DOMAIN-34` (`workforce_scheduling`)
2. **Domain Name:** Workforce Scheduling
3. **Business Purpose:** Schedule shifts, clock-in/out, overtime, leave/absence, skill-based assignment, timesheet approval, biometric device links, and shift swapping.
4. **Problems Solved:** Eliminates buddy-punching, unapproved overtime, understaffed shifts, and manual attendance-to-payroll entry.
5. **Business Entities & Data Models:** ShiftTemplate, ShiftAssignment, AttendanceLog, LeaveRequest, BiometricDevice, ShiftSwap
6. **10 Individual Core Engines:** `CORE-34-001` through `CORE-34-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name              | Detailed Behavior & Business Problem                                   | Owner Engine        | Offline Mode      | Status                  |
| :------------ | :--------------------------- | :--------------------------------------------------------------------- | :------------------ | :---------------- | :---------------------- |
| `CORE-34-001` | Shift scheduling             | Assigns employees to recurring or ad-hoc branch shifts.                | `workforce_payroll` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-34-002` | Clock-in and clock-out       | Captures employee start/end timestamps via web, mobile link, or kiosk. | `workforce_payroll` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-34-003` | Overtime calculation         | Computes regular vs overtime minutes per attendance policy.            | `workforce_payroll` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-34-004` | Leave management             | Tracks annual, sick, and unpaid leave balances and approvals.          | `workforce_payroll` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-34-005` | Absence tracking             | Flags unexcused absences and deducts unpaid days in payroll.           | `workforce_payroll` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-34-006` | Skill-based scheduling       | Matches shift requirements against employee certifications/skills.     | `workforce_payroll` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-34-007` | Workforce demand forecasting | Recommends shift staffing levels from historical busy hours.           | `workforce_payroll` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-34-008` | Timesheet approval           | Enforces manager sign-off on worked hours prior to payroll.            | `workforce_payroll` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-34-009` | Biometric integration        | Ingests punches from ZKTeco/biometric attendance devices.              | `workforce_payroll` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-34-010` | Shift swapping               | Allows peer shift swap requests subject to manager approval.           | `workforce_payroll` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** employeeId, shiftId, clockInAt, clockOutAt, leaveType, deviceId
9. **Output Data:** workedMinutes, overtimeMinutes, lateMinutes, absenceStatus, attendanceSummary
10. **Business Rules & Invariants:** Clock-out cannot precede clock-in. Overtime minutes are derived strictly from attendance policy thresholds.
11. **State Transitions:** `shift_assignment: scheduled -> active -> completed | cancelled; leave: pending -> approved | rejected`
12. **Domain Events:** `attendance.clocked_in, attendance.clocked_out, shift.assigned, leave.approved`
13. **API & Service Responsibilities:** backend/src/routes/attendance.routes.ts + backend/src/routes/attendance-device.routes.ts + backend/src/routes/attendance-link.routes.ts
14. **Database & Persistence Responsibilities:** shifts, shift_assignments, attendance_records, leave_requests (RLS workspace_id)
15. **Financial & Accounting Effects:** Feeds worked & overtime hours directly into Payroll calculation.
16. **Permission Requirements:** `hr.read, hr.write, attendance.manage`
17. **Audit Requirements:** Manual attendance overrides log editor_id and reason.
18. **Online Behavior:** Full shift planning, biometric sync, and leave approvals.
19. **Offline Behavior:** Local attendance sheet & clock-in/out queued in SQLite.
20. **Synchronization & Conflict Behavior:** Timestamped attendance punches synced idempotently.
21. **UI Integration Points:** HR -> Shifts & Attendance.
22. **Dependencies on Other Existing Engines:** `workforce_payroll, appointments_resources`
23. **Applicable Industries:** restaurant, cafe, retail, grocery, manufacturing, clinic, pharmacy, security, transport, beautySalon, barber
24. **Explicitly Non-Applicable Industries:** other (solo 1-person business)
25. **Failure & Recovery Behavior:** Missing clock-out flags open punch for supervisor review before payroll run.
26. **Acceptance Criteria:** Overtime & late minutes match shift template; cancelled shift releases slot.
27. **Required Tests:** `attendance.routes.test.ts, attendance-rules.test.ts`

---

## Domain 35: Payroll & Benefits (`payroll_benefits`)

1. **Domain Identifier:** `OMEGA-DOMAIN-35` (`payroll_benefits`)
2. **Domain Name:** Payroll & Benefits
3. **Business Purpose:** Compute gross-to-net payroll, tax withholding, benefits/advances deductions, payslip PDFs, payroll journal entries, multi-currency payroll, and off-cycle runs.
4. **Problems Solved:** Eliminates salary calculation errors, uncollected employee advances, and missing payroll accounting entries.
5. **Business Entities & Data Models:** PayrollRun, PayrollLine, SalaryStructure, DeductionRule, Payslip, PayrollJournal
6. **10 Individual Core Engines:** `CORE-35-001` through `CORE-35-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name            | Detailed Behavior & Business Problem                                            | Owner Engine        | Offline Mode      | Status                  |
| :------------ | :------------------------- | :------------------------------------------------------------------------------ | :------------------ | :---------------- | :---------------------- |
| `CORE-35-001` | Payroll calculation        | Computes gross pay from base, overtime, allowances, and commissions.            | `workforce_payroll` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-35-002` | Tax withholding            | Computes and deducts income/payroll tax brackets.                               | `workforce_payroll` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-35-003` | Benefits deductions        | Deducts insurance, pension, and employee loan/advance installments.             | `workforce_payroll` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-35-004` | Direct deposit integration | Generates bank payout batch export (CSV/ISO20022) for net salaries.             | `workforce_payroll` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-35-005` | Payslip generation         | Renders localized fa/af/en PDF payslips per employee.                           | `workforce_payroll` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-35-006` | Payroll journal entries    | Posts balanced double-entry salary expense & liabilities to ledger.             | `workforce_payroll` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-35-007` | Wage garnishment           | Applies court-ordered/statutory garnishment caps to net pay.                    | `workforce_payroll` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-35-008` | Multi-currency payroll     | Supports employees paid in AFN, USD, IRR, or local currencies.                  | `workforce_payroll` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-35-009` | Off-cycle payroll          | Runs ad-hoc bonus, termination, or correction payouts outside regular schedule. | `workforce_payroll` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-35-010` | Payroll audit trail        | Tracks every salary change, bonus override, and run approval.                   | `workforce_payroll` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |

8. **Input Data:** employeeId, baseSalaryMinor, overtimeMinor, commissionMinor, advancesMinor, taxWithheldMinor, currency
9. **Output Data:** grossPayMinor, totalDeductionsMinor, netPayMinor, payslipPdf, journalEntryId
10. **Business Rules & Invariants:** netPayMinor = grossPayMinor - totalDeductionsMinor (all integer minor units). Approved/posted payroll run cannot be edited; corrections use adjustment/off-cycle run.
11. **State Transitions:** `payroll_run: draft -> calculated -> approved -> paid`
12. **Domain Events:** `payroll.calculated, payroll.approved, payroll.paid`
13. **API & Service Responsibilities:** backend/src/routes/human-resources.routes.ts + backend/src/routes/payroll-pdf.routes.ts
14. **Database & Persistence Responsibilities:** payroll_runs, payroll_items, employees, employee_advances (RLS workspace_id)
15. **Financial & Accounting Effects:** Posts Dr Salaries Expense / Cr Net Salaries Payable, Tax Withheld Payable, Advances Receivable.
16. **Permission Requirements:** `payroll.read, payroll.write, accounting.write`
17. **Audit Requirements:** Every payroll calculation, override, and payout logs actor_id and journal_id.
18. **Online Behavior:** Full payroll run, PDF payslips, and ledger posting.
19. **Offline Behavior:** Read-only payslip/employee view locally; payroll posting requires server.
20. **Synchronization & Conflict Behavior:** Payroll runs server-authoritative.
21. **UI Integration Points:** HR -> Payroll Runs & Payslips.
22. **Dependencies on Other Existing Engines:** `workforce_payroll, costing_ledger, tax_engine`
23. **Applicable Industries:** ALL_67_INDUSTRIES (with >= 1 salaried/hourly employee)
24. **Explicitly Non-Applicable Industries:** other (solo owner with zero staff)
25. **Failure & Recovery Behavior:** Failed payroll posting rolls back via Postgres RPC without partial salary advances deduction.
26. **Acceptance Criteria:** Gross-to-net reconciles to penny; multi-currency employees group strictly by currency.
27. **Required Tests:** `human-resources.routes.test.ts, payroll-rules.test.ts`

---

## Domain 36: Expense Management (`expense_management`)

1. **Domain Identifier:** `OMEGA-DOMAIN-36` (`expense_management`)
2. **Domain Name:** Expense Management
3. **Business Purpose:** Handle receipt OCR, expense policy enforcement, mileage/per-diem calculation, pre-approval, reimbursement, billable expenses, and spend analytics.
4. **Problems Solved:** Prevents out-of-policy employee claims, lost receipts, and unbilled client-reimbursable expenses.
5. **Business Entities & Data Models:** ExpenseClaim, ExpensePolicy, MileageLog, PerDiemRule, ExpenseReimbursement
6. **10 Individual Core Engines:** `CORE-36-001` through `CORE-36-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name               | Detailed Behavior & Business Problem                                     | Owner Engine     | Offline Mode      | Status                  |
| :------------ | :---------------------------- | :----------------------------------------------------------------------- | :--------------- | :---------------- | :---------------------- |
| `CORE-36-001` | Receipt OCR                   | Extracts merchant, date, and amount from uploaded receipt images.        | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-36-002` | Expense policies              | Validates per-category caps and receipt-required thresholds.             | `costing_ledger` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-36-003` | Mileage tracking              | Computes reimbursement = distanceKm * approvedRatePerKmMinor.            | `costing_ledger` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-36-004` | Corporate card reconciliation | Matches card statement lines against submitted expense claims.           | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-36-005` | Expense approval workflow     | Routes claims through Maker-Checker supervisor approval.                 | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-36-006` | Pre-approval                  | Issues pre-spend travel/purchase authorization caps.                     | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-36-007` | Per-diem calculation          | Computes daily travel allowance by destination tier and trip days.       | `costing_ledger` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-36-008` | Expense reimbursement         | Settles approved claims via cash, bank transfer, or payroll.             | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-36-009` | Billable expense tracking     | Marks client-recoverable expenses for inclusion on next project invoice. | `costing_ledger` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-36-010` | Expense analytics             | Breaks down spend by category, department, and policy exception rate.    | `costing_ledger` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |

8. **Input Data:** employeeId, category, amountMinor, currency, receiptUrl, distanceKm, travelDays, projectId, billableFlag
9. **Output Data:** claimStatus, policyViolations, reimbursementMinor, billableMarkupMinor
10. **Business Rules & Invariants:** Reimbursed claim cannot be reimbursed twice. Billable expense links cleanly to customer/project invoice.
11. **State Transitions:** `claim: draft -> submitted -> approved -> reimbursed | rejected`
12. **Domain Events:** `expense.submitted, expense.approved, expense.reimbursed`
13. **API & Service Responsibilities:** backend/src/routes/transaction.routes.ts + backend/src/routes/ingest.routes.ts + packages/validation/src/schemas/expense-claims.domain.ts
14. **Database & Persistence Responsibilities:** transactions, expense_claims, attachments (RLS workspace_id)
15. **Financial & Accounting Effects:** Posts Dr Expense Category / Cr Cash or Employee Payable.
16. **Permission Requirements:** `transaction.write, expense.approve, accounting.write`
17. **Audit Requirements:** Every claim approval and policy override records actor_id and receipt attachment.
18. **Online Behavior:** Full OCR, policy check, approval, and reimbursement.
19. **Offline Behavior:** Local expense draft entry queued via outbox.
20. **Synchronization & Conflict Behavior:** Idempotent expense claim sync.
21. **UI Integration Points:** Accounting -> Expenses & Claims.
22. **Dependencies on Other Existing Engines:** `costing_ledger, approvals_workflow, projects_time`
23. **Applicable Industries:** ALL_67_INDUSTRIES
24. **Explicitly Non-Applicable Industries:** None
25. **Failure & Recovery Behavior:** Policy violation flags claim for manager review instead of silent auto-approval.
26. **Acceptance Criteria:** Mileage & per-diem compute deterministic minor units; duplicate receipt flagged.
27. **Required Tests:** `expense-claims.test.ts, transaction.routes.test.ts`

---

## Domain 37: Time & Billing (`time_billing`)

1. **Domain Identifier:** `OMEGA-DOMAIN-37` (`time_billing`)
2. **Domain Name:** Time & Billing
3. **Business Purpose:** Track billable/non-billable hours, role/project rate cards, time-to-invoice conversion, activity coding, approvals, budget vs burn, and write-off/write-up.
4. **Problems Solved:** Prevents revenue leakage from unbilled consulting/repair/service hours.
5. **Business Entities & Data Models:** TimesheetEntry, RateCard, ActivityCode, TimeBillingBatch, WriteOffAdjustment
6. **10 Individual Core Engines:** `CORE-37-001` through `CORE-37-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                | Detailed Behavior & Business Problem                                  | Owner Engine    | Offline Mode      | Status                  |
| :------------ | :----------------------------- | :-------------------------------------------------------------------- | :-------------- | :---------------- | :---------------------- |
| `CORE-37-001` | Time tracking                  | Captures start/end or duration minutes against projects and tasks.    | `projects_time` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-37-002` | Billable hours calculation     | Separates billable vs internal hours and computes net billable total. | `projects_time` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-37-003` | Rate cards                     | Resolves hourly billing & cost rates by employee, role, or project.   | `projects_time` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-37-004` | Time-to-invoice conversion     | Bundles approved unbilled time entries into a customer invoice.       | `projects_time` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-37-005` | Timer API integration          | Provides start/stop live timer endpoints for web/mobile clients.      | `projects_time` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-37-006` | Activity coding                | Classifies time by standardized activity/phase codes.                 | `projects_time` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-37-007` | Time approval                  | Enforces supervisor approval before time becomes billable.            | `projects_time` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-37-008` | Time budget versus consumption | Compares logged hours against budgeted hours per task.                | `projects_time` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-37-009` | Resource allocation costing    | Applies employee internal cost rate to measure project labor margin.  | `projects_time` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-37-010` | Write-off and write-up         | Adjusts billable value up or down with reason before invoicing.       | `projects_time` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** projectId, employeeId, activityCode, minutes, billableFlag, rateMinorPerHour, writeUpDownMinor
9. **Output Data:** billableAmountMinor, costAmountMinor, utilizationBps, generatedInvoiceId
10. **Business Rules & Invariants:** Billed timesheet entries are locked against silent modification. Time-to-invoice conversion is idempotent.
11. **State Transitions:** `timesheet: draft -> submitted -> approved -> billed | written_off`
12. **Domain Events:** `time.logged, time.approved, time.billed`
13. **API & Service Responsibilities:** backend/src/routes/operations.routes.ts (/timesheets*) + backend/src/routes/project.routes.ts
14. **Database & Persistence Responsibilities:** timesheets, rate_cards, invoices (RLS workspace_id)
15. **Financial & Accounting Effects:** Converts approved billable hours into AR & Service Revenue.
16. **Permission Requirements:** `project.read, project.write, invoice.write`
17. **Audit Requirements:** Write-offs/write-ups and rate overrides log actor_id and reason.
18. **Online Behavior:** Full time approval, rate cards, and invoice conversion.
19. **Offline Behavior:** Local timesheet logging queued in SQLite.
20. **Synchronization & Conflict Behavior:** Idempotent timesheet entries via outbox.
21. **UI Integration Points:** Projects -> Timesheets & Billing.
22. **Dependencies on Other Existing Engines:** `projects_time, sales_invoice, workforce_payroll`
23. **Applicable Industries:** consulting, itServices, construction, repairs, mechanic, printing, photography, education
24. **Explicitly Non-Applicable Industries:** grocery, bakery, butcher, currencyExchange
25. **Failure & Recovery Behavior:** Cancelled invoice un-marks linked timesheet entries back to approved.
26. **Acceptance Criteria:** Billable preview matches hours * rateCard; billed entries cannot be double-billed.
27. **Required Tests:** `operations.routes.test.ts, timesheet-billing.test.ts`

---

## Domain 38: Field Service (`field_service`)

1. **Domain Identifier:** `OMEGA-DOMAIN-38` (`field_service`)
2. **Domain Name:** Field Service
3. **Business Purpose:** Dispatch technicians, schedule field jobs, sync mobile work orders, track SLAs, manage van/vehicle parts inventory, capture signatures, and track first-time fix rate.
4. **Problems Solved:** Eliminates wasted technician trips without parts, missed SLAs, and uncollected field service fees.
5. **Business Entities & Data Models:** FieldWorkOrder, DispatchAssignment, VanStock, CustomerSignOff, SlaTimer
6. **10 Individual Core Engines:** `CORE-38-001` through `CORE-38-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                   | Detailed Behavior & Business Problem                                    | Owner Engine         | Offline Mode      | Status                  |
| :------------ | :-------------------------------- | :---------------------------------------------------------------------- | :------------------- | :---------------- | :---------------------- |
| `CORE-38-001` | Technician dispatch optimization  | Matches open jobs to technicians by skill, proximity, and availability. | `work_orders_repair` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-38-002` | Technician routing                | Sequences daily field stops to minimize travel distance.                | `work_orders_repair` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-38-003` | Job scheduling                    | Assigns time slots and prevents double-booking technicians.             | `work_orders_repair` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-38-004` | Mobile work-order synchronization | Syncs assigned work orders to/from technician mobile device.            | `work_orders_repair` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-38-005` | SLA tracking                      | Monitors response and resolution deadlines against contract SLAs.       | `work_orders_repair` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-38-006` | Vehicle parts inventory           | Treats each service van as a mobile warehouse for parts issue.          | `work_orders_repair` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-38-007` | Customer signature capture        | Stores customer digital sign-off on completed field work orders.        | `work_orders_repair` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-38-008` | First-time fix rate               | Computes % of field tickets resolved without repeat follow-up visit.    | `work_orders_repair` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-38-009` | Service contract integration      | Applies covered hours/parts from active maintenance contracts.          | `work_orders_repair` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-38-010` | Field service analytics           | Reports technician utilization, SLA attainment, and job margin.         | `work_orders_repair` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** workOrderId, technicianId, scheduledAt, vehicleWarehouseId, partsUsed, signatureData, resolvedFirstVisit
9. **Output Data:** dispatchSchedule, slaComplianceFlag, firstTimeFixRateBps, fieldInvoiceId
10. **Business Rules & Invariants:** Van parts consumption deducts strictly from the assigned technician/vehicle warehouse.
11. **State Transitions:** `job: scheduled -> dispatched -> on_site -> completed -> invoiced`
12. **Domain Events:** `field.job.dispatched, field.parts.consumed, field.job.signed, field.job.completed`
13. **API & Service Responsibilities:** backend/src/routes/service-delivery.routes.ts + backend/src/routes/repair.routes.ts + backend/src/routes/transport.routes.ts
14. **Database & Persistence Responsibilities:** service_delivery_sessions, repair_tickets, warehouse_stock (RLS workspace_id)
15. **Financial & Accounting Effects:** Consumes van parts COGS and bills labor + parts on completion.
16. **Permission Requirements:** `repair.write, delivery.write, warehouse.write`
17. **Audit Requirements:** Dispatch, parts consumption, and customer sign-off record technician_id and timestamp.
18. **Online Behavior:** Real-time dispatch board, SLA tracking, and mobile sync.
19. **Offline Behavior:** Field technician logs parts, notes, and signature offline in SQLite.
20. **Synchronization & Conflict Behavior:** Idempotent work-order status & parts consumption outbox.
21. **UI Integration Points:** Operations -> Service Delivery / Repair Tickets.
22. **Dependencies on Other Existing Engines:** `work_orders_repair, inventory_catalog, contracts_recurring`
23. **Applicable Industries:** repairs, itServices, security, construction, homeAppliances, mechanic
24. **Explicitly Non-Applicable Industries:** bakery, grocery, clothing, currencyExchange
25. **Failure & Recovery Behavior:** Failed mobile sync preserves signature and parts payload in outbox.
26. **Acceptance Criteria:** Van parts deduct from vehicle warehouse; first-time-fix rate excludes cancelled jobs.
27. **Required Tests:** `service-delivery.routes.test.ts, repair.routes.test.ts`

---

## Domain 39: Equipment Rental (`equipment_rental`)

1. **Domain Identifier:** `OMEGA-DOMAIN-39` (`equipment_rental`)
2. **Domain Name:** Equipment Rental
3. **Business Purpose:** Manage rental availability calendars, tiered daily/weekly/monthly rates, checkout/return, damage/wear tracking, maintenance, deposits, and late fees.
4. **Problems Solved:** Prevents double-booking rental equipment, uncollected security deposits, and unbilled late returns.
5. **Business Entities & Data Models:** RentalAsset, RentalBooking, RentalCheckout, SecurityDeposit, DamageAssessment
6. **10 Individual Core Engines:** `CORE-39-001` through `CORE-39-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name               | Detailed Behavior & Business Problem                              | Owner Engine    | Offline Mode      | Status                  |
| :------------ | :---------------------------- | :---------------------------------------------------------------- | :-------------- | :---------------- | :---------------------- |
| `CORE-39-001` | Rental availability calendar  | Prevents overlapping reservations on serialized rental units.     | `assets_rental` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-39-002` | Rental pricing                | Supports hourly, daily, weekly, and monthly rate tiers.           | `assets_rental` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-39-003` | Equipment checkout and return | Records outbound condition, accessories, and return check-in.     | `assets_rental` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-39-004` | Damage and wear tracking      | Logs return damage photos/notes and bills repair charges.         | `assets_rental` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-39-005` | Rental maintenance scheduling | Blocks asset availability during scheduled post-rental servicing. | `assets_rental` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-39-006` | Rental billing                | Generates periodic or return-time rental invoices.                | `assets_rental` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-39-007` | Deposit management            | Tracks refundable security deposits held as customer liability.   | `assets_rental` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-39-008` | Late-return penalties         | Computes overdue days * penalty rate upon late check-in.          | `assets_rental` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-39-009` | Equipment utilization         | Computes rented days / available days in basis points.            | `assets_rental` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-39-010` | Rental contract lifecycle     | Manages extensions, early returns, and buyouts.                   | `assets_rental` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |

8. **Input Data:** assetId, customerId, startDate, endDate, rateMinor, depositMinor, returnDate, damageFeeMinor
9. **Output Data:** isAvailable, rentalTotalMinor, lateFeeMinor, depositRefundMinor, utilizationBps
10. **Business Rules & Invariants:** Overlapping confirmed bookings on the same exclusive asset are rejected (409 SLOT_CONFLICT). Deposit refund cannot exceed held deposit minus damage & late fees.
11. **State Transitions:** `rental: reserved -> checked_out -> returned -> inspected -> settled`
12. **Domain Events:** `rental.reserved, rental.checked_out, rental.returned, rental.damage.assessed`
13. **API & Service Responsibilities:** backend/src/routes/contracts.routes.ts (/lease-return) + backend/src/routes/capacity.routes.ts + backend/src/routes/order-deposit.routes.ts
14. **Database & Persistence Responsibilities:** rental_assets, contracts, bookings, deposits (RLS workspace_id)
15. **Financial & Accounting Effects:** Holds security deposit as liability; bills rental revenue and damage fees on return.
16. **Permission Requirements:** `asset.manage, contract.write, invoice.write`
17. **Audit Requirements:** Checkout, return condition, deposit forfeit/refund logged with actor_id.
18. **Online Behavior:** Full atomic calendar reservation and settlement.
19. **Offline Behavior:** Local checkout/return queued; calendar conflict checked on sync.
20. **Synchronization & Conflict Behavior:** Atomic server availability lock on sync.
21. **UI Integration Points:** Operations -> Equipment Rental / Contracts.
22. **Dependencies on Other Existing Engines:** `assets_rental, contracts_recurring, deposits_installments`
23. **Applicable Industries:** construction, wedding, photography, carDealer, manufacturing
24. **Explicitly Non-Applicable Industries:** grocery, bakery, pharmacy, currencyExchange
25. **Failure & Recovery Behavior:** Return damage fee offsets deposit before issuing net refund.
26. **Acceptance Criteria:** Double-booking returns 409; late return calculates exact daily penalty.
27. **Required Tests:** `contracts.routes.test.ts, capacity.routes.test.ts`

---

## Domain 40: Lease Accounting — IFRS 16 (`ifrs16_lease`)

1. **Domain Identifier:** `OMEGA-DOMAIN-40` (`ifrs16_lease`)
2. **Domain Name:** Lease Accounting — IFRS 16
3. **Business Purpose:** Classify leases, compute Right-of-Use (ROU) asset and lease liability present value, generate amortization & ROU depreciation schedules, handle modifications & short-term exemptions.
4. **Problems Solved:** Enables compliant balance-sheet recognition of operating/finance leases for larger enterprises.
5. **Business Entities & Data Models:** LeaseContract, RouAsset, LeaseLiabilitySchedule, LeaseModification
6. **10 Individual Core Engines:** `CORE-40-001` through `CORE-40-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                  | Detailed Behavior & Business Problem                                               | Owner Engine          | Offline Mode      | Status    |
| :------------ | :------------------------------- | :--------------------------------------------------------------------------------- | :-------------------- | :---------------- | :-------- |
| `CORE-40-001` | Lease classification             | Classifies leases as IFRS 16 on-balance-sheet vs short-term/low-value exempt.      | `contracts_recurring` | `OFFLINE_FIRST`   | `MISSING` |
| `CORE-40-002` | Right-of-use asset               | Computes initial ROU asset = Lease Liability + initial direct costs + prepayments. | `contracts_recurring` | `OFFLINE_FIRST`   | `MISSING` |
| `CORE-40-003` | Lease liability                  | Computes present value of future lease payments at incremental borrowing rate.     | `contracts_recurring` | `OFFLINE_FIRST`   | `MISSING` |
| `CORE-40-004` | Depreciation schedule            | Generates straight-line ROU asset depreciation schedule over lease term.           | `contracts_recurring` | `OFFLINE_FIRST`   | `MISSING` |
| `CORE-40-005` | Interest calculation             | Computes effective-interest accretion on opening lease liability each period.      | `contracts_recurring` | `OFFLINE_FIRST`   | `MISSING` |
| `CORE-40-006` | Lease modification               | Remeasures liability and ROU asset on scope/term/rate changes.                     | `contracts_recurring` | `ONLINE_REQUIRED` | `MISSING` |
| `CORE-40-007` | Short-term lease exemption       | Routes <= 12-month leases to straight-line operating expense.                      | `contracts_recurring` | `OFFLINE_FIRST`   | `MISSING` |
| `CORE-40-008` | Sale-and-leaseback               | Computes gain/loss recognition on retained ROU portion.                            | `contracts_recurring` | `ONLINE_REQUIRED` | `MISSING` |
| `CORE-40-009` | Lease reassessment               | Triggers remeasurement when renewal/termination options become reasonably certain. | `contracts_recurring` | `ONLINE_REQUIRED` | `MISSING` |
| `CORE-40-010` | Lease accounting journal entries | Generates balanced ROU recognition, interest, and depreciation journals.           | `contracts_recurring` | `ONLINE_REQUIRED` | `MISSING` |

8. **Input Data:** leaseId, periodicPaymentMinor, termMonths, discountRateBps, initialDirectCostMinor, shortTermExemptFlag
9. **Output Data:** initialLiabilityMinor, initialRouMinor, schedule[{period, interestMinor, principalMinor, depreciationMinor, endingLiabilityMinor}]
10. **Business Rules & Invariants:** Lease liability amortizes to exactly 0 at end of lease term. ROU depreciation sums to initialRouMinor over lease term. Short-term (<=12m) or low-value exempt leases expense straight-line without balance-sheet ROU.
11. **State Transitions:** `lease: draft -> active -> (modified | reassessed | terminated)`
12. **Domain Events:** `lease.ifrs16.recognized, lease.period.amortized, lease.modified`
13. **API & Service Responsibilities:** Extended via contracts + accounting domain (ifrs16-lease.domain.ts)
14. **Database & Persistence Responsibilities:** contracts, fixed_assets, journal_entries (RLS workspace_id)
15. **Financial & Accounting Effects:** Posts Dr ROU Asset / Cr Lease Liability; monthly Dr Interest + Dr Depreciation / Cr Liability + Accum Depr.
16. **Permission Requirements:** `accounting.write, contract.write`
17. **Audit Requirements:** Discount rate, term assumptions, and modification remeasurements are logged.
18. **Online Behavior:** Full schedule generation and monthly ledger posting.
19. **Offline Behavior:** Pure PV & schedule calculation available locally.
20. **Synchronization & Conflict Behavior:** Server-authoritative ledger posting.
21. **UI Integration Points:** Accounting -> Leases (IFRS 16) (only for applicable workspaces).
22. **Dependencies on Other Existing Engines:** `contracts_recurring, costing_ledger, assets_rental`
23. **Applicable Industries:** construction, manufacturing, wholesale, transport, freightTransport, realEstate, carDealer
24. **Explicitly Non-Applicable Industries:** grocery, bakery, butcher, barber, tailoring, fruitVegetable
25. **Failure & Recovery Behavior:** Zero/negative term or invalid discount rate is rejected before schedule generation.
26. **Acceptance Criteria:** PV amortization table ends at 0 liability; short-term exemption skips ROU capitalization.
27. **Required Tests:** `omega-core-engines.test.ts`

---

## Domain 41: Foreign Exchange Revaluation (`fx_revaluation`)

1. **Domain Identifier:** `OMEGA-DOMAIN-41` (`fx_revaluation`)
2. **Domain Name:** Foreign Exchange Revaluation
3. **Business Purpose:** Manage FX rate tables, period-end monetary revaluation, unrealized & realized gain/loss, multi-currency GL, historical rates, CTA, and FX exposure reports.
4. **Problems Solved:** Prevents distorted multi-currency balances when AFN/USD/EUR/IRR rates fluctuate.
5. **Business Entities & Data Models:** ExchangeRate, FxRevaluationRun, FxPosition, RealizedFxGainLoss
6. **10 Individual Core Engines:** `CORE-41-001` through `CORE-41-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                  | Detailed Behavior & Business Problem                                             | Owner Engine | Offline Mode      | Status                  |
| :------------ | :------------------------------- | :------------------------------------------------------------------------------- | :----------- | :---------------- | :---------------------- |
| `CORE-41-001` | Exchange rate management         | Stores effective-dated buy/sell/mid FX rates per currency pair.                  | `exchange`   | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-41-002` | FX revaluation                   | Revalues open foreign-currency AR, AP, and cash at closing rate.                 | `exchange`   | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-41-003` | Unrealized gain/loss             | Computes and posts period-end mark-to-market FX gain/loss.                       | `exchange`   | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-41-004` | Realized gain/loss               | Posts settled FX difference when foreign invoice/bill is paid.                   | `exchange`   | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-41-005` | Multi-currency general ledger    | Tracks both transaction-currency and base-currency minor units on journal lines. | `exchange`   | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-41-006` | Exchange rate source integration | Supports manual, central-bank, or configured feed rate updates.                  | `exchange`   | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-41-007` | Historical rate tracking         | Preserves transaction-date rate on historical non-monetary items.                | `exchange`   | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-41-008` | Revaluation journal entries      | Posts balanced Dr/Cr revaluation entries per account & currency.                 | `exchange`   | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-41-009` | Currency translation adjustment  | Records equity CTA when translating foreign-currency entities.                   | `exchange`   | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-41-010` | FX exposure reporting            | Reports net long/short monetary exposure by currency.                            | `exchange`   | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |

8. **Input Data:** baseCurrency, foreignCurrency, rate, historicalRate, closingRate, monetaryBalanceMinor
9. **Output Data:** revaluationDeltaMinor, unrealizedGainLossMinor, realizedGainLossMinor, journalEntryId
10. **Business Rules & Invariants:** FX rates must be strictly positive. Revaluation runs post balanced unrealized FX gain/loss entries per currency.
11. **State Transitions:** `revaluation: preview -> posted | reversed`
12. **Domain Events:** `fx.rate.updated, fx.revaluation.posted`
13. **API & Service Responsibilities:** backend/src/routes/finance-ops.routes.ts (/currency/*) + backend/src/routes/exchange.routes.ts
14. **Database & Persistence Responsibilities:** exchange_rates, fx_revaluations, fx_trades, journal_entries (RLS workspace_id)
15. **Financial & Accounting Effects:** Posts realized FX gain/loss on settlement and unrealized FX gain/loss on revaluation.
16. **Permission Requirements:** `accounting.read, accounting.write, fx.trade`
17. **Audit Requirements:** Every rate update and revaluation run logs source, rate, and journal ID.
18. **Online Behavior:** Full rate management, revaluation runs, and FX trade settlement.
19. **Offline Behavior:** Cached FX rates used for offline display; revaluation runs server-side.
20. **Synchronization & Conflict Behavior:** FX rates hydrated to local SQLite.
21. **UI Integration Points:** Accounting -> Currencies & Revaluation, Till -> Exchange.
22. **Dependencies on Other Existing Engines:** `exchange, costing_ledger`
23. **Applicable Industries:** currencyExchange, wholesale, freightTransport, travelAgency, carDealer, electronics, jewellery, construction
24. **Explicitly Non-Applicable Industries:** bakery (single local currency), barber (single local currency)
25. **Failure & Recovery Behavior:** Missing closing rate blocks revaluation with explicit currency code.
26. **Acceptance Criteria:** Revaluation delta = round(foreignBalance * (closingRate - bookRate)).
27. **Required Tests:** `finance-ops.routes.test.ts, exchange.routes.test.ts, revaluation-rules.test.ts`

---

## Domain 42: Bank Reconciliation (`bank_reconciliation`)

1. **Domain Identifier:** `OMEGA-DOMAIN-42` (`bank_reconciliation`)
2. **Domain Name:** Bank Reconciliation
3. **Business Purpose:** Ingest bank statements, auto-match & rule-match transactions, categorize bank fees/interest, track outstanding cheques, handle exceptions, and produce reconciliation audit reports.
4. **Problems Solved:** Eliminates unrecorded bank charges, duplicate deposits, and unreconciled cash-vs-bank discrepancies.
5. **Business Entities & Data Models:** BankStatement, BankStatementLine, ReconciliationMatch, ReconciliationRule, OutstandingCheque
6. **10 Individual Core Engines:** `CORE-42-001` through `CORE-42-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name            | Detailed Behavior & Business Problem                                              | Owner Engine     | Offline Mode      | Status                  |
| :------------ | :------------------------- | :-------------------------------------------------------------------------------- | :--------------- | :---------------- | :---------------------- |
| `CORE-42-001` | Automatic reconciliation   | Suggests exact and fuzzy amount+date+ref matches against book entries.            | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-42-002` | Rule-based reconciliation  | Applies user-defined regex/counterparty rules to auto-categorize recurring lines. | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-42-003` | Bank statement ingestion   | Parses CSV/structured bank statement rows idempotently.                           | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-42-004` | Transaction categorization | Classifies bank charges, interest, and transfers into CoA accounts.               | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-42-005` | Outstanding check tracking | Tracks issued/received cheques from pending through cleared/bounced.              | `costing_ledger` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-42-006` | Reconciliation workflow    | Supports review -> match -> finalize lock per statement period.                   | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-42-007` | Multi-bank reconciliation  | Manages independent statements and balances across multiple bank accounts.        | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-42-008` | Reconciliation audit trail | Logs every match, unmatch, and adjustment entry.                                  | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-42-009` | Exception management       | Isolates bounced cheques, duplicate debits, and partial bank fees.                | `costing_ledger` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-42-010` | Reconciliation reporting   | Produces bank-to-book bridge summary showing reconciling items.                   | `costing_ledger` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |

8. **Input Data:** bankAccountId, statementLines[{date, amountMinor, ref, description}], ledgerTransactions
9. **Output Data:** matchedPairs, unmatchedBankLines, unmatchedBookLines, reconciledBalanceMinor
10. **Business Rules & Invariants:** A bank statement line can match at most its exact amount across linked book entries. Reconciled statement balances equal opening + matched inflows - matched outflows.
11. **State Transitions:** `statement: imported -> matching -> reconciled`
12. **Domain Events:** `bank.statement.imported, bank.line.matched, bank.line.unmatched, bank.reconciled`
13. **API & Service Responsibilities:** backend/src/routes/finance-ops.routes.ts (/bank/*) + backend/src/services/banking/
14. **Database & Persistence Responsibilities:** bank_statements, bank_statement_lines, cheques, payments (RLS workspace_id)
15. **Financial & Accounting Effects:** Auto-creates fee/interest journal entries when categorized during reconciliation.
16. **Permission Requirements:** `accounting.read, accounting.write`
17. **Audit Requirements:** Every match/unmatch records actor_id and timestamp.
18. **Online Behavior:** Full statement import, suggestion matching, and reconciliation.
19. **Offline Behavior:** ONLINE_REQUIRED (bank statements and cross-device payments live on server).
20. **Synchronization & Conflict Behavior:** Server-authoritative.
21. **UI Integration Points:** Accounting -> Bank Reconciliation.
22. **Dependencies on Other Existing Engines:** `costing_ledger, payments`
23. **Applicable Industries:** ALL_67_INDUSTRIES (with a business bank account)
24. **Explicitly Non-Applicable Industries:** Cash-only micro-stalls without bank accounts
25. **Failure & Recovery Behavior:** Unmatch endpoint cleanly reverses erroneous match without deleting underlying payment.
26. **Acceptance Criteria:** Auto-match pairs exact amount+date; unmatch restores unmatched status.
27. **Required Tests:** `finance-ops.routes.test.ts, compliance-and-banking.test.ts`

---

## Domain 43: Credit & Collections (`credit_collections`)

1. **Domain Identifier:** `OMEGA-DOMAIN-43` (`credit_collections`)
2. **Domain Name:** Credit & Collections
3. **Business Purpose:** Score customer credit, enforce credit limits, prioritize collections worklists, generate AR aging, track promise-to-pay, book bad-debt provisions, and manage disputes.
4. **Problems Solved:** Prevents runaway bad debt from overdue credit customers and focuses collector effort.
5. **Business Entities & Data Models:** CreditProfile, AgingBucket, CollectionWorkItem, PromiseToPay, BadDebtProvision, InvoiceDispute
6. **10 Individual Core Engines:** `CORE-43-001` through `CORE-43-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                | Detailed Behavior & Business Problem                                          | Owner Engine    | Offline Mode      | Status                  |
| :------------ | :----------------------------- | :---------------------------------------------------------------------------- | :-------------- | :---------------- | :---------------------- |
| `CORE-43-001` | Credit scoring                 | Computes internal credit score from on-time ratio and utilization.            | `sales_invoice` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-43-002` | Credit limit enforcement       | Blocks or warns on credit sales exceeding customer limit.                     | `sales_invoice` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-43-003` | Collection strategy            | Assigns reminder cadence/severity by overdue bucket and risk tier.            | `sales_invoice` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-43-004` | Aged receivables               | Buckets open customer invoices into 0-30, 31-60, 61-90, 90+ days by currency. | `sales_invoice` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-43-005` | Collection reminder generation | Generates overdue statement messages for customers.                           | `sales_invoice` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-43-006` | Promise-to-pay tracking        | Records customer payment commitment dates and flags broken promises.          | `sales_invoice` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-43-007` | Bad-debt provision             | Computes expected credit loss reserve by aging bucket.                        | `sales_invoice` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-43-008` | Collection agency integration  | Exports severely delinquent accounts for external collection handoff.         | `sales_invoice` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-43-009` | Dispute management             | Pauses automated dunning while an invoice dispute is under investigation.     | `sales_invoice` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-43-010` | Collection analytics           | Measures DSO, collection effectiveness index, and recovery rate.              | `sales_invoice` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |

8. **Input Data:** customerId, creditLimitMinor, openBalanceMinor, invoiceDueDates, promiseDate, disputeReason
9. **Output Data:** agingBuckets (0-30|31-60|61-90|90+), creditAvailableMinor, collectionPriority, provisionMinor
10. **Business Rules & Invariants:** Credit limit check compares (openBalance + newCreditInvoice) <= creditLimitMinor unless overridden. Aging buckets sum exactly to total open receivable per currency.
11. **State Transitions:** `collection: current -> overdue -> promised -> disputed -> written_off`
12. **Domain Events:** `credit.limit.exceeded, collection.promise.logged, collection.dispute.opened, bad_debt.provisioned`
13. **API & Service Responsibilities:** backend/src/routes/analysis.routes.ts (/collections, /customers/:id/risk) + backend/src/services/credit-limit.ts + backend/src/routes/accounting.routes.ts (/customer-debt)
14. **Database & Persistence Responsibilities:** customers, invoices, payments, collection_logs (RLS workspace_id)
15. **Financial & Accounting Effects:** Bad-debt provision posts allowance for doubtful accounts; write-off credits AR.
16. **Permission Requirements:** `customer.read, customer.write, report.operational.read`
17. **Audit Requirements:** Credit limit overrides and bad-debt write-offs record actor_id and reason.
18. **Online Behavior:** Full aging, risk scoring, promises, and provisions.
19. **Offline Behavior:** Cached customer balance & credit limit enforced during offline sales.
20. **Synchronization & Conflict Behavior:** Credit limits hydrated to local SQLite.
21. **UI Integration Points:** Customers -> Credit & Collections, Reports -> AR Aging.
22. **Dependencies on Other Existing Engines:** `sales_invoice, costing_ledger, approvals_workflow`
23. **Applicable Industries:** wholesale, retail, buildingMaterials, hardware, autoParts, pharmacy, carDealer, construction, agriculture
24. **Explicitly Non-Applicable Industries:** barber, cafe (cash-only walk-in)
25. **Failure & Recovery Behavior:** Zero credit limit with strict mode blocks credit sale cleanly with 422/403.
26. **Acceptance Criteria:** Aging buckets sum to open balance; credit limit blocks excess credit invoice.
27. **Required Tests:** `analysis.routes.test.ts, collections.test.ts, credit-limit.test.ts`

---

## Domain 44: Dunning (`dunning`)

1. **Domain Identifier:** `OMEGA-DOMAIN-44` (`dunning`)
2. **Domain Name:** Dunning
3. **Business Purpose:** Execute reminder schedules, multi-channel reminders, escalation workflows, late fee calculation, payment link generation, and dunning pause/resume.
4. **Problems Solved:** Automates polite-to-firm overdue follow-ups and late-fee assessments without manual chasing.
5. **Business Entities & Data Models:** DunningPolicy, DunningSchedule, LateFeePolicy, DunningLog, PaymentLink
6. **10 Individual Core Engines:** `CORE-44-001` through `CORE-44-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name             | Detailed Behavior & Business Problem                                   | Owner Engine            | Offline Mode      | Status                  |
| :------------ | :-------------------------- | :--------------------------------------------------------------------- | :---------------------- | :---------------- | :---------------------- |
| `CORE-44-001` | Reminder schedules          | Defines day-offset triggers (e.g. +3d, +14d, +30d overdue).            | `deposits_installments` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-44-002` | Multi-channel reminders     | Prepares/dispatches reminders via in-app, email, SMS/WhatsApp link.    | `deposits_installments` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-44-003` | Escalation workflow         | Escalates persistent non-payers to manager/legal review.               | `deposits_installments` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-44-004` | Late fee calculation        | Computes flat or percentage overdue penalties after grace period.      | `deposits_installments` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-44-005` | Reminder templates          | Supports localized fa/af/en reminder templates with placeholders.      | `deposits_installments` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-44-006` | Payment link generation     | Attaches tokenized public invoice view/payment link to reminders.      | `deposits_installments` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-44-007` | Dunning analytics           | Tracks reminder-to-payment conversion rate per stage.                  | `deposits_installments` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-44-008` | Automatic reminder triggers | Evaluates overdue schedules automatically on daily job.                | `deposits_installments` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-44-009` | Customer communication log  | Records all sent reminders and customer responses on timeline.         | `deposits_installments` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-44-010` | Dunning pause and resume    | Temporarily halts reminders during dispute or promised payment window. | `deposits_installments` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** invoiceId, dueDate, overdueDays, openAmountMinor, lateFeeBps, graceDays, pausedFlag
9. **Output Data:** lateFeeMinor, dunningStage, reminderPayload, paymentLinkUrl
10. **Business Rules & Invariants:** Late fee is never assessed during graceDays or when dunning is paused. Late fee calculation is idempotent per period.
11. **State Transitions:** `dunning: active -> stage_1 -> stage_2 -> escalated | paused | settled`
12. **Domain Events:** `dunning.reminder.sent, dunning.late_fee.posted, dunning.paused`
13. **API & Service Responsibilities:** backend/src/routes/late-fees.routes.ts + backend/src/routes/installments.routes.ts + backend/src/routes/notification.routes.ts
14. **Database & Persistence Responsibilities:** late_fee_policies, invoice_late_fees, installment_plans, notifications (RLS workspace_id)
15. **Financial & Accounting Effects:** Late fee posting debits AR and credits Late Fee Income.
16. **Permission Requirements:** `invoice.write, customer.write, notification.send`
17. **Audit Requirements:** Every reminder sent and late fee posted is logged with timestamp.
18. **Online Behavior:** Automated schedules, multi-channel notifications, and payment links.
19. **Offline Behavior:** Late-fee preview calculation available locally.
20. **Synchronization & Conflict Behavior:** Server-authoritative dunning dispatch.
21. **UI Integration Points:** Invoices -> Installments & Late Fees, Customers -> Reminders.
22. **Dependencies on Other Existing Engines:** `deposits_installments, sales_invoice, costing_ledger`
23. **Applicable Industries:** wholesale, carDealer, realEstate, electronics, mobilePhones, furniture, construction, education, itServices
24. **Explicitly Non-Applicable Industries:** bakery, cafe, barber
25. **Failure & Recovery Behavior:** Disputed/paused invoices skip reminder dispatch without error.
26. **Acceptance Criteria:** Late fee respects grace period & bps cap; paused dunning suppresses reminders.
27. **Required Tests:** `late-fees.routes.test.ts, installment-dunning.test.ts`

---

## Domain 45: ESG Tracking (`esg_tracking`)

1. **Domain Identifier:** `OMEGA-DOMAIN-45` (`esg_tracking`)
2. **Domain Name:** ESG Tracking
3. **Business Purpose:** Track carbon footprint, emission sources, energy/water consumption, waste metrics, social/governance compliance, ESG scorecards, and audit trails.
4. **Problems Solved:** Prepares export-oriented manufacturers and larger firms for buyer ESG audits and sustainability reporting.
5. **Business Entities & Data Models:** EsgMetricEntry, EmissionSource, WaterEnergyLog, EsgScorecard
6. **10 Individual Core Engines:** `CORE-45-001` through `CORE-45-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name              | Detailed Behavior & Business Problem                                      | Owner Engine   | Offline Mode      | Status                  |
| :------------ | :--------------------------- | :------------------------------------------------------------------------ | :------------- | :---------------- | :---------------------- |
| `CORE-45-001` | Carbon footprint calculation | Computes CO2e from fuel, electricity, and transport activity.             | `vertical_ops` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-45-002` | Emission source tracking     | Categorizes emissions by facility, vehicle, or process.                   | `vertical_ops` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-45-003` | Energy consumption           | Aggregates electricity, gas, and diesel usage in standardized units.      | `vertical_ops` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-45-004` | Waste management metrics     | Tracks total waste vs recycled/diverted tonnage.                          | `vertical_ops` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-45-005` | Water consumption            | Logs water withdrawal and discharge volume per facility.                  | `vertical_ops` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-45-006` | Social impact tracking       | Tracks training hours, workplace safety, and workforce diversity metrics. | `vertical_ops` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-45-007` | Governance compliance        | Tracks board/policy sign-offs and anti-fraud audit coverage.              | `vertical_ops` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-45-008` | ESG scorecards               | Combines E, S, and G sub-scores into periodic scorecard.                  | `vertical_ops` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-45-009` | Sustainability reporting     | Exports structured ESG summary report.                                    | `vertical_ops` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-45-010` | ESG data audit trail         | Links every reported ESG number to source meter/waste/HR logs.            | `vertical_ops` | `ONLINE_REQUIRED` | `MISSING`               |

8. **Input Data:** period, scopeType, energyKwh, waterM3, wasteKg, recycledKg, safetyIncidents, governanceChecks
9. **Output Data:** totalCo2eKg, recyclingRateBps, waterIntensity, esgScore
10. **Business Rules & Invariants:** Recycled + disposed waste equals total generated waste. Emission calculations use explicit configurable emission factors.
11. **State Transitions:** `esg_period: collecting -> verified -> reported`
12. **Domain Events:** `esg.metric.recorded, esg.scorecard.generated`
13. **API & Service Responsibilities:** Extended via vertical-ops / sustainability domain
14. **Database & Persistence Responsibilities:** vertical_ops_records (RLS workspace_id)
15. **Financial & Accounting Effects:** Informational/compliance; links to waste/utility expense records.
16. **Permission Requirements:** `report.operational.read, warehouse.write`
17. **Audit Requirements:** All ESG metric entries preserve source evidence and actor_id.
18. **Online Behavior:** Full ESG aggregation and scorecard.
19. **Offline Behavior:** Local metric entry queued via outbox.
20. **Synchronization & Conflict Behavior:** Idempotent period metric entries.
21. **UI Integration Points:** Reports/Operations -> ESG & Sustainability (gated to applicable industries).
22. **Dependencies on Other Existing Engines:** `vertical_ops, energy_utilities, waste_management`
23. **Applicable Industries:** manufacturing, agriculture, livestock, construction, freightTransport, fuel
24. **Explicitly Non-Applicable Industries:** barber, currencyExchange, watches, jewellery, bakery
25. **Failure & Recovery Behavior:** Missing emission factor uses explicit UNKNOWN rather than 0.
26. **Acceptance Criteria:** ESG scorecard computes recycling rate and emissions deterministically.
27. **Required Tests:** `omega-core-engines.test.ts`

---

## Domain 46: Waste Management (`waste_management`)

1. **Domain Identifier:** `OMEGA-DOMAIN-46` (`waste_management`)
2. **Domain Name:** Waste Management
3. **Business Purpose:** Track waste streams, allocate waste/spoilage costs, manage recyclables, hazardous waste, waste-to-energy, circular metrics, and waste vendors.
4. **Problems Solved:** Quantifies true cost of spoilage/scrap, enforces safe hazardous disposal, and tracks recyclable recovery value.
5. **Business Entities & Data Models:** WasteStreamLog, StockWasteRecord, RecyclableRecovery, HazardousManifest
6. **10 Individual Core Engines:** `CORE-46-001` through `CORE-46-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                | Detailed Behavior & Business Problem                                      | Owner Engine        | Offline Mode      | Status                  |
| :------------ | :----------------------------- | :------------------------------------------------------------------------ | :------------------ | :---------------- | :---------------------- |
| `CORE-46-001` | Waste stream tracking          | Classifies organic, packaging, scrap metal, and chemical waste streams.   | `inventory_catalog` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-46-002` | Waste cost allocation          | Assigns spoilage/scrap cost to originating product, batch, or branch.     | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-46-003` | Recyclable material management | Tracks salvaged/recyclable scrap weight and resale credit.                | `inventory_catalog` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-46-004` | Hazardous waste tracking       | Logs regulated hazardous disposal manifests (pharmacy/clinic/paint/fuel). | `inventory_catalog` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-46-005` | Waste-to-energy tracking       | Records organic/biomass waste sent to energy recovery.                    | `inventory_catalog` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-46-006` | Circular economy metrics       | Computes % of waste diverted from landfill.                               | `inventory_catalog` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-46-007` | Waste audit trail              | Preserves immutable record of disposals and witness sign-offs.            | `inventory_catalog` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-46-008` | Waste management               | Coordinates internal waste bins and pickup schedules.                     | `inventory_catalog` | `OFFLINE_FIRST`   | `PARTIALLY_IMPLEMENTED` |
| `CORE-46-009` | Waste supplier management      | Tracks licensed waste-hauling vendors and tipping fees.                   | `inventory_catalog` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-46-010` | Waste reporting                | Summarizes waste volume and financial loss by reason and period.          | `inventory_catalog` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |

8. **Input Data:** productId/streamType, qty, unit, disposalMethod (landfill|recycle|incinerate|hazardous|compost), costMinor, recoveryValueMinor
9. **Output Data:** netWasteCostMinor, diversionRateBps, hazardousComplianceLog
10. **Business Rules & Invariants:** Stock waste deducts inventory via costing layer and posts net loss to waste expense. Recyclable recovery credits waste/scrap offset.
11. **State Transitions:** `waste_log: recorded -> manifested -> disposed -> settled`
12. **Domain Events:** `waste.logged, waste.disposed, waste.recycled`
13. **API & Service Responsibilities:** backend/src/routes/quality.routes.ts + packages/validation/src/schemas/stock-waste.ts + manufacturing scrap
14. **Database & Persistence Responsibilities:** stock_waste, quality_events, vertical_ops_records (RLS workspace_id)
15. **Financial & Accounting Effects:** Posts inventory write-off and disposal vendor fees.
16. **Permission Requirements:** `warehouse.write, quality.inspect`
17. **Audit Requirements:** Hazardous and high-value waste logs require supervisor sign-off.
18. **Online Behavior:** Full waste tracking, cost allocation, and vendor manifests.
19. **Offline Behavior:** Local stock waste and scrap logging in SQLite.
20. **Synchronization & Conflict Behavior:** Idempotent waste events via outbox.
21. **UI Integration Points:** Operations -> Waste & Scrap.
22. **Dependencies on Other Existing Engines:** `inventory_catalog, production_bom, quality_claims`
23. **Applicable Industries:** manufacturing, restaurant, bakery, butcher, grocery, dairy, fruitVegetable, pharmacy, clinic, construction, printing
24. **Explicitly Non-Applicable Industries:** consulting, currencyExchange, travelAgency
25. **Failure & Recovery Behavior:** Failed disposal log leaves inventory unchanged.
26. **Acceptance Criteria:** Stock waste reduces on-hand and computes net cost = lostCost + disposalFee - recoveryValue.
27. **Required Tests:** `stock-waste.test.ts, manufacturing.routes.test.ts`

---

## Domain 47: Health, Safety & Environment (`hse`)

1. **Domain Identifier:** `OMEGA-DOMAIN-47` (`hse`)
2. **Domain Name:** Health, Safety & Environment
3. **Business Purpose:** Log workplace incidents, safety inspections, hazards, risk assessments, safety training compliance, PPE issuance, and emergency response checklists.
4. **Problems Solved:** Prevents unrecorded workplace injuries, uninspected job sites, and missing PPE/safety training.
5. **Business Entities & Data Models:** SafetyIncident, SafetyInspection, HazardAssessment, PpeIssuance, TrainingCompliance
6. **10 Individual Core Engines:** `CORE-47-001` through `CORE-47-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name            | Detailed Behavior & Business Problem                            | Owner Engine   | Offline Mode      | Status                  |
| :------------ | :------------------------- | :-------------------------------------------------------------- | :------------- | :---------------- | :---------------------- |
| `CORE-47-001` | Incident reporting         | Logs near-misses, injuries, and property damage with severity.  | `vertical_ops` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-47-002` | Safety inspection          | Runs periodic workplace/site safety checklists.                 | `vertical_ops` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-47-003` | Hazard identification      | Logs site hazards with location and mitigation priority.        | `vertical_ops` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-47-004` | Risk assessment            | Scores hazard probability x severity and required controls.     | `vertical_ops` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-47-005` | Safety training compliance | Tracks worker safety certifications and expiry dates.           | `vertical_ops` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-47-006` | PPE management             | Tracks Personal Protective Equipment issuance and replacement.  | `vertical_ops` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-47-007` | Safety audit               | Scores overall site compliance against HSE checklist standards. | `vertical_ops` | `ONLINE_ENHANCED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-47-008` | Emergency response         | Maintains emergency contact & drill checklists.                 | `vertical_ops` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-47-009` | HSE analytics              | Computes incident frequency and days-without-incident.          | `vertical_ops` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-47-010` | Legal compliance           | Tracks statutory safety filing deadlines.                       | `vertical_ops` | `ONLINE_REQUIRED` | `MISSING`               |

8. **Input Data:** incidentType, severity, locationId, employeeId, ppeItemId, inspectionChecklist, correctiveAction
9. **Output Data:** incidentId, ltifrMetric, ppeStockIssued, complianceStatus
10. **Business Rules & Invariants:** PPE issuance deducts consumable PPE stock when linked to inventory. High-severity incidents require root-cause & closure sign-off.
11. **State Transitions:** `incident: reported -> investigating -> corrective_action -> closed`
12. **Domain Events:** `hse.incident.reported, hse.inspection.completed, hse.ppe.issued`
13. **API & Service Responsibilities:** Extended via vertical-ops / core-ops-extensions (checklists + incident records)
14. **Database & Persistence Responsibilities:** vertical_ops_records, operational_checklists (RLS workspace_id)
15. **Financial & Accounting Effects:** PPE issuance expenses consumable safety stock.
16. **Permission Requirements:** `hr.write, warehouse.write`
17. **Audit Requirements:** Incidents and inspections are append-only with timestamps.
18. **Online Behavior:** Full HSE incident, inspection, and analytics.
19. **Offline Behavior:** Field/site safety checklists and incident intake queued offline.
20. **Synchronization & Conflict Behavior:** Idempotent incident & checklist sync.
21. **UI Integration Points:** Operations -> Safety & Checklists (gated to physical/industrial trades).
22. **Dependencies on Other Existing Engines:** `workforce_payroll, quality_claims, inventory_catalog`
23. **Applicable Industries:** construction, manufacturing, fuel, transport, freightTransport, clinic, pharmacy, agriculture
24. **Explicitly Non-Applicable Industries:** consulting, watches, currencyExchange, stationery
25. **Failure & Recovery Behavior:** Offline incident report preserves timestamp and photos in outbox.
26. **Acceptance Criteria:** Safety inspection checklist computes pass/fail; incident workflow tracks closure.
27. **Required Tests:** `omega-core-engines.test.ts`

---

## Domain 48: Food Traceability (`food_traceability`)

1. **Domain Identifier:** `OMEGA-DOMAIN-48` (`food_traceability`)
2. **Domain Name:** Food Traceability
3. **Business Purpose:** Track farm-to-fork & raw-material lot genealogy, supplier farm/organic certifications, processing batches, cold-chain temperature logs, allergens, and food recalls.
4. **Problems Solved:** Protects consumers from spoiled/allergen-contaminated food and enables rapid targeted recalls.
5. **Business Entities & Data Models:** FoodBatch, ColdStorageLog, AllergenProfile, SupplierCertification, FoodRecall
6. **10 Individual Core Engines:** `CORE-48-001` through `CORE-48-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name               | Detailed Behavior & Business Problem                                       | Owner Engine        | Offline Mode      | Status                  |
| :------------ | :---------------------------- | :------------------------------------------------------------------------- | :------------------ | :---------------- | :---------------------- |
| `CORE-48-001` | Farm-to-fork traceability     | Traces agricultural/food lot from origin farm through processing to buyer. | `inventory_catalog` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-48-002` | Raw material traceability     | Links supplier ingredient lot numbers into recipe/BOM production runs.     | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-48-003` | Supplier farm certification   | Tracks GAP/halal/hygiene certificates on food suppliers.                   | `inventory_catalog` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-48-004` | Processing batch traceability | Assigns output lot codes to every bakery/dairy/butcher batch.              | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-48-005` | Cold-chain monitoring         | Logs fridge/freezer/reefer temperatures and detects threshold excursions.  | `inventory_catalog` | `OFFLINE_FIRST`   | `FULLY_IMPLEMENTED`     |
| `CORE-48-006` | Food recall management        | Identifies all affected customers and remaining stock for a bad lot.       | `inventory_catalog` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-48-007` | Allergen tracking             | Flags allergen presence (nuts, dairy, gluten) on ingredients and recipes.  | `inventory_catalog` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-48-008` | Organic certification         | Tracks organic lot segregation and certificate validity.                   | `inventory_catalog` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-48-009` | Food safety audit             | Compiles HACCP/cold-chain/hygiene checklist compliance report.             | `inventory_catalog` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |
| `CORE-48-010` | Traceability reporting        | Exports forward and backward lot genealogy reports.                        | `inventory_catalog` | `ONLINE_ENHANCED` | `FULLY_IMPLEMENTED`     |

8. **Input Data:** batchId, supplierLot, temperatureC, minTempC, maxTempC, allergens[], organicCertExpiry
9. **Output Data:** coldChainStatus (ok|warning|breach), allergenWarnings, traceTree, recallList
10. **Business Rules & Invariants:** Cold-chain excursion immediately flags breach status for affected storage/batch. Allergen tags propagate from raw ingredients to finished BOM recipes.
11. **State Transitions:** `batch: received -> cold_stored -> processed -> distributed | recalled`
12. **Domain Events:** `food.cold_chain.breached, food.batch.recalled, food.allergen.flagged`
13. **API & Service Responsibilities:** backend/src/routes/operations.routes.ts (/batches/_, /lot-trail/_) + backend/src/routes/core-ops-extensions.routes.ts (/cold-storage-logs)
14. **Database & Persistence Responsibilities:** stock_batches, cold_storage_logs, boms (RLS workspace_id)
15. **Financial & Accounting Effects:** Recalled/spoiled food batches write off inventory cost.
16. **Permission Requirements:** `inventory.read, product.write, quality.inspect`
17. **Audit Requirements:** Cold-chain readings, recalls, and lot trails are immutable.
18. **Online Behavior:** Full lot trail, recall, and cold-chain dashboard.
19. **Offline Behavior:** Local cold-storage temperature logging and batch lookup in SQLite.
20. **Synchronization & Conflict Behavior:** Idempotent cold-storage logs and batch records.
21. **UI Integration Points:** Operations -> Cold Storage & Traceability.
22. **Dependencies on Other Existing Engines:** `inventory_catalog, production_bom, quality_claims, agriculture_livestock`
23. **Applicable Industries:** grocery, bakery, butcher, restaurant, cafe, fruitVegetable, dairy, nuts, spices, agriculture, livestock
24. **Explicitly Non-Applicable Industries:** electronics, autoParts, clothing, currencyExchange, watches
25. **Failure & Recovery Behavior:** Temperature breach prompts immediate quarantine action.
26. **Acceptance Criteria:** Cold-storage breach detected when temp > maxTempC; lot trail traces ingredient to finished dish/product.
27. **Required Tests:** `core-ops-extensions.routes.test.ts, operations.routes.test.ts`

---

## Domain 49: Customs & Import/Export (`customs_import_export`)

1. **Domain Identifier:** `OMEGA-DOMAIN-49` (`customs_import_export`)
2. **Domain Name:** Customs & Import/Export
3. **Business Purpose:** Classify HS codes, compute customs duties & tariffs, manage import/export clearance workflows, documentation, landed cost allocation, and legal holds.
4. **Problems Solved:** Prevents under-costed imported goods and customs clearance delays at borders.
5. **Business Entities & Data Models:** CustomsDeclaration, HsCodeRule, LandedCostBatch, ImportClearanceStep
6. **10 Individual Core Engines:** `CORE-49-001` through `CORE-49-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name            | Detailed Behavior & Business Problem                                    | Owner Engine  | Offline Mode      | Status                  |
| :------------ | :------------------------- | :---------------------------------------------------------------------- | :------------ | :---------------- | :---------------------- |
| `CORE-49-001` | HS code classification     | Assigns Harmonized System tariff codes to imported/exported SKUs.       | `procurement` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-49-002` | Customs duty calculation   | Computes ad-valorem duty + excise + import VAT on CIF value.            | `procurement` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-49-003` | Customs clearance workflow | Tracks pre-arrival, declaration, inspection, and release stages.        | `procurement` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-49-004` | Import documentation       | Tracks Bill of Lading, Certificate of Origin, and packing list.         | `procurement` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |
| `CORE-49-005` | Export compliance          | Validates export permit and destination restrictions before dispatch.   | `procurement` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-49-006` | Landed cost calculation    | Allocates freight, insurance, and customs duty into SKU cost layers.    | `procurement` | `ONLINE_REQUIRED` | `FULLY_IMPLEMENTED`     |
| `CORE-49-007` | Trade agreement management | Applies preferential tariff rates when Certificate of Origin qualifies. | `procurement` | `OFFLINE_FIRST`   | `MISSING`               |
| `CORE-49-008` | Customs broker integration | Stores broker reference and feeds clearance fees into AP.               | `procurement` | `ONLINE_REQUIRED` | `MISSING`               |
| `CORE-49-009` | Import/export analytics    | Analyzes duty burden and transit lead times by origin country.          | `procurement` | `ONLINE_ENHANCED` | `MISSING`               |
| `CORE-49-010` | Legal hold management      | Places customs/regulatory hold preventing stock sale until cleared.     | `procurement` | `ONLINE_REQUIRED` | `PARTIALLY_IMPLEMENTED` |

8. **Input Data:** poId, hsCode, cifValueMinor, dutyRateBps, vatRateBps, freightMinor, insuranceMinor, brokerageMinor
9. **Output Data:** customsDutyMinor, importVatMinor, totalLandedCostMinor, unitLandedCostMinor
10. **Business Rules & Invariants:** Allocated landed costs across PO lines sum strictly to total additional import charges. Duty and tariff calculations use integer minor units and basis points.
11. **State Transitions:** `clearance: pre_arrival -> declared -> duty_assessed -> cleared -> (held)`
12. **Domain Events:** `customs.declared, customs.duty.calculated, customs.cleared, po.landed_cost.allocated`
13. **API & Service Responsibilities:** backend/src/routes/purchasing.routes.ts (/landed-cost-allocate) + customs domain extension
14. **Database & Persistence Responsibilities:** purchase_orders, customs_declarations, stock_cost_layers (RLS workspace_id)
15. **Financial & Accounting Effects:** Capitalizes customs duty, freight, and insurance into inventory unit cost.
16. **Permission Requirements:** `purchasing.read, purchasing.write, accounting.write`
17. **Audit Requirements:** HS codes, duty rates, and clearance documents are logged per shipment.
18. **Online Behavior:** Full customs declaration, broker tracking, and landed cost.
19. **Offline Behavior:** Duty & landed-cost calculator works locally.
20. **Synchronization & Conflict Behavior:** Server-authoritative PO cost capitalization.
21. **UI Integration Points:** Purchasing -> Import & Landed Cost.
22. **Dependencies on Other Existing Engines:** `procurement, inventory_catalog, tax_engine, exchange`
23. **Applicable Industries:** wholesale, autoParts, electronics, mobilePhones, computers, buildingMaterials, fabric, fabricRoll, carDealer, pharmacy, freightTransport
24. **Explicitly Non-Applicable Industries:** bakery, barber, cafe, tailoring, laundry
25. **Failure & Recovery Behavior:** Customs legal hold blocks goods receipt release into sellable stock.
26. **Acceptance Criteria:** Duty + landed cost allocation reconciles to total CIF + charges.
27. **Required Tests:** `purchasing.routes.test.ts, omega-core-engines.test.ts`

---

## Domain 50: Sustainability & Carbon Footprint (`sustainability_carbon`)

1. **Domain Identifier:** `OMEGA-DOMAIN-50` (`sustainability_carbon`)
2. **Domain Name:** Sustainability & Carbon Footprint
3. **Business Purpose:** Track Scope 1/2/3 emissions, carbon pricing/offsets, renewable energy certificates, sustainability targets, green procurement, and carbon dashboards.
4. **Problems Solved:** Enables forward-looking enterprises to measure, price, and reduce their supply-chain carbon footprint.
5. **Business Entities & Data Models:** CarbonInventory, ScopeEmission, CarbonOffset, SustainabilityTarget
6. **10 Individual Core Engines:** `CORE-50-001` through `CORE-50-010`
7. **Detailed Behavior of Each Individual Engine:**

| ID            | Capability Name                       | Detailed Behavior & Business Problem                                               | Owner Engine   | Offline Mode      | Status    |
| :------------ | :------------------------------------ | :--------------------------------------------------------------------------------- | :------------- | :---------------- | :-------- |
| `CORE-50-001` | Carbon offset management              | Tracks purchased and retired carbon offset certificates.                           | `vertical_ops` | `ONLINE_REQUIRED` | `MISSING` |
| `CORE-50-002` | Carbon credit trading records         | Logs buy/sell/retire transactions for carbon credits.                              | `vertical_ops` | `ONLINE_REQUIRED` | `MISSING` |
| `CORE-50-003` | Renewable energy certificate tracking | Tracks MWh of matched renewable energy certificates.                               | `vertical_ops` | `ONLINE_REQUIRED` | `MISSING` |
| `CORE-50-004` | Scope 1/2/3 emissions                 | Computes direct (Scope 1), electricity (Scope 2), and supply-chain (Scope 3) CO2e. | `vertical_ops` | `OFFLINE_FIRST`   | `MISSING` |
| `CORE-50-005` | Carbon pricing                        | Applies internal carbon price per tonne CO2e for project/product evaluation.       | `vertical_ops` | `OFFLINE_FIRST`   | `MISSING` |
| `CORE-50-006` | Sustainability target tracking        | Measures actual emission trajectory against baseline reduction goals.              | `vertical_ops` | `ONLINE_ENHANCED` | `MISSING` |
| `CORE-50-007` | Green procurement                     | Scores suppliers on low-carbon/recycled material certifications.                   | `vertical_ops` | `ONLINE_ENHANCED` | `MISSING` |
| `CORE-50-008` | Sustainable supply chain              | Aggregates upstream Scope 3 supplier emission intensity.                           | `vertical_ops` | `ONLINE_ENHANCED` | `MISSING` |
| `CORE-50-009` | Carbon dashboard                      | Displays Scope 1/2/3 breakdown and offset progress.                                | `vertical_ops` | `ONLINE_ENHANCED` | `MISSING` |
| `CORE-50-010` | Sustainability audit trail            | Links reported emissions to fuel, utility, and PO records.                         | `vertical_ops` | `ONLINE_REQUIRED` | `MISSING` |

8. **Input Data:** scope (1|2|3), activityAmount, emissionFactorKgPerUnit, carbonPricePerTonneMinor, targetReductionBps
9. **Output Data:** emissionsKgCo2e, netEmissionsKgCo2e, internalCarbonCostMinor, targetProgressBps
10. **Business Rules & Invariants:** Net emissions = gross Scope 1+2+3 minus verified retired offsets.
11. **State Transitions:** `target: active -> on_track | at_risk -> achieved`
12. **Domain Events:** `carbon.calculated, carbon.offset.retired, sustainability.target.updated`
13. **API & Service Responsibilities:** Extended via vertical-ops / sustainability domain
14. **Database & Persistence Responsibilities:** vertical_ops_records (RLS workspace_id)
15. **Financial & Accounting Effects:** Optional internal shadow carbon pricing or offset purchase expense.
16. **Permission Requirements:** `report.operational.read, warehouse.write`
17. **Audit Requirements:** Offset serials and emission factors logged for verification.
18. **Online Behavior:** Full Scope 1/2/3 aggregation and dashboard.
19. **Offline Behavior:** Pure emission & carbon cost calculation locally.
20. **Synchronization & Conflict Behavior:** Idempotent period carbon records.
21. **UI Integration Points:** Reports/Operations -> Sustainability (gated to applicable enterprise/industrial profiles).
22. **Dependencies on Other Existing Engines:** `energy_utilities, esg_tracking, fleet_telemetry, procurement`
23. **Applicable Industries:** manufacturing, freightTransport, transport, agriculture, construction, fuel
24. **Explicitly Non-Applicable Industries:** barber, bakery, currencyExchange, watches, tailoring
25. **Failure & Recovery Behavior:** Missing activity emission factor reports UNKNOWN rather than 0.
26. **Acceptance Criteria:** Scope 1/2/3 sums accurately; net emissions = gross - retired offsets.
27. **Required Tests:** `omega-core-engines.test.ts`

---
