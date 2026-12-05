// ============================================
// Hisabche Validation — Barrel Exports v2.0
// ============================================

// ---------- Common ----------
export {
  uuidSchema,
  emailSchema,
  phoneSchema,
  positiveNumberSchema,
  nonNegativeNumberSchema,
  percentageSchema,
  isoDateSchema,
  nonEmptyStringSchema,
  optionalStringSchema,
  CURRENCY_CODES,
  currencyCodeSchema,
  rateSchema,
  rateInputSchema,
  baseCurrencySchema,
  baseCurrencyInputSchema,
  CURRENCY_PICK_ORDER,
  paymentMethodSchema,
  paymentMethodLabelSchema,
  transactionTypeSchema,
  productCategorySchema,
  unitSchema,
  sortDirectionSchema,
  paginationSchema,
  addressSchema,
  type Pagination,
  type Address,
} from './schemas/common.schema'

// ---------- Auth ----------
export {
  loginSchema,
  signUpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  pinCodeSchema,
  updateProfileSchema,
  type LoginInput,
  type SignUpInput,
  type ForgotPasswordInput,
  type ResetPasswordInput,
  type PinCodeInput,
  type UpdateProfileInput,
} from './schemas/auth.schema'

export {
  profitPerUnit,
  totalProfit,
  stockValueAtSellPrice,
  purchaseValue,
} from './schemas/product.schema'
export {
  derivePartyRole,
  matchesRole,
  mergeRole,
  partyRoleLabelKey,
  resolveEffectiveRole,
  type DeclaredRole,
  type PartyRole,
} from './schemas/customer.schema'

// ---------- Invoice ----------
export {
  invoiceItemSchema,
  invoiceItemDetailSchema,
  computeItemTotal,
  computeInvoiceMoney,
  emptyPaymentValue,
  paidAmountOf,
  paymentEntriesOf,
  creationPaymentTranches,
  creationPaymentRequestKey,
  type CreationPaymentTranche,
  type PaymentEntry,
  tranchesTotal,
  settlementDate,
  invoiceSchema,
  createInvoiceSchema,
  updateInvoiceSchema,
  invoiceFiltersSchema,
  invoiceStatusSchema,
  type InvoiceStatus,
  type InvoiceItem,
  type InvoiceItemDetail,
  type Invoice,
  type CreateInvoice,
  type UpdateInvoice,
  type InvoiceFilters,
} from './schemas/invoice.schema'

// ---------- Invoice builder grid (generic, trade-agnostic) ----------
export {
  COLUMN,
  COLUMN_TYPES,
  canAggregate,
  canBeMultiplierSource,
  canCarryMultiplier,
  invalidMultipliers,
  multiplierIssue,
  multiplierSourceOf,
  rowColumnMultiplier,
  columnCountsInTotal,
  canDeleteColumn,
  columnTotals,
  applyInvoiceDefaults,
  currencyPrecision,
  customColumnId,
  defaultColumns,
  emptyRow,
  hasCellValue,
  isBuiltinColumn,
  isForeignMoneyColumn,
  isRowFilled,
  isRowSubmittable,
  moveColumn,
  parseCellNumber,
  roundTo,
  rowDiscountPercent,
  rowExtraMoney,
  rowExtraPercent,
  rowQuantity,
  rowTaxPercent,
  rowToInvoiceItem,
  rowTotal,
  rowUnitPrice,
  summarize,
  toInvoiceCurrency,
  validateGrid,
  visibleColumns,
  type BuiltinColumnId,
  type GridMoneyContext,
  type GridValidationIssue,
  type InvoiceColumn,
  type InvoiceColumnType,
  type InvoiceDefaultSelection,
  type InvoiceGridRow,
  type InvoiceSummary,
  type InvoiceSummaryInput,
  type MappedInvoiceItem,
  type MultiplierIssue,
} from './schemas/invoice-grid'

// ---------- Branches (the rule the server and the offline engine share) ----------
export {
  branchAndDescendants,
  branchScopeFor,
  mayUseBranch,
  nestBranches,
  reportingBranchIds,
  resolveActiveBranch,
  validateBranchPlacement,
  type Branch,
  type BranchEmployee,
  type BranchRuleCode,
  type BranchScope,
  type BranchTreeNode,
} from './schemas/branch.domain'

export { computeItemTotalRounded, roundInvoiceMoney, sumInvoiceLines } from './schemas/invoice-math'

// ---------- Money primitives (the one implementation) ----------
export { minor, round2, roundHalfAwayFromZero, sumRounded } from './schemas/money'

// ---------- Stock and warehouses (the movement rule) ----------
export {
  checkAssign,
  productWarehouseBreakdown,
  stockEditWarehouse,
  type AssignRefusal,
  type ProductWarehouseBreakdown,
  type StockEditRefusal,
  type WarehouseRow,
  type WarehouseStockRow,
} from './schemas/stock'

// ---------- Payments, allocation and party balances (the money rules) ----------
export {
  ageInvoices,
  autoAllocate,
  cashMovedOf,
  daysBetween,
  emptyAging,
  majorToTillMinor,
  moneyAccountRole,
  monthlyActivity,
  openInvoices,
  outstandingOf,
  partyBalance,
  partyBalancesByCurrency,
  sumMoneyByCurrency,
  bookCurrencyTotalOf,
  paymentPosting,
  rankPartyProducts,
  runningLedger,
  settlesInCurrency,
  invoicesOfAnotherParty,
  resolveBookingRate,
  returnEffectOfInvoice,
  summarizeParty,
  summarizePartyByCurrency,
  tillAmountMinor,
  tillMinorToMajor,
  unallocatedOf,
  validateAllocations,
  recordPaymentSchema,
  cancelPaymentSchema,
  type RecordPaymentInput,
  type CancelPaymentInput,
  type AgingBuckets,
  type AllocationRequest,
  type AllocationRuleCode,
  type AutoAllocation,
  type CurrencyBalance,
  type LedgerMovement,
  type MonthlyActivity,
  type OpenInvoice,
  type PartyProduct,
  type PartySummary,
  type PartyType,
  type PaymentDirection,
  type PaymentPosting,
  type SummaryInvoice,
  type SummaryPayment,
} from './schemas/payments.domain'

// ---------- Stock costing: what a sale actually cost (FIFO / AVCO) ----------
export {
  averageUnitCost,
  fifoOrder,
  grossProfit,
  lastKnownCost,
  mayIssue,
  onHand,
  planConsumption,
  roundMoney,
  roundQty,
  layersValue,
  type ConsumptionPlan,
  type ConsumptionStep,
  type CostLayer,
  type CostingMethod,
  type NegativeStockPolicy,
} from './schemas/costing.domain'

// ---------- The profit report: revenue, cost, costStatus ----------
export {
  buildCostObjectProfitReport,
  buildProfitReport,
  invoiceMargins,
  isCostDeterminate,
  lineRevenues,
  restateAtRates,
  type CostObjectInvoiceInput,
  type CostObjectProfitReport,
  type CostObjectProfitRow,
  type CostObjectType,
  type CostStatus,
  type InvoiceMargin,
  type OverheadAllocationPolicy,
  type ProductProfitRow,
  type ProfitConsumption,
  type ProfitInvoice,
  type ProfitLine,
  type ProfitPayroll,
  type ProfitReport,
} from './schemas/profit-report.domain'

// ---------- The ledger: what balances, what may be posted (rule 4) ----------
export {
  collapseLines,
  dateOnly,
  dayBefore,
  entryNumberSequence,
  entryNumberYear,
  evaluatePeriodLock,
  isBalanceSheetType,
  isPeriodLocked,
  naturalBalance,
  naturalSide,
  nextEntryNumber,
  normaliseLines,
  reverseLines,
  sumMinorUnits,
  toMinorUnits,
  validateAccountPlacement,
  validateEntryLines,
  validateJournalCurrencyAndMemorandum,
  type AccountNode,
  type AccountRootType,
  type ChartRuleCode,
  type DraftLine,
  type LedgerAccountFacts,
  type LedgerRuleCode,
  type LedgerRuleViolation,
  type LedgerPeriodLock,
  type PeriodLockDecision,
  type PeriodLockScope,
} from './schemas/accounting.domain'

export {
  DEFAULT_LEAD_TIME_DAYS,
  DEMAND_WINDOW_DAYS,
  type DemandInput,
  type ReorderPoint,
  averageDailySales,
  reorderPointFor,
  availablePosition,
  suggestedOrderQuantity,
  DEAD_STOCK_DEFAULT_DAYS,
  type DeadStockInput,
  type DeadStockLine,
  findDeadStock,
  buildReorderSuggestions,
  buildDeadStock,
  type ReorderLine,
} from './schemas/reorder.domain'

export { orderLineTotal, receiptUnitCost, receiveRefusal } from './schemas/purchasing.domain'

export {
  type BreakEvenRow,
  type FixedCosts,
  type BreakEvenResult,
  breakEven,
  type ScenarioChange,
  type ScenarioResult,
  runScenario,
} from './schemas/break-even.domain'

export {
  type CohortRow,
  COHORT_WINDOW_MONTHS,
  buildCohorts,
  type SegmentOperator,
  type SegmentRule,
  type SegmentFacts,
  evaluateSegment,
  type FunnelStep,
  type Funnel,
  buildFunnel,
} from './schemas/cohort.domain'

export {
  type ReminderChannel,
  type ReminderTone,
  type ReminderStep,
  type ReminderSettings,
  DEFAULT_REMINDER_STEPS,
  DEFAULT_REMINDER_SETTINGS,
  daysPastDue,
  type CollectionsRuleCode,
  validateSteps,
  type CollectionsAction,
  type CollectionsVerdict,
  type ChaseState,
  collectionsFor,
  stepForDays,
  isExhausted,
  type ScheduledPayment,
  type ScheduleRuleCode,
  planPayments,
} from './schemas/collections.domain'

export {
  type RiskBand,
  type PaymentBehaviour,
  type CustomerRiskInput,
  type PaymentSignal,
  type CustomerRisk,
  daysLate,
  MIN_SETTLED_FOR_A_SCORE,
  customerRisk,
} from './schemas/customer-risk.domain'

export {
  type NpsCategory,
  type SurveyResponse,
  type NpsResult,
  categorise,
  netPromoterScore,
  normaliseScore,
  type HealthBand,
  type HealthInput,
  type CustomerHealth,
  MIN_MONTHS_FOR_A_TREND,
  customerHealth,
  type LoyaltyTier,
  type LoyaltyFacts,
  loyaltyTier,
  LOYALTY_TIERS,
} from './schemas/nps.domain'

export {
  type Minor as WorkingCapitalMinor,
  type WorkingCapitalInput,
  type WorkingCapitalMetrics,
  workingCapital,
  type FacilityKind,
  type Facility,
  accruedInterest,
  instalment,
  dayCount,
  type Holding,
  type PortfolioSummary,
  summarisePortfolio,
} from './schemas/working-capital.domain'

export {
  type PurchaseRecord,
  type SupplierFacts,
  type RiskBand as supplierRiskBand,
  type RiskSignal,
  type SupplierRisk,
  daysBetween as supplierDaysBetween,
  MIN_PURCHASES_FOR_A_SCORE,
  scoreSupplier,
  type ConcentrationFinding,
  CONCENTRATION_THRESHOLD_PERCENT,
  supplierConcentration,
} from './schemas/supplier-intelligence.domain'

export {
  createSavedViewSchema,
  savedViewNameSchema,
  savedViewRecord,
  savedViewStateSchema,
  savedViewTableIdSchema,
  updateSavedViewSchema,
  type SavedViewRecord,
  type SavedViewRow,
  type SavedViewState,
} from './schemas/saved-views.schema'

export { projectProgress } from './schemas/project-rules'
export { parseCustomUnitInput, type CustomUnitQuote } from './schemas/custom-unit.rules'
export { fallbackCurrencyList, type CurrencyRecord } from './schemas/currency-catalogue'

export {
  MAX_NOTE_LENGTH,
  NOTABLE_ENTITIES,
  validateNote,
  type NoteDraft,
  type NoteProblem,
} from './schemas/note-rules'

export {
  analysisIsoDay,
  analysisRangeMessage,
  breakEvenQuerySchema,
  workingCapitalQuerySchema,
} from './schemas/analysis-query.schema'

export {
  breakEvenAnalysis,
  cohortReport,
  collectionsWorklist,
  customerAssessment,
  settledInvoiceIds,
  supplierAnalysis,
  withCustomerNames,
  workingCapitalAnalysis,
  type CollectionsWorklist,
  type CustomerAssessment,
  type OutstandingRow,
  type SupplierAnalysis,
  type SupplierOrderItemRow,
  type SupplierOrderRow,
  type WorkingCapitalAnalysis,
} from './schemas/analysis-report.domain'

export {
  inventorySettingsInputSchema,
  type InventorySettingsInput,
} from './schemas/inventory-settings.schema'

export {
  explainInvoiceProfit,
  productJourney,
  type EvidenceConsumption,
  type EvidenceLayer,
  type InvoiceEvidence,
  type ProductJourney,
} from './schemas/evidence.domain'

export {
  findUnvaluedStock,
  lateCostKeyFromDigest,
  uncoveredSoldUnits,
  type StockPosition,
  type UnvaluedRow,
  type UnvaluedStock,
} from './schemas/unvalued-stock.domain'

export {
  buildGeneralLedger,
  type LedgerLine,
  toBalanceSheet,
  toIncomeStatement,
  toTrialBalance,
  trialBalanceTotals,
  type LedgerTotals,
} from './schemas/accounting.reports'

export {
  planReturnDisposition,
  routeReturnConditionDisposition,
  RETURN_DISPOSITIONS,
} from './schemas/universal-core/return-disposition.domain'
export type {
  ConditionRoutingDecision,
  ReturnDisposition,
  ReturnDispositionPlan,
  ReturnInventoryBucket,
} from './schemas/universal-core/return-disposition.domain'
export {
  computePackageDeferrals,
  inBooksCurrency,
  invoiceLedgerLines,
} from './schemas/invoice-posting.domain'
export type {
  InvoicePostingAccounts,
  PackageLineForDeferral,
} from './schemas/invoice-posting.domain'
export {
  addMonthsIso,
  allocatableGrantsFromFacts,
  grantEndsOn,
  grantStateOn,
  grantStatuses,
  grantStatusesFromRows,
  planGrantConsumption,
  suspensionIntervals,
  unattributedBalance,
} from './schemas/universal-core/package-grant-allocation.domain'
export type {
  AllocatableGrant,
  GrantAllocation,
  GrantConsumePlan,
  GrantState,
  GrantStatus,
  GrantSuspension,
  GrantSuspensionEvent,
  LedgerAllocationFact,
  LedgerGrantFact,
  PackageLedgerRowFact,
  PackageSuspensionFact,
} from './schemas/universal-core/package-grant-allocation.domain'

// ---------- Sync protocol (local-first push/pull) ----------
export {
  syncEntitySchema,
  syncOperationSchema,
  syncCursorSchema,
  syncMutationSchema,
  syncPushRequestSchema,
  syncPushResponseSchema,
  syncMutationResultSchema,
  syncErrorCodeSchema,
  syncPullRequestSchema,
  syncPullResponseSchema,
  syncChangeSchema,
  syncLeaseRequestSchema,
  syncLeaseResponseSchema,
  isRetryable,
  RETRYABLE_ERRORS,
  MAX_PUSH_BATCH,
  MAX_PULL_PAGE,
  LEASE_TTL_SECONDS,
  OPERATIONAL_WINDOW_DAYS,
  type SyncEntity,
  type SyncOperation,
  type SyncMutation,
  type SyncPushRequest,
  type SyncPushResponse,
  type SyncMutationResult,
  type SyncErrorCode,
  type SyncPullRequest,
  type SyncPullResponse,
  type SyncChange,
  type SyncLeaseRequest,
  type SyncLeaseResponse,
} from './schemas/sync-protocol.schema'

// ---------- Invoice number ----------
export {
  TEMPORARY_INVOICE_PREFIX,
  isTemporaryInvoiceNumber,
  temporaryInvoiceNumber,
} from './schemas/invoice-number'

// ---------- Sync conflict state (the one reading) ----------
export { conflictState, type ConflictState } from './schemas/conflict-state'

// ---------- Product ----------
export {
  productSchema,
  createProductSchema,
  updateProductSchema,
  productFiltersSchema,
  type Product,
  type CreateProduct,
  type UpdateProduct,
  type ProductFilters,
} from './schemas/product.schema'

// ---------- Customer & Supplier ----------
export {
  customerSchema,
  createCustomerSchema,
  updateCustomerSchema,
  supplierSchema,
  createSupplierSchema,
  updateSupplierSchema,
  customerFiltersSchema,
  type Customer,
  type CreateCustomer,
  type UpdateCustomer,
  type Supplier,
  type CreateSupplier,
  type UpdateSupplier,
  type CustomerFilters,
} from './schemas/customer.schema'

// ---------- Transaction ----------
export {
  transactionSchema,
  createTransactionSchema,
  transactionFiltersSchema,
  ledgerSummarySchema,
  type Transaction,
  type CreateTransaction,
  type TransactionFilters,
  type LedgerSummary,
} from './schemas/transaction.schema'

// ---------- Accounting ----------
export {
  accountSchema,
  accountRootTypes,
  accountRoles,
  createAccountSchema,
  updateAccountSchema,
  journalEntrySchema,
  journalEntryStatuses,
  createJournalEntrySchema,
  journalLineSchema,
  reverseJournalEntrySchema,
  periodLockSchema,
  trialBalanceSchema,
  trialBalanceRowSchema,
  balanceSheetSchema,
  incomeStatementSchema,
  type Account,
  type AccountRole,
  type CreateAccount,
  type UpdateAccount,
  type JournalEntry,
  type JournalEntryStatus,
  type CreateJournalEntry,
  type JournalLine,
  type ReverseJournalEntry,
  type PeriodLock,
  type TrialBalance,
  type TrialBalanceRow,
  type BalanceSheet,
  type IncomeStatement,
} from './schemas/accounting.schema'

// ---------- Warehouse ----------
export {
  warehouseSchema,
  createwarehouseSchema,
  updatewarehouseSchema,
  stockTransferSchema,
  stockMovementSchema,
  type warehouse,
  type CreateGodam,
  type UpdateGodam,
  type StockTransfer,
  type StockMovement,
} from './schemas/warehouse.schema'

// ---------- Storage locations (the map of a warehouse) ----------
export {
  STORAGE_LOCATION_KINDS,
  storageLocationKindSchema,
  storageLocationCodeSchema,
  storageLocationNameSchema,
  gridCellSchema,
  gridSizeSchema,
  createStorageLocationSchema,
  updateStorageLocationSchema,
  placeStorageLocationSchema,
  type StorageLocationKind,
  type CreateStorageLocation,
  type UpdateStorageLocation,
  type PlaceStorageLocation,
} from './schemas/storage-location.schema'

// ---------- CRM ----------
export {
  interactionSchema,
  createInteractionSchema,
  updateInteractionStatusSchema,
  publicUpdateTaskStatusSchema,
  recordCustomerOutcomeSchema,
  customerOutcomeSchema,
  opportunitySchema,
  createOpportunitySchema,
  updateOpportunitySchema,
  type Interaction,
  type CreateInteraction,
  type UpdateInteractionStatus,
  type PublicUpdateTaskStatus,
  type RecordCustomerOutcome,
  type CustomerOutcome,
  type Opportunity,
  type CreateOpportunity,
  type UpdateOpportunity,
} from './schemas/crm.schema'

// ---------- Purchasing ----------
export {
  purchaseOrderSchema,
  createPurchaseOrderSchema,
  updatePurchaseOrderSchema,
  type PurchaseOrder,
  type CreatePurchaseOrder,
  type UpdatePurchaseOrder,
} from './schemas/purchasing.schema'

// ---------- Manufacturing ----------
export {
  bomSchema,
  createBomSchema,
  updateBomSchema,
  workOrderSchema,
  createWorkOrderSchema,
  updateWorkOrderSchema,
  productionPlanSchema,
  createProductionPlanSchema,
  type BOM,
  type CreateBOM,
  type UpdateBOM,
  type WorkOrder,
  type CreateWorkOrder,
  type UpdateWorkOrder,
  type ProductionPlan,
  type CreateProductionPlan,
} from './schemas/manufacturing.schema'

export {
  SCHEDULE_CALENDARS,
  addIsoDays,
  calendarDay,
  isLastDayOfMonth,
  isMonthlySlot,
  monthBounds,
  monthGridDays,
  calendarForLanguage,
  type MonthGridCell,
  type CalendarDay,
  type ScheduleCalendar,
} from './schemas/calendar-day'

export {
  DEFAULT_BUSINESS_TIME_ZONE,
  businessDayOf,
  resolveTimeZone,
  startOfLocalDayISO,
} from './schemas/business-day'

export {
  AUTOMATION_FAILURE_POLICIES,
  automationCadenceSchema,
  createRecurringInvoiceSchema,
  updateAutomationSchema,
  type AutomationCadence,
  type CreateRecurringInvoice,
  type UpdateAutomation,
} from './schemas/automation.schema'

export {
  UNIT_COST_DECIMALS,
  asProductionColumns,
  computeProductionCost,
  laborCost,
  produceSchema,
  productionColumns,
  productionMoneyContext,
  saveProductionDefinitionSchema,
  type ProduceInput,
  type ProductionCost,
  type ProductionCostInput,
  type ProductionCostLine,
  type ProductionLabor,
  type ProductionOtherCost,
  type SaveProductionDefinition,
} from './schemas/manufacturing-cost'

// ---------- Late payment fee policy (#124) ----------
export {
  lateFeePolicySchema,
  LATE_FEE_BASES,
  LATE_FEE_PERIOD_DAYS,
  type LateFeeBasisName,
  type LateFeePolicy,
  type LateFeePolicyInput,
} from './schemas/late-fee'

// ---------- Pricing & promotions (shared engine) ----------
export {
  quotePrice,
  quoteGoldItemPrice,
  applyPrice,
  basePriceFor,
  isLiveOn,
  covers as promotionCovers,
  promotionInputSchema,
  promotionsFor,
  SAVABLE_PROMOTION_KINDS,
  priceListInputSchema,
  priceListItemsSchema,
  priceListApplies,
  priceListPricing,
  MAX_PRICE_LIST_CHANGES,
  type PriceListInput,
  type PriceListItemsInput,
  type SavedPriceList,
  type CustomerPriceList,
  type PriceRequest,
  type PriceQuote,
  type ProductPricing,
  type Promotion,
  type PromotionKind,
  type PromotionInput,
  type SavedPromotion,
  type AppliedPromotion,
  type StackingMode,
} from './schemas/pricing'

// ---------- HR ----------
export {
  departmentSchema,
  createDepartmentSchema,
  updateDepartmentSchema,
  employeeSchema,
  createEmployeeSchema,
  updateEmployeeSchema,
  attendanceSchema,
  createAttendanceSchema,
  updateAttendanceSchema,
  payrollSchema,
  createPayrollSchema,
  updatePayrollSchema,
  leaveSchema,
  createLeaveSchema,
  updateLeaveSchema,
  type Department,
  type CreateDepartment,
  type UpdateDepartment,
  type Employee,
  type CreateEmployee,
  type UpdateEmployee,
  type Attendance,
  type CreateAttendance,
  type UpdateAttendance,
  type Payroll,
  type CreatePayroll,
  type UpdatePayroll,
  isPayrollFinal,
  type Leave,
  type CreateLeave,
  type UpdateLeave,
  leavePolicySchema,
  createLeavePolicySchema,
  updateLeavePolicySchema,
  type LeavePolicy,
  type CreateLeavePolicy,
  type UpdateLeavePolicy,
} from './schemas/human-resources.schema'

// ---------- Projects ----------
export {
  projectSchema,
  createProjectSchema,
  updateProjectSchema,
  projectTaskSchema,
  createProjectTaskSchema,
  updateProjectTaskSchema,
  projectMemberSchema,
  createProjectMemberSchema,
  timeEntrySchema,
  createTimeEntrySchema,
  updateTimeEntrySchema,
  type Project,
  type CreateProject,
  type UpdateProject,
  type ProjectTask,
  type CreateProjectTask,
  type UpdateProjectTask,
  type ProjectMember,
  type CreateProjectMember,
  type TimeEntry,
  type CreateTimeEntry,
  type UpdateTimeEntry,
} from './schemas/project.schema'

// ---------- Workspace ----------
export {
  workspaceSchema,
  createWorkspaceSchema,
  updateWorkspaceSchema,
  workspaceMemberSchema,
  createWorkspaceMemberSchema,
  updateMemberRoleSchema,
  workspaceInviteSchema,
  createInviteSchema,
  acceptInviteSchema,
  createMemberDirectBodySchema,
  setMemberSuspensionSchema,
  MAX_WORKSPACE_MEMBERS,
  type Workspace,
  type CreateWorkspace,
  type UpdateWorkspace,
  type WorkspaceMember,
  type CreateWorkspaceMember,
  type UpdateMemberRole,
  type WorkspaceInvite,
  type CreateInvite,
  type AcceptInvite,
  type CreateMemberDirect,
  type CreateMemberDirectBody,
  type SetMemberSuspension,
} from './schemas/workspace.schema'

// ---------- Permissions ----------
export {
  permissionSchema,
  createPermissionSchema,
  roleSchema,
  createRoleSchema,
  updateRoleSchema,
  userRoleSchema,
  assignRoleSchema,
  removeRoleSchema,
  checkPermissionSchema,
  type Permission,
  type CreatePermission,
  type Role,
  type CreateRole,
  type UpdateRole,
  type UserRole,
  type AssignRole,
  type RemoveRole,
  type CheckPermission,
} from './schemas/permission.schema'

// ---------- Audit ----------
export {
  auditLogSchema,
  createAuditLogSchema,
  auditFiltersSchema,
  auditStatsSchema,
  type AuditLog,
  type CreateAuditLog,
  type AuditFilters,
  type AuditStats,
} from './schemas/audit.schema'

// ---------- Sync ----------
export {
  syncQueueItemSchema,
  createSyncQueueItemSchema,
  syncLogSchema,
  syncConfigSchema,
  networkStatusSchema,
  type SyncQueueItem,
  type CreateSyncQueueItem,
  type SyncLog,
  type SyncConfig,
  type NetworkStatus,
} from './schemas/sync.schema'

// ---------- Event ----------
export {
  eventTypeSchema,
  eventLogSchema,
  createEventLogSchema,
  EVENT_TYPE_CODES,
  type EventType,
  type EventLog,
  type CreateEventLog,
  type EventTypeCode,
} from './schemas/event.schema'

// ---------- Analytics ----------
export {
  dateRangeSchema,
  salesSummarySchema,
  inventorySummarySchema,
  financialSummarySchema,
  dashboardKpisSchema,
  type DateRange,
  type SalesSummary,
  type InventorySummary,
  type FinancialSummary,
  type DashboardKpis,
} from './schemas/analytics.schema'

// ---------- AI ----------
export {
  aiQuerySchema,
  aiResponseSchema,
  aiInsightSchema,
  aiChatMessageSchema,
  type AIQuery,
  type AIResponse,
  type AIInsight,
  type AIChatMessage,
} from './schemas/ai.schema'
// The dashboard's smart suggestions: one rule, read by the server and by the device.
export { SEEDED_UNITS, type UnitRecord } from './schemas/units-seed'

// ---------- Industry profiles, capabilities & measurement (one shared core) ----------
export {
  DRAFT_PURCHASE_LINE_INCOMPLETE,
  planDraftPurchaseOrders,
  type DraftPurchaseGroup,
  type DraftPurchaseLine,
  type DraftPurchaseLineIssue,
  type DraftPurchasePlan,
  type DraftPurchaseSuggestion,
  type IncompleteDraftLine,
} from './schemas/draft-purchase-order.domain'
export {
  ENGINE_KEYS,
  ENGINES,
  CAPABILITIES,
  CAPABILITY_KEYS,
  AVAILABLE_CAPABILITIES,
  USABLE_CAPABILITIES,
  isAvailableCapability,
  isUsableCapability,
  resolveCapabilities,
  resolveCapabilityPlan,
  evaluateFeatureAccess,
  validateCapabilityRegistry,
  CORE_IDS,
  CORE_DEFINITIONS,
  FEATURE_FLAG_KEYS,
  FEATURE_FLAG_DEFINITIONS,
  COUNTRY_PACKS,
  resolveCountryPack,
  resolveLayeredCapabilities,
  evaluateVisibility,
  planCapabilityChange,
  type CapabilityChangePlan,
  type CoreId,
  type CoreDefinition,
  type FeatureFlagKey,
  type FeatureFlagDefinition,
  type CountryPack,
  type LayeredCapabilityInput,
  type LayeredCapabilityResult,
  type VisibilityInput,
  type EngineDefinition,
  type EngineKey,
  type EngineOfflineStatus,
  type CapabilityDefinition,
  type CapabilityDiagnostic,
  type CapabilityDiagnosticCode,
  type CapabilityEvidence,
  type CapabilityKey,
  type CapabilityRegistry,
  type CapabilityRegistryIssue,
  type CapabilityRequirement,
  type CapabilityResolution,
  type CapabilityStatus,
  type FeatureAccessEvaluation,
  type FeatureAccessEvaluationInput,
  type ModuleActivationSignals,
  type UnifiedCapabilityPlan,
} from './schemas/business-capabilities'
export {
  INDUSTRY_KEYS,
  OPERATOR_KEYS,
  INDUSTRY_OPERATOR,
  LEGACY_INDUSTRY_KEYS,
  SALES_MODEL_KEYS,
  MAX_INDUSTRY_SELECTION,
  DASHBOARD_PART_IDS,
  PROFILES,
  canonicalIndustryTypes,
  applyProfileVocabulary,
  isSpecificTerm,
  primaryIndustryKeyOf,
  isScheduleFirstIndustry,
  resolveBusinessProfile,
  industryKeysWithProfiles,
  requestedCapabilitiesForTypes,
  enabledCapabilitiesForTypes,
  profileAllowsCapability,
  type CapabilitySurface,
  characteristicsFromAnswers,
  operatingCharacteristicsSchema,
  DEFAULT_OPERATING_CHARACTERISTICS,
  type OperatingCharacteristics,
  type BusinessProfile,
  type CanonicalIndustryInput,
  type DashboardPartId,
  type IndustryKey,
  type OperatorKey,
  type InvoiceDefaults,
  type ProductDefaults,
  type ProfileDefinition,
  type Vocabulary,
} from './schemas/industry-profiles'
export {
  INDUSTRY_PACKS,
  getIndustryPack,
  searchIndustryPacks,
  type IndustryPrimaryAction,
  type IndustryPackDefinition,
} from './schemas/industry-packs'
export {
  INVOICE_UNIT_CHOICES,
  convertQuantity,
  cutLossIssue,
  isCountUnit,
  isMeasurementUnit,
  lineUnitIssue,
  seedQuantityForUnit,
  stockQuantityOfLine,
  unitDimension,
  unitFactor,
  type CutLossIssue,
  type LineUnitIssue,
  type UnitCode,
  type UnitDimension,
} from './schemas/measurement.domain'
export {
  defaultUnitFor,
  fromBaseQuantity,
  roundToBaseScale,
  toBaseQuantity,
  validateUnitSet,
  type ConversionRefusal,
  type ConversionResult,
  type ProductUnitOption,
  type UnitSetRefusal,
} from './schemas/unit-conversion.domain'
export {
  flagFilter,
  idFilter,
  isUnsetFlag,
  isUnsetValue,
  setFilters,
  textFilter,
} from './schemas/filter-contract'
export {
  buildInsights,
  type InsightInput,
  type InsightProduct,
  type InsightSale,
} from './schemas/insight-rules'

// ---------- Workflow ----------
export {
  workflowStatusEnum,
  workflowActionEnum,
  entityTypeEnum,
  approverRoleEnum,
  workflowStepSchema,
  createWorkflowSchema,
  updateWorkflowSchema,
  workflowSchema,
  createWorkflowInstanceSchema,
  workflowInstanceSchema,
  createWorkflowActionSchema,
  workflowActionSchema,
  workflowFiltersSchema,
  instanceFiltersSchema,
  type WorkflowStatus,
  type WorkflowAction,
  type EntityType,
  type ApproverRole,
  type CreateWorkflowInput,
  type UpdateWorkflowInput,
  type Workflow,
  type CreateWorkflowInstanceInput,
  type WorkflowInstance,
  type CreateWorkflowActionInput,
  type WorkflowActionRecord,
  type WorkflowFilters,
  type InstanceFilters,
} from './schemas/workflow.schema'

// ---------- Notifications ----------
export {
  notificationTypeEnum,
  createNotificationSchema,
  notificationSchema,
  notificationFiltersSchema,
  markReadSchema,
  type NotificationType,
  type CreateNotificationInput,
  type Notification,
  type NotificationFilters,
} from './schemas/notification.schema'

// ---------- ✅ Activity ----------
export {
  activityTypeEnum,
  activityActionEnum,
  activityImportanceEnum,
  createActivitySchema,
  activityFiltersSchema,
  type CreateActivityInput,
  type ActivityFilters,
} from './schemas/activity.schema'

// ---------- Job ----------
export {
  jobStatusEnum,
  createJobSchema,
  jobSchema,
  type JobStatus,
  type CreateJobInput,
  type Job,
} from './schemas/job.schema'

// ---------- Billing ----------
export {
  planEnum,
  subscriptionStatusEnum,
  subscriptionSchema,
  usageLimitsSchema,
  planFeaturesSchema,
  checkoutSchema,
  stripeWebhookSchema,
  type Plan,
  type SubscriptionStatus,
  type Subscription,
  type UsageLimits,
  type PlanFeatures,
  type CheckoutInput,
  type StripeWebhook,
} from './schemas/billing.schema'

export type { InvoicePaymentValue, PaymentMode, PaymentTranche } from './schemas/invoice.schema'

// ---------- Blog ----------
export {
  BLOG_LOCALES,
  BLOG_POST_STATUSES,
  BLOG_COMMENT_STATUSES,
  BLOG_FONT_FAMILIES,
  BLOG_FONT_SIZES,
  BLOG_FOLLOWED_SECTIONS,
  BLOG_SLUG_PATTERN,
  BLOG_RESERVED_SLUGS,
  BLOG_IMAGE_MIME_TYPES,
  BLOG_IMAGE_MAX_BYTES,
  SEO_MIN_WORDS,
  SEO_MIN_INTERNAL_LINKS,
  SEO_META_TITLE,
  SEO_META_DESCRIPTION,
  SEO_MAX_AVG_SENTENCE_WORDS,
  blogLocaleSchema,
  blogSlugSchema,
  blogFaqItemSchema,
  blogPostInputSchema,
  blogCommentInputSchema,
  blogReactionSchema,
  blogRatingSchema,
  blogTaxonomyInputSchema,
  blogImageUploadSchema,
  blogCommentModerationSchema,
  seoChecklist,
  CLAIMS_NOT_IN_PRODUCT,
  CAPABILITIES_NOT_IN_PRODUCT,
  UNSOURCED_METRICS,
  claimsNotInProduct,
  isInternalHref,
  htmlToText,
  countWords,
  normalizeForMatch,
  type BlogLocale,
  type BlogPostStatus,
  type BlogCommentStatus,
  type BlogFontFamilyKey,
  type BlogFaqItem,
  type BlogPostInput,
  type BlogCommentInput,
  type BlogTaxonomyInput,
  type SeoChecklistInput,
  type SeoCheck,
  type SeoCheckId,
} from './schemas/blog.schema'

export { BARCODE_MAX_LENGTH, barcodeSchema, normalizeBarcode } from './schemas/barcode.schema'

export {
  INTEGRATION_SCOPES,
  API_KEY_SCOPES,
  API_KEY_PREFIX,
  API_KEY_DISPLAY_LENGTH,
  API_KEY_PATTERN,
  apiKeyCreateSchema,
  WEBHOOK_EVENTS,
  WEBHOOK_EVENT_RESOURCE,
  WEBHOOK_PING_EVENT,
  webhookEndpointCreateSchema,
  webhookEndpointUpdateSchema,
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_REPLAY_HEADER,
  WEBHOOK_TOLERANCE_SECONDS,
  signWebhookPayload,
  verifyWebhookSignature,
  PUBLISHABLE_KEY_PREFIX,
  PUBLISHABLE_KEY_PATTERN,
  PUBLISHABLE_KEY_HEADER,
  originSchema,
  publishableKeyCreateSchema,
  ORDER_STATUSES,
  storefrontSettingsSchema,
  STOREFRONT_DEFAULTS,
  orderCreateSchema,
  type PublishableKeyCreateInput,
  type OrderStatus,
  type StorefrontSettings,
  type OrderCreateInput,
  ORDER_ERROR_CODES,
  type OrderErrorCode,
  oauthAppCreateSchema,
  oauthAppUpdateSchema,
  OAUTH_APP_STATUSES,
  OAUTH_ERROR_CODES,
  type OAuthErrorCode,
  APP_CATEGORIES,
  type AppCategory,
  API_VERSIONS,
  type ApiVersion,
  APP_PRICE_INTERVALS,
  type AppPriceInterval,
  appPricingSchema,
  type AppPricing,
  appVersionSubmitSchema,
  type AppVersionSubmitInput,
  APP_VERSION_STATUSES,
  type AppVersionStatus,
  publisherProfileSchema,
  type PublisherProfileInput,
  APP_SCREENSHOT_LIMIT,
  appScreenshotSchema,
  type AppScreenshotInput,
  appReviewSchema,
  type AppReviewInput,
  APP_REPORT_REASONS,
  type AppReportReason,
  appReportSchema,
  type AppReportInput,
  APP_HEALTH_LEVELS,
  type AppHealthLevel,
  APP_RISK_FLAGS,
  type AppRiskFlag,
  SANDBOX_ERROR_CODES,
  type SandboxErrorCode,
  type OAuthAppCreateInput,
  type OAuthAppUpdateInput,
  type OAuthAppStatus,
  type IntegrationScope,
  type ApiKeyScope,
  type ApiKeyCreateInput,
  type WebhookEventType,
  type WebhookEnvelope,
  type WebhookEndpointCreateInput,
  type WebhookEndpointUpdateInput,
  type WebhookVerification,
} from './schemas/developer.schema'

export {
  UNLOCK_ALGORITHMS,
  unlockEnrollmentMessage,
  unlockSubmissionMessage,
  type UnlockAlgorithm,
  type UnlockSubmissionFields,
} from './schemas/attendance-unlock'

// ---------- The feature registry and the entitlement resolver ----------
export {
  ALL_PLANS,
  ONLINE_PLANS,
  FEATURE_REGISTRY,
  FEATURE_KEYS,
  isFeatureKey,
  featureDefinition,
  cheapestPlanFor,
  cheapestPlanForEdition,
  planEdition,
  type FeatureDefinition,
  type FeatureExecution,
  type FeatureKey,
  type FeaturePlan,
  type PlanEdition,
} from './schemas/feature-registry'
// ---------- The offline endpoint matrix: what the device can run, per endpoint ----------
export {
  OFFLINE_ENDPOINT_MATRIX,
  NOT_SUPPORTED_REASONS,
  MATRIX_FEATURES,
  normalizeEndpoint,
  endpointAvailability,
  endpointsOfFeature,
  featureOfflineAvailability,
  type EndpointRow,
  type EndpointVerdict,
  type OfflineAvailability,
} from './schemas/offline-endpoint-matrix'
export {
  resolveEntitlement,
  type EntitlementInput,
  type EntitlementVerdict,
  type WorkspaceEntitlementState,
} from './schemas/entitlement-resolver'
export {
  countsTowardsInvoiceQuota,
  mayCreateInvoice,
  type InvoiceUsageDocument,
} from './schemas/entitlement-usage'
export {
  offlineLicensePayloadSchema,
  signedOfflineLicenseSchema,
  deviceSeatSchema,
  canonicalizeJson,
  canonicalizeLicensePayload,
  bytesToHex,
  hexToBytes,
  generateOfflineLicenseKeyPair,
  offlineLicensePublicKeyOf,
  signOfflineLicense,
  verifyOfflineLicenseSignature,
  verifyOfflineLicense,
  encodeLicenseCode,
  parseLicenseCode,
  type OfflineLicensePayload,
  type SignedOfflineLicense,
  type DeviceSeat,
  type LicenseStatus,
  type Tier1EvidenceType,
  type Tier2SignalType,
  type LicenseVerdict,
  type VerifyLicenseOptions,
  type VerifyLicenseResult,
} from './schemas/offline-license'
export * from './schemas/stock-summary'
export {
  INTAKE_LIMITS,
  XlsxError,
  looksLikeWorkbook,
  readXlsx,
  rowsToCsv,
  serialToIso,
  type XlsxRejection,
  type XlsxSheet,
} from './schemas/xlsx-reader'

export * from './schemas/warehouse-overview'

// ---------- Party statement: open invoices, ledger, summary, activity ----------
export * from './schemas/party-statement'

// ---------- Installments & late fees: one rule for the server and the device ----------
export * from './schemas/installment.domain'
export * from './schemas/installment-plan'
export * from './schemas/late-fee.domain'
export * from './schemas/price-list-view'
export * from './schemas/pos.domain'
export * from './schemas/loyalty-and-credit'
export * from './schemas/compliance-and-banking'
export * from './schemas/till-view'
export * from './schemas/customer-accounting'

// ---------- People side: attendance sheet and shift plan (shared with the offline engine) ----------
export * from './schemas/attendance-rules'
export * from './schemas/shift-plan'

export * from './schemas/payroll-rules'
export * from './schemas/compensation-plan'
export * from './schemas/standard-accounts'
export * from './schemas/attendance-bodies'
export * from './schemas/budget-rules'
export * from './schemas/budget-plan'
export * from './schemas/revaluation-rules'
export * from './schemas/budget-bodies'

// ---------- Divergence alarm (shadow-mode rollout safety) ----------
// The threshold rule for «has the shared core started disagreeing with the
// server often enough to stop trusting the rollout». Pure, no clock, no DB.
export * from './schemas/divergence-alarm'

// ⚠️ `domain-ports.ts` and `domain-events.ts` WERE DELETED HERE (25 Oct 2026).
// They declared `Clock`, `IdGenerator`, `UnitOfWork`, `DomainEventHeader`,
// `CommandHandler` and `BaseFactsSnapshot` — a clean little ports-and-events
// layer with ZERO production consumers. The only thing that ever touched them
// was a boundary test that instantiated `FixedClock` and `SequenceIdGenerator`
// and asserted they worked, which proves the scaffolding can stand, not that
// anything stands on it.
//
// Project rule §14 («no dead code»): a request understood wrongly is thrown
// away, not kept in case it is wanted later. Importing these into a real
// command handler is a design change that needs its own ADR; until then the
// types would be a promise the code does not keep.
//
// The same reasoning was applied to the golden-vector runner: it is test
// support, it stays in `src/__golden__/`, and it is imported BY PATH by the
// suites that need it so this barrel has no inbound edge from it.

export * from './schemas/universal-core'
export * from './schemas/tax.domain'
export * from './schemas/deferral.domain'
export * from './schemas/expense-claims.domain'
export * from './schemas/mfa.domain'
export {
  threeWayMatch,
  type ThreeWayMatchLine,
  type ThreeWayMatchResult,
  type MatchVariance,
} from './schemas/purchasing.domain'
export {
  allocateLandedCost,
  type LandedCostLineInput,
  type AllocatedLandedCostLine,
} from './schemas/costing.domain'
export * from './schemas/sync-identity'
export * from './schemas/subscription-order.schema'
export * from './schemas/operational-dna'
export * from './schemas/onboarding-gate.domain'
export * from './schemas/first-value'
export * from './schemas/capability-claims.domain'
export * from './schemas/business-problems'
export * from './schemas/resource-capacity'
export * from './schemas/contracts'
export * from './schemas/procurement-match'
export * from './schemas/quality'
export * from './schemas/advance-document'
export * from './schemas/dashboard-kpis'
export * from './schemas/user-state'
export * from './schemas/stock-waste'
export * from './schemas/variant-stock'
export * from './schemas/repair-tickets'
export * from './schemas/currency-exchange'
export * from './schemas/salon'
export * from './schemas/sales-order-lifecycle'
export * from './schemas/overhead-allocation'
export * from './schemas/document-revisions'
export * from './schemas/cheques'
export * from './schemas/accrual-schedules'
export * from './schemas/bundles-consignment-commission'
export * from './schemas/rfq-purchase-contracts'
export * from './schemas/budget-posting-warning'
export * from './schemas/coa-templates'
export * from './schemas/rfm-segmentation'
export * from './schemas/hr-org-appraisal'
export * from './schemas/data-translations-and-field-perms'
export * from './schemas/tax-templates-and-gateway'
export * from './schemas/plugin-manifest'
export * from './schemas/feature-packs'
export * from './schemas/sync-backfill'

// 12 Nov 2026 (V60 audit): the checked body of POST /api/invoices/:id/exchange.
export {
  invoiceExchangeSchema,
  type InvoiceExchangeInput,
  type InvoiceExchangeRequest,
} from './schemas/invoice-exchange.schema'

export * from './schemas/crm-appointment.schema'
export * from './schemas/infrastructure-settings.schema'
export * from './brand-assets'
export * from './authorization-contract'
export * from './capacity-intelligence'
export * from './schemas/specialized-vertical-ops'
export * from './schemas/engagement-policy'
export * from './schemas/residency-lifecycle'
export * from './schemas/public-experience'
export * from './schemas/slot-engine'
export * from './schemas/public-experience-industries'
export * from './schemas/showcase-profiles'
export * from './schemas/operational-calendar'

// Each industry's home: main action and daily tiles (5 Dec 2026).
export * from './schemas/industry-home'
