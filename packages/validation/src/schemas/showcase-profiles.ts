// ============================================
// packages/validation/src/schemas/showcase-profiles.ts
//
// Phase 1: Industry-Specific Showcase Registry across ALL 67 INDUSTRY_KEYS.
// Controls allowed layouts, terminology keys, safe display fields, forbidden
// item types, and sensitive-data visibility rules without per-industry code branches.
// ============================================

import type { IndustryKey } from './industry-profiles'

export type ShowcaseProfileLayout = 'grid' | 'list' | 'menu' | 'catalog' | 'booking'

export type ShowcaseSensitivityClass =
  'standard' | 'dual_unit' | 'phi_restricted' | 'kyc_restricted' | 'pii_restricted'

export interface ShowcaseProfile {
  readonly key: IndustryKey
  readonly allowedLayouts: readonly ShowcaseProfileLayout[]
  readonly terminology: {
    readonly itemLabelKey: string
    readonly customerLabelKey: string
  }
  readonly itemDisplayFields: readonly string[]
  readonly forbiddenItemTypes: readonly string[]
  readonly sensitiveDataRules: {
    readonly hidePrices?: boolean
    readonly hideStock?: boolean
    readonly requireAuth?: boolean
  }
  readonly sensitivityClass: ShowcaseSensitivityClass
}

const STANDARD_FORBIDDEN = [
  'cost_price',
  'supplier_cost',
  'margin',
  'prescription_drug',
  'patient_phi',
  'fx_trade_book',
] as const

const retailCatalog = (
  key: IndustryKey,
  itemDisplayFields: readonly string[] = ['title', 'category', 'price', 'unit'],
): ShowcaseProfile => ({
  key,
  allowedLayouts: ['grid', 'catalog', 'list'],
  terminology: { itemLabelKey: 'common.product', customerLabelKey: 'common.customer' },
  itemDisplayFields,
  forbiddenItemTypes: STANDARD_FORBIDDEN,
  sensitiveDataRules: { hidePrices: false, hideStock: false, requireAuth: false },
  sensitivityClass: 'standard',
})

const foodMenu = (key: IndustryKey): ShowcaseProfile => ({
  key,
  allowedLayouts: ['menu', 'grid'],
  terminology: { itemLabelKey: 'common.dish', customerLabelKey: 'common.guest' },
  itemDisplayFields: ['title', 'category', 'price', 'modifiers', 'allergens'],
  forbiddenItemTypes: [...STANDARD_FORBIDDEN, 'kitchen_internal', 'recipe_cost'],
  sensitiveDataRules: { hidePrices: false, hideStock: true, requireAuth: false },
  sensitivityClass: 'standard',
})

const serviceBooking = (
  key: IndustryKey,
  itemDisplayFields: readonly string[] = ['title', 'durationMin', 'price'],
): ShowcaseProfile => ({
  key,
  allowedLayouts: ['booking', 'list', 'catalog'],
  terminology: { itemLabelKey: 'common.service', customerLabelKey: 'common.client' },
  itemDisplayFields,
  forbiddenItemTypes: [...STANDARD_FORBIDDEN, 'internal_labor_cost', 'staff_payroll'],
  sensitiveDataRules: { hidePrices: false, hideStock: true, requireAuth: false },
  sensitivityClass: 'standard',
})

const dualUnitJewellery = (key: IndustryKey): ShowcaseProfile => ({
  key,
  allowedLayouts: ['grid', 'catalog'],
  terminology: { itemLabelKey: 'common.piece', customerLabelKey: 'common.client' },
  // Weight and money remain independent display fields — never mixed.
  itemDisplayFields: ['title', 'weightGrams', 'purity', 'makingCharge', 'stoneSpec'],
  forbiddenItemTypes: [...STANDARD_FORBIDDEN, 'cost_basis', 'gold_margin', 'supplier_invoice'],
  sensitiveDataRules: { hidePrices: false, hideStock: true, requireAuth: false },
  sensitivityClass: 'dual_unit',
})

const transportBooking = (key: IndustryKey): ShowcaseProfile => ({
  key,
  allowedLayouts: ['booking', 'list'],
  terminology: { itemLabelKey: 'common.route', customerLabelKey: 'common.passenger' },
  itemDisplayFields: ['title', 'route', 'capacity', 'departureWindow', 'price'],
  forbiddenItemTypes: [...STANDARD_FORBIDDEN, 'driver_pii', 'vehicle_gps_internal'],
  sensitiveDataRules: { hidePrices: false, hideStock: true, requireAuth: false },
  sensitivityClass: 'pii_restricted',
})

export const SHOWCASE_PROFILES: Record<IndustryKey, ShowcaseProfile> = {
  // Family 1: Trade, Retail, Wholesale
  retail: retailCatalog('retail'),
  wholesale: retailCatalog('wholesale', ['title', 'category', 'minOrderQty', 'price', 'unit']),
  grocery: retailCatalog('grocery', ['title', 'category', 'price', 'unit']),

  // Family 2: Food, Production, Hospitality
  bakery: foodMenu('bakery'),
  butcher: retailCatalog('butcher', ['title', 'cut', 'price', 'unit']),
  restaurant: foodMenu('restaurant'),
  cafe: foodMenu('cafe'),
  fruitVegetable: retailCatalog('fruitVegetable', ['title', 'origin', 'price', 'unit']),
  dairy: retailCatalog('dairy', ['title', 'price', 'unit']),
  nuts: retailCatalog('nuts', ['title', 'grade', 'price', 'unit']),
  spices: retailCatalog('spices', ['title', 'origin', 'price', 'unit']),

  // Family 3: High-Value Goods & Exchange
  jewellery: dualUnitJewellery('jewellery'),
  watches: dualUnitJewellery('watches'),
  currencyExchange: {
    key: 'currencyExchange',
    allowedLayouts: ['list'],
    terminology: { itemLabelKey: 'common.currency', customerLabelKey: 'common.client' },
    itemDisplayFields: ['title', 'currencyCode'],
    forbiddenItemTypes: [...STANDARD_FORBIDDEN, 'confidential_rate', 'fx_trade_book', 'client_kyc'],
    sensitiveDataRules: { hidePrices: true, hideStock: true, requireAuth: true },
    sensitivityClass: 'kyc_restricted',
  },

  // Family 4: Clothing, Fabric, Shoes, Diverse
  clothing: retailCatalog('clothing', ['title', 'category', 'sizes', 'colors', 'price']),
  fabric: retailCatalog('fabric', ['title', 'material', 'width', 'price', 'unit']),
  fabricRoll: retailCatalog('fabricRoll', ['title', 'material', 'rollLengthMeters', 'price']),
  shoes: retailCatalog('shoes', ['title', 'sizes', 'colors', 'price']),
  carpet: retailCatalog('carpet', ['title', 'dimensions', 'weave', 'price']),
  tailoring: serviceBooking('tailoring', ['title', 'durationMin', 'turnaroundDays', 'price']),

  // Family 5: Technology, Electronics, IT Services
  mobilePhones: retailCatalog('mobilePhones', [
    'title',
    'brand',
    'storage',
    'warrantyMonths',
    'price',
  ]),
  computers: retailCatalog('computers', ['title', 'specs', 'warrantyMonths', 'price']),
  computerComponents: retailCatalog('computerComponents', [
    'title',
    'specs',
    'compatibility',
    'price',
  ]),
  electronics: retailCatalog('electronics', ['title', 'brand', 'warrantyMonths', 'price']),
  itServices: serviceBooking('itServices', ['title', 'slaTier', 'durationMin', 'price']),

  // Family 6: Tools, Construction Materials, Building
  hardware: retailCatalog('hardware'),
  buildingMaterials: retailCatalog('buildingMaterials', ['title', 'grade', 'unit', 'price']),
  paint: retailCatalog('paint', ['title', 'finish', 'volume', 'price']),
  timber: retailCatalog('timber', ['title', 'dimensions', 'woodType', 'price', 'unit']),
  glass: retailCatalog('glass', ['title', 'thicknessMm', 'price', 'unit']),
  construction: serviceBooking('construction', ['title', 'scope', 'unit']),
  manufacturing: retailCatalog('manufacturing', ['title', 'sku', 'leadTimeDays', 'price']),

  // Family 7: Automotive, Fuel, Repair
  autoParts: retailCatalog('autoParts', ['title', 'partNumber', 'vehicleFitment', 'price']),
  carDealer: retailCatalog('carDealer', ['title', 'make', 'model', 'year', 'price']),
  mechanic: serviceBooking('mechanic', ['title', 'serviceCategory', 'durationMin', 'price']),
  fuel: retailCatalog('fuel', ['title', 'fuelType', 'price', 'unit']),

  // Family 8: Home, Durable Goods
  furniture: retailCatalog('furniture', ['title', 'dimensions', 'material', 'price']),
  kitchenware: retailCatalog('kitchenware'),
  homeAppliances: retailCatalog('homeAppliances', ['title', 'brand', 'warrantyMonths', 'price']),
  stationery: retailCatalog('stationery'),
  toys: retailCatalog('toys', ['title', 'ageRange', 'price']),
  giftShop: retailCatalog('giftShop'),

  // Family 9: Health, Beauty
  pharmacy: {
    key: 'pharmacy',
    allowedLayouts: ['catalog', 'list'],
    terminology: { itemLabelKey: 'common.otcProduct', customerLabelKey: 'common.patient' },
    // OTC only: never expose batch numbers, expiry internals, or prescription PHI.
    itemDisplayFields: ['title', 'category', 'otcForm', 'price'],
    forbiddenItemTypes: [
      ...STANDARD_FORBIDDEN,
      'prescription_drug',
      'controlled_substance',
      'batch_number',
    ],
    sensitiveDataRules: { hidePrices: false, hideStock: true, requireAuth: false },
    sensitivityClass: 'phi_restricted',
  },
  cosmetics: retailCatalog('cosmetics', ['title', 'brand', 'volume', 'price']),
  clinic: {
    key: 'clinic',
    allowedLayouts: ['booking', 'list'],
    terminology: { itemLabelKey: 'common.consultation', customerLabelKey: 'common.patient' },
    itemDisplayFields: ['title', 'department', 'durationMin', 'price'],
    forbiddenItemTypes: [...STANDARD_FORBIDDEN, 'clinical_record', 'patient_phi', 'diagnosis'],
    sensitiveDataRules: { hidePrices: false, hideStock: true, requireAuth: false },
    sensitivityClass: 'phi_restricted',
  },
  barber: serviceBooking('barber'),
  beautySalon: serviceBooking('beautySalon'),
  optician: serviceBooking('optician', ['title', 'frameType', 'durationMin', 'price']),

  // Family 10: Agriculture, Livestock, Natural
  agriculture: retailCatalog('agriculture'),
  livestock: retailCatalog('livestock', ['title', 'breed', 'unit', 'price']),
  seedsFertilizer: retailCatalog('seedsFertilizer', ['title', 'season', 'unit', 'price']),
  flowers: retailCatalog('flowers', ['title', 'occasion', 'price']),

  // Family 11: Transport, Logistics, Travel
  transport: transportBooking('transport'),
  freightTransport: transportBooking('freightTransport'),
  passengerTransport: transportBooking('passengerTransport'),
  courier: transportBooking('courier'),
  travelAgency: transportBooking('travelAgency'),

  // Family 12: Real Estate, Print, Media, Specialized
  realEstate: {
    key: 'realEstate',
    allowedLayouts: ['grid', 'catalog', 'list'],
    terminology: { itemLabelKey: 'common.property', customerLabelKey: 'common.client' },
    itemDisplayFields: ['title', 'areaSqm', 'location', 'listingType', 'price'],
    forbiddenItemTypes: [...STANDARD_FORBIDDEN, 'owner_financials', 'commission_split'],
    sensitiveDataRules: { hidePrices: false, hideStock: true, requireAuth: false },
    sensitivityClass: 'pii_restricted',
  },
  printing: serviceBooking('printing', ['title', 'paperSpec', 'turnaroundDays', 'price']),
  photography: serviceBooking('photography', ['title', 'packageHours', 'price']),
  education: {
    key: 'education',
    allowedLayouts: ['catalog', 'booking', 'list'],
    terminology: { itemLabelKey: 'common.course', customerLabelKey: 'common.student' },
    itemDisplayFields: ['title', 'schedule', 'durationMin', 'price'],
    forbiddenItemTypes: [...STANDARD_FORBIDDEN, 'student_record', 'gradebook'],
    sensitiveDataRules: { hidePrices: false, hideStock: true, requireAuth: false },
    sensitivityClass: 'pii_restricted',
  },
  laundry: serviceBooking('laundry', ['title', 'turnaroundHours', 'price']),

  // Family 13: Repair, Events, Security, Consulting, Other
  repairs: serviceBooking('repairs', ['title', 'deviceCategory', 'durationMin', 'price']),
  wedding: serviceBooking('wedding', ['title', 'packageTier', 'price']),
  security: serviceBooking('security', ['title', 'serviceTier', 'price']),
  consulting: serviceBooking('consulting', ['title', 'sessionDurationMin', 'price']),
  translation: serviceBooking('translation', ['title', 'sessionDurationMin', 'price']),
  other: retailCatalog('other'),
}

export function getShowcaseProfile(key: IndustryKey): ShowcaseProfile {
  return SHOWCASE_PROFILES[key]
}

export function isShowcaseLayoutAllowed(key: IndustryKey, layout: ShowcaseProfileLayout): boolean {
  return SHOWCASE_PROFILES[key].allowedLayouts.includes(layout)
}

export function isShowcaseItemTypeAllowed(key: IndustryKey, itemType: string): boolean {
  return !SHOWCASE_PROFILES[key].forbiddenItemTypes.includes(itemType)
}
