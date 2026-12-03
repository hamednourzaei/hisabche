// ============================================
// packages/api/src/hooks/unwired-capabilities.ts
//
// Typed React Query hooks closing every unwired backend capability route
// (G1, G2, G3, G5, G6, G7, G8, G9, G10, G12, G13) on the single apiClient.
// ============================================

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '../lib/client'
import { asList } from '../lib/as-list'
import { useAuthReady } from './useAuthReady'

// ─── G1: Table Service ───────────────────────────────────────────────────────
export function useTableServiceTables(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['table-service', 'tables'],
    queryFn: async () =>
      asList<Record<string, unknown>>((await apiClient.get('/table-service/tables')).data),
    enabled: ready && enabled,
  })
}

export function useCreateTableServiceTable() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { name: string; capacity?: number }) =>
      (await apiClient.post('/table-service/tables', body)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['table-service'] }),
  })
}

export function useTableServiceSessions(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['table-service', 'sessions'],
    queryFn: async () =>
      asList<Record<string, unknown>>((await apiClient.get('/table-service/sessions')).data),
    enabled: ready && enabled,
  })
}

export function useCreateTableServiceSession() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { tableId: string; guests?: number }) =>
      (await apiClient.post('/table-service/sessions', body)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['table-service'] }),
  })
}

export function useUpdateTableServiceSession() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...patch }: { id: string; status?: string; notes?: string }) =>
      (await apiClient.patch(`/table-service/sessions/${id}`, patch)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['table-service'] }),
  })
}

export function useDeleteTableServiceSession() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      (await apiClient.delete(`/table-service/sessions/${id}`)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['table-service'] }),
  })
}

// ─── G2: Rolls ───────────────────────────────────────────────────────────────
export function useRolls(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['rolls', 'list'],
    queryFn: async () => asList<Record<string, unknown>>((await apiClient.get('/rolls')).data),
    enabled: ready && enabled,
  })
}

export function useRollsReport(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['rolls', 'report'],
    queryFn: async () => (await apiClient.get<Record<string, unknown>>('/rolls/report')).data,
    enabled: ready && enabled,
  })
}

export function useRollDetail(id: string | undefined) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['rolls', 'detail', id],
    queryFn: async () => (await apiClient.get<Record<string, unknown>>(`/rolls/${id}`)).data,
    enabled: ready && Boolean(id),
  })
}

export function useCreateRoll() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      (await apiClient.post('/rolls', body)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['rolls'] }),
  })
}

export function useRollAction(action: 'consume' | 'cut' | 'return') {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...body }: { id: string; [k: string]: unknown }) => {
      if (action === 'consume') return (await apiClient.post(`/rolls/${id}/consume`, body)).data
      if (action === 'cut') return (await apiClient.post(`/rolls/${id}/cut`, body)).data
      return (await apiClient.post(`/rolls/${id}/return`, body)).data
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['rolls'] }),
  })
}

// ─── G3: Audit ───────────────────────────────────────────────────────────────
export function useAuditEntityHistory(type: string, id: string, enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['audit', 'entity', type, id],
    queryFn: async () =>
      asList<Record<string, unknown>>((await apiClient.get(`/audit/entity/${type}/${id}`)).data),
    enabled: ready && enabled && Boolean(type && id),
  })
}

export function useAuditUserHistory(userId: string, enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['audit', 'user', userId],
    queryFn: async () =>
      asList<Record<string, unknown>>((await apiClient.get(`/audit/user/${userId}`)).data),
    enabled: ready && enabled && Boolean(userId),
  })
}

export function useAuditStats(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['audit', 'stats'],
    queryFn: async () => (await apiClient.get<Record<string, unknown>>('/audit/stats')).data,
    enabled: ready && enabled,
  })
}

export function useAuditExport() {
  return useMutation({
    mutationFn: async (params?: Record<string, string>) =>
      (await apiClient.get('/audit/export', { params })).data,
  })
}

export function useAuditCleanup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { retentionDays?: number }) =>
      (await apiClient.post('/audit/cleanup', body)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['audit'] }),
  })
}

// ─── G5: Cloud Migration ─────────────────────────────────────────────────────
export function useCloudMigrationJob(id: string | undefined) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['cloud-migration', id],
    queryFn: async () =>
      (await apiClient.get<Record<string, unknown>>(`/cloud-migration/jobs/${id}`)).data,
    enabled: ready && Boolean(id),
  })
}

export function useCreateCloudMigrationJob() {
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      (await apiClient.post('/cloud-migration/jobs', body)).data,
  })
}

export function useCloudMigrationJobAction(action: 'chunk' | 'reconcile' | 'confirm') {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...body }: { id: string; [k: string]: unknown }) => {
      if (action === 'chunk') {
        return (await apiClient.post(`/cloud-migration/jobs/${id}/chunk`, body)).data
      }
      if (action === 'reconcile') {
        return (await apiClient.post(`/cloud-migration/jobs/${id}/reconcile`, body)).data
      }
      return (await apiClient.post(`/cloud-migration/jobs/${id}/confirm`, body)).data
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['cloud-migration'] }),
  })
}

// ─── G6: Email OTP ───────────────────────────────────────────────────────────
export function useEmailOtpStatus(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['auth', 'email-otp', 'status'],
    queryFn: async () =>
      (await apiClient.get<Record<string, unknown>>('/auth/email-otp/status')).data,
    enabled: ready && enabled,
  })
}

export function useRequestEmailOtp() {
  return useMutation({
    mutationFn: async (body: { email?: string }) =>
      (await apiClient.post('/auth/email-otp/request', body)).data,
  })
}

export function useVerifyEmailOtp() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { code: string }) =>
      (await apiClient.post('/auth/email-otp/verify', body)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['auth', 'email-otp'] }),
  })
}

// ─── G7: Analytics, AI Query, Events ─────────────────────────────────────────
export function useInventoryAnalytics(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['analytics', 'inventory'],
    queryFn: async () =>
      (await apiClient.get<Record<string, unknown>>('/analytics/inventory')).data,
    enabled: ready && enabled,
  })
}

export function useFinancialAnalytics(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['analytics', 'financial'],
    queryFn: async () =>
      (await apiClient.get<Record<string, unknown>>('/analytics/financial')).data,
    enabled: ready && enabled,
  })
}

export function useAiQuery() {
  return useMutation({
    mutationFn: async (body: { prompt: string }) => (await apiClient.post('/ai/query', body)).data,
  })
}

export function useEventStats(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['events', 'stats'],
    queryFn: async () => (await apiClient.get<Record<string, unknown>>('/events/stats')).data,
    enabled: ready && enabled,
  })
}

// ─── G8: Balances, Quotes, MRP, Dimensions, Timesheets ───────────────────────
export function useCustomerBalance(customerId: string | undefined) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['customers', customerId, 'balance'],
    queryFn: async () =>
      (await apiClient.get<Record<string, unknown>>(`/customers/${customerId}/balance`)).data,
    enabled: ready && Boolean(customerId),
  })
}

export function useTransactionBalance(customerId: string | undefined) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['transactions', 'balance', customerId],
    queryFn: async () =>
      (await apiClient.get<Record<string, unknown>>(`/transactions/balance/${customerId}`)).data,
    enabled: ready && Boolean(customerId),
  })
}

export function usePromotionQuote() {
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      (await apiClient.post('/promotions/quote', body)).data,
  })
}

export function useManufacturingMrpPlan() {
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      (await apiClient.post('/manufacturing/mrp/plan', body)).data,
  })
}

export function useDimensionTotals(id: string | undefined) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['dimensions', id, 'totals'],
    queryFn: async () =>
      (await apiClient.get<Record<string, unknown>>(`/dimensions/${id}/totals`)).data,
    enabled: ready && Boolean(id),
  })
}

export function useTimesheetProfitability(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['timesheets', 'profitability'],
    queryFn: async () =>
      (await apiClient.get<Record<string, unknown>>('/timesheets/profitability')).data,
    enabled: ready && enabled,
  })
}

export function useTimesheetBillingPreview(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['timesheets', 'billing-preview'],
    queryFn: async () =>
      (await apiClient.get<Record<string, unknown>>('/timesheets/billing-preview')).data,
    enabled: ready && enabled,
  })
}

// ─── G9: Inventory Extensions ────────────────────────────────────────────────
export function useWarehouseStock(warehouseId: string | undefined) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['warehouses', warehouseId, 'stock'],
    queryFn: async () =>
      asList<Record<string, unknown>>(
        (await apiClient.get(`/warehouses/${warehouseId}/stock`)).data,
      ),
    enabled: ready && Boolean(warehouseId),
  })
}

export function useProductsLowStock(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['products', 'low-stock'],
    queryFn: async () =>
      asList<Record<string, unknown>>((await apiClient.get('/products/low-stock')).data),
    enabled: ready && enabled,
  })
}

export function useProductVariantsMatrix(productId: string | undefined) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['products', productId, 'variants-matrix'],
    queryFn: async () =>
      (await apiClient.get<Record<string, unknown>>(`/products/${productId}/variants/matrix`)).data,
    enabled: ready && Boolean(productId),
  })
}

export function useProductVariantStock(productId: string | undefined) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['products', productId, 'variants-stock'],
    queryFn: async () =>
      asList<Record<string, unknown>>(
        (await apiClient.get(`/products/${productId}/variants/stock`)).data,
      ),
    enabled: ready && Boolean(productId),
  })
}

export function useProductCostTrail(
  productId: string | undefined,
  consumerType: 'invoice' | 'adjustment' | 'transfer' | 'production' = 'invoice',
) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['products', productId, 'cost-trail', consumerType],
    queryFn: async () =>
      asList<Record<string, unknown>>(
        (await apiClient.get(`/inventory/cost-trail/${consumerType}/${productId}`)).data,
      ),
    enabled: ready && Boolean(productId),
  })
}

export function useProductLayersByVariant(productId: string | undefined) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['products', productId, 'layers-variant'],
    queryFn: async () =>
      asList<Record<string, unknown>>((await apiClient.get(`/inventory/layers/${productId}`)).data),
    enabled: ready && Boolean(productId),
  })
}

export function useProductDuplicatesCompare(
  enabled = true,
  entity: 'product' | 'customer' | 'supplier' = 'product',
) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['products', 'duplicates-compare', entity],
    queryFn: async () =>
      asList<Record<string, unknown>>(
        (await apiClient.get(`/intelligence/duplicates/${entity}/compare`)).data,
      ),
    enabled: ready && enabled,
  })
}

export function useUpdateProductTranslations() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...body }: { id: string; [k: string]: unknown }) =>
      (await apiClient.patch(`/products/${id}/translations`, body)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['products'] }),
  })
}

export function useSerialAction(action: 'hold' | 'return') {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ serialId, ...body }: { serialId: string; [k: string]: unknown }) => {
      const path =
        action === 'hold'
          ? `/operations/serials/${serialId}/hold`
          : `/operations/serials/${serialId}/return`
      return (await apiClient.post(path, body)).data
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['serials'] }),
  })
}

// ─── G10: Billing Devices & Offline License ──────────────────────────────────
export function useBillingDevices(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['billing', 'devices'],
    queryFn: async () =>
      asList<Record<string, unknown>>((await apiClient.get('/billing/devices')).data),
    enabled: ready && enabled,
  })
}

export function useBillingDeviceAction(action: 'activate' | 'release') {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { deviceId?: string }) =>
      action === 'activate'
        ? (await apiClient.post('/billing/devices/activate', body)).data
        : (await apiClient.post(`/billing/devices/${body.deviceId}/release`, {})).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['billing', 'devices'] }),
  })
}

export function useBillingUpgradeCredit(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['billing', 'upgrade-credit'],
    queryFn: async () =>
      (await apiClient.get<Record<string, unknown>>('/billing/upgrade-credit')).data,
    enabled: ready && enabled,
  })
}

export function useVerifyBillingOrderPayment() {
  return useMutation({
    mutationFn: async ({ id, ...body }: { id: string; [k: string]: unknown }) =>
      (await apiClient.post(`/billing/orders/${id}/verify-payment`, body)).data,
  })
}

export function useOfflineLicenses(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['billing', 'offline-license'],
    queryFn: async () =>
      asList<Record<string, unknown>>((await apiClient.get('/billing/offline-license')).data),
    enabled: ready && enabled,
  })
}

export function useOfflineLicenseRevocations(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['billing', 'offline-license', 'revocations'],
    queryFn: async () =>
      asList<Record<string, unknown>>(
        (await apiClient.get('/billing/offline-license/revocations')).data,
      ),
    enabled: ready && enabled,
  })
}

export function useOfflineLicenseLogs(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['billing', 'offline-license', 'logs'],
    queryFn: async () =>
      asList<Record<string, unknown>>((await apiClient.get('/billing/offline-license/logs')).data),
    enabled: ready && enabled,
  })
}

export function useOfflineLicenseReviewQueue(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['billing', 'offline-license', 'review-queue'],
    queryFn: async () =>
      asList<Record<string, unknown>>(
        (await apiClient.get('/billing/offline-license/review-queue')).data,
      ),
    enabled: ready && enabled,
  })
}

export function useCreateOfflineLicense() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      (await apiClient.post('/billing/offline-license', body)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['billing', 'offline-license'] }),
  })
}

export function useRevokeOfflineLicense() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ licenseId, reason }: { licenseId: string; reason?: string }) =>
      (await apiClient.post(`/billing/offline-license/${licenseId}/revoke`, { reason })).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['billing', 'offline-license'] }),
  })
}

export function useOfflineLicenseAction(
  action: 'activate-seat' | 'connect' | 'tier1-report' | 'tier2-report',
) {
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      if (action === 'activate-seat') {
        return (await apiClient.post('/billing/offline-license/activate-seat', body)).data
      }
      if (action === 'connect') {
        return (await apiClient.post('/billing/offline-license/connect', body)).data
      }
      if (action === 'tier1-report') {
        return (await apiClient.post('/billing/offline-license/tier1-report', body)).data
      }
      return (await apiClient.post('/billing/offline-license/tier2-report', body)).data
    },
  })
}

// ─── G4: User Roles & Effective Permissions ──────────────────────────────────
export function useUserRoles(userId: string | undefined) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['users', userId, 'roles'],
    queryFn: async () =>
      asList<Record<string, unknown>>((await apiClient.get(`/users/${userId}/roles`)).data),
    enabled: ready && Boolean(userId),
  })
}

export function useAssignUserRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ userId, roleId }: { userId: string; roleId: string }) =>
      (await apiClient.post(`/users/${userId}/roles`, { roleId })).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['users'] }),
  })
}

export function useRevokeUserRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ userId, roleId }: { userId: string; roleId: string }) =>
      (await apiClient.delete(`/users/${userId}/roles/${roleId}`)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['users'] }),
  })
}

export function useUserEffectivePermissions(userId: string | undefined) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['users', userId, 'permissions'],
    queryFn: async () =>
      (await apiClient.get<Record<string, unknown>>(`/users/${userId}/permissions`)).data,
    enabled: ready && Boolean(userId),
  })
}

// ─── G12 & G13: Misc Domain Endpoints ────────────────────────────────────────
export function useNotifyMeDispatch() {
  return useMutation({
    mutationFn: async (id: string) =>
      (await apiClient.post(`/engagement/notify-me/${id}/notify`, {})).data,
  })
}

export function useLockConfirmationCard() {
  return useMutation({
    mutationFn: async (id: string) =>
      (await apiClient.post(`/engagement/confirmation-cards/${id}/lock`, {})).data,
  })
}

export function useCheckPeerLinks() {
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      (await apiClient.post('/engagement/peer-links/check', body)).data,
  })
}

export function useEntitySummary(entityType: string, entityId: string, enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['entities', entityType, entityId, 'summary'],
    queryFn: async () =>
      (
        await apiClient.get<Record<string, unknown>>(
          `/v1/entities/${entityType}/${entityId}/summary`,
        )
      ).data,
    enabled: ready && enabled && Boolean(entityType && entityId),
  })
}

export function useServiceDeliverySessionDetail(id: string | undefined) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['service-delivery', 'session', id],
    queryFn: async () =>
      (await apiClient.get<Record<string, unknown>>(`/service-delivery/sessions/${id}`)).data,
    enabled: ready && Boolean(id),
  })
}

export function useWorkflowEscalations(enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['workflows', 'escalations'],
    queryFn: async () =>
      asList<Record<string, unknown>>((await apiClient.get('/v1/workflow-escalations')).data),
    enabled: ready && enabled,
  })
}

export function useWorkflowInstanceAction(action: 'rollback' | 'archive') {
  return useMutation({
    mutationFn: async ({ id, ...body }: { id?: string; [k: string]: unknown }) =>
      action === 'rollback'
        ? (await apiClient.post(`/v1/workflows/instances/${id}/rollback`, body)).data
        : (await apiClient.post('/v1/workflows/instances/archive', body)).data,
  })
}

export function usePayrollPayslipPdf() {
  return useMutation({
    mutationFn: async (id: string) =>
      (await apiClient.get(`/hr/payrolls/${id}/payslip.pdf`, { responseType: 'blob' })).data,
  })
}

export function useUpdateDepartment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...body }: { id: string; name?: string }) =>
      (await apiClient.patch(`/departments/${id}`, body)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['departments'] }),
  })
}

export function useEmployeeAttendance(employeeId: string | undefined) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: ['attendance', employeeId],
    queryFn: async () =>
      asList<Record<string, unknown>>((await apiClient.get(`/attendance/${employeeId}`)).data),
    enabled: ready && Boolean(employeeId),
  })
}

export function useCreateAttendance() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      (await apiClient.post('/attendance', body)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['attendance'] }),
  })
}

export function useUpdateAttendance() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...body }: { id: string; [k: string]: unknown }) =>
      (await apiClient.patch(`/attendance/${id}`, body)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['attendance'] }),
  })
}
