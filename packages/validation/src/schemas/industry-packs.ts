// ============================================
// packages/validation/src/schemas/industry-packs.ts
//
// Spec §16.3.5: 67 Industry Packs as declarative data over the shared cores.
// Never creates a second registry or per-industry code path; extends INDUSTRY_KEYS.
// ============================================

import type { CapabilityKey } from './business-capabilities'
import {
  INDUSTRY_KEYS,
  INDUSTRY_OPERATOR,
  PROFILES,
  type IndustryKey,
  type OperatorKey,
} from './industry-profiles'
import { suggestedOperatingAnswersFor, type OperatingAnswers } from './operational-dna'

export interface IndustryPrimaryAction {
  readonly route: string
  readonly handler: string
  readonly permission: string
}

export type ErpEngineFamilyKey =
  | 'recurring_billing'
  | 'dynamic_pricing'
  | 'supplier_rfq'
  | 'quality_rma'
  | 'crm_loyalty'
  | 'dispatch_last_mile'
  | 'wallet_store_credit'
  | 'asset_maintenance'
  | 'compliance_vault'
  | 'predictive_bi'

export type ErpEngineCellState = 'REQUIRED' | 'OPTIONAL' | 'NOT_APPLICABLE'

export type EngagementEngineCellState = 'AVAILABLE_OFF_BY_DEFAULT' | 'NOT_APPLICABLE'

export interface IndustryPackDefinition {
  readonly industry_key: IndustryKey
  readonly synonyms_fa: readonly string[]
  readonly synonyms_af: readonly string[]
  readonly synonyms_en: readonly string[]
  readonly dna_defaults: OperatingAnswers
  readonly capability_defaults: readonly CapabilityKey[]
  readonly capability_exclusions: readonly CapabilityKey[]
  readonly primary_action: IndustryPrimaryAction
  readonly dashboard_widgets: readonly string[]
  readonly accent_token: string
  readonly print_templates: readonly string[]
  readonly landing_slug: string
  readonly starter_pack: {
    readonly coaPreset: string
    readonly defaultUnits: readonly string[]
  }
  readonly demo_seed: {
    readonly sampleItemsCount: number
    readonly sampleCustomersCount: number
  }
  readonly first_win_checklist: readonly string[]
  readonly erp_engines: Readonly<Record<ErpEngineFamilyKey, ErpEngineCellState>>
  readonly engagement_engines: Readonly<Record<string, EngagementEngineCellState>>
}

const OPERATOR_PRIMARY_ACTION: Record<OperatorKey, IndustryPrimaryAction> = {
  everyday_sales: {
    route: '/invoices/new',
    handler: 'InvoiceBuilderContainer.handleSubmit',
    permission: 'invoice.write',
  },
  wholesale_measurement: {
    route: '/invoices/new',
    handler: 'InvoiceBuilderContainer.handleSubmit',
    permission: 'invoice.write',
  },
  sku_serial: {
    route: '/invoices/new',
    handler: 'InvoiceBuilderContainer.handleSubmit',
    permission: 'invoice.write',
  },
  value_trade: {
    route: '/invoices/new',
    handler: 'InvoiceBuilderContainer.handleSubmit',
    permission: 'invoice.write',
  },
  food_recipe: {
    route: '/till',
    handler: 'TillContainer.handleCheckout',
    permission: 'invoice.write',
  },
  health: {
    route: '/customers',
    handler: 'CustomersHubContainer.handleCreate',
    permission: 'customer.write',
  },
  booking_services: {
    route: '/customers',
    handler: 'CustomersHubContainer.handleCreate',
    permission: 'customer.write',
  },
  repair_ticket: {
    route: '/operations',
    handler: 'InventoryOpsContainer.handleCreate',
    permission: 'warehouse.write',
  },
  production_project_land: {
    route: '/manufacturing',
    handler: 'ManufacturingContainer.handleCreateOrder',
    permission: 'warehouse.write',
  },
  transport_travel: {
    route: '/invoices/new',
    handler: 'InvoiceBuilderContainer.handleSubmit',
    permission: 'invoice.write',
  },
  generic: {
    route: '/invoices/new',
    handler: 'InvoiceBuilderContainer.handleSubmit',
    permission: 'invoice.write',
  },
}

const SYNONYMS: Record<
  IndustryKey,
  { fa: readonly string[]; af: readonly string[]; en: readonly string[] }
> = {
  retail: {
    fa: ['خرده‌فروشی', 'فروشگاه'],
    af: ['پرچون‌فروشی', 'دوکان'],
    en: ['retail', 'shop', 'store'],
  },
  wholesale: {
    fa: ['عمده‌فروشی', 'پخش'],
    af: ['عمده‌فروشی', 'توزیع'],
    en: ['wholesale', 'distribution'],
  },
  grocery: {
    fa: ['سوپرمارکت', 'بقالی', 'خواربار'],
    af: ['خواراکه‌فروشی', 'سوپرمارکت'],
    en: ['grocery', 'supermarket'],
  },
  bakery: {
    fa: ['نانوایی', 'قنادی', 'شیرینی‌پزی'],
    af: ['نانوایی', 'کلچه‌پزی'],
    en: ['bakery', 'pastry'],
  },
  butcher: { fa: ['قصابی', 'گوشت‌فروشی'], af: ['قصابی', 'گوشت‌فروشی'], en: ['butcher', 'meat'] },
  restaurant: {
    fa: ['رستوران', 'غذاخوری'],
    af: ['رستورانت', 'هوتل'],
    en: ['restaurant', 'dining'],
  },
  cafe: { fa: ['کافه', 'کافی‌شاپ'], af: ['کافه', 'چایخانه'], en: ['cafe', 'coffee'] },
  fruitVegetable: {
    fa: ['میوه و تره‌بار', 'میوه‌فروشی'],
    af: ['میوه و ترکاری'],
    en: ['fruit', 'vegetable', 'produce'],
  },
  dairy: { fa: ['لبنیات', 'ماست‌بندی'], af: ['لبنیات', 'شیرفروشی'], en: ['dairy', 'milk'] },
  nuts: { fa: ['خشکبار', 'آجیل'], af: ['خشکه‌باب', 'میوه خشک'], en: ['nuts', 'dried fruit'] },
  spices: { fa: ['ادویه‌جات', 'عطاری'], af: ['مساله‌جات', 'ادویه'], en: ['spices', 'herbs'] },
  jewellery: {
    fa: ['طلافروشی', 'جواهرات', 'زرگری'],
    af: ['زرگری', 'طلافروشی'],
    en: ['jewellery', 'gold'],
  },
  watches: { fa: ['ساعت‌فروشی', 'ساعت'], af: ['ساعت‌فروشی'], en: ['watches', 'horology'] },
  currencyExchange: {
    fa: ['صرافی', 'ارز'],
    af: ['صرافی', 'اسعار'],
    en: ['exchange', 'fx', 'sarafi'],
  },
  clothing: {
    fa: ['پوشاک', 'لباس‌فروشی'],
    af: ['لباس‌فروشی', 'پوشت'],
    en: ['clothing', 'apparel'],
  },
  fabric: { fa: ['پارچه‌فروشی', 'بزازی'], af: ['تکه‌فروشی', 'بزازی'], en: ['fabric', 'textile'] },
  fabricRoll: {
    fa: ['رول پارچه', 'طاقه‌فروشی'],
    af: ['تکه رولی', 'طاقه‌فروشی'],
    en: ['fabric roll', 'bolts'],
  },
  shoes: { fa: ['کفش‌فروشی', 'کیف و کفش'], af: ['بوت‌فروشی', 'کفش'], en: ['shoes', 'footwear'] },
  carpet: { fa: ['فرش‌فروشی', 'قالی'], af: ['قالین‌فروشی', 'فرش'], en: ['carpet', 'rug'] },
  tailoring: { fa: ['خیاطی', 'دوزندگی'], af: ['خیاطی'], en: ['tailoring', 'tailor'] },
  mobilePhones: {
    fa: ['موبایل‌فروشی', 'تلفن همراه'],
    af: ['موبایل‌فروشی', 'گوشی'],
    en: ['mobile', 'phones'],
  },
  computers: {
    fa: ['کامپیوتر', 'لپ‌تاپ'],
    af: ['کمپیوتر', 'لپ‌تاپ'],
    en: ['computers', 'laptops'],
  },
  computerComponents: {
    fa: ['قطعات کامپیوتر', 'سخت‌افزار'],
    af: ['پرزه‌جات کمپیوتر'],
    en: ['computer components', 'hardware'],
  },
  electronics: { fa: ['لوازم الکترونیکی', 'برقی'], af: ['برقی و الکترونیکی'], en: ['electronics'] },
  itServices: {
    fa: ['خدمات فناوری اطلاعات', 'شبکه'],
    af: ['خدمات آی‌تی'],
    en: ['it services', 'support'],
  },
  hardware: { fa: ['ابزارآلات', 'یراق'], af: ['ابزارآلات', 'آهن‌آلات'], en: ['hardware', 'tools'] },
  buildingMaterials: { fa: ['مصالح ساختمانی'], af: ['مواد ساختمانی'], en: ['building materials'] },
  paint: { fa: ['رنگ‌فروشی', 'رنگ و رزین'], af: ['رنگ‌فروشی'], en: ['paint', 'coatings'] },
  timber: { fa: ['چوب‌فروشی', 'الوار'], af: ['چوب‌فروشی'], en: ['timber', 'lumber'] },
  glass: { fa: ['شیشه‌بری', 'آینه'], af: ['شیشه‌فروشی'], en: ['glass', 'glazing'] },
  construction: {
    fa: ['ساختمان‌سازی', 'پیمانکاری'],
    af: ['ساختمانی', 'قراردادی'],
    en: ['construction', 'contracting'],
  },
  manufacturing: {
    fa: ['تولیدی', 'کارگاه'],
    af: ['تولیدی', 'فابریکه'],
    en: ['manufacturing', 'factory'],
  },
  autoParts: {
    fa: ['لوازم یدکی', 'قطعات خودرو'],
    af: ['پرزه‌جات موتر'],
    en: ['auto parts', 'spare parts'],
  },
  carDealer: {
    fa: ['نمایشگاه خودرو', 'اتومبیل'],
    af: ['موترفروشی'],
    en: ['car dealer', 'vehicles'],
  },
  mechanic: {
    fa: ['مکانیکی', 'تعمیرگاه خودرو'],
    af: ['مستری‌خانه', 'ترمیم‌گاه موتر'],
    en: ['mechanic', 'auto repair', 'garage'],
  },
  fuel: { fa: ['جایگاه سوخت', 'پمپ بنزین'], af: ['تانک تیل'], en: ['fuel', 'gas station'] },
  furniture: { fa: ['مبلمان', 'چوب و مبل'], af: ['موبل و فرنیچر'], en: ['furniture'] },
  kitchenware: { fa: ['لوازم آشپزخانه', 'ظروف'], af: ['لوازم آشپزخانه'], en: ['kitchenware'] },
  homeAppliances: { fa: ['لوازم خانگی'], af: ['لوازم برقی خانه'], en: ['home appliances'] },
  stationery: { fa: ['لوازم‌التحریر', 'کتاب‌فروشی'], af: ['قرطاسیه'], en: ['stationery', 'books'] },
  toys: { fa: ['اسباب‌بازی'], af: ['سامان بازی اطفال'], en: ['toys'] },
  giftShop: { fa: ['کادویی', 'فروشگاه هدیه'], af: ['تحفه‌فروشی'], en: ['gift shop'] },
  pharmacy: { fa: ['داروخانه'], af: ['دواخانه'], en: ['pharmacy'] },
  cosmetics: { fa: ['آرایشی و بهداشتی'], af: ['لوازم آرایشی'], en: ['cosmetics', 'beauty'] },
  clinic: {
    fa: ['کلینیک', 'مطب', 'درمانگاه'],
    af: ['کلینیک', 'معاینه‌خانه'],
    en: ['clinic', 'medical'],
  },
  barber: { fa: ['آرایشگاه مردانه', 'سلمانی'], af: ['سلمانی', 'آرایشگاه'], en: ['barber'] },
  beautySalon: {
    fa: ['سالن زیبایی', 'آرایشگاه زنانه'],
    af: ['آرایشگاه زنانه', 'سالون زیبایی'],
    en: ['beauty salon'],
  },
  optician: { fa: ['عینک‌سازی', 'اپتومتری'], af: ['عینک‌فروشی'], en: ['optician', 'eyewear'] },
  agriculture: { fa: ['کشاورزی', 'زراعت'], af: ['زراعت'], en: ['agriculture', 'farming'] },
  livestock: { fa: ['دامداری', 'دامپروری'], af: ['مالداری'], en: ['livestock'] },
  seedsFertilizer: {
    fa: ['بذر و کود', 'سموم کشاورزی'],
    af: ['تخم بذری و کود'],
    en: ['seeds', 'fertilizer'],
  },
  flowers: { fa: ['گلفروشی'], af: ['گلفروشی'], en: ['flowers', 'florist'] },
  transport: { fa: ['حمل‌ونقل', 'باربری'], af: ['ترانسپورت'], en: ['transport'] },
  freightTransport: { fa: ['حمل بار', 'ترانزیت'], af: ['بارچالانی'], en: ['freight', 'cargo'] },
  passengerTransport: {
    fa: ['مسافربری', 'تاکسیرانی'],
    af: ['ترانسپورت مسافربری'],
    en: ['passenger transport'],
  },
  courier: { fa: ['پیک', 'پست و ارسال'], af: ['پیک', 'تحویل‌دهی'], en: ['courier', 'delivery'] },
  travelAgency: { fa: ['آژانس مسافرتی', 'گردشگری'], af: ['شرکت سیاحتی'], en: ['travel agency'] },
  realEstate: { fa: ['املاک', 'مشاور املاک'], af: ['رهنمایی معاملات'], en: ['real estate'] },
  printing: { fa: ['چاپخانه', 'چاپ و نشر'], af: ['مطبعه'], en: ['printing', 'print shop'] },
  photography: { fa: ['عکاسی', 'آتلیه'], af: ['عکاس‌خانه'], en: ['photography', 'studio'] },
  education: {
    fa: ['آموزشگاه', 'موسسه آموزشی'],
    af: ['کورس آموزشی'],
    en: ['education', 'academy'],
  },
  laundry: { fa: ['خشکشویی'], af: ['خشکشویی'], en: ['laundry', 'dry cleaning'] },
  repairs: { fa: ['تعمیرات عمومی', 'خدمات فنی'], af: ['ترمیمات'], en: ['repairs', 'service'] },
  wedding: { fa: ['خدمات عروسی', 'تشریفات'], af: ['خدمات محافل'], en: ['wedding', 'events'] },
  security: { fa: ['خدمات امنیتی', 'دوربین مداربسته'], af: ['خدمات امنیتی'], en: ['security'] },
  consulting: { fa: ['مشاوره', 'دفتر خدمات'], af: ['مشاوره'], en: ['consulting'] },
  translation: {
    fa: ['ترجمه', 'دارالترجمه', 'مترجم'],
    af: ['ترجمه', 'مترجم'],
    en: ['translation', 'translator', 'interpreting'],
  },
  other: { fa: ['سایر کسب‌وکارها', 'عمومی'], af: ['سایر تجارت‌ها'], en: ['other', 'general'] },
}

const EXCLUSIONS: Partial<Record<IndustryKey, readonly CapabilityKey[]>> = {
  grocery: ['clinical_record', 'health_data_access', 'gold_purity', 'pharmacy_prescription'],
  bakery: ['clinical_record', 'gold_purity', 'auto_fitments'],
  barber: ['recipe_bom', 'clinical_record', 'gold_purity'],
  mechanic: ['table_service', 'pharmacy_prescription', 'clinical_record', 'gold_purity'],
  restaurant: ['auto_fitments', 'pharmacy_prescription', 'clinical_record'],
  jewellery: ['pharmacy_prescription', 'clinical_record', 'table_service'],
  clinic: ['table_service', 'gold_purity', 'auto_fitments'],
  pharmacy: ['table_service', 'gold_purity', 'auto_fitments'],
}

function deriveErpEngines(
  caps: ReadonlySet<string>,
  op: OperatorKey,
): Readonly<Record<ErpEngineFamilyKey, ErpEngineCellState>> {
  const has = (c: string) => caps.has(c)
  return {
    recurring_billing: has('installments') || op === 'booking_services' ? 'REQUIRED' : 'OPTIONAL',
    dynamic_pricing:
      has('tiered_pricing') || op === 'wholesale_measurement' ? 'REQUIRED' : 'OPTIONAL',
    supplier_rfq:
      op === 'wholesale_measurement' || op === 'production_project_land' ? 'REQUIRED' : 'OPTIONAL',
    quality_rma:
      op === 'repair_ticket' || op === 'production_project_land' ? 'REQUIRED' : 'OPTIONAL',
    crm_loyalty: op === 'everyday_sales' || op === 'booking_services' ? 'REQUIRED' : 'OPTIONAL',
    dispatch_last_mile: op === 'transport_travel' ? 'REQUIRED' : 'OPTIONAL',
    wallet_store_credit: has('installments') || op === 'everyday_sales' ? 'REQUIRED' : 'OPTIONAL',
    asset_maintenance:
      op === 'repair_ticket' || op === 'transport_travel' ? 'REQUIRED' : 'OPTIONAL',
    compliance_vault:
      has('clinical_record') || has('pharmacy_prescription') || has('approval_gates')
        ? 'REQUIRED'
        : 'OPTIONAL',
    predictive_bi: 'OPTIONAL',
  }
}

function deriveEngagementEngines(
  _op: OperatorKey,
): Readonly<Record<string, EngagementEngineCellState>> {
  return {
    instant_inquiry: 'AVAILABLE_OFF_BY_DEFAULT',
    visual_approval: 'AVAILABLE_OFF_BY_DEFAULT',
    live_pulse: 'AVAILABLE_OFF_BY_DEFAULT',
    decision_guide: 'AVAILABLE_OFF_BY_DEFAULT',
    digital_passport: 'AVAILABLE_OFF_BY_DEFAULT',
    group_consultation: 'AVAILABLE_OFF_BY_DEFAULT',
    notify_me: 'AVAILABLE_OFF_BY_DEFAULT',
    confirmation_card: 'AVAILABLE_OFF_BY_DEFAULT',
    group_buying: 'AVAILABLE_OFF_BY_DEFAULT',
    peer_trade_network: 'AVAILABLE_OFF_BY_DEFAULT',
  }
}

export const INDUSTRY_PACKS: Readonly<Record<IndustryKey, IndustryPackDefinition>> =
  Object.fromEntries(
    INDUSTRY_KEYS.map((key) => {
      const profile = PROFILES[key]
      const op = INDUSTRY_OPERATOR[key]
      const syn = SYNONYMS[key]
      const exclusions = EXCLUSIONS[key] ?? []
      const defaults = [
        ...new Set([...profile.capabilities, ...profile.requestedCapabilities]),
      ].filter((c) => !exclusions.includes(c))
      const capSet = new Set(defaults)

      const pack: IndustryPackDefinition = {
        industry_key: key,
        synonyms_fa: syn.fa,
        synonyms_af: syn.af,
        synonyms_en: syn.en,
        dna_defaults: suggestedOperatingAnswersFor([key]),
        capability_defaults: defaults,
        capability_exclusions: exclusions,
        primary_action: OPERATOR_PRIMARY_ACTION[op],
        dashboard_widgets: profile.dashboard.slice(0, 6),
        accent_token: '--color-primary',
        print_templates: ['a4-standard', 'thermal-80mm'],
        landing_slug: `/features/${key}`,
        starter_pack: {
          coaPreset: op === 'value_trade' ? 'fx-metal-standard' : 'standard-sme',
          defaultUnits:
            op === 'wholesale_measurement'
              ? ['kg', 'm', 'pcs']
              : op === 'food_recipe'
                ? ['pcs', 'portion', 'kg']
                : ['pcs'],
        },
        demo_seed: {
          sampleItemsCount: 5,
          sampleCustomersCount: 3,
        },
        first_win_checklist: [
          `first_win.${key}.create_first_item`,
          `first_win.${key}.record_first_operation`,
          `first_win.${key}.verify_balance_or_stock`,
        ],
        erp_engines: deriveErpEngines(capSet, op),
        engagement_engines: deriveEngagementEngines(op),
      }
      return [key, pack]
    }),
  ) as Readonly<Record<IndustryKey, IndustryPackDefinition>>

export function getIndustryPack(key: IndustryKey): IndustryPackDefinition {
  return INDUSTRY_PACKS[key]
}

export function searchIndustryPacks(query: string): readonly IndustryPackDefinition[] {
  const q = query.trim().toLowerCase()
  if (!q) return Object.values(INDUSTRY_PACKS)
  return Object.values(INDUSTRY_PACKS).filter(
    (p) =>
      p.industry_key.toLowerCase().includes(q) ||
      p.synonyms_fa.some((s) => s.toLowerCase().includes(q)) ||
      p.synonyms_af.some((s) => s.toLowerCase().includes(q)) ||
      p.synonyms_en.some((s) => s.toLowerCase().includes(q)),
  )
}
