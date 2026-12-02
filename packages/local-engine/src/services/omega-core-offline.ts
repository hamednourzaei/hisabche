// ============================================
// packages/local-engine/src/services/omega-core-offline.ts
//
// Offline parity helpers for OMEGA 500 Core Engines on Windows & Android.
// Delegates strictly to @hisabche/validation pure domain functions.
// ============================================

import {
  allocateTransactionPriceBySsp,
  calculateCustomsDutyAndLandedCost,
  calculateScope123Emissions,
  calculateTransferPrice,
  classifyAndScheduleIfrs16Lease,
  detectDuplicateInvoices,
  detectSplitTransactions,
  detectSuspiciousRounding,
  propagateRecipeAllergens,
  routeDropshipOrder,
  validateUtilityBill,
  type FraudInvoiceInput,
  type Ifrs16LeaseInput,
} from '@hisabche/validation'

export function runOfflineFraudChecks(
  invoices: readonly FraudInvoiceInput[],
  approvalThresholdMinor = 100_000,
) {
  return [
    ...detectDuplicateInvoices(invoices, 3),
    ...detectSplitTransactions(invoices, approvalThresholdMinor, 1),
    ...detectSuspiciousRounding(invoices),
  ]
}

export function computeOfflineIfrs16Schedule(input: Ifrs16LeaseInput) {
  return classifyAndScheduleIfrs16Lease(input)
}

export function computeOfflineCustomsLandedCost(
  input: Parameters<typeof calculateCustomsDutyAndLandedCost>[0],
) {
  return calculateCustomsDutyAndLandedCost(input)
}

export function allocateOfflineSsp(input: Parameters<typeof allocateTransactionPriceBySsp>[0]) {
  return allocateTransactionPriceBySsp(input)
}

export function routeOfflineDropship(input: Parameters<typeof routeDropshipOrder>[0]) {
  return routeDropshipOrder(input)
}

export function computeOfflineTransferPrice(input: Parameters<typeof calculateTransferPrice>[0]) {
  return calculateTransferPrice(input)
}

export function validateOfflineUtilityBill(input: Parameters<typeof validateUtilityBill>[0]) {
  return validateUtilityBill(input)
}

export function propagateOfflineAllergens(ingredientAllergens: ReadonlyArray<readonly string[]>) {
  return propagateRecipeAllergens(ingredientAllergens)
}

export function computeOfflineScope123(input: Parameters<typeof calculateScope123Emissions>[0]) {
  return calculateScope123Emissions(input)
}

export {
  allocateCrossDocking as allocateOfflineCrossDocking,
  calculateApprovalDelayPenalty as calculateOfflineApprovalDelayPenalty,
  calculateInterProjectBilling as calculateOfflineInterProjectBilling,
  calculateProjectEvm as calculateOfflineProjectEvm,
  calculateProjectPocRevenue as calculateOfflineProjectPocRevenue,
  calculateProjectRetainage as calculateOfflineProjectRetainage,
  calculateReverseChargeVat as calculateOfflineReverseChargeVat,
  computeAssetMaintenanceAndRoa as computeOfflineAssetMaintenanceAndRoa,
  computeAssetRevaluation as computeOfflineAssetRevaluation,
  computeBalancedScorecard as computeOfflineBalancedScorecard,
  computeBranchStockRebalance as computeOfflineBranchStockRebalance,
  computeEsgScorecard as computeOfflineEsgScorecard,
  computeInterCompanyLoan as computeOfflineInterCompanyLoan,
  computeRegionalBranchPrice as computeOfflineRegionalBranchPrice,
  determineTaxJurisdiction as determineOfflineTaxJurisdiction,
  evaluateHseCompliance as evaluateOfflineHseCompliance,
  forecastWorkforceDemand as forecastOfflineWorkforceDemand,
  planWavePicking as planOfflineWavePicking,
  runWhatIfFinancialSimulation as runOfflineWhatIfFinancialSimulation,
} from '@hisabche/validation'
