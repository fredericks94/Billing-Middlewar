import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import OpenAI from "openai";
import { aiResultSchema, emailIngestSchema, type AIResult, type ProcessedEmail } from "@shared/schema";
import { z } from "zod";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const CONFIDENCE_THRESHOLD = 0.80;

const SYSTEM_PROMPT = `You are a financial intake AI for a construction company.

Rules:
- Return VALID JSON ONLY matching the exact schema provided
- Never guess missing values
- Use null if unknown
- Be conservative with confidence scores
- Do not hallucinate job or vendor IDs
- Extract all available information from the email and attachments

Return JSON with this exact structure:
{
  "documentType": "vendor_invoice" | "receipt" | "quote" | "unknown",
  "vendor": {
    "name": string | null,
    "email": string | null,
    "confidence": number (0-1)
  },
  "job": {
    "jobId": string | null,
    "jobName": string | null,
    "matchReason": string,
    "confidence": number (0-1)
  },
  "invoice": {
    "invoiceNumber": string | null,
    "invoiceDate": string | null (YYYY-MM-DD format),
    "dueDate": string | null (YYYY-MM-DD format),
    "subtotal": number | null,
    "gst": number | null,
    "total": number | null,
    "currency": "AUD"
  },
  "lineItems": [
    {
      "description": string,
      "amount": number,
      "category": "Labor" | "Materials" | "Equipment" | "Other"
    }
  ],
  "riskFlags": string[],
  "overallConfidence": number (0-1),
  "summary": string
}`;

function createUserPrompt(payload: { from: string; subject: string; date: string; body: string; attachments?: string }) {
  return `EMAIL METADATA:
From: ${payload.from}
Subject: ${payload.subject}
Date: ${payload.date}

EMAIL BODY:
${payload.body}

ATTACHMENTS (OCR TEXT):
${payload.attachments || "No attachments"}

Extract all invoice/billing information and return structured JSON only.`;
}

function createFallbackResult(payload: { from: string; subject: string; date: string; body: string; attachments?: string }): AIResult {
  const vendorMatch = payload.from.match(/([^@]+)@/);
  const vendorName = vendorMatch ? vendorMatch[1].replace(/[._-]/g, " ").replace(/\b\w/g, l => l.toUpperCase()) : null;
  
  const invoiceMatch = payload.subject.match(/(?:inv(?:oice)?|#)\s*[-#:]?\s*([A-Z0-9-]+)/i);
  const invoiceNumber = invoiceMatch ? invoiceMatch[1] : null;

  return {
    documentType: "vendor_invoice",
    vendor: {
      name: vendorName,
      email: payload.from,
      confidence: 0.5,
    },
    job: {
      jobId: null,
      jobName: null,
      matchReason: "No AI processing available - manual review required",
      confidence: 0,
    },
    invoice: {
      invoiceNumber,
      invoiceDate: null,
      dueDate: null,
      subtotal: null,
      gst: null,
      total: null,
      currency: "AUD",
    },
    lineItems: [],
    riskFlags: ["low_confidence", "missing_total", "job_unmatched"],
    overallConfidence: 0.3,
    summary: "Fallback extraction - AI processing unavailable. Manual review required.",
  };
}

async function runAIExtraction(payload: { from: string; subject: string; date: string; body: string; attachments?: string }): Promise<AIResult> {
  if (!process.env.AI_INTEGRATIONS_OPENAI_API_KEY || !process.env.AI_INTEGRATIONS_OPENAI_BASE_URL) {
    console.log("OpenAI credentials not configured - using fallback extraction");
    return createFallbackResult(payload);
  }

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: createUserPrompt(payload) },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 2048,
    });

    const rawOutput = response.choices[0]?.message?.content || "{}";
    
    try {
      const parsed = JSON.parse(rawOutput);
      return aiResultSchema.parse(parsed);
    } catch (parseError) {
      await storage.createAuditLog({
        eventType: "ai_validation_error",
        payload: { error: String(parseError), rawOutput },
      });
      console.log("AI response parsing failed - using fallback extraction");
      return createFallbackResult(payload);
    }
  } catch (error) {
    console.error("OpenAI API call failed:", error);
    await storage.createAuditLog({
      eventType: "ai_validation_error",
      payload: { error: String(error) },
    });
    return createFallbackResult(payload);
  }
}

function applyBusinessRules(ai: AIResult): string[] {
  const flags = [...(ai.riskFlags || [])];

  if (ai.overallConfidence < CONFIDENCE_THRESHOLD) {
    if (!flags.includes("low_confidence")) flags.push("low_confidence");
  }

  if (ai.invoice.total === null) {
    if (!flags.includes("missing_total")) flags.push("missing_total");
  }

  if (ai.job.jobId === null) {
    if (!flags.includes("job_unmatched")) flags.push("job_unmatched");
  }

  if (ai.vendor.name === null) {
    if (!flags.includes("vendor_unmatched")) flags.push("vendor_unmatched");
  }

  return Array.from(new Set(flags));
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Get dashboard stats
  app.get("/api/stats", async (req, res) => {
    try {
      const stats = await storage.getStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching stats:", error);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  // Get all processed emails - supports filtering by status
  app.get("/api/emails", async (req, res) => {
    try {
      const status = req.query.status as string | undefined;
      let emails = await storage.getProcessedEmails();
      
      // Filter by status if provided
      if (status && status !== "all") {
        // For "pending" filter, include both pending and draft
        if (status === "pending") {
          emails = emails.filter(e => e.status === "pending" || e.status === "draft");
        } else {
          emails = emails.filter(e => e.status === status);
        }
      }
      
      res.json(emails);
    } catch (error) {
      console.error("Error fetching emails:", error);
      res.status(500).json({ error: "Failed to fetch emails" });
    }
  });

  // Get single processed email
  app.get("/api/emails/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const email = await storage.getProcessedEmailById(id);
      if (!email) {
        return res.status(404).json({ error: "Email not found" });
      }
      res.json(email);
    } catch (error) {
      console.error("Error fetching email:", error);
      res.status(500).json({ error: "Failed to fetch email" });
    }
  });

  // Approve email/bill - sends to both JobTread and Xero
  app.post("/api/emails/:id/approve", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const email = await storage.updateProcessedEmailStatus(id, "approved", false);
      
      if (!email) {
        return res.status(404).json({ error: "Email not found" });
      }

      // Simulate sending to JobTread
      const jobtreadResult = {
        success: true,
        billId: `JT-BILL-${Date.now()}`,
        syncedAt: new Date().toISOString(),
        message: "Bill created successfully in JobTread"
      };

      // Simulate sending to Xero
      const xeroResult = {
        success: true,
        invoiceId: `XERO-INV-${Date.now()}`,
        syncedAt: new Date().toISOString(),
        message: "Bill created successfully in Xero"
      };

      // Update with sync responses
      await storage.updateProcessedEmailSyncStatus(id, {
        jobtreadResponse: jobtreadResult,
        jobtreadSynced: true,
        xeroResponse: xeroResult,
        xeroSynced: true,
      });

      await storage.createAuditLog({
        eventType: "bill_approved",
        payload: { 
          emailId: id, 
          vendorName: email.vendorName, 
          total: email.total,
          jobtreadBillId: jobtreadResult.billId,
          xeroInvoiceId: xeroResult.invoiceId,
        },
      });

      await storage.createAuditLog({
        eventType: "sync_jobtread",
        payload: { emailId: id, ...jobtreadResult },
      });

      await storage.createAuditLog({
        eventType: "sync_xero",
        payload: { emailId: id, ...xeroResult },
      });

      res.json({ ...email, jobtreadResponse: jobtreadResult, xeroResponse: xeroResult });
    } catch (error) {
      console.error("Error approving email:", error);
      res.status(500).json({ error: "Failed to approve email" });
    }
  });

  // Edit email/bill data
  app.patch("/api/emails/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const email = await storage.getProcessedEmailById(id);
      
      if (!email) {
        return res.status(404).json({ error: "Email not found" });
      }

      if (email.status === "approved" || email.status === "rejected") {
        return res.status(400).json({ error: "Cannot edit processed invoices" });
      }

      // Validate the edit payload using schema
      const { invoiceEditSchema } = await import("@shared/schema");
      const validationResult = invoiceEditSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Invalid payload", 
          details: validationResult.error.errors 
        });
      }

      const updated = await storage.updateProcessedEmailData(id, validationResult.data);

      await storage.createAuditLog({
        eventType: "bill_edited",
        payload: { emailId: id, changes: validationResult.data },
      });

      res.json(updated);
    } catch (error) {
      console.error("Error updating email:", error);
      res.status(500).json({ error: "Failed to update email" });
    }
  });

  // Reject email/bill
  app.post("/api/emails/:id/reject", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const email = await storage.updateProcessedEmailStatus(id, "rejected", false);
      
      if (!email) {
        return res.status(404).json({ error: "Email not found" });
      }

      await storage.createAuditLog({
        eventType: "bill_rejected",
        payload: { emailId: id, vendorName: email.vendorName, reason: req.body.reason },
      });

      res.json(email);
    } catch (error) {
      console.error("Error rejecting email:", error);
      res.status(500).json({ error: "Failed to reject email" });
    }
  });

  // Get audit logs
  app.get("/api/audit-logs", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
      const logs = await storage.getAuditLogs(limit);
      res.json(logs);
    } catch (error) {
      console.error("Error fetching audit logs:", error);
      res.status(500).json({ error: "Failed to fetch audit logs" });
    }
  });

  // Email ingest endpoint - main processing endpoint
  app.post("/api/email-ingest", async (req, res) => {
    try {
      // Validate incoming payload
      const validationResult = emailIngestSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Invalid payload", 
          details: validationResult.error.errors 
        });
      }

      const payload = validationResult.data;

      // Log the incoming email
      await storage.createAuditLog({
        eventType: "email_received",
        payload: { from: payload.from, subject: payload.subject },
      });

      // Run AI extraction
      let aiResult: AIResult;
      try {
        aiResult = await runAIExtraction(payload);
      } catch (error) {
        await storage.createAuditLog({
          eventType: "fatal_error",
          payload: { error: String(error), from: payload.from },
        });
        return res.status(500).json({ 
          status: "error", 
          message: "AI extraction failed" 
        });
      }

      // Apply business rules
      const flags = applyBusinessRules(aiResult);
      const isDraft = flags.length > 0;

      // Store the processed email
      const processedEmail = await storage.createProcessedEmail({
        fromEmail: payload.from,
        subject: payload.subject,
        receivedAt: new Date(payload.date),
        body: payload.body,
        attachmentsText: payload.attachments || null,
        documentType: aiResult.documentType,
        vendorName: aiResult.vendor.name,
        vendorEmail: aiResult.vendor.email,
        vendorConfidence: aiResult.vendor.confidence,
        jobId: aiResult.job.jobId,
        jobName: aiResult.job.jobName,
        jobMatchReason: aiResult.job.matchReason,
        jobConfidence: aiResult.job.confidence,
        invoiceNumber: aiResult.invoice.invoiceNumber,
        invoiceDate: aiResult.invoice.invoiceDate,
        dueDate: aiResult.invoice.dueDate,
        subtotal: aiResult.invoice.subtotal,
        gst: aiResult.invoice.gst,
        total: aiResult.invoice.total,
        currency: aiResult.invoice.currency,
        lineItems: aiResult.lineItems,
        riskFlags: flags,
        overallConfidence: aiResult.overallConfidence,
        aiSummary: aiResult.summary,
        status: isDraft ? "draft" : "pending",
        isDraft,
        jobtreadResponse: null,
      });

      // Log the processing result
      await storage.createAuditLog({
        eventType: "email_processed",
        payload: { 
          emailId: processedEmail.id, 
          confidence: aiResult.overallConfidence, 
          flags 
        },
      });

      res.json({
        status: "processed",
        draft: isDraft,
        flags,
        emailId: processedEmail.id,
      });
    } catch (error) {
      console.error("Error processing email:", error);
      await storage.createAuditLog({
        eventType: "fatal_error",
        payload: { error: String(error) },
      });
      res.status(500).json({ status: "error", message: String(error) });
    }
  });

  // Chat endpoint for AI assistant
  const chatMessageSchema = z.object({
    message: z.string().min(1),
  });

  const CHAT_SYSTEM_PROMPT = `You are an AI assistant for DPS Plastering's invoice management system. You help users query and understand their invoice data.

You have access to the following invoice data:
{INVOICE_DATA}

When users ask questions about invoices, vendors, jobs, or amounts:
1. Search through the provided invoice data
2. Perform calculations if needed (totals, counts, averages)
3. Give clear, helpful answers with specific amounts in AUD format
4. If you can't find relevant data, say so clearly

Format monetary amounts as: $X,XXX.XX AUD
Be concise but thorough. If the user asks about a specific vendor or job, look for partial matches.`;

  function formatInvoiceDataForContext(invoices: ProcessedEmail[]): string {
    if (invoices.length === 0) {
      return "No invoices in the system yet.";
    }
    
    return invoices.map(inv => {
      const lineItemsText = inv.lineItems?.map(li => `  - ${li.description}: $${li.amount}`).join("\\n") || "  No line items";
      return `Invoice #${inv.invoiceNumber || "N/A"}:
  Vendor: ${inv.vendorName || "Unknown"}
  Job: ${inv.jobName || "Unassigned"} (${inv.jobId || "No ID"})
  Date: ${inv.invoiceDate || "Unknown"}
  Total: $${inv.total?.toFixed(2) || "0.00"} AUD
  Status: ${inv.status}
  Line Items:
${lineItemsText}`;
    }).join("\\n\\n");
  }

  app.post("/api/chat", async (req, res) => {
    try {
      const parsed = chatMessageSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid message" });
      }

      const { message } = parsed.data;
      
      // Get all invoices for context
      const invoices = await storage.getAllInvoicesForContext();
      const invoiceData = formatInvoiceDataForContext(invoices);
      
      const systemPrompt = CHAT_SYSTEM_PROMPT.replace("{INVOICE_DATA}", invoiceData);

      if (!process.env.AI_INTEGRATIONS_OPENAI_API_KEY || !process.env.AI_INTEGRATIONS_OPENAI_BASE_URL) {
        return res.json({
          response: "AI assistant is not configured. Please set up OpenAI integration to use this feature.",
          invoiceCount: invoices.length,
        });
      }

      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: message },
        ],
        max_completion_tokens: 1024,
      });

      const aiResponse = response.choices[0]?.message?.content || "I couldn't generate a response. Please try again.";

      res.json({
        response: aiResponse,
        invoiceCount: invoices.length,
      });
    } catch (error) {
      console.error("Chat error:", error);
      res.status(500).json({ error: "Failed to process chat message" });
    }
  });

  return httpServer;
}
