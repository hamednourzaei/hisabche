'use client'

// ============================================
// packages/api/src/hooks/universal-core.ts
//
// React Query hooks for the Universal Business Core:
// Variants, Pack Barcodes, Serials, Metal Rates, Auto Fitments,
// Vehicles, Warranties, Returns, Deposits, Appointments,
// Agriculture, Freight, Courier, Delivery Notes.
//
// Follows all repo invariants:
// - asList for all collection endpoints
// - useAuthReady gating
// - proper query key families
// - typed payloads without `any`
// ============================================

import type { AdvanceDocument, AdvanceDocumentInput, AdvanceUsageState } from '@hisabche/validation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { asList } from '../lib/as-list'
import { apiClient, localRequest } from '../lib/client'
import { executionSiteFor } from '../lib/execution-site'
import { useIntentKey } from '../lib/intent-key'
import { useAuthReady } from './useAuthReady'
import { CALENDAR_QUERY_ROOT } from './calendar-query-key'
import { invoiceKeys } from './invoices'
import { paymentKeys } from './payments'
import { accountingKeys } from './accounting'
import { productKeys } from './products'

// ─── Query Key Families ──────────────────────────────────────────

export const universalCoreKeys = {
  all: ['universal-core'] as const,
  variants: (productId: string) => [...universalCoreKeys.all, 'variants', productId] as const,
  packBarcode: (barcode: string) => [...universalCoreKeys.all, 'pack-barcode', barcode] as const,
  serials: (productId: string) => [...universalCoreKeys.all, 'serials', productId] as const,
  metalRate: () => [...universalCoreKeys.all, 'metal-rate', 'latest'] as const,
  metalRateHistory: () => [...universalCoreKeys.all, 'metal-rate', 'history'] as const,
  goldOperations: () => [...universalCoreKeys.all, 'gold', 'operations'] as const,
  goldReport: () => [...universalCoreKeys.all, 'gold', 'report'] as const,
  goldReconciliations: () => [...universalCoreKeys.all, 'gold', 'reconciliations'] as const,
  fitments: (productId: string) => [...universalCoreKeys.all, 'fitments', productId] as const,
  vehicles: () => [...universalCoreKeys.all, 'vehicles'] as const,
  warranties: () => [...universalCoreKeys.all, 'warranties'] as const,
  returns: (invoiceId: string) => [...universalCoreKeys.all, 'returns', invoiceId] as const,
  deposits: (orderId: string) => [...universalCoreKeys.all, 'deposits', orderId] as const,
  customerDeposits: (customerId: string) =>
    [...universalCoreKeys.all, 'customer-deposits', customerId] as const,
  appointments: () => [...universalCoreKeys.all, 'appointments'] as const,
  crops: () => [...universalCoreKeys.all, 'crops'] as const,
  trips: () => [...universalCoreKeys.all, 'trips'] as const,
  courier: () => [...universalCoreKeys.all, 'courier'] as const,
  deliveryFleet: (onDate?: string) =>
    [...universalCoreKeys.all, 'delivery-fleet', onDate ?? 'today'] as const,
  deliveryNotes: (invoiceId?: string) =>
    [...universalCoreKeys.all, 'delivery-notes', invoiceId ?? 'all'] as const,
  packageCredits: (customerId?: string, productId?: string) =>
    [...universalCoreKeys.all, 'package-credits', customerId ?? 'all', productId ?? 'all'] as const,
  serviceDelivery: (filters?: Record<string, string | undefined>) =>
    [...universalCoreKeys.all, 'service-delivery', filters ?? {}] as const,
}

// ─── Types ───────────────────────────────────────────────────────

export interface ProductVariant {
  id: string
  templateProductId: string
  sku: string
  barcode?: string | null
  attributes: Array<{ name: string; value: string }>
  priceOverrideMinor?: number | null
  costOverrideMinor?: number | null
  isActive: boolean
}

export interface PackBarcodeResolved {
  productId: string
  barcode: string
  unitCode: string
  conversionFactor: number
  baseQuantity: number
}

export interface ProductSerialItem {
  id: string
  productId: string
  serialNumber: string
  status: 'in_stock' | 'sold' | 'defective' | 'returned'
  warehouseId?: string | null
  soldInvoiceId?: string | null
}

export interface MetalRateRecord {
  id: string
  rateDate: string
  rate24kMinorPerGram: number
  setBy?: string | null
  createdAt?: string | null
}

export interface GoldOperationRecord {
  id: string
  operation_type: 'second_hand_purchase' | 'melt_scrap'
  karat: number
  input_weight_mg: number
  recovered_pure_mg: number | null
  weight_loss_mg: number | null
  rate_24k_minor_per_gram: number
  gross_credit_minor: number | null
  deduction_bp: number | null
  net_credit_minor: number | null
  waste_cost_minor: number | null
  id_full_name: string | null
  note: string | null
  created_at: string
}

export interface GoldLocationReconciliationRecord {
  id: string
  location: 'showcase' | 'safe'
  karat: number
  system_weight_mg: number
  physical_counted_mg: number
  variance_mg: number
  note: string | null
  reconciled_at: string
}

export interface AutoFitmentRecord {
  id: string
  productId: string
  make: string
  model: string
  yearStart: number
  yearEnd: number
  notes?: string | null
}

export interface VehicleUnitRecord {
  id: string
  productId: string
  vin: string
  make: string
  model: string
  year: number
  colour: string
  odometer: number
  receivedDate: string
  basePurchaseCostMinor: number
  status: string
}

export interface WarrantyItem {
  id: string
  invoiceId: string
  productId: string
  serialNumber?: string | null
  startDate: string
  endDate: string
  warrantyMonths: number
  customerId?: string | null
}

export type ReturnRefundStatus = 'not_due' | 'pending' | 'partial' | 'refunded'

export interface InvoiceReturnDeductionRecord {
  reason: string
  mode: 'percent' | 'fixed'
  percent: number | null
  amountMinor: number
  note: string
}

export interface InvoiceReturnLineRecord {
  id: string
  originalLineId: string
  productId: string | null
  quantity: number
  restockChoice: 'restock' | 'scrap'
  reasonCode: string
  conditionCode: string | null
  subtotalMinor: number
  discountMinor: number
  taxMinor: number
  totalMinor: number
}

export interface InvoiceReturnRecord {
  id: string
  originalInvoiceId: string
  returnType: 'sale_return' | 'purchase_return'
  returnNumber: string
  returnDate: string
  reasonCode?: string | null
  notes?: string | null
  totalSubtotalMinor: number
  totalDiscountMinor: number
  totalTaxMinor: number
  /** What the shop kept (restocking fee, damage, agreed …), minor units. */
  deductionMinor?: number
  /** What the return CREDITS the customer: goods + tax - deductions, minor units. */
  grandTotalMinor: number
  /** Cash already paid back against the credit. */
  refundedMinor?: number
  /** Set aside for a refund that is being paid. */
  pendingRefundMinor?: number
  /** What can still be paid back in cash or by bank. */
  refundableMinor?: number
  refundStatus?: ReturnRefundStatus
  deductions?: InvoiceReturnDeductionRecord[]
  lines?: InvoiceReturnLineRecord[]
}

export interface CreateInvoiceReturnInput {
  returnType: 'sale_return' | 'purchase_return'
  returnNumber: string
  returnDate: string
  reasonCode?: string | undefined
  notes?: string | undefined
  deductions?: Array<{
    reason: string
    mode: 'percent' | 'fixed'
    percent?: number | undefined
    /** Major units of the invoice currency. */
    amount?: number | undefined
    note?: string | undefined
  }>
  lines: Array<{
    originalLineId: string
    quantity: number
    restockChoice?: 'restock' | 'scrap' | undefined
    reasonCode?: string | undefined
    conditionCode?: string | undefined
  }>
}

export interface RefundInvoiceReturnInput {
  /** Major units of the invoice currency. */
  amount: number
  method: 'cash' | 'bank'
  tillSessionId?: string | null | undefined
}

export interface OrderDepositRecord {
  id: string
  orderId: string
  customerId: string
  amountMinor: number
  paymentMethod?: string | null
  createdAt: string
}

/**
 * A deposit as the customer screen reads it: the row plus the balance the
 * database counts (`order_deposit_balance`), so what the screen shows is the
 * figure apply/refund will validate against.
 *
 * ⚠️ `currency: null` is UNKNOWN, not the books currency: the row predates the
 * column, so an amount cannot be converted and the action is refused.
 */
export interface CustomerDepositRecord {
  id: string
  orderId: string
  customerId: string | null
  supplierId?: string | null | undefined
  appliedInvoiceId?: string | null | undefined
  amountMinor: number
  appliedMinor: number
  refundedMinor: number
  remainingMinor: number
  currency: string | null
  paymentMethod: string
  postingStatus: string | null
  journalEntryId: string | null
  /** What the document is; absent from an older server or a device row = an order. */
  sourceType?: 'sales_order' | 'service_session' | 'pre_sale' | 'pre_purchase' | undefined
  /** advances-02: what was pre-sold / pre-bought. */
  note?: string | null | undefined
  /** advances-03: the priced lines it was taken for; null/absent without them. */
  document?: AdvanceDocument | null | undefined
  /**
   * WP-05: how much of the money was applied or refunded. Absent from an older
   * server; null = a figure could not be read.
   */
  usage?: AdvanceUsageState | null | undefined
  status: 'pending_posting' | 'posting_unknown' | 'available' | 'partially_used' | 'fully_used'
  /** True while a change to this deposit is still waiting in the device's outbox. */
  pendingSync: boolean
  createdAt: string
}

/** What apply/refund answer: the movement and the balance after it. */
export interface DepositMovementResult {
  replayed: boolean
  depositId: string
  amountMinor: number
  currency: string
  paymentId: string
  journalEntryId: string | null
  balance: {
    amountMinor: number
    appliedMinor: number
    refundedMinor: number
    remainingMinor: number
  }
}

export interface AppointmentRecord {
  id: string
  customerId: string
  staffEmployeeId: string
  serviceProductId: string
  startTime: string
  endTime: string
  notes?: string | null
}

export interface CropCycleRecord {
  id: string
  landUnitId: string
  cropName: string
  plantingDate: string
  expectedHarvestDate?: string | null
}

export interface FreightTripRecord {
  id: string
  origin: string
  destination: string
  startDate: string
  vehicleAssetId?: string | null
  driverEmployeeId?: string | null
}

export interface CourierDeliveryRecord {
  id: string
  trackingNumber: string
  customerName: string
  destinationAddress: string
  codAmountMinor?: number | null
  status: string
  driverEmployeeId?: string | null
  vehicleId?: string | null
  plannedOn?: string | null
  codStage?: string | null
  codCollectedMinor?: number | null
  codShortfallMinor?: number | null
  podMethod?: string | null
  podRecipientName?: string | null
  podRecordedAt?: string | null
  failureReason?: string | null
  attemptCount?: number | null
}

export interface DeliveryVehicleRecord {
  id: string
  name: string
  plateNumber?: string | null
  assetId?: string | null
  capacityParcels?: number | null
  active: boolean
  lastServiceOn?: string | null
  nextServiceDueOn?: string | null
  odometerKm?: number | null
  notes?: string | null
  serviceState?: 'ok' | 'due_soon' | 'overdue' | 'unknown'
  assignedOnDate?: number
}

export interface DeliveryNoteRecord {
  id: string
  invoiceId: string
  noteNumber: string
  deliveryDate: string
  carrierNotes?: string | null
}

// ─── 1. Product Variants (G-05) ──────────────────────────────────

export function useProductVariants(productId: string | undefined) {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.variants(productId ?? ''),
    queryFn: async () => {
      const { data } = await apiClient.get<{ data?: ProductVariant[] }>(
        `/products/${productId}/variants`,
      )
      return asList<ProductVariant>(data?.data, `/products/${productId}/variants`)
    },
    enabled: authReady && Boolean(productId),
  })
}

export function useCreateProductVariant(productId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      sku: string
      barcode?: string | undefined
      attributes: Array<{ name: string; value: string }>
      priceOverrideMinor?: number | undefined
      costOverrideMinor?: number | undefined
    }) => {
      const { data } = await apiClient.post<{ data: ProductVariant }>(
        `/products/${productId}/variants`,
        input,
      )
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.variants(productId) })
    },
  })
}

// ─── 4. Metal Rates (G-13) ───────────────────────────────────────

function normalizeMetalRate(
  raw: Record<string, unknown> | null | undefined,
): MetalRateRecord | null {
  if (!raw || typeof raw !== 'object') return null
  return {
    id: String(raw.id ?? ''),
    rateDate: String(raw.rateDate ?? raw.rate_date ?? ''),
    rate24kMinorPerGram: Number(raw.rate24kMinorPerGram ?? raw.rate_24k_minor_per_gram ?? 0),
    setBy: (raw.setBy ?? raw.set_by ?? null) as string | null,
    createdAt: (raw.createdAt ?? raw.created_at ?? null) as string | null,
  }
}

export function useLatestMetalRate() {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.metalRate(),
    queryFn: async () => {
      const { data } = await apiClient.get<{ data: Record<string, unknown> | null }>(
        '/metal-rates/latest',
      )
      return normalizeMetalRate(data.data)
    },
    enabled: authReady,
  })
}

export function useMetalRateHistory() {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.metalRateHistory(),
    queryFn: async () => {
      const { data } = await apiClient.get<{ data?: Record<string, unknown>[] }>('/metal-rates')
      return asList<Record<string, unknown>>(data?.data, '/metal-rates')
        .map((row) => normalizeMetalRate(row))
        .filter((row): row is MetalRateRecord => row !== null)
    },
    enabled: authReady,
  })
}

export function useRecordMetalRate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { rateDate: string; rate24kMinorPerGram: number }) => {
      const { data } = await apiClient.post<{ data: Record<string, unknown> }>(
        '/metal-rates',
        input,
      )
      return normalizeMetalRate(data.data)!
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: universalCoreKeys.metalRate() })
      void queryClient.invalidateQueries({ queryKey: universalCoreKeys.metalRateHistory() })
    },
  })
}

export function useGoldOperations() {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.goldOperations(),
    queryFn: async () => {
      const { data } = await apiClient.get<{
        data?: { ready?: boolean; operations?: GoldOperationRecord[] }
      }>('/gold/operations')
      return {
        ready: data?.data?.ready !== false,
        operations: asList<GoldOperationRecord>(data?.data?.operations, '/gold/operations'),
      }
    },
    enabled: authReady,
  })
}

/** One karat's line of the gold weight/value report (see summarizeGoldReportByKarat). */
export interface GoldReportKaratRow {
  karat: number
  grossWeightMg: number | null
  netWeightMg: number
  revenueMinor: number | null
  costMinor: number | null
  makingChargeProfitMinor: number
  profitMinor: number | null
  secondHandTotalMinor: number
  operationCount: number
}

export interface GoldReportGroup {
  currency: string
  rows: GoldReportKaratRow[]
}

export function useGoldReport() {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.goldReport(),
    queryFn: async () => {
      const { data } = await apiClient.get<{
        data?: { ready?: boolean; baseCurrency?: string; groups?: GoldReportGroup[] }
      }>('/gold/report')
      return {
        ready: data?.data?.ready !== false,
        baseCurrency: data?.data?.baseCurrency ?? '',
        groups: asList<GoldReportGroup>(data?.data?.groups, '/gold/report'),
      }
    },
    enabled: authReady,
  })
}

export function useRecordSecondHandGoldPurchase() {
  const queryClient = useQueryClient()
  const intentKey = useIntentKey('gold-purchase')
  return useMutation({
    mutationFn: async (input: {
      karat: 24 | 22 | 21 | 18 | 14 | 9
      scrapWeightMg: number
      deductionBp?: number
      kycThresholdMinor?: number | null
      customerId?: string | null
      identity?: {
        fullName: string
        idType: 'national_id' | 'passport' | 'driving_licence' | 'other'
        idNumber: string
      } | null
      note?: string
    }) => {
      const { data } = await apiClient.post<{ data: GoldOperationRecord }>(
        '/gold/second-hand-purchase',
        input,
        { headers: { 'Idempotency-Key': intentKey.current() } },
      )
      return data.data
    },
    onSuccess: () => {
      intentKey.settle()
      void queryClient.invalidateQueries({ queryKey: universalCoreKeys.goldOperations() })
    },
  })
}

export function useRecordGoldMeltScrap() {
  const queryClient = useQueryClient()
  const intentKey = useIntentKey('gold-melt')
  return useMutation({
    mutationFn: async (input: {
      karat: 24 | 22 | 21 | 18 | 14 | 9
      inputWeightMg: number
      recoveredPureMg: number
      note?: string
    }) => {
      const { data } = await apiClient.post<{ data: GoldOperationRecord }>(
        '/gold/melt-scrap',
        input,
        { headers: { 'Idempotency-Key': intentKey.current() } },
      )
      return data.data
    },
    onSuccess: () => {
      intentKey.settle()
      void queryClient.invalidateQueries({ queryKey: universalCoreKeys.goldOperations() })
    },
  })
}

export function useGoldReconciliations() {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.goldReconciliations(),
    queryFn: async () => {
      const { data } = await apiClient.get<{
        data?: { ready?: boolean; reconciliations?: GoldLocationReconciliationRecord[] }
      }>('/gold/reconciliations')
      return {
        ready: data?.data?.ready !== false,
        reconciliations: asList<GoldLocationReconciliationRecord>(
          data?.data?.reconciliations,
          '/gold/reconciliations',
        ),
      }
    },
    enabled: authReady,
  })
}

export function useReconcileGoldLocation() {
  const queryClient = useQueryClient()
  const intentKey = useIntentKey('gold-reconcile')
  return useMutation({
    mutationFn: async (input: {
      location: 'showcase' | 'safe'
      karat: 24 | 22 | 21 | 18 | 14 | 9
      systemWeightMg: number
      physicalCountedMg: number
      note?: string
    }) => {
      const { data } = await apiClient.post<{ data: GoldLocationReconciliationRecord }>(
        '/gold/reconciliations',
        input,
        { headers: { 'Idempotency-Key': intentKey.current() } },
      )
      return data.data
    },
    onSuccess: () => {
      intentKey.settle()
      void queryClient.invalidateQueries({ queryKey: universalCoreKeys.goldReconciliations() })
    },
  })
}

// ─── 5. Auto Fitments (G-15) ─────────────────────────────────────

export function useProductFitments(productId: string | undefined) {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.fitments(productId ?? ''),
    queryFn: async () => {
      const { data } = await apiClient.get<{ data?: AutoFitmentRecord[] }>(
        `/products/${productId}/fitments`,
      )
      return asList<AutoFitmentRecord>(data?.data, `/products/${productId}/fitments`)
    },
    enabled: authReady && Boolean(productId),
  })
}

export function useAddProductFitment(productId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      make: string
      model: string
      yearStart: number
      yearEnd: number
      notes?: string | undefined
    }) => {
      const { data } = await apiClient.post<{ data: AutoFitmentRecord }>(
        `/products/${productId}/fitments`,
        input,
      )
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.fitments(productId) })
    },
  })
}

// ─── 6. Vehicles (G-14) ──────────────────────────────────────────

export function useVehicles() {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.vehicles(),
    queryFn: async () => {
      const { data } = await apiClient.get<{ data?: VehicleUnitRecord[] }>('/vehicles')
      return asList<VehicleUnitRecord>(data?.data, '/vehicles')
    },
    enabled: authReady,
  })
}

export function useCreateVehicle() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      productId: string
      vin: string
      make: string
      model: string
      year: number
      colour: string
      odometer: number
      receivedDate: string
      basePurchaseCostMinor: number
    }) => {
      const { data } = await apiClient.post<{ data: VehicleUnitRecord }>('/vehicles', input)
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.vehicles() })
    },
  })
}

// ─── 7. Warranties (G-11) ────────────────────────────────────────

export function useWarranties() {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.warranties(),
    queryFn: async () => {
      const { data } = await apiClient.get<{ data?: WarrantyItem[] }>('/warranties')
      return asList<WarrantyItem>(data?.data, '/warranties')
    },
    enabled: authReady,
  })
}

export function useRegisterWarranty() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      invoiceId: string
      productId: string
      serialNumber?: string | undefined
      startDate: string
      warrantyMonths: number
      customerId?: string | undefined
    }) => {
      const { data } = await apiClient.post<{ data: WarrantyItem }>('/warranties', input)
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.warranties() })
    },
  })
}

// ─── 8. Invoice Returns (G-12) ───────────────────────────────────

export function useInvoiceReturns(invoiceId: string | undefined) {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.returns(invoiceId ?? ''),
    queryFn: async () => {
      const { data } = await apiClient.get<{ data?: InvoiceReturnRecord[] }>(
        `/invoices/${invoiceId}/returns`,
      )
      return asList<InvoiceReturnRecord>(data?.data, `/invoices/${invoiceId}/returns`)
    },
    enabled: authReady && Boolean(invoiceId),
  })
}

export function useCreateInvoiceReturn(invoiceId: string) {
  const queryClient = useQueryClient()
  // The same key while the same return is retried after a lost response: the server then answers
  // with the return it already made instead of refusing the second as «already returned».
  const intent = useIntentKey('ret')
  return useMutation({
    mutationFn: async (input: CreateInvoiceReturnInput) => {
      const { data } = await apiClient.post<{ data: InvoiceReturnRecord }>(
        `/invoices/${invoiceId}/returns`,
        input,
        { headers: { 'Idempotency-Key': intent.current() } },
      )
      return data.data
    },
    onError: (error) => intent.settle(error),
    onSuccess: () => {
      intent.settle()
      invalidateAfterReturn(queryClient, invoiceId)
    },
  })
}

/** Money paid back against a return — its own event, recorded by the payment core. */
export function useRefundInvoiceReturn(invoiceId: string) {
  const queryClient = useQueryClient()
  // Money out: a retry after a timeout must be the SAME refund, never a second one.
  const intent = useIntentKey('refund')
  return useMutation({
    // The return is named when the refund is paid: the return that a form has just created
    // does not exist yet when the hook is mounted.
    mutationFn: async ({ returnId, ...body }: RefundInvoiceReturnInput & { returnId: string }) => {
      const { data } = await apiClient.post<{
        data: { refundId: string; paymentId: string; amountMinor: number }
      }>(`/invoices/${invoiceId}/returns/${returnId}/refunds`, body, {
        headers: { 'Idempotency-Key': intent.current() },
      })
      return data.data
    },
    onError: (error) => intent.settle(error),
    onSuccess: () => {
      intent.settle()
      invalidateAfterReturn(queryClient, invoiceId)
    },
  })
}

// The invoice page, the party balance, the books, the till and the dashboard all move with a
// return and with the cash paid back for it.
function invalidateAfterReturn(queryClient: ReturnType<typeof useQueryClient>, invoiceId: string) {
  queryClient.invalidateQueries({ queryKey: universalCoreKeys.returns(invoiceId) })
  queryClient.invalidateQueries({ queryKey: invoiceKeys.all })
  queryClient.invalidateQueries({ queryKey: paymentKeys.all })
  queryClient.invalidateQueries({ queryKey: productKeys.all })
  queryClient.invalidateQueries({ queryKey: ['invoice-related'] })
  queryClient.invalidateQueries({ queryKey: ['customers'] })
  queryClient.invalidateQueries({ queryKey: ['ledger'] })
  queryClient.invalidateQueries({ queryKey: ['dashboard'] })
}

// ─── 9. Order Deposits (G-17) ────────────────────────────────────

export function useOrderDeposits(orderId: string | undefined) {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.deposits(orderId ?? ''),
    queryFn: async () => {
      const { data } = await apiClient.get<{ data?: OrderDepositRecord[] }>(
        `/orders/${orderId}/deposits`,
      )
      return asList<OrderDepositRecord>(data?.data, `/orders/${orderId}/deposits`)
    },
    enabled: authReady && Boolean(orderId),
  })
}

export function useCreateOrderDeposit(orderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      customerId: string
      amountMinor: number
      paymentMethod?: string | undefined
      /** V54 5.4: `service_session` = a booking deposit; `orderId` is then the session. */
      sourceType?: 'sales_order' | 'service_session' | undefined
    }) => {
      const { data } = await apiClient.post<{ data: OrderDepositRecord }>(
        `/orders/${orderId}/deposits`,
        input,
      )
      return data.data
    },
    onSuccess: (_result, input) => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.deposits(orderId) })
      queryClient.invalidateQueries({
        queryKey: universalCoreKeys.customerDeposits(input.customerId),
      })
    },
  })
}

// ─── advances-02: پیش‌فروش / پیش‌خرید ─────────────────────────────

export type AdvanceKind = 'pre_sale' | 'pre_purchase'

/** Every pre-sale (or pre-purchase) of the workspace, with what is left of each. */
export function useAdvances(kind: AdvanceKind) {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: [...universalCoreKeys.all, 'advances', kind] as const,
    queryFn: async () => {
      const { data } = await apiClient.get<{ data?: CustomerDepositRecord[] }>('/advances', {
        params: { kind },
      })
      return asList<CustomerDepositRecord>(data?.data, '/advances')
    },
    enabled: authReady,
  })
}

export function useCreateAdvance() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      /** Made once per filled form: a retried tap is the same advance. A uuid. */
      id?: string | undefined
      kind: AdvanceKind
      partyId: string
      amountMinor: number
      paymentMethod?: string | undefined
      date?: string | undefined
      note?: string | undefined
      /** advances-03: the lines from the invoice builder; the server prices them. */
      document?: AdvanceDocumentInput | undefined
    }) => {
      const { data } = await apiClient.post<{ data: OrderDepositRecord }>('/advances', input)
      return data.data
    },
    onSuccess: (_result, input) => {
      queryClient.invalidateQueries({ queryKey: [...universalCoreKeys.all, 'advances'] })
      queryClient.invalidateQueries({
        queryKey: universalCoreKeys.customerDeposits(input.partyId),
      })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['invoices'] })
    },
  })
}

export function useFinalizeAdvance() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (advanceId: string) => {
      const { data } = await apiClient.post<{
        data: { invoice: unknown; advance: OrderDepositRecord }
      }>(`/advances/${advanceId}/finalize`)
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...universalCoreKeys.all, 'advances'] })
      queryClient.invalidateQueries({ queryKey: ['invoices'] })
      queryClient.invalidateQueries({ queryKey: ['payments'] })
      queryClient.invalidateQueries({ queryKey: ['customers'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

/** Every deposit this customer paid, with what is left of each. */
export function useCustomerDeposits(customerId: string | undefined) {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.customerDeposits(customerId ?? ''),
    queryFn: async () => {
      const { data } = await apiClient.get<{ data?: CustomerDepositRecord[] }>(
        `/customers/${customerId}/deposits`,
      )
      return asList<CustomerDepositRecord>(data?.data, `/customers/${customerId}/deposits`)
    },
    enabled: authReady && Boolean(customerId),
  })
}

/**
 * Apply part of a deposit to a final invoice.
 *
 * The key travels in the BODY (the server's contract): the same key on a retry
 * returns the first application instead of settling the invoice twice, and the
 * same key with another amount is refused as a conflict.
 */
export function useApplyOrderDeposit() {
  const queryClient = useQueryClient()
  const intent = useIntentKey('dep_apply')
  return useMutation({
    mutationFn: async (input: {
      orderId: string
      depositId: string
      customerId: string
      invoiceId: string
      amountMinor: number
      date?: string | undefined
    }) => {
      const { data } = await apiClient.post<{ data: DepositMovementResult }>(
        `/orders/${input.orderId}/deposits/${input.depositId}/apply`,
        {
          invoiceId: input.invoiceId,
          amountMinor: input.amountMinor,
          idempotencyKey: intent.current(),
          ...(input.date ? { date: input.date } : {}),
        },
      )
      return data.data
    },
    onError: (error) => intent.settle(error),
    onSuccess: (result, input) => {
      intent.settle()
      invalidateAfterDeposit(queryClient, input.orderId, input.customerId)
      return result
    },
  })
}

/**
 * Give part (or all) of an unused deposit back.
 *
 * Money OUT: the reason is mandatory and trimmed here as well as on the
 * server — an empty explanation is refused before a request is wasted, and the
 * server refuses it again if the screen ever stops doing so.
 */
export function useRefundOrderDeposit() {
  const queryClient = useQueryClient()
  const intent = useIntentKey('dep_refund')
  return useMutation({
    mutationFn: async (input: {
      orderId: string
      depositId: string
      customerId: string
      amountMinor: number
      reason: string
      method?: string | undefined
      date?: string | undefined
    }) => {
      const { data } = await apiClient.post<{ data: DepositMovementResult }>(
        `/orders/${input.orderId}/deposits/${input.depositId}/refund`,
        {
          amountMinor: input.amountMinor,
          reason: input.reason.trim(),
          idempotencyKey: intent.current(),
          ...(input.method ? { method: input.method } : {}),
          ...(input.date ? { date: input.date } : {}),
        },
      )
      return data.data
    },
    onError: (error) => intent.settle(error),
    onSuccess: (result, input) => {
      intent.settle()
      invalidateAfterDeposit(queryClient, input.orderId, input.customerId)
      return result
    },
  })
}

/**
 * Re-book the receipt of a deposit recorded while the chart of accounts could
 * not express it. Idempotent on the server: an already-booked deposit returns
 * its entry and writes nothing.
 */
export function usePostOrderDepositReceipt() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { orderId: string; depositId: string; customerId: string }) => {
      const { data } = await apiClient.post<{ data: OrderDepositRecord }>(
        `/orders/${input.orderId}/deposits/${input.depositId}/post`,
        {},
      )
      return data.data
    },
    onSuccess: (_result, input) => {
      invalidateAfterDeposit(queryClient, input.orderId, input.customerId)
    },
  })
}

// A deposit that moves changes the invoice it settled, the customer's balance,
// the books and the dashboard — all four, or the next screen contradicts this one.
function invalidateAfterDeposit(
  queryClient: ReturnType<typeof useQueryClient>,
  orderId: string,
  customerId: string,
) {
  // Pre-sale / pre-purchase lists and the journal show what was just booked.
  queryClient.invalidateQueries({ queryKey: [...universalCoreKeys.all, 'advances'] })
  queryClient.invalidateQueries({ queryKey: accountingKeys.all })
  queryClient.invalidateQueries({ queryKey: universalCoreKeys.deposits(orderId) })
  queryClient.invalidateQueries({ queryKey: universalCoreKeys.customerDeposits(customerId) })
  queryClient.invalidateQueries({ queryKey: invoiceKeys.all })
  queryClient.invalidateQueries({ queryKey: paymentKeys.all })
  queryClient.invalidateQueries({ queryKey: ['invoice-related'] })
  queryClient.invalidateQueries({ queryKey: ['customers'] })
  queryClient.invalidateQueries({ queryKey: ['ledger'] })
  queryClient.invalidateQueries({ queryKey: ['dashboard'] })
}

// ─── 10. Appointments (G-17) ────────────────────────────────────

export function useAppointments() {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.appointments(),
    queryFn: async () => {
      const { data } = await apiClient.get<{ data?: AppointmentRecord[] }>('/appointments')
      return asList<AppointmentRecord>(data?.data, '/appointments')
    },
    enabled: authReady,
  })
}

export function useCreateAppointment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      customerId: string
      /** Omitted for a solo teacher/translator: the owner is the only staff. */
      staffEmployeeId?: string | undefined
      serviceProductId: string
      startTime: string
      endTime: string
      notes?: string | undefined
      /** Keep a solo booking that shares its hour (group class) — after a warning. */
      allowOverlap?: boolean | undefined
    }) => {
      // Offline-capable (5 Dec 2026): on a device the booking is written by the
      // local engine and queued with its own id (local-engine routes/appointments.ts).
      if (executionSiteFor('invoice.create') === 'device') {
        const local = await localRequest<{ data: AppointmentRecord }>(
          'POST',
          '/appointments',
          input,
        )
        if (local) return local.data
      }
      const { data } = await apiClient.post<{ data: AppointmentRecord }>('/appointments', input)
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.appointments() })
      queryClient.invalidateQueries({ queryKey: CALENDAR_QUERY_ROOT })
    },
  })
}

// ─── Classes: private/group, online link, weekly series, attendance (5 Dec 2026)

export interface ClassParticipantRecord {
  /** Null for a booking made before class-sessions-01 that was never marked. */
  id: string | null
  customerId: string
  customerName: string
  attendance: 'expected' | 'present' | 'absent' | 'excused'
  invoiceId: string | null
  markedAt: string | null
  /** The student's invoice for this session: total and what is paid; null = none. */
  invoice?: { total: number; paid: number; currency: string | null; status: string | null } | null
}

export interface ClassSessionRecord {
  classKind: 'private' | 'group' | null
  /** http(s) only — the server refuses any other scheme. */
  meetingUrl: string | null
  capacity: number | null
  recurrenceGroupId: string | null
  /** This session's start, so «from this one on» needs no second read. */
  startTime?: string | undefined
}

/** Cancel every live session of a weekly series from `from` on. */
export function useCancelClassSeries() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { groupId: string; from: string }) => {
      const { data } = await apiClient.post<{ data: { cancelled: number } }>(
        `/appointments/series/${input.groupId}/cancel`,
        { from: input.from },
      )
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.appointments() })
      queryClient.invalidateQueries({ queryKey: CALENDAR_QUERY_ROOT })
    },
  })
}

/** Move every live session of a weekly series from `from` on by `minutes`, all or none. */
export function useShiftClassSeries() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      groupId: string
      from: string
      minutes: number
      allowOverlap?: boolean | undefined
    }) => {
      const { data } = await apiClient.post<{ data: { moved: number } }>(
        `/appointments/series/${input.groupId}/shift`,
        {
          from: input.from,
          minutes: input.minutes,
          ...(input.allowOverlap ? { allowOverlap: true } : {}),
        },
      )
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.appointments() })
      queryClient.invalidateQueries({ queryKey: CALENDAR_QUERY_ROOT })
    },
  })
}

export function useCreateClassSessions() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      classKind: 'private' | 'group'
      customerIds: string[]
      serviceProductId: string
      staffEmployeeId?: string | undefined
      startTime: string
      endTime: string
      repeatWeeks?: number | undefined
      meetingUrl?: string | undefined
      capacity?: number | undefined
      notes?: string | undefined
      allowOverlap?: boolean | undefined
    }) => {
      const { data } = await apiClient.post<{
        data: { recurrenceGroupId: string | null; appointmentIds: string[] }
      }>('/appointments/classes', input)
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.appointments() })
      queryClient.invalidateQueries({ queryKey: CALENDAR_QUERY_ROOT })
    },
  })
}

const classParticipantsKey = (appointmentId: string) =>
  ['appointments', 'participants', appointmentId] as const

export function useClassParticipants(appointmentId: string | null | undefined) {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: classParticipantsKey(appointmentId ?? ''),
    queryFn: async () => {
      type Answer = { data: ClassParticipantRecord[]; session?: ClassSessionRecord | undefined }
      let data: Answer
      try {
        data = (await apiClient.get<Answer>(`/appointments/${appointmentId}/participants`)).data
      } catch (error) {
        // No network on a device: the students it holds (pulled, appointments-sync-02).
        const local =
          (error as { code?: string }).code === 'NETWORK_ERROR' &&
          executionSiteFor('invoice.create') === 'device'
            ? await localRequest<Answer>('GET', `/appointments/${appointmentId}/participants`)
            : null
        if (!local) throw error
        data = local
      }
      const session: ClassSessionRecord = data.session ?? {
        classKind: null,
        meetingUrl: null,
        capacity: null,
        recurrenceGroupId: null,
      }
      return { participants: asList<ClassParticipantRecord>(data.data), session }
    },
    enabled: authReady && Boolean(appointmentId),
    staleTime: 30_000,
  })
}

export function useAddClassParticipant(appointmentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (customerId: string) => {
      const { data } = await apiClient.post<{ data: ClassParticipantRecord[] }>(
        `/appointments/${appointmentId}/participants`,
        { customerId },
      )
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: classParticipantsKey(appointmentId) })
    },
  })
}

export function useMarkClassAttendance(appointmentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      customerId: string
      attendance: 'present' | 'absent' | 'excused'
    }) => {
      type Answer = {
        data: {
          participant: ClassParticipantRecord
          invoiceId: string | null
          /** PENDING_SYNC = marked on the device; the server invoices at sync. */
          invoiceRefusal: string | null
        }
      }
      const path = `/appointments/${appointmentId}/participants/${input.customerId}/attendance`
      try {
        // Online first: the server issues the student's invoice right away.
        const { data } = await apiClient.put<Answer>(path, { attendance: input.attendance })
        return data.data
      } catch (error) {
        // No network on a device: marked there and queued (appointments-sync-02).
        const local =
          (error as { code?: string }).code === 'NETWORK_ERROR' &&
          executionSiteFor('invoice.create') === 'device'
            ? await localRequest<Answer>('PUT', path, { attendance: input.attendance })
            : null
        if (!local) throw error
        return local.data
      }
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: classParticipantsKey(appointmentId) })
      // A present student was invoiced: every money figure moved.
      if (result.invoiceId) queryClient.invalidateQueries({ queryKey: invoiceKeys.all })
    },
  })
}

// ─── 11. Agriculture (G-17) ─────────────────────────────────────

export function useCropCycles(options?: { enabled?: boolean }) {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.crops(),
    queryFn: async () => {
      if (executionSiteFor('invoice.create') === 'device') {
        const res = await localRequest<{ data?: CropCycleRecord[] }>(
          'GET',
          '/local-ops/crop-cycles',
        )
        return asList<CropCycleRecord>(res?.data ?? res, '/local-ops/crop-cycles')
      }
      const { data } = await apiClient.get<{ data?: CropCycleRecord[] }>('/agriculture/crops')
      return asList<CropCycleRecord>(data?.data, '/agriculture/crops')
    },
    enabled: authReady && options?.enabled !== false,
  })
}

export function useCreateCropCycle() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      landUnitId: string
      cropName: string
      plantingDate: string
      expectedHarvestDate?: string | undefined
    }) => {
      if (executionSiteFor('invoice.create') === 'device') {
        const res = await localRequest<{ data?: CropCycleRecord }>(
          'POST',
          '/local-ops/crop-cycles',
          input,
        )
        return (res?.data ?? res) as CropCycleRecord
      }
      const { data } = await apiClient.post<{ data: CropCycleRecord }>('/agriculture/crops', input)
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.crops() })
    },
  })
}

// ─── 12. Freight Trips (G-14) ───────────────────────────────────

export function useFreightTrips() {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.trips(),
    queryFn: async () => {
      const { data } = await apiClient.get<{ data?: FreightTripRecord[] }>('/transport/trips')
      return asList<FreightTripRecord>(data?.data, '/transport/trips')
    },
    enabled: authReady,
  })
}

export function useCreateFreightTrip() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      origin: string
      destination: string
      startDate: string
      vehicleAssetId?: string | undefined
      driverEmployeeId?: string | undefined
    }) => {
      const { data } = await apiClient.post<{ data: FreightTripRecord }>('/transport/trips', input)
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.trips() })
    },
  })
}

// ─── 13. Courier (G-14) ─────────────────────────────────────────

export function useCourierDeliveries() {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.courier(),
    queryFn: async () => {
      const { data } = await apiClient.get<{ data?: CourierDeliveryRecord[] }>(
        '/deliveries/courier',
      )
      return asList<CourierDeliveryRecord>(data?.data, '/deliveries/courier')
    },
    enabled: authReady,
  })
}

export function useCreateCourierDelivery() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      trackingNumber: string
      customerName: string
      destinationAddress: string
      codAmountMinor?: number | undefined
      driverEmployeeId?: string | undefined
    }) => {
      const { data } = await apiClient.post<{ data: CourierDeliveryRecord }>(
        '/deliveries/courier',
        input,
      )
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.courier() })
    },
  })
}

export function useProgressCourierCod() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (deliveryId: string) => {
      const { data } = await apiClient.post<{ data: CourierDeliveryRecord }>(
        `/deliveries/courier/${deliveryId}/progress-cod`,
        {},
      )
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.courier() })
    },
  })
}

// ─── 13b. Fleet, Dispatch & Closing (WP-19) ────────────────────

export function useDeliveryFleet(onDate?: string) {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.deliveryFleet(onDate),
    queryFn: async () => {
      const { data } = await apiClient.get<{ data?: DeliveryVehicleRecord[] }>(
        '/deliveries/fleet',
        { params: onDate ? { onDate } : undefined },
      )
      return asList<DeliveryVehicleRecord>(data?.data, '/deliveries/fleet')
    },
    enabled: authReady,
  })
}

export function useCreateDeliveryVehicle() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      name: string
      plateNumber?: string | undefined
      assetId?: string | undefined
      capacityParcels?: number | undefined
      nextServiceDueOn?: string | undefined
      odometerKm?: number | undefined
      notes?: string | undefined
    }) => {
      const { data } = await apiClient.post<{ data: DeliveryVehicleRecord }>(
        '/deliveries/fleet',
        input,
      )
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.deliveryFleet() })
    },
  })
}

export function useRecordVehicleService() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      vehicleId,
      ...input
    }: {
      vehicleId: string
      serviceOn: string
      nextServiceDueOn?: string | undefined
      odometerKm?: number | undefined
      notes?: string | undefined
    }) => {
      const { data } = await apiClient.post<{ data: DeliveryVehicleRecord }>(
        `/deliveries/fleet/${vehicleId}/service`,
        input,
      )
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.deliveryFleet() })
    },
  })
}

export function useAssignCourierDelivery() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      deliveryId,
      ...input
    }: {
      deliveryId: string
      vehicleId?: string | undefined
      driverEmployeeId?: string | undefined
      plannedOn: string
    }) => {
      const { data } = await apiClient.post<{ data: CourierDeliveryRecord }>(
        `/deliveries/courier/${deliveryId}/assign`,
        input,
      )
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.courier() })
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.deliveryFleet() })
    },
  })
}

export function useCloseCourierDelivery() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      deliveryId,
      ...input
    }: {
      deliveryId: string
    } & (
      | {
          outcome: 'delivered'
          pod: {
            method: 'signature' | 'photo' | 'code'
            recipientName: string
            code?: string | undefined
            photoRef?: string | undefined
            capturedAt?: string | undefined
            notes?: string | undefined
          }
          collectedMinor?: number | undefined
        }
      | { outcome: 'failed'; failureReason: string }
    )) => {
      const { data } = await apiClient.post<{ data: CourierDeliveryRecord }>(
        `/deliveries/courier/${deliveryId}/close`,
        input,
      )
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.courier() })
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.deliveryFleet() })
    },
  })
}

// ─── 14. Delivery Notes (G-14) ──────────────────────────────────

export function useDeliveryNotes(invoiceId?: string) {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.deliveryNotes(invoiceId),
    queryFn: async () => {
      const { data } = await apiClient.get<{ data?: DeliveryNoteRecord[] }>('/deliveries/notes', {
        params: invoiceId ? { invoiceId } : undefined,
      })
      return asList<DeliveryNoteRecord>(data?.data, '/deliveries/notes')
    },
    enabled: authReady,
  })
}

export function useCreateDeliveryNote() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      invoiceId: string
      noteNumber: string
      deliveryDate: string
      carrierNotes?: string | undefined
      lines: Array<{ lineId: string; quantity: number }>
    }) => {
      const { data } = await apiClient.post<{ data: DeliveryNoteRecord }>(
        '/deliveries/notes',
        input,
      )
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.deliveryNotes() })
    },
  })
}

export function useRecordDeliveryPod() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      noteId,
      recipientName,
      method,
      code,
      photoRef,
      deliveredAt,
      notes,
    }: {
      noteId: string
      recipientName: string
      method?: 'signature' | 'photo' | 'code' | undefined
      code?: string | undefined
      photoRef?: string | undefined
      deliveredAt?: string | undefined
      notes?: string | undefined
    }) => {
      const { data } = await apiClient.post<{ data: Record<string, unknown> }>(
        `/deliveries/notes/${noteId}/pod`,
        {
          method: method ?? 'signature',
          recipientName,
          ...(code ? { code } : {}),
          ...(photoRef ? { photoRef } : {}),
          ...(deliveredAt ? { deliveredAt } : {}),
          ...(notes ? { notes } : {}),
        },
      )
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.deliveryNotes() })
    },
  })
}

export function useSettleCourierCod() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      deliveryId,
      invoiceId,
      method,
      amountMinor,
      notes,
    }: {
      deliveryId: string
      invoiceId: string
      method?: 'cash' | 'bank' | undefined
      amountMinor?: number | undefined
      notes?: string | undefined
    }) => {
      const { data } = await apiClient.post<{ data: Record<string, unknown> }>(
        `/deliveries/courier/${deliveryId}/settle-cod`,
        {
          invoiceId,
          ...(method ? { method } : {}),
          ...(amountMinor !== undefined ? { amountMinor } : {}),
          ...(notes ? { notes } : {}),
        },
      )
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.courier() })
      queryClient.invalidateQueries({ queryKey: ['invoices'] })
    },
  })
}

export function useGrantPackageCredits() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      customerId: string
      packageProductId: string
      quantity: number
      unit?: string | undefined
      notes?: string | undefined
      expiresAt?: string | undefined
    }) => {
      const { data } = await apiClient.post('/package-credits/grant', input)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.all })
    },
  })
}

// ─── 15. Package Credit & Entitlement Ledger (M3) ───────────────────

export interface PackageCreditBalanceResponse {
  readonly customerId: string
  readonly packageProductId?: string | undefined
  readonly balance?: number | undefined
  readonly balances?: Array<{ packageProductId: string; balance: number }> | undefined
}

export interface PackageCreditLedgerItem {
  readonly id: string
  readonly workspaceId: string
  readonly customerId: string
  readonly packageProductId: string
  readonly entryType: 'GRANT' | 'CONSUME' | 'REVERSAL' | 'EXPIRE' | 'ADJUSTMENT'
  readonly quantity: number
  readonly unit?: string | null | undefined
  readonly sourceDocumentType?: string | undefined
  readonly sourceDocumentId?: string | null | undefined
  readonly sourceLineId?: string | null | undefined
  readonly referenceEntryId?: string | null | undefined
  readonly idempotencyKey?: string | null | undefined
  readonly notes?: string | null | undefined
  readonly expiresAt?: string | null | undefined
  readonly effectiveDate: string
  readonly createdAt: string
}

export function usePackageCreditBalance(
  customerId?: string | null,
  packageProductId?: string | null,
) {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.packageCredits(
      customerId ?? undefined,
      packageProductId ?? undefined,
    ),
    queryFn: async () => {
      const { data } = await apiClient.get<PackageCreditBalanceResponse>(
        '/package-credits/balance',
        {
          params: {
            customerId: customerId ?? undefined,
            packageProductId: packageProductId ?? undefined,
          },
        },
      )
      return data
    },
    enabled: authReady && Boolean(customerId),
  })
}

export function usePackageCreditLedger(customerId?: string, packageProductId?: string) {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: [...universalCoreKeys.packageCredits(customerId, packageProductId), 'ledger'],
    queryFn: async () => {
      const { data } = await apiClient.get<PackageCreditLedgerItem[]>('/package-credits/ledger', {
        params: { customerId, packageProductId },
      })
      return asList<PackageCreditLedgerItem>(data, '/package-credits/ledger')
    },
    enabled: authReady && Boolean(customerId),
  })
}

/** One GRANT of a customer's package, as the server (or the device) derives it today. */
export interface PackageGrantStatusItem {
  readonly id: string
  readonly customerId: string
  readonly packageProductId: string
  readonly soldOn: string
  readonly quantity: number
  readonly remaining: number
  readonly termMonths: number | null
  /** null = never used: the term has not started (SOLD != ACTIVATED). */
  readonly activatedOn: string | null
  readonly endsOn: string | null
  readonly state: 'not_started' | 'active' | 'expired' | 'suspended'
  readonly deferredAmount: number | null
}

export function usePackageGrants(customerId?: string, packageProductId?: string) {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: [...universalCoreKeys.packageCredits(customerId, packageProductId), 'grants'],
    queryFn: async () => {
      const { data } = await apiClient.get<PackageGrantStatusItem[]>('/package-credits/grants', {
        params: { customerId, packageProductId },
      })
      return asList<PackageGrantStatusItem>(data, '/package-credits/grants')
    },
    enabled: authReady && Boolean(customerId),
  })
}

/** SUSPEND or RESUME ONE GRANT (append-only events; never the whole customer). */
export function useRecordGrantSuspension() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      grantId: string
      customerId: string
      kind: 'SUSPEND' | 'RESUME'
      reason: string
      effectiveOn?: string | undefined
    }) => {
      const { data } = await apiClient.post<{ id: string }>(
        `/package-credits/grants/${input.grantId}/suspension`,
        { kind: input.kind, reason: input.reason, effectiveOn: input.effectiveOn },
      )
      return data
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: universalCoreKeys.packageCredits(variables.customerId),
      })
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.all })
    },
  })
}

export function useConsumePackageCredit() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      customerId: string
      packageProductId: string
      quantity: number
      unit?: string | undefined
      sourceDocumentType?: string | undefined
      sourceDocumentId?: string | undefined
      idempotencyKey?: string | undefined
      notes?: string | undefined
      effectiveDate?: string | undefined
    }) => {
      const { data } = await apiClient.post<{ entry: PackageCreditLedgerItem; balance: number }>(
        '/package-credits/consume',
        input,
      )
      return data
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: universalCoreKeys.packageCredits(
          variables.customerId,
          variables.packageProductId,
        ),
      })
    },
  })
}

export function useReversePackageCredit() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      referenceEntryId: string
      quantity?: number | undefined
      idempotencyKey?: string | undefined
      notes?: string | undefined
      effectiveDate?: string | undefined
    }) => {
      const { data } = await apiClient.post<{ entry: PackageCreditLedgerItem; balance: number }>(
        '/package-credits/reverse',
        input,
      )
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: universalCoreKeys.all,
      })
    },
  })
}

export function useExpirePackageCredit() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      customerId: string
      packageProductId: string
      notes?: string | undefined
      effectiveDate?: string | undefined
    }) => {
      const { data } = await apiClient.post<{ entry: PackageCreditLedgerItem; balance: number }>(
        '/package-credits/expire',
        input,
      )
      return data
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: universalCoreKeys.packageCredits(
          variables.customerId,
          variables.packageProductId,
        ),
      })
    },
  })
}

// ─── Service Delivery Hooks (M4) ─────────────────────────────────

export interface ServiceDeliverySessionParticipantItem {
  id: string
  workspaceId: string
  sessionId: string
  participantType: 'customer' | 'employee'
  customerId?: string | null | undefined
  employeeId?: string | null | undefined
  createdAt: string
}

export interface ServiceDeliverySessionItem {
  id: string
  workspaceId: string
  /** The primary customer; null for an employee session. */
  customerId?: string | null | undefined
  /** The primary employee subject; null for a customer session. */
  employeeId?: string | null | undefined
  /** Who the session is for; rows written before M4.5 read as customer. */
  subjectType?: 'customer' | 'employee' | undefined
  /** Free-text kind of session as the business names it. */
  sessionType?: string | null | undefined
  /** Everyone in the session, primary included (when the API loaded them). */
  participants?: ServiceDeliverySessionParticipantItem[] | undefined
  serviceOfferingId?: string | null | undefined
  practitionerId?: string | null | undefined
  branchId?: string | null | undefined
  sessionDate: string
  startTime: string
  endTime: string
  durationMinutes: number
  status: string
  settlementMethod: string
  packageCreditId?: string | null | undefined
  invoiceId?: string | null | undefined
  /** Why a complementary session was free. */
  settlementReason?: string | null | undefined
  /** Why the session was cancelled. */
  cancellationReason?: string | null | undefined
  resourceId?: string | null | undefined
  departmentId?: string | null | undefined
  clientNotes?: string | null | undefined
  internalNotes?: string | null | undefined
  createdAt?: string | undefined
  updatedAt?: string | undefined
}

export function useServiceDeliverySessions(
  filters?: {
    date?: string | undefined
    customerId?: string | undefined
    employeeId?: string | undefined
    practitionerId?: string | undefined
    status?: string | undefined
  },
  options?: { enabled?: boolean | undefined },
) {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: universalCoreKeys.serviceDelivery(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<{ data: ServiceDeliverySessionItem[] }>(
        '/service-delivery/sessions',
        { params: filters },
      )
      return asList<ServiceDeliverySessionItem>(data.data)
    },
    enabled: authReady && options?.enabled !== false,
  })
}

export function useCreateServiceDeliverySession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      /** The primary customer (customer sessions). */
      customerId?: string | null | undefined
      /** Everyone in a customer session; the primary is included/deduplicated. */
      customerIds?: readonly string[] | undefined
      /** The subject of an employee session. */
      employeeId?: string | null | undefined
      subjectType?: 'customer' | 'employee' | undefined
      /** Free-text kind of session, 1..120 chars after trim. */
      sessionType?: string | null | undefined
      serviceOfferingId?: string | null | undefined
      practitionerId?: string | null | undefined
      branchId?: string | null | undefined
      /** salon-01: the chair/room; the server refuses a double booking (SERVICE_RESOURCE_BUSY). */
      resourceId?: string | null | undefined
      departmentId?: string | null | undefined
      sessionDate: string
      startTime: string
      endTime: string
      settlementMethod?: string | undefined
      clientNotes?: string | null | undefined
      internalNotes?: string | null | undefined
    }) => {
      const { data } = await apiClient.post<ServiceDeliverySessionItem>(
        '/service-delivery/sessions',
        input,
      )
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.all })
    },
  })
}
export function useDeliverServiceDeliverySession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      ...body
    }: {
      id: string
      /** package_credit: the package whose credit is consumed. Required for that settlement. */
      packageProductId?: string | undefined
      /** package_credit | invoice | complementary - CHOSEN, never inferred; a delivery that cannot honour it is refused. */
      settlementMethod?: string | undefined
      quantity?: number | undefined
      /** invoice: the existing invoice of this customer that bills the session. */
      invoiceId?: string | undefined
      /** complementary: why the session is free. Required for that settlement. */
      reason?: string | undefined
      /** Refuse when the session changed since it was read. */
      expectedUpdatedAt?: string | undefined
      /**
       * V54 5.4: materials the service used. The server takes them out of stock
       * at cost and books Dr cost of goods/services / Cr inventory, once per
       * session (safe to retry).
       */
      consumables?:
        Array<{ productId: string; quantity: number; warehouseId?: string | undefined }> | undefined
    }) => {
      const { data } = await apiClient.post<{
        session: ServiceDeliverySessionItem
        consumptionEntry: unknown | null
      }>(`/service-delivery/sessions/${id}/deliver`, body)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.all })
    },
  })
}
/**
 * «حاضر شد» (in_progress) / «نیامد» (no_show) — the moves that carry no money.
 * Same path on the server and on the device's engine.
 */
export function useMoveServiceSessionStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      to,
    }: {
      id: string
      to: 'checked_in' | 'in_progress' | 'no_show'
    }) => {
      const { data } = await apiClient.post<{
        session: ServiceDeliverySessionItem
        replayed: boolean
      }>(`/service-delivery/sessions/${id}/status`, { to })
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.all })
    },
  })
}

export function useCancelServiceDeliverySession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const { data } = await apiClient.post<{
        session: ServiceDeliverySessionItem
        reversalEntry: unknown | null
      }>(`/service-delivery/sessions/${id}/cancel`, { reason })
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.all })
    },
  })
}

/** One person joins a session (M4.5). A person already in is a replay. */
export function useAddServiceSessionParticipant() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      ...body
    }: {
      id: string
      customerId?: string | undefined
      employeeId?: string | undefined
    }) => {
      const { data } = await apiClient.post<{
        participant: ServiceDeliverySessionParticipantItem
        replayed: boolean
      }>(`/service-delivery/sessions/${id}/participants`, body)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.all })
    },
  })
}

/** One person leaves; the primary leaving promotes the oldest remaining one. */
export function useRemoveServiceSessionParticipant() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, participantId }: { id: string; participantId: string }) => {
      const { data } = await apiClient.delete<{ session: ServiceDeliverySessionItem }>(
        `/service-delivery/sessions/${id}/participants/${participantId}`,
      )
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: universalCoreKeys.all })
    },
  })
}
