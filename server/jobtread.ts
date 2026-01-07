import { ProcessedEmail } from "@shared/schema";

const JOBTREAD_API_URL = "https://api.jobtread.com/pave";

interface JobTreadQuery {
  $?: {
    grantKey?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

interface JobTreadResponse {
  data?: Record<string, unknown>;
  errors?: Array<{ message: string; path?: string[] }>;
}

interface JobTreadOrganization {
  id: string;
  name: string;
}

interface JobTreadJob {
  id: string;
  name: string;
  number?: string;
  address?: string;
  status?: string;
}

// Statuses that indicate jobs should NOT be synced (they're not active/valuable jobs)
const EXCLUDED_JOB_STATUSES = [
  "new lead",
  "estimating", 
  "waiting for approval",
];

// Check if a job should be excluded from sync
function shouldExcludeJob(job: JobTreadJob): boolean {
  const status = job.status?.trim().toLowerCase();
  
  // Exclude jobs with no status (empty or null)
  if (!status) {
    return true;
  }
  
  // Exclude jobs with specific statuses
  return EXCLUDED_JOB_STATUSES.includes(status);
}

interface JobTreadVendor {
  id: string;
  name: string;
  type: string;
}

interface JobTreadDocument {
  id: string;
  name: string;
  number?: string;
  type: string;
  status: string;
}

export interface JobTreadCustomerInvoice {
  id: string;
  name: string;
  number?: string;
  type: string;
  status: string;
  date?: string;
  dueDate?: string;
  total?: number;
  jobId?: string;
  jobName?: string;
  jobNumber?: string;
  customerId?: string;
  customerName?: string;
  lineItems?: Array<{
    id: string;
    name?: string;
    description?: string;
    quantity?: number;
    unitPrice?: number;
    total?: number;
  }>;
}

export interface JobTreadPayment {
  id: string;
  amount: number;
  date: string;
  status: string;
}

export interface JobTreadPaidVendorBill {
  billId: string;
  billNumber?: string;
  vendorId?: string;
  vendorName: string;
  total: number;
  amountPaid: number;
  paidDate?: string;
}

export interface JobTreadVendorBillFull {
  id: string;
  name: string;
  number?: string;
  type: string;
  status: string;
  date?: string;
  dueDate?: string;
  total?: number;
  jobId?: string;
  jobName?: string;
  jobNumber?: string;
  vendorId?: string;
  vendorName?: string;
  lineItems?: Array<{
    id: string;
    name?: string;
    description?: string;
    quantity?: number;
    unitPrice?: number;
    total?: number;
  }>;
}

export interface JobTreadEmployee {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  role?: string;
  hourlyRate?: number;
  isActive?: boolean;
}

export interface JobTreadTimeEntry {
  id: string;
  userId: string;
  userName?: string;
  jobId?: string;
  jobName?: string;
  jobNumber?: string;
  date: string;
  hours: number;
  description?: string;
  costCodeId?: string;
  costCodeName?: string;
  hourlyRate?: number;
  totalCost?: number;
}

export interface JobTreadBudget {
  id: string;
  jobId: string;
  jobName?: string;
  jobNumber?: string;
  name: string;
  estimatedCost?: number;
  actualCost?: number;
  estimatedLabor?: number;
  actualLabor?: number;
  estimatedMaterials?: number;
  actualMaterials?: number;
  status?: string;
  items?: Array<{
    id: string;
    name: string;
    category?: string;
    estimatedAmount?: number;
    actualAmount?: number;
  }>;
}

export interface JobTreadQuote {
  id: string;
  name: string;
  number?: string;
  type: string;
  status: string;
  date?: string;
  expirationDate?: string;
  total?: number;
  jobId?: string;
  jobName?: string;
  jobNumber?: string;
  customerId?: string;
  customerName?: string;
  lineItems?: Array<{
    id: string;
    name?: string;
    description?: string;
    quantity?: number;
    unitPrice?: number;
    total?: number;
  }>;
}

export interface JobTreadCostItem {
  id: string;
  name: string;
  description?: string;
  quantity?: number;
  unitCost?: number;
  total?: number;
  category?: string;
}

export interface JobTreadFullDetails {
  job: {
    id: string;
    name: string;
    number?: string;
    status?: string;
    address?: string;
    customer?: { id: string; name: string };
  };
  costItems: JobTreadCostItem[];
  documents: Array<{
    id: string;
    name: string;
    number?: string;
    type: string;
    status: string;
    date?: string;
    vendorName?: string;
    customerName?: string;
  }>;
  timeEntries: JobTreadTimeEntry[];
}

export class JobTreadService {
  private grantKey: string;
  private organizationId: string | null = null;

  constructor(grantKey: string, organizationId?: string) {
    this.grantKey = grantKey;
    if (organizationId) {
      this.organizationId = organizationId;
    }
  }

  private async executeQuery(query: JobTreadQuery): Promise<JobTreadResponse> {
    const queryWithAuth = {
      query: {
        $: { grantKey: this.grantKey },
        ...query,
      },
    };

    const response = await fetch(JOBTREAD_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(queryWithAuth),
    });

    if (!response.ok) {
      // Get response body for debugging
      let errorBody = '';
      try {
        errorBody = await response.text();
      } catch {}
      console.error('[JobTread] API error details:', {
        status: response.status,
        statusText: response.statusText,
        body: errorBody.substring(0, 500),
      });
      throw new Error(`JobTread API error: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    
    if (result.errors && result.errors.length > 0) {
      console.error('[JobTread] Query errors:', result.errors);
      throw new Error(`JobTread query error: ${result.errors.map((e: { message: string }) => e.message).join(", ")}`);
    }

    return result;
  }

  async testConnection(): Promise<{ success: boolean; organization?: JobTreadOrganization; error?: string }> {
    try {
      const response = await this.executeQuery({
        currentGrant: {
          user: {
            id: {},
            name: {},
            memberships: {
              nodes: {
                id: {},
                organization: {
                  id: {},
                  name: {},
                },
              },
            },
          },
        },
      });

      const memberships = (response as any)?.currentGrant?.user?.memberships?.nodes;
      if (memberships && memberships.length > 0) {
        const org = memberships[0].organization;
        this.organizationId = org.id;
        return {
          success: true,
          organization: {
            id: org.id,
            name: org.name,
          },
        };
      }

      return { success: false, error: "No organization found for this grant" };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  async getOrganizationId(): Promise<string | null> {
    if (this.organizationId) return this.organizationId;

    const result = await this.testConnection();
    return result.success && result.organization ? result.organization.id : null;
  }

  async searchJobs(searchTerm?: string, limit = 20, includeFiltered = false): Promise<JobTreadJob[]> {
    const orgId = await this.getOrganizationId();
    if (!orgId) throw new Error("Organization ID not available");

    const whereClause = searchTerm
      ? {
          or: [
            ["name", "~*", searchTerm],
            ["number", "~*", searchTerm],
          ],
        }
      : undefined;

    // Fetch more jobs than requested to account for filtering (max 100 per JobTread API)
    const fetchLimit = Math.min(includeFiltered ? limit : limit * 2, 100);

    const response = await this.executeQuery({
      organization: {
        $: { id: orgId },
        id: {},
        jobs: {
          $: {
            size: fetchLimit,
            ...(whereClause && { where: whereClause }),
            sortBy: [{ field: "createdAt", order: "desc" }],
          },
          nodes: {
            id: {},
            name: {},
            number: {},
            status: {},
            location: {
              address: {},
            },
          },
        },
      },
    });

    const jobs = ((response as any)?.organization?.jobs?.nodes || []) as Array<{
      id: string;
      name: string;
      number?: string;
      status?: string;
      location?: { address?: string };
    }>;
    
    // Map jobs to our interface
    let mappedJobs = jobs.map(job => ({
      id: job.id,
      name: job.name,
      number: job.number,
      address: job.location?.address,
      status: job.status,
    }));

    // Filter out unwanted jobs unless includeFiltered is true
    if (!includeFiltered) {
      mappedJobs = mappedJobs.filter(job => !shouldExcludeJob(job));
    }

    // Return up to the requested limit
    return mappedJobs.slice(0, limit);
  }

  // Get ALL jobs (for sync purposes) - fetches up to 100 jobs (API max per request)
  // Note: JobTread API does not support pageInfo pagination on jobs
  async getAllJobs(includeFiltered = false): Promise<JobTreadJob[]> {
    const orgId = await this.getOrganizationId();
    if (!orgId) throw new Error("Organization ID not available");

    console.log(`[JobTread] Fetching jobs...`);

    const pageSize = 100; // Max allowed by JobTread API

    const response = await this.executeQuery({
      organization: {
        $: { id: orgId },
        id: {},
        jobs: {
          $: {
            size: pageSize,
            sortBy: [{ field: "createdAt", order: "desc" }],
          },
          nodes: {
            id: {},
            name: {},
            number: {},
            status: {},
            location: {
              address: {},
            },
          },
        },
      },
    });

    const jobs = ((response as any)?.organization?.jobs?.nodes || []) as Array<{
      id: string;
      name: string;
      number?: string;
      status?: string;
      location?: { address?: string };
    }>;

    // Map jobs to our interface
    const allJobs = jobs.map(job => ({
      id: job.id,
      name: job.name,
      number: job.number,
      address: job.location?.address,
      status: job.status,
    }));

    // Filter out unwanted jobs unless includeFiltered is true
    let mappedJobs = includeFiltered 
      ? allJobs 
      : allJobs.filter(job => !shouldExcludeJob(job));

    console.log(`[JobTread] Fetched ${allJobs.length} total jobs, ${mappedJobs.length} after filtering`);
    return mappedJobs;
  }

  async searchVendors(searchTerm?: string, limit = 20): Promise<JobTreadVendor[]> {
    const orgId = await this.getOrganizationId();
    if (!orgId) throw new Error("Organization ID not available");

    const whereClause: Record<string, unknown> = { and: [["type", "=", "vendor"]] };
    if (searchTerm) {
      (whereClause.and as unknown[]).push(["name", "~*", searchTerm]);
    }

    const response = await this.executeQuery({
      organization: {
        $: { id: orgId },
        id: {},
        accounts: {
          $: {
            size: limit,
            where: whereClause,
            sortBy: [{ field: "name" }],
          },
          nodes: {
            id: {},
            name: {},
            type: {},
          },
        },
      },
    });

    return ((response as any)?.organization?.accounts?.nodes || []) as JobTreadVendor[];
  }

  async findOrCreateVendor(vendorName: string): Promise<JobTreadVendor> {
    const existing = await this.searchVendors(vendorName, 1);
    if (existing.length > 0 && existing[0].name.toLowerCase() === vendorName.toLowerCase()) {
      return existing[0];
    }

    const orgId = await this.getOrganizationId();
    if (!orgId) throw new Error("Organization ID not available");

    const response = await this.executeQuery({
      createAccount: {
        $: {
          organizationId: orgId,
          name: vendorName,
          type: "vendor",
        },
        createdAccount: {
          id: {},
          name: {},
          type: {},
        },
      },
    });

    const created = (response as any)?.createAccount?.createdAccount;
    if (!created) throw new Error("Failed to create vendor");

    return created as JobTreadVendor;
  }

  async createVendorBill(invoice: ProcessedEmail, jobId?: string): Promise<{ success: boolean; billId?: string; billNumber?: string; error?: string }> {
    try {
      const orgId = await this.getOrganizationId();
      if (!orgId) throw new Error("Organization ID not available");

      const vendor = await this.findOrCreateVendor(invoice.vendorName || "Unknown Vendor");

      const lineItems = (invoice.lineItems as Array<{ description: string; amount: number | string; category?: string }>) || [];

      const costItems = lineItems.map((item) => ({
        name: item.description || "Line item",
        unitCost: typeof item.amount === "string" ? parseFloat(item.amount) || 0 : (item.amount || 0),
        quantity: 1,
      }));

      const documentInput: Record<string, unknown> = {
        organizationId: orgId,
        accountId: vendor.id,
        type: "vendorBill",
        name: `Bill - ${invoice.invoiceNumber || "No Number"}`,
        number: invoice.invoiceNumber || undefined,
        date: invoice.invoiceDate || new Date().toISOString().split("T")[0],
        dueDate: invoice.dueDate || undefined,
        status: "pending",
      };

      if (jobId) {
        documentInput.jobId = jobId;
      }

      const response = await this.executeQuery({
        createDocument: {
          $: documentInput,
          createdDocument: {
            id: {},
            name: {},
            number: {},
            type: {},
            status: {},
          },
        },
      });

      const createdDoc = (response as any)?.createDocument?.createdDocument;
      if (!createdDoc) throw new Error("Failed to create vendor bill document");

      for (const costItem of costItems) {
        await this.executeQuery({
          createCostItem: {
            $: {
              documentId: createdDoc.id,
              name: costItem.name,
              unitCost: costItem.unitCost,
              quantity: costItem.quantity,
            },
            createdCostItem: {
              id: {},
            },
          },
        });
      }

      return {
        success: true,
        billId: createdDoc.id,
        billNumber: createdDoc.number || createdDoc.name,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error creating vendor bill",
      };
    }
  }

  async getJob(jobId: string): Promise<JobTreadJob | null> {
    try {
      const response = await this.executeQuery({
        job: {
          $: { id: jobId },
          id: {},
          name: {},
          number: {},
        },
      });

      return (response as any)?.job as JobTreadJob || null;
    } catch {
      return null;
    }
  }

  async getRecentBills(limit = 10): Promise<JobTreadDocument[]> {
    const orgId = await this.getOrganizationId();
    if (!orgId) throw new Error("Organization ID not available");

    const response = await this.executeQuery({
      organization: {
        $: { id: orgId },
        id: {},
        documents: {
          $: {
            size: limit,
            where: { and: [["type", "=", "vendorBill"]] },
            sortBy: [{ field: "createdAt", order: "desc" }],
          },
          nodes: {
            id: {},
            name: {},
            number: {},
            type: {},
            status: {},
          },
        },
      },
    });

    return ((response as any)?.organization?.documents?.nodes || []) as JobTreadDocument[];
  }

  // Customer invoices - invoices sent to customers from JobTread
  async getCustomerInvoices(limit = 50): Promise<JobTreadCustomerInvoice[]> {
    const orgId = await this.getOrganizationId();
    if (!orgId) throw new Error("Organization ID not available");

    const response = await this.executeQuery({
      organization: {
        $: { id: orgId },
        id: {},
        documents: {
          $: {
            size: limit,
            where: { and: [["type", "=", "customerInvoice"]] },
            sortBy: [{ field: "createdAt", order: "desc" }],
          },
          nodes: {
            id: {},
            name: {},
            number: {},
            type: {},
            status: {},
            createdAt: {},
            job: {
              id: {},
              name: {},
              number: {},
            },
            account: {
              id: {},
              name: {},
            },
          },
        },
      },
    });

    const docs = (response as any)?.organization?.documents?.nodes || [];
    return docs.map((doc: any) => ({
      id: doc.id,
      name: doc.name,
      number: doc.number,
      type: doc.type,
      status: doc.status,
      date: doc.createdAt?.split('T')[0],
      jobId: doc.job?.id,
      jobName: doc.job?.name,
      jobNumber: doc.job?.number,
      customerId: doc.account?.id,
      customerName: doc.account?.name,
    }));
  }

  async getCustomerInvoiceById(invoiceId: string): Promise<JobTreadCustomerInvoice | null> {
    try {
      const response = await this.executeQuery({
        document: {
          $: { id: invoiceId },
          id: {},
          name: {},
          number: {},
          type: {},
          status: {},
          createdAt: {},
          job: {
            id: {},
            name: {},
            number: {},
          },
          account: {
            id: {},
            name: {},
          },
        },
      });

      const doc = (response as any)?.document;
      if (!doc) return null;

      return {
        id: doc.id,
        name: doc.name,
        number: doc.number,
        type: doc.type,
        status: doc.status,
        date: doc.createdAt?.split('T')[0],
        jobId: doc.job?.id,
        jobName: doc.job?.name,
        jobNumber: doc.job?.number,
        customerId: doc.account?.id,
        customerName: doc.account?.name,
      };
    } catch {
      return null;
    }
  }

  async getVendorBillPayments(billId: string): Promise<JobTreadPayment[]> {
    try {
      const response = await this.executeQuery({
        document: {
          $: { id: billId },
          id: {},
          transactions: {
            nodes: {
              id: {},
              amount: {},
              date: {},
              status: {},
              type: {},
            },
          },
        },
      });

      const transactions = (response as any)?.document?.transactions?.nodes || [];
      return transactions
        .filter((t: any) => t.type === "payment" || t.amount > 0)
        .map((t: any) => ({
          id: t.id,
          amount: t.amount || 0,
          date: t.date || "",
          status: t.status || "completed",
        }));
    } catch (error) {
      console.error("[JobTread] Error fetching vendor bill payments:", error);
      return [];
    }
  }

  async getPaidVendorBills(since?: Date): Promise<JobTreadPaidVendorBill[]> {
    const orgId = await this.getOrganizationId();
    if (!orgId) throw new Error("Organization ID not available");

    const whereConditions: unknown[] = [["type", "=", "vendorBill"]];
    
    if (since) {
      whereConditions.push(["createdAt", ">=", since.toISOString()]);
    }

    const response = await this.executeQuery({
      organization: {
        $: { id: orgId },
        id: {},
        documents: {
          $: {
            size: 100,
            where: {
              and: whereConditions,
            },
            sortBy: [{ field: "createdAt", order: "desc" }],
          },
          nodes: {
            id: {},
            name: {},
            number: {},
            type: {},
            status: {},
            account: {
              id: {},
              name: {},
            },
          },
        },
      },
    });

    const docs = (response as any)?.organization?.documents?.nodes || [];
    
    // Return all vendor bills (not just paid ones for classification purposes)
    return docs.map((doc: any) => {
      return {
        billId: doc.id,
        billNumber: doc.number || doc.name,
        vendorId: doc.account?.id,
        vendorName: doc.account?.name || "Unknown Vendor",
        total: 0, // Total not available in basic document query
        amountPaid: 0, // Payment amount not available without transactions
        paidDate: undefined, // Date not available in API
      };
    });
  }

  async recordVendorBillPayment(
    billId: string,
    amount: number,
    date: string
  ): Promise<{ success: boolean; paymentId?: string; error?: string }> {
    try {
      const response = await this.executeQuery({
        createTransaction: {
          $: {
            documentId: billId,
            amount: amount,
            date: date,
            type: "payment",
          },
          createdTransaction: {
            id: {},
            amount: {},
            date: {},
            status: {},
          },
        },
      });

      const created = (response as any)?.createTransaction?.createdTransaction;
      if (!created) {
        throw new Error("Failed to create payment transaction");
      }

      return {
        success: true,
        paymentId: created.id,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error recording payment",
      };
    }
  }

  async updateBillStatus(
    billId: string,
    status: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await this.executeQuery({
        updateDocument: {
          $: {
            id: billId,
            status: status,
          },
          updatedDocument: {
            id: {},
            status: {},
          },
        },
      });

      const updated = (response as any)?.updateDocument?.updatedDocument;
      if (!updated) {
        throw new Error("Failed to update document status");
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error updating bill status",
      };
    }
  }

  // Fetch all vendor bills for financial comparison
  async getAllVendorBills(limit = 500): Promise<JobTreadVendorBillFull[]> {
    const orgId = await this.getOrganizationId();
    if (!orgId) throw new Error("Organization ID not available");

    const response = await this.executeQuery({
      organization: {
        $: { id: orgId },
        id: {},
        documents: {
          $: {
            size: limit,
            where: { and: [["type", "=", "vendorBill"]] },
            sortBy: [{ field: "createdAt", order: "desc" }],
          },
          nodes: {
            id: {},
            name: {},
            number: {},
            type: {},
            status: {},
            createdAt: {},
            job: {
              id: {},
              name: {},
              number: {},
            },
            account: {
              id: {},
              name: {},
            },
          },
        },
      },
    });

    const docs = (response as any)?.organization?.documents?.nodes || [];

    return docs.map((doc: any) => ({
      id: doc.id,
      name: doc.name,
      number: doc.number,
      type: doc.type,
      status: doc.status,
      date: doc.createdAt?.split('T')[0],
      jobId: doc.job?.id,
      jobName: doc.job?.name,
      jobNumber: doc.job?.number,
      vendorId: doc.account?.id,
      vendorName: doc.account?.name,
    }));
  }

  // Fetch all customer invoices for financial comparison
  async getAllCustomerInvoices(limit = 500): Promise<JobTreadCustomerInvoice[]> {
    const orgId = await this.getOrganizationId();
    if (!orgId) throw new Error("Organization ID not available");

    const response = await this.executeQuery({
      organization: {
        $: { id: orgId },
        id: {},
        documents: {
          $: {
            size: limit,
            where: { and: [["type", "=", "customerInvoice"]] },
            sortBy: [{ field: "createdAt", order: "desc" }],
          },
          nodes: {
            id: {},
            name: {},
            number: {},
            type: {},
            status: {},
            createdAt: {},
            job: {
              id: {},
              name: {},
              number: {},
            },
            account: {
              id: {},
              name: {},
            },
          },
        },
      },
    });

    const docs = (response as any)?.organization?.documents?.nodes || [];

    return docs.map((doc: any) => ({
      id: doc.id,
      name: doc.name,
      number: doc.number,
      type: doc.type,
      status: doc.status,
      date: doc.createdAt?.split('T')[0],
      jobId: doc.job?.id,
      jobName: doc.job?.name,
      jobNumber: doc.job?.number,
      customerId: doc.account?.id,
      customerName: doc.account?.name,
    }));
  }

  // Fetch organization members from JobTread via memberships
  // IMPORTANT: This returns ALL organization members including customers, vendors, and employees
  // The JobTread API does not provide a way to distinguish member types in bulk queries
  async getEmployees(limit = 100): Promise<JobTreadEmployee[]> {
    const orgId = await this.getOrganizationId();
    if (!orgId) throw new Error("Organization ID not available");

    console.log(`[JobTread] Fetching organization members via memberships...`);

    const response = await this.executeQuery({
      organization: {
        $: { id: orgId },
        id: {},
        memberships: {
          $: {
            size: limit,
          },
          nodes: {
            id: {},
            role: {
              id: {},
              name: {},
            },
            user: {
              id: {},
              name: {},
            },
          },
        },
      },
    });

    const memberships = ((response as any)?.organization?.memberships?.nodes || []) as Array<{
      id: string;
      role?: { id: string; name: string } | null;
      user?: { id: string; name: string };
    }>;
    
    // Log sample with role names for debugging
    const samplesWithRoles = memberships.slice(0, 10).map(m => ({
      name: m.user?.name,
      role: m.role?.name || 'no role'
    }));
    console.log(`[JobTread] Sample membership roles:`, JSON.stringify(samplesWithRoles, null, 2));

    // Return all members with user data
    // Note: This includes customers, vendors, AND employees - JobTread API doesn't differentiate
    const members = memberships.filter(m => m.user);

    console.log(`[JobTread] Fetched ${members.length} organization members (includes customers, vendors, employees)`);

    return members.map(m => ({
      id: m.user!.id,
      name: m.user!.name,
      role: m.role?.name,
      isActive: true,
    }));
  }

  // Fetch time entries from JobTread (API max size is 100)
  async getTimeEntries(startDate?: Date, endDate?: Date, limit = 100): Promise<JobTreadTimeEntry[]> {
    const orgId = await this.getOrganizationId();
    if (!orgId) throw new Error("Organization ID not available");

    console.log(`[JobTread] Fetching time entries...`);

    const whereConditions: unknown[] = [];
    
    if (startDate) {
      whereConditions.push(["startedAt", ">=", startDate.toISOString()]);
    }
    if (endDate) {
      whereConditions.push(["startedAt", "<=", endDate.toISOString()]);
    }

    const queryParams: Record<string, unknown> = {
      size: limit,
      sortBy: [{ field: "startedAt", order: "desc" }],
    };
    
    if (whereConditions.length > 0) {
      queryParams.where = { and: whereConditions };
    }

    const response = await this.executeQuery({
      organization: {
        $: { id: orgId },
        id: {},
        timeEntries: {
          $: queryParams,
          nodes: {
            id: {},
            startedAt: {},
            endedAt: {},
            user: {
              id: {},
              name: {},
            },
            job: {
              id: {},
              name: {},
              number: {},
            },
          },
        },
      },
    });

    const entries = ((response as any)?.organization?.timeEntries?.nodes || []) as Array<{
      id: string;
      startedAt: string;
      endedAt?: string;
      user?: { id: string; name: string };
      job?: { id: string; name: string; number?: string };
    }>;

    console.log(`[JobTread] Fetched ${entries.length} time entries`);

    // Calculate hours from startedAt and endedAt
    return entries.map(entry => {
      let hours = 0;
      if (entry.startedAt && entry.endedAt) {
        const start = new Date(entry.startedAt);
        const end = new Date(entry.endedAt);
        hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
      }
      return {
        id: entry.id,
        userId: entry.user?.id || '',
        userName: entry.user?.name,
        jobId: entry.job?.id,
        jobName: entry.job?.name,
        jobNumber: entry.job?.number,
        date: entry.startedAt?.split('T')[0] || '',
        hours: Math.round(hours * 100) / 100,
      };
    });
  }

  // Fetch budgets for jobs - returns jobs with basic info 
  // JobTread budgets are tracked via cost items, not direct job fields
  async getJobBudgets(limit = 100): Promise<JobTreadBudget[]> {
    const orgId = await this.getOrganizationId();
    if (!orgId) throw new Error("Organization ID not available");

    console.log(`[JobTread] Fetching job budgets...`);

    // Fetch jobs with basic fields that exist in JobTread API
    const response = await this.executeQuery({
      organization: {
        $: { id: orgId },
        id: {},
        jobs: {
          $: {
            size: limit,
            sortBy: [{ field: "createdAt", order: "desc" }],
          },
          nodes: {
            id: {},
            name: {},
            number: {},
            status: {},
          },
        },
      },
    });

    const jobs = ((response as any)?.organization?.jobs?.nodes || []) as Array<{
      id: string;
      name: string;
      number?: string;
      status?: string;
    }>;

    console.log(`[JobTread] Fetched budgets for ${jobs.length} jobs`);

    return jobs.map(job => ({
      id: job.id,
      jobId: job.id,
      jobName: job.name,
      jobNumber: job.number,
      name: `${job.name} Budget`,
      status: job.status,
    }));
  }

  // Fetch quotes (customer orders / bid requests) from JobTread
  // Valid document types: bidRequest, customerInvoice, customerOrder, vendorBill, vendorOrder
  async getQuotes(limit = 100): Promise<JobTreadQuote[]> {
    const orgId = await this.getOrganizationId();
    if (!orgId) throw new Error("Organization ID not available");

    console.log(`[JobTread] Fetching quotes (customer orders)...`);

    const response = await this.executeQuery({
      organization: {
        $: { id: orgId },
        id: {},
        documents: {
          $: {
            size: limit,
            where: { 
              or: [
                ["type", "=", "customerOrder"],
                ["type", "=", "bidRequest"],
              ]
            },
            sortBy: [{ field: "createdAt", order: "desc" }],
          },
          nodes: {
            id: {},
            name: {},
            number: {},
            type: {},
            status: {},
            createdAt: {},
            job: {
              id: {},
              name: {},
              number: {},
            },
            account: {
              id: {},
              name: {},
            },
          },
        },
      },
    });

    const docs = (response as any)?.organization?.documents?.nodes || [];
    
    console.log(`[JobTread] Fetched ${docs.length} quotes/orders`);

    return docs.map((doc: any) => ({
      id: doc.id,
      name: doc.name,
      number: doc.number,
      type: doc.type,
      status: doc.status,
      date: doc.createdAt?.split('T')[0],
      jobId: doc.job?.id,
      jobName: doc.job?.name,
      jobNumber: doc.job?.number,
      customerId: doc.account?.id,
      customerName: doc.account?.name,
    }));
  }

  // Get comprehensive job details including cost items (budgets), documents, and time entries
  async getJobFullDetails(jobId: string): Promise<JobTreadFullDetails | null> {
    try {
      console.log(`[JobTread] Fetching full details for job ${jobId}...`);

      // Fetch job with cost items and documents in one query
      const response = await this.executeQuery({
        job: {
          $: { id: jobId },
          id: {},
          name: {},
          number: {},
          status: {},
          location: {
            address: {},
          },
          customer: {
            id: {},
            name: {},
          },
          costItems: {
            $: { size: 100 },
            nodes: {
              id: {},
              name: {},
              description: {},
              quantity: {},
              unitCost: {},
            },
          },
          documents: {
            $: { size: 100 },
            nodes: {
              id: {},
              name: {},
              number: {},
              type: {},
              status: {},
              createdAt: {},
              account: {
                id: {},
                name: {},
                type: {},
              },
            },
          },
        },
      });

      const job = (response as any)?.job;
      if (!job) {
        console.log(`[JobTread] Job ${jobId} not found`);
        return null;
      }

      // Fetch time entries for this job
      const orgId = await this.getOrganizationId();
      let timeEntries: JobTreadTimeEntry[] = [];
      
      if (orgId) {
        const timeResponse = await this.executeQuery({
          organization: {
            $: { id: orgId },
            id: {},
            timeEntries: {
              $: {
                size: 100,
                where: { and: [["job.id", "=", jobId]] },
                sortBy: [{ field: "startedAt", order: "desc" }],
              },
              nodes: {
                id: {},
                startedAt: {},
                endedAt: {},
                user: {
                  id: {},
                  name: {},
                },
              },
            },
          },
        });

        const entries = ((timeResponse as any)?.organization?.timeEntries?.nodes || []) as Array<{
          id: string;
          startedAt: string;
          endedAt?: string;
          user?: { id: string; name: string };
        }>;

        timeEntries = entries.map(entry => {
          let hours = 0;
          if (entry.startedAt && entry.endedAt) {
            const start = new Date(entry.startedAt);
            const end = new Date(entry.endedAt);
            hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
          }
          return {
            id: entry.id,
            userId: entry.user?.id || '',
            userName: entry.user?.name,
            jobId: jobId,
            date: entry.startedAt?.split('T')[0] || '',
            hours: Math.round(hours * 100) / 100,
          };
        });
      }

      // Map cost items
      const costItems = ((job.costItems?.nodes || []) as any[]).map((item: any) => ({
        id: item.id,
        name: item.name || 'Unnamed Item',
        description: item.description,
        quantity: item.quantity,
        unitCost: item.unitCost,
        total: (item.quantity || 1) * (item.unitCost || 0),
      }));

      // Map documents
      const documents = ((job.documents?.nodes || []) as any[]).map((doc: any) => ({
        id: doc.id,
        name: doc.name,
        number: doc.number,
        type: doc.type,
        status: doc.status,
        date: doc.createdAt?.split('T')[0],
        vendorName: doc.account?.type === 'vendor' ? doc.account.name : undefined,
        customerName: doc.account?.type === 'customer' ? doc.account.name : undefined,
      }));

      console.log(`[JobTread] Fetched job details: ${costItems.length} cost items, ${documents.length} documents, ${timeEntries.length} time entries`);

      return {
        job: {
          id: job.id,
          name: job.name,
          number: job.number,
          status: job.status,
          address: job.location?.address,
          customer: job.customer ? { id: job.customer.id, name: job.customer.name } : undefined,
        },
        costItems,
        documents,
        timeEntries,
      };
    } catch (error) {
      console.error(`[JobTread] Error fetching job details for ${jobId}:`, error);
      return null;
    }
  }
}

export async function getJobTreadService(grantKey: string, organizationId?: string): Promise<JobTreadService> {
  return new JobTreadService(grantKey, organizationId);
}
