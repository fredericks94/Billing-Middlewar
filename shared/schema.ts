import { sql } from "drizzle-orm";
import { pgTable, text, varchar, serial, integer, real, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Audit Log table for traceability
export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  eventType: text("event_type").notNull(),
  payload: jsonb("payload").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Vendor schema for extracted vendor info
export const vendorSchema = z.object({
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
  amount: z.number(),
  category: z.string().optional(),
  accountCode: z.string().optional(),
});

// Complete AI result schema
export const aiResultSchema = z.object({
  documentType: z.string(),
  vendor: vendorSchema,
  job: jobSchema,
  invoice: invoiceSchema,
  lineItems: z.array(lineItemSchema),
  riskFlags: z.array(z.string()),
  overallConfidence: z.number(),
  summary: z.string(),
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

// Users table (keeping existing)
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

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

// Cached JobTread Jobs - synced from JobTread for matching
export const jobtreadJobs = pgTable("jobtread_jobs", {
  id: serial("id").primaryKey(),
  jobtreadId: text("jobtread_id").notNull().unique(),
  name: text("name").notNull(),
  number: text("number"),
  status: text("status"),
  customerName: text("customer_name"),
  address: text("address"),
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
