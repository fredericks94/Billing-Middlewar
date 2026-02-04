import { sql } from "drizzle-orm";
import { pgTable, text, varchar, serial, integer, real, timestamp, jsonb, boolean, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Import and re-export auth models
import { 
  users, 
  sessions, 
  passwordResetTokens, 
  companies,
  insertCompanySchema,
  type User, 
  type UpsertUser, 
  type PasswordResetToken, 
  type InsertPasswordResetToken,
  type Company,
  type InsertCompany
} from "./models/auth";
export { 
  users, 
  sessions, 
  passwordResetTokens, 
  companies,
  insertCompanySchema,
  type User, 
  type UpsertUser, 
  type PasswordResetToken, 
  type InsertPasswordResetToken,
  type Company,
  type InsertCompany
};

// Import and re-export Core models (new parallel system)
export {
  coreEmployees,
  coreJobs,
  coreTimeEntries,
  coreReceipts,
  coreSettings,
  insertCoreEmployeeSchema,
  insertCoreJobSchema,
  insertCoreTimeEntrySchema,
  insertCoreReceiptSchema,
  insertCoreSettingSchema,
  CORE_ROLES,
  type CoreRole,
  type CoreEmployee,
  type InsertCoreEmployee,
  type CoreJob,
  type InsertCoreJob,
  type CoreTimeEntry,
  type InsertCoreTimeEntry,
  type CoreReceipt,
  type InsertCoreReceipt,
  type CoreSetting,
  type InsertCoreSetting,
} from "./models/core";

// Audit Log table for traceability
export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  eventType: text("event_type").notNull(),
  payload: jsonb("payload").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Vendor schema for extracted vendor info
export const vendorSchema = z.object({
  id: z.string().nullable().optional(),
  name: z.string().nullable(),
  email: z.string().nullable(),
  confidence: z.number(),
});

// Job schema for matched job info
export const jobSchema = z.object({
  jobId: z.string().nullable(),
  jobName: z.string().nullable(),
  matchReason: z.string(),
  confidence: z.number(),
});

// Invoice schema for extracted invoice details
export const invoiceSchema = z.object({
  invoiceNumber: z.string().nullable(),
  invoiceDate: z.string().nullable(),
  dueDate: z.string().nullable(),
  subtotal: z.number().nullable(),
  gst: z.number().nullable(),
  total: z.number().nullable(),
  currency: z.string().default("AUD"),
});

// Line item schema
export const lineItemSchema = z.object({
  description: z.string(),
  quantity: z.number().optional().default(1), // Quantity of items (e.g., "2" for "2 x base coats")
  unitPrice: z.number().optional(), // Price per single unit (total / quantity)
  amount: z.number(), // Total line amount (quantity * unitPrice or the total shown)
  category: z.string().optional(),
  accountCode: z.string().optional(),
});

// Field-level confidence scores schema
export const fieldConfidencesSchema = z.object({
  invoiceNumber: z.number().optional(),
  invoiceDate: z.number().optional(),
  dueDate: z.number().optional(),
  subtotal: z.number().optional(),
  gst: z.number().optional(),
  total: z.number().optional(),
  vendor: z.number().optional(),
}).optional();

// Extracted references schema (from AI)
export const extractedReferencesSchema = z.object({
  poNumber: z.string().nullable().optional(),
  jobNumber: z.string().nullable().optional(),
  quoteNumber: z.string().nullable().optional(),
  customerRef: z.string().nullable().optional(),
  deliveryAddress: z.string().nullable().optional(),
  otherRefs: z.array(z.string()).optional(),
});

// Complete AI result schema
export const aiResultSchema = z.object({
  documentType: z.string(),
  vendor: vendorSchema,
  extractedReferences: extractedReferencesSchema.optional(),
  job: jobSchema,
  invoice: invoiceSchema,
  lineItems: z.array(lineItemSchema),
  riskFlags: z.array(z.string()),
  overallConfidence: z.number(),
  summary: z.string(),
  fieldConfidences: fieldConfidencesSchema,
});

// Processed emails table
export const processedEmails = pgTable("processed_emails", {
  id: serial("id").primaryKey(),
  fromEmail: text("from_email").notNull(),
  subject: text("subject").notNull(),
  receivedAt: timestamp("received_at").notNull(),
  body: text("body"),
  attachmentsText: text("attachments_text"),
  
  // AI extracted data
  documentType: text("document_type"),
  vendorName: text("vendor_name"),
  vendorEmail: text("vendor_email"),
  vendorConfidence: real("vendor_confidence"),
  
  jobId: text("job_id"),
  jobName: text("job_name"),
  jobMatchReason: text("job_match_reason"),
  jobConfidence: real("job_confidence"),
  
  // Extracted job address - saved even if no job match found (for manual assignment)
  extractedJobAddress: text("extracted_job_address"),
  extractedReferences: jsonb("extracted_references").$type<{
    poNumber?: string | null;
    jobNumber?: string | null;
    quoteNumber?: string | null;
    customerRef?: string | null;
    deliveryAddress?: string | null;
    otherRefs?: string[];
  }>(),
  
  invoiceNumber: text("invoice_number"),
  invoiceDate: text("invoice_date"),
  dueDate: text("due_date"),
  subtotal: real("subtotal"),
  gst: real("gst"),
  total: real("total"),
  currency: text("currency").default("AUD"),
  
  lineItems: jsonb("line_items").$type<z.infer<typeof lineItemSchema>[]>(),
  riskFlags: jsonb("risk_flags").$type<string[]>(),
  overallConfidence: real("overall_confidence"),
  aiSummary: text("ai_summary"),
  
  // Processing status
  status: text("status").notNull().default("pending"), // pending, draft, approved, rejected
  isDraft: boolean("is_draft").default(true),
  isSplit: boolean("is_split").default(false), // indicates if invoice is split across multiple jobs
  
  // JobTread matching - links to cached data
  jobtreadJobId: text("jobtread_job_id"), // ID from JobTread API
  jobtreadVendorId: text("jobtread_vendor_id"), // ID from JobTread API
  
  // Integration responses
  jobtreadResponse: jsonb("jobtread_response"),
  jobtreadSynced: boolean("jobtread_synced").default(false),
  xeroResponse: jsonb("xero_response"),
  xeroSynced: boolean("xero_synced").default(false),
  
  // Attachment storage
  attachmentPath: text("attachment_path"),
  attachmentName: text("attachment_name"),
  attachmentContentType: text("attachment_content_type"),
  
  // Duplicate detection
  duplicateHash: text("duplicate_hash"), // Hash of vendor+amount+invoiceDate for duplicate detection
  duplicateGroupId: integer("duplicate_group_id"), // References duplicate_groups.id
  duplicateCheckHash: text("duplicate_check_hash"), // Hash of vendor+invoiceNumber+total for improved detection
  isDuplicate: boolean("is_duplicate").default(false), // Flag indicating this is a duplicate
  duplicateOfId: integer("duplicate_of_id"), // Reference to the original invoice ID
  
  // Field-level AI confidence scores (for OCR confidence display)
  fieldConfidences: jsonb("field_confidences").$type<Record<string, number>>(),
  
  // Manual upload tracking
  isManualUpload: boolean("is_manual_upload").default(false),
  uploadedByEmployeeId: integer("uploaded_by_employee_id"),
  
  // Approval tracking
  approvedBy: varchar("approved_by"),
  approvedAt: timestamp("approved_at"),
  rejectedBy: varchar("rejected_by"),
  rejectedAt: timestamp("rejected_at"),
  
  // Payment tracking (synced from Xero)
  paymentStatus: text("payment_status").default("unpaid"), // unpaid, paid, partial
  paidDate: timestamp("paid_date"),
  paidAmount: real("paid_amount"),
  xeroInvoiceId: text("xero_invoice_id"), // Xero invoice ID for payment sync
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Email ingest payload schema
export const emailIngestSchema = z.object({
  from: z.string(),
  subject: z.string(),
  date: z.string(),
  body: z.string(),
  attachments: z.string().optional(),
});

// Invoice edit schema - for PATCH /api/emails/:id
export const invoiceEditSchema = z.object({
  vendorName: z.string().nullable().optional(),
  jobId: z.string().nullable().optional(),
  jobName: z.string().nullable().optional(),
  invoiceNumber: z.string().nullable().optional(),
  invoiceDate: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  subtotal: z.number().nullable().optional(),
  gst: z.number().nullable().optional(),
  total: z.number().nullable().optional(),
  lineItems: z.array(z.object({
    description: z.string(),
    amount: z.number(),
    category: z.string().optional(),
    accountCode: z.string().optional(),
  })).optional(),
  // JobTread matching
  jobtreadJobId: z.string().nullable().optional(),
  jobtreadVendorId: z.string().nullable().optional(),
});

export type InvoiceEditInput = z.infer<typeof invoiceEditSchema>;

// Insert schemas
export const insertAuditLogSchema = createInsertSchema(auditLogs).omit({
  id: true,
  createdAt: true,
});

export const insertProcessedEmailSchema = createInsertSchema(processedEmails).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Types
export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;

export type ProcessedEmail = typeof processedEmails.$inferSelect;
export type InsertProcessedEmail = z.infer<typeof insertProcessedEmailSchema>;

export type Vendor = z.infer<typeof vendorSchema>;
export type Job = z.infer<typeof jobSchema>;
export type Invoice = z.infer<typeof invoiceSchema>;
export type LineItem = z.infer<typeof lineItemSchema>;
export type AIResult = z.infer<typeof aiResultSchema>;
export type EmailIngestPayload = z.infer<typeof emailIngestSchema>;

// Bill-to-Budget Allocations - Links processedEmails line items to budget items
export const processedEmailAllocations = pgTable("processed_email_allocations", {
  id: serial("id").primaryKey(),
  processedEmailId: integer("processed_email_id").notNull().references(() => processedEmails.id, { onDelete: 'cascade' }),
  lineItemIndex: integer("line_item_index").notNull(), // Index of the line item in processedEmails.lineItems array
  budgetItemId: integer("budget_item_id"), // References budgetItems.id
  changeOrderItemId: integer("change_order_item_id"), // References changeOrderItems.id (alternative to budgetItemId)
  allocationType: text("allocation_type").notNull().default("budget"), // budget, change_order
  amount: real("amount").notNull().default(0), // Amount allocated to this budget item
  description: text("description"), // Optional description override
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertProcessedEmailAllocationSchema = createInsertSchema(processedEmailAllocations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type ProcessedEmailAllocation = typeof processedEmailAllocations.$inferSelect;
export type InsertProcessedEmailAllocation = z.infer<typeof insertProcessedEmailAllocationSchema>;

// Xero integration tokens
export const xeroTokens = pgTable("xero_tokens", {
  id: serial("id").primaryKey(),
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  tenantId: text("tenant_id"),
  tenantName: text("tenant_name"),
  scope: text("scope"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertXeroTokenSchema = createInsertSchema(xeroTokens).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type XeroToken = typeof xeroTokens.$inferSelect;
export type InsertXeroToken = z.infer<typeof insertXeroTokenSchema>;

// Xero Profit & Loss Snapshots
export const xeroProfitLossSnapshots = pgTable("xero_profit_loss_snapshots", {
  id: serial("id").primaryKey(),
  companyId: varchar("company_id"),
  reportName: text("report_name").notNull(),
  fromDate: text("from_date").notNull(),
  toDate: text("to_date").notNull(),
  totalRevenue: real("total_revenue").notNull().default(0),
  totalExpenses: real("total_expenses").notNull().default(0),
  grossProfit: real("gross_profit").notNull().default(0),
  netProfit: real("net_profit").notNull().default(0),
  operatingExpenses: real("operating_expenses").notNull().default(0),
  rawData: jsonb("raw_data"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertXeroProfitLossSnapshotSchema = createInsertSchema(xeroProfitLossSnapshots).omit({
  id: true,
  createdAt: true,
});

export type XeroProfitLossSnapshot = typeof xeroProfitLossSnapshots.$inferSelect;
export type InsertXeroProfitLossSnapshot = z.infer<typeof insertXeroProfitLossSnapshotSchema>;

// JobTread integration settings
// Note: Grant key is stored as JOBTREAD_GRANT_KEY environment secret, not in database
export const jobtreadSettings = pgTable("jobtread_settings", {
  id: serial("id").primaryKey(),
  organizationId: text("organization_id"),
  organizationName: text("organization_name"),
  isConnected: boolean("is_connected").default(false),
  lastSyncAt: timestamp("last_sync_at"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobtreadSettingsSchema = createInsertSchema(jobtreadSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type JobtreadSettings = typeof jobtreadSettings.$inferSelect;
export type InsertJobtreadSettings = z.infer<typeof insertJobtreadSettingsSchema>;

// Chat conversations table
export const conversations = pgTable("conversations", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export type Conversation = typeof conversations.$inferSelect;

// Chat messages table
export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull().references(() => conversations.id),
  role: text("role").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export type Message = typeof messages.$inferSelect;

// NOTE: Users table is now defined in shared/models/auth.ts for Replit Auth integration
// Use the User type from that module instead

// Xero expense categories for bill line items
export const expenseCategories = pgTable("expense_categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  xeroAccountCode: text("xero_account_code").notNull(),
  description: text("description"),
  isDefault: boolean("is_default").default(false),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertExpenseCategorySchema = createInsertSchema(expenseCategories).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type ExpenseCategory = typeof expenseCategories.$inferSelect;
export type InsertExpenseCategory = z.infer<typeof insertExpenseCategorySchema>;

// Builders - Construction companies/builders that jobs belong to
export const builders = pgTable("builders", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  contactName: text("contact_name"),
  email: text("email"),
  phone: text("phone"),
  address: text("address"),
  abn: text("abn"),
  notes: text("notes"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertBuilderSchema = createInsertSchema(builders).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type Builder = typeof builders.$inferSelect;
export type InsertBuilder = z.infer<typeof insertBuilderSchema>;

// Cached JobTread Jobs - synced from JobTread for matching (also supports local jobs)
export const jobtreadJobs = pgTable("jobtread_jobs", {
  id: serial("id").primaryKey(),
  jobtreadId: text("jobtread_id").notNull().unique(),
  name: text("name").notNull(),
  number: text("number"),
  status: text("status"),
  customerName: text("customer_name"),
  customerEmail: text("customer_email"),
  customerPhone: text("customer_phone"),
  address: text("address"),
  isFavorite: boolean("is_favorite").default(false),
  
  // Local job flag - true for jobs created directly in CrewIQ (not synced from JobTread)
  isLocal: boolean("is_local").default(false),
  
  // Job type categorization - domestic, commercial, maintenance, venetian_microcement
  jobType: text("job_type"),
  
  // Construction-specific fields from JobTread CSV export
  accountName: text("account_name"), // Builder/Account name (the company the job is for)
  locationAddress: text("location_address"), // Site address (actual work location)
  
  // Financial tracking fields
  budgetCost: real("budget_cost"),
  actualCost: real("actual_cost"),
  budgetVariance: real("budget_variance"),
  pendingOrders: real("pending_orders"),
  approvedOrders: real("approved_orders"),
  openInvoices: real("open_invoices"),
  paidInvoices: real("paid_invoices"),
  
  // Profit margin for this job's quotes
  targetMarginPct: real("target_margin_pct"),
  
  // Custom fields from JobTread
  customStatus: text("custom_status"), // Custom Field: Status
  customJobType: text("custom_job_type"), // Custom Field: Job Type
  customFields: jsonb("custom_fields").$type<Record<string, string>>(), // Other custom fields
  
  // Travel and Geofencing settings
  travelApplies: boolean("travel_applies").default(true), // Whether travel tracking applies to this job
  geofenceLat: real("geofence_lat"), // Geofence center latitude
  geofenceLng: real("geofence_lng"), // Geofence center longitude
  geofenceRadiusMeters: integer("geofence_radius_meters").default(100), // Geofence radius in meters
  
  // Client reference (Phase 1 - single client per job)
  clientContactId: integer("client_contact_id"), // References contacts.id
  
  // Builder reference - which builder/company this job belongs to
  builderId: integer("builder_id").references(() => builders.id),
  
  // Scope selections - what types of work are involved in this job
  // Options: plastering, insulation, framing, cladding, cornices, ceilings, venetian, acoustic, fire_rating
  scopeSelections: text("scope_selections").array(),
  
  lastFetchedAt: timestamp("last_fetched_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobtreadJobSchema = createInsertSchema(jobtreadJobs).omit({
  id: true,
  createdAt: true,
});

export type JobtreadJob = typeof jobtreadJobs.$inferSelect;
export type InsertJobtreadJob = z.infer<typeof insertJobtreadJobSchema>;

// Cached JobTread Vendors - synced from JobTread for matching
export const jobtreadVendors = pgTable("jobtread_vendors", {
  id: serial("id").primaryKey(),
  jobtreadId: text("jobtread_id").notNull().unique(),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  vendorType: text("vendor_type"), // sub_contractor, supplier, employee
  abn: text("abn"),
  address: text("address"),
  notes: text("notes"),
  tasksCompleted: integer("tasks_completed").default(0),
  tasksTotal: integer("tasks_total").default(0),
  lastFetchedAt: timestamp("last_fetched_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobtreadVendorSchema = createInsertSchema(jobtreadVendors).omit({
  id: true,
  createdAt: true,
});

export type JobtreadVendorCached = typeof jobtreadVendors.$inferSelect;
export type InsertJobtreadVendor = z.infer<typeof insertJobtreadVendorSchema>;

// AI Extraction Feedback - for reporting issues with AI extraction
export const extractionFeedback = pgTable("extraction_feedback", {
  id: serial("id").primaryKey(),
  emailId: integer("email_id").notNull().references(() => processedEmails.id),
  feedbackType: text("feedback_type").notNull(), // wrong_vendor, wrong_job, wrong_amount, wrong_line_items, missing_data, other
  description: text("description"),
  originalValue: text("original_value"),
  correctedValue: text("corrected_value"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertExtractionFeedbackSchema = createInsertSchema(extractionFeedback).omit({
  id: true,
  createdAt: true,
});

export type ExtractionFeedback = typeof extractionFeedback.$inferSelect;
export type InsertExtractionFeedback = z.infer<typeof insertExtractionFeedbackSchema>;

// ============================================
// NEW FEATURES - Vendor Rules, Notifications, Permissions, etc.
// ============================================

// Vendor Rules - Auto-assign jobs/cost codes for known vendors
export const vendorRules = pgTable("vendor_rules", {
  id: serial("id").primaryKey(),
  vendorNamePattern: text("vendor_name_pattern").notNull(), // Pattern to match vendor names (case-insensitive)
  defaultJobId: text("default_job_id"), // Default JobTread job ID
  defaultJobName: text("default_job_name"), // Display name for the job
  defaultAccountCode: text("default_account_code"), // Default Xero account/cost code
  defaultCategory: text("default_category"), // Default expense category
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertVendorRuleSchema = createInsertSchema(vendorRules).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type VendorRule = typeof vendorRules.$inferSelect;
export type InsertVendorRule = z.infer<typeof insertVendorRuleSchema>;

// Vendor Aliases - For improved vendor matching
export const vendorAliases = pgTable("vendor_aliases", {
  id: serial("id").primaryKey(),
  canonicalName: text("canonical_name").notNull(), // The "real" vendor name
  aliasName: text("alias_name").notNull(), // Alternative name/spelling
  jobtreadVendorId: text("jobtread_vendor_id"), // Link to JobTread vendor
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertVendorAliasSchema = createInsertSchema(vendorAliases).omit({
  id: true,
  createdAt: true,
});

export type VendorAlias = typeof vendorAliases.$inferSelect;
export type InsertVendorAlias = z.infer<typeof insertVendorAliasSchema>;

// Duplicate Tracking - For flagging potential duplicate invoices
export const duplicateGroups = pgTable("duplicate_groups", {
  id: serial("id").primaryKey(),
  duplicateHash: text("duplicate_hash").notNull(), // Hash of vendor+amount+date
  status: text("status").default("pending"), // pending, confirmed_duplicate, not_duplicate
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export type DuplicateGroup = typeof duplicateGroups.$inferSelect;

// Roles for role-based permissions
export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(), // admin, manager, reviewer, viewer
  description: text("description"),
  permissions: jsonb("permissions").$type<string[]>(), // Array of permission strings
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertRoleSchema = createInsertSchema(roles).omit({
  id: true,
  createdAt: true,
});

export type Role = typeof roles.$inferSelect;
export type InsertRole = z.infer<typeof insertRoleSchema>;

// User Profiles - Extended user info with roles
export const userProfiles = pgTable("user_profiles", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id),
  displayName: text("display_name"),
  email: text("email"),
  roleId: integer("role_id").references(() => roles.id),
  approvalLimit: real("approval_limit"), // Max amount user can approve without escalation
  isActive: boolean("is_active").default(true),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertUserProfileSchema = createInsertSchema(userProfiles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type UserProfile = typeof userProfiles.$inferSelect;
export type InsertUserProfile = z.infer<typeof insertUserProfileSchema>;

// Approval Rules - Thresholds for requiring manager approval
export const approvalRules = pgTable("approval_rules", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  minAmount: real("min_amount").notNull(), // Threshold amount
  maxAmount: real("max_amount"), // Upper bound (null = unlimited)
  requiredRoleId: integer("required_role_id").references(() => roles.id), // Role that can approve
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertApprovalRuleSchema = createInsertSchema(approvalRules).omit({
  id: true,
  createdAt: true,
});

export type ApprovalRule = typeof approvalRules.$inferSelect;
export type InsertApprovalRule = z.infer<typeof insertApprovalRuleSchema>;

// Approval Actions - Track who approved/rejected what
export const approvalActions = pgTable("approval_actions", {
  id: serial("id").primaryKey(),
  emailId: integer("email_id").notNull().references(() => processedEmails.id),
  userId: varchar("user_id").references(() => users.id),
  action: text("action").notNull(), // approved, rejected, escalated
  notes: text("notes"),
  amount: real("amount"), // Amount at time of action
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertApprovalActionSchema = createInsertSchema(approvalActions).omit({
  id: true,
  createdAt: true,
});

export type ApprovalAction = typeof approvalActions.$inferSelect;
export type InsertApprovalAction = z.infer<typeof insertApprovalActionSchema>;

// Notifications - For email alerts and other notifications
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(), // invoice_pending, sync_failed, duplicate_detected, approval_required
  channel: text("channel").notNull(), // email, slack, teams, in_app
  recipientEmail: text("recipient_email"),
  recipientUserId: varchar("recipient_user_id").references(() => users.id),
  subject: text("subject"),
  message: text("message").notNull(),
  payload: jsonb("payload"), // Additional data
  status: text("status").default("pending"), // pending, sent, failed
  sentAt: timestamp("sent_at"),
  errorMessage: text("error_message"),
  relatedEmailId: integer("related_email_id").references(() => processedEmails.id),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  createdAt: true,
});

export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;

// Notification Settings - User preferences for notifications
export const notificationSettings = pgTable("notification_settings", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id),
  email: text("email"), // Email for non-user notifications
  invoicePendingEnabled: boolean("invoice_pending_enabled").default(true),
  syncFailedEnabled: boolean("sync_failed_enabled").default(true),
  duplicateDetectedEnabled: boolean("duplicate_detected_enabled").default(true),
  approvalRequiredEnabled: boolean("approval_required_enabled").default(true),
  dailyDigestEnabled: boolean("daily_digest_enabled").default(false),
  slackWebhookUrl: text("slack_webhook_url"),
  teamsWebhookUrl: text("teams_webhook_url"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertNotificationSettingsSchema = createInsertSchema(notificationSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type NotificationSettings = typeof notificationSettings.$inferSelect;
export type InsertNotificationSettings = z.infer<typeof insertNotificationSettingsSchema>;

// Manual Uploads - Track manually uploaded invoices
export const manualUploads = pgTable("manual_uploads", {
  id: serial("id").primaryKey(),
  uploadedBy: varchar("uploaded_by").references(() => users.id),
  fileName: text("file_name").notNull(),
  filePath: text("file_path").notNull(),
  contentType: text("content_type"),
  fileSize: integer("file_size"),
  processedEmailId: integer("processed_email_id").references(() => processedEmails.id),
  status: text("status").default("pending"), // pending, processing, completed, failed
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertManualUploadSchema = createInsertSchema(manualUploads).omit({
  id: true,
  createdAt: true,
});

export type ManualUpload = typeof manualUploads.$inferSelect;
export type InsertManualUpload = z.infer<typeof insertManualUploadSchema>;

// Favorite Jobs - Pin frequently used jobs for quick access
export const favoriteJobs = pgTable("favorite_jobs", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  jobId: text("job_id").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertFavoriteJobSchema = createInsertSchema(favoriteJobs).omit({
  id: true,
  createdAt: true,
});

export type FavoriteJob = typeof favoriteJobs.$inferSelect;
export type InsertFavoriteJob = z.infer<typeof insertFavoriteJobSchema>;

// Widget size type for dashboard customization
export type WidgetSize = 'small' | 'medium' | 'large';
export type LayoutMode = 'grid' | 'list' | 'compact';

// Dashboard Settings - User preferences for widget order and visibility
export const dashboardSettings = pgTable("dashboard_settings", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  widgetOrder: jsonb("widget_order").$type<string[]>(),
  hiddenWidgets: jsonb("hidden_widgets").$type<string[]>(),
  layoutMode: text("layout_mode").default("grid"), // 'grid' | 'list' | 'compact'
  widgetSizes: jsonb("widget_sizes").$type<Record<string, WidgetSize>>(), // map of widgetId to size
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertDashboardSettingsSchema = createInsertSchema(dashboardSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const updateDashboardSettingsSchema = z.object({
  widgetOrder: z.array(z.string()).optional(),
  hiddenWidgets: z.array(z.string()).optional(),
  layoutMode: z.enum(['grid', 'list', 'compact']).optional(),
  widgetSizes: z.record(z.string(), z.enum(['small', 'medium', 'large'])).optional(),
});

export type DashboardSettings = typeof dashboardSettings.$inferSelect;
export type InsertDashboardSettings = z.infer<typeof insertDashboardSettingsSchema>;
export type UpdateDashboardSettings = z.infer<typeof updateDashboardSettingsSchema>;

// Company Branding - Custom branding settings for documents (quotes, invoices, POs, work orders)
export const companyBranding = pgTable("company_branding", {
  id: serial("id").primaryKey(),
  companyName: text("company_name").notNull(),
  tradingName: text("trading_name"),
  logoUrl: text("logo_url"),
  primaryColor: text("primary_color").default("#0ea5e9"), // Default cyan
  secondaryColor: text("secondary_color").default("#1e293b"), // Default slate
  accentColor: text("accent_color").default("#10b981"), // Default emerald
  address: text("address"),
  city: text("city"),
  state: text("state"),
  postcode: text("postcode"),
  country: text("country").default("Australia"),
  phone: text("phone"),
  email: text("email"),
  website: text("website"),
  abn: text("abn"),
  acn: text("acn"),
  bankName: text("bank_name"),
  bankBsb: text("bank_bsb"),
  bankAccount: text("bank_account"),
  paymentTerms: text("payment_terms").default("Payment due within 14 days"),
  invoiceNotes: text("invoice_notes"),
  quoteNotes: text("quote_notes"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertCompanyBrandingSchema = createInsertSchema(companyBranding).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const updateCompanyBrandingSchema = createInsertSchema(companyBranding).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).partial();

export type CompanyBranding = typeof companyBranding.$inferSelect;
export type InsertCompanyBranding = z.infer<typeof insertCompanyBrandingSchema>;
export type UpdateCompanyBranding = z.infer<typeof updateCompanyBrandingSchema>;

// Notification Preferences - Email notification settings for invoice events
export const notificationPreferences = pgTable("notification_preferences", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  email: text("email"),
  emailOnNewInvoice: boolean("email_on_new_invoice").default(true),
  emailOnHighValue: boolean("email_on_high_value").default(true),
  highValueThreshold: real("high_value_threshold").default(5000),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertNotificationPreferencesSchema = createInsertSchema(notificationPreferences).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type NotificationPreferences = typeof notificationPreferences.$inferSelect;
export type InsertNotificationPreferences = z.infer<typeof insertNotificationPreferencesSchema>;

// Invoice Attachments - Additional documents/photos attached to invoices
export const invoiceAttachments = pgTable("invoice_attachments", {
  id: serial("id").primaryKey(),
  emailId: integer("email_id").notNull().references(() => processedEmails.id),
  fileName: text("file_name").notNull(),
  filePath: text("file_path").notNull(),
  fileType: text("file_type").notNull(),
  fileSize: integer("file_size").notNull(),
  uploadedAt: timestamp("uploaded_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  uploadedBy: text("uploaded_by"),
});

export const insertInvoiceAttachmentSchema = createInsertSchema(invoiceAttachments).omit({
  id: true,
  uploadedAt: true,
});

export type InvoiceAttachment = typeof invoiceAttachments.$inferSelect;
export type InsertInvoiceAttachment = z.infer<typeof insertInvoiceAttachmentSchema>;

// Invoice Splits - Split invoices across multiple jobs
export const invoiceSplits = pgTable("invoice_splits", {
  id: serial("id").primaryKey(),
  emailId: integer("email_id").notNull().references(() => processedEmails.id),
  jobId: text("job_id").notNull(),
  jobName: text("job_name").notNull(),
  amount: real("amount").notNull(),
  percentage: real("percentage"),
  notes: text("notes"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  createdBy: text("created_by"),
});

export const insertInvoiceSplitSchema = createInsertSchema(invoiceSplits).omit({
  id: true,
  createdAt: true,
});

export type InvoiceSplit = typeof invoiceSplits.$inferSelect;
export type InsertInvoiceSplit = z.infer<typeof insertInvoiceSplitSchema>;

// ============================================
// FINANCIAL COMPARISON TABLES
// ============================================

// Cached Xero Bills (ACCPAY - Accounts Payable invoices from vendors)
export const xeroBills = pgTable("xero_bills", {
  id: serial("id").primaryKey(),
  xeroInvoiceId: text("xero_invoice_id").notNull().unique(),
  invoiceNumber: text("invoice_number"),
  vendorName: text("vendor_name").notNull(),
  vendorId: text("vendor_id"),
  invoiceDate: text("invoice_date"),
  dueDate: text("due_date"),
  total: real("total").notNull(),
  subtotal: real("subtotal"),
  taxAmount: real("tax_amount"),
  currencyCode: text("currency_code").default("AUD"),
  status: text("status"), // DRAFT, SUBMITTED, AUTHORISED, PAID, VOIDED
  amountPaid: real("amount_paid").default(0),
  amountDue: real("amount_due"),
  fullyPaidOnDate: text("fully_paid_on_date"),
  lineItems: jsonb("line_items").$type<Array<{
    description: string;
    quantity: number;
    unitAmount: number;
    lineAmount: number;
    accountCode?: string;
  }>>(),
  reference: text("reference"),
  lastFetchedAt: timestamp("last_fetched_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertXeroBillSchema = createInsertSchema(xeroBills).omit({
  id: true,
  createdAt: true,
});

export type XeroBill = typeof xeroBills.$inferSelect;
export type InsertXeroBill = z.infer<typeof insertXeroBillSchema>;

// Cached Xero Sales Invoices (ACCREC - Accounts Receivable invoices to customers)
export const xeroSalesInvoices = pgTable("xero_sales_invoices", {
  id: serial("id").primaryKey(),
  xeroInvoiceId: text("xero_invoice_id").notNull().unique(),
  invoiceNumber: text("invoice_number"),
  customerName: text("customer_name").notNull(),
  customerId: text("customer_id"),
  invoiceDate: text("invoice_date"),
  dueDate: text("due_date"),
  total: real("total").notNull(),
  subtotal: real("subtotal"),
  taxAmount: real("tax_amount"),
  currencyCode: text("currency_code").default("AUD"),
  status: text("status"), // DRAFT, SUBMITTED, AUTHORISED, PAID, VOIDED
  amountPaid: real("amount_paid").default(0),
  amountDue: real("amount_due"),
  fullyPaidOnDate: text("fully_paid_on_date"),
  lineItems: jsonb("line_items").$type<Array<{
    description: string;
    quantity: number;
    unitAmount: number;
    lineAmount: number;
    accountCode?: string;
  }>>(),
  reference: text("reference"),
  lastFetchedAt: timestamp("last_fetched_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertXeroSalesInvoiceSchema = createInsertSchema(xeroSalesInvoices).omit({
  id: true,
  createdAt: true,
});

export type XeroSalesInvoice = typeof xeroSalesInvoices.$inferSelect;
export type InsertXeroSalesInvoice = z.infer<typeof insertXeroSalesInvoiceSchema>;

// Cached JobTread Vendor Bills (costs entered against jobs)
export const jobtreadVendorBills = pgTable("jobtread_vendor_bills", {
  id: serial("id").primaryKey(),
  jobtreadId: text("jobtread_id").notNull().unique(),
  billNumber: text("bill_number"),
  vendorName: text("vendor_name").notNull(),
  vendorId: text("vendor_id"),
  jobId: text("job_id"),
  jobName: text("job_name"),
  jobNumber: text("job_number"),
  billDate: text("bill_date"),
  dueDate: text("due_date"),
  total: real("total").notNull(),
  status: text("status"),
  lineItems: jsonb("line_items").$type<Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    total: number;
    costCodeId?: string;
    costCodeName?: string;
  }>>(),
  reference: text("reference"),
  lastFetchedAt: timestamp("last_fetched_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobtreadVendorBillSchema = createInsertSchema(jobtreadVendorBills).omit({
  id: true,
  createdAt: true,
});

export type JobtreadVendorBill = typeof jobtreadVendorBills.$inferSelect;
export type InsertJobtreadVendorBill = z.infer<typeof insertJobtreadVendorBillSchema>;

// Cached JobTread Customer Invoices (invoices sent to customers)
export const jobtreadCustomerInvoices = pgTable("jobtread_customer_invoices", {
  id: serial("id").primaryKey(),
  jobtreadId: text("jobtread_id").notNull().unique(),
  invoiceNumber: text("invoice_number"),
  customerName: text("customer_name").notNull(),
  customerId: text("customer_id"),
  jobId: text("job_id"),
  jobName: text("job_name"),
  jobNumber: text("job_number"),
  invoiceDate: text("invoice_date"),
  dueDate: text("due_date"),
  total: real("total").notNull(),
  status: text("status"),
  amountPaid: real("amount_paid").default(0),
  lineItems: jsonb("line_items").$type<Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    total: number;
  }>>(),
  reference: text("reference"),
  lastFetchedAt: timestamp("last_fetched_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobtreadCustomerInvoiceSchema = createInsertSchema(jobtreadCustomerInvoices).omit({
  id: true,
  createdAt: true,
});

export type JobtreadCustomerInvoice = typeof jobtreadCustomerInvoices.$inferSelect;
export type InsertJobtreadCustomerInvoice = z.infer<typeof insertJobtreadCustomerInvoiceSchema>;

// Cached JobTread Time Entries (synced from JobTread)
export const jobtreadTimeEntries = pgTable("jobtread_time_entries", {
  id: serial("id").primaryKey(),
  jobtreadId: text("jobtread_id").notNull().unique(),
  userId: text("user_id").notNull(),
  userName: text("user_name"),
  jobId: text("job_id"),
  jobName: text("job_name"),
  jobNumber: text("job_number"),
  startedAt: timestamp("started_at"),
  endedAt: timestamp("ended_at"),
  totalHours: real("total_hours"),
  notes: text("notes"),
  lastFetchedAt: timestamp("last_fetched_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobtreadTimeEntrySchema = createInsertSchema(jobtreadTimeEntries).omit({
  id: true,
  createdAt: true,
});

export type JobtreadTimeEntry = typeof jobtreadTimeEntries.$inferSelect;
export type InsertJobtreadTimeEntry = z.infer<typeof insertJobtreadTimeEntrySchema>;

// Financial Sync Status - Track when each system was last synced
export const financialSyncStatus = pgTable("financial_sync_status", {
  id: serial("id").primaryKey(),
  system: text("system").notNull().unique(), // 'xero_bills', 'xero_sales', 'jobtread_bills', 'jobtread_invoices'
  lastSyncAt: timestamp("last_sync_at"),
  recordCount: integer("record_count").default(0),
  yearSynced: integer("year_synced"),
  status: text("status").default("pending"), // pending, syncing, completed, failed
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export type FinancialSyncStatus = typeof financialSyncStatus.$inferSelect;

// ========================================
// TIME TRACKING MODULE (Separate from Invoicing)
// ========================================

// Employees table - for field workers and office staff
export const employees = pgTable("employees", {
  id: serial("id").primaryKey(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").unique(),
  phone: text("phone"),
  hourlyRate: real("hourly_rate").notNull().default(0),
  role: text("role").notNull().default("field_worker"), // field_worker, project_manager, admin, director
  status: text("status").notNull().default("active"), // active, inactive
  employmentType: text("employment_type").notNull().default("full_time"), // casual, full_time, part_time
  leaveLoadingRate: real("leave_loading_rate").default(25), // Leave loading % for casual workers (typically 25%)
  userId: text("user_id"), // Link to auth user if they have app access
  
  // Profile photo
  profilePhotoUrl: text("profile_photo_url"),
  
  // Bank account details for payroll
  bankAccountName: text("bank_account_name"),
  bankBsb: text("bank_bsb"),
  bankAccountNumber: text("bank_account_number"),
  
  // Superannuation details
  superFundName: text("super_fund_name"),
  superMemberNumber: text("super_member_number"),
  
  // Tax file number
  taxFileNumber: text("tax_file_number"),
  
  // Emergency contact
  emergencyContactName: text("emergency_contact_name"),
  emergencyContactPhone: text("emergency_contact_phone"),
  
  // Leave balances (in hours) - Australian standard: 4 weeks annual, 10 days sick per year
  annualLeaveBalance: real("annual_leave_balance").default(0), // Hours of annual leave available
  sickLeaveBalance: real("sick_leave_balance").default(0), // Hours of sick leave available
  annualLeaveAccrued: real("annual_leave_accrued").default(0), // Total hours ever accrued
  sickLeaveAccrued: real("sick_leave_accrued").default(0), // Total hours ever accrued
  leaveStartDate: timestamp("leave_start_date"), // Employment start for leave accrual calculation
  
  // Fuel card assignment
  hasFuelCard: boolean("has_fuel_card").default(false),
  
  // Balance tracking - money employee owes to company
  balance: real("balance").default(0), // Positive = employee owes, Negative = company owes
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertEmployeeSchema = createInsertSchema(employees).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type Employee = typeof employees.$inferSelect;
export type InsertEmployee = z.infer<typeof insertEmployeeSchema>;

// Employee Balance Transactions - track adds/deducts with history
export const employeeTransactions = pgTable("employee_transactions", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id),
  amount: real("amount").notNull(), // Positive = added to balance (employee owes more), Negative = deducted (paid back)
  description: text("description").notNull(),
  transactionType: text("transaction_type").notNull().default("charge"), // charge, payment, adjustment
  createdBy: text("created_by"), // User who created the transaction
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertEmployeeTransactionSchema = createInsertSchema(employeeTransactions).omit({
  id: true,
  createdAt: true,
});

export type EmployeeTransaction = typeof employeeTransactions.$inferSelect;
export type InsertEmployeeTransaction = z.infer<typeof insertEmployeeTransactionSchema>;

// Time Entries table - clock in/out records with GPS
export const timeEntries = pgTable("time_entries", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  jobId: text("job_id"), // JobTread job ID
  jobName: text("job_name"),
  task: text("task"), // Work task type: battens, hanging, trowelling
  
  // Clock times
  clockIn: timestamp("clock_in").notNull(),
  clockOut: timestamp("clock_out"),
  
  // GPS coordinates at clock in
  clockInLat: real("clock_in_lat"),
  clockInLng: real("clock_in_lng"),
  clockInAddress: text("clock_in_address"),
  
  // GPS coordinates at clock out
  clockOutLat: real("clock_out_lat"),
  clockOutLng: real("clock_out_lng"),
  clockOutAddress: text("clock_out_address"),
  
  // Break time in minutes
  breakMinutes: integer("break_minutes").default(0),
  
  // Calculated hours (set on clock out)
  totalHours: real("total_hours"),
  
  // Notes and status
  notes: text("notes"),
  status: text("status").notNull().default("pending"), // pending, approved, rejected
  
  // Approval tracking
  approvedBy: text("approved_by"),
  approvedAt: timestamp("approved_at"),
  rejectionReason: text("rejection_reason"),
  
  // Geofence validation at clock in
  geofenceStatusIn: text("geofence_status_in"), // inside, outside, unknown
  geofenceDistanceInMeters: real("geofence_distance_in_meters"),
  
  // Geofence validation at clock out
  geofenceStatusOut: text("geofence_status_out"), // inside, outside, unknown
  geofenceDistanceOutMeters: real("geofence_distance_out_meters"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertTimeEntrySchema = createInsertSchema(timeEntries).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type TimeEntry = typeof timeEntries.$inferSelect;
export type InsertTimeEntry = z.infer<typeof insertTimeEntrySchema>;

// Weekly Hours Compliance table - track employee hours against 38-hour target
export const weeklyHoursCompliance = pgTable("weekly_hours_compliance", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  weekStart: timestamp("week_start").notNull(), // Monday of the week
  weekEnd: timestamp("week_end").notNull(), // Sunday of the week
  totalHours: real("total_hours").notNull().default(0),
  targetHours: real("target_hours").notNull().default(38),
  monthlyRollingAverage: real("monthly_rolling_average"), // Average of last 4 weeks
  isCompliant: boolean("is_compliant").default(false), // true if >= 38 or monthly avg >= 38
  notificationSent: boolean("notification_sent").default(false),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => ({
  employeeWeekUnique: uniqueIndex("employee_week_unique_idx").on(table.employeeId, table.weekStart),
}));

export const insertWeeklyHoursComplianceSchema = createInsertSchema(weeklyHoursCompliance).omit({
  id: true,
  createdAt: true,
});

export type WeeklyHoursCompliance = typeof weeklyHoursCompliance.$inferSelect;
export type InsertWeeklyHoursCompliance = z.infer<typeof insertWeeklyHoursComplianceSchema>;

// Travel Segments table - separate from work time entries
export const travelSegments = pgTable("travel_segments", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  
  // Destination job (traveling TO this job)
  jobId: text("job_id"),
  jobName: text("job_name"),
  
  // Optional: traveling FROM another job (inter-job travel)
  fromJobId: text("from_job_id"),
  fromJobName: text("from_job_name"),
  
  // Travel times
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time"),
  
  // GPS at travel start
  startLat: real("start_lat"),
  startLng: real("start_lng"),
  startAddress: text("start_address"),
  
  // GPS at travel end (arrival)
  endLat: real("end_lat"),
  endLng: real("end_lng"),
  endAddress: text("end_address"),
  
  // Distance tracking
  distanceKm: real("distance_km"), // Calculated from GPS or manual entry
  manualDistanceOverride: boolean("manual_distance_override").default(false),
  
  // Calculated travel time in hours
  travelHours: real("travel_hours"),
  
  // Status and notes
  status: text("status").notNull().default("in_progress"), // in_progress, completed, approved, rejected
  notes: text("notes"),
  
  // Approval tracking
  approvedBy: text("approved_by"),
  approvedAt: timestamp("approved_at"),
  rejectionReason: text("rejection_reason"),
  
  // Link to subsequent work time entry (if travel led to clocking in)
  linkedTimeEntryId: integer("linked_time_entry_id"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertTravelSegmentSchema = createInsertSchema(travelSegments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type TravelSegment = typeof travelSegments.$inferSelect;
export type InsertTravelSegment = z.infer<typeof insertTravelSegmentSchema>;

// Quotes table - estimates for jobs
export const quotes = pgTable("quotes", {
  id: serial("id").primaryKey(),
  quoteNumber: text("quote_number").notNull().unique(),
  
  // Customer info
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email"),
  customerPhone: text("customer_phone"),
  customerAddress: text("customer_address"),
  
  // Job reference (optional - may link to existing job or create new)
  jobId: text("job_id"),
  jobName: text("job_name"),
  jobAddress: text("job_address"),
  
  // Quote details
  title: text("title").notNull(),
  description: text("description"),
  
  // Pricing
  subtotal: real("subtotal").default(0),
  gst: real("gst").default(0),
  total: real("total").default(0),
  
  // Status workflow
  status: text("status").notNull().default("draft"), // draft, sent, accepted, rejected, expired
  
  // Dates
  issueDate: timestamp("issue_date"),
  expiryDate: timestamp("expiry_date"),
  acceptedAt: timestamp("accepted_at"),
  rejectedAt: timestamp("rejected_at"),
  
  // Notes and scope
  internalNotes: text("internal_notes"),
  termsAndConditions: text("terms_and_conditions"),
  scopeText: text("scope_text"), // Main scope of works rich text
  
  // PDF storage
  pdfStorageKey: text("pdf_storage_key"),
  
  // Tracking
  createdBy: text("created_by"),
  sentAt: timestamp("sent_at"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertQuoteSchema = createInsertSchema(quotes).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  quoteNumber: z.string().optional(), // Auto-generated if not provided
});

export type Quote = typeof quotes.$inferSelect;
export type InsertQuote = z.infer<typeof insertQuoteSchema>;

// Quote Line Items
export const quoteLineItems = pgTable("quote_line_items", {
  id: serial("id").primaryKey(),
  quoteId: integer("quote_id").notNull(),
  
  // Catalog link (for formula-based items)
  catalogItemId: integer("catalog_item_id"),
  
  // Item details
  description: text("description").notNull(),
  category: text("category"), // labor, materials, equipment, other
  groupName: text("group_name"), // For grouping in PDF (Plastering, Insulation, etc.)
  
  // Quantities and pricing
  quantity: real("quantity").notNull().default(1),
  unit: text("unit"), // sqm, lm, hours, each, etc.
  unitPrice: real("unit_price").notNull().default(0),
  amount: real("amount").notNull().default(0),
  
  // Formula support
  formula: text("formula"), // Original formula for recalculation
  isManual: boolean("is_manual").default(false), // True if manually entered
  isTaxable: boolean("is_taxable").default(true),
  
  // Sorting
  sortOrder: integer("sort_order").default(0),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertQuoteLineItemSchema = createInsertSchema(quoteLineItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type QuoteLineItem = typeof quoteLineItems.$inferSelect;
export type InsertQuoteLineItem = z.infer<typeof insertQuoteLineItemSchema>;

// Digital Takeoffs table - measurements from plans
export const takeoffs = pgTable("takeoffs", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  
  // Link to job or quote
  jobId: text("job_id"),
  jobName: text("job_name"),
  quoteId: integer("quote_id"),
  
  // Plan file
  planFileName: text("plan_file_name"),
  planFilePath: text("plan_file_path"),
  planContentType: text("plan_content_type"),
  
  // Scale settings
  scaleRatio: real("scale_ratio"), // e.g., 1:100
  scaleUnit: text("scale_unit").default("mm"), // mm, m, inches
  scaleSource: text("scale_source").default("manual"), // manual, ai
  pixelsPerUnit: real("pixels_per_unit"), // How many PDF pixels = 1 real unit
  
  // AI Analysis metadata
  aiAnalysisStatus: text("ai_analysis_status").default("none"), // none, pending, processing, completed, failed
  aiDetectedScale: text("ai_detected_scale"), // Raw AI response for scale
  aiMaterialList: jsonb("ai_material_list").$type<Array<{
    category: string;
    itemType: string;
    description: string;
    estimatedArea?: number;
    confidence: number;
  }>>(),
  aiTakeoffItems: jsonb("ai_takeoff_items").$type<Array<{
    category: string; // walls, ceilings, cornices, insulation, doors_windows, other
    itemType: string; // wall_internal, ceiling_flat, cornice_cove_90, internal_corner, etc.
    name: string; // Descriptive name for quote
    location: string; // Where this applies
    quantity: number;
    unit: string; // sqm, lm, each
    heightMm?: number;
    notes?: string;
    confidence: number;
  }>>(),
  aiScopeGenerated: boolean("ai_scope_generated").default(false),
  
  // Status
  status: text("status").notNull().default("in_progress"), // in_progress, completed
  
  // Notes
  notes: text("notes"),
  
  // Tracking
  createdBy: text("created_by"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertTakeoffSchema = createInsertSchema(takeoffs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type Takeoff = typeof takeoffs.$inferSelect;
export type InsertTakeoff = z.infer<typeof insertTakeoffSchema>;

// Takeoff Pages - per-page PDF calibration and settings
export const takeoffPages = pgTable("takeoff_pages", {
  id: serial("id").primaryKey(),
  takeoffId: integer("takeoff_id").notNull(),
  
  // Page info
  pageNumber: integer("page_number").notNull(),
  pageName: text("page_name"), // Optional friendly name
  
  // Scale calibration (pixels per unit)
  pixelsPerUnit: real("pixels_per_unit"), // How many PDF pixels = 1 real unit
  scaleUnit: text("scale_unit").default("mm"), // mm, cm, m, inches, feet
  
  // Calibration reference line (stored for visual reference)
  calibrationLine: jsonb("calibration_line").$type<{
    startX: number;
    startY: number;
    endX: number;
    endY: number;
    realLength: number; // The real-world length the user entered
  }>(),
  
  // PDF rendering info
  pdfWidth: real("pdf_width"), // Original PDF page width in pixels
  pdfHeight: real("pdf_height"), // Original PDF page height in pixels
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertTakeoffPageSchema = createInsertSchema(takeoffPages).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type TakeoffPage = typeof takeoffPages.$inferSelect;
export type InsertTakeoffPage = z.infer<typeof insertTakeoffPageSchema>;

// Takeoff measurement categories for construction takeoffs
export const TAKEOFF_CATEGORIES = [
  { id: "walls", label: "Walls", color: "#00B4D8" },           // Cyan
  { id: "ceilings", label: "Ceilings", color: "#10B981" },     // Emerald
  { id: "floors", label: "Floors", color: "#F59E0B" },         // Amber
  { id: "cornices", label: "Cornices", color: "#8B5CF6" },     // Violet
  { id: "insulation", label: "Insulation", color: "#EC4899" }, // Pink
  { id: "doors", label: "Doors", color: "#06B6D4" },           // Teal
  { id: "windows", label: "Windows", color: "#84CC16" },       // Lime
  { id: "other", label: "Other/Misc", color: "#6B7280" },      // Gray
] as const;

export type TakeoffCategory = typeof TAKEOFF_CATEGORIES[number]["id"];

// Takeoff Measurements - individual measured areas/lengths
export const takeoffMeasurements = pgTable("takeoff_measurements", {
  id: serial("id").primaryKey(),
  takeoffId: integer("takeoff_id").notNull(),
  pageId: integer("page_id"), // Which PDF page this measurement is on
  
  // Measurement details
  name: text("name").notNull(),
  measurementType: text("measurement_type").notNull(), // area, length, count, rectangle, wall_area
  category: text("category").default("other"), // walls, ceilings, floors, cornices, insulation, doors, windows, other
  
  // Enhanced tagging for Bluebeam-style takeoffs
  level: text("level"), // Ground, First, Second, Roof, etc.
  room: text("room"), // Bed 1, Kitchen, Living, Ensuite, etc.
  itemType: text("item_type"), // References TAKEOFF_ITEM_TYPES: ceiling_area, wall_area, cornice, etc.
  
  // Values (in real-world units after scale conversion)
  value: real("value").notNull(), // sqm, lm, or count
  unit: text("unit").notNull(), // sqm, lm, each
  
  // Wall area calculation (length x height)
  heightMm: real("height_mm"), // Height in mm for wall area calculations
  lengthMm: real("length_mm"), // Measured length in mm for reference
  
  // Pricing/estimating
  rate: real("rate"), // Rate per unit ($/m², $/m, $/each)
  
  // Dimensions for rectangles
  width: real("width"), // Real-world width
  height: real("height"), // Real-world height
  
  // Material calculation
  materialName: text("material_name"),
  materialQuantity: real("material_quantity"),
  materialUnit: text("material_unit"),
  wasteFactor: real("waste_factor").default(1.1), // 10% waste default
  
  // Scale calibration reference (mmPerPx at time of measurement)
  mmPerPx: real("mm_per_px"), // Store the scale used for this measurement
  
  // Visual data for marking on plans (JSON coordinates in PDF pixels)
  coordinates: jsonb("coordinates").$type<{
    type: "polygon" | "line" | "point" | "rectangle";
    points: { x: number; y: number }[];
  }>(),
  color: text("color").default("#6B7280"),
  
  // Notes
  notes: text("notes"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertTakeoffMeasurementSchema = createInsertSchema(takeoffMeasurements).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type TakeoffMeasurement = typeof takeoffMeasurements.$inferSelect;
export type InsertTakeoffMeasurement = z.infer<typeof insertTakeoffMeasurementSchema>;

// Takeoff Parameters - Named reusable parameters from takeoff measurements (Jobtread-style)
// These become references like {Living Room} or {Deck Area} in budget formulas
export const takeoffParameters = pgTable("takeoff_parameters", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(), // Link to job for scoping
  takeoffId: integer("takeoff_id"), // Optional link to specific takeoff
  
  // Parameter identity
  name: text("name").notNull(), // Display name used in formulas, e.g., "Living Room", "Deck Area"
  
  // Parameter type (matches Jobtread types)
  paramType: text("param_type").notNull().default("number"), // number, area, linear, count, formula, picklist
  
  // Value storage
  value: real("value"), // Numeric value (for number, area, linear, count types)
  unit: text("unit"), // sqm, lm, each, etc.
  
  // For formula type - expression referencing other parameters
  formula: text("formula"), // e.g., "{Deck Area} - {Pool Area}"
  
  // For picklist type - available options
  picklistOptions: jsonb("picklist_options").$type<string[]>(),
  selectedOption: text("selected_option"),
  
  // Source tracking - which measurements contribute to this parameter
  measurementIds: jsonb("measurement_ids").$type<number[]>(), // Array of takeoff_measurement IDs
  
  // Category/trade for organization and color coding
  category: text("category"), // walls, ceilings, floors, labour, materials, etc.
  tradeColor: text("trade_color").default("#6B7280"), // Hex color for visual grouping
  
  // Metadata
  description: text("description"),
  isFromCatalog: boolean("is_from_catalog").default(false), // True if imported from parameter catalog
  catalogParameterId: integer("catalog_parameter_id"), // Link to catalog if applicable
  
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertTakeoffParameterSchema = createInsertSchema(takeoffParameters).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type TakeoffParameter = typeof takeoffParameters.$inferSelect;
export type InsertTakeoffParameter = z.infer<typeof insertTakeoffParameterSchema>;

// Scope Items - Single source of truth for the linked estimating pipeline
// Plans → AI Analysis → Scope Items → Takeoff → Budget → Quote
export const SCOPE_ITEM_STATUS = ["proposed", "in_takeoff", "validated", "budgeted", "locked"] as const;
export type ScopeItemStatus = typeof SCOPE_ITEM_STATUS[number];

export const scopeItems = pgTable("scope_items", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(),
  
  // Hierarchy for nested scope structure
  parentId: integer("parent_id"), // Self-referential for tree structure
  sortOrder: integer("sort_order").default(0),
  
  // Identification
  code: text("code"), // e.g., "1.1", "2.3.1" - hierarchical numbering
  name: text("name").notNull(), // Short name for display
  
  // Trade and categorization
  trade: text("trade"), // plaster, insulation, electrical, plumbing, etc.
  category: text("category"), // walls, ceilings, floors, labor, materials
  tradeColor: text("trade_color").default("#6B7280"),
  
  // Quantities - AI vs Human validated
  unit: text("unit").default("sqm"), // sqm, lm, each, hours
  aiQuantity: real("ai_quantity"), // AI-estimated quantity from plan analysis
  aiConfidence: real("ai_confidence"), // 0-1 confidence score
  validatedQuantity: real("validated_quantity"), // Human-verified quantity from takeoff
  finalQuantity: real("final_quantity"), // Final quantity to use (validated or AI)
  
  // Scope description for Scope of Works document
  scopeDescription: text("scope_description"), // Professional scope text for quoting
  scopeNotes: text("scope_notes"), // Internal notes
  
  // Pricing (can be overridden in budget)
  defaultUnitCost: real("default_unit_cost"),
  defaultMarginPercent: real("default_margin_percent"),
  
  // Status tracking through the pipeline
  status: text("status").notNull().default("proposed"), // proposed, in_takeoff, validated, budgeted, locked
  
  // Source tracking
  aiJobId: integer("ai_job_id"), // Which AI analysis created this
  planPageNumber: integer("plan_page_number"), // Which page of plans
  
  // Flags
  isFromAi: boolean("is_from_ai").default(false),
  isManuallyAdded: boolean("is_manually_added").default(false),
  isDeleted: boolean("is_deleted").default(false), // Soft delete for audit
  
  // Repeating Groups - for identical units (apartments, rooms, etc.)
  repeatGroupId: text("repeat_group_id"), // Groups identical items together
  repeatGroupName: text("repeat_group_name"), // Display name for the group (e.g., "Type A Units")
  repeatCount: integer("repeat_count").default(1), // Number of identical units (multiplier)
  isRepeatTemplate: boolean("is_repeat_template").default(false), // Template item for the group
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertScopeItemSchema = createInsertSchema(scopeItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type JobScopeItem = typeof scopeItems.$inferSelect;
export type InsertJobScopeItem = z.infer<typeof insertScopeItemSchema>;

// Scope Item Measurements - Links scope items to takeoff measurements (many-to-many)
// Allows multiple measurements to contribute to one scope item's validated quantity
export const scopeItemMeasurements = pgTable("scope_item_measurements", {
  id: serial("id").primaryKey(),
  scopeItemId: integer("scope_item_id").notNull(),
  measurementId: integer("measurement_id").notNull(),
  
  // Contribution tracking
  contributionType: text("contribution_type").default("add"), // add, subtract
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertScopeItemMeasurementSchema = createInsertSchema(scopeItemMeasurements).omit({
  id: true,
  createdAt: true,
});

export type ScopeItemMeasurement = typeof scopeItemMeasurements.$inferSelect;
export type InsertScopeItemMeasurement = z.infer<typeof insertScopeItemMeasurementSchema>;

// Takeoff AI Jobs - Track AI analysis jobs for takeoffs
export const takeoffAiJobs = pgTable("takeoff_ai_jobs", {
  id: serial("id").primaryKey(),
  takeoffId: integer("takeoff_id").notNull(),
  
  // Job type
  jobType: text("job_type").notNull(), // scale-extraction, material-detection, scope-synthesis
  
  // Status tracking
  status: text("status").notNull().default("pending"), // pending, processing, completed, failed
  progress: integer("progress").default(0), // 0-100 percent
  
  // Timing
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  
  // Input/Output
  inputData: jsonb("input_data").$type<{
    pageNumber?: number;
    measurements?: Array<{ id: number; type: string; value: number; unit: string }>;
    catalogIds?: number[];
    jobContext?: { jobName?: string; address?: string; clientName?: string };
  }>(),
  
  outputData: jsonb("output_data").$type<{
    // Scale extraction output
    detectedScale?: string;
    scaleRatio?: number;
    scaleUnit?: string;
    pixelsPerUnit?: number;
    confidence?: number;
    
    // Material detection output
    materials?: Array<{
      category: string;
      itemType: string;
      description: string;
      estimatedArea?: number;
      catalogItemId?: number;
      confidence: number;
    }>;
    
    // Scope synthesis output
    scopeText?: string;
    sections?: Array<{
      title: string;
      content: string;
    }>;
    
    // Enhanced AI analysis output (supports both legacy and new cost-group format)
    takeoffItems?: Array<{
      // Legacy fields
      area?: string;
      measurementType?: string;
      value?: number;
      // New cost-group fields
      category?: string;
      itemType?: string;
      name?: string;
      location?: string;
      quantity?: number;
      unit?: string;
      notes?: string;
      confidence?: number;
      costGroupPath?: string;
      costCode?: string;
      costType?: string;
      heightMm?: number;
    }>;
    rooms?: Array<{
      name: string;
      area?: number;
      wallArea?: number;
      ceilingArea?: number;
    }>;
    ceilingSchedule?: unknown;
    insulationSchedule?: unknown;
    specialAreas?: unknown;
    notes?: string[];
    tradePacks?: Record<string, {
      scopeItems?: Array<{
        costGroupPath?: string;
        costCode?: string;
        costType?: string;
        item?: string;
        description?: string;
        unit?: string;
        quantity?: number;
        needsConfirmation?: boolean;
        confidence?: number;
      }>;
      flags?: string[];
    }>;
  }>(),
  
  // Error handling
  error: text("error"),
  retryCount: integer("retry_count").default(0),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertTakeoffAiJobSchema = createInsertSchema(takeoffAiJobs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type TakeoffAiJob = typeof takeoffAiJobs.$inferSelect;
export type InsertTakeoffAiJob = z.infer<typeof insertTakeoffAiJobSchema>;

// ========================================
// AI SCOPE OF WORKS MODULE
// ========================================

// Scope Item type for AI-extracted data
export const scopeItemSchema = z.object({
  category: z.string(),
  description: z.string(),
  area: z.string().optional(),
  specifications: z.array(z.string()).optional(),
  estimatedQuantity: z.string().optional(),
  notes: z.string().optional(),
});

export type ScopeItem = z.infer<typeof scopeItemSchema>;

// Scope of Works - AI-generated scope documents from plans
export const scopeOfWorks = pgTable("scope_of_works", {
  id: serial("id").primaryKey(),
  
  // Link to takeoff or job
  takeoffId: integer("takeoff_id"),
  jobId: text("job_id"),
  jobName: text("job_name"),
  
  // Document info
  name: text("name").notNull(),
  status: text("status").notNull().default("draft"), // draft, finalized
  
  // AI-generated content (markdown format)
  content: text("content"),
  
  // Structured data extracted by AI
  scopeItems: jsonb("scope_items").$type<ScopeItem[]>(),
  
  // Metadata
  projectSummary: text("project_summary"),
  buildingType: text("building_type"), // residential, commercial, industrial
  totalRooms: integer("total_rooms"),
  
  // Generation info
  pagesAnalyzed: integer("pages_analyzed"),
  generatedAt: timestamp("generated_at"),
  aiModel: text("ai_model").default("gpt-4o"),
  confidence: real("confidence"),
  
  // User edits
  editedAt: timestamp("edited_at"),
  editedBy: text("edited_by"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertScopeOfWorksSchema = createInsertSchema(scopeOfWorks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type ScopeOfWorks = typeof scopeOfWorks.$inferSelect;
export type InsertScopeOfWorks = z.infer<typeof insertScopeOfWorksSchema>;

// ========================================
// JOB BUDGETS MODULE
// ========================================

// Job Budgets - Budget tracking for jobs
export const jobBudgets = pgTable("job_budgets", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(), // JobTread job ID
  jobName: text("job_name"),
  
  // Budget amounts
  laborBudget: real("labor_budget").default(0),
  materialsBudget: real("materials_budget").default(0),
  overheadBudget: real("overhead_budget").default(0),
  contingencyBudget: real("contingency_budget").default(0),
  
  // Total budget (calculated or set manually)
  totalBudget: real("total_budget").default(0),
  
  // Budget status
  status: text("status").notNull().default("active"), // active, closed, over_budget
  
  // Notes
  notes: text("notes"),
  
  // Tracking
  createdBy: text("created_by"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobBudgetSchema = createInsertSchema(jobBudgets).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type JobBudget = typeof jobBudgets.$inferSelect;
export type InsertJobBudget = z.infer<typeof insertJobBudgetSchema>;

// ========================================
// PARAMETERS / FORMULAS MODULE
// ========================================

// Parameter Definitions - Reusable formulas for calculations
export const parameterDefinitions = pgTable("parameter_definitions", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(), // e.g., "plaster_per_sqm", "labor_hours_per_sqm"
  name: text("name").notNull(),
  description: text("description"),
  
  // Formula expression (e.g., "area * 1.1 * unitRate")
  expression: text("expression").notNull(),
  
  // Default values for variables in the expression
  defaultValues: jsonb("default_values").$type<Record<string, number>>(),
  
  // Output unit
  outputUnit: text("output_unit"), // sqm, lm, hours, kg, each, $, etc.
  
  // Category for organization
  category: text("category"), // materials, labor, equipment, overhead
  
  // Is this a system default or user-created?
  isSystem: boolean("is_system").default(false),
  
  // Active status
  isActive: boolean("is_active").default(true),
  
  // Tracking
  createdBy: text("created_by"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertParameterDefinitionSchema = createInsertSchema(parameterDefinitions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type ParameterDefinition = typeof parameterDefinitions.$inferSelect;
export type InsertParameterDefinition = z.infer<typeof insertParameterDefinitionSchema>;

// Parameter Variables - Define what variables a parameter uses
export const parameterVariables = pgTable("parameter_variables", {
  id: serial("id").primaryKey(),
  parameterId: integer("parameter_id").notNull(),
  
  // Variable info
  variableName: text("variable_name").notNull(), // e.g., "area", "length", "unitRate"
  displayName: text("display_name").notNull(), // e.g., "Wall Area", "Unit Rate"
  
  // Source of value
  sourceType: text("source_type").notNull(), // manual, takeoff_measurement, quote_line, constant
  sourceId: integer("source_id"), // ID of takeoff measurement if sourceType is takeoff_measurement
  
  // Default value if no source
  defaultValue: real("default_value").default(0),
  
  // Unit for display
  unit: text("unit"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertParameterVariableSchema = createInsertSchema(parameterVariables).omit({
  id: true,
  createdAt: true,
});

export type ParameterVariable = typeof parameterVariables.$inferSelect;
export type InsertParameterVariable = z.infer<typeof insertParameterVariableSchema>;

// ========================================
// PURCHASE ORDERS MODULE
// ========================================

// Purchase Orders - Ordering materials from vendors
export const purchaseOrders = pgTable("purchase_orders", {
  id: serial("id").primaryKey(),
  poNumber: text("po_number").notNull().unique(),
  
  // Job reference
  jobId: text("job_id"),
  jobName: text("job_name"),
  
  // Vendor info
  vendorId: text("vendor_id"), // JobTread vendor ID
  vendorName: text("vendor_name").notNull(),
  vendorEmail: text("vendor_email"),
  vendorPhone: text("vendor_phone"),
  
  // Delivery info
  deliveryAddress: text("delivery_address"),
  deliveryDate: timestamp("delivery_date"),
  deliveryNotes: text("delivery_notes"),
  
  // Totals
  subtotal: real("subtotal").default(0),
  gst: real("gst").default(0),
  total: real("total").default(0),
  
  // Status workflow
  status: text("status").notNull().default("draft"), // draft, sent, confirmed, delivered, cancelled
  
  // Dates
  issueDate: timestamp("issue_date"),
  sentAt: timestamp("sent_at"),
  confirmedAt: timestamp("confirmed_at"),
  deliveredAt: timestamp("delivered_at"),
  
  // Link to takeoff (if quantities derived from takeoff)
  takeoffId: integer("takeoff_id"),
  
  // Notes
  internalNotes: text("internal_notes"),
  
  // Tracking
  createdBy: text("created_by"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertPurchaseOrderSchema = createInsertSchema(purchaseOrders).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  poNumber: z.string().optional(), // Auto-generated if not provided
});

export type PurchaseOrder = typeof purchaseOrders.$inferSelect;
export type InsertPurchaseOrder = z.infer<typeof insertPurchaseOrderSchema>;

// Purchase Order Line Items
export const purchaseOrderItems = pgTable("purchase_order_items", {
  id: serial("id").primaryKey(),
  purchaseOrderId: integer("purchase_order_id").notNull(),
  
  // Item details
  description: text("description").notNull(),
  partNumber: text("part_number"), // SKU or part number
  
  // Quantities and pricing
  quantity: real("quantity").notNull().default(1),
  unit: text("unit"), // sqm, lm, each, kg, etc.
  unitPrice: real("unit_price").notNull().default(0),
  amount: real("amount").notNull().default(0),
  
  // Jobtread-style budget linkage for usage tracking
  budgetItemId: integer("budget_item_id"), // Link to budget item for audit trail
  
  // Link to parameter (if quantity calculated from formula)
  parameterId: integer("parameter_id"),
  
  // Link to takeoff measurement (if derived from takeoff)
  takeoffMeasurementId: integer("takeoff_measurement_id"),
  
  // Sorting
  sortOrder: integer("sort_order").default(0),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertPurchaseOrderItemSchema = createInsertSchema(purchaseOrderItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type PurchaseOrderItem = typeof purchaseOrderItems.$inferSelect;
export type InsertPurchaseOrderItem = z.infer<typeof insertPurchaseOrderItemSchema>;

// ========================================
// JOB ORDERS / WORK ORDERS MODULE
// ========================================

// Job Orders - Work assignments for field workers
export const jobOrders = pgTable("job_orders", {
  id: serial("id").primaryKey(),
  orderNumber: text("order_number").notNull().unique(),
  
  // Job reference
  jobId: text("job_id").notNull(),
  jobName: text("job_name"),
  
  // Assignment
  assignedToId: integer("assigned_to_id"), // Employee ID
  assignedToName: text("assigned_to_name"),
  
  // Schedule
  scheduledDate: timestamp("scheduled_date"),
  scheduledStartTime: text("scheduled_start_time"), // "08:00"
  scheduledEndTime: text("scheduled_end_time"), // "16:00"
  estimatedHours: real("estimated_hours"),
  
  // Work details
  title: text("title").notNull(),
  description: text("description"),
  workInstructions: text("work_instructions"),
  
  // Location
  siteAddress: text("site_address"),
  siteContactName: text("site_contact_name"),
  siteContactPhone: text("site_contact_phone"),
  
  // Status workflow
  status: text("status").notNull().default("draft"), // draft, scheduled, in_progress, completed, cancelled
  priority: text("priority").default("normal"), // low, normal, high, urgent
  
  // Completion tracking
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  actualHours: real("actual_hours"),
  
  // Link to takeoff (if work derived from takeoff)
  takeoffId: integer("takeoff_id"),
  
  // Notes
  internalNotes: text("internal_notes"),
  completionNotes: text("completion_notes"),
  
  // Tracking
  createdBy: text("created_by"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobOrderSchema = createInsertSchema(jobOrders).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  orderNumber: z.string().optional(), // Auto-generated if not provided
});

export type JobOrder = typeof jobOrders.$inferSelect;
export type InsertJobOrder = z.infer<typeof insertJobOrderSchema>;

// Job Order Tasks - Individual tasks within a job order
export const jobOrderTasks = pgTable("job_order_tasks", {
  id: serial("id").primaryKey(),
  jobOrderId: integer("job_order_id").notNull(),
  
  // Task details
  description: text("description").notNull(),
  
  // Quantities (calculated from parameters or manual)
  quantity: real("quantity").default(1),
  unit: text("unit"),
  
  // Link to parameter (if quantity calculated from formula)
  parameterId: integer("parameter_id"),
  
  // Link to takeoff measurement (if derived from takeoff)
  takeoffMeasurementId: integer("takeoff_measurement_id"),
  
  // Estimated time
  estimatedHours: real("estimated_hours"),
  actualHours: real("actual_hours"),
  
  // Status
  status: text("status").notNull().default("pending"), // pending, in_progress, completed, skipped
  completedAt: timestamp("completed_at"),
  
  // Sorting
  sortOrder: integer("sort_order").default(0),
  
  // Notes
  notes: text("notes"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobOrderTaskSchema = createInsertSchema(jobOrderTasks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type JobOrderTask = typeof jobOrderTasks.$inferSelect;
export type InsertJobOrderTask = z.infer<typeof insertJobOrderTaskSchema>;

// ========================================
// BUSINESS COSTING MODULE
// ========================================

// Business Costing Settings - Global settings for cost calculations
export const businessCostingSettings = pgTable("business_costing_settings", {
  id: serial("id").primaryKey(),
  
  // Employee On-Costs (as percentages)
  superannuationPct: real("superannuation_pct").default(11.5), // Current super rate
  workersCompPct: real("workers_comp_pct").default(3.0),
  payrollTaxPct: real("payroll_tax_pct").default(0), // Only if over threshold
  leaveLoadingPct: real("leave_loading_pct").default(4.0), // Annual leave provision (full-time)
  sickLeavePct: real("sick_leave_pct").default(4.0), // Sick leave provision
  publicHolidaysPct: real("public_holidays_pct").default(4.0), // Public holiday provision
  otherOnCostsPct: real("other_on_costs_pct").default(0), // Training, uniforms, etc.
  
  // Employment type settings
  partTimeAccruesLeave: boolean("part_time_accrues_leave").default(true), // Part-time accrues leave pro-rata (Australian default)
  
  // Billable Hours Configuration
  weeksPerYear: integer("weeks_per_year").default(48), // Accounting for leave
  hoursPerWeek: integer("hours_per_week").default(38),
  utilizationPct: real("utilization_pct").default(75), // % of time that's billable
  
  // Number of employees (for overhead distribution)
  numFieldWorkers: integer("num_field_workers").default(1),
  
  // Profit Target
  targetProfitMarginPct: real("target_profit_margin_pct").default(20),
  
  // Notes
  notes: text("notes"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertBusinessCostingSettingsSchema = createInsertSchema(businessCostingSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type BusinessCostingSettings = typeof businessCostingSettings.$inferSelect;
export type InsertBusinessCostingSettings = z.infer<typeof insertBusinessCostingSettingsSchema>;

// Overhead Items - Individual business overhead costs
export const overheadItems = pgTable("overhead_items", {
  id: serial("id").primaryKey(),
  
  // Item details
  name: text("name").notNull(),
  category: text("category").notNull(), // premises, vehicles, equipment, insurance, admin, other
  
  // Cost (annual or monthly with frequency)
  amount: real("amount").notNull(),
  frequency: text("frequency").notNull().default("monthly"), // monthly, quarterly, annually
  annualAmount: real("annual_amount").notNull(), // Calculated annual total
  
  // Notes
  notes: text("notes"),
  
  // Status
  isActive: boolean("is_active").default(true),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertOverheadItemSchema = createInsertSchema(overheadItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type OverheadItem = typeof overheadItems.$inferSelect;
export type InsertOverheadItem = z.infer<typeof insertOverheadItemSchema>;

// ========================================
// EMPLOYEE ALLOWANCES & BENEFITS MODULE
// ========================================

// Allowance Types - Standard allowance categories
export const allowanceTypes = pgTable("allowance_types", {
  id: serial("id").primaryKey(),
  
  // Type details
  name: text("name").notNull(), // Travel and Fares, Leading Hand, Tool Allowance, Industry Allowance
  code: text("code").notNull().unique(), // travel_fares, leading_hand, tool, industry
  description: text("description"),
  
  // Default rate (can be overridden per employee)
  defaultRate: real("default_rate").default(0),
  defaultRateType: text("default_rate_type").notNull().default("hourly"), // hourly, daily, weekly, per_shift
  
  // Taxable and super
  isTaxable: boolean("is_taxable").default(true),
  includeInSuper: boolean("include_in_super").default(false),
  
  // Status
  isActive: boolean("is_active").default(true),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertAllowanceTypeSchema = createInsertSchema(allowanceTypes).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type AllowanceType = typeof allowanceTypes.$inferSelect;
export type InsertAllowanceType = z.infer<typeof insertAllowanceTypeSchema>;

// Employee Allowances - Allowances assigned to specific employees
export const employeeAllowances = pgTable("employee_allowances", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  allowanceTypeId: integer("allowance_type_id").notNull(),
  
  // Rate configuration (overrides allowance type defaults)
  rate: real("rate").notNull(),
  rateType: text("rate_type").notNull().default("hourly"), // hourly, daily, weekly, per_shift
  
  // Effective period
  effectiveStart: timestamp("effective_start").default(sql`CURRENT_TIMESTAMP`).notNull(),
  effectiveEnd: timestamp("effective_end"),
  
  // Optional cost code for accounting
  costCode: text("cost_code"),
  
  // Status
  isActive: boolean("is_active").default(true),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertEmployeeAllowanceSchema = createInsertSchema(employeeAllowances).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type EmployeeAllowance = typeof employeeAllowances.$inferSelect;
export type InsertEmployeeAllowance = z.infer<typeof insertEmployeeAllowanceSchema>;

// Fuel Cards - Assigned to employees
export const fuelCards = pgTable("fuel_cards", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id"),
  
  // Card details
  cardNumber: text("card_number").notNull().unique(),
  provider: text("provider"), // Shell, BP, Caltex, etc.
  
  // Limits
  monthlyLimit: real("monthly_limit"),
  perTransactionLimit: real("per_transaction_limit"),
  
  // Vehicle assignment
  vehicleRego: text("vehicle_rego"),
  vehicleDescription: text("vehicle_description"),
  
  // Status
  status: text("status").notNull().default("active"), // active, suspended, cancelled
  
  // Dates
  issuedDate: timestamp("issued_date"),
  expiryDate: timestamp("expiry_date"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertFuelCardSchema = createInsertSchema(fuelCards).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type FuelCard = typeof fuelCards.$inferSelect;
export type InsertFuelCard = z.infer<typeof insertFuelCardSchema>;

// Fuel Transactions - Individual fuel card swipes
export const fuelTransactions = pgTable("fuel_transactions", {
  id: serial("id").primaryKey(),
  fuelCardId: integer("fuel_card_id").notNull(),
  employeeId: integer("employee_id"),
  
  // Transaction details
  transactionDate: timestamp("transaction_date").notNull(),
  amount: real("amount").notNull(),
  litres: real("litres"),
  pricePerLitre: real("price_per_litre"),
  fuelType: text("fuel_type"), // diesel, unleaded, premium
  
  // Location
  merchantName: text("merchant_name"),
  merchantLocation: text("merchant_location"),
  
  // Vehicle info at time of transaction
  odometerReading: real("odometer_reading"),
  
  // Optional job link (if fuel was for a specific job)
  jobId: text("job_id"),
  jobName: text("job_name"),
  
  // Receipt
  receiptNumber: text("receipt_number"),
  receiptPath: text("receipt_path"), // Object storage path
  
  // Notes
  notes: text("notes"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertFuelTransactionSchema = createInsertSchema(fuelTransactions).omit({
  id: true,
  createdAt: true,
});

export type FuelTransaction = typeof fuelTransactions.$inferSelect;
export type InsertFuelTransaction = z.infer<typeof insertFuelTransactionSchema>;

// Reimbursements - Ad-hoc expense claims
export const reimbursements = pgTable("reimbursements", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  
  // Claim details
  description: text("description").notNull(),
  category: text("category").notNull(), // fuel, tools, materials, parking, other
  amount: real("amount").notNull(),
  
  // Receipt/proof
  receiptPath: text("receipt_path"),
  receiptDate: timestamp("receipt_date"),
  
  // Optional job link
  jobId: text("job_id"),
  jobName: text("job_name"),
  invoiceId: integer("invoice_id"),
  
  // Status workflow
  status: text("status").notNull().default("pending"), // pending, approved, rejected, paid
  
  // Approval
  submittedAt: timestamp("submitted_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  reviewedBy: text("reviewed_by"),
  reviewedAt: timestamp("reviewed_at"),
  rejectionReason: text("rejection_reason"),
  paidAt: timestamp("paid_at"),
  
  // Notes
  notes: text("notes"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertReimbursementSchema = createInsertSchema(reimbursements).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type Reimbursement = typeof reimbursements.$inferSelect;
export type InsertReimbursement = z.infer<typeof insertReimbursementSchema>;

// ========================================
// EMPLOYEE DISCIPLINE & DEFECT TRACKING
// ========================================

// Strike Categories - Types of infractions
export const strikeCategories = pgTable("strike_categories", {
  id: serial("id").primaryKey(),
  
  // Category details
  name: text("name").notNull(),
  description: text("description"),
  defaultPoints: integer("default_points").default(1), // How many "points" this category adds
  
  // Severity
  severity: text("severity").notNull().default("minor"), // minor, moderate, major, critical
  
  // Status
  isActive: boolean("is_active").default(true),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertStrikeCategorySchema = createInsertSchema(strikeCategories).omit({
  id: true,
  createdAt: true,
});

export type StrikeCategory = typeof strikeCategories.$inferSelect;
export type InsertStrikeCategory = z.infer<typeof insertStrikeCategorySchema>;

// Employee Strikes - Individual strike/warning records
export const employeeStrikes = pgTable("employee_strikes", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  categoryId: integer("category_id"),
  
  // Strike details
  incidentDate: timestamp("incident_date").notNull(),
  description: text("description").notNull(),
  
  // Type of action
  actionType: text("action_type").notNull().default("warning"), // verbal_warning, written_warning, final_warning, strike, termination
  
  // Points/severity
  points: integer("points").default(1),
  
  // Optional job link
  jobId: text("job_id"),
  jobName: text("job_name"),
  
  // Associated defect (if this strike is related to a defect)
  defectId: integer("defect_id"),
  
  // Documentation
  documentPath: text("document_path"), // Signed warning letter, etc.
  
  // Acknowledgment
  acknowledged: boolean("acknowledged").default(false),
  acknowledgedAt: timestamp("acknowledged_at"),
  employeeSignaturePath: text("employee_signature_path"),
  
  // Issued by
  issuedBy: text("issued_by"),
  issuedAt: timestamp("issued_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  
  // Expiry (some warnings expire after a period)
  expiryDate: timestamp("expiry_date"),
  
  // Notes
  notes: text("notes"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertEmployeeStrikeSchema = createInsertSchema(employeeStrikes).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type EmployeeStrike = typeof employeeStrikes.$inferSelect;
export type InsertEmployeeStrike = z.infer<typeof insertEmployeeStrikeSchema>;

// Job Defects - Defects/issues found on jobs
export const jobDefects = pgTable("job_defects", {
  id: serial("id").primaryKey(),
  
  // Job link
  jobId: text("job_id"),
  jobName: text("job_name"),
  
  // Defect details
  title: text("title").notNull(),
  description: text("description").notNull(),
  location: text("location"), // Where on the job site
  
  // Severity
  severity: text("severity").notNull().default("minor"), // minor, moderate, major, critical
  
  // Status workflow
  status: text("status").notNull().default("reported"), // reported, assigned, in_progress, fixed, verified, closed
  
  // Responsible employee(s)
  responsibleEmployeeId: integer("responsible_employee_id"),
  
  // Fix tracking
  assignedTo: integer("assigned_to"), // Employee assigned to fix
  fixStartedAt: timestamp("fix_started_at"),
  fixCompletedAt: timestamp("fix_completed_at"),
  fixHours: real("fix_hours"), // Time taken to fix
  estimatedFixHours: real("estimated_fix_hours"), // Estimated hours to fix (for costing)
  
  // Cost tracking
  materialsCost: real("materials_cost").default(0),
  laborCost: real("labor_cost").default(0),
  otherCosts: real("other_costs").default(0),
  totalCost: real("total_cost").default(0),
  
  // Verification
  verifiedBy: text("verified_by"),
  verifiedAt: timestamp("verified_at"),
  
  // Reported by
  reportedBy: text("reported_by"),
  reportedAt: timestamp("reported_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  
  // Notes
  rootCause: text("root_cause"),
  preventiveMeasures: text("preventive_measures"),
  notes: text("notes"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobDefectSchema = createInsertSchema(jobDefects).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type JobDefect = typeof jobDefects.$inferSelect;
export type InsertJobDefect = z.infer<typeof insertJobDefectSchema>;

// Defect Photos - Photos associated with defects
export const defectPhotos = pgTable("defect_photos", {
  id: serial("id").primaryKey(),
  defectId: integer("defect_id").notNull(),
  
  // Photo details
  photoPath: text("photo_path").notNull(), // Object storage path
  photoType: text("photo_type").notNull().default("before"), // before, during, after
  caption: text("caption"),
  
  // Metadata
  takenAt: timestamp("taken_at"),
  takenBy: text("taken_by"),
  
  // GPS (if captured)
  lat: real("lat"),
  lng: real("lng"),
  
  // Sort order
  sortOrder: integer("sort_order").default(0),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertDefectPhotoSchema = createInsertSchema(defectPhotos).omit({
  id: true,
  createdAt: true,
});

export type DefectPhoto = typeof defectPhotos.$inferSelect;
export type InsertDefectPhoto = z.infer<typeof insertDefectPhotoSchema>;

// Job Variations - Extra charges to builders for additional work
export const jobVariations = pgTable("job_variations", {
  id: serial("id").primaryKey(),
  
  // Job link
  jobId: text("job_id").notNull(),
  jobName: text("job_name"),
  
  // Variation details
  variationNumber: text("variation_number"), // e.g., "VAR-001"
  title: text("title").notNull(),
  description: text("description"),
  reason: text("reason"), // Why the variation is needed
  
  // Status workflow
  status: text("status").notNull().default("draft"), // draft, submitted, approved, rejected
  
  // Financials (calculated from line items)
  subtotal: real("subtotal").default(0),
  markupPercent: real("markup_percent").default(0),
  markupAmount: real("markup_amount").default(0),
  taxPercent: real("tax_percent").default(10), // Default 10% GST
  taxAmount: real("tax_amount").default(0),
  totalAmount: real("total_amount").default(0),
  
  // Customer visibility
  showToCustomer: boolean("show_to_customer").default(true),
  
  // Submission tracking
  submittedBy: text("submitted_by"),
  submittedAt: timestamp("submitted_at"),
  
  // Approval tracking
  approvedBy: text("approved_by"),
  approvedAt: timestamp("approved_at"),
  rejectedBy: text("rejected_by"),
  rejectedAt: timestamp("rejected_at"),
  rejectionReason: text("rejection_reason"),
  
  // Notes
  internalNotes: text("internal_notes"),
  customerNotes: text("customer_notes"),
  
  createdBy: text("created_by"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobVariationSchema = createInsertSchema(jobVariations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type JobVariation = typeof jobVariations.$inferSelect;
export type InsertJobVariation = z.infer<typeof insertJobVariationSchema>;

// Variation Line Items - Individual charges within a variation
export const jobVariationLineItems = pgTable("job_variation_line_items", {
  id: serial("id").primaryKey(),
  variationId: integer("variation_id").notNull(),
  
  // Item details
  description: text("description").notNull(),
  quantity: real("quantity").notNull().default(1),
  unit: text("unit").default("ea"), // ea, m2, m, hrs, etc.
  unitCost: real("unit_cost").notNull().default(0),
  totalCost: real("total_cost").notNull().default(0), // quantity * unitCost
  
  // Category
  category: text("category"), // labor, materials, equipment, subcontractor
  
  // Sort order
  sortOrder: integer("sort_order").default(0),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobVariationLineItemSchema = createInsertSchema(jobVariationLineItems).omit({
  id: true,
  createdAt: true,
});

export type JobVariationLineItem = typeof jobVariationLineItems.$inferSelect;
export type InsertJobVariationLineItem = z.infer<typeof insertJobVariationLineItemSchema>;

// Variation Photos - Photos associated with variations
export const jobVariationPhotos = pgTable("job_variation_photos", {
  id: serial("id").primaryKey(),
  variationId: integer("variation_id").notNull(),
  
  // Photo details
  photoPath: text("photo_path").notNull(), // Object storage path
  caption: text("caption"),
  
  // Metadata
  uploadedAt: timestamp("uploaded_at").default(sql`CURRENT_TIMESTAMP`),
  uploadedBy: text("uploaded_by"),
  
  // Sort order
  sortOrder: integer("sort_order").default(0),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobVariationPhotoSchema = createInsertSchema(jobVariationPhotos).omit({
  id: true,
  createdAt: true,
});

export type JobVariationPhoto = typeof jobVariationPhotos.$inferSelect;
export type InsertJobVariationPhoto = z.infer<typeof insertJobVariationPhotoSchema>;

// Daily Logs - Required completion by job supervisor before clock-out
export const dailyLogs = pgTable("daily_logs", {
  id: serial("id").primaryKey(),
  
  // Job and employee references
  jobId: text("job_id").notNull(), // JobTread job ID
  jobName: text("job_name"),
  jobAddress: text("job_address"), // Work address for the job
  date: timestamp("date").notNull(), // Date of the work
  
  // Who was in charge of the job that day (pick from internal employees)
  supervisorId: integer("supervisor_id").notNull(), // Employee ID of who was in charge
  
  // Who created this log
  createdById: integer("created_by_id").notNull(), // Employee ID who clocked out
  
  // Associated time entry (if any)
  timeEntryId: integer("time_entry_id"),
  
  // Scope of Works Completed Today (required)
  workPerformed: text("work_performed").notNull(),
  
  // Is the job running ahead / on schedule / behind? (required)
  scheduleStatus: text("schedule_status"), // 'ahead', 'on_schedule', 'behind'
  
  // Were there any disruptions? (required)
  disruptions: text("disruptions"),
  hadDisruptions: boolean("had_disruptions").default(false),
  
  // Any tasks performed today outside the quoted scope?
  outOfScopeTasks: text("out_of_scope_tasks"),
  
  // What materials are running low or required?
  materialsNeeded: text("materials_needed"),
  
  // List any defects, damages, or errors needing rectification
  defectsAndErrors: text("defects_and_errors"),
  
  // Any safety hazards identified? Corrective actions taken (required)
  safetyHazards: text("safety_hazards"),
  hadSafetyHazards: boolean("had_safety_hazards").default(false),
  
  // SWMS followed? (yes/no) (required)
  swmsFollowed: boolean("swms_followed").default(true),
  
  // Any near misses or incidents?
  nearMisses: text("near_misses"),
  hadNearMisses: boolean("had_near_misses").default(false),
  
  // Site Cleanliness (required) - 'poor', 'fair', 'good', 'excellent'
  siteCleanliness: text("site_cleanliness"),
  
  // What is left to complete? (required)
  workRemaining: text("work_remaining"),
  
  // Completion Check (End-of-task Only) - is this task complete?
  isTaskComplete: boolean("is_task_complete").default(false),
  completionNotes: text("completion_notes"),
  
  // Internal Notes (private)
  internalNotes: text("internal_notes"),
  
  // Legacy fields for backward compatibility
  materialsUsed: text("materials_used"),
  issuesEncountered: text("issues_encountered"),
  nextDayPlan: text("next_day_plan"),
  safetyIncidents: boolean("safety_incidents").default(false),
  safetyNotes: text("safety_notes"),
  weatherConditions: text("weather_conditions"),
  
  // Worker count
  totalWorkersOnSite: integer("total_workers_on_site").default(1),
  
  // Hours worked on this job today
  hoursWorked: real("hours_worked"),
  
  // Status - draft until photos uploaded and submitted
  status: text("status").notNull().default("draft"), // draft, submitted, reviewed
  
  // Photo requirements
  photosRequired: integer("photos_required").default(1), // Minimum photos needed
  photosUploaded: integer("photos_uploaded").default(0), // Current count
  
  // Review tracking
  reviewedBy: text("reviewed_by"),
  reviewedAt: timestamp("reviewed_at"),
  reviewNotes: text("review_notes"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertDailyLogSchema = createInsertSchema(dailyLogs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type DailyLog = typeof dailyLogs.$inferSelect;
export type InsertDailyLog = z.infer<typeof insertDailyLogSchema>;

// Daily Log Photos - Photos associated with daily logs
export const dailyLogPhotos = pgTable("daily_log_photos", {
  id: serial("id").primaryKey(),
  dailyLogId: integer("daily_log_id").notNull(),
  
  // Photo details
  photoPath: text("photo_path").notNull(), // Object storage path
  photoType: text("photo_type").notNull().default("progress"), // progress, completion, issue, safety, materials
  caption: text("caption"),
  
  // Metadata
  takenAt: timestamp("taken_at"),
  takenBy: integer("taken_by"), // Employee ID who took the photo
  
  // GPS (if captured)
  lat: real("lat"),
  lng: real("lng"),
  
  // Sort order
  sortOrder: integer("sort_order").default(0),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertDailyLogPhotoSchema = createInsertSchema(dailyLogPhotos).omit({
  id: true,
  createdAt: true,
});

export type DailyLogPhoto = typeof dailyLogPhotos.$inferSelect;
export type InsertDailyLogPhoto = z.infer<typeof insertDailyLogPhotoSchema>;

// ========================================
// SWMS (Safe Work Method Statement) MODULE
// ========================================

// SWMS Templates - Master templates for different task types
export const swmsTemplates = pgTable("swms_templates", {
  id: serial("id").primaryKey(),
  
  // Template info
  name: text("name").notNull(), // e.g., "Plastering - Residential", "Ceiling Installation"
  description: text("description"),
  taskType: text("task_type").notNull(), // plastering, ceiling, insulation, cornices, etc.
  
  // Template PDF stored in object storage
  templatePath: text("template_path").notNull(), // Path to the base PDF template
  
  // Hazards and controls (structured data for the template)
  hazards: jsonb("hazards").$type<Array<{
    hazard: string;
    risk: string;
    controls: string[];
  }>>(),
  
  // PPE requirements
  ppeRequired: text("ppe_required").array(),
  
  // Version control
  version: integer("version").default(1),
  isActive: boolean("is_active").default(true),
  
  // Audit
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertSwmsTemplateSchema = createInsertSchema(swmsTemplates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type SwmsTemplate = typeof swmsTemplates.$inferSelect;
export type InsertSwmsTemplate = z.infer<typeof insertSwmsTemplateSchema>;

// Job SWMS Documents - Generated SWMS for a specific job (ONE per job/task type)
export const jobSwmsDocuments = pgTable("job_swms_documents", {
  id: serial("id").primaryKey(),
  
  // Link to template
  templateId: integer("template_id").notNull(),
  
  // Job reference
  jobId: text("job_id").notNull(), // JobTread job ID
  jobName: text("job_name"),
  jobAddress: text("job_address"), // AI-filled from job data
  
  // Generated document (PDF with address filled in by AI)
  documentPath: text("document_path"), // Path to the generated PDF in object storage
  
  // Document status
  status: text("status").notNull().default("pending"), // pending, active, completed, archived
  
  // First signature creates the document
  firstSignedAt: timestamp("first_signed_at"),
  firstSignedBy: integer("first_signed_by"), // Employee ID
  
  // Last signature date
  lastSignedAt: timestamp("last_signed_at"),
  
  // Total signatures count
  signatureCount: integer("signature_count").default(0),
  
  // Customer portal access
  customerAccessToken: text("customer_access_token"), // Unique token for customer portal
  customerViewedAt: timestamp("customer_viewed_at"),
  
  // Audit
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobSwmsDocumentSchema = createInsertSchema(jobSwmsDocuments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type JobSwmsDocument = typeof jobSwmsDocuments.$inferSelect;
export type InsertJobSwmsDocument = z.infer<typeof insertJobSwmsDocumentSchema>;

// SWMS Signatures - Individual signatures on a job's SWMS document
export const swmsSignatures = pgTable("swms_signatures", {
  id: serial("id").primaryKey(),
  
  // Link to the job SWMS document
  jobSwmsId: integer("job_swms_id").notNull(),
  
  // Employee who signed
  employeeId: integer("employee_id").notNull(),
  employeeName: text("employee_name").notNull(),
  
  // Signature data
  signatureData: text("signature_data").notNull(), // Base64 encoded signature image
  signaturePath: text("signature_path"), // Path if stored as image file
  
  // When signed
  signedAt: timestamp("signed_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  
  // GPS location when signed (for verification)
  lat: real("lat"),
  lng: real("lng"),
  
  // IP address for audit
  ipAddress: text("ip_address"),
  
  // Device info
  deviceInfo: text("device_info"),
});

export const insertSwmsSignatureSchema = createInsertSchema(swmsSignatures).omit({
  id: true,
  signedAt: true,
});

export type SwmsSignature = typeof swmsSignatures.$inferSelect;
export type InsertSwmsSignature = z.infer<typeof insertSwmsSignatureSchema>;

// ==================== SCOPE OF WORKS BUILDER ====================

// Quote Groups - organizes quote into sections (Framing/Battens, Insulation, Plastering)
export const quoteGroups = pgTable("quote_groups", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(), // e.g., "Framing/Battens", "Insulation", "Plastering"
  description: text("description"),
  sortOrder: integer("sort_order").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertQuoteGroupSchema = createInsertSchema(quoteGroups).omit({
  id: true,
  createdAt: true,
});

export type QuoteGroup = typeof quoteGroups.$inferSelect;
export type InsertQuoteGroup = z.infer<typeof insertQuoteGroupSchema>;

// Scope Nodes - tree of questions/options for scope builder
// Node types: group, decision, option, output
export const scopeNodes = pgTable("scope_nodes", {
  id: serial("id").primaryKey(),
  
  // Parent reference for tree structure (null = root node)
  parentId: integer("parent_id"),
  
  // Node type: 'group' (section), 'decision' (yes/no question), 'choice' (multi-option), 'option' (single choice)
  nodeType: text("node_type").notNull(), // group, decision, choice, option
  
  // Display text
  label: text("label").notNull(), // e.g., "Hanging external ceilings", "WR or VILLA"
  description: text("description"),
  
  // Link to quote group (Framing, Insulation, Plastering)
  quoteGroupId: integer("quote_group_id"),
  
  // Line item category for auto-generating quote lines
  lineItemCategory: text("line_item_category"), // labour_hanging, labour_trowelling, labour, materials
  
  // Config for node-specific settings (JSON)
  config: text("config"), // JSON: { "isDefault": true, "icon": "ceiling" }
  
  // Sorting within parent
  sortOrder: integer("sort_order").default(0),
  
  // Active flag
  isActive: boolean("is_active").default(true),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertScopeNodeSchema = createInsertSchema(scopeNodes).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type ScopeNode = typeof scopeNodes.$inferSelect;
export type InsertScopeNode = z.infer<typeof insertScopeNodeSchema>;

// Scope Outputs - text templates for each selection path
export const scopeOutputs = pgTable("scope_outputs", {
  id: serial("id").primaryKey(),
  
  // Link to the node this output belongs to
  nodeId: integer("node_id").notNull(),
  
  // Template text with variables: {material}, {substrate}, {finish}, {area}
  templateText: text("template_text").notNull(),
  
  // AI-generated flag (vs manually written)
  isAiGenerated: boolean("is_ai_generated").default(false),
  
  // Line item details for auto-creating quote items
  lineItemCategory: text("line_item_category"), // labour, materials
  lineItemUnit: text("line_item_unit"), // sqm, lm, hours, each
  
  // Pricing hints (optional - can be overridden)
  defaultUnitPrice: real("default_unit_price"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertScopeOutputSchema = createInsertSchema(scopeOutputs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type ScopeOutput = typeof scopeOutputs.$inferSelect;
export type InsertScopeOutput = z.infer<typeof insertScopeOutputSchema>;

// Quote Scope Selections - tracks which scope nodes are selected for a quote
export const quoteScopeSelections = pgTable("quote_scope_selections", {
  id: serial("id").primaryKey(),
  
  // Link to quote
  quoteId: integer("quote_id").notNull(),
  
  // Link to selected scope node
  nodeId: integer("node_id").notNull(),
  
  // Selection state
  isSelected: boolean("is_selected").default(true),
  
  // For choice nodes, which option was chosen
  selectedOptionId: integer("selected_option_id"),
  
  // Generated scope text (may be customized from template)
  generatedText: text("generated_text"),
  
  // Custom notes for this selection
  notes: text("notes"),
  
  // Quantity if applicable
  quantity: real("quantity"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertQuoteScopeSelectionSchema = createInsertSchema(quoteScopeSelections).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type QuoteScopeSelection = typeof quoteScopeSelections.$inferSelect;
export type InsertQuoteScopeSelection = z.infer<typeof insertQuoteScopeSelectionSchema>;

// Job Task Template - Default tasks that get added when a job is created
export const jobTaskTemplates = pgTable("job_task_templates", {
  id: serial("id").primaryKey(),
  
  // Task info
  name: text("name").notNull(), // e.g., "Battens", "Hanging", "Trowelling"
  description: text("description"),
  
  // Task type for color coding
  taskType: text("task_type").notNull(), // Battens, Hanging, Trowelling, Cornices, Insulation, General
  
  // Estimated duration (hours or days)
  estimatedHours: real("estimated_hours"),
  estimatedDays: real("estimated_days"),
  
  // Sort order
  sortOrder: integer("sort_order").default(0),
  
  // Is this template active?
  isActive: boolean("is_active").default(true),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobTaskTemplateSchema = createInsertSchema(jobTaskTemplates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type JobTaskTemplate = typeof jobTaskTemplates.$inferSelect;
export type InsertJobTaskTemplate = z.infer<typeof insertJobTaskTemplateSchema>;

// Job Tasks - Actual tasks for a specific job (copied from templates, can be scheduled)
export const jobTasks = pgTable("job_tasks", {
  id: serial("id").primaryKey(),
  
  // Job reference
  jobId: text("job_id").notNull(),
  jobName: text("job_name"),
  
  // Template reference (if created from template)
  templateId: integer("template_id"),
  
  // Task info
  name: text("name").notNull(),
  description: text("description"),
  taskType: text("task_type").notNull(),
  
  // Status
  status: text("status").notNull().default("not_started"), // not_started, scheduled, in_progress, completed
  
  // Scheduling - when scheduled, these dates are set
  scheduledStartDate: text("scheduled_start_date"), // YYYY-MM-DD
  scheduledEndDate: text("scheduled_end_date"),
  actualStartDate: text("actual_start_date"),
  actualEndDate: text("actual_end_date"),
  
  // Estimated vs actual
  estimatedHours: real("estimated_hours"),
  estimatedDays: real("estimated_days"),
  actualHours: real("actual_hours"),
  
  // Progress tracking (0-100)
  percentComplete: integer("percent_complete").default(0),
  
  // Sort order
  sortOrder: integer("sort_order").default(0),
  
  // Notes
  notes: text("notes"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobTaskSchema = createInsertSchema(jobTasks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type JobTask = typeof jobTasks.$inferSelect;
export type InsertJobTask = z.infer<typeof insertJobTaskSchema>;

// Schedule Assignments - tracks who is assigned to job tasks on which days
export const scheduleAssignments = pgTable("schedule_assignments", {
  id: serial("id").primaryKey(),
  
  // Assignee - can be employee, vendor, or subcontractor
  assigneeType: text("assignee_type").notNull().default("employee"), // employee, vendor, subcontractor
  employeeId: integer("employee_id"), // If employee
  vendorId: text("vendor_id"), // If vendor (jobtread ID)
  vendorName: text("vendor_name"), // Denormalized for display
  
  // Job reference (jobtread job ID string)
  jobId: text("job_id").notNull(),
  
  // Link to specific job task (if assigning to a templated task)
  jobTaskId: integer("job_task_id"),
  
  // Date of assignment (stored as YYYY-MM-DD string for easy querying)
  assignedDate: text("assigned_date").notNull(),
  
  // End date for multi-day assignments (optional - if null, it's a single day)
  endDate: text("end_date"),
  
  // Task type for this assignment (for display/color)
  taskType: text("task_type"), // Battens, Hanging, Trowelling, etc.
  
  // Display order within the day cell (for drag reordering)
  displayOrder: integer("display_order").default(0),
  
  // Optional notes for this assignment
  notes: text("notes"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertScheduleAssignmentSchema = createInsertSchema(scheduleAssignments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type ScheduleAssignment = typeof scheduleAssignments.$inferSelect;
export type InsertScheduleAssignment = z.infer<typeof insertScheduleAssignmentSchema>;

// ==================== MATERIALS CATALOG ====================

// Material Categories - for organizing materials and applying bulk price increases
export const materialCategories = pgTable("material_categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(), // e.g., "Access panels", "Ceiling metal", "Insulation"
  description: text("description"),
  
  // Price markup for this category (percentage to add to unit cost)
  priceMarkupPct: real("price_markup_pct").default(0),
  
  // Parent category for nesting
  parentId: integer("parent_id"),
  
  sortOrder: integer("sort_order").default(0),
  isActive: boolean("is_active").default(true),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertMaterialCategorySchema = createInsertSchema(materialCategories).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type MaterialCategory = typeof materialCategories.$inferSelect;
export type InsertMaterialCategory = z.infer<typeof insertMaterialCategorySchema>;

// Materials Catalog - main table for storing material items
export const materialsCatalog = pgTable("materials_catalog", {
  id: serial("id").primaryKey(),
  
  // External ID from JobTread or other source
  externalId: text("external_id"), // e.g., "22PLYwjUkRqs"
  
  // Material info
  name: text("name").notNull(),
  description: text("description"),
  
  // Category (text for simple grouping)
  category: text("category"), // e.g., "Access panels", "Ceiling metal"
  categoryId: integer("category_id"), // Link to materialCategories for structured categories
  
  // Pricing
  unit: text("unit"), // Each, m2, LM, etc.
  unitCost: real("unit_cost").default(0), // Base cost from supplier
  unitPrice: real("unit_price"), // Sell price (if different from cost + markup)
  
  // Individual item markup (overrides category markup)
  priceMarkupPct: real("price_markup_pct"), // Null = use category markup
  
  // Cost code for accounting
  costCode: text("cost_code"), // e.g., "500 Plastering"
  costType: text("cost_type"), // e.g., "CSR Materials"
  
  // Status
  isActive: boolean("is_active").default(true),
  isTaxable: boolean("is_taxable").default(true),
  
  // Source tracking
  source: text("source"), // "jobtread", "manual", "import"
  lastSyncedAt: timestamp("last_synced_at"),
  
  // Metadata
  sku: text("sku"),
  specifications: text("specifications"),
  notes: text("notes"),
  
  // Matching helpers - used to match AI-generated items to catalog
  aliases: text("aliases").array(), // Alternative names for matching
  costGroupPath: text("cost_group_path"), // e.g., "Plaster Price; Materials; Plasterboard"
  
  // Supplier info
  supplier: text("supplier"),
  supplierCode: text("supplier_code"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertMaterialsCatalogSchema = createInsertSchema(materialsCatalog).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type MaterialCatalogItem = typeof materialsCatalog.$inferSelect;
export type InsertMaterialCatalogItem = z.infer<typeof insertMaterialsCatalogSchema>;

// Price Adjustment History - tracks price changes for audit
export const priceAdjustmentHistory = pgTable("price_adjustment_history", {
  id: serial("id").primaryKey(),
  
  // What was adjusted
  adjustmentType: text("adjustment_type").notNull(), // "item", "category", "bulk"
  
  // References
  materialId: integer("material_id"), // If item-level adjustment
  categoryId: integer("category_id"), // If category-level adjustment
  categoryName: text("category_name"), // Category name for reference
  
  // Adjustment details
  oldMarkupPct: real("old_markup_pct"),
  newMarkupPct: real("new_markup_pct"),
  oldUnitCost: real("old_unit_cost"),
  newUnitCost: real("new_unit_cost"),
  
  // How many items affected
  itemsAffected: integer("items_affected").default(1),
  
  // Who made the change
  adjustedBy: integer("adjusted_by"),
  reason: text("reason"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertPriceAdjustmentHistorySchema = createInsertSchema(priceAdjustmentHistory).omit({
  id: true,
  createdAt: true,
});

export type PriceAdjustmentHistory = typeof priceAdjustmentHistory.$inferSelect;
export type InsertPriceAdjustmentHistory = z.infer<typeof insertPriceAdjustmentHistorySchema>;

// ==================== QUOTING PARAMETERS ====================

// Quoting Parameters - Input values and formulas for quote calculations
// Types: Number, Area, Linear Area, Count, Linear, Picklist, Formula
export const quotingParameters = pgTable("quoting_parameters", {
  id: serial("id").primaryKey(),
  
  // Parameter identifier
  name: text("name").notNull(), // e.g., "Ceilings", "Walls", "Wet area choice"
  code: text("code"), // Optional code for referencing
  
  // Type determines how the parameter behaves
  paramType: text("param_type").notNull(), // Number, Area, Linear Area, Count, Linear, Picklist, Formula
  
  // Measurement subtype (for takeoff integration)
  measurementType: text("measurement_type"), // Count 1, etc.
  
  // Display color (hex)
  color: text("color"),
  
  // Default value
  defaultValue: text("default_value"),
  
  // Unit of measurement
  unit: text("unit"), // m², m, Hours, Each, etc.
  
  // Formula expression (for Formula type) - references other params with {ParamName}
  formula: text("formula"),
  
  // Options for Picklist type (semicolon-separated)
  options: text("options"), // e.g., "Yes; No" or "Villaboard; 10mm WR"
  
  // Category/section for grouping in UI
  section: text("section"), // INPUTS PLASTER, MATERIAL LIST, INSULATION, etc.
  
  // Sort order within section
  sortOrder: integer("sort_order").default(0),
  
  // Is this a system default or user-created?
  isSystem: boolean("is_system").default(false),
  isActive: boolean("is_active").default(true),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertQuotingParameterSchema = createInsertSchema(quotingParameters).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type QuotingParameter = typeof quotingParameters.$inferSelect;
export type InsertQuotingParameter = z.infer<typeof insertQuotingParameterSchema>;

// Cost Groups - Hierarchical organization for quote items (Jobtread-style)
// e.g., "Plaster Price > Labour > Hangers" or "Plaster Price > Materials > Beads"
export const costGroups = pgTable("cost_groups", {
  id: serial("id").primaryKey(),
  
  // Job linkage (cost groups can be job-specific or templates)
  jobId: text("job_id"), // If set, this is a job-specific cost group
  budgetId: integer("budget_id"), // Link to specific budget
  
  // Full path for reference (e.g., "Plaster Price; Labour; Hangers")
  path: text("path").notNull(),
  
  // Display name (e.g., "Hangers")
  name: text("name").notNull(),
  
  // Parent group ID for hierarchy
  parentId: integer("parent_id"),
  
  // Jobtread-style: Cost group can have a quantity (used by {Parent Quantity} in formulas)
  quantity: real("quantity"),
  quantityFormula: text("quantity_formula"), // Formula for cost group quantity
  unit: text("unit"), // sqm, lm, each, etc.
  
  // Template ID if this is from a cost group template
  templateId: text("template_id"),
  templateName: text("template_name"),
  
  // Default unit for items in this group
  defaultUnit: text("default_unit"),
  
  // Display settings
  showChildCosts: boolean("show_child_costs").default(true),
  showChildDeltas: boolean("show_child_deltas").default(false),
  showChildren: boolean("show_children").default(true),
  showDescription: boolean("show_description").default(true),
  showQuantity: boolean("show_quantity").default(true),
  
  sortOrder: integer("sort_order").default(0),
  isActive: boolean("is_active").default(true),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertCostGroupSchema = createInsertSchema(costGroups).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type CostGroup = typeof costGroups.$inferSelect;
export type InsertCostGroup = z.infer<typeof insertCostGroupSchema>;

// Quote Catalog Items - Items that can be added to quotes with formulas
// Enhanced version linking materials catalog with parameters
export const quoteCatalogItems = pgTable("quote_catalog_items", {
  id: serial("id").primaryKey(),
  
  // External ID from JobTread
  externalId: text("external_id"),
  
  // Link to cost group
  costGroupId: integer("cost_group_id"),
  costGroupPath: text("cost_group_path"), // Denormalized for display
  
  // Item details
  name: text("name").notNull(),
  description: text("description"),
  
  // Quantity - can be a formula referencing parameters
  defaultQuantity: real("default_quantity").default(0),
  quantityFormula: text("quantity_formula"), // e.g., "{Ceilings}+{Walls}"
  
  // Pricing
  unit: text("unit"),
  unitCost: real("unit_cost").default(0),
  unitCostFormula: text("unit_cost_formula"),
  unitPrice: real("unit_price"),
  unitPriceFormula: text("unit_price_formula"),
  
  // Cost code for accounting
  costCode: text("cost_code"),
  costType: text("cost_type"), // Labor, Materials, CSR Materials, Other, Subcontractor
  
  // Settings
  isTaxable: boolean("is_taxable").default(true),
  allowsCustomerWriteIn: boolean("allows_customer_write_in").default(false),
  requiresSpecification: boolean("requires_specification").default(false),
  requiresSpecApproval: boolean("requires_spec_approval").default(true),
  
  // Display settings
  showDescription: boolean("show_description").default(true),
  showQuantity: boolean("show_quantity").default(true),
  isSelected: boolean("is_selected").default(false), // Default selection state
  
  // Link to materials catalog
  materialCatalogId: integer("material_catalog_id"),
  
  sortOrder: integer("sort_order").default(0),
  isActive: boolean("is_active").default(true),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertQuoteCatalogItemSchema = createInsertSchema(quoteCatalogItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type QuoteCatalogItem = typeof quoteCatalogItems.$inferSelect;
export type InsertQuoteCatalogItem = z.infer<typeof insertQuoteCatalogItemSchema>;

// Job Quote - Instance of quote for a specific job
export const jobQuotes = pgTable("job_quotes", {
  id: serial("id").primaryKey(),
  
  // Job reference
  jobId: text("job_id").notNull(),
  jobName: text("job_name"),
  
  // Quote info
  quoteNumber: text("quote_number"),
  quoteName: text("quote_name"),
  
  // Customer info
  customerName: text("customer_name"),
  customerEmail: text("customer_email"),
  
  // Status
  status: text("status").notNull().default("draft"), // draft, sent, approved, rejected
  
  // Totals (calculated)
  subtotal: real("subtotal").default(0),
  gst: real("gst").default(0),
  total: real("total").default(0),
  
  // Margin
  marginPercent: real("margin_percent").default(30),
  
  // Dates
  issueDate: timestamp("issue_date"),
  expiryDate: timestamp("expiry_date"),
  approvedAt: timestamp("approved_at"),
  
  // Notes
  notes: text("notes"),
  terms: text("terms"),
  
  createdBy: text("created_by"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobQuoteSchema = createInsertSchema(jobQuotes).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type JobQuote = typeof jobQuotes.$inferSelect;
export type InsertJobQuote = z.infer<typeof insertJobQuoteSchema>;

// Job Quote Parameters - Parameter values for a specific job quote
export const jobQuoteParameters = pgTable("job_quote_parameters", {
  id: serial("id").primaryKey(),
  
  // Quote reference
  jobQuoteId: integer("job_quote_id").notNull(),
  
  // Parameter reference
  parameterId: integer("parameter_id").notNull(),
  parameterName: text("parameter_name").notNull(),
  
  // Current value (user-entered or calculated)
  value: text("value"),
  
  // Calculated value (for Formula types)
  calculatedValue: real("calculated_value"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobQuoteParameterSchema = createInsertSchema(jobQuoteParameters).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type JobQuoteParameter = typeof jobQuoteParameters.$inferSelect;
export type InsertJobQuoteParameter = z.infer<typeof insertJobQuoteParameterSchema>;

// Job Quote Line Items - Copied items with calculated quantities for a specific quote
export const jobQuoteLineItems = pgTable("job_quote_line_items", {
  id: serial("id").primaryKey(),
  
  // Quote reference
  jobQuoteId: integer("job_quote_id").notNull(),
  
  // Catalog item reference
  catalogItemId: integer("catalog_item_id"),
  
  // Cost group path
  costGroupPath: text("cost_group_path"),
  
  // Item details (copied from catalog, can be edited)
  name: text("name").notNull(),
  description: text("description"),
  
  // Quantity (calculated from formula or manual)
  quantity: real("quantity").default(0),
  quantityFormula: text("quantity_formula"),
  isQuantityOverridden: boolean("is_quantity_overridden").default(false),
  
  // Pricing
  unit: text("unit"),
  unitCost: real("unit_cost").default(0),
  unitPrice: real("unit_price").default(0),
  
  // Line total
  lineCost: real("line_cost").default(0),
  linePrice: real("line_price").default(0),
  
  // Cost code
  costCode: text("cost_code"),
  costType: text("cost_type"),
  
  // Settings
  isIncluded: boolean("is_included").default(true),
  isTaxable: boolean("is_taxable").default(true),
  
  sortOrder: integer("sort_order").default(0),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobQuoteLineItemSchema = createInsertSchema(jobQuoteLineItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type JobQuoteLineItem = typeof jobQuoteLineItems.$inferSelect;
export type InsertJobQuoteLineItem = z.infer<typeof insertJobQuoteLineItemSchema>;

// ============================================
// PHASE 1 - THREE-PORTAL CONSTRUCTION MANAGEMENT
// ============================================

// Contacts - Client/customer records (single client per job)
export const contacts = pgTable("contacts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(), // Contact person name
  company: text("company"), // Company/business name
  email: text("email"),
  phone: text("phone"),
  billingAddress: text("billing_address"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertContactSchema = createInsertSchema(contacts).omit({
  id: true,
  createdAt: true,
});

export type Contact = typeof contacts.$inferSelect;
export type InsertContact = z.infer<typeof insertContactSchema>;

// Portal Users - Client portal login accounts
export const portalUsers = pgTable("portal_users", {
  id: serial("id").primaryKey(),
  contactId: integer("contact_id").notNull().references(() => contacts.id),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"),
  status: text("status").notNull().default("active"), // active, inactive, invited
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertPortalUserSchema = createInsertSchema(portalUsers).omit({
  id: true,
  createdAt: true,
});

export type PortalUser = typeof portalUsers.$inferSelect;
export type InsertPortalUser = z.infer<typeof insertPortalUserSchema>;

// Job Portal Access - Grant client portal users access to jobs
export const jobPortalAccess = pgTable("job_portal_access", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(), // references jobtreadJobs.jobtreadId
  portalUserId: integer("portal_user_id").notNull().references(() => portalUsers.id),
  grantedAt: timestamp("granted_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  grantedBy: text("granted_by"),
});

export const insertJobPortalAccessSchema = createInsertSchema(jobPortalAccess).omit({
  id: true,
  grantedAt: true,
});

export type JobPortalAccess = typeof jobPortalAccess.$inferSelect;
export type InsertJobPortalAccess = z.infer<typeof insertJobPortalAccessSchema>;

// Job Members - Internal team members assigned to jobs
export const jobMembers = pgTable("job_members", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(), // references jobtreadJobs.jobtreadId
  userId: varchar("user_id").notNull().references(() => users.id),
  jobRole: text("job_role"), // pm, estimator, site_lead, etc.
  isPrimaryPm: boolean("is_primary_pm").default(false),
  addedAt: timestamp("added_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobMemberSchema = createInsertSchema(jobMembers).omit({
  id: true,
  addedAt: true,
});

export type JobMember = typeof jobMembers.$inferSelect;
export type InsertJobMember = z.infer<typeof insertJobMemberSchema>;

// Estimates - Versioned estimates for jobs
export const estimates = pgTable("estimates", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(),
  version: integer("version").notNull().default(1),
  status: text("status").notNull().default("draft"), // draft, sent, accepted, declined
  subtotal: real("subtotal").default(0),
  tax: real("tax").default(0),
  total: real("total").default(0),
  sentAt: timestamp("sent_at"),
  acceptedAt: timestamp("accepted_at"),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertEstimateSchema = createInsertSchema(estimates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type Estimate = typeof estimates.$inferSelect;
export type InsertEstimate = z.infer<typeof insertEstimateSchema>;

// Estimate Items - Line items within estimates
export const estimateItems = pgTable("estimate_items", {
  id: serial("id").primaryKey(),
  estimateId: integer("estimate_id").notNull().references(() => estimates.id),
  costCodeId: integer("cost_code_id"),
  description: text("description").notNull(),
  qty: real("qty").notNull().default(1),
  unit: text("unit"), // sqm, lm, ea, hrs
  unitPrice: real("unit_price").notNull().default(0),
  total: real("total").notNull().default(0),
  isAllowance: boolean("is_allowance").default(false),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertEstimateItemSchema = createInsertSchema(estimateItems).omit({
  id: true,
  createdAt: true,
});

export type EstimateItem = typeof estimateItems.$inferSelect;
export type InsertEstimateItem = z.infer<typeof insertEstimateItemSchema>;

// Contracts - Immutable contract snapshots on acceptance
export const contracts = pgTable("contracts", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(),
  estimateId: integer("estimate_id").notNull().references(() => estimates.id),
  termsText: text("terms_text"),
  signedName: text("signed_name"),
  signedAt: timestamp("signed_at"),
  depositRequiredAmount: real("deposit_required_amount"),
  contractSnapshot: jsonb("contract_snapshot"), // Full copy of estimate at time of signing
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertContractSchema = createInsertSchema(contracts).omit({
  id: true,
  createdAt: true,
});

export type Contract = typeof contracts.$inferSelect;
export type InsertContract = z.infer<typeof insertContractSchema>;

// Job Files - Files with visibility scoping
export const jobFiles = pgTable("job_files", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(),
  category: text("category"), // plans, photos, documents, compliance
  storageKey: text("storage_key").notNull(),
  filename: text("filename").notNull(),
  mimeType: text("mime_type"),
  visibility: text("visibility").notNull().default("internal"), // internal, client, vendor
  uploadedByUserId: text("uploaded_by_user_id"),
  uploadedByVendorUserId: integer("uploaded_by_vendor_user_id"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobFileSchema = createInsertSchema(jobFiles).omit({
  id: true,
  createdAt: true,
});

export type JobFile = typeof jobFiles.$inferSelect;
export type InsertJobFile = z.infer<typeof insertJobFileSchema>;

// Message Threads - Contextualized message threads for jobs, POs, WOs, or direct messages
export const messageThreads = pgTable("message_threads", {
  id: serial("id").primaryKey(),
  jobId: text("job_id"), // Nullable for direct messages (non-job-scoped)
  threadType: text("thread_type").notNull(), // internal, client, vendor_po, vendor_wo, direct, direct_vendor, direct_customer
  purchaseOrderId: integer("purchase_order_id"),
  workOrderId: integer("work_order_id"),
  vendorId: text("vendor_id"),
  vendorName: text("vendor_name"),
  contactId: integer("contact_id"),
  contactName: text("contact_name"),
  // Direct message participant fields (used only for direct/direct_vendor/direct_customer thread types)
  directParticipantId: text("direct_participant_id"), // Composite: "type:id" e.g., "internal:5", "vendor:abc-123"
  subject: text("subject"),
  lastMessageAt: timestamp("last_message_at"),
  lastMessagePreview: text("last_message_preview"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertMessageThreadSchema = createInsertSchema(messageThreads).omit({
  id: true,
  createdAt: true,
});

export type MessageThread = typeof messageThreads.$inferSelect;
export type InsertMessageThread = z.infer<typeof insertMessageThreadSchema>;

// Job Messages - Messages within threads
export const jobMessages = pgTable("job_messages", {
  id: serial("id").primaryKey(),
  threadId: integer("thread_id").references(() => messageThreads.id),
  jobId: text("job_id"), // Nullable for direct messages
  channel: text("channel").notNull().default("internal"), // internal, client, vendor
  postedByType: text("posted_by_type").notNull(), // user, client, vendor
  postedById: text("posted_by_id").notNull(),
  postedByName: text("posted_by_name"),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobMessageSchema = createInsertSchema(jobMessages).omit({
  id: true,
  createdAt: true,
});

export type JobMessage = typeof jobMessages.$inferSelect;
export type InsertJobMessage = z.infer<typeof insertJobMessageSchema>;

// ============================================
// PHASE 2 - Budget Management, Change Orders, Scheduling
// ============================================

// Cost Codes - Expense/revenue categories
export const costCodes = pgTable("cost_codes", {
  id: serial("id").primaryKey(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category"), // labor, materials, equipment, subcontractor, overhead
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertCostCodeSchema = createInsertSchema(costCodes).omit({
  id: true,
  createdAt: true,
});

export type CostCode = typeof costCodes.$inferSelect;
export type InsertCostCode = z.infer<typeof insertCostCodeSchema>;

// Budgets - Job budget baseline with lock status
export const budgets = pgTable("budgets", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(),
  status: text("status").notNull().default("draft"), // draft, locked
  lockedAt: timestamp("locked_at"),
  lockedBy: text("locked_by"),
  totalPlannedCost: real("total_planned_cost").default(0),
  totalPlannedRevenue: real("total_planned_revenue").default(0),
  billsActualCost: real("bills_actual_cost").default(0), // Total of approved bills for this job
  laborActualCost: real("labor_actual_cost").default(0), // Total labor cost from timesheets
  marginPercent: real("margin_percent").default(30), // Default profit margin % for this budget
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertBudgetSchema = createInsertSchema(budgets).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type Budget = typeof budgets.$inferSelect;
export type InsertBudget = z.infer<typeof insertBudgetSchema>;

// Budget Items - Individual budget line items
export const budgetItems = pgTable("budget_items", {
  id: serial("id").primaryKey(),
  budgetId: integer("budget_id").notNull().references(() => budgets.id),
  costCodeId: integer("cost_code_id").references(() => costCodes.id),
  costGroupId: integer("cost_group_id"), // Link to cost group for hierarchy
  description: text("description").notNull(),
  
  // Scope Item linkage - single source of truth for linked estimating pipeline
  scopeItemId: integer("scope_item_id"), // Links to scope_items table - when set, derives quantity from scope item
  
  // Takeoff linkage for automated quantity (legacy - use scopeItemId for new items)
  takeoffMeasurementId: integer("takeoff_measurement_id"),
  quantity: real("quantity").default(1),
  unit: text("unit"), // sqm, lm, each, hours, etc.
  unitCost: real("unit_cost").default(0),
  quantitySource: text("quantity_source").default("manual"), // manual, takeoff, formula
  
  // Jobtread-style Formula columns - formulas using {Reference} syntax
  quantityFormula: text("quantity_formula"), // e.g., "{Living Room} + {Bedroom 1}" or "{Parent Quantity} * 1.1"
  unitCostFormula: text("unit_cost_formula"), // e.g., "{quantity} * 15.50"
  unitPriceFormula: text("unit_price_formula"), // e.g., "{unitCost} / (1 - 0.30)"
  
  // Pricing and margin
  marginPercent: real("margin_percent"), // Override margin % for this item (null = use budget default)
  unitPrice: real("unit_price").default(0), // Sell price per unit (calculated from cost + margin)
  laborRateId: integer("labor_rate_id").references(() => laborRates.id), // Link to labor rate for auto cost
  
  // Cost tracking
  plannedCost: real("planned_cost").notNull().default(0),
  plannedRevenue: real("planned_revenue").default(0),
  actualCost: real("actual_cost").default(0),
  
  // Category for grouping
  category: text("category"), // labor, materials, equipment, subcontractor, overhead
  
  // Sort order within cost group
  sortOrder: integer("sort_order").default(0),
  
  notes: text("notes"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertBudgetItemSchema = createInsertSchema(budgetItems).omit({
  id: true,
  createdAt: true,
});

export type BudgetItem = typeof budgetItems.$inferSelect;
export type InsertBudgetItem = z.infer<typeof insertBudgetItemSchema>;

// Change Orders - Job change orders requiring client approval
export const changeOrders = pgTable("change_orders", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(),
  number: text("number").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  status: text("status").notNull().default("draft"), // draft, sent, approved, rejected, void
  sentAt: timestamp("sent_at"),
  approvedAt: timestamp("approved_at"),
  approvedBy: text("approved_by"), // client name or user
  costDelta: real("cost_delta").default(0),
  revenueDelta: real("revenue_delta").default(0),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertChangeOrderSchema = createInsertSchema(changeOrders).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type ChangeOrder = typeof changeOrders.$inferSelect;
export type InsertChangeOrder = z.infer<typeof insertChangeOrderSchema>;

// Change Order Items - Line items within change orders
export const changeOrderItems = pgTable("change_order_items", {
  id: serial("id").primaryKey(),
  changeOrderId: integer("change_order_id").notNull().references(() => changeOrders.id),
  costCodeId: integer("cost_code_id").references(() => costCodes.id),
  description: text("description").notNull(),
  qty: real("qty").notNull().default(1),
  unit: text("unit"),
  unitPrice: real("unit_price").notNull().default(0),
  costDelta: real("cost_delta").notNull().default(0),
  revenueDelta: real("revenue_delta").notNull().default(0),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertChangeOrderItemSchema = createInsertSchema(changeOrderItems).omit({
  id: true,
  createdAt: true,
});

export type ChangeOrderItem = typeof changeOrderItems.$inferSelect;
export type InsertChangeOrderItem = z.infer<typeof insertChangeOrderItemSchema>;

// Approvals - Generic approval workflow records
export const approvals = pgTable("approvals", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(),
  entityType: text("entity_type").notNull(), // change_order, selection, other
  entityId: integer("entity_id").notNull(),
  status: text("status").notNull().default("pending"), // pending, approved, rejected
  approvedByUserId: text("approved_by_user_id"), // internal user
  approvedByPortalUserId: integer("approved_by_portal_user_id"), // client portal user
  signedAt: timestamp("signed_at"),
  signatureBlob: text("signature_blob"),
  comment: text("comment"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertApprovalSchema = createInsertSchema(approvals).omit({
  id: true,
  createdAt: true,
});

export type Approval = typeof approvals.$inferSelect;
export type InsertApproval = z.infer<typeof insertApprovalSchema>;

// Task Templates - Reusable task templates
export const taskTemplates = pgTable("task_templates", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertTaskTemplateSchema = createInsertSchema(taskTemplates).omit({
  id: true,
  createdAt: true,
});

export type TaskTemplate = typeof taskTemplates.$inferSelect;
export type InsertTaskTemplate = z.infer<typeof insertTaskTemplateSchema>;

// Task Template Items - Items within task templates
export const taskTemplateItems = pgTable("task_template_items", {
  id: serial("id").primaryKey(),
  taskTemplateId: integer("task_template_id").notNull().references(() => taskTemplates.id),
  title: text("title").notNull(),
  defaultDurationDays: integer("default_duration_days").default(1),
  sequenceOrder: integer("sequence_order").default(0),
  vendorVisibleDefault: boolean("vendor_visible_default").default(false),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertTaskTemplateItemSchema = createInsertSchema(taskTemplateItems).omit({
  id: true,
  createdAt: true,
});

export type TaskTemplateItem = typeof taskTemplateItems.$inferSelect;
export type InsertTaskTemplateItem = z.infer<typeof insertTaskTemplateItemSchema>;

// Tasks - Job tasks with visibility and assignment
export const tasks = pgTable("tasks", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  status: text("status").notNull().default("todo"), // todo, doing, done, blocked
  startDate: timestamp("start_date"),
  dueDate: timestamp("due_date"),
  assignedUserId: text("assigned_user_id"),
  assignedVendorId: integer("assigned_vendor_id"),
  visibility: text("visibility").notNull().default("internal"), // internal, client, vendor
  dependsOnTaskId: integer("depends_on_task_id"),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertTaskSchema = createInsertSchema(tasks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type Task = typeof tasks.$inferSelect;
export type InsertTask = z.infer<typeof insertTaskSchema>;

// Schedule Milestones - Client-visible schedule milestones
export const scheduleMilestones = pgTable("schedule_milestones", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  status: text("status").notNull().default("pending"), // pending, in_progress, completed
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertScheduleMilestoneSchema = createInsertSchema(scheduleMilestones).omit({
  id: true,
  createdAt: true,
});

export type ScheduleMilestone = typeof scheduleMilestones.$inferSelect;
export type InsertScheduleMilestone = z.infer<typeof insertScheduleMilestoneSchema>;

// ============================================
// PHASE 3 - VENDOR PORTAL, PROCUREMENT & BILL APPROVAL
// ============================================

// Vendor Users - Vendor portal login accounts
export const vendorUsers = pgTable("vendor_users", {
  id: serial("id").primaryKey(),
  vendorId: text("vendor_id").notNull(), // References jobtreadVendors.jobtreadId
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"),
  status: text("status").notNull().default("active"), // active, inactive, invited
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertVendorUserSchema = createInsertSchema(vendorUsers).omit({
  id: true,
  createdAt: true,
});

export type VendorUser = typeof vendorUsers.$inferSelect;
export type InsertVendorUser = z.infer<typeof insertVendorUserSchema>;

// Job Vendor Access - Grant vendor access to specific jobs
export const jobVendorAccess = pgTable("job_vendor_access", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(),
  vendorId: text("vendor_id").notNull(), // References jobtreadVendors.jobtreadId
  accessLevel: text("access_level").notNull().default("work_orders"), // rfq_only, work_orders, full
  enabledAt: timestamp("enabled_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  disabledAt: timestamp("disabled_at"),
});

export const insertJobVendorAccessSchema = createInsertSchema(jobVendorAccess).omit({
  id: true,
});

export type JobVendorAccess = typeof jobVendorAccess.$inferSelect;
export type InsertJobVendorAccess = z.infer<typeof insertJobVendorAccessSchema>;

// Work Orders - Work orders sent to vendors
export const workOrders = pgTable("work_orders", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(),
  vendorId: text("vendor_id").notNull(),
  number: text("number").notNull(),
  scope: text("scope").notNull(),
  status: text("status").notNull().default("draft"), // draft, sent, accepted, in_progress, completed
  startTarget: timestamp("start_target"),
  finishTarget: timestamp("finish_target"),
  notes: text("notes"),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertWorkOrderSchema = createInsertSchema(workOrders).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type WorkOrder = typeof workOrders.$inferSelect;
export type InsertWorkOrder = z.infer<typeof insertWorkOrderSchema>;

// PO Items - Purchase order line items
export const poItems = pgTable("po_items", {
  id: serial("id").primaryKey(),
  purchaseOrderId: integer("purchase_order_id").notNull().references(() => purchaseOrders.id),
  costCodeId: integer("cost_code_id"),
  budgetItemId: integer("budget_item_id"), // Link to budget item for audit trail
  description: text("description").notNull(),
  qty: real("qty").notNull().default(1),
  unit: text("unit"),
  unitCost: real("unit_cost").notNull().default(0),
  total: real("total").notNull().default(0),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertPoItemSchema = createInsertSchema(poItems).omit({
  id: true,
  createdAt: true,
});

export type PoItem = typeof poItems.$inferSelect;
export type InsertPoItem = z.infer<typeof insertPoItemSchema>;

// Vendor Bills - Vendor submitted bills for approval
export const vendorBills = pgTable("vendor_bills", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(),
  vendorId: text("vendor_id").notNull(),
  billNumber: text("bill_number").notNull(),
  status: text("status").notNull().default("submitted"), // submitted, approved, rejected, paid
  receivedAt: timestamp("received_at").default(sql`CURRENT_TIMESTAMP`),
  approvedAt: timestamp("approved_at"),
  approvedByUserId: text("approved_by_user_id"),
  total: real("total").notNull().default(0),
  notes: text("notes"),
  attachmentPath: text("attachment_path"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertVendorBillSchema = createInsertSchema(vendorBills).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type VendorBill = typeof vendorBills.$inferSelect;
export type InsertVendorBill = z.infer<typeof insertVendorBillSchema>;

// Vendor Bill Items - Bill line items mapped to budget/CO items
export const vendorBillItems = pgTable("vendor_bill_items", {
  id: serial("id").primaryKey(),
  vendorBillId: integer("vendor_bill_id").notNull().references(() => vendorBills.id),
  sourceType: text("source_type").notNull(), // budget_item, change_order_item
  sourceId: integer("source_id").notNull(),
  description: text("description").notNull(),
  qty: real("qty").notNull().default(1),
  unit: text("unit"),
  unitCost: real("unit_cost").notNull().default(0),
  amount: real("amount").notNull().default(0),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertVendorBillItemSchema = createInsertSchema(vendorBillItems).omit({
  id: true,
  createdAt: true,
});

export type VendorBillItem = typeof vendorBillItems.$inferSelect;
export type InsertVendorBillItem = z.infer<typeof insertVendorBillItemSchema>;

// Vendor Compliance Docs - Vendor compliance documents with expiry
export const vendorComplianceDocs = pgTable("vendor_compliance_docs", {
  id: serial("id").primaryKey(),
  vendorId: text("vendor_id").notNull(),
  docType: text("doc_type").notNull(), // insurance, license, swms, other
  expiryDate: timestamp("expiry_date"),
  filePath: text("file_path").notNull(),
  status: text("status").notNull().default("valid"), // valid, expired, missing
  uploadedBy: integer("uploaded_by"), // vendorUsers.id
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertVendorComplianceDocSchema = createInsertSchema(vendorComplianceDocs).omit({
  id: true,
  createdAt: true,
});

export type VendorComplianceDoc = typeof vendorComplianceDocs.$inferSelect;
export type InsertVendorComplianceDoc = z.infer<typeof insertVendorComplianceDocSchema>;

// ============================================
// PHASE 4 - VENDOR PAYMENTS, ALLOCATIONS, REMITTANCE & CLIENT INVOICING
// ============================================

// Vendor Payments - Record payments made to vendors
export const vendorPayments = pgTable("vendor_payments", {
  id: serial("id").primaryKey(),
  vendorId: text("vendor_id").notNull(), // References jobtreadVendors.jobtreadId
  paymentDate: timestamp("payment_date").notNull(),
  amountTotal: real("amount_total").notNull(),
  method: text("method").notNull().default("bank_transfer"), // bank_transfer, cash, cheque, other
  paymentReference: text("payment_reference"), // bank reference number
  status: text("status").notNull().default("draft"), // draft, posted, void
  createdByUserId: text("created_by_user_id"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertVendorPaymentSchema = createInsertSchema(vendorPayments).omit({
  id: true,
  createdAt: true,
});

export type VendorPayment = typeof vendorPayments.$inferSelect;
export type InsertVendorPayment = z.infer<typeof insertVendorPaymentSchema>;

// Vendor Payment Allocations - Allocate payment to specific bills (supports partial payments)
export const vendorPaymentAllocations = pgTable("vendor_payment_allocations", {
  id: serial("id").primaryKey(),
  vendorPaymentId: integer("vendor_payment_id").notNull().references(() => vendorPayments.id),
  vendorBillId: integer("vendor_bill_id").notNull().references(() => vendorBills.id),
  amountApplied: real("amount_applied").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertVendorPaymentAllocationSchema = createInsertSchema(vendorPaymentAllocations).omit({
  id: true,
  createdAt: true,
});

export type VendorPaymentAllocation = typeof vendorPaymentAllocations.$inferSelect;
export type InsertVendorPaymentAllocation = z.infer<typeof insertVendorPaymentAllocationSchema>;

// Vendor Remittances - Remittance advice sent to vendors
export const vendorRemittances = pgTable("vendor_remittances", {
  id: serial("id").primaryKey(),
  vendorPaymentId: integer("vendor_payment_id").notNull().references(() => vendorPayments.id),
  sentAt: timestamp("sent_at"),
  sentVia: text("sent_via"), // portal, email, both
  recipientEmail: text("recipient_email"),
  pdfFilePath: text("pdf_file_path"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertVendorRemittanceSchema = createInsertSchema(vendorRemittances).omit({
  id: true,
  createdAt: true,
});

export type VendorRemittance = typeof vendorRemittances.$inferSelect;
export type InsertVendorRemittance = z.infer<typeof insertVendorRemittanceSchema>;

// Client Invoices - Invoices issued to clients
export const invoices = pgTable("invoices", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(),
  number: text("number").notNull(),
  status: text("status").notNull().default("draft"), // draft, sent, overdue, paid, void
  issuedAt: timestamp("issued_at"),
  dueAt: timestamp("due_at"),
  subtotal: real("subtotal").default(0),
  tax: real("tax").default(0),
  total: real("total").notNull().default(0),
  paymentInstructionsText: text("payment_instructions_text"), // bank details / reference format
  createdBy: text("created_by"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertInvoiceSchema = createInsertSchema(invoices).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InvoiceRecord = typeof invoices.$inferSelect;
export type InsertInvoice = z.infer<typeof insertInvoiceSchema>;

// Invoice Items - Invoice line items linked to budget items
export const invoiceItems = pgTable("invoice_items", {
  id: serial("id").primaryKey(),
  invoiceId: integer("invoice_id").notNull().references(() => invoices.id),
  
  // Link to budget item for tracking invoiced amounts against budget
  budgetItemId: integer("budget_item_id").references(() => budgetItems.id),
  changeOrderItemId: integer("change_order_item_id"), // For change order invoicing
  
  sourceType: text("source_type"), // budget, change_order, milestone, manual
  sourceId: integer("source_id"),
  description: text("description").notNull(),
  qty: real("qty").notNull().default(1),
  unit: text("unit"),
  unitPrice: real("unit_price").notNull().default(0),
  amount: real("amount").notNull().default(0),
  
  // Track what portion of the budget item this represents
  approvedAmount: real("approved_amount"), // Original approved price from budget
  invoicedPercent: real("invoiced_percent"), // What % of approved amount this represents
  
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertInvoiceItemSchema = createInsertSchema(invoiceItems).omit({
  id: true,
  createdAt: true,
});

export type InvoiceItem = typeof invoiceItems.$inferSelect;
export type InsertInvoiceItem = z.infer<typeof insertInvoiceItemSchema>;

// Client Payments - Payments received from clients (manual receipting)
export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  invoiceId: integer("invoice_id").notNull().references(() => invoices.id),
  method: text("method").notNull().default("bank_transfer"), // bank_transfer, cash, cheque, other
  paidAt: timestamp("paid_at").notNull(),
  amount: real("amount").notNull(),
  reference: text("reference"), // payment reference
  notes: text("notes"),
  reconciledByUserId: text("reconciled_by_user_id"),
  reconciledAt: timestamp("reconciled_at"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertPaymentSchema = createInsertSchema(payments).omit({
  id: true,
  createdAt: true,
});

export type Payment = typeof payments.$inferSelect;
export type InsertPayment = z.infer<typeof insertPaymentSchema>;

// ============================================
// GENERAL FILES & FOLDERS (Job-agnostic file storage)
// ============================================

// File Folders - Hierarchical folder structure for general files
export const fileFolders = pgTable("file_folders", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  parentFolderId: integer("parent_folder_id"),
  createdByUserId: text("created_by_user_id"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertFileFolderSchema = createInsertSchema(fileFolders).omit({
  id: true,
  createdAt: true,
});

export type FileFolder = typeof fileFolders.$inferSelect;
export type InsertFileFolder = z.infer<typeof insertFileFolderSchema>;

// General Files - Files not tied to a specific job
export const generalFiles = pgTable("general_files", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  storageKey: text("storage_key").notNull(),
  mimeType: text("mime_type"),
  size: integer("size"),
  folderId: integer("folder_id").references(() => fileFolders.id),
  tags: text("tags").array(),
  uploadedByUserId: text("uploaded_by_user_id"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertGeneralFileSchema = createInsertSchema(generalFiles).omit({
  id: true,
  createdAt: true,
});

export type GeneralFile = typeof generalFiles.$inferSelect;
export type InsertGeneralFile = z.infer<typeof insertGeneralFileSchema>;

// ============================================
// AUTOMATED QUOTING SYSTEM - CATALOG & FORMULAS
// ============================================

// Catalog Items - Material/labor catalog with formulas for automated quoting
export const catalogItems = pgTable("catalog_items", {
  id: serial("id").primaryKey(),
  costItemId: text("cost_item_id"), // External ID from CSV import
  name: text("name").notNull(),
  description: text("description"),
  quantityFormula: text("quantity_formula"), // Excel-like formula e.g. "{Ceilings}/{R6.0 Coverage 580s}"
  unit: text("unit"),
  unitCost: real("unit_cost").default(0),
  unitPrice: real("unit_price").default(0),
  costCode: text("cost_code"),
  costType: text("cost_type"), // Materials, Labor, Subcontractor
  category: text("category"), // For grouping (Plastering, Insulation, etc.)
  isTaxable: boolean("is_taxable").default(true),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertCatalogItemSchema = createInsertSchema(catalogItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type CatalogItem = typeof catalogItems.$inferSelect;
export type InsertCatalogItem = z.infer<typeof insertCatalogItemSchema>;

// Quote Takeoff Parameters - Define available parameters for quote calculations
export const quoteTakeoffParams = pgTable("quote_takeoff_params", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(), // e.g. "Ceilings", "Walls", "R6.0 Coverage 580s"
  type: text("type").notNull().default("number"), // number, area, linear, count, formula, picklist
  unit: text("unit"), // m², m, count, etc.
  formula: text("formula"), // For derived parameters
  options: text("options"), // For picklist type: "Yes; No" or "Option1; Option2"
  defaultValue: text("default_value"),
  category: text("category"), // Group parameters (INPUTS PLASTER, INSULATION, etc.)
  sortOrder: integer("sort_order").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertQuoteTakeoffParamSchema = createInsertSchema(quoteTakeoffParams).omit({
  id: true,
  createdAt: true,
});

export type QuoteTakeoffParam = typeof quoteTakeoffParams.$inferSelect;
export type InsertQuoteTakeoffParam = z.infer<typeof insertQuoteTakeoffParamSchema>;

// Quote Parameter Values - Job/quote-specific parameter values
export const quoteParamValues = pgTable("quote_param_values", {
  id: serial("id").primaryKey(),
  quoteId: integer("quote_id").notNull(), // References quotes table
  parameterName: text("parameter_name").notNull(),
  value: text("value"), // Stored as string, parsed based on type
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertQuoteParamValueSchema = createInsertSchema(quoteParamValues).omit({
  id: true,
  createdAt: true,
});

export type QuoteParamValue = typeof quoteParamValues.$inferSelect;
export type InsertQuoteParamValue = z.infer<typeof insertQuoteParamValueSchema>;

// Quote Scope Sections - Rich text scope sections for quote PDF
export const quoteScopeSections = pgTable("quote_scope_sections", {
  id: serial("id").primaryKey(),
  quoteId: integer("quote_id").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(), // Markdown or rich text
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertQuoteScopeSectionSchema = createInsertSchema(quoteScopeSections).omit({
  id: true,
  createdAt: true,
});

export type QuoteScopeSection = typeof quoteScopeSections.$inferSelect;
export type InsertQuoteScopeSection = z.infer<typeof insertQuoteScopeSectionSchema>;

// ============================================
// AI DATA IMPORT SYSTEM
// ============================================

// Import Batches - Groups of records to review and import together
export const importBatches = pgTable("import_batches", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(), // User-provided or auto-generated name
  fileName: text("file_name").notNull(), // Original uploaded file name
  fileType: text("file_type").notNull(), // csv, xlsx, etc.
  totalRecords: integer("total_records").default(0),
  processedRecords: integer("processed_records").default(0),
  importedRecords: integer("imported_records").default(0),
  status: text("status").default("pending").notNull(), // pending, analyzing, ready_for_review, importing, completed, failed
  aiAnalysis: jsonb("ai_analysis").$type<{
    detectedDataTypes: string[];
    columnMappings: Record<string, string>;
    confidence: number;
    summary: string;
  }>(),
  errorMessage: text("error_message"),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  completedAt: timestamp("completed_at"),
});

export const insertImportBatchSchema = createInsertSchema(importBatches).omit({
  id: true,
  createdAt: true,
  completedAt: true,
});

export type ImportBatch = typeof importBatches.$inferSelect;
export type InsertImportBatch = z.infer<typeof insertImportBatchSchema>;

// Import Items - Individual records within a batch, grouped by AI
export const importItems = pgTable("import_items", {
  id: serial("id").primaryKey(),
  batchId: integer("batch_id").notNull(), // References importBatches
  groupName: text("group_name"), // AI-assigned group for batch review (e.g., "Active Jobs", "Closed Jobs")
  dataType: text("data_type").notNull(), // job, customer, vendor, document, contact
  rawData: jsonb("raw_data").notNull(), // Original CSV row as JSON
  mappedData: jsonb("mapped_data"), // AI-mapped data ready for import
  editedData: jsonb("edited_data"), // User-edited version of mappedData
  status: text("status").default("pending").notNull(), // pending, approved, declined, imported, error
  aiConfidence: real("ai_confidence").default(0),
  aiNotes: text("ai_notes"), // AI explanation of classification
  errorMessage: text("error_message"),
  declineReason: text("decline_reason"), // Why the item was declined
  importedId: text("imported_id"), // ID of the created record after import
  reviewedBy: text("reviewed_by"), // Who reviewed this item
  reviewedAt: timestamp("reviewed_at"),
  importedAt: timestamp("imported_at"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertImportItemSchema = createInsertSchema(importItems).omit({
  id: true,
  createdAt: true,
  reviewedAt: true,
  importedAt: true,
});

export type ImportItem = typeof importItems.$inferSelect;
export type InsertImportItem = z.infer<typeof insertImportItemSchema>;

// ============================================
// LEAVE REQUESTS
// ============================================

export const leaveRequests = pgTable("leave_requests", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  leaveType: text("leave_type").notNull(), // annual, sick, personal, unpaid, other
  startDate: text("start_date").notNull(),
  endDate: text("end_date").notNull(),
  reason: text("reason"),
  status: text("status").notNull().default("pending"), // pending, approved, rejected
  approvedBy: text("approved_by"),
  approvedAt: timestamp("approved_at"),
  rejectionReason: text("rejection_reason"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertLeaveRequestSchema = createInsertSchema(leaveRequests).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  approvedAt: true,
});

export type LeaveRequest = typeof leaveRequests.$inferSelect;
export type InsertLeaveRequest = z.infer<typeof insertLeaveRequestSchema>;

// ============================================
// JOB COMPLETION CONFIRMATIONS
// ============================================

export const jobCompletionConfirmations = pgTable("job_completion_confirmations", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  jobId: text("job_id").notNull(), // jobtread job ID
  timeEntryId: integer("time_entry_id"), // the time entry that triggered this
  isCompleted: boolean("is_completed").notNull(), // true for Yes, false for No
  confirmedAt: timestamp("confirmed_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  notes: text("notes"),
});

export const insertJobCompletionConfirmationSchema = createInsertSchema(jobCompletionConfirmations).omit({
  id: true,
  confirmedAt: true,
});

export type JobCompletionConfirmation = typeof jobCompletionConfirmations.$inferSelect;
export type InsertJobCompletionConfirmation = z.infer<typeof insertJobCompletionConfirmationSchema>;

// ============================================
// JOB SCOPE ANALYSIS (AI Plan Analysis)
// ============================================

// Room/area analysis schema for AI extraction
export const roomAnalysisSchema = z.object({
  name: z.string(),
  areaSqm: z.number().nullable(),
  
  // Room visualization data - all coordinates are PERCENTAGES (0-100) of page dimensions
  pageNumber: z.number().optional(), // Which PDF page this room is on (1-indexed)
  boundingBox: z.object({
    x: z.number(), // Left edge as percentage of page width (0-100)
    y: z.number(), // Top edge as percentage of page height (0-100)
    width: z.number(), // Width as percentage of page width
    height: z.number(), // Height as percentage of page height
  }).optional(),
  polygon: z.array(z.object({
    x: z.number(),
    y: z.number(),
  })).optional(), // Room boundary polygon points
  centerPoint: z.object({
    x: z.number(),
    y: z.number(),
  }).optional(), // Center point for label placement
  status: z.enum(["detected", "confirmed", "rejected"]).default("detected").optional(),
  confidence: z.number().min(0).max(1).optional(), // AI confidence in detection
  level: z.string().optional(), // Floor level name (Ground, First, etc.)
  roomType: z.enum(["wet_area", "living", "bedroom", "garage", "external", "circulation", "storage", "other"]).optional(),
  measurements: z.object({
    length: z.number().nullable().optional(),
    width: z.number().nullable().optional(),
    height: z.number().nullable().optional(),
    perimeter: z.number().nullable().optional(),
    wallAreaSqm: z.number().nullable().optional(),
    ceilingAreaSqm: z.number().nullable().optional(),
  }).optional(),
  
  // Detailed scope breakdown per room for plastering work
  scopeBreakdown: z.object({
    ceilings: z.object({
      material: z.string().optional(), // e.g., "Plasterboard 10mm"
      finish: z.string().optional(), // e.g., "Level 4"
      notes: z.string().optional(),
    }).optional(),
    walls: z.array(z.object({
      location: z.string().optional(), // e.g., "North wall", "All walls"
      material: z.string().optional(), // e.g., "Plasterboard 10mm", "Water resistant 10mm"
      notes: z.string().optional(),
    })).optional(),
    corniceFinish: z.object({
      type: z.string().optional(), // e.g., "Squareset", "Cove 55mm", "Sydney Cornice"
      notes: z.string().optional(),
    }).optional(),
    externalAngles: z.object({
      count: z.number().optional(),
      height: z.string().optional(), // e.g., "2.7m"
      notes: z.string().optional(),
    }).optional(),
    bulkheads: z.object({
      count: z.number().optional(), // 0 = "none counted"
      description: z.string().optional(),
      notes: z.string().optional(),
    }).optional(),
    doorFinish: z.object({
      type: z.string().optional(), // e.g., "70mm arcs", "Square set"
      notes: z.string().optional(),
    }).optional(),
    windowFinish: z.object({
      type: z.string().optional(), // e.g., "Tearaway against jams", "Reveals"
      notes: z.string().optional(),
    }).optional(),
    skirting: z.object({
      type: z.string().optional(), // e.g., "P50 bead to timber skirting"
      notes: z.string().optional(),
    }).optional(),
    notes: z.string().optional(), // General notes/uncertainties for this room
  }).optional(),
});

// Scope line item schema
// Quote groups for organizing line items (matching Scope Builder structure)
export const QUOTE_GROUPS = [
  "Framing/Battens",
  "Insulation", 
  "Plastering - Labour Hanging",
  "Plastering - Labour Trowelling",
  "Plastering - Materials",
  "Cornices",
  "Other"
] as const;

export const scopeLineItemSchema = z.object({
  description: z.string(),
  quantity: z.preprocess(
    (val) => {
      const num = Number(val);
      return isNaN(num) ? 0 : num;
    },
    z.number()
  ),
  unit: z.string(), // sqm, lm, ea, hrs
  category: z.string(), // materials, labour, equipment
  subcategory: z.string().optional(), // plasterboard, cornice, insulation, hanging, trowelling
  quoteGroup: z.string().optional(), // Framing/Battens, Insulation, Plastering - Labour Hanging, etc.
  unitRate: z.preprocess(
    (val) => {
      if (val === undefined || val === null) return undefined;
      const num = Number(val);
      return isNaN(num) ? undefined : num;
    },
    z.number().optional()
  ),
  totalCost: z.preprocess(
    (val) => {
      if (val === undefined || val === null) return undefined;
      const num = Number(val);
      return isNaN(num) ? undefined : num;
    },
    z.number().optional()
  ),
  room: z.string().optional(), // which room this applies to
});

// Takeoff measurement schema
export const takeoffMeasurementItemSchema = z.object({
  area: z.string(), // room or zone name
  measurementType: z.string(), // wall_area, ceiling_area, linear_metres, count
  value: z.preprocess(
    (val) => {
      const num = Number(val);
      return isNaN(num) ? 0 : num;
    },
    z.number()
  ),
  unit: z.string(),
  notes: z.string().optional(),
});

// Compliance information schema for energy reports
export const complianceInfoSchema = z.object({
  clientName: z.string().nullable().optional(),
  buildingAddress: z.string().nullable().optional(),
  climateZone: z.string().nullable().optional(),
  requirements: z.array(z.string()).nullable().optional(),
}).nullable().optional();

// Complete scope analysis result schema
export const scopeAnalysisResultSchema = z.object({
  documentType: z.enum(["floor_plan", "energy_compliance", "specifications", "other"]).optional(),
  rooms: z.array(roomAnalysisSchema),
  lineItems: z.array(scopeLineItemSchema),
  takeoffMeasurements: z.array(takeoffMeasurementItemSchema).optional(),
  scopeText: z.string(),
  totalAreaSqm: z.number().nullable(),
  totalWallAreaSqm: z.number().nullable().optional(),
  totalCeilingAreaSqm: z.number().nullable().optional(),
  estimatedHours: z.number().nullable(),
  suggestedBudgetItems: z.array(z.object({
    category: z.string(),
    description: z.string(),
    estimatedCost: z.number().nullable(),
  })).optional(),
  confidence: z.number(),
  notes: z.array(z.string()).optional(),
  complianceInfo: complianceInfoSchema,
});

export type RoomAnalysis = z.infer<typeof roomAnalysisSchema>;
export type ScopeLineItemAnalysis = z.infer<typeof scopeLineItemSchema>;
export type TakeoffMeasurementItem = z.infer<typeof takeoffMeasurementItemSchema>;
export type ScopeAnalysisResult = z.infer<typeof scopeAnalysisResultSchema>;

// Job Scope Analysis table - stores AI analysis results for construction plans
export const jobScopeAnalysis = pgTable("job_scope_analysis", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(),
  
  // Analysis results (JSON blob)
  rooms: jsonb("rooms").$type<RoomAnalysis[]>(),
  lineItems: jsonb("line_items").$type<ScopeLineItemAnalysis[]>(),
  takeoffMeasurements: jsonb("takeoff_measurements").$type<TakeoffMeasurementItem[]>(),
  scopeText: text("scope_text"),
  
  // Summary metrics
  totalAreaSqm: real("total_area_sqm"),
  totalWallAreaSqm: real("total_wall_area_sqm"),
  totalCeilingAreaSqm: real("total_ceiling_area_sqm"),
  estimatedHours: real("estimated_hours"),
  
  // Suggested budget items
  suggestedBudgetItems: jsonb("suggested_budget_items").$type<Array<{
    category: string;
    description: string;
    estimatedCost: number | null;
  }>>(),
  
  // Metadata
  confidence: real("confidence"),
  notes: jsonb("notes").$type<string[]>(),
  sourceFileIds: jsonb("source_file_ids").$type<number[]>(), // References to jobFiles used for analysis
  
  // Status tracking
  status: text("status").notNull().default("pending"), // pending, processing, completed, failed
  errorMessage: text("error_message"),
  
  // Audit
  analyzedBy: text("analyzed_by"), // user ID who triggered analysis
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobScopeAnalysisSchema = createInsertSchema(jobScopeAnalysis).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type JobScopeAnalysis = typeof jobScopeAnalysis.$inferSelect;
export type InsertJobScopeAnalysis = z.infer<typeof insertJobScopeAnalysisSchema>;

// ----- AI IMPORT SYSTEM -----
// Stores import sessions for CSV/spreadsheet data
export const aiImports = pgTable("ai_imports", {
  id: serial("id").primaryKey(),
  
  // Import metadata
  entityType: text("entity_type").notNull(), // jobs, customers, vendors, employees, timesheets
  fileName: text("file_name"),
  
  // Status tracking
  status: text("status").notNull().default("pending"), // pending, mapping, previewing, importing, completed, failed
  
  // AI-detected column mappings
  columnMappings: jsonb("column_mappings").$type<Array<{
    sourceColumn: string;
    targetField: string | null;
    confidence: number;
    sampleValues: string[];
  }>>(),
  
  // Raw data (first N rows for preview)
  previewData: jsonb("preview_data").$type<Array<Record<string, string>>>(),
  totalRows: integer("total_rows"),
  
  // Import results
  successCount: integer("success_count").default(0),
  errorCount: integer("error_count").default(0),
  skipCount: integer("skip_count").default(0),
  errors: jsonb("errors").$type<Array<{
    row: number;
    field?: string;
    message: string;
  }>>(),
  
  // Created records (IDs of successfully imported records)
  createdRecordIds: jsonb("created_record_ids").$type<string[]>(),
  
  // Audit
  importedBy: text("imported_by"), // user ID
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  completedAt: timestamp("completed_at"),
});

export const insertAiImportSchema = createInsertSchema(aiImports).omit({
  id: true,
  createdAt: true,
  completedAt: true,
});

export type AiImport = typeof aiImports.$inferSelect;
export type InsertAiImport = z.infer<typeof insertAiImportSchema>;

// Individual imported items with validation status
export const aiImportItems = pgTable("ai_import_items", {
  id: serial("id").primaryKey(),
  importId: integer("import_id").notNull(), // References aiImports.id
  rowNumber: integer("row_number").notNull(),
  
  // Original data
  rawData: jsonb("raw_data").$type<Record<string, string>>(),
  
  // Mapped/transformed data
  mappedData: jsonb("mapped_data").$type<Record<string, unknown>>(),
  
  // Status
  status: text("status").notNull().default("pending"), // pending, valid, invalid, imported, skipped
  
  // Validation
  validationErrors: jsonb("validation_errors").$type<Array<{
    field: string;
    message: string;
  }>>(),
  
  // Matching (for linking to existing records)
  matchedRecordId: text("matched_record_id"),
  matchConfidence: real("match_confidence"),
  matchReason: text("match_reason"),
  
  // Result
  createdRecordId: text("created_record_id"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertAiImportItemSchema = createInsertSchema(aiImportItems).omit({
  id: true,
  createdAt: true,
});

export type AiImportItem = typeof aiImportItems.$inferSelect;
export type InsertAiImportItem = z.infer<typeof insertAiImportItemSchema>;

// Activity Events for Live Feed
export const activityEvents = pgTable("activity_events", {
  id: serial("id").primaryKey(),
  eventType: text("event_type").notNull(), // clock_in, clock_out, invoice_submitted, invoice_approved, timesheet_approved, swms_signed, message_sent, job_created, job_updated
  title: text("title").notNull(),
  description: text("description"),
  
  // Actor (who performed the action)
  actorId: text("actor_id"), // employee or user ID
  actorName: text("actor_name"),
  actorType: text("actor_type"), // employee, user, system
  
  // Related entities
  jobId: text("job_id"),
  jobName: text("job_name"),
  employeeId: integer("employee_id"),
  invoiceId: integer("invoice_id"),
  timesheetId: integer("timesheet_id"),
  
  // Metadata
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  
  // Visual styling hints
  iconType: text("icon_type"), // clock, file, check, message, alert, user
  colorHint: text("color_hint"), // green, amber, blue, red, coral
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertActivityEventSchema = createInsertSchema(activityEvents).omit({
  id: true,
  createdAt: true,
});

export type ActivityEvent = typeof activityEvents.$inferSelect;
export type InsertActivityEvent = z.infer<typeof insertActivityEventSchema>;

// ============================================
// DOCUMENT TEMPLATES - Customizable document styling
// ============================================

export const documentTemplates = pgTable("document_templates", {
  id: serial("id").primaryKey(),
  
  // Template identification
  name: text("name").notNull(), // "Standard Quote", "Premium Quote", etc.
  documentType: text("document_type").notNull(), // quote, work_order, purchase_order, invoice
  isDefault: boolean("is_default").default(false),
  isActive: boolean("is_active").default(true),
  
  // Header content
  headerHtml: text("header_html"), // Rich text HTML for header
  showLogo: boolean("show_logo").default(true),
  logoPosition: text("logo_position").default("left"), // left, center, right
  
  // Prepared By section
  showPreparedBy: boolean("show_prepared_by").default(true),
  preparedByName: text("prepared_by_name"),
  preparedByOrganization: text("prepared_by_organization"),
  preparedByPhone: text("prepared_by_phone"),
  preparedByEmail: text("prepared_by_email"),
  preparedByAddress: text("prepared_by_address"),
  
  // Footer content
  footerHtml: text("footer_html"), // Rich text HTML for footer
  showPageNumbers: boolean("show_page_numbers").default(true),
  
  // Display options
  showLineItems: boolean("show_line_items").default(true),
  showAmounts: boolean("show_amounts").default(true),
  showQuantities: boolean("show_quantities").default(true),
  showUnitPrices: boolean("show_unit_prices").default(true),
  showDescriptions: boolean("show_descriptions").default(true),
  showImages: boolean("show_images").default(false),
  
  // Signature options
  requireSignature: boolean("require_signature").default(false),
  signatureDisclaimer: text("signature_disclaimer"),
  
  // Payment terms
  dueDays: integer("due_days").default(14),
  paymentTermsText: text("payment_terms_text"),
  
  // Colors and styling
  primaryColor: text("primary_color").default("#3b82f6"),
  accentColor: text("accent_color").default("#f59e0b"),
  
  // Timestamps
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertDocumentTemplateSchema = createInsertSchema(documentTemplates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type DocumentTemplate = typeof documentTemplates.$inferSelect;
export type InsertDocumentTemplate = z.infer<typeof insertDocumentTemplateSchema>;

// ----- ENHANCED ESTIMATING WORKFLOW -----

// Takeoff Item Types for construction (more granular than categories)
export const TAKEOFF_ITEM_TYPES = [
  { id: "ceiling_area", label: "Ceiling Area", unit: "sqm", category: "ceilings" },
  { id: "wall_area", label: "Wall Area", unit: "sqm", category: "walls" },
  { id: "cornice", label: "Cornice", unit: "lm", category: "cornices" },
  { id: "squareset", label: "Squareset/Shadow Line", unit: "lm", category: "cornices" },
  { id: "external_angles", label: "External Angles", unit: "lm", category: "cornices" },
  { id: "internal_angles", label: "Internal Angles", unit: "lm", category: "cornices" },
  { id: "reveals", label: "Window/Door Reveals", unit: "sqm", category: "walls" },
  { id: "insulation_ceiling", label: "Insulation - Ceiling", unit: "sqm", category: "insulation" },
  { id: "insulation_external_walls", label: "Insulation - External Walls", unit: "sqm", category: "insulation" },
  { id: "insulation_acoustic", label: "Insulation - Acoustic", unit: "sqm", category: "insulation" },
  { id: "tearaway", label: "Tearaway Bead", unit: "lm", category: "other" },
  { id: "bulkhead", label: "Bulkhead", unit: "sqm", category: "ceilings" },
  { id: "raking_ceiling", label: "Raking Ceiling", unit: "sqm", category: "ceilings" },
  { id: "other", label: "Other/Misc", unit: "each", category: "other" },
] as const;

export type TakeoffItemType = typeof TAKEOFF_ITEM_TYPES[number]["id"];

// Takeoff Lines - Reconciliation between AI quantities and user measurements
export const takeoffLines = pgTable("takeoff_lines", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(),
  takeoffId: integer("takeoff_id"),
  
  // Location tagging
  level: text("level"), // Ground, First, Roof, etc.
  room: text("room"), // Bed 1, Kitchen, Living, etc.
  itemType: text("item_type").notNull(), // References TAKEOFF_ITEM_TYPES
  
  // Unit of measure
  unit: text("unit").notNull(), // sqm, lm, each
  
  // Quantities
  aiQty: real("ai_qty"), // Quantity from AI analysis
  userQty: real("user_qty"), // Quantity from user measurements
  acceptedQty: real("accepted_qty"), // Final accepted quantity
  
  // Source tracking
  source: text("source").notNull().default("manual"), // ai, user, manual
  
  // Additional details
  description: text("description"),
  notes: text("notes"),
  
  // Link to specific measurements (JSON array of measurement IDs)
  measurementIds: jsonb("measurement_ids").$type<number[]>(),
  
  // Pricing (optional - can be set later in quote)
  rate: real("rate"),
  amount: real("amount"),
  
  // Status
  isAccepted: boolean("is_accepted").default(false),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertTakeoffLineSchema = createInsertSchema(takeoffLines).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type TakeoffLine = typeof takeoffLines.$inferSelect;
export type InsertTakeoffLine = z.infer<typeof insertTakeoffLineSchema>;

// Purchase Order Drafts - Created from materials list
export const purchaseOrderDrafts = pgTable("purchase_order_drafts", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(),
  
  // Draft info
  name: text("name"),
  vendorId: integer("vendor_id"),
  vendorName: text("vendor_name"),
  
  // Status
  status: text("status").notNull().default("draft"), // draft, sent, converted
  
  // Totals
  subtotal: real("subtotal").default(0),
  tax: real("tax").default(0),
  total: real("total").default(0),
  
  // Notes
  notes: text("notes"),
  
  // Source tracking
  sourceType: text("source_type").default("materials"), // materials, takeoff, manual
  sourceAnalysisId: integer("source_analysis_id"), // References jobScopeAnalysis.id
  
  createdBy: text("created_by"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertPurchaseOrderDraftSchema = createInsertSchema(purchaseOrderDrafts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type PurchaseOrderDraft = typeof purchaseOrderDrafts.$inferSelect;
export type InsertPurchaseOrderDraft = z.infer<typeof insertPurchaseOrderDraftSchema>;

// Purchase Order Draft Lines
export const purchaseOrderDraftLines = pgTable("purchase_order_draft_lines", {
  id: serial("id").primaryKey(),
  draftId: integer("draft_id").notNull(),
  
  // Item details
  description: text("description").notNull(),
  quantity: real("quantity").notNull().default(1),
  unit: text("unit"), // sqm, lm, each, roll, sheet, etc.
  unitPrice: real("unit_price"),
  amount: real("amount"),
  
  // Link to catalog
  catalogItemId: integer("catalog_item_id"),
  
  // Link to takeoff line
  takeoffLineId: integer("takeoff_line_id"),
  
  // Sorting
  sortOrder: integer("sort_order").default(0),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertPurchaseOrderDraftLineSchema = createInsertSchema(purchaseOrderDraftLines).omit({
  id: true,
  createdAt: true,
});

export type PurchaseOrderDraftLine = typeof purchaseOrderDraftLines.$inferSelect;
export type InsertPurchaseOrderDraftLine = z.infer<typeof insertPurchaseOrderDraftLineSchema>;

// Quote Drafts - Created from scope line items (separate from formal quotes)
export const quoteDrafts = pgTable("quote_drafts", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(),
  
  // Draft info
  name: text("name"),
  description: text("description"),
  
  // Status
  status: text("status").notNull().default("draft"), // draft, sent, accepted, converted
  
  // Totals
  subtotal: real("subtotal").default(0),
  margin: real("margin").default(0),
  marginPercent: real("margin_percent").default(20),
  tax: real("tax").default(0),
  total: real("total").default(0),
  
  // Notes
  notes: text("notes"),
  termsAndConditions: text("terms_and_conditions"),
  
  // Source tracking
  sourceScopeAnalysisId: integer("source_scope_analysis_id"), // References jobScopeAnalysis.id
  
  // Sent info
  sentAt: timestamp("sent_at"),
  acceptedAt: timestamp("accepted_at"),
  
  createdBy: text("created_by"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertQuoteDraftSchema = createInsertSchema(quoteDrafts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type QuoteDraft = typeof quoteDrafts.$inferSelect;
export type InsertQuoteDraft = z.infer<typeof insertQuoteDraftSchema>;

// Quote Draft Lines
export const quoteDraftLines = pgTable("quote_draft_lines", {
  id: serial("id").primaryKey(),
  quoteDraftId: integer("quote_draft_id").notNull(),
  
  // Item details
  description: text("description").notNull(),
  quantity: real("quantity").notNull().default(1),
  unit: text("unit"), // sqm, lm, each, hours, etc.
  unitRate: real("unit_rate").default(0),
  amount: real("amount").default(0),
  
  // Category
  category: text("category"), // labour, materials, equipment, subcontractor
  
  // Include/exclude from quote
  included: boolean("included").default(true),
  
  // Link to takeoff line
  takeoffLineId: integer("takeoff_line_id"),
  
  // Link to scope line item index
  scopeLineItemIndex: integer("scope_line_item_index"),
  
  // Sorting
  sortOrder: integer("sort_order").default(0),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertQuoteDraftLineSchema = createInsertSchema(quoteDraftLines).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type QuoteDraftLine = typeof quoteDraftLines.$inferSelect;
export type InsertQuoteDraftLine = z.infer<typeof insertQuoteDraftLineSchema>;

// Scheduling Suggestions - AI-powered scheduling recommendations when workers mark jobs incomplete
export const schedulingSuggestions = pgTable("scheduling_suggestions", {
  id: serial("id").primaryKey(),
  dailyLogId: integer("daily_log_id"),
  jobId: text("job_id").notNull(),
  jobName: text("job_name"),
  employeeId: integer("employee_id"),
  employeeName: text("employee_name"),
  
  // AI analysis
  aiAnalysis: text("ai_analysis"),
  suggestedDays: integer("suggested_days").default(1),
  
  // Worker response
  workerChoice: text("worker_choice"), // 'alone', 'with_help', 'other'
  workerNotes: text("worker_notes"),
  additionalEmployeesNeeded: integer("additional_employees_needed").default(0),
  
  // Admin action
  status: text("status").default("pending"), // pending, approved, scheduled, dismissed
  adminNotes: text("admin_notes"),
  processedById: text("processed_by_id"),
  processedAt: timestamp("processed_at"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertSchedulingSuggestionSchema = createInsertSchema(schedulingSuggestions).omit({
  id: true,
  createdAt: true,
});

export type SchedulingSuggestion = typeof schedulingSuggestions.$inferSelect;
export type InsertSchedulingSuggestion = z.infer<typeof insertSchedulingSuggestionSchema>;

// Business Settings - Company-wide configuration including AI scope preferences
export const businessSettings = pgTable("business_settings", {
  id: serial("id").primaryKey(),
  
  // Business focus areas - which construction scopes the company works on
  // This filters what scope types are shown in job creation and AI analysis
  scopeFocus: text("scope_focus").array(), // plastering, insulation, framing, cladding, cornices, ceilings, venetian, acoustic, fire_rating
  
  // Default settings for new jobs
  defaultJobType: text("default_job_type"), // domestic, commercial, maintenance, venetian_microcement
  
  // AI processing settings
  aiConfidenceThreshold: integer("ai_confidence_threshold").default(80), // Minimum confidence for auto-approval
  aiAutoProcess: boolean("ai_auto_process").default(true), // Whether to auto-process invoices
  
  // Scope analysis detail level: basic, detailed, comprehensive
  scopeDetailLevel: text("scope_detail_level").default("detailed"),
  
  // Enable per-room breakdown in scope analysis
  enableRoomBreakdown: boolean("enable_room_breakdown").default(true),
  
  // Include material/labor estimates in scope
  includeCostEstimates: boolean("include_cost_estimates").default(true),
  
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedBy: text("updated_by"),
});

export const insertBusinessSettingsSchema = createInsertSchema(businessSettings).omit({
  id: true,
});

export type BusinessSettings = typeof businessSettings.$inferSelect;
export type InsertBusinessSettings = z.infer<typeof insertBusinessSettingsSchema>;

// Available work types for plastering jobs - these are the specific types of work that can be included
export const SCOPE_TYPES = [
  { value: "walls", label: "Walls", description: "Plasterboard hanging and finishing" },
  { value: "ceilings", label: "Ceilings", description: "Ceiling systems, bulkheads, soffits" },
  { value: "cornices", label: "Cornices", description: "Cornice installation and finishing" },
  { value: "insulation", label: "Insulation", description: "Thermal and acoustic batts" },
  { value: "acoustic", label: "Acoustic", description: "Acoustic treatment and soundproofing" },
  { value: "venetian", label: "Venetian / Microcement", description: "Decorative polished finishes" },
  { value: "fire_rating", label: "Fire Rating", description: "Fire-rated systems and compliance" },
] as const;

export type ScopeType = typeof SCOPE_TYPES[number]["value"];

// ============================================================================
// PRICING SYSTEM - Labor Rates
// ============================================================================

// Labor Rates - Hourly charge-out rates for different labor types
export const laborRates = pgTable("labor_rates", {
  id: serial("id").primaryKey(),
  
  // Rate identification
  laborType: text("labor_type").notNull(), // e.g., "Plastering - Hanging", "Plastering - Trowelling", "Insulation - Installation"
  description: text("description"),
  
  // Rate (using real instead of numeric for consistency)
  hourlyRate: real("hourly_rate").notNull(),
  
  // Matching helpers
  costGroupPath: text("cost_group_path"), // e.g., "Plaster Price; Labour; Hangers"
  costCode: text("cost_code"), // e.g., "550"
  
  // Default flag - used when no specific match found
  isDefault: boolean("is_default").default(false).notNull(),
  
  // Status
  isActive: boolean("is_active").default(true).notNull(),
  
  // Audit
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedBy: text("updated_by"),
});

export const insertLaborRateSchema = createInsertSchema(laborRates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type LaborRate = typeof laborRates.$inferSelect;
export type InsertLaborRate = z.infer<typeof insertLaborRateSchema>;

// ============================================================================
// PHASE 1 REFACTOR: JobTread-Style Takeoff Items & Shapes
// These tables provide a cleaner separation between "what" (items) and "where" (shapes)
// Existing takeoffMeasurements table is kept intact - these are additive tables
// ============================================================================

// Takeoff Items - The "what" - line items organized by location/trade
// Groups measurements by level/room/category, holds the rollup total
export const takeoffItems = pgTable("takeoff_items", {
  id: serial("id").primaryKey(),
  takeoffId: integer("takeoff_id").notNull().references(() => takeoffs.id, { onDelete: "cascade" }),
  
  // Location hierarchy
  level: text("level"),          // Ground, First, Second, Third, Roof, Basement
  room: text("room"),            // Kitchen, Bed 1, Ensuite, Living, etc.
  
  // Classification
  category: text("category"),    // walls, ceilings, floors, cornices, insulation, doors, windows, other
  itemType: text("item_type"),   // ceiling_area, wall_internal, cornice_cove, etc. (references TAKEOFF_ITEM_TYPES)
  name: text("name").notNull(),  // Display name for this item
  
  // Unit of measurement
  unit: text("unit").notNull(),  // sqm, lm, each
  
  // Presentation
  color: text("color"),          // Hex color for canvas visualization
  
  // Persisted rollup - sum of all linked shapes' calculatedValue
  totalQuantity: real("total_quantity").default(0),
  
  // Status flags
  isLocked: boolean("is_locked").default(false),  // Prevent edits after validation
  sortOrder: integer("sort_order").default(0),
  
  // V2: Link to scope item (estimating pipeline integration)
  scopeItemId: integer("scope_item_id"),  // FK to scope_items.id - syncs quantity bidirectionally
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertTakeoffItemSchema = createInsertSchema(takeoffItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type TakeoffItem = typeof takeoffItems.$inferSelect;
export type InsertTakeoffItem = z.infer<typeof insertTakeoffItemSchema>;

// Takeoff Shapes - The "where" - geometry linked to items
// Stores the actual drawn shapes on PDF pages, linked to their parent item
export const takeoffShapes = pgTable("takeoff_shapes", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id").notNull().references(() => takeoffItems.id, { onDelete: "cascade" }),
  pageId: integer("page_id").references(() => takeoffPages.id, { onDelete: "set null" }),
  
  // Geometry - same structure as takeoffMeasurements.coordinates
  shapeType: text("shape_type").notNull(), // polygon, line, rectangle, point
  coordinates: jsonb("coordinates").$type<{
    type: "polygon" | "line" | "point" | "rectangle";
    points: { x: number; y: number }[];
  }>().notNull(),
  
  // Calculated value at time of drawing (in real-world units: sqm, lm, count)
  calculatedValue: real("calculated_value"),
  
  // Scale snapshot - the mmPerPx value used when this shape was drawn
  mmPerPx: real("mm_per_px"),
  
  // Optional annotations
  label: text("label"),          // Display label on canvas
  notes: text("notes"),          // Additional notes
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertTakeoffShapeSchema = createInsertSchema(takeoffShapes).omit({
  id: true,
  createdAt: true,
});

export type TakeoffShape = typeof takeoffShapes.$inferSelect;
export type InsertTakeoffShape = z.infer<typeof insertTakeoffShapeSchema>;

// Migration tracking - prevents double migration of takeoffs
export const takeoffMigrationLog = pgTable("takeoff_migration_log", {
  id: serial("id").primaryKey(),
  takeoffId: integer("takeoff_id").notNull().unique(),
  migratedAt: timestamp("migrated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  itemsCreated: integer("items_created").default(0),
  shapesCreated: integer("shapes_created").default(0),
  measurementsProcessed: integer("measurements_processed").default(0),
  notes: text("notes"),
});

// ============================================================================
// TAKEOFF WORKSPACE DATA TYPES (Feature Flag Support)
// ============================================================================

export interface TakeoffWorkspaceShape {
  id: number;
  itemId: number;
  pageId: number | null;
  shapeType: string;
  points: { x: number; y: number }[];
  label: string | null;
  calculatedValue: number;
}

export interface TakeoffWorkspaceItem {
  id: number;
  takeoffId: number;
  level: string | null;
  room: string | null;
  category: string | null;
  itemType: string | null;
  name: string;
  unit: string;
  color: string | null;
  totalQuantity: number;
  sortOrder: number;
  isLocked: boolean;
  scopeItemId: number | null;
  shapes: TakeoffWorkspaceShape[];
}

export interface TakeoffWorkspacePage {
  id: number;
  takeoffId: number;
  pageNumber: number;
  label: string | null;
  isCalibrated: boolean;
  scaleValue: number | null;
  scaleUnit: string | null;
  imageUrl: string | null;
}

export interface TakeoffWorkspaceDataV2 {
  version: 2;
  takeoffId: number;
  items: TakeoffWorkspaceItem[];
  pages: TakeoffWorkspacePage[];
}

export interface TakeoffWorkspaceDataV1 {
  version: 1;
  takeoffId: number;
  measurements: TakeoffMeasurement[];
  pages: TakeoffWorkspacePage[];
}

export type TakeoffWorkspaceData = TakeoffWorkspaceDataV1 | TakeoffWorkspaceDataV2;

// ============================================================================
// TAKEOFF MEASUREMENT LINKS - Auto-linking legacy measurements to JobTread items
// ============================================================================

export const takeoffMeasurementLinks = pgTable("takeoff_measurement_links", {
  id: serial("id").primaryKey(),
  takeoffId: integer("takeoff_id").notNull().references(() => takeoffs.id, { onDelete: "cascade" }),
  takeoffMeasurementId: integer("takeoff_measurement_id").notNull().references(() => takeoffMeasurements.id, { onDelete: "cascade" }),
  takeoffItemId: integer("takeoff_item_id").notNull().references(() => takeoffItems.id, { onDelete: "cascade" }),
  takeoffShapeId: integer("takeoff_shape_id").references(() => takeoffShapes.id, { onDelete: "set null" }),
  
  confidence: text("confidence").notNull(), // high, needs_review, no_match
  matchReason: text("match_reason"), // Description of why this match was made
  
  batchId: text("batch_id").notNull(), // UUID for grouping auto-link operations for undo
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  createdBy: text("created_by"), // User ID who initiated the link
});

export const insertTakeoffMeasurementLinkSchema = createInsertSchema(takeoffMeasurementLinks).omit({
  id: true,
  createdAt: true,
});

export type TakeoffMeasurementLink = typeof takeoffMeasurementLinks.$inferSelect;
export type InsertTakeoffMeasurementLink = z.infer<typeof insertTakeoffMeasurementLinkSchema>;
