// ============================================
// packages/validation/src/schemas/industry-profiles.ts
//
// ONE DERIVED PROFILE, NO SECOND SOURCE OF TRUTH.
//
// The workspace already stores the trades chosen during onboarding. A profile
// is a pure function of that list: nothing is persisted beside it, so Online
// and Offline cannot disagree about what an industry means.
//
// THE RULES THIS FILE OWNS
//   · canonicalisation of the stored value (array or comma-separated string)
//   · which industry is PRIMARY (deterministic, never insertion order)
//   · the union of AVAILABLE capabilities across every selected trade
//   · invoice-column / product-unit defaults
//   · a stable dashboard order (existing card ids only)
//
// ⚠️ An industry configures EMPHASIS. It never grants a capability, never
// changes authorisation, never hides a module and never touches money.
// ============================================

import type { CapabilityDiagnostic, CapabilityKey } from './business-capabilities'
import {
  USABLE_CAPABILITIES,
  isUsableCapability,
  resolveCapabilities,
} from './business-capabilities'
import {
  GENERIC_TERMINOLOGY,
  operatingAnswersSchema,
  type LocationScope,
  type OperatingAnswers,
  type TerminologyProfile,
  type YesNo,
} from './operational-dna'

/**
 * Canonical industry keys.
 *
 * ⚠️ KEPT IN STEP WITH THE ONBOARDING CATALOGUE.
 * `packages/ui/src/__tests__/industry-profile-registry.test.ts` compares this
 * list with `BUSINESS_TYPES` / `BUSINESS_MODELS` in `@hisabche/ui-contract`.
 * The label catalogue stays there because ui-contract cannot import this
 * package (no dependency edge), so the parity guard — not a duplicated runtime
 * lookup — is what keeps the two honest.
 */
export const INDUSTRY_KEYS = [
  // sales models (onboarding cards, not trades)
  'retail',
  'wholesale',
  // trades
  'grocery',
  'bakery',
  'butcher',
  'restaurant',
  'cafe',
  'fruitVegetable',
  'dairy',
  'nuts',
  'spices',
  'jewellery',
  'watches',
  'currencyExchange',
  'clothing',
  'fabric',
  'fabricRoll',
  'shoes',
  'carpet',
  'tailoring',
  'mobilePhones',
  'computers',
  'computerComponents',
  'electronics',
  'itServices',
  'hardware',
  'buildingMaterials',
  'paint',
  'timber',
  'glass',
  'construction',
  'manufacturing',
  'autoParts',
  'carDealer',
  'mechanic',
  'fuel',
  'furniture',
  'kitchenware',
  'homeAppliances',
  'stationery',
  'toys',
  'giftShop',
  'pharmacy',
  'cosmetics',
  'clinic',
  'barber',
  // V54 (8 Nov 2026): nail technicians and beauty salons — booked services
  // with consumables. Generic profile: nothing promised beyond what exists.
  'beautySalon',
  'optician',
  'agriculture',
  'livestock',
  'seedsFertilizer',
  'flowers',
  'transport',
  'freightTransport',
  'passengerTransport',
  'courier',
  'travelAgency',
  'realEstate',
  'printing',
  'photography',
  'education',
  'laundry',
  'repairs',
  'wedding',
  'security',
  'consulting',
  // Owner, 5 Dec 2026: translators and interpreters — sessions, projects and
  // delivery deadlines on the shared calendar. The 68th key.
  'translation',
  // escape hatch
  'other',
] as const

export type IndustryKey = (typeof INDUSTRY_KEYS)[number]

/**
 * The primary operator of every trade (17 Nov 2026 review §4). An operator is
 * the product surface a trade is sold through — sales, booking, repair, … —
 * NOT a separate engine. The shared cores (stock, ledger, sync, approvals) are
 * used by several operators at once and are therefore not modelled here.
 *
 * Record<IndustryKey, OperatorKey> makes the compiler refuse a new industry
 * that has no operator, so the tree can never silently lose a trade.
 */
export const OPERATOR_KEYS = [
  'everyday_sales',
  'wholesale_measurement',
  'sku_serial',
  'value_trade',
  'food_recipe',
  'health',
  'booking_services',
  'repair_ticket',
  'production_project_land',
  'transport_travel',
  'generic',
] as const

export type OperatorKey = (typeof OPERATOR_KEYS)[number]

export const INDUSTRY_OPERATOR: Record<IndustryKey, OperatorKey> = {
  retail: 'everyday_sales',
  wholesale: 'wholesale_measurement',
  grocery: 'everyday_sales',
  bakery: 'food_recipe',
  butcher: 'food_recipe',
  restaurant: 'food_recipe',
  cafe: 'food_recipe',
  fruitVegetable: 'everyday_sales',
  dairy: 'food_recipe',
  nuts: 'everyday_sales',
  spices: 'everyday_sales',
  jewellery: 'value_trade',
  watches: 'sku_serial',
  currencyExchange: 'value_trade',
  clothing: 'sku_serial',
  fabric: 'wholesale_measurement',
  fabricRoll: 'wholesale_measurement',
  shoes: 'sku_serial',
  carpet: 'wholesale_measurement',
  tailoring: 'wholesale_measurement',
  mobilePhones: 'sku_serial',
  computers: 'sku_serial',
  computerComponents: 'sku_serial',
  electronics: 'sku_serial',
  itServices: 'repair_ticket',
  hardware: 'wholesale_measurement',
  buildingMaterials: 'wholesale_measurement',
  paint: 'wholesale_measurement',
  timber: 'wholesale_measurement',
  glass: 'wholesale_measurement',
  construction: 'production_project_land',
  manufacturing: 'production_project_land',
  autoParts: 'sku_serial',
  carDealer: 'sku_serial',
  mechanic: 'repair_ticket',
  fuel: 'wholesale_measurement',
  furniture: 'sku_serial',
  kitchenware: 'everyday_sales',
  homeAppliances: 'sku_serial',
  stationery: 'everyday_sales',
  toys: 'sku_serial',
  giftShop: 'everyday_sales',
  pharmacy: 'health',
  cosmetics: 'everyday_sales',
  clinic: 'health',
  barber: 'booking_services',
  beautySalon: 'booking_services',
  optician: 'health',
  agriculture: 'production_project_land',
  livestock: 'production_project_land',
  seedsFertilizer: 'wholesale_measurement',
  flowers: 'everyday_sales',
  transport: 'transport_travel',
  freightTransport: 'transport_travel',
  passengerTransport: 'transport_travel',
  courier: 'transport_travel',
  travelAgency: 'transport_travel',
  realEstate: 'production_project_land',
  printing: 'production_project_land',
  photography: 'booking_services',
  education: 'booking_services',
  laundry: 'booking_services',
  repairs: 'repair_ticket',
  wedding: 'booking_services',
  security: 'production_project_land',
  consulting: 'production_project_land',
  translation: 'booking_services',
  other: 'generic',
}

/**
 * A trade whose working day is a timetable, not a till (owner, 5 Dec 2026):
 * classes, sessions, bookings. Its dashboard card opens on the calendar and its
 * money figure is income, not sales. Derived from the operator — one rule, so a
 * trade moved to `booking_services` follows without a second list.
 */
export function isScheduleFirstIndustry(key: IndustryKey | null | undefined): boolean {
  return key !== null && key !== undefined && INDUSTRY_OPERATOR[key] === 'booking_services'
}

/** The two onboarding cards that describe HOW a business sells. */
export const SALES_MODEL_KEYS: readonly IndustryKey[] = ['retail', 'wholesale']

/**
 * ONE selection limit for every layer (forensic audit F-017, 22 Nov 2026).
 * The wizard, the account profile write and the workspace profile write used to
 * enforce three different caps (none / 20 / 12), so a 13-trade selection passed
 * the account write and failed the workspace write mid-completion.
 */
export const MAX_INDUSTRY_SELECTION = 12

/**
 * Values written by the previous onboarding wizard. Kept so an existing
 * workspace is recognised as legacy rather than treated as unknown — but they
 * never authorise a specialised profile.
 */
export const LEGACY_INDUSTRY_KEYS = ['service'] as const

export type LegacyIndustryKey = (typeof LEGACY_INDUSTRY_KEYS)[number]

/** Dashboard parts that already exist and already have a data provider. */
export const DASHBOARD_PART_IDS = [
  'workQueue',
  'kpis',
  'chart',
  'insights',
  'activities',
  'manufacturing',
  'lowStockVariants',
  'todaySessions',
  'packageCreditsLow',
  'openRepairTickets',
] as const

export type DashboardPartId = (typeof DASHBOARD_PART_IDS)[number]

export interface InvoiceDefaults {
  /** Extra built-in columns that start visible. Order is the core order. */
  readonly extraVisibleColumns: readonly string[]
  /** A money column's multiplier source, only when the column exists. */
  readonly priceMultiplierSource?: string
}

export interface ProductDefaults {
  /** The unit a NEW product is created with. Never rewrites a saved product. */
  readonly unit: string
  /** Fields the product form may put first. Never removes anything. */
  readonly emphasizedFields: readonly string[]
}

export interface Vocabulary {
  /** i18n key for the noun a profile prefers, when one exists. */
  readonly productKey?: string
  readonly customerKey?: string
}

export interface ProfileDefinition {
  readonly key: IndustryKey
  /** `specialized` only when at least one real capability is on. */
  readonly kind: 'specialized' | 'generic'
  /** What the trade asks for that the product can really do (available or partial). */
  readonly capabilities: readonly CapabilityKey[]
  /**
   * Every capability the trade needs, implemented or not — the requirement list,
   * independent of implementation. Always a superset of `capabilities`; a
   * planned requirement never turns anything on, it only appears as unsupported.
   */
  readonly requestedCapabilities: readonly CapabilityKey[]
  readonly invoiceDefaults: InvoiceDefaults
  readonly productDefaults: ProductDefaults
  readonly dashboard: readonly DashboardPartId[]
  readonly vocabulary: Vocabulary
}

/** The order every untreated trade gets. Explicit, never incidental. */
const GENERIC_DASHBOARD: readonly DashboardPartId[] = [
  'kpis',
  'workQueue',
  'chart',
  'insights',
  'activities',
  'manufacturing',
]

/**
 * The parts EVERY business has. A trade's own part (today's sessions, open
 * repair tickets, …) is extra: a profile that does not name it does not get it,
 * and `dashboardUnion` never appends it for a trade that did not ask.
 */
export const GENERIC_DASHBOARD_PART_IDS: readonly DashboardPartId[] = GENERIC_DASHBOARD

const GENERIC_INVOICE: InvoiceDefaults = { extraVisibleColumns: [] }

const GENERIC_PRODUCT: ProductDefaults = { unit: 'piece', emphasizedFields: [] }

const GENERIC: Omit<ProfileDefinition, 'key'> = {
  kind: 'generic',
  capabilities: [],
  requestedCapabilities: [],
  invoiceDefaults: GENERIC_INVOICE,
  productDefaults: GENERIC_PRODUCT,
  dashboard: GENERIC_DASHBOARD,
  vocabulary: {},
}

interface ProfileOverride {
  /** What the trade needs, even where the product has nothing usable yet. */
  readonly requested?: readonly CapabilityKey[]
  readonly capabilities?: readonly CapabilityKey[]
  readonly extraVisibleColumns?: readonly string[]
  readonly priceMultiplierSource?: string
  readonly unit?: string
  readonly emphasizedFields?: readonly string[]
  readonly dashboard?: readonly DashboardPartId[]
  readonly vocabulary?: Vocabulary
}

/**
 * The trades whose experience differs today. Every other key inherits the
 * generic profile — selectable, honest and never promised a package it lacks.
 */
const OVERRIDES: Partial<Record<IndustryKey, ProfileOverride>> = {
  jewellery: {
    // V8 (30 Nov 2026): the gold chain is proven end to end — `metal-rates.routes.ts`
    // gates on these three, `gold-01.pg.test.ts` proves the ledger/stock effects, the
    // rate board is the UI and the local engine prices offline. Enabled, not requested.
    capabilities: [
      'measurement',
      'weight_pricing',
      'multi_unit',
      'gold_purity',
      'making_charges',
      'gold_trade',
    ],
    extraVisibleColumns: ['weightGrams'],
    unit: 'gram',
    emphasizedFields: ['unit', 'sellPrice', 'quantity'],
    dashboard: ['kpis', 'workQueue', 'chart', 'activities', 'insights', 'manufacturing'],
    vocabulary: { productKey: 'industry.vocabulary.piece' },
  },
  watches: {
    // A watch IS a serial number, and a watch repair IS a warranty claim.
    capabilities: ['measurement', 'multi_unit', 'serialized_items', 'warranty_claims'],
    unit: 'piece',
    emphasizedFields: ['unit', 'sellPrice'],
  },
  fabric: {
    capabilities: ['measurement', 'multi_unit', 'length_pricing', 'roll_cutting'],
    unit: 'meter',
    emphasizedFields: ['unit', 'sellPrice', 'quantity'],
  },
  hardware: {
    capabilities: ['measurement', 'multi_unit'],
    requested: ['tiered_pricing'],
    unit: 'kg',
    emphasizedFields: ['unit', 'quantity'],
  },
  buildingMaterials: {
    capabilities: ['measurement', 'multi_unit'],
    requested: ['tiered_pricing', 'area_pricing'],
    unit: 'kg',
    emphasizedFields: ['unit', 'quantity'],
  },
  timber: {
    capabilities: ['measurement', 'multi_unit', 'length_pricing', 'roll_cutting'],
    unit: 'meter',
    emphasizedFields: ['unit', 'quantity'],
  },
  fuel: {
    capabilities: ['measurement', 'multi_unit', 'fuel_tank_reconciliation'],
    requested: ['fuel_tank_reconciliation', 'volume_pricing'],
    unit: 'liter',
    emphasizedFields: ['unit', 'quantity'],
  },
  spices: {
    // Sold by weight AND tracked by batch; the batch family now has its own
    // server gate, so lot tracking is switched on.
    capabilities: ['measurement', 'multi_unit', 'batch_expiry'],
    unit: 'gram',
    emphasizedFields: ['unit', 'quantity'],
  },
  grocery: {
    // V8 Wave 1: the batch family now carries its own server gate
    // (`operations.routes.ts`), so the trade that sells perishables can have it on.
    capabilities: ['multi_unit', 'batch_expiry'],
    unit: 'piece',
    emphasizedFields: ['unit', 'quantity'],
  },
  pharmacy: {
    capabilities: [
      'batch_expiry',
      'multi_unit',
      'pharmacy_prescription',
      'pharmacy_dispensing',
      'insurance_claims',
    ],
    requested: ['pharmacy_prescription', 'pharmacy_dispensing', 'insurance_claims'],
    unit: 'piece',
    emphasizedFields: ['unit', 'sellPrice', 'quantity'],
  },
  clothing: {
    capabilities: ['variants'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
    dashboard: [
      'lowStockVariants',
      'kpis',
      'workQueue',
      'chart',
      'insights',
      'activities',
      'manufacturing',
    ],
  },
  shoes: {
    capabilities: ['variants'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
    // Reads the clothing spec; the size/colour reorder part is the same one.
    dashboard: [
      'lowStockVariants',
      'kpis',
      'workQueue',
      'chart',
      'insights',
      'activities',
      'manufacturing',
    ],
  },
  electronics: {
    capabilities: ['serialized_items', 'variants', 'warranty_claims'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  computers: {
    capabilities: ['serialized_items', 'variants', 'warranty_claims'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  mobilePhones: {
    // The dashboard has always shown `openRepairTickets`, and the comment on
    // it says the board is the repairs spec — but the capability the board and
    // the API gate on was missing, so the workflow was hidden from the very
    // trade it was written for. A phone repair IS a work queue, and
    // `repair.routes.ts` gates the board on it — so it is enabled, not requested.
    capabilities: ['serialized_items', 'variants', 'warranty_claims', 'work_queue_sla'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
    // Reads the repairs spec; the open-ticket board is the same one.
    dashboard: [
      'openRepairTickets',
      'workQueue',
      'kpis',
      'chart',
      'insights',
      'activities',
      'manufacturing',
    ],
  },
  computerComponents: {
    capabilities: ['serialized_items', 'variants', 'warranty_claims'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  autoParts: {
    capabilities: ['auto_fitments', 'warranty_claims'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  carDealer: {
    capabilities: ['serialized_items', 'auto_fitments', 'warranty_claims'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  beautySalon: {
    capabilities: ['resource_capacity'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
    dashboard: [
      'todaySessions',
      'kpis',
      'workQueue',
      'chart',
      'insights',
      'activities',
      'manufacturing',
    ],
    vocabulary: {
      productKey: 'industry.vocabulary.service',
      customerKey: 'industry.vocabulary.client',
    },
  },
  barber: {
    capabilities: ['resource_capacity'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
    dashboard: [
      'todaySessions',
      'kpis',
      'workQueue',
      'chart',
      'insights',
      'activities',
      'manufacturing',
    ],
    vocabulary: {
      productKey: 'industry.vocabulary.service',
      customerKey: 'industry.vocabulary.client',
    },
  },
  education: {
    // Classes are bookings: resource_capacity opens /api/appointments (5 Dec 2026).
    capabilities: ['package_credits', 'resource_capacity'],
    requested: ['installments'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
    dashboard: [
      'packageCreditsLow',
      'todaySessions',
      'kpis',
      'workQueue',
      'chart',
      'insights',
      'activities',
      'manufacturing',
    ],
    vocabulary: {
      customerKey: 'industry.vocabulary.student',
      productKey: 'industry.vocabulary.course',
    },
  },
  repairs: {
    capabilities: ['work_queue_sla', 'warranty_claims'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
    dashboard: [
      'openRepairTickets',
      'workQueue',
      'kpis',
      'chart',
      'insights',
      'activities',
      'manufacturing',
    ],
    vocabulary: { productKey: 'industry.vocabulary.repairItem' },
  },
  // Auto repair and IT service both read the repairs spec: same open-ticket
  // board, no specialised capability claimed that the engine does not have.
  mechanic: {
    // `repair.routes.ts` already gated the board on `work_queue_sla`, so the
    // capability was live while the registry called it «requested». Enabled.
    capabilities: ['work_queue_sla', 'warranty_claims'],
    dashboard: [
      'openRepairTickets',
      'workQueue',
      'kpis',
      'chart',
      'insights',
      'activities',
      'manufacturing',
    ],
  },
  itServices: {
    capabilities: ['work_queue_sla', 'contracts_recurring'],
    dashboard: [
      'openRepairTickets',
      'workQueue',
      'kpis',
      'chart',
      'insights',
      'activities',
      'manufacturing',
    ],
  },
  restaurant: {
    capabilities: [],
    requested: ['table_service', 'recipe_bom', 'production_batch'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
    dashboard: ['workQueue', 'kpis', 'chart', 'activities', 'insights', 'manufacturing'],
    vocabulary: { productKey: 'industry.vocabulary.dish' },
  },
  cafe: {
    capabilities: [],
    requested: ['table_service', 'recipe_bom', 'production_batch'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
    dashboard: ['workQueue', 'kpis', 'chart', 'activities', 'insights', 'manufacturing'],
    vocabulary: { productKey: 'industry.vocabulary.drink' },
  },
  fabricRoll: {
    capabilities: ['measurement', 'multi_unit', 'length_pricing', 'roll_cutting'],
    unit: 'meter',
    emphasizedFields: ['unit', 'sellPrice', 'quantity'],
  },
  tailoring: {
    capabilities: ['measurement'],
    requested: ['length_pricing'],
    unit: 'meter',
    emphasizedFields: ['unit', 'quantity'],
  },
  manufacturing: {
    // `manufacturing.routes.ts` gates every route on these four and
    // `production-batch.pg.test.ts` proves the batch/costing effects.
    capabilities: [
      'multi_unit',
      'recipe_bom',
      'production_batch',
      'quality_inspection',
      'cost_allocation',
    ],
    unit: 'piece',
    emphasizedFields: ['unit', 'quantity'],
    dashboard: ['manufacturing', 'workQueue', 'kpis', 'chart', 'insights', 'activities'],
  },
  butcher: {
    capabilities: ['measurement', 'multi_unit', 'batch_expiry'],
    unit: 'kg',
    emphasizedFields: ['unit', 'sellPrice', 'quantity'],
  },
  fruitVegetable: {
    capabilities: ['measurement', 'multi_unit', 'batch_expiry'],
    unit: 'kg',
    emphasizedFields: ['unit', 'sellPrice', 'quantity'],
  },
  dairy: {
    capabilities: ['batch_expiry', 'multi_unit'],
    unit: 'piece',
    emphasizedFields: ['unit', 'sellPrice', 'quantity'],
  },
  nuts: {
    capabilities: ['measurement', 'multi_unit'],
    unit: 'kg',
    emphasizedFields: ['unit', 'sellPrice', 'quantity'],
  },
  carpet: {
    capabilities: ['measurement', 'multi_unit', 'variants', 'roll_cutting'],
    // `area_pricing` stays requested: no UI or invoice path consumes it yet.
    requested: ['area_pricing'],
    unit: 'meter',
    emphasizedFields: ['unit', 'sellPrice', 'quantity'],
  },
  paint: {
    capabilities: ['measurement', 'multi_unit', 'variants'],
    requested: ['volume_pricing'],
    unit: 'liter',
    emphasizedFields: ['unit', 'sellPrice', 'quantity'],
  },
  glass: {
    capabilities: ['measurement', 'multi_unit'],
    requested: ['area_pricing'],
    unit: 'piece',
    emphasizedFields: ['unit', 'sellPrice', 'quantity'],
  },
  construction: {
    // A contractor is not a shop that sells by the piece: the project cost and
    // the hours are the trade. V8 Wave 1 gated `/timesheets*` on these two, so
    // they are enabled; the deposit stays shared core (named as a need).
    capabilities: ['measurement', 'multi_unit', 'project_costing', 'timesheet_billing'],
    requested: ['deposits_liability'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  furniture: {
    capabilities: ['variants', 'multi_unit'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  kitchenware: {
    capabilities: [],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  homeAppliances: {
    capabilities: ['serialized_items', 'variants', 'warranty_claims'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  stationery: {
    capabilities: ['multi_unit'],
    unit: 'piece',
    emphasizedFields: ['unit', 'sellPrice', 'quantity'],
  },
  toys: {
    capabilities: ['variants', 'multi_unit'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  giftShop: {
    capabilities: ['multi_unit'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  cosmetics: {
    capabilities: ['batch_expiry', 'variants', 'multi_unit'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  optician: {
    capabilities: [
      'batch_expiry',
      'serialized_items',
      'multi_unit',
      'optical_prescription',
      'lens_order',
    ],
    requested: ['optical_prescription', 'lens_order'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  agriculture: {
    capabilities: ['measurement', 'multi_unit', 'batch_expiry', 'crop_cycle'],
    unit: 'kg',
    emphasizedFields: ['unit', 'sellPrice', 'quantity'],
  },
  livestock: {
    capabilities: ['measurement', 'serialized_items', 'multi_unit', 'livestock_register'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  seedsFertilizer: {
    capabilities: ['measurement', 'multi_unit', 'batch_expiry'],
    unit: 'kg',
    emphasizedFields: ['unit', 'sellPrice', 'quantity'],
  },
  flowers: {
    // Cut flowers are perishable stock; the batch family is now gated and on.
    capabilities: ['multi_unit', 'batch_expiry'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  transport: {
    capabilities: ['multi_unit', 'fleet_dispatch', 'delivery_pod'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  freightTransport: {
    capabilities: ['measurement', 'multi_unit', 'fleet_dispatch', 'delivery_pod'],
    unit: 'kg',
    emphasizedFields: ['unit', 'sellPrice'],
  },
  passengerTransport: {
    capabilities: ['multi_unit', 'fleet_dispatch'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  travelAgency: {
    capabilities: ['multi_unit', 'travel_booking', 'supplier_settlement'],
    // `installments` and `deposits_liability` are SHARED CORE (the installment and
    // order-deposit engines, both ungated): they stay named here as trade needs, not
    // as a specialized gate. No industry gate may be attached to them.
    requested: ['deposits_liability', 'installments'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  realEstate: {
    capabilities: ['measurement', 'multi_unit', 'contracts_recurring'],
    // `asset_rental` stays requested: nothing in backend or UI implements it.
    requested: ['asset_rental'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  printing: {
    capabilities: ['measurement', 'multi_unit', 'print_job'],
    requested: ['print_job', 'production_batch'],
    unit: 'piece',
    emphasizedFields: ['unit', 'sellPrice', 'quantity'],
  },
  photography: {
    capabilities: ['multi_unit', 'resource_capacity'],
    requested: ['deposits_liability'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  laundry: {
    capabilities: ['multi_unit', 'laundry_item_tracking', 'work_queue_sla'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  security: {
    capabilities: ['multi_unit', 'contracts_recurring'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  // Industries the review named that had no profile of their own. Their
  // requirement list is the point: nothing is switched on that does not exist.
  bakery: {
    capabilities: [],
    requested: ['recipe_bom', 'production_batch', 'batch_expiry'],
  },
  currencyExchange: {
    capabilities: ['currency_exchange'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  clinic: {
    capabilities: ['clinical_record', 'health_data_access', 'resource_capacity'],
    requested: ['clinical_record', 'health_data_access'],
  },
  courier: {
    capabilities: ['fleet_dispatch', 'delivery_pod'],
  },
  wedding: {
    capabilities: ['resource_capacity', 'contracts_recurring'],
    // Deposits are shared core, named as a need — never gated by trade.
    requested: ['deposits_liability'],
  },
  consulting: {
    capabilities: ['contracts_recurring', 'project_costing', 'timesheet_billing'],
  },
  // Sessions are billed by time, written jobs by project; nothing on a shelf.
  translation: {
    capabilities: ['project_costing', 'timesheet_billing', 'resource_capacity'],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
  other: {
    // The escape hatch: selectable, but it may never claim a specialised
    // operator. A guard test pins this — no requirements, no capabilities.
    capabilities: [],
    requested: [],
    unit: 'piece',
    emphasizedFields: ['name', 'sellPrice'],
  },
}

/** Freezes a plain value and everything inside it. */
function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child)
  }
  return value
}

function build(key: IndustryKey): ProfileDefinition {
  const override = OVERRIDES[key]
  if (!override) return deepFreeze({ ...GENERIC, key })

  const enabled = override.capabilities ?? []
  const requestedCapabilities = [...new Set([...enabled, ...(override.requested ?? [])])]
  const capabilities = enabled.filter((capability) => USABLE_CAPABILITIES.includes(capability))
  const dashboard = override.dashboard ?? GENERIC_DASHBOARD

  return deepFreeze({
    key,
    // Vocabulary alone renames a screen; it does not make the trade's work run (audit, 16 Nov 2026).
    kind: capabilities.length > 0 ? 'specialized' : 'generic',
    capabilities,
    requestedCapabilities,
    invoiceDefaults: {
      extraVisibleColumns: override.extraVisibleColumns ?? [],
      ...(override.priceMultiplierSource
        ? { priceMultiplierSource: override.priceMultiplierSource }
        : {}),
    },
    productDefaults: {
      unit: override.unit ?? GENERIC_PRODUCT.unit,
      emphasizedFields: override.emphasizedFields ?? [],
    },
    dashboard,
    vocabulary: override.vocabulary ?? {},
  })
}

export const PROFILES: Readonly<Record<IndustryKey, ProfileDefinition>> = Object.fromEntries(
  INDUSTRY_KEYS.map((key) => [key, build(key)]),
) as Readonly<Record<IndustryKey, ProfileDefinition>>

/** Lower-case lookup that tolerates the casing a legacy row may carry. */
const KEY_BY_LOWER = new Map<string, IndustryKey>(
  INDUSTRY_KEYS.map((key) => [key.toLowerCase(), key]),
)

const LEGACY = new Set<string>(LEGACY_INDUSTRY_KEYS)

export interface CanonicalIndustryInput {
  /** Registry-recognised keys, in registry order. */
  readonly known: readonly IndustryKey[]
  /** Legacy values that are recognised but have no specialised profile. */
  readonly legacy: readonly string[]
  /** Values that matched nothing at all. */
  readonly unknown: readonly string[]
}

/**
 * ONE canonicaliser for both stored shapes.
 *
 * The profile row stores `text[]`; the onboarding draft stores the same ids
 * comma-separated. Both arrive here. Empty segments are dropped, duplicates
 * are removed, casing is folded and the result is put in registry order so the
 * output cannot depend on how the values were typed.
 */
export function canonicalIndustryTypes(
  input: readonly string[] | string | null | undefined,
): CanonicalIndustryInput {
  const raw = Array.isArray(input) ? input : typeof input === 'string' ? input.split(',') : []

  const known = new Set<IndustryKey>()
  const legacy = new Set<string>()
  const unknown = new Set<string>()

  for (const segment of raw) {
    if (typeof segment !== 'string') continue
    const value = segment.trim()
    if (!value) continue
    const canonical = KEY_BY_LOWER.get(value.toLowerCase())
    if (canonical) known.add(canonical)
    else if (LEGACY.has(value.toLowerCase())) legacy.add(value.toLowerCase())
    else unknown.add(value.toLowerCase())
  }

  const ordered = INDUSTRY_KEYS.filter((key) => known.has(key))

  return {
    known: ordered,
    legacy: [...legacy].sort(),
    unknown: [...unknown].sort(),
  }
}

export interface OperatingCharacteristics {
  readonly holdsStock: YesNo
  readonly locations: LocationScope
  readonly producesGoods: YesNo
  readonly sellsOnCredit: YesNo
  readonly hasPointOfSale: YesNo
  readonly hasStaff: YesNo
}

export const DEFAULT_OPERATING_CHARACTERISTICS: OperatingCharacteristics = {
  holdsStock: 'unknown',
  locations: 'unknown',
  producesGoods: 'unknown',
  sellsOnCredit: 'unknown',
  hasPointOfSale: 'unknown',
  hasStaff: 'unknown',
}

export function characteristicsFromAnswers(answers: OperatingAnswers): OperatingCharacteristics {
  return {
    holdsStock: answers.holdsStock ?? 'unknown',
    locations: answers.locations ?? 'unknown',
    producesGoods: answers.producesGoods ?? 'unknown',
    sellsOnCredit: answers.sellsOnCredit ?? 'unknown',
    hasPointOfSale: answers.hasPointOfSale ?? 'unknown',
    hasStaff: answers.hasStaff ?? 'unknown',
  }
}

export const operatingCharacteristicsSchema = operatingAnswersSchema
  .pick({
    holdsStock: true,
    locations: true,
    producesGoods: true,
    sellsOnCredit: true,
    hasPointOfSale: true,
    hasStaff: true,
  })
  .strict()
  .transform((raw) => characteristicsFromAnswers(raw))
  .refine((data) => !(data.holdsStock === 'no' && data.producesGoods === 'yes'), {
    message: 'CANNOT_PRODUCE_WITHOUT_STOCK',
    path: ['producesGoods'],
  })

export interface BusinessProfile {
  /** Null only when nothing recognisable was selected. */
  readonly primary: IndustryKey | null
  readonly primaryDefinition: ProfileDefinition
  /** Capabilities that are really on (available + partial), dependencies included, in registry order. */
  readonly capabilities: readonly CapabilityKey[]
  /** The subset of `capabilities` that is only partly implemented. Never present these as complete. */
  readonly partialCapabilities: readonly CapabilityKey[]
  /** Why each requested capability is on, added, or refused — see `resolveCapabilities`. */
  readonly diagnostics: readonly CapabilityDiagnostic[]
  readonly invoiceDefaults: InvoiceDefaults
  readonly productDefaults: ProductDefaults
  readonly dashboard: readonly DashboardPartId[]
  readonly vocabulary: Vocabulary
  readonly unknownTypes: readonly string[]
  readonly legacyTypes: readonly string[]
  readonly isGeneric: boolean
  readonly characteristics: OperatingCharacteristics
  readonly recommendedModules: readonly string[]
  readonly inventoryRelevant: boolean | 'unknown'
  readonly notes: readonly string[]
  readonly unsupported: readonly CapabilityKey[]
}

function dashboardUnion(definitions: readonly ProfileDefinition[]): DashboardPartId[] {
  const chosen = new Set<DashboardPartId>()
  const ordered: DashboardPartId[] = []
  for (const definition of definitions) {
    for (const part of definition.dashboard) {
      if (chosen.has(part)) continue
      chosen.add(part)
      ordered.push(part)
    }
  }
  // A profile may name a subset. Every remaining part is appended in the
  // generic order so no capability disappears because of an omission.
  for (const part of GENERIC_DASHBOARD) {
    if (!chosen.has(part)) {
      chosen.add(part)
      ordered.push(part)
    }
  }
  return ordered
}

/**
 * THE ONE primary-industry decision (ADR — docs/architecture/industry/ADR-001-primary-industry.md):
 *   1. If the caller passes an explicit primary, it wins.
 *   2. Otherwise the first selected TRADE in registry order is primary.
 *   3. If only sales models were selected, the first model is primary.
 *   4. Nothing recognisable → null (the generic profile).
 *
 * Insertion order is deliberately ignored. Every consumer of a trade key —
 * the profile resolver, the onboarding wizard's question engine, the DNA
 * inference and the settings editor — MUST read the trade through this
 * function, never by splitting the stored list and taking its first element
 * (V55 preflight, defect A: `selected[0]` made selection order an accidental
 * primary-industry rule).
 */
export function primaryIndustryKeyOf(
  types: readonly string[] | string | null | undefined,
  explicitPrimary?: string | null,
): IndustryKey | null {
  const canonical = canonicalIndustryTypes(types)
  const explicit = explicitPrimary ? canonicalIndustryTypes([explicitPrimary]).known[0] : undefined

  const tradeKeys = canonical.known.filter((key) => !SALES_MODEL_KEYS.includes(key))
  return explicit ?? tradeKeys[0] ?? canonical.known[0] ?? null
}

/**
 * DERIVE the profile. Pure, deterministic and free of I/O.
 *
 * The primary decision is the one canonical rule above — this resolver never
 * re-derives it.
 */
export function resolveBusinessProfile(
  types: readonly string[] | string | null | undefined,
  explicitPrimary?: string | null,
  characteristics?: Partial<OperatingCharacteristics> | null,
): BusinessProfile {
  const canonical = canonicalIndustryTypes(types)
  const primary = primaryIndustryKeyOf(types, explicitPrimary)

  const selectedDefinitions = canonical.known.map((key) => PROFILES[key])
  const primaryDefinition = primary
    ? PROFILES[primary]
    : { ...GENERIC, key: 'other' as IndustryKey }

  // ONE decision for which capabilities are really on: dependencies, conflicts
  // and versions are settled by the registry resolver, never re-derived here.
  const resolution = resolveCapabilities(
    selectedDefinitions.flatMap((definition) => definition.capabilities),
  )

  // A requirement the registry cannot switch on is «requested and unbuilt»: it
  // is reported, never enabled.
  const requiredButUnusable = selectedDefinitions
    .flatMap((definition) => definition.requestedCapabilities)
    .filter((capability) => !USABLE_CAPABILITIES.includes(capability))

  const extraVisibleColumns = [
    ...new Set(selectedDefinitions.flatMap((d) => d.invoiceDefaults.extraVisibleColumns)),
  ]
  const multiplier = selectedDefinitions.find(
    (definition) => definition.invoiceDefaults.priceMultiplierSource !== undefined,
  )

  const parsedChars: OperatingCharacteristics = characteristics
    ? (operatingCharacteristicsSchema.safeParse(characteristics).data ??
      DEFAULT_OPERATING_CHARACTERISTICS)
    : DEFAULT_OPERATING_CHARACTERISTICS

  const inventoryRelevant: boolean | 'unknown' =
    parsedChars.holdsStock === 'no'
      ? false
      : parsedChars.holdsStock === 'yes'
        ? true
        : primaryDefinition.productDefaults.unit === 'service'
          ? false
          : 'unknown'

  // Derive recommended modules in deterministic priority order
  const recommendedModules: string[] = ['today', 'sell']
  if (inventoryRelevant === true) {
    recommendedModules.push('stock')
  }
  if (parsedChars.hasPointOfSale === 'yes') {
    recommendedModules.push('till')
  }
  recommendedModules.push('get-paid', 'buyers', 'money')
  if (parsedChars.producesGoods === 'yes') {
    recommendedModules.push('production')
  }
  if (parsedChars.hasStaff === 'yes') {
    recommendedModules.push('coworkers')
  }
  recommendedModules.push('settings')

  const notes: string[] = []
  if (
    canonical.known.length > 0 &&
    (primaryDefinition.kind === 'generic' || canonical.known.length === 0)
  ) {
    notes.push('industry.supportNote.generic')
  } else if (resolution.partial.length > 0) {
    notes.push('industry.supportNote.partial')
  }

  // The effective profile is a value: nothing downstream may edit it, so two
  // screens can never disagree about what the business is allowed to do.
  return deepFreeze({
    primary,
    primaryDefinition,
    capabilities: [...resolution.capabilities],
    partialCapabilities: [...resolution.partial],
    diagnostics: resolution.diagnostics.map((entry) => ({ ...entry })),
    invoiceDefaults: {
      extraVisibleColumns,
      ...(multiplier?.invoiceDefaults.priceMultiplierSource
        ? { priceMultiplierSource: multiplier.invoiceDefaults.priceMultiplierSource }
        : {}),
    },
    productDefaults: primaryDefinition.productDefaults,
    dashboard: dashboardUnion(selectedDefinitions),
    vocabulary: primaryDefinition.vocabulary,
    unknownTypes: canonical.unknown,
    legacyTypes: canonical.legacy,
    isGeneric: canonical.known.length === 0 || primaryDefinition.kind === 'generic',
    characteristics: parsedChars,
    recommendedModules,
    inventoryRelevant,
    notes,
    unsupported: [...new Set([...resolution.rejected, ...requiredButUnusable])],
  })
}

/** Everything an onboarding screen needs, without a second catalogue. */
/**
 * ONE vocabulary: the trade profile's nouns (`productKey`, `customerKey`) fill the
 * terminology slots the DNA resolver left generic (16 Nov 2026).
 *
 * Before this, a workspace WITH a DNA never saw its profile's nouns: `customerKey`
 * was declared on profiles and read nowhere, so a school showed «طرف حساب» where
 * its profile names a student. A word the DNA itself names (a trade namespace or
 * an explicit presentation vocabulary) still wins: only a GENERIC slot is filled.
 */
export function applyProfileVocabulary(
  terminology: TerminologyProfile,
  vocabulary: Vocabulary,
): TerminologyProfile {
  const fill = (slot: 'itemLabelKey' | 'partyLabelKey', key: string | undefined) =>
    key && terminology[slot] === GENERIC_TERMINOLOGY[slot] ? { [slot]: key } : {}
  return {
    ...terminology,
    ...fill('itemLabelKey', vocabulary.productKey),
    ...fill('partyLabelKey', vocabulary.customerKey),
  }
}

/** True when a slot names this trade's own word rather than the neutral generic one. */
export function isSpecificTerm(
  terminology: TerminologyProfile,
  slot: keyof TerminologyProfile,
): boolean {
  const key = terminology[slot]
  return typeof key === 'string' && key.length > 0 && key !== GENERIC_TERMINOLOGY[slot]
}

export function industryKeysWithProfiles(): readonly IndustryKey[] {
  return INDUSTRY_KEYS
}

/**
 * Union of every enabled capability for a set of declared trades.
 *
 * This is the SERVER answer: `capabilities` is what the trade has proven
 * end-to-end (route gate + service + tests + UI), and it is the ONLY thing that
 * may authorize an API call. `requestedCapabilities` never grants server access
 * (V8, 30 Nov 2026).
 */
export function enabledCapabilitiesForTypes(
  types: readonly IndustryKey[],
): readonly CapabilityKey[] {
  const out = new Set<CapabilityKey>()
  for (const key of types) {
    const def = PROFILES[key]
    if (!def) continue
    for (const cap of def.capabilities) out.add(cap)
  }
  return [...out]
}

/**
 * Union of every usable requested/enabled capability for a set of declared trades.
 *
 * PRESENTATION ONLY. The screens and the local engine use this so a trade with
 * `capabilities: []` still sees the parts its own profile names (a mechanic's
 * open-ticket board, a fabric shop's roll cutting). It must never be used to
 * authorize a backend route: see `enabledCapabilitiesForTypes()`.
 */
export function requestedCapabilitiesForTypes(
  types: readonly IndustryKey[],
): readonly CapabilityKey[] {
  const out = new Set<CapabilityKey>()
  for (const key of types) {
    const def = PROFILES[key]
    if (!def) continue
    for (const cap of def.capabilities) out.add(cap)
    for (const cap of def.requestedCapabilities) {
      if (isUsableCapability(cap)) out.add(cap)
    }
  }
  return [...out]
}

export type CapabilitySurface = 'server' | 'presentation'

/**
 * Canonical capability gate shared across Backend, Local-Engine, and UI.
 *
 * - An UNDECLARED workspace (`declared === false`) is never restricted so existing
 *   legacy data and unseeded unit fixtures keep working.
 * - A DECLARED workspace (`declared === true`) may use ONLY the capabilities
 *   belonging to its declared trade(s).
 * - `surface: 'server'` (the backend) authorizes ENABLED capabilities only:
 *   `requestedCapabilities` is a need list and never a grant. `surface` defaults to
 *   `'presentation'`, which also shows a usable requested capability, so the local
 *   engine and the screens keep every workflow they have today while the registry
 *   classification catches up trade by trade.
 */
export function profileAllowsCapability(
  profile: BusinessProfile,
  capability: CapabilityKey,
  options?: {
    readonly declared?: boolean | undefined
    readonly businessTypes?: readonly IndustryKey[] | undefined
    readonly surface?: CapabilitySurface | undefined
  },
): boolean {
  if (options?.declared === false) return true
  const server = options?.surface === 'server'
  if (options?.businessTypes && options.businessTypes.length > 0) {
    const allowed = server
      ? enabledCapabilitiesForTypes(options.businessTypes)
      : requestedCapabilitiesForTypes(options.businessTypes)
    return allowed.includes(capability)
  }
  if (profile.capabilities.includes(capability)) return true
  if (server) return false
  return (
    isUsableCapability(capability) &&
    profile.primaryDefinition.requestedCapabilities.includes(capability)
  )
}
