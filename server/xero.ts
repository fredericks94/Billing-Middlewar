import { db } from "./db";
import { xeroTokens, type XeroToken, type InsertXeroToken } from "@shared/schema";
import { eq, desc } from "drizzle-orm";
import { randomBytes } from "crypto";

const XERO_CLIENT_ID = process.env.XERO_CLIENT_ID;
const XERO_CLIENT_SECRET = process.env.XERO_CLIENT_SECRET;

const oauthStateStore = new Map<string, { createdAt: number }>();

const STATE_EXPIRY_MS = 10 * 60 * 1000;

export function generateOAuthState(): string {
  const state = randomBytes(32).toString("hex");
  oauthStateStore.set(state, { createdAt: Date.now() });
  
  Array.from(oauthStateStore.entries()).forEach(([key, value]) => {
    if (Date.now() - value.createdAt > STATE_EXPIRY_MS) {
      oauthStateStore.delete(key);
    }
  });
  
  return state;
}

export function validateOAuthState(state: string): boolean {
  const stateData = oauthStateStore.get(state);
  if (!stateData) {
    return false;
  }
  
  if (Date.now() - stateData.createdAt > STATE_EXPIRY_MS) {
    oauthStateStore.delete(state);
    return false;
  }
  
  oauthStateStore.delete(state);
  return true;
}

const XERO_AUTH_URL = "https://login.xero.com/identity/connect/authorize";
const XERO_TOKEN_URL = "https://identity.xero.com/connect/token";
const XERO_API_URL = "https://api.xero.com/api.xro/2.0";
const XERO_CONNECTIONS_URL = "https://api.xero.com/connections";

// Helper function for hardened Xero response parsing with automatic token cleanup
async function parseXeroResponse(response: Response, operation: string): Promise<any> {
  const contentType = response.headers.get("content-type") || "";
  const responseText = await response.text();
  
  // Check for empty response
  if (!responseText || responseText.trim().length === 0) {
    console.error(`[Xero] Empty response for ${operation}. status=`, response.status, "content-type=", contentType);
    throw new Error(`Xero returned an empty response for ${operation}.`);
  }
  
  // Check for non-JSON response (HTML, gateway messages, etc.)
  if (!contentType.includes("application/json") || responseText.trim().startsWith("<")) {
    console.error(`[Xero] Non-JSON response for ${operation}. status=`, response.status, "content-type=", contentType);
    console.error(`[Xero] Response body (first 1000 chars):`, responseText.substring(0, 1000));
    
    // Extract useful info from HTML if present
    const titleMatch = responseText.match(/<title>([^<]+)<\/title>/i);
    const errorMatch = responseText.match(/error[:\s]+([^<\n]+)/i);
    const htmlInfo = titleMatch ? `Page: "${titleMatch[1]}"` : errorMatch ? `Error: "${errorMatch[1]}"` : "HTML page";
    console.error(`[Xero] HTML info extracted:`, htmlInfo);
    
    // Include status code and HTML info for debugging
    if (response.status === 400) {
      // Bad request - don't clear tokens, it's a data issue not auth issue
      // Try to extract validation error from XML response
      // Xero nests validation errors: <ValidationErrors><ValidationError><Message>actual error</Message>
      const allMessages: string[] = [];
      
      // Get all <Message> tags (there may be multiple)
      const messageMatches = responseText.matchAll(/<Message>([^<]+)<\/Message>/gi);
      for (const match of messageMatches) {
        if (match[1] && !allMessages.includes(match[1])) {
          allMessages.push(match[1]);
        }
      }
      
      // Also check for Description tags
      const descMatches = responseText.matchAll(/<Description>([^<]+)<\/Description>/gi);
      for (const match of descMatches) {
        if (match[1] && !allMessages.includes(match[1])) {
          allMessages.push(match[1]);
        }
      }
      
      let errorDetail = allMessages.length > 0 
        ? allMessages.join("; ") 
        : "Unknown validation error";
      
      console.error("[Xero] Full validation response:", responseText);
      console.error("[Xero] Extracted validation errors:", errorDetail);
      throw new Error(`Xero validation error: ${errorDetail}`);
    } else if (response.status === 401) {
      console.log("[Xero] Clearing invalid tokens due to 401");
      await db.delete(xeroTokens);
      throw new Error("Xero rejected the access token (401 Unauthorized). Please disconnect and reconnect to Xero.");
    } else if (response.status === 403) {
      console.log("[Xero] Clearing invalid tokens due to 403");
      await db.delete(xeroTokens);
      throw new Error("Xero denied access (403 Forbidden). Check that the Xero app has correct permissions.");
    } else if (response.status === 200) {
      // Status 200 but HTML - don't clear tokens, it's likely a temporary issue
      console.error("[Xero] Got HTML on 200 response - possible rate limit or redirect");
      throw new Error(`Xero returned HTML instead of JSON. ${htmlInfo}. Please try again in a moment.`);
    } else {
      console.log("[Xero] Clearing invalid tokens due to non-JSON response with status", response.status);
      await db.delete(xeroTokens);
      throw new Error(`Xero returned HTML instead of JSON (${response.status}). ${htmlInfo}. Please disconnect and reconnect to Xero.`);
    }
  }
  
  // Parse JSON - check for API errors in the response
  try {
    const json = JSON.parse(responseText);
    
    // Check for Xero API error responses
    if (json.ErrorNumber || json.Type === "ValidationException") {
      const errorMsg = json.Message || json.Elements?.[0]?.ValidationErrors?.[0]?.Message || "Validation error";
      console.error(`[Xero] API error for ${operation}:`, errorMsg);
      throw new Error(`Xero error: ${errorMsg}`);
    }
    
    return json;
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("Xero")) {
      throw err; // Re-throw Xero-specific errors
    }
    console.error(`[Xero] JSON parse error for ${operation}:`, err, "body=", responseText.substring(0, 500));
    await db.delete(xeroTokens);
    throw new Error("Xero returned invalid data. Please disconnect and reconnect to Xero.");
  }
}

const SCOPES = [
  "openid",
  "profile",
  "email",
  "accounting.transactions",
  "accounting.contacts",
  "accounting.settings.read",
  "accounting.reports.read",
  "offline_access",
].join(" ");

export function getRedirectUri(requestHost?: string): string {
  // Use the request host if provided, otherwise fall back to env vars
  const host = requestHost || process.env.REPLIT_DOMAINS?.split(",")[0] || process.env.REPLIT_DEV_DOMAIN || "localhost:5000";
  return `https://${host}/api/xero/callback`;
}

export function isConfigured(): boolean {
  return !!(XERO_CLIENT_ID && XERO_CLIENT_SECRET);
}

export function getAuthorizationUrl(state: string, requestHost?: string): string {
  if (!XERO_CLIENT_ID) {
    throw new Error("XERO_CLIENT_ID is not configured");
  }

  const params = new URLSearchParams({
    client_id: XERO_CLIENT_ID,
    redirect_uri: getRedirectUri(requestHost),
    response_type: "code",
    scope: SCOPES,
    state,
  });

  return `${XERO_AUTH_URL}?${params.toString()}`;
}

export async function exchangeCodeForTokens(code: string, requestHost?: string): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  scope: string;
}> {
  if (!XERO_CLIENT_ID || !XERO_CLIENT_SECRET) {
    throw new Error("Xero credentials not configured");
  }

  const credentials = Buffer.from(`${XERO_CLIENT_ID}:${XERO_CLIENT_SECRET}`).toString("base64");

  const response = await fetch(XERO_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${credentials}`,
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: getRedirectUri(requestHost),
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to exchange code: ${error}`);
  }

  const data = await response.json();

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresIn: data.expires_in,
    scope: data.scope,
  };
}

export async function refreshAccessToken(refreshToken: string): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}> {
  if (!XERO_CLIENT_ID || !XERO_CLIENT_SECRET) {
    throw new Error("Xero credentials not configured");
  }

  const credentials = Buffer.from(`${XERO_CLIENT_ID}:${XERO_CLIENT_SECRET}`).toString("base64");

  const response = await fetch(XERO_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${credentials}`,
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to refresh token: ${error}`);
  }

  const data = await response.json();

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresIn: data.expires_in,
  };
}

export async function getTenantConnections(accessToken: string): Promise<Array<{
  id: string;
  tenantId: string;
  tenantName: string;
  tenantType: string;
}>> {
  const response = await fetch(XERO_CONNECTIONS_URL, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to get connections: ${error}`);
  }

  return response.json();
}

export async function saveTokens(data: {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tenantId?: string;
  tenantName?: string;
  scope?: string;
}): Promise<XeroToken> {
  const expiresAt = new Date(Date.now() + data.expiresIn * 1000);

  const existing = await db.select().from(xeroTokens).limit(1);

  if (existing.length > 0) {
    const [updated] = await db
      .update(xeroTokens)
      .set({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresAt,
        tenantId: data.tenantId || existing[0].tenantId,
        tenantName: data.tenantName || existing[0].tenantName,
        scope: data.scope || existing[0].scope,
        updatedAt: new Date(),
      })
      .where(eq(xeroTokens.id, existing[0].id))
      .returning();
    return updated;
  }

  const [token] = await db
    .insert(xeroTokens)
    .values({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      expiresAt,
      tenantId: data.tenantId,
      tenantName: data.tenantName,
      scope: data.scope,
    })
    .returning();

  return token;
}

export async function getStoredToken(): Promise<XeroToken | null> {
  const [token] = await db.select().from(xeroTokens).orderBy(desc(xeroTokens.updatedAt)).limit(1);
  return token || null;
}

// Custom error class to provide specific failure reasons
export class XeroAuthError extends Error {
  constructor(public reason: 'no_token' | 'no_tenant' | 'refresh_failed', message: string) {
    super(message);
    this.name = 'XeroAuthError';
  }
}

export async function getValidAccessToken(): Promise<{ accessToken: string; tenantId: string }> {
  const token = await getStoredToken();
  if (!token) {
    console.log("[Xero] No stored token found");
    throw new XeroAuthError('no_token', "No Xero connection found. Please connect to Xero in Settings.");
  }
  
  // Validate that tenantId exists - required for API calls
  if (!token.tenantId) {
    console.log("[Xero] Token exists but tenantId is missing - connection incomplete");
    throw new XeroAuthError('no_tenant', "Xero connection is incomplete (no organization selected). Please disconnect and reconnect to Xero.");
  }

  // Refresh token if expired or expiring within 5 minutes
  const fiveMinutesFromNow = new Date(Date.now() + 5 * 60 * 1000);
  if (new Date() >= token.expiresAt || fiveMinutesFromNow >= token.expiresAt) {
    try {
      console.log("[Xero] Token expired or expiring soon, attempting refresh...");
      const refreshed = await refreshAccessToken(token.refreshToken);
      await saveTokens({
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken,
        expiresIn: refreshed.expiresIn,
      });
      console.log("[Xero] Token refreshed successfully");
      return {
        accessToken: refreshed.accessToken,
        tenantId: token.tenantId,
      };
    } catch (error: any) {
      console.error("[Xero] Failed to refresh token:", error?.message || error);
      // Clear the invalid token so user knows they need to reconnect
      await db.delete(xeroTokens);
      console.log("[Xero] Cleared invalid tokens - user needs to reconnect");
      throw new XeroAuthError('refresh_failed', "Xero session expired. Please disconnect and reconnect to Xero.");
    }
  }

  return {
    accessToken: token.accessToken,
    tenantId: token.tenantId,
  };
}

export async function disconnectXero(): Promise<void> {
  await db.delete(xeroTokens);
}

export interface XeroBillPayload {
  vendorName: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate?: string;
  total: number;
  lineItems: Array<{
    description: string;
    amount: number;
    accountCode?: string;
  }>;
  currency?: string;
}

export async function createBill(bill: XeroBillPayload): Promise<any> {
  console.log("[Xero] Creating bill for vendor:", bill.vendorName, "Invoice:", bill.invoiceNumber);
  
  const auth = await getValidAccessToken();
  
  // Debug logging - mask sensitive data
  const tokenPreview = auth.accessToken ? `${auth.accessToken.substring(0, 10)}...${auth.accessToken.slice(-5)}` : "MISSING";
  console.log("[Xero] Auth for createBill - tenantId:", auth.tenantId, "token:", tokenPreview, "tokenLength:", auth.accessToken?.length);

  // Validate line items
  if (!bill.lineItems || bill.lineItems.length === 0) {
    throw new Error("Cannot create bill with no line items");
  }

  // Fetch all contacts and find by name locally to avoid URL encoding issues
  console.log("[Xero] Looking up contact:", bill.vendorName);
  
  const contactResponse = await fetch(`${XERO_API_URL}/Contacts`, {
    headers: {
      Authorization: `Bearer ${auth.accessToken}`,
      "Xero-tenant-id": auth.tenantId,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
  });
  
  console.log("[Xero] Contact lookup response - status:", contactResponse.status);

  let contactId: string;
  const contactData = await parseXeroResponse(contactResponse, "lookup bill vendor contact");
  console.log("[Xero] Contact lookup result:", contactData.Contacts?.length || 0, "contacts found");

  // Find contact by exact name match (case-insensitive)
  const vendorNameLower = bill.vendorName.toLowerCase().trim();
  const matchingContact = (contactData.Contacts || []).find((c: any) => 
    c.Name && c.Name.toLowerCase().trim() === vendorNameLower
  );

  if (matchingContact) {
    contactId = matchingContact.ContactID;
    console.log("[Xero] Found existing contact:", contactId);
  } else {
    const newContactResponse = await fetch(`${XERO_API_URL}/Contacts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${auth.accessToken}`,
        "Xero-tenant-id": auth.tenantId,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({
        Contacts: [{ Name: bill.vendorName }],
      }),
    });

    if (!newContactResponse.ok) {
      const error = await newContactResponse.text();
      throw new Error(`Failed to create vendor contact: ${error}`);
    }

    const newContactData = await parseXeroResponse(newContactResponse, "create bill vendor contact");
    if (!newContactData.Contacts?.[0]?.ContactID) {
      throw new Error("Failed to create vendor contact in Xero");
    }
    contactId = newContactData.Contacts[0].ContactID;
  }

  const invoicePayload = {
    Invoices: [
      {
        Type: "ACCPAY",
        Contact: { ContactID: contactId },
        InvoiceNumber: bill.invoiceNumber,
        Date: bill.invoiceDate,
        DueDate: bill.dueDate || bill.invoiceDate,
        Status: "DRAFT",
        CurrencyCode: bill.currency || "AUD",
        LineItems: bill.lineItems.map((item) => ({
          Description: item.description,
          Quantity: 1,
          UnitAmount: item.amount,
          AccountCode: item.accountCode,
          TaxType: "INPUT",
        })),
      },
    ],
  };

  console.log("[Xero] Creating bill with payload:", JSON.stringify(invoicePayload, null, 2));

  const response = await fetch(`${XERO_API_URL}/Invoices`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${auth.accessToken}`,
      "Xero-tenant-id": auth.tenantId,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
    body: JSON.stringify(invoicePayload),
  });

  const result = await parseXeroResponse(response, "create bill");
  
  if (!response.ok) {
    // Extract Xero validation errors if present
    const validationErrors = result.Elements?.[0]?.ValidationErrors?.map((e: any) => e.Message).join("; ");
    if (validationErrors) {
      throw new Error(`Xero validation error: ${validationErrors}`);
    }
    throw new Error(`Failed to create Xero bill: ${JSON.stringify(result)}`);
  }

  console.log("[Xero] Bill created successfully:", result.Invoices?.[0]?.InvoiceID);
  return result;
}

// Fetch Chart of Accounts (cost codes) from Xero
export interface XeroAccount {
  accountId: string;
  code: string;
  name: string;
  type: string;
  taxType?: string;
  description?: string;
}

export async function getChartOfAccounts(): Promise<XeroAccount[]> {
  const auth = await getValidAccessToken();

  // Fetch all accounts, then filter locally for expense types
  const response = await fetch(
    `${XERO_API_URL}/Accounts`,
    {
      headers: {
        Authorization: `Bearer ${auth.accessToken}`,
        "Xero-tenant-id": auth.tenantId,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
    }
  );

  const data = await parseXeroResponse(response, "fetch accounts");
  
  // Filter for expense-type accounts locally
  const expenseTypes = ["EXPENSE", "DIRECTCOSTS", "OVERHEADS"];
  return (data.Accounts || [])
    .filter((acc: any) => expenseTypes.includes(acc.Type))
    .map((acc: any) => ({
    accountId: acc.AccountID,
    code: acc.Code,
    name: acc.Name,
    type: acc.Type,
    taxType: acc.TaxType,
    description: acc.Description,
  }));
}

// Payment detail interface for invoice payments
export interface XeroPaymentDetail {
  paymentId: string;
  amount: number;
  date: string;
  reference?: string;
}

// Fetch existing bills (ACCPAY invoices) from Xero
export interface XeroBillSummary {
  invoiceId: string;
  invoiceNumber: string;
  vendorName: string;
  date: string;
  dueDate: string;
  total: number;
  status: string;
  currencyCode: string;
  amountPaid: number;
  amountDue: number;
  payments: XeroPaymentDetail[];
}

export async function getBills(modifiedSince?: Date): Promise<XeroBillSummary[]> {
  const auth = await getValidAccessToken();

  const headers: Record<string, string> = {
    Authorization: `Bearer ${auth.accessToken}`,
    "Xero-tenant-id": auth.tenantId,
    "Content-Type": "application/json",
  };

  // Add If-Modified-Since header for incremental sync
  if (modifiedSince) {
    headers["If-Modified-Since"] = modifiedSince.toISOString();
  }

  const response = await fetch(
    `${XERO_API_URL}/Invoices?where=Type=="ACCPAY"&order=UpdatedDateUTC DESC`,
    { headers }
  );

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to fetch bills: ${error}`);
  }

  const data = await response.json();
  return (data.Invoices || []).map((inv: any) => ({
    invoiceId: inv.InvoiceID,
    invoiceNumber: inv.InvoiceNumber || "",
    vendorName: inv.Contact?.Name || "",
    date: inv.Date,
    dueDate: inv.DueDate,
    total: inv.Total,
    status: inv.Status,
    currencyCode: inv.CurrencyCode,
    amountPaid: inv.AmountPaid || 0,
    amountDue: inv.AmountDue || 0,
    payments: (inv.Payments || []).map((p: any) => ({
      paymentId: p.PaymentID,
      amount: p.Amount,
      date: p.Date,
      reference: p.Reference,
    })),
  }));
}

// Check if a bill already exists in Xero by invoice number
export async function checkBillExists(invoiceNumber: string): Promise<boolean> {
  try {
    const auth = await getValidAccessToken();
    const response = await fetch(
      `${XERO_API_URL}/Invoices?where=Type=="ACCPAY"&&InvoiceNumber=="${encodeURIComponent(invoiceNumber)}"`,
      {
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
          "Xero-tenant-id": auth.tenantId,
          "Content-Type": "application/json",
        },
      }
    );

    if (!response.ok) {
      return false;
    }

    const data = await response.json();
    return data.Invoices && data.Invoices.length > 0;
  } catch {
    return false;
  }
}

export async function getConnectionStatus(): Promise<{
  connected: boolean;
  configured: boolean;
  tenantName?: string;
  tenantId?: string;
  expiresAt?: Date;
  error?: string;
}> {
  const configured = isConfigured();
  
  if (!configured) {
    return { connected: false, configured: false, error: "Xero Client ID and Secret not configured" };
  }

  const token = await getStoredToken();
  
  if (!token) {
    return { connected: false, configured: true, error: "No Xero connection. Please authorize Xero." };
  }
  
  // Check if tenantId exists - required for API calls
  if (!token.tenantId) {
    return { connected: false, configured: true, error: "Connection incomplete - please reconnect to Xero" };
  }

  const isExpired = new Date() >= token.expiresAt;
  
  if (isExpired) {
    try {
      const refreshed = await refreshAccessToken(token.refreshToken);
      await saveTokens({
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken,
        expiresIn: refreshed.expiresIn,
      });
      return {
        connected: true,
        configured: true,
        tenantName: token.tenantName || undefined,
        tenantId: token.tenantId,
        expiresAt: new Date(Date.now() + refreshed.expiresIn * 1000),
      };
    } catch (err) {
      console.error("[Xero] Failed to refresh expired token:", err);
      return { connected: false, configured: true, error: "Token expired. Please reconnect to Xero." };
    }
  }

  return {
    connected: true,
    configured: true,
    tenantName: token.tenantName || undefined,
    tenantId: token.tenantId,
    expiresAt: token.expiresAt,
  };
}

// Create sales invoice (ACCREC) in Xero for customer invoices
export interface XeroSalesInvoicePayload {
  customerName: string;
  invoiceNumber?: string;
  invoiceDate: string;
  dueDate?: string;
  currency?: string;
  reference?: string;
  lineItems: Array<{
    description: string;
    quantity: number;
    unitAmount: number;
    accountCode?: string;
  }>;
}

export async function createSalesInvoice(invoice: XeroSalesInvoicePayload): Promise<any> {
  const auth = await getValidAccessToken();

  // Validate line items
  if (!invoice.lineItems || invoice.lineItems.length === 0) {
    throw new Error("Cannot create invoice with no line items");
  }

  // Find or create the customer contact
  // Escape double quotes in name for OData filter (OData uses "" to escape quotes)
  const escapedName = invoice.customerName.replace(/"/g, '""');
  const whereClause = encodeURIComponent(`Name=="${escapedName}"`);
  const contactResponse = await fetch(`${XERO_API_URL}/Contacts?where=${whereClause}`, {
    headers: {
      Authorization: `Bearer ${auth.accessToken}`,
      "Xero-tenant-id": auth.tenantId,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
  });

  let contactId: string;
  const contactData = await parseXeroResponse(contactResponse, "lookup customer contact");

  if (contactData.Contacts && contactData.Contacts.length > 0) {
    contactId = contactData.Contacts[0].ContactID;
  } else {
    // Create new customer contact
    const newContactResponse = await fetch(`${XERO_API_URL}/Contacts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${auth.accessToken}`,
        "Xero-tenant-id": auth.tenantId,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({
        Contacts: [{ Name: invoice.customerName }],
      }),
    });

    if (!newContactResponse.ok) {
      const error = await newContactResponse.text();
      throw new Error(`Failed to create contact: ${error}`);
    }

    const newContactData = await parseXeroResponse(newContactResponse, "create customer contact");
    if (!newContactData.Contacts?.[0]?.ContactID) {
      throw new Error("Failed to create contact in Xero");
    }
    contactId = newContactData.Contacts[0].ContactID;
  }

  // Create the sales invoice (ACCREC = Accounts Receivable)
  const invoicePayload = {
    Invoices: [
      {
        Type: "ACCREC",
        Contact: { ContactID: contactId },
        InvoiceNumber: invoice.invoiceNumber,
        Reference: invoice.reference,
        Date: invoice.invoiceDate,
        DueDate: invoice.dueDate || invoice.invoiceDate,
        Status: "DRAFT",
        CurrencyCode: invoice.currency || "AUD",
        LineItems: invoice.lineItems.map((item) => ({
          Description: item.description,
          Quantity: item.quantity,
          UnitAmount: item.unitAmount,
          AccountCode: item.accountCode || "200", // Default sales account
          TaxType: "OUTPUT2", // GST on Sales
        })),
      },
    ],
  };

  const response = await fetch(`${XERO_API_URL}/Invoices`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${auth.accessToken}`,
      "Xero-tenant-id": auth.tenantId,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
    body: JSON.stringify(invoicePayload),
  });

  const result = await parseXeroResponse(response, "create sales invoice");
  
  if (!response.ok) {
    throw new Error(`Failed to create Xero sales invoice: ${JSON.stringify(result)}`);
  }

  return result;
}

// Create a quote in Xero
export interface XeroQuotePayload {
  customerName: string;
  quoteNumber?: string;
  quoteDate: string;
  expiryDate?: string;
  currency?: string;
  reference?: string;
  title?: string;
  summary?: string;
  lineItems: Array<{
    description: string;
    quantity: number;
    unitAmount: number;
    accountCode?: string;
  }>;
}

export async function createQuote(quote: XeroQuotePayload): Promise<any> {
  const auth = await getValidAccessToken();

  if (!quote.lineItems || quote.lineItems.length === 0) {
    throw new Error("Cannot create quote with no line items");
  }

  // Find or create the customer contact
  const escapedName = quote.customerName.replace(/"/g, '""');
  const whereClause = encodeURIComponent(`Name=="${escapedName}"`);
  const contactResponse = await fetch(`${XERO_API_URL}/Contacts?where=${whereClause}`, {
    headers: {
      Authorization: `Bearer ${auth.accessToken}`,
      "Xero-tenant-id": auth.tenantId,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
  });

  let contactId: string;
  const contactData = await parseXeroResponse(contactResponse, "lookup quote contact");

  if (contactData.Contacts && contactData.Contacts.length > 0) {
    contactId = contactData.Contacts[0].ContactID;
  } else {
    const newContactResponse = await fetch(`${XERO_API_URL}/Contacts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${auth.accessToken}`,
        "Xero-tenant-id": auth.tenantId,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({
        Contacts: [{ Name: quote.customerName }],
      }),
    });

    if (!newContactResponse.ok) {
      const error = await newContactResponse.text();
      throw new Error(`Failed to create contact: ${error}`);
    }

    const newContactData = await parseXeroResponse(newContactResponse, "create quote contact");
    if (!newContactData.Contacts?.[0]?.ContactID) {
      throw new Error("Failed to create contact in Xero");
    }
    contactId = newContactData.Contacts[0].ContactID;
  }

  // Create the quote
  const quotePayload = {
    Quotes: [
      {
        Contact: { ContactID: contactId },
        QuoteNumber: quote.quoteNumber,
        Reference: quote.reference,
        Date: quote.quoteDate,
        ExpiryDate: quote.expiryDate,
        Status: "DRAFT",
        CurrencyCode: quote.currency || "AUD",
        Title: quote.title,
        Summary: quote.summary,
        LineItems: quote.lineItems.map((item) => ({
          Description: item.description,
          Quantity: item.quantity,
          UnitAmount: item.unitAmount,
          AccountCode: item.accountCode || "200",
          TaxType: "OUTPUT2",
        })),
      },
    ],
  };

  const response = await fetch(`${XERO_API_URL}/Quotes`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${auth.accessToken}`,
      "Xero-tenant-id": auth.tenantId,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
    body: JSON.stringify(quotePayload),
  });

  const result = await parseXeroResponse(response, "create quote");
  
  if (!response.ok) {
    throw new Error(`Failed to create Xero quote: ${JSON.stringify(result)}`);
  }

  return result;
}

// Create a purchase order in Xero
export interface XeroPurchaseOrderPayload {
  vendorName: string;
  purchaseOrderNumber?: string;
  orderDate: string;
  deliveryDate?: string;
  currency?: string;
  reference?: string;
  deliveryAddress?: string;
  lineItems: Array<{
    description: string;
    quantity: number;
    unitAmount: number;
    accountCode?: string;
  }>;
}

export async function createPurchaseOrder(po: XeroPurchaseOrderPayload): Promise<any> {
  const auth = await getValidAccessToken();

  if (!po.lineItems || po.lineItems.length === 0) {
    throw new Error("Cannot create purchase order with no line items");
  }

  // Find or create the vendor contact
  const escapedName = po.vendorName.replace(/"/g, '""');
  const whereClause = encodeURIComponent(`Name=="${escapedName}"`);
  const contactResponse = await fetch(`${XERO_API_URL}/Contacts?where=${whereClause}`, {
    headers: {
      Authorization: `Bearer ${auth.accessToken}`,
      "Xero-tenant-id": auth.tenantId,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
  });

  let contactId: string;
  const contactData = await parseXeroResponse(contactResponse, "lookup PO vendor contact");

  if (contactData.Contacts && contactData.Contacts.length > 0) {
    contactId = contactData.Contacts[0].ContactID;
  } else {
    const newContactResponse = await fetch(`${XERO_API_URL}/Contacts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${auth.accessToken}`,
        "Xero-tenant-id": auth.tenantId,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({
        Contacts: [{ Name: po.vendorName }],
      }),
    });

    if (!newContactResponse.ok) {
      const error = await newContactResponse.text();
      throw new Error(`Failed to create contact: ${error}`);
    }

    const newContactData = await parseXeroResponse(newContactResponse, "create PO vendor contact");
    if (!newContactData.Contacts?.[0]?.ContactID) {
      throw new Error("Failed to create contact in Xero");
    }
    contactId = newContactData.Contacts[0].ContactID;
  }

  // Create the purchase order
  const poPayload = {
    PurchaseOrders: [
      {
        Contact: { ContactID: contactId },
        PurchaseOrderNumber: po.purchaseOrderNumber,
        Reference: po.reference,
        Date: po.orderDate,
        DeliveryDate: po.deliveryDate,
        Status: "DRAFT",
        CurrencyCode: po.currency || "AUD",
        DeliveryAddress: po.deliveryAddress,
        LineItems: po.lineItems.map((item) => ({
          Description: item.description,
          Quantity: item.quantity,
          UnitAmount: item.unitAmount,
          AccountCode: item.accountCode || "300", // Default cost of goods sold
          TaxType: "INPUT2", // GST on Purchases
        })),
      },
    ],
  };

  const response = await fetch(`${XERO_API_URL}/PurchaseOrders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${auth.accessToken}`,
      "Xero-tenant-id": auth.tenantId,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
    body: JSON.stringify(poPayload),
  });

  const result = await parseXeroResponse(response, "create purchase order");
  
  if (!response.ok) {
    throw new Error(`Failed to create Xero purchase order: ${JSON.stringify(result)}`);
  }

  return result;
}

// Check if a sales invoice already exists in Xero
export async function checkSalesInvoiceExists(invoiceNumber: string): Promise<boolean> {
  try {
    const auth = await getValidAccessToken();
    const response = await fetch(
      `${XERO_API_URL}/Invoices?where=Type=="ACCREC"&&InvoiceNumber=="${encodeURIComponent(invoiceNumber)}"`,
      {
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
          "Xero-tenant-id": auth.tenantId,
          "Content-Type": "application/json",
        },
      }
    );

    if (!response.ok) {
      return false;
    }

    const data = await response.json();
    return data.Invoices && data.Invoices.length > 0;
  } catch {
    return false;
  }
}

// Interface for paid bill with payment date
export interface XeroPaidBill {
  invoiceId: string;
  invoiceNumber: string;
  vendorName: string;
  total: number;
  amountPaid: number;
  paidDate: string;
  payments: XeroPaymentDetail[];
}

// Get bills that have been paid in Xero
export async function getPaidBills(since?: Date): Promise<XeroPaidBill[]> {
  const auth = await getValidAccessToken();

  const headers: Record<string, string> = {
    Authorization: `Bearer ${auth.accessToken}`,
    "Xero-tenant-id": auth.tenantId,
    "Content-Type": "application/json",
  };

  // Add If-Modified-Since header for incremental sync
  if (since) {
    headers["If-Modified-Since"] = since.toISOString();
  }

  const response = await fetch(
    `${XERO_API_URL}/Invoices?where=Type=="ACCPAY"&&Status=="PAID"&order=UpdatedDateUTC DESC`,
    { headers }
  );

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to fetch paid bills: ${error}`);
  }

  const data = await response.json();
  return (data.Invoices || []).map((inv: any) => ({
    invoiceId: inv.InvoiceID,
    invoiceNumber: inv.InvoiceNumber || "",
    vendorName: inv.Contact?.Name || "",
    total: inv.Total,
    amountPaid: inv.AmountPaid || 0,
    paidDate: inv.FullyPaidOnDate || inv.Date,
    payments: (inv.Payments || []).map((p: any) => ({
      paymentId: p.PaymentID,
      amount: p.Amount,
      date: p.Date,
      reference: p.Reference,
    })),
  }));
}

// Get payment details for a specific invoice
export async function getInvoicePayments(invoiceId: string): Promise<XeroPaymentDetail[]> {
  const auth = await getValidAccessToken();

  const response = await fetch(
    `${XERO_API_URL}/Invoices/${invoiceId}`,
    {
      headers: {
        Authorization: `Bearer ${auth.accessToken}`,
        "Xero-tenant-id": auth.tenantId,
        "Content-Type": "application/json",
      },
    }
  );

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to fetch invoice payments: ${error}`);
  }

  const data = await response.json();
  const invoice = data.Invoices?.[0];
  
  if (!invoice) {
    throw new Error(`Invoice ${invoiceId} not found`);
  }

  return (invoice.Payments || []).map((p: any) => ({
    paymentId: p.PaymentID,
    amount: p.Amount,
    date: p.Date,
    reference: p.Reference,
  }));
}

// Record a payment on an invoice
export async function recordPayment(
  invoiceId: string,
  amount: number,
  date: string,
  reference?: string
): Promise<string> {
  const auth = await getValidAccessToken();

  const paymentPayload: any = {
    Invoice: { InvoiceID: invoiceId },
    Account: { Code: "090" }, // Default bank account code - may need configuration
    Amount: amount,
    Date: date,
  };

  if (reference) {
    paymentPayload.Reference = reference;
  }

  const response = await fetch(`${XERO_API_URL}/Payments`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${auth.accessToken}`,
      "Xero-tenant-id": auth.tenantId,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ Payments: [paymentPayload] }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to record payment: ${error}`);
  }

  const data = await response.json();
  const payment = data.Payments?.[0];
  
  if (!payment?.PaymentID) {
    throw new Error("Failed to create payment in Xero");
  }

  return payment.PaymentID;
}

// Interface for invoice payment status
export interface InvoicePaymentStatus {
  invoiceId: string;
  invoiceNumber: string;
  status: string;
  total: number;
  amountPaid: number;
  amountDue: number;
  fullyPaidOnDate: string | null;
  payments: XeroPaymentDetail[];
  paymentStatus: 'unpaid' | 'paid' | 'partial';
}

// Fetch payment status for a specific invoice by ID
export async function getInvoicePaymentStatus(invoiceId: string): Promise<InvoicePaymentStatus | null> {
  const auth = await getValidAccessToken();

  const response = await fetch(
    `${XERO_API_URL}/Invoices/${invoiceId}`,
    {
      headers: {
        Authorization: `Bearer ${auth.accessToken}`,
        "Xero-tenant-id": auth.tenantId,
        "Content-Type": "application/json",
      },
    }
  );

  if (!response.ok) {
    if (response.status === 404) {
      return null;
    }
    const error = await response.text();
    throw new Error(`Failed to fetch invoice: ${error}`);
  }

  const data = await response.json();
  const invoice = data.Invoices?.[0];
  
  if (!invoice) {
    return null;
  }

  const amountPaid = invoice.AmountPaid || 0;
  const total = invoice.Total || 0;
  const amountDue = invoice.AmountDue || 0;
  
  let paymentStatus: 'unpaid' | 'paid' | 'partial' = 'unpaid';
  if (invoice.Status === 'PAID' || (amountPaid >= total && total > 0)) {
    paymentStatus = 'paid';
  } else if (amountPaid > 0) {
    paymentStatus = 'partial';
  }

  return {
    invoiceId: invoice.InvoiceID,
    invoiceNumber: invoice.InvoiceNumber || "",
    status: invoice.Status,
    total,
    amountPaid,
    amountDue,
    fullyPaidOnDate: invoice.FullyPaidOnDate || null,
    payments: (invoice.Payments || []).map((p: any) => ({
      paymentId: p.PaymentID,
      amount: p.Amount,
      date: p.Date,
      reference: p.Reference,
    })),
    paymentStatus,
  };
}

// Fetch payment status for multiple invoices by their IDs
export async function getMultipleInvoicesPaymentStatus(invoiceIds: string[]): Promise<InvoicePaymentStatus[]> {
  if (invoiceIds.length === 0) {
    return [];
  }

  const auth = await getValidAccessToken();

  // Xero API allows filtering by IDs (up to 100 at a time)
  const results: InvoicePaymentStatus[] = [];
  
  // Process in batches of 100
  for (let i = 0; i < invoiceIds.length; i += 100) {
    const batch = invoiceIds.slice(i, i + 100);
    const idsFilter = batch.map(id => `InvoiceID=Guid("${id}")`).join(' OR ');
    
    const response = await fetch(
      `${XERO_API_URL}/Invoices?where=${encodeURIComponent(idsFilter)}`,
      {
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
          "Xero-tenant-id": auth.tenantId,
          "Content-Type": "application/json",
        },
      }
    );

    if (!response.ok) {
      const error = await response.text();
      console.error(`Failed to fetch invoices batch: ${error}`);
      continue;
    }

    const data = await response.json();
    
    for (const invoice of data.Invoices || []) {
      const amountPaid = invoice.AmountPaid || 0;
      const total = invoice.Total || 0;
      
      let paymentStatus: 'unpaid' | 'paid' | 'partial' = 'unpaid';
      if (invoice.Status === 'PAID' || (amountPaid >= total && total > 0)) {
        paymentStatus = 'paid';
      } else if (amountPaid > 0) {
        paymentStatus = 'partial';
      }

      results.push({
        invoiceId: invoice.InvoiceID,
        invoiceNumber: invoice.InvoiceNumber || "",
        status: invoice.Status,
        total,
        amountPaid,
        amountDue: invoice.AmountDue || 0,
        fullyPaidOnDate: invoice.FullyPaidOnDate || null,
        payments: (invoice.Payments || []).map((p: any) => ({
          paymentId: p.PaymentID,
          amount: p.Amount,
          date: p.Date,
          reference: p.Reference,
        })),
        paymentStatus,
      });
    }
  }

  return results;
}

// Full bill details for financial comparison
export interface XeroBillFull {
  invoiceId: string;
  invoiceNumber: string;
  vendorName: string;
  vendorId?: string;
  invoiceDate?: string;
  dueDate?: string;
  total: number;
  subtotal: number;
  taxAmount: number;
  currencyCode: string;
  status: string;
  amountPaid: number;
  amountDue: number;
  fullyPaidOnDate?: string;
  lineItems: unknown[];
  reference?: string;
}

// Fetch all bills (ACCPAY) for a specific year with pagination
export async function getAllBillsByYear(year: number): Promise<XeroBillFull[]> {
  const auth = await getValidAccessToken();

  const results: XeroBillFull[] = [];
  let page = 1;
  const pageSize = 100;
  let hasMore = true;

  while (hasMore) {
    const whereClause = encodeURIComponent(`Type=="ACCPAY" AND Date>=DateTime(${year},1,1) AND Date<=DateTime(${year},12,31)`);
    const url = `${XERO_API_URL}/Invoices?where=${whereClause}&page=${page}&order=Date DESC`;
    
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${auth.accessToken}`,
        "Xero-tenant-id": auth.tenantId,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const responseText = await response.text();
      // Check if response is HTML (error page) instead of JSON
      if (responseText.startsWith('<') || responseText.includes('<!DOCTYPE')) {
        console.error("[Xero] Received HTML error page instead of JSON");
        throw new Error("Xero authentication error. Please reconnect to Xero in Settings > Integrations.");
      }
      throw new Error(`Failed to fetch bills: ${responseText}`);
    }

    const responseText = await response.text();
    // Verify we got JSON and not HTML
    if (responseText.startsWith('<') || responseText.includes('<!DOCTYPE')) {
      console.error("[Xero] Received HTML instead of JSON in successful response");
      throw new Error("Xero authentication error. Please reconnect to Xero in Settings > Integrations.");
    }
    
    const data = JSON.parse(responseText);
    const invoices = data.Invoices || [];

    for (const inv of invoices) {
      results.push({
        invoiceId: inv.InvoiceID,
        invoiceNumber: inv.InvoiceNumber || "",
        vendorName: inv.Contact?.Name || "",
        vendorId: inv.Contact?.ContactID,
        invoiceDate: inv.Date?.split("T")[0],
        dueDate: inv.DueDate?.split("T")[0],
        total: inv.Total || 0,
        subtotal: inv.SubTotal || 0,
        taxAmount: inv.TotalTax || 0,
        currencyCode: inv.CurrencyCode || "AUD",
        status: inv.Status,
        amountPaid: inv.AmountPaid || 0,
        amountDue: inv.AmountDue || 0,
        fullyPaidOnDate: inv.FullyPaidOnDate?.split("T")[0],
        lineItems: inv.LineItems || [],
        reference: inv.Reference,
      });
    }

    hasMore = invoices.length === pageSize;
    page++;
    
    if (page > 50) {
      console.warn("Reached max pagination limit for Xero bills");
      break;
    }
  }

  return results;
}

// Full sales invoice details for financial comparison
export interface XeroSalesInvoiceFull {
  invoiceId: string;
  invoiceNumber: string;
  customerName: string;
  customerId?: string;
  invoiceDate?: string;
  dueDate?: string;
  total: number;
  subtotal: number;
  taxAmount: number;
  currencyCode: string;
  status: string;
  amountPaid: number;
  amountDue: number;
  fullyPaidOnDate?: string;
  lineItems: unknown[];
  reference?: string;
}

// Fetch all sales invoices (ACCREC) for a specific year with pagination
export async function getAllSalesInvoicesByYear(year: number): Promise<XeroSalesInvoiceFull[]> {
  const auth = await getValidAccessToken();

  const results: XeroSalesInvoiceFull[] = [];
  let page = 1;
  const pageSize = 100;
  let hasMore = true;

  while (hasMore) {
    const whereClause = encodeURIComponent(`Type=="ACCREC" AND Date>=DateTime(${year},1,1) AND Date<=DateTime(${year},12,31)`);
    const url = `${XERO_API_URL}/Invoices?where=${whereClause}&page=${page}&order=Date DESC`;
    
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${auth.accessToken}`,
        "Xero-tenant-id": auth.tenantId,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const responseText = await response.text();
      // Check if response is HTML (error page) instead of JSON
      if (responseText.startsWith('<') || responseText.includes('<!DOCTYPE')) {
        console.error("[Xero] Received HTML error page instead of JSON");
        throw new Error("Xero authentication error. Please reconnect to Xero in Settings > Integrations.");
      }
      throw new Error(`Failed to fetch sales invoices: ${responseText}`);
    }

    const responseText = await response.text();
    // Verify we got JSON and not HTML
    if (responseText.startsWith('<') || responseText.includes('<!DOCTYPE')) {
      console.error("[Xero] Received HTML instead of JSON in successful response");
      throw new Error("Xero authentication error. Please reconnect to Xero in Settings > Integrations.");
    }
    
    const data = JSON.parse(responseText);
    const invoices = data.Invoices || [];

    for (const inv of invoices) {
      results.push({
        invoiceId: inv.InvoiceID,
        invoiceNumber: inv.InvoiceNumber || "",
        customerName: inv.Contact?.Name || "",
        customerId: inv.Contact?.ContactID,
        invoiceDate: inv.Date?.split("T")[0],
        dueDate: inv.DueDate?.split("T")[0],
        total: inv.Total || 0,
        subtotal: inv.SubTotal || 0,
        taxAmount: inv.TotalTax || 0,
        currencyCode: inv.CurrencyCode || "AUD",
        status: inv.Status,
        amountPaid: inv.AmountPaid || 0,
        amountDue: inv.AmountDue || 0,
        fullyPaidOnDate: inv.FullyPaidOnDate?.split("T")[0],
        lineItems: inv.LineItems || [],
        reference: inv.Reference,
      });
    }

    hasMore = invoices.length === pageSize;
    page++;
    
    if (page > 50) {
      console.warn("Reached max pagination limit for Xero sales invoices");
      break;
    }
  }

  return results;
}

// Profit & Loss Report Types
export interface XeroProfitAndLossReport {
  reportName: string;
  reportDate: string;
  fromDate: string;
  toDate: string;
  rows: XeroProfitAndLossRow[];
  totalRevenue: number;
  totalExpenses: number;
  grossProfit: number;
  netProfit: number;
  operatingExpenses: number;
}

export interface XeroProfitAndLossRow {
  rowType: string;
  title?: string;
  cells?: Array<{ value: string }>;
  rows?: XeroProfitAndLossRow[];
}

// Fetch Profit & Loss Report from Xero
export async function getProfitAndLossReport(options?: {
  fromDate?: string; // YYYY-MM-DD
  toDate?: string;   // YYYY-MM-DD
  periods?: number;
  timeframe?: 'MONTH' | 'QUARTER' | 'YEAR';
}): Promise<XeroProfitAndLossReport> {
  const auth = await getValidAccessToken();

  const params = new URLSearchParams();
  if (options?.fromDate) params.set('fromDate', options.fromDate);
  if (options?.toDate) params.set('toDate', options.toDate);
  if (options?.periods) params.set('periods', options.periods.toString());
  if (options?.timeframe) params.set('timeframe', options.timeframe);

  const url = `${XERO_API_URL}/Reports/ProfitAndLoss${params.toString() ? '?' + params.toString() : ''}`;
  
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${auth.accessToken}`,
      "Xero-tenant-id": auth.tenantId,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to fetch P&L report: ${error}`);
  }

  const data = await response.json();
  const report = data.Reports?.[0];
  
  if (!report) {
    throw new Error("No P&L report returned from Xero");
  }

  // Parse the report to extract key figures
  let totalRevenue = 0;
  let grossProfit = 0;
  let operatingExpenses = 0;
  let netProfit = 0;
  let totalExpenses = 0;

  // Navigate through the report rows to extract figures
  for (const row of report.Rows || []) {
    if (row.RowType === 'Section') {
      const title = row.Title?.toLowerCase() || '';
      
      // Find totals in each section
      for (const subRow of row.Rows || []) {
        if (subRow.RowType === 'SummaryRow' || subRow.RowType === 'Row') {
          const cells = subRow.Cells || [];
          const amount = parseFloat(cells[1]?.Value?.replace(/,/g, '') || '0') || 0;
          
          if (title.includes('income') || title.includes('revenue')) {
            if (subRow.RowType === 'SummaryRow') {
              totalRevenue = Math.abs(amount);
            }
          } else if (title.includes('cost of sales') || title.includes('direct costs')) {
            // These reduce gross profit
          } else if (title.includes('expense') || title.includes('operating')) {
            if (subRow.RowType === 'SummaryRow') {
              operatingExpenses = Math.abs(amount);
            }
          }
        }
      }
    } else if (row.RowType === 'Row' && row.Cells) {
      const label = row.Cells[0]?.Value?.toLowerCase() || '';
      const amount = parseFloat(row.Cells[1]?.Value?.replace(/,/g, '') || '0') || 0;
      
      if (label.includes('gross profit')) {
        grossProfit = amount;
      } else if (label.includes('net profit') || label.includes('net income')) {
        netProfit = amount;
      }
    }
  }

  totalExpenses = totalRevenue - netProfit;

  return {
    reportName: report.ReportName || 'Profit and Loss',
    reportDate: report.ReportDate || new Date().toISOString().split('T')[0],
    fromDate: options?.fromDate || '',
    toDate: options?.toDate || new Date().toISOString().split('T')[0],
    rows: report.Rows || [],
    totalRevenue,
    totalExpenses,
    grossProfit,
    netProfit,
    operatingExpenses,
  };
}
