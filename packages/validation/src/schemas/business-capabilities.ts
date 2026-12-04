// ============================================
// packages/validation/src/schemas/business-capabilities.ts
//
// Single source of truth for business capabilities.
//
// STATUS DISCIPLINE (V53 — a registry entry must not claim more than the
// product can do):
//   'available' — the WHOLE chain is usable: shared rule, backend service,
//                 local engine, API hook and UI, with a parity test. Nothing
//                 the user would reasonably expect is missing.
//   'partial'   — real and usable at a stated scope (the evidence is real and
//                 its UI stays mounted), but at least one link of the chain is
//                 missing. The missing links are named in `limitations`; a
//                 partial capability is switched on for a profile and is NEVER
//                 presented as complete.
//   'planned'   — nothing usable yet. Carries no evidence, no profile.
//
// COMPOSITION (what the resolver below enforces):
//   `requires`  — capabilities that must be usable first, each with the lowest
//                 version the dependent was written against.
//   `conflicts` — capabilities that must not be switched on together. A
//                 conflict is symmetric; the later one in registry order loses.
//   `version`   — bumped when a capability's contract changes in a way a
//                 dependent must notice.
// ============================================

import { OFFLINE_ENDPOINT_MATRIX } from './offline-endpoint-matrix'
import type { PackId } from './feature-packs'

export const ENGINE_KEYS = [
  'sales_invoice',
  'sales_orders',
  'appointments_resources',
  'work_orders_repair',
  'projects_time',
  'production_bom',
  'procurement',
  'delivery_logistics',
  'quality_claims',
  'contracts_recurring',
  'assets_rental',
  'agriculture_livestock',
  'costing_ledger',
  'forecast_insights',
  'inventory_catalog',
  'pricing_rates',
  'deposits_installments',
  'package_credits',
  'workforce_payroll',
  'approvals_workflow',
  'exchange',
  'vertical_ops',
] as const

export type EngineKey = (typeof ENGINE_KEYS)[number]

export type EngineOfflineStatus = 'available' | 'partial' | 'online_required' | 'unwired'
export type EngineOfflineMode = 'local' | 'online_required'

/**
 * Who owns the domain logic behind an engine (V66 §2 — a route-only engine is a
 * registry fact, not a missing service):
 *   'service_owned'    — a domain service exists and a route imports it.
 *   'route_owned'      — the registry points at the route file itself; the
 *                        domain logic lives in the route. Named debt, never hidden.
 *   'composed'         — several services together make the engine.
 *   'external_adapter' — part of the operation depends on an outside service.
 */
export type EngineStructure = 'service_owned' | 'route_owned' | 'composed' | 'external_adapter'

export interface EngineDefinition {
  readonly key: EngineKey
  readonly service: string | null
  readonly localEngine: string | null
  readonly localEngineRoute: string | null
  readonly clientHook: string | null
  readonly uiHost: string | null
  readonly matrixFeature: string | null
  readonly offlineStatus: EngineOfflineStatus
  readonly offline: EngineOfflineMode
  readonly structure: EngineStructure
  readonly pack: PackId
}

/** Derive engine offline mode strictly from OFFLINE_ENDPOINT_MATRIX. */
export function deriveEngineOfflineMode(matrixFeature: string | null): EngineOfflineMode {
  if (!matrixFeature) return 'online_required'
  const rows = Object.values(OFFLINE_ENDPOINT_MATRIX).filter(([feat]) => feat === matrixFeature)
  if (rows.length === 0) return 'online_required'
  return rows.every(([, status]) => status === 'available') ? 'local' : 'online_required'
}

export const ENGINES: Readonly<Record<EngineKey, EngineDefinition>> = {
  sales_invoice: {
    key: 'sales_invoice',
    service: 'backend/src/services/invoice.service.ts',
    localEngine: 'packages/local-engine/src/routes/invoices.ts',
    localEngineRoute: 'packages/local-engine/src/routes/invoices.ts',
    clientHook: 'packages/api/src/hooks/invoices.ts',
    uiHost:
      'packages/ui/src/components/ui/invoice-builder/containers/invoice-builder-container.tsx',
    matrixFeature: 'invoice.create',
    offlineStatus: 'available',
    offline: deriveEngineOfflineMode('invoice.create'),
    structure: 'service_owned',
    pack: 'core',
  },
  sales_orders: {
    key: 'sales_orders',
    service: 'backend/src/services/orders/orders.service.ts',
    // WP-13: the DRAFT is written offline; confirmation still needs the server.
    localEngine: 'packages/local-engine/src/routes/sales-orders.ts',
    localEngineRoute: 'packages/local-engine/src/routes/sales-orders.ts',
    clientHook: 'packages/api/src/hooks/orders.ts',
    uiHost: 'packages/ui/src/components/ui/invoices/containers/sales-orders-container.tsx',
    matrixFeature: 'sales.orders',
    offlineStatus: 'partial',
    offline: deriveEngineOfflineMode('sales.orders'),
    structure: 'service_owned',
    pack: 'operations',
  },
  appointments_resources: {
    key: 'appointments_resources',
    service: 'backend/src/services/service-delivery/service-delivery.service.ts',
    localEngine: 'packages/local-engine/src/routes/service-delivery.ts',
    localEngineRoute: 'packages/local-engine/src/routes/service-delivery.ts',
    clientHook: 'packages/api/src/hooks/universal-core.ts',
    uiHost:
      'packages/ui/src/components/ui/service-delivery/containers/service-delivery-container.tsx',
    matrixFeature: 'operations.service_delivery',
    offlineStatus: 'partial',
    offline: deriveEngineOfflineMode('operations.service_delivery'),
    structure: 'service_owned',
    pack: 'workforce',
  },
  work_orders_repair: {
    key: 'work_orders_repair',
    service: 'backend/src/services/repair/repair-ticket.service.ts',
    localEngine: 'packages/local-engine/src/routes/service-delivery.ts',
    localEngineRoute: 'packages/local-engine/src/routes/service-delivery.ts',
    clientHook: 'packages/api/src/hooks/business-packs.ts',
    uiHost: 'packages/ui/src/components/ui/business-packs/repair-tickets-section.tsx',
    matrixFeature: 'operations.repairs',
    offlineStatus: 'partial',
    offline: deriveEngineOfflineMode('operations.repairs'),
    structure: 'service_owned',
    pack: 'workforce',
  },
  projects_time: {
    key: 'projects_time',
    service: 'backend/src/services/project.service.ts',
    // WP-15: time and milestones are recorded offline; the invoice is the server's.
    localEngine: 'packages/local-engine/src/routes/projects.ts',
    localEngineRoute: 'packages/local-engine/src/routes/projects.ts',
    clientHook: 'packages/api/src/hooks/projects.ts',
    uiHost: 'packages/ui/src/components/ui/timesheets/containers/timesheets-container.tsx',
    matrixFeature: 'project.manage',
    offlineStatus: 'partial',
    offline: deriveEngineOfflineMode('project.manage'),
    structure: 'service_owned',
    pack: 'workforce',
  },
  production_bom: {
    key: 'production_bom',
    service: 'backend/src/services/manufacturing.service.ts',
    localEngine: 'packages/local-engine/src/routes/manufacturing-local.ts',
    localEngineRoute: 'packages/local-engine/src/routes/manufacturing-local.ts',
    clientHook: 'packages/api/src/hooks/manufacturing.ts',
    uiHost: 'packages/ui/src/components/ui/manufacturing/containers/manufacturing-container.tsx',
    matrixFeature: 'manufacturing.bom',
    offlineStatus: 'partial',
    offline: deriveEngineOfflineMode('manufacturing.bom'),
    structure: 'service_owned',
    pack: 'manufacturing',
  },
  procurement: {
    key: 'procurement',
    service: 'backend/src/services/purchasing.service.ts',
    localEngine: 'packages/local-engine/src/routes/purchasing.ts',
    localEngineRoute: 'packages/local-engine/src/routes/purchasing.ts',
    clientHook: 'packages/api/src/hooks/purchasing.ts',
    uiHost: 'packages/ui/src/components/ui/warehouse/containers/Warehouse-container.tsx',
    matrixFeature: 'purchase.orders',
    offlineStatus: 'available',
    offline: deriveEngineOfflineMode('purchase.orders'),
    structure: 'service_owned',
    pack: 'operations',
  },
  delivery_logistics: {
    key: 'delivery_logistics',
    service: 'backend/src/services/transport/transport.service.ts',
    localEngine: 'packages/local-engine/src/routes/courier-deliveries.ts',
    localEngineRoute: 'packages/local-engine/src/routes/courier-deliveries.ts',
    clientHook: 'packages/api/src/hooks/universal-core.ts',
    uiHost: 'packages/ui/src/components/ui/invoices/containers/sales-orders-container.tsx',
    matrixFeature: 'trade.delivery_notes',
    offlineStatus: 'partial',
    offline: deriveEngineOfflineMode('trade.delivery_notes'),
    structure: 'service_owned',
    pack: 'operations',
  },
  quality_claims: {
    key: 'quality_claims',
    service: 'backend/src/services/sales/warranty.service.ts',
    localEngine: 'packages/local-engine/src/routes/warranties.ts',
    localEngineRoute: 'packages/local-engine/src/routes/warranties.ts',
    clientHook: 'packages/api/src/hooks/universal-core.ts',
    uiHost: 'packages/ui/src/components/ui/invoices/warranties-section.tsx',
    matrixFeature: 'trade.warranties',
    offlineStatus: 'partial',
    offline: deriveEngineOfflineMode('trade.warranties'),
    structure: 'service_owned',
    pack: 'operations',
  },
  contracts_recurring: {
    key: 'contracts_recurring',
    service: 'backend/src/routes/contracts.routes.ts',
    localEngine: 'packages/local-engine/src/routes/contracts.ts',
    localEngineRoute: 'packages/local-engine/src/routes/contracts.ts',
    clientHook: 'packages/api/src/hooks/contracts.ts',
    uiHost: 'packages/ui/src/components/ui/customers/contracts-section.tsx',
    matrixFeature: 'commerce.contracts',
    offlineStatus: 'partial',
    offline: deriveEngineOfflineMode('commerce.contracts'),
    structure: 'route_owned',
    pack: 'operations',
  },
  assets_rental: {
    key: 'assets_rental',
    service: 'backend/src/services/assets/assets.service.ts',
    localEngine: 'packages/local-engine/src/routes/assets.ts',
    localEngineRoute: 'packages/local-engine/src/routes/assets.ts',
    clientHook: 'packages/api/src/hooks/assets.ts',
    uiHost: 'packages/ui/src/components/ui/assets/containers/assets-container.tsx',
    matrixFeature: 'asset.fixed',
    offlineStatus: 'partial',
    offline: deriveEngineOfflineMode('asset.fixed'),
    structure: 'service_owned',
    pack: 'operations',
  },
  agriculture_livestock: {
    key: 'agriculture_livestock',
    service: 'backend/src/routes/agriculture.routes.ts',
    localEngine: 'packages/local-engine/src/routes/agriculture.ts',
    localEngineRoute: 'packages/local-engine/src/routes/agriculture.ts',
    clientHook: 'packages/api/src/hooks/agriculture.ts',
    uiHost: 'packages/ui/src/components/ui/extended-ops/agriculture-panel.tsx',
    matrixFeature: 'trade.agriculture',
    offlineStatus: 'partial',
    offline: deriveEngineOfflineMode('trade.agriculture'),
    structure: 'route_owned',
    pack: 'operations',
  },
  costing_ledger: {
    key: 'costing_ledger',
    service: 'backend/src/services/accounting/accounting.service.ts',
    localEngine: 'packages/local-engine/src/routes/accounting.ts',
    localEngineRoute: 'packages/local-engine/src/routes/accounting.ts',
    clientHook: 'packages/api/src/hooks/accounting.ts',
    uiHost: 'packages/ui/src/components/ui/accounting/tabs/IncomeStatementTab.tsx',
    matrixFeature: 'accounting.profit_report',
    offlineStatus: 'available',
    offline: deriveEngineOfflineMode('accounting.profit_report'),
    structure: 'service_owned',
    pack: 'core',
  },
  forecast_insights: {
    key: 'forecast_insights',
    service: 'backend/src/services/intelligence/forecast.service.ts',
    localEngine: 'packages/local-engine/src/routes/insights.ts',
    localEngineRoute: 'packages/local-engine/src/routes/insights.ts',
    clientHook: 'packages/api/src/hooks/inventory-operations.ts',
    uiHost: 'packages/ui/src/components/ui/dashboard/owner-command-center.tsx',
    matrixFeature: 'ai.cashflow_forecast',
    offlineStatus: 'partial',
    offline: deriveEngineOfflineMode('ai.cashflow_forecast'),
    structure: 'service_owned',
    pack: 'intelligence',
  },
  inventory_catalog: {
    key: 'inventory_catalog',
    service: 'backend/src/services/warehouse.service.ts',
    localEngine: 'packages/local-engine/src/routes/variants.ts',
    localEngineRoute: 'packages/local-engine/src/routes/variants.ts',
    clientHook: 'packages/api/src/hooks/universal-core.ts',
    uiHost: 'packages/ui/src/components/ui/warehouse/product-variants-section.tsx',
    matrixFeature: 'product.variants',
    offlineStatus: 'partial',
    offline: deriveEngineOfflineMode('product.variants'),
    structure: 'service_owned',
    pack: 'core',
  },
  pricing_rates: {
    key: 'pricing_rates',
    service: 'backend/src/services/pricing/metal-rates.service.ts',
    localEngine: 'packages/local-engine/src/routes/pricing.ts',
    localEngineRoute: 'packages/local-engine/src/routes/pricing.ts',
    clientHook: 'packages/api/src/hooks/price-lists.ts',
    uiHost: 'packages/ui/src/components/ui/promotions/price-lists-panel.tsx',
    matrixFeature: 'pricing.price_lists',
    offlineStatus: 'available',
    offline: deriveEngineOfflineMode('pricing.price_lists'),
    structure: 'service_owned',
    pack: 'core',
  },
  deposits_installments: {
    key: 'deposits_installments',
    service: 'backend/src/services/sales/order-deposit.service.ts',
    localEngine: 'packages/local-engine/src/routes/order-deposits.ts',
    localEngineRoute: 'packages/local-engine/src/routes/order-deposits.ts',
    clientHook: 'packages/api/src/hooks/universal-core.ts',
    uiHost: 'packages/ui/src/components/ui/invoices/containers/invoices-container.tsx',
    matrixFeature: 'order.deposits',
    offlineStatus: 'available',
    offline: deriveEngineOfflineMode('order.deposits'),
    structure: 'service_owned',
    pack: 'operations',
  },
  package_credits: {
    key: 'package_credits',
    service: 'backend/src/routes/package-credits.routes.ts',
    localEngine: 'packages/local-engine/src/routes/package-credits.ts',
    localEngineRoute: 'packages/local-engine/src/routes/package-credits.ts',
    clientHook: 'packages/api/src/hooks/universal-core.ts',
    uiHost:
      'packages/ui/src/components/ui/service-delivery/containers/service-delivery-container.tsx',
    matrixFeature: 'operations.service_delivery',
    offlineStatus: 'partial',
    offline: deriveEngineOfflineMode('operations.service_delivery'),
    structure: 'route_owned',
    pack: 'workforce',
  },
  workforce_payroll: {
    key: 'workforce_payroll',
    service: 'backend/src/routes/human-resources.routes.ts',
    localEngine: 'packages/local-engine/src/routes/payroll.ts',
    localEngineRoute: 'packages/local-engine/src/routes/payroll.ts',
    clientHook: 'packages/api/src/hooks/payroll.ts',
    uiHost:
      'packages/ui/src/components/ui/human-resources/containers/employee-detail-container.tsx',
    matrixFeature: 'hr.payroll',
    offlineStatus: 'available',
    offline: deriveEngineOfflineMode('hr.payroll'),
    structure: 'route_owned',
    pack: 'workforce',
  },
  approvals_workflow: {
    key: 'approvals_workflow',
    service: 'backend/src/services/workflow.service.ts',
    localEngine: 'packages/local-engine/src/routes/approvals-local.ts',
    localEngineRoute: 'packages/local-engine/src/routes/approvals-local.ts',
    clientHook: 'packages/api/src/hooks/use-workflow.ts',
    uiHost: 'packages/ui/src/components/ui/workflow/containers/approvals-container.tsx',
    matrixFeature: 'approvals.workflows',
    offlineStatus: 'partial',
    offline: deriveEngineOfflineMode('approvals.workflows'),
    structure: 'service_owned',
    pack: 'approvals',
  },
  exchange: {
    key: 'exchange',
    service: 'backend/src/services/exchange/exchange.service.ts',
    localEngine: 'packages/local-engine/src/routes/fx-trade-drafts.ts',
    localEngineRoute: 'packages/local-engine/src/routes/fx-trade-drafts.ts',
    clientHook: 'packages/api/src/hooks/business-packs.ts',
    uiHost: 'packages/ui/src/components/ui/business-packs/exchange-section.tsx',
    matrixFeature: 'finance.currency_exchange',
    offlineStatus: 'partial',
    offline: deriveEngineOfflineMode('finance.currency_exchange'),
    structure: 'service_owned',
    pack: 'core',
  },
  vertical_ops: {
    key: 'vertical_ops',
    service: 'backend/src/services/vertical-ops.service.ts',
    localEngine: 'packages/local-engine/src/routes/vertical-ops.ts',
    localEngineRoute: 'packages/local-engine/src/routes/vertical-ops.ts',
    clientHook: 'packages/api/src/hooks/vertical-ops.ts',
    uiHost: 'packages/ui/src/components/ui/extended-ops/vertical-ops-panel.tsx',
    matrixFeature: 'invoice.create',
    offlineStatus: 'available',
    offline: deriveEngineOfflineMode('invoice.create'),
    structure: 'service_owned',
    pack: 'operations',
  },
}

export const CAPABILITY_KEYS = [
  'measurement',
  'weight_pricing',
  'length_pricing',
  'volume_pricing',
  'area_pricing',
  'roll_cutting',
  'tiered_pricing',
  'multi_unit',
  'batch_expiry',
  'recipe_bom',
  'variants',
  'table_service',
  'serialized_items',
  'auto_fitments',
  'gold_purity',
  'making_charges',
  'resource_capacity',
  'work_queue_sla',
  'sales_orders',
  'procurement_planning',
  'three_way_match',
  'project_costing',
  'timesheet_billing',
  'contracts_recurring',
  'deposits_liability',
  'installments',
  'package_credits',
  'delivery_pod',
  'fleet_dispatch',
  'asset_rental',
  'quality_inspection',
  'warranty_claims',
  'cost_allocation',
  'approval_workflow',
  'owner_forecast',
  'livestock_register',
  'crop_cycle',
  'room_nights',
  'currency_exchange',
  'gold_trade',
  // Specialty capabilities the 67 industries need and the registry did not name.
  // They are 'planned': no engine, no evidence, no profile — WP-24/WP-25 own them.
  'pharmacy_prescription',
  'pharmacy_dispensing',
  'insurance_claims',
  'optical_prescription',
  'lens_order',
  'laundry_item_tracking',
  'production_batch',
  'payroll_runs',
  'fuel_tank_reconciliation',
  'print_job',
  // Domains the 17 Nov 2026 review found missing from the requirement model.
  // Planned: no engine, no evidence; WP-28/WP-29 own them.
  'travel_booking',
  'supplier_settlement',
  'clinical_record',
  'health_data_access',
] as const

export type CapabilityKey = (typeof CAPABILITY_KEYS)[number]

export type CapabilityStatus = 'available' | 'partial' | 'planned'

export interface CapabilityEvidence {
  sources: readonly string[]
  tests: readonly string[]
}

export interface CapabilityRequirement {
  readonly key: CapabilityKey
  /** The lowest version of `key` this capability was written against. */
  readonly minVersion: number
}

export interface CapabilityDefinition {
  key: CapabilityKey
  status: CapabilityStatus
  engine: EngineKey | null
  labelKey: string
  evidence: CapabilityEvidence
  readonly version: number
  readonly requires: readonly CapabilityRequirement[]
  readonly conflicts: readonly CapabilityKey[]
  /**
   * Stable codes (not prose) for the links of the chain that are missing.
   * Non-empty exactly when `status` is 'partial'.
   */
  readonly limitations: readonly string[]
}

const NO_EVIDENCE: CapabilityEvidence = { sources: [], tests: [] }

type Relations = Pick<CapabilityDefinition, 'version' | 'requires' | 'conflicts' | 'limitations'>

const STANDALONE: Relations = { version: 1, requires: [], conflicts: [], limitations: [] }

const needs = (key: CapabilityKey): CapabilityRequirement => ({ key, minVersion: 1 })

export const CAPABILITIES: Record<CapabilityKey, CapabilityDefinition> = {
  measurement: {
    key: 'measurement',
    status: 'available',
    engine: 'sales_invoice',
    labelKey: 'capability.measurement',
    evidence: {
      sources: [
        'packages/validation/src/schemas/measurement.domain.ts',
        'backend/src/services/inventory/unit-conversion.domain.ts',
      ],
      tests: [
        'packages/validation/src/__tests__/measurement.test.ts',
        'packages/local-engine/src/__tests__/invoice-unit-parity.test.ts',
      ],
    },
    ...STANDALONE,
  },
  weight_pricing: {
    key: 'weight_pricing',
    status: 'available',
    engine: 'sales_invoice',
    labelKey: 'capability.weightPricing',
    evidence: {
      sources: [
        'packages/validation/src/schemas/invoice-grid.ts',
        'packages/ui/src/components/ui/invoice-builder/grid/grid-cell.tsx',
      ],
      tests: [
        'packages/validation/src/__tests__/column-multiplier.test.ts',
        'packages/local-engine/src/__tests__/parity.test.ts',
      ],
    },
    ...STANDALONE,
    requires: [needs('measurement')],
  },
  length_pricing: {
    key: 'length_pricing',
    status: 'available',
    engine: 'sales_invoice',
    // V67 / WP-03: the line now records «پرت برش» — the material that left the
    // shelf with it and was not sold. Stock and cost of goods sold include it,
    // the invoice total does not, and the device applies the same rule
    // (`stockQuantityOfLine` in measurement.domain.ts). A 50 m roll sold as
    // 12.5 + 1.25 loss leaves 36.25 m on the shelf on both sides.
    labelKey: 'capability.lengthPricing',
    evidence: {
      sources: [
        'packages/validation/src/schemas/measurement.domain.ts',
        'backend/src/services/invoice.service.ts',
        'packages/local-engine/src/routes/invoices.ts',
        'packages/ui/src/components/ui/invoice-builder/grid/grid-cell.tsx',
      ],
      tests: [
        'packages/validation/src/__tests__/measurement.test.ts',
        'packages/local-engine/src/__tests__/invoice-unit-parity.test.ts',
        'backend/src/__tests__/line-cut-loss.pg.test.ts',
      ],
    },
    ...STANDALONE,
    requires: [needs('measurement')],
  },
  volume_pricing: {
    key: 'volume_pricing',
    status: 'partial',
    engine: 'sales_invoice',
    labelKey: 'capability.volumePricing',
    evidence: {
      sources: [
        'packages/validation/src/schemas/measurement.domain.ts',
        'packages/local-engine/src/routes/invoices.ts',
        'packages/ui/src/components/ui/invoice-builder/grid/grid-cell.tsx',
      ],
      tests: ['packages/validation/src/__tests__/measurement.test.ts'],
    },
    ...STANDALONE,
    requires: [needs('measurement')],
    limitations: ['TANK_DIP_CALIBRATION_NOT_TRACKED'],
  },
  area_pricing: {
    key: 'area_pricing',
    status: 'partial',
    engine: 'sales_invoice',
    labelKey: 'capabilities.area_pricing.label',
    evidence: {
      sources: ['packages/validation/src/schemas/universal-core/area-dimension.domain.ts'],
      tests: ['packages/validation/src/__tests__/universal-core.test.ts'],
    },
    ...STANDALONE,
    requires: [needs('measurement')],
    limitations: ['NO_SERVER_ROUTE_OR_INVOICE_LINE_PICKER'],
  },
  roll_cutting: {
    key: 'roll_cutting',
    status: 'partial',
    engine: null,
    labelKey: 'capabilities.roll_cutting.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/universal-core/roll-batch.domain.ts',
        'packages/validation/src/schemas/universal-core/roll-cutting.domain.ts',
        'backend/src/routes/roll-cutting.routes.ts',
        'backend/src/services/inventory/roll-cutting.service.ts',
        'packages/local-engine/src/routes/rolls.ts',
        'packages/api/src/hooks/rolls.ts',
      ],
      tests: [
        'packages/validation/src/__tests__/roll-cutting.test.ts',
        'packages/local-engine/src/__tests__/offline-roll-cutting.test.ts',
        'backend/src/__tests__/roll-cutting-01.pg.test.ts',
      ],
    },
    ...STANDALONE,
    requires: [needs('measurement')],
    // WP-04: the roll register is wired end-to-end; choosing a specific roll on
    // a sales invoice line is still not connected.
    limitations: ['ROLL_INVOICE_LINE_PICKER_MISSING'],
  },
  tiered_pricing: {
    key: 'tiered_pricing',
    status: 'partial',
    engine: 'pricing_rates',
    labelKey: 'capabilities.tiered_pricing.label',
    evidence: {
      sources: [
        'packages/local-engine/src/routes/pricing.ts',
        'packages/api/src/hooks/price-lists.ts',
        'packages/ui/src/components/ui/promotions/price-lists-panel.tsx',
      ],
      tests: ['packages/local-engine/src/__tests__/parity.test.ts'],
    },
    ...STANDALONE,
    limitations: ['QUANTITY_BREAK_UI_BASIC'],
  },
  multi_unit: {
    key: 'multi_unit',
    status: 'available',
    engine: 'sales_invoice',
    labelKey: 'capability.multiUnit',
    evidence: {
      sources: [
        'packages/validation/src/schemas/common.schema.ts',
        'packages/local-engine/src/routes/invoices.ts',
        'backend/src/services/inventory/unit-conversion.domain.ts',
      ],
      tests: [
        'packages/ui/src/__tests__/product-unit-set.test.ts',
        'backend/src/__tests__/unit-conversion.test.ts',
        'packages/local-engine/src/__tests__/invoice-unit-parity.test.ts',
      ],
    },
    ...STANDALONE,
  },
  batch_expiry: {
    key: 'batch_expiry',
    status: 'partial',
    engine: 'inventory_catalog',
    // V55 P1: the workflow EXISTS and was audited — receive a batch with its
    // expiry, FEFO allocation, refuse issuing expired stock, expiry report with
    // the write-off value, and the warehouse receive screen names the batch.
    // V55 final completion: the device has the SAME identity now (local
    // migration v22: stock_batches + lot_allocations) and runs the SAME shared
    // FEFO core (`planAllocation`) offline — receive, list, plan and issue are
    // local routes; a cancelled offline sale gives back exactly what it took.
    // WP-05: a recalled / failed carton is BLOCKED, not sold — server and device
    // refuse it through that same core — and a return puts the goods back into
    // the batch they came from, with the refusal moved before the commit.
    labelKey: 'capability.batchExpiry',
    evidence: {
      sources: [
        'packages/validation/src/schemas/universal-core/lot-allocation.domain.ts',
        'backend/src/services/traceability/lot.domain.ts',
        'backend/src/services/traceability/traceability.service.ts',
        'backend/src/routes/operations.routes.ts',
        'docs/batch-recall-migration.sql',
        'packages/local-engine/src/routes/batches.ts',
        'packages/app-bridge/src/local-universal-core-schema.ts',
        'packages/api/src/hooks/expiry.ts',
        'packages/ui/src/components/ui/warehouse/add-to-warehouse-modal.tsx',
        'packages/ui/src/components/ui/warehouse-detail/product-expiry-panel.tsx',
      ],
      tests: [
        'backend/src/__tests__/traceability-rules.test.ts',
        'backend/src/__tests__/batch-recall.test.ts',
        'backend/src/__tests__/batch-recall.pg.test.ts',
        'backend/src/__tests__/batch-return-restore.test.ts',
        'packages/validation/src/__tests__/lot-allocation.test.ts',
        'packages/local-engine/src/__tests__/migration-v22.test.ts',
        'packages/local-engine/src/__tests__/offline-batch-identity.test.ts',
        'packages/local-engine/src/__tests__/offline-batch-recall.test.ts',
      ],
    },
    ...STANDALONE,
    // What remains: the expiry report and the lot trail still run on the server
    // only (their matrix rows stay online_required). The return restore and the
    // recall are now on both sides, so they are no longer limitations.
    limitations: ['EXPIRY_REPORT_AND_LOT_TRAIL_ONLINE_ONLY'],
  },
  recipe_bom: {
    key: 'recipe_bom',
    status: 'partial',
    engine: 'production_bom',
    labelKey: 'capability.recipeBom',
    evidence: {
      sources: [
        'packages/validation/src/schemas/manufacturing-cost.ts',
        'backend/src/services/manufacturing.service.ts',
        'backend/src/routes/manufacturing.routes.ts',
        'packages/api/src/hooks/manufacturing.ts',
        'packages/ui/src/components/ui/manufacturing/manufacturing-view.tsx',
      ],
      tests: [
        'packages/validation/src/__tests__/manufacturing-cost.test.ts',
        'backend/src/__tests__/manufacturing-embed-fallback.test.ts',
        'backend/src/__tests__/manufacturing-page-500s.test.ts',
      ],
    },
    ...STANDALONE,
    limitations: ['MRP_SCHEDULING_SERVER_ONLY'],
  },
  variants: {
    key: 'variants',
    status: 'partial',
    engine: 'inventory_catalog',
    labelKey: 'capability.variants',
    evidence: {
      sources: [
        'packages/validation/src/schemas/universal-core/variants.domain.ts',
        'backend/src/services/product/variant.service.ts',
        'backend/src/services/purchasing.service.ts',
        'backend/src/routes/variant.routes.ts',
        'packages/local-engine/src/routes/variants.ts',
        'packages/local-engine/src/routes/invoices.ts',
        'packages/api/src/hooks/universal-core.ts',
        'packages/ui/src/components/ui/warehouse/product-variants-section.tsx',
        'packages/ui/src/components/ui/invoice-builder/row-variant-picker.tsx',
        'packages/ui/src/components/ui/warehouse-detail/containers/warehouse-detail-container.tsx',
      ],
      tests: [
        'packages/validation/src/__tests__/universal-core.test.ts',
        'packages/validation/src/__tests__/variant-binding.test.ts',
        'packages/validation/src/__tests__/variant-sales-availability.test.ts',
        'packages/local-engine/src/__tests__/migration-v9.test.ts',
        'packages/local-engine/src/__tests__/offline-variant-identity.test.ts',
        'packages/local-engine/src/__tests__/universal-core-parity.test.ts',
        'backend/src/__tests__/invoice-variant-binding.test.ts',
        'backend/src/__tests__/purchase-variant-binding.test.ts',
        'backend/src/__tests__/purchase-variant-binding-01.pg.test.ts',
      ],
    },
    ...STANDALONE,
    // V55 P2 vertical slice: an invoice line, a stock movement AND a purchase
    // line carry variant_id (server + offline), a sale is refused when THAT
    // variant has no stock (policy-gated), and a return restores the exact
    // sold variant. V55 final completion: the MOBILE_NO_VARIANT_PICKER
    // limitation was STALE — the mobile app hosts the shared shell
    // (apps/mobile/src/host/shell-webview.tsx), whose invoice builder is the
    // web builder: the row picker in the grid AND in the mobile
    // item-editor-sheet (packages/ui/.../invoice-builder/mobile), the offline
    // engine serves /operations/variants, and the serial picker is the
    // invoice-detail panel. What remains:
    limitations: ['COST_LAYERS_ARE_PRODUCT_KEYED'],
  },
  table_service: {
    key: 'table_service',
    status: 'partial',
    engine: 'sales_orders',
    labelKey: 'capability.tableService',
    evidence: {
      sources: [
        'packages/validation/src/schemas/universal-core/table-service.domain.ts',
        'packages/local-engine/src/routes/table-service.ts',
      ],
      tests: ['packages/validation/src/__tests__/table-service.test.ts'],
    },
    ...STANDALONE,
    limitations: ['TABLE_FINAL_INVOICE_SERVER_ONLY'],
  },
  serialized_items: {
    key: 'serialized_items',
    status: 'partial',
    engine: 'inventory_catalog',
    labelKey: 'capability.serializedItems',
    evidence: {
      sources: [
        'packages/validation/src/schemas/universal-core/serial-batch.domain.ts',
        'backend/src/routes/operations.routes.ts',
        'packages/api/src/hooks/universal-core.ts',
        'packages/ui/src/components/ui/invoices/warranties-section.tsx',
        'packages/ui/src/components/ui/warehouse-detail/containers/warehouse-detail-container.tsx',
      ],
      tests: [
        'packages/validation/src/__tests__/universal-core.test.ts',
        'packages/local-engine/src/__tests__/universal-core-parity.test.ts',
      ],
    },
    ...STANDALONE,
    // V55 P1 (audited): the SALE claims its units through the DESIGNED flow —
    // the invoice records the stock and the money, then POST /operations/serials/issue
    // (`assignSerialsToSale`, guarded per unit) names the IMEIs ON that invoice,
    // the invoice-detail screen picks them from stock, and cancelling the
    // invoice releases them (`releaseClaims`). Not a call inside
    // `InvoiceService.create` — by design, not by omission.
    //
    // What remains — and V65 corrected this from `OFFLINE_SERIAL_IDENTITY_MISSING`,
    // which was FALSE: the device names and issues units offline
    // (`GET`/`POST /operations/serials`, `POST /operations/serials/issue` are
    // `available` in OFFLINE_ENDPOINT_MATRIX, implemented by
    // `packages/local-engine/src/routes/serials.ts`). A HOLD on a unit and a
    // serial RETURN are the two that are still `online_required`.
    limitations: ['SERIAL_HOLDS_AND_RETURNS_ONLINE_ONLY'],
  },
  auto_fitments: {
    key: 'auto_fitments',
    status: 'partial',
    engine: 'inventory_catalog',
    labelKey: 'capability.autoFitments',
    evidence: {
      sources: [
        'backend/src/services/inventory/fitment.service.ts',
        'backend/src/routes/operations.routes.ts',
        'packages/local-engine/src/routes/fitments.ts',
        'packages/api/src/hooks/universal-core.ts',
        'packages/ui/src/components/ui/warehouse/product-fitments-section.tsx',
        'packages/ui/src/components/ui/warehouse-detail/containers/warehouse-detail-container.tsx',
      ],
      tests: [
        'packages/validation/src/__tests__/universal-core.test.ts',
        'packages/local-engine/src/__tests__/universal-core-parity.test.ts',
      ],
    },
    ...STANDALONE,
    // Fitment records and search exist; the core-charge rule has no caller.
    limitations: ['CORE_REFUND_POSTING_SERVER_ONLY'],
  },
  gold_purity: {
    key: 'gold_purity',
    status: 'available',
    engine: 'pricing_rates',
    labelKey: 'capability.goldPurity',
    evidence: {
      sources: [
        'packages/validation/src/schemas/universal-core/gold-jewellery.domain.ts',
        'backend/src/services/pricing/metal-rates.service.ts',
        'backend/src/routes/metal-rates.routes.ts',
        'packages/local-engine/src/routes/metal-rates.ts',
        'packages/api/src/hooks/universal-core.ts',
        'packages/ui/src/components/ui/promotions/gold-rate-board-panel.tsx',
      ],
      tests: [
        'packages/validation/src/__tests__/gold-workflow.test.ts',
        'packages/validation/src/__tests__/universal-core.test.ts',
        'backend/src/__tests__/gold-report-http.test.ts',
        'packages/ui/src/__tests__/gold-report-tab.test.tsx',
        'packages/local-engine/src/__tests__/universal-core-parity.test.ts',
      ],
    },
    ...STANDALONE,
    requires: [needs('weight_pricing')],
    // Lines are priced from the locked 24K snapshot x karat, and the by-karat
    // weight/value report is GET /api/gold/report (the «report» desk tab).
  },
  making_charges: {
    key: 'making_charges',
    status: 'available',
    engine: 'pricing_rates',
    labelKey: 'capability.makingCharges',
    evidence: {
      sources: [
        'packages/validation/src/schemas/universal-core/gold-jewellery.domain.ts',
        'backend/src/services/pricing/metal-rates.service.ts',
        'backend/src/routes/metal-rates.routes.ts',
        'packages/local-engine/src/routes/metal-rates.ts',
        'packages/api/src/hooks/universal-core.ts',
        'packages/ui/src/components/ui/promotions/gold-rate-board-panel.tsx',
      ],
      tests: [
        'packages/validation/src/__tests__/gold-workflow.test.ts',
        'packages/validation/src/__tests__/universal-core.test.ts',
        'backend/src/__tests__/gold-report-http.test.ts',
        'packages/ui/src/__tests__/gold-report-tab.test.tsx',
        'packages/local-engine/src/__tests__/universal-core-parity.test.ts',
      ],
    },
    ...STANDALONE,
    requires: [needs('gold_purity')],
  },
  resource_capacity: {
    key: 'resource_capacity',
    status: 'partial',
    engine: 'appointments_resources',
    labelKey: 'capabilities.resource_capacity.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/resource-capacity.ts',
        'backend/src/services/salon/salon.service.ts',
        'backend/src/routes/salon.routes.ts',
        'packages/api/src/hooks/business-packs.ts',
        'packages/ui/src/components/ui/business-packs/salon-sections.tsx',
      ],
      tests: [
        'packages/validation/src/__tests__/resource-capacity.test.ts',
        'backend/src/__tests__/resource-capacity-01.pg.test.ts',
      ],
    },
    ...STANDALONE,
    limitations: ['CONCURRENT_SLOT_LOCK_SERVER_ONLY'],
  },
  work_queue_sla: {
    key: 'work_queue_sla',
    status: 'partial',
    engine: 'work_orders_repair',
    labelKey: 'capabilities.work_queue_sla.label',
    evidence: {
      sources: [
        'backend/src/services/repair/repair-ticket.service.ts',
        'backend/src/routes/repair.routes.ts',
        'packages/api/src/hooks/business-packs.ts',
        'packages/ui/src/components/ui/work-queue/containers/work-queue-container.tsx',
      ],
      tests: ['backend/src/__tests__/v59-1-repair-routes-http.test.ts'],
    },
    ...STANDALONE,
    limitations: ['SLA_BREACH_ALERT_ONLY'],
  },
  sales_orders: {
    key: 'sales_orders',
    status: 'partial',
    engine: 'sales_orders',
    labelKey: 'capabilities.sales_orders.label',
    evidence: {
      sources: [
        'backend/src/services/orders/orders.service.ts',
        'backend/src/routes/orders.routes.ts',
        'packages/api/src/hooks/orders.ts',
      ],
      tests: ['backend/src/__tests__/storefront-orders.test.ts'],
    },
    ...STANDALONE,
    // WP-13: drafts are offline; price, stock and confirmation stay with the server.
    limitations: ['ORDER_CONFIRMATION_ONLINE_ONLY'],
  },
  procurement_planning: {
    key: 'procurement_planning',
    status: 'partial',
    engine: 'procurement',
    labelKey: 'capabilities.procurement_planning.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/procurement-match.ts',
        'backend/src/services/purchasing.service.ts',
        'packages/api/src/hooks/purchasing.ts',
        'packages/ui/src/components/ui/inventory-ops/inventory-ops-view.tsx',
      ],
      tests: ['packages/validation/src/__tests__/procurement-match.test.ts'],
    },
    ...STANDALONE,
    limitations: ['PACK_ROUNDING_ON_DEVICE_PREVIEW'],
  },
  three_way_match: {
    key: 'three_way_match',
    status: 'partial',
    engine: 'procurement',
    labelKey: 'capabilities.three_way_match.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/procurement-match.ts',
        'backend/src/services/purchasing.service.ts',
        'backend/src/routes/purchasing.routes.ts',
      ],
      tests: ['packages/validation/src/__tests__/procurement-match.test.ts'],
    },
    ...STANDALONE,
    limitations: ['THREE_WAY_FINAL_MATCH_SERVER_ONLY'],
  },
  project_costing: {
    key: 'project_costing',
    status: 'partial',
    engine: 'projects_time',
    labelKey: 'capabilities.project_costing.label',
    evidence: {
      sources: [
        'backend/src/services/project.service.ts',
        'backend/src/routes/project.routes.ts',
        'packages/api/src/hooks/projects.ts',
      ],
      tests: ['backend/src/__tests__/project-members-tenancy.test.ts'],
    },
    ...STANDALONE,
    // WP-15: the device records time and previews cost; server overhead config is still open.
    limitations: ['NO_OVERHEAD_ALLOCATION'],
  },
  timesheet_billing: {
    key: 'timesheet_billing',
    status: 'partial',
    engine: 'projects_time',
    labelKey: 'capabilities.timesheet_billing.label',
    evidence: {
      sources: [
        'backend/src/services/timesheets/billing.domain.ts',
        'backend/src/services/timesheets/timesheets.service.ts',
        'packages/api/src/hooks/timesheets.ts',
        'packages/ui/src/components/ui/timesheets/containers/timesheets-container.tsx',
      ],
      tests: ['backend/src/__tests__/project-members-tenancy.test.ts'],
    },
    ...STANDALONE,
    requires: [needs('project_costing')],
    limitations: ['MILESTONE_INVOICE_WIRING_PARTIAL'],
  },
  contracts_recurring: {
    key: 'contracts_recurring',
    status: 'partial',
    engine: 'contracts_recurring',
    labelKey: 'capabilities.contracts_recurring.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/contracts.ts',
        'backend/src/services/contracts/contracts.service.ts',
        'backend/src/routes/contracts.routes.ts',
        'packages/api/src/hooks/contracts.ts',
      ],
      tests: [
        'backend/src/__tests__/contracts-service.test.ts',
        'backend/src/__tests__/contracts-01.pg.test.ts',
      ],
    },
    ...STANDALONE,
    limitations: ['CONTRACT_BILL_INVOICE_SERVER_ONLY'],
  },
  deposits_liability: {
    key: 'deposits_liability',
    status: 'partial',
    engine: 'deposits_installments',
    labelKey: 'capabilities.deposits_liability.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/universal-core/order-deposit.domain.ts',
        'backend/src/services/sales/order-deposit.service.ts',
        'packages/local-engine/src/routes/order-deposits.ts',
        'packages/ui/src/components/ui/invoices/containers/invoices-container.tsx',
      ],
      tests: ['backend/src/__tests__/order-deposit-liability.test.ts'],
    },
    ...STANDALONE,
    limitations: ['DEPOSIT_AUTO_FORFEIT_NOT_WIRED'],
  },
  installments: {
    key: 'installments',
    status: 'partial',
    engine: 'deposits_installments',
    labelKey: 'capabilities.installments.label',
    evidence: {
      sources: [
        'backend/src/services/commerce/installment.service.ts',
        'backend/src/routes/installments.routes.ts',
        'packages/local-engine/src/routes/installments.ts',
        'packages/api/src/hooks/installments.ts',
      ],
      tests: ['backend/src/__tests__/installment-service.test.ts'],
    },
    ...STANDALONE,
    limitations: ['AUTO_DUNNING_REMINDERS_SERVER_ONLY'],
  },
  package_credits: {
    key: 'package_credits',
    status: 'partial',
    engine: 'package_credits',
    labelKey: 'capabilities.package_credits.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/universal-core/package-credit-ledger.domain.ts',
        'backend/src/routes/package-credits.routes.ts',
        'packages/local-engine/src/routes/package-credits.ts',
        'packages/ui/src/components/ui/service-delivery/containers/service-delivery-container.tsx',
      ],
      tests: ['packages/validation/src/__tests__/universal-core.test.ts'],
    },
    ...STANDALONE,
    limitations: ['GRANT_ACTIVATION_POLICY_BASIC'],
  },
  delivery_pod: {
    key: 'delivery_pod',
    status: 'partial',
    engine: 'delivery_logistics',
    labelKey: 'capabilities.delivery_pod.label',
    evidence: {
      sources: [
        'backend/src/services/transport/transport.service.ts',
        'backend/src/routes/transport.routes.ts',
        'packages/local-engine/src/routes/courier-deliveries.ts',
      ],
      tests: ['backend/src/__tests__/storefront-orders.test.ts'],
    },
    ...STANDALONE,
    limitations: ['FREIGHT_MANIFEST_SERVER_ONLY'],
  },
  fleet_dispatch: {
    key: 'fleet_dispatch',
    status: 'partial',
    engine: 'delivery_logistics',
    labelKey: 'capabilities.fleet_dispatch.label',
    evidence: {
      sources: [
        'backend/src/services/transport/transport.service.ts',
        'backend/src/routes/transport.routes.ts',
        'packages/local-engine/src/routes/courier-deliveries.ts',
      ],
      tests: ['backend/src/__tests__/storefront-orders.test.ts'],
    },
    ...STANDALONE,
    limitations: ['FREIGHT_MANIFEST_SERVER_ONLY'],
  },
  asset_rental: {
    key: 'asset_rental',
    status: 'partial',
    engine: 'assets_rental',
    labelKey: 'capabilities.asset_rental.label',
    evidence: {
      sources: [
        'backend/src/services/assets/assets.service.ts',
        'backend/src/routes/finance-ops.routes.ts',
        'packages/local-engine/src/routes/assets.ts',
        'packages/api/src/hooks/assets.ts',
        'packages/ui/src/components/ui/assets/containers/assets-container.tsx',
      ],
      tests: ['backend/src/__tests__/http-integration-finance.test.ts'],
    },
    ...STANDALONE,
    limitations: ['DEPRECIATION_POSTING_ONLINE_ONLY'],
  },
  quality_inspection: {
    key: 'quality_inspection',
    status: 'partial',
    engine: 'quality_claims',
    labelKey: 'capabilities.quality_inspection.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/quality.ts',
        'backend/src/services/quality/quality.service.ts',
        'backend/src/routes/quality.routes.ts',
        'packages/api/src/hooks/quality.ts',
      ],
      tests: [
        'backend/src/__tests__/quality-warranty-chain.test.ts',
        'backend/src/__tests__/quality-events-01.pg.test.ts',
      ],
    },
    ...STANDALONE,
    limitations: ['SERVER_ONLY_QUALITY_LOG'],
  },
  warranty_claims: {
    key: 'warranty_claims',
    status: 'partial',
    engine: 'quality_claims',
    labelKey: 'capabilities.warranty_claims.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/universal-core/warranty.domain.ts',
        'backend/src/services/sales/warranty.service.ts',
        'backend/src/services/quality/quality.service.ts',
        'packages/local-engine/src/routes/warranties.ts',
        'packages/ui/src/components/ui/invoices/warranties-section.tsx',
      ],
      tests: [
        'packages/validation/src/__tests__/universal-core.test.ts',
        'backend/src/__tests__/quality-warranty-chain.test.ts',
      ],
    },
    ...STANDALONE,
    limitations: ['CLAIMS_ONLINE_ONLY'],
  },
  cost_allocation: {
    key: 'cost_allocation',
    status: 'partial',
    engine: 'costing_ledger',
    labelKey: 'capabilities.cost_allocation.label',
    evidence: {
      sources: [
        'backend/src/services/dimensions/dimension.domain.ts',
        'backend/src/services/accounting/profit-report.domain.ts',
        'backend/src/services/accounting.service.ts',
      ],
      tests: ['backend/src/__tests__/profit-report.test.ts'],
    },
    ...STANDALONE,
    limitations: ['OVERHEAD_ALLOCATION_NOT_CONFIGURED'],
  },
  approval_workflow: {
    key: 'approval_workflow',
    status: 'partial',
    engine: 'approvals_workflow',
    labelKey: 'capabilities.approval_workflow.label',
    evidence: {
      sources: [
        'backend/src/services/workflow/approval-gate.domain.ts',
        'backend/src/services/workflow.service.ts',
        'backend/src/services/payments/payments.service.ts',
        'backend/src/services/payments/payments.repository.ts',
        'packages/api/src/hooks/use-workflow.ts',
        'packages/ui/src/components/ui/workflow/containers/approvals-container.tsx',
      ],
      tests: [
        'backend/src/__tests__/approval-gate.test.ts',
        'backend/src/__tests__/payment-three-way-gate.test.ts',
      ],
    },
    ...STANDALONE,
    // The payment gate is real now: a supplier payment of a purchase invoice
    // booked from an order is refused until the three-way match is approved
    // (`recordPayment` → `evaluateThreeWayMatchForPo`). What remains is the
    // device: it can queue an approval request offline, but the decision itself
    // is taken on the server.
    limitations: ['APPROVAL_DECISIONS_ONLINE_ONLY'],
  },
  owner_forecast: {
    key: 'owner_forecast',
    status: 'partial',
    engine: 'forecast_insights',
    labelKey: 'capabilities.owner_forecast.label',
    evidence: {
      sources: [
        'backend/src/services/intelligence/forecast.domain.ts',
        'backend/src/services/intelligence/forecast.service.ts',
        'backend/src/routes/intelligence-forecast.routes.ts',
        'backend/src/services/analytics/dashboard-visibility.domain.ts',
        'packages/api/src/hooks/inventory-operations.ts',
        'packages/ui/src/components/ui/dashboard/DashboardRegistry.ts',
        'packages/ui/src/components/ui/dashboard/owner-command-center.tsx',
      ],
      tests: [
        'backend/src/__tests__/forecast-followup.test.ts',
        'backend/src/__tests__/owner-command-center.test.ts',
        'packages/api/src/__tests__/cash-forecast-horizon.test.ts',
        'packages/ui/src/__tests__/owner-command-center-ui.test.ts',
        'packages/ui/src/__tests__/owner-command-center-horizon.test.tsx',
      ],
    },
    ...STANDALONE,
    // The horizon is the owner's now (7 / 30 / 90). What remains is honest: with
    // fewer than MIN_FORECAST_HISTORY_SAMPLES settled invoices the projection is
    // `null` («insufficient_data»), never an invented number.
    limitations: ['REQUIRES_OBSERVED_PAYMENT_HISTORY'],
  },
  livestock_register: {
    key: 'livestock_register',
    status: 'partial',
    engine: 'agriculture_livestock',
    labelKey: 'capabilities.livestock_register.label',
    evidence: {
      sources: [
        'backend/src/routes/agriculture.routes.ts',
        'packages/local-engine/src/routes/agriculture.ts',
        'packages/api/src/hooks/agriculture.ts',
        'packages/ui/src/components/ui/extended-ops/agriculture-panel.tsx',
      ],
      tests: ['packages/local-engine/src/__tests__/extended-local-ops.test.ts'],
    },
    ...STANDALONE,
    limitations: ['HARVEST_SETTLEMENT_ONLINE_ONLY'],
  },
  crop_cycle: {
    key: 'crop_cycle',
    status: 'partial',
    engine: 'agriculture_livestock',
    labelKey: 'capabilities.crop_cycle.label',
    evidence: {
      sources: [
        'backend/src/routes/agriculture.routes.ts',
        'packages/local-engine/src/routes/agriculture.ts',
        'packages/api/src/hooks/agriculture.ts',
        'packages/ui/src/components/ui/extended-ops/agriculture-panel.tsx',
      ],
      tests: ['packages/local-engine/src/__tests__/extended-local-ops.test.ts'],
    },
    ...STANDALONE,
    limitations: ['HARVEST_SETTLEMENT_ONLINE_ONLY'],
  },
  room_nights: {
    key: 'room_nights',
    status: 'available',
    engine: 'vertical_ops',
    labelKey: 'capabilities.room_nights.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/specialized-vertical-ops.ts',
        'backend/src/services/vertical-ops.service.ts',
        'backend/src/routes/vertical-ops.routes.ts',
        'packages/local-engine/src/routes/vertical-ops.ts',
        'packages/api/src/hooks/vertical-ops.ts',
        'packages/ui/src/components/ui/extended-ops/vertical-ops-panel.tsx',
        'docs/specialized-vertical-ops-01-migration.sql',
      ],
      tests: [
        'backend/src/__tests__/vertical-ops-routes.test.ts',
        'packages/local-engine/src/__tests__/vertical-ops.test.ts',
        'packages/ui/src/__tests__/extended-capabilities-ui.test.tsx',
      ],
    },
    ...STANDALONE,
  },
  currency_exchange: {
    key: 'currency_exchange',
    status: 'partial',
    engine: 'exchange',
    labelKey: 'capabilities.currency_exchange.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/currency-exchange.ts',
        'backend/src/services/exchange/exchange.service.ts',
        'backend/src/routes/exchange.routes.ts',
        'packages/api/src/hooks/business-packs.ts',
        'packages/ui/src/components/ui/business-packs/exchange-section.tsx',
      ],
      tests: [
        'backend/src/__tests__/v59-1-exchange-gl-http.test.ts',
        'backend/src/__tests__/exchange-02.pg.test.ts',
      ],
    },
    ...STANDALONE,
    // Every FX endpoint is `online_required` in OFFLINE_ENDPOINT_MATRIX: the
    // trade, the rate board, the positions and the cashbox reconciliation need
    // the server. An offline FX claim would need the cross-device rate/stock
    // conflict test first.
    limitations: ['FX_TRADE_CONFIRMATION_ONLINE_ONLY'],
  },
  gold_trade: {
    key: 'gold_trade',
    status: 'available',
    engine: 'pricing_rates',
    labelKey: 'capabilities.gold_trade.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/universal-core/gold-jewellery.domain.ts',
        'backend/src/services/pricing/metal-rates.service.ts',
        'backend/src/routes/metal-rates.routes.ts',
        'packages/api/src/hooks/universal-core.ts',
        'packages/ui/src/components/ui/promotions/gold-rate-board-panel.tsx',
      ],
      tests: [
        'packages/validation/src/__tests__/gold-workflow.test.ts',
        'packages/validation/src/__tests__/universal-core.test.ts',
        'backend/src/__tests__/gold-report-http.test.ts',
        'packages/ui/src/__tests__/gold-report-tab.test.tsx',
        'packages/local-engine/src/__tests__/universal-core-parity.test.ts',
      ],
    },
    ...STANDALONE,
    requires: [needs('gold_purity')],
    // Second-hand purchase is wired end to end: route -> service ->
    // gold_record_second_hand_purchase RPC (weight + money book, KYC,
    // idempotency), and the by-karat weight/value report is GET /api/gold/report.
  },
  pharmacy_prescription: {
    key: 'pharmacy_prescription',
    status: 'available',
    engine: 'vertical_ops',
    labelKey: 'capabilities.pharmacy_prescription.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/specialized-vertical-ops.ts',
        'backend/src/services/vertical-ops.service.ts',
        'backend/src/routes/vertical-ops.routes.ts',
        'packages/local-engine/src/routes/vertical-ops.ts',
        'packages/api/src/hooks/vertical-ops.ts',
        'packages/ui/src/components/ui/extended-ops/vertical-ops-panel.tsx',
        'docs/specialized-vertical-ops-01-migration.sql',
      ],
      tests: [
        'backend/src/__tests__/vertical-ops-routes.test.ts',
        'packages/local-engine/src/__tests__/vertical-ops.test.ts',
        'packages/ui/src/__tests__/extended-capabilities-ui.test.tsx',
      ],
    },
    ...STANDALONE,
  },
  pharmacy_dispensing: {
    key: 'pharmacy_dispensing',
    status: 'available',
    engine: 'vertical_ops',
    labelKey: 'capabilities.pharmacy_dispensing.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/specialized-vertical-ops.ts',
        'backend/src/services/vertical-ops.service.ts',
        'backend/src/routes/vertical-ops.routes.ts',
        'packages/local-engine/src/routes/vertical-ops.ts',
        'packages/api/src/hooks/vertical-ops.ts',
        'packages/ui/src/components/ui/extended-ops/vertical-ops-panel.tsx',
        'docs/specialized-vertical-ops-01-migration.sql',
      ],
      tests: [
        'backend/src/__tests__/vertical-ops-routes.test.ts',
        'packages/local-engine/src/__tests__/vertical-ops.test.ts',
        'packages/ui/src/__tests__/extended-capabilities-ui.test.tsx',
      ],
    },
    ...STANDALONE,
  },
  insurance_claims: {
    key: 'insurance_claims',
    status: 'available',
    engine: 'vertical_ops',
    labelKey: 'capabilities.insurance_claims.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/specialized-vertical-ops.ts',
        'backend/src/services/vertical-ops.service.ts',
        'backend/src/routes/vertical-ops.routes.ts',
        'packages/local-engine/src/routes/vertical-ops.ts',
        'packages/api/src/hooks/vertical-ops.ts',
        'packages/ui/src/components/ui/extended-ops/vertical-ops-panel.tsx',
        'docs/specialized-vertical-ops-01-migration.sql',
      ],
      tests: [
        'backend/src/__tests__/vertical-ops-routes.test.ts',
        'packages/local-engine/src/__tests__/vertical-ops.test.ts',
        'packages/ui/src/__tests__/extended-capabilities-ui.test.tsx',
      ],
    },
    ...STANDALONE,
  },
  optical_prescription: {
    key: 'optical_prescription',
    status: 'available',
    engine: 'vertical_ops',
    labelKey: 'capabilities.optical_prescription.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/specialized-vertical-ops.ts',
        'backend/src/services/vertical-ops.service.ts',
        'backend/src/routes/vertical-ops.routes.ts',
        'packages/local-engine/src/routes/vertical-ops.ts',
        'packages/api/src/hooks/vertical-ops.ts',
        'packages/ui/src/components/ui/extended-ops/vertical-ops-panel.tsx',
        'docs/specialized-vertical-ops-01-migration.sql',
      ],
      tests: [
        'backend/src/__tests__/vertical-ops-routes.test.ts',
        'packages/local-engine/src/__tests__/vertical-ops.test.ts',
        'packages/ui/src/__tests__/extended-capabilities-ui.test.tsx',
      ],
    },
    ...STANDALONE,
  },
  lens_order: {
    key: 'lens_order',
    status: 'available',
    engine: 'vertical_ops',
    labelKey: 'capabilities.lens_order.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/specialized-vertical-ops.ts',
        'backend/src/services/vertical-ops.service.ts',
        'backend/src/routes/vertical-ops.routes.ts',
        'packages/local-engine/src/routes/vertical-ops.ts',
        'packages/api/src/hooks/vertical-ops.ts',
        'packages/ui/src/components/ui/extended-ops/vertical-ops-panel.tsx',
        'docs/specialized-vertical-ops-01-migration.sql',
      ],
      tests: [
        'backend/src/__tests__/vertical-ops-routes.test.ts',
        'packages/local-engine/src/__tests__/vertical-ops.test.ts',
        'packages/ui/src/__tests__/extended-capabilities-ui.test.tsx',
      ],
    },
    ...STANDALONE,
  },
  laundry_item_tracking: {
    key: 'laundry_item_tracking',
    status: 'available',
    engine: 'vertical_ops',
    labelKey: 'capabilities.laundry_item_tracking.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/specialized-vertical-ops.ts',
        'backend/src/services/vertical-ops.service.ts',
        'backend/src/routes/vertical-ops.routes.ts',
        'packages/local-engine/src/routes/vertical-ops.ts',
        'packages/api/src/hooks/vertical-ops.ts',
        'packages/ui/src/components/ui/extended-ops/vertical-ops-panel.tsx',
        'docs/specialized-vertical-ops-01-migration.sql',
      ],
      tests: [
        'backend/src/__tests__/vertical-ops-routes.test.ts',
        'packages/local-engine/src/__tests__/vertical-ops.test.ts',
        'packages/ui/src/__tests__/extended-capabilities-ui.test.tsx',
      ],
    },
    ...STANDALONE,
  },
  production_batch: {
    // WP-09: a run records what it STARTED and what came out SELLABLE — scrap,
    // rework, good quantity and yield — and the shelf receives the good units
    // only, at (the run's whole cost ÷ those units). `partial`, not
    // `available`: the run is entered on the server; the device has no
    // manufacturing engine (engine `production_bom` is online_required).
    key: 'production_batch',
    status: 'partial',
    engine: 'production_bom',
    labelKey: 'capabilities.production_batch.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/manufacturing-cost.ts',
        'backend/src/services/manufacturing.service.ts',
        'backend/src/routes/manufacturing.routes.ts',
        'docs/production-batch-01-migration.sql',
        'packages/api/src/hooks/manufacturing.ts',
        'packages/ui/src/components/ui/manufacturing/production-editor.tsx',
        'packages/ui/src/components/ui/manufacturing/production-history.tsx',
      ],
      tests: [
        'packages/validation/src/__tests__/manufacturing-cost.test.ts',
        'backend/src/__tests__/production-batch.pg.test.ts',
      ],
    },
    ...STANDALONE,
    limitations: ['PRODUCTION_BATCH_ONLINE_ONLY'],
  },
  payroll_runs: {
    key: 'payroll_runs',
    status: 'partial',
    engine: 'workforce_payroll',
    labelKey: 'capabilities.payroll_runs.label',
    evidence: {
      sources: [
        'backend/src/routes/human-resources.routes.ts',
        'packages/local-engine/src/routes/payroll.ts',
        'packages/api/src/hooks/payroll.ts',
        'packages/ui/src/components/ui/human-resources/containers/employee-detail-container.tsx',
      ],
      tests: [
        'backend/src/__tests__/payroll-idempotency-and-booking.test.ts',
        'backend/src/__tests__/payroll-ledger.test.ts',
        'packages/local-engine/src/__tests__/people.test.ts',
      ],
    },
    ...STANDALONE,
    limitations: ['ATTENDANCE_TERMINAL_ADAPTER_SEPARATE'],
  },
  fuel_tank_reconciliation: {
    key: 'fuel_tank_reconciliation',
    status: 'available',
    engine: 'vertical_ops',
    labelKey: 'capabilities.fuel_tank_reconciliation.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/specialized-vertical-ops.ts',
        'backend/src/services/vertical-ops.service.ts',
        'backend/src/routes/vertical-ops.routes.ts',
        'packages/local-engine/src/routes/vertical-ops.ts',
        'packages/api/src/hooks/vertical-ops.ts',
        'packages/ui/src/components/ui/extended-ops/vertical-ops-panel.tsx',
        'docs/specialized-vertical-ops-01-migration.sql',
      ],
      tests: [
        'backend/src/__tests__/vertical-ops-routes.test.ts',
        'packages/local-engine/src/__tests__/vertical-ops.test.ts',
        'packages/ui/src/__tests__/extended-capabilities-ui.test.tsx',
      ],
    },
    ...STANDALONE,
  },
  print_job: {
    key: 'print_job',
    status: 'available',
    engine: 'vertical_ops',
    labelKey: 'capabilities.print_job.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/specialized-vertical-ops.ts',
        'backend/src/services/vertical-ops.service.ts',
        'backend/src/routes/vertical-ops.routes.ts',
        'packages/local-engine/src/routes/vertical-ops.ts',
        'packages/api/src/hooks/vertical-ops.ts',
        'packages/ui/src/components/ui/extended-ops/vertical-ops-panel.tsx',
        'docs/specialized-vertical-ops-01-migration.sql',
      ],
      tests: [
        'backend/src/__tests__/vertical-ops-routes.test.ts',
        'packages/local-engine/src/__tests__/vertical-ops.test.ts',
        'packages/ui/src/__tests__/extended-capabilities-ui.test.tsx',
      ],
    },
    ...STANDALONE,
  },
  travel_booking: {
    key: 'travel_booking',
    status: 'available',
    engine: 'vertical_ops',
    labelKey: 'capabilities.travel_booking.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/specialized-vertical-ops.ts',
        'backend/src/services/vertical-ops.service.ts',
        'backend/src/routes/vertical-ops.routes.ts',
        'packages/local-engine/src/routes/vertical-ops.ts',
        'packages/api/src/hooks/vertical-ops.ts',
        'packages/ui/src/components/ui/extended-ops/vertical-ops-panel.tsx',
        'docs/specialized-vertical-ops-01-migration.sql',
      ],
      tests: [
        'backend/src/__tests__/vertical-ops-routes.test.ts',
        'packages/local-engine/src/__tests__/vertical-ops.test.ts',
        'packages/ui/src/__tests__/extended-capabilities-ui.test.tsx',
      ],
    },
    ...STANDALONE,
  },
  supplier_settlement: {
    key: 'supplier_settlement',
    status: 'available',
    engine: 'vertical_ops',
    labelKey: 'capabilities.supplier_settlement.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/specialized-vertical-ops.ts',
        'backend/src/services/vertical-ops.service.ts',
        'backend/src/routes/vertical-ops.routes.ts',
        'packages/local-engine/src/routes/vertical-ops.ts',
        'packages/api/src/hooks/vertical-ops.ts',
        'packages/ui/src/components/ui/extended-ops/vertical-ops-panel.tsx',
        'docs/specialized-vertical-ops-01-migration.sql',
      ],
      tests: [
        'backend/src/__tests__/vertical-ops-routes.test.ts',
        'packages/local-engine/src/__tests__/vertical-ops.test.ts',
        'packages/ui/src/__tests__/extended-capabilities-ui.test.tsx',
      ],
    },
    ...STANDALONE,
  },
  clinical_record: {
    key: 'clinical_record',
    status: 'available',
    engine: 'vertical_ops',
    labelKey: 'capabilities.clinical_record.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/specialized-vertical-ops.ts',
        'backend/src/services/vertical-ops.service.ts',
        'backend/src/routes/vertical-ops.routes.ts',
        'packages/local-engine/src/routes/vertical-ops.ts',
        'packages/api/src/hooks/vertical-ops.ts',
        'packages/ui/src/components/ui/extended-ops/vertical-ops-panel.tsx',
        'docs/specialized-vertical-ops-01-migration.sql',
      ],
      tests: [
        'backend/src/__tests__/vertical-ops-routes.test.ts',
        'packages/local-engine/src/__tests__/vertical-ops.test.ts',
        'packages/ui/src/__tests__/extended-capabilities-ui.test.tsx',
      ],
    },
    ...STANDALONE,
  },
  health_data_access: {
    key: 'health_data_access',
    status: 'available',
    engine: 'vertical_ops',
    labelKey: 'capabilities.health_data_access.label',
    evidence: {
      sources: [
        'packages/validation/src/schemas/specialized-vertical-ops.ts',
        'backend/src/services/vertical-ops.service.ts',
        'backend/src/routes/vertical-ops.routes.ts',
        'packages/local-engine/src/routes/vertical-ops.ts',
        'packages/api/src/hooks/vertical-ops.ts',
        'packages/ui/src/components/ui/extended-ops/vertical-ops-panel.tsx',
        'docs/specialized-vertical-ops-01-migration.sql',
      ],
      tests: [
        'backend/src/__tests__/vertical-ops-routes.test.ts',
        'packages/local-engine/src/__tests__/vertical-ops.test.ts',
        'packages/ui/src/__tests__/extended-capabilities-ui.test.tsx',
      ],
    },
    ...STANDALONE,
  },
}

/** Capabilities whose whole chain is usable — the only ones that may be advertised as complete. */
export const AVAILABLE_CAPABILITIES: readonly CapabilityKey[] = CAPABILITY_KEYS.filter(
  (key) => CAPABILITIES[key].status === 'available',
)

/** Capabilities a profile may switch on: complete ones plus honest partial ones. */
export const USABLE_CAPABILITIES: readonly CapabilityKey[] = CAPABILITY_KEYS.filter(
  (key) => CAPABILITIES[key].status !== 'planned',
)

export function isAvailableCapability(key: string): key is CapabilityKey {
  return key in CAPABILITIES && CAPABILITIES[key as CapabilityKey].status === 'available'
}

export function isUsableCapability(key: string): key is CapabilityKey {
  return key in CAPABILITIES && CAPABILITIES[key as CapabilityKey].status !== 'planned'
}

// ─────────────────────────────────────────────────────────────────────────────
// Composition — ONE deterministic resolver for "which capabilities are really on"
// ─────────────────────────────────────────────────────────────────────────────

export type CapabilityRegistry = Readonly<Record<CapabilityKey, CapabilityDefinition>>

export type CapabilityDiagnosticCode =
  /** Asked for a key the registry does not have. */
  | 'UNKNOWN_CAPABILITY'
  /** Asked for a capability that is `planned`. */
  | 'CAPABILITY_PLANNED'
  /** Switched on only because another capability needs it. */
  | 'DEPENDENCY_ADDED'
  /** A required capability is planned or missing, so the dependent stays off. */
  | 'DEPENDENCY_UNUSABLE'
  /** A required capability is older than the dependent was written against. */
  | 'DEPENDENCY_VERSION'
  | 'DEPENDENCY_CYCLE'
  /** Two capabilities that must not coexist; the later in registry order is off. */
  | 'CONFLICT'

export interface CapabilityDiagnostic {
  readonly code: CapabilityDiagnosticCode
  /** The capability the diagnostic is about (a raw string for UNKNOWN_CAPABILITY). */
  readonly capability: string
  /** The other capabilities involved, in a stable order. */
  readonly related: readonly string[]
}

export interface CapabilityResolution {
  /** Every capability that is really on (available + partial), in registry order. */
  readonly capabilities: readonly CapabilityKey[]
  /** The subset of `capabilities` that is only partially implemented. */
  readonly partial: readonly CapabilityKey[]
  /** Requested capabilities that are NOT on, in registry order. */
  readonly rejected: readonly CapabilityKey[]
  readonly diagnostics: readonly CapabilityDiagnostic[]
}

interface Failure {
  readonly code: CapabilityDiagnosticCode
  readonly related: readonly string[]
}

function closureOf(
  root: CapabilityKey,
  registry: CapabilityRegistry,
): { readonly keys: ReadonlySet<CapabilityKey> } | Failure {
  const keys = new Set<CapabilityKey>()

  const visit = (key: CapabilityKey, path: readonly CapabilityKey[]): Failure | null => {
    if (path.includes(key)) {
      return { code: 'DEPENDENCY_CYCLE', related: [...path.slice(path.indexOf(key)), key] }
    }
    const definition = registry[key]
    if (definition.status === 'planned') {
      return {
        code: path.length === 0 ? 'CAPABILITY_PLANNED' : 'DEPENDENCY_UNUSABLE',
        related: [key],
      }
    }
    for (const requirement of definition.requires) {
      const dependency = registry[requirement.key]
      if (dependency.version < requirement.minVersion) {
        return { code: 'DEPENDENCY_VERSION', related: [requirement.key] }
      }
      const failure = visit(requirement.key, [...path, key])
      if (failure) return failure
    }
    keys.add(key)
    return null
  }

  const failure = visit(root, [])
  return failure ?? { keys }
}

function conflictsBetween(a: CapabilityKey, b: CapabilityKey, registry: CapabilityRegistry) {
  return registry[a].conflicts.includes(b) || registry[b].conflicts.includes(a)
}

/**
 * Decide which of the requested capabilities are really on.
 *
 * Pure and deterministic: the answer depends only on the SET requested, never
 * on its order, and every output is in registry order. Nothing is switched on
 * silently — a capability that is on only because another needs it is reported
 * as DEPENDENCY_ADDED, and everything that is refused says why.
 */
export function resolveCapabilities(
  requested: readonly string[],
  registry: CapabilityRegistry = CAPABILITIES,
): CapabilityResolution {
  const diagnostics: CapabilityDiagnostic[] = []

  const unknown = [...new Set(requested.filter((key) => !(key in registry)))].sort()
  for (const key of unknown)
    diagnostics.push({ code: 'UNKNOWN_CAPABILITY', capability: key, related: [] })

  const roots = CAPABILITY_KEYS.filter((key) => requested.includes(key))
  const accepted = new Map<CapabilityKey, ReadonlySet<CapabilityKey>>()
  const rejected = new Set<CapabilityKey>()

  for (const root of roots) {
    const outcome = closureOf(root, registry)
    if ('keys' in outcome) {
      accepted.set(root, outcome.keys)
    } else {
      rejected.add(root)
      diagnostics.push({ code: outcome.code, capability: root, related: outcome.related })
    }
  }

  // Remove conflicting pairs until none is left. The earlier capability in
  // registry order wins; every root that needs the loser goes with it.
  for (;;) {
    const union = new Set<CapabilityKey>([...accepted.values()].flatMap((set) => [...set]))
    const present = CAPABILITY_KEYS.filter((key) => union.has(key))
    let pair: readonly [CapabilityKey, CapabilityKey] | null = null
    for (let i = 0; i < present.length && !pair; i += 1) {
      for (let j = i + 1; j < present.length && !pair; j += 1) {
        if (conflictsBetween(present[i]!, present[j]!, registry)) pair = [present[i]!, present[j]!]
      }
    }
    if (!pair) break
    const [winner, loser] = pair
    for (const [root, keys] of [...accepted]) {
      if (!keys.has(loser)) continue
      accepted.delete(root)
      rejected.add(root)
      diagnostics.push({ code: 'CONFLICT', capability: root, related: [winner, loser] })
    }
  }

  const on = new Set<CapabilityKey>([...accepted.values()].flatMap((set) => [...set]))
  const capabilities = CAPABILITY_KEYS.filter((key) => on.has(key))

  for (const key of capabilities) {
    if (roots.includes(key)) continue
    const neededBy = [...accepted].filter(([, keys]) => keys.has(key)).map(([root]) => root)
    diagnostics.push({ code: 'DEPENDENCY_ADDED', capability: key, related: neededBy })
  }

  return {
    capabilities,
    partial: capabilities.filter((key) => registry[key].status === 'partial'),
    rejected: CAPABILITY_KEYS.filter((key) => rejected.has(key)),
    diagnostics,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Registry integrity — what the guard test holds the registry to
// ─────────────────────────────────────────────────────────────────────────────

export type CapabilityRegistryIssueCode =
  | 'KEY_MISMATCH'
  | 'VERSION_INVALID'
  | 'SELF_REQUIREMENT'
  | 'UNKNOWN_REQUIREMENT'
  | 'REQUIREMENT_VERSION_INVALID'
  | 'REQUIREMENT_VERSION_AHEAD'
  | 'UNKNOWN_CONFLICT'
  | 'SELF_CONFLICT'
  | 'REQUIRED_AND_CONFLICTING'
  | 'DEPENDENCY_CYCLE'
  | 'STATUS_ORDER'
  | 'LIMITATIONS_MISMATCH'
  | 'EVIDENCE_MISMATCH'

export interface CapabilityRegistryIssue {
  readonly code: CapabilityRegistryIssueCode
  readonly capability: CapabilityKey
  readonly detail: string
}

const STATUS_RANK: Readonly<Record<CapabilityStatus, number>> = {
  available: 2,
  partial: 1,
  planned: 0,
}

/**
 * Every structural fault in a registry, in a stable order. An empty list is
 * the only acceptable answer for the real registry (guard test).
 */
export function validateCapabilityRegistry(
  registry: CapabilityRegistry = CAPABILITIES,
): readonly CapabilityRegistryIssue[] {
  const issues: CapabilityRegistryIssue[] = []
  const add = (code: CapabilityRegistryIssueCode, capability: CapabilityKey, detail: string) =>
    issues.push({ code, capability, detail })
  const known = new Set<string>(CAPABILITY_KEYS)

  for (const key of CAPABILITY_KEYS) {
    const definition = registry[key]
    if (definition.key !== key) add('KEY_MISMATCH', key, definition.key)
    if (!Number.isInteger(definition.version) || definition.version < 1) {
      add('VERSION_INVALID', key, String(definition.version))
    }

    for (const requirement of definition.requires) {
      if (requirement.key === key) add('SELF_REQUIREMENT', key, requirement.key)
      else if (!known.has(requirement.key)) add('UNKNOWN_REQUIREMENT', key, requirement.key)
      else {
        const dependency = registry[requirement.key]
        if (!Number.isInteger(requirement.minVersion) || requirement.minVersion < 1) {
          add('REQUIREMENT_VERSION_INVALID', key, `${requirement.key}@${requirement.minVersion}`)
        } else if (dependency.version < requirement.minVersion) {
          add('REQUIREMENT_VERSION_AHEAD', key, `${requirement.key}@${requirement.minVersion}`)
        }
        if (
          definition.status !== 'planned' &&
          STATUS_RANK[dependency.status] < STATUS_RANK[definition.status]
        ) {
          add(
            'STATUS_ORDER',
            key,
            `${key} is ${definition.status} but needs ${dependency.status} ${requirement.key}`,
          )
        }
        if (definition.conflicts.includes(requirement.key) || dependency.conflicts.includes(key)) {
          add('REQUIRED_AND_CONFLICTING', key, requirement.key)
        }
      }
    }

    for (const other of definition.conflicts) {
      if (other === key) add('SELF_CONFLICT', key, other)
      else if (!known.has(other)) add('UNKNOWN_CONFLICT', key, other)
    }

    const hasLimitations = definition.limitations.length > 0
    if (hasLimitations !== (definition.status === 'partial')) {
      add('LIMITATIONS_MISMATCH', key, definition.status)
    }

    const hasEvidence =
      definition.evidence.sources.length > 0 || definition.evidence.tests.length > 0
    if (hasEvidence !== (definition.status !== 'planned')) {
      add('EVIDENCE_MISMATCH', key, definition.status)
    }
  }

  // Cycles: a depth-first walk that remembers the path.
  const settled = new Set<CapabilityKey>()
  const walk = (key: CapabilityKey, path: readonly CapabilityKey[]): void => {
    if (path.includes(key)) {
      add('DEPENDENCY_CYCLE', key, [...path.slice(path.indexOf(key)), key].join(' → '))
      return
    }
    if (settled.has(key)) return
    for (const requirement of registry[key].requires) {
      if (known.has(requirement.key) && requirement.key !== key)
        walk(requirement.key, [...path, key])
    }
    settled.add(key)
  }
  for (const key of CAPABILITY_KEYS) walk(key, [])

  return issues
}

// ─────────────────────────────────────────────────────────────────────────────
// Unified Module Activation & Capability-Entitlement-Permission Gate (W2/W3)
// ─────────────────────────────────────────────────────────────────────────────

export interface ModuleActivationSignals {
  readonly offering?: readonly string[] | undefined
  readonly intake?: readonly string[] | undefined
  readonly inventory?: readonly string[] | undefined
  readonly settlement?: readonly string[] | undefined
  readonly workforce?: readonly string[] | undefined
  readonly topology?: readonly string[] | undefined
  readonly unitTracking?: string | undefined
  readonly pricingBasis?: readonly string[] | undefined
  readonly assetCustody?: string | undefined
  readonly executionSite?: string | undefined
  readonly recurrence?: string | undefined
  readonly approvalDepth?: string | undefined
  readonly regulatedDomain?: string | undefined
}

export interface UnifiedCapabilityPlan {
  readonly capabilities: CapabilityResolution
  readonly activeModules: readonly string[]
}

/**
 * Single pure module & capability derivation from normalized operational signals.
 * Both `resolveDnaCapabilities` and profile adapters delegate here so module lists
 * never diverge across resolvers.
 */
export function resolveCapabilityPlan(
  signals: ModuleActivationSignals,
  extraRequestedCapabilities: readonly string[] = [],
  registry: CapabilityRegistry = CAPABILITIES,
): UnifiedCapabilityPlan {
  const requested = new Set<string>(extraRequestedCapabilities)
  const activeModules = new Set<string>(['accounting', 'invoices', 'customers'])

  const offering = signals.offering ?? []
  const intake = signals.intake ?? []
  const inventory = signals.inventory ?? []
  const settlement = signals.settlement ?? []
  const workforce = signals.workforce ?? []
  const topology = signals.topology ?? []

  if (offering.includes('PHYSICAL_GOODS') || offering.includes('MIXED_OFFERING')) {
    activeModules.add('products')
    requested.add('measurement')
    requested.add('multi_unit')
  }
  if (offering.includes('TIME_SERVICE') || offering.includes('PACKAGE_SESSION')) {
    activeModules.add('services')
  }

  if (intake.includes('COUNTER_POS')) activeModules.add('pos')
  if (intake.includes('APPOINTMENT_BOOKING')) activeModules.add('appointments')
  if (intake.includes('CLASS_ATTENDANCE')) activeModules.add('attendance')
  if (intake.includes('JOB_TICKET')) {
    activeModules.add('job_tickets')
    requested.add('auto_fitments')
    requested.add('serialized_items')
  }

  if (
    inventory.includes('RETAIL_STOCK') ||
    inventory.includes('SPARE_PARTS') ||
    inventory.includes('RAW_MATERIALS') ||
    inventory.includes('FINISHED_GOODS') ||
    inventory.includes('HYBRID_INVENTORY')
  ) {
    activeModules.add('inventory')
    activeModules.add('warehouse')
    requested.add('variants')
  }
  if (inventory.includes('RAW_MATERIALS')) {
    requested.add('recipe_bom')
    requested.add('batch_expiry')
  }
  if (inventory.includes('SERVICE_CONSUMABLES')) {
    activeModules.add('consumables')
  }

  if (signals.unitTracking === 'SERIAL_NUMBERS' || signals.unitTracking === 'BOTH') {
    requested.add('serialized_items')
  }
  if (signals.unitTracking === 'EXPIRY_DATES' || signals.unitTracking === 'BOTH') {
    requested.add('batch_expiry')
  }

  if (settlement.includes('DEPOSIT_PREPAYMENT')) activeModules.add('order_deposits')
  if (settlement.includes('PACKAGE_CREDITS')) activeModules.add('package_credits')

  // Unknown workforce remains unresolved; only explicit staffed models activate team/payroll.
  if (workforce.length > 0 && !workforce.every((w) => w === 'SOLO_OWNER' || w === 'UNRESOLVED')) {
    activeModules.add('team')
    activeModules.add('payroll')
  }

  if (topology.includes('MULTI_BRANCH') || topology.includes('WAREHOUSE_NETWORK')) {
    activeModules.add('branches')
  }

  // V60 Axes 10–15: orthogonal signals mapped deterministically; regulatedDomain NEVER grants capabilities.
  const pricingBasis = signals.pricingBasis ?? []
  if (pricingBasis.includes('WEIGHT')) requested.add('weight_pricing')
  if (pricingBasis.includes('LENGTH')) requested.add('length_pricing')
  if (pricingBasis.includes('AREA')) requested.add('area_pricing')
  if (pricingBasis.includes('VOLUME')) requested.add('volume_pricing')
  if (pricingBasis.includes('TIERED')) requested.add('tiered_pricing')
  if (pricingBasis.includes('RATE_BOARD')) requested.add('currency_exchange')

  if (intake.includes('JOB_TICKET')) {
    requested.add('work_queue_sla')
  }
  if (intake.includes('PROJECT_DELIVERY')) {
    requested.add('project_costing')
    requested.add('timesheet_billing')
  }
  if (settlement.includes('DEPOSIT_PREPAYMENT')) requested.add('deposits_liability')
  if (settlement.includes('INSTALLMENT_RECEIVABLES')) requested.add('installments')
  if (settlement.includes('PACKAGE_CREDITS')) requested.add('package_credits')

  if (signals.assetCustody === 'CUSTOMER_ASSET_IN_CUSTODY') {
    activeModules.add('job_tickets')
    requested.add('serialized_items')
    requested.add('work_queue_sla')
  } else if (signals.assetCustody === 'RENTED_OUT_ASSET') {
    activeModules.add('resources')
    requested.add('asset_rental')
  }

  if (signals.executionSite === 'CUSTOMER_SITE') {
    activeModules.add('delivery')
    requested.add('delivery_pod')
  } else if (signals.executionSite === 'MOBILE_ROUTE') {
    activeModules.add('delivery')
    requested.add('delivery_pod')
    requested.add('fleet_dispatch')
  }

  if (
    signals.recurrence === 'RECURRING_SERVICE' ||
    signals.recurrence === 'SUBSCRIPTION' ||
    signals.recurrence === 'LEASE'
  ) {
    activeModules.add('contracts')
    requested.add('contracts_recurring')
  }

  if (signals.approvalDepth === 'SINGLE' || signals.approvalDepth === 'MULTI_STEP') {
    activeModules.add('approvals')
    requested.add('approval_workflow')
  }

  return {
    capabilities: resolveCapabilities([...requested], registry),
    activeModules: [...activeModules],
  }
}

export interface FeatureAccessEvaluationInput {
  /** Capabilities turned on for the workspace business profile. */
  readonly enabledCapabilities: readonly CapabilityKey[]
  /** Optional business capability required by this action. */
  readonly capabilityKey?: CapabilityKey | undefined
  /** Plan entitlement decision (`resolveEntitlement` result kind). */
  readonly entitlementKind:
    'AVAILABLE' | 'REQUIRES_ONLINE' | 'NOT_ENTITLED' | 'REQUIRES_UPGRADE' | 'EXHAUSTED' | 'EXPIRED'
  /** Permission capabilities held by the acting user (`request.tenancy` / `/me/capabilities`). */
  readonly grantedPermissions: readonly string[]
  /** Required role permission capability (e.g. `'payroll.write'`). */
  readonly requiredPermission?: string | undefined
  readonly registry?: CapabilityRegistry | undefined
}

export interface FeatureAccessEvaluation {
  readonly allowed: boolean
  readonly blockedBy: 'capability' | 'entitlement' | 'permission' | null
  readonly capabilityStatus: CapabilityStatus | null
  readonly limitations: readonly string[]
  readonly partial: boolean
}

/**
 * Evaluates capability (business fit & maturity) vs entitlement (plan) vs
 * permission (actor role) as strictly independent axes (W3).
 *
 * - Neither plan nor role can turn on a `planned` capability.
 * - `partial` capabilities remain honestly marked with `limitations`.
 * - Business profile / entitlement never grant user permissions.
 */
export function evaluateFeatureAccess(
  input: FeatureAccessEvaluationInput,
): FeatureAccessEvaluation {
  const reg = input.registry ?? CAPABILITIES
  const def = input.capabilityKey ? reg[input.capabilityKey] : undefined
  const capStatus = def?.status ?? null
  const limitations = def?.limitations ?? []
  const partial = capStatus === 'partial'

  if (input.capabilityKey) {
    if (
      !def ||
      def.status === 'planned' ||
      !input.enabledCapabilities.includes(input.capabilityKey)
    ) {
      return {
        allowed: false,
        blockedBy: 'capability',
        capabilityStatus: capStatus,
        limitations,
        partial,
      }
    }
  }

  if (input.entitlementKind !== 'AVAILABLE') {
    return {
      allowed: false,
      blockedBy: 'entitlement',
      capabilityStatus: capStatus,
      limitations,
      partial,
    }
  }

  if (input.requiredPermission && !input.grantedPermissions.includes(input.requiredPermission)) {
    return {
      allowed: false,
      blockedBy: 'permission',
      capabilityStatus: capStatus,
      limitations,
      partial,
    }
  }

  return {
    allowed: true,
    blockedBy: null,
    capabilityStatus: capStatus,
    limitations,
    partial,
  }
}

// ============================================
// LAYERED CORE ARCHITECTURE (Spec §16 / Amendments §3.1–3.7)
// Extends the existing Capability Resolver without creating a parallel engine.
// ============================================

export const CORE_IDS = [
  'C1', // Trade & Inventory
  'C2', // POS & Cash
  'C3', // Orders & Fulfillment
  'C4', // Booking & Resources
  'C5', // Service & Work Orders
  'C6', // Production
  'C7', // Projects & Time
  'C8', // Recurring, Contracts & Installments
  'C9', // Workforce
  'C10', // Engagement & Public
  'C11', // Assets, Maintenance & Document Vault
  'C12', // Dispatch & Fleet
] as const

export type CoreId = (typeof CORE_IDS)[number]

export interface CoreDefinition {
  readonly id: CoreId
  readonly labelKey: string
  readonly primarySection:
    | 'overview'
    | 'work'
    | 'sales_orders'
    | 'inventory_supply'
    | 'people_customers'
    | 'money'
    | 'insights'
    | 'control'
  readonly engineKeys: readonly EngineKey[]
  readonly defaultCapabilities: readonly CapabilityKey[]
  readonly defaultOff?: boolean | undefined
}

export const CORE_DEFINITIONS: Readonly<Record<CoreId, CoreDefinition>> = {
  C1: {
    id: 'C1',
    labelKey: 'cores.c1.label',
    primarySection: 'inventory_supply',
    engineKeys: ['inventory_catalog', 'procurement', 'pricing_rates'],
    defaultCapabilities: ['measurement', 'multi_unit', 'procurement_planning'],
  },
  C2: {
    id: 'C2',
    labelKey: 'cores.c2.label',
    primarySection: 'sales_orders',
    engineKeys: ['sales_invoice', 'pricing_rates'],
    defaultCapabilities: ['measurement'],
  },
  C3: {
    id: 'C3',
    labelKey: 'cores.c3.label',
    primarySection: 'sales_orders',
    engineKeys: ['sales_orders', 'deposits_installments'],
    defaultCapabilities: ['sales_orders'],
  },
  C4: {
    id: 'C4',
    labelKey: 'cores.c4.label',
    primarySection: 'work',
    engineKeys: ['appointments_resources'],
    defaultCapabilities: ['resource_capacity'],
  },
  C5: {
    id: 'C5',
    labelKey: 'cores.c5.label',
    primarySection: 'work',
    engineKeys: ['work_orders_repair', 'quality_claims'],
    defaultCapabilities: ['work_queue_sla'],
  },
  C6: {
    id: 'C6',
    labelKey: 'cores.c6.label',
    primarySection: 'work',
    engineKeys: ['production_bom', 'quality_claims'],
    defaultCapabilities: ['recipe_bom', 'production_batch'],
  },
  C7: {
    id: 'C7',
    labelKey: 'cores.c7.label',
    primarySection: 'work',
    engineKeys: ['projects_time'],
    defaultCapabilities: ['project_costing', 'timesheet_billing'],
  },
  C8: {
    id: 'C8',
    labelKey: 'cores.c8.label',
    primarySection: 'sales_orders',
    engineKeys: ['contracts_recurring', 'deposits_installments', 'package_credits'],
    defaultCapabilities: ['contracts_recurring', 'installments'],
  },
  C9: {
    id: 'C9',
    labelKey: 'cores.c9.label',
    primarySection: 'people_customers',
    engineKeys: ['workforce_payroll'],
    defaultCapabilities: ['payroll_runs'],
  },
  C10: {
    id: 'C10',
    labelKey: 'cores.c10.label',
    primarySection: 'control',
    engineKeys: ['approvals_workflow'],
    defaultCapabilities: [],
    defaultOff: true,
  },
  C11: {
    id: 'C11',
    labelKey: 'cores.c11.label',
    primarySection: 'inventory_supply',
    engineKeys: ['assets_rental'],
    defaultCapabilities: ['asset_rental'],
  },
  C12: {
    id: 'C12',
    labelKey: 'cores.c12.label',
    primarySection: 'work',
    engineKeys: ['delivery_logistics'],
    defaultCapabilities: ['delivery_pod', 'fleet_dispatch'],
  },
}

export const FEATURE_FLAG_KEYS = [
  'measured_quantity',
  'variant_matrix',
  'serial_imei_vin',
  'batch_lot_fefo',
  'unique_piece',
  'roll_length_remnants',
  'dual_balance_metal',
  'multi_currency_drawer',
  'recipe_consumption',
  'restricted_data_class',
  'regulated_checks',
  'consent_media_evidence',
  'resource_types',
  'fitment_catalog',
  'recurring_billing',
] as const

export type FeatureFlagKey = (typeof FEATURE_FLAG_KEYS)[number]

export interface FeatureFlagDefinition {
  readonly key: FeatureFlagKey
  readonly owningCore: CoreId
  readonly capabilities: readonly CapabilityKey[]
  readonly sensitive?: boolean | undefined
}

export const FEATURE_FLAG_DEFINITIONS: Readonly<Record<FeatureFlagKey, FeatureFlagDefinition>> = {
  measured_quantity: {
    key: 'measured_quantity',
    owningCore: 'C1',
    capabilities: [
      'measurement',
      'weight_pricing',
      'length_pricing',
      'volume_pricing',
      'area_pricing',
    ],
  },
  variant_matrix: { key: 'variant_matrix', owningCore: 'C1', capabilities: ['variants'] },
  serial_imei_vin: { key: 'serial_imei_vin', owningCore: 'C1', capabilities: ['serialized_items'] },
  batch_lot_fefo: { key: 'batch_lot_fefo', owningCore: 'C1', capabilities: ['batch_expiry'] },
  unique_piece: { key: 'unique_piece', owningCore: 'C1', capabilities: ['serialized_items'] },
  roll_length_remnants: {
    key: 'roll_length_remnants',
    owningCore: 'C1',
    capabilities: ['length_pricing', 'roll_cutting'],
  },
  dual_balance_metal: {
    key: 'dual_balance_metal',
    owningCore: 'C2',
    capabilities: ['gold_purity', 'making_charges', 'gold_trade'],
  },
  multi_currency_drawer: {
    key: 'multi_currency_drawer',
    owningCore: 'C2',
    capabilities: ['currency_exchange'],
  },
  recipe_consumption: { key: 'recipe_consumption', owningCore: 'C6', capabilities: ['recipe_bom'] },
  restricted_data_class: {
    key: 'restricted_data_class',
    owningCore: 'C5',
    capabilities: ['clinical_record', 'health_data_access'],
    sensitive: true,
  },
  regulated_checks: {
    key: 'regulated_checks',
    owningCore: 'C1',
    capabilities: ['pharmacy_prescription', 'pharmacy_dispensing'],
    sensitive: true,
  },
  consent_media_evidence: {
    key: 'consent_media_evidence',
    owningCore: 'C5',
    capabilities: ['quality_inspection'],
  },
  resource_types: {
    key: 'resource_types',
    owningCore: 'C4',
    capabilities: ['resource_capacity', 'table_service', 'room_nights'],
  },
  fitment_catalog: { key: 'fitment_catalog', owningCore: 'C5', capabilities: ['auto_fitments'] },
  recurring_billing: {
    key: 'recurring_billing',
    owningCore: 'C8',
    capabilities: ['contracts_recurring', 'installments'],
  },
}

export interface CountryPack {
  readonly code: string
  readonly isGenericFallback: boolean
  readonly taxEnabled: boolean
  readonly defaultTaxRateBps: number
  readonly fiscalCalendar: 'JALALI' | 'GREGORIAN'
  readonly defaultLocale: 'fa-IR' | 'fa-AF' | 'en'
  readonly currencyPrecision: number
  readonly restrictedCapabilities: readonly CapabilityKey[]
  readonly noticeKey: string | null
}

export const COUNTRY_PACKS: Readonly<Record<string, CountryPack>> = {
  IR: {
    code: 'IR',
    isGenericFallback: false,
    taxEnabled: true,
    defaultTaxRateBps: 1000,
    fiscalCalendar: 'JALALI',
    defaultLocale: 'fa-IR',
    currencyPrecision: 0,
    restrictedCapabilities: [],
    noticeKey: null,
  },
  AF: {
    code: 'AF',
    isGenericFallback: false,
    taxEnabled: true,
    defaultTaxRateBps: 200,
    fiscalCalendar: 'JALALI',
    defaultLocale: 'fa-AF',
    currencyPrecision: 2,
    restrictedCapabilities: [],
    noticeKey: null,
  },
  AE: {
    code: 'AE',
    isGenericFallback: false,
    taxEnabled: true,
    defaultTaxRateBps: 500,
    fiscalCalendar: 'GREGORIAN',
    defaultLocale: 'en',
    currencyPrecision: 2,
    restrictedCapabilities: [],
    noticeKey: null,
  },
  TR: {
    code: 'TR',
    isGenericFallback: false,
    taxEnabled: true,
    defaultTaxRateBps: 2000,
    fiscalCalendar: 'GREGORIAN',
    defaultLocale: 'en',
    currencyPrecision: 2,
    restrictedCapabilities: [],
    noticeKey: null,
  },
  GENERIC: {
    code: 'GENERIC',
    isGenericFallback: true,
    taxEnabled: false,
    defaultTaxRateBps: 0,
    fiscalCalendar: 'GREGORIAN',
    defaultLocale: 'en',
    currencyPrecision: 2,
    restrictedCapabilities: [],
    noticeKey: 'countryPack.genericNotice',
  },
}

export function resolveCountryPack(countryCode?: string | null): CountryPack {
  const normalized = (countryCode ?? '').trim().toUpperCase()
  return COUNTRY_PACKS[normalized] ?? COUNTRY_PACKS.GENERIC!
}

export interface LayeredCapabilityInput {
  readonly dnaSignals?: ModuleActivationSignals | undefined
  readonly packDefaults?: readonly CapabilityKey[] | undefined
  readonly packExclusions?: readonly CapabilityKey[] | undefined
  readonly ownerOverrides?:
    | {
        readonly enable?: readonly CapabilityKey[] | undefined
        readonly disable?: readonly CapabilityKey[] | undefined
        readonly cores?: readonly CoreId[] | undefined
      }
    | undefined
  readonly countryCode?: string | null | undefined
  readonly registry?: CapabilityRegistry | undefined
}

export interface LayeredCapabilityResult {
  readonly resolution: CapabilityResolution
  readonly enabledCapabilities: readonly CapabilityKey[]
  readonly activeCores: readonly CoreId[]
  readonly activeFlags: readonly FeatureFlagKey[]
  readonly countryPack: CountryPack
}

/**
 * Spec §16.3.1: Capabilities = closure(DNAAnswers ⊕ PackDefaults ⊕ OwnerOverrides, dependencies)
 * filtered by CountryPack restrictions (country rules never grant permissions).
 */
export function resolveLayeredCapabilities(input: LayeredCapabilityInput): LayeredCapabilityResult {
  const registry = input.registry ?? CAPABILITIES
  const countryPack = resolveCountryPack(input.countryCode)

  const plan = input.dnaSignals
    ? resolveCapabilityPlan(input.dnaSignals, input.packDefaults ?? [], registry)
    : {
        capabilities: resolveCapabilities(input.packDefaults ?? [], registry),
        activeModules: [],
      }

  const combined = new Set<string>(plan.capabilities.capabilities)
  for (const cap of input.packDefaults ?? []) combined.add(cap)
  for (const cap of input.ownerOverrides?.enable ?? []) combined.add(cap)
  for (const coreId of input.ownerOverrides?.cores ?? []) {
    for (const cap of CORE_DEFINITIONS[coreId].defaultCapabilities) combined.add(cap)
  }
  for (const cap of input.packExclusions ?? []) combined.delete(cap)
  for (const cap of input.ownerOverrides?.disable ?? []) combined.delete(cap)
  for (const cap of countryPack.restrictedCapabilities) combined.delete(cap)

  const resolution = resolveCapabilities([...combined], registry)
  const enabledSet = new Set<CapabilityKey>(resolution.capabilities)

  const activeCores = CORE_IDS.filter((coreId) => {
    const def = CORE_DEFINITIONS[coreId]
    if (input.ownerOverrides?.cores?.includes(coreId)) return true
    if (def.defaultOff) return false
    return def.defaultCapabilities.some((c) => enabledSet.has(c))
  })

  const activeFlags = FEATURE_FLAG_KEYS.filter((flagKey) =>
    FEATURE_FLAG_DEFINITIONS[flagKey].capabilities.some((c) => enabledSet.has(c)),
  )

  return {
    resolution,
    enabledCapabilities: resolution.capabilities,
    activeCores,
    activeFlags,
    countryPack,
  }
}

export interface VisibilityInput {
  readonly capabilityResolved: boolean
  readonly roleAllows: boolean
  readonly entitlementAllows: boolean
  readonly ownerConfigAllows: boolean
  readonly recordStateAllows?: boolean | undefined
  readonly platformSupports?: boolean | undefined
  readonly countryPackAllows?: boolean | undefined
}

/**
 * Spec §16.3.1:
 * Visible = CapabilityResolved AND RoleAllows AND EntitlementAllows
 *   AND OwnerConfigAllows AND RecordStateAllows AND PlatformSupports AND CountryPackAllows
 */
export function evaluateVisibility(input: VisibilityInput): boolean {
  return (
    input.capabilityResolved &&
    input.roleAllows &&
    input.entitlementAllows &&
    input.ownerConfigAllows &&
    (input.recordStateAllows ?? true) &&
    (input.platformSupports ?? true) &&
    (input.countryPackAllows ?? true)
  )
}

export interface CapabilityChangePlan {
  readonly target: CapabilityKey
  readonly action: 'ENABLE' | 'ARCHIVE' | 'NO_OP'
  readonly preserveExistingData: boolean
  readonly missingPrerequisites: readonly CapabilityKey[]
  readonly dependentsToArchive: readonly CapabilityKey[]
}

/**
 * Spec §16.3.4: Owner can change DNA/capabilities later; enabling never loses
 * data; disabling a core/capability that holds data ARCHIVES it (hidden, data
 * preserved, restorable), never deletes; dependency checks run before any change.
 */
export function planCapabilityChange(input: {
  readonly target: CapabilityKey
  readonly enable: boolean
  readonly currentEnabled: readonly CapabilityKey[]
  readonly hasExistingData: boolean
  readonly registry?: CapabilityRegistry | undefined
}): CapabilityChangePlan {
  const reg = input.registry ?? CAPABILITIES
  const currentlyOn = input.currentEnabled.includes(input.target)

  if (input.enable) {
    if (currentlyOn) {
      return {
        target: input.target,
        action: 'NO_OP',
        preserveExistingData: true,
        missingPrerequisites: [],
        dependentsToArchive: [],
      }
    }
    const def = reg[input.target]
    const missingPrerequisites = (def?.requires ?? [])
      .map((r) => r.key)
      .filter((reqCap) => !input.currentEnabled.includes(reqCap))
    return {
      target: input.target,
      action: 'ENABLE',
      preserveExistingData: true,
      missingPrerequisites,
      dependentsToArchive: [],
    }
  }

  if (!currentlyOn) {
    return {
      target: input.target,
      action: 'NO_OP',
      preserveExistingData: true,
      missingPrerequisites: [],
      dependentsToArchive: [],
    }
  }

  const dependentsToArchive = input.currentEnabled.filter((cap) =>
    (reg[cap]?.requires ?? []).some((r) => r.key === input.target),
  )

  return {
    target: input.target,
    action: 'ARCHIVE',
    preserveExistingData: input.hasExistingData || true,
    missingPrerequisites: [],
    dependentsToArchive,
  }
}
