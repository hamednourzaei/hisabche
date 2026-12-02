// ============================================
// packages/api/src/hooks/omega-core-engines.ts
//
// React Query mutation hooks for OMEGA 500 Core Engine endpoints.
// ============================================

import { useMutation, useQuery } from '@tanstack/react-query'
import apiClient from '../lib/client'

export function useOmegaRecords(kind: string, enabled = true) {
  return useQuery({
    queryKey: ['omega-records', kind],
    queryFn: async () => {
      const { data } = await apiClient.get('/ops/omega/records', { params: { kind } })
      return data
    },
    enabled,
  })
}

export function useOmegaFraudScan() {
  return useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const { data } = await apiClient.post('/ops/omega/fraud-scan', payload)
      return data
    },
  })
}

export function useOmegaIfrs16Schedule() {
  return useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const { data } = await apiClient.post('/ops/omega/ifrs16-schedule', payload)
      return data
    },
  })
}

export function useOmegaCustomsLandedCost() {
  return useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const { data } = await apiClient.post('/ops/omega/customs-landed-cost', payload)
      return data
    },
  })
}

export function useOmegaSspAllocate() {
  return useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const { data } = await apiClient.post('/ops/omega/ssp-allocate', payload)
      return data
    },
  })
}

export function useOmegaDropshipRoute() {
  return useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const { data } = await apiClient.post('/ops/omega/dropship-route', payload)
      return data
    },
  })
}

export function useOmegaTransferPrice() {
  return useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const { data } = await apiClient.post('/ops/omega/transfer-price', payload)
      return data
    },
  })
}

export function useOmegaUtilityValidate() {
  return useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const { data } = await apiClient.post('/ops/omega/utility-validate', payload)
      return data
    },
  })
}

export function useOmegaCarbonScope() {
  return useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const { data } = await apiClient.post('/ops/omega/carbon-scope', payload)
      return data
    },
  })
}

export function useOmegaMinorityInterest() {
  return useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const { data } = await apiClient.post('/ops/omega/minority-interest', payload)
      return data
    },
  })
}

export function useOmegaAllergensPropagate() {
  return useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const { data } = await apiClient.post('/ops/omega/allergens-propagate', payload)
      return data
    },
  })
}

function makeOmegaMutation(endpoint: string) {
  return function useOmegaEndpoint() {
    return useMutation({
      mutationFn: async (payload: Record<string, unknown>) => {
        const { data } = await apiClient.post(endpoint, payload)
        return data
      },
    })
  }
}

export const useOmegaApprovalDelayPenalty = makeOmegaMutation('/ops/omega/approval-delay-penalty')
export const useOmegaReverseChargeVat = makeOmegaMutation('/ops/omega/reverse-charge-vat')
export const useOmegaTaxJurisdiction = makeOmegaMutation('/ops/omega/tax-jurisdiction')
export const useOmegaAssetRevaluation = makeOmegaMutation('/ops/omega/asset-revaluation')
export const useOmegaAssetMaintenanceRoa = makeOmegaMutation('/ops/omega/asset-maintenance-roa')
export const useOmegaProjectPoc = makeOmegaMutation('/ops/omega/project-poc')
export const useOmegaProjectEvm = makeOmegaMutation('/ops/omega/project-evm')
export const useOmegaProjectRetainage = makeOmegaMutation('/ops/omega/project-retainage')
export const useOmegaInterProjectBilling = makeOmegaMutation('/ops/omega/inter-project-billing')
export const useOmegaRegionalBranchPrice = makeOmegaMutation('/ops/omega/regional-branch-price')
export const useOmegaInterCompanyLoan = makeOmegaMutation('/ops/omega/inter-company-loan')
export const useOmegaBranchStockRebalance = makeOmegaMutation('/ops/omega/branch-stock-rebalance')
export const useOmegaWavePicking = makeOmegaMutation('/ops/omega/wave-picking')
export const useOmegaCrossDocking = makeOmegaMutation('/ops/omega/cross-docking')
export const useOmegaWhatIfSimulation = makeOmegaMutation('/ops/omega/what-if-simulation')
export const useOmegaWorkforceDemand = makeOmegaMutation('/ops/omega/workforce-demand')
export const useOmegaBalancedScorecard = makeOmegaMutation('/ops/omega/balanced-scorecard')
export const useOmegaEsgScorecard = makeOmegaMutation('/ops/omega/esg-scorecard')
export const useOmegaHseCompliance = makeOmegaMutation('/ops/omega/hse-compliance')
