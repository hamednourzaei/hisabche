// ============================================
// packages/validation/src/schemas/public-experience-industries.ts
//
// Declarative Public Experience defaults across ALL 67 INDUSTRY_KEYS.
// Feature is OFF by default (`available_off` or `not_applicable`) until
// explicitly enabled by the workspace owner.
// ============================================

import type { IndustryKey } from './industry-profiles'
import type {
  BookingConfirmationMode,
  PublicExperienceArchetype,
  ShowcaseLayout,
  StockDisplayMode,
} from './public-experience'

export type PublicExperienceIndustryState = 'enabled_default' | 'available_off' | 'not_applicable'

export interface PublicExperienceIndustryProfile {
  readonly industryKey: IndustryKey
  readonly archetype: PublicExperienceArchetype
  readonly showcaseState: PublicExperienceIndustryState
  readonly bookingState: PublicExperienceIndustryState
  readonly defaultLayout: ShowcaseLayout
  readonly defaultStockDisplay: StockDisplayMode
  readonly defaultConfirmationMode: BookingConfirmationMode
  readonly complianceNotes: string
}

const showcaseFirst = (
  industryKey: IndustryKey,
  complianceNotes = 'Live inventory & price projection; cost/margin hidden',
): PublicExperienceIndustryProfile => ({
  industryKey,
  archetype: 'showcase_first',
  showcaseState: 'available_off',
  bookingState: 'not_applicable',
  defaultLayout: 'grid',
  defaultStockDisplay: 'status',
  defaultConfirmationMode: 'manual',
  complianceNotes,
})

const qrMenu = (industryKey: IndustryKey): PublicExperienceIndustryProfile => ({
  industryKey,
  archetype: 'qr_menu',
  showcaseState: 'available_off',
  bookingState: 'available_off',
  defaultLayout: 'menu',
  defaultStockDisplay: 'status',
  defaultConfirmationMode: 'manual',
  complianceNotes: 'QR menu layout; table-ready CTA without exposing costs',
})

const appointmentFirst = (
  industryKey: IndustryKey,
  complianceNotes = 'Slot-based public booking with manual/automatic approval',
): PublicExperienceIndustryProfile => ({
  industryKey,
  archetype: 'appointment_first',
  showcaseState: 'available_off',
  bookingState: 'available_off',
  defaultLayout: 'list',
  defaultStockDisplay: 'none',
  defaultConfirmationMode: 'manual',
  complianceNotes,
})

const capacityBooking = (industryKey: IndustryKey): PublicExperienceIndustryProfile => ({
  industryKey,
  archetype: 'capacity_booking',
  showcaseState: 'available_off',
  bookingState: 'available_off',
  defaultLayout: 'list',
  defaultStockDisplay: 'none',
  defaultConfirmationMode: 'manual',
  complianceNotes: 'Resource/bay capacity-aware booking via appointments_no_resource_overlap',
})

const quoteOnly = (industryKey: IndustryKey): PublicExperienceIndustryProfile => ({
  industryKey,
  archetype: 'quote_only',
  showcaseState: 'available_off',
  bookingState: 'not_applicable',
  defaultLayout: 'list',
  defaultStockDisplay: 'none',
  defaultConfirmationMode: 'manual',
  complianceNotes: 'Uses existing /inquire request flow; no time-slot booking',
})

const restricted = (
  industryKey: IndustryKey,
  complianceNotes: string,
): PublicExperienceIndustryProfile => ({
  industryKey,
  archetype: 'restricted',
  showcaseState: 'not_applicable',
  bookingState: 'not_applicable',
  defaultLayout: 'list',
  defaultStockDisplay: 'none',
  defaultConfirmationMode: 'manual',
  complianceNotes,
})

export const PUBLIC_EXPERIENCE_BY_INDUSTRY: Readonly<
  Record<IndustryKey, PublicExperienceIndustryProfile>
> = {
  retail: showcaseFirst('retail'),
  wholesale: showcaseFirst('wholesale'),
  grocery: showcaseFirst('grocery'),
  bakery: qrMenu('bakery'),
  butcher: showcaseFirst('butcher'),
  restaurant: qrMenu('restaurant'),
  cafe: qrMenu('cafe'),
  fruitVegetable: showcaseFirst('fruitVegetable'),
  dairy: showcaseFirst('dairy'),
  nuts: showcaseFirst('nuts'),
  spices: showcaseFirst('spices'),
  jewellery: showcaseFirst(
    'jewellery',
    'Includes weightGrams & purityKarat public metadata; never exposes buy_price',
  ),
  watches: showcaseFirst('watches'),
  currencyExchange: restricted(
    'currencyExchange',
    'FX compliance: public showcase & public booking disabled by policy',
  ),
  clothing: showcaseFirst('clothing'),
  fabric: showcaseFirst('fabric'),
  fabricRoll: showcaseFirst('fabricRoll'),
  shoes: showcaseFirst('shoes'),
  carpet: showcaseFirst('carpet'),
  tailoring: appointmentFirst('tailoring', 'Fitting appointments; body measurements stay private'),
  mobilePhones: showcaseFirst('mobilePhones'),
  computers: showcaseFirst('computers'),
  computerComponents: showcaseFirst('computerComponents'),
  electronics: showcaseFirst('electronics'),
  itServices: appointmentFirst('itServices'),
  hardware: showcaseFirst('hardware'),
  buildingMaterials: showcaseFirst('buildingMaterials'),
  paint: showcaseFirst('paint'),
  timber: quoteOnly('timber'),
  glass: quoteOnly('glass'),
  construction: quoteOnly('construction'),
  manufacturing: quoteOnly('manufacturing'),
  autoParts: showcaseFirst('autoParts'),
  carDealer: showcaseFirst('carDealer'),
  mechanic: capacityBooking('mechanic'),
  fuel: restricted('fuel', 'Regulated fuel sales: public showcase & booking disabled'),
  furniture: showcaseFirst('furniture'),
  kitchenware: showcaseFirst('kitchenware'),
  homeAppliances: showcaseFirst('homeAppliances'),
  stationery: showcaseFirst('stationery'),
  toys: showcaseFirst('toys'),
  giftShop: showcaseFirst('giftShop'),
  pharmacy: restricted(
    'pharmacy',
    'Prescription items strictly excluded from public showcases; clinical data stays private',
  ),
  cosmetics: showcaseFirst('cosmetics'),
  clinic: appointmentFirst(
    'clinic',
    'Minimal PII only (name + phone); zero medical/clinical records in public booking',
  ),
  barber: appointmentFirst('barber'),
  beautySalon: appointmentFirst('beautySalon'),
  optician: appointmentFirst('optician'),
  agriculture: quoteOnly('agriculture'),
  livestock: quoteOnly('livestock'),
  seedsFertilizer: showcaseFirst('seedsFertilizer'),
  flowers: showcaseFirst('flowers'),
  transport: quoteOnly('transport'),
  freightTransport: quoteOnly('freightTransport'),
  passengerTransport: quoteOnly('passengerTransport'),
  courier: quoteOnly('courier'),
  travelAgency: appointmentFirst('travelAgency'),
  realEstate: appointmentFirst('realEstate'),
  printing: quoteOnly('printing'),
  photography: appointmentFirst('photography'),
  education: appointmentFirst('education'),
  laundry: capacityBooking('laundry'),
  repairs: capacityBooking('repairs'),
  wedding: appointmentFirst('wedding'),
  security: quoteOnly('security'),
  consulting: appointmentFirst('consulting'),
  translation: appointmentFirst('translation'),
  other: quoteOnly('other'),
}
