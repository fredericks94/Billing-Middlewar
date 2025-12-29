import { 
  type ProcessedEmail, 
  type InsertProcessedEmail, 
  type AuditLog, 
  type InsertAuditLog,
  type InvoiceEditInput,
  type ExpenseCategory,
  type InsertExpenseCategory,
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
  auditLogs,
  processedEmails,
  expenseCategories,
  jobtreadSettings,
  jobtreadJobs,
  jobtreadVendors,
  extractionFeedback,
  duplicateGroups,
  vendorRules
} from "@shared/schema";
import { randomUUID } from "crypto";
import { db } from "./db";
import { eq, desc, like, or, sql, count, inArray, and } from "drizzle-orm";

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
  
  // JobTread Settings
  getJobtreadSettings(): Promise<JobtreadSettings | undefined>;
  saveJobtreadSettings(settings: InsertJobtreadSettings): Promise<JobtreadSettings>;
  updateJobtreadSettings(settings: Partial<InsertJobtreadSettings>): Promise<JobtreadSettings | undefined>;
  disconnectJobtread(): Promise<void>;
  
  // Cached JobTread Jobs
  getCachedJobtreadJobs(): Promise<JobtreadJob[]>;
  upsertJobtreadJob(job: InsertJobtreadJob): Promise<JobtreadJob>;
  clearCachedJobtreadJobs(): Promise<void>;
  
  // Cached JobTread Vendors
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
  
  // Vendor Rules
  createVendorRule(rule: InsertVendorRule): Promise<VendorRule>;
  getVendorRules(): Promise<VendorRule[]>;
  updateVendorRule(id: number, rule: Partial<InsertVendorRule>): Promise<VendorRule | undefined>;
  deleteVendorRule(id: number): Promise<void>;
  findMatchingVendorRule(vendorName: string): Promise<VendorRule | null>;
}

export class MemStorage implements IStorage {
  private auditLogs: Map<number, AuditLog>;
  private processedEmails: Map<number, ProcessedEmail>;
  private expenseCategories: Map<number, ExpenseCategory>;
  private jobtreadSettings: JobtreadSettings | null;
  private cachedJobtreadJobs: Map<string, JobtreadJob>;
  private cachedJobtreadVendors: Map<string, JobtreadVendorCached>;
  private vendorRulesMap: Map<number, VendorRule>;
  private auditLogIdCounter: number;
  private emailIdCounter: number;
  private expenseCategoryIdCounter: number;
  private jobtreadSettingsIdCounter: number;
  private jobtreadJobIdCounter: number;
  private jobtreadVendorIdCounter: number;
  private vendorRuleIdCounter: number;

  constructor() {
    this.auditLogs = new Map();
    this.processedEmails = new Map();
    this.expenseCategories = new Map();
    this.jobtreadSettings = null;
    this.cachedJobtreadJobs = new Map();
    this.cachedJobtreadVendors = new Map();
    this.vendorRulesMap = new Map();
    this.auditLogIdCounter = 1;
    this.emailIdCounter = 1;
    this.expenseCategoryIdCounter = 1;
    this.jobtreadSettingsIdCounter = 1;
    this.jobtreadJobIdCounter = 1;
    this.jobtreadVendorIdCounter = 1;
    this.vendorRuleIdCounter = 1;
    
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

  // JobTread Settings - using database for persistence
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

  // Cached JobTread Jobs - using database for persistence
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

  // Cached JobTread Vendors - using database for persistence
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
    const [result] = await db.update(processedEmails)
      .set({ status, isDraft, updatedAt: new Date() })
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
    
    const result = await db.update(processedEmails)
      .set({ 
        status, 
        isDraft: false, 
        updatedAt: new Date() 
      })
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

  // JobTread Settings - database backed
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

  // Cached JobTread Jobs - database backed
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

  // Cached JobTread Vendors - database backed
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
}

// Use DatabaseStorage for production persistence
export const storage = new DatabaseStorage();
