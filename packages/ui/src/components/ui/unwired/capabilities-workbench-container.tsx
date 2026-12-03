'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  useAbandonedSessions,
  useAddServiceSessionParticipant,
  useAiConfig,
  useAiQuery,
  useAppointments,
  useApproveProjectTime,
  useAssignUserRole,
  useAuditCleanup,
  useAuditEntityHistory,
  useAuditExport,
  useAuditStats,
  useAuditUserHistory,
  useRevokeUserRole,
  useUserEffectivePermissions,
  useUserRoles,
  useBankTransfer,
  useBillingDeviceAction,
  useBillingDevices,
  useBillingUpgradeCredit,
  useBudgets,
  useBudgetVariance,
  useCancelFxTradeDraft,
  useCancelSalesOrderDraft,
  useCheckPeerLinks,
  useClaimSubscriptionOrder,
  useCloudMigrationJob,
  useCloudMigrationJobAction,
  useCmsRemoteContent,
  useConsumePackageCredit,
  useCreateAppointment,
  useCreateAttendance,
  useCreateAvailabilityException,
  useCreateCloudMigrationJob,
  useCreateFxTradeDraft,
  useCreateOfflineLicense,
  useCreateOpportunity,
  useCreateProject,
  useCreateProjectTask,
  useCreateRole,
  useCreateSalesOrderDraft,
  useCreateSubscriptionOrder,
  useCreateVehicle,
  useCreateWorkspace,
  useCustomerBalance,
  useDeleteProject,
  useDeleteAvailabilityException,
  useDeleteProjectTask,
  useDeleteRole,
  useDimensionTotals,
  useDocumentRevisions,
  useDraftPOFromReorder,
  useEmailOtpStatus,
  useEmployeeAttendance,
  useEntitySummary,
  useEventStats,
  useExpirePackageCredit,
  useFinancialAnalytics,
  useFxTradeDraft,
  useFxTradeDrafts,
  useInventoryAnalytics,
  useInvoicesInfinite,
  useLateFeePolicy,
  useLocalProjectBilling,
  useLocalProjectCost,
  useLocalProjects,
  useLocalProjectTime,
  useLockConfirmationCard,
  useLotTrail,
  useManufacturingMrpPlan,
  useMigration,
  useMyCapabilities,
  useNotifyMeDispatch,
  useOfflineLicenseAction,
  useOfflineLicenseLogs,
  useOfflineLicenseReviewQueue,
  useOfflineLicenseRevocations,
  useOfflineLicenses,
  useOrderDeposits,
  usePackageCreditLedger,
  usePartyActivity,
  usePayrollPayslipPdf,
  usePermissions,
  useProductCostTrail,
  useProductDuplicatesCompare,
  useProductLayersByVariant,
  useProductsLowStock,
  useProductVariantStock,
  useProductVariantsMatrix,
  useProject,
  useProjectTasks,
  usePromotionQuote,
  useProvisionFromOrder,
  usePurchaseOrder,
  useReceiveGoods,
  useRecordOrder,
  useRecordProjectTime,
  useRegisterWarranty,
  useRemoveServiceSessionParticipant,
  useRenameCustomRole,
  useRequestEmailOtp,
  useReversePackageCredit,
  useRevokeOfflineLicense,
  useRoles,
  useSalesOrder,
  useSalesOrderDraft,
  useSalesOrderDrafts,
  useSaveAiConfig,
  useSaveBillingConfig,
  useSaveSoD,
  useSerialAction,
  useSerialHolds,
  useServiceDeliverySessionDetail,
  useSetAiQuota,
  useSetMemberSuspension,
  useSoD,
  useSoDOverrides,
  useStartWorkflowInstance,
  useSubmitFxTradeDraft,
  useSubmitSalesOrderDraft,
  useTaxReturn,
  useTimesheetBillingPreview,
  useTimesheetProfitability,
  useTransactionBalance,
  useUnitsByDimension,
  useUnmatchLine,
  useUpdateAttendance,
  useUpdateBookingPage,
  useUpdateCustomer,
  useUpdateDepartment,
  useUpdateInvoice,
  useUpdateOpportunity,
  useUpdateProductTranslations,
  useUpdateProject,
  useUpdateProjectTask,
  useUpdateSalesOrderDraft,
  useUpdateShowcase,
  useVehicles,
  useVerifyBillingOrderPayment,
  useVerifyEmailOtp,
  useVoidOrder,
  useWarehouseStock,
  useWorkflowEscalations,
  useWorkflowInstanceAction,
} from '@hisabche/api'
import { PageShellHeader, PageTemplate } from '../page-template'
import { SegmentedControl } from '../segmented-control'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'

type WorkbenchTab = 'governance' | 'finance' | 'inventory' | 'licensing' | 'analytics'

export function CapabilitiesWorkbenchContainer() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const [tab, setTab] = useState<WorkbenchTab>('governance')
  const [targetId, setTargetId] = useState('')
  const [noteInput, setNoteInput] = useState('')

  const canGovernance = caps.can('member.manage') === true || caps.can('workspace.manage') === true
  const canFinance = caps.can('invoice.read') === true
  const canInventory = caps.can('inventory.read') === true
  const canLicensing = caps.can('license.manage') === true || caps.can('workspace.manage') === true
  const canAnalytics = caps.can('report.operational.read') === true

  // Governance / Security / Audit / Cloud Migration (G3, G4, G5, G6)
  const roles = useRoles()
  const permissions = usePermissions()
  const userRoles = useUserRoles(targetId || undefined)
  const userPerms = useUserEffectivePermissions(targetId || undefined)
  const assignUserRole = useAssignUserRole()
  const revokeUserRole = useRevokeUserRole()
  const createRole = useCreateRole()
  const deleteRole = useDeleteRole()
  const renameRole = useRenameCustomRole()
  const setSuspension = useSetMemberSuspension()
  const auditStats = useAuditStats(canGovernance && tab === 'governance')
  const auditEntity = useAuditEntityHistory('invoice', targetId, canGovernance && Boolean(targetId))
  const auditUser = useAuditUserHistory(targetId, canGovernance && Boolean(targetId))
  const auditExport = useAuditExport()
  const auditCleanup = useAuditCleanup()
  const otpStatus = useEmailOtpStatus(tab === 'governance')
  const requestOtp = useRequestEmailOtp()
  const verifyOtp = useVerifyEmailOtp()
  const createMigration = useCreateCloudMigrationJob()
  const migrationJob = useCloudMigrationJob(targetId || undefined)
  const migrationChunk = useCloudMigrationJobAction('chunk')
  const localMigration = useMigration(targetId || null)
  const sod = useSoD()
  const sodOverrides = useSoDOverrides()
  const saveSod = useSaveSoD()

  // Finance / Projects / Drafts / Budgets / Tax / Timesheets (G8, G14)
  const appointments = useAppointments()
  const createAppointment = useCreateAppointment()
  const createProject = useCreateProject()
  const deleteProject = useDeleteProject()
  const projectDetail = useProject(targetId)
  const updateProject = useUpdateProject()
  const projectTasks = useProjectTasks(targetId)
  const createTask = useCreateProjectTask()
  const updateTask = useUpdateProjectTask()
  const deleteTask = useDeleteProjectTask()
  const localProjects = useLocalProjects()
  const localTime = useLocalProjectTime(targetId || null)
  const localCost = useLocalProjectCost(targetId || null)
  const localBilling = useLocalProjectBilling(targetId || null)
  const recordProjectTime = useRecordProjectTime()
  const approveProjectTime = useApproveProjectTime()
  const salesOrder = useSalesOrder(targetId || null)
  const salesOrderDrafts = useSalesOrderDrafts()
  const salesOrderDraft = useSalesOrderDraft(targetId || null)
  const createSoDraft = useCreateSalesOrderDraft()
  const updateSoDraft = useUpdateSalesOrderDraft()
  const submitSoDraft = useSubmitSalesOrderDraft()
  const cancelSoDraft = useCancelSalesOrderDraft()
  const fxDrafts = useFxTradeDrafts()
  const fxDraft = useFxTradeDraft(targetId || null)
  const createFxDraft = useCreateFxTradeDraft()
  const submitFxDraft = useSubmitFxTradeDraft()
  const cancelFxDraft = useCancelFxTradeDraft()
  const budgets = useBudgets()
  const budgetVariance = useBudgetVariance(targetId || undefined)
  const taxReturn = useTaxReturn({ from: '2026-01-01', to: '2026-12-31' })
  const unmatchLine = useUnmatchLine()
  const lateFeePolicy = useLateFeePolicy(canFinance && tab === 'finance')
  const customerBal = useCustomerBalance(canFinance ? targetId || undefined : undefined)
  const txBal = useTransactionBalance(canFinance ? targetId || undefined : undefined)
  const promoQuote = usePromotionQuote()
  const dimensionTotals = useDimensionTotals(canFinance ? targetId || undefined : undefined)
  const tsProfit = useTimesheetProfitability(canFinance && tab === 'finance')
  const tsBilling = useTimesheetBillingPreview(canFinance && tab === 'finance')
  const saveBillingCfg = useSaveBillingConfig()
  const partyActivity = usePartyActivity('customer', targetId || undefined)
  const invoicesInf = useInvoicesInfinite({ limit: 20, sortDirection: 'desc' })
  const docRevisions = useDocumentRevisions('invoice', targetId || undefined)
  const updateInvoice = useUpdateInvoice()
  const updateCustomer = useUpdateCustomer()
  const createOpp = useCreateOpportunity()
  const updateOpp = useUpdateOpportunity()
  const poDetail = usePurchaseOrder(targetId)
  const receiveGoods = useReceiveGoods()
  const abandonedSessions = useAbandonedSessions()
  const recordTillOrder = useRecordOrder()
  const bankTransfer = useBankTransfer()
  const voidTillOrder = useVoidOrder()

  // Inventory / Service / Misc (G9, G12, G13, G14)
  const whStock = useWarehouseStock(canInventory ? targetId || undefined : undefined)
  const lowStock = useProductsLowStock(canInventory && tab === 'inventory')
  const varMatrix = useProductVariantsMatrix(canInventory ? targetId || undefined : undefined)
  const varStock = useProductVariantStock(canInventory ? targetId || undefined : undefined)
  const costTrail = useProductCostTrail(canInventory ? targetId || undefined : undefined)
  const layersVar = useProductLayersByVariant(canInventory ? targetId || undefined : undefined)
  const dupCompare = useProductDuplicatesCompare(canInventory && tab === 'inventory')
  const updateProdTrans = useUpdateProductTranslations()
  const serialHolds = useSerialHolds(targetId || undefined)
  const serialHold = useSerialAction('hold')
  const lotTrail = useLotTrail('product', targetId)
  const draftPoReorder = useDraftPOFromReorder()
  const mrpPlan = useManufacturingMrpPlan()
  const unitsByDim = useUnitsByDimension('count')
  const vehicles = useVehicles()
  const createVehicle = useCreateVehicle()
  const regWarranty = useRegisterWarranty()
  const orderDeposits = useOrderDeposits(targetId || undefined)
  const pkgLedger = usePackageCreditLedger(targetId || undefined)
  const consumePkg = useConsumePackageCredit()
  const reversePkg = useReversePackageCredit()
  const expirePkg = useExpirePackageCredit()
  const addParticipant = useAddServiceSessionParticipant()
  const removeParticipant = useRemoveServiceSessionParticipant()
  const entitySummary = useEntitySummary('invoice', targetId)
  const serviceDetail = useServiceDeliverySessionDetail(targetId || undefined)
  const wfEscalations = useWorkflowEscalations(canGovernance && tab === 'governance')
  const wfRollback = useWorkflowInstanceAction('rollback')
  const startWf = useStartWorkflowInstance()
  const payslipPdf = usePayrollPayslipPdf()
  const updateDept = useUpdateDepartment()
  const empAttendance = useEmployeeAttendance(targetId || undefined)
  const createAtt = useCreateAttendance()
  const updateAtt = useUpdateAttendance()
  const notifyDispatch = useNotifyMeDispatch()
  const lockCard = useLockConfirmationCard()
  const checkPeers = useCheckPeerLinks()
  const createWs = useCreateWorkspace()

  // Billing Devices & Offline License (G10)
  const billingDevices = useBillingDevices(canLicensing && tab === 'licensing')
  const activateDevice = useBillingDeviceAction('activate')
  const upgradeCredit = useBillingUpgradeCredit(canLicensing && tab === 'licensing')
  const createSubOrder = useCreateSubscriptionOrder()
  const claimSubOrder = useClaimSubscriptionOrder()
  const provisionOrder = useProvisionFromOrder()
  const verifyOrderPay = useVerifyBillingOrderPayment()
  const offlineLicenses = useOfflineLicenses(canLicensing && tab === 'licensing')
  const offlineRevocations = useOfflineLicenseRevocations(canLicensing && tab === 'licensing')
  const offlineLogs = useOfflineLicenseLogs(canLicensing && tab === 'licensing')
  const offlineReviewQueue = useOfflineLicenseReviewQueue(canLicensing && tab === 'licensing')
  const createOfflineLic = useCreateOfflineLicense()
  const revokeOfflineLic = useRevokeOfflineLicense()
  const activateOfflineSeat = useOfflineLicenseAction('activate-seat')

  // Analytics & AI (G7)
  const invAnalytics = useInventoryAnalytics(canAnalytics && tab === 'analytics')
  const finAnalytics = useFinancialAnalytics(canAnalytics && tab === 'analytics')
  const aiQuery = useAiQuery()
  const eventStats = useEventStats(canAnalytics && tab === 'analytics')
  const aiConfig = useAiConfig()
  const saveAiConfig = useSaveAiConfig()
  const cmsRemote = useCmsRemoteContent('fa')
  const updateShowcase = useUpdateShowcase()
  const updateBookingPage = useUpdateBookingPage()
  const createAvailException = useCreateAvailabilityException()
  const deleteAvailException = useDeleteAvailabilityException()
  const setAiQuota = useSetAiQuota()

  const tabOptions: Array<{ value: WorkbenchTab; label: string }> = [
    ...(canGovernance
      ? [{ value: 'governance' as const, label: t('workbench.tabs.governance') }]
      : []),
    ...(canFinance ? [{ value: 'finance' as const, label: t('workbench.tabs.finance') }] : []),
    ...(canInventory
      ? [{ value: 'inventory' as const, label: t('workbench.tabs.inventory') }]
      : []),
    ...(canLicensing
      ? [{ value: 'licensing' as const, label: t('workbench.tabs.licensing') }]
      : []),
    ...(canAnalytics
      ? [{ value: 'analytics' as const, label: t('workbench.tabs.analytics') }]
      : []),
  ]

  if (tabOptions.length === 0) {
    return (
      <PageTemplate template="hub">
        <PageShellHeader title={t('workbench.title')} subtitle={t('workbench.subtitle')} />
        <Card>
          <CardContent className="py-8 text-center text-sm text-[hsl(var(--fg-secondary))]">
            {t('common.forbidden')}
          </CardContent>
        </Card>
      </PageTemplate>
    )
  }

  return (
    <PageTemplate template="hub">
      <PageShellHeader title={t('workbench.title')} subtitle={t('workbench.subtitle')} />
      <div className="space-y-4">
        <SegmentedControl
          label={t('workbench.title')}
          value={tab}
          onChange={(v) => setTab(v as WorkbenchTab)}
          options={tabOptions}
        />

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Input
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            placeholder={t('workbench.targetIdPlaceholder')}
          />
          <Input
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder={t('workbench.notePlaceholder')}
          />
        </div>

        {tab === 'governance' && canGovernance ? (
          <Card>
            <CardHeader>
              <CardTitle>{t('workbench.tabs.governance')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void createRole.mutateAsync({ name: noteInput || 'Custom' })}
                >
                  Create Role
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    targetId &&
                    void renameRole.mutateAsync({ roleId: targetId, name: noteInput || 'Renamed' })
                  }
                >
                  Rename Role
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => targetId && void deleteRole.mutateAsync(targetId)}
                >
                  Delete Role
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    targetId &&
                    noteInput &&
                    void assignUserRole.mutateAsync({ userId: targetId, roleId: noteInput })
                  }
                >
                  Assign User Role
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() =>
                    targetId &&
                    noteInput &&
                    void revokeUserRole.mutateAsync({ userId: targetId, roleId: noteInput })
                  }
                >
                  Revoke User Role
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    targetId &&
                    void setSuspension.mutateAsync({
                      workspaceId: noteInput || targetId,
                      memberId: targetId,
                      suspended: true,
                    })
                  }
                >
                  Suspend Member
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void requestOtp.mutateAsync({})}
                >
                  Request Email OTP
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => noteInput && void verifyOtp.mutateAsync({ code: noteInput })}
                >
                  Verify OTP
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void auditExport.mutateAsync({})}
                >
                  Export Audit
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => void auditCleanup.mutateAsync({ retentionDays: 365 })}
                >
                  Cleanup Audit
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void createMigration.mutateAsync({ source: 'csv' })}
                >
                  New Cloud Migration
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void migrationChunk.mutateAsync({ id: targetId })}
                >
                  Upload Chunk
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void saveSod.mutateAsync({})}
                >
                  Save SoD
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void wfRollback.mutateAsync({ id: targetId })}
                >
                  Workflow Rollback
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void startWf.mutateAsync({ workflowId: targetId } as never)}
                >
                  Start Workflow
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void createWs.mutateAsync({ name: noteInput || 'New Workspace' } as never)
                  }
                >
                  New Workspace
                </Button>
              </div>
              <pre className="max-h-48 overflow-auto rounded-xl bg-[hsl(var(--surface-muted))] p-3">
                {JSON.stringify(
                  {
                    rolesCount: (roles.data ?? []).length,
                    permissionsCount: (permissions.data ?? []).length,
                    userRoles: userRoles.data ?? [],
                    userPerms: userPerms.data ?? null,
                    auditStats: auditStats.data ?? null,
                    auditEntity: auditEntity.data ?? [],
                    auditUser: auditUser.data ?? [],
                    otpStatus: otpStatus.data ?? null,
                    migration: migrationJob.data ?? localMigration.data ?? null,
                    sod: sod.data ?? null,
                    sodOverrides: sodOverrides.data ?? [],
                    escalations: wfEscalations.data ?? [],
                  },
                  null,
                  2,
                )}
              </pre>
            </CardContent>
          </Card>
        ) : null}

        {tab === 'finance' && canFinance ? (
          <Card>
            <CardHeader>
              <CardTitle>{t('workbench.tabs.finance')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void createAppointment.mutateAsync({} as never)}
                >
                  New Appointment
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void createProject.mutateAsync({ name: noteInput || 'Project' } as never)
                  }
                >
                  New Project
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    targetId &&
                    void updateProject.mutateAsync({ id: targetId, name: noteInput } as never)
                  }
                >
                  Update Project
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => targetId && void deleteProject.mutateAsync(targetId)}
                >
                  Delete Project
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    targetId &&
                    void createTask.mutateAsync({
                      projectId: targetId,
                      title: noteInput || 'Task',
                    } as never)
                  }
                >
                  Add Task
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void updateTask.mutateAsync({ id: targetId } as never)}
                >
                  Update Task
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => targetId && void deleteTask.mutateAsync(targetId as never)}
                >
                  Delete Task
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void recordProjectTime.mutateAsync({} as never)}
                >
                  Record Time
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void approveProjectTime.mutateAsync(targetId as never)}
                >
                  Approve Time
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void createSoDraft.mutateAsync({} as never)}
                >
                  New SO Draft
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    targetId && void updateSoDraft.mutateAsync({ id: targetId } as never)
                  }
                >
                  Update SO Draft
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void submitSoDraft.mutateAsync(targetId)}
                >
                  Submit SO Draft
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => targetId && void cancelSoDraft.mutateAsync(targetId)}
                >
                  Cancel SO Draft
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void createFxDraft.mutateAsync({} as never)}
                >
                  New FX Draft
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void submitFxDraft.mutateAsync(targetId)}
                >
                  Submit FX Draft
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => targetId && void cancelFxDraft.mutateAsync(targetId)}
                >
                  Cancel FX Draft
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void promoQuote.mutateAsync({})}
                >
                  Quote Promotions
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void unmatchLine.mutateAsync(targetId as never)}
                >
                  Unmatch Bank Line
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void saveBillingCfg.mutateAsync({} as never)}
                >
                  Save Billing Config
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    targetId && void updateInvoice.mutateAsync({ id: targetId } as never)
                  }
                >
                  Update Invoice
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    targetId && void updateCustomer.mutateAsync({ id: targetId } as never)
                  }
                >
                  Update Customer
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void createOpp.mutateAsync({} as never)}
                >
                  New Opportunity
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void updateOpp.mutateAsync({ id: targetId } as never)}
                >
                  Update Opportunity
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    targetId && void receiveGoods.mutateAsync({ id: targetId } as never)
                  }
                >
                  Receive Goods
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void recordTillOrder.mutateAsync({} as never)}
                >
                  Till Record Order
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void bankTransfer.mutateAsync({} as never)}
                >
                  Till Bank Transfer
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => targetId && void voidTillOrder.mutateAsync(targetId as never)}
                >
                  Till Void Order
                </Button>
              </div>
              <pre className="max-h-48 overflow-auto rounded-xl bg-[hsl(var(--surface-muted))] p-3">
                {JSON.stringify(
                  {
                    appointments: (appointments.data ?? []).length,
                    project: projectDetail.data ?? null,
                    projectTasks: projectTasks.data ?? [],
                    localProjects: localProjects.data ?? [],
                    localTime: localTime.data ?? [],
                    localCost: localCost.data ?? null,
                    localBilling: localBilling.data ?? null,
                    salesOrder: salesOrder.data ?? null,
                    salesOrderDrafts: salesOrderDrafts.data ?? [],
                    salesOrderDraft: salesOrderDraft.data ?? null,
                    fxDrafts: fxDrafts.data ?? [],
                    fxDraft: fxDraft.data ?? null,
                    budgets: budgets.data ?? [],
                    budgetVariance: budgetVariance.data ?? null,
                    taxReturn: taxReturn.data ?? null,
                    lateFeePolicy: lateFeePolicy.data ?? null,
                    customerBalance: customerBal.data ?? null,
                    transactionBalance: txBal.data ?? null,
                    dimensionTotals: dimensionTotals.data ?? null,
                    tsProfit: tsProfit.data ?? null,
                    tsBilling: tsBilling.data ?? null,
                    partyActivity: partyActivity.data ?? [],
                    invoicesInfinite: invoicesInf.data?.pages.length ?? 0,
                    docRevisions: docRevisions.data ?? [],
                    poDetail: poDetail.data ?? null,
                    abandonedSessions: abandonedSessions.data ?? [],
                  },
                  null,
                  2,
                )}
              </pre>
            </CardContent>
          </Card>
        ) : null}

        {tab === 'inventory' && canInventory ? (
          <Card>
            <CardHeader>
              <CardTitle>{t('workbench.tabs.inventory')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void updateProdTrans.mutateAsync({ id: targetId })}
                >
                  Update Translations
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void serialHold.mutateAsync({ serialId: targetId })}
                >
                  Hold Serial
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void draftPoReorder.mutateAsync({} as never)}
                >
                  Draft PO from Reorder
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void mrpPlan.mutateAsync({})}
                >
                  Run MRP Plan
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void createVehicle.mutateAsync({} as never)}
                >
                  Add Vehicle
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void regWarranty.mutateAsync({} as never)}
                >
                  Register Warranty
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void consumePkg.mutateAsync({} as never)}
                >
                  Consume Credit
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void reversePkg.mutateAsync({} as never)}
                >
                  Reverse Credit
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void expirePkg.mutateAsync({} as never)}
                >
                  Expire Credit
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void addParticipant.mutateAsync({} as never)}
                >
                  Add Participant
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => void removeParticipant.mutateAsync({} as never)}
                >
                  Remove Participant
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void payslipPdf.mutateAsync(targetId)}
                >
                  Download Payslip PDF
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    targetId && void updateDept.mutateAsync({ id: targetId, name: noteInput })
                  }
                >
                  Update Department
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void createAtt.mutateAsync({})}
                >
                  Log Attendance
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void updateAtt.mutateAsync({ id: targetId })}
                >
                  Update Attendance
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void notifyDispatch.mutateAsync(targetId)}
                >
                  Notify Dispatch
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void lockCard.mutateAsync(targetId)}
                >
                  Lock Confirmation Card
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void checkPeers.mutateAsync({})}
                >
                  Check Peer Links
                </Button>
              </div>
              <pre className="max-h-48 overflow-auto rounded-xl bg-[hsl(var(--surface-muted))] p-3">
                {JSON.stringify(
                  {
                    warehouseStock: whStock.data ?? [],
                    lowStock: lowStock.data ?? [],
                    varMatrix: varMatrix.data ?? null,
                    varStock: varStock.data ?? [],
                    costTrail: costTrail.data ?? [],
                    layersByVariant: layersVar.data ?? [],
                    duplicatesCompare: dupCompare.data ?? [],
                    serialHolds: serialHolds.data ?? [],
                    lotTrail: lotTrail.data ?? [],
                    unitsByDim: unitsByDim.data ?? [],
                    vehicles: vehicles.data ?? [],
                    orderDeposits: orderDeposits.data ?? [],
                    pkgLedger: pkgLedger.data ?? [],
                    entitySummary: entitySummary.data ?? null,
                    serviceDetail: serviceDetail.data ?? null,
                    attendance: empAttendance.data ?? [],
                  },
                  null,
                  2,
                )}
              </pre>
            </CardContent>
          </Card>
        ) : null}

        {tab === 'licensing' && canLicensing ? (
          <Card>
            <CardHeader>
              <CardTitle>{t('workbench.tabs.licensing')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void activateDevice.mutateAsync({ deviceId: targetId })}
                >
                  Activate Device
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void createSubOrder.mutateAsync({} as never)}
                >
                  Create Sub Order
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void claimSubOrder.mutateAsync(targetId as never)}
                >
                  Claim Sub Order
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void provisionOrder.mutateAsync(targetId as never)}
                >
                  Provision Order
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void verifyOrderPay.mutateAsync({ id: targetId })}
                >
                  Verify Payment
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void createOfflineLic.mutateAsync({})}
                >
                  Create Offline License
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() =>
                    targetId &&
                    void revokeOfflineLic.mutateAsync({ licenseId: targetId, reason: noteInput })
                  }
                >
                  Revoke License
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void activateOfflineSeat.mutateAsync({ licenseId: targetId })}
                >
                  Activate Seat
                </Button>
              </div>
              <pre className="max-h-48 overflow-auto rounded-xl bg-[hsl(var(--surface-muted))] p-3">
                {JSON.stringify(
                  {
                    devices: billingDevices.data ?? [],
                    upgradeCredit: upgradeCredit.data ?? null,
                    offlineLicenses: offlineLicenses.data ?? [],
                    revocations: offlineRevocations.data ?? [],
                    logs: offlineLogs.data ?? [],
                    reviewQueue: offlineReviewQueue.data ?? [],
                  },
                  null,
                  2,
                )}
              </pre>
            </CardContent>
          </Card>
        ) : null}

        {tab === 'analytics' && canAnalytics ? (
          <Card>
            <CardHeader>
              <CardTitle>{t('workbench.tabs.analytics')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void aiQuery.mutateAsync({ prompt: noteInput || 'summary' })}
                >
                  Run AI Query
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void saveAiConfig.mutateAsync({} as never)}
                >
                  Save AI Config
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void setAiQuota.mutateAsync({} as never)}
                >
                  Set AI Quota
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    targetId &&
                    void updateShowcase.mutateAsync({
                      id: targetId,
                      title: noteInput || undefined,
                    } as never)
                  }
                >
                  Update Showcase
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    targetId &&
                    void updateBookingPage.mutateAsync({
                      id: targetId,
                      title: noteInput || undefined,
                    } as never)
                  }
                >
                  Update Booking Page
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void createAvailException.mutateAsync({} as never)}
                >
                  Add Availability Exception
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void deleteAvailException.mutateAsync(targetId)}
                >
                  Delete Availability Exception
                </Button>
              </div>
              <pre className="max-h-48 overflow-auto rounded-xl bg-[hsl(var(--surface-muted))] p-3">
                {JSON.stringify(
                  {
                    inventory: invAnalytics.data ?? null,
                    financial: finAnalytics.data ?? null,
                    events: eventStats.data ?? null,
                    aiConfig: aiConfig.data ?? null,
                    cmsRemote: cmsRemote.content,
                  },
                  null,
                  2,
                )}
              </pre>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </PageTemplate>
  )
}
