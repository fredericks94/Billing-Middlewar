import { 
  type ProcessedEmail, 
  type InsertProcessedEmail, 
  type AuditLog, 
  type InsertAuditLog,
  type InvoiceEditInput,
  type ExpenseCategory,
  type InsertExpenseCategory,
  type Builder,
  type InsertBuilder,
  type JobtreadSettings,
  type InsertJobtreadSettings,
  type JobtreadJob,
  type InsertJobtreadJob,
  type JobtreadVendorCached,
  type InsertJobtreadVendor,
  type ExtractionFeedback,
  type InsertExtractionFeedback,
  type DuplicateGroup,
  type VendorRule,
  type InsertVendorRule,
  type VendorAlias,
  type InsertVendorAlias,
  type Role,
  type InsertRole,
  type UserProfile,
  type InsertUserProfile,
  type User,
  type ApprovalRule,
  type InsertApprovalRule,
  type ApprovalAction,
  type InsertApprovalAction,
  type Notification,
  type InsertNotification,
  type NotificationSettings,
  type InsertNotificationSettings,
  type FavoriteJob,
  type InsertFavoriteJob,
  type DashboardSettings,
  type UpdateDashboardSettings,
  type CompanyBranding,
  type UpdateCompanyBranding,
  type NotificationPreferences,
  type InsertNotificationPreferences,
  type InvoiceAttachment,
  type InsertInvoiceAttachment,
  type InvoiceSplit,
  type InsertInvoiceSplit,
  type XeroBill,
  type InsertXeroBill,
  type XeroSalesInvoice,
  type InsertXeroSalesInvoice,
  type JobtreadVendorBill,
  type InsertJobtreadVendorBill,
  type JobtreadCustomerInvoice,
  type InsertJobtreadCustomerInvoice,
  type FinancialSyncStatus,
  type Employee,
  type InsertEmployee,
  type TimeEntry,
  type InsertTimeEntry,
  type Quote,
  type InsertQuote,
  type QuoteLineItem,
  type InsertQuoteLineItem,
  type Takeoff,
  type InsertTakeoff,
  type TakeoffMeasurement,
  type InsertTakeoffMeasurement,
  type TravelSegment,
  type InsertTravelSegment,
  type TakeoffPage,
  type InsertTakeoffPage,
  type TakeoffAiJob,
  type InsertTakeoffAiJob,
  type TakeoffLine,
  type InsertTakeoffLine,
  type ScopeOfWorks,
  type InsertScopeOfWorks,
  type JobBudget,
  type InsertJobBudget,
  type ParameterDefinition,
  type InsertParameterDefinition,
  type ParameterVariable,
  type InsertParameterVariable,
  type PurchaseOrder,
  type InsertPurchaseOrder,
  type PurchaseOrderItem,
  type InsertPurchaseOrderItem,
  type JobOrder,
  type InsertJobOrder,
  type JobOrderTask,
  type InsertJobOrderTask,
  type BusinessCostingSettings,
  type InsertBusinessCostingSettings,
  type OverheadItem,
  type InsertOverheadItem,
  type WeeklyHoursCompliance,
  type InsertWeeklyHoursCompliance,
  type AllowanceType,
  type InsertAllowanceType,
  type EmployeeAllowance,
  type InsertEmployeeAllowance,
  type FuelCard,
  type InsertFuelCard,
  type FuelTransaction,
  type InsertFuelTransaction,
  type Reimbursement,
  type InsertReimbursement,
  type StrikeCategory,
  type InsertStrikeCategory,
  type EmployeeStrike,
  type InsertEmployeeStrike,
  type JobDefect,
  type InsertJobDefect,
  type DefectPhoto,
  type InsertDefectPhoto,
  type JobVariation,
  type InsertJobVariation,
  type JobVariationLineItem,
  type InsertJobVariationLineItem,
  type JobVariationPhoto,
  type InsertJobVariationPhoto,
  type DailyLog,
  type InsertDailyLog,
  type DailyLogPhoto,
  type InsertDailyLogPhoto,
  type SwmsTemplate,
  type InsertSwmsTemplate,
  type JobSwmsDocument,
  type InsertJobSwmsDocument,
  type SwmsSignature,
  type InsertSwmsSignature,
  type QuoteGroup,
  type InsertQuoteGroup,
  type ScopeNode,
  type InsertScopeNode,
  type ScopeOutput,
  type InsertScopeOutput,
  type QuoteScopeSelection,
  type InsertQuoteScopeSelection,
  type ScheduleAssignment,
  type InsertScheduleAssignment,
  type MaterialCategory,
  type InsertMaterialCategory,
  type MaterialCatalogItem,
  type InsertMaterialCatalogItem,
  type PriceAdjustmentHistory,
  type InsertPriceAdjustmentHistory,
  type QuotingParameter,
  type InsertQuotingParameter,
  type CostGroup,
  type InsertCostGroup,
  type QuoteCatalogItem,
  type InsertQuoteCatalogItem,
  type JobTaskTemplate,
  type InsertJobTaskTemplate,
  type JobTask,
  type InsertJobTask,
  type CatalogItem,
  type InsertCatalogItem,
  type QuoteTakeoffParam,
  type InsertQuoteTakeoffParam,
  type QuoteParamValue,
  type InsertQuoteParamValue,
  type QuoteScopeSection,
  type InsertQuoteScopeSection,
  auditLogs,
  processedEmails,
  expenseCategories,
  builders,
  jobtreadSettings,
  jobtreadJobs,
  jobtreadVendors,
  extractionFeedback,
  duplicateGroups,
  vendorRules,
  vendorAliases,
  roles,
  userProfiles,
  users,
  approvalRules,
  approvalActions,
  notifications,
  notificationSettings,
  favoriteJobs,
  dashboardSettings,
  companyBranding,
  notificationPreferences,
  invoiceAttachments,
  invoiceSplits,
  xeroBills,
  xeroSalesInvoices,
  jobtreadVendorBills,
  jobtreadCustomerInvoices,
  financialSyncStatus,
  employees,
  timeEntries,
  quotes,
  quoteLineItems,
  takeoffs,
  takeoffMeasurements,
  takeoffPages,
  takeoffAiJobs,
  takeoffLines,
  travelSegments,
  scopeOfWorks,
  jobBudgets,
  parameterDefinitions,
  parameterVariables,
  purchaseOrders,
  purchaseOrderItems,
  jobOrders,
  jobOrderTasks,
  businessCostingSettings,
  overheadItems,
  weeklyHoursCompliance,
  allowanceTypes,
  employeeAllowances,
  fuelCards,
  fuelTransactions,
  reimbursements,
  strikeCategories,
  employeeStrikes,
  jobDefects,
  defectPhotos,
  jobVariations,
  jobVariationLineItems,
  jobVariationPhotos,
  dailyLogs,
  dailyLogPhotos,
  swmsTemplates,
  jobSwmsDocuments,
  swmsSignatures,
  quoteGroups,
  scopeNodes,
  scopeOutputs,
  quoteScopeSelections,
  scheduleAssignments,
  materialCategories,
  materialsCatalog,
  priceAdjustmentHistory,
  quotingParameters,
  costGroups,
  quoteCatalogItems,
  jobTaskTemplates,
  jobTasks,
  catalogItems,
  scopeItems,
  quoteTakeoffParams,
  quoteParamValues,
  quoteScopeSections,
  importBatches,
  importItems,
  type ImportBatch,
  type InsertImportBatch,
  type ImportItem,
  type InsertImportItem,
  leaveRequests,
  type LeaveRequest,
  type InsertLeaveRequest,
  jobCompletionConfirmations,
  type JobCompletionConfirmation,
  type InsertJobCompletionConfirmation,
  activityEvents,
  type ActivityEvent,
  type InsertActivityEvent,
  schedulingSuggestions,
  type SchedulingSuggestion,
  type InsertSchedulingSuggestion,
  laborRates,
  type LaborRate,
  type InsertLaborRate,
  takeoffItems,
  type TakeoffItem,
  type InsertTakeoffItem,
  takeoffShapes,
  type TakeoffShape,
  type InsertTakeoffShape,
  takeoffMigrationLog,
} from "@shared/schema";
import { randomUUID } from "crypto";
import { db } from "./db";
import { eq, desc, like, or, sql, count, inArray, and, lt, gte, lte, isNull, isNotNull } from "drizzle-orm";

export interface SyncStatusUpdate {
  jobtreadResponse?: unknown;
  jobtreadSynced?: boolean;
  xeroResponse?: unknown;
  xeroSynced?: boolean;
}

export type InvoiceEditData = InvoiceEditInput;

export interface InvoiceQueryResult {
  invoices: ProcessedEmail[];
  totalAmount: number;
  count: number;
}

export interface SpendingByVendor {
  vendorName: string;
  total: number;
  count: number;
}

export interface SpendingByJob {
  jobName: string;
  total: number;
  count: number;
}

export interface SpendingByMonth {
  month: string;
  total: number;
  count: number;
}

export interface InvoiceWithAging extends ProcessedEmail {
  daysUntilDue: number | null;
  agingBucket: 'overdue' | 'due_this_week' | 'due_this_month' | 'current';
}

export interface InvoiceAgingResult {
  overdue: InvoiceWithAging[];
  due_this_week: InvoiceWithAging[];
  due_this_month: InvoiceWithAging[];
  current: InvoiceWithAging[];
  summary: {
    overdueTotal: number;
    overdueCount: number;
    dueThisWeekTotal: number;
    dueThisWeekCount: number;
    dueThisMonthTotal: number;
    dueThisMonthCount: number;
    currentTotal: number;
    currentCount: number;
  };
}

export interface PaymentStatusUpdate {
  paymentSyncedToJobtread?: boolean;
  paymentSyncedToXero?: boolean;
  jobtreadPaymentId?: string;
  xeroPaymentId?: string;
  jobtreadPaymentSyncedAt?: string;
  xeroPaymentSyncedAt?: string;
  paymentStatus?: 'unpaid' | 'paid' | 'partial';
  paidDate?: Date;
  paidAmount?: number;
  xeroInvoiceId?: string;
}

export interface IStorage {
  // Audit Logs
  createAuditLog(log: InsertAuditLog): Promise<AuditLog>;
  getAuditLogs(limit?: number): Promise<AuditLog[]>;
  
  // Processed Emails
  createProcessedEmail(email: InsertProcessedEmail): Promise<ProcessedEmail>;
  getProcessedEmails(status?: string): Promise<ProcessedEmail[]>;
  getProcessedEmailById(id: number): Promise<ProcessedEmail | undefined>;
  updateProcessedEmailStatus(id: number, status: string, isDraft: boolean): Promise<ProcessedEmail | undefined>;
  updateProcessedEmailSyncStatus(id: number, syncStatus: SyncStatusUpdate): Promise<ProcessedEmail | undefined>;
  updateProcessedEmailData(id: number, data: InvoiceEditData): Promise<ProcessedEmail | undefined>;
  bulkUpdateStatus(ids: number[], status: string): Promise<number>;
  deleteProcessedEmail(id: number): Promise<boolean>;
  
  // Query helpers for chatbot
  queryInvoices(filters: { vendor?: string; jobName?: string; status?: string }): Promise<InvoiceQueryResult>;
  getAllInvoicesForContext(): Promise<ProcessedEmail[]>;
  
  // Stats
  getStats(): Promise<{
    totalProcessed: number;
    pendingReview: number;
    autoApproved: number;
    flagged: number;
  }>;
  
  // Expense Categories
  getExpenseCategories(): Promise<ExpenseCategory[]>;
  getExpenseCategoryById(id: number): Promise<ExpenseCategory | undefined>;
  createExpenseCategory(category: InsertExpenseCategory): Promise<ExpenseCategory>;
  updateExpenseCategory(id: number, category: Partial<InsertExpenseCategory>): Promise<ExpenseCategory | undefined>;
  deleteExpenseCategory(id: number): Promise<boolean>;
  
  // Builders
  getBuilders(): Promise<Builder[]>;
  getBuilderById(id: number): Promise<Builder | undefined>;
  createBuilder(builder: InsertBuilder): Promise<Builder>;
  updateBuilder(id: number, builder: Partial<InsertBuilder>): Promise<Builder | undefined>;
  deleteBuilder(id: number): Promise<boolean>;
  
  // Settings
  getJobtreadSettings(): Promise<JobtreadSettings | undefined>;
  saveJobtreadSettings(settings: InsertJobtreadSettings): Promise<JobtreadSettings>;
  updateJobtreadSettings(settings: Partial<InsertJobtreadSettings>): Promise<JobtreadSettings | undefined>;
  disconnectJobtread(): Promise<void>;
  
  // Cached Jobs
  getCachedJobtreadJobs(): Promise<JobtreadJob[]>;
  upsertJobtreadJob(job: InsertJobtreadJob): Promise<JobtreadJob>;
  clearCachedJobtreadJobs(): Promise<void>;
  getJobById(jobtreadId: string): Promise<JobtreadJob | undefined>;
  updateJobtreadJobSettings(jobtreadId: string, settings: {
    travelApplies?: boolean;
    geofenceRadiusMeters?: number;
    geofenceLat?: number;
    geofenceLng?: number;
  }): Promise<JobtreadJob | undefined>;
  
  // Cached Vendors
  getCachedJobtreadVendors(): Promise<JobtreadVendorCached[]>;
  upsertJobtreadVendor(vendor: InsertJobtreadVendor): Promise<JobtreadVendorCached>;
  clearCachedJobtreadVendors(): Promise<void>;
  
  // Extraction Feedback
  createExtractionFeedback(feedback: InsertExtractionFeedback): Promise<ExtractionFeedback>;
  getExtractionFeedback(emailId?: number): Promise<ExtractionFeedback[]>;
  getExtractionFeedbackById(id: number): Promise<ExtractionFeedback | undefined>;
  
  // Duplicate Detection
  createDuplicateGroup(hash: string): Promise<DuplicateGroup>;
  findDuplicatesByHash(hash: string): Promise<ProcessedEmail[]>;
  updateEmailDuplicateInfo(id: number, hash: string, groupId?: number): Promise<void>;
  findDuplicatesByCheckHash(checkHash: string): Promise<ProcessedEmail[]>;
  updateEmailDuplicateStatus(id: number, isDuplicate: boolean, duplicateOfId: number | null, checkHash: string): Promise<void>;
  dismissDuplicateWarning(id: number): Promise<void>;
  
  // Vendor Rules
  createVendorRule(rule: InsertVendorRule): Promise<VendorRule>;
  getVendorRules(): Promise<VendorRule[]>;
  updateVendorRule(id: number, rule: Partial<InsertVendorRule>): Promise<VendorRule | undefined>;
  deleteVendorRule(id: number): Promise<void>;
  findMatchingVendorRule(vendorName: string): Promise<VendorRule | null>;
  
  // Vendor Aliases
  createVendorAlias(alias: InsertVendorAlias): Promise<VendorAlias>;
  getVendorAliases(): Promise<VendorAlias[]>;
  deleteVendorAlias(id: number): Promise<void>;
  findVendorByAlias(vendorName: string): Promise<VendorAlias | null>;
  
  // Spending Reports
  getSpendingByVendor(startDate: string, endDate: string, status?: string): Promise<SpendingByVendor[]>;
  getSpendingByJob(startDate: string, endDate: string, status?: string): Promise<SpendingByJob[]>;
  getSpendingByMonth(startDate: string, endDate: string, status?: string): Promise<SpendingByMonth[]>;
  
  // Invoice Aging
  getInvoicesByAging(status?: string): Promise<InvoiceAgingResult>;
  
  // Roles
  createRole(role: InsertRole): Promise<Role>;
  getRoles(): Promise<Role[]>;
  getRoleByName(name: string): Promise<Role | undefined>;
  
  // User Profiles
  getUserProfile(userId: string): Promise<UserProfile | undefined>;
  createOrUpdateUserProfile(profile: InsertUserProfile): Promise<UserProfile>;
  getAllUserProfiles(): Promise<Array<UserProfile & { user?: User; role?: Role }>>;
  updateUserProfile(userId: string, updates: Partial<InsertUserProfile>): Promise<UserProfile | undefined>;
  
  // Approval Rules
  createApprovalRule(rule: InsertApprovalRule): Promise<ApprovalRule>;
  getApprovalRules(): Promise<ApprovalRule[]>;
  getApprovalRuleById(id: number): Promise<ApprovalRule | undefined>;
  updateApprovalRule(id: number, rule: Partial<InsertApprovalRule>): Promise<ApprovalRule | undefined>;
  deleteApprovalRule(id: number): Promise<void>;
  
  // Approval Actions
  createApprovalAction(action: InsertApprovalAction): Promise<ApprovalAction>;
  getApprovalActions(emailId: number): Promise<ApprovalAction[]>;
  
  // Notifications
  createNotification(notification: InsertNotification): Promise<Notification>;
  getNotifications(filters?: { userId?: string; status?: string; type?: string }): Promise<Notification[]>;
  updateNotificationStatus(id: number, status: string, errorMessage?: string): Promise<void>;
  
  // Notification Settings
  getNotificationSettings(userId?: string): Promise<NotificationSettings | null>;
  createOrUpdateNotificationSettings(settings: InsertNotificationSettings): Promise<NotificationSettings>;
  
  // Payment Sync
  getEmailsByXeroInvoiceId(invoiceId: string): Promise<ProcessedEmail | null>;
  getEmailsByJobtreadBillId(billId: string): Promise<ProcessedEmail | null>;
  updatePaymentStatus(id: number, status: PaymentStatusUpdate): Promise<void>;
  getXeroSyncedEmails(): Promise<ProcessedEmail[]>;
  
  // Favorite Jobs
  addFavoriteJob(userId: string, jobId: string): Promise<FavoriteJob>;
  removeFavoriteJob(userId: string, jobId: string): Promise<void>;
  getFavoriteJobs(userId: string): Promise<FavoriteJob[]>;
  isFavoriteJob(userId: string, jobId: string): Promise<boolean>;
  
  // Dashboard Settings
  getDashboardSettings(userId: string): Promise<DashboardSettings | null>;
  updateDashboardSettings(userId: string, settings: UpdateDashboardSettings): Promise<DashboardSettings>;
  
  // Company Branding
  getCompanyBranding(): Promise<CompanyBranding | null>;
  updateCompanyBranding(branding: UpdateCompanyBranding): Promise<CompanyBranding>;
  
  // Notification Preferences
  getNotificationPreferences(userId: string): Promise<NotificationPreferences | null>;
  createOrUpdateNotificationPreferences(prefs: InsertNotificationPreferences): Promise<NotificationPreferences>;
  
  // Invoice Attachments
  createAttachment(data: InsertInvoiceAttachment): Promise<InvoiceAttachment>;
  getAttachmentsByEmailId(emailId: number): Promise<InvoiceAttachment[]>;
  getAttachmentById(id: number): Promise<InvoiceAttachment | undefined>;
  deleteAttachment(id: number): Promise<void>;
  
  // Invoice Splits
  createInvoiceSplit(data: InsertInvoiceSplit): Promise<InvoiceSplit>;
  getInvoiceSplits(emailId: number): Promise<InvoiceSplit[]>;
  updateInvoiceSplit(id: number, data: Partial<InsertInvoiceSplit>): Promise<InvoiceSplit | undefined>;
  deleteInvoiceSplit(id: number): Promise<void>;
  clearInvoiceSplits(emailId: number): Promise<void>;
  setInvoiceSplitStatus(emailId: number, isSplit: boolean): Promise<void>;
  
  // Financial Comparison - Xero Bills
  upsertXeroBill(bill: InsertXeroBill): Promise<XeroBill>;
  getXeroBills(): Promise<XeroBill[]>;
  getXeroBillsByYear(year: number): Promise<XeroBill[]>;
  clearXeroBills(): Promise<void>;
  
  // Financial Comparison - Xero Sales Invoices
  upsertXeroSalesInvoice(invoice: InsertXeroSalesInvoice): Promise<XeroSalesInvoice>;
  getXeroSalesInvoices(): Promise<XeroSalesInvoice[]>;
  getXeroSalesInvoicesByYear(year: number): Promise<XeroSalesInvoice[]>;
  clearXeroSalesInvoices(): Promise<void>;
  
  // Financial Comparison - Vendor Bills
  upsertJobtreadVendorBill(bill: InsertJobtreadVendorBill): Promise<JobtreadVendorBill>;
  getJobtreadVendorBills(): Promise<JobtreadVendorBill[]>;
  getJobtreadVendorBillsByYear(year: number): Promise<JobtreadVendorBill[]>;
  clearJobtreadVendorBills(): Promise<void>;
  
  // Financial Comparison - Customer Invoices
  upsertJobtreadCustomerInvoice(invoice: InsertJobtreadCustomerInvoice): Promise<JobtreadCustomerInvoice>;
  getJobtreadCustomerInvoices(): Promise<JobtreadCustomerInvoice[]>;
  getJobtreadCustomerInvoicesByYear(year: number): Promise<JobtreadCustomerInvoice[]>;
  clearJobtreadCustomerInvoices(): Promise<void>;
  
  // Financial Sync Status
  getFinancialSyncStatus(system?: string): Promise<FinancialSyncStatus[]>;
  updateFinancialSyncStatus(system: string, status: Partial<Omit<FinancialSyncStatus, 'id' | 'createdAt'>>): Promise<FinancialSyncStatus>;
  
  // Time Tracking - Employees
  getEmployees(): Promise<Employee[]>;
  getEmployee(id: number): Promise<Employee | undefined>;
  getEmployeeByEmail(email: string): Promise<Employee | undefined>;
  getActiveEmployees(): Promise<Employee[]>;
  createEmployee(data: InsertEmployee): Promise<Employee>;
  updateEmployee(id: number, data: Partial<InsertEmployee>): Promise<Employee>;
  deleteEmployee(id: number): Promise<void>;
  
  // Time Tracking - Time Entries
  getTimeEntries(filters?: { employeeId?: number; jobId?: string; status?: string; startDate?: Date; endDate?: Date }): Promise<TimeEntry[]>;
  getTimeEntry(id: number): Promise<TimeEntry | undefined>;
  getActiveTimeEntry(employeeId: number): Promise<TimeEntry | undefined>;
  createTimeEntry(data: InsertTimeEntry): Promise<TimeEntry>;
  updateTimeEntry(id: number, data: Partial<InsertTimeEntry>): Promise<TimeEntry>;
  approveTimeEntries(ids: number[], approvedBy: string): Promise<void>;
  rejectTimeEntry(id: number, reason: string): Promise<void>;
  deleteTimeEntry(id: number): Promise<void>;
  getEmployeeByUserId(userId: string): Promise<Employee | undefined>;
  
  // Weekly Hours Compliance
  getWeeklyHoursCompliance(employeeId: number, limit?: number): Promise<WeeklyHoursCompliance[]>;
  getWeeklyHoursComplianceForWeek(employeeId: number, weekStart: Date): Promise<WeeklyHoursCompliance | undefined>;
  upsertWeeklyHoursCompliance(data: InsertWeeklyHoursCompliance): Promise<WeeklyHoursCompliance>;
  calculateEmployeeWeeklyHours(employeeId: number, weekStart: Date, weekEnd: Date): Promise<number>;
  
  // Quotes
  getQuotes(): Promise<Quote[]>;
  getQuoteById(id: number): Promise<Quote | undefined>;
  getQuoteByJobId(jobId: string): Promise<Quote | undefined>;
  createQuote(quote: InsertQuote): Promise<Quote>;
  updateQuote(id: number, quote: Partial<InsertQuote>): Promise<Quote | undefined>;
  deleteQuote(id: number): Promise<void>;
  getNextQuoteNumber(): Promise<string>;
  
  // Quote Line Items
  getQuoteLineItems(quoteId: number): Promise<QuoteLineItem[]>;
  createQuoteLineItem(item: InsertQuoteLineItem): Promise<QuoteLineItem>;
  updateQuoteLineItem(id: number, item: Partial<InsertQuoteLineItem>): Promise<QuoteLineItem | undefined>;
  deleteQuoteLineItem(id: number): Promise<void>;
  deleteQuoteLineItemsByQuote(quoteId: number): Promise<void>;
  
  // Catalog Items (Automated Quoting)
  getCatalogItems(): Promise<CatalogItem[]>;
  getCatalogItemById(id: number): Promise<CatalogItem | undefined>;
  getCatalogItemsByCategory(category: string): Promise<CatalogItem[]>;
  createCatalogItem(item: InsertCatalogItem): Promise<CatalogItem>;
  createCatalogItemsBulk(items: InsertCatalogItem[]): Promise<CatalogItem[]>;
  updateCatalogItem(id: number, item: Partial<InsertCatalogItem>): Promise<CatalogItem | undefined>;
  deleteCatalogItem(id: number): Promise<void>;
  clearCatalogItems(): Promise<void>;
  
  // Quote Takeoff Parameters (Automated Quoting)
  getQuoteTakeoffParams(): Promise<QuoteTakeoffParam[]>;
  getQuoteTakeoffParamById(id: number): Promise<QuoteTakeoffParam | undefined>;
  getQuoteTakeoffParamsByCategory(category: string): Promise<QuoteTakeoffParam[]>;
  createQuoteTakeoffParam(param: InsertQuoteTakeoffParam): Promise<QuoteTakeoffParam>;
  createQuoteTakeoffParamsBulk(params: InsertQuoteTakeoffParam[]): Promise<QuoteTakeoffParam[]>;
  updateQuoteTakeoffParam(id: number, param: Partial<InsertQuoteTakeoffParam>): Promise<QuoteTakeoffParam | undefined>;
  deleteQuoteTakeoffParam(id: number): Promise<void>;
  clearQuoteTakeoffParams(): Promise<void>;
  
  // Quote Parameter Values (per-quote values)
  getQuoteParamValues(quoteId: number): Promise<QuoteParamValue[]>;
  createQuoteParamValue(value: InsertQuoteParamValue): Promise<QuoteParamValue>;
  updateQuoteParamValue(id: number, value: Partial<InsertQuoteParamValue>): Promise<QuoteParamValue | undefined>;
  deleteQuoteParamValue(id: number): Promise<void>;
  deleteQuoteParamValuesByQuote(quoteId: number): Promise<void>;
  
  // Quote Scope Sections
  getQuoteScopeSections(quoteId: number): Promise<QuoteScopeSection[]>;
  createQuoteScopeSection(section: InsertQuoteScopeSection): Promise<QuoteScopeSection>;
  updateQuoteScopeSection(id: number, section: Partial<InsertQuoteScopeSection>): Promise<QuoteScopeSection | undefined>;
  deleteQuoteScopeSection(id: number): Promise<void>;
  deleteQuoteScopeSectionsByQuote(quoteId: number): Promise<void>;
  
  // Takeoffs
  getTakeoffs(jobId?: string): Promise<Takeoff[]>;
  getTakeoffById(id: number): Promise<Takeoff | undefined>;
  createTakeoff(takeoff: InsertTakeoff): Promise<Takeoff>;
  updateTakeoff(id: number, takeoff: Partial<InsertTakeoff>): Promise<Takeoff | undefined>;
  deleteTakeoff(id: number): Promise<void>;
  
  // Takeoff Measurements
  getTakeoffMeasurements(takeoffId: number): Promise<TakeoffMeasurement[]>;
  createTakeoffMeasurement(measurement: InsertTakeoffMeasurement): Promise<TakeoffMeasurement>;
  updateTakeoffMeasurement(id: number, measurement: Partial<InsertTakeoffMeasurement>): Promise<TakeoffMeasurement | undefined>;
  deleteTakeoffMeasurement(id: number): Promise<void>;
  
  // Travel Segments
  getTravelSegments(filters?: { employeeId?: number; jobId?: string; status?: string }): Promise<TravelSegment[]>;
  getTravelSegmentById(id: number): Promise<TravelSegment | undefined>;
  getActiveTravelSegment(employeeId: number): Promise<TravelSegment | undefined>;
  getTravelSegmentsByEmployee(employeeId: number): Promise<TravelSegment[]>;
  getTravelSegmentsByJob(jobId: string): Promise<TravelSegment[]>;
  createTravelSegment(data: InsertTravelSegment): Promise<TravelSegment>;
  updateTravelSegment(id: number, data: Partial<InsertTravelSegment>): Promise<TravelSegment | undefined>;
  completeTravelSegment(id: number, endData: { 
    endTime?: Date; 
    endLat?: number; 
    endLng?: number; 
    endAddress?: string; 
    distanceKm?: number; 
    manualDistanceOverride?: boolean;
    notes?: string;
  }): Promise<TravelSegment | undefined>;
  approveTravelSegment(id: number, approvedBy: string): Promise<TravelSegment | undefined>;
  rejectTravelSegment(id: number, rejectedBy: string, reason: string): Promise<TravelSegment | undefined>;
  deleteTravelSegment(id: number): Promise<void>;
  
  // Takeoff Pages
  getTakeoffPagesByTakeoff(takeoffId: number): Promise<TakeoffPage[]>;
  getTakeoffPageById(id: number): Promise<TakeoffPage | undefined>;
  createTakeoffPage(data: InsertTakeoffPage): Promise<TakeoffPage>;
  updateTakeoffPage(id: number, data: Partial<InsertTakeoffPage>): Promise<TakeoffPage | undefined>;
  deleteTakeoffPage(id: number): Promise<void>;
  
  // Takeoff AI Jobs
  getTakeoffAiJobs(takeoffId: number): Promise<TakeoffAiJob[]>;
  getTakeoffAiJobById(id: number): Promise<TakeoffAiJob | undefined>;
  getLatestTakeoffAiJob(takeoffId: number, jobType: string): Promise<TakeoffAiJob | undefined>;
  createTakeoffAiJob(data: InsertTakeoffAiJob): Promise<TakeoffAiJob>;
  updateTakeoffAiJob(id: number, data: Partial<InsertTakeoffAiJob>): Promise<TakeoffAiJob | undefined>;
  
  // Takeoff Lines
  getTakeoffLines(jobId: string): Promise<TakeoffLine[]>;
  getTakeoffLinesByTakeoff(takeoffId: number): Promise<TakeoffLine[]>;
  createTakeoffLine(line: InsertTakeoffLine): Promise<TakeoffLine>;
  updateTakeoffLine(id: number, data: Partial<InsertTakeoffLine>): Promise<TakeoffLine | undefined>;
  deleteTakeoffLine(id: number): Promise<void>;
  acceptTakeoffLines(ids: number[], qty: 'ai' | 'user' | 'manual', manualQty?: number): Promise<TakeoffLine[]>;
  
  // Job Budgets
  getJobBudget(id: number): Promise<JobBudget | undefined>;
  getJobBudgetByJobId(jobId: string): Promise<JobBudget | undefined>;
  getAllJobBudgets(): Promise<JobBudget[]>;
  createJobBudget(data: InsertJobBudget): Promise<JobBudget>;
  updateJobBudget(id: number, data: Partial<InsertJobBudget>): Promise<JobBudget | undefined>;
  deleteJobBudget(id: number): Promise<void>;
  
  // Parameter Definitions
  getParameterDefinition(id: number): Promise<ParameterDefinition | undefined>;
  getParameterDefinitionByCode(code: string): Promise<ParameterDefinition | undefined>;
  getAllParameterDefinitions(): Promise<ParameterDefinition[]>;
  createParameterDefinition(data: InsertParameterDefinition): Promise<ParameterDefinition>;
  updateParameterDefinition(id: number, data: Partial<InsertParameterDefinition>): Promise<ParameterDefinition | undefined>;
  deleteParameterDefinition(id: number): Promise<void>;
  
  // Parameter Variables
  getParameterVariable(id: number): Promise<ParameterVariable | undefined>;
  getParameterVariablesByParameterId(parameterId: number): Promise<ParameterVariable[]>;
  createParameterVariable(data: InsertParameterVariable): Promise<ParameterVariable>;
  deleteParameterVariable(id: number): Promise<void>;
  
  // Purchase Orders
  getPurchaseOrder(id: number): Promise<PurchaseOrder | undefined>;
  getAllPurchaseOrders(): Promise<PurchaseOrder[]>;
  getPurchaseOrdersByJob(jobId: string): Promise<PurchaseOrder[]>;
  createPurchaseOrder(data: InsertPurchaseOrder): Promise<PurchaseOrder>;
  updatePurchaseOrder(id: number, data: Partial<InsertPurchaseOrder>): Promise<PurchaseOrder | undefined>;
  deletePurchaseOrder(id: number): Promise<void>;
  generateNextPONumber(): Promise<string>;
  
  // Purchase Order Items
  getPurchaseOrderItem(id: number): Promise<PurchaseOrderItem | undefined>;
  getItemsByPurchaseOrder(purchaseOrderId: number): Promise<PurchaseOrderItem[]>;
  createPurchaseOrderItem(data: InsertPurchaseOrderItem): Promise<PurchaseOrderItem>;
  updatePurchaseOrderItem(id: number, data: Partial<InsertPurchaseOrderItem>): Promise<PurchaseOrderItem | undefined>;
  deletePurchaseOrderItem(id: number): Promise<void>;
  
  // Job Orders
  getJobOrder(id: number): Promise<JobOrder | undefined>;
  getAllJobOrders(): Promise<JobOrder[]>;
  getJobOrdersByJob(jobId: string): Promise<JobOrder[]>;
  getJobOrdersByEmployee(employeeId: number): Promise<JobOrder[]>;
  getJobOrdersByEmployeeAndDateRange(employeeId: number, startDate: Date, endDate: Date): Promise<JobOrder[]>;
  getJobOrdersByDateRange(startDate: Date, endDate: Date): Promise<JobOrder[]>;
  createJobOrder(data: InsertJobOrder): Promise<JobOrder>;
  updateJobOrder(id: number, data: Partial<InsertJobOrder>): Promise<JobOrder | undefined>;
  deleteJobOrder(id: number): Promise<void>;
  generateNextJobOrderNumber(): Promise<string>;
  
  // Job Order Tasks
  getJobOrderTask(id: number): Promise<JobOrderTask | undefined>;
  getTasksByJobOrder(jobOrderId: number): Promise<JobOrderTask[]>;
  createJobOrderTask(data: InsertJobOrderTask): Promise<JobOrderTask>;
  updateJobOrderTask(id: number, data: Partial<InsertJobOrderTask>): Promise<JobOrderTask | undefined>;
  deleteJobOrderTask(id: number): Promise<void>;
  
  // Business Costing Settings
  getBusinessCostingSettings(): Promise<BusinessCostingSettings>;
  updateBusinessCostingSettings(id: number, data: Partial<InsertBusinessCostingSettings>): Promise<BusinessCostingSettings | undefined>;
  
  // Overhead Items
  getOverheadItems(): Promise<OverheadItem[]>;
  getOverheadItemById(id: number): Promise<OverheadItem | undefined>;
  createOverheadItem(data: InsertOverheadItem): Promise<OverheadItem>;
  updateOverheadItem(id: number, data: Partial<InsertOverheadItem>): Promise<OverheadItem | undefined>;
  deleteOverheadItem(id: number): Promise<void>;
  
  // Scope of Works
  getScopeOfWorks(id: number): Promise<ScopeOfWorks | undefined>;
  getScopeOfWorksForTakeoff(takeoffId: number): Promise<ScopeOfWorks[]>;
  getScopeOfWorksForJob(jobId: string): Promise<ScopeOfWorks[]>;
  listScopeOfWorks(): Promise<ScopeOfWorks[]>;
  createScopeOfWorks(data: InsertScopeOfWorks): Promise<ScopeOfWorks>;
  updateScopeOfWorks(id: number, data: Partial<InsertScopeOfWorks>): Promise<ScopeOfWorks | undefined>;
  deleteScopeOfWorks(id: number): Promise<void>;
  
  // Allowance Types
  getAllowanceTypes(): Promise<AllowanceType[]>;
  getActiveAllowanceTypes(): Promise<AllowanceType[]>;
  getAllowanceType(id: number): Promise<AllowanceType | undefined>;
  createAllowanceType(data: InsertAllowanceType): Promise<AllowanceType>;
  updateAllowanceType(id: number, data: Partial<InsertAllowanceType>): Promise<AllowanceType | undefined>;
  
  // Employee Allowances
  getEmployeeAllowances(employeeId: number): Promise<EmployeeAllowance[]>;
  getAllEmployeeAllowances(): Promise<EmployeeAllowance[]>;
  createEmployeeAllowance(data: InsertEmployeeAllowance): Promise<EmployeeAllowance>;
  updateEmployeeAllowance(id: number, data: Partial<InsertEmployeeAllowance>): Promise<EmployeeAllowance | undefined>;
  deleteEmployeeAllowance(id: number): Promise<void>;
  
  // Fuel Cards
  getFuelCards(): Promise<FuelCard[]>;
  getFuelCard(id: number): Promise<FuelCard | undefined>;
  getEmployeeFuelCards(employeeId: number): Promise<FuelCard[]>;
  createFuelCard(data: InsertFuelCard): Promise<FuelCard>;
  updateFuelCard(id: number, data: Partial<InsertFuelCard>): Promise<FuelCard | undefined>;
  
  // Fuel Transactions
  getFuelTransactions(filters?: { employeeId?: number; fuelCardId?: number; startDate?: Date; endDate?: Date }): Promise<FuelTransaction[]>;
  createFuelTransaction(data: InsertFuelTransaction): Promise<FuelTransaction>;
  
  // Reimbursements
  getReimbursements(filters?: { employeeId?: number; status?: string }): Promise<Reimbursement[]>;
  getReimbursement(id: number): Promise<Reimbursement | undefined>;
  createReimbursement(data: InsertReimbursement): Promise<Reimbursement>;
  updateReimbursement(id: number, data: Partial<InsertReimbursement>): Promise<Reimbursement | undefined>;
  
  // Strike Categories
  getStrikeCategories(): Promise<StrikeCategory[]>;
  createStrikeCategory(data: InsertStrikeCategory): Promise<StrikeCategory>;
  
  // Employee Strikes
  getEmployeeStrikes(employeeId: number): Promise<EmployeeStrike[]>;
  getEmployeeStrike(id: number): Promise<EmployeeStrike | undefined>;
  createEmployeeStrike(data: InsertEmployeeStrike): Promise<EmployeeStrike>;
  updateEmployeeStrike(id: number, data: Partial<InsertEmployeeStrike>): Promise<EmployeeStrike | undefined>;
  getActiveStrikesCount(employeeId: number): Promise<number>;
  
  // Job Defects
  getJobDefects(filters?: { jobId?: string; status?: string; responsibleEmployeeId?: number }): Promise<JobDefect[]>;
  getJobDefect(id: number): Promise<JobDefect | undefined>;
  createJobDefect(data: InsertJobDefect): Promise<JobDefect>;
  updateJobDefect(id: number, data: Partial<InsertJobDefect>): Promise<JobDefect | undefined>;
  getEmployeeDefects(employeeId: number): Promise<JobDefect[]>;
  getEmployeeDefectStats(employeeId: number): Promise<{ count: number; totalCost: number; totalHours: number }>;
  
  // Defect Photos
  getDefectPhotos(defectId: number): Promise<DefectPhoto[]>;
  createDefectPhoto(data: InsertDefectPhoto): Promise<DefectPhoto>;
  deleteDefectPhoto(id: number): Promise<void>;
  
  // Job Variations
  getJobVariations(filters?: { jobId?: string; status?: string }): Promise<JobVariation[]>;
  getJobVariation(id: number): Promise<JobVariation | undefined>;
  createJobVariation(data: InsertJobVariation): Promise<JobVariation>;
  updateJobVariation(id: number, data: Partial<InsertJobVariation>): Promise<JobVariation | undefined>;
  deleteJobVariation(id: number): Promise<void>;
  
  // Job Variation Line Items
  getJobVariationLineItems(variationId: number): Promise<JobVariationLineItem[]>;
  createJobVariationLineItem(data: InsertJobVariationLineItem): Promise<JobVariationLineItem>;
  deleteJobVariationLineItems(variationId: number): Promise<void>;
  
  // Job Variation Photos
  getJobVariationPhotos(variationId: number): Promise<JobVariationPhoto[]>;
  createJobVariationPhoto(data: InsertJobVariationPhoto): Promise<JobVariationPhoto>;
  deleteJobVariationPhoto(id: number): Promise<void>;
  
  // Weekly Payroll Summary
  getWeeklyPayrollSummary(weekStart: Date, weekEnd: Date): Promise<Array<{ 
    employeeId: number; 
    employeeName: string; 
    hourlyRate: number;
    baseHourlyRate: number; // Base rate before casual loading
    employmentType: string | null; // casual, full_time, part_time
    casualLoading: number; // Casual loading percentage applied (0 for non-casuals)
    grossHours: number;
    smokoMinutes: number;
    netHours: number;
    regularHours: number; 
    overtimeHours: number; 
    regularPay: number;
    overtimePay: number;
    travelHours: number; 
    travelPay: number;
    allowances: Record<string, number>; 
    fuelTotal: number; 
    reimbursementsTotal: number;
    hoursWorked: number; // backwards compatibility alias for netHours
  }>>;

  // Daily Logs
  getDailyLogs(filters?: { jobId?: string; supervisorId?: number; createdById?: number; date?: Date; status?: string }): Promise<DailyLog[]>;
  getDailyLog(id: number): Promise<DailyLog | undefined>;
  getDailyLogByTimeEntry(timeEntryId: number): Promise<DailyLog | undefined>;
  getDailyLogForJobAndDate(jobId: string, date: Date): Promise<DailyLog | undefined>;
  createDailyLog(data: InsertDailyLog): Promise<DailyLog>;
  updateDailyLog(id: number, data: Partial<InsertDailyLog>): Promise<DailyLog | undefined>;
  deleteDailyLog(id: number): Promise<void>;
  
  // Daily Log Photos
  getDailyLogPhotos(dailyLogId: number): Promise<DailyLogPhoto[]>;
  getDailyLogPhoto(id: number): Promise<DailyLogPhoto | undefined>;
  createDailyLogPhoto(data: InsertDailyLogPhoto): Promise<DailyLogPhoto>;
  deleteDailyLogPhoto(id: number): Promise<void>;
  updateDailyLogPhotoCount(dailyLogId: number): Promise<void>;
  
  // SWMS Templates
  getSwmsTemplates(filters?: { taskType?: string; isActive?: boolean }): Promise<SwmsTemplate[]>;
  getSwmsTemplate(id: number): Promise<SwmsTemplate | undefined>;
  createSwmsTemplate(data: InsertSwmsTemplate): Promise<SwmsTemplate>;
  updateSwmsTemplate(id: number, data: Partial<InsertSwmsTemplate>): Promise<SwmsTemplate | undefined>;
  deleteSwmsTemplate(id: number): Promise<void>;
  
  // Job SWMS Documents
  getJobSwmsDocuments(filters?: { jobId?: string; templateId?: number; status?: string }): Promise<JobSwmsDocument[]>;
  getJobSwmsDocument(id: number): Promise<JobSwmsDocument | undefined>;
  getJobSwmsDocumentByJobAndTemplate(jobId: string, templateId: number): Promise<JobSwmsDocument | undefined>;
  getJobSwmsDocumentByToken(token: string): Promise<JobSwmsDocument | undefined>;
  createJobSwmsDocument(data: InsertJobSwmsDocument): Promise<JobSwmsDocument>;
  updateJobSwmsDocument(id: number, data: Partial<InsertJobSwmsDocument>): Promise<JobSwmsDocument | undefined>;
  
  // SWMS Signatures
  getSwmsSignatures(jobSwmsId: number): Promise<SwmsSignature[]>;
  getEmployeeSignatureForSwms(jobSwmsId: number, employeeId: number): Promise<SwmsSignature | undefined>;
  createSwmsSignature(data: InsertSwmsSignature): Promise<SwmsSignature>;
  
  // Quote Groups
  getQuoteGroups(): Promise<QuoteGroup[]>;
  getQuoteGroup(id: number): Promise<QuoteGroup | undefined>;
  createQuoteGroup(data: InsertQuoteGroup): Promise<QuoteGroup>;
  updateQuoteGroup(id: number, data: Partial<InsertQuoteGroup>): Promise<QuoteGroup>;
  deleteQuoteGroup(id: number): Promise<void>;
  
  // Scope Nodes
  getScopeNodes(): Promise<ScopeNode[]>;
  getScopeNode(id: number): Promise<ScopeNode | undefined>;
  getScopeNodesByParent(parentId: number | null): Promise<ScopeNode[]>;
  getScopeNodeTree(): Promise<ScopeNode[]>;
  createScopeNode(data: InsertScopeNode): Promise<ScopeNode>;
  updateScopeNode(id: number, data: Partial<InsertScopeNode>): Promise<ScopeNode>;
  deleteScopeNode(id: number): Promise<void>;
  
  // Scope Outputs
  getScopeOutputsByNode(nodeId: number): Promise<ScopeOutput[]>;
  createScopeOutput(data: InsertScopeOutput): Promise<ScopeOutput>;
  updateScopeOutput(id: number, data: Partial<InsertScopeOutput>): Promise<ScopeOutput>;
  deleteScopeOutput(id: number): Promise<void>;
  
  // Quote Scope Selections
  getQuoteScopeSelections(quoteId: number): Promise<QuoteScopeSelection[]>;
  createQuoteScopeSelection(data: InsertQuoteScopeSelection): Promise<QuoteScopeSelection>;
  updateQuoteScopeSelection(id: number, data: Partial<InsertQuoteScopeSelection>): Promise<QuoteScopeSelection>;
  deleteQuoteScopeSelection(id: number): Promise<void>;
  deleteQuoteScopeSelectionsByQuote(quoteId: number): Promise<void>;

  // Schedule Assignments
  getScheduleAssignments(params: { startDate?: string; endDate?: string; employeeId?: number }): Promise<ScheduleAssignment[]>;
  createScheduleAssignment(data: InsertScheduleAssignment): Promise<ScheduleAssignment>;
  updateScheduleAssignment(id: number, data: Partial<InsertScheduleAssignment>): Promise<ScheduleAssignment | null>;
  deleteScheduleAssignment(id: number): Promise<void>;

  // Job Task Templates
  getJobTaskTemplates(activeOnly?: boolean): Promise<JobTaskTemplate[]>;
  getJobTaskTemplate(id: number): Promise<JobTaskTemplate | undefined>;
  createJobTaskTemplate(data: InsertJobTaskTemplate): Promise<JobTaskTemplate>;
  updateJobTaskTemplate(id: number, data: Partial<InsertJobTaskTemplate>): Promise<JobTaskTemplate | undefined>;
  deleteJobTaskTemplate(id: number): Promise<void>;

  // Job Tasks
  getJobTasks(jobId?: string): Promise<JobTask[]>;
  getJobTask(id: number): Promise<JobTask | undefined>;
  getUnscheduledTasks(): Promise<JobTask[]>;
  createJobTask(data: InsertJobTask): Promise<JobTask>;
  updateJobTask(id: number, data: Partial<InsertJobTask>): Promise<JobTask | undefined>;
  deleteJobTask(id: number): Promise<void>;
  createJobTasksFromTemplates(jobId: string, jobName: string): Promise<JobTask[]>;

  // Materials Catalog - Categories
  getMaterialCategories(): Promise<MaterialCategory[]>;
  getMaterialCategoryById(id: number): Promise<MaterialCategory | undefined>;
  createMaterialCategory(data: InsertMaterialCategory): Promise<MaterialCategory>;
  updateMaterialCategory(id: number, data: Partial<InsertMaterialCategory>): Promise<MaterialCategory | undefined>;
  deleteMaterialCategory(id: number): Promise<void>;

  // Materials Catalog - Items
  getMaterialsCatalog(options?: { category?: string; costCode?: string; search?: string }): Promise<MaterialCatalogItem[]>;
  getMaterialById(id: number): Promise<MaterialCatalogItem | undefined>;
  createMaterial(data: InsertMaterialCatalogItem): Promise<MaterialCatalogItem>;
  updateMaterial(id: number, data: Partial<InsertMaterialCatalogItem>): Promise<MaterialCatalogItem | undefined>;
  deleteMaterial(id: number): Promise<void>;
  bulkUpdateMaterialPrices(categoryName: string | null, markupPct: number): Promise<number>;
  importMaterialsFromCSV(items: InsertMaterialCatalogItem[]): Promise<MaterialCatalogItem[]>;

  // Materials Catalog - Price History
  getPriceAdjustmentHistory(limit?: number): Promise<PriceAdjustmentHistory[]>;
  recordPriceAdjustment(data: InsertPriceAdjustmentHistory): Promise<PriceAdjustmentHistory>;

  // AI Data Import
  createImportBatch(batch: InsertImportBatch): Promise<ImportBatch>;
  getImportBatch(id: number): Promise<ImportBatch | undefined>;
  getImportBatches(): Promise<ImportBatch[]>;
  updateImportBatch(id: number, data: Partial<ImportBatch>): Promise<ImportBatch | undefined>;
  deleteImportBatch(id: number): Promise<void>;
  createImportItem(item: InsertImportItem): Promise<ImportItem>;
  getImportItems(batchId: number): Promise<ImportItem[]>;
  getImportItemsByGroup(batchId: number, groupName: string): Promise<ImportItem[]>;
  updateImportItem(id: number, data: Partial<ImportItem>): Promise<ImportItem | undefined>;
  updateImportItemsByGroup(batchId: number, groupName: string, data: Partial<ImportItem>): Promise<void>;
  
  // Leave Requests
  getLeaveRequests(employeeId?: number): Promise<LeaveRequest[]>;
  getLeaveRequest(id: number): Promise<LeaveRequest | undefined>;
  createLeaveRequest(data: InsertLeaveRequest): Promise<LeaveRequest>;
  updateLeaveRequest(id: number, data: Partial<InsertLeaveRequest>): Promise<LeaveRequest | undefined>;
  deleteLeaveRequest(id: number): Promise<void>;
  
  // Activity Events (Live Feed)
  getActivityEvents(limit?: number): Promise<ActivityEvent[]>;
  createActivityEvent(data: InsertActivityEvent): Promise<ActivityEvent>;
}

export class MemStorage {
  private auditLogs: Map<number, AuditLog>;
  private processedEmails: Map<number, ProcessedEmail>;
  private expenseCategories: Map<number, ExpenseCategory>;
  private jobtreadSettings: JobtreadSettings | null;
  private cachedJobtreadJobs: Map<string, JobtreadJob>;
  private cachedJobtreadVendors: Map<string, JobtreadVendorCached>;
  private vendorRulesMap: Map<number, VendorRule>;
  private vendorAliasesMap: Map<number, VendorAlias>;
  private auditLogIdCounter: number;
  private emailIdCounter: number;
  private expenseCategoryIdCounter: number;
  private jobtreadSettingsIdCounter: number;
  private jobtreadJobIdCounter: number;
  private jobtreadVendorIdCounter: number;
  private vendorRuleIdCounter: number;
  private vendorAliasIdCounter: number;

  constructor() {
    this.auditLogs = new Map();
    this.processedEmails = new Map();
    this.expenseCategories = new Map();
    this.jobtreadSettings = null;
    this.cachedJobtreadJobs = new Map();
    this.cachedJobtreadVendors = new Map();
    this.vendorRulesMap = new Map();
    this.vendorAliasesMap = new Map();
    this.auditLogIdCounter = 1;
    this.emailIdCounter = 1;
    this.expenseCategoryIdCounter = 1;
    this.jobtreadSettingsIdCounter = 1;
    this.jobtreadJobIdCounter = 1;
    this.jobtreadVendorIdCounter = 1;
    this.vendorRuleIdCounter = 1;
    this.vendorAliasIdCounter = 1;
    
    // Seed default expense categories only (no test data)
    this.seedExpenseCategories();
  }

  private seedExpenseCategories() {
    const defaultCategories: Omit<ExpenseCategory, "id">[] = [
      { name: "Materials", xeroAccountCode: "300", description: "Building materials and supplies", isDefault: true, createdAt: new Date(), updatedAt: new Date() },
      { name: "Subcontractors", xeroAccountCode: "310", description: "Subcontractor labor costs", isDefault: false, createdAt: new Date(), updatedAt: new Date() },
      { name: "Labor", xeroAccountCode: "320", description: "Direct labor costs", isDefault: false, createdAt: new Date(), updatedAt: new Date() },
      { name: "Equipment Hire", xeroAccountCode: "330", description: "Equipment and machinery rental", isDefault: false, createdAt: new Date(), updatedAt: new Date() },
      { name: "Transport", xeroAccountCode: "340", description: "Delivery and freight costs", isDefault: false, createdAt: new Date(), updatedAt: new Date() },
    ];
    
    defaultCategories.forEach((cat) => {
      const id = this.expenseCategoryIdCounter++;
      this.expenseCategories.set(id, { ...cat, id });
    });
  }

  private seedSampleData() {
    const now = new Date();
    
    // Sample processed emails
    const sampleEmails: Omit<ProcessedEmail, "id">[] = [
      {
        fromEmail: "invoices@buildersupply.com.au",
        subject: "Invoice #INV-2024-1234 - Building Materials",
        receivedAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
        body: "Please find attached invoice for recent building materials order.",
        attachmentsText: "Invoice for concrete, steel, and lumber supplies.",
        documentType: "vendor_invoice",
        vendorName: "Builder's Supply Co",
        vendorEmail: "invoices@buildersupply.com.au",
        vendorConfidence: 0.95,
        jobId: "JOB-2024-456",
        jobName: "Melbourne Office Renovation",
        jobMatchReason: "PO reference matches job purchase order",
        jobConfidence: 0.88,
        invoiceNumber: "INV-2024-1234",
        invoiceDate: "2024-12-20",
        dueDate: "2025-01-19",
        subtotal: 12500.00,
        gst: 1250.00,
        total: 13750.00,
        currency: "AUD",
        lineItems: [
          { description: "Concrete (10 cubic meters)", amount: 5000, category: "Materials" },
          { description: "Steel beams (20 units)", amount: 4500, category: "Materials" },
          { description: "Lumber supplies", amount: 3000, category: "Materials" },
        ],
        riskFlags: [],
        overallConfidence: 0.91,
        aiSummary: "High confidence vendor invoice for building materials. All fields extracted successfully with strong job match.",
        status: "pending",
        isDraft: false,
        jobtreadJobId: null,
        jobtreadVendorId: null,
        jobtreadResponse: null,
        jobtreadSynced: false,
        xeroResponse: null,
        xeroSynced: false,
        attachmentPath: null,
        attachmentName: null,
        attachmentContentType: null,
        extractedReferences: null,
        fieldConfidences: null,
        extractedJobAddress: null,
        isSplit: false,
        duplicateHash: null,
        duplicateGroupId: null,
        duplicateCheckHash: null,
        isDuplicate: false,
        duplicateOfId: null,
        isManualUpload: false,
        uploadedByEmployeeId: null,
        approvedBy: null,
        approvedAt: null,
        rejectedBy: null,
        rejectedAt: null,
        paymentStatus: "unpaid",
        paidDate: null,
        paidAmount: null,
        xeroInvoiceId: null,
        createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
        updatedAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
      },
      {
        fromEmail: "accounts@electricpro.net.au",
        subject: "Invoice for Electrical Work - Project XYZ",
        receivedAt: new Date(now.getTime() - 5 * 60 * 60 * 1000),
        body: "Invoice for electrical installation services.",
        attachmentsText: "Electrical work invoice details.",
        documentType: "vendor_invoice",
        vendorName: "Electric Pro Services",
        vendorEmail: "accounts@electricpro.net.au",
        vendorConfidence: 0.82,
        jobId: null,
        jobName: null,
        jobMatchReason: "No matching job found based on email content",
        jobConfidence: 0.35,
        invoiceNumber: "EP-2024-789",
        invoiceDate: "2024-12-18",
        dueDate: "2025-01-17",
        subtotal: 8200.00,
        gst: 820.00,
        total: 9020.00,
        currency: "AUD",
        lineItems: [
          { description: "Electrical installation labor", amount: 5200, category: "Labor" },
          { description: "Electrical components", amount: 3000, category: "Materials" },
        ],
        riskFlags: ["job_unmatched", "low_confidence"],
        overallConfidence: 0.58,
        aiSummary: "Vendor invoice requires manual job matching. Unable to determine project from email content.",
        status: "draft",
        isDraft: true,
        jobtreadJobId: null,
        jobtreadVendorId: null,
        jobtreadResponse: null,
        jobtreadSynced: false,
        xeroResponse: null,
        xeroSynced: false,
        attachmentPath: null,
        attachmentName: null,
        attachmentContentType: null,
        extractedReferences: null,
        fieldConfidences: null,
        extractedJobAddress: null,
        isSplit: false,
        duplicateHash: null,
        duplicateGroupId: null,
        duplicateCheckHash: null,
        isDuplicate: false,
        duplicateOfId: null,
        isManualUpload: false,
        uploadedByEmployeeId: null,
        approvedBy: null,
        approvedAt: null,
        rejectedBy: null,
        rejectedAt: null,
        paymentStatus: "unpaid",
        paidDate: null,
        paidAmount: null,
        xeroInvoiceId: null,
        createdAt: new Date(now.getTime() - 5 * 60 * 60 * 1000),
        updatedAt: new Date(now.getTime() - 5 * 60 * 60 * 1000),
      },
      {
        fromEmail: "billing@plumbingplus.com.au",
        subject: "Tax Invoice - Plumbing Services",
        receivedAt: new Date(now.getTime() - 8 * 60 * 60 * 1000),
        body: "Attached is our tax invoice for recent plumbing work.",
        attachmentsText: "Plumbing services invoice.",
        documentType: "vendor_invoice",
        vendorName: "Plumbing Plus",
        vendorEmail: "billing@plumbingplus.com.au",
        vendorConfidence: 0.91,
        jobId: "JOB-2024-789",
        jobName: "Sydney Warehouse Fit-out",
        jobMatchReason: "Job reference found in email subject line",
        jobConfidence: 0.92,
        invoiceNumber: "PP-INV-5678",
        invoiceDate: "2024-12-15",
        dueDate: "2025-01-14",
        subtotal: 4500.00,
        gst: 450.00,
        total: 4950.00,
        currency: "AUD",
        lineItems: [
          { description: "Plumbing labor", amount: 2800, category: "Labor" },
          { description: "Pipes and fittings", amount: 1700, category: "Materials" },
        ],
        riskFlags: [],
        overallConfidence: 0.92,
        aiSummary: "Clean vendor invoice with high confidence extraction and job matching.",
        status: "pending",
        isDraft: false,
        jobtreadJobId: null,
        jobtreadVendorId: null,
        jobtreadResponse: null,
        jobtreadSynced: false,
        xeroResponse: null,
        xeroSynced: false,
        attachmentPath: null,
        attachmentName: null,
        attachmentContentType: null,
        extractedReferences: null,
        fieldConfidences: null,
        extractedJobAddress: null,
        isSplit: false,
        duplicateHash: null,
        duplicateGroupId: null,
        duplicateCheckHash: null,
        isDuplicate: false,
        duplicateOfId: null,
        isManualUpload: false,
        uploadedByEmployeeId: null,
        approvedBy: null,
        approvedAt: null,
        rejectedBy: null,
        rejectedAt: null,
        paymentStatus: "unpaid",
        paidDate: null,
        paidAmount: null,
        xeroInvoiceId: null,
        createdAt: new Date(now.getTime() - 8 * 60 * 60 * 1000),
        updatedAt: new Date(now.getTime() - 8 * 60 * 60 * 1000),
      },
      {
        fromEmail: "finance@steelworks.com.au",
        subject: "Invoice Missing - Steel Fabrication",
        receivedAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
        body: "Please process payment for steel fabrication work.",
        attachmentsText: "",
        documentType: "vendor_invoice",
        vendorName: "Steel Works Australia",
        vendorEmail: "finance@steelworks.com.au",
        vendorConfidence: 0.78,
        jobId: "JOB-2024-321",
        jobName: "Brisbane Industrial Project",
        jobMatchReason: "Partial match from vendor history",
        jobConfidence: 0.65,
        invoiceNumber: null,
        invoiceDate: null,
        dueDate: null,
        subtotal: null,
        gst: null,
        total: null,
        currency: "AUD",
        lineItems: [],
        riskFlags: ["missing_total", "low_confidence"],
        overallConfidence: 0.45,
        aiSummary: "Email mentions invoice but no attachment found. Missing critical financial data.",
        status: "draft",
        isDraft: true,
        jobtreadJobId: null,
        jobtreadVendorId: null,
        jobtreadResponse: null,
        jobtreadSynced: false,
        xeroResponse: null,
        xeroSynced: false,
        attachmentPath: null,
        attachmentName: null,
        attachmentContentType: null,
        extractedReferences: null,
        fieldConfidences: null,
        extractedJobAddress: null,
        isSplit: false,
        duplicateHash: null,
        duplicateGroupId: null,
        duplicateCheckHash: null,
        isDuplicate: false,
        duplicateOfId: null,
        isManualUpload: false,
        uploadedByEmployeeId: null,
        approvedBy: null,
        approvedAt: null,
        rejectedBy: null,
        rejectedAt: null,
        paymentStatus: "unpaid",
        paidDate: null,
        paidAmount: null,
        xeroInvoiceId: null,
        createdAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
        updatedAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
      },
      {
        fromEmail: "accounts@csr.com.au",
        subject: "Invoice #CSR-2024-5821 - Plasterboard Supply",
        receivedAt: new Date(now.getTime() - 3 * 60 * 60 * 1000),
        body: "Tax invoice for plasterboard and cornice supply to Anglesea Beach House project.",
        attachmentsText: "CSR Building Products - Plasterboard, cornice, and accessories.",
        documentType: "vendor_invoice",
        vendorName: "CSR Building Products",
        vendorEmail: "accounts@csr.com.au",
        vendorConfidence: 0.96,
        jobId: "JOB-2024-ANG-001",
        jobName: "Anglesea Beach House",
        jobMatchReason: "Project name mentioned in email body",
        jobConfidence: 0.94,
        invoiceNumber: "CSR-2024-5821",
        invoiceDate: "2024-12-22",
        dueDate: "2025-01-21",
        subtotal: 7850.00,
        gst: 785.00,
        total: 8635.00,
        currency: "AUD",
        lineItems: [
          { description: "Plasterboard 13mm (200 sheets)", amount: 4800, category: "Materials" },
          { description: "Cornice 90mm (150 lengths)", amount: 2250, category: "Materials" },
          { description: "Plaster accessories kit", amount: 800, category: "Materials" },
        ],
        riskFlags: [],
        overallConfidence: 0.95,
        aiSummary: "High confidence invoice from CSR Building Products for plasterboard supplies to Anglesea Beach House project.",
        status: "pending",
        isDraft: false,
        jobtreadJobId: null,
        jobtreadVendorId: null,
        jobtreadResponse: null,
        jobtreadSynced: false,
        xeroResponse: null,
        xeroSynced: false,
        attachmentPath: null,
        attachmentName: null,
        attachmentContentType: null,
        extractedReferences: null,
        fieldConfidences: null,
        extractedJobAddress: null,
        isSplit: false,
        duplicateHash: null,
        duplicateGroupId: null,
        duplicateCheckHash: null,
        isDuplicate: false,
        duplicateOfId: null,
        isManualUpload: false,
        uploadedByEmployeeId: null,
        approvedBy: null,
        approvedAt: null,
        rejectedBy: null,
        rejectedAt: null,
        paymentStatus: "unpaid",
        paidDate: null,
        paidAmount: null,
        xeroInvoiceId: null,
        createdAt: new Date(now.getTime() - 3 * 60 * 60 * 1000),
        updatedAt: new Date(now.getTime() - 3 * 60 * 60 * 1000),
      },
      {
        fromEmail: "accounts@csr.com.au",
        subject: "Invoice #CSR-2024-5799 - Additional Materials",
        receivedAt: new Date(now.getTime() - 48 * 60 * 60 * 1000),
        body: "Additional plasterboard for Anglesea project extension.",
        attachmentsText: "CSR Building Products - Additional plasterboard supply.",
        documentType: "vendor_invoice",
        vendorName: "CSR Building Products",
        vendorEmail: "accounts@csr.com.au",
        vendorConfidence: 0.94,
        jobId: "JOB-2024-ANG-001",
        jobName: "Anglesea Beach House",
        jobMatchReason: "Project name mentioned in email body",
        jobConfidence: 0.91,
        invoiceNumber: "CSR-2024-5799",
        invoiceDate: "2024-12-15",
        dueDate: "2025-01-14",
        subtotal: 3200.00,
        gst: 320.00,
        total: 3520.00,
        currency: "AUD",
        lineItems: [
          { description: "Plasterboard 10mm (80 sheets)", amount: 1920, category: "Materials" },
          { description: "Fire-rated board (40 sheets)", amount: 1280, category: "Materials" },
        ],
        riskFlags: [],
        overallConfidence: 0.92,
        aiSummary: "Additional materials invoice from CSR for Anglesea Beach House project.",
        status: "approved",
        isDraft: false,
        jobtreadJobId: null,
        jobtreadVendorId: null,
        jobtreadResponse: { success: true, billId: "JT-2024-8821" },
        jobtreadSynced: true,
        xeroResponse: { success: true, invoiceId: "XERO-INV-9982" },
        xeroSynced: true,
        attachmentPath: null,
        attachmentName: null,
        attachmentContentType: null,
        extractedReferences: null,
        fieldConfidences: null,
        extractedJobAddress: null,
        isSplit: false,
        duplicateHash: null,
        duplicateGroupId: null,
        duplicateCheckHash: null,
        isDuplicate: false,
        duplicateOfId: null,
        isManualUpload: false,
        uploadedByEmployeeId: null,
        approvedBy: null,
        approvedAt: null,
        rejectedBy: null,
        rejectedAt: null,
        paymentStatus: "unpaid",
        paidDate: null,
        paidAmount: null,
        xeroInvoiceId: null,
        createdAt: new Date(now.getTime() - 48 * 60 * 60 * 1000),
        updatedAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
      },
    ];

    sampleEmails.forEach((email) => {
      const id = this.emailIdCounter++;
      this.processedEmails.set(id, { ...email, id });
    });

    // Sample audit logs
    const sampleLogs: Omit<AuditLog, "id">[] = [
      {
        eventType: "email_received",
        payload: { from: "invoices@buildersupply.com.au", subject: "Invoice #INV-2024-1234 - Building Materials" },
        createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
      },
      {
        eventType: "email_processed",
        payload: { emailId: 1, confidence: 0.91, flags: [] },
        createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000 + 30000),
      },
      {
        eventType: "email_received",
        payload: { from: "accounts@electricpro.net.au", subject: "Invoice for Electrical Work - Project XYZ" },
        createdAt: new Date(now.getTime() - 5 * 60 * 60 * 1000),
      },
      {
        eventType: "email_processed",
        payload: { emailId: 2, confidence: 0.58, flags: ["job_unmatched", "low_confidence"] },
        createdAt: new Date(now.getTime() - 5 * 60 * 60 * 1000 + 30000),
      },
      {
        eventType: "email_received",
        payload: { from: "billing@plumbingplus.com.au", subject: "Tax Invoice - Plumbing Services" },
        createdAt: new Date(now.getTime() - 8 * 60 * 60 * 1000),
      },
      {
        eventType: "email_processed",
        payload: { emailId: 3, confidence: 0.92, flags: [] },
        createdAt: new Date(now.getTime() - 8 * 60 * 60 * 1000 + 30000),
      },
    ];

    sampleLogs.forEach((log) => {
      const id = this.auditLogIdCounter++;
      this.auditLogs.set(id, { ...log, id });
    });
  }

  // Audit Logs
  async createAuditLog(log: InsertAuditLog): Promise<AuditLog> {
    const id = this.auditLogIdCounter++;
    const auditLog: AuditLog = {
      ...log,
      id,
      createdAt: new Date(),
    };
    this.auditLogs.set(id, auditLog);
    return auditLog;
  }

  async getAuditLogs(limit?: number): Promise<AuditLog[]> {
    const logs = Array.from(this.auditLogs.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return limit ? logs.slice(0, limit) : logs;
  }

  // Processed Emails
  async createProcessedEmail(email: InsertProcessedEmail): Promise<ProcessedEmail> {
    const id = this.emailIdCounter++;
    const processedEmail = {
      ...email,
      id,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as ProcessedEmail;
    this.processedEmails.set(id, processedEmail);
    return processedEmail;
  }

  async getProcessedEmails(status?: string): Promise<ProcessedEmail[]> {
    const emails = Array.from(this.processedEmails.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    
    if (status && status !== "all") {
      return emails.filter(email => email.status === status);
    }
    return emails;
  }

  async getProcessedEmailById(id: number): Promise<ProcessedEmail | undefined> {
    return this.processedEmails.get(id);
  }

  async updateProcessedEmailStatus(id: number, status: string, isDraft: boolean): Promise<ProcessedEmail | undefined> {
    const email = this.processedEmails.get(id);
    if (!email) return undefined;
    
    const updated: ProcessedEmail = {
      ...email,
      status,
      isDraft,
      updatedAt: new Date(),
    };
    this.processedEmails.set(id, updated);
    return updated;
  }

  async updateProcessedEmailSyncStatus(id: number, syncStatus: SyncStatusUpdate): Promise<ProcessedEmail | undefined> {
    const email = this.processedEmails.get(id);
    if (!email) return undefined;
    
    const updated: ProcessedEmail = {
      ...email,
      ...syncStatus,
      updatedAt: new Date(),
    };
    this.processedEmails.set(id, updated);
    return updated;
  }

  async updateProcessedEmailData(id: number, data: InvoiceEditData): Promise<ProcessedEmail | undefined> {
    const email = this.processedEmails.get(id);
    if (!email) return undefined;
    
    const processedLineItems = data.lineItems?.map(item => ({
      description: item.description,
      amount: item.amount,
      category: item.category ?? "",
    }));
    
    const updated: ProcessedEmail = {
      ...email,
      vendorName: data.vendorName !== undefined ? data.vendorName : email.vendorName,
      jobId: data.jobId !== undefined ? data.jobId : email.jobId,
      jobName: data.jobName !== undefined ? data.jobName : email.jobName,
      invoiceNumber: data.invoiceNumber !== undefined ? data.invoiceNumber : email.invoiceNumber,
      invoiceDate: data.invoiceDate !== undefined ? data.invoiceDate : email.invoiceDate,
      dueDate: data.dueDate !== undefined ? data.dueDate : email.dueDate,
      subtotal: data.subtotal !== undefined ? data.subtotal : email.subtotal,
      gst: data.gst !== undefined ? data.gst : email.gst,
      total: data.total !== undefined ? data.total : email.total,
      lineItems: processedLineItems !== undefined ? processedLineItems : email.lineItems,
      jobtreadJobId: data.jobtreadJobId !== undefined ? data.jobtreadJobId : (email as ProcessedEmail & { jobtreadJobId?: string }).jobtreadJobId ?? null,
      jobtreadVendorId: data.jobtreadVendorId !== undefined ? data.jobtreadVendorId : (email as ProcessedEmail & { jobtreadVendorId?: string }).jobtreadVendorId ?? null,
      updatedAt: new Date(),
    };
    this.processedEmails.set(id, updated);
    return updated;
  }

  async bulkUpdateStatus(ids: number[], status: string): Promise<number> {
    let count = 0;
    for (const id of ids) {
      const email = this.processedEmails.get(id);
      if (email && (email.status === "pending" || email.status === "draft")) {
        const updated: ProcessedEmail = {
          ...email,
          status,
          isDraft: false,
          updatedAt: new Date(),
        };
        this.processedEmails.set(id, updated);
        count++;
      }
    }
    return count;
  }

  async deleteProcessedEmail(id: number): Promise<boolean> {
    return this.processedEmails.delete(id);
  }

  // Query helpers for chatbot
  async queryInvoices(filters: { vendor?: string; jobName?: string; status?: string }): Promise<InvoiceQueryResult> {
    let invoices = Array.from(this.processedEmails.values());
    
    if (filters.vendor) {
      const vendorLower = filters.vendor.toLowerCase();
      invoices = invoices.filter(e => 
        e.vendorName?.toLowerCase().includes(vendorLower) ||
        e.vendorEmail?.toLowerCase().includes(vendorLower)
      );
    }
    
    if (filters.jobName) {
      const jobLower = filters.jobName.toLowerCase();
      invoices = invoices.filter(e => 
        e.jobName?.toLowerCase().includes(jobLower) ||
        e.jobId?.toLowerCase().includes(jobLower)
      );
    }
    
    if (filters.status) {
      invoices = invoices.filter(e => e.status === filters.status);
    }
    
    const totalAmount = invoices.reduce((sum, e) => sum + (e.total || 0), 0);
    
    return {
      invoices,
      totalAmount,
      count: invoices.length,
    };
  }

  async getAllInvoicesForContext(): Promise<ProcessedEmail[]> {
    return Array.from(this.processedEmails.values());
  }

  // Stats
  async getStats(): Promise<{
    totalProcessed: number;
    pendingReview: number;
    autoApproved: number;
    flagged: number;
  }> {
    const emails = Array.from(this.processedEmails.values());
    return {
      totalProcessed: emails.length,
      pendingReview: emails.filter(e => e.status === "pending" || e.status === "draft").length,
      autoApproved: emails.filter(e => e.status === "approved" && !e.isDraft).length,
      flagged: emails.filter(e => e.riskFlags && e.riskFlags.length > 0).length,
    };
  }

  // Expense Categories
  async getExpenseCategories(): Promise<ExpenseCategory[]> {
    return Array.from(this.expenseCategories.values())
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async getExpenseCategoryById(id: number): Promise<ExpenseCategory | undefined> {
    return this.expenseCategories.get(id);
  }

  async createExpenseCategory(category: InsertExpenseCategory): Promise<ExpenseCategory> {
    const id = this.expenseCategoryIdCounter++;
    const now = new Date();
    const newCategory: ExpenseCategory = {
      id,
      name: category.name,
      xeroAccountCode: category.xeroAccountCode,
      description: category.description ?? null,
      isDefault: category.isDefault ?? false,
      createdAt: now,
      updatedAt: now,
    };
    this.expenseCategories.set(id, newCategory);
    return newCategory;
  }

  async updateExpenseCategory(id: number, category: Partial<InsertExpenseCategory>): Promise<ExpenseCategory | undefined> {
    const existing = this.expenseCategories.get(id);
    if (!existing) return undefined;
    
    const updated: ExpenseCategory = {
      ...existing,
      name: category.name ?? existing.name,
      xeroAccountCode: category.xeroAccountCode ?? existing.xeroAccountCode,
      description: category.description !== undefined ? category.description : existing.description,
      isDefault: category.isDefault !== undefined ? category.isDefault : existing.isDefault,
      updatedAt: new Date(),
    };
    this.expenseCategories.set(id, updated);
    return updated;
  }

  async deleteExpenseCategory(id: number): Promise<boolean> {
    return this.expenseCategories.delete(id);
  }

  // Builders
  private builders: Map<number, Builder> = new Map();
  private builderIdCounter = 1;

  async getBuilders(): Promise<Builder[]> {
    return Array.from(this.builders.values())
      .filter(b => b.isActive !== false)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async getBuilderById(id: number): Promise<Builder | undefined> {
    return this.builders.get(id);
  }

  async createBuilder(builder: InsertBuilder): Promise<Builder> {
    const id = this.builderIdCounter++;
    const now = new Date();
    const newBuilder: Builder = {
      id,
      name: builder.name,
      contactName: builder.contactName ?? null,
      email: builder.email ?? null,
      phone: builder.phone ?? null,
      address: builder.address ?? null,
      abn: builder.abn ?? null,
      notes: builder.notes ?? null,
      isActive: builder.isActive ?? true,
      createdAt: now,
      updatedAt: now,
    };
    this.builders.set(id, newBuilder);
    return newBuilder;
  }

  async updateBuilder(id: number, builder: Partial<InsertBuilder>): Promise<Builder | undefined> {
    const existing = this.builders.get(id);
    if (!existing) return undefined;
    const updated: Builder = { ...existing, ...builder, updatedAt: new Date() };
    this.builders.set(id, updated);
    return updated;
  }

  async deleteBuilder(id: number): Promise<boolean> {
    return this.builders.delete(id);
  }

  // Settings - using database for persistence
  async getJobtreadSettings(): Promise<JobtreadSettings | undefined> {
    const results = await db.select().from(jobtreadSettings).orderBy(desc(jobtreadSettings.updatedAt)).limit(1);
    return results[0];
  }

  async saveJobtreadSettings(settings: InsertJobtreadSettings): Promise<JobtreadSettings> {
    const existing = await this.getJobtreadSettings();
    if (existing) {
      const [result] = await db.update(jobtreadSettings)
        .set({
          organizationId: settings.organizationId ?? null,
          organizationName: settings.organizationName ?? null,
          isConnected: settings.isConnected ?? false,
          lastSyncAt: settings.lastSyncAt ?? null,
          updatedAt: new Date(),
        })
        .where(eq(jobtreadSettings.id, existing.id))
        .returning();
      return result;
    }
    const [result] = await db.insert(jobtreadSettings).values({
      organizationId: settings.organizationId ?? null,
      organizationName: settings.organizationName ?? null,
      isConnected: settings.isConnected ?? false,
      lastSyncAt: settings.lastSyncAt ?? null,
    }).returning();
    return result;
  }

  async updateJobtreadSettings(settings: Partial<InsertJobtreadSettings>): Promise<JobtreadSettings | undefined> {
    const existing = await this.getJobtreadSettings();
    if (!existing) return undefined;
    
    const [result] = await db.update(jobtreadSettings)
      .set({
        ...(settings.organizationId !== undefined && { organizationId: settings.organizationId }),
        ...(settings.organizationName !== undefined && { organizationName: settings.organizationName }),
        ...(settings.isConnected !== undefined && { isConnected: settings.isConnected }),
        ...(settings.lastSyncAt !== undefined && { lastSyncAt: settings.lastSyncAt }),
        updatedAt: new Date(),
      })
      .where(eq(jobtreadSettings.id, existing.id))
      .returning();
    return result;
  }

  async disconnectJobtread(): Promise<void> {
    await db.delete(jobtreadSettings);
    await db.delete(jobtreadJobs);
    await db.delete(jobtreadVendors);
  }

  // Cached Jobs - using database for persistence
  async getCachedJobtreadJobs(): Promise<JobtreadJob[]> {
    return db.select().from(jobtreadJobs).orderBy(jobtreadJobs.name);
  }

  async upsertJobtreadJob(job: InsertJobtreadJob): Promise<JobtreadJob> {
    const existing = await db.select().from(jobtreadJobs).where(eq(jobtreadJobs.jobtreadId, job.jobtreadId)).limit(1);
    
    if (existing.length > 0) {
      const [result] = await db.update(jobtreadJobs)
        .set({
          name: job.name,
          number: job.number ?? existing[0].number,
          status: job.status ?? existing[0].status,
          customerName: job.customerName ?? existing[0].customerName,
          address: job.address ?? existing[0].address,
          lastFetchedAt: new Date(),
        })
        .where(eq(jobtreadJobs.jobtreadId, job.jobtreadId))
        .returning();
      return result;
    }
    
    const [result] = await db.insert(jobtreadJobs).values({
      jobtreadId: job.jobtreadId,
      name: job.name,
      number: job.number ?? null,
      status: job.status ?? null,
      customerName: job.customerName ?? null,
      address: job.address ?? null,
      lastFetchedAt: new Date(),
    }).returning();
    return result;
  }

  async clearCachedJobtreadJobs(): Promise<void> {
    await db.delete(jobtreadJobs);
  }

  async getJobById(jobtreadId: string): Promise<JobtreadJob | undefined> {
    const [job] = await db.select().from(jobtreadJobs).where(eq(jobtreadJobs.jobtreadId, jobtreadId)).limit(1);
    return job;
  }

  async updateJobtreadJobSettings(jobtreadId: string, settings: {
    travelApplies?: boolean;
    geofenceRadiusMeters?: number;
    geofenceLat?: number;
    geofenceLng?: number;
  }): Promise<JobtreadJob | undefined> {
    const updateData: Record<string, unknown> = {};
    if (settings.travelApplies !== undefined) updateData.travelApplies = settings.travelApplies;
    if (settings.geofenceRadiusMeters !== undefined) updateData.geofenceRadiusMeters = settings.geofenceRadiusMeters;
    if (settings.geofenceLat !== undefined) updateData.geofenceLat = settings.geofenceLat;
    if (settings.geofenceLng !== undefined) updateData.geofenceLng = settings.geofenceLng;

    if (Object.keys(updateData).length === 0) {
      return this.getJobById(jobtreadId);
    }

    const [result] = await db.update(jobtreadJobs)
      .set(updateData)
      .where(eq(jobtreadJobs.jobtreadId, jobtreadId))
      .returning();
    return result;
  }

  // Cached Vendors - using database for persistence
  async getCachedJobtreadVendors(): Promise<JobtreadVendorCached[]> {
    return db.select().from(jobtreadVendors).orderBy(jobtreadVendors.name);
  }

  async upsertJobtreadVendor(vendor: InsertJobtreadVendor): Promise<JobtreadVendorCached> {
    const existing = await db.select().from(jobtreadVendors).where(eq(jobtreadVendors.jobtreadId, vendor.jobtreadId)).limit(1);
    
    if (existing.length > 0) {
      const [result] = await db.update(jobtreadVendors)
        .set({
          name: vendor.name,
          email: vendor.email ?? existing[0].email,
          phone: vendor.phone ?? existing[0].phone,
          vendorType: vendor.vendorType ?? existing[0].vendorType,
          abn: vendor.abn ?? existing[0].abn,
          address: vendor.address ?? existing[0].address,
          notes: vendor.notes ?? existing[0].notes,
          tasksCompleted: vendor.tasksCompleted ?? existing[0].tasksCompleted,
          tasksTotal: vendor.tasksTotal ?? existing[0].tasksTotal,
          lastFetchedAt: new Date(),
        })
        .where(eq(jobtreadVendors.jobtreadId, vendor.jobtreadId))
        .returning();
      return result;
    }
    
    const [result] = await db.insert(jobtreadVendors).values({
      jobtreadId: vendor.jobtreadId,
      name: vendor.name,
      email: vendor.email ?? null,
      phone: vendor.phone ?? null,
      vendorType: vendor.vendorType ?? null,
      abn: vendor.abn ?? null,
      address: vendor.address ?? null,
      notes: vendor.notes ?? null,
      tasksCompleted: vendor.tasksCompleted ?? 0,
      tasksTotal: vendor.tasksTotal ?? 0,
      lastFetchedAt: new Date(),
    }).returning();
    return result;
  }

  async clearCachedJobtreadVendors(): Promise<void> {
    await db.delete(jobtreadVendors);
  }
  
  // Extraction Feedback - database backed (MemStorage stubs)
  async createExtractionFeedback(feedback: InsertExtractionFeedback): Promise<ExtractionFeedback> {
    throw new Error("Not implemented in MemStorage");
  }
  
  async getExtractionFeedback(emailId?: number): Promise<ExtractionFeedback[]> {
    return [];
  }
  
  async getExtractionFeedbackById(id: number): Promise<ExtractionFeedback | undefined> {
    return undefined;
  }
  
  // Duplicate Detection - MemStorage stubs
  async createDuplicateGroup(hash: string): Promise<DuplicateGroup> {
    throw new Error("Not implemented in MemStorage");
  }
  
  async findDuplicatesByHash(hash: string): Promise<ProcessedEmail[]> {
    return Array.from(this.processedEmails.values()).filter(e => e.duplicateHash === hash);
  }
  
  async updateEmailDuplicateInfo(id: number, hash: string, groupId?: number): Promise<void> {
    const email = this.processedEmails.get(id);
    if (email) {
      email.duplicateHash = hash;
      email.duplicateGroupId = groupId ?? null;
      this.processedEmails.set(id, email);
    }
  }

  async findDuplicatesByCheckHash(checkHash: string): Promise<ProcessedEmail[]> {
    return Array.from(this.processedEmails.values()).filter(e => e.duplicateCheckHash === checkHash);
  }

  async updateEmailDuplicateStatus(id: number, isDuplicate: boolean, duplicateOfId: number | null, checkHash: string): Promise<void> {
    const email = this.processedEmails.get(id);
    if (email) {
      email.isDuplicate = isDuplicate;
      email.duplicateOfId = duplicateOfId;
      email.duplicateCheckHash = checkHash;
      this.processedEmails.set(id, email);
    }
  }

  async dismissDuplicateWarning(id: number): Promise<void> {
    const email = this.processedEmails.get(id);
    if (email) {
      email.isDuplicate = false;
      email.duplicateOfId = null;
      email.duplicateGroupId = null;
      this.processedEmails.set(id, email);
    }
  }
  
  // Vendor Rules - MemStorage implementation
  async createVendorRule(rule: InsertVendorRule): Promise<VendorRule> {
    const id = this.vendorRuleIdCounter++;
    const now = new Date();
    const newRule: VendorRule = {
      id,
      vendorNamePattern: rule.vendorNamePattern,
      defaultJobId: rule.defaultJobId ?? null,
      defaultJobName: rule.defaultJobName ?? null,
      defaultAccountCode: rule.defaultAccountCode ?? null,
      defaultCategory: rule.defaultCategory ?? null,
      isActive: rule.isActive ?? true,
      createdAt: now,
      updatedAt: now,
    };
    this.vendorRulesMap.set(id, newRule);
    return newRule;
  }
  
  async getVendorRules(): Promise<VendorRule[]> {
    return Array.from(this.vendorRulesMap.values())
      .sort((a, b) => a.vendorNamePattern.localeCompare(b.vendorNamePattern));
  }
  
  async updateVendorRule(id: number, rule: Partial<InsertVendorRule>): Promise<VendorRule | undefined> {
    const existing = this.vendorRulesMap.get(id);
    if (!existing) return undefined;
    
    const updated: VendorRule = {
      ...existing,
      vendorNamePattern: rule.vendorNamePattern ?? existing.vendorNamePattern,
      defaultJobId: rule.defaultJobId !== undefined ? rule.defaultJobId : existing.defaultJobId,
      defaultJobName: rule.defaultJobName !== undefined ? rule.defaultJobName : existing.defaultJobName,
      defaultAccountCode: rule.defaultAccountCode !== undefined ? rule.defaultAccountCode : existing.defaultAccountCode,
      defaultCategory: rule.defaultCategory !== undefined ? rule.defaultCategory : existing.defaultCategory,
      isActive: rule.isActive !== undefined ? rule.isActive : existing.isActive,
      updatedAt: new Date(),
    };
    this.vendorRulesMap.set(id, updated);
    return updated;
  }
  
  async deleteVendorRule(id: number): Promise<void> {
    this.vendorRulesMap.delete(id);
  }
  
  async findMatchingVendorRule(vendorName: string): Promise<VendorRule | null> {
    if (!vendorName) return null;
    const lowerVendorName = vendorName.toLowerCase();
    
    for (const rule of this.vendorRulesMap.values()) {
      if (!rule.isActive) continue;
      const pattern = rule.vendorNamePattern.toLowerCase();
      if (lowerVendorName.includes(pattern) || pattern.includes(lowerVendorName)) {
        return rule;
      }
    }
    return null;
  }
  
  // Vendor Aliases - MemStorage implementation
  async createVendorAlias(alias: InsertVendorAlias): Promise<VendorAlias> {
    const id = this.vendorAliasIdCounter++;
    const vendorAlias: VendorAlias = {
      id,
      canonicalName: alias.canonicalName,
      aliasName: alias.aliasName,
      jobtreadVendorId: alias.jobtreadVendorId ?? null,
      createdAt: new Date(),
    };
    this.vendorAliasesMap.set(id, vendorAlias);
    return vendorAlias;
  }
  
  async getVendorAliases(): Promise<VendorAlias[]> {
    return Array.from(this.vendorAliasesMap.values())
      .sort((a, b) => a.aliasName.localeCompare(b.aliasName));
  }
  
  async deleteVendorAlias(id: number): Promise<void> {
    this.vendorAliasesMap.delete(id);
  }
  
  async findVendorByAlias(vendorName: string): Promise<VendorAlias | null> {
    if (!vendorName) return null;
    const lowerVendorName = vendorName.toLowerCase().trim();
    
    for (const alias of this.vendorAliasesMap.values()) {
      const lowerAliasName = alias.aliasName.toLowerCase().trim();
      // Fuzzy match: check if vendor name contains alias or alias contains vendor name
      if (lowerVendorName.includes(lowerAliasName) || lowerAliasName.includes(lowerVendorName)) {
        return alias;
      }
      // Also check for exact match
      if (lowerVendorName === lowerAliasName) {
        return alias;
      }
    }
    return null;
  }
  
  // Spending Reports - MemStorage implementation
  async getSpendingByVendor(startDate: string, endDate: string, status?: string): Promise<SpendingByVendor[]> {
    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    
    const emails = Array.from(this.processedEmails.values()).filter(e => {
      const invoiceDate = e.invoiceDate ? new Date(e.invoiceDate) : null;
      if (!invoiceDate) return false;
      if (invoiceDate < start || invoiceDate > end) return false;
      if (status && status !== 'all' && e.status !== status) return false;
      if (!status && e.status !== 'approved') return false;
      return true;
    });
    
    const byVendor = new Map<string, { total: number; count: number }>();
    for (const email of emails) {
      const vendorName = email.vendorName || 'Unknown Vendor';
      const existing = byVendor.get(vendorName) || { total: 0, count: 0 };
      existing.total += email.total || 0;
      existing.count += 1;
      byVendor.set(vendorName, existing);
    }
    
    return Array.from(byVendor.entries())
      .map(([vendorName, data]) => ({ vendorName, ...data }))
      .sort((a, b) => b.total - a.total);
  }
  
  async getSpendingByJob(startDate: string, endDate: string, status?: string): Promise<SpendingByJob[]> {
    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    
    const emails = Array.from(this.processedEmails.values()).filter(e => {
      const invoiceDate = e.invoiceDate ? new Date(e.invoiceDate) : null;
      if (!invoiceDate) return false;
      if (invoiceDate < start || invoiceDate > end) return false;
      if (status && status !== 'all' && e.status !== status) return false;
      if (!status && e.status !== 'approved') return false;
      return true;
    });
    
    const byJob = new Map<string, { total: number; count: number }>();
    for (const email of emails) {
      const jobName = email.jobName || 'Unassigned';
      const existing = byJob.get(jobName) || { total: 0, count: 0 };
      existing.total += email.total || 0;
      existing.count += 1;
      byJob.set(jobName, existing);
    }
    
    return Array.from(byJob.entries())
      .map(([jobName, data]) => ({ jobName, ...data }))
      .sort((a, b) => b.total - a.total);
  }
  
  async getSpendingByMonth(startDate: string, endDate: string, status?: string): Promise<SpendingByMonth[]> {
    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    
    const emails = Array.from(this.processedEmails.values()).filter(e => {
      const invoiceDate = e.invoiceDate ? new Date(e.invoiceDate) : null;
      if (!invoiceDate) return false;
      if (invoiceDate < start || invoiceDate > end) return false;
      if (status && status !== 'all' && e.status !== status) return false;
      if (!status && e.status !== 'approved') return false;
      return true;
    });
    
    const byMonth = new Map<string, { total: number; count: number }>();
    for (const email of emails) {
      const invoiceDate = new Date(email.invoiceDate!);
      const monthKey = `${invoiceDate.getFullYear()}-${String(invoiceDate.getMonth() + 1).padStart(2, '0')}`;
      const existing = byMonth.get(monthKey) || { total: 0, count: 0 };
      existing.total += email.total || 0;
      existing.count += 1;
      byMonth.set(monthKey, existing);
    }
    
    return Array.from(byMonth.entries())
      .map(([month, data]) => ({ month, ...data }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }
  
  async getInvoicesByAging(status?: string): Promise<InvoiceAgingResult> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    let emails = Array.from(this.processedEmails.values());
    
    if (status && status !== 'all') {
      emails = emails.filter(e => e.status === status);
    }
    
    const result: InvoiceAgingResult = {
      overdue: [],
      due_this_week: [],
      due_this_month: [],
      current: [],
      summary: {
        overdueTotal: 0,
        overdueCount: 0,
        dueThisWeekTotal: 0,
        dueThisWeekCount: 0,
        dueThisMonthTotal: 0,
        dueThisMonthCount: 0,
        currentTotal: 0,
        currentCount: 0,
      },
    };
    
    for (const email of emails) {
      let daysUntilDue: number | null = null;
      let bucket: 'overdue' | 'due_this_week' | 'due_this_month' | 'current' = 'current';
      
      if (email.dueDate) {
        const dueDate = new Date(email.dueDate);
        dueDate.setHours(0, 0, 0, 0);
        daysUntilDue = Math.floor((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        
        if (daysUntilDue < 0) {
          bucket = 'overdue';
        } else if (daysUntilDue <= 7) {
          bucket = 'due_this_week';
        } else if (daysUntilDue <= 30) {
          bucket = 'due_this_month';
        }
      }
      
      const invoiceWithAging: InvoiceWithAging = {
        ...email,
        daysUntilDue,
        agingBucket: bucket,
      };
      
      result[bucket].push(invoiceWithAging);
      const total = email.total || 0;
      
      switch (bucket) {
        case 'overdue':
          result.summary.overdueTotal += total;
          result.summary.overdueCount++;
          break;
        case 'due_this_week':
          result.summary.dueThisWeekTotal += total;
          result.summary.dueThisWeekCount++;
          break;
        case 'due_this_month':
          result.summary.dueThisMonthTotal += total;
          result.summary.dueThisMonthCount++;
          break;
        case 'current':
          result.summary.currentTotal += total;
          result.summary.currentCount++;
          break;
      }
    }
    
    result.overdue.sort((a, b) => (a.daysUntilDue ?? 0) - (b.daysUntilDue ?? 0));
    result.due_this_week.sort((a, b) => (a.daysUntilDue ?? 0) - (b.daysUntilDue ?? 0));
    result.due_this_month.sort((a, b) => (a.daysUntilDue ?? 0) - (b.daysUntilDue ?? 0));
    
    return result;
  }
  
  // Roles - MemStorage (stub implementations)
  private rolesMap: Map<number, Role> = new Map();
  private roleIdCounter: number = 1;
  private userProfilesMap: Map<string, UserProfile> = new Map();
  private userProfileIdCounter: number = 1;
  
  async createRole(role: InsertRole): Promise<Role> {
    const id = this.roleIdCounter++;
    const newRole: Role = {
      id,
      name: role.name,
      description: role.description ?? null,
      permissions: role.permissions ?? null,
      createdAt: new Date(),
    };
    this.rolesMap.set(id, newRole);
    return newRole;
  }
  
  async getRoles(): Promise<Role[]> {
    return Array.from(this.rolesMap.values());
  }
  
  async getRoleByName(name: string): Promise<Role | undefined> {
    return Array.from(this.rolesMap.values()).find(r => r.name === name);
  }
  
  async getUserProfile(userId: string): Promise<UserProfile | undefined> {
    return this.userProfilesMap.get(userId);
  }
  
  async createOrUpdateUserProfile(profile: InsertUserProfile): Promise<UserProfile> {
    const existing = this.userProfilesMap.get(profile.userId);
    if (existing) {
      const updated: UserProfile = {
        ...existing,
        ...profile,
        updatedAt: new Date(),
      };
      this.userProfilesMap.set(profile.userId, updated);
      return updated;
    }
    const id = this.userProfileIdCounter++;
    const newProfile: UserProfile = {
      id,
      userId: profile.userId,
      displayName: profile.displayName ?? null,
      email: profile.email ?? null,
      roleId: profile.roleId ?? null,
      approvalLimit: profile.approvalLimit ?? null,
      isActive: profile.isActive ?? true,
      lastLoginAt: profile.lastLoginAt ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.userProfilesMap.set(profile.userId, newProfile);
    return newProfile;
  }
  
  async getAllUserProfiles(): Promise<Array<UserProfile & { user?: User; role?: Role }>> {
    return Array.from(this.userProfilesMap.values()).map(profile => ({
      ...profile,
      role: profile.roleId ? this.rolesMap.get(profile.roleId) : undefined,
    }));
  }
  
  async updateUserProfile(userId: string, updates: Partial<InsertUserProfile>): Promise<UserProfile | undefined> {
    const existing = this.userProfilesMap.get(userId);
    if (!existing) return undefined;
    const updated: UserProfile = {
      ...existing,
      ...(updates.displayName !== undefined && { displayName: updates.displayName }),
      ...(updates.email !== undefined && { email: updates.email }),
      ...(updates.roleId !== undefined && { roleId: updates.roleId }),
      ...(updates.approvalLimit !== undefined && { approvalLimit: updates.approvalLimit }),
      ...(updates.isActive !== undefined && { isActive: updates.isActive }),
      ...(updates.lastLoginAt !== undefined && { lastLoginAt: updates.lastLoginAt }),
      updatedAt: new Date(),
    };
    this.userProfilesMap.set(userId, updated);
    return updated;
  }
  
  // Approval Rules - MemStorage implementation
  private approvalRulesMap: Map<number, ApprovalRule> = new Map();
  private approvalRuleIdCounter: number = 1;
  private approvalActionsMap: Map<number, ApprovalAction> = new Map();
  private approvalActionIdCounter: number = 1;
  
  async createApprovalRule(rule: InsertApprovalRule): Promise<ApprovalRule> {
    const id = this.approvalRuleIdCounter++;
    const newRule: ApprovalRule = {
      id,
      name: rule.name,
      minAmount: rule.minAmount,
      maxAmount: rule.maxAmount ?? null,
      requiredRoleId: rule.requiredRoleId ?? null,
      isActive: rule.isActive ?? true,
      createdAt: new Date(),
    };
    this.approvalRulesMap.set(id, newRule);
    return newRule;
  }
  
  async getApprovalRules(): Promise<ApprovalRule[]> {
    return Array.from(this.approvalRulesMap.values())
      .sort((a, b) => a.minAmount - b.minAmount);
  }
  
  async getApprovalRuleById(id: number): Promise<ApprovalRule | undefined> {
    return this.approvalRulesMap.get(id);
  }
  
  async updateApprovalRule(id: number, rule: Partial<InsertApprovalRule>): Promise<ApprovalRule | undefined> {
    const existing = this.approvalRulesMap.get(id);
    if (!existing) return undefined;
    const updated: ApprovalRule = {
      ...existing,
      ...(rule.name !== undefined && { name: rule.name }),
      ...(rule.minAmount !== undefined && { minAmount: rule.minAmount }),
      ...(rule.maxAmount !== undefined && { maxAmount: rule.maxAmount }),
      ...(rule.requiredRoleId !== undefined && { requiredRoleId: rule.requiredRoleId }),
      ...(rule.isActive !== undefined && { isActive: rule.isActive }),
    };
    this.approvalRulesMap.set(id, updated);
    return updated;
  }
  
  async deleteApprovalRule(id: number): Promise<void> {
    this.approvalRulesMap.delete(id);
  }
  
  async createApprovalAction(action: InsertApprovalAction): Promise<ApprovalAction> {
    const id = this.approvalActionIdCounter++;
    const newAction: ApprovalAction = {
      id,
      emailId: action.emailId,
      userId: action.userId ?? null,
      action: action.action,
      notes: action.notes ?? null,
      amount: action.amount ?? null,
      createdAt: new Date(),
    };
    this.approvalActionsMap.set(id, newAction);
    return newAction;
  }
  
  async getApprovalActions(emailId: number): Promise<ApprovalAction[]> {
    return Array.from(this.approvalActionsMap.values())
      .filter(a => a.emailId === emailId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  
  // Notifications - MemStorage implementation
  private notificationsMap: Map<number, Notification> = new Map();
  private notificationIdCounter: number = 1;
  private notificationSettingsMap: Map<string, NotificationSettings> = new Map();
  private notificationSettingsIdCounter: number = 1;
  
  async createNotification(notification: InsertNotification): Promise<Notification> {
    const id = this.notificationIdCounter++;
    const newNotification: Notification = {
      id,
      type: notification.type,
      channel: notification.channel,
      recipientEmail: notification.recipientEmail ?? null,
      recipientUserId: notification.recipientUserId ?? null,
      subject: notification.subject ?? null,
      message: notification.message,
      payload: notification.payload ?? null,
      status: notification.status ?? "pending",
      sentAt: notification.sentAt ?? null,
      errorMessage: notification.errorMessage ?? null,
      relatedEmailId: notification.relatedEmailId ?? null,
      createdAt: new Date(),
    };
    this.notificationsMap.set(id, newNotification);
    return newNotification;
  }
  
  async getNotifications(filters?: { userId?: string; status?: string; type?: string }): Promise<Notification[]> {
    let result = Array.from(this.notificationsMap.values());
    if (filters?.userId) {
      result = result.filter(n => n.recipientUserId === filters.userId);
    }
    if (filters?.status) {
      result = result.filter(n => n.status === filters.status);
    }
    if (filters?.type) {
      result = result.filter(n => n.type === filters.type);
    }
    return result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  
  async updateNotificationStatus(id: number, status: string, errorMessage?: string): Promise<void> {
    const notification = this.notificationsMap.get(id);
    if (notification) {
      notification.status = status;
      if (status === "sent") {
        notification.sentAt = new Date();
      }
      if (errorMessage) {
        notification.errorMessage = errorMessage;
      }
      this.notificationsMap.set(id, notification);
    }
  }
  
  async getNotificationSettings(userId?: string): Promise<NotificationSettings | null> {
    if (userId) {
      return this.notificationSettingsMap.get(userId) ?? null;
    }
    const settings = Array.from(this.notificationSettingsMap.values());
    return settings[0] ?? null;
  }
  
  async createOrUpdateNotificationSettings(settings: InsertNotificationSettings): Promise<NotificationSettings> {
    const key = settings.userId || "_default";
    const existing = this.notificationSettingsMap.get(key);
    if (existing) {
      const updated: NotificationSettings = {
        ...existing,
        ...settings,
        updatedAt: new Date(),
      };
      this.notificationSettingsMap.set(key, updated);
      return updated;
    }
    const id = this.notificationSettingsIdCounter++;
    const newSettings: NotificationSettings = {
      id,
      userId: settings.userId ?? null,
      email: settings.email ?? null,
      invoicePendingEnabled: settings.invoicePendingEnabled ?? true,
      syncFailedEnabled: settings.syncFailedEnabled ?? true,
      duplicateDetectedEnabled: settings.duplicateDetectedEnabled ?? true,
      approvalRequiredEnabled: settings.approvalRequiredEnabled ?? true,
      dailyDigestEnabled: settings.dailyDigestEnabled ?? false,
      slackWebhookUrl: settings.slackWebhookUrl ?? null,
      teamsWebhookUrl: settings.teamsWebhookUrl ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.notificationSettingsMap.set(key, newSettings);
    return newSettings;
  }
  
  // Payment Sync - MemStorage implementation
  async getEmailsByXeroInvoiceId(invoiceId: string): Promise<ProcessedEmail | null> {
    for (const email of this.processedEmails.values()) {
      const xeroResponse = email.xeroResponse as { invoiceId?: string; InvoiceID?: string; Invoices?: Array<{ InvoiceID?: string }> } | null;
      if (xeroResponse) {
        const id = xeroResponse.invoiceId || xeroResponse.InvoiceID || xeroResponse.Invoices?.[0]?.InvoiceID;
        if (id === invoiceId) {
          return email;
        }
      }
    }
    return null;
  }
  
  async getEmailsByJobtreadBillId(billId: string): Promise<ProcessedEmail | null> {
    for (const email of this.processedEmails.values()) {
      const jobtreadResponse = email.jobtreadResponse as { billId?: string } | null;
      if (jobtreadResponse?.billId === billId) {
        return email;
      }
    }
    return null;
  }
  
  async updatePaymentStatus(id: number, status: PaymentStatusUpdate): Promise<void> {
    const email = this.processedEmails.get(id);
    if (!email) return;
    
    if (status.paymentSyncedToJobtread !== undefined || status.jobtreadPaymentId || status.jobtreadPaymentSyncedAt) {
      const existingXeroResponse = (email.xeroResponse || {}) as Record<string, unknown>;
      email.xeroResponse = {
        ...existingXeroResponse,
        ...(status.paymentSyncedToJobtread !== undefined && { paymentSyncedToJobtread: status.paymentSyncedToJobtread }),
        ...(status.jobtreadPaymentId && { jobtreadPaymentId: status.jobtreadPaymentId }),
        ...(status.jobtreadPaymentSyncedAt && { paymentSyncedAt: status.jobtreadPaymentSyncedAt }),
      };
    }
    
    if (status.paymentSyncedToXero !== undefined || status.xeroPaymentId || status.xeroPaymentSyncedAt) {
      const existingJobtreadResponse = (email.jobtreadResponse || {}) as Record<string, unknown>;
      email.jobtreadResponse = {
        ...existingJobtreadResponse,
        ...(status.paymentSyncedToXero !== undefined && { paymentSyncedToXero: status.paymentSyncedToXero }),
        ...(status.xeroPaymentId && { xeroPaymentId: status.xeroPaymentId }),
        ...(status.xeroPaymentSyncedAt && { paymentSyncedAt: status.xeroPaymentSyncedAt }),
      };
    }
    
    if (status.paymentStatus !== undefined) {
      email.paymentStatus = status.paymentStatus;
    }
    if (status.paidDate !== undefined) {
      email.paidDate = status.paidDate;
    }
    if (status.paidAmount !== undefined) {
      email.paidAmount = status.paidAmount;
    }
    if (status.xeroInvoiceId !== undefined) {
      email.xeroInvoiceId = status.xeroInvoiceId;
    }
    
    email.updatedAt = new Date();
    this.processedEmails.set(id, email);
  }
  
  async getXeroSyncedEmails(): Promise<ProcessedEmail[]> {
    const results: ProcessedEmail[] = [];
    for (const email of this.processedEmails.values()) {
      if (email.xeroSynced) {
        results.push(email);
      }
    }
    return results;
  }
  
  // Dashboard Settings - MemStorage implementation (stub)
  private dashboardSettingsMap: Map<string, DashboardSettings> = new Map();
  private dashboardSettingsIdCounter = 1;
  
  async getDashboardSettings(userId: string): Promise<DashboardSettings | null> {
    return this.dashboardSettingsMap.get(userId) ?? null;
  }
  
  async updateDashboardSettings(userId: string, settings: UpdateDashboardSettings): Promise<DashboardSettings> {
    const existing = this.dashboardSettingsMap.get(userId);
    if (existing) {
      const updated: DashboardSettings = {
        ...existing,
        ...(settings.widgetOrder !== undefined && { widgetOrder: settings.widgetOrder }),
        ...(settings.hiddenWidgets !== undefined && { hiddenWidgets: settings.hiddenWidgets }),
        updatedAt: new Date(),
      };
      this.dashboardSettingsMap.set(userId, updated);
      return updated;
    }
    const id = this.dashboardSettingsIdCounter++;
    const newSettings: DashboardSettings = {
      id,
      userId,
      widgetOrder: settings.widgetOrder ?? null,
      hiddenWidgets: settings.hiddenWidgets ?? null,
      layoutMode: settings.layoutMode ?? null,
      widgetSizes: settings.widgetSizes ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.dashboardSettingsMap.set(userId, newSettings);
    return newSettings;
  }

  // Company Branding - MemStorage implementation
  private companyBrandingData: CompanyBranding | null = null;
  private companyBrandingIdCounter = 1;

  async getCompanyBranding(): Promise<CompanyBranding | null> {
    return this.companyBrandingData;
  }

  async updateCompanyBranding(branding: UpdateCompanyBranding): Promise<CompanyBranding> {
    if (this.companyBrandingData) {
      this.companyBrandingData = {
        ...this.companyBrandingData,
        ...branding,
        updatedAt: new Date(),
      };
      return this.companyBrandingData;
    }

    const id = this.companyBrandingIdCounter++;
    this.companyBrandingData = {
      id,
      companyName: branding.companyName ?? "Company Name",
      tradingName: branding.tradingName ?? null,
      logoUrl: branding.logoUrl ?? null,
      primaryColor: branding.primaryColor ?? "#0ea5e9",
      secondaryColor: branding.secondaryColor ?? "#1e293b",
      accentColor: branding.accentColor ?? "#10b981",
      address: branding.address ?? null,
      city: branding.city ?? null,
      state: branding.state ?? null,
      postcode: branding.postcode ?? null,
      country: branding.country ?? "Australia",
      phone: branding.phone ?? null,
      email: branding.email ?? null,
      website: branding.website ?? null,
      abn: branding.abn ?? null,
      acn: branding.acn ?? null,
      bankName: branding.bankName ?? null,
      bankBsb: branding.bankBsb ?? null,
      bankAccount: branding.bankAccount ?? null,
      paymentTerms: branding.paymentTerms ?? "Payment due within 14 days",
      invoiceNotes: branding.invoiceNotes ?? null,
      quoteNotes: branding.quoteNotes ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    return this.companyBrandingData;
  }

  // Notification Preferences - in-memory stub
  async getNotificationPreferences(userId: string): Promise<NotificationPreferences | null> {
    return null;
  }

  async createOrUpdateNotificationPreferences(prefs: InsertNotificationPreferences): Promise<NotificationPreferences> {
    return {
      id: 1,
      userId: prefs.userId,
      email: prefs.email ?? null,
      emailOnNewInvoice: prefs.emailOnNewInvoice ?? true,
      emailOnHighValue: prefs.emailOnHighValue ?? true,
      highValueThreshold: prefs.highValueThreshold ?? 5000,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  // Invoice Attachments - in-memory stub
  async createAttachment(data: InsertInvoiceAttachment): Promise<InvoiceAttachment> {
    return {
      id: 1,
      emailId: data.emailId,
      fileName: data.fileName,
      filePath: data.filePath,
      fileType: data.fileType,
      fileSize: data.fileSize,
      uploadedAt: new Date(),
      uploadedBy: data.uploadedBy ?? null,
    };
  }

  async getAttachmentsByEmailId(_emailId: number): Promise<InvoiceAttachment[]> {
    return [];
  }

  async getAttachmentById(_id: number): Promise<InvoiceAttachment | undefined> {
    return undefined;
  }

  async deleteAttachment(_id: number): Promise<void> {
    return;
  }

  // Invoice Splits - MemStorage stubs
  async createInvoiceSplit(_data: InsertInvoiceSplit): Promise<InvoiceSplit> {
    throw new Error("Not implemented in MemStorage");
  }
  async getInvoiceSplits(_emailId: number): Promise<InvoiceSplit[]> {
    return [];
  }
  async updateInvoiceSplit(_id: number, _data: Partial<InsertInvoiceSplit>): Promise<InvoiceSplit | undefined> {
    return undefined;
  }
  async deleteInvoiceSplit(_id: number): Promise<void> {
    return;
  }
  async clearInvoiceSplits(_emailId: number): Promise<void> {
    return;
  }
  async setInvoiceSplitStatus(_emailId: number, _isSplit: boolean): Promise<void> {
    return;
  }

  // Financial Comparison - MemStorage stubs
  async upsertXeroBill(_bill: InsertXeroBill): Promise<XeroBill> {
    throw new Error("Not implemented in MemStorage");
  }
  async getXeroBills(): Promise<XeroBill[]> {
    return [];
  }
  async getXeroBillsByYear(_year: number): Promise<XeroBill[]> {
    return [];
  }
  async clearXeroBills(): Promise<void> {
    return;
  }
  async upsertXeroSalesInvoice(_invoice: InsertXeroSalesInvoice): Promise<XeroSalesInvoice> {
    throw new Error("Not implemented in MemStorage");
  }
  async getXeroSalesInvoices(): Promise<XeroSalesInvoice[]> {
    return [];
  }
  async getXeroSalesInvoicesByYear(_year: number): Promise<XeroSalesInvoice[]> {
    return [];
  }
  async clearXeroSalesInvoices(): Promise<void> {
    return;
  }
  async upsertJobtreadVendorBill(_bill: InsertJobtreadVendorBill): Promise<JobtreadVendorBill> {
    throw new Error("Not implemented in MemStorage");
  }
  async getJobtreadVendorBills(): Promise<JobtreadVendorBill[]> {
    return [];
  }
  async getJobtreadVendorBillsByYear(_year: number): Promise<JobtreadVendorBill[]> {
    return [];
  }
  async clearJobtreadVendorBills(): Promise<void> {
    return;
  }
  async upsertJobtreadCustomerInvoice(_invoice: InsertJobtreadCustomerInvoice): Promise<JobtreadCustomerInvoice> {
    throw new Error("Not implemented in MemStorage");
  }
  async getJobtreadCustomerInvoices(): Promise<JobtreadCustomerInvoice[]> {
    return [];
  }
  async getJobtreadCustomerInvoicesByYear(_year: number): Promise<JobtreadCustomerInvoice[]> {
    return [];
  }
  async clearJobtreadCustomerInvoices(): Promise<void> {
    return;
  }
  async getFinancialSyncStatus(_system?: string): Promise<FinancialSyncStatus[]> {
    return [];
  }
  async updateFinancialSyncStatus(_system: string, _status: Partial<Omit<FinancialSyncStatus, 'id' | 'createdAt'>>): Promise<FinancialSyncStatus> {
    throw new Error("Not implemented in MemStorage");
  }
}

// Database-backed storage implementation for production use
export class DatabaseStorage implements IStorage {
  
  // Audit Logs - database backed
  async createAuditLog(log: InsertAuditLog): Promise<AuditLog> {
    const [result] = await db.insert(auditLogs).values({
      eventType: log.eventType,
      payload: log.payload,
    }).returning();
    return result;
  }

  async getAuditLogs(limit = 100): Promise<AuditLog[]> {
    return db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(limit);
  }

  // Processed Emails - database backed
  async createProcessedEmail(email: InsertProcessedEmail): Promise<ProcessedEmail> {
    const [result] = await db.insert(processedEmails).values(email).returning();
    return result;
  }

  async getProcessedEmails(status?: string): Promise<ProcessedEmail[]> {
    if (status) {
      return db.select().from(processedEmails)
        .where(eq(processedEmails.status, status))
        .orderBy(desc(processedEmails.receivedAt));
    }
    return db.select().from(processedEmails).orderBy(desc(processedEmails.receivedAt));
  }

  async getProcessedEmailById(id: number): Promise<ProcessedEmail | undefined> {
    const results = await db.select().from(processedEmails).where(eq(processedEmails.id, id)).limit(1);
    return results[0];
  }

  async updateProcessedEmailStatus(id: number, status: string, isDraft: boolean): Promise<ProcessedEmail | undefined> {
    const updateData: Record<string, unknown> = { status, isDraft, updatedAt: new Date() };
    
    // Set rejectedAt timestamp when rejecting, clear it when restoring
    if (status === "rejected") {
      updateData.rejectedAt = new Date();
    } else if (status === "draft" || status === "pending") {
      updateData.rejectedAt = null;
    }
    
    const [result] = await db.update(processedEmails)
      .set(updateData)
      .where(eq(processedEmails.id, id))
      .returning();
    return result;
  }

  async updateProcessedEmailSyncStatus(id: number, syncStatus: SyncStatusUpdate): Promise<ProcessedEmail | undefined> {
    const [result] = await db.update(processedEmails)
      .set({
        ...(syncStatus.jobtreadResponse !== undefined && { jobtreadResponse: syncStatus.jobtreadResponse }),
        ...(syncStatus.jobtreadSynced !== undefined && { jobtreadSynced: syncStatus.jobtreadSynced }),
        ...(syncStatus.xeroResponse !== undefined && { xeroResponse: syncStatus.xeroResponse }),
        ...(syncStatus.xeroSynced !== undefined && { xeroSynced: syncStatus.xeroSynced }),
        updatedAt: new Date(),
      })
      .where(eq(processedEmails.id, id))
      .returning();
    return result;
  }

  async updateProcessedEmailData(id: number, data: InvoiceEditData): Promise<ProcessedEmail | undefined> {
    const [result] = await db.update(processedEmails)
      .set({
        ...(data.vendorName !== undefined && { vendorName: data.vendorName }),
        ...(data.jobId !== undefined && { jobId: data.jobId }),
        ...(data.jobName !== undefined && { jobName: data.jobName }),
        ...(data.invoiceNumber !== undefined && { invoiceNumber: data.invoiceNumber }),
        ...(data.invoiceDate !== undefined && { invoiceDate: data.invoiceDate }),
        ...(data.dueDate !== undefined && { dueDate: data.dueDate }),
        ...(data.subtotal !== undefined && { subtotal: data.subtotal }),
        ...(data.gst !== undefined && { gst: data.gst }),
        ...(data.total !== undefined && { total: data.total }),
        ...(data.lineItems !== undefined && { lineItems: data.lineItems }),
        ...(data.jobtreadJobId !== undefined && { jobtreadJobId: data.jobtreadJobId }),
        ...(data.jobtreadVendorId !== undefined && { jobtreadVendorId: data.jobtreadVendorId }),
        updatedAt: new Date(),
      })
      .where(eq(processedEmails.id, id))
      .returning();
    return result;
  }

  async bulkUpdateStatus(ids: number[], status: string): Promise<number> {
    if (ids.length === 0) return 0;
    
    const updateData: Record<string, unknown> = { 
      status, 
      isDraft: false, 
      updatedAt: new Date() 
    };
    
    // Set rejectedAt timestamp when bulk rejecting
    if (status === "rejected") {
      updateData.rejectedAt = new Date();
    }
    
    const result = await db.update(processedEmails)
      .set(updateData)
      .where(
        and(
          inArray(processedEmails.id, ids),
          or(
            eq(processedEmails.status, "pending"),
            eq(processedEmails.status, "draft")
          )
        )
      )
      .returning();
    
    return result.length;
  }

  async deleteProcessedEmail(id: number): Promise<boolean> {
    const result = await db.delete(processedEmails).where(eq(processedEmails.id, id)).returning();
    return result.length > 0;
  }

  // Delete rejected emails older than specified days (default 30 days)
  async deleteOldRejectedEmails(daysOld: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);
    
    const result = await db.delete(processedEmails)
      .where(
        and(
          eq(processedEmails.status, "rejected"),
          lt(processedEmails.rejectedAt, cutoffDate)
        )
      )
      .returning();
    
    return result.length;
  }

  // Query helpers for chatbot
  async queryInvoices(filters: { vendor?: string; jobName?: string; status?: string }): Promise<InvoiceQueryResult> {
    let query = db.select().from(processedEmails);
    
    const conditions = [];
    if (filters.vendor) {
      conditions.push(like(processedEmails.vendorName, `%${filters.vendor}%`));
    }
    if (filters.jobName) {
      conditions.push(like(processedEmails.jobName, `%${filters.jobName}%`));
    }
    if (filters.status) {
      conditions.push(eq(processedEmails.status, filters.status));
    }
    
    let invoices: ProcessedEmail[];
    if (conditions.length > 0) {
      invoices = await db.select().from(processedEmails)
        .where(conditions.length === 1 ? conditions[0] : or(...conditions))
        .orderBy(desc(processedEmails.receivedAt));
    } else {
      invoices = await db.select().from(processedEmails).orderBy(desc(processedEmails.receivedAt));
    }
    
    const totalAmount = invoices.reduce((sum, inv) => sum + (inv.total || 0), 0);
    return { invoices, totalAmount, count: invoices.length };
  }

  async getAllInvoicesForContext(): Promise<ProcessedEmail[]> {
    return db.select().from(processedEmails).orderBy(desc(processedEmails.receivedAt)).limit(100);
  }

  // Stats
  async getStats(): Promise<{
    totalProcessed: number;
    pendingReview: number;
    autoApproved: number;
    flagged: number;
  }> {
    const allEmails = await db.select().from(processedEmails);
    return {
      totalProcessed: allEmails.length,
      pendingReview: allEmails.filter(e => e.status === "pending" || e.status === "draft").length,
      autoApproved: allEmails.filter(e => e.status === "approved" && !e.isDraft).length,
      flagged: allEmails.filter(e => e.riskFlags && e.riskFlags.length > 0).length,
    };
  }

  // Expense Categories - database backed
  async getExpenseCategories(): Promise<ExpenseCategory[]> {
    const categories = await db.select().from(expenseCategories).orderBy(expenseCategories.name);
    
    // Seed default categories if none exist
    if (categories.length === 0) {
      await this.seedDefaultExpenseCategories();
      return db.select().from(expenseCategories).orderBy(expenseCategories.name);
    }
    
    return categories;
  }

  private async seedDefaultExpenseCategories(): Promise<void> {
    const defaultCategories = [
      { name: "Materials", xeroAccountCode: "300", description: "Building materials and supplies", isDefault: true },
      { name: "Subcontractors", xeroAccountCode: "310", description: "Subcontractor labor costs", isDefault: false },
      { name: "Labor", xeroAccountCode: "320", description: "Direct labor costs", isDefault: false },
      { name: "Equipment Hire", xeroAccountCode: "330", description: "Equipment and machinery rental", isDefault: false },
      { name: "Transport", xeroAccountCode: "340", description: "Delivery and freight costs", isDefault: false },
    ];
    
    for (const cat of defaultCategories) {
      await db.insert(expenseCategories).values(cat);
    }
  }

  async getExpenseCategoryById(id: number): Promise<ExpenseCategory | undefined> {
    const results = await db.select().from(expenseCategories).where(eq(expenseCategories.id, id)).limit(1);
    return results[0];
  }

  async createExpenseCategory(category: InsertExpenseCategory): Promise<ExpenseCategory> {
    const [result] = await db.insert(expenseCategories).values(category).returning();
    return result;
  }

  async updateExpenseCategory(id: number, category: Partial<InsertExpenseCategory>): Promise<ExpenseCategory | undefined> {
    const [result] = await db.update(expenseCategories)
      .set({
        ...(category.name !== undefined && { name: category.name }),
        ...(category.xeroAccountCode !== undefined && { xeroAccountCode: category.xeroAccountCode }),
        ...(category.description !== undefined && { description: category.description }),
        ...(category.isDefault !== undefined && { isDefault: category.isDefault }),
        updatedAt: new Date(),
      })
      .where(eq(expenseCategories.id, id))
      .returning();
    return result;
  }

  async deleteExpenseCategory(id: number): Promise<boolean> {
    const result = await db.delete(expenseCategories).where(eq(expenseCategories.id, id));
    return true;
  }

  // Builders - database backed
  async getBuilders(): Promise<Builder[]> {
    return db.select().from(builders)
      .where(eq(builders.isActive, true))
      .orderBy(builders.name);
  }

  async getBuilderById(id: number): Promise<Builder | undefined> {
    const results = await db.select().from(builders).where(eq(builders.id, id)).limit(1);
    return results[0];
  }

  async createBuilder(builder: InsertBuilder): Promise<Builder> {
    const [result] = await db.insert(builders).values(builder).returning();
    return result;
  }

  async updateBuilder(id: number, builder: Partial<InsertBuilder>): Promise<Builder | undefined> {
    const [result] = await db.update(builders)
      .set({ ...builder, updatedAt: new Date() })
      .where(eq(builders.id, id))
      .returning();
    return result;
  }

  async deleteBuilder(id: number): Promise<boolean> {
    await db.update(builders)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(builders.id, id));
    return true;
  }

  // Settings - database backed
  async getJobtreadSettings(): Promise<JobtreadSettings | undefined> {
    const results = await db.select().from(jobtreadSettings).orderBy(desc(jobtreadSettings.updatedAt)).limit(1);
    return results[0];
  }

  async saveJobtreadSettings(settings: InsertJobtreadSettings): Promise<JobtreadSettings> {
    const existing = await this.getJobtreadSettings();
    if (existing) {
      const [result] = await db.update(jobtreadSettings)
        .set({
          organizationId: settings.organizationId ?? null,
          organizationName: settings.organizationName ?? null,
          isConnected: settings.isConnected ?? false,
          lastSyncAt: settings.lastSyncAt ?? null,
          updatedAt: new Date(),
        })
        .where(eq(jobtreadSettings.id, existing.id))
        .returning();
      return result;
    }
    const [result] = await db.insert(jobtreadSettings).values({
      organizationId: settings.organizationId ?? null,
      organizationName: settings.organizationName ?? null,
      isConnected: settings.isConnected ?? false,
      lastSyncAt: settings.lastSyncAt ?? null,
    }).returning();
    return result;
  }

  async updateJobtreadSettings(settings: Partial<InsertJobtreadSettings>): Promise<JobtreadSettings | undefined> {
    const existing = await this.getJobtreadSettings();
    if (!existing) return undefined;
    
    const [result] = await db.update(jobtreadSettings)
      .set({
        ...(settings.organizationId !== undefined && { organizationId: settings.organizationId }),
        ...(settings.organizationName !== undefined && { organizationName: settings.organizationName }),
        ...(settings.isConnected !== undefined && { isConnected: settings.isConnected }),
        ...(settings.lastSyncAt !== undefined && { lastSyncAt: settings.lastSyncAt }),
        updatedAt: new Date(),
      })
      .where(eq(jobtreadSettings.id, existing.id))
      .returning();
    return result;
  }

  async disconnectJobtread(): Promise<void> {
    await db.delete(jobtreadSettings);
    await db.delete(jobtreadJobs);
    await db.delete(jobtreadVendors);
  }

  // Cached Jobs - database backed
  async getCachedJobtreadJobs(): Promise<JobtreadJob[]> {
    return db.select().from(jobtreadJobs).orderBy(jobtreadJobs.name);
  }

  async upsertJobtreadJob(job: InsertJobtreadJob): Promise<JobtreadJob> {
    const existing = await db.select().from(jobtreadJobs).where(eq(jobtreadJobs.jobtreadId, job.jobtreadId)).limit(1);
    
    if (existing.length > 0) {
      const [result] = await db.update(jobtreadJobs)
        .set({
          name: job.name,
          number: job.number ?? existing[0].number,
          status: job.status ?? existing[0].status,
          customerName: job.customerName ?? existing[0].customerName,
          address: job.address ?? existing[0].address,
          lastFetchedAt: new Date(),
        })
        .where(eq(jobtreadJobs.jobtreadId, job.jobtreadId))
        .returning();
      return result;
    }
    
    const [result] = await db.insert(jobtreadJobs).values({
      jobtreadId: job.jobtreadId,
      name: job.name,
      number: job.number ?? null,
      status: job.status ?? null,
      customerName: job.customerName ?? null,
      address: job.address ?? null,
      lastFetchedAt: new Date(),
    }).returning();
    return result;
  }

  async clearCachedJobtreadJobs(): Promise<void> {
    await db.delete(jobtreadJobs);
  }

  async getJobById(jobtreadId: string): Promise<JobtreadJob | undefined> {
    const [job] = await db.select().from(jobtreadJobs).where(eq(jobtreadJobs.jobtreadId, jobtreadId)).limit(1);
    return job;
  }

  async updateJobtreadJobSettings(jobtreadId: string, settings: {
    travelApplies?: boolean;
    geofenceRadiusMeters?: number;
    geofenceLat?: number;
    geofenceLng?: number;
  }): Promise<JobtreadJob | undefined> {
    const updateData: Record<string, unknown> = {};
    if (settings.travelApplies !== undefined) updateData.travelApplies = settings.travelApplies;
    if (settings.geofenceRadiusMeters !== undefined) updateData.geofenceRadiusMeters = settings.geofenceRadiusMeters;
    if (settings.geofenceLat !== undefined) updateData.geofenceLat = settings.geofenceLat;
    if (settings.geofenceLng !== undefined) updateData.geofenceLng = settings.geofenceLng;

    if (Object.keys(updateData).length === 0) {
      return this.getJobById(jobtreadId);
    }

    const [result] = await db.update(jobtreadJobs)
      .set(updateData)
      .where(eq(jobtreadJobs.jobtreadId, jobtreadId))
      .returning();
    return result;
  }

  // Cached Vendors - database backed
  async getCachedJobtreadVendors(): Promise<JobtreadVendorCached[]> {
    return db.select().from(jobtreadVendors).orderBy(jobtreadVendors.name);
  }

  async upsertJobtreadVendor(vendor: InsertJobtreadVendor): Promise<JobtreadVendorCached> {
    const existing = await db.select().from(jobtreadVendors).where(eq(jobtreadVendors.jobtreadId, vendor.jobtreadId)).limit(1);
    
    if (existing.length > 0) {
      const [result] = await db.update(jobtreadVendors)
        .set({
          name: vendor.name,
          email: vendor.email ?? existing[0].email,
          phone: vendor.phone ?? existing[0].phone,
          vendorType: vendor.vendorType ?? existing[0].vendorType,
          abn: vendor.abn ?? existing[0].abn,
          address: vendor.address ?? existing[0].address,
          notes: vendor.notes ?? existing[0].notes,
          tasksCompleted: vendor.tasksCompleted ?? existing[0].tasksCompleted,
          tasksTotal: vendor.tasksTotal ?? existing[0].tasksTotal,
          lastFetchedAt: new Date(),
        })
        .where(eq(jobtreadVendors.jobtreadId, vendor.jobtreadId))
        .returning();
      return result;
    }
    
    const [result] = await db.insert(jobtreadVendors).values({
      jobtreadId: vendor.jobtreadId,
      name: vendor.name,
      email: vendor.email ?? null,
      phone: vendor.phone ?? null,
      vendorType: vendor.vendorType ?? null,
      abn: vendor.abn ?? null,
      address: vendor.address ?? null,
      notes: vendor.notes ?? null,
      tasksCompleted: vendor.tasksCompleted ?? 0,
      tasksTotal: vendor.tasksTotal ?? 0,
      lastFetchedAt: new Date(),
    }).returning();
    return result;
  }

  async clearCachedJobtreadVendors(): Promise<void> {
    await db.delete(jobtreadVendors);
  }
  
  // Extraction Feedback - database backed
  async createExtractionFeedback(feedback: InsertExtractionFeedback): Promise<ExtractionFeedback> {
    const [result] = await db.insert(extractionFeedback).values(feedback).returning();
    return result;
  }
  
  async getExtractionFeedback(emailId?: number): Promise<ExtractionFeedback[]> {
    if (emailId) {
      return db.select().from(extractionFeedback)
        .where(eq(extractionFeedback.emailId, emailId))
        .orderBy(desc(extractionFeedback.createdAt));
    }
    return db.select().from(extractionFeedback).orderBy(desc(extractionFeedback.createdAt));
  }
  
  async getExtractionFeedbackById(id: number): Promise<ExtractionFeedback | undefined> {
    const results = await db.select().from(extractionFeedback).where(eq(extractionFeedback.id, id)).limit(1);
    return results[0];
  }
  
  // Duplicate Detection - database backed
  async createDuplicateGroup(hash: string): Promise<DuplicateGroup> {
    const [result] = await db.insert(duplicateGroups).values({
      duplicateHash: hash,
      status: "pending",
    }).returning();
    return result;
  }
  
  async findDuplicatesByHash(hash: string): Promise<ProcessedEmail[]> {
    return db.select().from(processedEmails)
      .where(eq(processedEmails.duplicateHash, hash))
      .orderBy(desc(processedEmails.receivedAt));
  }
  
  async updateEmailDuplicateInfo(id: number, hash: string, groupId?: number): Promise<void> {
    await db.update(processedEmails)
      .set({
        duplicateHash: hash,
        duplicateGroupId: groupId ?? null,
        updatedAt: new Date(),
      })
      .where(eq(processedEmails.id, id));
  }

  async findDuplicatesByCheckHash(checkHash: string): Promise<ProcessedEmail[]> {
    return db.select().from(processedEmails)
      .where(eq(processedEmails.duplicateCheckHash, checkHash))
      .orderBy(desc(processedEmails.receivedAt));
  }

  async updateEmailDuplicateStatus(id: number, isDuplicate: boolean, duplicateOfId: number | null, checkHash: string): Promise<void> {
    await db.update(processedEmails)
      .set({
        isDuplicate,
        duplicateOfId,
        duplicateCheckHash: checkHash,
        updatedAt: new Date(),
      })
      .where(eq(processedEmails.id, id));
  }

  async dismissDuplicateWarning(id: number): Promise<void> {
    await db.update(processedEmails)
      .set({
        isDuplicate: false,
        duplicateOfId: null,
        duplicateGroupId: null,
        updatedAt: new Date(),
      })
      .where(eq(processedEmails.id, id));
  }
  
  // Vendor Rules - database backed
  async createVendorRule(rule: InsertVendorRule): Promise<VendorRule> {
    const [result] = await db.insert(vendorRules).values({
      vendorNamePattern: rule.vendorNamePattern,
      defaultJobId: rule.defaultJobId ?? null,
      defaultJobName: rule.defaultJobName ?? null,
      defaultAccountCode: rule.defaultAccountCode ?? null,
      defaultCategory: rule.defaultCategory ?? null,
      isActive: rule.isActive ?? true,
    }).returning();
    return result;
  }
  
  async getVendorRules(): Promise<VendorRule[]> {
    return db.select().from(vendorRules).orderBy(vendorRules.vendorNamePattern);
  }
  
  async updateVendorRule(id: number, rule: Partial<InsertVendorRule>): Promise<VendorRule | undefined> {
    const [result] = await db.update(vendorRules)
      .set({
        ...(rule.vendorNamePattern !== undefined && { vendorNamePattern: rule.vendorNamePattern }),
        ...(rule.defaultJobId !== undefined && { defaultJobId: rule.defaultJobId }),
        ...(rule.defaultJobName !== undefined && { defaultJobName: rule.defaultJobName }),
        ...(rule.defaultAccountCode !== undefined && { defaultAccountCode: rule.defaultAccountCode }),
        ...(rule.defaultCategory !== undefined && { defaultCategory: rule.defaultCategory }),
        ...(rule.isActive !== undefined && { isActive: rule.isActive }),
        updatedAt: new Date(),
      })
      .where(eq(vendorRules.id, id))
      .returning();
    return result;
  }
  
  async deleteVendorRule(id: number): Promise<void> {
    await db.delete(vendorRules).where(eq(vendorRules.id, id));
  }
  
  async findMatchingVendorRule(vendorName: string): Promise<VendorRule | null> {
    if (!vendorName) return null;
    
    // Get all active rules
    const rules = await db.select().from(vendorRules)
      .where(eq(vendorRules.isActive, true));
    
    const lowerVendorName = vendorName.toLowerCase();
    
    for (const rule of rules) {
      const pattern = rule.vendorNamePattern.toLowerCase();
      // Case-insensitive pattern matching
      if (lowerVendorName.includes(pattern) || pattern.includes(lowerVendorName)) {
        return rule;
      }
    }
    return null;
  }
  
  // Vendor Aliases - database backed
  async createVendorAlias(alias: InsertVendorAlias): Promise<VendorAlias> {
    const [result] = await db.insert(vendorAliases).values({
      canonicalName: alias.canonicalName,
      aliasName: alias.aliasName,
      jobtreadVendorId: alias.jobtreadVendorId ?? null,
    }).returning();
    return result;
  }
  
  async getVendorAliases(): Promise<VendorAlias[]> {
    return db.select().from(vendorAliases).orderBy(vendorAliases.aliasName);
  }
  
  async deleteVendorAlias(id: number): Promise<void> {
    await db.delete(vendorAliases).where(eq(vendorAliases.id, id));
  }
  
  async findVendorByAlias(vendorName: string): Promise<VendorAlias | null> {
    if (!vendorName) return null;
    
    const aliases = await db.select().from(vendorAliases);
    const lowerVendorName = vendorName.toLowerCase().trim();
    
    for (const alias of aliases) {
      const lowerAliasName = alias.aliasName.toLowerCase().trim();
      // Fuzzy match: check if vendor name contains alias or alias contains vendor name
      if (lowerVendorName.includes(lowerAliasName) || lowerAliasName.includes(lowerVendorName)) {
        return alias;
      }
      // Also check for exact match
      if (lowerVendorName === lowerAliasName) {
        return alias;
      }
    }
    return null;
  }
  
  // Spending Reports - database backed
  async getSpendingByVendor(startDate: string, endDate: string, status?: string): Promise<SpendingByVendor[]> {
    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    
    let emails = await db.select().from(processedEmails);
    
    emails = emails.filter(e => {
      const invoiceDate = e.invoiceDate ? new Date(e.invoiceDate) : null;
      if (!invoiceDate) return false;
      if (invoiceDate < start || invoiceDate > end) return false;
      if (status && status !== 'all' && e.status !== status) return false;
      if (!status && e.status !== 'approved') return false;
      return true;
    });
    
    const byVendor = new Map<string, { total: number; count: number }>();
    for (const email of emails) {
      const vendorName = email.vendorName || 'Unknown Vendor';
      const existing = byVendor.get(vendorName) || { total: 0, count: 0 };
      existing.total += email.total || 0;
      existing.count += 1;
      byVendor.set(vendorName, existing);
    }
    
    return Array.from(byVendor.entries())
      .map(([vendorName, data]) => ({ vendorName, ...data }))
      .sort((a, b) => b.total - a.total);
  }
  
  async getSpendingByJob(startDate: string, endDate: string, status?: string): Promise<SpendingByJob[]> {
    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    
    let emails = await db.select().from(processedEmails);
    
    emails = emails.filter(e => {
      const invoiceDate = e.invoiceDate ? new Date(e.invoiceDate) : null;
      if (!invoiceDate) return false;
      if (invoiceDate < start || invoiceDate > end) return false;
      if (status && status !== 'all' && e.status !== status) return false;
      if (!status && e.status !== 'approved') return false;
      return true;
    });
    
    const byJob = new Map<string, { total: number; count: number }>();
    for (const email of emails) {
      const jobName = email.jobName || 'Unassigned';
      const existing = byJob.get(jobName) || { total: 0, count: 0 };
      existing.total += email.total || 0;
      existing.count += 1;
      byJob.set(jobName, existing);
    }
    
    return Array.from(byJob.entries())
      .map(([jobName, data]) => ({ jobName, ...data }))
      .sort((a, b) => b.total - a.total);
  }
  
  async getSpendingByMonth(startDate: string, endDate: string, status?: string): Promise<SpendingByMonth[]> {
    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    
    let emails = await db.select().from(processedEmails);
    
    emails = emails.filter(e => {
      const invoiceDate = e.invoiceDate ? new Date(e.invoiceDate) : null;
      if (!invoiceDate) return false;
      if (invoiceDate < start || invoiceDate > end) return false;
      if (status && status !== 'all' && e.status !== status) return false;
      if (!status && e.status !== 'approved') return false;
      return true;
    });
    
    const byMonth = new Map<string, { total: number; count: number }>();
    for (const email of emails) {
      const invoiceDate = new Date(email.invoiceDate!);
      const monthKey = `${invoiceDate.getFullYear()}-${String(invoiceDate.getMonth() + 1).padStart(2, '0')}`;
      const existing = byMonth.get(monthKey) || { total: 0, count: 0 };
      existing.total += email.total || 0;
      existing.count += 1;
      byMonth.set(monthKey, existing);
    }
    
    return Array.from(byMonth.entries())
      .map(([month, data]) => ({ month, ...data }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }
  
  async getInvoicesByAging(status?: string): Promise<InvoiceAgingResult> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    let emails = await db.select().from(processedEmails);
    
    if (status && status !== 'all') {
      emails = emails.filter(e => e.status === status);
    }
    
    const result: InvoiceAgingResult = {
      overdue: [],
      due_this_week: [],
      due_this_month: [],
      current: [],
      summary: {
        overdueTotal: 0,
        overdueCount: 0,
        dueThisWeekTotal: 0,
        dueThisWeekCount: 0,
        dueThisMonthTotal: 0,
        dueThisMonthCount: 0,
        currentTotal: 0,
        currentCount: 0,
      },
    };
    
    for (const email of emails) {
      let daysUntilDue: number | null = null;
      let bucket: 'overdue' | 'due_this_week' | 'due_this_month' | 'current' = 'current';
      
      if (email.dueDate) {
        const dueDate = new Date(email.dueDate);
        dueDate.setHours(0, 0, 0, 0);
        daysUntilDue = Math.floor((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        
        if (daysUntilDue < 0) {
          bucket = 'overdue';
        } else if (daysUntilDue <= 7) {
          bucket = 'due_this_week';
        } else if (daysUntilDue <= 30) {
          bucket = 'due_this_month';
        }
      }
      
      const invoiceWithAging: InvoiceWithAging = {
        ...email,
        daysUntilDue,
        agingBucket: bucket,
      };
      
      result[bucket].push(invoiceWithAging);
      const total = email.total || 0;
      
      switch (bucket) {
        case 'overdue':
          result.summary.overdueTotal += total;
          result.summary.overdueCount++;
          break;
        case 'due_this_week':
          result.summary.dueThisWeekTotal += total;
          result.summary.dueThisWeekCount++;
          break;
        case 'due_this_month':
          result.summary.dueThisMonthTotal += total;
          result.summary.dueThisMonthCount++;
          break;
        case 'current':
          result.summary.currentTotal += total;
          result.summary.currentCount++;
          break;
      }
    }
    
    result.overdue.sort((a, b) => (a.daysUntilDue ?? 0) - (b.daysUntilDue ?? 0));
    result.due_this_week.sort((a, b) => (a.daysUntilDue ?? 0) - (b.daysUntilDue ?? 0));
    result.due_this_month.sort((a, b) => (a.daysUntilDue ?? 0) - (b.daysUntilDue ?? 0));
    
    return result;
  }
  
  // Roles - database backed
  async createRole(role: InsertRole): Promise<Role> {
    const [result] = await db.insert(roles).values({
      name: role.name,
      description: role.description ?? null,
      permissions: role.permissions ?? null,
    }).returning();
    return result;
  }
  
  async getRoles(): Promise<Role[]> {
    return db.select().from(roles).orderBy(roles.name);
  }
  
  async getRoleByName(name: string): Promise<Role | undefined> {
    const results = await db.select().from(roles).where(eq(roles.name, name)).limit(1);
    return results[0];
  }
  
  // User Profiles - database backed
  async getUserProfile(userId: string): Promise<UserProfile | undefined> {
    const results = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId)).limit(1);
    return results[0];
  }
  
  async createOrUpdateUserProfile(profile: InsertUserProfile): Promise<UserProfile> {
    const existing = await this.getUserProfile(profile.userId);
    if (existing) {
      const [result] = await db.update(userProfiles)
        .set({
          ...(profile.displayName !== undefined && { displayName: profile.displayName }),
          ...(profile.email !== undefined && { email: profile.email }),
          ...(profile.roleId !== undefined && { roleId: profile.roleId }),
          ...(profile.approvalLimit !== undefined && { approvalLimit: profile.approvalLimit }),
          ...(profile.isActive !== undefined && { isActive: profile.isActive }),
          ...(profile.lastLoginAt !== undefined && { lastLoginAt: profile.lastLoginAt }),
          updatedAt: new Date(),
        })
        .where(eq(userProfiles.userId, profile.userId))
        .returning();
      return result;
    }
    const [result] = await db.insert(userProfiles).values({
      userId: profile.userId,
      displayName: profile.displayName ?? null,
      email: profile.email ?? null,
      roleId: profile.roleId ?? null,
      approvalLimit: profile.approvalLimit ?? null,
      isActive: profile.isActive ?? true,
      lastLoginAt: profile.lastLoginAt ?? null,
    }).returning();
    return result;
  }
  
  async getAllUserProfiles(): Promise<Array<UserProfile & { user?: User; role?: Role }>> {
    const profiles = await db.select().from(userProfiles).orderBy(desc(userProfiles.createdAt));
    const allRoles = await this.getRoles();
    const allUsers = await db.select().from(users);
    
    return profiles.map(profile => ({
      ...profile,
      user: allUsers.find(u => u.id === profile.userId),
      role: allRoles.find(r => r.id === profile.roleId),
    }));
  }
  
  async updateUserProfile(userId: string, updates: Partial<InsertUserProfile>): Promise<UserProfile | undefined> {
    const [result] = await db.update(userProfiles)
      .set({
        ...(updates.displayName !== undefined && { displayName: updates.displayName }),
        ...(updates.email !== undefined && { email: updates.email }),
        ...(updates.roleId !== undefined && { roleId: updates.roleId }),
        ...(updates.approvalLimit !== undefined && { approvalLimit: updates.approvalLimit }),
        ...(updates.isActive !== undefined && { isActive: updates.isActive }),
        ...(updates.lastLoginAt !== undefined && { lastLoginAt: updates.lastLoginAt }),
        updatedAt: new Date(),
      })
      .where(eq(userProfiles.userId, userId))
      .returning();
    return result;
  }
  
  // Approval Rules - database backed
  async createApprovalRule(rule: InsertApprovalRule): Promise<ApprovalRule> {
    const [result] = await db.insert(approvalRules).values({
      name: rule.name,
      minAmount: rule.minAmount,
      maxAmount: rule.maxAmount ?? null,
      requiredRoleId: rule.requiredRoleId ?? null,
      isActive: rule.isActive ?? true,
    }).returning();
    return result;
  }
  
  async getApprovalRules(): Promise<ApprovalRule[]> {
    return db.select().from(approvalRules).orderBy(approvalRules.minAmount);
  }
  
  async getApprovalRuleById(id: number): Promise<ApprovalRule | undefined> {
    const results = await db.select().from(approvalRules).where(eq(approvalRules.id, id)).limit(1);
    return results[0];
  }
  
  async updateApprovalRule(id: number, rule: Partial<InsertApprovalRule>): Promise<ApprovalRule | undefined> {
    const [result] = await db.update(approvalRules)
      .set({
        ...(rule.name !== undefined && { name: rule.name }),
        ...(rule.minAmount !== undefined && { minAmount: rule.minAmount }),
        ...(rule.maxAmount !== undefined && { maxAmount: rule.maxAmount }),
        ...(rule.requiredRoleId !== undefined && { requiredRoleId: rule.requiredRoleId }),
        ...(rule.isActive !== undefined && { isActive: rule.isActive }),
      })
      .where(eq(approvalRules.id, id))
      .returning();
    return result;
  }
  
  async deleteApprovalRule(id: number): Promise<void> {
    await db.delete(approvalRules).where(eq(approvalRules.id, id));
  }
  
  async createApprovalAction(action: InsertApprovalAction): Promise<ApprovalAction> {
    const [result] = await db.insert(approvalActions).values({
      emailId: action.emailId,
      userId: action.userId ?? null,
      action: action.action,
      notes: action.notes ?? null,
      amount: action.amount ?? null,
    }).returning();
    return result;
  }
  
  async getApprovalActions(emailId: number): Promise<ApprovalAction[]> {
    return db.select().from(approvalActions)
      .where(eq(approvalActions.emailId, emailId))
      .orderBy(desc(approvalActions.createdAt));
  }
  
  // Notifications - database backed
  async createNotification(notification: InsertNotification): Promise<Notification> {
    const [result] = await db.insert(notifications).values({
      type: notification.type,
      channel: notification.channel,
      recipientEmail: notification.recipientEmail ?? null,
      recipientUserId: notification.recipientUserId ?? null,
      subject: notification.subject ?? null,
      message: notification.message,
      payload: notification.payload ?? null,
      status: notification.status ?? "pending",
      sentAt: notification.sentAt ?? null,
      errorMessage: notification.errorMessage ?? null,
      relatedEmailId: notification.relatedEmailId ?? null,
    }).returning();
    return result;
  }
  
  async getNotifications(filters?: { userId?: string; status?: string; type?: string }): Promise<Notification[]> {
    let result = await db.select().from(notifications).orderBy(desc(notifications.createdAt));
    
    if (filters?.userId) {
      result = result.filter(n => n.recipientUserId === filters.userId);
    }
    if (filters?.status) {
      result = result.filter(n => n.status === filters.status);
    }
    if (filters?.type) {
      result = result.filter(n => n.type === filters.type);
    }
    
    return result;
  }
  
  async updateNotificationStatus(id: number, status: string, errorMessage?: string): Promise<void> {
    await db.update(notifications)
      .set({
        status,
        ...(status === "sent" && { sentAt: new Date() }),
        ...(errorMessage && { errorMessage }),
      })
      .where(eq(notifications.id, id));
  }
  
  // Notification Settings - database backed
  async getNotificationSettings(userId?: string): Promise<NotificationSettings | null> {
    if (userId) {
      const results = await db.select().from(notificationSettings)
        .where(eq(notificationSettings.userId, userId))
        .limit(1);
      return results[0] ?? null;
    }
    const results = await db.select().from(notificationSettings).limit(1);
    return results[0] ?? null;
  }
  
  async createOrUpdateNotificationSettings(settings: InsertNotificationSettings): Promise<NotificationSettings> {
    const existing = await this.getNotificationSettings(settings.userId ?? undefined);
    
    if (existing) {
      const [result] = await db.update(notificationSettings)
        .set({
          ...(settings.email !== undefined && { email: settings.email }),
          ...(settings.invoicePendingEnabled !== undefined && { invoicePendingEnabled: settings.invoicePendingEnabled }),
          ...(settings.syncFailedEnabled !== undefined && { syncFailedEnabled: settings.syncFailedEnabled }),
          ...(settings.duplicateDetectedEnabled !== undefined && { duplicateDetectedEnabled: settings.duplicateDetectedEnabled }),
          ...(settings.approvalRequiredEnabled !== undefined && { approvalRequiredEnabled: settings.approvalRequiredEnabled }),
          ...(settings.dailyDigestEnabled !== undefined && { dailyDigestEnabled: settings.dailyDigestEnabled }),
          ...(settings.slackWebhookUrl !== undefined && { slackWebhookUrl: settings.slackWebhookUrl }),
          ...(settings.teamsWebhookUrl !== undefined && { teamsWebhookUrl: settings.teamsWebhookUrl }),
          updatedAt: new Date(),
        })
        .where(eq(notificationSettings.id, existing.id))
        .returning();
      return result;
    }
    
    const [result] = await db.insert(notificationSettings).values({
      userId: settings.userId ?? null,
      email: settings.email ?? null,
      invoicePendingEnabled: settings.invoicePendingEnabled ?? true,
      syncFailedEnabled: settings.syncFailedEnabled ?? true,
      duplicateDetectedEnabled: settings.duplicateDetectedEnabled ?? true,
      approvalRequiredEnabled: settings.approvalRequiredEnabled ?? true,
      dailyDigestEnabled: settings.dailyDigestEnabled ?? false,
      slackWebhookUrl: settings.slackWebhookUrl ?? null,
      teamsWebhookUrl: settings.teamsWebhookUrl ?? null,
    }).returning();
    return result;
  }
  
  // Payment Sync - database backed
  async getEmailsByXeroInvoiceId(invoiceId: string): Promise<ProcessedEmail | null> {
    const allEmails = await db.select().from(processedEmails)
      .where(eq(processedEmails.xeroSynced, true));
    
    for (const email of allEmails) {
      const xeroResponse = email.xeroResponse as { invoiceId?: string; InvoiceID?: string; Invoices?: Array<{ InvoiceID?: string }> } | null;
      if (xeroResponse) {
        const id = xeroResponse.invoiceId || xeroResponse.InvoiceID || xeroResponse.Invoices?.[0]?.InvoiceID;
        if (id === invoiceId) {
          return email;
        }
      }
    }
    return null;
  }
  
  async getEmailsByJobtreadBillId(billId: string): Promise<ProcessedEmail | null> {
    const allEmails = await db.select().from(processedEmails)
      .where(eq(processedEmails.jobtreadSynced, true));
    
    for (const email of allEmails) {
      const jobtreadResponse = email.jobtreadResponse as { billId?: string } | null;
      if (jobtreadResponse?.billId === billId) {
        return email;
      }
    }
    return null;
  }
  
  async updatePaymentStatus(id: number, status: PaymentStatusUpdate): Promise<void> {
    const email = await this.getProcessedEmailById(id);
    if (!email) return;
    
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    
    if (status.paymentSyncedToJobtread !== undefined || status.jobtreadPaymentId || status.jobtreadPaymentSyncedAt) {
      const existingXeroResponse = (email.xeroResponse || {}) as Record<string, unknown>;
      updates.xeroResponse = {
        ...existingXeroResponse,
        ...(status.paymentSyncedToJobtread !== undefined && { paymentSyncedToJobtread: status.paymentSyncedToJobtread }),
        ...(status.jobtreadPaymentId && { jobtreadPaymentId: status.jobtreadPaymentId }),
        ...(status.jobtreadPaymentSyncedAt && { paymentSyncedAt: status.jobtreadPaymentSyncedAt }),
      };
    }
    
    if (status.paymentSyncedToXero !== undefined || status.xeroPaymentId || status.xeroPaymentSyncedAt) {
      const existingJobtreadResponse = (email.jobtreadResponse || {}) as Record<string, unknown>;
      updates.jobtreadResponse = {
        ...existingJobtreadResponse,
        ...(status.paymentSyncedToXero !== undefined && { paymentSyncedToXero: status.paymentSyncedToXero }),
        ...(status.xeroPaymentId && { xeroPaymentId: status.xeroPaymentId }),
        ...(status.xeroPaymentSyncedAt && { paymentSyncedAt: status.xeroPaymentSyncedAt }),
      };
    }
    
    if (status.paymentStatus !== undefined) {
      updates.paymentStatus = status.paymentStatus;
    }
    if (status.paidDate !== undefined) {
      updates.paidDate = status.paidDate;
    }
    if (status.paidAmount !== undefined) {
      updates.paidAmount = status.paidAmount;
    }
    if (status.xeroInvoiceId !== undefined) {
      updates.xeroInvoiceId = status.xeroInvoiceId;
    }
    
    await db.update(processedEmails)
      .set(updates)
      .where(eq(processedEmails.id, id));
  }
  
  async getXeroSyncedEmails(): Promise<ProcessedEmail[]> {
    return await db.select().from(processedEmails)
      .where(eq(processedEmails.xeroSynced, true));
  }
  
  // Favorite Jobs - database backed
  async addFavoriteJob(userId: string, jobId: string): Promise<FavoriteJob> {
    const existing = await db.select().from(favoriteJobs)
      .where(and(eq(favoriteJobs.userId, userId), eq(favoriteJobs.jobId, jobId)))
      .limit(1);
    
    if (existing.length > 0) {
      return existing[0];
    }
    
    const [result] = await db.insert(favoriteJobs).values({
      userId,
      jobId,
    }).returning();
    return result;
  }
  
  async removeFavoriteJob(userId: string, jobId: string): Promise<void> {
    await db.delete(favoriteJobs)
      .where(and(eq(favoriteJobs.userId, userId), eq(favoriteJobs.jobId, jobId)));
  }
  
  async getFavoriteJobs(userId: string): Promise<FavoriteJob[]> {
    return db.select().from(favoriteJobs)
      .where(eq(favoriteJobs.userId, userId))
      .orderBy(desc(favoriteJobs.createdAt));
  }
  
  async isFavoriteJob(userId: string, jobId: string): Promise<boolean> {
    const result = await db.select().from(favoriteJobs)
      .where(and(eq(favoriteJobs.userId, userId), eq(favoriteJobs.jobId, jobId)))
      .limit(1);
    return result.length > 0;
  }
  
  // Dashboard Settings - database backed
  async getDashboardSettings(userId: string): Promise<DashboardSettings | null> {
    const results = await db.select().from(dashboardSettings)
      .where(eq(dashboardSettings.userId, userId))
      .limit(1);
    return results[0] ?? null;
  }
  
  async updateDashboardSettings(userId: string, settings: UpdateDashboardSettings): Promise<DashboardSettings> {
    const existing = await this.getDashboardSettings(userId);
    
    if (existing) {
      const [result] = await db.update(dashboardSettings)
        .set({
          ...(settings.widgetOrder !== undefined && { widgetOrder: settings.widgetOrder }),
          ...(settings.hiddenWidgets !== undefined && { hiddenWidgets: settings.hiddenWidgets }),
          updatedAt: new Date(),
        })
        .where(eq(dashboardSettings.id, existing.id))
        .returning();
      return result;
    }
    
    const [result] = await db.insert(dashboardSettings).values({
      userId,
      widgetOrder: settings.widgetOrder ?? null,
      hiddenWidgets: settings.hiddenWidgets ?? null,
    }).returning();
    return result;
  }

  // Company Branding - database backed
  async getCompanyBranding(): Promise<CompanyBranding | null> {
    const results = await db.select().from(companyBranding).limit(1);
    return results[0] ?? null;
  }

  async updateCompanyBranding(branding: UpdateCompanyBranding): Promise<CompanyBranding> {
    const existing = await this.getCompanyBranding();
    
    if (existing) {
      const [result] = await db.update(companyBranding)
        .set({
          ...branding,
          updatedAt: new Date(),
        })
        .where(eq(companyBranding.id, existing.id))
        .returning();
      return result;
    }
    
    const [result] = await db.insert(companyBranding).values({
      companyName: branding.companyName ?? "Company Name",
      tradingName: branding.tradingName ?? null,
      logoUrl: branding.logoUrl ?? null,
      primaryColor: branding.primaryColor ?? "#0ea5e9",
      secondaryColor: branding.secondaryColor ?? "#1e293b",
      accentColor: branding.accentColor ?? "#10b981",
      address: branding.address ?? null,
      city: branding.city ?? null,
      state: branding.state ?? null,
      postcode: branding.postcode ?? null,
      country: branding.country ?? "Australia",
      phone: branding.phone ?? null,
      email: branding.email ?? null,
      website: branding.website ?? null,
      abn: branding.abn ?? null,
      acn: branding.acn ?? null,
      bankName: branding.bankName ?? null,
      bankBsb: branding.bankBsb ?? null,
      bankAccount: branding.bankAccount ?? null,
      paymentTerms: branding.paymentTerms ?? "Payment due within 14 days",
      invoiceNotes: branding.invoiceNotes ?? null,
      quoteNotes: branding.quoteNotes ?? null,
    }).returning();
    return result;
  }

  // Notification Preferences
  async getNotificationPreferences(userId: string): Promise<NotificationPreferences | null> {
    const [result] = await db.select().from(notificationPreferences)
      .where(eq(notificationPreferences.userId, userId));
    return result ?? null;
  }

  async createOrUpdateNotificationPreferences(prefs: InsertNotificationPreferences): Promise<NotificationPreferences> {
    const existing = await this.getNotificationPreferences(prefs.userId);
    
    if (existing) {
      const [result] = await db.update(notificationPreferences)
        .set({
          email: prefs.email,
          emailOnNewInvoice: prefs.emailOnNewInvoice,
          emailOnHighValue: prefs.emailOnHighValue,
          highValueThreshold: prefs.highValueThreshold,
          updatedAt: new Date(),
        })
        .where(eq(notificationPreferences.id, existing.id))
        .returning();
      return result;
    }
    
    const [result] = await db.insert(notificationPreferences).values({
      userId: prefs.userId,
      email: prefs.email,
      emailOnNewInvoice: prefs.emailOnNewInvoice ?? true,
      emailOnHighValue: prefs.emailOnHighValue ?? true,
      highValueThreshold: prefs.highValueThreshold ?? 5000,
    }).returning();
    return result;
  }

  // Invoice Attachments
  async createAttachment(data: InsertInvoiceAttachment): Promise<InvoiceAttachment> {
    const [result] = await db.insert(invoiceAttachments).values({
      emailId: data.emailId,
      fileName: data.fileName,
      filePath: data.filePath,
      fileType: data.fileType,
      fileSize: data.fileSize,
      uploadedBy: data.uploadedBy ?? null,
    }).returning();
    return result;
  }

  async getAttachmentsByEmailId(emailId: number): Promise<InvoiceAttachment[]> {
    return db.select().from(invoiceAttachments)
      .where(eq(invoiceAttachments.emailId, emailId))
      .orderBy(desc(invoiceAttachments.uploadedAt));
  }

  async getAttachmentById(id: number): Promise<InvoiceAttachment | undefined> {
    const results = await db.select().from(invoiceAttachments)
      .where(eq(invoiceAttachments.id, id))
      .limit(1);
    return results[0];
  }

  async deleteAttachment(id: number): Promise<void> {
    await db.delete(invoiceAttachments).where(eq(invoiceAttachments.id, id));
  }

  // Invoice Splits
  async createInvoiceSplit(data: InsertInvoiceSplit): Promise<InvoiceSplit> {
    const [result] = await db.insert(invoiceSplits).values({
      emailId: data.emailId,
      jobId: data.jobId,
      jobName: data.jobName,
      amount: data.amount,
      percentage: data.percentage ?? null,
      notes: data.notes ?? null,
      createdBy: data.createdBy ?? null,
    }).returning();
    return result;
  }

  async getInvoiceSplits(emailId: number): Promise<InvoiceSplit[]> {
    return db.select().from(invoiceSplits)
      .where(eq(invoiceSplits.emailId, emailId))
      .orderBy(invoiceSplits.createdAt);
  }

  async updateInvoiceSplit(id: number, data: Partial<InsertInvoiceSplit>): Promise<InvoiceSplit | undefined> {
    const [result] = await db.update(invoiceSplits)
      .set({
        ...(data.jobId !== undefined && { jobId: data.jobId }),
        ...(data.jobName !== undefined && { jobName: data.jobName }),
        ...(data.amount !== undefined && { amount: data.amount }),
        ...(data.percentage !== undefined && { percentage: data.percentage }),
        ...(data.notes !== undefined && { notes: data.notes }),
      })
      .where(eq(invoiceSplits.id, id))
      .returning();
    return result;
  }

  async deleteInvoiceSplit(id: number): Promise<void> {
    await db.delete(invoiceSplits).where(eq(invoiceSplits.id, id));
  }

  async clearInvoiceSplits(emailId: number): Promise<void> {
    await db.delete(invoiceSplits).where(eq(invoiceSplits.emailId, emailId));
  }

  async setInvoiceSplitStatus(emailId: number, isSplit: boolean): Promise<void> {
    await db.update(processedEmails)
      .set({ isSplit, updatedAt: new Date() })
      .where(eq(processedEmails.id, emailId));
  }

  // Financial Comparison - Xero Bills
  async upsertXeroBill(bill: InsertXeroBill): Promise<XeroBill> {
    const existing = await db.select().from(xeroBills)
      .where(eq(xeroBills.xeroInvoiceId, bill.xeroInvoiceId))
      .limit(1);
    
    if (existing.length > 0) {
      const [result] = await db.update(xeroBills)
        .set({
          invoiceNumber: bill.invoiceNumber,
          vendorName: bill.vendorName,
          vendorId: bill.vendorId,
          invoiceDate: bill.invoiceDate,
          dueDate: bill.dueDate,
          total: bill.total,
          subtotal: bill.subtotal,
          taxAmount: bill.taxAmount,
          currencyCode: bill.currencyCode,
          status: bill.status,
          amountPaid: bill.amountPaid,
          amountDue: bill.amountDue,
          fullyPaidOnDate: bill.fullyPaidOnDate,
          lineItems: bill.lineItems,
          reference: bill.reference,
          lastFetchedAt: new Date(),
        })
        .where(eq(xeroBills.xeroInvoiceId, bill.xeroInvoiceId))
        .returning();
      return result;
    }
    
    const [result] = await db.insert(xeroBills).values({
      ...bill,
      lastFetchedAt: new Date(),
    }).returning();
    return result;
  }

  async getXeroBills(): Promise<XeroBill[]> {
    return db.select().from(xeroBills).orderBy(desc(xeroBills.invoiceDate));
  }

  async getXeroBillsByYear(year: number): Promise<XeroBill[]> {
    const startDate = `${year}-01-01`;
    const endDate = `${year}-12-31`;
    const results = await db.select().from(xeroBills).orderBy(desc(xeroBills.invoiceDate));
    return results.filter(bill => {
      if (!bill.invoiceDate) return false;
      return bill.invoiceDate >= startDate && bill.invoiceDate <= endDate;
    });
  }

  async clearXeroBills(): Promise<void> {
    await db.delete(xeroBills);
  }

  // Financial Comparison - Xero Sales Invoices
  async upsertXeroSalesInvoice(invoice: InsertXeroSalesInvoice): Promise<XeroSalesInvoice> {
    const existing = await db.select().from(xeroSalesInvoices)
      .where(eq(xeroSalesInvoices.xeroInvoiceId, invoice.xeroInvoiceId))
      .limit(1);
    
    if (existing.length > 0) {
      const [result] = await db.update(xeroSalesInvoices)
        .set({
          invoiceNumber: invoice.invoiceNumber,
          customerName: invoice.customerName,
          customerId: invoice.customerId,
          invoiceDate: invoice.invoiceDate,
          dueDate: invoice.dueDate,
          total: invoice.total,
          subtotal: invoice.subtotal,
          taxAmount: invoice.taxAmount,
          currencyCode: invoice.currencyCode,
          status: invoice.status,
          amountPaid: invoice.amountPaid,
          amountDue: invoice.amountDue,
          fullyPaidOnDate: invoice.fullyPaidOnDate,
          lineItems: invoice.lineItems,
          reference: invoice.reference,
          lastFetchedAt: new Date(),
        })
        .where(eq(xeroSalesInvoices.xeroInvoiceId, invoice.xeroInvoiceId))
        .returning();
      return result;
    }
    
    const [result] = await db.insert(xeroSalesInvoices).values({
      ...invoice,
      lastFetchedAt: new Date(),
    }).returning();
    return result;
  }

  async getXeroSalesInvoices(): Promise<XeroSalesInvoice[]> {
    return db.select().from(xeroSalesInvoices).orderBy(desc(xeroSalesInvoices.invoiceDate));
  }

  async getXeroSalesInvoicesByYear(year: number): Promise<XeroSalesInvoice[]> {
    const startDate = `${year}-01-01`;
    const endDate = `${year}-12-31`;
    const results = await db.select().from(xeroSalesInvoices).orderBy(desc(xeroSalesInvoices.invoiceDate));
    return results.filter(invoice => {
      if (!invoice.invoiceDate) return false;
      return invoice.invoiceDate >= startDate && invoice.invoiceDate <= endDate;
    });
  }

  async clearXeroSalesInvoices(): Promise<void> {
    await db.delete(xeroSalesInvoices);
  }

  // Financial Comparison - Vendor Bills
  async upsertJobtreadVendorBill(bill: InsertJobtreadVendorBill): Promise<JobtreadVendorBill> {
    const existing = await db.select().from(jobtreadVendorBills)
      .where(eq(jobtreadVendorBills.jobtreadId, bill.jobtreadId))
      .limit(1);
    
    if (existing.length > 0) {
      const [result] = await db.update(jobtreadVendorBills)
        .set({
          billNumber: bill.billNumber,
          vendorName: bill.vendorName,
          vendorId: bill.vendorId,
          jobId: bill.jobId,
          jobName: bill.jobName,
          jobNumber: bill.jobNumber,
          billDate: bill.billDate,
          dueDate: bill.dueDate,
          total: bill.total,
          status: bill.status,
          lineItems: bill.lineItems,
          reference: bill.reference,
          lastFetchedAt: new Date(),
        })
        .where(eq(jobtreadVendorBills.jobtreadId, bill.jobtreadId))
        .returning();
      return result;
    }
    
    const [result] = await db.insert(jobtreadVendorBills).values({
      ...bill,
      lastFetchedAt: new Date(),
    }).returning();
    return result;
  }

  async getJobtreadVendorBills(): Promise<JobtreadVendorBill[]> {
    return db.select().from(jobtreadVendorBills).orderBy(desc(jobtreadVendorBills.billDate));
  }

  async getJobtreadVendorBillsByYear(year: number): Promise<JobtreadVendorBill[]> {
    const startDate = `${year}-01-01`;
    const endDate = `${year}-12-31`;
    const results = await db.select().from(jobtreadVendorBills).orderBy(desc(jobtreadVendorBills.billDate));
    return results.filter(bill => {
      if (!bill.billDate) return false;
      return bill.billDate >= startDate && bill.billDate <= endDate;
    });
  }

  async clearJobtreadVendorBills(): Promise<void> {
    await db.delete(jobtreadVendorBills);
  }

  // Financial Comparison - Customer Invoices
  async upsertJobtreadCustomerInvoice(invoice: InsertJobtreadCustomerInvoice): Promise<JobtreadCustomerInvoice> {
    const existing = await db.select().from(jobtreadCustomerInvoices)
      .where(eq(jobtreadCustomerInvoices.jobtreadId, invoice.jobtreadId))
      .limit(1);
    
    if (existing.length > 0) {
      const [result] = await db.update(jobtreadCustomerInvoices)
        .set({
          invoiceNumber: invoice.invoiceNumber,
          customerName: invoice.customerName,
          customerId: invoice.customerId,
          jobId: invoice.jobId,
          jobName: invoice.jobName,
          jobNumber: invoice.jobNumber,
          invoiceDate: invoice.invoiceDate,
          dueDate: invoice.dueDate,
          total: invoice.total,
          status: invoice.status,
          amountPaid: invoice.amountPaid,
          lineItems: invoice.lineItems,
          reference: invoice.reference,
          lastFetchedAt: new Date(),
        })
        .where(eq(jobtreadCustomerInvoices.jobtreadId, invoice.jobtreadId))
        .returning();
      return result;
    }
    
    const [result] = await db.insert(jobtreadCustomerInvoices).values({
      ...invoice,
      lastFetchedAt: new Date(),
    }).returning();
    return result;
  }

  async getJobtreadCustomerInvoices(): Promise<JobtreadCustomerInvoice[]> {
    return db.select().from(jobtreadCustomerInvoices).orderBy(desc(jobtreadCustomerInvoices.invoiceDate));
  }

  async getJobtreadCustomerInvoicesByYear(year: number): Promise<JobtreadCustomerInvoice[]> {
    const startDate = `${year}-01-01`;
    const endDate = `${year}-12-31`;
    const results = await db.select().from(jobtreadCustomerInvoices).orderBy(desc(jobtreadCustomerInvoices.invoiceDate));
    return results.filter(invoice => {
      if (!invoice.invoiceDate) return false;
      return invoice.invoiceDate >= startDate && invoice.invoiceDate <= endDate;
    });
  }

  async clearJobtreadCustomerInvoices(): Promise<void> {
    await db.delete(jobtreadCustomerInvoices);
  }

  // Financial Sync Status
  async getFinancialSyncStatus(system?: string): Promise<FinancialSyncStatus[]> {
    if (system) {
      return db.select().from(financialSyncStatus)
        .where(eq(financialSyncStatus.system, system));
    }
    return db.select().from(financialSyncStatus).orderBy(financialSyncStatus.system);
  }

  async updateFinancialSyncStatus(
    system: string, 
    status: Partial<Omit<FinancialSyncStatus, 'id' | 'createdAt'>>
  ): Promise<FinancialSyncStatus> {
    const existing = await db.select().from(financialSyncStatus)
      .where(eq(financialSyncStatus.system, system))
      .limit(1);
    
    if (existing.length > 0) {
      const [result] = await db.update(financialSyncStatus)
        .set({
          ...status,
          updatedAt: new Date(),
        })
        .where(eq(financialSyncStatus.system, system))
        .returning();
      return result;
    }
    
    const [result] = await db.insert(financialSyncStatus).values({
      system,
      lastSyncAt: status.lastSyncAt ?? null,
      recordCount: status.recordCount ?? 0,
      yearSynced: status.yearSynced ?? null,
      status: status.status ?? 'pending',
      errorMessage: status.errorMessage ?? null,
    }).returning();
    return result;
  }

  // ============================================
  // TIME TRACKING MODULE
  // ============================================

  // Employees
  async getEmployees(): Promise<Employee[]> {
    return db.select().from(employees).orderBy(employees.lastName, employees.firstName);
  }

  async getEmployeesByRole(role: string): Promise<Employee[]> {
    return db.select().from(employees)
      .where(and(eq(employees.role, role), eq(employees.status, "active")))
      .orderBy(employees.lastName, employees.firstName);
  }

  async getEmployee(id: number): Promise<Employee | undefined> {
    const [result] = await db.select().from(employees).where(eq(employees.id, id)).limit(1);
    return result;
  }

  async getEmployeeByEmail(email: string): Promise<Employee | undefined> {
    const [result] = await db.select().from(employees).where(eq(employees.email, email)).limit(1);
    return result;
  }

  async getActiveEmployees(): Promise<Employee[]> {
    return db.select().from(employees)
      .where(eq(employees.status, 'active'))
      .orderBy(employees.lastName, employees.firstName);
  }

  async createEmployee(data: InsertEmployee): Promise<Employee> {
    const [result] = await db.insert(employees).values(data).returning();
    return result;
  }

  async updateEmployee(id: number, data: Partial<InsertEmployee>): Promise<Employee> {
    const [result] = await db.update(employees)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(employees.id, id))
      .returning();
    return result;
  }

  async deleteEmployee(id: number): Promise<void> {
    await db.delete(employees).where(eq(employees.id, id));
  }

  // Time Entries
  async getTimeEntries(filters?: { 
    employeeId?: number; 
    jobId?: string; 
    status?: string; 
    startDate?: Date; 
    endDate?: Date 
  }): Promise<TimeEntry[]> {
    const conditions = [];
    
    if (filters?.employeeId) {
      conditions.push(eq(timeEntries.employeeId, filters.employeeId));
    }
    if (filters?.jobId) {
      conditions.push(eq(timeEntries.jobId, filters.jobId));
    }
    if (filters?.status) {
      conditions.push(eq(timeEntries.status, filters.status));
    }
    if (filters?.startDate) {
      conditions.push(gte(timeEntries.clockIn, filters.startDate));
    }
    if (filters?.endDate) {
      conditions.push(lte(timeEntries.clockIn, filters.endDate));
    }
    
    if (conditions.length > 0) {
      return db.select().from(timeEntries)
        .where(and(...conditions))
        .orderBy(desc(timeEntries.clockIn));
    }
    
    return db.select().from(timeEntries).orderBy(desc(timeEntries.clockIn));
  }

  async getTimeEntry(id: number): Promise<TimeEntry | undefined> {
    const [result] = await db.select().from(timeEntries).where(eq(timeEntries.id, id)).limit(1);
    return result;
  }

  async getActiveTimeEntry(employeeId: number): Promise<TimeEntry | undefined> {
    const [result] = await db.select().from(timeEntries)
      .where(and(
        eq(timeEntries.employeeId, employeeId),
        isNull(timeEntries.clockOut)
      ))
      .limit(1);
    return result;
  }

  async createTimeEntry(data: InsertTimeEntry): Promise<TimeEntry> {
    const [result] = await db.insert(timeEntries).values(data).returning();
    return result;
  }

  async updateTimeEntry(id: number, data: Partial<InsertTimeEntry>): Promise<TimeEntry> {
    const [result] = await db.update(timeEntries)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(timeEntries.id, id))
      .returning();
    return result;
  }

  async approveTimeEntries(ids: number[], approvedBy: string): Promise<void> {
    await db.update(timeEntries)
      .set({ 
        status: 'approved', 
        approvedBy, 
        approvedAt: new Date(),
        updatedAt: new Date() 
      })
      .where(inArray(timeEntries.id, ids));
  }

  async rejectTimeEntry(id: number, reason: string): Promise<void> {
    await db.update(timeEntries)
      .set({ 
        status: 'rejected', 
        rejectionReason: reason,
        updatedAt: new Date() 
      })
      .where(eq(timeEntries.id, id));
  }

  async deleteTimeEntry(id: number): Promise<void> {
    await db.delete(timeEntries).where(eq(timeEntries.id, id));
  }

  async getEmployeeByUserId(userId: string): Promise<Employee | undefined> {
    const [result] = await db.select().from(employees).where(eq(employees.userId, userId)).limit(1);
    return result;
  }

  // Weekly Hours Compliance
  async getWeeklyHoursCompliance(employeeId: number, limit: number = 8): Promise<WeeklyHoursCompliance[]> {
    return db.select().from(weeklyHoursCompliance)
      .where(eq(weeklyHoursCompliance.employeeId, employeeId))
      .orderBy(desc(weeklyHoursCompliance.weekStart))
      .limit(limit);
  }

  async getWeeklyHoursComplianceForWeek(employeeId: number, weekStart: Date): Promise<WeeklyHoursCompliance | undefined> {
    const [result] = await db.select().from(weeklyHoursCompliance)
      .where(and(
        eq(weeklyHoursCompliance.employeeId, employeeId),
        eq(weeklyHoursCompliance.weekStart, weekStart)
      ))
      .limit(1);
    return result;
  }

  async upsertWeeklyHoursCompliance(data: InsertWeeklyHoursCompliance): Promise<WeeklyHoursCompliance> {
    const [result] = await db.insert(weeklyHoursCompliance)
      .values(data)
      .onConflictDoUpdate({
        target: [weeklyHoursCompliance.employeeId, weeklyHoursCompliance.weekStart],
        set: {
          totalHours: data.totalHours,
          targetHours: data.targetHours,
          weekEnd: data.weekEnd,
          monthlyRollingAverage: data.monthlyRollingAverage,
          isCompliant: data.isCompliant,
          notificationSent: data.notificationSent,
        },
      })
      .returning();
    return result;
  }

  async calculateEmployeeWeeklyHours(employeeId: number, weekStart: Date, weekEnd: Date): Promise<number> {
    const entries = await db.select().from(timeEntries)
      .where(and(
        eq(timeEntries.employeeId, employeeId),
        gte(timeEntries.clockIn, weekStart),
        lte(timeEntries.clockIn, weekEnd)
      ));
    
    return entries.reduce((sum, entry) => sum + (entry.totalHours || 0), 0);
  }

  // ============================================
  // QUOTES AND TAKEOFFS MODULE
  // ============================================

  // Quotes
  async getQuotes(): Promise<Quote[]> {
    return db.select().from(quotes).orderBy(desc(quotes.createdAt));
  }

  async getQuoteById(id: number): Promise<Quote | undefined> {
    const [result] = await db.select().from(quotes).where(eq(quotes.id, id)).limit(1);
    return result;
  }

  async getQuoteByJobId(jobId: string): Promise<Quote | undefined> {
    const [result] = await db.select().from(quotes).where(eq(quotes.jobId, jobId)).limit(1);
    return result;
  }

  async createQuote(quote: InsertQuote): Promise<Quote> {
    const quoteNumber = quote.quoteNumber || await this.getNextQuoteNumber();
    const [result] = await db.insert(quotes).values({ ...quote, quoteNumber }).returning();
    return result;
  }

  async updateQuote(id: number, quote: Partial<InsertQuote>): Promise<Quote | undefined> {
    const [result] = await db.update(quotes)
      .set({ ...quote, updatedAt: new Date() })
      .where(eq(quotes.id, id))
      .returning();
    return result;
  }

  async deleteQuote(id: number): Promise<void> {
    await db.delete(quoteLineItems).where(eq(quoteLineItems.quoteId, id));
    await db.delete(quotes).where(eq(quotes.id, id));
  }

  async getNextQuoteNumber(): Promise<string> {
    const result = await db.select({ maxId: sql<number>`COALESCE(MAX(id), 0)` }).from(quotes);
    const nextNum = (result[0]?.maxId || 0) + 1;
    return `Q-${String(nextNum).padStart(4, '0')}`;
  }

  // Quote Line Items
  async getQuoteLineItems(quoteId: number): Promise<QuoteLineItem[]> {
    return db.select().from(quoteLineItems)
      .where(eq(quoteLineItems.quoteId, quoteId))
      .orderBy(quoteLineItems.sortOrder);
  }

  async createQuoteLineItem(item: InsertQuoteLineItem): Promise<QuoteLineItem> {
    const [result] = await db.insert(quoteLineItems).values(item).returning();
    return result;
  }

  async updateQuoteLineItem(id: number, item: Partial<InsertQuoteLineItem>): Promise<QuoteLineItem | undefined> {
    const [result] = await db.update(quoteLineItems)
      .set({ ...item, updatedAt: new Date() })
      .where(eq(quoteLineItems.id, id))
      .returning();
    return result;
  }

  async deleteQuoteLineItem(id: number): Promise<void> {
    await db.delete(quoteLineItems).where(eq(quoteLineItems.id, id));
  }

  async deleteQuoteLineItemsByQuote(quoteId: number): Promise<void> {
    await db.delete(quoteLineItems).where(eq(quoteLineItems.quoteId, quoteId));
  }

  // ============================================
  // CATALOG ITEMS (Automated Quoting System)
  // ============================================

  async getCatalogItems(): Promise<CatalogItem[]> {
    return db.select().from(catalogItems).orderBy(catalogItems.category, catalogItems.name);
  }

  async getCatalogItemById(id: number): Promise<CatalogItem | undefined> {
    const [result] = await db.select().from(catalogItems).where(eq(catalogItems.id, id)).limit(1);
    return result;
  }

  async getCatalogItemsByCategory(category: string): Promise<CatalogItem[]> {
    return db.select().from(catalogItems)
      .where(eq(catalogItems.category, category))
      .orderBy(catalogItems.name);
  }

  async createCatalogItem(item: InsertCatalogItem): Promise<CatalogItem> {
    const [result] = await db.insert(catalogItems).values(item).returning();
    return result;
  }

  async createCatalogItemsBulk(items: InsertCatalogItem[]): Promise<CatalogItem[]> {
    if (items.length === 0) return [];
    const results = await db.insert(catalogItems).values(items).returning();
    return results;
  }

  async updateCatalogItem(id: number, item: Partial<InsertCatalogItem>): Promise<CatalogItem | undefined> {
    const [result] = await db.update(catalogItems)
      .set({ ...item, updatedAt: new Date() })
      .where(eq(catalogItems.id, id))
      .returning();
    return result;
  }

  async deleteCatalogItem(id: number): Promise<void> {
    await db.delete(catalogItems).where(eq(catalogItems.id, id));
  }

  async clearCatalogItems(): Promise<void> {
    await db.delete(catalogItems);
  }

  // ============================================
  // QUOTE TAKEOFF PARAMETERS (Automated Quoting)
  // ============================================

  async getQuoteTakeoffParams(): Promise<QuoteTakeoffParam[]> {
    return db.select().from(quoteTakeoffParams).orderBy(quoteTakeoffParams.category, quoteTakeoffParams.sortOrder);
  }

  async getQuoteTakeoffParamById(id: number): Promise<QuoteTakeoffParam | undefined> {
    const [result] = await db.select().from(quoteTakeoffParams).where(eq(quoteTakeoffParams.id, id)).limit(1);
    return result;
  }

  async getQuoteTakeoffParamsByCategory(category: string): Promise<QuoteTakeoffParam[]> {
    return db.select().from(quoteTakeoffParams)
      .where(eq(quoteTakeoffParams.category, category))
      .orderBy(quoteTakeoffParams.sortOrder);
  }

  async createQuoteTakeoffParam(param: InsertQuoteTakeoffParam): Promise<QuoteTakeoffParam> {
    const [result] = await db.insert(quoteTakeoffParams).values(param).returning();
    return result;
  }

  async createQuoteTakeoffParamsBulk(params: InsertQuoteTakeoffParam[]): Promise<QuoteTakeoffParam[]> {
    if (params.length === 0) return [];
    const results = await db.insert(quoteTakeoffParams).values(params).returning();
    return results;
  }

  async updateQuoteTakeoffParam(id: number, param: Partial<InsertQuoteTakeoffParam>): Promise<QuoteTakeoffParam | undefined> {
    const [result] = await db.update(quoteTakeoffParams)
      .set(param)
      .where(eq(quoteTakeoffParams.id, id))
      .returning();
    return result;
  }

  async deleteQuoteTakeoffParam(id: number): Promise<void> {
    await db.delete(quoteTakeoffParams).where(eq(quoteTakeoffParams.id, id));
  }

  async clearQuoteTakeoffParams(): Promise<void> {
    await db.delete(quoteTakeoffParams);
  }

  // ============================================
  // QUOTE PARAMETER VALUES (per-quote values)
  // ============================================

  async getQuoteParamValues(quoteId: number): Promise<QuoteParamValue[]> {
    return db.select().from(quoteParamValues).where(eq(quoteParamValues.quoteId, quoteId));
  }

  async createQuoteParamValue(value: InsertQuoteParamValue): Promise<QuoteParamValue> {
    const [result] = await db.insert(quoteParamValues).values(value).returning();
    return result;
  }

  async updateQuoteParamValue(id: number, value: Partial<InsertQuoteParamValue>): Promise<QuoteParamValue | undefined> {
    const [result] = await db.update(quoteParamValues)
      .set(value)
      .where(eq(quoteParamValues.id, id))
      .returning();
    return result;
  }

  async deleteQuoteParamValue(id: number): Promise<void> {
    await db.delete(quoteParamValues).where(eq(quoteParamValues.id, id));
  }

  async deleteQuoteParamValuesByQuote(quoteId: number): Promise<void> {
    await db.delete(quoteParamValues).where(eq(quoteParamValues.quoteId, quoteId));
  }

  // ============================================
  // QUOTE SCOPE SECTIONS
  // ============================================

  async getQuoteScopeSections(quoteId: number): Promise<QuoteScopeSection[]> {
    return db.select().from(quoteScopeSections)
      .where(eq(quoteScopeSections.quoteId, quoteId))
      .orderBy(quoteScopeSections.sortOrder);
  }

  async createQuoteScopeSection(section: InsertQuoteScopeSection): Promise<QuoteScopeSection> {
    const [result] = await db.insert(quoteScopeSections).values(section).returning();
    return result;
  }

  async updateQuoteScopeSection(id: number, section: Partial<InsertQuoteScopeSection>): Promise<QuoteScopeSection | undefined> {
    const [result] = await db.update(quoteScopeSections)
      .set(section)
      .where(eq(quoteScopeSections.id, id))
      .returning();
    return result;
  }

  async deleteQuoteScopeSection(id: number): Promise<void> {
    await db.delete(quoteScopeSections).where(eq(quoteScopeSections.id, id));
  }

  async deleteQuoteScopeSectionsByQuote(quoteId: number): Promise<void> {
    await db.delete(quoteScopeSections).where(eq(quoteScopeSections.quoteId, quoteId));
  }

  // Takeoffs
  async getTakeoffs(jobId?: string): Promise<Takeoff[]> {
    if (jobId) {
      return db.select().from(takeoffs)
        .where(eq(takeoffs.jobId, jobId))
        .orderBy(desc(takeoffs.createdAt));
    }
    return db.select().from(takeoffs).orderBy(desc(takeoffs.createdAt));
  }

  async getTakeoffById(id: number): Promise<Takeoff | undefined> {
    const [result] = await db.select().from(takeoffs).where(eq(takeoffs.id, id)).limit(1);
    return result;
  }

  async createTakeoff(takeoff: InsertTakeoff): Promise<Takeoff> {
    const [result] = await db.insert(takeoffs).values(takeoff).returning();
    return result;
  }

  async updateTakeoff(id: number, takeoff: Partial<InsertTakeoff>): Promise<Takeoff | undefined> {
    const [result] = await db.update(takeoffs)
      .set({ ...takeoff, updatedAt: new Date() })
      .where(eq(takeoffs.id, id))
      .returning();
    return result;
  }

  async deleteTakeoff(id: number): Promise<void> {
    await db.delete(takeoffMeasurements).where(eq(takeoffMeasurements.takeoffId, id));
    await db.delete(takeoffs).where(eq(takeoffs.id, id));
  }

  // Takeoff Measurements
  async getTakeoffMeasurements(takeoffId: number): Promise<TakeoffMeasurement[]> {
    return db.select().from(takeoffMeasurements)
      .where(eq(takeoffMeasurements.takeoffId, takeoffId))
      .orderBy(takeoffMeasurements.id);
  }

  async createTakeoffMeasurement(measurement: InsertTakeoffMeasurement): Promise<TakeoffMeasurement> {
    const [result] = await db.insert(takeoffMeasurements).values(measurement).returning();
    return result;
  }

  async updateTakeoffMeasurement(id: number, measurement: Partial<InsertTakeoffMeasurement>): Promise<TakeoffMeasurement | undefined> {
    const [result] = await db.update(takeoffMeasurements)
      .set({ ...measurement, updatedAt: new Date() })
      .where(eq(takeoffMeasurements.id, id))
      .returning();
    return result;
  }

  async deleteTakeoffMeasurement(id: number): Promise<void> {
    await db.delete(takeoffMeasurements).where(eq(takeoffMeasurements.id, id));
  }

  // ============================================
  // TRAVEL SEGMENTS MODULE
  // ============================================

  async getTravelSegments(filters?: {
    employeeId?: number;
    jobId?: string;
    status?: string;
    startDate?: Date;
    endDate?: Date;
  }): Promise<TravelSegment[]> {
    const conditions = [];
    
    if (filters?.employeeId) {
      conditions.push(eq(travelSegments.employeeId, filters.employeeId));
    }
    if (filters?.jobId) {
      conditions.push(eq(travelSegments.jobId, filters.jobId));
    }
    if (filters?.status) {
      conditions.push(eq(travelSegments.status, filters.status));
    }

    if (filters?.startDate) {
      conditions.push(gte(travelSegments.startTime, filters.startDate));
    }

    if (filters?.endDate) {
      conditions.push(lte(travelSegments.startTime, filters.endDate));
    }
    
    if (conditions.length > 0) {
      return db.select().from(travelSegments)
        .where(and(...conditions))
        .orderBy(desc(travelSegments.startTime));
    }
    
    return db.select().from(travelSegments).orderBy(desc(travelSegments.startTime));
  }

  async getTravelSegmentById(id: number): Promise<TravelSegment | undefined> {
    const [result] = await db.select().from(travelSegments).where(eq(travelSegments.id, id)).limit(1);
    return result;
  }

  async getActiveTravelSegment(employeeId: number): Promise<TravelSegment | undefined> {
    const [result] = await db.select().from(travelSegments)
      .where(and(
        eq(travelSegments.employeeId, employeeId),
        eq(travelSegments.status, 'in_progress')
      ))
      .limit(1);
    return result;
  }

  async getTravelSegmentsByEmployee(employeeId: number): Promise<TravelSegment[]> {
    return db.select().from(travelSegments)
      .where(eq(travelSegments.employeeId, employeeId))
      .orderBy(desc(travelSegments.startTime));
  }

  async getTravelSegmentsByJob(jobId: string): Promise<TravelSegment[]> {
    return db.select().from(travelSegments)
      .where(eq(travelSegments.jobId, jobId))
      .orderBy(desc(travelSegments.startTime));
  }

  async createTravelSegment(data: InsertTravelSegment): Promise<TravelSegment> {
    const [result] = await db.insert(travelSegments).values(data).returning();
    return result;
  }

  async updateTravelSegment(id: number, data: Partial<InsertTravelSegment>): Promise<TravelSegment | undefined> {
    const [result] = await db.update(travelSegments)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(travelSegments.id, id))
      .returning();
    return result;
  }

  async completeTravelSegment(id: number, endData: { 
    endTime?: Date; 
    endLat?: number; 
    endLng?: number; 
    endAddress?: string; 
    distanceKm?: number; 
    manualDistanceOverride?: boolean;
    notes?: string;
  }): Promise<TravelSegment | undefined> {
    const segment = await this.getTravelSegmentById(id);
    if (!segment) return undefined;

    const endTime = endData.endTime || new Date();
    const startTime = new Date(segment.startTime);
    
    const travelHours = (endTime.getTime() - startTime.getTime()) / 3600000;

    const [result] = await db.update(travelSegments)
      .set({
        endTime,
        endLat: endData.endLat,
        endLng: endData.endLng,
        endAddress: endData.endAddress,
        distanceKm: endData.distanceKm,
        manualDistanceOverride: endData.manualDistanceOverride || false,
        travelHours: Math.max(0, travelHours),
        notes: endData.notes,
        status: 'completed',
        updatedAt: new Date(),
      })
      .where(eq(travelSegments.id, id))
      .returning();
    return result;
  }

  async approveTravelSegment(id: number, approvedBy: string): Promise<TravelSegment | undefined> {
    const [result] = await db.update(travelSegments)
      .set({
        status: 'approved',
        approvedBy,
        approvedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(travelSegments.id, id))
      .returning();
    return result;
  }

  async rejectTravelSegment(id: number, rejectedBy: string, reason: string): Promise<TravelSegment | undefined> {
    const [result] = await db.update(travelSegments)
      .set({
        status: 'rejected',
        rejectionReason: reason,
        updatedAt: new Date(),
      })
      .where(eq(travelSegments.id, id))
      .returning();
    return result;
  }

  async deleteTravelSegment(id: number): Promise<void> {
    await db.delete(travelSegments).where(eq(travelSegments.id, id));
  }

  // ============================================
  // TAKEOFF PAGES MODULE
  // ============================================

  async getTakeoffPagesByTakeoff(takeoffId: number): Promise<TakeoffPage[]> {
    return db.select().from(takeoffPages)
      .where(eq(takeoffPages.takeoffId, takeoffId))
      .orderBy(takeoffPages.pageNumber);
  }

  async getTakeoffPageById(id: number): Promise<TakeoffPage | undefined> {
    const [result] = await db.select().from(takeoffPages).where(eq(takeoffPages.id, id)).limit(1);
    return result;
  }

  async createTakeoffPage(data: InsertTakeoffPage): Promise<TakeoffPage> {
    const [result] = await db.insert(takeoffPages).values(data).returning();
    return result;
  }

  async updateTakeoffPage(id: number, data: Partial<InsertTakeoffPage>): Promise<TakeoffPage | undefined> {
    const [result] = await db.update(takeoffPages)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(takeoffPages.id, id))
      .returning();
    return result;
  }

  async deleteTakeoffPage(id: number): Promise<void> {
    await db.delete(takeoffPages).where(eq(takeoffPages.id, id));
  }

  // ============================================
  // TAKEOFF AI JOBS
  // ============================================

  async getTakeoffAiJobs(takeoffId: number): Promise<TakeoffAiJob[]> {
    return await db.select().from(takeoffAiJobs).where(eq(takeoffAiJobs.takeoffId, takeoffId)).orderBy(desc(takeoffAiJobs.createdAt));
  }

  async getTakeoffAiJobById(id: number): Promise<TakeoffAiJob | undefined> {
    const [result] = await db.select().from(takeoffAiJobs).where(eq(takeoffAiJobs.id, id)).limit(1);
    return result;
  }

  async getLatestTakeoffAiJob(takeoffId: number, jobType: string): Promise<TakeoffAiJob | undefined> {
    const [result] = await db.select().from(takeoffAiJobs)
      .where(and(eq(takeoffAiJobs.takeoffId, takeoffId), eq(takeoffAiJobs.jobType, jobType)))
      .orderBy(desc(takeoffAiJobs.createdAt))
      .limit(1);
    return result;
  }

  async createTakeoffAiJob(data: InsertTakeoffAiJob): Promise<TakeoffAiJob> {
    const [result] = await db.insert(takeoffAiJobs).values({
      ...data,
      createdAt: new Date(),
      updatedAt: new Date(),
    }).returning();
    return result;
  }

  async updateTakeoffAiJob(id: number, data: Partial<InsertTakeoffAiJob>): Promise<TakeoffAiJob | undefined> {
    const [result] = await db.update(takeoffAiJobs)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(takeoffAiJobs.id, id))
      .returning();
    return result;
  }

  // ============================================
  // TAKEOFF LINES MODULE
  // ============================================

  async getTakeoffLines(jobId: string): Promise<TakeoffLine[]> {
    return db.select().from(takeoffLines)
      .where(eq(takeoffLines.jobId, jobId))
      .orderBy(takeoffLines.id);
  }

  async getTakeoffLinesByTakeoff(takeoffId: number): Promise<TakeoffLine[]> {
    return db.select().from(takeoffLines)
      .where(eq(takeoffLines.takeoffId, takeoffId))
      .orderBy(takeoffLines.id);
  }

  async createTakeoffLine(line: InsertTakeoffLine): Promise<TakeoffLine> {
    const [result] = await db.insert(takeoffLines).values(line).returning();
    return result;
  }

  async updateTakeoffLine(id: number, data: Partial<InsertTakeoffLine>): Promise<TakeoffLine | undefined> {
    const [result] = await db.update(takeoffLines)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(takeoffLines.id, id))
      .returning();
    return result;
  }

  async deleteTakeoffLine(id: number): Promise<void> {
    await db.delete(takeoffLines).where(eq(takeoffLines.id, id));
  }

  async acceptTakeoffLines(ids: number[], qty: 'ai' | 'user' | 'manual', manualQty?: number): Promise<TakeoffLine[]> {
    const baseUpdate = {
      isAccepted: true,
      source: qty === 'ai' ? 'ai' : qty === 'user' ? 'user' : 'manual',
      updatedAt: new Date(),
    };

    // Update all lines in the batch based on qty source
    if (qty === 'ai') {
      await db.update(takeoffLines)
        .set({
          ...baseUpdate,
          acceptedQty: sql`${takeoffLines.aiQty}`,
        })
        .where(inArray(takeoffLines.id, ids));
    } else if (qty === 'user') {
      await db.update(takeoffLines)
        .set({
          ...baseUpdate,
          acceptedQty: sql`${takeoffLines.userQty}`,
        })
        .where(inArray(takeoffLines.id, ids));
    } else {
      // Manual quantity
      await db.update(takeoffLines)
        .set({
          ...baseUpdate,
          acceptedQty: manualQty,
        })
        .where(inArray(takeoffLines.id, ids));
    }

    // Return updated records
    return db.select().from(takeoffLines)
      .where(inArray(takeoffLines.id, ids))
      .orderBy(takeoffLines.id);
  }

  // ============================================
  // JOB BUDGETS MODULE
  // ============================================

  async getJobBudget(id: number): Promise<JobBudget | undefined> {
    const [result] = await db.select().from(jobBudgets).where(eq(jobBudgets.id, id)).limit(1);
    return result;
  }

  async getJobBudgetByJobId(jobId: string): Promise<JobBudget | undefined> {
    const [result] = await db.select().from(jobBudgets).where(eq(jobBudgets.jobId, jobId)).limit(1);
    return result;
  }

  async getAllJobBudgets(): Promise<JobBudget[]> {
    return db.select().from(jobBudgets).orderBy(desc(jobBudgets.createdAt));
  }

  async createJobBudget(data: InsertJobBudget): Promise<JobBudget> {
    const [result] = await db.insert(jobBudgets).values(data).returning();
    return result;
  }

  async updateJobBudget(id: number, data: Partial<InsertJobBudget>): Promise<JobBudget | undefined> {
    const [result] = await db.update(jobBudgets)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(jobBudgets.id, id))
      .returning();
    return result;
  }

  async deleteJobBudget(id: number): Promise<void> {
    await db.delete(jobBudgets).where(eq(jobBudgets.id, id));
  }

  // ============================================
  // PARAMETER DEFINITIONS MODULE
  // ============================================

  async getParameterDefinition(id: number): Promise<ParameterDefinition | undefined> {
    const [result] = await db.select().from(parameterDefinitions).where(eq(parameterDefinitions.id, id)).limit(1);
    return result;
  }

  async getParameterDefinitionByCode(code: string): Promise<ParameterDefinition | undefined> {
    const [result] = await db.select().from(parameterDefinitions).where(eq(parameterDefinitions.code, code)).limit(1);
    return result;
  }

  async getAllParameterDefinitions(): Promise<ParameterDefinition[]> {
    return db.select().from(parameterDefinitions).orderBy(parameterDefinitions.name);
  }

  async createParameterDefinition(data: InsertParameterDefinition): Promise<ParameterDefinition> {
    const [result] = await db.insert(parameterDefinitions).values(data).returning();
    return result;
  }

  async updateParameterDefinition(id: number, data: Partial<InsertParameterDefinition>): Promise<ParameterDefinition | undefined> {
    const [result] = await db.update(parameterDefinitions)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(parameterDefinitions.id, id))
      .returning();
    return result;
  }

  async deleteParameterDefinition(id: number): Promise<void> {
    await db.delete(parameterVariables).where(eq(parameterVariables.parameterId, id));
    await db.delete(parameterDefinitions).where(eq(parameterDefinitions.id, id));
  }

  // ============================================
  // PARAMETER VARIABLES MODULE
  // ============================================

  async getParameterVariable(id: number): Promise<ParameterVariable | undefined> {
    const [result] = await db.select().from(parameterVariables).where(eq(parameterVariables.id, id)).limit(1);
    return result;
  }

  async getParameterVariablesByParameterId(parameterId: number): Promise<ParameterVariable[]> {
    return db.select().from(parameterVariables)
      .where(eq(parameterVariables.parameterId, parameterId))
      .orderBy(parameterVariables.variableName);
  }

  async createParameterVariable(data: InsertParameterVariable): Promise<ParameterVariable> {
    const [result] = await db.insert(parameterVariables).values(data).returning();
    return result;
  }

  async deleteParameterVariable(id: number): Promise<void> {
    await db.delete(parameterVariables).where(eq(parameterVariables.id, id));
  }

  // ============================================
  // PURCHASE ORDERS MODULE
  // ============================================

  async getPurchaseOrder(id: number): Promise<PurchaseOrder | undefined> {
    const [result] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, id)).limit(1);
    return result;
  }

  async getAllPurchaseOrders(): Promise<PurchaseOrder[]> {
    return db.select().from(purchaseOrders).orderBy(desc(purchaseOrders.createdAt));
  }

  async getPurchaseOrdersByJob(jobId: string): Promise<PurchaseOrder[]> {
    return db.select().from(purchaseOrders)
      .where(eq(purchaseOrders.jobId, jobId))
      .orderBy(desc(purchaseOrders.createdAt));
  }

  async createPurchaseOrder(data: InsertPurchaseOrder): Promise<PurchaseOrder> {
    const poNumber = data.poNumber || await this.generateNextPONumber();
    const [result] = await db.insert(purchaseOrders).values({ ...data, poNumber }).returning();
    return result;
  }

  async updatePurchaseOrder(id: number, data: Partial<InsertPurchaseOrder>): Promise<PurchaseOrder | undefined> {
    const [result] = await db.update(purchaseOrders)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(purchaseOrders.id, id))
      .returning();
    return result;
  }

  async deletePurchaseOrder(id: number): Promise<void> {
    await db.delete(purchaseOrderItems).where(eq(purchaseOrderItems.purchaseOrderId, id));
    await db.delete(purchaseOrders).where(eq(purchaseOrders.id, id));
  }

  async generateNextPONumber(): Promise<string> {
    const [result] = await db.select({ count: count() }).from(purchaseOrders);
    const nextNumber = (result?.count || 0) + 1;
    return `PO-${String(nextNumber).padStart(4, '0')}`;
  }

  // ============================================
  // PURCHASE ORDER ITEMS MODULE
  // ============================================

  async getPurchaseOrderItem(id: number): Promise<PurchaseOrderItem | undefined> {
    const [result] = await db.select().from(purchaseOrderItems).where(eq(purchaseOrderItems.id, id)).limit(1);
    return result;
  }

  async getItemsByPurchaseOrder(purchaseOrderId: number): Promise<PurchaseOrderItem[]> {
    return db.select().from(purchaseOrderItems)
      .where(eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId))
      .orderBy(purchaseOrderItems.id);
  }

  async createPurchaseOrderItem(data: InsertPurchaseOrderItem): Promise<PurchaseOrderItem> {
    const [result] = await db.insert(purchaseOrderItems).values(data).returning();
    return result;
  }

  async updatePurchaseOrderItem(id: number, data: Partial<InsertPurchaseOrderItem>): Promise<PurchaseOrderItem | undefined> {
    const [result] = await db.update(purchaseOrderItems)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(purchaseOrderItems.id, id))
      .returning();
    return result;
  }

  async deletePurchaseOrderItem(id: number): Promise<void> {
    await db.delete(purchaseOrderItems).where(eq(purchaseOrderItems.id, id));
  }

  // ============================================
  // JOB ORDERS MODULE
  // ============================================

  async getJobOrder(id: number): Promise<JobOrder | undefined> {
    const [result] = await db.select().from(jobOrders).where(eq(jobOrders.id, id)).limit(1);
    return result;
  }

  async getAllJobOrders(): Promise<JobOrder[]> {
    return db.select().from(jobOrders).orderBy(desc(jobOrders.createdAt));
  }

  async getJobOrdersByJob(jobId: string): Promise<JobOrder[]> {
    return db.select().from(jobOrders)
      .where(eq(jobOrders.jobId, jobId))
      .orderBy(desc(jobOrders.createdAt));
  }

  async getJobOrdersByEmployee(employeeId: number): Promise<JobOrder[]> {
    return db.select().from(jobOrders)
      .where(eq(jobOrders.assignedToId, employeeId))
      .orderBy(desc(jobOrders.createdAt));
  }

  async getJobOrdersByEmployeeAndDateRange(employeeId: number, startDate: Date, endDate: Date): Promise<JobOrder[]> {
    return db.select().from(jobOrders)
      .where(and(
        eq(jobOrders.assignedToId, employeeId),
        gte(jobOrders.scheduledDate, startDate),
        lte(jobOrders.scheduledDate, endDate)
      ))
      .orderBy(jobOrders.scheduledDate);
  }

  async getJobOrdersByDateRange(startDate: Date, endDate: Date): Promise<JobOrder[]> {
    return db.select().from(jobOrders)
      .where(and(
        gte(jobOrders.scheduledDate, startDate),
        lte(jobOrders.scheduledDate, endDate)
      ))
      .orderBy(jobOrders.scheduledDate);
  }

  async createJobOrder(data: InsertJobOrder): Promise<JobOrder> {
    const orderNumber = data.orderNumber || await this.generateNextJobOrderNumber();
    const [result] = await db.insert(jobOrders).values({ ...data, orderNumber }).returning();
    return result;
  }

  async updateJobOrder(id: number, data: Partial<InsertJobOrder>): Promise<JobOrder | undefined> {
    const [result] = await db.update(jobOrders)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(jobOrders.id, id))
      .returning();
    return result;
  }

  async deleteJobOrder(id: number): Promise<void> {
    await db.delete(jobOrderTasks).where(eq(jobOrderTasks.jobOrderId, id));
    await db.delete(jobOrders).where(eq(jobOrders.id, id));
  }

  async generateNextJobOrderNumber(): Promise<string> {
    const [result] = await db.select({ count: count() }).from(jobOrders);
    const nextNumber = (result?.count || 0) + 1;
    return `WO-${String(nextNumber).padStart(4, '0')}`;
  }

  // ============================================
  // JOB ORDER TASKS MODULE
  // ============================================

  async getJobOrderTask(id: number): Promise<JobOrderTask | undefined> {
    const [result] = await db.select().from(jobOrderTasks).where(eq(jobOrderTasks.id, id)).limit(1);
    return result;
  }

  async getTasksByJobOrder(jobOrderId: number): Promise<JobOrderTask[]> {
    return db.select().from(jobOrderTasks)
      .where(eq(jobOrderTasks.jobOrderId, jobOrderId))
      .orderBy(jobOrderTasks.sortOrder, jobOrderTasks.id);
  }

  async createJobOrderTask(data: InsertJobOrderTask): Promise<JobOrderTask> {
    const [result] = await db.insert(jobOrderTasks).values(data).returning();
    return result;
  }

  async updateJobOrderTask(id: number, data: Partial<InsertJobOrderTask>): Promise<JobOrderTask | undefined> {
    const [result] = await db.update(jobOrderTasks)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(jobOrderTasks.id, id))
      .returning();
    return result;
  }

  async deleteJobOrderTask(id: number): Promise<void> {
    await db.delete(jobOrderTasks).where(eq(jobOrderTasks.id, id));
  }

  // ============================================
  // BUSINESS COSTING MODULE
  // ============================================

  async getBusinessCostingSettings(): Promise<BusinessCostingSettings> {
    const [existing] = await db.select().from(businessCostingSettings).limit(1);
    if (existing) {
      return existing;
    }
    const [created] = await db.insert(businessCostingSettings).values({}).returning();
    return created;
  }

  async updateBusinessCostingSettings(id: number, data: Partial<InsertBusinessCostingSettings>): Promise<BusinessCostingSettings | undefined> {
    const [result] = await db.update(businessCostingSettings)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(businessCostingSettings.id, id))
      .returning();
    return result;
  }

  async getOverheadItems(): Promise<OverheadItem[]> {
    return db.select().from(overheadItems).orderBy(overheadItems.category, overheadItems.name);
  }

  async getOverheadItemById(id: number): Promise<OverheadItem | undefined> {
    const [result] = await db.select().from(overheadItems).where(eq(overheadItems.id, id)).limit(1);
    return result;
  }

  async createOverheadItem(data: InsertOverheadItem): Promise<OverheadItem> {
    const [result] = await db.insert(overheadItems).values(data).returning();
    return result;
  }

  async updateOverheadItem(id: number, data: Partial<InsertOverheadItem>): Promise<OverheadItem | undefined> {
    const [result] = await db.update(overheadItems)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(overheadItems.id, id))
      .returning();
    return result;
  }

  async deleteOverheadItem(id: number): Promise<void> {
    await db.delete(overheadItems).where(eq(overheadItems.id, id));
  }

  // ============================================
  // SCOPE OF WORKS MODULE
  // ============================================

  async getScopeOfWorks(id: number): Promise<ScopeOfWorks | undefined> {
    const [result] = await db.select().from(scopeOfWorks).where(eq(scopeOfWorks.id, id)).limit(1);
    return result;
  }

  async getScopeOfWorksForTakeoff(takeoffId: number): Promise<ScopeOfWorks[]> {
    return db.select().from(scopeOfWorks)
      .where(eq(scopeOfWorks.takeoffId, takeoffId))
      .orderBy(desc(scopeOfWorks.createdAt));
  }

  async getScopeOfWorksForJob(jobId: string): Promise<ScopeOfWorks[]> {
    return db.select().from(scopeOfWorks)
      .where(eq(scopeOfWorks.jobId, jobId))
      .orderBy(desc(scopeOfWorks.createdAt));
  }

  async listScopeOfWorks(): Promise<ScopeOfWorks[]> {
    return db.select().from(scopeOfWorks).orderBy(desc(scopeOfWorks.createdAt));
  }

  async createScopeOfWorks(data: InsertScopeOfWorks): Promise<ScopeOfWorks> {
    const [result] = await db.insert(scopeOfWorks).values(data).returning();
    return result;
  }

  async updateScopeOfWorks(id: number, data: Partial<InsertScopeOfWorks>): Promise<ScopeOfWorks | undefined> {
    const [result] = await db.update(scopeOfWorks)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(scopeOfWorks.id, id))
      .returning();
    return result;
  }

  async deleteScopeOfWorks(id: number): Promise<void> {
    await db.delete(scopeOfWorks).where(eq(scopeOfWorks.id, id));
  }

  // ============================================
  // ALLOWANCE TYPES MODULE
  // ============================================

  async getAllowanceTypes(): Promise<AllowanceType[]> {
    return db.select().from(allowanceTypes).orderBy(allowanceTypes.name);
  }

  async getActiveAllowanceTypes(): Promise<AllowanceType[]> {
    return db.select().from(allowanceTypes)
      .where(eq(allowanceTypes.isActive, true))
      .orderBy(allowanceTypes.name);
  }

  async getAllowanceType(id: number): Promise<AllowanceType | undefined> {
    const [result] = await db.select().from(allowanceTypes).where(eq(allowanceTypes.id, id)).limit(1);
    return result;
  }

  async createAllowanceType(data: InsertAllowanceType): Promise<AllowanceType> {
    const [result] = await db.insert(allowanceTypes).values(data).returning();
    return result;
  }

  async updateAllowanceType(id: number, data: Partial<InsertAllowanceType>): Promise<AllowanceType | undefined> {
    const [result] = await db.update(allowanceTypes)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(allowanceTypes.id, id))
      .returning();
    return result;
  }

  // ============================================
  // EMPLOYEE ALLOWANCES MODULE
  // ============================================

  async getEmployeeAllowances(employeeId: number): Promise<EmployeeAllowance[]> {
    return db.select().from(employeeAllowances)
      .where(eq(employeeAllowances.employeeId, employeeId))
      .orderBy(desc(employeeAllowances.createdAt));
  }

  async getAllEmployeeAllowances(): Promise<EmployeeAllowance[]> {
    return db.select().from(employeeAllowances)
      .orderBy(employeeAllowances.employeeId);
  }

  async createEmployeeAllowance(data: InsertEmployeeAllowance): Promise<EmployeeAllowance> {
    const [result] = await db.insert(employeeAllowances).values(data).returning();
    return result;
  }

  async updateEmployeeAllowance(id: number, data: Partial<InsertEmployeeAllowance>): Promise<EmployeeAllowance | undefined> {
    const [result] = await db.update(employeeAllowances)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(employeeAllowances.id, id))
      .returning();
    return result;
  }

  async deleteEmployeeAllowance(id: number): Promise<void> {
    await db.delete(employeeAllowances).where(eq(employeeAllowances.id, id));
  }

  // ============================================
  // FUEL CARDS MODULE
  // ============================================

  async getFuelCards(): Promise<FuelCard[]> {
    return db.select().from(fuelCards).orderBy(fuelCards.cardNumber);
  }

  async getFuelCard(id: number): Promise<FuelCard | undefined> {
    const [result] = await db.select().from(fuelCards).where(eq(fuelCards.id, id)).limit(1);
    return result;
  }

  async getEmployeeFuelCards(employeeId: number): Promise<FuelCard[]> {
    return db.select().from(fuelCards)
      .where(eq(fuelCards.employeeId, employeeId))
      .orderBy(fuelCards.cardNumber);
  }

  async createFuelCard(data: InsertFuelCard): Promise<FuelCard> {
    const [result] = await db.insert(fuelCards).values(data).returning();
    return result;
  }

  async updateFuelCard(id: number, data: Partial<InsertFuelCard>): Promise<FuelCard | undefined> {
    const [result] = await db.update(fuelCards)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(fuelCards.id, id))
      .returning();
    return result;
  }

  // ============================================
  // FUEL TRANSACTIONS MODULE
  // ============================================

  async getFuelTransactions(filters?: { employeeId?: number; fuelCardId?: number; startDate?: Date; endDate?: Date }): Promise<FuelTransaction[]> {
    let result = await db.select().from(fuelTransactions).orderBy(desc(fuelTransactions.transactionDate));
    
    if (filters?.employeeId) {
      result = result.filter(t => t.employeeId === filters.employeeId);
    }
    if (filters?.fuelCardId) {
      result = result.filter(t => t.fuelCardId === filters.fuelCardId);
    }
    if (filters?.startDate) {
      result = result.filter(t => t.transactionDate >= filters.startDate!);
    }
    if (filters?.endDate) {
      result = result.filter(t => t.transactionDate <= filters.endDate!);
    }
    
    return result;
  }

  async createFuelTransaction(data: InsertFuelTransaction): Promise<FuelTransaction> {
    const [result] = await db.insert(fuelTransactions).values(data).returning();
    return result;
  }

  // ============================================
  // REIMBURSEMENTS MODULE
  // ============================================

  async getReimbursements(filters?: { employeeId?: number; status?: string }): Promise<Reimbursement[]> {
    let result = await db.select().from(reimbursements).orderBy(desc(reimbursements.submittedAt));
    
    if (filters?.employeeId) {
      result = result.filter(r => r.employeeId === filters.employeeId);
    }
    if (filters?.status) {
      result = result.filter(r => r.status === filters.status);
    }
    
    return result;
  }

  async getReimbursement(id: number): Promise<Reimbursement | undefined> {
    const [result] = await db.select().from(reimbursements).where(eq(reimbursements.id, id)).limit(1);
    return result;
  }

  async createReimbursement(data: InsertReimbursement): Promise<Reimbursement> {
    const [result] = await db.insert(reimbursements).values(data).returning();
    return result;
  }

  async updateReimbursement(id: number, data: Partial<InsertReimbursement>): Promise<Reimbursement | undefined> {
    const [result] = await db.update(reimbursements)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(reimbursements.id, id))
      .returning();
    return result;
  }

  // ============================================
  // STRIKE CATEGORIES MODULE
  // ============================================

  async getStrikeCategories(): Promise<StrikeCategory[]> {
    return db.select().from(strikeCategories).orderBy(strikeCategories.name);
  }

  async createStrikeCategory(data: InsertStrikeCategory): Promise<StrikeCategory> {
    const [result] = await db.insert(strikeCategories).values(data).returning();
    return result;
  }

  // ============================================
  // EMPLOYEE STRIKES MODULE
  // ============================================

  async getEmployeeStrikes(employeeId: number): Promise<EmployeeStrike[]> {
    return db.select().from(employeeStrikes)
      .where(eq(employeeStrikes.employeeId, employeeId))
      .orderBy(desc(employeeStrikes.incidentDate));
  }

  async getEmployeeStrike(id: number): Promise<EmployeeStrike | undefined> {
    const [result] = await db.select().from(employeeStrikes).where(eq(employeeStrikes.id, id)).limit(1);
    return result;
  }

  async createEmployeeStrike(data: InsertEmployeeStrike): Promise<EmployeeStrike> {
    const [result] = await db.insert(employeeStrikes).values(data).returning();
    return result;
  }

  async updateEmployeeStrike(id: number, data: Partial<InsertEmployeeStrike>): Promise<EmployeeStrike | undefined> {
    const [result] = await db.update(employeeStrikes)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(employeeStrikes.id, id))
      .returning();
    return result;
  }

  async getActiveStrikesCount(employeeId: number): Promise<number> {
    const now = new Date();
    const strikes = await db.select().from(employeeStrikes)
      .where(eq(employeeStrikes.employeeId, employeeId));
    
    return strikes.filter(s => !s.expiryDate || s.expiryDate > now).length;
  }

  // ============================================
  // JOB DEFECTS MODULE
  // ============================================

  async getJobDefects(filters?: { jobId?: string; status?: string; responsibleEmployeeId?: number }): Promise<JobDefect[]> {
    let result = await db.select().from(jobDefects).orderBy(desc(jobDefects.reportedAt));
    
    if (filters?.jobId) {
      result = result.filter(d => d.jobId === filters.jobId);
    }
    if (filters?.status) {
      result = result.filter(d => d.status === filters.status);
    }
    if (filters?.responsibleEmployeeId) {
      result = result.filter(d => d.responsibleEmployeeId === filters.responsibleEmployeeId);
    }
    
    return result;
  }

  async getJobDefect(id: number): Promise<JobDefect | undefined> {
    const [result] = await db.select().from(jobDefects).where(eq(jobDefects.id, id)).limit(1);
    return result;
  }

  async createJobDefect(data: InsertJobDefect): Promise<JobDefect> {
    const [result] = await db.insert(jobDefects).values(data).returning();
    return result;
  }

  async updateJobDefect(id: number, data: Partial<InsertJobDefect>): Promise<JobDefect | undefined> {
    const [result] = await db.update(jobDefects)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(jobDefects.id, id))
      .returning();
    return result;
  }

  async getEmployeeDefects(employeeId: number): Promise<JobDefect[]> {
    return db.select().from(jobDefects)
      .where(eq(jobDefects.responsibleEmployeeId, employeeId))
      .orderBy(desc(jobDefects.reportedAt));
  }

  async getEmployeeDefectStats(employeeId: number): Promise<{ count: number; totalCost: number; totalHours: number }> {
    const defects = await db.select().from(jobDefects)
      .where(eq(jobDefects.responsibleEmployeeId, employeeId));
    
    return {
      count: defects.length,
      totalCost: defects.reduce((sum, d) => sum + (d.totalCost || 0), 0),
      totalHours: defects.reduce((sum, d) => sum + (d.fixHours || 0), 0),
    };
  }

  // ============================================
  // DEFECT PHOTOS MODULE
  // ============================================

  async getDefectPhotos(defectId: number): Promise<DefectPhoto[]> {
    return db.select().from(defectPhotos)
      .where(eq(defectPhotos.defectId, defectId))
      .orderBy(defectPhotos.sortOrder);
  }

  async createDefectPhoto(data: InsertDefectPhoto): Promise<DefectPhoto> {
    const [result] = await db.insert(defectPhotos).values(data).returning();
    return result;
  }

  async deleteDefectPhoto(id: number): Promise<void> {
    await db.delete(defectPhotos).where(eq(defectPhotos.id, id));
  }

  // ============================================
  // JOB VARIATIONS MODULE
  // ============================================

  async getJobVariations(filters?: { jobId?: string; status?: string }): Promise<JobVariation[]> {
    let query = db.select().from(jobVariations);
    const conditions = [];
    
    if (filters?.jobId) {
      conditions.push(eq(jobVariations.jobId, filters.jobId));
    }
    if (filters?.status) {
      conditions.push(eq(jobVariations.status, filters.status));
    }
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    
    return query.orderBy(desc(jobVariations.createdAt));
  }

  async getJobVariation(id: number): Promise<JobVariation | undefined> {
    const [result] = await db.select().from(jobVariations).where(eq(jobVariations.id, id)).limit(1);
    return result;
  }

  async createJobVariation(data: InsertJobVariation): Promise<JobVariation> {
    const [result] = await db.insert(jobVariations).values(data).returning();
    return result;
  }

  async updateJobVariation(id: number, data: Partial<InsertJobVariation>): Promise<JobVariation | undefined> {
    const [result] = await db.update(jobVariations)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(jobVariations.id, id))
      .returning();
    return result;
  }

  async deleteJobVariation(id: number): Promise<void> {
    await db.delete(jobVariationLineItems).where(eq(jobVariationLineItems.variationId, id));
    await db.delete(jobVariationPhotos).where(eq(jobVariationPhotos.variationId, id));
    await db.delete(jobVariations).where(eq(jobVariations.id, id));
  }

  // ============================================
  // JOB VARIATION LINE ITEMS MODULE
  // ============================================

  async getJobVariationLineItems(variationId: number): Promise<JobVariationLineItem[]> {
    return db.select().from(jobVariationLineItems)
      .where(eq(jobVariationLineItems.variationId, variationId))
      .orderBy(jobVariationLineItems.sortOrder);
  }

  async createJobVariationLineItem(data: InsertJobVariationLineItem): Promise<JobVariationLineItem> {
    const [result] = await db.insert(jobVariationLineItems).values(data).returning();
    return result;
  }

  async deleteJobVariationLineItems(variationId: number): Promise<void> {
    await db.delete(jobVariationLineItems).where(eq(jobVariationLineItems.variationId, variationId));
  }

  // ============================================
  // JOB VARIATION PHOTOS MODULE
  // ============================================

  async getJobVariationPhotos(variationId: number): Promise<JobVariationPhoto[]> {
    return db.select().from(jobVariationPhotos)
      .where(eq(jobVariationPhotos.variationId, variationId))
      .orderBy(jobVariationPhotos.sortOrder);
  }

  async createJobVariationPhoto(data: InsertJobVariationPhoto): Promise<JobVariationPhoto> {
    const [result] = await db.insert(jobVariationPhotos).values(data).returning();
    return result;
  }

  async deleteJobVariationPhoto(id: number): Promise<void> {
    await db.delete(jobVariationPhotos).where(eq(jobVariationPhotos.id, id));
  }

  // ============================================
  // WEEKLY PAYROLL SUMMARY
  // ============================================

  async getWeeklyPayrollSummary(weekStart: Date, weekEnd: Date): Promise<Array<{ 
    employeeId: number; 
    employeeName: string; 
    hourlyRate: number;
    baseHourlyRate: number;
    employmentType: string | null;
    casualLoading: number;
    grossHours: number;
    smokoMinutes: number;
    netHours: number;
    regularHours: number; 
    overtimeHours: number; 
    regularPay: number;
    overtimePay: number;
    travelHours: number; 
    travelPay: number;
    allowances: Record<string, number>; 
    fuelTotal: number; 
    reimbursementsTotal: number;
    hoursWorked: number;
  }>> {
    const REGULAR_HOURS_THRESHOLD = 38; // Standard work week in Australia
    
    const allEmployees = await this.getActiveEmployees();
    const allTimeEntries = await this.getTimeEntries({ startDate: weekStart, endDate: weekEnd });
    const allTravelSegments = await this.getTravelSegments({});
    const allFuelTransactions = await this.getFuelTransactions({ startDate: weekStart, endDate: weekEnd });
    const allReimbursements = await this.getReimbursements({ status: 'approved' });
    const allAllowanceTypes = await this.getAllowanceTypes();
    
    const results: Array<{ 
      employeeId: number; 
      employeeName: string; 
      hourlyRate: number;
      baseHourlyRate: number;
      employmentType: string | null;
      casualLoading: number;
      grossHours: number;
      smokoMinutes: number;
      netHours: number;
      regularHours: number; 
      overtimeHours: number; 
      regularPay: number;
      overtimePay: number;
      travelHours: number; 
      travelPay: number;
      allowances: Record<string, number>; 
      fuelTotal: number; 
      reimbursementsTotal: number;
      hoursWorked: number;
    }> = [];
    
    for (const employee of allEmployees) {
      const employeeTimeEntries = allTimeEntries.filter(te => te.employeeId === employee.id);
      const employeeTravelSegments = allTravelSegments.filter(ts => 
        ts.employeeId === employee.id && 
        ts.startTime >= weekStart && 
        ts.startTime <= weekEnd &&
        ts.status === 'approved'
      );
      const employeeFuelTransactions = allFuelTransactions.filter(ft => ft.employeeId === employee.id);
      const employeeReimbursements = allReimbursements.filter(r => 
        r.employeeId === employee.id &&
        r.submittedAt >= weekStart &&
        r.submittedAt <= weekEnd
      );
      
      // Calculate gross hours and total smoko minutes
      let grossHours = 0;
      let totalSmokoMinutes = 0;
      
      for (const entry of employeeTimeEntries) {
        if (entry.clockIn && entry.clockOut) {
          const hours = (new Date(entry.clockOut).getTime() - new Date(entry.clockIn).getTime()) / (1000 * 60 * 60);
          grossHours += hours;
          totalSmokoMinutes += entry.breakMinutes || 0;
        }
      }
      
      // Calculate net hours (gross hours minus smoko/break time)
      const smokoHours = totalSmokoMinutes / 60;
      const netHours = Math.max(0, grossHours - smokoHours);
      
      // Calculate regular vs overtime hours
      // Regular hours are up to 38 hours, overtime is anything over 38
      const regularHours = Math.min(netHours, REGULAR_HOURS_THRESHOLD);
      const overtimeHours = Math.max(0, netHours - REGULAR_HOURS_THRESHOLD);
      
      let travelHours = 0;
      for (const segment of employeeTravelSegments) {
        if (segment.startTime && segment.endTime) {
          const hours = (new Date(segment.endTime).getTime() - new Date(segment.startTime).getTime()) / (1000 * 60 * 60);
          travelHours += hours;
        }
      }
      
      const employeeAllowances = await this.getEmployeeAllowances(employee.id);
      const allowances: Record<string, number> = {};
      for (const allowance of employeeAllowances) {
        if (allowance.isActive) {
          const allowanceType = allAllowanceTypes.find(at => at.id === allowance.allowanceTypeId);
          if (allowanceType) {
            let amount = 0;
            if (allowance.rateType === 'hourly') {
              // Use net hours for hourly allowances
              amount = allowance.rate * netHours;
            } else if (allowance.rateType === 'daily') {
              amount = allowance.rate * Math.ceil(netHours / 8);
            } else if (allowance.rateType === 'weekly') {
              amount = allowance.rate;
            }
            allowances[allowanceType.name] = amount;
          }
        }
      }
      
      const fuelTotal = employeeFuelTransactions.reduce((sum, ft) => sum + (ft.amount || 0), 0);
      const reimbursementsTotal = employeeReimbursements.reduce((sum, r) => sum + (r.amount || 0), 0);
      
      // Get employee hourly rate and calculate pay
      // Apply casual loading for casual employees
      const baseHourlyRate = employee.hourlyRate || 0;
      const employmentType = employee.employmentType || null;
      const casualLoading = (employmentType === 'casual' && employee.leaveLoadingRate && employee.leaveLoadingRate > 0) 
        ? employee.leaveLoadingRate 
        : 0;
      const hourlyRate = casualLoading > 0 
        ? baseHourlyRate * (1 + casualLoading / 100) 
        : baseHourlyRate;
      
      const OVERTIME_MULTIPLIER = 1.5;
      const regularPay = regularHours * hourlyRate;
      const overtimePay = overtimeHours * hourlyRate * OVERTIME_MULTIPLIER;
      const travelPay = travelHours * hourlyRate; // Travel paid at regular rate
      
      results.push({
        employeeId: employee.id,
        employeeName: `${employee.firstName} ${employee.lastName}`,
        hourlyRate,
        baseHourlyRate,
        employmentType,
        casualLoading,
        grossHours,
        smokoMinutes: totalSmokoMinutes,
        netHours,
        regularHours,
        overtimeHours,
        regularPay,
        overtimePay,
        travelHours,
        travelPay,
        allowances,
        fuelTotal,
        reimbursementsTotal,
        hoursWorked: netHours, // backwards compatibility
      });
    }
    
    return results;
  }

  // ============================================
  // DAILY LOGS MODULE
  // ============================================

  async getDailyLogs(filters?: { jobId?: string; supervisorId?: number; createdById?: number; date?: Date; status?: string }): Promise<DailyLog[]> {
    let query = db.select().from(dailyLogs);
    const conditions = [];
    
    if (filters?.jobId) {
      conditions.push(eq(dailyLogs.jobId, filters.jobId));
    }
    if (filters?.supervisorId) {
      conditions.push(eq(dailyLogs.supervisorId, filters.supervisorId));
    }
    if (filters?.createdById) {
      conditions.push(eq(dailyLogs.createdById, filters.createdById));
    }
    if (filters?.status) {
      conditions.push(eq(dailyLogs.status, filters.status));
    }
    if (filters?.date) {
      const dayStart = new Date(filters.date);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(filters.date);
      dayEnd.setHours(23, 59, 59, 999);
      conditions.push(and(gte(dailyLogs.date, dayStart), lte(dailyLogs.date, dayEnd)));
    }
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    
    return query.orderBy(desc(dailyLogs.date));
  }

  async getDailyLog(id: number): Promise<DailyLog | undefined> {
    const [result] = await db.select().from(dailyLogs).where(eq(dailyLogs.id, id));
    return result;
  }

  async getDailyLogByTimeEntry(timeEntryId: number): Promise<DailyLog | undefined> {
    const [result] = await db.select().from(dailyLogs).where(eq(dailyLogs.timeEntryId, timeEntryId));
    return result;
  }

  async getDailyLogForJobAndDate(jobId: string, date: Date): Promise<DailyLog | undefined> {
    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(date);
    dayEnd.setHours(23, 59, 59, 999);
    
    const [result] = await db.select().from(dailyLogs)
      .where(and(
        eq(dailyLogs.jobId, jobId),
        gte(dailyLogs.date, dayStart),
        lte(dailyLogs.date, dayEnd)
      ));
    return result;
  }

  async createDailyLog(data: InsertDailyLog): Promise<DailyLog> {
    const [result] = await db.insert(dailyLogs).values(data).returning();
    return result;
  }

  async updateDailyLog(id: number, data: Partial<InsertDailyLog>): Promise<DailyLog | undefined> {
    const [result] = await db.update(dailyLogs)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(dailyLogs.id, id))
      .returning();
    return result;
  }

  async deleteDailyLog(id: number): Promise<void> {
    await db.delete(dailyLogPhotos).where(eq(dailyLogPhotos.dailyLogId, id));
    await db.delete(dailyLogs).where(eq(dailyLogs.id, id));
  }

  // ============================================
  // DAILY LOG PHOTOS MODULE
  // ============================================

  async getDailyLogPhotos(dailyLogId: number): Promise<DailyLogPhoto[]> {
    return db.select().from(dailyLogPhotos)
      .where(eq(dailyLogPhotos.dailyLogId, dailyLogId))
      .orderBy(dailyLogPhotos.sortOrder);
  }

  async getDailyLogPhoto(id: number): Promise<DailyLogPhoto | undefined> {
    const [result] = await db.select().from(dailyLogPhotos).where(eq(dailyLogPhotos.id, id));
    return result;
  }

  async createDailyLogPhoto(data: InsertDailyLogPhoto): Promise<DailyLogPhoto> {
    const [result] = await db.insert(dailyLogPhotos).values(data).returning();
    await this.updateDailyLogPhotoCount(data.dailyLogId);
    return result;
  }

  async deleteDailyLogPhoto(id: number): Promise<void> {
    const [photo] = await db.select().from(dailyLogPhotos).where(eq(dailyLogPhotos.id, id));
    if (photo) {
      await db.delete(dailyLogPhotos).where(eq(dailyLogPhotos.id, id));
      await this.updateDailyLogPhotoCount(photo.dailyLogId);
    }
  }

  async updateDailyLogPhotoCount(dailyLogId: number): Promise<void> {
    const photos = await this.getDailyLogPhotos(dailyLogId);
    await db.update(dailyLogs)
      .set({ photosUploaded: photos.length, updatedAt: new Date() })
      .where(eq(dailyLogs.id, dailyLogId));
  }

  // ============================================
  // SWMS TEMPLATES MODULE
  // ============================================

  async getSwmsTemplates(filters?: { taskType?: string; isActive?: boolean }): Promise<SwmsTemplate[]> {
    const conditions = [];
    if (filters?.taskType) conditions.push(eq(swmsTemplates.taskType, filters.taskType));
    if (filters?.isActive !== undefined) conditions.push(eq(swmsTemplates.isActive, filters.isActive));
    
    return db.select().from(swmsTemplates)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(swmsTemplates.name);
  }

  async getSwmsTemplate(id: number): Promise<SwmsTemplate | undefined> {
    const [result] = await db.select().from(swmsTemplates).where(eq(swmsTemplates.id, id));
    return result;
  }

  async createSwmsTemplate(data: InsertSwmsTemplate): Promise<SwmsTemplate> {
    const [result] = await db.insert(swmsTemplates).values(data).returning();
    return result;
  }

  async updateSwmsTemplate(id: number, data: Partial<InsertSwmsTemplate>): Promise<SwmsTemplate | undefined> {
    const [result] = await db.update(swmsTemplates)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(swmsTemplates.id, id))
      .returning();
    return result;
  }

  async deleteSwmsTemplate(id: number): Promise<void> {
    await db.update(swmsTemplates).set({ isActive: false }).where(eq(swmsTemplates.id, id));
  }

  // ============================================
  // JOB SWMS DOCUMENTS MODULE
  // ============================================

  async getJobSwmsDocuments(filters?: { jobId?: string; templateId?: number; status?: string }): Promise<JobSwmsDocument[]> {
    const conditions = [];
    if (filters?.jobId) conditions.push(eq(jobSwmsDocuments.jobId, filters.jobId));
    if (filters?.templateId) conditions.push(eq(jobSwmsDocuments.templateId, filters.templateId));
    if (filters?.status) conditions.push(eq(jobSwmsDocuments.status, filters.status));
    
    return db.select().from(jobSwmsDocuments)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(jobSwmsDocuments.createdAt));
  }

  async getJobSwmsDocument(id: number): Promise<JobSwmsDocument | undefined> {
    const [result] = await db.select().from(jobSwmsDocuments).where(eq(jobSwmsDocuments.id, id));
    return result;
  }

  async getJobSwmsDocumentByJobAndTemplate(jobId: string, templateId: number): Promise<JobSwmsDocument | undefined> {
    const [result] = await db.select().from(jobSwmsDocuments)
      .where(and(
        eq(jobSwmsDocuments.jobId, jobId),
        eq(jobSwmsDocuments.templateId, templateId)
      ));
    return result;
  }

  async getJobSwmsDocumentByToken(token: string): Promise<JobSwmsDocument | undefined> {
    const [result] = await db.select().from(jobSwmsDocuments)
      .where(eq(jobSwmsDocuments.customerAccessToken, token));
    return result;
  }

  async createJobSwmsDocument(data: InsertJobSwmsDocument): Promise<JobSwmsDocument> {
    const [result] = await db.insert(jobSwmsDocuments).values({
      ...data,
      customerAccessToken: randomUUID()
    }).returning();
    return result;
  }

  async updateJobSwmsDocument(id: number, data: Partial<InsertJobSwmsDocument>): Promise<JobSwmsDocument | undefined> {
    const [result] = await db.update(jobSwmsDocuments)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(jobSwmsDocuments.id, id))
      .returning();
    return result;
  }

  // ============================================
  // SWMS SIGNATURES MODULE
  // ============================================

  async getSwmsSignatures(jobSwmsId: number): Promise<SwmsSignature[]> {
    return db.select().from(swmsSignatures)
      .where(eq(swmsSignatures.jobSwmsId, jobSwmsId))
      .orderBy(swmsSignatures.signedAt);
  }

  async getEmployeeSignatureForSwms(jobSwmsId: number, employeeId: number): Promise<SwmsSignature | undefined> {
    const [result] = await db.select().from(swmsSignatures)
      .where(and(
        eq(swmsSignatures.jobSwmsId, jobSwmsId),
        eq(swmsSignatures.employeeId, employeeId)
      ));
    return result;
  }

  async createSwmsSignature(data: InsertSwmsSignature): Promise<SwmsSignature> {
    const [result] = await db.insert(swmsSignatures).values(data).returning();
    
    // Update the job SWMS document signature count and last signed date
    const signatures = await this.getSwmsSignatures(data.jobSwmsId);
    const updateData: Partial<InsertJobSwmsDocument> = {
      signatureCount: signatures.length,
      lastSignedAt: new Date(),
    };
    
    // If this is the first signature, also set firstSignedAt and firstSignedBy
    if (signatures.length === 1) {
      updateData.firstSignedAt = new Date();
      updateData.firstSignedBy = data.employeeId;
      updateData.status = 'active';
    }
    
    await this.updateJobSwmsDocument(data.jobSwmsId, updateData);
    
    return result;
  }

  // ============================================
  // SCOPE BUILDER - QUOTE GROUPS
  // ============================================

  async getQuoteGroups(): Promise<QuoteGroup[]> {
    return db.select().from(quoteGroups)
      .where(eq(quoteGroups.isActive, true))
      .orderBy(quoteGroups.sortOrder);
  }

  async getQuoteGroup(id: number): Promise<QuoteGroup | undefined> {
    const [result] = await db.select().from(quoteGroups)
      .where(eq(quoteGroups.id, id));
    return result;
  }

  async createQuoteGroup(data: InsertQuoteGroup): Promise<QuoteGroup> {
    const [result] = await db.insert(quoteGroups).values(data).returning();
    return result;
  }

  async updateQuoteGroup(id: number, data: Partial<InsertQuoteGroup>): Promise<QuoteGroup> {
    const [result] = await db.update(quoteGroups)
      .set(data)
      .where(eq(quoteGroups.id, id))
      .returning();
    return result;
  }

  async deleteQuoteGroup(id: number): Promise<void> {
    await db.update(quoteGroups)
      .set({ isActive: false })
      .where(eq(quoteGroups.id, id));
  }

  // ============================================
  // SCOPE BUILDER - SCOPE NODES
  // ============================================

  async getScopeNodes(): Promise<ScopeNode[]> {
    return db.select().from(scopeNodes)
      .where(eq(scopeNodes.isActive, true))
      .orderBy(scopeNodes.sortOrder);
  }

  async getScopeNode(id: number): Promise<ScopeNode | undefined> {
    const [result] = await db.select().from(scopeNodes)
      .where(eq(scopeNodes.id, id));
    return result;
  }

  async getScopeNodesByParent(parentId: number | null): Promise<ScopeNode[]> {
    if (parentId === null) {
      return db.select().from(scopeNodes)
        .where(and(
          isNull(scopeNodes.parentId),
          eq(scopeNodes.isActive, true)
        ))
        .orderBy(scopeNodes.sortOrder);
    }
    return db.select().from(scopeNodes)
      .where(and(
        eq(scopeNodes.parentId, parentId),
        eq(scopeNodes.isActive, true)
      ))
      .orderBy(scopeNodes.sortOrder);
  }

  async getScopeNodeTree(): Promise<ScopeNode[]> {
    return db.select().from(scopeNodes)
      .where(eq(scopeNodes.isActive, true))
      .orderBy(scopeNodes.sortOrder);
  }

  async createScopeNode(data: InsertScopeNode): Promise<ScopeNode> {
    const [result] = await db.insert(scopeNodes).values(data).returning();
    return result;
  }

  async updateScopeNode(id: number, data: Partial<InsertScopeNode>): Promise<ScopeNode> {
    const [result] = await db.update(scopeNodes)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(scopeNodes.id, id))
      .returning();
    return result;
  }

  async deleteScopeNode(id: number): Promise<void> {
    await db.update(scopeNodes)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(scopeNodes.id, id));
  }

  // ============================================
  // SCOPE BUILDER - SCOPE OUTPUTS
  // ============================================

  async getScopeOutputsByNode(nodeId: number): Promise<ScopeOutput[]> {
    return db.select().from(scopeOutputs)
      .where(eq(scopeOutputs.nodeId, nodeId))
      .orderBy(scopeOutputs.id);
  }

  async createScopeOutput(data: InsertScopeOutput): Promise<ScopeOutput> {
    const [result] = await db.insert(scopeOutputs).values(data).returning();
    return result;
  }

  async updateScopeOutput(id: number, data: Partial<InsertScopeOutput>): Promise<ScopeOutput> {
    const [result] = await db.update(scopeOutputs)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(scopeOutputs.id, id))
      .returning();
    return result;
  }

  async deleteScopeOutput(id: number): Promise<void> {
    await db.delete(scopeOutputs).where(eq(scopeOutputs.id, id));
  }

  // ============================================
  // SCOPE BUILDER - QUOTE SCOPE SELECTIONS
  // ============================================

  async getQuoteScopeSelections(quoteId: number): Promise<QuoteScopeSelection[]> {
    return db.select().from(quoteScopeSelections)
      .where(eq(quoteScopeSelections.quoteId, quoteId))
      .orderBy(quoteScopeSelections.id);
  }

  async createQuoteScopeSelection(data: InsertQuoteScopeSelection): Promise<QuoteScopeSelection> {
    const [result] = await db.insert(quoteScopeSelections).values(data).returning();
    return result;
  }

  async updateQuoteScopeSelection(id: number, data: Partial<InsertQuoteScopeSelection>): Promise<QuoteScopeSelection> {
    const [result] = await db.update(quoteScopeSelections)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(quoteScopeSelections.id, id))
      .returning();
    return result;
  }

  async deleteQuoteScopeSelection(id: number): Promise<void> {
    await db.delete(quoteScopeSelections).where(eq(quoteScopeSelections.id, id));
  }

  async deleteQuoteScopeSelectionsByQuote(quoteId: number): Promise<void> {
    await db.delete(quoteScopeSelections).where(eq(quoteScopeSelections.quoteId, quoteId));
  }

  // ============================================
  // SCHEDULE ASSIGNMENTS
  // ============================================

  async getScheduleAssignments(params: { startDate?: string; endDate?: string; employeeId?: number }): Promise<ScheduleAssignment[]> {
    const conditions = [];
    
    if (params.employeeId) {
      conditions.push(eq(scheduleAssignments.employeeId, params.employeeId));
    }
    
    // For multi-day assignments, we need to find assignments that overlap with the query range
    // Two cases:
    // 1. Single-day assignment (endDate IS NULL): assignedDate must be within [queryStart, queryEnd]
    // 2. Multi-day assignment (endDate IS NOT NULL): assignment range must overlap with query range
    //    Overlap condition: assignedDate <= queryEnd AND endDate >= queryStart
    if (params.startDate && params.endDate) {
      conditions.push(
        or(
          // Case 1: Single-day assignment within range
          and(
            isNull(scheduleAssignments.endDate),
            gte(scheduleAssignments.assignedDate, params.startDate),
            lte(scheduleAssignments.assignedDate, params.endDate)
          ),
          // Case 2: Multi-day assignment overlaps with range
          and(
            isNotNull(scheduleAssignments.endDate),
            lte(scheduleAssignments.assignedDate, params.endDate),
            gte(scheduleAssignments.endDate, params.startDate)
          )
        )
      );
    } else if (params.startDate) {
      // Only start date provided
      conditions.push(
        or(
          // Single-day on or after startDate
          and(
            isNull(scheduleAssignments.endDate),
            gte(scheduleAssignments.assignedDate, params.startDate)
          ),
          // Multi-day that extends into or past startDate
          and(
            isNotNull(scheduleAssignments.endDate),
            gte(scheduleAssignments.endDate, params.startDate)
          )
        )
      );
    } else if (params.endDate) {
      // Only end date provided
      conditions.push(lte(scheduleAssignments.assignedDate, params.endDate));
    }
    
    if (conditions.length > 0) {
      return db.select().from(scheduleAssignments)
        .where(and(...conditions))
        .orderBy(scheduleAssignments.assignedDate, scheduleAssignments.displayOrder);
    }
    
    return db.select().from(scheduleAssignments)
      .orderBy(scheduleAssignments.assignedDate, scheduleAssignments.displayOrder);
  }

  async createScheduleAssignment(data: InsertScheduleAssignment): Promise<ScheduleAssignment> {
    const [result] = await db.insert(scheduleAssignments).values(data).returning();
    return result;
  }

  async updateScheduleAssignment(id: number, data: Partial<InsertScheduleAssignment>): Promise<ScheduleAssignment | null> {
    const [result] = await db.update(scheduleAssignments)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(scheduleAssignments.id, id))
      .returning();
    return result || null;
  }

  async deleteScheduleAssignment(id: number): Promise<void> {
    await db.delete(scheduleAssignments).where(eq(scheduleAssignments.id, id));
  }

  // ============================================
  // JOB TASK TEMPLATES
  // ============================================

  async getJobTaskTemplates(activeOnly: boolean = true): Promise<JobTaskTemplate[]> {
    if (activeOnly) {
      return db.select().from(jobTaskTemplates)
        .where(eq(jobTaskTemplates.isActive, true))
        .orderBy(jobTaskTemplates.sortOrder, jobTaskTemplates.name);
    }
    return db.select().from(jobTaskTemplates)
      .orderBy(jobTaskTemplates.sortOrder, jobTaskTemplates.name);
  }

  async getJobTaskTemplate(id: number): Promise<JobTaskTemplate | undefined> {
    const [result] = await db.select().from(jobTaskTemplates).where(eq(jobTaskTemplates.id, id));
    return result;
  }

  async createJobTaskTemplate(data: InsertJobTaskTemplate): Promise<JobTaskTemplate> {
    const [result] = await db.insert(jobTaskTemplates).values(data).returning();
    return result;
  }

  async updateJobTaskTemplate(id: number, data: Partial<InsertJobTaskTemplate>): Promise<JobTaskTemplate | undefined> {
    const [result] = await db.update(jobTaskTemplates)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(jobTaskTemplates.id, id))
      .returning();
    return result;
  }

  async deleteJobTaskTemplate(id: number): Promise<void> {
    await db.delete(jobTaskTemplates).where(eq(jobTaskTemplates.id, id));
  }

  // ============================================
  // JOB TASKS
  // ============================================

  async getJobTasks(jobId?: string): Promise<JobTask[]> {
    if (jobId) {
      return db.select().from(jobTasks)
        .where(eq(jobTasks.jobId, jobId))
        .orderBy(jobTasks.sortOrder, jobTasks.name);
    }
    return db.select().from(jobTasks)
      .orderBy(jobTasks.jobName, jobTasks.sortOrder, jobTasks.name);
  }

  async getJobTask(id: number): Promise<JobTask | undefined> {
    const [result] = await db.select().from(jobTasks).where(eq(jobTasks.id, id));
    return result;
  }

  async getUnscheduledTasks(): Promise<JobTask[]> {
    return db.select().from(jobTasks)
      .where(and(
        eq(jobTasks.status, "not_started"),
        isNull(jobTasks.scheduledStartDate)
      ))
      .orderBy(jobTasks.jobName, jobTasks.sortOrder, jobTasks.name);
  }

  async createJobTask(data: InsertJobTask): Promise<JobTask> {
    const [result] = await db.insert(jobTasks).values(data).returning();
    return result;
  }

  async updateJobTask(id: number, data: Partial<InsertJobTask>): Promise<JobTask | undefined> {
    const [result] = await db.update(jobTasks)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(jobTasks.id, id))
      .returning();
    return result;
  }

  async deleteJobTask(id: number): Promise<void> {
    await db.delete(jobTasks).where(eq(jobTasks.id, id));
  }

  async createJobTasksFromTemplates(jobId: string, jobName: string): Promise<JobTask[]> {
    const templates = await this.getJobTaskTemplates(true);
    if (templates.length === 0) return [];
    
    const tasksToCreate = templates.map((template, index) => ({
      jobId,
      jobName,
      templateId: template.id,
      name: template.name,
      description: template.description,
      taskType: template.taskType,
      estimatedHours: template.estimatedHours,
      estimatedDays: template.estimatedDays,
      sortOrder: index,
      status: "not_started" as const,
    }));
    
    const results = await db.insert(jobTasks).values(tasksToCreate).returning();
    return results;
  }

  // ============================================
  // MATERIALS CATALOG - CATEGORIES
  // ============================================

  async getMaterialCategories(): Promise<MaterialCategory[]> {
    return db.select().from(materialCategories).orderBy(materialCategories.sortOrder, materialCategories.name);
  }

  async getMaterialCategoryById(id: number): Promise<MaterialCategory | undefined> {
    const [result] = await db.select().from(materialCategories).where(eq(materialCategories.id, id));
    return result;
  }

  async createMaterialCategory(data: InsertMaterialCategory): Promise<MaterialCategory> {
    const [result] = await db.insert(materialCategories).values(data).returning();
    return result;
  }

  async updateMaterialCategory(id: number, data: Partial<InsertMaterialCategory>): Promise<MaterialCategory | undefined> {
    const [result] = await db.update(materialCategories)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(materialCategories.id, id))
      .returning();
    return result;
  }

  async deleteMaterialCategory(id: number): Promise<void> {
    await db.delete(materialCategories).where(eq(materialCategories.id, id));
  }

  // ============================================
  // MATERIALS CATALOG - ITEMS
  // ============================================

  async getMaterialsCatalog(options?: { category?: string; costCode?: string; search?: string }): Promise<MaterialCatalogItem[]> {
    const conditions = [];
    
    if (options?.category) {
      conditions.push(eq(materialsCatalog.category, options.category));
    }
    
    if (options?.costCode) {
      conditions.push(eq(materialsCatalog.costCode, options.costCode));
    }
    
    if (options?.search) {
      const searchTerm = `%${options.search}%`;
      conditions.push(
        or(
          like(materialsCatalog.name, searchTerm),
          like(materialsCatalog.description, searchTerm),
          like(materialsCatalog.costCode, searchTerm)
        )
      );
    }
    
    if (conditions.length > 0) {
      return db.select().from(materialsCatalog)
        .where(and(...conditions))
        .orderBy(materialsCatalog.costCode, materialsCatalog.name);
    }
    
    return db.select().from(materialsCatalog).orderBy(materialsCatalog.costCode, materialsCatalog.name);
  }

  async getMaterialById(id: number): Promise<MaterialCatalogItem | undefined> {
    const [result] = await db.select().from(materialsCatalog).where(eq(materialsCatalog.id, id));
    return result;
  }

  async createMaterial(data: InsertMaterialCatalogItem): Promise<MaterialCatalogItem> {
    const [result] = await db.insert(materialsCatalog).values(data).returning();
    return result;
  }

  async updateMaterial(id: number, data: Partial<InsertMaterialCatalogItem>): Promise<MaterialCatalogItem | undefined> {
    const [result] = await db.update(materialsCatalog)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(materialsCatalog.id, id))
      .returning();
    return result;
  }

  async deleteMaterial(id: number): Promise<void> {
    await db.delete(materialsCatalog).where(eq(materialsCatalog.id, id));
  }

  async bulkUpdateMaterialPrices(categoryName: string | null, markupPct: number): Promise<number> {
    let result;
    if (categoryName) {
      result = await db.update(materialsCatalog)
        .set({ priceMarkupPct: markupPct, updatedAt: new Date() })
        .where(eq(materialsCatalog.category, categoryName))
        .returning();
    } else {
      result = await db.update(materialsCatalog)
        .set({ priceMarkupPct: markupPct, updatedAt: new Date() })
        .returning();
    }
    return result.length;
  }

  async importMaterialsFromCSV(items: InsertMaterialCatalogItem[]): Promise<MaterialCatalogItem[]> {
    if (items.length === 0) return [];
    const results = await db.insert(materialsCatalog).values(items).returning();
    return results;
  }

  // ============================================
  // MATERIALS CATALOG - PRICE HISTORY
  // ============================================

  async getPriceAdjustmentHistory(limit?: number): Promise<PriceAdjustmentHistory[]> {
    const query = db.select().from(priceAdjustmentHistory).orderBy(desc(priceAdjustmentHistory.createdAt));
    if (limit) {
      return query.limit(limit);
    }
    return query;
  }

  async recordPriceAdjustment(data: InsertPriceAdjustmentHistory): Promise<PriceAdjustmentHistory> {
    const [result] = await db.insert(priceAdjustmentHistory).values(data).returning();
    return result;
  }

  // ============================================
  // QUOTING PARAMETERS
  // ============================================

  async getQuotingParameters(section?: string): Promise<QuotingParameter[]> {
    if (section) {
      return db.select().from(quotingParameters)
        .where(eq(quotingParameters.section, section))
        .orderBy(quotingParameters.section, quotingParameters.sortOrder, quotingParameters.name);
    }
    return db.select().from(quotingParameters)
      .orderBy(quotingParameters.section, quotingParameters.sortOrder, quotingParameters.name);
  }

  async getQuotingParameterById(id: number): Promise<QuotingParameter | undefined> {
    const [result] = await db.select().from(quotingParameters).where(eq(quotingParameters.id, id));
    return result;
  }

  async createQuotingParameter(data: InsertQuotingParameter): Promise<QuotingParameter> {
    const [result] = await db.insert(quotingParameters).values(data).returning();
    return result;
  }

  async updateQuotingParameter(id: number, data: Partial<InsertQuotingParameter>): Promise<QuotingParameter | undefined> {
    const [result] = await db.update(quotingParameters)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(quotingParameters.id, id))
      .returning();
    return result;
  }

  async deleteQuotingParameter(id: number): Promise<void> {
    await db.delete(quotingParameters).where(eq(quotingParameters.id, id));
  }

  async importQuotingParameters(items: InsertQuotingParameter[]): Promise<QuotingParameter[]> {
    if (items.length === 0) return [];
    const results = await db.insert(quotingParameters).values(items).returning();
    return results;
  }

  // ============================================
  // COST GROUPS
  // ============================================

  async getCostGroups(): Promise<CostGroup[]> {
    return db.select().from(costGroups)
      .orderBy(costGroups.path, costGroups.sortOrder, costGroups.name);
  }

  async getCostGroupById(id: number): Promise<CostGroup | undefined> {
    const [result] = await db.select().from(costGroups).where(eq(costGroups.id, id));
    return result;
  }

  async createCostGroup(data: InsertCostGroup): Promise<CostGroup> {
    const [result] = await db.insert(costGroups).values(data).returning();
    return result;
  }

  async updateCostGroup(id: number, data: Partial<InsertCostGroup>): Promise<CostGroup | undefined> {
    const [result] = await db.update(costGroups)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(costGroups.id, id))
      .returning();
    return result;
  }

  async deleteCostGroup(id: number): Promise<void> {
    await db.delete(costGroups).where(eq(costGroups.id, id));
  }

  // ============================================
  // QUOTE CATALOG ITEMS
  // ============================================

  async getQuoteCatalogItems(costGroupId?: number): Promise<QuoteCatalogItem[]> {
    if (costGroupId) {
      return db.select().from(quoteCatalogItems)
        .where(eq(quoteCatalogItems.costGroupId, costGroupId))
        .orderBy(quoteCatalogItems.costGroupPath, quoteCatalogItems.sortOrder, quoteCatalogItems.name);
    }
    return db.select().from(quoteCatalogItems)
      .orderBy(quoteCatalogItems.costGroupPath, quoteCatalogItems.sortOrder, quoteCatalogItems.name);
  }

  async getQuoteCatalogItemById(id: number): Promise<QuoteCatalogItem | undefined> {
    const [result] = await db.select().from(quoteCatalogItems).where(eq(quoteCatalogItems.id, id));
    return result;
  }

  async createQuoteCatalogItem(data: InsertQuoteCatalogItem): Promise<QuoteCatalogItem> {
    const [result] = await db.insert(quoteCatalogItems).values(data).returning();
    return result;
  }

  async updateQuoteCatalogItem(id: number, data: Partial<InsertQuoteCatalogItem>): Promise<QuoteCatalogItem | undefined> {
    const [result] = await db.update(quoteCatalogItems)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(quoteCatalogItems.id, id))
      .returning();
    return result;
  }

  async deleteQuoteCatalogItem(id: number): Promise<void> {
    await db.delete(quoteCatalogItems).where(eq(quoteCatalogItems.id, id));
  }

  async importQuoteCatalog(items: InsertQuoteCatalogItem[]): Promise<QuoteCatalogItem[]> {
    if (items.length === 0) return [];
    const results = await db.insert(quoteCatalogItems).values(items).returning();
    return results;
  }

  async getCostGroupByPath(path: string): Promise<CostGroup | undefined> {
    const [result] = await db.select().from(costGroups).where(eq(costGroups.path, path));
    return result;
  }

  async getOrCreateCostGroupByPath(path: string, templateId?: string, templateName?: string): Promise<CostGroup> {
    const existing = await this.getCostGroupByPath(path);
    if (existing) return existing;

    const parts = path.split(";").map(p => p.trim());
    const name = parts[parts.length - 1];
    
    let parentId: number | null = null;
    if (parts.length > 1) {
      const parentPath = parts.slice(0, -1).join("; ");
      const parent = await this.getOrCreateCostGroupByPath(parentPath, templateId, templateName);
      parentId = parent.id;
    }

    const [result] = await db.insert(costGroups).values({
      path,
      name,
      parentId,
      templateId,
      templateName,
    }).returning();
    
    return result;
  }

  async clearCostGroups(): Promise<void> {
    await db.delete(costGroups);
  }

  async clearQuoteCatalogItems(): Promise<void> {
    await db.delete(quoteCatalogItems);
  }

  async clearQuotingParameters(): Promise<void> {
    await db.delete(quotingParameters);
  }

  // ============================================
  // AI DATA IMPORT
  // ============================================

  async createImportBatch(batch: InsertImportBatch): Promise<ImportBatch> {
    const [result] = await db.insert(importBatches).values(batch).returning();
    return result;
  }

  async getImportBatch(id: number): Promise<ImportBatch | undefined> {
    const [result] = await db.select().from(importBatches).where(eq(importBatches.id, id));
    return result;
  }

  async getImportBatches(): Promise<ImportBatch[]> {
    return db.select().from(importBatches).orderBy(desc(importBatches.createdAt));
  }

  async updateImportBatch(id: number, data: Partial<ImportBatch>): Promise<ImportBatch | undefined> {
    const [result] = await db.update(importBatches)
      .set(data)
      .where(eq(importBatches.id, id))
      .returning();
    return result;
  }

  async deleteImportBatch(id: number): Promise<void> {
    await db.delete(importItems).where(eq(importItems.batchId, id));
    await db.delete(importBatches).where(eq(importBatches.id, id));
  }

  async createImportItem(item: InsertImportItem): Promise<ImportItem> {
    const [result] = await db.insert(importItems).values(item).returning();
    return result;
  }

  async getImportItems(batchId: number): Promise<ImportItem[]> {
    return db.select().from(importItems)
      .where(eq(importItems.batchId, batchId))
      .orderBy(importItems.groupName, importItems.id);
  }

  async getImportItemsByGroup(batchId: number, groupName: string): Promise<ImportItem[]> {
    return db.select().from(importItems)
      .where(and(
        eq(importItems.batchId, batchId),
        eq(importItems.groupName, groupName)
      ))
      .orderBy(importItems.id);
  }

  async updateImportItem(id: number, data: Partial<ImportItem>): Promise<ImportItem | undefined> {
    const [result] = await db.update(importItems)
      .set(data)
      .where(eq(importItems.id, id))
      .returning();
    return result;
  }

  async updateImportItemsByGroup(batchId: number, groupName: string, data: Partial<ImportItem>): Promise<void> {
    await db.update(importItems)
      .set(data)
      .where(and(
        eq(importItems.batchId, batchId),
        eq(importItems.groupName, groupName)
      ));
  }

  // ============================================
  // LEAVE REQUESTS
  // ============================================

  async getLeaveRequests(employeeId?: number): Promise<LeaveRequest[]> {
    if (employeeId) {
      return db.select().from(leaveRequests)
        .where(eq(leaveRequests.employeeId, employeeId))
        .orderBy(desc(leaveRequests.createdAt));
    }
    return db.select().from(leaveRequests).orderBy(desc(leaveRequests.createdAt));
  }

  async getLeaveRequest(id: number): Promise<LeaveRequest | undefined> {
    const [result] = await db.select().from(leaveRequests).where(eq(leaveRequests.id, id));
    return result;
  }

  async createLeaveRequest(data: InsertLeaveRequest): Promise<LeaveRequest> {
    const [result] = await db.insert(leaveRequests).values(data).returning();
    return result;
  }

  async updateLeaveRequest(id: number, data: Partial<InsertLeaveRequest>): Promise<LeaveRequest | undefined> {
    const [result] = await db.update(leaveRequests)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(leaveRequests.id, id))
      .returning();
    return result;
  }

  async deleteLeaveRequest(id: number): Promise<void> {
    await db.delete(leaveRequests).where(eq(leaveRequests.id, id));
  }

  // ============================================
  // JOB COMPLETION CONFIRMATIONS
  // ============================================

  async createJobCompletionConfirmation(data: InsertJobCompletionConfirmation): Promise<JobCompletionConfirmation> {
    const [result] = await db.insert(jobCompletionConfirmations).values(data).returning();
    return result;
  }

  async getJobCompletionConfirmations(jobId: string): Promise<JobCompletionConfirmation[]> {
    return db.select().from(jobCompletionConfirmations)
      .where(eq(jobCompletionConfirmations.jobId, jobId))
      .orderBy(desc(jobCompletionConfirmations.confirmedAt));
  }

  async isLastScheduledDayForJob(jobId: string, todayDate: string): Promise<boolean> {
    const assignments = await db.select().from(scheduleAssignments)
      .where(eq(scheduleAssignments.jobId, jobId));
    
    for (const assignment of assignments) {
      if (assignment.endDate && assignment.endDate === todayDate) {
        return true;
      }
      if (!assignment.endDate && assignment.assignedDate === todayDate) {
        return true;
      }
    }
    
    return false;
  }

  // ============================================
  // ACTIVITY EVENTS (LIVE FEED)
  // ============================================

  async getActivityEvents(limit: number = 20): Promise<ActivityEvent[]> {
    return db.select().from(activityEvents)
      .orderBy(desc(activityEvents.createdAt))
      .limit(limit);
  }

  async createActivityEvent(data: InsertActivityEvent): Promise<ActivityEvent> {
    const [result] = await db.insert(activityEvents).values(data).returning();
    return result;
  }

  // ============================================
  // SCHEDULING SUGGESTIONS
  // ============================================

  async getSchedulingSuggestions(status?: string): Promise<SchedulingSuggestion[]> {
    if (status) {
      return db.select().from(schedulingSuggestions)
        .where(eq(schedulingSuggestions.status, status))
        .orderBy(desc(schedulingSuggestions.createdAt));
    }
    return db.select().from(schedulingSuggestions).orderBy(desc(schedulingSuggestions.createdAt));
  }

  async getSchedulingSuggestion(id: number): Promise<SchedulingSuggestion | undefined> {
    const [result] = await db.select().from(schedulingSuggestions).where(eq(schedulingSuggestions.id, id));
    return result;
  }

  async createSchedulingSuggestion(data: InsertSchedulingSuggestion): Promise<SchedulingSuggestion> {
    const [result] = await db.insert(schedulingSuggestions).values(data).returning();
    return result;
  }

  async updateSchedulingSuggestion(id: number, data: Partial<InsertSchedulingSuggestion>): Promise<SchedulingSuggestion | undefined> {
    const [result] = await db.update(schedulingSuggestions)
      .set(data)
      .where(eq(schedulingSuggestions.id, id))
      .returning();
    return result;
  }

  async getPendingSchedulingSuggestionsCount(): Promise<number> {
    const [result] = await db.select({ count: count() })
      .from(schedulingSuggestions)
      .where(eq(schedulingSuggestions.status, "pending"));
    return result?.count || 0;
  }

  // ============================================
  // LABOR RATES
  // ============================================

  async getLaborRates(options?: { isActive?: boolean }): Promise<LaborRate[]> {
    if (options?.isActive !== undefined) {
      return db.select().from(laborRates)
        .where(eq(laborRates.isActive, options.isActive))
        .orderBy(laborRates.laborType);
    }
    return db.select().from(laborRates).orderBy(laborRates.laborType);
  }

  async getLaborRateById(id: number): Promise<LaborRate | undefined> {
    const [result] = await db.select().from(laborRates).where(eq(laborRates.id, id));
    return result;
  }

  async getDefaultLaborRate(): Promise<LaborRate | undefined> {
    const [result] = await db.select().from(laborRates)
      .where(and(eq(laborRates.isDefault, true), eq(laborRates.isActive, true)));
    return result;
  }

  async getLaborRateByCostGroupPath(costGroupPath: string): Promise<LaborRate | undefined> {
    const [result] = await db.select().from(laborRates)
      .where(and(
        eq(laborRates.costGroupPath, costGroupPath),
        eq(laborRates.isActive, true)
      ));
    return result;
  }

  async createLaborRate(data: InsertLaborRate): Promise<LaborRate> {
    // If this is being set as default, unset any existing defaults
    if (data.isDefault) {
      await db.update(laborRates).set({ isDefault: false }).where(eq(laborRates.isDefault, true));
    }
    const [result] = await db.insert(laborRates).values(data).returning();
    return result;
  }

  async updateLaborRate(id: number, data: Partial<InsertLaborRate>): Promise<LaborRate | undefined> {
    // If setting this as default, unset any existing defaults
    if (data.isDefault) {
      await db.update(laborRates).set({ isDefault: false }).where(eq(laborRates.isDefault, true));
    }
    const [result] = await db.update(laborRates)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(laborRates.id, id))
      .returning();
    return result;
  }

  async deleteLaborRate(id: number): Promise<void> {
    await db.delete(laborRates).where(eq(laborRates.id, id));
  }

  async importLaborRates(items: InsertLaborRate[]): Promise<LaborRate[]> {
    if (items.length === 0) return [];
    const results = await db.insert(laborRates).values(items).returning();
    return results;
  }

  // ============================================================================
  // TAKEOFF ITEMS & SHAPES (Phase 1 JobTread-style refactor)
  // ============================================================================

  // --- TAKEOFF ITEMS ---

  async getTakeoffItems(takeoffId: number): Promise<TakeoffItem[]> {
    return db.select().from(takeoffItems)
      .where(eq(takeoffItems.takeoffId, takeoffId))
      .orderBy(takeoffItems.sortOrder, takeoffItems.id);
  }

  async getTakeoffItemById(id: number): Promise<TakeoffItem | undefined> {
    const [result] = await db.select().from(takeoffItems).where(eq(takeoffItems.id, id)).limit(1);
    return result;
  }

  async createTakeoffItem(data: InsertTakeoffItem): Promise<TakeoffItem> {
    const [result] = await db.insert(takeoffItems).values(data).returning();
    return result;
  }

  async updateTakeoffItem(id: number, data: Partial<InsertTakeoffItem>): Promise<TakeoffItem | undefined> {
    const [result] = await db.update(takeoffItems)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(takeoffItems.id, id))
      .returning();
    return result;
  }

  async deleteTakeoffItem(id: number): Promise<void> {
    // Shapes are cascade deleted via FK constraint
    await db.delete(takeoffItems).where(eq(takeoffItems.id, id));
  }

  // Find or create an item based on grouping key (level, room, category, itemType, unit, name)
  async findOrCreateTakeoffItem(
    takeoffId: number,
    groupKey: {
      level?: string | null;
      room?: string | null;
      category?: string | null;
      itemType?: string | null;
      unit: string;
      name: string;
      color?: string | null;
    }
  ): Promise<TakeoffItem> {
    // Look for existing item with same grouping
    const conditions = [eq(takeoffItems.takeoffId, takeoffId)];
    
    // Match on all group fields - treat null and undefined the same
    if (groupKey.level) {
      conditions.push(eq(takeoffItems.level, groupKey.level));
    } else {
      conditions.push(isNull(takeoffItems.level));
    }
    
    if (groupKey.room) {
      conditions.push(eq(takeoffItems.room, groupKey.room));
    } else {
      conditions.push(isNull(takeoffItems.room));
    }
    
    if (groupKey.category) {
      conditions.push(eq(takeoffItems.category, groupKey.category));
    } else {
      conditions.push(isNull(takeoffItems.category));
    }
    
    if (groupKey.itemType) {
      conditions.push(eq(takeoffItems.itemType, groupKey.itemType));
    } else {
      conditions.push(isNull(takeoffItems.itemType));
    }
    
    conditions.push(eq(takeoffItems.unit, groupKey.unit));
    conditions.push(eq(takeoffItems.name, groupKey.name));
    
    const [existing] = await db.select().from(takeoffItems)
      .where(and(...conditions))
      .limit(1);
    
    if (existing) {
      return existing;
    }
    
    // Create new item
    const [newItem] = await db.insert(takeoffItems).values({
      takeoffId,
      level: groupKey.level || null,
      room: groupKey.room || null,
      category: groupKey.category || null,
      itemType: groupKey.itemType || null,
      unit: groupKey.unit,
      name: groupKey.name,
      color: groupKey.color || null,
      totalQuantity: 0,
    }).returning();
    
    return newItem;
  }

  // Recalculate item total from all linked shapes
  async recalculateTakeoffItemTotal(itemId: number): Promise<TakeoffItem | undefined> {
    // Sum all shapes' calculatedValue for this item
    const [sumResult] = await db.select({
      total: sql<number>`COALESCE(SUM(${takeoffShapes.calculatedValue}), 0)`
    }).from(takeoffShapes).where(eq(takeoffShapes.itemId, itemId));
    
    const total = sumResult?.total ?? 0;
    
    // Update the item's totalQuantity
    const [updated] = await db.update(takeoffItems)
      .set({ totalQuantity: total, updatedAt: new Date() })
      .where(eq(takeoffItems.id, itemId))
      .returning();
    
    // V2: Sync to linked scope item if exists
    if (updated?.scopeItemId) {
      await db.update(scopeItems)
        .set({ validatedQuantity: total, updatedAt: new Date() })
        .where(eq(scopeItems.id, updated.scopeItemId));
      console.log(`[TakeoffScopeLink] Auto-synced scope item ${updated.scopeItemId} quantity to ${total}`);
    }
    
    return updated;
  }

  // --- TAKEOFF SHAPES ---

  async getTakeoffShapes(itemId: number): Promise<TakeoffShape[]> {
    return db.select().from(takeoffShapes)
      .where(eq(takeoffShapes.itemId, itemId))
      .orderBy(takeoffShapes.id);
  }

  async getTakeoffShapesByPage(pageId: number): Promise<TakeoffShape[]> {
    return db.select().from(takeoffShapes)
      .where(eq(takeoffShapes.pageId, pageId))
      .orderBy(takeoffShapes.id);
  }

  async getTakeoffShapeById(id: number): Promise<TakeoffShape | undefined> {
    const [result] = await db.select().from(takeoffShapes).where(eq(takeoffShapes.id, id)).limit(1);
    return result;
  }

  async createTakeoffShape(data: InsertTakeoffShape): Promise<TakeoffShape> {
    const [result] = await db.insert(takeoffShapes).values(data).returning();
    return result;
  }

  async updateTakeoffShape(id: number, data: Partial<InsertTakeoffShape>): Promise<TakeoffShape | undefined> {
    const [result] = await db.update(takeoffShapes)
      .set(data)
      .where(eq(takeoffShapes.id, id))
      .returning();
    return result;
  }

  async deleteTakeoffShape(id: number): Promise<void> {
    await db.delete(takeoffShapes).where(eq(takeoffShapes.id, id));
  }

  // Get all shapes for a takeoff (via items)
  async getTakeoffShapesByTakeoff(takeoffId: number): Promise<(TakeoffShape & { item: TakeoffItem })[]> {
    const items = await this.getTakeoffItems(takeoffId);
    const itemIds = items.map(i => i.id);
    
    if (itemIds.length === 0) return [];
    
    const shapes = await db.select().from(takeoffShapes)
      .where(inArray(takeoffShapes.itemId, itemIds))
      .orderBy(takeoffShapes.itemId, takeoffShapes.id);
    
    // Join items to shapes
    const itemMap = new Map(items.map(i => [i.id, i]));
    return shapes.map(s => ({
      ...s,
      item: itemMap.get(s.itemId)!
    }));
  }

  // --- MIGRATION LOG ---

  async getTakeoffMigrationLog(takeoffId: number): Promise<{ migratedAt: Date } | undefined> {
    const [result] = await db.select().from(takeoffMigrationLog)
      .where(eq(takeoffMigrationLog.takeoffId, takeoffId))
      .limit(1);
    return result ? { migratedAt: result.migratedAt } : undefined;
  }

  async createTakeoffMigrationLog(data: {
    takeoffId: number;
    itemsCreated: number;
    shapesCreated: number;
    measurementsProcessed: number;
    notes?: string;
  }): Promise<void> {
    await db.insert(takeoffMigrationLog).values(data);
  }

  async deleteTakeoffMigrationLog(takeoffId: number): Promise<void> {
    await db.delete(takeoffMigrationLog).where(eq(takeoffMigrationLog.takeoffId, takeoffId));
  }
}

// Use DatabaseStorage for production persistence
export const storage = new DatabaseStorage();
