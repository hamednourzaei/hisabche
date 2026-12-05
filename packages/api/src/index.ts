// ============================================
// Hisabche API — Barrel Exports (Complete)
// ============================================

// ─── Core Client ──────────────────────────────────────────
export {
  apiClient,
  normalizeBaseUrl,
  setAppEdition,
  getAppEdition,
  registerLocalTransport,
  requestSyncSoon,
  onSyncRequested,
  registerSyncCoordinator,
  runRegisteredSync,
  runRegisteredSyncDetailed,
  type SyncCoordinatorLifecycleState,
  type SyncCoordinatorOutcome,
  registerFallbackTransport,
  localRequest,
  onOfflineRefusal,
  type OfflineRefusal,
  LOCAL_OWNER_HEADER,
  LOCAL_QUEUE_HEADER,
  WORKSPACE_HEADER,
  type AppEdition,
  type LocalTransportRequest,
  type LocalTransportResponse,
  type LocalTransportAdapter,
} from './lib/client'
export {
  executionSiteFor,
  registerDeviceReadiness,
  resetDeviceReadiness,
  type DeviceOperation,
  type ExecutionSite,
} from './lib/execution-site'
export { registerOfflineQueue, type OfflineQueue } from './lib/offline-queue'
export {
  registerEntitySyncReader,
  getEntitySyncReader,
  type EntitySyncEntry,
  type EntitySyncReader,
  type EntitySyncState,
} from './lib/entity-sync-state'
export { asList } from './lib/as-list'
export type { ApiResponse, ApiError } from './lib/client'

// ✅ Token Provider + onUnauthorized
export {
  registerTokenGetter,
  markTokenReady,
  setOfflineTokenMode,
  isOfflineTokenMode,
  getToken,
  hasToken,
  isTokenProviderReady,
  tokenReady,
} from './lib/tokenProvider'
export { apiErrorCode, apiErrorMessage } from './lib/api-error-message'
export { apiErrorFields, type ApiFieldError } from './lib/api-error-fields'
// The unread badge refreshes when THIS tab causes a notification.
export { createNotificationMutationCache } from './lib/notification-refresh'
export {
  setOnUnauthorized,
  setRefreshSession,
  setStepUpHandler,
  STEP_UP_REQUIRED_CODE,
  setOnSubscriptionExpired,
  SUBSCRIPTION_EXPIRED_CODE,
} from './lib/client'

// ─── Storage Adapter (platform agnostic) ──────────────────
export {
  registerStorage,
  getStorage,
  readStorage,
  writeStorage,
  removeStorage,
  STORAGE_KEYS,
  type KeyValueStorage,
} from './storage'
export { createWebStorage } from './storage/web'

// ─── Auth Hooks ───────────────────────────────────────────
export {
  useLogin,
  useSignUp,
  useLogout,
  useCurrentUser,
  useAuthSessions,
  useRevokeAllSessions,
  useDeleteAccount,
  type AuthSessionSummary,
} from './hooks/auth'

// ─── Invoices ─────────────────────────────────────────────
export {
  useInvoices,
  useInvoicesInfinite,
  useInvoice,
  useCreateInvoice,
  useUpdateInvoice,
  usePostInvoiceToLedger,
  usePostUnpostedInvoices,
  useExchangeInvoice,
  type PostUnpostedSummary,
  type InvoiceLedgerPostResult,
  useDeleteInvoice,
  invoiceKeys,
  type InvoiceWithCustomer,
  type InvoiceListSummary,
  type InvoiceSummaryBucket,
} from './hooks/invoices'

// ─── Products ─────────────────────────────────────────────
export {
  useProducts,
  useProduct,
  useProductsByIds,
  useProductCategories,
  useCreateProduct,
  useUpdateProduct,
  useDeleteProduct,
  useRecordWaste,
  productKeys,
  lookupProductByBarcode,
  useProductBarcodes,
  useProductImages,
  useAddProductImage,
  useRemoveProductImage,
  useReorderProductImages,
  useSetProductImageAlt,
  productImageKeys,
  PRODUCT_IMAGE_LIMIT,
  type ProductImage,
  useAddProductBarcode,
  useRemoveProductBarcode,
  productBarcodeKeys,
  type ProductBarcode,
  type BarcodeLookup,
  type StockSummary,
  // The read's own shape. Exported because `useProducts` hands it back: without
  // it the inferred type of every hook that wraps `useProducts` can only be
  // named through a deep path, and a `declaration` build refuses (TS2742).
  type ProductPage,
  type ProductsReadOptions,
} from './hooks/products'

// ─── Customers ────────────────────────────────────────────
export {
  useCustomers,
  useCustomer,
  useCreateCustomer,
  useUpdateCustomer,
  useDeleteCustomer,
  customerKeys,
} from './hooks/customers'

// ─── Transactions ─────────────────────────────────────────
export {
  useTransactions,
  useCreateTransaction,
  useLedger,
  transactionKeys,
} from './hooks/transactions'

// ─── Audit trail (G4) ─────────────────────────────────────
// The COMPLIANCE record — `audit_logs`. Deliberately separate from
// `useActivities`, which is the interface's feed over `activities`.
export {
  useAuditTrail,
  useRecordHistory,
  auditTrailKeys,
  type AuditEntry,
  type AuditPage,
  type AuditTrailFilters,
} from './hooks/audit-trail'

// ─── Permission Matrix (G3) ───────────────────────────────
export {
  usePermissionMatrix,
  useSetPermissionCapability,
  useSetPermissionCell,
  type InvoiceCapabilityGrant,
  useAssignProfile,
  useRoleMembers,
  useCreateCustomRole,
  useRenameCustomRole,
  useDeleteCustomRole,
  permissionMatrixKeys,
  type AccessLevel,
  type MatrixModule,
  type MatrixRole,
  type MatrixCell,
  type PermissionMatrix,
  type RoleMember,
} from './hooks/permission-matrix'

// ─── Branches ─────────────────────────────────────────────
// G2: /api/branches existed since the branch migration with no client hook,
// so the product could not show or pick a branch anywhere.
export {
  useBranches,
  useBranchTree,
  useCreateBranch,
  branchKeys,
  type Branch,
  type BranchEmployee,
  type BranchTreeNode,
  type CreateBranchInput,
} from './hooks/branches'

// ─── Payments (AR / AP) ───────────────────────────────────
// The one client-side path for money moving between the business and a party.
// `useCreateTransaction` is NOT that path — see hooks/payments.ts.
export {
  usePayments,
  useOpenInvoices,
  usePartySummary,
  usePartyLedger,
  usePartyActivity,
  useRecordPayment,
  useCheques,
  useCreateCheque,
  useTransitionCheque,
  useCancelPayment,
  paymentKeys,
  type PaymentDirection,
  type PaymentPartyType,
  type PaymentRecord,
  type RecordPaymentInput,
  type OpenInvoice,
  type PartySummary,
  type CustomerReturnEffects,
  useCustomerReturnEffects,
  type PartyLedger,
  type PartyLedgerRow,
  type PartyActivity,
  type PartyMonthlyActivity,
  type PartyProduct,
  type AgingBuckets,
} from './hooks/payments'

// ─── Invoice ↔ payments ↔ journal (H2) ────────────────────
// What an invoice's `paid_amount` is actually made of, and the entry it
// produced. Both lived in the database with nothing able to reach them.
export {
  useInvoiceRelated,
  invoiceRelatedKeys,
  type InvoiceRelated,
  type InvoicePaymentLink,
  type InvoiceJournalLink,
} from './hooks/invoice-related'

// ─── Stock history (H4) ───────────────────────────────────
// The movements behind a product's on-hand figure. Phase C made them the
// source of truth for quantity and nothing could read them.
export {
  useStockHistory,
  stockHistoryKeys,
  type StockHistory,
  type StockMovementRecord,
} from './hooks/stock-history'

// ─── Workspace backup (G7) ────────────────────────────────
// The real rows, not the localStorage list of backups that never contained
// anything.
export {
  useWorkspaceBackup,
  useDownloadWorkspaceBackup,
  useRestoreWorkspaceBackup,
  type BackupFileFormat,
  type WorkspaceBackup,
  type WorkspaceBackupMeta,
  type WorkspaceRestoreResult,
} from './hooks/backup'

// ─── Realtime ─────────────────────────────────────────────
export { useRealtime, useActiveWorkspaceId } from './hooks/useRealtime'
// Who is signed in right now — Supabase Presence, not a table.
export { usePresence, type PresenceMember } from './hooks/usePresence'

// The workspace registry. `@hisabche/store` calls `setActiveWorkspaceId`,
// because it depends on this package and not the reverse — see
// lib/active-workspace.ts for why the value is pushed rather than pulled.
export {
  getActiveWorkspaceId,
  setActiveWorkspaceId,
  onActiveWorkspaceChange,
} from './lib/active-workspace'

// ─── Dashboard ────────────────────────────────────────────
export {
  useDashboardKPIs,
  useAIInsights,
  useDashboardSales,
  useLowStockVariants,
  useTodaySessions,
  usePackageCreditsLow,
  useOpenRepairTickets,
  dashboardKeys,
  type DashboardKPIs,
  type AIInsight,
  type SalesDataPoint,
  type SalesChartData,
  type LowStockVariantItem,
  type LowStockVariantsResponse,
  type TodaySessionItem,
  type TodaySessionsResponse,
  type PackageCreditLowItem,
  type PackageCreditsLowResponse,
  type OpenRepairTicketItem,
  type OpenRepairTicketsResponse,
} from './hooks/dashboard'

// ─── Employees ────────────────────────────────────────────
export {
  useEmployees,
  useEmployee,
  useCreateEmployee,
  useUpdateEmployee,
  useDeleteEmployee,
  employeeKeys,
} from './hooks/employees'

// ─── Projects ─────────────────────────────────────────────
export {
  useProjects,
  useProject,
  useCreateProject,
  useUpdateProject,
  useDeleteProject,
  useProjectTasks,
  useCreateProjectTask,
  useUpdateProjectTask,
  useDeleteProjectTask,
  useProjectMembers,
  useAddProjectMember,
  useRemoveProjectMember,
  useProjectTimeEntries,
  useCreateProjectTimeEntry,
  useUpdateProjectTimeEntry,
  useDeleteProjectTimeEntry,
  useBillProjectMilestone,
  projectKeys,
  projectTaskKeys,
  projectMembersKeys,
  projectTimeEntriesKeys,
} from './hooks/projects'

// ─── Workspace ────────────────────────────────────────────
export {
  useWorkspaces,
  useWorkspaceMembers,
  useCreateWorkspace,
  useUpdateWorkspace,
  useUploadBrandAsset,
  useDeleteBrandAsset,
  type UploadBrandAssetInput,
  type UploadBrandAssetResponse,
  type DeleteBrandAssetInput,
  useInviteMember,
  useCreateMemberDirect,
  useSetMemberSuspension,
  useRemoveMember,
  useWorkspaceInvites,
  useCancelInvite,
  useLeaveWorkspace,
  type PendingInvite,
  useUpdateMemberRole,
  workspaceKeys,
  type CreateMemberDirectInput,
} from './hooks/workspace'

// ─── Payroll ──────────────────────────────────────────────
export {
  usePayrolls,
  usePayrollSummary,
  useCreatePayroll,
  useSettlePayroll,
  useBookPayroll,
  payrollKeys,
} from './hooks/payroll'

// ─── Referrals ────────────────────────────────────────────
export {
  useReferralOverview,
  referralLink,
  referralKeys,
  type ReferralOverview,
  type ReferralRow,
  type ReferralSummary,
  type ReferralTerms,
} from './hooks/referrals'
export {
  useLeaves,
  useCreateLeave,
  useDecideLeave,
  useLeaveBalance,
  useLeavePolicies,
  useCreateLeavePolicy,
  useUpdateLeavePolicy,
  useRunLeaveAccrual,
  leaveKeys,
  type Leave,
  type LeaveType,
  type CreateLeaveInput,
  type LeaveBalance,
  type LeavePolicy,
} from './hooks/leaves'

// ─── Stock reservations / ATP (V58) ──────────────────────
export {
  useAvailableToPromise,
  useReservations,
  useReserveStock,
  useReleaseReservation,
  useSettleReservation,
  reservationKeys,
  type StockReservation,
  type ReservationStatus,
  type AvailableToPromise,
  type ReserveStockInput,
  type ReserveStockResult,
} from './hooks/inventory-reservations'

// ─── Permissions ──────────────────────────────────────────
export {
  useRoles,
  usePermissions,
  useCreateRole,
  useDeleteRole,
  permissionKeys,
} from './hooks/permissions'

// ─── Audit ────────────────────────────────────────────────
export {
  useAuditLogs,
  useVerifyAuditLog,
  auditKeys,
  type AuditLog,
  type AuditResponse,
  type AuditChainVerdict,
} from './hooks/audit'

// ─── Accounting ───────────────────────────────────────────
export {
  useAccounts,
  useCreateAccount,
  useJournalEntries,
  useCreateJournalEntry,
  useTrialBalance,
  useGeneralLedger,
  useBalanceSheet,
  useIncomeStatement,
  useProfitReportsByCurrency,
  useVariantAttributeReport,
  useCostObjectProfitReport,
  type VariantAttributeReportRow,
  type ProfitReport,
  type ProductProfitRow,
  type CostStatus,
  accountingKeys,
  type Account,
  type AccountRootType,
  type JournalEntry,
  type JournalEntryStatus,
  type JournalLine,
  type TrialBalance,
  type GeneralLedgerLine,
  type GeneralLedgerResult,
  type TrialBalanceResult,
  type BalanceSheet,
  type IncomeStatement,
} from './hooks/accounting'

// ─── CRM ──────────────────────────────────────────────────
export {
  useInteractions,
  useCustomerCrm,
  useCreateInteraction,
  useUpdateInteractionStatus,
  useRecordCustomerOutcome,
  useSubjectSuggestions,
  useOpportunities,
  useCreateOpportunity,
  useUpdateOpportunity,
  crmKeys,
  type Interaction,
  type CreateInteractionInput,
  type TaskStatus,
  type InteractionCustomer,
  type InteractionStatusEvent,
  type CustomerOutcome,
  type RecordCustomerOutcomeInput,
  type Opportunity,
  type CustomerCrm,
  type CustomerCrmSummary,
} from './hooks/crm'

// ─── Business analysis ────────────────────────────────────
export {
  useCollectionsWorklist,
  useCustomerRisk,
  useSupplierAnalysis,
  useBreakEven,
  useCohorts,
  useWorkingCapital,
  analysisKeys,
  type CollectionsWorklist,
  type CustomerRisk,
  type SupplierAnalysis,
  type BreakEvenAnalysis,
  type CohortAnalysis,
  type WorkingCapitalAnalysis,
  type ReminderTone,
  usePeerBenchmark,
  type PeerBenchmark,
} from './hooks/analysis'

// ─── Installment plan of an invoice (#123) ────────────────
export {
  useInstallmentPlan,
  useSaveInstallmentPlan,
  useClearInstallmentPlan,
  installmentKeys,
  type InstallmentPlan,
  type InstallmentLine,
} from './hooks/installments'

// ─── Late payment fees (#124) ─────────────────────────────
export {
  useLateFeePolicy,
  useSaveLateFeePolicy,
  useLateFeePreview,
  useAssessLateFee,
  lateFeeKeys,
  type LateFeePreview,
  type LateFeeLine,
  type LateFeeAssessment,
  type LateFeeState,
} from './hooks/late-fees'

// ─── Where the business is: the zone «today» is read in ───
export {
  useWorkplaceTimeZones,
  useSetWorkspaceTimeZone,
  useSetBranchTimeZone,
  workplaceTimeZoneKeys,
  type WorkplaceTimeZones,
} from './hooks/workplace-time-zone'

// ─── Attendance terminals (fingerprint / face / card) ─────
export {
  useAttendanceDevices,
  useRegisterAttendanceDevice,
  useRotateAttendanceDeviceKey,
  useRevokeAttendanceDevice,
  useUnmatchedDeviceUsers,
  useDeviceIdentities,
  useMapDeviceIdentity,
  useHeldDeviceDays,
  useAcceptHeldDeviceDay,
  attendanceDeviceKeys,
  type HeldDeviceDay,
  type AttendanceDevice,
  type AttendanceDeviceMethod,
  type AttendanceDeviceList,
  type AttendanceDeviceInput,
  type UnmatchedDeviceUser,
  type DeviceIdentity,
  type DeviceSettlement,
} from './hooks/attendance-devices'

// ─── An employee's personal attendance link ───────────────
export {
  useAttendanceLink,
  useCreateAttendanceLink,
  useRevokeAttendanceLink,
  useForgetAttendancePhone,
  useAttendanceSubmissions,
  useDecideAttendanceSubmission,
  attendanceLinkKeys,
  type AttendanceLink,
  type AttendanceLinkStatus,
  type AttendanceSubmission,
  type AttendanceDaySubmissions,
} from './hooks/attendance-links'

// ─── Daily attendance sheet (#100) ────────────────────────
export {
  useAttendanceSheet,
  useMarkAttendance,
  attendanceKeys,
  useWorkShifts,
  useCreateWorkShift,
  useSetWorkShiftActive,
  shiftKeys,
  useShiftPlan,
  useAssignShift,
  useCancelShiftAssignment,
  shiftPlanKeys,
  type PlannedShift,
  type ShiftDayPlan,
  type WorkShift,
  type AttendanceSheet,
  type AttendanceSheetRow,
  type AttendanceRecord,
  type AttendanceMarkInput,
  type AttendanceMarkStatus,
} from './hooks/attendance'

// ─── Promotions (#114–#117) ───────────────────────────────
export {
  usePromotions,
  useSavePromotion,
  useSetPromotionActive,
  promotionKeys,
} from './hooks/promotions'

// ─── Price lists (#19) ────────────────────────────────────
export {
  usePriceLists,
  usePriceList,
  useCustomerPriceList,
  useSavePriceList,
  useSetPriceListActive,
  useSetPriceListItems,
  useAssignPriceList,
  priceListKeys,
  type PriceListDetail,
} from './hooks/price-lists'

// ─── Gift cards, store credit & loyalty (G01/G02/G65) ─────
export {
  useGiftCards,
  useIssueGiftCard,
  useRedeemGiftCard,
  useStoreCredit,
  useIssueStoreCredit,
  useLoyaltyBalance,
  useMutateLoyaltyPoints,
  loyaltyCreditKeys,
  type GiftCardRow,
} from './hooks/loyalty-credit'

// ─── Notes on a record (#103) ─────────────────────────────
export {
  useEntityNotes,
  useAddEntityNote,
  noteKeys,
  type EntityNote,
  type NoteEntityType,
} from './hooks/notes'

// ─── Loans and investments (#125 #126) ────────────────────
export {
  useLoanFacilities,
  useCreateLoanFacility,
  useSetLoanFacilityActive,
  useInvestmentHoldings,
  useCreateInvestmentHolding,
  useUpdateInvestmentHolding,
  financingKeys,
  type LoanFacility,
  type LoanFacilities,
  type LoanFacilityInput,
  type FacilityKind,
  type InvestmentHolding,
  type InvestmentHoldings,
} from './hooks/financing'

// ─── Custom fields (#141–#143) ────────────────────────────
export {
  useCustomFieldRecord,
  useSaveCustomFieldValues,
  useDefineCustomField,
  useSetCustomFieldActive,
  customFieldKeys,
  type CustomField,
  type CustomFieldRecord,
  type CustomFieldInput,
  type CustomFieldEntity,
  type CustomFieldType,
  type CustomFieldValue,
} from './hooks/custom-fields'

// ─── Report builder (#145) ────────────────────────────────
export {
  useReportCatalog,
  useSavedReports,
  useSaveReport,
  useRetireReport,
  useReportRun,
  customReportKeys,
  useReportDashboards,
  useSaveReportDashboard,
  useRetireReportDashboard,
  reportDashboardKeys,
  type ReportDashboard,
  type ReportDashboardTile,
  type ReportCatalog,
  type SavedReport,
  type ReportRun,
  type ReportDimension,
  type ReportMeasure,
} from './hooks/custom-reports'

// ─── AI assistants (MCP): the approval queue ──────────────
export {
  useAiActionRequests,
  useDecideAiActionRequest,
  mcpEndpointUrl,
  aiRequestKeys,
  type AiActionRequest,
  type AiRequestStatus,
} from './hooks/ai-requests'

// ─── Customer campaigns and NPS (#106, #112) ──────────────
export {
  useCampaigns,
  useCampaignDetail,
  useCampaignPreview,
  useCreateCampaign,
  useLaunchCampaign,
  useCancelCampaign,
  useFeedbackView,
  useAnswerFeedback,
  useUnsubscribeFeedback,
  campaignKeys,
  type Campaign,
  type CampaignInput,
  type CampaignKind,
  type CampaignSegment,
  type CampaignLanguage,
  type CampaignChannel,
  type CampaignPreview,
  type CampaignDetail,
  type FeedbackView,
} from './hooks/campaigns'

// ─── Saved views (#87, #89) ───────────────────────────────
export {
  useSavedViews,
  useCreateSavedView,
  useUpdateSavedView,
  useRemoveSavedView,
  savedViewKeys,
  type SavedView,
  type SavedViewLook,
} from './hooks/saved-views'

// ─── Undo disclosure (#81) ────────────────────────────────
export {
  useCompensationPlan,
  type CompensationAnswer,
  type CompensationKind,
} from './hooks/compensation'

// ─── Automations (recurring invoices) ─────────────────────
export {
  useAutomations,
  useCreateRecurringInvoice,
  useUpdateAutomation,
  useRemoveAutomation,
  useAutomationRuns,
  useRunAutomationNow,
  useRunMonthEnd,
  useCreateMonthEndAutomation,
  automationKeys,
  type Automation,
  type AutomationRun,
  type MonthEndResult,
  type MonthEndStep,
} from './hooks/automations'

// ─── Manufacturing ────────────────────────────────────────
export {
  useBOMs,
  useWorkOrders,
  useCreateWorkOrder,
  useUpdateWorkOrder,
  useProductionDefinition,
  useSaveProductionDefinition,
  useProduce,
  useProductionRuns,
  useProductionRun,
  useManufacturingReport,
  manufacturingKeys,
  mapBom,
  mapWorkOrder,
  type BOM,
  type WorkOrder,
  type ProductionDefinition,
  type ProductionRun,
  type ProductionRunDetail,
  type ProductionRunLine,
  type ProduceResult,
  type ManufacturingReport,
} from './hooks/manufacturing'

// ─── Purchasing ───────────────────────────────────────────
export {
  usePurchaseOrders,
  usePurchaseOrder,
  useCreatePurchaseOrder,
  useReceiveGoods,
  useCreateDraftPurchaseOrdersFromSuggestions,
  useThreeWayMatch,
  useSupplierScorecard,
  useSuppliers,
  useCreateSupplier,
  purchasingKeys,
  supplierKeys,
  type Supplier,
  type PurchaseOrder,
  type PurchaseOrderItem,
  type ThreeWayMatchMismatch,
  type ThreeWayMatchResponse,
  type SupplierScorecardItem,
} from './hooks/purchasing'

// ─── Billing & Subscription ───────────────────────────────
export {
  usePlans,
  useSubscription,
  useTrialStatus,
  useUsage,
  useUpgrade,
  useUpgradeRequests,
  useCancelUpgradeRequest,
  useCancelSubscription,
  billingKeys,
  type UpgradeRequest,
  type SubscriptionEvent,
  type UpgradeHistory,
  type PaymentMethod,
  type BillingPlan,
  type UsageReport,
  type TrialStatus,
  type SubscriptionAccess,
  type CurrentSubscription,
} from './hooks/billing'

// ─── Wallet (one per business) ─────────────────────────────
export {
  useWallet,
  useWalletTransactions,
  useWalletTopups,
  useRequestWalletTopup,
  useCancelWalletTopup,
  usePayUpgradeFromWallet,
  walletKeys,
  type WalletBalance,
  type WalletMethodKind,
  type WalletPaymentMethod,
  type WalletTransaction,
  type WalletTransactionKind,
  type WalletTopup,
  type WalletTopupStatus,
  type WalletOverview,
  type WalletTopupInput,
  type WalletPayResult,
} from './hooks/wallet'

// ─── Goods marketplace (seller side + shared public types) ──
export {
  useMarketSeller,
  useSaveMarketSellerProfile,
  useSaveMarketListing,
  useDeleteMarketListing,
  marketKeys,
  type MarketPublicSeller,
  type MarketPublicListing,
  type MarketPublicListingDetail,
  type MarketPublicList,
  type MarketSitemap,
  type MarketAvailability,
  type MarketSellerProfile,
  type MarketSellerProfileInput,
  type MarketListing,
  type MarketListingInput,
  type MarketListingStatus,
  type MarketSellerOverview,
} from './hooks/market'

// ─── Notifications ─────────────────────────────────────────
export {
  useNotifications,
  useUnreadCount,
  useMarkAsRead,
  useMarkAllAsRead,
  notificationKeys,
  type Notification,
} from './hooks/notifications'

// ═══════════════════════════════════════════════════════════
// ─── ✅ Activity Hooks ─────────────────────────────────────
// ═══════════════════════════════════════════════════════════

export {
  // ─── Query Keys ──────────────────────────────────────────
  activityKeys,

  // ─── Get Hooks ──────────────────────────────────────────
  useActivities,
  useInfiniteActivities,
  // ✅ renamed to avoid collision with hooks/notifications' useUnreadCount
  useUnreadCount as useUnreadActivityCount,
  useActivityFilterCounts,
  type ActivityFilterCounts,
  useEntityActivities,
  useEntitySummary,

  // ─── Mutation Hooks ─────────────────────────────────────
  // ✅ renamed to avoid collision with hooks/notifications' useMarkAsRead / useMarkAllAsRead
  useMarkAsRead as useMarkActivityAsRead,
  useMarkAllAsRead as useMarkAllActivitiesAsRead,

  // ─── Types ──────────────────────────────────────────────
  type ActivityItemDto,
  type ActivityGroupDto,
  type EntitySummaryDto,
  type ActivityFilter,
  type Activity,
  type ActivityGroup,
  type EntitySummary,
} from './hooks/activity'

// ─── Offline activities ────────────────────────────────
// V65: ONE implementation, in the package that owns the query and the
// mutations. `packages/ui/src/hooks/activity/useOfflineActivities.ts` re-exports
// this; it used to hold a second 308-line copy that invented its own DTOs.
export {
  useOfflineActivities,
  type OfflineActivitiesResult,
  type OfflineActivitySyncStatus,
} from './hooks/useOfflineActivities'

// ─── Activity Types (از فایل types) ──────────────────────
export type {
  ActivityDto,
  // ActivityItemDto, // ❌ از hooks/activity export شده
  // ActivityGroupDto, // ❌ از hooks/activity export شده
  // EntitySummaryDto, // ❌ از hooks/activity export شده
  PaginatedActivitiesResponse,
} from './types/activity.types'

// ─── Business rules (when a document waits for approval) ───
export {
  useBusinessRules,
  useCreateBusinessRule,
  ruleKeys,
  type BusinessRule,
  type RuleCondition,
  type RuleEntity,
} from './hooks/business-rules'

// ─── Workflow ─────────────────────────────────────────────
export {
  useWorkflows,
  useWorkflow,
  useCreateWorkflow,
  useWorkflowInstances,
  useWorkflowInstanceDetail,
  useWorkflowInstance,
  useStartWorkflowInstance,
  usePerformWorkflowAction,
  useEscalationPolicy,
  useSetEscalationPolicy,
  workflowKeys,
  type EscalationPolicy,
  type Workflow,
  type WorkflowStep,
  type WorkflowInstance,
  type WorkflowActionRecord,
  type WorkflowFilters,
  type InstanceFilters,
  type WorkflowEntityType,
  type WorkflowStatus,
  type WorkflowActionType,
  type ApproverRole,
} from './hooks/use-workflow'

// ─── Tier 1/2 capabilities ────────────────────────────────
// Six destinations, six hook modules. Exported by name rather than with a
// star so a future collision is a compile error here, not a silently shadowed
// hook at a call site.
export {
  tillKeys,
  useCurrentSession,
  useSession,
  useAbandonedSessions,
  useOpenSessions,
  useSetTillSuspended,
  useTillLabels,
  useSetTillLabel,
  useRemoveTill,
  useOpenSession,
  useRecordOrder,
  useRecordCashMovement,
  useCloseSession,
  useVoidOrder,
  useSessionLedger,
  useBankTransfer,
  useRecordOpeningCapital,
  useCashFlow,
  usePosZReport,
  type CashFlowDay,
  type DrawerEntry,
  type DrawerEntryKind,
  type DrawerLedger,
  type PosSession,
  type PosPaymentMethod,
  type SessionTotals,
  type AbandonedSession,
  type RecordOrderInput,
} from './hooks/till'

export {
  assetKeys,
  useAssets,
  useAssetSchedule,
  useCreateAsset,
  usePostDepreciation,
  useDisposeAsset,
  type FixedAsset,
  type ScheduleRow,
  type CreateAssetInput,
  type DepreciationMethod,
  type DepreciationRunResult,
  type DisposalResult,
} from './hooks/assets'

export {
  bankKeys,
  useBankStatements,
  useMatchSuggestions,
  useBankCategorySuggestions,
  type BankCategorySuggestions,
  type BankCategoryVerdict,
  useReconciliation,
  useImportStatement,
  useReconcileLine,
  useUnmatchLine,
  type BankStatement,
  type MatchSuggestion,
  type MatchReason,
  type ReconciliationSummary,
  type ImportStatementInput,
} from './hooks/bank'

export {
  budgetKeys,
  useBudgets,
  useBudgetVariance,
  useSaveBudget,
  useCheckSpend,
  useBudgetReport,
  useBudgetRevisions,
  useSubmitBudget,
  useApproveBudget,
  useArchiveBudget,
  useReviseBudget,
  type Budget,
  type BudgetType,
  type BudgetStatusCode,
  type BudgetPerformance,
  type BudgetReport,
  type BudgetReportRow,
  type BudgetReportFilter,
  type BudgetRevisionRow,
  type SaveBudgetInput,
  type BudgetAction,
  type BudgetPeriod,
  type BudgetStatus,
  type BudgetCheck,
  type VarianceRow,
} from './hooks/budgets'

export {
  migrationKeys,
  useMigrations,
  useMigration,
  useScanMigration,
  useInspectImport,
  type ImportInspection,
  type ImportTable,
  useSaveMapping,
  useDryRun,
  useCommitMigration,
  useCancelMigration,
  type MigrationEntity,
  type MigrationSourceType,
  type MigrationStatus,
  type MigrationJob,
  type MigrationDiscovery,
  type MappingStatus,
  type MappingSuggestion,
  type SourceGuess,
  type Finding,
  type FindingSeverity,
  type DryRunSummary,
  type ReconciliationLine,
} from './hooks/migrations'

export {
  timesheetKeys,
  useTimesheetSummary,
  useBillingPreview,
  useProjectProfitability,
  useLogTime,
  useSaveBillingConfig,
  type BillingMethod,
  type ProjectBillingConfig,
  type TimeTotals,
  type BillableLine,
  type ProjectProfitability,
  type LogTimeInput,
} from './hooks/timesheets'

export {
  expiryKeys,
  useBatches,
  useSerials,
  useExpiryReport,
  useLotTrail,
  useReceiveBatch,
  useUpdateBatchDates,
  useRecallBatch,
  useReleaseBatchRecall,
  useReceiveSerials,
  useAssignSerialsToSale,
  type StockBatch,
  type SerialUnit,
  type SerialStatus,
  type ExpiryState,
  type ExpiryBucket,
  type ExpiryReport,
} from './hooks/expiry'

// ─── Offline conflicts ────────────────────────────────────
// The review queue for offline writes the server refused, and the only place
// a decision about one can be applied.
export {
  conflictKeys,
  useConflicts,
  useConflict,
  useOpenConflictCount,
  useResolveConflict,
  type Conflict,
  type ConflictSummary,
  type ConflictEntity,
  type FieldDivergence,
  type ResolutionChoice,
  type ResolveConflictInput,
} from './hooks/conflicts'

// ─── Separation of duties ─────────────────────────────────
export {
  governanceKeys,
  useSoD,
  useMyCapabilities,
  useMemberBlocks,
  useSetMemberBlocks,
  type MemberBlocksData,
  useSoDOverrides,
  useSaveSoD,
  type SoDMode,
  type SoDRule,
  type SoDSettings,
  type SoDOverride,
} from './hooks/governance'

// ─── Units of measure (T2) ───
export {
  unitKeys,
  useUnits,
  useCreateUnit,
  useUnitsByDimension,
  type Unit,
  type UnitDimension,
  type UnitsResponse,
} from './hooks/units'

// ─── Exchange rates (T10) ───
export {
  rateKeys,
  useExchangeRates,
  useSetExchangeRate,
  useCustomUnits,
  useSetCustomUnit,
  useDeleteCustomUnit,
  type CustomUnitQuote,
  type CustomUnitList,
  useBaseCurrency,
  useSetBaseCurrency,
  baseCurrencyKeys,
  type BaseCurrency,
  rateOn,
  convertVia,
  type RateQuote,
} from './hooks/currency-rates'

// ─── Business profile of the workspace (V53 D4) ───
export {
  useWorkspaceProfile,
  useSaveWorkspaceProfile,
  workspaceProfileKeys,
  type WorkspaceProfileView,
  useOperationalProfile,
  useSaveOperationalDna,
  useSaveOnboardingProgress,
  operationalProfileKeys,
  type OperationalProfileView,
} from './hooks/workspace-profile'

// ─── AI assistant (T13) ───
export {
  aiKeys,
  useAiAvailability,
  useAskAi,
  useTranslateDocument,
  useAiConfig,
  useSaveAiConfig,
  useSetAiQuota,
  type AiQuota,
  type AiAvailability,
  type AiAnswer,
  type AiQuotaExceeded,
  type AiConfigStatus,
  type DocumentTranslation,
} from './hooks/ai-chat'

// ─── AI action pipeline (ai_pipeline_v2) ───
export {
  aiPipelineKeys,
  useAiPipelineSettings,
  useSaveAiPipelineSettings,
  useStartAiPipelineRun,
  useAnswerAiPipelineRun,
  useCancelAiPipelineRun,
  type AiPipelineOperation,
  type AiPipelineStatus,
  type AiPipelineQuestion,
  type AiPipelineChange,
  type AiPipelineWarning,
  type AiPipelineProposal,
  type AiPipelineStep,
  type AiPipelineRun,
  type AiPipelineSettings,
} from './hooks/ai-pipeline'

// ─── Reading a photographed document (#16) ───
export {
  useReadDocument,
  useConfirmDocument,
  type DocumentReading,
  type DocumentDraft,
  type ReadField,
  type ReadConfidence,
  type ConfirmDocumentInput,
} from './hooks/ingest'

// ─── Inventory & intelligence operations (T11) ───
export {
  inventoryOpsKeys,
  useProductUnits,
  useSaveProductUnits,
  useCycleCounts,
  useCycleCount,
  useCancelCycleCount,
  useCreateCycleCount,
  useRecordCount,
  useCompleteCycleCount,
  useReorderSuggestions,
  useDeadStock,
  useShiftHistory,
  useCashForecast,
  useStaleOpportunities,
  type ProductUnit,
  type ProductUnitInput,
  type CycleCount,
  type CycleCountStatus,
  type CycleCountLine,
  type ReorderSuggestion,
  type DeadStockItem,
  type ShiftHistoryEntry,
  type CashForecast,
  type StaleOpportunity,
  useInventorySettings,
  useSetCostingMethod,
  type CostingMethod,
  type InventorySettings,
} from './hooks/inventory-operations'

// ─── Currency reference data (Patch 1 / L0.1) ───
export {
  currencyRefKeys,
  useCurrencies,
  type CurrencyRecord,
  type CurrenciesResponse,
} from './hooks/currencies'

export {
  useSyncOverview,
  useDuplicateCounts,
  type SyncOverview,
  type SyncDeviceSummary,
  type SyncFailedChange,
  type DuplicateSummary,
} from './hooks/sync-overview'

// ─── Per-row sync state (host-registered outbox reader) ─────
export { useEntitySyncStates, type EntitySyncStatesResult } from './hooks/entity-sync-state'

// ─── Customer Profile (Customer 360 phase 3) ─────────────
export {
  useCustomerProfile,
  useUpdateCustomerTerms,
  useCustomerDocuments,
  useUploadCustomerDocument,
  useRemoveCustomerDocument,
  fetchCustomerDocumentUrl,
  useSupplierSearch,
  useCustomerAccounting,
  useCustomerInsights,
  customerAnalysisKeys,
  type CustomerAccounting,
  type CustomerDocumentAccounting,
  type CustomerEntryLine,
  type CustomerInsight,
  type CustomerInsightCode,
  customerProfileKeys,
  type CustomerProfile,
  type CustomerTermsInput,
  type CustomerDocument,
  type CreditControl,
  type SupplierOption,
} from './hooks/customer-profile'

// ─── Warehouses (multi-warehouse, request #90) ───────────
export {
  useWarehouseOverview,
  useStockPlacement,
  type StockPlacement,
  type PlacedWarehouse,
  useWarehouseDetail,
  useCreateWarehouse,
  useDeleteWarehouse,
  useUpdateWarehouse,
  useAssignWarehouseStock,
  useProductWarehouseBreakdown,
  type ProductWarehouseBreakdown,
  warehouseKeys,
  useTransferStock,
  type WarehouseOverview,
  type WarehouseOverviewItem,
  type WarehouseProduct,
  type WarehouseDetail,
} from './hooks/warehouses'

// ─── The warehouse map («کالاها کجای انبار هستند؟») ───────────
export {
  useWarehouseMap,
  useCreateStorageLocation,
  useUpdateStorageLocation,
  usePlaceStock,
  useSetAutoShelf,
  useProductStorageLocations,
  useMoveProductPlacement,
  warehouseMapKeys,
  type ProductStorageLocations,
  type ProductStorageWarehouse,
  type WarehouseMap,
  type MapLocation,
  type MapLocationProduct,
  type WarehouseMapTotals,
  type HeatBand,
  type MapMetric,
  type CreateStorageLocationInput,
  type UpdateStorageLocationInput,
} from './hooks/warehouse-map'

// ─── Blog (the reader's interactive island) ───────────────
export {
  useBlogComments,
  useBlogMe,
  useAddBlogComment,
  useSetBlogReaction,
  useSetBlogRating,
  recordBlogView,
  blogKeys,
  type BlogLocaleCode,
  type BlogTaxonomyRef,
  type BlogPostSummary,
  type BlogPublicStats,
  type BlogPostPublic,
  type BlogListResponse,
  type BlogSitemapResponse,
  type BlogComment,
  type BlogMe,
} from './hooks/blog'

// ─── Developer platform (API keys, outbound webhooks) ─────
export {
  useDeveloperCatalog,
  useApiKeys,
  useCreateApiKey,
  useRevokeApiKey,
  useWebhookEndpoints,
  useCreateWebhookEndpoint,
  useUpdateWebhookEndpoint,
  useDeleteWebhookEndpoint,
  useRotateWebhookSecret,
  useSendWebhookTest,
  useWebhookDeliveries,
  useRetryWebhookDelivery,
  useApiKeyUsage,
  useReplayWebhook,
  developerKeys,
  type ApiKeyRow,
  type WebhookEndpointRow,
  type WebhookDeliveryRow,
  type DeveloperCatalog,
  type ApiKeyUsage,
} from './hooks/developer'

// ─── Sales orders and the storefront ──────────────────────
export {
  useSalesOrders,
  useSalesOrder,
  useCreateSalesOrder,
  useConfirmSalesOrder,
  useAcceptSalesOrderQuote,
  useDeliverSalesOrder,
  useCancelSalesOrder,
  useFulfillSalesOrder,
  useInvoiceSalesOrder,
  useStorefrontSettings,
  useSaveStorefrontSettings,
  usePublishableKeys,
  useCreatePublishableKey,
  useRevokePublishableKey,
  orderKeys,
  type SalesOrderRow,
  type SalesOrderItemRow,
  type PublishableKeyRow,
} from './hooks/orders'

// ─── OAuth apps and the marketplace ───────────────────────
export {
  useOAuthApps,
  useCreateOAuthApp,
  useUpdateOAuthApp,
  useAppVersions,
  useSubmitAppVersion,
  useRotateOAuthSecret,
  useRotateAppWebhookSecret,
  useDeleteOAuthApp,
  useAppScreenshots,
  useAddAppScreenshot,
  useUploadAppImage,
  useRemoveAppScreenshot,
  useAppStats,
  usePublisherProfile,
  useSavePublisherProfile,
  useInstalledApps,
  useUninstallApp,
  useAppUpdatePreview,
  useApplyAppUpdate,
  useOAuthConsent,
  useApproveOAuth,
  useMarketplaceApps,
  useMarketplaceApp,
  useSaveAppReview,
  useDeleteAppReview,
  useReportApp,
  oauthKeys,
  type OAuthAppRow,
  type AppVersionRow,
  type AppScreenshot,
  type PublisherProfile,
  type AppStats,
  type InstalledAppRow,
  type AppUpdatePreview,
  type PermissionDisclosure,
  type MarketplaceAppRow,
  type MarketplaceAppDetail,
  type OAuthConsent,
  type OAuthRequestParams,
  type AppRiskFlagRow,
} from './hooks/oauth'

// ─── Sandbox workspaces ───────────────────────────────────
export {
  useSandboxStatus,
  useCreateSandbox,
  useResetSandbox,
  sandboxKeys,
  type SandboxStatus,
} from './hooks/sandbox'

// ─── Customer portal links ────────────────────────────────
export {
  useCustomerPortalLinks,
  useCreatePortalLink,
  useRevokePortalLink,
  portalKeys,
  type PortalLinkRow,
} from './hooks/customer-portal'

// ─── Evidence (why a profit figure is what it is) ─────────
export {
  useInvoiceEvidence,
  useProductJourney,
  useCostInvoice,
  useUnvaluedStock,
  useValueUnvaluedStock,
  useCostLayers,
  useAssignLayerVariant,
  costLayersKey,
  evidenceKeys,
  type CostInvoiceResult,
  type UnvaluedStock,
  type ProductCostLayer,
  type CostLayersResult,
  type InvoiceEvidence,
  type ProductJourney,
  type EvidenceLayer,
} from './hooks/evidence'

export { useCmsRemoteContent, type CmsGlobals } from './hooks/cms/remote-content'
// ─── WP-04 — offline roll register ─────────────────────────
export {
  rollKeys,
  useLocalRolls,
  useLocalRoll,
  useRollReport,
  useConsumeRoll,
  useCutRoll,
  useReturnRoll,
  type LocalRoll,
  type RollCost,
  type RollReportRow,
} from './hooks/rolls'
// WP-07 — offline FX trade drafts (device-only routes).
export {
  fxDraftKeys,
  useFxTradeDrafts,
  useFxTradeDraft,
  useCreateFxTradeDraft,
  useSubmitFxTradeDraft,
  useCancelFxTradeDraft,
  type FxTradeDraftRow,
} from './hooks/fx-trade-drafts'

export * from './hooks/universal-core'
export * from './hooks/contracts'
export * from './hooks/quality'
export * from './hooks/guide-progress'
export * from './hooks/dashboard-kpis'
export * from './hooks/user-state'
export * from './hooks/business-packs'
export * from './hooks/vertical-ops'

export * from './hooks/two-factor'

// ─── V61 B.2.18 — employee expense claims ───────────────────────────────────
export {
  EXPENSE_CLAIM_STATUSES,
  expenseClaimKeys,
  useExpenseClaims,
  useCreateExpenseClaim,
  useApproveExpenseClaim,
  useRejectExpenseClaim,
  useReimburseExpenseClaim,
  type ExpenseClaim,
  type ExpenseClaimStatus,
  type ExpenseClaimLine,
  type ExpenseClaimLineInput,
} from './hooks/expense-claims'

// ─── V61 audit (12 Nov 2026) — server routes that had no client ─────────────
export * from './hooks/purchasing-rfq'
export * from './hooks/org-chart'
export * from './hooks/erp-registers'
export * from './hooks/admin-infrastructure'
export * from './hooks/loyalty-credit'
export * from './hooks/extended-capabilities'
export * from './hooks/agriculture'
export * from './hooks/engagement'
export * from './hooks/core-ops-extensions'
export * from './hooks/omega-core-engines'
export * from './hooks/public-experience'
export * from './hooks/operational-calendar'
export * from './hooks/unwired-capabilities'
export { useDocumentRevisions } from './hooks/audit-trail'
export {
  useCreateSubscriptionOrder,
  useClaimSubscriptionOrder,
  useProvisionFromOrder,
} from './hooks/billing'
export { useDraftPOFromReorder } from './hooks/inventory-operations'
export {
  useSalesOrderDrafts,
  useSalesOrderDraft,
  useCreateSalesOrderDraft,
  useUpdateSalesOrderDraft,
  useSubmitSalesOrderDraft,
  useCancelSalesOrderDraft,
} from './hooks/orders'
export {
  useLocalProjects,
  useLocalProjectTime,
  useLocalProjectCost,
  useLocalProjectBilling,
  useRecordProjectTime,
  useApproveProjectTime,
  useTranslationJobs,
  useCreateTranslationJob,
  useProjectDeliveries,
  useAddProjectDelivery,
  useRenewDeliveryLink,
  useCompleteTranslationJob,
  type TranslationJobRecord,
  type ProjectDeliveryRecord,
} from './hooks/projects'
export { useTaxReturn } from './hooks/tax'
