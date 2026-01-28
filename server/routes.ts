import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { db } from "./db";
import { users, employees, employeeTransactions, contacts, portalUsers, jobMembers, estimates, estimateItems, contracts, insertContactSchema, insertPortalUserSchema, insertJobMemberSchema, insertEstimateSchema, insertEstimateItemSchema, insertContractSchema, budgets, budgetItems, changeOrders, changeOrderItems, taskTemplates, tasks, scheduleMilestones, approvals, jobtreadJobs, insertBudgetSchema, insertBudgetItemSchema, insertChangeOrderSchema, insertChangeOrderItemSchema, insertTaskTemplateSchema, insertTaskSchema, insertScheduleMilestoneSchema, insertApprovalSchema, vendorUsers, jobVendorAccess, workOrders, purchaseOrders, poItems, vendorBills, vendorBillItems, vendorComplianceDocs, insertVendorUserSchema, insertJobVendorAccessSchema, insertWorkOrderSchema, insertPoItemSchema, insertVendorBillSchema, insertVendorBillItemSchema, insertVendorComplianceDocSchema, vendorPayments, vendorPaymentAllocations, vendorRemittances, invoices, invoiceItems, payments, insertVendorPaymentSchema, insertVendorPaymentAllocationSchema, insertVendorRemittanceSchema, insertInvoiceSchema, insertInvoiceItemSchema, insertPaymentSchema, jobtreadVendors, jobMessages, insertJobMessageSchema, jobFiles, insertJobFileSchema, invoiceAttachments, fileFolders, generalFiles, insertFileFolderSchema, insertGeneralFileSchema, messageThreads, insertMessageThreadSchema, jobtreadCustomerInvoices, jobtreadVendorBills, jobtreadTimeEntries, passwordResetTokens, xeroProfitLossSnapshots, businessSettings, insertBusinessSettingsSchema, favoriteJobs, processedEmailAllocations, processedEmails, expenseCategories } from "@shared/schema";
import crypto from "crypto";
import { eq, and, or, sql, desc, isNull, inArray, ne } from "drizzle-orm";
import OpenAI from "openai";
import { aiResultSchema, emailIngestSchema, insertExpenseCategorySchema, insertBuilderSchema, insertJobtreadSettingsSchema, insertExtractionFeedbackSchema, insertVendorRuleSchema, insertVendorAliasSchema, insertApprovalRuleSchema, updateDashboardSettingsSchema, updateCompanyBrandingSchema, insertNotificationPreferencesSchema, insertEmployeeSchema, insertTimeEntrySchema, insertQuoteSchema, insertQuoteLineItemSchema, insertTakeoffSchema, insertTakeoffLineSchema, insertTakeoffMeasurementSchema, insertTakeoffPageSchema, insertTravelSegmentSchema, insertJobBudgetSchema, insertParameterDefinitionSchema, insertParameterVariableSchema, insertPurchaseOrderSchema, insertPurchaseOrderItemSchema, insertJobOrderSchema, insertJobOrderTaskSchema, insertBusinessCostingSettingsSchema, insertOverheadItemSchema, insertAllowanceTypeSchema, insertEmployeeAllowanceSchema, insertFuelCardSchema, insertFuelTransactionSchema, insertReimbursementSchema, insertStrikeCategorySchema, insertEmployeeStrikeSchema, insertJobDefectSchema, insertDefectPhotoSchema, insertDailyLogSchema, insertDailyLogPhotoSchema, insertSwmsTemplateSchema, insertJobSwmsDocumentSchema, insertSwmsSignatureSchema, insertQuoteGroupSchema, insertScopeNodeSchema, insertScopeOutputSchema, insertQuoteScopeSelectionSchema, insertScheduleAssignmentSchema, insertMaterialCategorySchema, insertMaterialsCatalogSchema, insertPriceAdjustmentHistorySchema, insertQuotingParameterSchema, insertCostGroupSchema, insertQuoteCatalogItemSchema, insertJobTaskTemplateSchema, insertJobTaskSchema, insertJobVariationSchema, insertJobVariationLineItemSchema, insertJobVariationPhotoSchema, insertLeaveRequestSchema, insertActivityEventSchema, insertLaborRateSchema, jobScopeAnalysis, scopeAnalysisResultSchema, type AIResult, type ProcessedEmail, type Employee, type TimeEntry, type Quote, type QuoteLineItem, type Takeoff, type InsertTakeoff, type TakeoffLine, type TakeoffMeasurement, type TakeoffPage, type TravelSegment, type JobBudget, type ParameterDefinition, type ParameterVariable, type PurchaseOrder, type PurchaseOrderItem, type JobOrder, type JobOrderTask, type BusinessCostingSettings, type OverheadItem, type ScopeNode, type ScheduleAssignment, type MaterialCategory, type MaterialCatalogItem, type QuotingParameter, type CostGroup, type QuoteCatalogItem, type JobTask, type InsertJobVariation, type ScopeAnalysisResult, type ImportItem } from "@shared/schema";
import { z } from "zod";
import { insertCatalogItemSchema, insertQuoteTakeoffParamSchema, insertQuoteParamValueSchema, insertQuoteScopeSectionSchema, catalogItems, quoteTakeoffParams, quoteParamValues, quoteScopeSections, takeoffParameters, takeoffMeasurements, insertTakeoffParameterSchema, costGroups, type BudgetItem } from "@shared/schema";
import { evaluateFormula, evaluateBudgetFormula, validateBudgetFormula, calculateBudgetItem, type BudgetFormulaContext, type ParameterValues } from "@shared/formula";
import * as outlook from "./outlook";
import * as xero from "./xero";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import { setupAuth, registerAuthRoutes } from "./replit_integrations/auth";
import { saveEmailAttachment, getAttachmentDownloadUrl, getAttachmentFile, downloadAttachment } from "./attachmentStorage";
import * as scheduler from "./scheduler";
import { execSync } from "child_process";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { detectDuplicates, markEmailAsDuplicate, checkForDuplicate, applyDuplicateDetection, generateDuplicateCheckHash } from "./duplicateDetection";
import multer from "multer";
import { approvalService } from "./approvalService";
import { notificationService } from "./notificationService";
import { insertNotificationSettingsSchema } from "@shared/schema";
import { generatePurchaseOrderPDF, generateInvoicePDF, generateQuotePDF, generateRemittancePDF, generateSwmsPDF } from './pdfTemplates';
import { objectStorageClient, ObjectStorageService } from './replit_integrations/object_storage/objectStorage';
import bcrypt from 'bcryptjs';
import * as aiImportService from './aiImportService';
import { realtimeService, emitTimeEntryUpdate, emitJobUpdate, emitInvoiceUpdate, emitVendorBillUpdate, emitBudgetUpdate, emitDashboardRefresh, emitScopeAnalysisProgress } from './websocket';
import { getSessionStore } from './replit_integrations/auth/replitAuth';

async function applyVendorAlias(aiResult: AIResult): Promise<{
  updatedResult: AIResult;
  aliasApplied: boolean;
  aliasId?: number;
  originalVendorName?: string;
}> {
  if (!aiResult.vendor?.name) {
    return { updatedResult: aiResult, aliasApplied: false };
  }

  const matchingAlias = await storage.findVendorByAlias(aiResult.vendor.name);
  
  if (!matchingAlias) {
    return { updatedResult: aiResult, aliasApplied: false };
  }

  const originalVendorName = aiResult.vendor.name;
  const updatedResult = { ...aiResult };
  
  // Update vendor name to canonical name
  updatedResult.vendor = {
    ...updatedResult.vendor,
    name: matchingAlias.canonicalName,
  };

  // If the alias has a jobtreadVendorId, use it
  if (matchingAlias.jobtreadVendorId) {
    updatedResult.vendor.id = matchingAlias.jobtreadVendorId;
  }

  console.log(`Applied vendor alias #${matchingAlias.id}: "${originalVendorName}" -> "${matchingAlias.canonicalName}"`);
  
  return { 
    updatedResult, 
    aliasApplied: true,
    aliasId: matchingAlias.id,
    originalVendorName,
  };
}

async function applyVendorRule(aiResult: AIResult): Promise<{ 
  updatedResult: AIResult; 
  vendorRuleApplied: boolean;
  ruleId?: number;
}> {
  if (!aiResult.vendor?.name) {
    return { updatedResult: aiResult, vendorRuleApplied: false };
  }

  const matchingRule = await storage.findMatchingVendorRule(aiResult.vendor.name);
  
  if (!matchingRule) {
    return { updatedResult: aiResult, vendorRuleApplied: false };
  }

  const updatedResult = { ...aiResult };
  
  if (matchingRule.defaultJobId || matchingRule.defaultJobName) {
    updatedResult.job = {
      ...updatedResult.job,
      jobId: matchingRule.defaultJobId || updatedResult.job.jobId,
      jobName: matchingRule.defaultJobName || updatedResult.job.jobName,
      matchReason: `Auto-assigned by vendor rule (pattern: "${matchingRule.vendorNamePattern}")`,
      confidence: Math.max(updatedResult.job.confidence || 0, 0.9),
    };
  }

  console.log(`Applied vendor rule #${matchingRule.id} for vendor "${aiResult.vendor.name}" (pattern: "${matchingRule.vendorNamePattern}")`);
  
  return { 
    updatedResult, 
    vendorRuleApplied: true,
    ruleId: matchingRule.id,
  };
}

// Parse dimension strings from PDF text to extract room measurements
interface ParsedDimension {
  room: string;
  length: number;  // in mm
  width: number;   // in mm
  area: number;    // in sqm
  source: string;  // original text that was parsed
  confidence: number;  // 0-1 confidence score
}

// Common construction room name prefixes for validation
const VALID_ROOM_PREFIXES = [
  'bed', 'bedroom', 'master', 'bed1', 'bed2', 'bed3', 'bed4', 'br',
  'living', 'lounge', 'family', 'rumpus', 'media', 'theatre',
  'dining', 'meals', 'breakfast',
  'kitchen', 'kitch', 'ktchn',
  'bath', 'bathroom', 'ensuite', 'ens', 'wc', 'toilet', 'powder',
  'laundry', 'ldry', 'utility',
  'garage', 'carport', 'car',
  'study', 'office', 'home office',
  'entry', 'foyer', 'hall', 'hallway', 'corridor', 'passage',
  'alfresco', 'patio', 'verandah', 'veranda', 'porch', 'deck',
  'store', 'storage', 'pantry', 'wir', 'robe', 'wardrobe', 'closet',
  'nook', 'retreat', 'sitting',
  'theatre', 'cinema', 'games'
];

function isValidRoomName(name: string): boolean {
  const lower = name.toLowerCase().trim();
  // Check if starts with valid room prefix
  return VALID_ROOM_PREFIXES.some(prefix => 
    lower.startsWith(prefix) || lower.includes(` ${prefix}`)
  );
}

// Room name normalization - converts variants to canonical names for proper deduplication
// e.g., "Bed 2" -> "Bedroom 2", "L'dry" -> "Laundry", "Ens" -> "Ensuite"
const ROOM_NAME_SYNONYMS: Record<string, string> = {
  "bed": "Bedroom",
  "br": "Bedroom", 
  "master": "Master Bedroom",
  "master bed": "Master Bedroom",
  "master bedroom": "Master Bedroom",
  "living": "Living",
  "living room": "Living",
  "lounge": "Living",
  "lounge room": "Living",
  "family": "Family",
  "family room": "Family",
  "rumpus": "Rumpus",
  "rumpus room": "Rumpus",
  "dining": "Dining",
  "dining room": "Dining",
  "meals": "Dining",
  "kitchen": "Kitchen",
  "kitch": "Kitchen",
  "ktchn": "Kitchen",
  "bath": "Bathroom",
  "bathroom": "Bathroom",
  "ensuite": "Ensuite",
  "ens": "Ensuite",
  "en-suite": "Ensuite",
  "wc": "WC",
  "toilet": "WC",
  "powder": "Powder Room",
  "powder room": "Powder Room",
  "laundry": "Laundry",
  "l'dry": "Laundry",
  "ldry": "Laundry",
  "utility": "Laundry",
  "garage": "Garage",
  "carport": "Carport",
  "study": "Study",
  "office": "Study",
  "home office": "Study",
  "entry": "Entry",
  "foyer": "Entry",
  "hall": "Hallway",
  "hallway": "Hallway",
  "corridor": "Hallway",
  "passage": "Hallway",
  "alfresco": "Alfresco",
  "patio": "Patio",
  "verandah": "Verandah",
  "veranda": "Verandah",
  "porch": "Porch",
  "deck": "Deck",
  "store": "Storage",
  "storage": "Storage",
  "pantry": "Pantry",
  "wir": "Walk-in Robe",
  "walk-in robe": "Walk-in Robe",
  "robe": "Robe",
  "wardrobe": "Wardrobe",
  "closet": "Wardrobe",
  "nook": "Nook",
  "retreat": "Retreat",
  "sitting": "Sitting",
  "theatre": "Theatre",
  "media": "Media Room",
  "cinema": "Theatre",
  "games": "Games Room",
};

function normalizeRoomName(name: string): string {
  if (!name) return "";
  const trimmed = name.trim();
  const lower = trimmed.toLowerCase();
  
  // Extract number suffix if present (e.g., "Bed 2" -> base="bed", num="2")
  const numMatch = lower.match(/^(.+?)\s*(\d+)$/);
  let baseName = lower;
  let number = "";
  
  if (numMatch) {
    baseName = numMatch[1].trim();
    number = numMatch[2];
  }
  
  // Look up canonical name using EXACT match only (no partial matching to avoid mis-merges)
  const canonical = ROOM_NAME_SYNONYMS[baseName];
  
  if (canonical) {
    return number ? `${canonical} ${number}` : canonical;
  }
  
  // If no exact match, return title case version of original
  return trimmed.split(/\s+/).map(w => 
    w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
  ).join(' ');
}

// Normalize level/floor names for consistent matching
function normalizeLevel(level: string | undefined): string {
  if (!level) return "ground";
  const lower = level.toLowerCase().trim();
  
  const levelSynonyms: Record<string, string> = {
    "ground": "ground",
    "ground floor": "ground",
    "ground level": "ground",
    "gf": "ground",
    "g": "ground",
    "first": "first",
    "first floor": "first",
    "level 1": "first",
    "l1": "first",
    "1": "first",
    "second": "second",
    "second floor": "second",
    "level 2": "second",
    "l2": "second",
    "2": "second",
    "upper": "upper",
    "upper floor": "upper",
    "upstairs": "upper",
    "basement": "basement",
    "lower": "basement",
  };
  
  return levelSynonyms[lower] || lower;
}

function parseDimensionsFromText(text: string): ParsedDimension[] {
  const results: ParsedDimension[] = [];
  const lines = text.split('\n');
  
  // Common patterns for room dimensions in Australian construction plans:
  // "BEDROOM 1  3600 x 4200" or "Bedroom 1 - 3.6m x 4.2m" or "Living 5400x3800"
  
  const seenRooms = new Set<string>();
  
  for (const line of lines) {
    // Skip lines that look like site coverage, compliance, or technical notes
    if (/site\s*coverage|floor\s*area\s*ratio|compliance|setback|boundary|scale|schedule|legend|notes?:/i.test(line)) {
      continue;
    }
    
    // Pattern 1: Room name followed by mm dimensions e.g., "BEDROOM 1  3600 x 4200"
    // Require at least 2 spaces or a separator before dimensions
    const mmPattern = /([A-Za-z][A-Za-z0-9\s\-\/]+?)(?:\s{2,}|[-–:])\s*(\d{3,5})\s*[xX×]\s*(\d{3,5})(?:\s|mm|$)/gi;
    
    // Pattern 2: Room name followed by explicit meter dimensions e.g., "Living 5.4m x 3.8m"
    // REQUIRE explicit 'm' marker for meter format
    const meterPattern = /([A-Za-z][A-Za-z0-9\s\-\/]+?)(?:\s{2,}|[-–:])\s*(\d+\.?\d*)\s*m\s*[xX×]\s*(\d+\.?\d*)\s*m(?:\s|$)/gi;
    
    const patterns = [
      { regex: mmPattern, unit: 'mm' as const },
      { regex: meterPattern, unit: 'm' as const },
    ];
    
    for (const { regex, unit } of patterns) {
      regex.lastIndex = 0;
      let match;
      while ((match = regex.exec(line)) !== null) {
        const room = match[1]?.trim() || '';
        const dim1 = parseFloat(match[2]);
        const dim2 = parseFloat(match[3]);
        
        if (isNaN(dim1) || isNaN(dim2) || dim1 === 0 || dim2 === 0) continue;
        
        // Convert to mm based on explicit unit
        let lengthMm: number;
        let widthMm: number;
        
        if (unit === 'm') {
          lengthMm = dim1 * 1000;
          widthMm = dim2 * 1000;
        } else {
          lengthMm = dim1;
          widthMm = dim2;
        }
        
        // Skip unreasonable dimensions (< 1000mm or > 20000mm for rooms)
        if (lengthMm < 1000 || lengthMm > 20000 || widthMm < 1000 || widthMm > 20000) continue;
        
        // Skip if room name looks wrong
        if (room.length < 3 || room.length > 40) continue;
        if (/^\d|^[xX×]|schedule|legend|note|scale|total|area/i.test(room)) continue;
        
        // Calculate confidence based on room name validation
        let confidence = 0.5;
        if (isValidRoomName(room)) {
          confidence = 0.9;
        }
        
        // Calculate area
        const areaSqm = (lengthMm / 1000) * (widthMm / 1000);
        
        // Avoid duplicates
        const key = `${room.toLowerCase()}-${Math.round(lengthMm)}-${Math.round(widthMm)}`;
        if (seenRooms.has(key)) continue;
        seenRooms.add(key);
        
        results.push({
          room: room.replace(/\s+/g, ' ').trim(),
          length: Math.round(lengthMm),
          width: Math.round(widthMm),
          area: Math.round(areaSqm * 100) / 100,
          source: line.trim().substring(0, 100),
          confidence,
        });
      }
    }
  }
  
  // Sort by confidence (highest first)
  results.sort((a, b) => b.confidence - a.confidence);
  
  console.log(`[Dimension Parser] Extracted ${results.length} room dimensions from PDF text`);
  if (results.length > 0) {
    console.log(`[Dimension Parser] Sample:`, results.slice(0, 3));
  }
  
  return results;
}

// Helper function to extract text from PDF
async function extractPdfText(base64Content: string): Promise<string> {
  try {
    const pdfParseModule = await import("pdf-parse") as any;
    const pdfParseFunc = pdfParseModule.default || pdfParseModule;
    const buffer = Buffer.from(base64Content, 'base64');
    const data = await pdfParseFunc(buffer);
    return data.text || '';
  } catch (error) {
    // PDF text extraction is optional - vision analysis is primary
    // Only log if it's not the expected "no default export" error
    if (!(error instanceof Error) || !error.message.includes('not a function')) {
      console.error("Error extracting PDF text:", error);
    }
    return '';
  }
}

// Helper function to convert PDF to images for vision analysis
// options.dpi: DPI resolution (default 150)
// options.maxPages: Maximum number of pages to convert (default 4)
async function convertPdfToImages(base64Content: string, options?: { dpi?: number; maxPages?: number }): Promise<Array<{ base64: string; mimeType: string }>> {
  const dpi = options?.dpi || 150;
  const maxPages = options?.maxPages || 4;
  const tempDir = os.tmpdir();
  const timestamp = Date.now();
  const pdfPath = path.join(tempDir, `invoice_${timestamp}.pdf`);
  const outputPrefix = path.join(tempDir, `invoice_${timestamp}`);
  const results: Array<{ base64: string; mimeType: string }> = [];
  
  try {
    // Write PDF to temp file
    const buffer = Buffer.from(base64Content, 'base64');
    console.log(`Writing PDF to temp file: ${pdfPath} (${buffer.length} bytes)`);
    
    // Validate PDF header - must start with %PDF
    const pdfHeader = buffer.slice(0, 4).toString('ascii');
    if (pdfHeader !== '%PDF') {
      console.error(`Invalid PDF header: "${pdfHeader}" - file may not be a valid PDF`);
      return results;
    }
    
    fs.writeFileSync(pdfPath, buffer);
    
    // Convert pages to PNG using pdftoppm (from poppler)
    // -png: output PNG format
    // -f 1 -l maxPages: first N pages
    // -r dpi: DPI resolution
    try {
      execSync(`pdftoppm -png -f 1 -l ${maxPages} -r ${dpi} "${pdfPath}" "${outputPrefix}"`, {
        timeout: 120000, // 120 second timeout for more pages at higher DPI
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (execError: any) {
      console.error(`pdftoppm failed: ${execError?.message || execError}`);
      if (execError?.stderr) {
        console.error(`pdftoppm stderr: ${execError.stderr.toString()}`);
      }
      // Continue to check for any partial output
    }
    
    // Collect all generated page images - try multiple naming patterns
    // pdftoppm outputs: prefix-1.png OR prefix-01.png depending on page count
    const pngPatterns: string[] = [];
    for (let i = 1; i <= maxPages; i++) {
      pngPatterns.push(`${outputPrefix}-${i}.png`);
      pngPatterns.push(`${outputPrefix}-${i.toString().padStart(2, '0')}.png`);
    }
    
    for (const outputPath of pngPatterns) {
      if (fs.existsSync(outputPath)) {
        const imageBuffer = fs.readFileSync(outputPath);
        const imageBase64 = imageBuffer.toString('base64');
        results.push({ base64: imageBase64, mimeType: 'image/png' });
        fs.unlinkSync(outputPath); // Cleanup immediately
        console.log(`Converted PDF page to image: ${outputPath} (${imageBuffer.length} bytes)`);
      }
    }
    
    // Also check for any PNG files matching the pattern (in case of many pages)
    try {
      const files = fs.readdirSync(tempDir);
      for (const file of files) {
        if (file.startsWith(`invoice_${timestamp}`) && file.endsWith('.png')) {
          const filePath = path.join(tempDir, file);
          if (fs.existsSync(filePath)) {
            const imageBuffer = fs.readFileSync(filePath);
            // Check if we already have this image (avoid duplicates)
            const imageBase64 = imageBuffer.toString('base64');
            if (!results.some(r => r.base64 === imageBase64)) {
              results.push({ base64: imageBase64, mimeType: 'image/png' });
              console.log(`Found additional PDF page image: ${file} (${imageBuffer.length} bytes)`);
            }
            fs.unlinkSync(filePath);
          }
        }
      }
    } catch (scanError) {
      console.error("Error scanning for additional PNG files:", scanError);
    }
    
    // Cleanup PDF
    if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);
    
    console.log(`Converted ${results.length} PDF pages to images total`);
    return results;
  } catch (error) {
    console.error("Error converting PDF to images:", error);
    // Cleanup temp files on error
    try {
      if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);
      const files = fs.readdirSync(tempDir);
      for (const file of files) {
        if (file.startsWith(`invoice_${timestamp}`) && file.endsWith('.png')) {
          fs.unlinkSync(path.join(tempDir, file));
        }
      }
    } catch {}
    return results;
  }
}

// Legacy wrapper for single image (first page only) - kept for compatibility
async function convertPdfToImage(base64Content: string): Promise<{ base64: string; mimeType: string } | null> {
  const images = await convertPdfToImages(base64Content);
  return images.length > 0 ? images[0] : null;
}

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const CONFIDENCE_THRESHOLD = 0.80;

const SYSTEM_PROMPT = `You are an expert invoice processing AI for DPS Plastering, an Australian construction company specializing in plastering and drywall.

CRITICAL - REFERENCE NUMBER EXTRACTION:
You MUST carefully scan the ENTIRE invoice for ANY reference numbers that could help identify the job:
- PO Number / Purchase Order: Often labeled "PO#", "P.O.", "Purchase Order", "Order No"
- Job Number / Job Reference: Look for "Job#", "Job No", "Job Ref", "Project No", "Site Ref"
- Quote Reference: "Quote#", "QT", "Quotation"  
- Customer Reference: "Ref", "Reference", "Your Ref", "Customer Ref"
- Delivery Address: The site/delivery address often identifies the job
- ANY alphanumeric code that looks like a reference (e.g., "JT-12345", "DPS-001", "2024-0567")

Search these areas thoroughly:
- Header/letterhead area
- "Ship To" or "Deliver To" address
- Order details section
- Notes or comments section
- Footer area
- ANY field that contains a reference-like code

CRITICAL - LINE ITEM EXTRACTION:
- You MUST extract EVERY individual line item from the invoice - this is VERY IMPORTANT
- The PDF TEXT section contains data from ALL pages - use it to find ALL line items
- Look for tables, itemized lists, product codes, descriptions with prices
- Each distinct product/service with its own price = separate line item
- Common plastering items: plasterboard sheets, cornice, compounds, fasteners, angles, beads, screws, battens, channels, clips
- For Gyprock/CSR orders: look for product codes (e.g., "P35", "129", "140") and descriptions
- If the text shows items on multiple pages, extract ALL items from the text
- A $500+ order typically has 5-20+ line items - extract ALL of them

CRITICAL - QUANTITY AND UNIT PRICE EXTRACTION:
- ALWAYS extract the quantity for each line item - this is ESSENTIAL for accurate catalog pricing
- Look for patterns like "2 x", "3x", "Qty: 5", "2 bags", "10 sheets", or columns labeled "Qty", "Quantity", "Units"
- If a line shows "2 x Base Coat 20kg Bag @ $34.50 = $69.00", extract: quantity=2, unitPrice=34.50, amount=69.00
- If a line shows "$69.00" total for "2 x Base Coat", calculate: quantity=2, unitPrice=34.50 (69.00/2), amount=69.00
- If quantity is not explicitly shown, default to quantity=1
- The "unitPrice" is the price for ONE single item
- The "amount" is always the total for that line (quantity x unitPrice)
- This is critical: the catalog pricing system uses unitPrice to match against the materials database

VENDOR IDENTIFICATION:
- Look for company name in letterhead, ABN, or "From" section
- Common plastering suppliers: CSR, Boral, Knauf, USG, BGC
- Check for trading names vs company names

JOB/PROJECT MATCHING (USE FLEXIBLE BUT ACCURATE MATCHING):
When matching to a job, use FLEXIBLE keyword matching:
- Match partial address words (street name, suburb name, postcode)
- Match reference numbers even if format differs slightly
- Match job numbers with or without prefixes/suffixes
- If "Lot 5 Smith Street" is on invoice, match job "5 Smith St, Melbourne"
- If "PO: DPS-2024-001" is on invoice, try matching "DPS-2024-001" or "2024-001"
- Australian addresses: Street, Suburb VIC/NSW/QLD POSTCODE

CRITICAL - WHEN NOT TO MATCH A JOB:
- If delivery shows "COLLECTED", "PICKUP", "PICK UP", "COUNTER SALE" or similar - there is NO delivery address, so DO NOT match to a job based on address
- The "Invoice To" or "Bill To" address (often DPS's office at 14 Jacana Way, Armstrong Creek) is NOT a job site address
- If the only address is the customer's billing address, set job to null
- If there's no clear job number, PO number, or job-site delivery address, set jobId to null
- DO NOT guess or force a job match - a wrong match causes more work than no match
- Only match if you have HIGH confidence (0.8+) based on address, job number, or PO reference
- If confidence would be below 0.7, set jobId to null and explain in matchReason

INVOICE DETAILS:
- Australian invoices: look for "Tax Invoice", ABN, GST amounts
- GST is typically 10% of subtotal
- Total = Subtotal + GST
- Due dates often "30 days from invoice date"

Rules:
- Return VALID JSON ONLY matching the exact schema
- Never guess - use null if truly unknown
- Be thorough with line items - extract EVERY item
- For amounts, use numbers only (no $ symbols)
- ALWAYS populate extractedReferences with ANY codes/numbers found

Return JSON with this exact structure:
{
  "documentType": "vendor_invoice" | "receipt" | "quote" | "unknown",
  "vendor": {
    "name": string | null,
    "email": string | null,
    "confidence": number (0-1)
  },
  "extractedReferences": {
    "poNumber": string | null,
    "jobNumber": string | null,
    "quoteNumber": string | null,
    "customerRef": string | null,
    "deliveryAddress": string | null,
    "otherRefs": string[] (any other reference codes found)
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
      "quantity": number (default 1, e.g., 2 for "2 x Base Coat"),
      "unitPrice": number (price per single unit, calculated as amount/quantity),
      "amount": number (total line amount),
      "category": "Labor" | "Materials" | "Equipment" | "Subcontractors" | "Transport" | "Other"
    }
  ],
  "riskFlags": string[],
  "overallConfidence": number (0-1),
  "summary": string,
  "fieldConfidences": {
    "invoiceNumber": number (0-1, how confident you are about invoice number extraction),
    "invoiceDate": number (0-1, how confident you are about invoice date extraction),
    "dueDate": number (0-1, how confident you are about due date extraction),
    "subtotal": number (0-1, how confident you are about subtotal extraction),
    "gst": number (0-1, how confident you are about GST extraction),
    "total": number (0-1, how confident you are about total extraction),
    "vendor": number (0-1, how confident you are about vendor name extraction)
  }
}

FIELD CONFIDENCE SCORING:
- 1.0: Field clearly visible, unambiguous, easy to read
- 0.8-0.99: Field found but minor uncertainty (e.g., slightly blurry, uncommon format)
- 0.5-0.79: Field may be present but uncertain (e.g., multiple possible values, partially visible)
- 0.1-0.49: Low confidence - field is guessed or inferred from context
- 0.0: Field not found or completely unreadable`;

async function getAvailableJobsForMatching(): Promise<string> {
  try {
    // Get cached jobs from storage
    const jobs = await storage.getCachedJobtreadJobs();
    if (jobs.length === 0) return "No jobs available - please sync first";
    
    // Format jobs for AI matching - include multiple identifiers
    const jobList = jobs.slice(0, 100).map((j) => {
      const parts = [`ID: ${j.jobtreadId}`, `Name: ${j.name}`];
      if (j.address) parts.push(`Address: ${j.address}`);
      if (j.number) parts.push(`Job#: ${j.number}`);
      return parts.join(" | ");
    }).join("\n");
    
    return jobList;
  } catch (error) {
    console.error("Error getting jobs for matching:", error);
    return "Could not load jobs";
  }
}

async function getAvailableVendorsForMatching(): Promise<string> {
  try {
    const vendors = await storage.getCachedJobtreadVendors();
    if (vendors.length === 0) return "No vendors available";
    
    const vendorList = vendors.slice(0, 100).map((v) => {
      return `ID: ${v.jobtreadId} | Name: ${v.name}`;
    }).join("\n");
    
    return vendorList;
  } catch (error) {
    console.error("Error getting vendors for matching:", error);
    return "Could not load vendors";
  }
}

async function createUserPrompt(payload: { from: string; subject: string; date: string; body: string; attachments?: string }): Promise<string> {
  const jobsList = await getAvailableJobsForMatching();
  const vendorsList = await getAvailableVendorsForMatching();
  
  return `EMAIL METADATA:
From: ${payload.from}
Subject: ${payload.subject}
Date: ${payload.date}

EMAIL BODY:
${payload.body}

ATTACHMENTS/PDF CONTENT:
${payload.attachments || "No attachments"}

=== AVAILABLE JOBS FOR MATCHING ===
Match the invoice to one of these jobs using reference numbers, addresses, job numbers, or PO numbers.
Use FLEXIBLE matching - partial address matches, similar reference numbers, etc.

${jobsList}

=== AVAILABLE VENDORS FOR MATCHING ===
${vendorsList}

INSTRUCTIONS:
1. Extract ALL reference numbers from the invoice (PO#, Job#, Quote#, Customer Ref, Delivery Address)
2. Try to match extracted references to the available jobs above
3. Use flexible/fuzzy matching - street names, suburbs, partial numbers
4. Extract complete invoice details and ALL line items
5. Return structured JSON only.`;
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
    extractedReferences: {
      poNumber: null,
      jobNumber: null,
      quoteNumber: null,
      customerRef: null,
      deliveryAddress: null,
      otherRefs: [],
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

// ============================================
// TAKEOFF AI ANALYSIS HELPERS
// ============================================

async function processAiAnalysisJob(aiJobId: number, takeoff: Takeoff) {
  try {
    // Check AI credentials are configured
    if (!process.env.AI_INTEGRATIONS_OPENAI_API_KEY || !process.env.AI_INTEGRATIONS_OPENAI_BASE_URL) {
      console.log("OpenAI credentials not configured - AI analysis cannot proceed");
      await storage.updateTakeoffAiJob(aiJobId, {
        status: 'failed',
        completedAt: new Date(),
        error: 'AI service not configured. Please contact support.',
      });
      await storage.updateTakeoff(takeoff.id, {
        aiAnalysisStatus: 'failed',
      });
      return;
    }

    // Update job status to processing
    await storage.updateTakeoffAiJob(aiJobId, {
      status: 'processing',
      startedAt: new Date(),
      progress: 10,
    });

    // Get the PDF and convert to image for vision analysis
    if (!takeoff.planFilePath) {
      throw new Error("No plan file available");
    }

    await storage.updateTakeoffAiJob(aiJobId, { progress: 20 });

    // Download the PDF with size limit
    let pdfBuffer: Buffer;
    try {
      pdfBuffer = await downloadAttachment(takeoff.planFilePath);
      // Check file size - max 50MB for processing
      if (pdfBuffer.length > 50 * 1024 * 1024) {
        throw new Error("PDF file too large (max 50MB)");
      }
    } catch (downloadError) {
      throw new Error(`Failed to download plan: ${downloadError instanceof Error ? downloadError.message : 'Unknown error'}`);
    }
    const pdfBase64 = pdfBuffer.toString('base64');
    
    await storage.updateTakeoffAiJob(aiJobId, { progress: 25 });

    // Extract OCR text from PDF for additional context
    let ocrText = '';
    let parsedDimensions: ParsedDimension[] = [];
    try {
      ocrText = await extractPdfText(pdfBase64);
      console.log(`Extracted ${ocrText.length} characters of OCR text from PDF`);
      
      // Parse dimensions from the extracted text
      parsedDimensions = parseDimensionsFromText(ocrText);
    } catch (ocrError) {
      console.warn('OCR text extraction failed, continuing with images only:', ocrError);
    }

    await storage.updateTakeoffAiJob(aiJobId, { progress: 35 });

    // Convert PDF to images with higher resolution (300 DPI) for building plans to improve dimension reading
    const images = await convertPdfToImages(pdfBase64, { dpi: 300, maxPages: 10 });
    if (images.length === 0) {
      throw new Error("Failed to convert PDF to images");
    }

    await storage.updateTakeoffAiJob(aiJobId, { progress: 50 });

    // Build structured dimensions section if we parsed any
    let dimensionsSection = '';
    const highConfDims = parsedDimensions.filter(d => d.confidence >= 0.8);
    const lowConfDims = parsedDimensions.filter(d => d.confidence < 0.8);
    
    if (parsedDimensions.length > 0) {
      if (highConfDims.length > 0) {
        dimensionsSection = `\n\n=== PRE-EXTRACTED ROOM DIMENSIONS (HIGH CONFIDENCE - use these areas) ===\n`;
        for (const dim of highConfDims) {
          dimensionsSection += `- ${dim.room}: ${dim.length}mm x ${dim.width}mm = ${dim.area} sqm\n`;
        }
        dimensionsSection += `\nTotal from high-confidence extractions: ${highConfDims.reduce((sum, d) => sum + d.area, 0).toFixed(2)} sqm\n`;
      }
      if (lowConfDims.length > 0) {
        dimensionsSection += `\n=== CANDIDATE DIMENSIONS (verify against plan) ===\n`;
        for (const dim of lowConfDims) {
          dimensionsSection += `- ${dim.room}: ${dim.length}mm x ${dim.width}mm = ${dim.area} sqm (verify)\n`;
        }
      }
    }

    // Build user message with OCR text if available
    const ocrSection = ocrText.length > 0 
      ? `\n\n=== EXTRACTED TEXT FROM PDF (use this for schedules, legends, notes) ===\n${ocrText.substring(0, 12000)}`
      : '';

    // Call OpenAI for detailed scope analysis
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are an expert construction plan analyst for DPS Plastering, specializing in plastering, drywall, insulation, and ceiling work in Australia.

Your task is to perform a COMPREHENSIVE analysis of building plans to extract ALL information needed for accurate plastering and insulation quotations.

=== PROJECT MODEL EXTRACTION (ROOM-BASED) ===
NOTE: The following extraction requirements apply ONLY to projectModel.rooms array for calculation inputs.
This does NOT define trade pack or scope output format. Trade packs use cost-group hierarchy (see separate prompt).

CRITICAL EXTRACTION REQUIREMENTS:

1. SCALE INFORMATION:
   - Look for scale notations: "1:100", "1:50", "Scale: 1cm = 1m", or graphical scale bars
   - Note if different pages have different scales
   - Extract the exact scale text found

2. ROOM-BY-ROOM BREAKDOWN:
   - Identify EVERY room/area shown on the plans
   - Extract room names and dimensions (length x width)
   - Note floor area for each room if calculable
   - Include garage, laundry, wet areas, corridors, entries

3. CEILING DETAILS (CRITICAL FOR QUOTES):
   - Ceiling TYPE for each area: flat, raked (specify pitch), bulkhead, stepped, cathedral, coffered, suspended
   - Ceiling HEIGHT for each area in mm (e.g., 2440, 2700, 3000, or variable for raked)
   - Note any ceiling height variations within rooms
   - Identify any dropped/lowered ceiling sections (bulkheads)
   - Look for ceiling legends or schedules in the drawings

4. WALL DETAILS:
   - Wall types: internal partitions, external walls, wet area walls, fire-rated walls
   - Wall finishes: standard plasterboard, moisture-resistant (MR), fire-rated (FR), acoustic
   - Identify any shaft walls, party walls, or specialty walls
   - Note plasterboard thickness requirements (10mm, 13mm, 16mm)

5. INSULATION SPECIFICATIONS:
   - R-values for walls (e.g., R2.0, R2.5, R2.7)
   - R-values for ceilings (e.g., R4.0, R5.0, R6.0)
   - Insulation locations: walls, ceiling, under floor
   - Types: batts, blown-in, rigid board
   - Check for acoustic insulation requirements

6. SPECIAL FEATURES:
   - Wet areas: bathrooms, ensuites, laundry, kitchen splashbacks
   - External ceilings: alfresco, verandah, porch (specify if insulated/lined)
   - Fire ratings: FRL requirements, fire-rated assemblies
   - Acoustic requirements: between rooms, party walls
   - Shadowline or square-set (no cornice) areas

7. MATERIAL SCHEDULES & LEGENDS:
   - Extract any wall/ceiling/finish schedules from the plans
   - Note material specifications listed in legends
   - Capture any notes about specific products or requirements

8. CORNICE & FINISHING:
   - Cornice types: cove (size), square, decorative profiles
   - Areas with no cornice (shadowline/square-set)
   - Any specialty finishes or trims

=== TRADE PACK FORMAT (MANDATORY) ===
Output scope items organized by COST GROUP HIERARCHY, NOT by room.
Each scope item MUST have costGroupPath, costCode, and costType.

COST GROUPS (use semicolon-delimited paths):
- "Plaster Price; Labour; Hangers" (costCode: 550)
- "Plaster Price; Labour; Trowelling" (costCode: 551)
- "Plaster Price; Labour; Ceiling framing" (costCode: 554)
- "Plaster Price; Delivery; Deliverys M2" (costCode: 570)
- "Plaster Price; Materials; Beads" (costCode: 530)
- "Plaster Price; Materials; Plaster" (costCode: 520)
- "Plaster Price; Materials; Plaster; Wet areas" (costCode: 520)
- "Plaster Price; Materials; Ceiling framing" (costCode: 540)
- "Plaster Price; Materials; Fixings" (costCode: 540)
- "Plaster Price; Materials; Consumables" (costCode: 580)
- "Plaster Price; Materials; Compounds" (costCode: 510)
- "Insulation Price; Insulation" (costCode: 1300)

PRODUCT NAMES (use specific Australian products):
- Gyprock Plus Plasterboard 10mm RE, Gyprock Aquachek Plasterboard 10mm RE
- External Angle mini 30mm 90d 2700mm, Trim-Tex Tearaway L Bead 10mm x 3m
- Gyprock Base Coat 60 20kg bag, Gyprock Easy-Flow 15kg bucket
- Bradford Gold Wall Batts R2.5, Bradford Gold Ceiling Batts R5.0

COST TYPES: "Labor", "Materials", "Delivery"

Return JSON with this exact structure:
{
  "scaleDetected": { "rawText": "1:100", "ratio": 100, "unit": "mm", "confidence": 0.9 },
  "rooms": [{ "name": "Living", "dimensions": "5.2m x 4.0m", "floorArea": 20.8, "ceilingType": "flat", "ceilingHeight": "2700mm" }],
  "tradePacks": {
    "plaster": {
      "scopeItems": [
        { "costGroupPath": "Plaster Price; Labour; Hangers", "item": "Hanging 10mm", "unit": "hrs", "quantity": 72, "costType": "Labor", "costCode": "550 Labour – Hanging", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Labour; Hangers", "item": "Travel", "unit": "hrs", "quantity": 9, "costType": "Labor", "costCode": "550 Labour – Hanging", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Labour; Trowelling", "item": "Trowelling", "unit": "hrs", "quantity": 80, "costType": "Labor", "costCode": "551 Labour – Stopping", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Labour; Trowelling", "item": "Sydney cornice", "unit": "hrs", "quantity": 60, "costType": "Labor", "costCode": "551 Labour – Stopping", "needsConfirmation": false, "confidence": 0.85 },
        { "costGroupPath": "Plaster Price; Labour; Trowelling", "item": "Travel", "unit": "hrs", "quantity": 10, "costType": "Labor", "costCode": "551 Labour – Stopping", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Labour; Ceiling framing", "item": "Battens", "unit": "hrs", "quantity": 8, "costType": "Labor", "costCode": "554 Labour – Battens Install", "needsConfirmation": false, "confidence": 0.85 },
        { "costGroupPath": "Plaster Price; Delivery; Deliverys M2", "item": "Delivery - Zone B", "unit": "sqm", "quantity": 500, "costType": "Delivery", "costCode": "570 Delivery & Freight", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Beads", "item": "External Angle mini 30mm 90d 2700mm", "unit": "ea", "quantity": 20, "costType": "Materials", "costCode": "530 Angles & Reveals", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Beads", "item": "Trim-Tex Tearaway L Bead 10mm x 3m", "unit": "ea", "quantity": 15, "costType": "Materials", "costCode": "530 Angles & Reveals", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Plaster", "item": "Gyprock Plus Plasterboard 10mm RE", "unit": "sqm", "quantity": 400, "costType": "Materials", "costCode": "520 Plasterboard Materials", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Plaster", "item": "Gyprock Opera Cornice 90mm 4800mm", "unit": "ea", "quantity": 50, "costType": "Materials", "costCode": "500 Plastering", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Plaster; Wet areas", "item": "Gyprock Aquachek Plasterboard 10mm RE", "unit": "sqm", "quantity": 75, "costType": "Materials", "costCode": "520 Plasterboard Materials", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Ceiling framing", "item": "Batten Ceiling 16mm x 36mm 6000mm", "unit": "lm", "quantity": 100, "costType": "Materials", "costCode": "540 Battens & Fixings", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Fixings", "item": "Screws Collated 30mm 1000pk", "unit": "pk", "quantity": 8, "costType": "Materials", "costCode": "540 Battens & Fixings", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Consumables", "item": "Sanding Pad 180g 6pk", "unit": "pk", "quantity": 1, "costType": "Materials", "costCode": "580 Consumables", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Compounds", "item": "Gyprock Base Coat 60 20kg bag", "unit": "bag", "quantity": 10, "costType": "Materials", "costCode": "510 Compounds", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Compounds", "item": "Gyprock Easy-Flow 15kg bucket", "unit": "bucket", "quantity": 10, "costType": "Materials", "costCode": "510 Compounds", "needsConfirmation": false, "confidence": 0.9 }
      ]
    },
    "insulation": {
      "scopeItems": [
        { "costGroupPath": "Insulation Price; Insulation", "item": "Bradford Gold Wall Batts R2.5", "unit": "pk", "quantity": 50, "costType": "Materials", "costCode": "1300 Insulation", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Insulation Price; Insulation", "item": "Bradford Gold Ceiling Batts R5.0", "unit": "pk", "quantity": 25, "costType": "Materials", "costCode": "1300 Insulation", "needsConfirmation": false, "confidence": 0.9 }
      ]
    }
  },
  "specialAreas": { "wetAreas": [], "externalCeilings": [], "fireRated": [], "acoustic": [] },
  "notes": "Additional observations"
}

ACCEPTANCE CRITERIA (MANDATORY):
1. Generate MINIMUM 20 scope items total across tradePacks
2. PLASTER LABOUR: At least 4 items (Hanging, Trowelling, Travel, Cornice hours)
3. PLASTER MATERIALS: At least 12 items (boards, beads, compounds, fixings, consumables)
4. INSULATION: At least 2 items (wall batts, ceiling batts)
5. DELIVERY: At least 1 item
6. EVERY item MUST have costGroupPath, costCode, costType, item, unit, quantity
7. Use SPECIFIC product names (Gyprock, Bradford, Trim-Tex)
8. NEVER output room-by-room scope format`
        },
        {
          role: "user",
          content: [
            { type: "text", text: `Analyze these construction plans for ${takeoff.jobName || 'a plastering project'}. 
            
Extract ALL information needed for a plastering and insulation quote including:
- Room-by-room inputs for takeoff calculations (projectModel data, NOT scope packs)
- Ceiling types and heights for every area
- Wall types and finishes
- Insulation R-values and locations
- Special features (wet areas, external ceilings, fire ratings)
- Material schedules from legends
- Scale information

CRITICAL - GENERATE DETAILED TAKEOFF LINE ITEMS:
Calculate and provide a comprehensive list of takeoffItems with actual quantities. For a typical home, you should generate 15-30+ line items covering:

WALLS (calculate from room dimensions):
- Internal wall plasterboard area (length x height for each wall)
- External wall plasterboard area (inside face of external walls)
- Wet area MR plasterboard (bathrooms, ensuites, laundry, kitchen splashbacks)
- Fire-rated walls if applicable
- Internal corners count (typically 4+ per room)
- External corners count (where walls meet at external angles)

CEILINGS (calculate from floor areas):
- Flat ceiling areas (by height: 2700mm, 3000mm, variable)
- Raked ceiling areas with pitch noted
- Bulkhead/lowered ceiling areas
- External ceiling areas (alfresco, verandah, porch)

CORNICES:
- Cornice linear meters (perimeter of each room by type)
- Shadowline linear meters where applicable
- Square-set areas

INSULATION (by R-value and location):
- Wall insulation sqm by R-value
- Ceiling insulation sqm by R-value

DOORS & WINDOWS:
- Door frame count
- Window reveal linear meters

Calculate quantities based on room dimensions shown. Use standard ceiling heights (2400-2700mm) if not specified.${dimensionsSection}${ocrSection}` },
            ...images.map(img => ({
              type: "image_url" as const,
              image_url: {
                url: `data:${img.mimeType};base64,${img.base64}`,
                detail: "high" as const
              }
            }))
          ]
        }
      ],
      response_format: { type: "json_object" },
      max_tokens: 8000,
      temperature: 0.2,
    });

    await storage.updateTakeoffAiJob(aiJobId, { progress: 80 });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("Empty response from AI");
    }

    const result = JSON.parse(content);

    // Update takeoff with detected scale and materials
    const updateData: Partial<InsertTakeoff> = {
      aiAnalysisStatus: 'completed',
    };

    if (result.scaleDetected) {
      updateData.aiDetectedScale = result.scaleDetected.rawText;
      if (result.scaleDetected.ratio) {
        updateData.scaleRatio = result.scaleDetected.ratio;
        updateData.scaleUnit = result.scaleDetected.unit || 'mm';
        updateData.scaleSource = 'ai';
      }
    }

    if (result.materials) {
      updateData.aiMaterialList = result.materials;
    }

    // Store tradePacks and convert to takeoffItems for backward compatibility
    let takeoffItems: any[] = [];
    if (result.tradePacks) {
      // Convert tradePacks scopeItems to takeoffItems format
      for (const [tradeName, tradePack] of Object.entries(result.tradePacks as Record<string, any>)) {
        const scopeItems = tradePack.scopeItems || [];
        for (const item of scopeItems) {
          takeoffItems.push({
            category: tradeName,
            itemType: item.costGroupPath?.split(';')[1]?.trim() || 'other',
            name: item.item || item.description,
            location: 'All Areas',
            quantity: item.quantity || 0,
            unit: item.unit || 'ea',
            notes: `${item.costGroupPath} | ${item.costCode}`,
            confidence: item.confidence || 0.9,
            costGroupPath: item.costGroupPath,
            costCode: item.costCode,
            costType: item.costType
          });
        }
      }
      updateData.aiTakeoffItems = takeoffItems;
    } else if (result.takeoffItems && Array.isArray(result.takeoffItems)) {
      // Legacy format support
      updateData.aiTakeoffItems = result.takeoffItems;
      takeoffItems = result.takeoffItems;
    }

    console.log(`[AI Analysis] Generated ${takeoffItems.length} takeoff items from tradePacks`);

    await storage.updateTakeoff(takeoff.id, updateData);

    // Mark job as completed
    await storage.updateTakeoffAiJob(aiJobId, {
      status: 'completed',
      completedAt: new Date(),
      progress: 100,
      outputData: {
        detectedScale: result.scaleDetected?.rawText,
        scaleRatio: result.scaleDetected?.ratio,
        scaleUnit: result.scaleDetected?.unit,
        confidence: result.scaleDetected?.confidence,
        materials: result.materials,
        takeoffItems: takeoffItems,
        tradePacks: result.tradePacks,
        rooms: result.rooms,
        ceilingSchedule: result.ceilingSchedule,
        insulationSchedule: result.insulationSchedule,
        specialAreas: result.specialAreas,
        notes: result.notes,
      },
    });

    console.log(`AI analysis completed for takeoff ${takeoff.id}`);
  } catch (error) {
    console.error(`AI analysis failed for job ${aiJobId}:`, error);
    
    await storage.updateTakeoffAiJob(aiJobId, {
      status: 'failed',
      completedAt: new Date(),
      error: error instanceof Error ? error.message : 'Unknown error',
    });

    await storage.updateTakeoff(takeoff.id, {
      aiAnalysisStatus: 'failed',
    });
  }
}

async function processScopeSynthesisJob(aiJobId: number, takeoff: Takeoff, measurements: TakeoffMeasurement[]) {
  try {
    // Check AI credentials are configured
    if (!process.env.AI_INTEGRATIONS_OPENAI_API_KEY || !process.env.AI_INTEGRATIONS_OPENAI_BASE_URL) {
      console.log("OpenAI credentials not configured - scope synthesis cannot proceed");
      await storage.updateTakeoffAiJob(aiJobId, {
        status: 'failed',
        completedAt: new Date(),
        error: 'AI service not configured. Please contact support.',
      });
      return;
    }

    await storage.updateTakeoffAiJob(aiJobId, {
      status: 'processing',
      startedAt: new Date(),
      progress: 10,
    });

    // Prepare measurement summary
    const measurementSummary = measurements.map(m => 
      `- ${m.name}: ${m.value} ${m.unit} (${m.measurementType})`
    ).join('\n');

    const materialList = takeoff.aiMaterialList || [];
    const materialSummary = materialList.map((m: { category: string; itemType: string; description: string; estimatedArea?: number }) =>
      `- ${m.category}: ${m.itemType} - ${m.description}${m.estimatedArea ? ` (~${m.estimatedArea} sqm)` : ''}`
    ).join('\n');

    await storage.updateTakeoffAiJob(aiJobId, { progress: 30 });

    // Call OpenAI for scope synthesis
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are a senior estimator at DPS Plastering creating a detailed Scope of Works document.

Generate a comprehensive scope of works with these sections:
1. PLASTERING - Internal walls, external walls, types of plasterboard
2. WALL & CEILING LININGS - Plasterboard types, thicknesses, fire ratings
3. FRAMING & SUBSTRATES - Steel stud, timber, battens, ceiling systems
4. SET-OUT & FINISHING DETAILS - Finish levels, stopping, sanding
5. INCLUSIONS - What is included in the price
6. EXCLUSIONS - What is NOT included (painting, electrical, etc.)
7. CRITICAL NOTES - Important site conditions, access, timing
8. INSULATION - Insulation specifications if applicable

Be specific about materials and professional in tone.
Return JSON with this structure:
{
  "sections": [
    { "title": "Section Name", "content": "Detailed content..." }
  ],
  "summary": "Brief 2-3 sentence overview"
}`
        },
        {
          role: "user",
          content: `Create a Scope of Works for: ${takeoff.jobName || 'Construction Project'}

MEASUREMENTS TAKEN:
${measurementSummary || 'No measurements recorded yet'}

AI-DETECTED MATERIALS:
${materialSummary || 'No materials detected'}

DETECTED SCALE: ${takeoff.aiDetectedScale || 'Not detected'}

Generate a professional scope of works document with all required sections.`
        }
      ],
      response_format: { type: "json_object" },
      max_tokens: 4000,
      temperature: 0.3,
    });

    await storage.updateTakeoffAiJob(aiJobId, { progress: 70 });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("Empty response from AI");
    }

    const result = JSON.parse(content);

    // Create a scope of works record
    const scopeText = result.sections?.map((s: { title: string; content: string }) => 
      `## ${s.title}\n\n${s.content}`
    ).join('\n\n') || '';

    const scope = await storage.createScopeOfWorks({
      takeoffId: takeoff.id,
      jobId: takeoff.jobId,
      jobName: takeoff.jobName,
      name: `Scope of Works - ${takeoff.jobName || 'Takeoff ' + takeoff.id}`,
      content: scopeText,
      status: 'draft',
    });

    // Update takeoff
    await storage.updateTakeoff(takeoff.id, {
      aiScopeGenerated: true,
    });

    // Mark job as completed
    await storage.updateTakeoffAiJob(aiJobId, {
      status: 'completed',
      completedAt: new Date(),
      progress: 100,
      outputData: {
        scopeText,
        sections: result.sections,
      },
    });

    console.log(`Scope synthesis completed for takeoff ${takeoff.id}, scope ID: ${scope.id}`);
  } catch (error) {
    console.error(`Scope synthesis failed for job ${aiJobId}:`, error);
    
    await storage.updateTakeoffAiJob(aiJobId, {
      status: 'failed',
      completedAt: new Date(),
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}

async function runAIExtraction(payload: { from: string; subject: string; date: string; body: string; attachments?: string; imageBase64?: string; imageMimeType?: string; images?: Array<{ base64: string; mimeType: string }> }): Promise<AIResult> {
  if (!process.env.AI_INTEGRATIONS_OPENAI_API_KEY || !process.env.AI_INTEGRATIONS_OPENAI_BASE_URL) {
    console.log("OpenAI credentials not configured - using fallback extraction");
    return createFallbackResult(payload);
  }

  try {
    // Build messages - use vision if image is provided
    const promptText = await createUserPrompt(payload);
    const userContent: Array<{ type: string; text?: string; image_url?: { url: string; detail: string } }> = [
      { type: "text", text: promptText }
    ];

    // Add multiple page images for vision if available (preferred)
    if (payload.images && payload.images.length > 0) {
      for (let i = 0; i < payload.images.length; i++) {
        const img = payload.images[i];
        userContent.push({
          type: "image_url",
          image_url: {
            url: `data:${img.mimeType};base64,${img.base64}`,
            detail: "high"
          }
        });
        console.log(`Added PDF page ${i + 1} to AI vision request`);
      }
    }
    // Fallback: single image (legacy)
    else if (payload.imageBase64 && payload.imageMimeType) {
      userContent.push({
        type: "image_url",
        image_url: {
          url: `data:${payload.imageMimeType};base64,${payload.imageBase64}`,
          detail: "high"
        }
      });
    }

    const response = await openai.chat.completions.create({
      model: "gpt-4o",  // Upgraded to GPT-4o for better vision and accuracy
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userContent as any },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 4096,  // Increased for more detailed line items
    });

    const rawOutput = response.choices[0]?.message?.content || "{}";
    
    try {
      const parsed = JSON.parse(rawOutput);
      const validated = aiResultSchema.parse(parsed);
      // Normalize line item quantities and calculate unit prices
      validated.lineItems = normalizeLineItemQuantities(validated.lineItems);
      return validated;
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

// Post-process line items to ensure quantity and unitPrice are correctly calculated
function normalizeLineItemQuantities(lineItems: Array<{ description: string; quantity?: number; unitPrice?: number; amount: number; category?: string; accountCode?: string }>): Array<{ description: string; quantity: number; unitPrice: number; amount: number; category?: string; accountCode?: string }> {
  return lineItems.map(item => {
    let quantity = item.quantity ?? 1;
    let unitPrice = item.unitPrice;
    const amount = item.amount;
    
    // Try to extract quantity from description if not provided or is 1
    if (quantity === 1 && !item.unitPrice) {
      // Pattern: "2 x Base Coat" or "3x Compound" at start
      const qtyMatch = item.description.match(/^(\d+(?:\.\d+)?)\s*[xX×]\s*/);
      if (qtyMatch) {
        quantity = parseFloat(qtyMatch[1]);
      }
      // Pattern: "Qty: 5" or "Quantity: 10" anywhere
      const qtyLabelMatch = item.description.match(/(?:qty|quantity)[:\s]*(\d+(?:\.\d+)?)/i);
      if (qtyLabelMatch) {
        quantity = parseFloat(qtyLabelMatch[1]);
      }
      // Pattern: ends with number indicating quantity (e.g., "Base Coat 20kg Bag 2")
      const endQtyMatch = item.description.match(/\s+(\d+)\s*$/);
      if (endQtyMatch && parseInt(endQtyMatch[1]) <= 100) { // Reasonable quantity limit
        quantity = parseInt(endQtyMatch[1]);
      }
    }
    
    // Calculate unitPrice if not provided
    if (!unitPrice && quantity > 0) {
      unitPrice = amount / quantity;
    }
    
    // Round unitPrice to 2 decimal places
    unitPrice = Math.round((unitPrice ?? amount) * 100) / 100;
    
    return {
      ...item,
      quantity,
      unitPrice,
      amount,
    };
  });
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

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB limit
  },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'));
    }
  },
});

// Configure multer for CSV import uploads
const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit for CSV
  },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'));
    }
  },
});

// Configure multer for general asset uploads (images, logos, etc)
const assetUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit for images
  },
  fileFilter: (_req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files (JPEG, PNG, GIF, WebP, SVG) are allowed'));
    }
  },
});

// Seed default roles if they don't exist
async function seedDefaultRoles(): Promise<void> {
  const defaultRoles = [
    {
      name: "admin",
      description: "Full access to everything",
      permissions: ["*"],
    },
    {
      name: "manager",
      description: "Can approve any amount, manage settings",
      permissions: ["approve:*", "settings:manage", "reports:view", "invoices:view", "users:view"],
    },
    {
      name: "reviewer",
      description: "Can view and approve up to their limit",
      permissions: ["approve:limited", "invoices:view", "reports:view"],
    },
    {
      name: "viewer",
      description: "Read-only access",
      permissions: ["invoices:view", "reports:view"],
    },
  ];

  for (const role of defaultRoles) {
    const existing = await storage.getRoleByName(role.name);
    if (!existing) {
      await storage.createRole(role);
      console.log(`[Roles] Created default role: ${role.name}`);
    }
  }
}

// Middleware to require financial access (role-based access control for financial endpoints)
const requireFinancialAccess = (req: any, res: any, next: any) => {
  // Check if user is authenticated
  if (!req.session?.userId) {
    return res.status(401).json({ message: "Unauthorized - please log in" });
  }

  // Check if user has permission to access financial data
  const allowedRoles = ["project_manager", "admin", "director"];
  const userRole = req.session?.role;

  if (!allowedRoles.includes(userRole)) {
    return res.status(403).json({ message: "Access denied - insufficient permissions" });
  }

  // User has permission, proceed to next middleware/handler
  next();
};

// Store app version (updated on each server restart)
const APP_VERSION = Date.now().toString();

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Version endpoint for client version checking
  app.get("/api/version", (req, res) => {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate");
    res.json({ version: APP_VERSION });
  });
  
  // Setup authentication (MUST be before other routes)
  await setupAuth(app);
  registerAuthRoutes(app);
  
  // Initialize WebSocket for real-time updates
  const sessionStore = getSessionStore();
  realtimeService.initialize(httpServer, sessionStore);
  console.log("[Server] Real-time WebSocket service initialized");
  
  // Email/Password Login Endpoint
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      
      if (!email || !password) {
        return res.status(400).json({ error: "Email and password are required" });
      }
      
      // Find user by email
      const [user] = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
      
      if (!user) {
        return res.status(401).json({ error: "Invalid email or password" });
      }
      
      if (!user.password) {
        return res.status(401).json({ error: "This account uses a different login method" });
      }
      
      // Verify password
      const isValid = await bcrypt.compare(password, user.password);
      
      if (!isValid) {
        return res.status(401).json({ error: "Invalid email or password" });
      }
      
      // Create session
      const sessionUser = {
        claims: {
          sub: user.id,
          email: user.email,
          first_name: user.firstName,
          last_name: user.lastName,
          profile_image_url: user.profileImageUrl,
        },
        expires_at: Math.floor(Date.now() / 1000) + (7 * 24 * 60 * 60), // 1 week
      };
      
      req.login(sessionUser, (err) => {
        if (err) {
          console.error("[Auth] Login error:", err);
          return res.status(500).json({ error: "Login failed" });
        }
        
        res.json({
          success: true,
          user: {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role,
          },
        });
      });
    } catch (error) {
      console.error("[Auth] Login error:", error);
      res.status(500).json({ error: "Login failed" });
    }
  });

  // Forgot Password Endpoint
  app.post("/api/auth/forgot-password", async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }
      
      // Find user by email
      const [user] = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
      
      // Always return success to prevent email enumeration
      if (!user) {
        console.log(`[Auth] Password reset requested for non-existent email: ${email}`);
        return res.json({ success: true, message: "If an account exists, a password reset email will be sent" });
      }
      
      // Generate a secure token
      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour expiry
      
      // Delete any existing tokens for this user
      await db.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, user.id));
      
      // Create new reset token
      await db.insert(passwordResetTokens).values({
        userId: user.id,
        token,
        expiresAt,
      });
      
      // Get the app URL from request
      const protocol = req.headers['x-forwarded-proto'] || 'https';
      const host = req.headers.host || 'localhost:5000';
      const resetUrl = `${protocol}://${host}/reset-password?token=${token}`;
      
      // Send reset email via Outlook
      const emailResult = await outlook.sendEmail({
        to: [email],
        subject: "Reset Your CrewIQ Password",
        body: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #10b981;">Reset Your Password</h2>
            <p>Hi ${user.firstName || 'there'},</p>
            <p>We received a request to reset your CrewIQ password. Click the button below to create a new password:</p>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${resetUrl}" style="background-color: #10b981; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">Reset Password</a>
            </div>
            <p>If the button doesn't work, copy and paste this link into your browser:</p>
            <p style="color: #666; word-break: break-all;">${resetUrl}</p>
            <p style="color: #999; font-size: 12px; margin-top: 30px;">This link will expire in 1 hour. If you didn't request a password reset, you can safely ignore this email.</p>
            <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
            <p style="color: #999; font-size: 12px;">CrewIQ - Smart Construction Management</p>
          </div>
        `,
        isHtml: true,
      });
      
      if (!emailResult.success) {
        console.error("[Auth] Failed to send password reset email:", emailResult.error);
        return res.status(500).json({ error: "Failed to send reset email. Please try again." });
      }
      
      console.log(`[Auth] Password reset email sent to: ${email}`);
      res.json({ success: true, message: "If an account exists, a password reset email will be sent" });
    } catch (error) {
      console.error("[Auth] Forgot password error:", error);
      res.status(500).json({ error: "Failed to process password reset request" });
    }
  });

  // Validate Reset Token Endpoint
  app.get("/api/auth/validate-reset-token", async (req, res) => {
    try {
      const { token } = req.query;
      
      if (!token || typeof token !== 'string') {
        return res.json({ valid: false });
      }
      
      const [resetToken] = await db.select().from(passwordResetTokens)
        .where(eq(passwordResetTokens.token, token))
        .limit(1);
      
      if (!resetToken) {
        return res.json({ valid: false });
      }
      
      // Check if token is expired
      if (new Date() > resetToken.expiresAt) {
        return res.json({ valid: false });
      }
      
      // Check if token was already used
      if (resetToken.usedAt) {
        return res.json({ valid: false });
      }
      
      res.json({ valid: true });
    } catch (error) {
      console.error("[Auth] Validate token error:", error);
      res.json({ valid: false });
    }
  });

  // Reset Password Endpoint
  app.post("/api/auth/reset-password", async (req, res) => {
    try {
      const { token, password } = req.body;
      
      if (!token || !password) {
        return res.status(400).json({ error: "Token and password are required" });
      }
      
      if (password.length < 8) {
        return res.status(400).json({ error: "Password must be at least 8 characters" });
      }
      
      // Find the token
      const [resetToken] = await db.select().from(passwordResetTokens)
        .where(eq(passwordResetTokens.token, token))
        .limit(1);
      
      if (!resetToken) {
        return res.status(400).json({ error: "Invalid or expired reset link" });
      }
      
      // Check if token is expired
      if (new Date() > resetToken.expiresAt) {
        return res.status(400).json({ error: "Reset link has expired. Please request a new one." });
      }
      
      // Check if token was already used
      if (resetToken.usedAt) {
        return res.status(400).json({ error: "This reset link has already been used" });
      }
      
      // Hash the new password
      const hashedPassword = await bcrypt.hash(password, 10);
      
      // Update the user's password
      await db.update(users).set({ 
        password: hashedPassword,
        updatedAt: new Date(),
      }).where(eq(users.id, resetToken.userId));
      
      // Mark token as used
      await db.update(passwordResetTokens).set({ 
        usedAt: new Date(),
      }).where(eq(passwordResetTokens.id, resetToken.id));
      
      console.log(`[Auth] Password reset successful for user: ${resetToken.userId}`);
      res.json({ success: true, message: "Password reset successful" });
    } catch (error) {
      console.error("[Auth] Reset password error:", error);
      res.status(500).json({ error: "Failed to reset password" });
    }
  });
  
  // Seed admin user with password from environment variables
  const adminEmail = process.env.ADMIN_EMAIL || "dpsplastering@outlook.com";
  const adminPassword = process.env.ADMIN_PASSWORD;
  
  if (adminPassword) {
    const [existingAdmin] = await db.select().from(users).where(eq(users.email, adminEmail)).limit(1);
    
    if (!existingAdmin) {
      const hashedPassword = await bcrypt.hash(adminPassword, 10);
      await db.insert(users).values({
        id: `admin-${Date.now()}`,
        email: adminEmail,
        password: hashedPassword,
        firstName: "DPS",
        lastName: "Plastering",
        role: "director",
      });
      console.log(`[Auth] Created admin user: ${adminEmail}`);
    } else if (!existingAdmin.password) {
      // Update existing user with password
      const hashedPassword = await bcrypt.hash(adminPassword, 10);
      await db.update(users).set({ 
        password: hashedPassword,
        role: "director",
      }).where(eq(users.email, adminEmail));
      console.log(`[Auth] Updated admin user with password: ${adminEmail}`);
    }
  }
  
  // Seed default roles on startup
  await seedDefaultRoles();
  console.log("[Roles] Default roles seeded successfully");
  
  // Seed default notification settings if none exist
  const existingNotificationSettings = await storage.getNotificationSettings();
  if (!existingNotificationSettings) {
    await storage.createOrUpdateNotificationSettings({
      invoicePendingEnabled: true,
      syncFailedEnabled: true,
      duplicateDetectedEnabled: true,
      approvalRequiredEnabled: true,
      dailyDigestEnabled: false,
    });
    console.log("[Notifications] Default notification settings seeded successfully");
  }
  
  // Seed default task templates if none exist
  const existingTemplates = await storage.getJobTaskTemplates(false);
  if (existingTemplates.length === 0) {
    const defaultTemplates = [
      { name: "Battens", taskType: "Battens", estimatedDays: 1, sortOrder: 0, isActive: true },
      { name: "Hanging", taskType: "Hanging", estimatedDays: 2, sortOrder: 1, isActive: true },
      { name: "Trowelling", taskType: "Trowelling", estimatedDays: 2, sortOrder: 2, isActive: true },
      { name: "Sanding", taskType: "Trowelling", estimatedDays: 1, sortOrder: 3, isActive: true },
      { name: "Cornices", taskType: "Cornices", estimatedDays: 1, sortOrder: 4, isActive: true },
      { name: "Insulation", taskType: "Insulation", estimatedDays: 1, sortOrder: 5, isActive: true },
    ];
    for (const template of defaultTemplates) {
      await storage.createJobTaskTemplate(template);
    }
    console.log("[TaskTemplates] Default task templates seeded successfully");
  }
  
  // Register object storage routes for file uploads
  registerObjectStorageRoutes(app);
  
  // General file upload endpoint (for logos, assets, etc.)
  app.post("/api/upload", assetUpload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const file = req.file;
      const base64Content = file.buffer.toString('base64');
      
      // Save to object storage in public assets folder
      const privateDir = process.env.PRIVATE_OBJECT_DIR || "";
      const timestamp = Date.now();
      const sanitizedName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, "_");
      const objectName = `assets/${timestamp}-${sanitizedName}`;
      
      // Import object storage client
      const { objectStorageClient } = await import("./replit_integrations/object_storage/objectStorage");
      
      // Parse the full path
      const fullPath = `${privateDir}/${objectName}`;
      const parts = fullPath.split("/").filter(Boolean);
      const bucketName = parts[0];
      const objectNameParsed = parts.slice(1).join("/");
      
      // Convert base64 to buffer and upload
      const buffer = Buffer.from(base64Content, "base64");
      const bucket = objectStorageClient.bucket(bucketName);
      const storageFile = bucket.file(objectNameParsed);
      
      await storageFile.save(buffer, {
        contentType: file.mimetype,
        metadata: {
          originalName: file.originalname,
          uploadedAt: new Date().toISOString(),
        },
      });
      
      // Return the URL path that can be used to access the file
      const url = `/objects/${objectName}`;
      
      res.json({ 
        success: true,
        url,
        path: url,
        fileName: file.originalname,
        contentType: file.mimetype,
        size: file.size 
      });
    } catch (error) {
      console.error("Error uploading file:", error);
      res.status(500).json({ error: "Failed to upload file" });
    }
  });

  // Manual invoice upload endpoint
  app.post("/api/invoices/upload", requireFinancialAccess, upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const file = req.file;
      const base64Content = file.buffer.toString('base64');
      
      // Extract pre-selected job and vendor from form data - validate IDs server-side
      let preSelectedJobId: string | null = req.body?.preSelectedJobId || null;
      let preSelectedJobName: string | null = null;
      let preSelectedVendorId: string | null = req.body?.preSelectedVendorId || null;
      let preSelectedVendorName: string | null = null;
      
      // Validate preSelectedJobId against database and derive name server-side
      if (preSelectedJobId) {
        const [job] = await db.select({ name: jobtreadJobs.name })
          .from(jobtreadJobs)
          .where(eq(jobtreadJobs.jobtreadId, preSelectedJobId));
        if (job) {
          preSelectedJobName = job.name;
        } else {
          console.warn(`Pre-selected job ID ${preSelectedJobId} not found, ignoring`);
          preSelectedJobId = null;
        }
      }
      
      // Validate preSelectedVendorId against database and derive name server-side
      if (preSelectedVendorId) {
        const [vendor] = await db.select({ name: jobtreadVendors.name })
          .from(jobtreadVendors)
          .where(eq(jobtreadVendors.jobtreadId, preSelectedVendorId));
        if (vendor) {
          preSelectedVendorName = vendor.name;
        } else {
          console.warn(`Pre-selected vendor ID ${preSelectedVendorId} not found, ignoring`);
          preSelectedVendorId = null;
        }
      }

      await storage.createAuditLog({
        eventType: "manual_upload_started",
        payload: { 
          fileName: file.originalname, 
          size: file.size,
          preSelectedJobId,
          preSelectedVendorId,
        },
      });

      // Save to object storage
      let attachmentPath: string | null = null;
      let attachmentName: string | null = null;
      let attachmentContentType: string | null = null;

      try {
        const result = await saveEmailAttachment({
          name: file.originalname,
          contentType: file.mimetype || 'application/pdf',
          contentBytes: base64Content,
        });
        attachmentPath = result.objectPath;
        attachmentName = result.fileName;
        attachmentContentType = result.contentType;
      } catch (attachmentError) {
        console.error("Error saving manual upload attachment:", attachmentError);
      }

      // Extract text from PDF
      let pdfTextContent = '';
      try {
        pdfTextContent = await extractPdfText(base64Content);
      } catch (error) {
        console.error("Error extracting PDF text:", error);
      }

      // Convert PDF to images for vision analysis (all pages)
      const pdfImages = await convertPdfToImages(base64Content);
      console.log(`Manual upload: Converted ${pdfImages.length} PDF pages for vision analysis`);

      // Build attachment text for AI
      const attachmentText = [
        `[Manual Upload: ${file.originalname} (${file.mimetype}, ${Math.round(file.size / 1024)}KB)]`,
        pdfImages.length > 0 ? `[PDF converted to ${pdfImages.length} page images for AI vision analysis]` : '',
        pdfTextContent ? `[PDF text extracted - ${pdfTextContent.length} characters]` : '',
        pdfTextContent ? '--- BEGIN PDF TEXT (ALL PAGES) ---' : '',
        pdfTextContent ? pdfTextContent.slice(0, 15000) : '',
        pdfTextContent && pdfTextContent.length > 15000 ? '[... text truncated, extract line items from above ...]' : '',
        pdfTextContent ? '--- END PDF TEXT ---' : '',
      ].filter(Boolean).join('\n\n');

      // Create payload for AI extraction
      const payload = {
        from: 'manual-upload@dpsplastering.com.au',
        subject: `Manual Upload: ${file.originalname}`,
        date: new Date().toISOString(),
        body: 'This invoice was manually uploaded.',
        attachments: attachmentText,
        images: pdfImages.length > 0 ? pdfImages : undefined,
      };

      // Run AI extraction
      let aiResult = await runAIExtraction(payload);

      // Apply vendor aliases first (normalize vendor names)
      const vendorAliasResult = await applyVendorAlias(aiResult);
      aiResult = vendorAliasResult.updatedResult;

      // Apply vendor rules
      const vendorRuleResult = await applyVendorRule(aiResult);
      aiResult = vendorRuleResult.updatedResult;

      // Apply business rules
      const flags = applyBusinessRules(aiResult);
      const isDraft = flags.length > 0;

      // Check if uploader is a field worker for reimbursement linking
      let uploadedByEmployeeId: number | null = null;
      let uploadingEmployee: Employee | null = null;
      
      try {
        const sessionUserId = req.session?.userId;
        if (sessionUserId) {
          const [dbUser] = await db.select().from(users).where(eq(users.id, sessionUserId));
          if (dbUser) {
            const allEmployees = await storage.getEmployees();
            const employee = allEmployees.find(e => e.email?.toLowerCase() === dbUser.email?.toLowerCase());
            if (employee && employee.role === "field_worker") {
              uploadedByEmployeeId = employee.id;
              uploadingEmployee = employee;
            }
          }
        }
      } catch (employeeLookupError) {
        console.error("Error looking up employee for upload:", employeeLookupError);
      }

      // Determine final job/vendor values - pre-selected overrides AI extraction
      const finalJobId = preSelectedJobId || aiResult.job.jobId;
      const finalJobName = preSelectedJobName || aiResult.job.jobName;
      const finalJobMatchReason = preSelectedJobId ? "Pre-assigned during upload" : aiResult.job.matchReason;
      const finalJobConfidence = preSelectedJobId ? 1.0 : aiResult.job.confidence;
      const finalVendorName = preSelectedVendorName || aiResult.vendor.name;
      const finalVendorId = preSelectedVendorId || aiResult.vendor.id || null;

      // Create processed email record
      const processedEmail = await storage.createProcessedEmail({
        fromEmail: 'manual-upload@dpsplastering.com.au',
        subject: `Manual Upload: ${file.originalname}`,
        receivedAt: new Date(),
        body: 'This invoice was manually uploaded.',
        attachmentsText: attachmentText,
        documentType: aiResult.documentType,
        vendorName: finalVendorName,
        vendorEmail: aiResult.vendor.email,
        vendorConfidence: preSelectedVendorId ? 1.0 : aiResult.vendor.confidence,
        jobId: finalJobId,
        jobName: finalJobName,
        jobMatchReason: finalJobMatchReason,
        jobConfidence: finalJobConfidence,
        jobtreadVendorId: finalVendorId,
        extractedJobAddress: aiResult.extractedReferences?.deliveryAddress || null,
        extractedReferences: aiResult.extractedReferences || null,
        invoiceNumber: aiResult.invoice.invoiceNumber,
        invoiceDate: aiResult.invoice.invoiceDate,
        dueDate: aiResult.invoice.dueDate,
        subtotal: aiResult.invoice.subtotal,
        gst: aiResult.invoice.gst,
        total: aiResult.invoice.total,
        currency: aiResult.invoice.currency,
        lineItems: aiResult.lineItems,
        riskFlags: flags.length > 0 ? flags : aiResult.riskFlags,
        overallConfidence: aiResult.overallConfidence,
        aiSummary: aiResult.summary,
        status: isDraft ? "draft" : "pending",
        isDraft,
        jobtreadResponse: null,
        attachmentPath,
        attachmentName,
        attachmentContentType,
        fieldConfidences: aiResult.fieldConfidences || null,
        isManualUpload: true,
        uploadedByEmployeeId,
      });

      // Create reimbursement record if uploader is a field worker
      if (uploadingEmployee) {
        try {
          const invoiceDescription = aiResult.vendor.name 
            ? `Invoice: ${aiResult.vendor.name} - ${aiResult.invoice.invoiceNumber || file.originalname}`
            : `Invoice: ${file.originalname}`;
          
          await storage.createReimbursement({
            employeeId: uploadingEmployee.id,
            description: invoiceDescription,
            category: "materials",
            amount: aiResult.invoice.total || 0,
            receiptPath: attachmentPath,
            receiptDate: new Date(),
            jobId: finalJobId,
            jobName: finalJobName,
            invoiceId: processedEmail.id,
            status: "pending",
          });
          
          console.log(`Created reimbursement for field worker ${uploadingEmployee.firstName} ${uploadingEmployee.lastName} for invoice ${processedEmail.id}`);
        } catch (reimbursementError) {
          console.error("Error creating reimbursement for field worker upload:", reimbursementError);
        }
      }

      await storage.createAuditLog({
        eventType: "manual_upload_completed",
        payload: { 
          emailId: processedEmail.id,
          fileName: file.originalname,
          vendorName: aiResult.vendor.name,
          total: aiResult.invoice.total,
          confidence: aiResult.overallConfidence,
        },
      });

      // Check and send email notifications for new invoice
      try {
        await notificationService.checkAndSendInvoiceNotifications(processedEmail.id);
      } catch (notifError) {
        console.error("Error sending invoice notification:", notifError);
      }

      res.json({
        success: true,
        emailId: processedEmail.id,
        vendorName: finalVendorName,
        vendorId: finalVendorId,
        invoiceNumber: aiResult.invoice.invoiceNumber,
        invoiceDate: aiResult.invoice.invoiceDate,
        dueDate: aiResult.invoice.dueDate,
        total: aiResult.invoice.total,
        subtotal: aiResult.invoice.subtotal,
        gst: aiResult.invoice.gst,
        jobId: finalJobId,
        jobName: finalJobName,
        jobMatchReason: finalJobMatchReason,
        jobConfidence: finalJobConfidence,
        confidence: aiResult.overallConfidence,
        lineItems: aiResult.lineItems,
        riskFlags: flags.length > 0 ? flags : aiResult.riskFlags,
        flags,
        preAssigned: !!(preSelectedJobId || preSelectedVendorId),
      });
    } catch (error) {
      console.error("Error processing manual upload:", error);
      await storage.createAuditLog({
        eventType: "manual_upload_failed",
        payload: { error: String(error) },
      });
      res.status(500).json({ error: "Failed to process uploaded invoice" });
    }
  });

  // Manual expense recording endpoint (for multi-job invoices)
  app.post("/api/expenses/manual", requireFinancialAccess, upload.single('file'), async (req, res) => {
    try {
      const { 
        jobId, 
        jobName, 
        vendorId, 
        vendorName, 
        description, 
        billNumber, 
        dateOption, 
        template, 
        status: requestedStatus,
        lineItems: lineItemsJson,
        subtotal,
        gst,
        total,
      } = req.body;

      if (!jobId || !vendorId) {
        return res.status(400).json({ error: "Job and Vendor are required" });
      }

      // Parse line items
      let lineItems: Array<{
        id: string;
        description: string;
        amount: number;
        tax: number;
        gst: number;
        total: number;
        jobId?: string;
        jobName?: string;
      }> = [];
      
      try {
        lineItems = JSON.parse(lineItemsJson || '[]');
      } catch (e) {
        console.error("Error parsing line items:", e);
      }

      // Calculate date based on option
      let invoiceDate = new Date().toISOString();
      if (dateOption === 'yesterday') {
        const d = new Date();
        d.setDate(d.getDate() - 1);
        invoiceDate = d.toISOString();
      } else if (dateOption === 'last-week') {
        const d = new Date();
        d.setDate(d.getDate() - 7);
        invoiceDate = d.toISOString();
      }

      // Save attachment if provided
      let attachmentPath: string | null = null;
      let attachmentName: string | null = null;
      let attachmentContentType: string | null = null;

      if (req.file) {
        const file = req.file;
        const base64Content = file.buffer.toString('base64');
        
        try {
          const result = await saveEmailAttachment({
            name: file.originalname,
            contentType: file.mimetype || 'application/pdf',
            contentBytes: base64Content,
          });
          attachmentPath = result.objectPath;
          attachmentName = result.fileName;
          attachmentContentType = result.contentType;
        } catch (attachmentError) {
          console.error("Error saving manual expense attachment:", attachmentError);
        }
      }

      // Determine status
      const finalStatus = requestedStatus === 'paid' ? 'approved' : 
                         requestedStatus === 'approved' ? 'approved' : 'draft';

      // Create the processed email record with line items that include job assignments
      const processedEmail = await storage.createProcessedEmail({
        fromEmail: 'manual-entry@crewiq.app',
        subject: `Manual Expense: ${description || vendorName}`,
        receivedAt: new Date(),
        vendorName: vendorName || 'Unknown Vendor',
        jobtreadVendorId: vendorId,
        invoiceNumber: billNumber || `EXP-${Date.now()}`,
        invoiceDate: invoiceDate,
        total: parseFloat(total) || 0,
        subtotal: parseFloat(subtotal) || 0,
        gst: parseFloat(gst) || 0,
        jobId: jobId,
        jobName: jobName,
        overallConfidence: 100, // Manual entry = high confidence
        status: finalStatus,
        isDraft: finalStatus === 'draft',
        lineItems: lineItems.map(item => ({
          description: item.description,
          amount: item.amount || item.total,
          quantity: 1,
          unitPrice: item.amount || item.total,
          jobId: item.jobId || jobId, // Store job assignment per line item
          jobName: item.jobName || jobName,
        })),
        attachmentPath,
        attachmentName,
        attachmentContentType,
        isManualUpload: true,
      });

      // Collect all unique jobs from line items for budget recalculation
      const jobsToRecalculate = new Set<string>();
      if (jobId) jobsToRecalculate.add(jobId);
      
      for (const item of lineItems) {
        if (item.jobId) {
          jobsToRecalculate.add(item.jobId);
        }
      }

      // Recalculate budget actuals for all affected jobs if approved
      if (finalStatus === 'approved') {
        for (const affectedJobId of jobsToRecalculate) {
          try {
            await recalculateBudgetActuals(affectedJobId);
          } catch (budgetError) {
            console.error(`Error recalculating budget actuals for job ${affectedJobId}:`, budgetError);
          }
        }
      }

      await storage.createAuditLog({
        eventType: "manual_expense_created",
        payload: { 
          emailId: processedEmail.id,
          vendorName,
          total: parseFloat(total) || 0,
          status: finalStatus,
          lineItemCount: lineItems.length,
        },
      });

      res.json({
        success: true,
        emailId: processedEmail.id,
        status: finalStatus,
      });
    } catch (error) {
      console.error("Error creating manual expense:", error);
      res.status(500).json({ error: "Failed to create expense" });
    }
  });
  
  // Get dashboard stats
  app.get("/api/stats", requireFinancialAccess, async (req, res) => {
    try {
      const stats = await storage.getStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching stats:", error);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  // Spending Reports API
  app.get("/api/reports/by-vendor", requireFinancialAccess, async (req, res) => {
    try {
      const startDate = req.query.startDate as string;
      const endDate = req.query.endDate as string;
      const status = req.query.status as string | undefined;
      
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate and endDate are required" });
      }
      
      const data = await storage.getSpendingByVendor(startDate, endDate, status);
      const total = data.reduce((sum, item) => sum + item.total, 0);
      const count = data.reduce((sum, item) => sum + item.count, 0);
      
      res.json({ data, total, count });
    } catch (error) {
      console.error("Error fetching spending by vendor:", error);
      res.status(500).json({ error: "Failed to fetch spending report" });
    }
  });

  app.get("/api/reports/by-job", requireFinancialAccess, async (req, res) => {
    try {
      const startDate = req.query.startDate as string;
      const endDate = req.query.endDate as string;
      const status = req.query.status as string | undefined;
      
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate and endDate are required" });
      }
      
      const data = await storage.getSpendingByJob(startDate, endDate, status);
      const total = data.reduce((sum, item) => sum + item.total, 0);
      const count = data.reduce((sum, item) => sum + item.count, 0);
      
      res.json({ data, total, count });
    } catch (error) {
      console.error("Error fetching spending by job:", error);
      res.status(500).json({ error: "Failed to fetch spending report" });
    }
  });

  app.get("/api/reports/by-month", requireFinancialAccess, async (req, res) => {
    try {
      const startDate = req.query.startDate as string;
      const endDate = req.query.endDate as string;
      const status = req.query.status as string | undefined;
      
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate and endDate are required" });
      }
      
      const data = await storage.getSpendingByMonth(startDate, endDate, status);
      const total = data.reduce((sum, item) => sum + item.total, 0);
      const count = data.reduce((sum, item) => sum + item.count, 0);
      
      res.json({ data, total, count });
    } catch (error) {
      console.error("Error fetching spending by month:", error);
      res.status(500).json({ error: "Failed to fetch spending report" });
    }
  });

  // Get invoices grouped by aging bucket
  app.get("/api/invoices/aging", requireFinancialAccess, async (req, res) => {
    try {
      const status = req.query.status as string | undefined;
      const result = await storage.getInvoicesByAging(status);
      res.json(result);
    } catch (error) {
      console.error("Error fetching invoice aging:", error);
      res.status(500).json({ error: "Failed to fetch invoice aging data" });
    }
  });

  // Helper function to escape CSV values
  function escapeCSVValue(value: string | number | null | undefined): string {
    if (value === null || value === undefined) return '';
    const str = String(value);
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  // Helper function to format dates for CSV
  function formatDateForCSV(dateStr: string | null | undefined): string {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      return date.toLocaleDateString('en-AU', { 
        year: 'numeric', 
        month: '2-digit', 
        day: '2-digit' 
      });
    } catch {
      return dateStr;
    }
  }

  // Helper function to format amounts for CSV
  function formatAmountForCSV(amount: number | null | undefined): string {
    if (amount === null || amount === undefined) return '';
    return amount.toFixed(2);
  }

  // Export invoices as CSV
  app.get("/api/invoices/export", requireFinancialAccess, async (req, res) => {
    try {
      const format = req.query.format as string || 'csv';
      const status = req.query.status as string | undefined;
      
      if (format !== 'csv') {
        return res.status(400).json({ error: "Only CSV format is supported" });
      }

      let emails = await storage.getProcessedEmails();
      
      if (status && status !== "all") {
        if (status === "pending") {
          emails = emails.filter(e => e.status === "pending" || e.status === "draft");
        } else {
          emails = emails.filter(e => e.status === status);
        }
      }

      const headers = [
        'Invoice Number',
        'Vendor',
        'Amount (Subtotal)',
        'GST',
        'Total',
        'Invoice Date',
        'Due Date',
        'Job',
        'Status',
        'Created At'
      ];

      const rows = emails.map(email => [
        escapeCSVValue(email.invoiceNumber),
        escapeCSVValue(email.vendorName),
        formatAmountForCSV(email.subtotal),
        formatAmountForCSV(email.gst),
        formatAmountForCSV(email.total),
        formatDateForCSV(email.invoiceDate),
        formatDateForCSV(email.dueDate),
        escapeCSVValue(email.jobName),
        escapeCSVValue(email.status),
        formatDateForCSV(email.createdAt?.toISOString())
      ]);

      const csvContent = [
        headers.join(','),
        ...rows.map(row => row.join(','))
      ].join('\n');

      const filename = `invoices-export-${new Date().toISOString().split('T')[0]}.csv`;
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(csvContent);
    } catch (error) {
      console.error("Error exporting invoices:", error);
      res.status(500).json({ error: "Failed to export invoices" });
    }
  });

  // Export reports as CSV
  app.get("/api/reports/export", requireFinancialAccess, async (req, res) => {
    try {
      const reportType = req.query.type as string;
      const startDate = req.query.startDate as string;
      const endDate = req.query.endDate as string;
      const status = req.query.status as string | undefined;

      if (!reportType || !startDate || !endDate) {
        return res.status(400).json({ error: "type, startDate, and endDate are required" });
      }

      let headers: string[];
      let rows: string[][];

      if (reportType === 'vendor') {
        const data = await storage.getSpendingByVendor(startDate, endDate, status);
        headers = ['Vendor', 'Invoice Count', 'Total Amount'];
        rows = data.map(item => [
          escapeCSVValue(item.vendorName),
          String(item.count),
          formatAmountForCSV(item.total)
        ]);
      } else if (reportType === 'job') {
        const data = await storage.getSpendingByJob(startDate, endDate, status);
        headers = ['Job', 'Invoice Count', 'Total Amount'];
        rows = data.map(item => [
          escapeCSVValue(item.jobName),
          String(item.count),
          formatAmountForCSV(item.total)
        ]);
      } else if (reportType === 'month') {
        const data = await storage.getSpendingByMonth(startDate, endDate, status);
        headers = ['Month', 'Invoice Count', 'Total Amount'];
        rows = data.map(item => [
          escapeCSVValue(item.month),
          String(item.count),
          formatAmountForCSV(item.total)
        ]);
      } else {
        return res.status(400).json({ error: "Invalid report type. Use: vendor, job, or month" });
      }

      const csvContent = [
        headers.join(','),
        ...rows.map(row => row.join(','))
      ].join('\n');

      const filename = `report-${reportType}-${new Date().toISOString().split('T')[0]}.csv`;
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(csvContent);
    } catch (error) {
      console.error("Error exporting report:", error);
      res.status(500).json({ error: "Failed to export report" });
    }
  });

  // Get all processed emails - supports filtering by status
  app.get("/api/emails", async (req, res) => {
    try {
      // Role-based access: Only admin, director, project_manager can see invoices
      const sessionUserId = req.session?.userId;
      
      if (sessionUserId) {
        const [dbUser] = await db.select().from(users).where(eq(users.id, sessionUserId));
        if (dbUser) {
          const allEmployees = await storage.getEmployees();
          const employee = allEmployees.find(e => e.email?.toLowerCase() === dbUser.email?.toLowerCase());
          if (employee && employee.role === "field_worker") {
            return res.json([]); // Field workers don't see invoice emails
          }
        }
      }
      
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

  // Configure multer for attachment uploads (allows more file types)
  const attachmentUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 25 * 1024 * 1024, // 25MB limit
    },
    fileFilter: (_req, file, cb) => {
      const allowedMimes = [
        'application/pdf',
        'image/jpeg',
        'image/png',
        'image/gif',
        'image/webp',
        'image/heic',
        'image/heif',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'text/plain',
        'text/csv',
      ];
      if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error('File type not allowed. Allowed: PDF, images, Word, Excel, CSV, text files.'));
      }
    },
  });

  // Get attachments for an invoice
  app.get("/api/emails/:id/attachments", async (req, res) => {
    try {
      const emailId = parseInt(req.params.id);
      const email = await storage.getProcessedEmailById(emailId);
      if (!email) {
        return res.status(404).json({ error: "Email not found" });
      }
      const attachments = await storage.getAttachmentsByEmailId(emailId);
      res.json(attachments);
    } catch (error) {
      console.error("Error fetching attachments:", error);
      res.status(500).json({ error: "Failed to fetch attachments" });
    }
  });

  // Upload attachment to an invoice
  app.post("/api/emails/:id/attachments", attachmentUpload.single('file'), async (req, res) => {
    try {
      const emailId = parseInt(req.params.id);
      const email = await storage.getProcessedEmailById(emailId);
      if (!email) {
        return res.status(404).json({ error: "Email not found" });
      }

      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      // Save to object storage
      const saveResult = await saveEmailAttachment({
        name: file.originalname,
        contentType: file.mimetype,
        contentBytes: file.buffer.toString('base64'),
      }, emailId);

      // Create database record
      const attachment = await storage.createAttachment({
        emailId,
        fileName: file.originalname,
        filePath: saveResult.objectPath,
        fileType: file.mimetype,
        fileSize: file.size,
        uploadedBy: req.session?.userId || null,
      });

      await storage.createAuditLog({
        eventType: "attachment_uploaded",
        payload: {
          attachmentId: attachment.id,
          emailId,
          fileName: file.originalname,
          fileSize: file.size,
          userId: req.session?.userId || "anonymous",
        },
      });

      res.status(201).json(attachment);
    } catch (error) {
      console.error("Error uploading attachment:", error);
      res.status(500).json({ error: "Failed to upload attachment" });
    }
  });

  // Delete an attachment
  app.delete("/api/attachments/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const attachment = await storage.getAttachmentById(id);
      if (!attachment) {
        return res.status(404).json({ error: "Attachment not found" });
      }

      await storage.deleteAttachment(id);

      await storage.createAuditLog({
        eventType: "attachment_deleted",
        payload: {
          attachmentId: id,
          emailId: attachment.emailId,
          fileName: attachment.fileName,
          userId: req.session?.userId || "anonymous",
        },
      });

      res.status(204).send();
    } catch (error) {
      console.error("Error deleting attachment:", error);
      res.status(500).json({ error: "Failed to delete attachment" });
    }
  });

  // Get signed download URL for an attachment
  app.get("/api/attachments/:id/download", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const attachment = await storage.getAttachmentById(id);
      if (!attachment) {
        return res.status(404).json({ error: "Attachment not found" });
      }

      const signedUrl = await getAttachmentDownloadUrl(attachment.filePath);
      res.json({ url: signedUrl, fileName: attachment.fileName });
    } catch (error) {
      console.error("Error getting download URL:", error);
      res.status(500).json({ error: "Failed to get download URL" });
    }
  });

  // ==========================================
  // Invoice Splits API
  // ==========================================
  
  // Get splits for an invoice
  app.get("/api/emails/:id/splits", async (req, res) => {
    try {
      const emailId = parseInt(req.params.id);
      const email = await storage.getProcessedEmailById(emailId);
      if (!email) {
        return res.status(404).json({ error: "Email not found" });
      }

      const splits = await storage.getInvoiceSplits(emailId);
      res.json(splits);
    } catch (error) {
      console.error("Error getting invoice splits:", error);
      res.status(500).json({ error: "Failed to get invoice splits" });
    }
  });

  // Create or update splits for an invoice (replaces all existing splits)
  app.post("/api/emails/:id/splits", async (req, res) => {
    try {
      const emailId = parseInt(req.params.id);
      const email = await storage.getProcessedEmailById(emailId);
      if (!email) {
        return res.status(404).json({ error: "Email not found" });
      }

      const splitSchema = z.object({
        jobId: z.string().min(1),
        jobName: z.string().min(1),
        amount: z.number().positive(),
        percentage: z.number().min(0).max(100).optional(),
        notes: z.string().optional(),
      });

      const bodySchema = z.object({
        splits: z.array(splitSchema).min(1),
      });

      const result = bodySchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ 
          error: "Invalid split data", 
          details: result.error.errors 
        });
      }

      const { splits } = result.data;

      // Validate that splits add up to total (with tolerance for floating point)
      const totalAmount = email.total || 0;
      const splitsTotal = splits.reduce((sum, s) => sum + s.amount, 0);
      const tolerance = 0.01;
      
      if (Math.abs(splitsTotal - totalAmount) > tolerance) {
        return res.status(400).json({ 
          error: `Split amounts ($${splitsTotal.toFixed(2)}) must equal invoice total ($${totalAmount.toFixed(2)})` 
        });
      }

      // Clear existing splits and create new ones
      await storage.clearInvoiceSplits(emailId);
      
      const createdSplits = [];
      for (const split of splits) {
        const created = await storage.createInvoiceSplit({
          emailId,
          jobId: split.jobId,
          jobName: split.jobName,
          amount: split.amount,
          percentage: split.percentage || null,
          notes: split.notes || null,
          createdBy: req.session?.userId || null,
        });
        createdSplits.push(created);
      }

      // Mark invoice as split
      await storage.setInvoiceSplitStatus(emailId, true);

      await storage.createAuditLog({
        eventType: "invoice_split_created",
        payload: {
          emailId,
          splitCount: createdSplits.length,
          totalAmount,
          userId: req.session?.userId || "anonymous",
        },
      });

      res.status(201).json(createdSplits);
    } catch (error) {
      console.error("Error creating invoice splits:", error);
      res.status(500).json({ error: "Failed to create invoice splits" });
    }
  });

  // Clear all splits for an invoice
  app.delete("/api/emails/:id/splits", async (req, res) => {
    try {
      const emailId = parseInt(req.params.id);
      const email = await storage.getProcessedEmailById(emailId);
      if (!email) {
        return res.status(404).json({ error: "Email not found" });
      }

      await storage.clearInvoiceSplits(emailId);
      await storage.setInvoiceSplitStatus(emailId, false);

      await storage.createAuditLog({
        eventType: "invoice_splits_cleared",
        payload: {
          emailId,
          userId: req.session?.userId || "anonymous",
        },
      });

      res.status(204).send();
    } catch (error) {
      console.error("Error clearing invoice splits:", error);
      res.status(500).json({ error: "Failed to clear invoice splits" });
    }
  });

  // Approve email/bill - syncs to integrations
  app.post("/api/emails/:id/approve", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { notes } = req.body as { notes?: string };
      
      const emailBefore = await storage.getProcessedEmailById(id);
      if (!emailBefore) {
        return res.status(404).json({ error: "Email not found" });
      }
      
      const amount = emailBefore.total || 0;
      const userId = req.session?.userId || "system";
      
      // Check if user can approve this amount
      const approvalDecision = await approvalService.determineApprovalAction(userId, id);
      
      let finalStatus: string;
      let approvalActionType: 'approved' | 'escalated';
      
      if (approvalDecision.allowedAction === 'approved') {
        finalStatus = "approved";
        approvalActionType = 'approved';
      } else {
        finalStatus = "escalated";
        approvalActionType = 'escalated';
      }
      
      // Record the approval action
      await approvalService.recordApprovalAction(id, userId, approvalActionType, amount, notes);
      
      const email = await storage.updateProcessedEmailStatus(id, finalStatus, false);
      
      if (!email) {
        return res.status(404).json({ error: "Email not found" });
      }
      
      // If escalated, don't sync to external systems
      if (finalStatus === "escalated") {
        await storage.createAuditLog({
          eventType: "bill_escalated",
          payload: { 
            emailId: id, 
            vendorName: email.vendorName, 
            total: email.total,
            reason: approvalDecision.reason,
            userId,
          },
        });
        
        return res.json({
          ...email,
          escalated: true,
          escalationReason: approvalDecision.reason,
          message: `Bill escalated for higher-level approval. ${approvalDecision.reason}`
        });
      }

      let xeroResult: { success: boolean; invoiceId?: string; error?: string; notConnected?: boolean } = { success: false };

      // Sync to Xero if connected
      try {
        // First check connection status for better error messages
        const xeroStatus = await xero.getConnectionStatus();
        
        if (!xeroStatus.connected) {
          xeroResult = { success: false, notConnected: true, error: xeroStatus.error || "Xero not connected" };
        } else {
          const xeroAuth = await xero.getValidAccessToken();
          
          if (xeroAuth) {
            const invoiceNumber = email.invoiceNumber || `INV-${id}`;
            
            // Check for duplicate before syncing
            const alreadyExists = await xero.checkBillExists(invoiceNumber);
            if (alreadyExists) {
              xeroResult = { success: false, error: `Bill ${invoiceNumber} already exists in Xero` };
            } else {
              // Build Xero bill payload from email
              const xeroBillPayload: xero.XeroBillPayload = {
                vendorName: email.vendorName || "Unknown Vendor",
                invoiceNumber,
                invoiceDate: email.invoiceDate || new Date().toISOString().split("T")[0],
                dueDate: email.dueDate || undefined,
                total: email.total || 0,
                lineItems: (email.lineItems as Array<{ description: string; amount: number; category?: string; accountCode?: string }> || []).map(item => ({
                  description: item.description,
                  amount: parseFloat(String(item.amount)),
                  accountCode: item.accountCode || undefined,
                })),
                currency: email.currency || "AUD",
              };
              
              const xeroInvoiceId = await xero.createBill(xeroBillPayload);
              xeroResult = { success: true, invoiceId: xeroInvoiceId };
            }
          }
        }
      } catch (xeroError) {
        console.error("Xero sync error:", xeroError);
        xeroResult = { success: false, error: xeroError instanceof Error ? xeroError.message : "Unknown error" };
      }

      // Update sync status
      await storage.updateProcessedEmailSyncStatus(id, {
        xeroResponse: xeroResult,
        xeroSynced: xeroResult.success,
      });

      // Log the approval
      await storage.createAuditLog({
        eventType: "bill_approved",
        payload: { 
          emailId: id, 
          vendorName: email.vendorName, 
          total: email.total,
          xeroSynced: xeroResult.success,
        },
      });

      await storage.createActivityEvent({
        eventType: "bill_approved",
        title: `Bill approved`,
        description: `${email.vendorName || "Vendor"} - $${(email.total || 0).toFixed(2)}${email.invoiceNumber ? ` #${email.invoiceNumber}` : ""}`,
        invoiceId: id,
        iconType: "check",
        colorHint: "success",
      });

      // Create a job file entry if the bill has a job assigned and an attachment
      if (email.jobId && email.attachmentPath) {
        try {
          // Check if a job file for this bill already exists
          const existingJobFile = await db.select().from(jobFiles).where(
            and(
              eq(jobFiles.jobId, email.jobId),
              eq(jobFiles.storageKey, email.attachmentPath)
            )
          );
          
          if (existingJobFile.length === 0) {
            const filename = email.attachmentName || `Bill-${email.invoiceNumber || id}.pdf`;
            await db.insert(jobFiles).values({
              jobId: email.jobId,
              category: 'bills',
              storageKey: email.attachmentPath,
              filename: filename,
              mimeType: email.attachmentContentType || 'application/pdf',
              visibility: 'internal',
            });
            console.log(`Created job file entry for bill ${id} in job ${email.jobId}`);
          }
        } catch (jobFileError) {
          console.error("Error creating job file for approved bill:", jobFileError);
          // Don't fail the approval if job file creation fails
        }
      }

      // Recalculate budget actuals if bill has allocations
      if (email.jobId) {
        try {
          await recalculateBudgetActuals(email.jobId);
        } catch (budgetError) {
          console.error("Error recalculating budget actuals:", budgetError);
        }
      }

      if (xeroResult.success) {
        await storage.createAuditLog({
          eventType: "sync_xero",
          payload: { emailId: id, invoiceId: xeroResult.invoiceId },
        });
      } else if (xeroResult.error) {
        // Trigger sync failed notification for Xero
        try {
          await notificationService.createSyncFailedNotification(id, `Xero: ${xeroResult.error}`);
        } catch (notifError) {
          console.error("Failed to create Xero sync failed notification:", notifError);
        }
      }

      // Return the updated email with sync results
      const updatedEmail = await storage.getProcessedEmailById(id);
      res.json({ 
        ...updatedEmail, 
        xeroResult,
        message: `Bill approved. Xero: ${xeroResult.success ? "synced" : "not synced"}.`
      });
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
      const { reason, notes } = req.body as { reason?: string; notes?: string };
      const userId = req.session?.userId || "system";
      
      const emailBefore = await storage.getProcessedEmailById(id);
      if (!emailBefore) {
        return res.status(404).json({ error: "Email not found" });
      }
      
      // Record the rejection action
      await approvalService.recordApprovalAction(id, userId, 'rejected', emailBefore.total || 0, notes || reason);
      
      const email = await storage.updateProcessedEmailStatus(id, "rejected", false);
      
      if (!email) {
        return res.status(404).json({ error: "Email not found" });
      }

      await storage.createAuditLog({
        eventType: "bill_rejected",
        payload: { emailId: id, vendorName: email.vendorName, reason, userId },
      });

      // Recalculate budget actuals if bill had a job assigned (to remove its cost)
      if (emailBefore.jobId) {
        try {
          await recalculateBudgetActuals(emailBefore.jobId);
        } catch (budgetError) {
          console.error("Error recalculating budget actuals after rejection:", budgetError);
        }
      }

      res.json(email);
    } catch (error) {
      console.error("Error rejecting email:", error);
      res.status(500).json({ error: "Failed to reject email" });
    }
  });

  // Restore rejected email back to draft
  app.post("/api/emails/:id/restore", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      
      const email = await storage.getProcessedEmailById(id);
      if (!email) {
        return res.status(404).json({ error: "Email not found" });
      }
      
      if (email.status !== "rejected") {
        return res.status(400).json({ error: "Only rejected emails can be restored" });
      }
      
      const restored = await storage.updateProcessedEmailStatus(id, "draft", true);
      
      await storage.createAuditLog({
        eventType: "bill_restored",
        payload: { emailId: id, vendorName: email.vendorName },
      });

      res.json(restored);
    } catch (error) {
      console.error("Error restoring email:", error);
      res.status(500).json({ error: "Failed to restore email" });
    }
  });

  // Bulk restore rejected emails
  app.post("/api/emails/bulk-restore", async (req, res) => {
    try {
      const { ids } = req.body as { ids: number[] };
      
      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "Valid ids array required" });
      }
      
      const results = await Promise.all(
        ids.map(async (id) => {
          try {
            const email = await storage.getProcessedEmailById(id);
            if (email && email.status === "rejected") {
              await storage.updateProcessedEmailStatus(id, "draft", true);
              return { id, success: true };
            }
            return { id, success: false, error: "Not found or not rejected" };
          } catch (error) {
            return { id, success: false, error: "Failed to restore" };
          }
        })
      );
      
      const successCount = results.filter(r => r.success).length;
      
      await storage.createAuditLog({
        eventType: "bulk_bills_restored",
        payload: { count: successCount, ids },
      });

      res.json({ results, successCount });
    } catch (error) {
      console.error("Error bulk restoring emails:", error);
      res.status(500).json({ error: "Failed to bulk restore emails" });
    }
  });

  // Permanently delete emails
  app.post("/api/emails/permanent-delete", async (req, res) => {
    try {
      const { ids } = req.body as { ids: number[] };
      
      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "Valid ids array required" });
      }
      
      const deletedIds: number[] = [];
      
      for (const id of ids) {
        const email = await storage.getProcessedEmailById(id);
        if (email && email.status === "rejected") {
          await storage.deleteProcessedEmail(id);
          deletedIds.push(id);
        }
      }
      
      await storage.createAuditLog({
        eventType: "bills_permanently_deleted",
        payload: { count: deletedIds.length, ids: deletedIds },
      });

      res.json({ deletedCount: deletedIds.length, deletedIds });
    } catch (error) {
      console.error("Error permanently deleting emails:", error);
      res.status(500).json({ error: "Failed to permanently delete emails" });
    }
  });
  
  // Get approval history for an email
  app.get("/api/emails/:id/approval-history", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const history = await approvalService.getApprovalHistory(id);
      res.json(history);
    } catch (error) {
      console.error("Error fetching approval history:", error);
      res.status(500).json({ error: "Failed to fetch approval history" });
    }
  });

  // ----- BILL TO BUDGET ALLOCATIONS -----

  // Zod schema for allocation validation
  const allocationItemSchema = z.object({
    lineItemIndex: z.number().int().min(0),
    budgetItemId: z.number().int().positive().optional().nullable(),
    changeOrderItemId: z.number().int().positive().optional().nullable(),
    amount: z.number().min(0),
    description: z.string().optional().nullable(),
  }).refine(data => data.budgetItemId || data.changeOrderItemId, {
    message: "Either budgetItemId or changeOrderItemId must be provided"
  });

  const allocationsSchema = z.object({
    allocations: z.array(allocationItemSchema)
  });

  // Get allocations for a bill
  app.get("/api/emails/:id/allocations", async (req, res) => {
    try {
      const emailId = parseInt(req.params.id);
      if (isNaN(emailId)) {
        return res.status(400).json({ error: "Invalid email ID" });
      }
      const allocations = await db.select().from(processedEmailAllocations)
        .where(eq(processedEmailAllocations.processedEmailId, emailId));
      res.json(allocations);
    } catch (error) {
      console.error("Error fetching bill allocations:", error);
      res.status(500).json({ error: "Failed to fetch allocations" });
    }
  });

  // Create or update allocations for a bill
  app.post("/api/emails/:id/allocations", async (req, res) => {
    try {
      const emailId = parseInt(req.params.id);
      if (isNaN(emailId)) {
        return res.status(400).json({ error: "Invalid email ID" });
      }

      // Validate request body with Zod
      const parseResult = allocationsSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Invalid allocations data", 
          details: parseResult.error.issues 
        });
      }
      const { allocations } = parseResult.data;

      const email = await storage.getProcessedEmailById(emailId);
      if (!email) {
        return res.status(404).json({ error: "Bill not found" });
      }

      // Delete existing allocations
      await db.delete(processedEmailAllocations)
        .where(eq(processedEmailAllocations.processedEmailId, emailId));

      // Insert new allocations
      const created = [];
      for (const alloc of allocations) {
        const allocationType = alloc.changeOrderItemId ? 'change_order' : 'budget';
        const [newAlloc] = await db.insert(processedEmailAllocations).values({
          processedEmailId: emailId,
          lineItemIndex: alloc.lineItemIndex,
          budgetItemId: alloc.budgetItemId || null,
          changeOrderItemId: alloc.changeOrderItemId || null,
          allocationType,
          amount: alloc.amount,
          description: alloc.description || null,
        }).returning();
        created.push(newAlloc);
      }

      // If bill is approved, update budget actuals
      if (email.status === 'approved' && email.jobId) {
        await recalculateBudgetActuals(email.jobId);
      }

      await storage.createAuditLog({
        eventType: "bill_allocations_updated",
        payload: { emailId, allocationCount: created.length },
      });

      res.json(created);
    } catch (error) {
      console.error("Error saving bill allocations:", error);
      res.status(500).json({ error: "Failed to save allocations" });
    }
  });

  // Helper function to recalculate budget actuals from allocations and bills
  async function recalculateBudgetActuals(jobId: string) {
    try {
      // Get the budget for this job
      const [budget] = await db.select().from(budgets).where(eq(budgets.jobId, jobId));
      if (!budget) {
        console.log(`No budget found for job ${jobId}, skipping actual recalculation`);
        return;
      }

      // Calculate total bills cost for this job from approved bills
      const billsTotalResult = await db.select({
        totalBills: sql<number>`COALESCE(SUM(${processedEmails.total}), 0)`
      })
      .from(processedEmails)
      .where(
        and(
          eq(processedEmails.jobId, jobId),
          eq(processedEmails.status, 'approved')
        )
      );
      const billsActualCost = Number(billsTotalResult[0]?.totalBills) || 0;

      // Update the budget's billsActualCost
      await db.update(budgets)
        .set({ billsActualCost, updatedAt: new Date() })
        .where(eq(budgets.id, budget.id));

      // Get all budget items for this job
      const items = await db.select().from(budgetItems).where(eq(budgetItems.budgetId, budget.id));
      
      // For each budget item, calculate actual cost from approved bill allocations
      for (const item of items) {
        // Sum all allocations pointing to this budget item from approved bills
        const result = await db.select({
          totalAmount: sql<number>`COALESCE(SUM(${processedEmailAllocations.amount}), 0)`
        })
        .from(processedEmailAllocations)
        .innerJoin(processedEmails, eq(processedEmailAllocations.processedEmailId, processedEmails.id))
        .where(
          and(
            eq(processedEmailAllocations.budgetItemId, item.id),
            eq(processedEmails.status, 'approved')
          )
        );

        const actualCost = Number(result[0]?.totalAmount) || 0;
        
        // Update the budget item's actual cost
        await db.update(budgetItems)
          .set({ actualCost })
          .where(eq(budgetItems.id, item.id));
      }

      console.log(`Recalculated budget actuals for job ${jobId}: billsActualCost=${billsActualCost}`);
    } catch (error) {
      console.error("Error recalculating budget actuals:", error);
    }
  }
  
  // Check if approval is required for an amount
  app.get("/api/approval/check", async (req, res) => {
    try {
      const amount = parseFloat(req.query.amount as string);
      const userId = req.session?.userId;
      
      if (isNaN(amount)) {
        return res.status(400).json({ error: "Valid amount is required" });
      }
      
      const result = await approvalService.checkApprovalRequired(amount, userId);
      res.json(result);
    } catch (error) {
      console.error("Error checking approval:", error);
      res.status(500).json({ error: "Failed to check approval requirement" });
    }
  });
  
  // Approval Rules CRUD
  app.get("/api/approval-rules", async (_req, res) => {
    try {
      const rules = await storage.getApprovalRules();
      const allRoles = await storage.getRoles();
      
      const rulesWithRoles = rules.map(rule => ({
        ...rule,
        requiredRole: rule.requiredRoleId 
          ? allRoles.find(r => r.id === rule.requiredRoleId)
          : null
      }));
      
      res.json(rulesWithRoles);
    } catch (error) {
      console.error("Error fetching approval rules:", error);
      res.status(500).json({ error: "Failed to fetch approval rules" });
    }
  });
  
  app.post("/api/approval-rules", async (req, res) => {
    try {
      const validationResult = insertApprovalRuleSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Invalid payload", 
          details: validationResult.error.errors 
        });
      }
      
      const rule = await storage.createApprovalRule(validationResult.data);
      
      await storage.createAuditLog({
        eventType: "approval_rule_created",
        payload: { ruleId: rule.id, name: rule.name, minAmount: rule.minAmount, maxAmount: rule.maxAmount },
      });
      
      res.json(rule);
    } catch (error) {
      console.error("Error creating approval rule:", error);
      res.status(500).json({ error: "Failed to create approval rule" });
    }
  });
  
  app.patch("/api/approval-rules/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const rule = await storage.updateApprovalRule(id, req.body);
      
      if (!rule) {
        return res.status(404).json({ error: "Approval rule not found" });
      }
      
      await storage.createAuditLog({
        eventType: "approval_rule_updated",
        payload: { ruleId: id, changes: req.body },
      });
      
      res.json(rule);
    } catch (error) {
      console.error("Error updating approval rule:", error);
      res.status(500).json({ error: "Failed to update approval rule" });
    }
  });
  
  app.delete("/api/approval-rules/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteApprovalRule(id);
      
      await storage.createAuditLog({
        eventType: "approval_rule_deleted",
        payload: { ruleId: id },
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting approval rule:", error);
      res.status(500).json({ error: "Failed to delete approval rule" });
    }
  });

  // Bulk action for approving/rejecting multiple invoices
  app.post("/api/emails/bulk-action", async (req, res) => {
    try {
      const { ids, action } = req.body;
      
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "ids must be a non-empty array" });
      }
      
      if (action !== "approve" && action !== "reject") {
        return res.status(400).json({ error: "action must be 'approve' or 'reject'" });
      }

      const status = action === "approve" ? "approved" : "rejected";
      const updatedCount = await storage.bulkUpdateStatus(ids, status);

      await storage.createAuditLog({
        eventType: action === "approve" ? "bulk_bills_approved" : "bulk_bills_rejected",
        payload: { 
          ids, 
          action,
          successCount: updatedCount,
          requestedCount: ids.length 
        },
      });

      await storage.createActivityEvent({
        eventType: action === "approve" ? "bills_approved" : "bills_rejected",
        title: `${updatedCount} bill${updatedCount !== 1 ? "s" : ""} ${action === "approve" ? "approved" : "rejected"}`,
        description: `Bulk ${action === "approve" ? "approval" : "rejection"} processed`,
        iconType: action === "approve" ? "check" : "alert",
        colorHint: action === "approve" ? "success" : "warning",
      });

      res.json({ 
        success: true, 
        successCount: updatedCount, 
        requestedCount: ids.length,
        errors: updatedCount < ids.length 
          ? [`${ids.length - updatedCount} invoice(s) could not be updated (may already be processed)`] 
          : []
      });
    } catch (error) {
      console.error("Error performing bulk action:", error);
      res.status(500).json({ error: "Failed to perform bulk action" });
    }
  });

  // Check for duplicate invoice
  app.post("/api/invoices/check-duplicate", requireFinancialAccess, async (req, res) => {
    try {
      const { vendorName, invoiceNumber, total, excludeEmailId } = req.body;
      
      const result = await checkForDuplicate(
        vendorName || null,
        invoiceNumber || null,
        total !== undefined ? total : null,
        excludeEmailId
      );
      
      res.json({
        isDuplicate: result.isDuplicate,
        duplicateCheckHash: result.duplicateCheckHash,
        duplicateOfId: result.duplicateOfId,
        originalInvoice: result.originalInvoice ? {
          id: result.originalInvoice.id,
          vendorName: result.originalInvoice.vendorName,
          invoiceNumber: result.originalInvoice.invoiceNumber,
          total: result.originalInvoice.total,
          invoiceDate: result.originalInvoice.invoiceDate,
          status: result.originalInvoice.status,
          receivedAt: result.originalInvoice.receivedAt,
        } : null,
      });
    } catch (error) {
      console.error("Error checking for duplicate:", error);
      res.status(500).json({ error: "Failed to check for duplicate" });
    }
  });

  // Dismiss duplicate warning for an invoice
  app.post("/api/emails/:id/dismiss-duplicate", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const email = await storage.getProcessedEmailById(id);
      
      if (!email) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      
      await storage.dismissDuplicateWarning(id);
      
      await storage.createAuditLog({
        eventType: "duplicate_warning_dismissed",
        payload: { 
          emailId: id, 
          originalDuplicateOfId: email.duplicateOfId,
          vendorName: email.vendorName,
          invoiceNumber: email.invoiceNumber,
        },
      });
      
      const updatedEmail = await storage.getProcessedEmailById(id);
      res.json(updatedEmail);
    } catch (error) {
      console.error("Error dismissing duplicate warning:", error);
      res.status(500).json({ error: "Failed to dismiss duplicate warning" });
    }
  });

  // Get original invoice for a duplicate
  app.get("/api/emails/:id/original-invoice", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const email = await storage.getProcessedEmailById(id);
      
      if (!email) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      
      if (!email.duplicateOfId) {
        return res.status(404).json({ error: "No original invoice linked" });
      }
      
      const originalInvoice = await storage.getProcessedEmailById(email.duplicateOfId);
      
      if (!originalInvoice) {
        return res.status(404).json({ error: "Original invoice not found" });
      }
      
      res.json(originalInvoice);
    } catch (error) {
      console.error("Error fetching original invoice:", error);
      res.status(500).json({ error: "Failed to fetch original invoice" });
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

      // Apply vendor aliases first (normalize vendor names)
      const vendorAliasResult = await applyVendorAlias(aiResult);
      aiResult = vendorAliasResult.updatedResult;

      // Apply vendor rules to auto-populate job/cost code
      const vendorRuleResult = await applyVendorRule(aiResult);
      aiResult = vendorRuleResult.updatedResult;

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
        extractedJobAddress: aiResult.extractedReferences?.deliveryAddress || null,
        extractedReferences: aiResult.extractedReferences || null,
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
        fieldConfidences: aiResult.fieldConfidences || null,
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

      // Check for duplicate invoices using the new improved hash
      let duplicateResult = null;
      try {
        duplicateResult = await applyDuplicateDetection(
          processedEmail.id,
          processedEmail.vendorName,
          processedEmail.invoiceNumber,
          processedEmail.total
        );
        
        if (duplicateResult.isDuplicate) {
          // Add duplicate flag to risk flags
          const updatedFlags = [...flags, "POSSIBLE_DUPLICATE"];
          await storage.createAuditLog({
            eventType: "duplicate_detected",
            payload: { 
              emailId: processedEmail.id, 
              duplicateOfId: duplicateResult.duplicateOfId,
              vendorName: processedEmail.vendorName,
              invoiceNumber: processedEmail.invoiceNumber,
              total: processedEmail.total,
            },
          });
        }
      } catch (dupError) {
        console.error("Error checking for duplicates:", dupError);
      }

      // Check and send email notifications for new invoice
      try {
        await notificationService.checkAndSendInvoiceNotifications(processedEmail.id);
      } catch (notifError) {
        console.error("Error sending invoice notification:", notifError);
      }

      res.json({
        status: "processed",
        draft: isDraft,
        flags: duplicateResult?.isDuplicate ? [...flags, "POSSIBLE_DUPLICATE"] : flags,
        emailId: processedEmail.id,
        isDuplicate: duplicateResult?.isDuplicate || false,
        duplicateOfId: duplicateResult?.duplicateOfId || null,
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

  // === EMAIL SYNC ENDPOINTS ===
  
  // Test Outlook connection
  app.get("/api/email/status", async (_req, res) => {
    try {
      const status = await outlook.testConnection();
      res.json(status);
    } catch (error) {
      res.json({ connected: false, error: String(error) });
    }
  });

  // Get mail folders
  app.get("/api/email/folders", async (_req, res) => {
    try {
      const folders = await outlook.getMailFolders();
      res.json(folders);
    } catch (error) {
      console.error("Error fetching folders:", error);
      res.status(500).json({ error: "Failed to fetch email folders" });
    }
  });

  // Fetch recent emails
  app.get("/api/email/recent", async (req, res) => {
    try {
      const folder = (req.query.folder as string) || "Inbox";
      const count = parseInt(req.query.count as string) || 20;
      const emails = await outlook.fetchRecentEmails(folder, count);
      res.json(emails);
    } catch (error) {
      console.error("Error fetching emails:", error);
      res.status(500).json({ error: "Failed to fetch emails" });
    }
  });

  // Fetch unread emails
  app.get("/api/email/unread", async (req, res) => {
    try {
      const folder = (req.query.folder as string) || "Inbox";
      const count = parseInt(req.query.count as string) || 50;
      const emails = await outlook.fetchUnreadEmails(folder, count);
      res.json(emails);
    } catch (error) {
      console.error("Error fetching unread emails:", error);
      res.status(500).json({ error: "Failed to fetch unread emails" });
    }
  });

  // Get email attachments
  app.get("/api/email/:messageId/attachments", async (req, res) => {
    try {
      const { messageId } = req.params;
      const attachments = await outlook.fetchEmailAttachments(messageId);
      res.json(attachments);
    } catch (error) {
      console.error("Error fetching attachments:", error);
      res.status(500).json({ error: "Failed to fetch attachments" });
    }
  });

  // Process a specific email through AI extraction
  app.post("/api/email/:messageId/process", async (req, res) => {
    try {
      const { messageId } = req.params;
      
      // Fetch the email from Outlook
      const email = await outlook.getEmailById(messageId);
      
      // Fetch attachments
      const attachments = await outlook.fetchEmailAttachments(messageId);
      
      // Build comprehensive attachment information for AI
      const attachmentInfo: string[] = [];
      let pdfImages: Array<{ base64: string; mimeType: string }> = [];
      let pdfTextContent: string = '';
      
      for (const att of attachments) {
        // Include file metadata
        attachmentInfo.push(`[Attachment: ${att.name} (${att.contentType}, ${Math.round(att.size / 1024)}KB)]`);
        
        // Extract text content from text-based attachments
        if (att.contentBytes) {
          if (att.contentType?.includes('text') || att.name?.endsWith('.txt') || att.name?.endsWith('.csv')) {
            try {
              const textContent = Buffer.from(att.contentBytes, 'base64').toString('utf-8');
              attachmentInfo.push(textContent);
            } catch {
              attachmentInfo.push('[Unable to decode text content]');
            }
          } else if (att.contentType?.includes('pdf') || att.name?.endsWith('.pdf')) {
            // Convert PDF to multiple page images for vision analysis
            console.log(`Processing PDF for vision (multi-page): ${att.name}`);
            const images = await convertPdfToImages(att.contentBytes);
            if (images.length > 0) {
              pdfImages = images;
              attachmentInfo.push(`[PDF converted to ${images.length} page images for AI vision analysis]`);
              console.log(`Successfully converted PDF to ${images.length} page images for vision analysis`);
            }
            
            // Also try text extraction as supplementary data
            const extractedText = await extractPdfText(att.contentBytes);
            if (extractedText && extractedText.trim().length > 100) {
              pdfTextContent = extractedText;
              attachmentInfo.push(`[Additional PDF text extracted - ${extractedText.length} characters]`);
              // Allow up to 15000 chars for larger invoices with many line items
              const truncatedText = extractedText.slice(0, 15000);
              attachmentInfo.push('--- BEGIN PDF TEXT (ALL PAGES) ---');
              attachmentInfo.push(truncatedText);
              if (extractedText.length > 15000) {
                attachmentInfo.push('[... text truncated, extract line items from above ...]');
              }
              attachmentInfo.push('--- END PDF TEXT ---');
            }
          } else if (att.contentType?.startsWith('image/') || 
                     att.name?.match(/\.(png|jpg|jpeg|gif|webp)$/i)) {
            // Capture image for vision analysis (if no PDF images yet)
            if (pdfImages.length === 0) {
              pdfImages = [{ base64: att.contentBytes, mimeType: att.contentType || 'image/png' }];
              attachmentInfo.push('[Image attachment - analyzing with vision AI]');
            }
          }
        }
      }
      
      const attachmentText = attachmentInfo.join('\n\n');
      
      // Create the email ingest payload with vision support
      const payload = {
        from: email.from?.emailAddress?.address || 'unknown@email.com',
        subject: email.subject || 'No Subject',
        date: email.receivedDateTime || new Date().toISOString(),
        body: email.body?.content || email.bodyPreview || '',
        attachments: attachmentText || undefined,
        images: pdfImages.length > 0 ? pdfImages : undefined,
      };
      
      // Log that we received the email
      await storage.createAuditLog({
        eventType: "email_received",
        payload: { from: payload.from, subject: payload.subject, outlookId: messageId, hasImage: pdfImages.length > 0, hasPdfText: pdfTextContent.length > 0 },
      });
      
      // Run AI extraction with vision if image available
      let aiResult = await runAIExtraction(payload);
      
      // Apply vendor aliases first (normalize vendor names)
      const vendorAliasResult = await applyVendorAlias(aiResult);
      aiResult = vendorAliasResult.updatedResult;
      
      // Apply vendor rules to auto-populate job/cost code
      const vendorRuleResult = await applyVendorRule(aiResult);
      aiResult = vendorRuleResult.updatedResult;
      
      // Determine risk flags and draft status
      let flags: string[] = [];
      if (aiResult.overallConfidence < CONFIDENCE_THRESHOLD) {
        flags.push("low_confidence");
      }
      if (!aiResult.job?.jobId) {
        flags.push("job_unmatched");
      }
      if (!aiResult.invoice?.total) {
        flags.push("missing_total");
      }
      const isDraft = flags.length > 0;
      
      // Save PDF attachment to object storage
      let attachmentPath: string | null = null;
      let attachmentName: string | null = null;
      let attachmentContentType: string | null = null;
      
      for (const att of attachments) {
        if ((att.contentType?.includes('pdf') || att.name?.toLowerCase().endsWith('.pdf')) && att.contentBytes) {
          try {
            const result = await saveEmailAttachment({
              name: att.name,
              contentType: att.contentType || 'application/pdf',
              contentBytes: att.contentBytes,
            });
            attachmentPath = result.objectPath;
            attachmentName = result.fileName;
            attachmentContentType = result.contentType;
            break; // Save only the first PDF
          } catch (attachmentError) {
            console.error("Error saving PDF attachment:", attachmentError);
          }
        }
      }
      
      // Save to storage
      const processedEmail = await storage.createProcessedEmail({
        fromEmail: payload.from,
        subject: payload.subject,
        receivedAt: new Date(payload.date),
        body: payload.body,
        attachmentsText: attachmentText || null,
        documentType: aiResult.documentType,
        vendorName: aiResult.vendor.name,
        vendorEmail: aiResult.vendor.email,
        vendorConfidence: aiResult.vendor.confidence,
        jobId: aiResult.job.jobId,
        jobName: aiResult.job.jobName,
        jobMatchReason: aiResult.job.matchReason,
        jobConfidence: aiResult.job.confidence,
        extractedJobAddress: aiResult.extractedReferences?.deliveryAddress || null,
        extractedReferences: aiResult.extractedReferences || null,
        invoiceNumber: aiResult.invoice.invoiceNumber,
        invoiceDate: aiResult.invoice.invoiceDate,
        dueDate: aiResult.invoice.dueDate,
        subtotal: aiResult.invoice.subtotal,
        gst: aiResult.invoice.gst,
        total: aiResult.invoice.total,
        currency: aiResult.invoice.currency,
        lineItems: aiResult.lineItems,
        riskFlags: flags.length > 0 ? flags : aiResult.riskFlags,
        overallConfidence: aiResult.overallConfidence,
        aiSummary: aiResult.summary,
        status: isDraft ? "draft" : "pending",
        isDraft,
        jobtreadResponse: null,
        attachmentPath,
        attachmentName,
        attachmentContentType,
        fieldConfidences: aiResult.fieldConfidences || null,
      });
      
      // Run duplicate detection
      const duplicateResult = await detectDuplicates(
        aiResult.vendor.name,
        aiResult.invoice.total,
        aiResult.invoice.invoiceDate,
        processedEmail.id
      );
      
      // Update email with duplicate info
      await markEmailAsDuplicate(
        processedEmail.id,
        duplicateResult.duplicateHash,
        duplicateResult.duplicateGroupId
      );
      
      // Add duplicate flag if detected
      if (duplicateResult.isDuplicate) {
        flags.push("potential_duplicate");
        await storage.updateProcessedEmailStatus(processedEmail.id, "draft", true);
        
        // Trigger duplicate detected notification
        try {
          await notificationService.createDuplicateDetectedNotification(processedEmail.id);
        } catch (notifError) {
          console.error("Failed to create duplicate detected notification:", notifError);
        }
      }
      
      // Trigger invoice pending notification for new invoices that need review
      try {
        await notificationService.createInvoicePendingNotification(processedEmail.id);
      } catch (notifError) {
        console.error("Failed to create invoice pending notification:", notifError);
      }
      
      // Mark email as read in Outlook
      await outlook.markEmailAsRead(messageId);
      
      // Log the processing result
      await storage.createAuditLog({
        eventType: "email_processed",
        payload: { 
          emailId: processedEmail.id, 
          outlookId: messageId,
          confidence: aiResult.overallConfidence, 
          flags,
          duplicateDetected: duplicateResult.isDuplicate,
          duplicateGroupId: duplicateResult.duplicateGroupId,
        },
      });
      
      res.json({
        status: "processed",
        draft: isDraft || duplicateResult.isDuplicate,
        flags,
        emailId: processedEmail.id,
        invoice: { ...processedEmail, duplicateHash: duplicateResult.duplicateHash, duplicateGroupId: duplicateResult.duplicateGroupId },
        duplicateInfo: duplicateResult.isDuplicate ? {
          duplicateGroupId: duplicateResult.duplicateGroupId,
          existingCount: duplicateResult.existingDuplicates.length,
        } : undefined,
      });
    } catch (error) {
      console.error("Error processing email from Outlook:", error);
      res.status(500).json({ error: "Failed to process email" });
    }
  });

  // Sync all unread emails
  app.post("/api/email/sync", async (req, res) => {
    try {
      const folder = (req.body.folder as string) || "invoices";
      const limit = parseInt(req.body.limit as string) || 10;
      
      // Fetch unread emails
      const emails = await outlook.fetchUnreadEmails(folder, limit);
      
      const results = {
        processed: 0,
        failed: 0,
        errors: [] as string[],
      };
      
      for (const email of emails) {
        try {
          // Process each email
          const attachments = await outlook.fetchEmailAttachments(email.id);
          
          // Build comprehensive attachment information for AI
          const attachmentInfo: string[] = [];
          let pdfImages: Array<{ base64: string; mimeType: string }> = [];
          let pdfTextContent: string = '';
          
          for (const att of attachments) {
            attachmentInfo.push(`[Attachment: ${att.name} (${att.contentType}, ${Math.round(att.size / 1024)}KB)]`);
            
            if (att.contentBytes) {
              if (att.contentType?.includes('text') || att.name?.endsWith('.txt') || att.name?.endsWith('.csv')) {
                try {
                  const textContent = Buffer.from(att.contentBytes, 'base64').toString('utf-8');
                  attachmentInfo.push(textContent);
                } catch {
                  attachmentInfo.push('[Unable to decode text content]');
                }
              } else if (att.contentType?.includes('pdf') || att.name?.endsWith('.pdf')) {
                // Convert PDF to multiple page images for vision analysis
                console.log(`Processing PDF for vision (multi-page): ${att.name}`);
                const images = await convertPdfToImages(att.contentBytes);
                if (images.length > 0) {
                  pdfImages = images;
                  attachmentInfo.push(`[PDF converted to ${images.length} page images for AI vision analysis]`);
                  console.log(`Successfully converted PDF to ${images.length} page images for vision analysis`);
                }
                
                // Also try text extraction as supplementary data
                const extractedText = await extractPdfText(att.contentBytes);
                if (extractedText && extractedText.trim().length > 100) {
                  pdfTextContent = extractedText;
                  attachmentInfo.push(`[Additional PDF text extracted - ${extractedText.length} characters]`);
                  // Allow up to 15000 chars for larger invoices with many line items
                  const truncatedText = extractedText.slice(0, 15000);
                  attachmentInfo.push('--- BEGIN PDF TEXT (ALL PAGES) ---');
                  attachmentInfo.push(truncatedText);
                  if (extractedText.length > 15000) {
                    attachmentInfo.push('[... text truncated, extract line items from above ...]');
                  }
                  attachmentInfo.push('--- END PDF TEXT ---');
                }
              } else if (att.contentType?.startsWith('image/') || 
                         att.name?.match(/\.(png|jpg|jpeg|gif|webp)$/i)) {
                // Capture image for vision analysis (if no PDF images yet)
                if (pdfImages.length === 0) {
                  pdfImages = [{ base64: att.contentBytes, mimeType: att.contentType || 'image/png' }];
                  attachmentInfo.push('[Image attachment - analyzing with vision AI]');
                }
              }
            }
          }
          
          const attachmentText = attachmentInfo.join('\n\n');
          
          const payload = {
            from: email.from?.emailAddress?.address || 'unknown@email.com',
            subject: email.subject || 'No Subject',
            date: email.receivedDateTime || new Date().toISOString(),
            body: email.body?.content || email.bodyPreview || '',
            attachments: attachmentText || undefined,
            images: pdfImages.length > 0 ? pdfImages : undefined,
          };
          
          await storage.createAuditLog({
            eventType: "email_received",
            payload: { from: payload.from, subject: payload.subject, outlookId: email.id, hasImages: pdfImages.length, hasPdfText: pdfTextContent.length > 0 },
          });
          
          let aiResult = await runAIExtraction(payload);
          
          // Apply vendor aliases first (normalize vendor names)
          const vendorAliasResult = await applyVendorAlias(aiResult);
          aiResult = vendorAliasResult.updatedResult;
          
          // Apply vendor rules to auto-populate job/cost code
          const vendorRuleResult = await applyVendorRule(aiResult);
          aiResult = vendorRuleResult.updatedResult;
          
          let flags: string[] = [];
          if (aiResult.overallConfidence < CONFIDENCE_THRESHOLD) flags.push("low_confidence");
          if (!aiResult.job?.jobId) flags.push("job_unmatched");
          if (!aiResult.invoice?.total) flags.push("missing_total");
          const isDraft = flags.length > 0;
          
          // Save PDF attachment to object storage
          let attachmentPath: string | null = null;
          let attachmentName: string | null = null;
          let attachmentContentType: string | null = null;
          
          for (const att of attachments) {
            if ((att.contentType?.includes('pdf') || att.name?.toLowerCase().endsWith('.pdf')) && att.contentBytes) {
              try {
                const result = await saveEmailAttachment({
                  name: att.name,
                  contentType: att.contentType || 'application/pdf',
                  contentBytes: att.contentBytes,
                });
                attachmentPath = result.objectPath;
                attachmentName = result.fileName;
                attachmentContentType = result.contentType;
                break;
              } catch (attachmentError) {
                console.error("Error saving PDF attachment:", attachmentError);
              }
            }
          }
          
          const processedEmail = await storage.createProcessedEmail({
            fromEmail: payload.from,
            subject: payload.subject,
            receivedAt: new Date(payload.date),
            body: payload.body,
            attachmentsText: attachmentText || null,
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
            riskFlags: flags.length > 0 ? flags : aiResult.riskFlags,
            overallConfidence: aiResult.overallConfidence,
            aiSummary: aiResult.summary,
            status: isDraft ? "draft" : "pending",
            isDraft,
            jobtreadResponse: null,
            attachmentPath,
            attachmentName,
            attachmentContentType,
            fieldConfidences: aiResult.fieldConfidences || null,
          });
          
          await outlook.markEmailAsRead(email.id);
          
          await storage.createAuditLog({
            eventType: "email_processed",
            payload: { emailId: processedEmail.id, outlookId: email.id },
          });

          // Check and send email notifications for new invoice
          try {
            await notificationService.checkAndSendInvoiceNotifications(processedEmail.id);
          } catch (notifError) {
            console.error("Error sending invoice notification:", notifError);
          }
          
          results.processed++;
        } catch (err) {
          results.failed++;
          results.errors.push(`Email ${email.id}: ${String(err)}`);
        }
      }
      
      res.json({
        message: `Synced ${results.processed} emails`,
        ...results,
        totalFound: emails.length,
      });
    } catch (error) {
      console.error("Error syncing emails:", error);
      res.status(500).json({ error: "Failed to sync emails" });
    }
  });

  // ==================== XERO INTEGRATION ROUTES ====================

  // Get Xero connection status
  app.get("/api/xero/status", requireFinancialAccess, async (req, res) => {
    try {
      const status = await xero.getConnectionStatus();
      console.log("[Xero Status] Connection check result:", JSON.stringify(status));
      // Prevent caching of connection status
      res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.json(status);
    } catch (error) {
      console.error("Xero status error:", error);
      res.status(500).json({ error: "Failed to get Xero status" });
    }
  });

  // Debug endpoint to test Xero API call directly
  app.get("/api/xero/debug-test", requireFinancialAccess, async (req, res) => {
    try {
      const token = await xero.getStoredToken();
      if (!token) {
        return res.json({ error: "No Xero token found", step: "get_token" });
      }
      
      // Try to get a valid access token (with refresh if needed)
      let auth;
      try {
        auth = await xero.getValidAccessToken();
      } catch (authError: any) {
        return res.json({ 
          error: authError.message, 
          step: "get_valid_token",
          reason: authError.reason || "unknown"
        });
      }
      
      // Make a simple test call to Xero API
      const testUrl = "https://api.xero.com/api.xro/2.0/Organisation";
      console.log("[Xero Debug] Testing API call to:", testUrl);
      console.log("[Xero Debug] Using tenantId:", auth.tenantId);
      console.log("[Xero Debug] Token length:", auth.accessToken?.length);
      
      const response = await fetch(testUrl, {
        headers: {
          "Authorization": `Bearer ${auth.accessToken}`,
          "Xero-tenant-id": auth.tenantId,
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        redirect: 'manual',
      });
      
      const contentType = response.headers.get("content-type") || "";
      const responseText = await response.text();
      
      console.log("[Xero Debug] Response status:", response.status);
      console.log("[Xero Debug] Response type:", response.type);
      console.log("[Xero Debug] Content-Type:", contentType);
      console.log("[Xero Debug] Response body (first 500):", responseText.substring(0, 500));
      
      res.json({
        status: response.status,
        contentType,
        responseType: response.type,
        isJson: contentType.includes("application/json"),
        bodyPreview: responseText.substring(0, 1000),
        tenantId: auth.tenantId,
        tokenLength: auth.accessToken?.length,
      });
    } catch (error: any) {
      console.error("[Xero Debug] Error:", error);
      res.json({ error: error.message, stack: error.stack?.substring(0, 500) });
    }
  });

  // Start Xero OAuth flow
  app.get("/api/xero/authorize", requireFinancialAccess, (req, res) => {
    try {
      if (!xero.isConfigured()) {
        return res.status(400).json({ 
          error: "Xero is not configured. Please set XERO_CLIENT_ID and XERO_CLIENT_SECRET." 
        });
      }
      
      const state = xero.generateOAuthState();
      const host = req.get("host") || req.hostname;
      const authUrl = xero.getAuthorizationUrl(state, host);
      res.json({ authUrl, state });
    } catch (error) {
      console.error("Xero authorize error:", error);
      res.status(500).json({ error: "Failed to start Xero authorization" });
    }
  });

  // Xero OAuth callback - NO AUTH REQUIRED: OAuth redirects from Xero don't have session cookies
  app.get("/api/xero/callback", async (req, res) => {
    try {
      const { code, error: oauthError, state } = req.query;
      
      if (oauthError) {
        return res.redirect(`/?xero_error=${encodeURIComponent(oauthError as string)}`);
      }
      
      if (!state || typeof state !== "string" || !xero.validateOAuthState(state)) {
        console.error("Xero callback: Invalid or missing state parameter");
        return res.redirect("/?xero_error=invalid_state");
      }
      
      if (!code || typeof code !== "string") {
        return res.redirect("/?xero_error=missing_code");
      }

      const host = req.get("host") || req.hostname;
      const tokens = await xero.exchangeCodeForTokens(code, host);
      const connections = await xero.getTenantConnections(tokens.accessToken);
      
      if (connections.length === 0) {
        return res.redirect("/?xero_error=no_organizations");
      }

      const primaryTenant = connections[0];
      
      await xero.saveTokens({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresIn: tokens.expiresIn,
        tenantId: primaryTenant.tenantId,
        tenantName: primaryTenant.tenantName,
        scope: tokens.scope,
      });

      await storage.createAuditLog({
        eventType: "xero_connected",
        payload: { tenantName: primaryTenant.tenantName, tenantId: primaryTenant.tenantId },
      });

      res.redirect("/xero?connected=true");
    } catch (error) {
      console.error("Xero callback error:", error);
      res.redirect(`/?xero_error=${encodeURIComponent("callback_failed")}`);
    }
  });

  // Disconnect Xero
  app.post("/api/xero/disconnect", requireFinancialAccess, async (req, res) => {
    try {
      await xero.disconnectXero();
      await storage.createAuditLog({
        eventType: "xero_disconnected",
        payload: {},
      });
      res.json({ success: true });
    } catch (error) {
      console.error("Xero disconnect error:", error);
      res.status(500).json({ error: "Failed to disconnect Xero" });
    }
  });

  // Get Xero Chart of Accounts (cost codes)
  app.get("/api/xero/accounts", requireFinancialAccess, async (req, res) => {
    try {
      const accounts = await xero.getChartOfAccounts();
      res.json(accounts);
    } catch (error) {
      console.error("Xero accounts error:", error);
      res.status(500).json({ error: "Failed to fetch Xero accounts" });
    }
  });

  // Get existing bills from Xero
  app.get("/api/xero/bills", requireFinancialAccess, async (req, res) => {
    try {
      const bills = await xero.getBills();
      res.json(bills);
    } catch (error) {
      console.error("Xero bills error:", error);
      res.status(500).json({ error: "Failed to fetch Xero bills" });
    }
  });

  // Check if a bill already exists in Xero
  app.get("/api/xero/check-duplicate", requireFinancialAccess, async (req, res) => {
    try {
      const invoiceNumber = req.query.invoiceNumber as string;
      if (!invoiceNumber) {
        return res.status(400).json({ error: "Invoice number required" });
      }
      const exists = await xero.checkBillExists(invoiceNumber);
      res.json({ exists, invoiceNumber });
    } catch (error) {
      console.error("Xero duplicate check error:", error);
      res.status(500).json({ error: "Failed to check for duplicate" });
    }
  });

  // Sync a single approved bill to Xero
  app.post("/api/xero/sync/:id", requireFinancialAccess, async (req, res) => {
    const id = parseInt(req.params.id);
    console.log("[Xero Sync] === Starting sync for bill ID:", id, "===");
    
    try {
      // Step 1: Validate ID
      if (isNaN(id)) {
        console.log("[Xero Sync] Invalid bill ID");
        return res.status(400).json({ error: "Invalid bill ID" });
      }

      // Step 2: Fetch bill from database
      console.log("[Xero Sync] Step 2: Fetching bill from database...");
      let email;
      try {
        email = await storage.getProcessedEmailById(id);
      } catch (dbError: any) {
        console.error("[Xero Sync] Database error:", dbError?.message || dbError);
        return res.status(500).json({ error: "Database error while fetching bill" });
      }
      
      if (!email) {
        console.log("[Xero Sync] Bill not found");
        return res.status(404).json({ error: "Bill not found" });
      }
      console.log("[Xero Sync] Bill found:", email.id);
      
      // Step 3: Validate bill status
      console.log("[Xero Sync] Step 3: Validating bill status...");
      if (email.status !== "approved") {
        console.log("[Xero Sync] Bill not approved, status:", email.status);
        return res.status(400).json({ error: "Bill must be approved before syncing to Xero" });
      }
      
      // Step 4: Validate required fields
      console.log("[Xero Sync] Step 4: Validating required fields...");
      if (!email.vendorName || !email.invoiceNumber || !email.invoiceDate || !email.total) {
        console.log("[Xero Sync] Missing required fields:", { 
          vendorName: !!email.vendorName, 
          invoiceNumber: !!email.invoiceNumber, 
          invoiceDate: !!email.invoiceDate, 
          total: !!email.total 
        });
        return res.status(400).json({ error: "Bill is missing required fields for Xero sync" });
      }

      console.log("[Xero Sync] Bill data validated:", {
        vendorName: email.vendorName,
        invoiceNumber: email.invoiceNumber,
        invoiceDate: email.invoiceDate,
        total: email.total,
        lineItemCount: (email.lineItems || []).length
      });

      // Step 5: Prepare line items with expense account codes
      console.log("[Xero Sync] Step 5: Preparing line items...");
      
      // Fetch valid expense account codes from Xero
      let validAccountCode = "300"; // Default fallback
      try {
        const xeroAccounts = await xero.getChartOfAccounts();
        console.log("[Xero Sync] Available Xero accounts:", xeroAccounts.length);
        
        // Get our configured default expense category
        const [defaultCategory] = await db.select()
          .from(expenseCategories)
          .where(eq(expenseCategories.isDefault, true))
          .limit(1);
        const configuredCode = defaultCategory?.xeroAccountCode || "300";
        
        // Check if our configured code exists in Xero
        const matchingAccount = xeroAccounts.find(acc => acc.code === configuredCode);
        if (matchingAccount) {
          validAccountCode = configuredCode;
          console.log("[Xero Sync] Using configured account code:", validAccountCode, "-", matchingAccount.name);
        } else if (xeroAccounts.length > 0) {
          // Use the first available expense account
          validAccountCode = xeroAccounts[0].code;
          console.log("[Xero Sync] Configured code not found, using first available:", validAccountCode, "-", xeroAccounts[0].name);
        }
      } catch (accountError: any) {
        console.error("[Xero Sync] Could not fetch Xero accounts:", accountError?.message);
      }
      
      const lineItems = (email.lineItems || []).map(item => ({
        description: item.description || "Line item",
        amount: typeof item.amount === 'number' ? item.amount : 0,
        accountCode: validAccountCode,
      }));

      if (lineItems.length === 0) {
        lineItems.push({
          description: email.aiSummary || "Invoice",
          amount: email.total,
          accountCode: validAccountCode,
        });
      }
      console.log("[Xero Sync] Line items prepared:", lineItems.length, "with account code:", validAccountCode);

      // Step 6: Format date
      console.log("[Xero Sync] Step 6: Formatting date...");
      let invoiceDate = email.invoiceDate;
      if (invoiceDate && !invoiceDate.match(/^\d{4}-\d{2}-\d{2}$/)) {
        const parsed = new Date(invoiceDate);
        if (!isNaN(parsed.getTime())) {
          invoiceDate = parsed.toISOString().split('T')[0];
        }
      }
      console.log("[Xero Sync] Invoice date:", invoiceDate);

      // Step 7: Check Xero connection
      console.log("[Xero Sync] Step 7: Checking Xero connection...");
      const xeroStatus = await xero.getStoredToken();
      if (!xeroStatus) {
        console.log("[Xero Sync] No Xero token found - not connected");
        return res.status(401).json({ error: "Not connected to Xero. Please connect your Xero account first." });
      }
      if (!xeroStatus.tenantId) {
        console.log("[Xero Sync] Xero token exists but no tenant ID");
        return res.status(401).json({ error: "Xero connection incomplete. Please reconnect to Xero." });
      }
      console.log("[Xero Sync] Xero connection verified, tenant:", xeroStatus.tenantName);

      // Step 8: Create bill in Xero
      console.log("[Xero Sync] Step 8: Creating bill in Xero...");
      let xeroResponse;
      try {
        xeroResponse = await xero.createBill({
          vendorName: email.vendorName,
          invoiceNumber: email.invoiceNumber,
          invoiceDate: invoiceDate,
          dueDate: email.dueDate || undefined,
          total: email.total,
          lineItems,
          currency: email.currency || "AUD",
        });
      } catch (xeroError: any) {
        console.error("[Xero Sync] Xero API error:", xeroError?.message || xeroError);
        // Check for specific error types
        if (xeroError?.message?.includes("Not connected") || xeroError?.message?.includes("reconnect")) {
          return res.status(401).json({ error: xeroError.message });
        }
        if (xeroError?.message?.includes("validation")) {
          return res.status(400).json({ error: xeroError.message });
        }
        return res.status(500).json({ error: xeroError?.message || "Failed to create bill in Xero" });
      }
      console.log("[Xero Sync] Bill created in Xero:", xeroResponse?.Invoices?.[0]?.InvoiceID);

      // Step 9: Update local database
      console.log("[Xero Sync] Step 9: Updating local database...");
      try {
        await storage.updateProcessedEmailSyncStatus(id, {
          xeroResponse,
          xeroSynced: true,
        });
      } catch (dbError: any) {
        console.error("[Xero Sync] Failed to update sync status:", dbError?.message || dbError);
        // Bill was created in Xero but local update failed - still return success
      }

      // Step 10: Create audit log
      console.log("[Xero Sync] Step 10: Creating audit log...");
      try {
        await storage.createAuditLog({
          eventType: "xero_bill_synced",
          payload: { emailId: id, xeroInvoiceId: xeroResponse?.Invoices?.[0]?.InvoiceID },
        });
      } catch (auditError: any) {
        console.error("[Xero Sync] Failed to create audit log:", auditError?.message || auditError);
        // Non-critical, continue
      }

      console.log("[Xero Sync] === Sync completed successfully ===");
      return res.json({ success: true, xeroResponse });
      
    } catch (error: any) {
      // Catch-all for any unexpected errors
      console.error("[Xero Sync] Unexpected error:", error?.message || error);
      console.error("[Xero Sync] Stack trace:", error?.stack);
      return res.status(500).json({ 
        error: "Sync failed due to a server error. Check logs for details.",
        details: error?.message || "Unknown error"
      });
    }
  });

  // Sync payment status from Xero for all synced invoices
  app.post("/api/xero/sync-payments", requireFinancialAccess, async (req, res) => {
    try {
      const xeroSyncedEmails = await storage.getXeroSyncedEmails();
      
      if (xeroSyncedEmails.length === 0) {
        return res.json({ 
          success: true, 
          message: "No invoices synced to Xero",
          updated: 0,
          results: []
        });
      }

      const invoiceIdToEmailMap = new Map<string, typeof xeroSyncedEmails[0]>();
      
      for (const email of xeroSyncedEmails) {
        const xeroResponse = email.xeroResponse as { 
          invoiceId?: string; 
          InvoiceID?: string; 
          Invoices?: Array<{ InvoiceID?: string }> 
        } | null;
        
        if (xeroResponse) {
          const invoiceId = xeroResponse.invoiceId || 
                           xeroResponse.InvoiceID || 
                           xeroResponse.Invoices?.[0]?.InvoiceID;
          if (invoiceId) {
            invoiceIdToEmailMap.set(invoiceId, email);
          }
        }
        
        if (email.xeroInvoiceId) {
          invoiceIdToEmailMap.set(email.xeroInvoiceId, email);
        }
      }

      const invoiceIds = Array.from(invoiceIdToEmailMap.keys());
      
      if (invoiceIds.length === 0) {
        return res.json({
          success: true,
          message: "No valid Xero invoice IDs found",
          updated: 0,
          results: []
        });
      }

      const paymentStatuses = await xero.getMultipleInvoicesPaymentStatus(invoiceIds);
      
      const results: Array<{
        emailId: number;
        invoiceNumber: string;
        paymentStatus: 'unpaid' | 'paid' | 'partial';
        paidAmount: number;
        paidDate: string | null;
      }> = [];

      for (const status of paymentStatuses) {
        const email = invoiceIdToEmailMap.get(status.invoiceId);
        if (email) {
          await storage.updatePaymentStatus(email.id, {
            paymentStatus: status.paymentStatus,
            paidAmount: status.amountPaid,
            paidDate: status.fullyPaidOnDate ? new Date(status.fullyPaidOnDate) : undefined,
            xeroInvoiceId: status.invoiceId,
          });

          results.push({
            emailId: email.id,
            invoiceNumber: email.invoiceNumber || status.invoiceNumber,
            paymentStatus: status.paymentStatus,
            paidAmount: status.amountPaid,
            paidDate: status.fullyPaidOnDate,
          });
        }
      }

      await storage.createAuditLog({
        eventType: "xero_payments_synced",
        payload: { 
          totalSynced: results.length, 
          paidCount: results.filter(r => r.paymentStatus === 'paid').length,
          partialCount: results.filter(r => r.paymentStatus === 'partial').length,
        },
      });

      res.json({
        success: true,
        message: `Successfully synced payment status for ${results.length} invoices`,
        updated: results.length,
        results,
      });
    } catch (error) {
      console.error("Xero payment sync error:", error);
      res.status(500).json({ error: "Failed to sync payment status from Xero" });
    }
  });

  // Create a quote in Xero
  app.post("/api/xero/quote", requireFinancialAccess, async (req, res) => {
    try {
      const { customerName, quoteNumber, quoteDate, expiryDate, reference, title, summary, lineItems } = req.body;
      
      if (!customerName || !quoteDate || !lineItems?.length) {
        return res.status(400).json({ error: "Customer name, quote date, and line items are required" });
      }

      const result = await xero.createQuote({
        customerName,
        quoteNumber,
        quoteDate,
        expiryDate,
        reference,
        title,
        summary,
        lineItems,
      });

      await storage.createAuditLog({
        eventType: "xero_quote_created",
        payload: { customerName, quoteNumber, quoteId: result.Quotes?.[0]?.QuoteID },
      });

      res.json({ success: true, quote: result.Quotes?.[0] });
    } catch (error: any) {
      console.error("Xero quote creation error:", error);
      res.status(500).json({ error: error.message || "Failed to create quote in Xero" });
    }
  });

  // Create a sales invoice in Xero
  app.post("/api/xero/invoice", requireFinancialAccess, async (req, res) => {
    try {
      const { customerName, invoiceNumber, invoiceDate, dueDate, reference, lineItems } = req.body;
      
      if (!customerName || !invoiceDate || !lineItems?.length) {
        return res.status(400).json({ error: "Customer name, invoice date, and line items are required" });
      }

      const result = await xero.createSalesInvoice({
        customerName,
        invoiceNumber,
        invoiceDate,
        dueDate,
        reference,
        lineItems,
      });

      await storage.createAuditLog({
        eventType: "xero_invoice_created",
        payload: { customerName, invoiceNumber, invoiceId: result.Invoices?.[0]?.InvoiceID },
      });

      res.json({ success: true, invoice: result.Invoices?.[0] });
    } catch (error: any) {
      console.error("Xero invoice creation error:", error);
      res.status(500).json({ error: error.message || "Failed to create invoice in Xero" });
    }
  });

  // Create a bill in Xero (standalone, not from email)
  app.post("/api/xero/bill", requireFinancialAccess, async (req, res) => {
    try {
      const { vendorName, invoiceNumber, invoiceDate, dueDate, reference, lineItems } = req.body;
      
      if (!vendorName || !invoiceDate || !lineItems?.length) {
        return res.status(400).json({ error: "Vendor name, invoice date, and line items are required" });
      }

      // Validate and format line items
      const formattedLineItems: Array<{ description: string; amount: number; accountCode?: string }> = [];
      for (const item of lineItems) {
        if (!item.description) {
          return res.status(400).json({ error: "Each line item must have a description" });
        }
        // Support both quantity/unitAmount format and direct amount format
        let amount: number;
        if (typeof item.amount === 'number') {
          amount = item.amount;
        } else if (typeof item.unitAmount === 'number') {
          const quantity = typeof item.quantity === 'number' ? item.quantity : 1;
          amount = quantity * item.unitAmount;
        } else {
          return res.status(400).json({ error: "Each line item must have either amount or unitAmount" });
        }
        formattedLineItems.push({
          description: item.description,
          amount,
          accountCode: item.accountCode,
        });
      }
      
      const total = formattedLineItems.reduce((sum, item) => sum + item.amount, 0);
      if (total <= 0) {
        return res.status(400).json({ error: "Bill total must be greater than zero" });
      }

      const result = await xero.createBill({
        vendorName,
        invoiceNumber: invoiceNumber || `MANUAL-${Date.now()}`,
        invoiceDate,
        dueDate,
        total,
        lineItems: formattedLineItems,
      });

      await storage.createAuditLog({
        eventType: "xero_bill_created",
        payload: { vendorName, invoiceNumber, invoiceId: result.Invoices?.[0]?.InvoiceID },
      });

      res.json({ success: true, bill: result.Invoices?.[0] });
    } catch (error: any) {
      console.error("Xero bill creation error:", error);
      res.status(500).json({ error: error.message || "Failed to create bill in Xero" });
    }
  });

  // Create a purchase order in Xero
  app.post("/api/xero/purchase-order", requireFinancialAccess, async (req, res) => {
    try {
      const { vendorName, purchaseOrderNumber, orderDate, deliveryDate, reference, deliveryAddress, lineItems } = req.body;
      
      if (!vendorName || !orderDate || !lineItems?.length) {
        return res.status(400).json({ error: "Vendor name, order date, and line items are required" });
      }

      const result = await xero.createPurchaseOrder({
        vendorName,
        purchaseOrderNumber,
        orderDate,
        deliveryDate,
        reference,
        deliveryAddress,
        lineItems,
      });

      await storage.createAuditLog({
        eventType: "xero_purchase_order_created",
        payload: { vendorName, purchaseOrderNumber, purchaseOrderId: result.PurchaseOrders?.[0]?.PurchaseOrderID },
      });

      res.json({ success: true, purchaseOrder: result.PurchaseOrders?.[0] });
    } catch (error: any) {
      console.error("Xero purchase order creation error:", error);
      res.status(500).json({ error: error.message || "Failed to create purchase order in Xero" });
    }
  });

  // Import Profit & Loss report from Xero
  app.post("/api/xero/profit-loss/import", requireFinancialAccess, async (req, res) => {
    try {
      const { fromDate, toDate } = req.body;
      
      // Default to current financial year if not specified (Australian FY starts July)
      const now = new Date();
      const fyStartMonth = 7; // July
      const currentMonth = now.getMonth() + 1;
      const fyYear = currentMonth >= fyStartMonth ? now.getFullYear() : now.getFullYear() - 1;
      const defaultFromDate = `${fyYear}-07-01`;
      const defaultToDate = now.toISOString().split('T')[0];
      
      const report = await xero.getProfitAndLossReport({
        fromDate: fromDate || defaultFromDate,
        toDate: toDate || defaultToDate,
      });
      
      // Store the snapshot
      const companyId = (req.session as any)?.companyId || null;
      const [snapshot] = await db.insert(xeroProfitLossSnapshots).values({
        companyId,
        reportName: report.reportName,
        fromDate: report.fromDate || defaultFromDate,
        toDate: report.toDate || defaultToDate,
        totalRevenue: report.totalRevenue,
        totalExpenses: report.totalExpenses,
        grossProfit: report.grossProfit,
        netProfit: report.netProfit,
        operatingExpenses: report.operatingExpenses,
        rawData: report.rows,
      }).returning();
      
      await storage.createAuditLog({
        eventType: "xero_pnl_imported",
        payload: { 
          snapshotId: snapshot.id, 
          fromDate: snapshot.fromDate, 
          toDate: snapshot.toDate,
          netProfit: snapshot.netProfit,
        },
      });
      
      res.json({ 
        message: "P&L report imported successfully",
        snapshot: {
          id: snapshot.id,
          reportName: snapshot.reportName,
          fromDate: snapshot.fromDate,
          toDate: snapshot.toDate,
          totalRevenue: snapshot.totalRevenue,
          totalExpenses: snapshot.totalExpenses,
          grossProfit: snapshot.grossProfit,
          netProfit: snapshot.netProfit,
          operatingExpenses: snapshot.operatingExpenses,
          createdAt: snapshot.createdAt,
        }
      });
    } catch (error: any) {
      console.error("P&L import error:", error);
      res.status(500).json({ error: error.message || "Failed to import P&L report" });
    }
  });

  // Get latest P&L snapshot
  app.get("/api/xero/profit-loss/latest", requireFinancialAccess, async (req, res) => {
    try {
      const companyId = (req.session as any)?.companyId || null;
      
      // Filter by companyId for multi-tenant isolation (if companyId is set, filter; otherwise return global for dev/testing)
      const query = companyId 
        ? db.select().from(xeroProfitLossSnapshots).where(eq(xeroProfitLossSnapshots.companyId, companyId))
        : db.select().from(xeroProfitLossSnapshots);
      
      const snapshots = await query
        .orderBy(desc(xeroProfitLossSnapshots.createdAt))
        .limit(1);
      
      const snapshot = snapshots[0] || null;
      
      if (!snapshot) {
        return res.json({ snapshot: null });
      }
      
      res.json({ 
        snapshot: {
          id: snapshot.id,
          reportName: snapshot.reportName,
          fromDate: snapshot.fromDate,
          toDate: snapshot.toDate,
          totalRevenue: snapshot.totalRevenue ?? 0,
          totalExpenses: snapshot.totalExpenses ?? 0,
          grossProfit: snapshot.grossProfit ?? 0,
          netProfit: snapshot.netProfit ?? 0,
          operatingExpenses: snapshot.operatingExpenses ?? 0,
          createdAt: snapshot.createdAt,
        }
      });
    } catch (error: any) {
      console.error("Error fetching P&L snapshot:", error);
      res.status(500).json({ error: "Failed to fetch P&L snapshot" });
    }
  });

  // Get all P&L snapshots (history)
  app.get("/api/xero/profit-loss/history", requireFinancialAccess, async (req, res) => {
    try {
      const companyId = (req.session as any)?.companyId || null;
      
      // Filter by companyId for multi-tenant isolation
      const query = companyId 
        ? db.select().from(xeroProfitLossSnapshots).where(eq(xeroProfitLossSnapshots.companyId, companyId))
        : db.select().from(xeroProfitLossSnapshots);
      
      const snapshots = await query
        .orderBy(desc(xeroProfitLossSnapshots.createdAt))
        .limit(50);
      
      res.json({ 
        snapshots: snapshots.map(s => ({
          id: s.id,
          reportName: s.reportName,
          fromDate: s.fromDate,
          toDate: s.toDate,
          totalRevenue: s.totalRevenue ?? 0,
          totalExpenses: s.totalExpenses ?? 0,
          grossProfit: s.grossProfit ?? 0,
          netProfit: s.netProfit ?? 0,
          operatingExpenses: s.operatingExpenses ?? 0,
          createdAt: s.createdAt,
        }))
      });
    } catch (error: any) {
      console.error("Error fetching P&L history:", error);
      res.status(500).json({ error: "Failed to fetch P&L history" });
    }
  });

  // Get attachment download URL
  // NOTE: When user authentication is implemented, add auth middleware here
  // to ensure only authorized users can access invoice attachments
  app.get("/api/emails/:id/attachment-url", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      
      // Validate ID is a valid number
      if (isNaN(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid email ID" });
      }
      
      const email = await storage.getProcessedEmailById(id);
      
      if (!email) {
        return res.status(404).json({ error: "Email not found" });
      }
      
      if (!email.attachmentPath) {
        return res.status(404).json({ error: "No attachment available" });
      }
      
      // Generate short-lived signed URL (1 hour expiry)
      const downloadUrl = await getAttachmentDownloadUrl(email.attachmentPath, 3600);
      
      // Log access for audit trail
      await storage.createAuditLog({
        eventType: "attachment_accessed",
        payload: { emailId: id, fileName: email.attachmentName },
      });
      
      res.json({
        downloadUrl,
        fileName: email.attachmentName,
        contentType: email.attachmentContentType,
      });
    } catch (error) {
      console.error("Error getting attachment URL:", error);
      res.status(500).json({ error: "Failed to get attachment URL" });
    }
  });

  // Direct attachment download (streams file directly)
  app.get("/api/emails/:id/attachment", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      
      if (isNaN(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid email ID" });
      }
      
      const email = await storage.getProcessedEmailById(id);
      
      if (!email) {
        return res.status(404).json({ error: "Email not found" });
      }
      
      if (!email.attachmentPath) {
        return res.status(404).json({ error: "No attachment available" });
      }
      
      // Get the file from object storage
      const file = await getAttachmentFile(email.attachmentPath);
      
      // Get file metadata for headers
      const [metadata] = await file.getMetadata();
      
      // Set response headers
      res.set({
        "Content-Type": email.attachmentContentType || metadata.contentType || "application/pdf",
        "Content-Disposition": `inline; filename="${email.attachmentName || 'attachment.pdf'}"`,
        "Content-Length": metadata.size,
        "Cache-Control": "private, max-age=3600",
      });
      
      // Log access for audit trail
      await storage.createAuditLog({
        eventType: "attachment_downloaded",
        payload: { emailId: id, fileName: email.attachmentName },
      });
      
      // Stream the file to response
      const stream = file.createReadStream();
      stream.on("error", (err) => {
        console.error("Stream error:", err);
        if (!res.headersSent) {
          res.status(500).json({ error: "Error streaming file" });
        }
      });
      stream.pipe(res);
    } catch (error) {
      console.error("Error downloading attachment:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to download attachment" });
      }
    }
  });

  // ==================== EXPENSE CATEGORY ROUTES ====================

  // Get all expense categories
  app.get("/api/settings/expense-categories", async (req, res) => {
    try {
      const categories = await storage.getExpenseCategories();
      res.json(categories);
    } catch (error) {
      console.error("Error getting expense categories:", error);
      res.status(500).json({ error: "Failed to get expense categories" });
    }
  });

  // Get single expense category
  app.get("/api/settings/expense-categories/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid category ID" });
      }
      
      const category = await storage.getExpenseCategoryById(id);
      if (!category) {
        return res.status(404).json({ error: "Category not found" });
      }
      res.json(category);
    } catch (error) {
      console.error("Error getting expense category:", error);
      res.status(500).json({ error: "Failed to get expense category" });
    }
  });

  // Create expense category
  app.post("/api/settings/expense-categories", async (req, res) => {
    try {
      const validatedData = insertExpenseCategorySchema.parse(req.body);
      const category = await storage.createExpenseCategory(validatedData);
      
      await storage.createAuditLog({
        eventType: "expense_category_created",
        payload: { categoryId: category.id, name: category.name, accountCode: category.xeroAccountCode },
      });
      
      res.status(201).json(category);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid category data", details: error.errors });
      }
      console.error("Error creating expense category:", error);
      res.status(500).json({ error: "Failed to create expense category" });
    }
  });

  // Update expense category
  app.patch("/api/settings/expense-categories/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid category ID" });
      }
      
      const validatedData = insertExpenseCategorySchema.partial().parse(req.body);
      const category = await storage.updateExpenseCategory(id, validatedData);
      
      if (!category) {
        return res.status(404).json({ error: "Category not found" });
      }
      
      await storage.createAuditLog({
        eventType: "expense_category_updated",
        payload: { categoryId: category.id, name: category.name, accountCode: category.xeroAccountCode },
      });
      
      res.json(category);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid category data", details: error.errors });
      }
      console.error("Error updating expense category:", error);
      res.status(500).json({ error: "Failed to update expense category" });
    }
  });

  // Delete expense category
  app.delete("/api/settings/expense-categories/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid category ID" });
      }
      
      const category = await storage.getExpenseCategoryById(id);
      if (!category) {
        return res.status(404).json({ error: "Category not found" });
      }
      
      const deleted = await storage.deleteExpenseCategory(id);
      
      if (deleted) {
        await storage.createAuditLog({
          eventType: "expense_category_deleted",
          payload: { categoryId: id, name: category.name },
        });
      }
      
      res.json({ success: deleted });
    } catch (error) {
      console.error("Error deleting expense category:", error);
      res.status(500).json({ error: "Failed to delete expense category" });
    }
  });

  // ==================== VENDOR RULES ROUTES ====================

  // Get all vendor rules
  app.get("/api/vendor-rules", requireFinancialAccess, async (req, res) => {
    try {
      const rules = await storage.getVendorRules();
      res.json(rules);
    } catch (error) {
      console.error("Error fetching vendor rules:", error);
      res.status(500).json({ error: "Failed to fetch vendor rules" });
    }
  });

  // Create new vendor rule
  app.post("/api/vendor-rules", requireFinancialAccess, async (req, res) => {
    try {
      const validatedData = insertVendorRuleSchema.parse(req.body);
      const rule = await storage.createVendorRule(validatedData);
      
      await storage.createAuditLog({
        eventType: "vendor_rule_created",
        payload: { ruleId: rule.id, pattern: rule.vendorNamePattern },
      });
      
      res.status(201).json(rule);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid vendor rule data", details: error.errors });
      }
      console.error("Error creating vendor rule:", error);
      res.status(500).json({ error: "Failed to create vendor rule" });
    }
  });

  // Update vendor rule
  app.patch("/api/vendor-rules/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid rule ID" });
      }
      
      const validatedData = insertVendorRuleSchema.partial().parse(req.body);
      const rule = await storage.updateVendorRule(id, validatedData);
      
      if (!rule) {
        return res.status(404).json({ error: "Vendor rule not found" });
      }
      
      await storage.createAuditLog({
        eventType: "vendor_rule_updated",
        payload: { ruleId: rule.id, pattern: rule.vendorNamePattern },
      });
      
      res.json(rule);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid vendor rule data", details: error.errors });
      }
      console.error("Error updating vendor rule:", error);
      res.status(500).json({ error: "Failed to update vendor rule" });
    }
  });

  // Delete vendor rule
  app.delete("/api/vendor-rules/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid rule ID" });
      }
      
      await storage.deleteVendorRule(id);
      
      await storage.createAuditLog({
        eventType: "vendor_rule_deleted",
        payload: { ruleId: id },
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting vendor rule:", error);
      res.status(500).json({ error: "Failed to delete vendor rule" });
    }
  });

  // ==================== VENDOR ALIAS ROUTES ====================
  
  // Get all vendor aliases
  app.get("/api/vendor-aliases", requireFinancialAccess, async (req, res) => {
    try {
      const aliases = await storage.getVendorAliases();
      res.json(aliases);
    } catch (error) {
      console.error("Error fetching vendor aliases:", error);
      res.status(500).json({ error: "Failed to fetch vendor aliases" });
    }
  });

  // Create new vendor alias
  app.post("/api/vendor-aliases", requireFinancialAccess, async (req, res) => {
    try {
      const validatedData = insertVendorAliasSchema.parse(req.body);
      const alias = await storage.createVendorAlias(validatedData);
      
      await storage.createAuditLog({
        eventType: "vendor_alias_created",
        payload: { aliasId: alias.id, aliasName: alias.aliasName, canonicalName: alias.canonicalName },
      });
      
      res.status(201).json(alias);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid vendor alias data", details: error.errors });
      }
      console.error("Error creating vendor alias:", error);
      res.status(500).json({ error: "Failed to create vendor alias" });
    }
  });

  // Delete vendor alias
  app.delete("/api/vendor-aliases/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid alias ID" });
      }
      
      await storage.deleteVendorAlias(id);
      
      await storage.createAuditLog({
        eventType: "vendor_alias_deleted",
        payload: { aliasId: id },
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting vendor alias:", error);
      res.status(500).json({ error: "Failed to delete vendor alias" });
    }
  });

  // ==================== GEOCODING ROUTES ====================

// Reverse geocode coordinates into an address (server-side to avoid browser CORS / User-Agent constraints)
  const reverseGeocodeCache = new Map<string, { address: string; ts: number }>();
  const REVERSE_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
  const REVERSE_CACHE_MAX = 500;

  app.get("/api/geocode/reverse", async (req, res) => {
    try {
      const latRaw = req.query.lat as string | undefined;
      const lngRaw = (req.query.lng as string | undefined) ?? (req.query.lon as string | undefined);

      if (!latRaw || !lngRaw) {
        return res.status(400).json({ error: "Missing lat/lng query params" });
      }

      const lat = Number(latRaw);
      const lng = Number(lngRaw);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return res.status(400).json({ error: "Invalid lat/lng values" });
      }

      // Cache key rounded to ~1m-ish precision to reduce external calls
      const key = `${lat.toFixed(5)},${lng.toFixed(5)}`;
      const now = Date.now();
      const cached = reverseGeocodeCache.get(key);
      if (cached && now - cached.ts < REVERSE_CACHE_TTL_MS) {
        return res.json({ address: cached.address, cached: true });
      }

      const reverseResponse = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}`,
        {
          headers: {
            "User-Agent": "DPS-Plastering-App/1.0",
          },
        }
      );

      if (!reverseResponse.ok) {
        return res.status(502).json({ error: "Reverse geocoding service unavailable" });
      }

      const data = await reverseResponse.json();
      const address = typeof data?.display_name === "string" ? data.display_name : "";

      if (address) {
        // Basic FIFO eviction
        if (reverseGeocodeCache.size >= REVERSE_CACHE_MAX) {
          const firstKey = reverseGeocodeCache.keys().next().value;
          if (firstKey) reverseGeocodeCache.delete(firstKey);
        }
        reverseGeocodeCache.set(key, { address, ts: now });
      }

      return res.json({ address, cached: false });
    } catch (error) {
      console.error("Error reverse geocoding:", error);
      res.status(500).json({ error: "Failed to reverse geocode" });
    }
  });

  // Forward geocode address into coordinates
  const forwardGeocodeCache = new Map<string, { lat: number; lng: number; ts: number }>();
  const FORWARD_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour cache for addresses
  const FORWARD_CACHE_MAX = 500;

  async function forwardGeocode(address: string): Promise<{ lat: number; lng: number } | null> {
    if (!address || address.trim().length === 0) return null;
    
    const normalizedAddress = address.trim().toLowerCase();
    const now = Date.now();
    const cached = forwardGeocodeCache.get(normalizedAddress);
    if (cached && now - cached.ts < FORWARD_CACHE_TTL_MS) {
      return { lat: cached.lat, lng: cached.lng };
    }

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1&countrycodes=au`,
        {
          headers: {
            "User-Agent": "CrewIQ-App/1.0",
          },
        }
      );

      if (!response.ok) {
        console.error("Geocoding service unavailable:", response.status);
        return null;
      }

      const data = await response.json();
      if (Array.isArray(data) && data.length > 0 && data[0].lat && data[0].lon) {
        const lat = parseFloat(data[0].lat);
        const lng = parseFloat(data[0].lon);
        
        // Cache the result
        if (forwardGeocodeCache.size >= FORWARD_CACHE_MAX) {
          const firstKey = forwardGeocodeCache.keys().next().value;
          if (firstKey) forwardGeocodeCache.delete(firstKey);
        }
        forwardGeocodeCache.set(normalizedAddress, { lat, lng, ts: now });
        
        return { lat, lng };
      }
      return null;
    } catch (error) {
      console.error("Error geocoding address:", error);
      return null;
    }
  }

  app.get("/api/geocode/forward", async (req, res) => {
    try {
      const address = req.query.address as string | undefined;
      if (!address) {
        return res.status(400).json({ error: "Missing address query param" });
      }

      const result = await forwardGeocode(address);
      if (result) {
        return res.json({ lat: result.lat, lng: result.lng, found: true });
      }
      return res.json({ found: false });
    } catch (error) {
      console.error("Error forward geocoding:", error);
      res.status(500).json({ error: "Failed to geocode address" });
    }
  });

  // Geocode a job's address and update its geofence coordinates
  app.post("/api/jobs/:jobId/geocode", async (req, res) => {
    try {
      const { jobId } = req.params;
      const job = await storage.getJobById(jobId);
      
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }

      const addressToGeocode = job.locationAddress || job.address;
      if (!addressToGeocode) {
        return res.status(400).json({ error: "Job has no address to geocode" });
      }

      const coords = await forwardGeocode(addressToGeocode);
      if (!coords) {
        return res.status(400).json({ error: "Could not geocode address" });
      }

      // Update the job with geofence coordinates
      const updated = await storage.upsertJobtreadJob({
        ...job,
        geofenceLat: coords.lat,
        geofenceLng: coords.lng,
      });

      res.json({ 
        success: true, 
        lat: coords.lat, 
        lng: coords.lng, 
        job: updated 
      });
    } catch (error) {
      console.error("Error geocoding job:", error);
      res.status(500).json({ error: "Failed to geocode job" });
    }
  });

// ============== JOBTREAD JOBS ROUTES ==============

  // Get all cached jobs - with role-based filtering (FAIL CLOSED)
  app.get("/api/jobtread/cached-jobs", async (req, res) => {
    try {
      const sessionUserId = req.session?.userId;
      
      // Get all jobs first
      let jobs = await storage.getCachedJobtreadJobs();
      
      // SECURITY: Always check user role and FAIL CLOSED
      if (!sessionUserId) {
        console.log("[Role Filter] No sessionUserId - returning empty jobs (fail closed)");
        return res.json([]);
      }
      
      // Get employee and determine their ACTUAL role (ignore any client-side "view as" role)
      const [dbUser] = await db.select().from(users).where(eq(users.id, sessionUserId));
      if (!dbUser) {
        console.log("[Role Filter] User not found - returning empty jobs (fail closed)");
        return res.json([]);
      }
      
      // Find employee by email
      const allEmployeesForAuth = await storage.getEmployees();
      const employee = allEmployeesForAuth.find(e => e.email?.toLowerCase() === dbUser.email?.toLowerCase());
      
      // Determine actual role - employee role takes priority
      const actualRole = employee?.role || dbUser?.role || "field_worker";
      
      console.log(`[Role Filter] User ${sessionUserId} actual role: ${actualRole}`);
      
      // Field workers can see all jobs (but financial info is hidden on the frontend)
      // No server-side filtering needed - the frontend hides financial data for field workers
      console.log(`[Role Filter] User ${sessionUserId} role ${actualRole} sees all ${jobs.length} jobs`);
      
      res.json(jobs);
    } catch (error) {
      console.error("Error fetching cached jobs:", error);
      res.status(500).json({ error: "Failed to fetch jobs" });
    }
  });

  // Get a single job by jobtreadId OR numeric id
  app.get("/api/jobtread/jobs/:jobId", async (req, res) => {
    try {
      const { jobId } = req.params;
      
      // First try to find by jobtreadId (string)
      let job = await storage.getJobById(jobId);
      
      // If not found and jobId looks like a number, try numeric ID
      if (!job && /^\d+$/.test(jobId)) {
        const allJobs = await storage.getCachedJobtreadJobs();
        job = allJobs.find(j => j.id === parseInt(jobId, 10));
      }
      
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      res.json(job);
    } catch (error) {
      console.error("Error fetching job:", error);
      res.status(500).json({ error: "Failed to fetch job" });
    }
  });

  // Update a job (general update)
  app.patch("/api/jobtread/jobs/:jobId", async (req, res) => {
    try {
      const { jobId } = req.params;
      const updates = req.body;
      
      // Find the job first
      let job = await storage.getJobById(jobId);
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      
      // Update the job with provided fields
      const updatedJob = await storage.upsertJobtreadJob({
        ...job,
        ...updates,
        jobtreadId: job.jobtreadId, // Preserve the ID
        lastFetchedAt: new Date(),
      });
      
      await storage.createAuditLog({
        eventType: "job_updated",
        payload: { jobId: job.jobtreadId, updates },
      });
      
      emitJobUpdate("updated", updatedJob);
      res.json(updatedJob);
    } catch (error) {
      console.error("Error updating job:", error);
      res.status(500).json({ error: "Failed to update job" });
    }
  });

  // Update job status (used by Kanban drag and drop)
  app.patch("/api/jobtread/jobs/:jobId/status", async (req, res) => {
    try {
      const { jobId } = req.params;
      const { status } = req.body;
      
      if (!status || typeof status !== "string") {
        return res.status(400).json({ error: "Status is required" });
      }
      
      // Find the job first
      let job = await storage.getJobById(jobId);
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      
      const previousStatus = job.status;
      
      // Update just the status
      const updatedJob = await storage.upsertJobtreadJob({
        ...job,
        status,
        lastFetchedAt: new Date(),
      });
      
      await storage.createAuditLog({
        eventType: "job_status_changed",
        payload: { jobId: job.jobtreadId, previousStatus, newStatus: status },
      });
      
      emitJobUpdate("updated", updatedJob);
      res.json(updatedJob);
    } catch (error) {
      console.error("Error updating job status:", error);
      res.status(500).json({ error: "Failed to update job status" });
    }
  });

// ============== LOCAL JOBS ROUTES ==============
  
  // Create a new local job
  app.post("/api/jobs", async (req, res) => {
    try {
      const { name, customerName, customerEmail, customerPhone, address, status, jobType, scopeSelections } = req.body;
      
      if (!name || typeof name !== "string" || name.trim().length === 0) {
        return res.status(400).json({ error: "Job name is required" });
      }
      
      // Generate a unique local job ID
      const localId = `local-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      
      // Generate job number based on existing local jobs count
      const allJobs = await storage.getCachedJobtreadJobs();
      const localJobCount = allJobs.filter((j: { jobtreadId: string }) => j.jobtreadId.startsWith("local-")).length;
      const jobNumber = `CIQ-${(localJobCount + 1).toString().padStart(4, "0")}`;
      
      // Geocode the address if provided
      let geofenceLat: number | null = null;
      let geofenceLng: number | null = null;
      const trimmedAddress = address?.trim() || null;
      
      if (trimmedAddress) {
        const coords = await forwardGeocode(trimmedAddress);
        if (coords) {
          geofenceLat = coords.lat;
          geofenceLng = coords.lng;
          console.log(`[Geocode] Geocoded job address "${trimmedAddress}" to (${coords.lat}, ${coords.lng})`);
        }
      }
      
      const newJob = await storage.upsertJobtreadJob({
        jobtreadId: localId,
        name: name.trim(),
        number: jobNumber,
        status: status || "Lead",
        jobType: jobType?.trim() || null,
        customerName: customerName?.trim() || null,
        customerEmail: customerEmail?.trim() || null,
        customerPhone: customerPhone?.trim() || null,
        address: trimmedAddress,
        locationAddress: trimmedAddress, // Also set as location address
        isLocal: true,
        isFavorite: false,
        travelApplies: true,
        geofenceLat,
        geofenceLng,
        geofenceRadiusMeters: 100,
        scopeSelections: Array.isArray(scopeSelections) ? scopeSelections : null,
        lastFetchedAt: new Date(),
      });
      
      await storage.createAuditLog({
        eventType: "local_job_created",
        payload: { jobId: newJob.jobtreadId, name: newJob.name, geocoded: !!geofenceLat },
      });
      
      emitJobUpdate("created", newJob);
      res.status(201).json(newJob);
    } catch (error) {
      console.error("Error creating local job:", error);
      res.status(500).json({ error: "Failed to create job" });
    }
  });

  // ============== FAVORITE JOBS ROUTES ==============
  
  // Get user's favorite jobs
  app.get("/api/jobs/favorites", async (req, res) => {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }
      
      const favorites = await storage.getFavoriteJobs(userId);
      res.json(favorites);
    } catch (error) {
      console.error("Error fetching favorite jobs:", error);
      res.status(500).json({ error: "Failed to fetch favorite jobs" });
    }
  });
  
  // Add job to favorites
  app.post("/api/jobs/:jobId/favorite", async (req, res) => {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }
      
      const { jobId } = req.params;
      const favorite = await storage.addFavoriteJob(userId, jobId);
      
      await storage.createAuditLog({
        eventType: "job_favorited",
        payload: { userId, jobId },
      });
      
      res.json(favorite);
    } catch (error) {
      console.error("Error adding favorite job:", error);
      res.status(500).json({ error: "Failed to add favorite job" });
    }
  });
  
  // Remove job from favorites
  app.delete("/api/jobs/:jobId/favorite", async (req, res) => {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }
      
      const { jobId } = req.params;
      await storage.removeFavoriteJob(userId, jobId);
      
      await storage.createAuditLog({
        eventType: "job_unfavorited",
        payload: { userId, jobId },
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error removing favorite job:", error);
      res.status(500).json({ error: "Failed to remove favorite job" });
    }
  });

  // Delete a job (admin/director only)
  app.delete("/api/jobs/:jobId", async (req, res) => {
    try {
      // Get user from session
      const sessionUserId = req.session?.userId;
      if (!sessionUserId) {
        return res.status(401).json({ error: "Authentication required" });
      }
      
      // Get user details from database
      const [dbUser] = await db.select().from(users).where(eq(users.id, sessionUserId)).limit(1);
      if (!dbUser) {
        return res.status(401).json({ error: "User not found" });
      }
      
      // Check role from session or database
      const userRole = req.session?.role || dbUser.role || "field_worker";
      
      // Only admins and directors can delete jobs
      if (userRole !== "admin" && userRole !== "director") {
        return res.status(403).json({ error: "Only administrators and directors can delete jobs" });
      }
      
      const { jobId } = req.params;
      
      // Get the job first to verify it exists and get its name for logging
      const [job] = await db.select().from(jobtreadJobs).where(eq(jobtreadJobs.jobtreadId, jobId)).limit(1);
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      
      // Delete the job from the database
      await db.delete(jobtreadJobs).where(eq(jobtreadJobs.jobtreadId, jobId));
      
      // Also delete related data (cascading cleanup)
      // Delete favorite entries for this job
      await db.delete(favoriteJobs).where(eq(favoriteJobs.jobId, jobId));
      
      await storage.createAuditLog({
        eventType: "job_deleted",
        payload: { 
          jobId, 
          jobName: job.name,
          deletedBy: dbUser.id,
          deletedByEmail: dbUser.email,
        },
      });
      
      emitJobUpdate("deleted", job);
      res.json({ success: true, message: "Job deleted successfully" });
    } catch (error) {
      console.error("Error deleting job:", error);
      res.status(500).json({ error: "Failed to delete job" });
    }
  });

  // ============== SCHEDULER ROUTES ==============
  
  // Get scheduler status
  app.get("/api/scheduler/status", (_req, res) => {
    res.json(scheduler.getSchedulerStatus());
  });

  // Start all schedulers
  app.post("/api/scheduler/start", (_req, res) => {
    scheduler.startAllSchedulers();
    res.json({ success: true, message: "All schedulers started" });
  });

  // Stop all schedulers
  app.post("/api/scheduler/stop", (_req, res) => {
    scheduler.stopAllSchedulers();
    res.json({ success: true, message: "All schedulers stopped" });
  });

  // Manually trigger email sync - actually processes emails through AI
  app.post("/api/scheduler/sync-emails", async (_req, res) => {
    try {
      // First check Outlook connection
      const connectionStatus = await outlook.testConnection();
      if (!connectionStatus.connected) {
        return res.json({ success: false, error: "Outlook not connected" });
      }

      // Fetch unread emails from invoices folder (14 days lookback for recent emails)
      const emails = await outlook.fetchUnreadEmails("invoices", 50, 14);
      console.log(`[Scheduler] Found ${emails.length} unread emails to process`);

      if (emails.length === 0) {
        return res.json({ success: true, emailCount: 0, processed: 0, message: "No unread emails found" });
      }

      const results = {
        processed: 0,
        failed: 0,
        errors: [] as string[],
      };

      // Process each email through the AI extraction pipeline
      for (const email of emails) {
        try {
          // Fetch attachments
          const attachments = await outlook.fetchEmailAttachments(email.id);
          
          // Build attachment information for AI
          const attachmentInfo: string[] = [];
          let pdfImages: Array<{ base64: string; mimeType: string }> = [];
          let pdfTextContent: string = '';
          
          for (const att of attachments) {
            attachmentInfo.push(`[Attachment: ${att.name} (${att.contentType}, ${Math.round(att.size / 1024)}KB)]`);
            
            if (att.contentBytes) {
              if (att.contentType?.includes('text') || att.name?.endsWith('.txt') || att.name?.endsWith('.csv')) {
                try {
                  const textContent = Buffer.from(att.contentBytes, 'base64').toString('utf-8');
                  attachmentInfo.push(textContent);
                } catch {
                  attachmentInfo.push('[Unable to decode text content]');
                }
              } else if (att.contentType?.includes('pdf') || att.name?.endsWith('.pdf')) {
                console.log(`[Scheduler] Processing PDF for vision (multi-page): ${att.name}`);
                const images = await convertPdfToImages(att.contentBytes);
                if (images.length > 0) {
                  pdfImages = images;
                  attachmentInfo.push(`[PDF converted to ${images.length} page images for AI vision analysis]`);
                  console.log(`[Scheduler] Successfully converted PDF to ${images.length} page images`);
                }
                
                const extractedText = await extractPdfText(att.contentBytes);
                if (extractedText && extractedText.trim().length > 100) {
                  pdfTextContent = extractedText;
                  attachmentInfo.push(`[Additional PDF text extracted - ${extractedText.length} characters]`);
                  // Allow up to 15000 chars for larger invoices with many line items
                  const truncatedText = extractedText.slice(0, 15000);
                  attachmentInfo.push('--- BEGIN PDF TEXT (ALL PAGES) ---');
                  attachmentInfo.push(truncatedText);
                  if (extractedText.length > 15000) {
                    attachmentInfo.push('[... text truncated, extract line items from above ...]');
                  }
                  attachmentInfo.push('--- END PDF TEXT ---');
                }
              } else if (att.contentType?.startsWith('image/') || 
                         att.name?.match(/\.(png|jpg|jpeg|gif|webp)$/i)) {
                if (pdfImages.length === 0) {
                  pdfImages = [{ base64: att.contentBytes, mimeType: att.contentType || 'image/png' }];
                  attachmentInfo.push('[Image attachment - analyzing with vision AI]');
                }
              }
            }
          }
          
          const attachmentText = attachmentInfo.join('\n\n');
          
          const payload = {
            from: email.from?.emailAddress?.address || 'unknown@email.com',
            subject: email.subject || 'No Subject',
            date: email.receivedDateTime || new Date().toISOString(),
            body: email.body?.content || email.bodyPreview || '',
            attachments: attachmentText || undefined,
            images: pdfImages.length > 0 ? pdfImages : undefined,
          };
          
          await storage.createAuditLog({
            eventType: "email_received",
            payload: { from: payload.from, subject: payload.subject, outlookId: email.id, hasImages: pdfImages.length, hasPdfText: pdfTextContent.length > 0 },
          });
          
          // Run AI extraction
          let aiResult = await runAIExtraction(payload);
          
          // Apply vendor aliases and rules
          const vendorAliasResult = await applyVendorAlias(aiResult);
          aiResult = vendorAliasResult.updatedResult;
          
          const vendorRuleResult = await applyVendorRule(aiResult);
          aiResult = vendorRuleResult.updatedResult;
          
          let flags: string[] = [];
          if (aiResult.overallConfidence < CONFIDENCE_THRESHOLD) flags.push("low_confidence");
          if (!aiResult.job?.jobId) flags.push("job_unmatched");
          if (!aiResult.invoice?.total) flags.push("missing_total");
          const isDraft = flags.length > 0;
          
          // Save PDF attachment to object storage
          let attachmentPath: string | null = null;
          let attachmentName: string | null = null;
          let attachmentContentType: string | null = null;
          
          for (const att of attachments) {
            if ((att.contentType?.includes('pdf') || att.name?.toLowerCase().endsWith('.pdf')) && att.contentBytes) {
              try {
                const result = await saveEmailAttachment({
                  name: att.name,
                  contentType: att.contentType || 'application/pdf',
                  contentBytes: att.contentBytes,
                });
                attachmentPath = result.objectPath;
                attachmentName = result.fileName;
                attachmentContentType = result.contentType;
                break;
              } catch (attachmentError) {
                console.error("[Scheduler] Error saving PDF attachment:", attachmentError);
              }
            }
          }
          
          // Create processed email record
          const processedEmail = await storage.createProcessedEmail({
            fromEmail: payload.from,
            subject: payload.subject,
            receivedAt: new Date(payload.date),
            body: payload.body,
            attachmentsText: attachmentText || null,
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
            riskFlags: flags.length > 0 ? flags : aiResult.riskFlags,
            overallConfidence: aiResult.overallConfidence,
            aiSummary: aiResult.summary,
            status: isDraft ? "draft" : "pending",
            isDraft,
            jobtreadResponse: null,
            attachmentPath,
            attachmentName,
            attachmentContentType,
            fieldConfidences: aiResult.fieldConfidences || null,
          });
          
          // Mark email as read in Outlook
          await outlook.markEmailAsRead(email.id);
          
          await storage.createAuditLog({
            eventType: "email_processed",
            payload: { emailId: processedEmail.id, outlookId: email.id, source: "scheduler" },
          });

          // Send notifications
          try {
            await notificationService.checkAndSendInvoiceNotifications(processedEmail.id);
          } catch (notifError) {
            console.error("[Scheduler] Error sending invoice notification:", notifError);
          }
          
          results.processed++;
          console.log(`[Scheduler] Processed email ${email.id}: ${processedEmail.vendorName} - $${processedEmail.total}`);
        } catch (err) {
          results.failed++;
          results.errors.push(`Email ${email.id}: ${String(err)}`);
          console.error(`[Scheduler] Failed to process email ${email.id}:`, err);
        }
      }
      
      console.log(`[Scheduler] Email sync complete: ${results.processed} processed, ${results.failed} failed`);
      res.json({ 
        success: true, 
        emailCount: emails.length, 
        ...results,
        message: `Processed ${results.processed} emails` 
      });
    } catch (error) {
      console.error("Manual email sync error:", error);
      res.status(500).json({ error: "Failed to trigger email sync" });
    }
  });

  // Start schedulers automatically when server starts
  console.log("[Server] Starting automatic sync schedulers...");
  scheduler.startAllSchedulers();

  // ============== ROLES & USER MANAGEMENT ROUTES ==============
  
  // Get all roles
  app.get("/api/roles", async (_req, res) => {
    try {
      const rolesList = await storage.getRoles();
      res.json(rolesList);
    } catch (error) {
      console.error("Error fetching roles:", error);
      res.status(500).json({ error: "Failed to fetch roles" });
    }
  });
  
  // Get all user profiles with user and role info
  app.get("/api/user-profiles", async (_req, res) => {
    try {
      const profiles = await storage.getAllUserProfiles();
      res.json(profiles);
    } catch (error) {
      console.error("Error fetching user profiles:", error);
      res.status(500).json({ error: "Failed to fetch user profiles" });
    }
  });
  
  // Get current user's profile
  app.get("/api/user-profiles/me", async (req, res) => {
    try {
      const sessionUserId = req.session?.userId;
      if (!sessionUserId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const profile = await storage.getUserProfile(sessionUserId);
      if (!profile) {
        return res.status(404).json({ error: "Profile not found" });
      }
      res.json(profile);
    } catch (error) {
      console.error("Error fetching user profile:", error);
      res.status(500).json({ error: "Failed to fetch user profile" });
    }
  });
  
  // Update a user profile (for admin use)
  app.patch("/api/user-profiles/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const updates = req.body;
      
      const profile = await storage.updateUserProfile(userId, updates);
      if (!profile) {
        return res.status(404).json({ error: "User profile not found" });
      }
      
      await storage.createAuditLog({
        eventType: "user_profile_updated",
        payload: { userId, updates },
      });
      
      res.json(profile);
    } catch (error) {
      console.error("Error updating user profile:", error);
      res.status(500).json({ error: "Failed to update user profile" });
    }
  });

  // ============== EXTRACTION FEEDBACK ROUTES ==============
  
  // Submit feedback for AI extraction
  app.post("/api/feedback", async (req, res) => {
    try {
      const feedbackData = insertExtractionFeedbackSchema.parse(req.body);
      
      // Verify the email exists
      const email = await storage.getProcessedEmailById(feedbackData.emailId);
      if (!email) {
        return res.status(404).json({ error: "Email not found" });
      }
      
      const feedback = await storage.createExtractionFeedback(feedbackData);
      
      // Log the feedback submission
      await storage.createAuditLog({
        eventType: "extraction_feedback_submitted",
        payload: {
          feedbackId: feedback.id,
          emailId: feedbackData.emailId,
          feedbackType: feedbackData.feedbackType,
        },
      });
      
      res.json(feedback);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid feedback data", details: error.errors });
      }
      console.error("Error submitting feedback:", error);
      res.status(500).json({ error: "Failed to submit feedback" });
    }
  });
  
  // Get all feedback (optionally filtered by emailId)
  app.get("/api/feedback", async (req, res) => {
    try {
      const emailId = req.query.emailId ? parseInt(req.query.emailId as string, 10) : undefined;
      const feedback = await storage.getExtractionFeedback(emailId);
      res.json(feedback);
    } catch (error) {
      console.error("Error fetching feedback:", error);
      res.status(500).json({ error: "Failed to fetch feedback" });
    }
  });
  
  // Get feedback for a specific email
  app.get("/api/emails/:id/feedback", async (req, res) => {
    try {
      const emailId = parseInt(req.params.id, 10);
      const feedback = await storage.getExtractionFeedback(emailId);
      res.json(feedback);
    } catch (error) {
      console.error("Error fetching email feedback:", error);
      res.status(500).json({ error: "Failed to fetch email feedback" });
    }
  });

  // ============== NOTIFICATION ROUTES ==============
  
  // Get notifications (with optional filters)
  app.get("/api/notifications", async (req, res) => {
    try {
      const userId = req.query.userId as string | undefined;
      const status = req.query.status as string | undefined;
      const type = req.query.type as string | undefined;
      
      const notifications = await storage.getNotifications({ userId, status, type });
      res.json(notifications);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ error: "Failed to fetch notifications" });
    }
  });
  
  // Dismiss a notification
  app.post("/api/notifications/:id/dismiss", async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid notification ID" });
      }
      
      await notificationService.markNotificationDismissed(id);
      
      await storage.createAuditLog({
        eventType: "notification_dismissed",
        payload: { notificationId: id },
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error dismissing notification:", error);
      res.status(500).json({ error: "Failed to dismiss notification" });
    }
  });
  
  // Get notification settings
  app.get("/api/notification-settings", async (req, res) => {
    try {
      const userId = req.query.userId as string | undefined;
      const settings = await storage.getNotificationSettings(userId);
      
      // Return default settings if none exist
      if (!settings) {
        return res.json({
          id: null,
          userId: null,
          email: null,
          invoicePendingEnabled: true,
          syncFailedEnabled: true,
          duplicateDetectedEnabled: true,
          approvalRequiredEnabled: true,
          dailyDigestEnabled: false,
          slackWebhookUrl: null,
          teamsWebhookUrl: null,
        });
      }
      
      res.json(settings);
    } catch (error) {
      console.error("Error fetching notification settings:", error);
      res.status(500).json({ error: "Failed to fetch notification settings" });
    }
  });
  
  // Update notification settings
  app.put("/api/notification-settings", async (req, res) => {
    try {
      const settingsData = insertNotificationSettingsSchema.parse(req.body);
      const settings = await storage.createOrUpdateNotificationSettings(settingsData);
      
      await storage.createAuditLog({
        eventType: "notification_settings_updated",
        payload: { settingsId: settings.id },
      });
      
      res.json(settings);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid settings data", details: error.errors });
      }
      console.error("Error updating notification settings:", error);
      res.status(500).json({ error: "Failed to update notification settings" });
    }
  });
  
  // Test notification (useful for testing email/webhook configurations)
  app.post("/api/notifications/test", async (req, res) => {
    try {
      const { type, channel } = req.body;
      
      const notification = await storage.createNotification({
        type: type || "test",
        channel: channel || "in_app",
        message: "This is a test notification to verify your notification settings are working correctly.",
        subject: "Test Notification",
        status: "pending",
      });
      
      res.json({ success: true, notification });
    } catch (error) {
      console.error("Error creating test notification:", error);
      res.status(500).json({ error: "Failed to create test notification" });
    }
  });
  
  app.post("/api/notifications/on-my-way", async (req, res) => {
    try {
      const { jobId, customerEmail, customerPhone, customerName, employeeName, destinationAddress, estimatedMinutes, startingLocation } = req.body;
      
      if (!jobId) {
        return res.status(400).json({ error: "Job ID is required" });
      }
      
      if (!customerEmail && !customerPhone) {
        return res.status(400).json({ error: "Customer email or phone is required" });
      }
      
      let message = `Hi${customerName ? ` ${customerName}` : ""}, this is ${employeeName || "a team member"} from DPS Plastering. I'm now on my way to you`;
      
      if (startingLocation) {
        message += `, leaving from ${startingLocation}`;
      }
      
      if (estimatedMinutes) {
        message += `. I should arrive in approximately ${estimatedMinutes} minutes`;
      }
      
      message += ". See you soon!";
      
      const notification = await storage.createNotification({
        type: "on_my_way",
        channel: customerEmail ? "email" : "sms",
        recipientEmail: customerEmail || undefined,
        message,
        subject: "DPS Plastering - On My Way",
        status: "pending",
        payload: {
          jobId,
          customerName,
          customerPhone,
          employeeName,
          destinationAddress,
          estimatedMinutes,
          startingLocation,
        },
      });
      
      await storage.createAuditLog({
        eventType: "client_notification_sent",
        payload: { 
          notificationId: notification.id,
          jobId,
          type: "on_my_way",
          channel: customerEmail ? "email" : "sms",
        },
      });
      
      console.log(`On-my-way notification created for job ${jobId}:`, message);
      
      res.json({ success: true, notification, message });
    } catch (error) {
      console.error("Error sending on-my-way notification:", error);
      res.status(500).json({ error: "Failed to send notification" });
    }
  });
  
  // Get notification preferences
  app.get("/api/notification-preferences", async (req, res) => {
    try {
      const userId = (req.query.userId as string) || "default";
      const prefs = await storage.getNotificationPreferences(userId);
      
      if (!prefs) {
        return res.json({
          id: null,
          userId,
          email: null,
          emailOnNewInvoice: true,
          emailOnHighValue: true,
          highValueThreshold: 5000,
          createdAt: null,
          updatedAt: null,
        });
      }
      
      res.json(prefs);
    } catch (error) {
      console.error("Error fetching notification preferences:", error);
      res.status(500).json({ error: "Failed to fetch notification preferences" });
    }
  });
  
  // Update notification preferences
  app.put("/api/notification-preferences", async (req, res) => {
    try {
      const prefsData = insertNotificationPreferencesSchema.parse({
        ...req.body,
        userId: req.body.userId || "default",
      });
      const prefs = await storage.createOrUpdateNotificationPreferences(prefsData);
      
      await storage.createAuditLog({
        eventType: "notification_preferences_updated",
        payload: { userId: prefs.userId },
      });
      
      res.json(prefs);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid preferences data", details: error.errors });
      }
      console.error("Error updating notification preferences:", error);
      res.status(500).json({ error: "Failed to update notification preferences" });
    }
  });
  
  // Get dashboard settings
  app.get("/api/dashboard/settings", async (req, res) => {
    try {
      const userId = (req.query.userId as string) || "default";
      const settings = await storage.getDashboardSettings(userId);
      
      if (!settings) {
        return res.json({
          id: null,
          userId,
          widgetOrder: ["stats", "quick-actions", "due-soon", "pending-bills", "integrations", "activity"],
          hiddenWidgets: [],
          layoutMode: "grid",
          widgetSizes: {},
          createdAt: null,
          updatedAt: null,
        });
      }
      
      res.json(settings);
    } catch (error) {
      console.error("Error fetching dashboard settings:", error);
      res.status(500).json({ error: "Failed to fetch dashboard settings" });
    }
  });
  
  // Update dashboard settings
  app.put("/api/dashboard/settings", async (req, res) => {
    try {
      const userId = (req.body.userId as string) || "default";
      const settingsData = updateDashboardSettingsSchema.parse(req.body);
      const settings = await storage.updateDashboardSettings(userId, settingsData);
      
      await storage.createAuditLog({
        eventType: "dashboard_settings_updated",
        payload: { 
          userId, 
          widgetOrder: settingsData.widgetOrder, 
          hiddenWidgets: settingsData.hiddenWidgets,
          layoutMode: settingsData.layoutMode,
          widgetSizes: settingsData.widgetSizes,
        },
      });
      
      res.json(settings);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid settings data", details: error.errors });
      }
      console.error("Error updating dashboard settings:", error);
      res.status(500).json({ error: "Failed to update dashboard settings" });
    }
  });

  // Company Branding
  app.get("/api/company-branding", async (req, res) => {
    try {
      const branding = await storage.getCompanyBranding();
      if (!branding) {
        return res.json({
          id: null,
          companyName: "Company Name",
          tradingName: null,
          logoUrl: null,
          primaryColor: "#0ea5e9",
          secondaryColor: "#1e293b",
          accentColor: "#10b981",
          address: null,
          city: null,
          state: null,
          postcode: null,
          country: "Australia",
          phone: null,
          email: null,
          website: null,
          abn: null,
          acn: null,
          bankName: null,
          bankBsb: null,
          bankAccount: null,
          paymentTerms: "Payment due within 14 days",
          invoiceNotes: null,
          quoteNotes: null,
          createdAt: null,
          updatedAt: null,
        });
      }
      res.json(branding);
    } catch (error) {
      console.error("Error fetching company branding:", error);
      res.status(500).json({ error: "Failed to fetch company branding" });
    }
  });

  app.put("/api/company-branding", async (req, res) => {
    try {
      const brandingData = updateCompanyBrandingSchema.parse(req.body);
      const branding = await storage.updateCompanyBranding(brandingData);
      
      await storage.createAuditLog({
        eventType: "company_branding_updated",
        payload: brandingData,
      });
      
      res.json(branding);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid branding data", details: error.errors });
      }
      console.error("Error updating company branding:", error);
      res.status(500).json({ error: "Failed to update company branding" });
    }
  });

  // ============== BUSINESS SETTINGS ROUTES ==============
  
  // Get business settings (AI scope focus, defaults, etc.)
  app.get("/api/business-settings", async (req, res) => {
    try {
      const [settings] = await db.select().from(businessSettings).limit(1);
      if (!settings) {
        // Return default settings if none exist
        return res.json({
          id: null,
          scopeFocus: null,
          defaultJobType: null,
          aiConfidenceThreshold: 80,
          aiAutoProcess: true,
          scopeDetailLevel: "detailed",
          enableRoomBreakdown: true,
          includeCostEstimates: true,
          updatedAt: null,
          updatedBy: null,
        });
      }
      res.json(settings);
    } catch (error) {
      console.error("Error fetching business settings:", error);
      res.status(500).json({ error: "Failed to fetch business settings" });
    }
  });

  // Update business settings
  app.put("/api/business-settings", async (req, res) => {
    try {
      const userId = (req as any).user?.id || req.session?.userId;
      const updateData = {
        ...req.body,
        updatedAt: new Date(),
        updatedBy: userId || null,
      };
      
      // Check if settings exist
      const [existing] = await db.select().from(businessSettings).limit(1);
      
      let result;
      if (existing) {
        // Update existing
        [result] = await db.update(businessSettings)
          .set(updateData)
          .where(eq(businessSettings.id, existing.id))
          .returning();
      } else {
        // Create new
        [result] = await db.insert(businessSettings)
          .values(updateData)
          .returning();
      }
      
      await storage.createAuditLog({
        eventType: "business_settings_updated",
        payload: updateData,
      });
      
      res.json(result);
    } catch (error) {
      console.error("Error updating business settings:", error);
      res.status(500).json({ error: "Failed to update business settings" });
    }
  });

  // Get user's role and permissions for role-based dashboard
  app.get("/api/dashboard/role", async (req, res) => {
    try {
      // Get userId from session (set by email/password login)
      const sessionUserId = req.session?.userId;
      
      // Debug logging
      console.log("[Role Debug] Session userId:", sessionUserId);
      
      if (!sessionUserId) {
        console.log("[Role Debug] No sessionUserId found, returning 401 (not authenticated yet)");
        return res.status(401).json({ error: "Not authenticated", role: null });
      }
      
      // Fetch user from database
      const [dbUser] = await db.select().from(users).where(eq(users.id, sessionUserId));
      
      console.log("[Role Debug] DB user:", dbUser ? { id: dbUser.id, email: dbUser.email, role: dbUser.role } : "not found");
      
      if (!dbUser) {
        return res.status(401).json({ error: "User not found", role: null });
      }
      
      // Find employee by email (the reliable identifier)
      const allEmployees = await storage.getEmployees();
      const employee = allEmployees.find(e => e.email?.toLowerCase() === dbUser.email?.toLowerCase());
      
      console.log("[Role Debug] Employee by email:", employee ? { id: employee.id, email: employee.email, role: employee.role } : "not found");
      
      // Priority: employee role > DB user role > default
      const role = employee?.role || dbUser?.role || "field_worker";
      console.log("[Role Debug] Final role determined:", role);
      
      const permissionsByRole: Record<string, string[]> = {
        field_worker: ["view_own_data", "clock_in_out", "view_own_timesheets", "view_jobs"],
        project_manager: ["view_own_data", "clock_in_out", "view_own_timesheets", "view_projects", "view_jobs", "manage_jobs"],
        admin: ["view_own_data", "clock_in_out", "view_own_timesheets", "view_projects", "view_jobs", "manage_jobs", "approve_timesheets", "manage_invoices", "export_payroll"],
        director: ["view_own_data", "clock_in_out", "view_own_timesheets", "view_projects", "view_jobs", "manage_jobs", "approve_timesheets", "manage_invoices", "export_payroll", "view_all_data", "manage_settings"],
      };
      
      res.json({ 
        role, 
        permissions: permissionsByRole[role] || permissionsByRole.field_worker,
        employeeId: employee?.id,
      });
    } catch (error) {
      console.error("Error fetching user role:", error);
      res.status(500).json({ error: "Failed to fetch user role" });
    }
  });

  // Field worker dashboard data
  app.get("/api/dashboard/field-worker", async (req, res) => {
    try {
      // Security: Only derive employeeId from session user, never from query params
      // This ensures field workers can only see their own data
      if (!req.session?.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const [dbUser] = await db.select().from(users).where(eq(users.id, req.session.userId));
      if (!dbUser) {
        return res.status(401).json({ error: "User not found" });
      }
      
      const allEmployees = await storage.getEmployees();
      const sessionEmployee = allEmployees.find(e => e.email?.toLowerCase() === dbUser.email?.toLowerCase());
      const employeeId = sessionEmployee?.id || 0;
      
      if (!employeeId) {
        return res.json({
          weeklyHours: 0,
          targetHours: 38,
          monthlyRollingAverage: 0,
          isCompliant: false,
          recentEntries: [],
          activeEntry: null,
          weekStart: null,
          weekEnd: null,
          timeSummary: {
            totalEntries: 0,
            workHours: 0,
            pendingEntries: 0,
            travelHours: 0,
            kilometers: 0,
            totalEarnings: 0,
          },
          balance: 0,
        });
      }
      
      // Calculate current week (Monday-Sunday)
      const now = new Date();
      const dayOfWeek = now.getDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() + diffToMonday);
      weekStart.setHours(0, 0, 0, 0);
      
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      weekEnd.setHours(23, 59, 59, 999);
      
      // Get weekly hours
      const weeklyHours = await storage.calculateEmployeeWeeklyHours(employeeId, weekStart, weekEnd);
      
      // Get last 4 weeks for rolling average
      const fourWeeksAgo = new Date(weekStart);
      fourWeeksAgo.setDate(fourWeeksAgo.getDate() - 28);
      const monthlyEntries = await storage.getTimeEntries({ 
        employeeId, 
        startDate: fourWeeksAgo, 
        endDate: weekEnd 
      });
      const monthlyTotalHours = monthlyEntries.reduce((sum, e) => sum + (e.totalHours || 0), 0);
      const monthlyRollingAverage = monthlyTotalHours / 4;
      
      // Get recent entries (last 7)
      const allEntries = await storage.getTimeEntries({ employeeId });
      const recentEntries = allEntries.slice(0, 7);
      
      // Get active time entry
      const activeEntry = await storage.getActiveTimeEntry(employeeId);
      
      const isCompliant = weeklyHours >= 38 || monthlyRollingAverage >= 38;
      
      // Get time entries for this week to calculate punctuality
      const weeklyEntries = await storage.getTimeEntries({ 
        employeeId, 
        startDate: weekStart, 
        endDate: weekEnd 
      });
      
      // Calculate punctuality metrics - group by day and only consider first clock-in of each day
      // Group entries by calendar day, keeping only the earliest clock-in per day
      const entriesByDay = new Map<string, Date>();
      for (const entry of weeklyEntries) {
        const clockInTime = new Date(entry.clockIn);
        const dateKey = clockInTime.toISOString().split('T')[0]; // YYYY-MM-DD
        
        const existingEntry = entriesByDay.get(dateKey);
        if (!existingEntry || clockInTime < existingEntry) {
          entriesByDay.set(dateKey, clockInTime);
        }
      }
      
      // Now evaluate punctuality based on earliest clock-in per day
      let onTimeCount = 0;
      let lateCount = 0;
      let currentStreak = 0;
      let streakBroken = false;
      
      // Sort days descending for streak calculation
      const sortedDays = Array.from(entriesByDay.entries())
        .sort((a, b) => b[0].localeCompare(a[0])); // Most recent first
      
      for (const [dateKey, firstClockIn] of sortedDays) {
        const clockInHour = firstClockIn.getHours();
        const clockInMinute = firstClockIn.getMinutes();
        
        // On time if before or at 7:00 AM (allowing up to 7:00:00)
        const isOnTime = clockInHour < 7 || (clockInHour === 7 && clockInMinute === 0);
        
        if (isOnTime) {
          onTimeCount++;
          if (!streakBroken) {
            currentStreak++;
          }
        } else {
          lateCount++;
          streakBroken = true;
        }
      }
      
      const totalClockIns = onTimeCount + lateCount;
      const punctualityPercentage = totalClockIns > 0 ? Math.round((onTimeCount / totalClockIns) * 100) : 100;
      
      // Calculate job log quality score
      const dailyLogs = await storage.getDailyLogs({ createdById: employeeId });
      const weeklyLogs = dailyLogs.filter(log => {
        const logDate = new Date(log.date);
        return logDate >= weekStart && logDate <= weekEnd;
      });
      
      const calculateLogQualityScore = (log: any): number => {
        let score = 0;
        
        // workPerformed filled: +20 points
        if (log.workPerformed && log.workPerformed.trim().length > 0) {
          score += 20;
        }
        
        // materialsUsed filled: +15 points (using materialsNeeded field)
        if (log.materialsNeeded && log.materialsNeeded.trim().length > 0) {
          score += 15;
        }
        
        // issuesEncountered filled: +15 points (using defectsAndErrors or disruptions)
        if ((log.defectsAndErrors && log.defectsAndErrors.trim().length > 0) ||
            (log.disruptions && log.disruptions.trim().length > 0)) {
          score += 15;
        }
        
        // qualityChecks filled: +15 points (using scheduleStatus or workRemaining)
        if (log.scheduleStatus || (log.workRemaining && log.workRemaining.trim().length > 0)) {
          score += 15;
        }
        
        // photos attached: +15 points
        if (log.photosUploaded && log.photosUploaded > 0) {
          score += 15;
        }
        
        // safety fields filled: +20 points (siteCleanliness and swmsFollowed)
        let safetyScore = 0;
        if (log.siteCleanliness && log.siteCleanliness.trim().length > 0) {
          safetyScore += 10;
        }
        if (log.swmsFollowed !== undefined && log.swmsFollowed !== null) {
          safetyScore += 10;
        }
        score += safetyScore;
        
        return score;
      };
      
      const logQualityScores = weeklyLogs.map(calculateLogQualityScore);
      const averageLogQuality = logQualityScores.length > 0 
        ? Math.round(logQualityScores.reduce((a, b) => a + b, 0) / logQualityScores.length)
        : 0;
      
      // Get employee details for defect matching
      const employee = await storage.getEmployee(employeeId);
      const employeeName = employee ? `${employee.firstName} ${employee.lastName}` : '';
      
      // Get defect counts
      const allDefects = await storage.getJobDefects();
      const employeeDefects = allDefects.filter(d => 
        d.responsibleEmployeeId === employeeId ||
        d.assignedTo === employeeId ||
        (d.reportedBy && d.reportedBy.toLowerCase().includes(employeeName.toLowerCase()))
      );
      
      const openDefects = employeeDefects.filter(d => 
        ['reported', 'assigned', 'in_progress'].includes(d.status)
      ).length;
      
      const resolvedDefects = employeeDefects.filter(d => 
        ['fixed', 'verified', 'closed'].includes(d.status)
      ).length;
      
      // Calculate productivity rate
      const productivityRate = Math.min(Math.round((weeklyHours / 38) * 100), 100);
      
      // Calculate time summary for dashboard (entries, travel, earnings)
      // Only include completed or approved travel segments for accurate weekly totals
      const allEmployeeTravelSegments = await storage.getTravelSegments({
        employeeId,
        startDate: weekStart,
        endDate: weekEnd,
      });
      // Filter to only completed/approved segments that have calculated hours
      const weeklyTravelSegments = allEmployeeTravelSegments.filter(t => 
        ['completed', 'approved'].includes(t.status) && t.travelHours != null
      );
      
      const totalWorkHours = weeklyEntries.reduce((sum, e) => sum + (e.totalHours || 0), 0);
      const totalTravelHours = weeklyTravelSegments.reduce((sum, t) => sum + (t.travelHours || 0), 0);
      const totalKilometers = weeklyTravelSegments.reduce((sum, t) => sum + (t.distanceKm || 0), 0);
      const pendingEntriesCount = weeklyEntries.filter(e => e.status === 'pending').length;
      
      // Calculate earnings based on employee hourly rate
      const employeeHourlyRate = employee?.hourlyRate || 0;
      const workEarnings = totalWorkHours * employeeHourlyRate;
      const travelEarnings = totalTravelHours * employeeHourlyRate;
      const totalEarnings = workEarnings + travelEarnings;
      
      // Generate AI Productivity Insights
      let aiInsight = '';
      try {
        const openai = new OpenAI();
        const insightPrompt = `You are a supportive construction team manager providing a brief productivity insight. Based on these metrics for a field worker this week:
- Hours worked: ${weeklyHours.toFixed(1)} / 38 target hours
- Punctuality: ${punctualityPercentage}% on-time arrivals
- Job log quality score: ${averageLogQuality}/100
- Defects: ${openDefects} open, ${resolvedDefects} resolved

Write exactly 2 short, encouraging sentences (max 30 words total) summarizing their performance. Be honest but positive. Focus on actionable encouragement.`;

        const response = await openai.chat.completions.create({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: insightPrompt }],
          max_tokens: 100,
          temperature: 0.7,
        });
        
        aiInsight = response.choices[0]?.message?.content?.trim() || '';
      } catch (aiError) {
        console.error("Error generating AI insight:", aiError);
        aiInsight = "Keep up the great work! Your consistent effort is building a strong track record.";
      }
      
      res.json({
        weeklyHours: Math.round(weeklyHours * 100) / 100,
        targetHours: 38,
        monthlyRollingAverage: Math.round(monthlyRollingAverage * 100) / 100,
        isCompliant,
        recentEntries,
        activeEntry,
        weekStart: weekStart.toISOString(),
        weekEnd: weekEnd.toISOString(),
        // New punctuality metrics
        punctuality: {
          onTimeCount,
          lateCount,
          totalClockIns,
          percentage: punctualityPercentage,
          currentStreak,
        },
        // Job log quality
        logQuality: {
          score: averageLogQuality,
          logsThisWeek: weeklyLogs.length,
        },
        // Defect counts
        defects: {
          open: openDefects,
          resolved: resolvedDefects,
          total: employeeDefects.length,
        },
        // Productivity rate
        productivityRate,
        // AI insights
        aiInsight,
        // Time summary for dashboard
        timeSummary: {
          totalEntries: weeklyEntries.length,
          workHours: Math.round(totalWorkHours * 10) / 10,
          pendingEntries: pendingEntriesCount,
          travelHours: Math.round(totalTravelHours * 10) / 10,
          kilometers: Math.round(totalKilometers * 10) / 10,
          totalEarnings: Math.round(totalEarnings * 100) / 100,
        },
        // Employee balance (money owed)
        balance: employee?.balance || 0,
      });
    } catch (error) {
      console.error("Error fetching field worker dashboard:", error);
      res.status(500).json({ error: "Failed to fetch field worker dashboard data" });
    }
  });

  // Field worker weekly schedule
  app.get("/api/dashboard/field-worker/schedule", async (req, res) => {
    try {
      let employeeId = parseInt(req.query.employeeId as string);
      
      // If no employeeId provided, try to get from session user
      if (!employeeId && req.session?.userId) {
        const [dbUser] = await db.select().from(users).where(eq(users.id, req.session.userId));
        if (dbUser) {
          const allEmployees = await storage.getEmployees();
          const employee = allEmployees.find(e => e.email?.toLowerCase() === dbUser.email?.toLowerCase());
          employeeId = employee?.id || 0;
        }
      }
      
      if (!employeeId) {
        return res.json([]);
      }
      
      // Calculate current week (Monday-Sunday)
      const now = new Date();
      const dayOfWeek = now.getDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() + diffToMonday);
      weekStart.setHours(0, 0, 0, 0);
      
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      weekEnd.setHours(23, 59, 59, 999);
      
      // Get job orders for this employee for the week
      const employeeOrders = await storage.getJobOrdersByEmployeeAndDateRange(employeeId, weekStart, weekEnd);
      
      // Get all job orders in the date range to find coworkers
      const allOrders = await storage.getJobOrdersByDateRange(weekStart, weekEnd);
      
      // Get all employees for name lookup
      const employees = await storage.getEmployees();
      const employeeMap = new Map(employees.map(e => [e.id, e]));
      
      // Day names for formatting
      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      
      // Build the weekly schedule grouped by date
      const scheduleMap = new Map<string, {
        id: number;
        date: string;
        dayName: string;
        jobOrders: Array<{
          id: number;
          orderNumber: string;
          jobId: string;
          jobName: string | null;
          title: string;
          siteAddress: string | null;
          scheduledStartTime: string | null;
          scheduledEndTime: string | null;
          status: string;
          priority: string | null;
          coworkers: Array<{ id: number; name: string; role: string | null }>;
        }>;
      }>();
      
      // Initialize all 7 days of the week
      for (let i = 0; i < 7; i++) {
        const date = new Date(weekStart);
        date.setDate(weekStart.getDate() + i);
        const dateStr = date.toISOString().split('T')[0];
        scheduleMap.set(dateStr, {
          id: i,
          date: date.toISOString(),
          dayName: dayNames[date.getDay()],
          jobOrders: [],
        });
      }
      
      // Process each job order for this employee
      for (const order of employeeOrders) {
        if (!order.scheduledDate) continue;
        
        const orderDate = new Date(order.scheduledDate);
        const dateStr = orderDate.toISOString().split('T')[0];
        
        // Find coworkers: other employees assigned to the same job on the same day
        const coworkers = allOrders
          .filter(o => 
            o.id !== order.id &&
            o.jobId === order.jobId &&
            o.scheduledDate &&
            new Date(o.scheduledDate).toISOString().split('T')[0] === dateStr &&
            o.assignedToId &&
            o.assignedToId !== employeeId
          )
          .map(o => {
            const emp = o.assignedToId ? employeeMap.get(o.assignedToId) : null;
            return {
              id: o.assignedToId || 0,
              name: emp ? `${emp.firstName} ${emp.lastName}` : (o.assignedToName || 'Unknown'),
              role: emp?.role || null,
            };
          })
          .filter((v, i, a) => a.findIndex(t => t.id === v.id) === i); // Unique by employee id
        
        const scheduleDay = scheduleMap.get(dateStr);
        if (scheduleDay) {
          scheduleDay.jobOrders.push({
            id: order.id,
            orderNumber: order.orderNumber,
            jobId: order.jobId,
            jobName: order.jobName,
            title: order.title,
            siteAddress: order.siteAddress,
            scheduledStartTime: order.scheduledStartTime,
            scheduledEndTime: order.scheduledEndTime,
            status: order.status,
            priority: order.priority,
            coworkers,
          });
        }
      }
      
      // Convert map to sorted array
      const schedule = Array.from(scheduleMap.values())
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      
      res.json(schedule);
    } catch (error) {
      console.error("Error fetching field worker schedule:", error);
      res.status(500).json({ error: "Failed to fetch weekly schedule" });
    }
  });

  // Project manager dashboard data
  app.get("/api/dashboard/project-manager", async (req, res) => {
    try {
      const jobs = await storage.getCachedJobtreadJobs();
      // Active jobs include all jobs except closed/completed/cancelled
      const closedStatuses = ["closed", "completed", "cancelled", "lost", "archived"];
      const activeJobs = jobs.filter(j => !closedStatuses.includes((j.status || "").toLowerCase()));
      const pendingJobs = jobs.filter(j => (j.status || "").toLowerCase() === "pending" || (j.status || "").toLowerCase() === "lead");
      const completedJobs = jobs.filter(j => (j.status || "").toLowerCase() === "closed" || (j.status || "").toLowerCase() === "completed");
      const recentJobs = jobs.slice(0, 10);
      
      // Get budget data from job budgets
      const allBudgets = await storage.getAllJobBudgets();
      const totalBudget = allBudgets.reduce((sum, b) => sum + (b.totalBudget || 0), 0);
      const totalSpent = allBudgets.reduce((sum, b) => sum + (b.laborBudget || 0) + (b.materialsBudget || 0), 0);
      
      res.json({
        totalActiveProjects: activeJobs.length,
        activeJobs: activeJobs.length,
        pendingAttention: pendingJobs.length,
        recentJobs,
        jobsByStatus: {
          active: activeJobs.length,
          approved: jobs.filter(j => (j.status || "").toLowerCase() === "approved").length,
          pending: jobs.filter(j => (j.status || "").toLowerCase() === "pending" || (j.status || "").toLowerCase() === "lead").length,
          created: jobs.filter(j => (j.status || "").toLowerCase() === "created").length,
          closed: jobs.filter(j => (j.status || "").toLowerCase() === "closed").length,
          completed: completedJobs.length,
        },
        budgetSummary: {
          totalBudget,
          totalSpent,
          remaining: totalBudget - totalSpent,
        },
      });
    } catch (error) {
      console.error("Error fetching project manager dashboard:", error);
      res.status(500).json({ error: "Failed to fetch project manager dashboard data" });
    }
  });

  // Admin dashboard data
  app.get("/api/dashboard/admin", async (req, res) => {
    try {
      // Get pending timesheets
      const timeEntries = await storage.getTimeEntries({ status: "pending" });
      const pendingTimesheets = timeEntries.slice(0, 20);
      
      // Get pending invoices/bills
      const pendingBills = await storage.getProcessedEmails("pending");
      
      // Get stats
      const stats = await storage.getStats();
      
      // Get employees count
      const employees = await storage.getEmployees();
      const activeEmployees = employees.filter(e => e.status === "active");
      
      // Get recent approved invoices
      const approvedInvoices = await storage.getProcessedEmails("approved");
      const recentApprovals = approvedInvoices.slice(0, 10);
      
      // Calculate total approved today
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const totalApprovedToday = approvedInvoices.filter(inv => {
        if (!inv.approvedAt) return false;
        const approvedDate = new Date(inv.approvedAt);
        return approvedDate >= today;
      }).length;
      
      res.json({
        pendingTimesheetsCount: timeEntries.length,
        pendingTimesheets,
        pendingBillsCount: pendingBills.length,
        pendingBills: pendingBills.slice(0, 10),
        recentApprovals,
        employeesCount: activeEmployees.length,
        totalEmployees: employees.length,
        stats: {
          ...stats,
          pendingTimesheetsCount: timeEntries.length,
          pendingBillsCount: pendingBills.length,
          totalApprovedToday,
        },
      });
    } catch (error) {
      console.error("Error fetching admin dashboard:", error);
      res.status(500).json({ error: "Failed to fetch admin dashboard data" });
    }
  });

  // Director dashboard data - comprehensive view combining all dashboards
  app.get("/api/dashboard/director", async (req, res) => {
    try {
      // Get project manager data
      const jobs = await storage.getCachedJobtreadJobs();
      const activeJobs = jobs.filter(j => j.status === "approved" || j.status === "created" || j.status === "pending");
      const completedJobs = jobs.filter(j => j.status === "closed" || j.status === "completed");
      const allBudgets = await storage.getAllJobBudgets();
      const totalBudget = allBudgets.reduce((sum, b) => sum + (b.totalBudget || 0), 0);
      const totalSpent = allBudgets.reduce((sum, b) => sum + (b.laborBudget || 0) + (b.materialsBudget || 0), 0);
      
      const projectManagerData = {
        totalActiveProjects: activeJobs.length,
        activeJobs: activeJobs.length,
        pendingAttention: jobs.filter(j => j.status === "pending").length,
        recentJobs: jobs.slice(0, 10),
        jobsByStatus: {
          active: activeJobs.length,
          approved: jobs.filter(j => (j.status || "").toLowerCase() === "approved").length,
          pending: jobs.filter(j => (j.status || "").toLowerCase() === "pending" || (j.status || "").toLowerCase() === "lead").length,
          created: jobs.filter(j => (j.status || "").toLowerCase() === "created").length,
          closed: jobs.filter(j => (j.status || "").toLowerCase() === "closed").length,
          completed: completedJobs.length,
        },
        budgetSummary: {
          totalBudget,
          totalSpent,
          remaining: totalBudget - totalSpent,
        },
      };

      // Get admin data
      const timeEntries = await storage.getTimeEntries({ status: "pending" });
      const pendingBills = await storage.getProcessedEmails("pending");
      const stats = await storage.getStats();
      const approvedInvoices = await storage.getProcessedEmails("approved");
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const totalApprovedToday = approvedInvoices.filter(inv => {
        if (!inv.approvedAt) return false;
        const approvedDate = new Date(inv.approvedAt);
        return approvedDate >= today;
      }).length;

      const adminData = {
        pendingTimesheetsCount: timeEntries.length,
        pendingTimesheets: timeEntries.slice(0, 20),
        pendingBillsCount: pendingBills.length,
        pendingBills: pendingBills.slice(0, 10),
        recentApprovals: approvedInvoices.slice(0, 10),
        stats: {
          ...stats,
          pendingTimesheetsCount: timeEntries.length,
          pendingBillsCount: pendingBills.length,
          totalApprovedToday,
        },
      };

      // Get employee data
      const employees = await storage.getActiveEmployees();
      
      // Calculate KPIs
      const totalRevenue = approvedInvoices.reduce((sum, inv) => sum + (inv.total || 0), 0);
      const allEmails = await storage.getProcessedEmails();
      const totalCosts = allEmails.reduce((sum, email) => sum + (email.total || 0), 0);

      // Calculate this week's hours
      const now = new Date();
      const dayOfWeek = now.getDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() + diffToMonday);
      weekStart.setHours(0, 0, 0, 0);
      
      const allTimeEntries = await storage.getTimeEntries({});
      const thisWeekEntries = allTimeEntries.filter(entry => {
        if (!entry.clockIn) return false;
        const entryDate = new Date(entry.clockIn);
        return entryDate >= weekStart;
      });
      
      const hoursThisWeek = thisWeekEntries.reduce((sum, entry) => sum + (entry.totalHours || 0), 0);
      
      // Team hours by employee this week
      const teamHoursMap = new Map<number, { employeeId: number; name: string; hours: number }>();
      for (const entry of thisWeekEntries) {
        if (!entry.employeeId) continue;
        const existing = teamHoursMap.get(entry.employeeId);
        if (existing) {
          existing.hours += entry.totalHours || 0;
        } else {
          const emp = employees.find(e => e.id === entry.employeeId);
          teamHoursMap.set(entry.employeeId, {
            employeeId: entry.employeeId,
            name: emp ? `${emp.firstName} ${emp.lastName}` : `Employee ${entry.employeeId}`,
            hours: entry.totalHours || 0,
          });
        }
      }
      const topPerformers = Array.from(teamHoursMap.values())
        .sort((a, b) => b.hours - a.hours)
        .slice(0, 5);

      // Budget health - count jobs with budgets by status
      let jobsOverBudget = 0;
      let jobsUnderBudget = 0;
      let jobsOnTrack = 0;
      for (const budget of allBudgets) {
        if (!budget.totalBudget || budget.totalBudget === 0) continue;
        // Use status field for budget health
        if (budget.status === "over_budget") jobsOverBudget++;
        else if (budget.status === "active") jobsOnTrack++;
        else jobsUnderBudget++;
      }

      res.json({
        projectManagerData,
        adminData,
        kpis: {
          totalRevenue,
          totalCosts,
          activeEmployees: employees.length,
          activeJobs: activeJobs.length,
        },
        weeklyInsights: {
          hoursThisWeek: Math.round(hoursThisWeek * 10) / 10,
          timesheetsThisWeek: thisWeekEntries.length,
          topPerformers,
        },
        budgetHealth: {
          jobsOverBudget,
          jobsUnderBudget,
          jobsOnTrack,
          totalWithBudgets: jobsOverBudget + jobsUnderBudget + jobsOnTrack,
        },
      });
    } catch (error) {
      console.error("Error fetching director dashboard:", error);
      res.status(500).json({ error: "Failed to fetch director dashboard data" });
    }
  });

  // Get weekly hours compliance for an employee
  app.get("/api/dashboard/compliance/:employeeId", async (req, res) => {
    try {
      const employeeId = parseInt(req.params.employeeId);
      if (isNaN(employeeId)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      
      const limit = parseInt(req.query.limit as string) || 8;
      const compliance = await storage.getWeeklyHoursCompliance(employeeId, limit);
      
      res.json(compliance);
    } catch (error) {
      console.error("Error fetching compliance data:", error);
      res.status(500).json({ error: "Failed to fetch compliance data" });
    }
  });

  // Calculate compliance for all employees
  app.post("/api/dashboard/compliance/calculate", async (req, res) => {
    try {
      const employees = await storage.getActiveEmployees();
      const results: Array<{ employeeId: number; weeklyHours: number; isCompliant: boolean }> = [];
      
      // Calculate current week (Monday-Sunday)
      const now = new Date();
      const dayOfWeek = now.getDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() + diffToMonday);
      weekStart.setHours(0, 0, 0, 0);
      
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      weekEnd.setHours(23, 59, 59, 999);
      
      for (const employee of employees) {
        // Calculate weekly hours
        const weeklyHours = await storage.calculateEmployeeWeeklyHours(employee.id, weekStart, weekEnd);
        
        // Calculate 4-week rolling average
        const fourWeeksAgo = new Date(weekStart);
        fourWeeksAgo.setDate(fourWeeksAgo.getDate() - 28);
        const monthlyEntries = await storage.getTimeEntries({ 
          employeeId: employee.id, 
          startDate: fourWeeksAgo, 
          endDate: weekEnd 
        });
        const monthlyTotalHours = monthlyEntries.reduce((sum, e) => sum + (e.totalHours || 0), 0);
        const monthlyRollingAverage = monthlyTotalHours / 4;
        
        const isCompliant = weeklyHours >= 38 || monthlyRollingAverage >= 38;
        
        // Upsert compliance record
        await storage.upsertWeeklyHoursCompliance({
          employeeId: employee.id,
          weekStart,
          weekEnd,
          totalHours: weeklyHours,
          targetHours: 38,
          monthlyRollingAverage,
          isCompliant,
          notificationSent: false,
        });
        
        results.push({ employeeId: employee.id, weeklyHours, isCompliant });
      }
      
      await storage.createAuditLog({
        eventType: "compliance_calculated",
        payload: { employeeCount: employees.length, weekStart: weekStart.toISOString() },
      });
      
      res.json({ success: true, calculated: results.length, results });
    } catch (error) {
      console.error("Error calculating compliance:", error);
      res.status(500).json({ error: "Failed to calculate compliance" });
    }
  });

  // Export invoices to CSV
  app.get("/api/export/invoices/csv", requireFinancialAccess, async (req, res) => {
    try {
      const { generateInvoicesCSV } = await import("./exportService");
      const status = req.query.status as string | undefined;
      const startDate = req.query.startDate as string | undefined;
      const endDate = req.query.endDate as string | undefined;
      
      let invoices = await storage.getProcessedEmails(status === "all" ? undefined : status);
      
      if (startDate || endDate) {
        invoices = invoices.filter(inv => {
          if (!inv.invoiceDate) return false;
          const invDate = new Date(inv.invoiceDate);
          if (startDate && invDate < new Date(startDate)) return false;
          if (endDate) {
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            if (invDate > end) return false;
          }
          return true;
        });
      }
      
      const csv = generateInvoicesCSV(invoices);
      const filename = `invoices-export-${new Date().toISOString().split('T')[0]}.csv`;
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(csv);
    } catch (error) {
      console.error("Error exporting invoices to CSV:", error);
      res.status(500).json({ error: "Failed to export invoices to CSV" });
    }
  });

  // Export invoices to PDF
  app.get("/api/export/invoices/pdf", requireFinancialAccess, async (req, res) => {
    try {
      const { generateInvoicesPDF } = await import("./exportService");
      const status = req.query.status as string | undefined;
      const startDate = req.query.startDate as string | undefined;
      const endDate = req.query.endDate as string | undefined;
      
      let invoices = await storage.getProcessedEmails(status === "all" ? undefined : status);
      
      if (startDate || endDate) {
        invoices = invoices.filter(inv => {
          if (!inv.invoiceDate) return false;
          const invDate = new Date(inv.invoiceDate);
          if (startDate && invDate < new Date(startDate)) return false;
          if (endDate) {
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            if (invDate > end) return false;
          }
          return true;
        });
      }
      
      const pdfBuffer = await generateInvoicesPDF(invoices, { startDate, endDate });
      const filename = `invoices-export-${new Date().toISOString().split('T')[0]}.pdf`;
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error exporting invoices to PDF:", error);
      res.status(500).json({ error: "Failed to export invoices to PDF" });
    }
  });

  // ============= Financial Comparison API Endpoints =============
  
  // Get financial sync status for all systems
  app.get("/api/financials/sync-status", requireFinancialAccess, async (_req, res) => {
    try {
      const syncStatuses = await storage.getFinancialSyncStatus();
      res.json(syncStatuses);
    } catch (error) {
      console.error("Error fetching financial sync status:", error);
      res.status(500).json({ error: "Failed to fetch sync status" });
    }
  });

  // Sync Xero bills (ACCPAY) for a specific year
  app.post("/api/financials/sync-xero-bills", requireFinancialAccess, async (req, res) => {
    try {
      // Check if Xero is configured first
      if (!xero.isConfigured()) {
        return res.status(400).json({ 
          error: "Failed to sync Xero bills", 
          details: "Xero is not configured. Please set XERO_CLIENT_ID and XERO_CLIENT_SECRET." 
        });
      }
      
      // Check if Xero is connected
      const xeroStatus = await xero.getConnectionStatus();
      if (!xeroStatus.connected) {
        return res.status(400).json({ 
          error: "Failed to sync Xero bills", 
          details: "Xero is not connected. Please authorize Xero in Settings > Integrations." 
        });
      }
      
      const year = parseInt(req.body.year || req.query.year as string) || new Date().getFullYear();
      
      await storage.updateFinancialSyncStatus("xero_bills", {
        status: "syncing",
        yearSynced: year,
      });

      const bills = await xero.getAllBillsByYear(year);
      
      let syncedCount = 0;
      for (const bill of bills) {
        await storage.upsertXeroBill({
          xeroInvoiceId: bill.invoiceId,
          invoiceNumber: bill.invoiceNumber,
          vendorName: bill.vendorName,
          vendorId: bill.vendorId,
          invoiceDate: bill.invoiceDate,
          dueDate: bill.dueDate,
          total: bill.total ?? 0,
          subtotal: bill.subtotal ?? 0,
          taxAmount: bill.taxAmount ?? 0,
          currencyCode: bill.currencyCode,
          status: bill.status,
          amountPaid: bill.amountPaid ?? 0,
          amountDue: bill.amountDue ?? 0,
          fullyPaidOnDate: bill.fullyPaidOnDate,
          lineItems: bill.lineItems as any,
          reference: bill.reference,
        });
        syncedCount++;
      }

      await storage.updateFinancialSyncStatus("xero_bills", {
        status: "success",
        lastSyncAt: new Date(),
        recordCount: syncedCount,
        yearSynced: year,
        errorMessage: null,
      });

      res.json({ success: true, count: syncedCount, year });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      await storage.updateFinancialSyncStatus("xero_bills", {
        status: "error",
        errorMessage,
      });
      console.error("Error syncing Xero bills:", error);
      res.status(500).json({ error: "Failed to sync Xero bills", details: errorMessage });
    }
  });

  // Sync Xero sales invoices (ACCREC) for a specific year
  app.post("/api/financials/sync-xero-sales", requireFinancialAccess, async (req, res) => {
    try {
      // Check if Xero is configured first
      if (!xero.isConfigured()) {
        return res.status(400).json({ 
          error: "Failed to sync Xero sales invoices", 
          details: "Xero is not configured. Please set XERO_CLIENT_ID and XERO_CLIENT_SECRET." 
        });
      }
      
      // Check if Xero is connected
      const xeroStatus = await xero.getConnectionStatus();
      if (!xeroStatus.connected) {
        return res.status(400).json({ 
          error: "Failed to sync Xero sales invoices", 
          details: "Xero is not connected. Please authorize Xero in Settings > Integrations." 
        });
      }
      
      const year = parseInt(req.body.year || req.query.year as string) || new Date().getFullYear();
      
      await storage.updateFinancialSyncStatus("xero_sales", {
        status: "syncing",
        yearSynced: year,
      });

      const invoices = await xero.getAllSalesInvoicesByYear(year);
      
      let syncedCount = 0;
      for (const invoice of invoices) {
        await storage.upsertXeroSalesInvoice({
          xeroInvoiceId: invoice.invoiceId,
          invoiceNumber: invoice.invoiceNumber,
          customerName: invoice.customerName,
          customerId: invoice.customerId,
          invoiceDate: invoice.invoiceDate,
          dueDate: invoice.dueDate,
          total: invoice.total ?? 0,
          subtotal: invoice.subtotal ?? 0,
          taxAmount: invoice.taxAmount ?? 0,
          currencyCode: invoice.currencyCode,
          status: invoice.status,
          amountPaid: invoice.amountPaid ?? 0,
          amountDue: invoice.amountDue ?? 0,
          fullyPaidOnDate: invoice.fullyPaidOnDate,
          lineItems: invoice.lineItems as any,
          reference: invoice.reference,
        });
        syncedCount++;
      }

      await storage.updateFinancialSyncStatus("xero_sales", {
        status: "success",
        lastSyncAt: new Date(),
        recordCount: syncedCount,
        yearSynced: year,
        errorMessage: null,
      });

      res.json({ success: true, count: syncedCount, year });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      await storage.updateFinancialSyncStatus("xero_sales", {
        status: "error",
        errorMessage,
      });
      console.error("Error syncing Xero sales invoices:", error);
      res.status(500).json({ error: "Failed to sync Xero sales invoices", details: errorMessage });
    }
  });

  // Get cached Xero bills
  app.get("/api/financials/xero-bills", requireFinancialAccess, async (req, res) => {
    try {
      const year = req.query.year ? parseInt(req.query.year as string) : undefined;
      
      let bills;
      if (year) {
        bills = await storage.getXeroBillsByYear(year);
      } else {
        bills = await storage.getXeroBills();
      }
      
      res.json(bills);
    } catch (error) {
      console.error("Error fetching Xero bills:", error);
      res.status(500).json({ error: "Failed to fetch Xero bills" });
    }
  });

  // Get cached Xero sales invoices
  app.get("/api/financials/xero-sales", requireFinancialAccess, async (req, res) => {
    try {
      const year = req.query.year ? parseInt(req.query.year as string) : undefined;
      
      let invoices;
      if (year) {
        invoices = await storage.getXeroSalesInvoicesByYear(year);
      } else {
        invoices = await storage.getXeroSalesInvoices();
      }
      
      res.json(invoices);
    } catch (error) {
      console.error("Error fetching Xero sales invoices:", error);
      res.status(500).json({ error: "Failed to fetch Xero sales invoices" });
    }
  });

  // Financial Comparison - Compare invoices across Bridge and Xero
  app.post("/api/financials/compare", requireFinancialAccess, async (req, res) => {
    try {
      const year = parseInt(req.body.year || req.query.year as string) || new Date().getFullYear();
      const useAI = req.body.useAI !== false;

      // Fetch data from Bridge and Xero
      const [bridgeInvoices, xeroBills] = await Promise.all([
        storage.getProcessedEmails(),
        storage.getXeroBillsByYear(year),
      ]);

      // Filter Bridge invoices by year and status (approved/pending only)
      const relevantBridgeInvoices = bridgeInvoices.filter(inv => {
        if (inv.status !== 'approved' && inv.status !== 'pending') return false;
        if (!inv.invoiceDate) return false;
        const invYear = new Date(inv.invoiceDate).getFullYear();
        return invYear === year;
      });

      // Normalize vendor names for fuzzy matching
      const normalizeVendor = (name: string | null | undefined): string => {
        if (!name) return '';
        return name.toLowerCase().replace(/[^a-z0-9]/g, '').trim();
      };

      const normalizeInvoiceNumber = (num: string | null | undefined): string => {
        if (!num) return '';
        return num.toLowerCase().replace(/[^a-z0-9]/g, '').trim();
      };

      // Build lookup maps for matching
      const xeroMap = new Map<string, typeof xeroBills[0]>();
      for (const bill of xeroBills) {
        const key = `${normalizeVendor(bill.vendorName)}_${normalizeInvoiceNumber(bill.invoiceNumber)}`;
        if (key !== '_') xeroMap.set(key, bill);
      }

      const bridgeMap = new Map<string, typeof relevantBridgeInvoices[0]>();
      for (const inv of relevantBridgeInvoices) {
        const key = `${normalizeVendor(inv.vendorName)}_${normalizeInvoiceNumber(inv.invoiceNumber)}`;
        if (key !== '_') bridgeMap.set(key, inv);
      }

      // Find discrepancies
      const missingInXero: Array<{
        invoiceNumber: string | null;
        vendorName: string | null;
        bridgeAmount: number | null;
        date: string | null;
        status: string;
        bridgeId: number;
      }> = [];

      const missingInBridge: Array<{
        invoiceNumber: string | null;
        vendorName: string | null;
        amount: number | null;
        date: string | null;
        source: 'xero';
        sourceId: string;
      }> = [];

      const amountMismatches: Array<{
        invoiceNumber: string | null;
        vendorName: string | null;
        bridgeAmount: number | null;
        xeroAmount: number | null;
        date: string | null;
        bridgeId: number | null;
      }> = [];

      // Check Bridge invoices against Xero
      for (const bridgeInv of relevantBridgeInvoices) {
        const key = `${normalizeVendor(bridgeInv.vendorName)}_${normalizeInvoiceNumber(bridgeInv.invoiceNumber)}`;
        
        const xeroMatch = xeroMap.get(key);

        if (!xeroMatch && !bridgeInv.xeroSynced) {
          missingInXero.push({
            invoiceNumber: bridgeInv.invoiceNumber,
            vendorName: bridgeInv.vendorName,
            bridgeAmount: bridgeInv.total,
            date: bridgeInv.invoiceDate,
            status: bridgeInv.status,
            bridgeId: bridgeInv.id,
          });
        }

        // Check for amount mismatches
        if (xeroMatch) {
          const bridgeTotal = bridgeInv.total || 0;
          const xeroTotal = xeroMatch?.total || null;

          const tolerance = 0.01;
          const xeroMismatch = xeroTotal !== null && Math.abs(bridgeTotal - xeroTotal) > tolerance;

          if (xeroMismatch) {
            amountMismatches.push({
              invoiceNumber: bridgeInv.invoiceNumber,
              vendorName: bridgeInv.vendorName,
              bridgeAmount: bridgeTotal,
              xeroAmount: xeroTotal,
              date: bridgeInv.invoiceDate,
              bridgeId: bridgeInv.id,
            });
          }
        }
      }

      // Check for items in Xero not in Bridge
      for (const bill of xeroBills) {
        const key = `${normalizeVendor(bill.vendorName)}_${normalizeInvoiceNumber(bill.invoiceNumber)}`;
        if (!bridgeMap.has(key)) {
          missingInBridge.push({
            invoiceNumber: bill.invoiceNumber,
            vendorName: bill.vendorName,
            amount: bill.total,
            date: bill.invoiceDate,
            source: 'xero',
            sourceId: bill.xeroInvoiceId,
          });
        }
      }

      const totalDiscrepancies = missingInXero.length + missingInBridge.length + amountMismatches.length;

      // Generate AI summary if requested
      let aiSummary: string | null = null;
      if (useAI && totalDiscrepancies > 0 && process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
        try {
          const summaryPrompt = `You are a financial analyst reviewing invoice discrepancies for a plastering company.

Summary of discrepancies found for year ${year}:
- Missing in Xero: ${missingInXero.length} invoices (total value: $${missingInXero.reduce((s, i) => s + (i.bridgeAmount || 0), 0).toFixed(2)})
- Missing in Bridge: ${missingInBridge.length} bills from Xero (total value: $${missingInBridge.reduce((s, i) => s + (i.amount || 0), 0).toFixed(2)})
- Amount mismatches: ${amountMismatches.length} invoices with different amounts across systems

Top vendors affected:
${[...new Set([...missingInXero.map(i => i.vendorName)])].slice(0, 5).join(', ')}

Provide a brief (2-3 paragraphs) analysis including:
1. High-priority issues that need immediate attention
2. Patterns or trends in the discrepancies
3. Recommended next steps for the accounting team

Keep the tone professional but clear.`;

          const response = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [
              { role: "system", content: "You are a helpful financial analyst assistant." },
              { role: "user", content: summaryPrompt },
            ],
            max_tokens: 500,
          });

          aiSummary = response.choices[0]?.message?.content || null;
        } catch (aiError) {
          console.error("Error generating AI summary:", aiError);
        }
      }

      res.json({
        year,
        summary: {
          bridgeCount: relevantBridgeInvoices.length,
          bridgeTotal: relevantBridgeInvoices.reduce((s, i) => s + (i.total || 0), 0),
          xeroCount: xeroBills.length,
          xeroTotal: xeroBills.reduce((s, b) => s + (b.total || 0), 0),
          totalDiscrepancies,
        },
        discrepancies: {
          missingInXero,
          missingInBridge,
          amountMismatches,
        },
        aiSummary,
      });
    } catch (error) {
      console.error("Error running financial comparison:", error);
      res.status(500).json({ error: "Failed to run financial comparison" });
    }
  });

  // ============================================
  // BUILDERS MODULE
  // ============================================

  // Get all builders
  app.get("/api/builders", async (req, res) => {
    try {
      const allBuilders = await storage.getBuilders();
      res.json(allBuilders);
    } catch (error) {
      console.error("Error fetching builders:", error);
      res.status(500).json({ error: "Failed to fetch builders" });
    }
  });

  // Get builder by ID
  app.get("/api/builders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid builder ID" });
      }
      const builder = await storage.getBuilderById(id);
      if (!builder) {
        return res.status(404).json({ error: "Builder not found" });
      }
      res.json(builder);
    } catch (error) {
      console.error("Error fetching builder:", error);
      res.status(500).json({ error: "Failed to fetch builder" });
    }
  });

  // Create builder
  app.post("/api/builders", async (req, res) => {
    try {
      const parsed = insertBuilderSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid builder data", details: parsed.error.errors });
      }
      const builder = await storage.createBuilder(parsed.data);
      res.status(201).json(builder);
    } catch (error) {
      console.error("Error creating builder:", error);
      res.status(500).json({ error: "Failed to create builder" });
    }
  });

  // Update builder
  app.patch("/api/builders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid builder ID" });
      }
      const builder = await storage.updateBuilder(id, req.body);
      if (!builder) {
        return res.status(404).json({ error: "Builder not found" });
      }
      res.json(builder);
    } catch (error) {
      console.error("Error updating builder:", error);
      res.status(500).json({ error: "Failed to update builder" });
    }
  });

  // Delete builder
  app.delete("/api/builders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid builder ID" });
      }
      await storage.deleteBuilder(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting builder:", error);
      res.status(500).json({ error: "Failed to delete builder" });
    }
  });

  // ============================================
  // TIME TRACKING MODULE
  // ============================================

  // Employee Endpoints
  app.get("/api/employees", async (req, res) => {
    try {
      // Get userId from session (set by email/password login)
      const sessionUserId = req.session?.userId;
      
      let employeesList = await storage.getEmployees();
      
      // Field workers only see themselves
      if (sessionUserId) {
        const [dbUser] = await db.select().from(users).where(eq(users.id, sessionUserId));
        if (dbUser) {
          const currentEmployee = employeesList.find(e => e.email?.toLowerCase() === dbUser.email?.toLowerCase());
          if (currentEmployee && currentEmployee.role === "field_worker") {
            employeesList = employeesList.filter(e => e.id === currentEmployee.id);
            console.log(`[Role Filter] Field worker ${currentEmployee.id} sees only their own employee record`);
          }
        }
      }
      
      res.json(employeesList);
    } catch (error) {
      console.error("Error fetching employees:", error);
      res.status(500).json({ error: "Failed to fetch employees" });
    }
  });

  app.get("/api/employees/me", async (req, res) => {
    try {
      // Get userId from session (set by email/password login)
      const sessionUserId = req.session?.userId;
      
      console.log(`[Employee Lookup] Session userId: ${sessionUserId}`);
      
      if (!sessionUserId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      // Fetch user from database
      const [dbUser] = await db.select().from(users).where(eq(users.id, sessionUserId));
      if (!dbUser) {
        return res.status(401).json({ error: "User not found" });
      }
      
      console.log(`[Employee Lookup] DB User: ${dbUser.email}`);
      
      // Find employee by email (the reliable identifier)
      const allEmployees = await storage.getEmployees();
      let employee = allEmployees.find(e => e.email?.toLowerCase() === dbUser.email?.toLowerCase());
      
      console.log(`[Employee Lookup] Employee by email: ${employee ? `${employee.firstName} ${employee.lastName} (${employee.id})` : 'None'}`);
      
      // Special handling for admin user - auto-create employee profile if needed
      if (!employee && dbUser.email) {
        const adminEmail = process.env.ADMIN_EMAIL;
        if (adminEmail && dbUser.email.toLowerCase() === adminEmail.toLowerCase()) {
          // Check if there's a director/admin employee we can link to
          const adminEmployee = allEmployees.find(
            emp => emp.role === 'director' || emp.role === 'admin' || emp.role === 'manager'
          );
          
          if (adminEmployee) {
            employee = adminEmployee;
            console.log(`Using admin employee ${adminEmployee.id} for admin user`);
          } else {
            // Create a new admin employee profile
            employee = await storage.createEmployee({
              firstName: dbUser.firstName || 'Admin',
              lastName: dbUser.lastName || 'User',
              email: dbUser.email,
              role: 'director',
              hourlyRate: 50,
            });
            console.log(`Auto-created admin employee ${employee.id} for user ${sessionUserId}`);
          }
        }
      }
      
      if (!employee) {
        return res.status(404).json({ error: "No employee profile found for this user" });
      }
      
      res.json(employee);
    } catch (error) {
      console.error("Error fetching current employee:", error);
      res.status(500).json({ error: "Failed to fetch employee profile" });
    }
  });

  app.get("/api/employees/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      const employee = await storage.getEmployee(id);
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }
      res.json(employee);
    } catch (error) {
      console.error("Error fetching employee:", error);
      res.status(500).json({ error: "Failed to fetch employee" });
    }
  });

  app.post("/api/employees", async (req, res) => {
    try {
      const data = insertEmployeeSchema.parse(req.body);
      const employee = await storage.createEmployee(data);
      
      let userCreated = false;
      let emailSent = false;
      let tempPassword: string | undefined;
      
      // If employee has email, automatically create user account and send invite
      if (employee.email) {
        try {
          // Check if user already exists with this email
          const [existingUser] = await db.select().from(users).where(eq(users.email, employee.email.toLowerCase())).limit(1);
          
          if (existingUser) {
            // Link existing user to this employee
            await db.update(employees).set({ userId: existingUser.id }).where(eq(employees.id, employee.id));
            userCreated = true;
            console.log(`[Employee Create] Linked existing user ${existingUser.email} to employee ${employee.id}`);
          } else {
            // Create new user account with temporary password
            tempPassword = Math.random().toString(36).slice(-8) + Math.random().toString(36).slice(-4).toUpperCase() + "!";
            const hashedPassword = await bcrypt.hash(tempPassword, 10);
            
            const [newUser] = await db.insert(users).values({
              email: employee.email.toLowerCase(),
              password: hashedPassword,
              firstName: employee.firstName,
              lastName: employee.lastName,
              role: employee.role || "field_worker",
            }).returning();
            
            // Link the new user to the employee
            await db.update(employees).set({ userId: newUser.id }).where(eq(employees.id, employee.id));
            userCreated = true;
            
            console.log(`[Employee Create] Created user account for ${employee.email}`);
            
            // Send welcome email with login credentials
            const protocol = req.headers['x-forwarded-proto'] || 'https';
            const host = req.headers.host || 'localhost:5000';
            const loginUrl = `${protocol}://${host}/login`;
            
            try {
              await outlook.sendEmail({
                to: [employee.email],
                subject: "Welcome to CrewIQ - Your Account is Ready",
                body: `
                  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2 style="color: #10b981;">Welcome to CrewIQ!</h2>
                    <p>Hi ${employee.firstName || 'there'},</p>
                    <p>You've been added to CrewIQ, our smart construction management platform. Your account has been created and you can now log in.</p>
                    <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
                      <p style="margin: 5px 0;"><strong>Email:</strong> ${employee.email}</p>
                      <p style="margin: 5px 0;"><strong>Temporary Password:</strong> ${tempPassword}</p>
                    </div>
                    <div style="text-align: center; margin: 30px 0;">
                      <a href="${loginUrl}" style="background-color: #10b981; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">Log In Now</a>
                    </div>
                    <p style="color: #666;">For security, we recommend changing your password after your first login.</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
                    <p style="color: #999; font-size: 12px;">CrewIQ - Smart Construction Management</p>
                  </div>
                `,
                isHtml: true,
              });
              emailSent = true;
              console.log(`[Employee Create] Welcome email sent to ${employee.email}`);
            } catch (emailError) {
              console.error(`[Employee Create] Failed to send welcome email:`, emailError);
            }
          }
        } catch (userError) {
          // Don't fail the employee creation if user creation fails
          console.error(`[Employee Create] Failed to create user account:`, userError);
        }
      }
      
      await storage.createAuditLog({
        eventType: "employee_created",
        payload: { 
          employeeId: employee.id, 
          name: `${employee.firstName} ${employee.lastName}`,
          userCreated,
          emailSent,
        },
      });
      
      // Fetch the updated employee with userId
      const updatedEmployee = await storage.getEmployee(employee.id);
      
      res.status(201).json({
        ...updatedEmployee,
        _meta: {
          userCreated,
          emailSent,
          // Include temp password in development for testing
          ...(tempPassword && { tempPassword }),
        },
      });
    } catch (error) {
      console.error("Error creating employee:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid employee data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create employee" });
    }
  });

  app.patch("/api/employees/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      const existing = await storage.getEmployee(id);
      if (!existing) {
        return res.status(404).json({ error: "Employee not found" });
      }
      const data = insertEmployeeSchema.partial().parse(req.body);
      const employee = await storage.updateEmployee(id, data);
      await storage.createAuditLog({
        eventType: "employee_updated",
        payload: { employeeId: id, updates: data },
      });
      res.json(employee);
    } catch (error) {
      console.error("Error updating employee:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid employee data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update employee" });
    }
  });

  app.delete("/api/employees/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      const existing = await storage.getEmployee(id);
      if (!existing) {
        return res.status(404).json({ error: "Employee not found" });
      }
      await storage.deleteEmployee(id);
      await storage.createAuditLog({
        eventType: "employee_deleted",
        payload: { employeeId: id, name: `${existing.firstName} ${existing.lastName}` },
      });
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting employee:", error);
      res.status(500).json({ error: "Failed to delete employee" });
    }
  });

  // Diagnostic endpoint - shows employee-user linking status
  app.get("/api/employees/diagnose-links", async (req, res) => {
    try {
      // Get userId from session (set by email/password login)
      const sessionUserId = req.session?.userId;
      if (!sessionUserId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      // Fetch user from database
      const [dbUser] = await db.select().from(users).where(eq(users.id, sessionUserId));
      if (!dbUser) {
        return res.status(401).json({ error: "User not found" });
      }
      
      // Find employee by email to check role
      const allEmployeesForAuth = await storage.getEmployees();
      const currentEmployee = allEmployeesForAuth.find(e => e.email?.toLowerCase() === dbUser.email?.toLowerCase());
      
      // Only directors can access diagnostics
      if (!currentEmployee || !['director', 'admin'].includes(currentEmployee.role)) {
        return res.status(403).json({ error: "Only directors can access diagnostics" });
      }
      
      const allEmployees = await storage.getEmployees();
      const allUsers = await db.select().from(users);
      
      const diagnostics = allEmployees.map(emp => {
        const linkedUser = allUsers.find(u => u.id === emp.userId);
        const userByEmail = allUsers.find(u => u.email?.toLowerCase() === emp.email?.toLowerCase());
        
        let status = 'unknown';
        let issue = null;
        
        if (emp.userId && linkedUser) {
          if (linkedUser.email?.toLowerCase() === emp.email?.toLowerCase()) {
            status = 'ok';
          } else {
            status = 'mismatch';
            issue = `Employee email (${emp.email}) doesn't match linked user email (${linkedUser.email})`;
          }
        } else if (emp.userId && !linkedUser) {
          status = 'broken';
          issue = `Employee has userId (${emp.userId}) but user doesn't exist`;
        } else if (!emp.userId && userByEmail) {
          status = 'unlinked';
          issue = `User exists with email (${userByEmail.email}) but not linked to employee`;
        } else if (!emp.userId && emp.email) {
          status = 'no_account';
          issue = 'Employee has email but no user account exists';
        } else if (!emp.email) {
          status = 'no_email';
          issue = 'Employee has no email address';
        }
        
        return {
          employeeId: emp.id,
          employeeName: `${emp.firstName} ${emp.lastName}`,
          employeeEmail: emp.email,
          employeeUserId: emp.userId,
          linkedUserEmail: linkedUser?.email || null,
          userByEmailId: userByEmail?.id || null,
          status,
          issue
        };
      });
      
      res.json({
        total: allEmployees.length,
        ok: diagnostics.filter(d => d.status === 'ok').length,
        issues: diagnostics.filter(d => d.status !== 'ok'),
        all: diagnostics
      });
    } catch (error) {
      console.error("Error diagnosing employee links:", error);
      res.status(500).json({ error: "Failed to diagnose employee links" });
    }
  });
  
  // Re-link an employee to the correct user by email match
  app.post("/api/employees/:id/relink", async (req, res) => {
    try {
      // Get userId from session (set by email/password login)
      const sessionUserId = req.session?.userId;
      if (!sessionUserId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      // Fetch user from database
      const [dbUser] = await db.select().from(users).where(eq(users.id, sessionUserId));
      if (!dbUser) {
        return res.status(401).json({ error: "User not found" });
      }
      
      // Find employee by email to check role
      const allEmployeesForAuth = await storage.getEmployees();
      const currentEmployee = allEmployeesForAuth.find(e => e.email?.toLowerCase() === dbUser.email?.toLowerCase());
      
      // Only directors can relink
      if (!currentEmployee || !['director', 'admin'].includes(currentEmployee.role)) {
        return res.status(403).json({ error: "Only directors can relink employees" });
      }
      
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      
      const employee = await storage.getEmployee(id);
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }
      
      if (!employee.email) {
        return res.status(400).json({ error: "Employee has no email address" });
      }
      
      // Find user by email
      const [userByEmail] = await db.select().from(users).where(eq(users.email, employee.email.toLowerCase())).limit(1);
      
      if (!userByEmail) {
        return res.status(404).json({ error: `No user account found for email: ${employee.email}` });
      }
      
      // Update the employee to link to the correct user
      const updated = await storage.updateEmployee(id, { userId: userByEmail.id });
      
      console.log(`[Relink] Employee ${id} (${employee.firstName} ${employee.lastName}) relinked to user ${userByEmail.id} (${userByEmail.email})`);
      
      res.json({
        success: true,
        employee: updated,
        linkedUser: { id: userByEmail.id, email: userByEmail.email }
      });
    } catch (error) {
      console.error("Error relinking employee:", error);
      res.status(500).json({ error: "Failed to relink employee" });
    }
  });

  // Fix all employees without user accounts - creates accounts and sends invites
  app.post("/api/employees/fix-user-links", async (req, res) => {
    try {
      // Get all employees with emails but no user accounts
      const allEmployees = await storage.getEmployees();
      const employeesNeedingFix = allEmployees.filter(e => e.email && !e.userId);
      
      const results: { employee: string; success: boolean; error?: string }[] = [];
      
      for (const employee of employeesNeedingFix) {
        try {
          // Check if user already exists with this email
          const [existingUser] = await db.select().from(users).where(eq(users.email, employee.email!.toLowerCase())).limit(1);
          
          if (existingUser) {
            // Just link the existing user
            await db.update(employees).set({ userId: existingUser.id }).where(eq(employees.id, employee.id));
            results.push({ employee: `${employee.firstName} ${employee.lastName}`, success: true });
            console.log(`[Fix Links] Linked existing user ${existingUser.email} to employee ${employee.id}`);
          } else {
            // Create new user account with temporary password
            const tempPassword = Math.random().toString(36).slice(-8) + Math.random().toString(36).slice(-4).toUpperCase() + "!";
            const hashedPassword = await bcrypt.hash(tempPassword, 10);
            
            const [newUser] = await db.insert(users).values({
              email: employee.email!.toLowerCase(),
              password: hashedPassword,
              firstName: employee.firstName,
              lastName: employee.lastName,
              role: employee.role || "field_worker",
            }).returning();
            
            // Link the new user to the employee
            await db.update(employees).set({ userId: newUser.id }).where(eq(employees.id, employee.id));
            
            console.log(`[Fix Links] Created user account for ${employee.email}, temp password: ${tempPassword}`);
            
            // Send welcome email
            const protocol = req.headers['x-forwarded-proto'] || 'https';
            const host = req.headers.host || 'localhost:5000';
            const loginUrl = `${protocol}://${host}/login`;
            
            try {
              await outlook.sendEmail({
                to: [employee.email!],
                subject: "Welcome to CrewIQ - Your Account is Ready",
                body: `
                  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2 style="color: #10b981;">Welcome to CrewIQ!</h2>
                    <p>Hi ${employee.firstName || 'there'},</p>
                    <p>Your account has been created. You can now log in.</p>
                    <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
                      <p style="margin: 5px 0;"><strong>Email:</strong> ${employee.email}</p>
                      <p style="margin: 5px 0;"><strong>Temporary Password:</strong> ${tempPassword}</p>
                    </div>
                    <div style="text-align: center; margin: 30px 0;">
                      <a href="${loginUrl}" style="background-color: #10b981; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">Log In Now</a>
                    </div>
                    <p style="color: #666;">For security, please change your password after logging in.</p>
                  </div>
                `,
                isHtml: true,
              });
              console.log(`[Fix Links] Welcome email sent to ${employee.email}`);
            } catch (emailError) {
              console.error(`[Fix Links] Failed to send email to ${employee.email}:`, emailError);
            }
            
            results.push({ employee: `${employee.firstName} ${employee.lastName}`, success: true });
          }
        } catch (err: any) {
          console.error(`[Fix Links] Failed to fix ${employee.firstName} ${employee.lastName}:`, err);
          results.push({ employee: `${employee.firstName} ${employee.lastName}`, success: false, error: err.message });
        }
      }
      
      res.json({
        success: true,
        message: `Fixed ${results.filter(r => r.success).length} of ${employeesNeedingFix.length} employees`,
        totalNeedingFix: employeesNeedingFix.length,
        results,
      });
    } catch (error) {
      console.error("Error fixing employee user links:", error);
      res.status(500).json({ error: "Failed to fix employee user links" });
    }
  });

  // Invite employee to the app - creates user account and generates temporary password
  app.post("/api/employees/:id/invite", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      
      const employee = await storage.getEmployee(id);
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }
      
      if (!employee.email) {
        return res.status(400).json({ error: "Employee does not have an email address. Add an email to invite them." });
      }
      
      // Generate a random temporary password
      const tempPassword = Math.random().toString(36).slice(-8) + Math.random().toString(36).slice(-4).toUpperCase() + "!";
      const hashedPassword = await bcrypt.hash(tempPassword, 10);
      
      // Check if user exists in users table
      const [existingUser] = await db.select().from(users).where(eq(users.email, employee.email.toLowerCase())).limit(1);
      
      let userId: string;
      
      if (existingUser) {
        // Update existing user's password (reset it)
        await db.update(users).set({ 
          password: hashedPassword,
          updatedAt: new Date(),
        }).where(eq(users.id, existingUser.id));
        userId = existingUser.id;
      } else {
        // Create new user with temporary password
        const [newUser] = await db.insert(users).values({
          email: employee.email.toLowerCase(),
          password: hashedPassword,
          firstName: employee.firstName,
          lastName: employee.lastName,
          role: employee.role || "field_worker",
        }).returning();
        userId = newUser.id;
      }
      
      // Link employee to user if not already linked
      if (!employee.userId) {
        await db.update(employees).set({ userId }).where(eq(employees.id, id));
      }
      
      // Log the invitation
      await storage.createAuditLog({
        eventType: "employee_invited",
        payload: { 
          employeeId: id, 
          email: employee.email,
          name: `${employee.firstName} ${employee.lastName}`,
        },
      });
      
      // Send welcome email with login credentials
      const protocol = req.headers['x-forwarded-proto'] || 'https';
      const host = req.headers.host || 'localhost:5000';
      const loginUrl = `${protocol}://${host}/login`;
      
      let emailSent = false;
      try {
        await outlook.sendEmail({
          to: [employee.email],
          subject: "Welcome to CrewIQ - Your Account is Ready",
          body: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #10b981;">Welcome to CrewIQ!</h2>
              <p>Hi ${employee.firstName || 'there'},</p>
              <p>You've been invited to join CrewIQ, our smart construction management platform. Your account has been created and you can now log in.</p>
              <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <p style="margin: 5px 0;"><strong>Email:</strong> ${employee.email}</p>
                <p style="margin: 5px 0;"><strong>Temporary Password:</strong> ${tempPassword}</p>
              </div>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${loginUrl}" style="background-color: #10b981; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">Log In Now</a>
              </div>
              <p style="color: #666;">For security, we recommend changing your password after your first login.</p>
              <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
              <p style="color: #999; font-size: 12px;">CrewIQ - Smart Construction Management</p>
            </div>
          `,
          isHtml: true,
        });
        emailSent = true;
        console.log(`[Invite] Email sent to ${employee.email}`);
      } catch (emailError) {
        console.error(`[Invite] Failed to send email to ${employee.email}:`, emailError);
      }
      
      console.log(`[Invite] Employee ${employee.firstName} ${employee.lastName} invited. Temp password: ${tempPassword}`);
      
      res.json({ 
        success: true, 
        message: emailSent 
          ? `Invitation email sent to ${employee.email} with login credentials.`
          : `Account created for ${employee.email}. Email could not be sent - please share the temporary password manually.`,
        emailSent,
        // In development, include temp password for testing
        ...(process.env.NODE_ENV === "development" && { tempPassword }),
      });
    } catch (error) {
      console.error("Error inviting employee:", error);
      res.status(500).json({ error: "Failed to invite employee" });
    }
  });

  // Set or reset employee password (admin only)
  app.post("/api/employees/:id/set-password", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      
      const { password, sendEmail } = req.body;
      
      if (!password || password.length < 8) {
        return res.status(400).json({ error: "Password must be at least 8 characters" });
      }
      
      const employee = await storage.getEmployee(id);
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }
      
      if (!employee.email) {
        return res.status(400).json({ error: "Employee does not have an email address" });
      }
      
      // Hash the password
      const hashedPassword = await bcrypt.hash(password, 10);
      
      // Check if user exists in users table
      const [existingUser] = await db.select().from(users).where(eq(users.email, employee.email.toLowerCase())).limit(1);
      
      if (existingUser) {
        // Update existing user's password
        await db.update(users).set({ 
          password: hashedPassword,
          updatedAt: new Date(),
        }).where(eq(users.id, existingUser.id));
      } else {
        // Create new user with password
        await db.insert(users).values({
          email: employee.email.toLowerCase(),
          password: hashedPassword,
          firstName: employee.firstName,
          lastName: employee.lastName,
          role: employee.role || "field_worker",
        });
      }
      
      // Link employee to user if not already linked
      if (!employee.userId) {
        const [user] = await db.select().from(users).where(eq(users.email, employee.email.toLowerCase())).limit(1);
        if (user) {
          await storage.updateEmployee(id, { userId: user.id });
        }
      }
      
      await storage.createAuditLog({
        eventType: "employee_password_set",
        payload: { employeeId: id, name: `${employee.firstName} ${employee.lastName}` },
      });
      
      // Optionally send email with login details
      if (sendEmail && employee.email) {
        const protocol = req.headers['x-forwarded-proto'] || 'https';
        const host = req.headers.host || 'localhost:5000';
        const loginUrl = `${protocol}://${host}/login`;
        
        await outlook.sendEmail({
          to: [employee.email],
          subject: "Your CrewIQ Account is Ready",
          body: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #10b981;">Welcome to CrewIQ!</h2>
              <p>Hi ${employee.firstName || 'there'},</p>
              <p>Your CrewIQ account has been set up. You can now log in to access the system.</p>
              <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <p style="margin: 5px 0;"><strong>Email:</strong> ${employee.email}</p>
                <p style="margin: 5px 0;"><strong>Password:</strong> ${password}</p>
              </div>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${loginUrl}" style="background-color: #10b981; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">Log In Now</a>
              </div>
              <p style="color: #999; font-size: 12px; margin-top: 30px;">For security, we recommend changing your password after your first login.</p>
              <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
              <p style="color: #999; font-size: 12px;">CrewIQ - Smart Construction Management</p>
            </div>
          `,
          isHtml: true,
        });
      }
      
      res.json({ success: true, message: "Password set successfully" });
    } catch (error) {
      console.error("Error setting employee password:", error);
      res.status(500).json({ error: "Failed to set password" });
    }
  });

  // Check if employee has a password set
  app.get("/api/employees/:id/has-password", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      
      const employee = await storage.getEmployee(id);
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }
      
      if (!employee.email) {
        return res.json({ hasPassword: false, hasEmail: false });
      }
      
      const [user] = await db.select().from(users).where(eq(users.email, employee.email.toLowerCase())).limit(1);
      
      res.json({ 
        hasPassword: !!user?.password,
        hasEmail: !!employee.email,
        userId: user?.id || null,
      });
    } catch (error) {
      console.error("Error checking employee password:", error);
      res.status(500).json({ error: "Failed to check password status" });
    }
  });

  // ============================================
  // LEAVE REQUEST ENDPOINTS
  // ============================================

  // Get current user's leave requests only
  app.get("/api/leave-requests/my", async (req, res) => {
    try {
      // Get userId from session (set by email/password login)
      const sessionUserId = req.session?.userId;
      
      if (!sessionUserId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      // Fetch user from database
      const [dbUser] = await db.select().from(users).where(eq(users.id, sessionUserId));
      if (!dbUser) {
        return res.status(401).json({ error: "User not found" });
      }
      
      // Find employee by email (the reliable identifier)
      const allEmployees = await storage.getEmployees();
      const employee = allEmployees.find(e => e.email?.toLowerCase() === dbUser.email?.toLowerCase());
      
      if (!employee) {
        return res.json([]); // No employee profile, return empty array
      }
      
      const leaveRequests = await storage.getLeaveRequests(employee.id);
      res.json(leaveRequests);
    } catch (error) {
      console.error("Error fetching my leave requests:", error);
      res.status(500).json({ error: "Failed to fetch leave requests" });
    }
  });

  app.get("/api/leave-requests", async (req, res) => {
    try {
      const employeeId = req.query.employeeId ? parseInt(req.query.employeeId as string) : undefined;
      const leaveRequests = await storage.getLeaveRequests(employeeId);
      res.json(leaveRequests);
    } catch (error) {
      console.error("Error fetching leave requests:", error);
      res.status(500).json({ error: "Failed to fetch leave requests" });
    }
  });

  app.get("/api/leave-requests/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid leave request ID" });
      }
      const leaveRequest = await storage.getLeaveRequest(id);
      if (!leaveRequest) {
        return res.status(404).json({ error: "Leave request not found" });
      }
      res.json(leaveRequest);
    } catch (error) {
      console.error("Error fetching leave request:", error);
      res.status(500).json({ error: "Failed to fetch leave request" });
    }
  });

  app.post("/api/leave-requests", async (req, res) => {
    try {
      const data = insertLeaveRequestSchema.parse(req.body);
      const leaveRequest = await storage.createLeaveRequest(data);
      await storage.createAuditLog({
        eventType: "leave_request_created",
        payload: { leaveRequestId: leaveRequest.id, employeeId: data.employeeId },
      });
      res.status(201).json(leaveRequest);
    } catch (error) {
      console.error("Error creating leave request:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid leave request data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create leave request" });
    }
  });

  app.patch("/api/leave-requests/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid leave request ID" });
      }
      const existing = await storage.getLeaveRequest(id);
      if (!existing) {
        return res.status(404).json({ error: "Leave request not found" });
      }
      const data = insertLeaveRequestSchema.partial().parse(req.body);
      const leaveRequest = await storage.updateLeaveRequest(id, data);
      await storage.createAuditLog({
        eventType: "leave_request_updated",
        payload: { leaveRequestId: id, updates: data },
      });
      res.json(leaveRequest);
    } catch (error) {
      console.error("Error updating leave request:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid leave request data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update leave request" });
    }
  });

  app.delete("/api/leave-requests/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid leave request ID" });
      }
      const existing = await storage.getLeaveRequest(id);
      if (!existing) {
        return res.status(404).json({ error: "Leave request not found" });
      }
      await storage.deleteLeaveRequest(id);
      await storage.createAuditLog({
        eventType: "leave_request_deleted",
        payload: { leaveRequestId: id, employeeId: existing.employeeId },
      });
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting leave request:", error);
      res.status(500).json({ error: "Failed to delete leave request" });
    }
  });

  // ============================================
  // ACTIVITY EVENTS (LIVE FEED)
  // ============================================

  app.get("/api/activity-events", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 20;
      const events = await storage.getActivityEvents(limit);
      res.json(events);
    } catch (error) {
      console.error("Error fetching activity events:", error);
      res.status(500).json({ error: "Failed to fetch activity events" });
    }
  });

  app.post("/api/activity-events", async (req, res) => {
    try {
      const data = insertActivityEventSchema.parse(req.body);
      const event = await storage.createActivityEvent(data);
      res.status(201).json(event);
    } catch (error) {
      console.error("Error creating activity event:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid activity event data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create activity event" });
    }
  });

  // ============================================
  // PROFILE PHOTO UPLOAD ENDPOINT
  // ============================================

  const profilePhotoUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 5 * 1024 * 1024, // 5MB limit for profile photos
    },
    fileFilter: (_req, file, cb) => {
      const allowedMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error('Only image files are allowed (JPEG, PNG, GIF, WebP)'));
      }
    },
  });

  app.post("/api/upload/profile-photo", profilePhotoUpload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const file = req.file;
      
      const objectStorageService = new ObjectStorageService();
      const publicDirs = objectStorageService.getPublicObjectSearchPaths();
      const publicDir = publicDirs && publicDirs.length > 0 ? publicDirs[0] : 'public';
      
      const timestamp = Date.now();
      const sanitizedName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
      const objectName = `profile-photos/${timestamp}_${sanitizedName}`;
      const fullPath = `${publicDir}/${objectName}`;
      
      const pathParts = fullPath.split('/').filter(Boolean);
      const bucketName = pathParts[0];
      const objectPath = pathParts.slice(1).join('/');
      
      const bucket = objectStorageClient.bucket(bucketName);
      const storageFile = bucket.file(objectPath);
      await storageFile.save(file.buffer, {
        contentType: file.mimetype,
        metadata: {
          originalName: file.originalname,
          uploadedAt: new Date().toISOString(),
        },
      });
      
      const storagePath = `/objects/${objectName}`;
      console.log(`Uploaded profile photo to: ${storagePath}`);
      
      await storage.createAuditLog({
        eventType: "profile_photo_uploaded",
        payload: { fileName: file.originalname, storagePath },
      });
      
      res.json({ url: storagePath });
    } catch (error) {
      console.error("Error uploading profile photo:", error);
      res.status(500).json({ error: "Failed to upload profile photo" });
    }
  });

  // Time Entry Endpoints
  
  // Live Timesheets - returns enriched entries grouped by date for real-time dashboard
  app.get("/api/timesheets/live", async (req, res) => {
    try {
      // Get all time entries from last 7 days
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      sevenDaysAgo.setHours(0, 0, 0, 0);
      
      const entries = await storage.getTimeEntries({ startDate: sevenDaysAgo });
      const employees = await storage.getEmployees();
      const jobs = await storage.getCachedJobtreadJobs();
      
      const employeeMap = new Map(employees.map(e => [e.id, e]));
      const jobMap = new Map(jobs.map(j => [j.jobtreadId, j]));
      
      // Enrich entries with employee and job data
      const enrichedEntries = entries.map(entry => {
        const employee = employeeMap.get(entry.employeeId);
        const job = entry.jobId ? jobMap.get(entry.jobId) : null;
        const isActive = !entry.clockOut;
        
        // Calculate hours
        let hours = entry.totalHours || 0;
        if (isActive && entry.clockIn) {
          const clockInTime = new Date(entry.clockIn).getTime();
          const now = Date.now();
          hours = (now - clockInTime) / (1000 * 60 * 60);
          // Subtract break if any
          if (entry.breakMinutes) {
            hours -= entry.breakMinutes / 60;
          }
        }
        
        // Format hours as H:MM
        const totalMinutes = Math.max(0, Math.round(hours * 60));
        const h = Math.floor(totalMinutes / 60);
        const m = totalMinutes % 60;
        const formattedHours = `${h}:${m.toString().padStart(2, "0")}`;
        
        return {
          id: entry.id,
          employeeId: entry.employeeId,
          employeeName: employee 
            ? `${employee.firstName || ''} ${employee.lastName || ''}`.trim() || employee.email || `Employee #${entry.employeeId}`
            : `Employee #${entry.employeeId}`,
          jobId: entry.jobId,
          jobName: entry.jobName || job?.name || null,
          jobNumber: job?.number || null,
          location: job?.locationAddress || job?.address || entry.clockInAddress || null,
          task: entry.task || 'General',
          clockIn: entry.clockIn,
          clockOut: entry.clockOut,
          startTime: entry.clockIn ? new Date(entry.clockIn).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit', hour12: false }) : null,
          endTime: entry.clockOut ? new Date(entry.clockOut).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit', hour12: false }) : null,
          hours: formattedHours,
          hoursDecimal: Math.round(hours * 100) / 100,
          rate: employee?.hourlyRate ? `$${employee.hourlyRate}/hr` : 'Standard',
          status: entry.status,
          isActive,
          notes: entry.notes,
          date: entry.clockIn ? new Date(entry.clockIn).toISOString().split('T')[0] : null,
        };
      });
      
      // Group by date
      const today = new Date().toISOString().split('T')[0];
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      
      const grouped: Record<string, typeof enrichedEntries> = {};
      for (const entry of enrichedEntries) {
        const dateKey = entry.date || 'Unknown';
        let label = dateKey;
        if (dateKey === today) label = 'Today';
        else if (dateKey === yesterday) label = 'Yesterday';
        
        if (!grouped[label]) grouped[label] = [];
        grouped[label].push(entry);
      }
      
      // Sort entries within each group by clockIn (most recent first)
      for (const key of Object.keys(grouped)) {
        grouped[key].sort((a, b) => {
          if (!a.clockIn) return 1;
          if (!b.clockIn) return -1;
          return new Date(b.clockIn).getTime() - new Date(a.clockIn).getTime();
        });
      }
      
      // Count totals
      const totalEntries = enrichedEntries.length;
      const totalHours = enrichedEntries.reduce((sum, e) => sum + (e.hoursDecimal || 0), 0);
      const activeCount = enrichedEntries.filter(e => e.isActive).length;
      
      res.json({
        entries: grouped,
        summary: {
          totalEntries,
          totalHours: `${Math.floor(totalHours)}:${Math.round((totalHours % 1) * 60).toString().padStart(2, '0')}`,
          activeCount,
        },
      });
    } catch (error) {
      console.error("Error fetching live timesheets:", error);
      res.status(500).json({ error: "Failed to fetch live timesheets" });
    }
  });

  app.get("/api/time-entries", async (req, res) => {
    try {
      const filters: { employeeId?: number; jobId?: string; status?: string; startDate?: Date; endDate?: Date } = {};
      
      // Role-based filtering: field workers can only see their own time entries
      const sessionUserId = req.session?.userId;
      let currentEmployee: Employee | null = null;
      
      if (sessionUserId) {
        const [dbUser] = await db.select().from(users).where(eq(users.id, sessionUserId));
        if (dbUser) {
          const allEmployees = await storage.getEmployees();
          currentEmployee = allEmployees.find(e => e.email?.toLowerCase() === dbUser.email?.toLowerCase()) || null;
        }
      }
      
      // If field worker, force filter to their own employee ID
      if (currentEmployee && currentEmployee.role === "field_worker") {
        filters.employeeId = currentEmployee.id;
      } else if (req.query.employeeId) {
        filters.employeeId = parseInt(req.query.employeeId as string);
      }
      
      if (req.query.jobId) {
        filters.jobId = req.query.jobId as string;
      }
      if (req.query.status) {
        filters.status = req.query.status as string;
      }
      if (req.query.startDate) {
        filters.startDate = new Date(req.query.startDate as string);
      }
      if (req.query.endDate) {
        filters.endDate = new Date(req.query.endDate as string);
      }
      
      const entries = await storage.getTimeEntries(filters);
      res.json(entries);
    } catch (error) {
      console.error("Error fetching time entries:", error);
      res.status(500).json({ error: "Failed to fetch time entries" });
    }
  });

  app.get("/api/time-entries/active/:employeeId", async (req, res) => {
    try {
      const employeeId = parseInt(req.params.employeeId);
      if (isNaN(employeeId)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      const entry = await storage.getActiveTimeEntry(employeeId);
      res.json(entry || null);
    } catch (error) {
      console.error("Error fetching active time entry:", error);
      res.status(500).json({ error: "Failed to fetch active time entry" });
    }
  });

  // GPS Tracking - Get recent clock-ins with location data (supervisor only)
  app.get("/api/time-entries/gps-tracking", async (req, res) => {
    try {
      // Enforce role-based access - only project_manager, admin, director can view
      const sessionUserId = req.session?.userId;
      if (!sessionUserId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      // Fetch user from database
      const [dbUser] = await db.select().from(users).where(eq(users.id, sessionUserId));
      if (!dbUser) {
        return res.status(401).json({ error: "User not found" });
      }
      
      // Find employee by email to check role
      const allEmployeesForAuth = await storage.getEmployees();
      const currentEmployee = allEmployeesForAuth.find(e => e.email?.toLowerCase() === dbUser.email?.toLowerCase());
      const allowedRoles = ["project_manager", "admin", "director"];
      if (!currentEmployee || !allowedRoles.includes(currentEmployee.role)) {
        return res.status(403).json({ error: "Access denied. Supervisor access required." });
      }
      
      const filters: { startDate?: Date; endDate?: Date; activeOnly?: boolean } = {};
      
      if (req.query.startDate) {
        filters.startDate = new Date(req.query.startDate as string);
      } else {
        // Default to last 24 hours
        filters.startDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
      }
      if (req.query.endDate) {
        filters.endDate = new Date(req.query.endDate as string);
      }
      if (req.query.activeOnly === "true") {
        filters.activeOnly = true;
      }
      
      const entries = await storage.getTimeEntries({
        startDate: filters.startDate,
        endDate: filters.endDate,
      });
      
      // Get employee details
      const employees = await storage.getEmployees();
      const employeeMap = new Map(employees.map(e => [e.id, e]));
      
      // Filter to only entries with GPS data and enrich with employee info
      const gpsEntries = entries
        .filter(entry => entry.clockInLat && entry.clockInLng)
        .filter(entry => !filters.activeOnly || !entry.clockOut)
        .map(entry => {
          const emp = employeeMap.get(entry.employeeId);
          return {
            id: entry.id,
            employeeId: entry.employeeId,
            employeeName: emp ? `${emp.firstName} ${emp.lastName}` : `Employee #${entry.employeeId}`,
            employeeRole: emp?.role || "field_worker",
            jobId: entry.jobId,
            jobName: entry.jobName,
            task: entry.task,
            clockIn: entry.clockIn,
            clockOut: entry.clockOut,
            clockInLat: entry.clockInLat,
            clockInLng: entry.clockInLng,
            clockInAddress: entry.clockInAddress,
            clockOutLat: entry.clockOutLat,
            clockOutLng: entry.clockOutLng,
            clockOutAddress: entry.clockOutAddress,
            geofenceStatus: entry.geofenceStatusIn,
            geofenceDistanceMeters: entry.geofenceDistanceInMeters,
            isActive: !entry.clockOut,
          };
        })
        .sort((a, b) => new Date(b.clockIn!).getTime() - new Date(a.clockIn!).getTime());
      
      res.json(gpsEntries);
    } catch (error) {
      console.error("Error fetching GPS tracking data:", error);
      res.status(500).json({ error: "Failed to fetch GPS tracking data" });
    }
  });

  app.get("/api/time-entries/export", async (req, res) => {
    try {
      const filters: { employeeId?: number; startDate?: Date; endDate?: Date } = {};
      
      if (req.query.employeeId) {
        filters.employeeId = parseInt(req.query.employeeId as string);
      }
      if (req.query.startDate) {
        filters.startDate = new Date(req.query.startDate as string);
      }
      if (req.query.endDate) {
        filters.endDate = new Date(req.query.endDate as string);
      }
      
      const entries = await storage.getTimeEntries(filters);
      
      // Get employee details for the export
      const employeeMap = new Map<number, Employee>();
      const employees = await storage.getEmployees();
      employees.forEach(emp => employeeMap.set(emp.id, emp));
      
      // Build CSV
      const headers = ["Date", "Employee", "Job", "Clock In", "Clock Out", "Break (min)", "Total Hours", "Status", "Notes"];
      const rows = entries.map(entry => {
        const emp = employeeMap.get(entry.employeeId);
        const employeeName = emp ? `${emp.firstName} ${emp.lastName}` : `Employee #${entry.employeeId}`;
        return [
          entry.clockIn ? new Date(entry.clockIn).toLocaleDateString() : "",
          employeeName,
          entry.jobName || entry.jobId || "",
          entry.clockIn ? new Date(entry.clockIn).toLocaleTimeString() : "",
          entry.clockOut ? new Date(entry.clockOut).toLocaleTimeString() : "",
          entry.breakMinutes?.toString() || "0",
          entry.totalHours?.toFixed(2) || "",
          entry.status,
          entry.notes || "",
        ];
      });
      
      const csv = [
        headers.join(","),
        ...rows.map(row => row.map(cell => `"${cell.replace(/"/g, '""')}"`).join(","))
      ].join("\n");
      
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="time-entries-${new Date().toISOString().split('T')[0]}.csv"`);
      res.send(csv);
    } catch (error) {
      console.error("Error exporting time entries:", error);
      res.status(500).json({ error: "Failed to export time entries" });
    }
  });

  app.get("/api/time-entries/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid time entry ID" });
      }
      const entry = await storage.getTimeEntry(id);
      if (!entry) {
        return res.status(404).json({ error: "Time entry not found" });
      }
      res.json(entry);
    } catch (error) {
      console.error("Error fetching time entry:", error);
      res.status(500).json({ error: "Failed to fetch time entry" });
    }
  });

  app.post("/api/time-entries", async (req, res) => {
    try {
      const createTimeEntrySchema = z.object({
        employeeId: z.number(),
        jobId: z.string().optional(),
        jobName: z.string().optional(),
        task: z.string().optional(),
        clockIn: z.string().transform((val) => new Date(val)),
        clockOut: z.string().transform((val) => new Date(val)).optional(),
        breakMinutes: z.number().optional().default(0),
        notes: z.string().optional(),
      });
      
      const data = createTimeEntrySchema.parse(req.body);
      
      const employee = await storage.getEmployee(data.employeeId);
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }
      
      let totalHours: number | undefined;
      if (data.clockOut) {
        const breakMinutes = data.breakMinutes || 0;
        totalHours = (data.clockOut.getTime() - data.clockIn.getTime()) / 3600000 - (breakMinutes / 60);
        totalHours = Math.max(0, Math.round(totalHours * 100) / 100);
      }
      
      const entry = await storage.createTimeEntry({
        employeeId: data.employeeId,
        jobId: data.jobId,
        jobName: data.jobName,
        task: data.task,
        clockIn: data.clockIn,
        clockOut: data.clockOut,
        breakMinutes: data.breakMinutes,
        totalHours,
        notes: data.notes,
        status: "pending",
      });
      
      await storage.createAuditLog({
        eventType: "time_entry_created",
        payload: { entryId: entry.id, employeeId: data.employeeId, jobId: data.jobId },
      });
      
      // Broadcast real-time update
      emitTimeEntryUpdate("created", entry);
      
      res.status(201).json(entry);
    } catch (error) {
      console.error("Error creating time entry:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid time entry data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create time entry" });
    }
  });

  app.post("/api/time-entries/clock-in", async (req, res) => {
    try {
      const clockInSchema = z.object({
        employeeId: z.number(),
        jobId: z.string().optional(),
        jobName: z.string().optional(),
        task: z.string().optional(),
        clockInLat: z.number().optional(),
        clockInLng: z.number().optional(),
        clockInAddress: z.string().optional(),
        geofenceStatusIn: z.enum(["inside", "outside", "unknown"]).optional(),
        geofenceDistanceInMeters: z.number().nullable().optional(),
      });
      
      const data = clockInSchema.parse(req.body);
      
      // Check if employee exists
      const employee = await storage.getEmployee(data.employeeId);
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }
      
      // Check if already clocked in
      const activeEntry = await storage.getActiveTimeEntry(data.employeeId);
      if (activeEntry) {
        return res.status(400).json({ error: "Employee is already clocked in", activeEntry });
      }
      
      const entry = await storage.createTimeEntry({
        employeeId: data.employeeId,
        jobId: data.jobId,
        jobName: data.jobName,
        task: data.task,
        clockIn: new Date(),
        clockInLat: data.clockInLat,
        clockInLng: data.clockInLng,
        clockInAddress: data.clockInAddress,
        geofenceStatusIn: data.geofenceStatusIn,
        geofenceDistanceInMeters: data.geofenceDistanceInMeters,
        status: "pending",
      });
      
      await storage.createAuditLog({
        eventType: "time_clock_in",
        payload: { entryId: entry.id, employeeId: data.employeeId, jobId: data.jobId },
      });
      
      const employeeName = [employee.firstName, employee.lastName].filter(Boolean).join(' ').trim() || employee.email || `Employee #${employee.id}`;
      await storage.createActivityEvent({
        eventType: "clock_in",
        title: `${employeeName} clocked in`,
        description: data.jobName ? `Started work on ${data.jobName}` : "Started work",
        actorId: String(data.employeeId),
        actorName: employeeName,
        jobId: data.jobId || null,
        employeeId: data.employeeId,
        iconType: "clock",
        colorHint: "success",
      });
      
      emitTimeEntryUpdate("created", entry);
      res.status(201).json(entry);
    } catch (error) {
      console.error("Error clocking in:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid clock-in data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to clock in" });
    }
  });

  app.post("/api/time-entries/clock-out/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid time entry ID" });
      }
      
      const clockOutSchema = z.object({
        clockOutLat: z.number().optional(),
        clockOutLng: z.number().optional(),
        clockOutAddress: z.string().optional(),
        notes: z.string().optional(),
        breakMinutes: z.number().optional(),
        geofenceStatusOut: z.enum(["inside", "outside", "unknown"]).optional(),
        geofenceDistanceOutMeters: z.number().nullable().optional(),
      });
      
      const data = clockOutSchema.parse(req.body);
      
      const entry = await storage.getTimeEntry(id);
      if (!entry) {
        return res.status(404).json({ error: "Time entry not found" });
      }
      if (entry.clockOut) {
        return res.status(400).json({ error: "Time entry already clocked out" });
      }
      
      const clockOut = new Date();
      const clockIn = new Date(entry.clockIn);
      const breakMinutes = data.breakMinutes || 0;
      
      // Calculate total hours: (clockOut - clockIn) / 3600000 - (breakMinutes / 60)
      const totalHours = (clockOut.getTime() - clockIn.getTime()) / 3600000 - (breakMinutes / 60);
      
      const updatedEntry = await storage.updateTimeEntry(id, {
        clockOut,
        clockOutLat: data.clockOutLat,
        clockOutLng: data.clockOutLng,
        clockOutAddress: data.clockOutAddress,
        notes: data.notes,
        breakMinutes,
        totalHours: Math.max(0, totalHours),
        geofenceStatusOut: data.geofenceStatusOut,
        geofenceDistanceOutMeters: data.geofenceDistanceOutMeters,
      });
      
      await storage.createAuditLog({
        eventType: "time_clock_out",
        payload: { entryId: id, employeeId: entry.employeeId, totalHours: updatedEntry.totalHours },
      });
      
      const employee = await storage.getEmployee(entry.employeeId);
      if (employee) {
        const employeeName = [employee.firstName, employee.lastName].filter(Boolean).join(' ').trim() || employee.email || `Employee #${employee.id}`;
        await storage.createActivityEvent({
          eventType: "clock_out",
          title: `${employeeName} clocked out`,
          description: `Completed ${updatedEntry.totalHours?.toFixed(1) || 0}h${entry.jobName ? ` on ${entry.jobName}` : ""}`,
          actorId: String(entry.employeeId),
          actorName: employeeName,
          jobId: entry.jobId || null,
          employeeId: entry.employeeId,
          iconType: "clock",
          colorHint: "info",
        });
      }
      
      emitTimeEntryUpdate("updated", updatedEntry);
      res.json(updatedEntry);
    } catch (error) {
      console.error("Error clocking out:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid clock-out data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to clock out" });
    }
  });

  app.patch("/api/time-entries/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid time entry ID" });
      }
      
      const existing = await storage.getTimeEntry(id);
      if (!existing) {
        return res.status(404).json({ error: "Time entry not found" });
      }
      
      const data = insertTimeEntrySchema.partial().parse(req.body);
      
      // Recalculate total hours if clock times or break changed
      let totalHours = existing.totalHours;
      if (data.clockIn || data.clockOut || data.breakMinutes !== undefined) {
        const clockIn = data.clockIn || existing.clockIn;
        const clockOut = data.clockOut || existing.clockOut;
        const breakMinutes = data.breakMinutes ?? existing.breakMinutes ?? 0;
        
        if (clockIn && clockOut) {
          const clockInDate = new Date(clockIn);
          const clockOutDate = new Date(clockOut);
          totalHours = (clockOutDate.getTime() - clockInDate.getTime()) / 3600000 - (breakMinutes / 60);
          totalHours = Math.max(0, totalHours);
        }
      }
      
      const entry = await storage.updateTimeEntry(id, { ...data, totalHours });
      
      await storage.createAuditLog({
        eventType: "time_entry_updated",
        payload: { entryId: id, updates: data },
      });
      
      emitTimeEntryUpdate("updated", entry);
      res.json(entry);
    } catch (error) {
      console.error("Error updating time entry:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid time entry data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update time entry" });
    }
  });

  app.post("/api/time-entries/approve", async (req, res) => {
    try {
      const approveSchema = z.object({
        ids: z.array(z.number()),
      });
      
      const { ids } = approveSchema.parse(req.body);
      
      if (ids.length === 0) {
        return res.status(400).json({ error: "No time entry IDs provided" });
      }
      
      // Get user info for audit
      const approvedBy = req.session?.userId || "system";
      
      await storage.approveTimeEntries(ids, approvedBy);
      
      await storage.createAuditLog({
        eventType: "time_entries_approved",
        payload: { ids, approvedBy },
      });
      
      await storage.createActivityEvent({
        eventType: "timesheets_approved",
        title: `${ids.length} timesheet${ids.length !== 1 ? "s" : ""} approved`,
        description: `Batch approval completed`,
        iconType: "user_check",
        colorHint: "success",
      });
      
      for (const entryId of ids) {
        const approvedEntry = await storage.getTimeEntry(entryId);
        if (approvedEntry) {
          emitTimeEntryUpdate("updated", approvedEntry);
        }
      }
      
      res.json({ success: true, approvedCount: ids.length });
    } catch (error) {
      console.error("Error approving time entries:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid approval data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to approve time entries" });
    }
  });

  app.post("/api/time-entries/:id/reject", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid time entry ID" });
      }
      
      const rejectSchema = z.object({
        reason: z.string().min(1, "Rejection reason is required"),
      });
      
      const { reason } = rejectSchema.parse(req.body);
      
      const entry = await storage.getTimeEntry(id);
      if (!entry) {
        return res.status(404).json({ error: "Time entry not found" });
      }
      
      await storage.rejectTimeEntry(id, reason);
      
      await storage.createAuditLog({
        eventType: "time_entry_rejected",
        payload: { entryId: id, employeeId: entry.employeeId, reason },
      });
      
      const rejectedEntry = await storage.getTimeEntry(id);
      if (rejectedEntry) {
        emitTimeEntryUpdate("updated", rejectedEntry);
      }
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error rejecting time entry:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid rejection data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to reject time entry" });
    }
  });

  // Delete time entry (admin/director only - no reason required)
  app.delete("/api/time-entries/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid time entry ID" });
      }
      
      // Check user role - only admin and director can delete
      const sessionUserId = req.session?.userId;
      if (!sessionUserId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const [dbUser] = await db.select().from(users).where(eq(users.id, sessionUserId));
      if (!dbUser) {
        return res.status(401).json({ error: "User not found" });
      }
      
      // Find employee by email to check role
      const allEmployeesForAuth = await storage.getEmployees();
      const currentEmployee = allEmployeesForAuth.find(e => e.email?.toLowerCase() === dbUser.email?.toLowerCase());
      const userRole = currentEmployee?.role || dbUser.role || "field_worker";
      
      if (!["admin", "director"].includes(userRole)) {
        return res.status(403).json({ error: "Only admin or director can delete time entries" });
      }
      
      const entry = await storage.getTimeEntry(id);
      if (!entry) {
        return res.status(404).json({ error: "Time entry not found" });
      }
      
      await storage.deleteTimeEntry(id);
      
      const deletedBy = dbUser.email || sessionUserId;
      await storage.createAuditLog({
        eventType: "time_entry_deleted",
        payload: { entryId: id, employeeId: entry.employeeId, deletedBy },
      });
      
      emitTimeEntryUpdate("deleted", entry);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting time entry:", error);
      res.status(500).json({ error: "Failed to delete time entry" });
    }
  });

  // ============================================
  // TRAVEL SEGMENTS API ROUTES
  // ============================================

  function calculateDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLng/2) * Math.sin(dLng/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }

  app.get("/api/travel-segments", async (req, res) => {
    try {
      const filters: {
        employeeId?: number;
        jobId?: string;
        status?: string;
        startDate?: Date;
        endDate?: Date;
      } = {};
      
      // Role-based filtering: field workers can only see their own travel segments
      const sessionUserId = req.session?.userId;
      let currentEmployee: Employee | null = null;
      
      if (sessionUserId) {
        const [dbUser] = await db.select().from(users).where(eq(users.id, sessionUserId));
        if (dbUser) {
          const allEmployees = await storage.getEmployees();
          currentEmployee = allEmployees.find(e => e.email?.toLowerCase() === dbUser.email?.toLowerCase()) || null;
        }
      }
      
      // If field worker, force filter to their own employee ID
      if (currentEmployee && currentEmployee.role === "field_worker") {
        filters.employeeId = currentEmployee.id;
      } else if (req.query.employeeId) {
        filters.employeeId = parseInt(req.query.employeeId as string);
      }
      
      if (req.query.jobId) {
        filters.jobId = req.query.jobId as string;
      }
      if (req.query.status) {
        filters.status = req.query.status as string;
      }

      if (req.query.startDate) {
        const d = new Date(req.query.startDate as string);
        if (!Number.isNaN(d.getTime())) filters.startDate = d;
      }
      if (req.query.endDate) {
        const d = new Date(req.query.endDate as string);
        if (!Number.isNaN(d.getTime())) filters.endDate = d;
      }
      
      const segments = await storage.getTravelSegments(filters);
      res.json(segments);
    } catch (error) {
      console.error("Error fetching travel segments:", error);
      res.status(500).json({ error: "Failed to fetch travel segments" });
    }
  });

  app.get("/api/travel-segments/active/:employeeId", async (req, res) => {
    try {
      const employeeId = parseInt(req.params.employeeId);
      if (isNaN(employeeId)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      
      const segment = await storage.getActiveTravelSegment(employeeId);
      res.json(segment || null);
    } catch (error) {
      console.error("Error fetching active travel segment:", error);
      res.status(500).json({ error: "Failed to fetch active travel segment" });
    }
  });

  app.get("/api/travel-segments/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid travel segment ID" });
      }
      
      const segment = await storage.getTravelSegmentById(id);
      if (!segment) {
        return res.status(404).json({ error: "Travel segment not found" });
      }
      
      res.json(segment);
    } catch (error) {
      console.error("Error fetching travel segment:", error);
      res.status(500).json({ error: "Failed to fetch travel segment" });
    }
  });

  app.post("/api/travel-segments/start", async (req, res) => {
    try {
      const startSchema = z.object({
        employeeId: z.number(),
        jobId: z.string().optional(),
        jobName: z.string().optional(),
        fromJobId: z.string().optional(),
        fromJobName: z.string().optional(),
        startLat: z.number().optional(),
        startLng: z.number().optional(),
        startAddress: z.string().optional(),
      });
      
      const data = startSchema.parse(req.body);
      
      const employee = await storage.getEmployee(data.employeeId);
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }
      
      const activeSegment = await storage.getActiveTravelSegment(data.employeeId);
      if (activeSegment) {
        return res.status(400).json({ error: "Employee already has active travel", activeSegment });
      }
      
      const segment = await storage.createTravelSegment({
        employeeId: data.employeeId,
        jobId: data.jobId,
        jobName: data.jobName,
        fromJobId: data.fromJobId,
        fromJobName: data.fromJobName,
        startTime: new Date(),
        startLat: data.startLat,
        startLng: data.startLng,
        startAddress: data.startAddress,
        status: "in_progress",
      });
      
      await storage.createAuditLog({
        eventType: "travel_started",
        payload: { segmentId: segment.id, employeeId: data.employeeId, jobId: data.jobId },
      });
      
      res.status(201).json(segment);
    } catch (error) {
      console.error("Error starting travel:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid travel data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to start travel" });
    }
  });

  app.post("/api/travel-segments/:id/complete", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid travel segment ID" });
      }
      
      const completeSchema = z.object({
        endLat: z.number().optional(),
        endLng: z.number().optional(),
        endAddress: z.string().optional(),
        distanceKm: z.number().optional(),
        manualDistanceOverride: z.boolean().optional(),
        notes: z.string().optional(),
      });
      
      const data = completeSchema.parse(req.body);
      
      const segment = await storage.getTravelSegmentById(id);
      if (!segment) {
        return res.status(404).json({ error: "Travel segment not found" });
      }
      if (segment.status !== 'in_progress') {
        return res.status(400).json({ error: "Travel segment is not in progress" });
      }
      
      let distanceKm = data.distanceKm;
      if (!data.manualDistanceOverride && segment.startLat && segment.startLng && data.endLat && data.endLng) {
        distanceKm = calculateDistanceKm(segment.startLat, segment.startLng, data.endLat, data.endLng);
      }
      
      const completed = await storage.completeTravelSegment(id, {
        endTime: new Date(),
        endLat: data.endLat,
        endLng: data.endLng,
        endAddress: data.endAddress,
        distanceKm,
        manualDistanceOverride: data.manualDistanceOverride,
        notes: data.notes,
      });
      
      await storage.createAuditLog({
        eventType: "travel_completed",
        payload: { segmentId: id, employeeId: segment.employeeId, distanceKm: completed?.distanceKm },
      });
      
      res.json(completed);
    } catch (error) {
      console.error("Error completing travel:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid completion data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to complete travel" });
    }
  });

  app.post("/api/travel-segments/:id/complete-and-clock-in", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid travel segment ID" });
      }
      
      const completeAndClockInSchema = z.object({
        endLat: z.number().optional(),
        endLng: z.number().optional(),
        endAddress: z.string().optional(),
        distanceKm: z.number().optional(),
        manualDistanceOverride: z.boolean().optional(),
        notes: z.string().optional(),
      });
      
      const data = completeAndClockInSchema.parse(req.body);
      
      const segment = await storage.getTravelSegmentById(id);
      if (!segment) {
        return res.status(404).json({ error: "Travel segment not found" });
      }
      if (segment.status !== 'in_progress') {
        return res.status(400).json({ error: "Travel segment is not in progress" });
      }
      
      const activeTimeEntry = await storage.getActiveTimeEntry(segment.employeeId);
      if (activeTimeEntry) {
        return res.status(400).json({ error: "Employee already has an active time entry", activeEntry: activeTimeEntry });
      }
      
      let distanceKm = data.distanceKm;
      if (!data.manualDistanceOverride && segment.startLat && segment.startLng && data.endLat && data.endLng) {
        distanceKm = calculateDistanceKm(segment.startLat, segment.startLng, data.endLat, data.endLng);
      }
      
      const now = new Date();
      
      const completedSegment = await storage.completeTravelSegment(id, {
        endTime: now,
        endLat: data.endLat,
        endLng: data.endLng,
        endAddress: data.endAddress,
        distanceKm,
        manualDistanceOverride: data.manualDistanceOverride,
        notes: data.notes,
      });
      
      const timeEntry = await storage.createTimeEntry({
        employeeId: segment.employeeId,
        jobId: segment.jobId,
        jobName: segment.jobName,
        clockIn: now,
        clockInLat: data.endLat,
        clockInLng: data.endLng,
        clockInAddress: data.endAddress,
        status: "pending",
      });
      
      if (completedSegment) {
        await storage.updateTravelSegment(id, { linkedTimeEntryId: timeEntry.id });
      }
      
      await storage.createAuditLog({
        eventType: "travel_completed_and_clocked_in",
        payload: { 
          segmentId: id, 
          timeEntryId: timeEntry.id, 
          employeeId: segment.employeeId, 
          jobId: segment.jobId,
          distanceKm: completedSegment?.distanceKm,
        },
      });
      
      res.status(201).json({ 
        travelSegment: completedSegment, 
        timeEntry,
      });
    } catch (error) {
      console.error("Error completing travel and clocking in:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to complete travel and clock in" });
    }
  });

  app.patch("/api/travel-segments/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid travel segment ID" });
      }
      
      const existing = await storage.getTravelSegmentById(id);
      if (!existing) {
        return res.status(404).json({ error: "Travel segment not found" });
      }
      
      const data = insertTravelSegmentSchema.partial().parse(req.body);
      const segment = await storage.updateTravelSegment(id, data);
      
      await storage.createAuditLog({
        eventType: "travel_segment_updated",
        payload: { segmentId: id, updates: data },
      });
      
      res.json(segment);
    } catch (error) {
      console.error("Error updating travel segment:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid travel segment data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update travel segment" });
    }
  });

  app.post("/api/travel-segments/:id/approve", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid travel segment ID" });
      }
      
      const segment = await storage.getTravelSegmentById(id);
      if (!segment) {
        return res.status(404).json({ error: "Travel segment not found" });
      }
      
      const approvedBy = req.session?.userId || "system";
      const approved = await storage.approveTravelSegment(id, approvedBy);
      
      await storage.createAuditLog({
        eventType: "travel_segment_approved",
        payload: { segmentId: id, employeeId: segment.employeeId, approvedBy },
      });
      
      res.json(approved);
    } catch (error) {
      console.error("Error approving travel segment:", error);
      res.status(500).json({ error: "Failed to approve travel segment" });
    }
  });

  app.post("/api/travel-segments/:id/reject", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid travel segment ID" });
      }
      
      const rejectSchema = z.object({
        reason: z.string().min(1, "Rejection reason is required"),
      });
      
      const { reason } = rejectSchema.parse(req.body);
      
      const segment = await storage.getTravelSegmentById(id);
      if (!segment) {
        return res.status(404).json({ error: "Travel segment not found" });
      }
      
      const rejectedBy = req.session?.userId || "system";
      const rejected = await storage.rejectTravelSegment(id, rejectedBy, reason);
      
      await storage.createAuditLog({
        eventType: "travel_segment_rejected",
        payload: { segmentId: id, employeeId: segment.employeeId, rejectedBy, reason },
      });
      
      res.json(rejected);
    } catch (error) {
      console.error("Error rejecting travel segment:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid rejection data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to reject travel segment" });
    }
  });

  app.delete("/api/travel-segments/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid travel segment ID" });
      }
      
      const segment = await storage.getTravelSegmentById(id);
      if (!segment) {
        return res.status(404).json({ error: "Travel segment not found" });
      }
      
      await storage.deleteTravelSegment(id);
      
      await storage.createAuditLog({
        eventType: "travel_segment_deleted",
        payload: { segmentId: id, employeeId: segment.employeeId },
      });
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting travel segment:", error);
      res.status(500).json({ error: "Failed to delete travel segment" });
    }
  });

  // ============================================
  // QUOTES API ROUTES
  // ============================================

  // GET /api/quotes - List all quotes
  app.get("/api/quotes", async (req, res) => {
    try {
      const quotes = await storage.getQuotes();
      res.json(quotes);
    } catch (error) {
      console.error("Error fetching quotes:", error);
      res.status(500).json({ error: "Failed to fetch quotes" });
    }
  });

  // GET /api/quotes/:id - Get single quote with line items
  app.get("/api/quotes/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid quote ID" });
      }
      
      const quote = await storage.getQuoteById(id);
      if (!quote) {
        return res.status(404).json({ error: "Quote not found" });
      }
      
      const lineItems = await storage.getQuoteLineItems(id);
      res.json({ ...quote, lineItems });
    } catch (error) {
      console.error("Error fetching quote:", error);
      res.status(500).json({ error: "Failed to fetch quote" });
    }
  });

  // POST /api/quotes - Create quote
  app.post("/api/quotes", async (req, res) => {
    try {
      const data = insertQuoteSchema.parse(req.body);
      
      // Generate quote number if not provided
      if (!data.quoteNumber) {
        data.quoteNumber = await storage.getNextQuoteNumber();
      }
      
      const quote = await storage.createQuote(data);
      
      await storage.createAuditLog({
        eventType: "quote_created",
        payload: { quoteId: quote.id, quoteNumber: quote.quoteNumber },
      });
      
      res.status(201).json(quote);
    } catch (error) {
      console.error("Error creating quote:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid quote data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create quote" });
    }
  });

  // PATCH /api/quotes/:id - Update quote
  app.patch("/api/quotes/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid quote ID" });
      }
      
      const existing = await storage.getQuoteById(id);
      if (!existing) {
        return res.status(404).json({ error: "Quote not found" });
      }
      
      const data = insertQuoteSchema.partial().parse(req.body);
      const quote = await storage.updateQuote(id, data);
      
      await storage.createAuditLog({
        eventType: "quote_updated",
        payload: { quoteId: id, updates: data },
      });
      
      res.json(quote);
    } catch (error) {
      console.error("Error updating quote:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid quote data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update quote" });
    }
  });

  // DELETE /api/quotes/:id - Delete quote
  app.delete("/api/quotes/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid quote ID" });
      }
      
      const existing = await storage.getQuoteById(id);
      if (!existing) {
        return res.status(404).json({ error: "Quote not found" });
      }
      
      await storage.deleteQuote(id);
      
      await storage.createAuditLog({
        eventType: "quote_deleted",
        payload: { quoteId: id, quoteNumber: existing.quoteNumber },
      });
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting quote:", error);
      res.status(500).json({ error: "Failed to delete quote" });
    }
  });

  // POST /api/quotes/:id/send - Mark quote as sent
  app.post("/api/quotes/:id/send", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid quote ID" });
      }
      
      const existing = await storage.getQuoteById(id);
      if (!existing) {
        return res.status(404).json({ error: "Quote not found" });
      }
      
      const quote = await storage.updateQuote(id, { 
        status: 'sent',
        sentAt: new Date()
      });
      
      await storage.createAuditLog({
        eventType: "quote_sent",
        payload: { quoteId: id, quoteNumber: existing.quoteNumber },
      });
      
      res.json(quote);
    } catch (error) {
      console.error("Error sending quote:", error);
      res.status(500).json({ error: "Failed to send quote" });
    }
  });

  // POST /api/quotes/:id/accept - Mark quote as accepted
  app.post("/api/quotes/:id/accept", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid quote ID" });
      }
      
      const existing = await storage.getQuoteById(id);
      if (!existing) {
        return res.status(404).json({ error: "Quote not found" });
      }
      
      const quote = await storage.updateQuote(id, { 
        status: 'accepted',
        acceptedAt: new Date()
      });
      
      await storage.createAuditLog({
        eventType: "quote_accepted",
        payload: { quoteId: id, quoteNumber: existing.quoteNumber },
      });
      
      res.json(quote);
    } catch (error) {
      console.error("Error accepting quote:", error);
      res.status(500).json({ error: "Failed to accept quote" });
    }
  });

  // POST /api/quotes/:id/reject - Mark quote as rejected
  app.post("/api/quotes/:id/reject", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid quote ID" });
      }
      
      const existing = await storage.getQuoteById(id);
      if (!existing) {
        return res.status(404).json({ error: "Quote not found" });
      }
      
      const quote = await storage.updateQuote(id, { status: 'rejected' });
      
      await storage.createAuditLog({
        eventType: "quote_rejected",
        payload: { quoteId: id, quoteNumber: existing.quoteNumber },
      });
      
      res.json(quote);
    } catch (error) {
      console.error("Error rejecting quote:", error);
      res.status(500).json({ error: "Failed to reject quote" });
    }
  });

  // ============================================
  // QUOTE LINE ITEMS API ROUTES
  // ============================================

  // GET /api/quotes/:quoteId/items - Get line items
  app.get("/api/quotes/:quoteId/items", async (req, res) => {
    try {
      const quoteId = parseInt(req.params.quoteId);
      if (isNaN(quoteId)) {
        return res.status(400).json({ error: "Invalid quote ID" });
      }
      
      const quote = await storage.getQuoteById(quoteId);
      if (!quote) {
        return res.status(404).json({ error: "Quote not found" });
      }
      
      const items = await storage.getQuoteLineItems(quoteId);
      res.json(items);
    } catch (error) {
      console.error("Error fetching quote line items:", error);
      res.status(500).json({ error: "Failed to fetch line items" });
    }
  });

  // POST /api/quotes/:quoteId/items - Add line item
  app.post("/api/quotes/:quoteId/items", async (req, res) => {
    try {
      const quoteId = parseInt(req.params.quoteId);
      if (isNaN(quoteId)) {
        return res.status(400).json({ error: "Invalid quote ID" });
      }
      
      const quote = await storage.getQuoteById(quoteId);
      if (!quote) {
        return res.status(404).json({ error: "Quote not found" });
      }
      
      const data = insertQuoteLineItemSchema.parse({ ...req.body, quoteId });
      const item = await storage.createQuoteLineItem(data);
      
      res.status(201).json(item);
    } catch (error) {
      console.error("Error creating quote line item:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid line item data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create line item" });
    }
  });

  // PATCH /api/quotes/:quoteId/items/:itemId - Update line item
  app.patch("/api/quotes/:quoteId/items/:itemId", async (req, res) => {
    try {
      const quoteId = parseInt(req.params.quoteId);
      const itemId = parseInt(req.params.itemId);
      if (isNaN(quoteId) || isNaN(itemId)) {
        return res.status(400).json({ error: "Invalid ID" });
      }
      
      const quote = await storage.getQuoteById(quoteId);
      if (!quote) {
        return res.status(404).json({ error: "Quote not found" });
      }
      
      const data = insertQuoteLineItemSchema.partial().parse(req.body);
      const item = await storage.updateQuoteLineItem(itemId, data);
      
      if (!item) {
        return res.status(404).json({ error: "Line item not found" });
      }
      
      res.json(item);
    } catch (error) {
      console.error("Error updating quote line item:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid line item data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update line item" });
    }
  });

  // DELETE /api/quotes/:quoteId/items/:itemId - Delete line item
  app.delete("/api/quotes/:quoteId/items/:itemId", async (req, res) => {
    try {
      const quoteId = parseInt(req.params.quoteId);
      const itemId = parseInt(req.params.itemId);
      if (isNaN(quoteId) || isNaN(itemId)) {
        return res.status(400).json({ error: "Invalid ID" });
      }
      
      const quote = await storage.getQuoteById(quoteId);
      if (!quote) {
        return res.status(404).json({ error: "Quote not found" });
      }
      
      await storage.deleteQuoteLineItem(itemId);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting quote line item:", error);
      res.status(500).json({ error: "Failed to delete line item" });
    }
  });

  // ============================================
  // TAKEOFFS API ROUTES
  // ============================================

  // GET /api/takeoffs - List all takeoffs
  app.get("/api/takeoffs", async (req, res) => {
    try {
      const { jobId } = req.query;
      // If jobId is provided, filter takeoffs for that job only
      const takeoffs = await storage.getTakeoffs(jobId as string | undefined);
      res.json(takeoffs);
    } catch (error) {
      console.error("Error fetching takeoffs:", error);
      res.status(500).json({ error: "Failed to fetch takeoffs" });
    }
  });

  // GET /api/takeoffs/:id - Get single takeoff with measurements
  app.get("/api/takeoffs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }
      
      const takeoff = await storage.getTakeoffById(id);
      if (!takeoff) {
        return res.status(404).json({ error: "Takeoff not found" });
      }
      
      const measurements = await storage.getTakeoffMeasurements(id);
      res.json({ ...takeoff, measurements });
    } catch (error) {
      console.error("Error fetching takeoff:", error);
      res.status(500).json({ error: "Failed to fetch takeoff" });
    }
  });

  // POST /api/takeoffs - Create takeoff
  app.post("/api/takeoffs", async (req, res) => {
    try {
      const { jobId } = req.body;
      if (!jobId) {
        return res.status(400).json({ error: "jobId is required" });
      }

      const data = insertTakeoffSchema.parse({ ...req.body, jobId });
      const takeoff = await storage.createTakeoff(data);
      
      await storage.createAuditLog({
        eventType: "takeoff_created",
        payload: { takeoffId: takeoff.id, name: takeoff.name, jobId },
      });
      
      res.status(201).json(takeoff);
    } catch (error) {
      console.error("Error creating takeoff:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid takeoff data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create takeoff" });
    }
  });

  // POST /api/takeoffs/from-file - Create takeoff from existing job file
  app.post("/api/takeoffs/from-file", async (req, res) => {
    try {
      const { jobId, fileId, name } = req.body;
      
      if (!jobId || !fileId || !name) {
        return res.status(400).json({ error: "jobId, fileId, and name are required" });
      }
      
      // Get the job file
      const [jobFile] = await db.select().from(jobFiles).where(eq(jobFiles.id, parseInt(fileId)));
      if (!jobFile) {
        return res.status(404).json({ error: "Job file not found" });
      }
      
      // Verify the file belongs to this job
      // Use direct comparison for job IDs (both should be strings based on typical JobTread IDs)
      if (jobFile.jobId !== jobId) {
        console.warn(`File job ID mismatch: jobFile.jobId=${jobFile.jobId}, request.jobId=${jobId}`);
        return res.status(403).json({ error: "File does not belong to this job" });
      }
      
      // Store the stable storage key - signed URLs are generated on demand when viewing
      // This matches the pattern used in the upload-plan route
      const storagePath = jobFile.storageKey;
      
      if (!storagePath) {
        return res.status(400).json({ error: "Job file has no storage key" });
      }
      
      // Create the takeoff with the storage key path (not a signed URL)
      const takeoff = await storage.createTakeoff({
        jobId,
        name,
        notes: `Takeoff from uploaded plan: ${jobFile.filename}`,
        status: "draft",
        planFilePath: storagePath,
        planFileName: jobFile.filename,
        planContentType: jobFile.mimeType || "application/pdf",
      });
      
      await storage.createAuditLog({
        eventType: "takeoff_created",
        payload: { takeoffId: takeoff.id, name: takeoff.name, sourceFileId: fileId },
      });
      
      // Generate signed URL for immediate viewing
      // The client will also use /api/takeoffs/:id/plan-url for viewing, but we provide
      // a signed URL in the creation response for immediate use
      const signedUrl = await getAttachmentDownloadUrl(storagePath, 3600);
      
      res.status(201).json({
        ...takeoff,
        planFilePath: signedUrl, // Return signed URL for immediate use
      });
    } catch (error) {
      console.error("Error creating takeoff from file:", error);
      res.status(500).json({ error: "Failed to create takeoff from file" });
    }
  });

  // POST /api/takeoffs/:id/attach-plan - Attach existing job file to takeoff
  app.post("/api/takeoffs/:id/attach-plan", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }

      const { fileId } = req.body;
      if (!fileId) {
        return res.status(400).json({ error: "fileId is required" });
      }

      const existing = await storage.getTakeoffById(id);
      if (!existing) {
        return res.status(404).json({ error: "Takeoff not found" });
      }

      const [jobFile] = await db.select().from(jobFiles).where(eq(jobFiles.id, parseInt(fileId)));
      if (!jobFile) {
        return res.status(404).json({ error: "Job file not found" });
      }

      if (jobFile.jobId !== existing.jobId) {
        return res.status(403).json({ error: "File does not belong to the same job as this takeoff" });
      }

      const storagePath = jobFile.storageKey;
      if (!storagePath) {
        return res.status(400).json({ error: "Job file has no storage key" });
      }

      const takeoff = await storage.updateTakeoff(id, {
        planFilePath: storagePath,
        planFileName: jobFile.filename,
        planContentType: jobFile.mimeType || "application/pdf",
      });

      await storage.createAuditLog({
        eventType: "takeoff_plan_attached",
        payload: { takeoffId: id, fileId, filename: jobFile.filename },
      });

      const signedUrl = await getAttachmentDownloadUrl(storagePath, 3600);

      res.json({
        ...takeoff,
        planFilePath: signedUrl,
      });
    } catch (error) {
      console.error("Error attaching plan to takeoff:", error);
      res.status(500).json({ error: "Failed to attach plan to takeoff" });
    }
  });

  // PATCH /api/takeoffs/:id - Update takeoff
  app.patch("/api/takeoffs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }
      
      const existing = await storage.getTakeoffById(id);
      if (!existing) {
        return res.status(404).json({ error: "Takeoff not found" });
      }
      
      const data = insertTakeoffSchema.partial().parse(req.body);
      const takeoff = await storage.updateTakeoff(id, data);
      
      await storage.createAuditLog({
        eventType: "takeoff_updated",
        payload: { takeoffId: id, updates: data },
      });
      
      res.json(takeoff);
    } catch (error) {
      console.error("Error updating takeoff:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid takeoff data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update takeoff" });
    }
  });

  // DELETE /api/takeoffs/:id - Delete takeoff
  app.delete("/api/takeoffs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }
      
      const existing = await storage.getTakeoffById(id);
      if (!existing) {
        return res.status(404).json({ error: "Takeoff not found" });
      }
      
      await storage.deleteTakeoff(id);
      
      await storage.createAuditLog({
        eventType: "takeoff_deleted",
        payload: { takeoffId: id, name: existing.name },
      });
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting takeoff:", error);
      res.status(500).json({ error: "Failed to delete takeoff" });
    }
  });

  // POST /api/takeoffs/:id/upload-plan - Upload PDF plan for takeoff
  app.post("/api/takeoffs/:id/upload-plan", upload.single('file'), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }
      
      const existing = await storage.getTakeoffById(id);
      if (!existing) {
        return res.status(404).json({ error: "Takeoff not found" });
      }
      
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }
      
      const file = req.file;
      
      // Save to object storage
      const objectStorageService = new ObjectStorageService();
      const privateDir = objectStorageService.getPrivateObjectDir();
      const timestamp = Date.now();
      const sanitizedName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
      const objectName = `takeoffs/${id}/plans/${timestamp}_${sanitizedName}`;
      const fullPath = `${privateDir}/${objectName}`;
      
      // Parse path to get bucket and object name
      const pathParts = fullPath.split('/').filter(Boolean);
      const bucketName = pathParts[0];
      const objectPath = pathParts.slice(1).join('/');
      
      const bucket = objectStorageClient.bucket(bucketName);
      const storageFile = bucket.file(objectPath);
      await storageFile.save(file.buffer, {
        contentType: file.mimetype,
        metadata: {
          originalName: file.originalname,
          uploadedAt: new Date().toISOString(),
          takeoffId: id.toString(),
        },
      });
      
      // Store path in database as /objects/ path
      const storagePath = `/objects/${objectName}`;
      console.log(`Uploaded takeoff plan to: ${storagePath}`);
      
      // Update takeoff with planFilePath
      const takeoff = await storage.updateTakeoff(id, { planFilePath: storagePath });
      
      // Also create a job_files record so the plan appears in Files tab and AI scope analysis can find it
      if (existing.jobId) {
        try {
          // Check if a job_files record already exists for this file
          const existingJobFile = await db.select()
            .from(jobFiles)
            .where(and(
              eq(jobFiles.jobId, existing.jobId),
              eq(jobFiles.storageKey, storagePath)
            ))
            .limit(1);
          
          if (existingJobFile.length === 0) {
            await db.insert(jobFiles).values({
              jobId: existing.jobId,
              category: "plans",
              storageKey: storagePath,
              filename: file.originalname,
              mimeType: file.mimetype,
              visibility: "internal",
            });
            console.log(`Created job_files record for takeoff plan: ${file.originalname}`);
          }
        } catch (jobFileError) {
          console.error("Error creating job_files record for takeoff plan:", jobFileError);
          // Don't fail the upload if job_files creation fails
        }
      }
      
      await storage.createAuditLog({
        eventType: "takeoff_plan_uploaded",
        payload: { takeoffId: id, fileName: file.originalname, storagePath, jobId: existing.jobId },
      });
      
      res.json(takeoff);
    } catch (error) {
      console.error("Error uploading takeoff plan:", error);
      res.status(500).json({ error: "Failed to upload takeoff plan" });
    }
  });

  // GET /api/takeoffs/:id/plan-url - Get signed URL for takeoff plan PDF
  app.get("/api/takeoffs/:id/plan-url", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }
      
      const takeoff = await storage.getTakeoffById(id);
      if (!takeoff) {
        return res.status(404).json({ error: "Takeoff not found" });
      }
      
      if (!takeoff.planFilePath) {
        return res.status(404).json({ error: "No plan uploaded for this takeoff" });
      }
      
      // Get signed URL for the PDF
      const signedUrl = await getAttachmentDownloadUrl(takeoff.planFilePath, 3600);
      res.json({ url: signedUrl });
    } catch (error) {
      console.error("Error getting takeoff plan URL:", error);
      res.status(500).json({ error: "Failed to get takeoff plan URL" });
    }
  });

  // ============================================
  // TAKEOFF AI ANALYSIS API ROUTES
  // ============================================

  // PATCH /api/takeoffs/:id/scale - Update scale settings
  app.patch("/api/takeoffs/:id/scale", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }

      const takeoff = await storage.getTakeoffById(id);
      if (!takeoff) {
        return res.status(404).json({ error: "Takeoff not found" });
      }

      const { scaleRatio, scaleUnit, pixelsPerUnit, scaleSource } = req.body;
      
      const updated = await storage.updateTakeoff(id, {
        scaleRatio: scaleRatio !== undefined ? parseFloat(scaleRatio) : takeoff.scaleRatio,
        scaleUnit: scaleUnit || takeoff.scaleUnit,
        pixelsPerUnit: pixelsPerUnit !== undefined ? parseFloat(pixelsPerUnit) : takeoff.pixelsPerUnit,
        scaleSource: scaleSource || takeoff.scaleSource || 'manual',
      });

      res.json(updated);
    } catch (error) {
      console.error("Error updating takeoff scale:", error);
      res.status(500).json({ error: "Failed to update takeoff scale" });
    }
  });

  // GET /api/takeoffs/:id/ai-jobs - Get AI analysis jobs for a takeoff
  app.get("/api/takeoffs/:id/ai-jobs", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }

      const takeoff = await storage.getTakeoffById(id);
      if (!takeoff) {
        return res.status(404).json({ error: "Takeoff not found" });
      }

      const aiJobs = await storage.getTakeoffAiJobs(id);
      res.json(aiJobs);
    } catch (error) {
      console.error("Error fetching AI jobs:", error);
      res.status(500).json({ error: "Failed to fetch AI jobs" });
    }
  });

  // POST /api/takeoffs/:id/ai-analysis - Trigger AI material detection analysis
  app.post("/api/takeoffs/:id/ai-analysis", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }

      const takeoff = await storage.getTakeoffById(id);
      if (!takeoff) {
        return res.status(404).json({ error: "Takeoff not found" });
      }

      if (!takeoff.planFilePath) {
        return res.status(400).json({ error: "No plan uploaded for this takeoff. Please upload a plan first." });
      }

      const { jobType = 'material-detection', pageNumber } = req.body;

      // Create AI job record
      const aiJob = await storage.createTakeoffAiJob({
        takeoffId: id,
        jobType,
        status: 'pending',
        progress: 0,
        inputData: {
          pageNumber: pageNumber || 1,
          jobContext: {
            jobName: takeoff.jobName || undefined,
          },
        },
      });

      // Update takeoff status
      await storage.updateTakeoff(id, {
        aiAnalysisStatus: 'pending',
      });

      // Start async processing (fire and forget)
      processAiAnalysisJob(aiJob.id, takeoff);

      res.status(202).json({
        message: "AI analysis started",
        aiJobId: aiJob.id,
        status: 'pending',
      });
    } catch (error) {
      console.error("Error starting AI analysis:", error);
      res.status(500).json({ error: "Failed to start AI analysis" });
    }
  });

  // POST /api/takeoffs/:id/ai-scope - Generate scope of works from analysis
  app.post("/api/takeoffs/:id/ai-scope", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }

      const takeoff = await storage.getTakeoffById(id);
      if (!takeoff) {
        return res.status(404).json({ error: "Takeoff not found" });
      }

      // Get measurements for scope generation
      const measurements = await storage.getTakeoffMeasurements(id);
      
      // Create AI job for scope synthesis
      const aiJob = await storage.createTakeoffAiJob({
        takeoffId: id,
        jobType: 'scope-synthesis',
        status: 'pending',
        progress: 0,
        inputData: {
          measurements: measurements.map(m => ({
            id: m.id,
            type: m.measurementType,
            value: m.value,
            unit: m.unit,
          })),
          jobContext: {
            jobName: takeoff.jobName || undefined,
          },
        },
      });

      // Start async processing
      processScopeSynthesisJob(aiJob.id, takeoff, measurements);

      res.status(202).json({
        message: "Scope synthesis started",
        aiJobId: aiJob.id,
        status: 'pending',
      });
    } catch (error) {
      console.error("Error starting scope synthesis:", error);
      res.status(500).json({ error: "Failed to start scope synthesis" });
    }
  });

  // GET /api/takeoffs/:id/ai-jobs/:jobId - Get specific AI job status
  app.get("/api/takeoffs/:id/ai-jobs/:jobId", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const jobId = parseInt(req.params.jobId);
      if (isNaN(id) || isNaN(jobId)) {
        return res.status(400).json({ error: "Invalid ID" });
      }

      const aiJob = await storage.getTakeoffAiJobById(jobId);
      if (!aiJob || aiJob.takeoffId !== id) {
        return res.status(404).json({ error: "AI job not found" });
      }

      res.json(aiJob);
    } catch (error) {
      console.error("Error fetching AI job:", error);
      res.status(500).json({ error: "Failed to fetch AI job" });
    }
  });

  // ============================================
  // TAKEOFF LINES API ROUTES
  // ============================================

  // GET /api/jobs/:jobId/takeoff-lines - Get all takeoff lines for a job
  app.get("/api/jobs/:jobId/takeoff-lines", async (req, res) => {
    try {
      const jobId = req.params.jobId;
      const lines = await storage.getTakeoffLines(jobId);
      res.json(lines);
    } catch (error) {
      console.error("Error fetching takeoff lines:", error);
      res.status(500).json({ error: "Failed to fetch takeoff lines" });
    }
  });

  // GET /api/takeoffs/:takeoffId/lines - Get takeoff lines for a specific takeoff
  app.get("/api/takeoffs/:takeoffId/lines", async (req, res) => {
    try {
      const takeoffId = parseInt(req.params.takeoffId);
      if (isNaN(takeoffId)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }
      
      const takeoff = await storage.getTakeoffById(takeoffId);
      if (!takeoff) {
        return res.status(404).json({ error: "Takeoff not found" });
      }
      
      const lines = await storage.getTakeoffLinesByTakeoff(takeoffId);
      res.json(lines);
    } catch (error) {
      console.error("Error fetching takeoff lines:", error);
      res.status(500).json({ error: "Failed to fetch takeoff lines" });
    }
  });

  // POST /api/takeoff-lines - Create a new takeoff line
  app.post("/api/takeoff-lines", async (req, res) => {
    try {
      const data = insertTakeoffLineSchema.parse(req.body);
      const line = await storage.createTakeoffLine(data);
      
      await storage.createAuditLog({
        eventType: "takeoff_line_created",
        payload: { takeoffLineId: line.id, jobId: line.jobId, takeoffId: line.takeoffId, itemType: line.itemType },
      });
      
      res.status(201).json(line);
    } catch (error) {
      console.error("Error creating takeoff line:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid takeoff line data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create takeoff line" });
    }
  });

  // PATCH /api/takeoff-lines/:id - Update a takeoff line
  app.patch("/api/takeoff-lines/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid takeoff line ID" });
      }
      
      const data = insertTakeoffLineSchema.partial().parse(req.body);
      const line = await storage.updateTakeoffLine(id, data);
      
      if (!line) {
        return res.status(404).json({ error: "Takeoff line not found" });
      }
      
      await storage.createAuditLog({
        eventType: "takeoff_line_updated",
        payload: { takeoffLineId: id, updates: data },
      });
      
      res.json(line);
    } catch (error) {
      console.error("Error updating takeoff line:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid takeoff line data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update takeoff line" });
    }
  });

  // DELETE /api/takeoff-lines/:id - Delete a takeoff line
  app.delete("/api/takeoff-lines/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid takeoff line ID" });
      }
      
      await storage.deleteTakeoffLine(id);
      
      await storage.createAuditLog({
        eventType: "takeoff_line_deleted",
        payload: { takeoffLineId: id },
      });
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting takeoff line:", error);
      res.status(500).json({ error: "Failed to delete takeoff line" });
    }
  });

  // POST /api/takeoff-lines/accept - Accept multiple lines with chosen quantity
  app.post("/api/takeoff-lines/accept", async (req, res) => {
    try {
      const { ids, qtySource, manualQty } = req.body;
      
      // Validate input
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "ids must be a non-empty array" });
      }
      
      if (!['ai', 'user', 'manual'].includes(qtySource)) {
        return res.status(400).json({ error: "qtySource must be 'ai', 'user', or 'manual'" });
      }
      
      if (qtySource === 'manual' && manualQty === undefined) {
        return res.status(400).json({ error: "manualQty is required when qtySource is 'manual'" });
      }
      
      const lines = await storage.acceptTakeoffLines(ids, qtySource, manualQty);
      
      await storage.createAuditLog({
        eventType: "takeoff_lines_accepted",
        payload: { lineIds: ids, qtySource, manualQty, count: lines.length },
      });
      
      res.json(lines);
    } catch (error) {
      console.error("Error accepting takeoff lines:", error);
      res.status(500).json({ error: "Failed to accept takeoff lines" });
    }
  });

  // ============================================
  // TAKEOFF MEASUREMENTS API ROUTES
  // ============================================

  // GET /api/takeoffs/:takeoffId/measurements - Get measurements
  app.get("/api/takeoffs/:takeoffId/measurements", async (req, res) => {
    try {
      const takeoffId = parseInt(req.params.takeoffId);
      if (isNaN(takeoffId)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }
      
      const takeoff = await storage.getTakeoffById(takeoffId);
      if (!takeoff) {
        return res.status(404).json({ error: "Takeoff not found" });
      }
      
      const measurements = await storage.getTakeoffMeasurements(takeoffId);
      res.json(measurements);
    } catch (error) {
      console.error("Error fetching takeoff measurements:", error);
      res.status(500).json({ error: "Failed to fetch measurements" });
    }
  });

  // POST /api/takeoffs/:takeoffId/measurements - Add measurement
  app.post("/api/takeoffs/:takeoffId/measurements", async (req, res) => {
    try {
      const takeoffId = parseInt(req.params.takeoffId);
      if (isNaN(takeoffId)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }
      
      const takeoff = await storage.getTakeoffById(takeoffId);
      if (!takeoff) {
        return res.status(404).json({ error: "Takeoff not found" });
      }
      
      const data = insertTakeoffMeasurementSchema.parse({ ...req.body, takeoffId });
      const measurement = await storage.createTakeoffMeasurement(data);
      
      res.status(201).json(measurement);
    } catch (error) {
      console.error("Error creating takeoff measurement:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid measurement data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create measurement" });
    }
  });

  // PATCH /api/takeoffs/:takeoffId/measurements/:measurementId - Update measurement
  app.patch("/api/takeoffs/:takeoffId/measurements/:measurementId", async (req, res) => {
    try {
      const takeoffId = parseInt(req.params.takeoffId);
      const measurementId = parseInt(req.params.measurementId);
      if (isNaN(takeoffId) || isNaN(measurementId)) {
        return res.status(400).json({ error: "Invalid ID" });
      }
      
      const takeoff = await storage.getTakeoffById(takeoffId);
      if (!takeoff) {
        return res.status(404).json({ error: "Takeoff not found" });
      }
      
      const data = insertTakeoffMeasurementSchema.partial().parse(req.body);
      const measurement = await storage.updateTakeoffMeasurement(measurementId, data);
      
      if (!measurement) {
        return res.status(404).json({ error: "Measurement not found" });
      }
      
      res.json(measurement);
    } catch (error) {
      console.error("Error updating takeoff measurement:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid measurement data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update measurement" });
    }
  });

  // DELETE /api/takeoffs/:takeoffId/measurements/:measurementId - Delete measurement
  app.delete("/api/takeoffs/:takeoffId/measurements/:measurementId", async (req, res) => {
    try {
      const takeoffId = parseInt(req.params.takeoffId);
      const measurementId = parseInt(req.params.measurementId);
      if (isNaN(takeoffId) || isNaN(measurementId)) {
        return res.status(400).json({ error: "Invalid ID" });
      }
      
      const takeoff = await storage.getTakeoffById(takeoffId);
      if (!takeoff) {
        return res.status(404).json({ error: "Takeoff not found" });
      }
      
      await storage.deleteTakeoffMeasurement(measurementId);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting takeoff measurement:", error);
      res.status(500).json({ error: "Failed to delete measurement" });
    }
  });

  // POST /api/takeoffs/:takeoffId/link-to-quote - Create quote items from measurements
  app.post("/api/takeoffs/:takeoffId/link-to-quote", async (req, res) => {
    try {
      const takeoffId = parseInt(req.params.takeoffId);
      if (isNaN(takeoffId)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }
      
      const { jobId, jobName, categories } = req.body;
      if (!categories || !Array.isArray(categories) || categories.length === 0) {
        return res.status(400).json({ error: "At least one category is required" });
      }
      
      // Get the takeoff
      const takeoff = await storage.getTakeoffById(takeoffId);
      if (!takeoff) {
        return res.status(404).json({ error: "Takeoff not found" });
      }
      
      // Get all measurements for this takeoff
      const measurements = await storage.getTakeoffMeasurements(takeoffId);
      
      // Filter measurements by selected categories
      const selectedMeasurements = measurements.filter(m => categories.includes(m.category || "other"));
      
      if (selectedMeasurements.length === 0) {
        return res.status(400).json({ error: "No measurements found for selected categories" });
      }
      
      // Find or create a quote for this job
      let quote = await storage.getQuoteByJobId(jobId);
      if (!quote) {
        // Create a new quote for the job
        const quoteNumber = `Q-${Date.now().toString(36).toUpperCase()}`;
        quote = await storage.createQuote({
          quoteNumber,
          customerName: jobName || "Unknown Customer",
          jobId,
          jobName,
          title: `Quote for ${jobName || "Job"}`,
          status: "draft",
        });
      }
      
      // Group measurements by category and calculate totals
      const categoryTotals: Record<string, { area: number; length: number; perimeter: number; count: number; totalCost: number; avgRate: number }> = {};
      
      for (const m of selectedMeasurements) {
        const cat = m.category || "other";
        if (!categoryTotals[cat]) {
          categoryTotals[cat] = { area: 0, length: 0, perimeter: 0, count: 0, totalCost: 0, avgRate: 0 };
        }
        
        if (m.measurementType === "area") {
          categoryTotals[cat].area += m.value;
        } else if (m.measurementType === "length") {
          categoryTotals[cat].length += m.value;
        } else if (m.measurementType === "perimeter") {
          categoryTotals[cat].perimeter += m.value;
        } else if (m.measurementType === "count") {
          categoryTotals[cat].count += m.value;
        }
        
        categoryTotals[cat].totalCost += m.value * (m.rate || 0);
      }
      
      // Calculate average rates per category
      for (const cat of Object.keys(categoryTotals)) {
        const catMeasurements = selectedMeasurements.filter(m => (m.category || "other") === cat);
        const totalValue = catMeasurements.reduce((sum, m) => sum + m.value, 0);
        if (totalValue > 0) {
          categoryTotals[cat].avgRate = categoryTotals[cat].totalCost / totalValue;
        }
      }
      
      // Get TAKEOFF_CATEGORIES for labels
      const { TAKEOFF_CATEGORIES } = await import("@shared/schema");
      
      // Create quote line items for each category
      const createdItems = [];
      let sortOrder = 0;
      
      for (const [category, totals] of Object.entries(categoryTotals)) {
        // Determine primary measurement type and value
        let quantity = 0;
        let unit = "ea";
        
        if (totals.area > 0) {
          quantity = totals.area;
          unit = "m²";
        } else if (totals.length > 0) {
          quantity = totals.length;
          unit = "m";
        } else if (totals.perimeter > 0) {
          quantity = totals.perimeter;
          unit = "m";
        } else if (totals.count > 0) {
          quantity = totals.count;
          unit = "ea";
        }
        
        // Get category label
        const categoryInfo = TAKEOFF_CATEGORIES.find((c: { id: string }) => c.id === category);
        const categoryLabel = categoryInfo?.label || category;
        
        // Create the line item
        const lineItem = await storage.createQuoteLineItem({
          quoteId: quote.id,
          description: categoryLabel,
          category: "materials",
          groupName: "Takeoff Measurements",
          quantity,
          unit,
          unitPrice: totals.avgRate,
          amount: totals.totalCost,
          isManual: false,
          isTaxable: true,
          sortOrder,
        });
        
        createdItems.push(lineItem);
        sortOrder++;
      }
      
      // Update quote totals
      const allLineItems = await storage.getQuoteLineItems(quote.id);
      const subtotal = allLineItems.reduce((sum, item) => sum + (item.amount || 0), 0);
      const gst = subtotal * 0.1;
      const total = subtotal + gst;
      
      await storage.updateQuote(quote.id, { subtotal, gst, total });
      
      res.json({ 
        success: true, 
        quoteId: quote.id, 
        itemsCreated: createdItems.length,
        items: createdItems,
      });
    } catch (error) {
      console.error("Error linking takeoff to quote:", error);
      res.status(500).json({ error: "Failed to create quote items" });
    }
  });

  // ============================================
  // TAKEOFF PAGES ROUTES
  // ============================================

  // GET /api/takeoffs/:takeoffId/pages - Get all pages for a takeoff
  app.get("/api/takeoffs/:takeoffId/pages", async (req, res) => {
    try {
      const takeoffId = parseInt(req.params.takeoffId);
      if (isNaN(takeoffId)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }
      
      const takeoff = await storage.getTakeoffById(takeoffId);
      if (!takeoff) {
        return res.status(404).json({ error: "Takeoff not found" });
      }
      
      const pages = await storage.getTakeoffPagesByTakeoff(takeoffId);
      res.json(pages);
    } catch (error) {
      console.error("Error fetching takeoff pages:", error);
      res.status(500).json({ error: "Failed to fetch pages" });
    }
  });

  // POST /api/takeoffs/:takeoffId/pages - Create page for takeoff
  app.post("/api/takeoffs/:takeoffId/pages", async (req, res) => {
    try {
      const takeoffId = parseInt(req.params.takeoffId);
      if (isNaN(takeoffId)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }
      
      const takeoff = await storage.getTakeoffById(takeoffId);
      if (!takeoff) {
        return res.status(404).json({ error: "Takeoff not found" });
      }
      
      const data = insertTakeoffPageSchema.parse({ ...req.body, takeoffId });
      const page = await storage.createTakeoffPage(data);
      
      res.status(201).json(page);
    } catch (error) {
      console.error("Error creating takeoff page:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid page data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create page" });
    }
  });

  // GET /api/takeoff-pages/:id - Get single page
  app.get("/api/takeoff-pages/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid page ID" });
      }
      
      const page = await storage.getTakeoffPageById(id);
      if (!page) {
        return res.status(404).json({ error: "Page not found" });
      }
      
      res.json(page);
    } catch (error) {
      console.error("Error fetching takeoff page:", error);
      res.status(500).json({ error: "Failed to fetch page" });
    }
  });

  // PATCH /api/takeoff-pages/:id - Update page (calibration, scale, etc.)
  app.patch("/api/takeoff-pages/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid page ID" });
      }
      
      const existing = await storage.getTakeoffPageById(id);
      if (!existing) {
        return res.status(404).json({ error: "Page not found" });
      }
      
      const data = insertTakeoffPageSchema.partial().parse(req.body);
      const page = await storage.updateTakeoffPage(id, data);
      
      res.json(page);
    } catch (error) {
      console.error("Error updating takeoff page:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid page data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update page" });
    }
  });

  // POST /api/takeoff-pages/:id/calibrate - Special endpoint for scale calibration
  app.post("/api/takeoff-pages/:id/calibrate", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid page ID" });
      }
      
      const existing = await storage.getTakeoffPageById(id);
      if (!existing) {
        return res.status(404).json({ error: "Page not found" });
      }
      
      // Support two calibration modes: line-based or scale ratio
      const lineCalibrationSchema = z.object({
        calibrationLine: z.object({
          startX: z.number(),
          startY: z.number(),
          endX: z.number(),
          endY: z.number(),
        }),
        realLength: z.number().positive(),
        unit: z.enum(["mm", "cm", "m", "inches", "feet"]),
      });
      
      const ratioCalibrationSchema = z.object({
        scaleRatio: z.number().positive(),
        unit: z.enum(["mm", "cm", "m", "inches", "feet"]),
        paperSize: z.object({
          label: z.string(),
          width: z.number().positive(),
          height: z.number().positive(),
        }).optional(),
        canvasDimensions: z.object({
          width: z.number().positive(),
          height: z.number().positive(),
        }).optional(),
      });
      
      // Try ratio calibration first (simpler case)
      const ratioResult = ratioCalibrationSchema.safeParse(req.body);
      if (ratioResult.success) {
        const { scaleRatio, unit, paperSize, canvasDimensions } = ratioResult.data;
        
        let pixelsPerUnit: number;
        
        if (canvasDimensions && paperSize) {
          // Use actual canvas dimensions and paper size for accurate calculation
          // At 1:X scale, 1mm on paper = X mm in reality
          // pixelsPerMm = canvasWidth / paperWidthMm (assuming landscape orientation)
          const canvasWidth = Math.max(canvasDimensions.width, canvasDimensions.height);
          const paperWidthMm = Math.max(paperSize.width, paperSize.height);
          const pixelsPerPaperMm = canvasWidth / paperWidthMm;
          
          // Convert to target unit and apply scale ratio
          const unitMultipliers: Record<string, number> = {
            mm: 1, cm: 10, m: 1000, inches: 25.4, feet: 304.8,
          };
          const pixelsPerPaperUnit = pixelsPerPaperMm * unitMultipliers[unit];
          pixelsPerUnit = pixelsPerPaperUnit / scaleRatio;
        } else {
          // Fallback to static DPI calculation if no dimensions provided
          const dpi = 72;
          const mmPerInch = 25.4;
          const pixelsPerMmAt1to1 = dpi / mmPerInch;
          const unitMultipliers: Record<string, number> = {
            mm: 1, cm: 10, m: 1000, inches: 25.4, feet: 304.8,
          };
          const pixelsPerPaperUnit = pixelsPerMmAt1to1 * unitMultipliers[unit];
          pixelsPerUnit = pixelsPerPaperUnit / scaleRatio;
        }
        
        const page = await storage.updateTakeoffPage(id, {
          pixelsPerUnit,
          scaleUnit: unit,
        });
        
        return res.json({
          ...page,
          calibrationMethod: "ratio",
          scaleRatio: `1:${scaleRatio}`,
        });
      }
      
      // Try line calibration
      const { calibrationLine, realLength, unit } = lineCalibrationSchema.parse(req.body);
      const scaleUnit = unit;
      
      // Calculate the pixel length of the calibration line
      const dx = calibrationLine.endX - calibrationLine.startX;
      const dy = calibrationLine.endY - calibrationLine.startY;
      const pixelLength = Math.sqrt(dx * dx + dy * dy);
      
      if (pixelLength === 0) {
        return res.status(400).json({ error: "Calibration line has zero length" });
      }
      
      // Calculate pixelsPerUnit = pixelLength / realLength
      const pixelsPerUnit = pixelLength / realLength;
      
      // Save calibrationLine (with realLength), pixelsPerUnit, and scaleUnit to the page
      const page = await storage.updateTakeoffPage(id, {
        calibrationLine: {
          ...calibrationLine,
          realLength, // Include realLength for schema compliance
        },
        pixelsPerUnit,
        scaleUnit,
      });
      
      res.json({
        ...page,
        calculatedPixelLength: pixelLength,
        calibrationMethod: "line",
      });
    } catch (error) {
      console.error("Error calibrating takeoff page:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid calibration data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to calibrate page" });
    }
  });

  // DELETE /api/takeoff-pages/:id - Delete page
  app.delete("/api/takeoff-pages/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid page ID" });
      }
      
      const existing = await storage.getTakeoffPageById(id);
      if (!existing) {
        return res.status(404).json({ error: "Page not found" });
      }
      
      await storage.deleteTakeoffPage(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting takeoff page:", error);
      res.status(500).json({ error: "Failed to delete page" });
    }
  });

  // ============================================
  // SCOPE OF WORKS API ROUTES
  // ============================================

  const SCOPE_OF_WORKS_PROMPT = `You are an expert construction estimator specializing in plastering, drywall, insulation, and ceiling systems for DPS Plastering, an Australian company.

## CRITICAL ACCURACY RULES - READ CAREFULLY

**ONLY describe what you can ACTUALLY SEE on the plan images. DO NOT:**
- Invent or assume rooms, features, or areas that are NOT visible on the plans
- Mention garages, sheds, extensions, or other structures unless they are CLEARLY LABELED on the plans
- Make up dimensions - only use dimensions that are explicitly written on the plans
- Guess at specifications - if not visible, mark as "[TBC - not specified on plans]"
- Add generic content that could apply to any house - be SPECIFIC to what you see

**You MUST:**
- Only list rooms/areas that have VISIBLE LABELS on the plan (e.g., "Kitchen", "Bedroom 1", "Ensuite")
- Only use dimensions that are EXPLICITLY WRITTEN on the plans
- If you cannot read something clearly, say "unclear" rather than guessing
- Set confidence to LOW (< 0.5) for any item where you had to estimate
- If the plans are unclear or low resolution, SAY SO

**FORBIDDEN ACTIONS:**
- DO NOT mention "garage" unless you can see "GARAGE" labeled on a floor plan
- DO NOT mention specific rooms unless they are labeled on the plans
- DO NOT assume standard room dimensions - only use what's written
- DO NOT add generic boilerplate text about "typical residential" features

Analyze ONLY what is visible in these construction plan images and generate a Scope of Works document.

For each room/area that is CLEARLY LABELED on the plans, document:

1. **PLASTERBOARD INSTALLATION** (only if visible/relevant)
   - Wall areas requiring plasterboard (10mm, 13mm standard, fire-rated, water-resistant)
   - Ceiling areas requiring plasterboard
   - Bulkheads, soffits, and feature walls (ONLY if shown on plans)
   - Double/triple layer requirements (ONLY if specified in notes)

2. **INSULATION** (only if specified in notes/schedules)
   - Wall insulation (R-values, types) - ONLY if stated on plans
   - Ceiling insulation - ONLY if stated on plans
   - Mark as "[TBC]" if not specified

3. **CEILING BATTENS/FRAMING** (only if visible/specified)
   - Ceiling batten installation areas
   - Steel vs timber framing - ONLY if specified

4. **CORNICES & FINISHING** (only if specified)
   - Cornice types and sizes - ONLY if stated on plans
   - Stopping levels - ONLY if specified

5. **ACCESS & SPECIAL REQUIREMENTS** (only if visible)
   - Access panels locations - ONLY if shown
   - Fire-rated assemblies - ONLY if noted
   - Wet areas - based on room LABELS (bathroom, ensuite, laundry)

**If you cannot identify clear room labels or dimensions, respond with:**
"Unable to extract accurate scope - plans are unclear or do not contain sufficient detail for takeoff."

Format your response as a structured Markdown document with clear sections for each LABELED area.

At the end of your response, include a JSON block wrapped in \`\`\`json ... \`\`\` with the following structure:
{
  "projectSummary": "Brief description based ONLY on what is visible",
  "buildingType": "residential" | "commercial" | "industrial",
  "totalRooms": number,
  "confidence": number (0-1, use LOW values if estimating),
  "scopeItems": [
    {
      "category": "Plasterboard Installation" | "Insulation" | "Ceiling Battens" | "Cornices & Finishing" | "Access & Special",
      "description": "Description of the work item",
      "area": "Room or area name AS LABELED ON PLAN",
      "specifications": ["spec1", "spec2"],
      "estimatedQuantity": "e.g., 120 sqm - or 'TBC' if not visible",
      "notes": "any additional notes"
    }
  ]
}`;

  // POST /api/takeoffs/:takeoffId/generate-scope - Generate AI scope of works
  app.post("/api/takeoffs/:takeoffId/generate-scope", async (req, res) => {
    try {
      const takeoffId = parseInt(req.params.takeoffId);
      if (isNaN(takeoffId)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }
      
      const takeoff = await storage.getTakeoffById(takeoffId);
      if (!takeoff) {
        return res.status(404).json({ error: "Takeoff not found" });
      }
      
      if (!takeoff.planFilePath) {
        return res.status(400).json({ error: "No PDF plan attached to this takeoff" });
      }

      console.log(`Starting scope generation for takeoff ${takeoffId}, plan: ${takeoff.planFilePath}`);
      
      // Fetch PDF file from object storage
      const file = await getAttachmentFile(takeoff.planFilePath);
      const [pdfBuffer] = await file.download();
      const base64Content = pdfBuffer.toString('base64');
      
      // Convert PDF pages to images
      const images = await convertPdfToImages(base64Content);
      if (images.length === 0) {
        return res.status(400).json({ error: "Failed to convert PDF to images for analysis" });
      }
      
      console.log(`Converted ${images.length} PDF pages to images for analysis`);
      
      // Build vision request with all pages
      const imageContent = images.map((img) => ({
        type: "image_url" as const,
        image_url: {
          url: `data:${img.mimeType};base64,${img.base64}`,
          detail: "high" as const,
        },
      }));
      
      // Call GPT-4o vision
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: SCOPE_OF_WORKS_PROMPT,
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Analyze these ${images.length} construction plan pages. IMPORTANT:
- ONLY describe rooms and areas that are CLEARLY LABELED on the plans
- ONLY use dimensions that are EXPLICITLY WRITTEN on the plans
- DO NOT invent or assume features (like garages, extensions) that are not labeled
- If something is unclear, mark it as "[TBC]" rather than guessing
- Set confidence LOW for any estimated values`,
              },
              ...imageContent,
            ],
          },
        ],
        max_tokens: 4000,
        temperature: 0,
      });
      
      const aiResponse = response.choices[0]?.message?.content || "";
      console.log(`Received AI response: ${aiResponse.length} characters`);
      
      // Parse the JSON summary from the response
      let scopeItems = [];
      let projectSummary = "";
      let buildingType = "residential";
      let totalRooms = 0;
      let confidence = 0.7;
      
      // Extract JSON block from the response
      const jsonMatch = aiResponse.match(/```json\s*([\s\S]*?)\s*```/);
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[1]);
          scopeItems = parsed.scopeItems || [];
          projectSummary = parsed.projectSummary || "";
          buildingType = parsed.buildingType || "residential";
          totalRooms = parsed.totalRooms || 0;
          confidence = parsed.confidence || 0.7;
        } catch (parseError) {
          console.error("Failed to parse JSON from AI response:", parseError);
        }
      }
      
      // Extract markdown content (everything before the JSON block)
      const markdownContent = aiResponse.replace(/```json[\s\S]*?```/, "").trim();
      
      // Create the scope of works record
      const scopeData = {
        takeoffId,
        jobId: takeoff.jobId || null,
        jobName: takeoff.jobName || null,
        name: `Scope of Works - ${takeoff.name}`,
        status: "draft",
        content: markdownContent,
        scopeItems,
        projectSummary,
        buildingType,
        totalRooms,
        pagesAnalyzed: images.length,
        generatedAt: new Date(),
        aiModel: "gpt-4o",
        confidence,
      };
      
      const scope = await storage.createScopeOfWorks(scopeData);
      console.log(`Created scope of works #${scope.id} for takeoff ${takeoffId}`);
      
      res.status(201).json(scope);
    } catch (error) {
      console.error("Error generating scope of works:", error);
      res.status(500).json({ error: "Failed to generate scope of works" });
    }
  });

  // GET /api/scope-of-works - List all scope documents
  app.get("/api/scope-of-works", async (req, res) => {
    try {
      const scopes = await storage.listScopeOfWorks();
      res.json(scopes);
    } catch (error) {
      console.error("Error fetching scope of works list:", error);
      res.status(500).json({ error: "Failed to fetch scope of works" });
    }
  });

  // GET /api/scope-of-works/:id - Get a scope document by ID
  app.get("/api/scope-of-works/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid scope ID" });
      }
      
      const scope = await storage.getScopeOfWorks(id);
      if (!scope) {
        return res.status(404).json({ error: "Scope of works not found" });
      }
      
      res.json(scope);
    } catch (error) {
      console.error("Error fetching scope of works:", error);
      res.status(500).json({ error: "Failed to fetch scope of works" });
    }
  });

  // GET /api/takeoffs/:takeoffId/scopes - Get scopes for a takeoff
  app.get("/api/takeoffs/:takeoffId/scopes", async (req, res) => {
    try {
      const takeoffId = parseInt(req.params.takeoffId);
      if (isNaN(takeoffId)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }
      
      const scopes = await storage.getScopeOfWorksForTakeoff(takeoffId);
      res.json(scopes);
    } catch (error) {
      console.error("Error fetching scopes for takeoff:", error);
      res.status(500).json({ error: "Failed to fetch scopes" });
    }
  });

  // PATCH /api/scope-of-works/:id - Update a scope document
  app.patch("/api/scope-of-works/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid scope ID" });
      }
      
      const existing = await storage.getScopeOfWorks(id);
      if (!existing) {
        return res.status(404).json({ error: "Scope of works not found" });
      }
      
      const updateData: any = { ...req.body };
      if (req.body.content) {
        updateData.editedAt = new Date();
      }
      
      const scope = await storage.updateScopeOfWorks(id, updateData);
      res.json(scope);
    } catch (error) {
      console.error("Error updating scope of works:", error);
      res.status(500).json({ error: "Failed to update scope of works" });
    }
  });

  // DELETE /api/scope-of-works/:id - Delete a scope document
  app.delete("/api/scope-of-works/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid scope ID" });
      }
      
      const existing = await storage.getScopeOfWorks(id);
      if (!existing) {
        return res.status(404).json({ error: "Scope of works not found" });
      }
      
      await storage.deleteScopeOfWorks(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting scope of works:", error);
      res.status(500).json({ error: "Failed to delete scope of works" });
    }
  });

  // POST /api/scope-of-works/:id/generate-quote-items - Generate quote line items from scope items
  app.post("/api/scope-of-works/:id/generate-quote-items", async (req, res) => {
    try {
      const scopeId = parseInt(req.params.id);
      if (isNaN(scopeId)) {
        return res.status(400).json({ error: "Invalid scope ID" });
      }
      
      const { quoteId } = req.body;
      if (!quoteId) {
        return res.status(400).json({ error: "Quote ID is required" });
      }
      
      const scope = await storage.getScopeOfWorks(scopeId);
      if (!scope) {
        return res.status(404).json({ error: "Scope of works not found" });
      }
      
      const quote = await storage.getQuoteById(quoteId);
      if (!quote) {
        return res.status(404).json({ error: "Quote not found" });
      }
      
      // Get catalog items for matching
      const catalogItems = await storage.getCatalogItems();
      
      // Get existing line items to determine sort order
      const existingItems = await storage.getQuoteLineItems(quoteId);
      let nextSortOrder = Math.max(0, ...existingItems.map(item => item.sortOrder || 0)) + 1;
      
      const createdItems = [];
      const scopeItems = scope.scopeItems || [];
      
      if (scopeItems.length === 0) {
        return res.status(400).json({ error: "No scope items to import" });
      }
      
      for (const scopeItem of scopeItems) {
        // Skip items without a description
        if (!scopeItem.description) continue;
        
        // Try to match scope item to a catalog item by category or name
        const matchedCatalog = catalogItems.find(cat => 
          (scopeItem.category && cat.category?.toLowerCase().includes(scopeItem.category.toLowerCase())) ||
          (scopeItem.category && cat.name?.toLowerCase().includes(scopeItem.category.toLowerCase())) ||
          (cat.name && scopeItem.description?.toLowerCase().includes(cat.name.toLowerCase()))
        );
        
        // Parse quantity from estimatedQuantity string (e.g., "120 sqm")
        let quantity = 1;
        let unit = "ea";
        if (scopeItem.estimatedQuantity) {
          const match = scopeItem.estimatedQuantity.match(/^([\d.]+)\s*(.*)$/);
          if (match) {
            quantity = parseFloat(match[1]) || 1;
            unit = match[2]?.trim() || "ea";
          }
        }
        
        // Build description
        const descParts = [];
        if (scopeItem.area) descParts.push(scopeItem.area);
        descParts.push(scopeItem.description);
        if (scopeItem.specifications && scopeItem.specifications.length > 0) {
          descParts.push(`(${scopeItem.specifications.join(', ')})`);
        }
        const description = descParts.join(': ');
        
        // Create the line item
        const unitPrice = matchedCatalog?.unitPrice || 0;
        const amount = Math.round((quantity * unitPrice) * 100) / 100; // Round to 2 decimal places
        
        const lineItemData = {
          quoteId,
          catalogItemId: matchedCatalog?.id || null,
          description,
          category: matchedCatalog?.costType || scopeItem.category || null,
          groupName: scopeItem.category || 'AI-Generated',
          quantity,
          unit,
          unitPrice,
          amount,
          formula: matchedCatalog?.quantityFormula || null,
          isManual: !matchedCatalog,
          isTaxable: true,
          sortOrder: nextSortOrder++,
        };
        
        try {
          const created = await storage.createQuoteLineItem(lineItemData);
          createdItems.push(created);
        } catch (itemError) {
          console.error("Error creating line item:", itemError, lineItemData);
        }
      }
      
      // Update quote totals
      const allItems = await storage.getQuoteLineItems(quoteId);
      const subtotal = allItems.reduce((sum, item) => sum + (item.amount || 0), 0);
      const gst = subtotal * 0.1;
      const total = subtotal + gst;
      await storage.updateQuote(quoteId, { subtotal, gst, total });
      
      res.status(201).json({ 
        message: `Created ${createdItems.length} line items from scope`, 
        items: createdItems 
      });
    } catch (error) {
      console.error("Error generating quote items from scope:", error);
      res.status(500).json({ error: "Failed to generate quote items" });
    }
  });

  // POST /api/scope-of-works/:id/create-draft-po - Create draft purchase order from scope items
  app.post("/api/scope-of-works/:id/create-draft-po", async (req, res) => {
    try {
      const scopeId = parseInt(req.params.id);
      if (isNaN(scopeId)) {
        return res.status(400).json({ error: "Invalid scope ID" });
      }
      
      const { jobId, vendorId, vendorName } = req.body;
      if (!jobId) {
        return res.status(400).json({ error: "Job ID is required" });
      }
      
      const scope = await storage.getScopeOfWorks(scopeId);
      if (!scope) {
        return res.status(404).json({ error: "Scope of works not found" });
      }
      
      // Get catalog items for matching
      const catalogItems = await storage.getCatalogItems();
      
      // Find material-type catalog items that match scope categories
      const materialItems = catalogItems.filter(cat => 
        cat.costType?.toLowerCase() === 'materials' ||
        cat.costType?.toLowerCase() === 'material'
      );
      
      const scopeItems = scope.scopeItems || [];
      
      if (scopeItems.length === 0) {
        return res.status(400).json({ error: "No scope items to process" });
      }
      
      const poItems: Array<{ description: string; quantity: number; unit: string; unitPrice: number; amount: number }> = [];
      
      for (const scopeItem of scopeItems) {
        if (!scopeItem.description) continue;
        
        // Try to match scope item to a material catalog item
        const matchedMaterial = materialItems.find(mat => 
          (scopeItem.category && mat.category?.toLowerCase().includes(scopeItem.category.toLowerCase())) ||
          (scopeItem.category && mat.name?.toLowerCase().includes(scopeItem.category.toLowerCase())) ||
          (mat.name && scopeItem.description?.toLowerCase().includes(mat.name.toLowerCase()))
        );
        
        if (matchedMaterial) {
          // Parse quantity from estimatedQuantity string
          let quantity = 1;
          let unit = matchedMaterial.unit || "ea";
          if (scopeItem.estimatedQuantity) {
            const match = scopeItem.estimatedQuantity.match(/^([\d.]+)\s*(.*)$/);
            if (match) {
              quantity = parseFloat(match[1]) || 1;
              unit = match[2]?.trim() || matchedMaterial.unit || "ea";
            }
          }
          
          const unitPrice = matchedMaterial.unitCost || 0;
          const amount = Math.round((quantity * unitPrice) * 100) / 100;
          poItems.push({
            description: matchedMaterial.name,
            quantity,
            unit,
            unitPrice,
            amount,
          });
        }
      }
      
      if (poItems.length === 0) {
        return res.status(400).json({ 
          error: "No matching material items found in catalog",
          hint: "Please add material items to your catalog first, or manually create a purchase order."
        });
      }
      
      // Generate PO number
      const poNumber = await storage.generateNextPONumber();
      
      // Calculate totals
      const subtotal = poItems.reduce((sum, item) => sum + item.amount, 0);
      const gst = subtotal * 0.1;
      const total = subtotal + gst;
      
      // Create the purchase order
      const poData = {
        poNumber,
        jobId,
        jobName: scope.jobName || null,
        vendorId: vendorId || null,
        vendorName: vendorName || 'To Be Assigned',
        status: 'draft',
        subtotal,
        gst,
        total,
        notes: `Auto-generated from Scope of Works: ${scope.name}`,
        lineItems: poItems,
      };
      
      const po = await storage.createPurchaseOrder(poData);
      
      // Create PO items
      for (let i = 0; i < poItems.length; i++) {
        await storage.createPurchaseOrderItem({
          purchaseOrderId: po.id,
          description: poItems[i].description,
          quantity: poItems[i].quantity,
          unit: poItems[i].unit,
          unitPrice: poItems[i].unitPrice,
          amount: poItems[i].amount,
          sortOrder: i + 1,
        });
      }
      
      res.status(201).json({ 
        message: `Created draft PO ${poNumber} with ${poItems.length} items`,
        purchaseOrder: po
      });
    } catch (error) {
      console.error("Error creating draft PO from scope:", error);
      res.status(500).json({ error: "Failed to create draft purchase order" });
    }
  });

  // ============================================
  // JOB BUDGETS API ROUTES
  // ============================================

  app.get("/api/job-budgets", async (req, res) => {
    try {
      const budgets = await storage.getAllJobBudgets();
      res.json(budgets);
    } catch (error) {
      console.error("Error fetching job budgets:", error);
      res.status(500).json({ error: "Failed to fetch job budgets" });
    }
  });

  app.post("/api/job-budgets", async (req, res) => {
    try {
      const data = insertJobBudgetSchema.parse(req.body);
      const budget = await storage.createJobBudget(data);
      res.status(201).json(budget);
    } catch (error) {
      console.error("Error creating job budget:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid job budget data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create job budget" });
    }
  });

  app.get("/api/job-budgets/job/:jobId", async (req, res) => {
    try {
      const { jobId } = req.params;
      const budget = await storage.getJobBudgetByJobId(jobId);
      if (!budget) {
        return res.status(404).json({ error: "Job budget not found" });
      }
      res.json(budget);
    } catch (error) {
      console.error("Error fetching job budget:", error);
      res.status(500).json({ error: "Failed to fetch job budget" });
    }
  });

  app.get("/api/job-budgets/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid budget ID" });
      }
      const budget = await storage.getJobBudget(id);
      if (!budget) {
        return res.status(404).json({ error: "Job budget not found" });
      }
      res.json(budget);
    } catch (error) {
      console.error("Error fetching job budget:", error);
      res.status(500).json({ error: "Failed to fetch job budget" });
    }
  });

  app.patch("/api/job-budgets/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid budget ID" });
      }
      const data = insertJobBudgetSchema.partial().parse(req.body);
      const budget = await storage.updateJobBudget(id, data);
      if (!budget) {
        return res.status(404).json({ error: "Job budget not found" });
      }
      res.json(budget);
    } catch (error) {
      console.error("Error updating job budget:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid job budget data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update job budget" });
    }
  });

  app.delete("/api/job-budgets/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid budget ID" });
      }
      const existing = await storage.getJobBudget(id);
      if (!existing) {
        return res.status(404).json({ error: "Job budget not found" });
      }
      await storage.deleteJobBudget(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting job budget:", error);
      res.status(500).json({ error: "Failed to delete job budget" });
    }
  });

  // ============================================
  // PARAMETER DEFINITIONS API ROUTES
  // ============================================

  app.get("/api/parameters", async (req, res) => {
    try {
      const parameters = await storage.getAllParameterDefinitions();
      res.json(parameters);
    } catch (error) {
      console.error("Error fetching parameters:", error);
      res.status(500).json({ error: "Failed to fetch parameters" });
    }
  });

  app.post("/api/parameters", async (req, res) => {
    try {
      const data = insertParameterDefinitionSchema.parse(req.body);
      const parameter = await storage.createParameterDefinition(data);
      res.status(201).json(parameter);
    } catch (error) {
      console.error("Error creating parameter:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid parameter data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create parameter" });
    }
  });

  app.get("/api/parameters/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid parameter ID" });
      }
      const parameter = await storage.getParameterDefinition(id);
      if (!parameter) {
        return res.status(404).json({ error: "Parameter not found" });
      }
      res.json(parameter);
    } catch (error) {
      console.error("Error fetching parameter:", error);
      res.status(500).json({ error: "Failed to fetch parameter" });
    }
  });

  app.patch("/api/parameters/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid parameter ID" });
      }
      const data = insertParameterDefinitionSchema.partial().parse(req.body);
      const parameter = await storage.updateParameterDefinition(id, data);
      if (!parameter) {
        return res.status(404).json({ error: "Parameter not found" });
      }
      res.json(parameter);
    } catch (error) {
      console.error("Error updating parameter:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid parameter data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update parameter" });
    }
  });

  app.delete("/api/parameters/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid parameter ID" });
      }
      const existing = await storage.getParameterDefinition(id);
      if (!existing) {
        return res.status(404).json({ error: "Parameter not found" });
      }
      await storage.deleteParameterDefinition(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting parameter:", error);
      res.status(500).json({ error: "Failed to delete parameter" });
    }
  });

  app.get("/api/parameters/:id/variables", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid parameter ID" });
      }
      const parameter = await storage.getParameterDefinition(id);
      if (!parameter) {
        return res.status(404).json({ error: "Parameter not found" });
      }
      const variables = await storage.getParameterVariablesByParameterId(id);
      res.json(variables);
    } catch (error) {
      console.error("Error fetching parameter variables:", error);
      res.status(500).json({ error: "Failed to fetch parameter variables" });
    }
  });

  app.post("/api/parameters/:id/variables", async (req, res) => {
    try {
      const parameterId = parseInt(req.params.id);
      if (isNaN(parameterId)) {
        return res.status(400).json({ error: "Invalid parameter ID" });
      }
      const parameter = await storage.getParameterDefinition(parameterId);
      if (!parameter) {
        return res.status(404).json({ error: "Parameter not found" });
      }
      const data = insertParameterVariableSchema.parse({ ...req.body, parameterId });
      const variable = await storage.createParameterVariable(data);
      res.status(201).json(variable);
    } catch (error) {
      console.error("Error creating parameter variable:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid variable data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create parameter variable" });
    }
  });

  app.delete("/api/parameters/:id/variables/:variableId", async (req, res) => {
    try {
      const parameterId = parseInt(req.params.id);
      const variableId = parseInt(req.params.variableId);
      if (isNaN(parameterId) || isNaN(variableId)) {
        return res.status(400).json({ error: "Invalid ID" });
      }
      const variable = await storage.getParameterVariable(variableId);
      if (!variable || variable.parameterId !== parameterId) {
        return res.status(404).json({ error: "Variable not found" });
      }
      await storage.deleteParameterVariable(variableId);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting parameter variable:", error);
      res.status(500).json({ error: "Failed to delete parameter variable" });
    }
  });

  // ============================================
  // PURCHASE ORDERS API ROUTES
  // ============================================

  app.get("/api/purchase-orders", async (req, res) => {
    try {
      const { jobId } = req.query;
      let orders;
      if (jobId && typeof jobId === 'string') {
        orders = await storage.getPurchaseOrdersByJob(jobId);
      } else {
        orders = await storage.getAllPurchaseOrders();
      }
      res.json(orders);
    } catch (error) {
      console.error("Error fetching purchase orders:", error);
      res.status(500).json({ error: "Failed to fetch purchase orders" });
    }
  });

  app.post("/api/purchase-orders", async (req, res) => {
    try {
      const data = insertPurchaseOrderSchema.parse(req.body);
      const order = await storage.createPurchaseOrder(data);
      res.status(201).json(order);
    } catch (error) {
      console.error("Error creating purchase order:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid purchase order data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create purchase order" });
    }
  });

  app.get("/api/purchase-orders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid purchase order ID" });
      }
      const order = await storage.getPurchaseOrder(id);
      if (!order) {
        return res.status(404).json({ error: "Purchase order not found" });
      }
      res.json(order);
    } catch (error) {
      console.error("Error fetching purchase order:", error);
      res.status(500).json({ error: "Failed to fetch purchase order" });
    }
  });

  app.patch("/api/purchase-orders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid purchase order ID" });
      }
      const data = insertPurchaseOrderSchema.partial().parse(req.body);
      const order = await storage.updatePurchaseOrder(id, data);
      if (!order) {
        return res.status(404).json({ error: "Purchase order not found" });
      }
      res.json(order);
    } catch (error) {
      console.error("Error updating purchase order:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid purchase order data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update purchase order" });
    }
  });

  app.delete("/api/purchase-orders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid purchase order ID" });
      }
      const existing = await storage.getPurchaseOrder(id);
      if (!existing) {
        return res.status(404).json({ error: "Purchase order not found" });
      }
      await storage.deletePurchaseOrder(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting purchase order:", error);
      res.status(500).json({ error: "Failed to delete purchase order" });
    }
  });

  app.get("/api/purchase-orders/:id/items", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid purchase order ID" });
      }
      const order = await storage.getPurchaseOrder(id);
      if (!order) {
        return res.status(404).json({ error: "Purchase order not found" });
      }
      const items = await storage.getItemsByPurchaseOrder(id);
      res.json(items);
    } catch (error) {
      console.error("Error fetching purchase order items:", error);
      res.status(500).json({ error: "Failed to fetch purchase order items" });
    }
  });

  app.post("/api/purchase-orders/:id/items", async (req, res) => {
    try {
      const purchaseOrderId = parseInt(req.params.id);
      if (isNaN(purchaseOrderId)) {
        return res.status(400).json({ error: "Invalid purchase order ID" });
      }
      const order = await storage.getPurchaseOrder(purchaseOrderId);
      if (!order) {
        return res.status(404).json({ error: "Purchase order not found" });
      }
      const data = insertPurchaseOrderItemSchema.parse({ ...req.body, purchaseOrderId });
      const item = await storage.createPurchaseOrderItem(data);
      res.status(201).json(item);
    } catch (error) {
      console.error("Error creating purchase order item:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid item data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create purchase order item" });
    }
  });

  app.patch("/api/purchase-orders/:id/items/:itemId", async (req, res) => {
    try {
      const purchaseOrderId = parseInt(req.params.id);
      const itemId = parseInt(req.params.itemId);
      if (isNaN(purchaseOrderId) || isNaN(itemId)) {
        return res.status(400).json({ error: "Invalid ID" });
      }
      const item = await storage.getPurchaseOrderItem(itemId);
      if (!item || item.purchaseOrderId !== purchaseOrderId) {
        return res.status(404).json({ error: "Item not found" });
      }
      const data = insertPurchaseOrderItemSchema.partial().parse(req.body);
      const updated = await storage.updatePurchaseOrderItem(itemId, data);
      res.json(updated);
    } catch (error) {
      console.error("Error updating purchase order item:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid item data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update purchase order item" });
    }
  });

  app.delete("/api/purchase-orders/:id/items/:itemId", async (req, res) => {
    try {
      const purchaseOrderId = parseInt(req.params.id);
      const itemId = parseInt(req.params.itemId);
      if (isNaN(purchaseOrderId) || isNaN(itemId)) {
        return res.status(400).json({ error: "Invalid ID" });
      }
      const item = await storage.getPurchaseOrderItem(itemId);
      if (!item || item.purchaseOrderId !== purchaseOrderId) {
        return res.status(404).json({ error: "Item not found" });
      }
      await storage.deletePurchaseOrderItem(itemId);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting purchase order item:", error);
      res.status(500).json({ error: "Failed to delete purchase order item" });
    }
  });

  // ============================================
  // PDF GENERATION ENDPOINTS
  // ============================================

  app.get("/api/purchase-orders/:id/pdf", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid purchase order ID" });
      }
      const order = await storage.getPurchaseOrder(id);
      if (!order) {
        return res.status(404).json({ error: "Purchase order not found" });
      }
      const items = await storage.getItemsByPurchaseOrder(id);
      const branding = await storage.getCompanyBranding();
      
      const pdfBuffer = await generatePurchaseOrderPDF(order, items, branding);
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="PO-${order.poNumber}.pdf"`);
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error generating purchase order PDF:", error);
      res.status(500).json({ error: "Failed to generate purchase order PDF" });
    }
  });

  app.get("/api/invoices/:id/pdf", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid invoice ID" });
      }
      const email = await storage.getProcessedEmailById(id);
      if (!email) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      
      const invoice = {
        id: email.id,
        invoiceNumber: email.invoiceNumber || `INV-${email.id}`,
        customerName: email.vendorName || 'Customer',
        customerEmail: email.vendorEmail,
        customerAddress: email.extractedJobAddress || email.jobName,
        jobName: email.jobName,
        invoiceDate: email.invoiceDate,
        dueDate: email.dueDate,
        subtotal: email.subtotal,
        gst: email.gst,
        total: email.total,
        status: email.status || 'pending',
        lineItems: email.lineItems || [],
      };
      const branding = await storage.getCompanyBranding();
      
      const pdfBuffer = await generateInvoicePDF(invoice, branding);
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="Invoice-${invoice.invoiceNumber}.pdf"`);
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error generating invoice PDF:", error);
      res.status(500).json({ error: "Failed to generate invoice PDF" });
    }
  });

  app.get("/api/quotes/:id/pdf", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid quote ID" });
      }
      const quote = await storage.getQuoteById(id);
      if (!quote) {
        return res.status(404).json({ error: "Quote not found" });
      }
      const lineItems = await storage.getQuoteLineItems(id);
      const quoteGroups = await storage.getQuoteGroups();
      const branding = await storage.getCompanyBranding();
      
      const pdfBuffer = await generateQuotePDF(quote, lineItems, quoteGroups, branding);
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="Quote-${quote.quoteNumber}.pdf"`);
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error generating quote PDF:", error);
      res.status(500).json({ error: "Failed to generate quote PDF" });
    }
  });

  // ============================================
  // JOB ORDERS API ROUTES
  // ============================================

  app.get("/api/job-orders", async (req, res) => {
    try {
      const { jobId, employeeId } = req.query;
      let orders;
      if (jobId && typeof jobId === 'string') {
        orders = await storage.getJobOrdersByJob(jobId);
      } else if (employeeId && typeof employeeId === 'string') {
        orders = await storage.getJobOrdersByEmployee(parseInt(employeeId));
      } else {
        orders = await storage.getAllJobOrders();
      }
      res.json(orders);
    } catch (error) {
      console.error("Error fetching job orders:", error);
      res.status(500).json({ error: "Failed to fetch job orders" });
    }
  });

  app.post("/api/job-orders", async (req, res) => {
    try {
      const data = insertJobOrderSchema.parse(req.body);
      const order = await storage.createJobOrder(data);
      res.status(201).json(order);
    } catch (error) {
      console.error("Error creating job order:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid job order data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create job order" });
    }
  });

  app.get("/api/job-orders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid job order ID" });
      }
      const order = await storage.getJobOrder(id);
      if (!order) {
        return res.status(404).json({ error: "Job order not found" });
      }
      res.json(order);
    } catch (error) {
      console.error("Error fetching job order:", error);
      res.status(500).json({ error: "Failed to fetch job order" });
    }
  });

  app.patch("/api/job-orders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid job order ID" });
      }
      const data = insertJobOrderSchema.partial().parse(req.body);
      const order = await storage.updateJobOrder(id, data);
      if (!order) {
        return res.status(404).json({ error: "Job order not found" });
      }
      res.json(order);
    } catch (error) {
      console.error("Error updating job order:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid job order data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update job order" });
    }
  });

  app.delete("/api/job-orders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid job order ID" });
      }
      const existing = await storage.getJobOrder(id);
      if (!existing) {
        return res.status(404).json({ error: "Job order not found" });
      }
      await storage.deleteJobOrder(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting job order:", error);
      res.status(500).json({ error: "Failed to delete job order" });
    }
  });

  app.get("/api/job-orders/:id/tasks", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid job order ID" });
      }
      const order = await storage.getJobOrder(id);
      if (!order) {
        return res.status(404).json({ error: "Job order not found" });
      }
      const tasks = await storage.getTasksByJobOrder(id);
      res.json(tasks);
    } catch (error) {
      console.error("Error fetching job order tasks:", error);
      res.status(500).json({ error: "Failed to fetch job order tasks" });
    }
  });

  app.post("/api/job-orders/:id/tasks", async (req, res) => {
    try {
      const jobOrderId = parseInt(req.params.id);
      if (isNaN(jobOrderId)) {
        return res.status(400).json({ error: "Invalid job order ID" });
      }
      const order = await storage.getJobOrder(jobOrderId);
      if (!order) {
        return res.status(404).json({ error: "Job order not found" });
      }
      const data = insertJobOrderTaskSchema.parse({ ...req.body, jobOrderId });
      const task = await storage.createJobOrderTask(data);
      res.status(201).json(task);
    } catch (error) {
      console.error("Error creating job order task:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid task data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create job order task" });
    }
  });

  app.patch("/api/job-orders/:id/tasks/:taskId", async (req, res) => {
    try {
      const jobOrderId = parseInt(req.params.id);
      const taskId = parseInt(req.params.taskId);
      if (isNaN(jobOrderId) || isNaN(taskId)) {
        return res.status(400).json({ error: "Invalid ID" });
      }
      const task = await storage.getJobOrderTask(taskId);
      if (!task || task.jobOrderId !== jobOrderId) {
        return res.status(404).json({ error: "Task not found" });
      }
      const data = insertJobOrderTaskSchema.partial().parse(req.body);
      const updated = await storage.updateJobOrderTask(taskId, data);
      res.json(updated);
    } catch (error) {
      console.error("Error updating job order task:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid task data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update job order task" });
    }
  });

  app.delete("/api/job-orders/:id/tasks/:taskId", async (req, res) => {
    try {
      const jobOrderId = parseInt(req.params.id);
      const taskId = parseInt(req.params.taskId);
      if (isNaN(jobOrderId) || isNaN(taskId)) {
        return res.status(400).json({ error: "Invalid ID" });
      }
      const task = await storage.getJobOrderTask(taskId);
      if (!task || task.jobOrderId !== jobOrderId) {
        return res.status(404).json({ error: "Task not found" });
      }
      await storage.deleteJobOrderTask(taskId);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting job order task:", error);
      res.status(500).json({ error: "Failed to delete job order task" });
    }
  });

  // ============================================
  // BUSINESS COSTING API ROUTES
  // ============================================

  app.get("/api/costing/settings", async (req, res) => {
    try {
      const settings = await storage.getBusinessCostingSettings();
      res.json(settings);
    } catch (error) {
      console.error("Error fetching costing settings:", error);
      res.status(500).json({ error: "Failed to fetch costing settings" });
    }
  });

  app.patch("/api/costing/settings", async (req, res) => {
    try {
      const settings = await storage.getBusinessCostingSettings();
      const data = insertBusinessCostingSettingsSchema.partial().parse(req.body);
      const updated = await storage.updateBusinessCostingSettings(settings.id, data);
      if (!updated) {
        return res.status(404).json({ error: "Settings not found" });
      }
      res.json(updated);
    } catch (error) {
      console.error("Error updating costing settings:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid settings data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update costing settings" });
    }
  });

  app.get("/api/costing/overheads", async (req, res) => {
    try {
      const items = await storage.getOverheadItems();
      res.json(items);
    } catch (error) {
      console.error("Error fetching overhead items:", error);
      res.status(500).json({ error: "Failed to fetch overhead items" });
    }
  });

  app.post("/api/costing/overheads", async (req, res) => {
    try {
      const data = insertOverheadItemSchema.parse(req.body);
      const item = await storage.createOverheadItem(data);
      res.status(201).json(item);
    } catch (error) {
      console.error("Error creating overhead item:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid overhead item data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create overhead item" });
    }
  });

  app.patch("/api/costing/overheads/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid overhead item ID" });
      }
      const data = insertOverheadItemSchema.partial().parse(req.body);
      const item = await storage.updateOverheadItem(id, data);
      if (!item) {
        return res.status(404).json({ error: "Overhead item not found" });
      }
      res.json(item);
    } catch (error) {
      console.error("Error updating overhead item:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid overhead item data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update overhead item" });
    }
  });

  app.delete("/api/costing/overheads/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid overhead item ID" });
      }
      const existing = await storage.getOverheadItemById(id);
      if (!existing) {
        return res.status(404).json({ error: "Overhead item not found" });
      }
      await storage.deleteOverheadItem(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting overhead item:", error);
      res.status(500).json({ error: "Failed to delete overhead item" });
    }
  });

  app.get("/api/costing/charge-out-rate", async (req, res) => {
    try {
      const [settings, employees, overheads, employeeAllowancesList] = await Promise.all([
        storage.getBusinessCostingSettings(),
        storage.getEmployees(),
        storage.getOverheadItems(),
        storage.getAllEmployeeAllowances(),
      ]);

      const activeFieldWorkers = employees.filter(
        (e) => e.status === "active" && e.role === "field_worker"
      );
      const numFieldWorkers = activeFieldWorkers.length > 0 
        ? activeFieldWorkers.length 
        : (settings.numFieldWorkers || 1);

      const universalOnCostsPct =
        (settings.superannuationPct || 0) +
        (settings.workersCompPct || 0) +
        (settings.payrollTaxPct || 0) +
        (settings.otherOnCostsPct || 0);

      const leaveEntitlementsPct =
        (settings.leaveLoadingPct || 0) +
        (settings.sickLeavePct || 0) +
        (settings.publicHolidaysPct || 0);

      const fullTimeOnCostsPct = universalOnCostsPct + leaveEntitlementsPct;

      const getEmployeeOnCostPct = (employmentType: string | null | undefined) => {
        if (employmentType === "full_time") {
          return universalOnCostsPct + leaveEntitlementsPct;
        }
        if (employmentType === "part_time") {
          if (settings.partTimeAccruesLeave !== false) {
            return universalOnCostsPct + leaveEntitlementsPct;
          }
          return universalOnCostsPct;
        }
        return universalOnCostsPct;
      };

      const getEffectiveHourlyRate = (hourlyRate: number, employmentType: string | null | undefined, leaveLoadingRate?: number | null) => {
        if (employmentType === "casual" && leaveLoadingRate && leaveLoadingRate > 0) {
          return hourlyRate * (1 + leaveLoadingRate / 100);
        }
        return hourlyRate;
      };

      const workersForCalc = activeFieldWorkers.length > 0 ? activeFieldWorkers : employees.filter(e => e.status === "active");
      const weightedOnCostsPct = workersForCalc.length > 0
        ? workersForCalc.reduce((sum, e) => sum + getEmployeeOnCostPct(e.employmentType), 0) / workersForCalc.length
        : fullTimeOnCostsPct;

      const avgHourlyRate = activeFieldWorkers.length > 0
        ? activeFieldWorkers.reduce((sum, e) => sum + getEffectiveHourlyRate(e.hourlyRate || 0, e.employmentType, e.leaveLoadingRate), 0) / activeFieldWorkers.length
        : (workersForCalc.length > 0
          ? workersForCalc.reduce((sum, e) => sum + getEffectiveHourlyRate(e.hourlyRate || 0, e.employmentType, e.leaveLoadingRate), 0) / workersForCalc.length
          : 45);

      const fieldWorkerIds = new Set(activeFieldWorkers.map(e => e.id));
      const fieldWorkerAllowances = employeeAllowancesList.filter(a => 
        fieldWorkerIds.has(a.employeeId) && a.isActive
      );
      
      const allowancesByEmployee: Record<number, number> = {};
      for (const allowance of fieldWorkerAllowances) {
        const employeeId = allowance.employeeId;
        if (!allowancesByEmployee[employeeId]) {
          allowancesByEmployee[employeeId] = 0;
        }
        if (allowance.rateType === 'hourly') {
          allowancesByEmployee[employeeId] += allowance.rate;
        } else if (allowance.rateType === 'daily') {
          allowancesByEmployee[employeeId] += allowance.rate / 8;
        } else if (allowance.rateType === 'weekly') {
          allowancesByEmployee[employeeId] += allowance.rate / 38;
        }
      }
      
      const totalHourlyAllowances = Object.values(allowancesByEmployee).reduce((sum, v) => sum + v, 0);
      const avgHourlyAllowances = numFieldWorkers > 0 ? totalHourlyAllowances / numFieldWorkers : 0;

      const baseEmployeeCostPerHour = avgHourlyRate * (1 + weightedOnCostsPct / 100);
      const employeeCostPerHour = baseEmployeeCostPerHour + avgHourlyAllowances;

      const billableHoursPerYear =
        (settings.weeksPerYear || 48) *
        (settings.hoursPerWeek || 38) *
        ((settings.utilizationPct || 75) / 100);

      const totalBillableHours = billableHoursPerYear * numFieldWorkers;

      const totalAnnualOverheads = overheads.reduce(
        (sum, o) => sum + (o.annualAmount || 0),
        0
      );

      const overheadCostPerHour =
        totalBillableHours > 0 ? totalAnnualOverheads / totalBillableHours : 0;

      const totalCostPerHour = employeeCostPerHour + overheadCostPerHour;

      const targetMarginPct = settings.targetProfitMarginPct || 20;
      const targetMargin = targetMarginPct / 100;
      const chargeOutRate = totalCostPerHour / (1 - targetMargin);

      const grossProfitPerHour = chargeOutRate - totalCostPerHour;

      res.json({
        chargeOutRate: Math.round(chargeOutRate * 100) / 100,
        baseCostPerHour: Math.round(totalCostPerHour * 100) / 100,
        employeeCostPerHour: Math.round(employeeCostPerHour * 100) / 100,
        overheadCostPerHour: Math.round(overheadCostPerHour * 100) / 100,
        totalCostPerHour: Math.round(totalCostPerHour * 100) / 100,
        targetMarginPct,
        grossProfitPerHour: Math.round(grossProfitPerHour * 100) / 100,
        avgHourlyRate: Math.round(avgHourlyRate * 100) / 100,
        onCostsPct: Math.round(weightedOnCostsPct * 100) / 100,
        avgHourlyAllowances: Math.round(avgHourlyAllowances * 100) / 100,
        numFieldWorkers,
        totalBillableHours: Math.round(totalBillableHours * 100) / 100,
        totalAnnualOverheads: Math.round(totalAnnualOverheads * 100) / 100,
      });
    } catch (error) {
      console.error("Error calculating charge-out rate:", error);
      res.status(500).json({ error: "Failed to calculate charge-out rate" });
    }
  });

  // ============================================
  // ALLOWANCE TYPES API ROUTES
  // ============================================

  app.get("/api/allowance-types", async (req, res) => {
    try {
      const allowanceTypes = await storage.getAllowanceTypes();
      res.json(allowanceTypes);
    } catch (error) {
      console.error("Error fetching allowance types:", error);
      res.status(500).json({ error: "Failed to fetch allowance types" });
    }
  });

  app.post("/api/allowance-types", async (req, res) => {
    try {
      const data = insertAllowanceTypeSchema.parse(req.body);
      const allowanceType = await storage.createAllowanceType(data);
      res.status(201).json(allowanceType);
    } catch (error) {
      console.error("Error creating allowance type:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid allowance type data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create allowance type" });
    }
  });

  app.patch("/api/allowance-types/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid allowance type ID" });
      }
      const existing = await storage.getAllowanceType(id);
      if (!existing) {
        return res.status(404).json({ error: "Allowance type not found" });
      }
      const data = insertAllowanceTypeSchema.partial().parse(req.body);
      const updated = await storage.updateAllowanceType(id, data);
      res.json(updated);
    } catch (error) {
      console.error("Error updating allowance type:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid allowance type data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update allowance type" });
    }
  });

  // ============================================
  // EMPLOYEE ALLOWANCES API ROUTES
  // ============================================

  // Get all employee allowances (for business costing calculations)
  app.get("/api/employee-allowances", async (req, res) => {
    try {
      const allowances = await storage.getAllEmployeeAllowances();
      res.json(allowances);
    } catch (error) {
      console.error("Error fetching all employee allowances:", error);
      res.status(500).json({ error: "Failed to fetch employee allowances" });
    }
  });

  app.get("/api/employees/:id/allowances", async (req, res) => {
    try {
      const employeeId = parseInt(req.params.id);
      if (isNaN(employeeId)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      const employee = await storage.getEmployee(employeeId);
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }
      const allowances = await storage.getEmployeeAllowances(employeeId);
      res.json(allowances);
    } catch (error) {
      console.error("Error fetching employee allowances:", error);
      res.status(500).json({ error: "Failed to fetch employee allowances" });
    }
  });

  app.post("/api/employees/:id/allowances", async (req, res) => {
    try {
      const employeeId = parseInt(req.params.id);
      if (isNaN(employeeId)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      const employee = await storage.getEmployee(employeeId);
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }
      const data = insertEmployeeAllowanceSchema.parse({ ...req.body, employeeId });
      const allowance = await storage.createEmployeeAllowance(data);
      res.status(201).json(allowance);
    } catch (error) {
      console.error("Error creating employee allowance:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid allowance data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create employee allowance" });
    }
  });

  app.patch("/api/employee-allowances/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid allowance ID" });
      }
      const data = insertEmployeeAllowanceSchema.partial().parse(req.body);
      const updated = await storage.updateEmployeeAllowance(id, data);
      if (!updated) {
        return res.status(404).json({ error: "Employee allowance not found" });
      }
      res.json(updated);
    } catch (error) {
      console.error("Error updating employee allowance:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid allowance data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update employee allowance" });
    }
  });

  app.delete("/api/employee-allowances/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid allowance ID" });
      }
      await storage.deleteEmployeeAllowance(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting employee allowance:", error);
      res.status(500).json({ error: "Failed to delete employee allowance" });
    }
  });

  // ============================================
  // FUEL CARDS API ROUTES
  // ============================================

  app.get("/api/fuel-cards", async (req, res) => {
    try {
      const fuelCards = await storage.getFuelCards();
      res.json(fuelCards);
    } catch (error) {
      console.error("Error fetching fuel cards:", error);
      res.status(500).json({ error: "Failed to fetch fuel cards" });
    }
  });

  app.get("/api/fuel-cards/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid fuel card ID" });
      }
      const fuelCard = await storage.getFuelCard(id);
      if (!fuelCard) {
        return res.status(404).json({ error: "Fuel card not found" });
      }
      res.json(fuelCard);
    } catch (error) {
      console.error("Error fetching fuel card:", error);
      res.status(500).json({ error: "Failed to fetch fuel card" });
    }
  });

  app.get("/api/employees/:id/fuel-cards", async (req, res) => {
    try {
      const employeeId = parseInt(req.params.id);
      if (isNaN(employeeId)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      const employee = await storage.getEmployee(employeeId);
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }
      const fuelCards = await storage.getEmployeeFuelCards(employeeId);
      res.json(fuelCards);
    } catch (error) {
      console.error("Error fetching employee fuel cards:", error);
      res.status(500).json({ error: "Failed to fetch employee fuel cards" });
    }
  });

  app.post("/api/fuel-cards", async (req, res) => {
    try {
      const data = insertFuelCardSchema.parse(req.body);
      const fuelCard = await storage.createFuelCard(data);
      res.status(201).json(fuelCard);
    } catch (error) {
      console.error("Error creating fuel card:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid fuel card data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create fuel card" });
    }
  });

  app.patch("/api/fuel-cards/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid fuel card ID" });
      }
      const existing = await storage.getFuelCard(id);
      if (!existing) {
        return res.status(404).json({ error: "Fuel card not found" });
      }
      const data = insertFuelCardSchema.partial().parse(req.body);
      const updated = await storage.updateFuelCard(id, data);
      res.json(updated);
    } catch (error) {
      console.error("Error updating fuel card:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid fuel card data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update fuel card" });
    }
  });

  // ============================================
  // FUEL TRANSACTIONS API ROUTES
  // ============================================

  app.get("/api/fuel-transactions", async (req, res) => {
    try {
      const filters: { employeeId?: number; fuelCardId?: number; startDate?: Date; endDate?: Date } = {};
      if (req.query.employeeId) {
        filters.employeeId = parseInt(req.query.employeeId as string);
      }
      if (req.query.fuelCardId) {
        filters.fuelCardId = parseInt(req.query.fuelCardId as string);
      }
      if (req.query.startDate) {
        filters.startDate = new Date(req.query.startDate as string);
      }
      if (req.query.endDate) {
        filters.endDate = new Date(req.query.endDate as string);
      }
      const transactions = await storage.getFuelTransactions(filters);
      res.json(transactions);
    } catch (error) {
      console.error("Error fetching fuel transactions:", error);
      res.status(500).json({ error: "Failed to fetch fuel transactions" });
    }
  });

  app.post("/api/fuel-transactions", async (req, res) => {
    try {
      const data = insertFuelTransactionSchema.parse(req.body);
      const transaction = await storage.createFuelTransaction(data);
      res.status(201).json(transaction);
    } catch (error) {
      console.error("Error creating fuel transaction:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid fuel transaction data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create fuel transaction" });
    }
  });

  // ============================================
  // REIMBURSEMENTS API ROUTES
  // ============================================

  app.get("/api/reimbursements", async (req, res) => {
    try {
      const filters: { employeeId?: number; status?: string } = {};
      if (req.query.employeeId) {
        filters.employeeId = parseInt(req.query.employeeId as string);
      }
      if (req.query.status) {
        filters.status = req.query.status as string;
      }
      const reimbursements = await storage.getReimbursements(filters);
      res.json(reimbursements);
    } catch (error) {
      console.error("Error fetching reimbursements:", error);
      res.status(500).json({ error: "Failed to fetch reimbursements" });
    }
  });

  app.get("/api/reimbursements/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid reimbursement ID" });
      }
      const reimbursement = await storage.getReimbursement(id);
      if (!reimbursement) {
        return res.status(404).json({ error: "Reimbursement not found" });
      }
      res.json(reimbursement);
    } catch (error) {
      console.error("Error fetching reimbursement:", error);
      res.status(500).json({ error: "Failed to fetch reimbursement" });
    }
  });

  app.post("/api/reimbursements", async (req, res) => {
    try {
      const data = insertReimbursementSchema.parse(req.body);
      const reimbursement = await storage.createReimbursement(data);
      res.status(201).json(reimbursement);
    } catch (error) {
      console.error("Error creating reimbursement:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid reimbursement data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create reimbursement" });
    }
  });

  app.patch("/api/reimbursements/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid reimbursement ID" });
      }
      const existing = await storage.getReimbursement(id);
      if (!existing) {
        return res.status(404).json({ error: "Reimbursement not found" });
      }
      const data = insertReimbursementSchema.partial().parse(req.body);
      const updated = await storage.updateReimbursement(id, data);
      res.json(updated);
    } catch (error) {
      console.error("Error updating reimbursement:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid reimbursement data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update reimbursement" });
    }
  });

  app.patch("/api/reimbursements/:id/approve", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid reimbursement ID" });
      }
      const existing = await storage.getReimbursement(id);
      if (!existing) {
        return res.status(404).json({ error: "Reimbursement not found" });
      }
      const { reviewedBy } = req.body;
      const updated = await storage.updateReimbursement(id, {
        status: "approved",
        reviewedBy,
        reviewedAt: new Date(),
      });
      res.json(updated);
    } catch (error) {
      console.error("Error approving reimbursement:", error);
      res.status(500).json({ error: "Failed to approve reimbursement" });
    }
  });

  app.patch("/api/reimbursements/:id/reject", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid reimbursement ID" });
      }
      const existing = await storage.getReimbursement(id);
      if (!existing) {
        return res.status(404).json({ error: "Reimbursement not found" });
      }
      const { reviewedBy, rejectionReason } = req.body;
      const updated = await storage.updateReimbursement(id, {
        status: "rejected",
        reviewedBy,
        reviewedAt: new Date(),
        rejectionReason,
      });
      res.json(updated);
    } catch (error) {
      console.error("Error rejecting reimbursement:", error);
      res.status(500).json({ error: "Failed to reject reimbursement" });
    }
  });

  // ============================================
  // STRIKE CATEGORIES API ROUTES
  // ============================================

  app.get("/api/strike-categories", async (req, res) => {
    try {
      const categories = await storage.getStrikeCategories();
      res.json(categories);
    } catch (error) {
      console.error("Error fetching strike categories:", error);
      res.status(500).json({ error: "Failed to fetch strike categories" });
    }
  });

  app.post("/api/strike-categories", async (req, res) => {
    try {
      const data = insertStrikeCategorySchema.parse(req.body);
      const category = await storage.createStrikeCategory(data);
      res.status(201).json(category);
    } catch (error) {
      console.error("Error creating strike category:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid strike category data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create strike category" });
    }
  });

  // ============================================
  // EMPLOYEE STRIKES API ROUTES
  // ============================================

  app.get("/api/employees/:id/strikes", async (req, res) => {
    try {
      const employeeId = parseInt(req.params.id);
      if (isNaN(employeeId)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      const employee = await storage.getEmployee(employeeId);
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }
      const strikes = await storage.getEmployeeStrikes(employeeId);
      res.json(strikes);
    } catch (error) {
      console.error("Error fetching employee strikes:", error);
      res.status(500).json({ error: "Failed to fetch employee strikes" });
    }
  });

  app.get("/api/strikes/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid strike ID" });
      }
      const strike = await storage.getEmployeeStrike(id);
      if (!strike) {
        return res.status(404).json({ error: "Strike not found" });
      }
      res.json(strike);
    } catch (error) {
      console.error("Error fetching strike:", error);
      res.status(500).json({ error: "Failed to fetch strike" });
    }
  });

  app.post("/api/employees/:id/strikes", async (req, res) => {
    try {
      const employeeId = parseInt(req.params.id);
      if (isNaN(employeeId)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      const employee = await storage.getEmployee(employeeId);
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }
      const data = insertEmployeeStrikeSchema.parse({ ...req.body, employeeId });
      const strike = await storage.createEmployeeStrike(data);
      res.status(201).json(strike);
    } catch (error) {
      console.error("Error creating employee strike:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid strike data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create employee strike" });
    }
  });

  app.patch("/api/strikes/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid strike ID" });
      }
      const existing = await storage.getEmployeeStrike(id);
      if (!existing) {
        return res.status(404).json({ error: "Strike not found" });
      }
      const data = insertEmployeeStrikeSchema.partial().parse(req.body);
      const updated = await storage.updateEmployeeStrike(id, data);
      res.json(updated);
    } catch (error) {
      console.error("Error updating strike:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid strike data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update strike" });
    }
  });

  app.patch("/api/strikes/:id/acknowledge", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid strike ID" });
      }
      const existing = await storage.getEmployeeStrike(id);
      if (!existing) {
        return res.status(404).json({ error: "Strike not found" });
      }
      const updated = await storage.updateEmployeeStrike(id, {
        acknowledged: true,
        acknowledgedAt: new Date(),
      });
      res.json(updated);
    } catch (error) {
      console.error("Error acknowledging strike:", error);
      res.status(500).json({ error: "Failed to acknowledge strike" });
    }
  });

  // ============================================
  // JOB DEFECTS API ROUTES
  // ============================================

  app.get("/api/defects", async (req, res) => {
    try {
      const filters: { jobId?: string; status?: string; responsibleEmployeeId?: number } = {};
      if (req.query.jobId) {
        filters.jobId = req.query.jobId as string;
      }
      if (req.query.status) {
        filters.status = req.query.status as string;
      }
      if (req.query.responsibleEmployeeId) {
        filters.responsibleEmployeeId = parseInt(req.query.responsibleEmployeeId as string);
      }
      const defects = await storage.getJobDefects(filters);
      const defectsWithPhotos = await Promise.all(
        defects.map(async (defect) => {
          const photos = await storage.getDefectPhotos(defect.id);
          return { ...defect, photos };
        })
      );
      res.json(defectsWithPhotos);
    } catch (error) {
      console.error("Error fetching defects:", error);
      res.status(500).json({ error: "Failed to fetch defects" });
    }
  });

  app.get("/api/defects/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid defect ID" });
      }
      const defect = await storage.getJobDefect(id);
      if (!defect) {
        return res.status(404).json({ error: "Defect not found" });
      }
      const photos = await storage.getDefectPhotos(id);
      res.json({ ...defect, photos });
    } catch (error) {
      console.error("Error fetching defect:", error);
      res.status(500).json({ error: "Failed to fetch defect" });
    }
  });

  app.post("/api/defects", async (req, res) => {
    try {
      const data = insertJobDefectSchema.parse(req.body);
      const defect = await storage.createJobDefect(data);
      res.status(201).json(defect);
    } catch (error) {
      console.error("Error creating defect:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid defect data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create defect" });
    }
  });

  app.patch("/api/defects/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid defect ID" });
      }
      const existing = await storage.getJobDefect(id);
      if (!existing) {
        return res.status(404).json({ error: "Defect not found" });
      }
      const data = insertJobDefectSchema.partial().parse(req.body);
      const updated = await storage.updateJobDefect(id, data);
      res.json(updated);
    } catch (error) {
      console.error("Error updating defect:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid defect data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update defect" });
    }
  });

  app.get("/api/employees/:id/defects", async (req, res) => {
    try {
      const employeeId = parseInt(req.params.id);
      if (isNaN(employeeId)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      const employee = await storage.getEmployee(employeeId);
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }
      const defects = await storage.getEmployeeDefects(employeeId);
      const stats = {
        total: defects.length,
        open: defects.filter(d => d.status === 'open').length,
        inProgress: defects.filter(d => d.status === 'in_progress').length,
        resolved: defects.filter(d => d.status === 'resolved').length,
        closed: defects.filter(d => d.status === 'closed').length,
      };
      res.json({ defects, stats });
    } catch (error) {
      console.error("Error fetching employee defects:", error);
      res.status(500).json({ error: "Failed to fetch employee defects" });
    }
  });

  // ============================================
  // EMPLOYEE TRANSACTIONS (BALANCE TRACKING) API ROUTES
  // ============================================

  app.get("/api/employees/:id/transactions", async (req, res) => {
    try {
      const employeeId = parseInt(req.params.id);
      if (isNaN(employeeId)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      const employee = await storage.getEmployee(employeeId);
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }
      const transactions = await db.select()
        .from(employeeTransactions)
        .where(eq(employeeTransactions.employeeId, employeeId))
        .orderBy(desc(employeeTransactions.createdAt));
      res.json(transactions);
    } catch (error) {
      console.error("Error fetching employee transactions:", error);
      res.status(500).json({ error: "Failed to fetch employee transactions" });
    }
  });

  app.post("/api/employees/:id/transactions", async (req, res) => {
    try {
      const employeeId = parseInt(req.params.id);
      if (isNaN(employeeId)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      const employee = await storage.getEmployee(employeeId);
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }
      
      const { amount, description, transactionType } = req.body;
      if (typeof amount !== 'number' || !description) {
        return res.status(400).json({ error: "Amount and description are required" });
      }
      
      // Create the transaction
      const [transaction] = await db.insert(employeeTransactions).values({
        employeeId,
        amount,
        description,
        transactionType: transactionType || 'charge',
        createdBy: req.body.createdBy,
      }).returning();
      
      // Update employee balance
      const newBalance = (employee.balance || 0) + amount;
      await db.update(employees)
        .set({ balance: newBalance, updatedAt: new Date() })
        .where(eq(employees.id, employeeId));
      
      res.status(201).json({ transaction, newBalance });
    } catch (error) {
      console.error("Error creating employee transaction:", error);
      res.status(500).json({ error: "Failed to create transaction" });
    }
  });

  // ============================================
  // DEFECT PHOTOS API ROUTES
  // ============================================

  app.get("/api/defects/:defectId/photos", async (req, res) => {
    try {
      const defectId = parseInt(req.params.defectId);
      if (isNaN(defectId)) {
        return res.status(400).json({ error: "Invalid defect ID" });
      }
      const defect = await storage.getJobDefect(defectId);
      if (!defect) {
        return res.status(404).json({ error: "Defect not found" });
      }
      const photos = await storage.getDefectPhotos(defectId);
      res.json(photos);
    } catch (error) {
      console.error("Error fetching defect photos:", error);
      res.status(500).json({ error: "Failed to fetch defect photos" });
    }
  });

  app.post("/api/defects/:defectId/photos", async (req, res) => {
    try {
      const defectId = parseInt(req.params.defectId);
      if (isNaN(defectId)) {
        return res.status(400).json({ error: "Invalid defect ID" });
      }
      const defect = await storage.getJobDefect(defectId);
      if (!defect) {
        return res.status(404).json({ error: "Defect not found" });
      }
      const data = insertDefectPhotoSchema.parse({ ...req.body, defectId });
      const photo = await storage.createDefectPhoto(data);
      res.status(201).json(photo);
    } catch (error) {
      console.error("Error creating defect photo:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid photo data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create defect photo" });
    }
  });

  app.delete("/api/defect-photos/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid photo ID" });
      }
      await storage.deleteDefectPhoto(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting defect photo:", error);
      res.status(500).json({ error: "Failed to delete defect photo" });
    }
  });

  // ============================================
  // JOB VARIATIONS API ROUTES
  // ============================================

  app.get("/api/variations", async (req, res) => {
    try {
      const filters: { jobId?: string; status?: string } = {};
      if (req.query.jobId) {
        filters.jobId = req.query.jobId as string;
      }
      if (req.query.status) {
        filters.status = req.query.status as string;
      }
      const variations = await storage.getJobVariations(filters);
      // Include line items for each variation
      const variationsWithLineItems = await Promise.all(
        variations.map(async (variation) => {
          const lineItems = await storage.getJobVariationLineItems(variation.id);
          return { ...variation, lineItems };
        })
      );
      res.json(variationsWithLineItems);
    } catch (error) {
      console.error("Error fetching variations:", error);
      res.status(500).json({ error: "Failed to fetch variations" });
    }
  });

  app.get("/api/variations/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid variation ID" });
      }
      const variation = await storage.getJobVariation(id);
      if (!variation) {
        return res.status(404).json({ error: "Variation not found" });
      }
      const lineItems = await storage.getJobVariationLineItems(id);
      const photos = await storage.getJobVariationPhotos(id);
      res.json({ ...variation, lineItems, photos });
    } catch (error) {
      console.error("Error fetching variation:", error);
      res.status(500).json({ error: "Failed to fetch variation" });
    }
  });

  app.post("/api/variations", async (req, res) => {
    try {
      const { variation: variationData, lineItems: lineItemsData } = req.body;
      
      // Get job name if jobId provided
      let jobName = "";
      if (variationData.jobId) {
        const jobs = await storage.getCachedJobtreadJobs();
        const job = jobs.find((j: { jobtreadId: string; name: string }) => j.jobtreadId === variationData.jobId);
        jobName = job?.name || "";
      }
      
      // Generate variation number
      const existingVariations = await storage.getJobVariations({ jobId: variationData.jobId });
      const variationNumber = `VAR-${String(existingVariations.length + 1).padStart(3, '0')}`;
      
      // Calculate totals from line items
      let subtotal = 0;
      const processedLineItems = (lineItemsData || []).map((item: { quantity: number; unitCost: number; description: string; unit?: string; category?: string }, index: number) => {
        const totalCost = item.quantity * item.unitCost;
        subtotal += totalCost;
        return { ...item, totalCost, sortOrder: index };
      });
      
      const taxPercent = 10; // 10% GST
      const taxAmount = subtotal * (taxPercent / 100);
      const totalAmount = subtotal + taxAmount;
      
      const data = insertJobVariationSchema.parse({
        ...variationData,
        jobName,
        variationNumber,
        subtotal,
        taxPercent,
        taxAmount,
        totalAmount,
      });
      
      const variation = await storage.createJobVariation(data);
      
      // Create line items
      for (const item of processedLineItems) {
        await storage.createJobVariationLineItem({
          variationId: variation.id,
          description: item.description,
          quantity: item.quantity,
          unit: item.unit || "ea",
          unitCost: item.unitCost,
          totalCost: item.totalCost,
          category: item.category,
          sortOrder: item.sortOrder,
        });
      }
      
      const createdLineItems = await storage.getJobVariationLineItems(variation.id);
      res.status(201).json({ ...variation, lineItems: createdLineItems });
    } catch (error) {
      console.error("Error creating variation:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid variation data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create variation" });
    }
  });

  app.patch("/api/variations/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid variation ID" });
      }
      const existing = await storage.getJobVariation(id);
      if (!existing) {
        return res.status(404).json({ error: "Variation not found" });
      }
      const data = insertJobVariationSchema.partial().parse(req.body);
      const updated = await storage.updateJobVariation(id, data);
      res.json(updated);
    } catch (error) {
      console.error("Error updating variation:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid variation data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update variation" });
    }
  });

  app.patch("/api/variations/:id/status", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid variation ID" });
      }
      const existing = await storage.getJobVariation(id);
      if (!existing) {
        return res.status(404).json({ error: "Variation not found" });
      }
      
      const { status } = req.body;
      if (!["draft", "submitted", "approved", "rejected"].includes(status)) {
        return res.status(400).json({ error: "Invalid status" });
      }
      
      const updateData: Partial<InsertJobVariation> = { status };
      const now = new Date();
      
      if (status === "submitted") {
        updateData.submittedAt = now;
      } else if (status === "approved") {
        updateData.approvedAt = now;
      } else if (status === "rejected") {
        updateData.rejectedAt = now;
        updateData.rejectionReason = req.body.reason;
      }
      
      const updated = await storage.updateJobVariation(id, updateData);
      res.json(updated);
    } catch (error) {
      console.error("Error updating variation status:", error);
      res.status(500).json({ error: "Failed to update variation status" });
    }
  });

  app.delete("/api/variations/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid variation ID" });
      }
      const existing = await storage.getJobVariation(id);
      if (!existing) {
        return res.status(404).json({ error: "Variation not found" });
      }
      if (existing.status !== "draft") {
        return res.status(400).json({ error: "Only draft variations can be deleted" });
      }
      await storage.deleteJobVariation(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting variation:", error);
      res.status(500).json({ error: "Failed to delete variation" });
    }
  });

  // ============================================
  // JOB VARIATION PHOTOS API ROUTES
  // ============================================

  app.get("/api/variations/:variationId/photos", async (req, res) => {
    try {
      const variationId = parseInt(req.params.variationId);
      if (isNaN(variationId)) {
        return res.status(400).json({ error: "Invalid variation ID" });
      }
      const variation = await storage.getJobVariation(variationId);
      if (!variation) {
        return res.status(404).json({ error: "Variation not found" });
      }
      const photos = await storage.getJobVariationPhotos(variationId);
      res.json(photos);
    } catch (error) {
      console.error("Error fetching variation photos:", error);
      res.status(500).json({ error: "Failed to fetch variation photos" });
    }
  });

  app.post("/api/variations/:variationId/photos", async (req, res) => {
    try {
      const variationId = parseInt(req.params.variationId);
      if (isNaN(variationId)) {
        return res.status(400).json({ error: "Invalid variation ID" });
      }
      const variation = await storage.getJobVariation(variationId);
      if (!variation) {
        return res.status(404).json({ error: "Variation not found" });
      }
      const data = insertJobVariationPhotoSchema.parse({ ...req.body, variationId });
      const photo = await storage.createJobVariationPhoto(data);
      res.status(201).json(photo);
    } catch (error) {
      console.error("Error creating variation photo:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid photo data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create variation photo" });
    }
  });

  app.delete("/api/variation-photos/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid photo ID" });
      }
      await storage.deleteJobVariationPhoto(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting variation photo:", error);
      res.status(500).json({ error: "Failed to delete variation photo" });
    }
  });

  // ============================================
  // WEEKLY PAYROLL SUMMARY API ROUTES
  // ============================================

  app.get("/api/payroll/weekly-summary", async (req, res) => {
    try {
      const weekStart = req.query.weekStart ? new Date(req.query.weekStart as string) : undefined;
      const weekEnd = req.query.weekEnd ? new Date(req.query.weekEnd as string) : undefined;
      
      if (!weekStart || !weekEnd) {
        return res.status(400).json({ error: "weekStart and weekEnd query parameters are required" });
      }
      
      // Role-based filtering: field workers can only see their own payroll
      const sessionUserId = req.session?.userId;
      let currentEmployee: Employee | null = null;
      
      if (sessionUserId) {
        const [dbUser] = await db.select().from(users).where(eq(users.id, sessionUserId));
        if (dbUser) {
          const allEmployees = await storage.getEmployees();
          currentEmployee = allEmployees.find(e => e.email?.toLowerCase() === dbUser.email?.toLowerCase()) || null;
        }
      }
      
      let summary = await storage.getWeeklyPayrollSummary(weekStart, weekEnd);
      
      // If field worker, filter to only their own data
      if (currentEmployee && currentEmployee.role === "field_worker") {
        summary = summary.filter((row: any) => row.employeeId === currentEmployee!.id);
      }
      
      res.json(summary);
    } catch (error) {
      console.error("Error fetching weekly payroll summary:", error);
      res.status(500).json({ error: "Failed to fetch weekly payroll summary" });
    }
  });

  app.get("/api/payroll/weekly-summary/export", async (req, res) => {
    try {
      const weekStart = req.query.weekStart ? new Date(req.query.weekStart as string) : undefined;
      const weekEnd = req.query.weekEnd ? new Date(req.query.weekEnd as string) : undefined;
      
      if (!weekStart || !weekEnd) {
        return res.status(400).json({ error: "weekStart and weekEnd query parameters are required" });
      }
      
      // Role-based filtering: field workers can only export their own payroll
      const sessionUserId = req.session?.userId;
      let currentEmployee: Employee | null = null;
      
      if (sessionUserId) {
        const [dbUser] = await db.select().from(users).where(eq(users.id, sessionUserId));
        if (dbUser) {
          const allEmployees = await storage.getEmployees();
          currentEmployee = allEmployees.find(e => e.email?.toLowerCase() === dbUser.email?.toLowerCase()) || null;
        }
      }
      
      let summary = await storage.getWeeklyPayrollSummary(weekStart, weekEnd);
      
      // If field worker, filter to only their own data
      if (currentEmployee && currentEmployee.role === "field_worker") {
        summary = summary.filter((row: any) => row.employeeId === currentEmployee!.id);
      }
      
      const csvHeaders = [
        "Employee Name",
        "Gross Hours",
        "Smoko Minutes",
        "Net Hours",
        "Regular Hours",
        "Overtime Hours (1.5x)",
        "Travel Hours",
        "Fuel Expenses",
        "Reimbursements",
      ].join(",");
      
      const csvRows = summary.map((row: any) => [
        `"${row.employeeName || ''}"`,
        (row.grossHours || 0).toFixed(2),
        row.smokoMinutes || 0,
        (row.netHours || 0).toFixed(2),
        (row.regularHours || 0).toFixed(2),
        (row.overtimeHours || 0).toFixed(2),
        (row.travelHours || 0).toFixed(2),
        (row.fuelTotal || 0).toFixed(2),
        (row.reimbursementsTotal || 0).toFixed(2),
      ].join(","));
      
      const csv = [csvHeaders, ...csvRows].join("\n");
      
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="payroll-summary-${weekStart.toISOString().split('T')[0]}-${weekEnd.toISOString().split('T')[0]}.csv"`);
      res.send(csv);
    } catch (error) {
      console.error("Error exporting weekly payroll summary:", error);
      res.status(500).json({ error: "Failed to export weekly payroll summary" });
    }
  });

  // ============================================
  // DAILY LOGS API ROUTES
  // ============================================

  app.get("/api/daily-logs", async (req, res) => {
    try {
      const jobId = req.query.jobId as string | undefined;
      const supervisorId = req.query.supervisorId ? parseInt(req.query.supervisorId as string) : undefined;
      const createdById = req.query.createdById ? parseInt(req.query.createdById as string) : undefined;
      const date = req.query.date ? new Date(req.query.date as string) : undefined;
      const status = req.query.status as string | undefined;
      
      const dailyLogs = await storage.getDailyLogs({ jobId, supervisorId, createdById, date, status });
      
      // Include photos for each daily log
      const logsWithPhotos = await Promise.all(
        dailyLogs.map(async (log) => {
          const photos = await storage.getDailyLogPhotos(log.id);
          return { ...log, photos };
        })
      );
      
      res.json(logsWithPhotos);
    } catch (error) {
      console.error("Error fetching daily logs:", error);
      res.status(500).json({ error: "Failed to fetch daily logs" });
    }
  });

  app.get("/api/daily-logs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid daily log ID" });
      }
      const dailyLog = await storage.getDailyLog(id);
      if (!dailyLog) {
        return res.status(404).json({ error: "Daily log not found" });
      }
      // Include photos with the daily log
      const photos = await storage.getDailyLogPhotos(id);
      res.json({ ...dailyLog, photos });
    } catch (error) {
      console.error("Error fetching daily log:", error);
      res.status(500).json({ error: "Failed to fetch daily log" });
    }
  });

  app.get("/api/daily-logs/time-entry/:timeEntryId", async (req, res) => {
    try {
      const timeEntryId = parseInt(req.params.timeEntryId);
      if (isNaN(timeEntryId)) {
        return res.status(400).json({ error: "Invalid time entry ID" });
      }
      const dailyLog = await storage.getDailyLogByTimeEntry(timeEntryId);
      if (!dailyLog) {
        return res.json(null);
      }
      // Include photos with the daily log
      const photos = await storage.getDailyLogPhotos(dailyLog.id);
      res.json({ ...dailyLog, photos });
    } catch (error) {
      console.error("Error fetching daily log by time entry:", error);
      res.status(500).json({ error: "Failed to fetch daily log" });
    }
  });

  app.post("/api/daily-logs", async (req, res) => {
    try {
      console.log("[Daily Log POST] Received request body:", JSON.stringify(req.body, null, 2));
      
      // Validate required fields before parsing
      if (!req.body.jobId) {
        console.log("[Daily Log POST] Missing jobId");
        return res.status(400).json({ error: "Job ID is required", field: "jobId" });
      }
      if (!req.body.workPerformed?.trim()) {
        console.log("[Daily Log POST] Missing workPerformed");
        return res.status(400).json({ error: "Work performed description is required", field: "workPerformed" });
      }
      if (!req.body.supervisorId) {
        console.log("[Daily Log POST] Missing supervisorId");
        return res.status(400).json({ error: "Supervisor is required", field: "supervisorId" });
      }
      
      // Transform date string to Date object if needed
      const bodyWithDate = {
        ...req.body,
        date: req.body.date ? new Date(req.body.date) : new Date(),
      };
      
      console.log("[Daily Log POST] Parsing with schema...");
      const data = insertDailyLogSchema.parse(bodyWithDate);
      console.log("[Daily Log POST] Schema parsed successfully, creating log...");
      
      const dailyLog = await storage.createDailyLog(data);
      console.log("[Daily Log POST] Daily log created successfully with ID:", dailyLog.id);
      
      res.status(201).json(dailyLog);
    } catch (error) {
      console.error("[Daily Log POST] Error creating daily log:", error);
      if (error instanceof z.ZodError) {
        console.error("[Daily Log POST] Zod validation errors:", JSON.stringify(error.errors, null, 2));
        return res.status(400).json({ 
          error: "Invalid daily log data", 
          details: error.errors,
          message: error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')
        });
      }
      if (error instanceof Error) {
        console.error("[Daily Log POST] Error message:", error.message);
        console.error("[Daily Log POST] Error stack:", error.stack);
      }
      res.status(500).json({ error: "Failed to create daily log" });
    }
  });

  app.patch("/api/daily-logs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid daily log ID" });
      }
      const existing = await storage.getDailyLog(id);
      if (!existing) {
        return res.status(404).json({ error: "Daily log not found" });
      }
      const dailyLog = await storage.updateDailyLog(id, req.body);
      res.json(dailyLog);
    } catch (error) {
      console.error("Error updating daily log:", error);
      res.status(500).json({ error: "Failed to update daily log" });
    }
  });

  app.delete("/api/daily-logs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid daily log ID" });
      }
      await storage.deleteDailyLog(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting daily log:", error);
      res.status(500).json({ error: "Failed to delete daily log" });
    }
  });

  // Daily Log Photos
  app.get("/api/daily-logs/:dailyLogId/photos", async (req, res) => {
    try {
      const dailyLogId = parseInt(req.params.dailyLogId);
      if (isNaN(dailyLogId)) {
        return res.status(400).json({ error: "Invalid daily log ID" });
      }
      const photos = await storage.getDailyLogPhotos(dailyLogId);
      res.json(photos);
    } catch (error) {
      console.error("Error fetching daily log photos:", error);
      res.status(500).json({ error: "Failed to fetch daily log photos" });
    }
  });

  app.post("/api/daily-logs/:dailyLogId/photos", async (req, res) => {
    try {
      const dailyLogId = parseInt(req.params.dailyLogId);
      if (isNaN(dailyLogId)) {
        return res.status(400).json({ error: "Invalid daily log ID" });
      }
      const dailyLog = await storage.getDailyLog(dailyLogId);
      if (!dailyLog) {
        return res.status(404).json({ error: "Daily log not found" });
      }
      const data = insertDailyLogPhotoSchema.parse({ ...req.body, dailyLogId });
      const photo = await storage.createDailyLogPhoto(data);
      res.status(201).json(photo);
    } catch (error) {
      console.error("Error creating daily log photo:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid photo data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create daily log photo" });
    }
  });

  // Upload photo file for daily log
  app.post("/api/daily-logs/:dailyLogId/photos/upload", upload.single('file'), async (req, res) => {
    try {
      const dailyLogId = parseInt(req.params.dailyLogId);
      if (isNaN(dailyLogId)) {
        return res.status(400).json({ error: "Invalid daily log ID" });
      }
      
      const dailyLog = await storage.getDailyLog(dailyLogId);
      if (!dailyLog) {
        return res.status(404).json({ error: "Daily log not found" });
      }

      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      // Validate file size (max 10MB)
      const maxSize = 10 * 1024 * 1024; // 10MB
      if (file.size > maxSize) {
        return res.status(400).json({ error: "File too large. Maximum size is 10MB." });
      }

      // Validate file type (images only)
      const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
      if (!allowedTypes.includes(file.mimetype)) {
        return res.status(400).json({ error: "Invalid file type. Only images are allowed." });
      }

      // Generate unique filename with timestamp
      const timestamp = Date.now();
      const ext = file.originalname.split('.').pop() || 'jpg';
      const filename = `daily-log-${dailyLogId}-${timestamp}.${ext}`;
      const storagePath = `.private/daily-logs/${dailyLog.jobId}/${filename}`;

      // Upload to object storage
      const bucketId = process.env.REPLIT_DEFAULT_BUCKET_ID;
      if (!bucketId) {
        return res.status(500).json({ error: "Object storage not configured" });
      }

      const { Storage } = await import("@google-cloud/storage");
      const gcsStorage = new Storage();
      const bucket = gcsStorage.bucket(bucketId);
      const gcsFile = bucket.file(storagePath);
      
      await gcsFile.save(file.buffer, {
        metadata: {
          contentType: file.mimetype,
        },
      });

      // Create photo record in database
      const photoType = req.body.photoType || 'progress';
      const caption = req.body.caption || null;
      
      const photoData = {
        dailyLogId,
        photoPath: storagePath,
        photoType,
        caption,
        takenAt: new Date(),
        takenBy: req.body.takenBy ? parseInt(req.body.takenBy) : null,
      };

      const photo = await storage.createDailyLogPhoto(photoData);

      // Update photo count on daily log
      await storage.updateDailyLog(dailyLogId, {
        photosUploaded: (dailyLog.photosUploaded || 0) + 1
      });

      console.log(`Uploaded daily log photo to: ${storagePath}`);
      res.status(201).json(photo);
    } catch (error) {
      console.error("Error uploading daily log photo:", error);
      res.status(500).json({ error: "Failed to upload photo" });
    }
  });

  // Get signed URL for viewing a daily log photo
  app.get("/api/daily-log-photos/:id/url", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid photo ID" });
      }

      const photo = await storage.getDailyLogPhoto(id);
      if (!photo) {
        return res.status(404).json({ error: "Photo not found" });
      }

      const bucketId = process.env.REPLIT_DEFAULT_BUCKET_ID;
      if (!bucketId) {
        return res.status(500).json({ error: "Object storage not configured" });
      }

      const { Storage } = await import("@google-cloud/storage");
      const gcsStorage = new Storage();
      const bucket = gcsStorage.bucket(bucketId);
      const file = bucket.file(photo.photoPath);

      // Generate signed URL valid for 1 hour
      const [signedUrl] = await file.getSignedUrl({
        action: 'read',
        expires: Date.now() + 60 * 60 * 1000, // 1 hour
      });

      res.json({ url: signedUrl });
    } catch (error) {
      console.error("Error generating signed URL:", error);
      res.status(500).json({ error: "Failed to generate photo URL" });
    }
  });

  app.delete("/api/daily-log-photos/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid photo ID" });
      }
      await storage.deleteDailyLogPhoto(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting daily log photo:", error);
      res.status(500).json({ error: "Failed to delete daily log photo" });
    }
  });

  // Submit daily log (validates photos are uploaded first)
  app.post("/api/daily-logs/:id/submit", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid daily log ID" });
      }
      const dailyLog = await storage.getDailyLog(id);
      if (!dailyLog) {
        return res.status(404).json({ error: "Daily log not found" });
      }
      if ((dailyLog.photosUploaded ?? 0) < (dailyLog.photosRequired ?? 0)) {
        return res.status(400).json({ 
          error: `Cannot submit: ${dailyLog.photosRequired} photos required, only ${dailyLog.photosUploaded} uploaded` 
        });
      }
      const updated = await storage.updateDailyLog(id, { 
        status: 'submitted'
      });
      res.json(updated);
    } catch (error) {
      console.error("Error submitting daily log:", error);
      res.status(500).json({ error: "Failed to submit daily log" });
    }
  });

  // Review daily log
  app.post("/api/daily-logs/:id/review", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { reviewedById, reviewNotes } = req.body;
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid daily log ID" });
      }
      const dailyLog = await storage.getDailyLog(id);
      if (!dailyLog) {
        return res.status(404).json({ error: "Daily log not found" });
      }
      if (dailyLog.status !== 'submitted') {
        return res.status(400).json({ error: "Daily log must be submitted before review" });
      }
      const updated = await storage.updateDailyLog(id, { 
        status: 'reviewed',
        reviewedBy: reviewedById,
        reviewedAt: new Date(),
        reviewNotes
      });
      res.json(updated);
    } catch (error) {
      console.error("Error reviewing daily log:", error);
      res.status(500).json({ error: "Failed to review daily log" });
    }
  });

  // AI analyze and reword daily log content before submission
  app.post("/api/daily-logs/ai-analyze", async (req, res) => {
    try {
      const { 
        workPerformed, 
        disruptions, 
        outOfScopeTasks, 
        materialsNeeded, 
        defectsAndErrors, 
        safetyHazards,
        nearMisses,
        workRemaining,
        completionNotes,
        internalNotes,
        jobName
      } = req.body;

      if (!workPerformed?.trim()) {
        return res.status(400).json({ error: "Work performed is required for analysis" });
      }

      // Quality check helper - detect gibberish or too short content
      const isLowQuality = (text: string | null | undefined): boolean => {
        if (!text || typeof text !== 'string') return false;
        const trimmed = text.trim();
        if (trimmed.length === 0) return false;
        
        // Too short (less than 10 characters for meaningful content)
        if (trimmed.length < 10) return true;
        
        // Check for gibberish patterns: mostly random letters, no spaces in longer text
        if (trimmed.length > 5 && !trimmed.includes(' ') && !/^\d+$/.test(trimmed)) {
          // Single word over 5 chars without being a number - might be gibberish if no vowels pattern
          const vowelCount = (trimmed.match(/[aeiouAEIOU]/g) || []).length;
          const consonantCount = trimmed.length - vowelCount;
          // Very low vowel ratio suggests gibberish
          if (vowelCount < trimmed.length * 0.15) return true;
        }
        
        // Check for repeated character patterns (e.g., "aaaa", "asdfasdf")
        if (/^(.)\1{3,}$/.test(trimmed)) return true;
        if (/^(.{1,3})\1{2,}$/.test(trimmed)) return true;
        
        return false;
      };

      const qualityIssues: Array<{ field: string; label: string; issue: string }> = [];

      // Check required fields for quality
      if (isLowQuality(workPerformed)) {
        qualityIssues.push({ 
          field: "workPerformed", 
          label: "Work Completed Today",
          issue: "Please provide more detail about the work performed today. Describe the specific tasks completed." 
        });
      }
      if (isLowQuality(workRemaining)) {
        qualityIssues.push({ 
          field: "workRemaining", 
          label: "Work Remaining",
          issue: "Please provide more detail about what work remains to be completed." 
        });
      }
      // Check optional fields only if they were provided
      if (disruptions && isLowQuality(disruptions)) {
        qualityIssues.push({ 
          field: "disruptions", 
          label: "Disruptions",
          issue: "Please describe the disruptions in more detail." 
        });
      }
      if (safetyHazards && isLowQuality(safetyHazards)) {
        qualityIssues.push({ 
          field: "safetyHazards", 
          label: "Safety Hazards",
          issue: "Please describe the safety hazards and corrective actions in more detail." 
        });
      }

      // If there are quality issues, return them before calling AI
      if (qualityIssues.length > 0) {
        return res.json({
          success: false,
          qualityIssues,
          message: "Some entries need more detail before AI review can improve them."
        });
      }

      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      const fieldsToAnalyze = [
        { key: "workPerformed", label: "Work Completed Today", value: workPerformed },
        { key: "disruptions", label: "Disruptions", value: disruptions },
        { key: "outOfScopeTasks", label: "Out of Scope Tasks", value: outOfScopeTasks },
        { key: "materialsNeeded", label: "Materials Needed", value: materialsNeeded },
        { key: "defectsAndErrors", label: "Defects and Errors", value: defectsAndErrors },
        { key: "safetyHazards", label: "Safety Hazards", value: safetyHazards },
        { key: "nearMisses", label: "Near Misses", value: nearMisses },
        { key: "workRemaining", label: "Work Remaining", value: workRemaining },
        { key: "completionNotes", label: "Completion Notes", value: completionNotes },
        { key: "internalNotes", label: "Internal Notes", value: internalNotes },
      ].filter(f => f.value?.trim());

      const fieldPrompts = fieldsToAnalyze.map(f => 
        `${f.label}:\n"""${f.value}"""`
      ).join("\n\n");

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a professional construction site log editor. Your job is to review daily job logs written by tradies/construction workers and improve them for clarity, professionalism, and completeness while preserving the original meaning and technical details.

Guidelines:
- Fix spelling and grammar errors
- Improve sentence structure for clarity
- Maintain construction industry terminology
- Keep the tone professional but not overly formal
- Preserve all technical details, measurements, and quantities
- Expand abbreviations if unclear
- If the content is already well-written, make minimal changes
- Keep entries concise - don't add unnecessary filler
- Format lists properly if items are listed

IMPORTANT - Quality Detection:
- If any entry appears to be gibberish, random letters, or doesn't make sense as a construction log entry, flag it by returning the original text unchanged
- Very short entries (under 10 characters) that don't convey meaningful information should be returned unchanged
- Entries like "A", "test", "asdf", "aaaa" are not valid log entries

Return a JSON object with improved versions of each field. Only include fields that were provided.`
          },
          {
            role: "user",
            content: `Please review and improve the following daily job log entries for ${jobName || "a construction job"}:\n\n${fieldPrompts}\n\nReturn JSON with keys matching the original field keys (workPerformed, disruptions, etc.) and improved text as values. Only include fields that were provided to you.`
          }
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 2000,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        return res.status(500).json({ error: "AI did not return a response" });
      }

      const improvedFields = JSON.parse(content);
      
      // Build response with both original and improved versions
      const result: Record<string, { original: string; improved: string; changed: boolean }> = {};
      
      for (const field of fieldsToAnalyze) {
        const improved = improvedFields[field.key] || field.value;
        result[field.key] = {
          original: field.value,
          improved: improved,
          changed: improved.trim() !== field.value.trim()
        };
      }

      res.json({ 
        success: true, 
        fields: result,
        hasChanges: Object.values(result).some(f => f.changed)
      });
    } catch (error) {
      console.error("Error analyzing daily log with AI:", error);
      res.status(500).json({ error: "Failed to analyze daily log with AI" });
    }
  });

  // ============================================
  // SCHEDULING SUGGESTIONS ROUTES
  // ============================================

  // AI analyze workRemaining to detect if worker needs more time
  app.post("/api/daily-logs/analyze-scheduling", async (req, res) => {
    try {
      const { workRemaining, workPerformed, jobName, employeeName } = req.body;

      if (!workRemaining?.trim()) {
        return res.json({ needsMoreTime: false, suggestedDays: 0, analysis: "" });
      }

      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are an AI assistant for a construction management system. Your job is to analyze daily job log entries to determine if a worker needs additional time to complete their tasks.

Analyze the "work remaining" notes to determine:
1. Does this suggest the worker needs additional time to finish?
2. How many additional days might be needed (estimate: 1-5 days)?
3. Does the scope of remaining work suggest they might need help from another worker?

Return JSON with:
- needsMoreTime: boolean - true if work clearly requires more time
- suggestedDays: number - estimated additional days needed (1-5)
- needsHelp: boolean - true if the scope suggests needing another worker
- analysis: string - brief summary of what work remains (1-2 sentences)

Be conservative - only flag needsMoreTime if the remaining work is substantial and clearly requires more time.`
          },
          {
            role: "user",
            content: `Job: ${jobName || "Construction job"}
Employee: ${employeeName || "Worker"}

Work Completed Today:
${workPerformed || "Not specified"}

Work Remaining:
${workRemaining}

Analyze if more time is needed to complete this job.`
          }
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 500,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        return res.json({ needsMoreTime: false, suggestedDays: 0, analysis: "" });
      }

      const analysis = JSON.parse(content);
      res.json({
        needsMoreTime: analysis.needsMoreTime || false,
        suggestedDays: Math.min(5, Math.max(1, analysis.suggestedDays || 1)),
        needsHelp: analysis.needsHelp || false,
        analysis: analysis.analysis || ""
      });
    } catch (error) {
      console.error("Error analyzing scheduling:", error);
      res.json({ needsMoreTime: false, suggestedDays: 0, analysis: "" });
    }
  });

  // Create scheduling suggestion from daily log
  app.post("/api/daily-logs/:id/scheduling-suggestion", async (req, res) => {
    try {
      const dailyLogId = parseInt(req.params.id);
      if (isNaN(dailyLogId)) {
        return res.status(400).json({ error: "Invalid daily log ID" });
      }

      const dailyLog = await storage.getDailyLog(dailyLogId);
      if (!dailyLog) {
        return res.status(404).json({ error: "Daily log not found" });
      }

      const { workerChoice, workerNotes, additionalEmployeesNeeded, aiAnalysis, suggestedDays } = req.body;

      // Get employee name
      let employeeName = "Unknown";
      if (dailyLog.supervisorId) {
        const employee = await storage.getEmployee(dailyLog.supervisorId);
        if (employee) {
          employeeName = `${employee.firstName} ${employee.lastName}`;
        }
      }

      const suggestion = await storage.createSchedulingSuggestion({
        dailyLogId,
        jobId: dailyLog.jobId,
        jobName: dailyLog.jobName || null,
        employeeId: dailyLog.supervisorId,
        employeeName,
        aiAnalysis: aiAnalysis || null,
        suggestedDays: suggestedDays || 1,
        workerChoice,
        workerNotes: workerNotes || null,
        additionalEmployeesNeeded: additionalEmployeesNeeded || 0,
        status: "pending",
      });

      // Create notification for admins
      try {
        const admins = await storage.getEmployeesByRole("admin");
        for (const admin of admins) {
          if (admin.userId) {
            await storage.createNotification({
              recipientUserId: admin.userId,
              message: `${employeeName} needs more time at ${dailyLog.jobName || "a job"}: ${workerChoice === 'alone' ? 'Working alone' : workerChoice === 'with_help' ? 'Needs additional help' : workerNotes || 'See details'}`,
              type: "scheduling",
              channel: "in_app",
            });
          }
        }
      } catch (notifError) {
        console.error("Error creating notifications:", notifError);
      }

      res.status(201).json(suggestion);
    } catch (error) {
      console.error("Error creating scheduling suggestion:", error);
      res.status(500).json({ error: "Failed to create scheduling suggestion" });
    }
  });

  // Get all scheduling suggestions
  app.get("/api/scheduling-suggestions", async (req, res) => {
    try {
      const { status } = req.query;
      const suggestions = await storage.getSchedulingSuggestions(status as string | undefined);
      res.json(suggestions);
    } catch (error) {
      console.error("Error fetching scheduling suggestions:", error);
      res.status(500).json({ error: "Failed to fetch scheduling suggestions" });
    }
  });

  // Get pending count for badge
  app.get("/api/scheduling-suggestions/pending-count", async (req, res) => {
    try {
      const count = await storage.getPendingSchedulingSuggestionsCount();
      res.json({ count });
    } catch (error) {
      console.error("Error fetching pending count:", error);
      res.status(500).json({ error: "Failed to fetch pending count" });
    }
  });

  // Update scheduling suggestion (admin action)
  app.patch("/api/scheduling-suggestions/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid suggestion ID" });
      }

      const { status, adminNotes, processedById } = req.body;
      
      const updateData: any = {};
      if (status) updateData.status = status;
      if (adminNotes !== undefined) updateData.adminNotes = adminNotes;
      if (processedById) {
        updateData.processedById = processedById;
        updateData.processedAt = new Date();
      }

      const suggestion = await storage.updateSchedulingSuggestion(id, updateData);
      if (!suggestion) {
        return res.status(404).json({ error: "Scheduling suggestion not found" });
      }

      res.json(suggestion);
    } catch (error) {
      console.error("Error updating scheduling suggestion:", error);
      res.status(500).json({ error: "Failed to update scheduling suggestion" });
    }
  });

  // ============================================
  // SWMS TEMPLATE ROUTES
  // ============================================

  app.get("/api/swms-templates", async (req, res) => {
    try {
      const { taskType, isActive } = req.query;
      const templates = await storage.getSwmsTemplates({
        taskType: taskType as string | undefined,
        isActive: isActive === 'true' ? true : isActive === 'false' ? false : undefined
      });
      res.json(templates);
    } catch (error) {
      console.error("Error fetching SWMS templates:", error);
      res.status(500).json({ error: "Failed to fetch SWMS templates" });
    }
  });

  app.get("/api/swms-templates/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid template ID" });
      }
      const template = await storage.getSwmsTemplate(id);
      if (!template) {
        return res.status(404).json({ error: "SWMS template not found" });
      }
      res.json(template);
    } catch (error) {
      console.error("Error fetching SWMS template:", error);
      res.status(500).json({ error: "Failed to fetch SWMS template" });
    }
  });

  app.post("/api/swms-templates", async (req, res) => {
    try {
      const data = insertSwmsTemplateSchema.parse(req.body);
      const template = await storage.createSwmsTemplate(data);
      res.status(201).json(template);
    } catch (error) {
      console.error("Error creating SWMS template:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid template data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create SWMS template" });
    }
  });

  app.patch("/api/swms-templates/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid template ID" });
      }
      const template = await storage.updateSwmsTemplate(id, req.body);
      if (!template) {
        return res.status(404).json({ error: "SWMS template not found" });
      }
      res.json(template);
    } catch (error) {
      console.error("Error updating SWMS template:", error);
      res.status(500).json({ error: "Failed to update SWMS template" });
    }
  });

  app.delete("/api/swms-templates/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid template ID" });
      }
      await storage.deleteSwmsTemplate(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting SWMS template:", error);
      res.status(500).json({ error: "Failed to delete SWMS template" });
    }
  });

  // AI-powered SWMS import - analyze uploaded document and extract structured data
  app.post("/api/swms-templates/ai-import", upload.single('file'), async (req, res) => {
    try {
      const file = req.file;
      const textContent = req.body.textContent;
      
      if (!file && !textContent) {
        return res.status(400).json({ error: "Please provide a file or paste your SWMS content" });
      }

      let content = textContent || '';
      
      // If file uploaded, extract text content
      if (file) {
        const fileBuffer = file.buffer;
        const fileName = file.originalname.toLowerCase();
        
        if (fileName.endsWith('.pdf')) {
          // Use pdf-parse for PDF extraction
          const pdfParseModule = await import('pdf-parse') as any;
          const pdfParse = pdfParseModule.default || pdfParseModule;
          const pdfData = await pdfParse(fileBuffer);
          content = pdfData.text;
        } else if (fileName.endsWith('.txt') || fileName.endsWith('.doc') || fileName.endsWith('.docx')) {
          // For text files, just convert buffer to string
          content = fileBuffer.toString('utf-8');
        } else {
          // Try to read as text
          content = fileBuffer.toString('utf-8');
        }
      }

      if (!content || content.trim().length < 50) {
        return res.status(400).json({ error: "Could not extract enough content from the document" });
      }

      // Use OpenAI to analyze and structure the SWMS data
      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      const systemPrompt = `You are an expert at analyzing Safe Work Method Statements (SWMS) documents used in the Australian construction industry. 
Your task is to extract structured data from SWMS documents to create digital templates.

Extract the following information:
1. Template name - a clear, descriptive name for this SWMS
2. Task type - categorize as one of: framing, plastering, insulation, ceilings, cornices, general
3. Description - a summary of the work scope and key instructions
4. Hazards - each hazard with its risk level (Low, Medium, High) and control measures
5. Required PPE - personal protective equipment needed

Return a JSON object with this exact structure:
{
  "name": "string",
  "taskType": "framing" | "plastering" | "insulation" | "ceilings" | "cornices" | "general",
  "description": "string",
  "hazards": [
    {
      "hazard": "description of hazard",
      "risk": "Low" | "Medium" | "High",
      "controls": ["control measure 1", "control measure 2"]
    }
  ],
  "ppeRequired": ["Hard Hat", "Safety Glasses", etc.]
}

Be thorough in extracting all hazards and their control measures. If risk levels are not specified, estimate based on typical construction industry standards.`;

      let completion;
      try {
        completion = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `Please analyze this SWMS document and extract the structured data:\n\n${content.substring(0, 15000)}` }
          ],
          response_format: { type: "json_object" },
          temperature: 0.3,
        });
      } catch (aiError: any) {
        console.error("OpenAI API error:", aiError);
        const errorMsg = aiError?.message || "AI service unavailable";
        return res.status(503).json({ 
          error: "AI service temporarily unavailable", 
          details: errorMsg.includes("503") || errorMsg.includes("Service") 
            ? "The AI service is temporarily unavailable. Please try again in a few moments."
            : errorMsg
        });
      }

      const responseText = completion.choices[0]?.message?.content;
      if (!responseText) {
        return res.status(500).json({ error: "AI did not return a response" });
      }

      let extractedData;
      try {
        extractedData = JSON.parse(responseText);
      } catch (parseError) {
        console.error("Failed to parse AI response:", responseText);
        return res.status(500).json({ error: "AI returned invalid response format" });
      }
      
      // Validate the extracted data
      const validTaskTypes = ['framing', 'plastering', 'insulation', 'ceilings', 'cornices', 'general'];
      if (!validTaskTypes.includes(extractedData.taskType)) {
        extractedData.taskType = 'general';
      }

      // Ensure hazards array exists and is properly formatted
      if (!Array.isArray(extractedData.hazards)) {
        extractedData.hazards = [];
      }
      extractedData.hazards = extractedData.hazards.map((h: any) => ({
        hazard: h.hazard || 'Unknown hazard',
        risk: ['Low', 'Medium', 'High'].includes(h.risk) ? h.risk : 'Medium',
        controls: Array.isArray(h.controls) ? h.controls : []
      }));

      // Ensure ppeRequired is an array
      if (!Array.isArray(extractedData.ppeRequired)) {
        extractedData.ppeRequired = [];
      }

      res.json({
        success: true,
        data: {
          name: extractedData.name || 'Imported SWMS Template',
          taskType: extractedData.taskType,
          description: extractedData.description || '',
          hazards: extractedData.hazards,
          ppeRequired: extractedData.ppeRequired,
          templatePath: '/templates/swms-default.pdf',
          isActive: true
        }
      });
    } catch (error) {
      console.error("Error in AI SWMS import:", error);
      res.status(500).json({ error: "Failed to analyze SWMS document" });
    }
  });

  // ============================================
  // JOB SWMS DOCUMENT ROUTES
  // ============================================

  app.get("/api/job-swms", async (req, res) => {
    try {
      const { jobId, templateId, status } = req.query;
      const documents = await storage.getJobSwmsDocuments({
        jobId: jobId as string | undefined,
        templateId: templateId ? parseInt(templateId as string) : undefined,
        status: status as string | undefined
      });
      res.json(documents);
    } catch (error) {
      console.error("Error fetching job SWMS documents:", error);
      res.status(500).json({ error: "Failed to fetch job SWMS documents" });
    }
  });

  app.get("/api/job-swms/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid document ID" });
      }
      const document = await storage.getJobSwmsDocument(id);
      if (!document) {
        return res.status(404).json({ error: "Job SWMS document not found" });
      }
      res.json(document);
    } catch (error) {
      console.error("Error fetching job SWMS document:", error);
      res.status(500).json({ error: "Failed to fetch job SWMS document" });
    }
  });

  // Get or create job SWMS document for a job and template
  app.post("/api/job-swms/get-or-create", async (req, res) => {
    try {
      const { jobId, templateId } = req.body;
      if (!jobId || !templateId) {
        return res.status(400).json({ error: "jobId and templateId are required" });
      }
      
      // Check if document already exists
      let document = await storage.getJobSwmsDocumentByJobAndTemplate(jobId, parseInt(templateId));
      
      if (!document) {
        // Get the job details for address
        const job = await storage.getJobById(jobId);
        
        // Create new document
        document = await storage.createJobSwmsDocument({
          jobId,
          templateId: parseInt(templateId),
          jobAddress: job?.address || null,
          status: 'pending'
        });
      }
      
      res.json(document);
    } catch (error) {
      console.error("Error getting/creating job SWMS document:", error);
      res.status(500).json({ error: "Failed to get or create job SWMS document" });
    }
  });

  // Public access to SWMS document via customer token
  app.get("/api/swms/public/:token", async (req, res) => {
    try {
      const document = await storage.getJobSwmsDocumentByToken(req.params.token);
      if (!document) {
        return res.status(404).json({ error: "SWMS document not found" });
      }
      
      // Get template and signatures
      const template = await storage.getSwmsTemplate(document.templateId);
      const signatures = await storage.getSwmsSignatures(document.id);
      
      // Return limited public info
      res.json({
        id: document.id,
        jobAddress: document.jobAddress,
        status: document.status,
        signatureCount: document.signatureCount,
        createdAt: document.createdAt,
        template: template ? { name: template.name, taskType: template.taskType } : null,
        signatures: signatures.map(s => ({
          employeeName: s.employeeName,
          signedAt: s.signedAt
        }))
      });
    } catch (error) {
      console.error("Error fetching public SWMS document:", error);
      res.status(500).json({ error: "Failed to fetch SWMS document" });
    }
  });

  // ============================================
  // SWMS SIGNATURE ROUTES
  // ============================================

  // Get all signatures (for admin view) with document and job details
  app.get("/api/swms-signatures", async (req, res) => {
    try {
      // Enforce role-based access - only project_manager, admin, director can view
      const sessionUserId = req.session?.userId;
      if (!sessionUserId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      // Fetch user from database
      const [dbUser] = await db.select().from(users).where(eq(users.id, sessionUserId));
      if (!dbUser) {
        return res.status(401).json({ error: "User not found" });
      }
      
      // Find employee by email to check role
      const allEmployeesForAuth = await storage.getEmployees();
      const currentEmployee = allEmployeesForAuth.find(e => e.email?.toLowerCase() === dbUser.email?.toLowerCase());
      const allowedRoles = ["project_manager", "admin", "director"];
      if (!currentEmployee || !allowedRoles.includes(currentEmployee.role)) {
        return res.status(403).json({ error: "Access denied. Supervisor access required." });
      }
      
      const { jobId, employeeId, startDate, endDate } = req.query;
      
      // Get all job SWMS documents
      const documents = await storage.getJobSwmsDocuments({
        jobId: jobId as string | undefined,
      });
      
      // Get all signatures for these documents
      const allSignatures: Array<{
        id: number;
        jobSwmsId: number;
        jobId: string;
        jobName: string | null;
        templateName: string | null;
        taskType: string | null;
        employeeId: number;
        employeeName: string;
        signatureData: string;
        signedAt: Date;
        lat: number | null;
        lng: number | null;
        ipAddress: string | null;
      }> = [];
      
      // Get templates
      const templates = await storage.getSwmsTemplates();
      const templateMap = new Map(templates.map(t => [t.id, t]));
      
      for (const doc of documents) {
        const signatures = await storage.getSwmsSignatures(doc.id);
        const template = templateMap.get(doc.templateId);
        
        for (const sig of signatures) {
          // Apply filters
          if (employeeId && sig.employeeId !== parseInt(employeeId as string)) continue;
          if (startDate && new Date(sig.signedAt) < new Date(startDate as string)) continue;
          if (endDate && new Date(sig.signedAt) > new Date(endDate as string)) continue;
          
          allSignatures.push({
            id: sig.id,
            jobSwmsId: doc.id,
            jobId: doc.jobId,
            jobName: doc.jobAddress || doc.jobId,
            templateName: template?.name || null,
            taskType: template?.taskType || null,
            employeeId: sig.employeeId,
            employeeName: sig.employeeName,
            signatureData: sig.signatureData,
            signedAt: sig.signedAt,
            lat: sig.lat,
            lng: sig.lng,
            ipAddress: sig.ipAddress,
          });
        }
      }
      
      // Sort by most recent
      allSignatures.sort((a, b) => new Date(b.signedAt).getTime() - new Date(a.signedAt).getTime());
      
      res.json(allSignatures);
    } catch (error) {
      console.error("Error fetching SWMS signatures:", error);
      res.status(500).json({ error: "Failed to fetch SWMS signatures" });
    }
  });

  app.get("/api/job-swms/:jobSwmsId/signatures", async (req, res) => {
    try {
      const jobSwmsId = parseInt(req.params.jobSwmsId);
      if (isNaN(jobSwmsId)) {
        return res.status(400).json({ error: "Invalid job SWMS ID" });
      }
      const signatures = await storage.getSwmsSignatures(jobSwmsId);
      res.json(signatures);
    } catch (error) {
      console.error("Error fetching SWMS signatures:", error);
      res.status(500).json({ error: "Failed to fetch SWMS signatures" });
    }
  });

  app.post("/api/job-swms/:jobSwmsId/sign", async (req, res) => {
    try {
      const jobSwmsId = parseInt(req.params.jobSwmsId);
      if (isNaN(jobSwmsId)) {
        return res.status(400).json({ error: "Invalid job SWMS ID" });
      }
      
      const document = await storage.getJobSwmsDocument(jobSwmsId);
      if (!document) {
        return res.status(404).json({ error: "Job SWMS document not found" });
      }
      
      const { employeeId, employeeName, signatureImage, gpsLatitude, gpsLongitude, ipAddress } = req.body;
      
      if (!employeeId || !signatureImage) {
        return res.status(400).json({ error: "employeeId and signatureImage are required" });
      }
      
      // Check if employee already signed
      const existingSignature = await storage.getEmployeeSignatureForSwms(jobSwmsId, employeeId);
      if (existingSignature) {
        return res.status(400).json({ error: "Employee has already signed this SWMS document" });
      }
      
      // Get employee name if not provided
      let signerName = employeeName;
      if (!signerName) {
        const employee = await storage.getEmployee(employeeId);
        signerName = employee ? `${employee.firstName} ${employee.lastName}` : 'Unknown';
      }
      
      // Get IP address from request (prefer x-forwarded-for for proxied requests)
      const clientIp = ipAddress || 
                       req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || 
                       req.ip || 
                       req.socket?.remoteAddress || 
                       'unknown';
      
      const signature = await storage.createSwmsSignature({
        jobSwmsId,
        employeeId,
        employeeName: signerName,
        signatureData: signatureImage,
        lat: gpsLatitude ? parseFloat(gpsLatitude) : null,
        lng: gpsLongitude ? parseFloat(gpsLongitude) : null,
        ipAddress: clientIp
      });
      
      const template = await storage.getSwmsTemplate(document.templateId);
      await storage.createActivityEvent({
        eventType: "swms_signed",
        title: `SWMS signed by ${signerName}`,
        description: template ? `${template.name} for ${document.jobName || "job"}` : `Safety document signed`,
        actorId: employeeId,
        actorName: signerName,
        jobId: document.jobId,
        employeeId,
        iconType: "shield",
        colorHint: "success",
      });
      
      res.status(201).json(signature);
    } catch (error) {
      console.error("Error creating SWMS signature:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid signature data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create SWMS signature" });
    }
  });

  // Check if employee has signed SWMS for a job
  app.get("/api/job-swms/check-signed/:jobId/:employeeId", async (req, res) => {
    try {
      const { jobId, employeeId } = req.params;
      const employeeIdNum = parseInt(employeeId);
      
      if (isNaN(employeeIdNum)) {
        return res.status(400).json({ error: "Invalid employee ID" });
      }
      
      // Get all active templates
      const templates = await storage.getSwmsTemplates({ isActive: true });
      
      // Check each template for this job
      const pendingSignatures = [];
      
      for (const template of templates) {
        const document = await storage.getJobSwmsDocumentByJobAndTemplate(jobId, template.id);
        
        if (document) {
          const existingSignature = await storage.getEmployeeSignatureForSwms(document.id, employeeIdNum);
          if (!existingSignature) {
            pendingSignatures.push({
              templateId: template.id,
              templateName: template.name,
              taskType: template.taskType,
              jobSwmsId: document.id
            });
          }
        } else {
          // No document exists yet - need to sign
          pendingSignatures.push({
            templateId: template.id,
            templateName: template.name,
            taskType: template.taskType,
            jobSwmsId: null
          });
        }
      }
      
      res.json({
        allSigned: pendingSignatures.length === 0,
        pendingSignatures
      });
    } catch (error) {
      console.error("Error checking SWMS signatures:", error);
      res.status(500).json({ error: "Failed to check SWMS signatures" });
    }
  });

  // Download SWMS PDF with signatures
  app.get("/api/job-swms/:id/pdf", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid job SWMS ID" });
      }
      
      const document = await storage.getJobSwmsDocument(id);
      if (!document) {
        return res.status(404).json({ error: "Job SWMS document not found" });
      }
      
      const template = await storage.getSwmsTemplate(document.templateId);
      if (!template) {
        return res.status(404).json({ error: "SWMS template not found" });
      }
      
      const signatures = await storage.getSwmsSignatures(id);
      const branding = await storage.getCompanyBranding();
      
      const pdfBuffer = await generateSwmsPDF({
        template,
        document,
        signatures: signatures.map(sig => ({
          employeeName: sig.employeeName,
          signatureData: sig.signatureData,
          signedAt: sig.signedAt,
          lat: sig.lat,
          lng: sig.lng,
        })),
      }, branding);
      
      const filename = `SWMS-${template.taskType}-${document.jobId}.pdf`;
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', pdfBuffer.length);
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error generating SWMS PDF:", error);
      res.status(500).json({ error: "Failed to generate SWMS PDF" });
    }
  });

  // Send SWMS PDF via email
  app.post("/api/job-swms/:id/send", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid job SWMS ID" });
      }
      
      // Validate email using Zod
      const emailSchema = z.object({
        email: z.string().email("Invalid email address"),
      });
      
      const validationResult = emailSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Invalid email address", 
          details: validationResult.error.errors 
        });
      }
      
      const { email } = validationResult.data;
      
      const document = await storage.getJobSwmsDocument(id);
      if (!document) {
        return res.status(404).json({ error: "Job SWMS document not found" });
      }
      
      const template = await storage.getSwmsTemplate(document.templateId);
      if (!template) {
        return res.status(404).json({ error: "SWMS template not found" });
      }
      
      const signatures = await storage.getSwmsSignatures(id);
      const branding = await storage.getCompanyBranding();
      
      // Generate PDF
      const pdfBuffer = await generateSwmsPDF({
        template,
        document,
        signatures: signatures.map(sig => ({
          employeeName: sig.employeeName,
          signatureData: sig.signatureData,
          signedAt: sig.signedAt,
          lat: sig.lat,
          lng: sig.lng,
        })),
      }, branding);
      
      const pdfBase64 = pdfBuffer.toString('base64');
      const filename = `SWMS-${template.taskType}-${document.jobName || document.jobId}.pdf`;
      
      // Build email content
      const signatureCount = signatures.length;
      const signedBy = signatures.map(s => s.employeeName).join(', ');
      
      const emailBody = `
Safe Work Method Statement (SWMS) Document

Job: ${document.jobName || document.jobId}
Task Type: ${template.taskType}
Template: ${template.name}
Signatures: ${signatureCount}
Signed By: ${signedBy || 'No signatures yet'}

Please find attached the signed SWMS document for your records.

This document contains:
- Work activity details and scope
- Identified hazards and risk assessments
- Control measures and safe work procedures
- Required PPE (Personal Protective Equipment)
- Employee signatures with GPS verification

Best regards,
DPS Plastering PTY LTD
      `.trim();

      // Send the email
      const result = await outlook.sendEmail({
        to: [email],
        subject: `SWMS Document - ${template.name} - ${document.jobName || document.jobId}`,
        body: emailBody,
        isHtml: false,
        attachments: [{
          name: filename,
          contentType: 'application/pdf',
          contentBytes: pdfBase64,
        }],
      });

      if (!result.success) {
        return res.status(500).json({ error: result.error || "Failed to send email" });
      }

      res.json({
        success: true,
        message: `SWMS document sent to ${email}`,
      });
    } catch (error) {
      console.error("Error sending SWMS email:", error);
      res.status(500).json({ error: "Failed to send SWMS email" });
    }
  });

  // Get all SWMS signatures with document and template details
  app.get("/api/swms-signatures", async (req, res) => {
    try {
      const allDocuments = await storage.getJobSwmsDocuments({});
      const signaturesWithDetails = [];
      
      for (const doc of allDocuments) {
        const template = await storage.getSwmsTemplate(doc.templateId);
        const signatures = await storage.getSwmsSignatures(doc.id);
        
        for (const sig of signatures) {
          signaturesWithDetails.push({
            id: sig.id,
            jobSwmsId: doc.id,
            jobId: doc.jobId,
            jobName: doc.jobName,
            templateName: template?.name || null,
            taskType: template?.taskType || null,
            employeeId: sig.employeeId,
            employeeName: sig.employeeName,
            signatureData: sig.signatureData,
            signedAt: sig.signedAt,
            lat: sig.lat,
            lng: sig.lng,
            ipAddress: sig.ipAddress,
          });
        }
      }
      
      // Sort by signed date descending
      signaturesWithDetails.sort((a, b) => 
        new Date(b.signedAt).getTime() - new Date(a.signedAt).getTime()
      );
      
      res.json(signaturesWithDetails);
    } catch (error) {
      console.error("Error fetching SWMS signatures:", error);
      res.status(500).json({ error: "Failed to fetch SWMS signatures" });
    }
  });

  // ============================================
  // SCOPE BUILDER - QUOTE GROUPS ROUTES
  // ============================================

  app.get("/api/quote-groups", async (req, res) => {
    try {
      const groups = await storage.getQuoteGroups();
      res.json(groups);
    } catch (error) {
      console.error("Error fetching quote groups:", error);
      res.status(500).json({ error: "Failed to fetch quote groups" });
    }
  });

  app.post("/api/quote-groups", async (req, res) => {
    try {
      const validated = insertQuoteGroupSchema.parse(req.body);
      const group = await storage.createQuoteGroup(validated);
      res.status(201).json(group);
    } catch (error) {
      console.error("Error creating quote group:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid quote group data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create quote group" });
    }
  });

  app.put("/api/quote-groups/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid quote group ID" });
      }
      const validated = insertQuoteGroupSchema.partial().parse(req.body);
      const group = await storage.updateQuoteGroup(id, validated);
      res.json(group);
    } catch (error) {
      console.error("Error updating quote group:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid quote group data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update quote group" });
    }
  });

  app.delete("/api/quote-groups/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid quote group ID" });
      }
      await storage.deleteQuoteGroup(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting quote group:", error);
      res.status(500).json({ error: "Failed to delete quote group" });
    }
  });

  // ============================================
  // SCOPE BUILDER - SCOPE NODES ROUTES
  // ============================================

  app.get("/api/scope-nodes", async (req, res) => {
    try {
      const nodes = await storage.getScopeNodeTree();
      res.json(nodes);
    } catch (error) {
      console.error("Error fetching scope nodes:", error);
      res.status(500).json({ error: "Failed to fetch scope nodes" });
    }
  });

  app.get("/api/scope-nodes/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid scope node ID" });
      }
      const node = await storage.getScopeNode(id);
      if (!node) {
        return res.status(404).json({ error: "Scope node not found" });
      }
      res.json(node);
    } catch (error) {
      console.error("Error fetching scope node:", error);
      res.status(500).json({ error: "Failed to fetch scope node" });
    }
  });

  app.post("/api/scope-nodes", async (req, res) => {
    try {
      const validated = insertScopeNodeSchema.parse(req.body);
      const node = await storage.createScopeNode(validated);
      res.status(201).json(node);
    } catch (error) {
      console.error("Error creating scope node:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid scope node data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create scope node" });
    }
  });

  app.put("/api/scope-nodes/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid scope node ID" });
      }
      const validated = insertScopeNodeSchema.partial().parse(req.body);
      const node = await storage.updateScopeNode(id, validated);
      res.json(node);
    } catch (error) {
      console.error("Error updating scope node:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid scope node data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update scope node" });
    }
  });

  app.delete("/api/scope-nodes/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid scope node ID" });
      }
      await storage.deleteScopeNode(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting scope node:", error);
      res.status(500).json({ error: "Failed to delete scope node" });
    }
  });

  // AI-powered scope import
  app.post("/api/scope-nodes/import", async (req, res) => {
    try {
      const { content } = req.body;
      if (!content || typeof content !== "string") {
        return res.status(400).json({ error: "Content is required" });
      }

      if (!process.env.AI_INTEGRATIONS_OPENAI_API_KEY || !process.env.AI_INTEGRATIONS_OPENAI_BASE_URL) {
        return res.status(500).json({ error: "AI service not available" });
      }
      
      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      const systemPrompt = `You are a scope of works analyzer for construction projects. Analyze the input and extract structured scope data.

Return a JSON object with this structure:
{
  "groups": [
    { "name": "string", "description": "string", "sortOrder": number }
  ],
  "nodes": [
    {
      "label": "string",
      "nodeType": "group" | "decision" | "choice" | "option",
      "description": "string or null",
      "isActive": true,
      "sortOrder": number,
      "children": [] // nested nodes with same structure
    }
  ]
}

Node types:
- "group": A category or grouping of related items
- "decision": A yes/no or branching question
- "choice": One of multiple mutually exclusive options
- "option": A selectable item that can be toggled on/off

Analyze the input and create a logical tree structure. If the input is already JSON, parse and normalize it.
If it's a text description, interpret it and create appropriate nodes.`;

      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3,
      });

      const responseText = completion.choices[0]?.message?.content;
      if (!responseText) {
        return res.status(500).json({ error: "AI did not return a response" });
      }

      const parsed = JSON.parse(responseText);
      let nodesCreated = 0;
      let groupsCreated = 0;

      // Create groups
      if (parsed.groups && Array.isArray(parsed.groups)) {
        for (const group of parsed.groups) {
          await storage.createQuoteGroup({
            name: group.name,
            description: group.description || null,
            sortOrder: group.sortOrder || 0,
          });
          groupsCreated++;
        }
      }

      // Recursive function to create nodes
      const createNodesRecursively = async (nodes: any[], parentId: number | null) => {
        for (let i = 0; i < nodes.length; i++) {
          const node = nodes[i];
          const created = await storage.createScopeNode({
            label: node.label,
            nodeType: node.nodeType || "option",
            description: node.description || null,
            parentId,
            sortOrder: node.sortOrder ?? i,
            isActive: node.isActive !== false,
            quoteGroupId: null,
          });
          nodesCreated++;
          
          if (node.children && Array.isArray(node.children) && node.children.length > 0) {
            await createNodesRecursively(node.children, created.id);
          }
        }
      };

      // Create nodes
      if (parsed.nodes && Array.isArray(parsed.nodes)) {
        await createNodesRecursively(parsed.nodes, null);
      }

      res.json({ success: true, nodesCreated, groupsCreated });
    } catch (error) {
      console.error("Error importing scope nodes:", error);
      res.status(500).json({ error: "Failed to import scope data" });
    }
  });

  // ============================================
  // SCOPE BUILDER - SCOPE OUTPUTS ROUTES
  // ============================================

  app.get("/api/scope-nodes/:nodeId/outputs", async (req, res) => {
    try {
      const nodeId = parseInt(req.params.nodeId);
      if (isNaN(nodeId)) {
        return res.status(400).json({ error: "Invalid node ID" });
      }
      const outputs = await storage.getScopeOutputsByNode(nodeId);
      res.json(outputs);
    } catch (error) {
      console.error("Error fetching scope outputs:", error);
      res.status(500).json({ error: "Failed to fetch scope outputs" });
    }
  });

  app.post("/api/scope-nodes/:nodeId/outputs", async (req, res) => {
    try {
      const nodeId = parseInt(req.params.nodeId);
      if (isNaN(nodeId)) {
        return res.status(400).json({ error: "Invalid node ID" });
      }
      const validated = insertScopeOutputSchema.parse({ ...req.body, nodeId });
      const output = await storage.createScopeOutput(validated);
      res.status(201).json(output);
    } catch (error) {
      console.error("Error creating scope output:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid scope output data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create scope output" });
    }
  });

  app.put("/api/scope-outputs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid scope output ID" });
      }
      const validated = insertScopeOutputSchema.partial().parse(req.body);
      const output = await storage.updateScopeOutput(id, validated);
      res.json(output);
    } catch (error) {
      console.error("Error updating scope output:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid scope output data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update scope output" });
    }
  });

  app.delete("/api/scope-outputs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid scope output ID" });
      }
      await storage.deleteScopeOutput(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting scope output:", error);
      res.status(500).json({ error: "Failed to delete scope output" });
    }
  });

  // ============================================
  // SCOPE BUILDER - QUOTE SCOPE SELECTIONS ROUTES
  // ============================================

  app.get("/api/quotes/:quoteId/scope-selections", async (req, res) => {
    try {
      const quoteId = parseInt(req.params.quoteId);
      if (isNaN(quoteId)) {
        return res.status(400).json({ error: "Invalid quote ID" });
      }
      const selections = await storage.getQuoteScopeSelections(quoteId);
      res.json(selections);
    } catch (error) {
      console.error("Error fetching quote scope selections:", error);
      res.status(500).json({ error: "Failed to fetch quote scope selections" });
    }
  });

  app.post("/api/quotes/:quoteId/scope-selections", async (req, res) => {
    try {
      const quoteId = parseInt(req.params.quoteId);
      if (isNaN(quoteId)) {
        return res.status(400).json({ error: "Invalid quote ID" });
      }
      const validated = insertQuoteScopeSelectionSchema.parse({ ...req.body, quoteId });
      const selection = await storage.createQuoteScopeSelection(validated);
      res.status(201).json(selection);
    } catch (error) {
      console.error("Error creating quote scope selection:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid selection data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create quote scope selection" });
    }
  });

  app.put("/api/quote-scope-selections/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid selection ID" });
      }
      const validated = insertQuoteScopeSelectionSchema.partial().parse(req.body);
      const selection = await storage.updateQuoteScopeSelection(id, validated);
      res.json(selection);
    } catch (error) {
      console.error("Error updating quote scope selection:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid selection data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update quote scope selection" });
    }
  });

  app.delete("/api/quote-scope-selections/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid selection ID" });
      }
      await storage.deleteQuoteScopeSelection(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting quote scope selection:", error);
      res.status(500).json({ error: "Failed to delete quote scope selection" });
    }
  });

  // ============================================
  // SCOPE BUILDER - AI TEXT GENERATION
  // ============================================

  app.post("/api/scope/generate-text", async (req, res) => {
    try {
      const { nodeIds, quoteContext } = req.body;
      
      if (!nodeIds || !Array.isArray(nodeIds) || nodeIds.length === 0) {
        return res.status(400).json({ error: "nodeIds array is required" });
      }
      
      // Fetch the selected nodes
      const allNodes = await storage.getScopeNodeTree();
      const selectedNodes = allNodes.filter(node => nodeIds.includes(node.id));
      
      if (selectedNodes.length === 0) {
        return res.status(400).json({ error: "No valid nodes found for the provided IDs" });
      }
      
      // Build context for AI
      const nodeDescriptions = selectedNodes.map(node => {
        return `- ${node.label}${node.description ? `: ${node.description}` : ''}`;
      }).join('\n');
      
      const contextInfo = quoteContext ? `
Job Name: ${quoteContext.jobName || 'Not specified'}
Address: ${quoteContext.address || 'Not specified'}
${quoteContext.customerName ? `Customer: ${quoteContext.customerName}` : ''}
${quoteContext.notes ? `Notes: ${quoteContext.notes}` : ''}
` : '';
      
      const prompt = `You are a professional plastering contractor writing a scope of works for a quote. Generate professional, clear, and concise scope text based on the following selected work items.

${contextInfo ? `Project Context:\n${contextInfo}\n` : ''}
Selected Work Items:
${nodeDescriptions}

Write a professional scope of works section that:
1. Uses clear, industry-standard terminology
2. Is specific about what work will be performed
3. Mentions relevant standards (Australian Standards where applicable)
4. Is suitable for a formal quote document
5. Uses bullet points or numbered lists where appropriate
6. Excludes any work not mentioned in the selected items

Generate the scope text only, without any additional commentary.`;

      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: "You are a professional plastering and construction contractor in Australia. You write clear, professional scope of works documents." },
          { role: "user", content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 1500,
      });
      
      const generatedText = completion.choices[0]?.message?.content || '';
      
      res.json({ 
        generatedText,
        nodeIds,
        selectedNodes: selectedNodes.map(n => ({ id: n.id, label: n.label }))
      });
    } catch (error) {
      console.error("Error generating scope text:", error);
      res.status(500).json({ error: "Failed to generate scope text" });
    }
  });

  // ============================================
  // SCHEDULE ASSIGNMENTS
  // ============================================

  app.get("/api/schedule-assignments", async (req, res) => {
    try {
      const { startDate, endDate, employeeId } = req.query;
      const assignments = await storage.getScheduleAssignments({
        startDate: startDate as string | undefined,
        endDate: endDate as string | undefined,
        employeeId: employeeId ? parseInt(employeeId as string) : undefined,
      });
      res.json(assignments);
    } catch (error) {
      console.error("Error fetching schedule assignments:", error);
      res.status(500).json({ error: "Failed to fetch schedule assignments" });
    }
  });

  app.post("/api/schedule-assignments", async (req, res) => {
    try {
      const data = insertScheduleAssignmentSchema.parse(req.body);
      const assignment = await storage.createScheduleAssignment(data);
      res.status(201).json(assignment);
    } catch (error) {
      console.error("Error creating schedule assignment:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid assignment data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create schedule assignment" });
    }
  });

  app.patch("/api/schedule-assignments/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid assignment ID" });
      }
      const assignment = await storage.updateScheduleAssignment(id, req.body);
      if (!assignment) {
        return res.status(404).json({ error: "Schedule assignment not found" });
      }
      res.json(assignment);
    } catch (error) {
      console.error("Error updating schedule assignment:", error);
      res.status(500).json({ error: "Failed to update schedule assignment" });
    }
  });

  app.delete("/api/schedule-assignments/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid assignment ID" });
      }
      await storage.deleteScheduleAssignment(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting schedule assignment:", error);
      res.status(500).json({ error: "Failed to delete schedule assignment" });
    }
  });

  // ============================================
  // JOB TASK TEMPLATES
  // ============================================

  app.get("/api/job-task-templates", async (req, res) => {
    try {
      const activeOnly = req.query.activeOnly !== "false";
      const templates = await storage.getJobTaskTemplates(activeOnly);
      res.json(templates);
    } catch (error) {
      console.error("Error fetching job task templates:", error);
      res.status(500).json({ error: "Failed to fetch job task templates" });
    }
  });

  app.post("/api/job-task-templates", async (req, res) => {
    try {
      const validated = insertJobTaskTemplateSchema.parse(req.body);
      const template = await storage.createJobTaskTemplate(validated);
      res.status(201).json(template);
    } catch (error) {
      console.error("Error creating job task template:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid template data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create job task template" });
    }
  });

  app.patch("/api/job-task-templates/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid template ID" });
      }
      const template = await storage.updateJobTaskTemplate(id, req.body);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.json(template);
    } catch (error) {
      console.error("Error updating job task template:", error);
      res.status(500).json({ error: "Failed to update job task template" });
    }
  });

  app.delete("/api/job-task-templates/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid template ID" });
      }
      await storage.deleteJobTaskTemplate(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting job task template:", error);
      res.status(500).json({ error: "Failed to delete job task template" });
    }
  });

  // ============================================
  // JOB TASKS
  // ============================================

  app.get("/api/job-tasks", async (req, res) => {
    try {
      const { jobId, unscheduled } = req.query;
      
      if (unscheduled === "true") {
        const tasks = await storage.getUnscheduledTasks();
        return res.json(tasks);
      }
      
      const tasks = await storage.getJobTasks(jobId as string | undefined);
      res.json(tasks);
    } catch (error) {
      console.error("Error fetching job tasks:", error);
      res.status(500).json({ error: "Failed to fetch job tasks" });
    }
  });

  app.post("/api/job-tasks", async (req, res) => {
    try {
      const validated = insertJobTaskSchema.parse(req.body);
      const task = await storage.createJobTask(validated);
      res.status(201).json(task);
    } catch (error) {
      console.error("Error creating job task:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid task data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create job task" });
    }
  });

  app.patch("/api/job-tasks/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid task ID" });
      }
      const task = await storage.updateJobTask(id, req.body);
      if (!task) {
        return res.status(404).json({ error: "Task not found" });
      }
      res.json(task);
    } catch (error) {
      console.error("Error updating job task:", error);
      res.status(500).json({ error: "Failed to update job task" });
    }
  });

  app.delete("/api/job-tasks/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid task ID" });
      }
      await storage.deleteJobTask(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting job task:", error);
      res.status(500).json({ error: "Failed to delete job task" });
    }
  });

  app.post("/api/job-tasks/from-templates", async (req, res) => {
    try {
      const { jobId, jobName } = req.body;
      if (!jobId) {
        return res.status(400).json({ error: "jobId is required" });
      }
      const tasks = await storage.createJobTasksFromTemplates(jobId, jobName || "");
      res.status(201).json(tasks);
    } catch (error) {
      console.error("Error creating job tasks from templates:", error);
      res.status(500).json({ error: "Failed to create job tasks from templates" });
    }
  });

  // ============================================
  // SCHEDULE - JOBS GANTT VIEW
  // ============================================
  
  // Get jobs with their tasks for Gantt chart display
  app.get("/api/schedule/jobs", async (req, res) => {
    try {
      // Get all jobs from jobtread
      const jobs = await storage.getCachedJobtreadJobs();
      // Get all job tasks
      const allTasks = await storage.getJobTasks();
      
      // Group tasks by jobId
      const tasksByJob = new Map<string, typeof allTasks>();
      for (const task of allTasks) {
        const existing = tasksByJob.get(task.jobId) || [];
        existing.push(task);
        tasksByJob.set(task.jobId, existing);
      }
      
      // Build response with jobs and their tasks
      const jobsWithTasks = jobs
        .filter(job => job.status === "Active" || job.status === "Pending")
        .map(job => {
          const tasks = tasksByJob.get(String(job.id)) || [];
          const scheduledTasks = tasks.filter(t => t.scheduledStartDate);
          const unscheduledTasks = tasks.filter(t => !t.scheduledStartDate);
          
          // Calculate job baseline from task dates
          let earliestStart: string | null = null;
          let latestEnd: string | null = null;
          
          for (const task of scheduledTasks) {
            if (task.scheduledStartDate) {
              if (!earliestStart || task.scheduledStartDate < earliestStart) {
                earliestStart = task.scheduledStartDate;
              }
            }
            if (task.scheduledEndDate) {
              if (!latestEnd || task.scheduledEndDate > latestEnd) {
                latestEnd = task.scheduledEndDate;
              }
            }
          }
          
          // Calculate overall progress
          const totalTasks = tasks.length;
          const avgProgress = totalTasks > 0 
            ? Math.round(tasks.reduce((sum, t) => sum + (t.percentComplete || 0), 0) / totalTasks)
            : 0;
          
          return {
            id: job.id,
            name: job.name,
            address: (job as any).locationAddress || job.address || job.name,
            customerName: job.customerName,
            status: job.status,
            baselineStart: earliestStart,
            baselineEnd: latestEnd,
            percentComplete: avgProgress,
            scheduledTaskCount: scheduledTasks.length,
            unscheduledTaskCount: unscheduledTasks.length,
            tasks: tasks.map(t => ({
              id: t.id,
              name: t.name,
              taskType: t.taskType,
              status: t.status,
              scheduledStartDate: t.scheduledStartDate,
              scheduledEndDate: t.scheduledEndDate,
              estimatedDays: t.estimatedDays,
              percentComplete: t.percentComplete || 0,
              sortOrder: t.sortOrder || 0,
            })).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)),
          };
        })
        .filter(job => job.tasks.length > 0 || job.scheduledTaskCount > 0); // Only jobs with tasks
      
      res.json(jobsWithTasks);
    } catch (error) {
      console.error("Error fetching jobs for schedule:", error);
      res.status(500).json({ error: "Failed to fetch jobs for schedule" });
    }
  });

  // ============================================
  // JOB COMPLETION CONFIRMATIONS
  // ============================================

  app.get("/api/schedule/assignments/is-last-day", async (req, res) => {
    try {
      const jobId = req.query.jobId as string;
      if (!jobId) {
        return res.status(400).json({ error: "jobId query parameter is required" });
      }
      
      const today = new Date().toISOString().split('T')[0];
      const isLastDay = await storage.isLastScheduledDayForJob(jobId, today);
      res.json({ isLastDay, jobId, date: today });
    } catch (error) {
      console.error("Error checking last scheduled day:", error);
      res.status(500).json({ error: "Failed to check last scheduled day" });
    }
  });

  app.post("/api/job-completion-confirmations", async (req, res) => {
    try {
      const { employeeId, jobId, timeEntryId, isCompleted, notes } = req.body;
      
      if (employeeId === undefined || !jobId || isCompleted === undefined) {
        return res.status(400).json({ error: "employeeId, jobId, and isCompleted are required" });
      }
      
      const confirmation = await storage.createJobCompletionConfirmation({
        employeeId,
        jobId,
        timeEntryId: timeEntryId || null,
        isCompleted,
        notes: notes || null,
      });
      
      res.status(201).json(confirmation);
    } catch (error) {
      console.error("Error creating job completion confirmation:", error);
      res.status(500).json({ error: "Failed to create job completion confirmation" });
    }
  });

  app.get("/api/job-completion-confirmations/:jobId", async (req, res) => {
    try {
      const confirmations = await storage.getJobCompletionConfirmations(req.params.jobId);
      res.json(confirmations);
    } catch (error) {
      console.error("Error fetching job completion confirmations:", error);
      res.status(500).json({ error: "Failed to fetch job completion confirmations" });
    }
  });

  // ============================================
  // MATERIALS CATALOG - CATEGORIES
  // ============================================

  app.get("/api/materials/categories", async (req, res) => {
    try {
      const categories = await storage.getMaterialCategories();
      res.json(categories);
    } catch (error) {
      console.error("Error fetching material categories:", error);
      res.status(500).json({ error: "Failed to fetch material categories" });
    }
  });

  app.post("/api/materials/categories", async (req, res) => {
    try {
      const validated = insertMaterialCategorySchema.parse(req.body);
      const category = await storage.createMaterialCategory(validated);
      res.status(201).json(category);
    } catch (error) {
      console.error("Error creating material category:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid category data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create material category" });
    }
  });

  app.patch("/api/materials/categories/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid category ID" });
      }
      const category = await storage.updateMaterialCategory(id, req.body);
      if (!category) {
        return res.status(404).json({ error: "Category not found" });
      }
      res.json(category);
    } catch (error) {
      console.error("Error updating material category:", error);
      res.status(500).json({ error: "Failed to update material category" });
    }
  });

  app.delete("/api/materials/categories/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid category ID" });
      }
      await storage.deleteMaterialCategory(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting material category:", error);
      res.status(500).json({ error: "Failed to delete material category" });
    }
  });

  // ============================================
  // MATERIALS CATALOG - ITEMS
  // ============================================

  app.get("/api/materials", async (req, res) => {
    try {
      const { category, costCode, search } = req.query;
      const materials = await storage.getMaterialsCatalog({
        category: category as string | undefined,
        costCode: costCode as string | undefined,
        search: search as string | undefined,
      });
      res.json(materials);
    } catch (error) {
      console.error("Error fetching materials:", error);
      res.status(500).json({ error: "Failed to fetch materials" });
    }
  });

  app.get("/api/materials/price-history", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
      const history = await storage.getPriceAdjustmentHistory(limit);
      res.json(history);
    } catch (error) {
      console.error("Error fetching price history:", error);
      res.status(500).json({ error: "Failed to fetch price history" });
    }
  });

  app.get("/api/materials/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid material ID" });
      }
      const material = await storage.getMaterialById(id);
      if (!material) {
        return res.status(404).json({ error: "Material not found" });
      }
      res.json(material);
    } catch (error) {
      console.error("Error fetching material:", error);
      res.status(500).json({ error: "Failed to fetch material" });
    }
  });

  app.post("/api/materials", async (req, res) => {
    try {
      const validated = insertMaterialsCatalogSchema.parse(req.body);
      const material = await storage.createMaterial(validated);
      res.status(201).json(material);
    } catch (error) {
      console.error("Error creating material:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid material data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create material" });
    }
  });

  app.patch("/api/materials/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid material ID" });
      }
      const material = await storage.updateMaterial(id, req.body);
      if (!material) {
        return res.status(404).json({ error: "Material not found" });
      }
      res.json(material);
    } catch (error) {
      console.error("Error updating material:", error);
      res.status(500).json({ error: "Failed to update material" });
    }
  });

  app.delete("/api/materials/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid material ID" });
      }
      await storage.deleteMaterial(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting material:", error);
      res.status(500).json({ error: "Failed to delete material" });
    }
  });

  // Add line items from invoice to catalog items (quote catalog)
  app.post("/api/materials/from-invoice", async (req, res) => {
    try {
      const { items, vendorName, invoiceNumber, invoiceId } = req.body;
      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: "Items array is required" });
      }
      
      // Validate and filter items
      const validItems = items.filter((item: any) => {
        const description = typeof item.description === "string" && item.description.trim().length > 0;
        const amount = typeof item.amount === "number" && !isNaN(item.amount) && item.amount >= 0;
        return description && amount;
      });
      
      if (validItems.length === 0) {
        return res.status(400).json({ error: "No valid line items to add (items must have description and valid amount)" });
      }
      
      const createdItems = [];
      const skipped = [];
      const safeVendor = vendorName || "Unknown Vendor";
      
      for (const item of validItems) {
        try {
          // Add to catalogItems table (the quote catalog used in catalog management)
          const catalogItemData = {
            name: item.description.trim(),
            description: `From invoice ${invoiceNumber || "unknown"} - ${safeVendor}`,
            category: (item.category && typeof item.category === "string") ? item.category.trim() : safeVendor,
            unitCost: item.amount,
            unitPrice: item.amount, // Default price same as cost
            unit: "Each",
            costType: "Materials",
            isActive: true,
            isTaxable: true,
          };
          
          const catalogItem = await storage.createCatalogItem(catalogItemData);
          createdItems.push(catalogItem);
        } catch (itemError) {
          console.error("Error creating catalog item:", itemError);
          skipped.push({ description: item.description, reason: "Failed to create" });
        }
      }
      
      // Create audit log (don't fail the whole request if this fails)
      try {
        await storage.createAuditLog({
          eventType: "catalog_items_added_from_invoice",
          payload: { 
            invoiceId,
            invoiceNumber,
            vendorName: safeVendor,
            itemCount: createdItems.length,
            skippedCount: skipped.length,
            catalogItemIds: createdItems.map(m => m.id),
          },
        });
      } catch (auditError) {
        console.error("Error creating audit log for catalog import:", auditError);
      }
      
      res.status(201).json({ 
        success: true, 
        count: createdItems.length, 
        skipped: skipped.length,
        items: createdItems 
      });
    } catch (error) {
      console.error("Error adding items from invoice to catalog:", error);
      res.status(500).json({ error: "Failed to add items to catalog" });
    }
  });

  // ============================================
  // MATERIALS CATALOG - BULK OPERATIONS
  // ============================================

  app.post("/api/materials/import", async (req, res) => {
    try {
      const { items } = req.body;
      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: "Items array is required" });
      }
      const validatedItems = items.map((item: any) => insertMaterialsCatalogSchema.parse(item));
      const imported = await storage.importMaterialsFromCSV(validatedItems);
      res.status(201).json({ imported: imported.length, items: imported });
    } catch (error) {
      console.error("Error importing materials:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid material data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to import materials" });
    }
  });

  app.post("/api/materials/bulk-price-update", async (req, res) => {
    try {
      const { category, markupPct, reason } = req.body;
      
      if (typeof markupPct !== "number") {
        return res.status(400).json({ error: "markupPct must be a number" });
      }
      
      const affectedCount = await storage.bulkUpdateMaterialPrices(category || null, markupPct);
      
      await storage.recordPriceAdjustment({
        adjustmentType: category ? "category" : "bulk",
        categoryName: category || "All Items",
        newMarkupPct: markupPct,
        itemsAffected: affectedCount,
        reason: reason || null,
      });
      
      res.json({ success: true, itemsAffected: affectedCount });
    } catch (error) {
      console.error("Error bulk updating prices:", error);
      res.status(500).json({ error: "Failed to bulk update prices" });
    }
  });

  app.post("/api/materials/bulk-edit", async (req, res) => {
    try {
      const { ids, markupPct, unitCostChange, costChangeType } = req.body;
      
      // Validate ids array
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "ids array is required" });
      }
      
      // Validate and sanitize numeric inputs
      const validMarkupPct = typeof markupPct === "number" && !isNaN(markupPct) ? markupPct : undefined;
      const validCostChange = typeof unitCostChange === "number" && !isNaN(unitCostChange) ? unitCostChange : undefined;
      const validCostType = costChangeType === "percent" || costChangeType === "fixed" ? costChangeType : "percent";
      
      if (validMarkupPct === undefined && validCostChange === undefined) {
        return res.status(400).json({ error: "At least one of markupPct or unitCostChange is required" });
      }
      
      let affectedCount = 0;
      
      for (const id of ids) {
        const material = await storage.getMaterialById(id);
        if (!material) continue;
        
        const updates: Record<string, any> = {};
        
        if (validMarkupPct !== undefined) {
          updates.priceMarkupPct = validMarkupPct;
        }
        
        if (validCostChange !== undefined && material.unitCost !== null) {
          if (validCostType === "percent") {
            updates.unitCost = material.unitCost * (1 + validCostChange / 100);
          } else {
            updates.unitCost = Math.max(0, material.unitCost + validCostChange);
          }
        }
        
        if (Object.keys(updates).length > 0) {
          await storage.updateMaterial(id, updates);
          affectedCount++;
        }
      }
      
      res.json({ success: true, itemsAffected: affectedCount });
    } catch (error) {
      console.error("Error bulk editing materials:", error);
      res.status(500).json({ error: "Failed to bulk edit materials" });
    }
  });

  app.post("/api/materials/bulk-delete", async (req, res) => {
    try {
      const { ids } = req.body;
      
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "ids array is required" });
      }
      
      let deleted = 0;
      for (const id of ids) {
        try {
          await storage.deleteMaterial(id);
          deleted++;
        } catch {
          // Material may not exist, continue
        }
      }
      
      res.json({ success: true, deleted });
    } catch (error) {
      console.error("Error bulk deleting materials:", error);
      res.status(500).json({ error: "Failed to bulk delete materials" });
    }
  });

  // ============================================
  // LABOR RATES
  // ============================================

  app.get("/api/labor-rates", async (req, res) => {
    try {
      const isActive = req.query.active === "true" ? true : 
                       req.query.active === "false" ? false : undefined;
      const rates = await storage.getLaborRates({ isActive });
      res.json(rates);
    } catch (error) {
      console.error("Error fetching labor rates:", error);
      res.status(500).json({ error: "Failed to fetch labor rates" });
    }
  });

  app.get("/api/labor-rates/default", async (req, res) => {
    try {
      const rate = await storage.getDefaultLaborRate();
      res.json(rate || null);
    } catch (error) {
      console.error("Error fetching default labor rate:", error);
      res.status(500).json({ error: "Failed to fetch default labor rate" });
    }
  });

  app.get("/api/labor-rates/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid rate ID" });
      }
      const rate = await storage.getLaborRateById(id);
      if (!rate) {
        return res.status(404).json({ error: "Labor rate not found" });
      }
      res.json(rate);
    } catch (error) {
      console.error("Error fetching labor rate:", error);
      res.status(500).json({ error: "Failed to fetch labor rate" });
    }
  });

  app.post("/api/labor-rates", async (req, res) => {
    try {
      const validated = insertLaborRateSchema.parse(req.body);
      const rate = await storage.createLaborRate(validated);
      res.status(201).json(rate);
    } catch (error) {
      console.error("Error creating labor rate:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid labor rate data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create labor rate" });
    }
  });

  app.patch("/api/labor-rates/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid rate ID" });
      }
      const rate = await storage.updateLaborRate(id, req.body);
      if (!rate) {
        return res.status(404).json({ error: "Labor rate not found" });
      }
      res.json(rate);
    } catch (error) {
      console.error("Error updating labor rate:", error);
      res.status(500).json({ error: "Failed to update labor rate" });
    }
  });

  app.delete("/api/labor-rates/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid rate ID" });
      }
      await storage.deleteLaborRate(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting labor rate:", error);
      res.status(500).json({ error: "Failed to delete labor rate" });
    }
  });

  app.post("/api/labor-rates/import", async (req, res) => {
    try {
      const { items } = req.body;
      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: "Items array is required" });
      }
      const validatedItems = items.map((item: any) => insertLaborRateSchema.parse(item));
      const imported = await storage.importLaborRates(validatedItems);
      res.status(201).json({ imported: imported.length, items: imported });
    } catch (error) {
      console.error("Error importing labor rates:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid labor rate data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to import labor rates" });
    }
  });

  // ============================================
  // QUOTING PARAMETERS
  // ============================================

  app.get("/api/quoting-parameters", async (req, res) => {
    try {
      const section = req.query.section as string | undefined;
      const parameters = await storage.getQuotingParameters(section);
      res.json(parameters);
    } catch (error) {
      console.error("Error fetching quoting parameters:", error);
      res.status(500).json({ error: "Failed to fetch quoting parameters" });
    }
  });

  app.get("/api/quoting-parameters/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid parameter ID" });
      }
      const parameter = await storage.getQuotingParameterById(id);
      if (!parameter) {
        return res.status(404).json({ error: "Parameter not found" });
      }
      res.json(parameter);
    } catch (error) {
      console.error("Error fetching quoting parameter:", error);
      res.status(500).json({ error: "Failed to fetch quoting parameter" });
    }
  });

  app.post("/api/quoting-parameters", async (req, res) => {
    try {
      const validated = insertQuotingParameterSchema.parse(req.body);
      const parameter = await storage.createQuotingParameter(validated);
      res.status(201).json(parameter);
    } catch (error) {
      console.error("Error creating quoting parameter:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid parameter data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create quoting parameter" });
    }
  });

  app.patch("/api/quoting-parameters/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid parameter ID" });
      }
      const parameter = await storage.updateQuotingParameter(id, req.body);
      if (!parameter) {
        return res.status(404).json({ error: "Parameter not found" });
      }
      res.json(parameter);
    } catch (error) {
      console.error("Error updating quoting parameter:", error);
      res.status(500).json({ error: "Failed to update quoting parameter" });
    }
  });

  app.delete("/api/quoting-parameters/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid parameter ID" });
      }
      await storage.deleteQuotingParameter(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting quoting parameter:", error);
      res.status(500).json({ error: "Failed to delete quoting parameter" });
    }
  });

  app.post("/api/quoting-parameters/import", async (req, res) => {
    try {
      const { items } = req.body;
      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: "Items array is required" });
      }
      const validatedItems = items.map((item: any) => insertQuotingParameterSchema.parse(item));
      const imported = await storage.importQuotingParameters(validatedItems);
      res.status(201).json({ imported: imported.length, items: imported });
    } catch (error) {
      console.error("Error importing quoting parameters:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid parameter data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to import quoting parameters" });
    }
  });

  // ============================================
  // COST GROUPS
  // ============================================

  app.get("/api/cost-groups", async (req, res) => {
    try {
      const groups = await storage.getCostGroups();
      res.json(groups);
    } catch (error) {
      console.error("Error fetching cost groups:", error);
      res.status(500).json({ error: "Failed to fetch cost groups" });
    }
  });

  app.get("/api/cost-groups/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid cost group ID" });
      }
      const group = await storage.getCostGroupById(id);
      if (!group) {
        return res.status(404).json({ error: "Cost group not found" });
      }
      res.json(group);
    } catch (error) {
      console.error("Error fetching cost group:", error);
      res.status(500).json({ error: "Failed to fetch cost group" });
    }
  });

  app.post("/api/cost-groups", async (req, res) => {
    try {
      const validated = insertCostGroupSchema.parse(req.body);
      const group = await storage.createCostGroup(validated);
      res.status(201).json(group);
    } catch (error) {
      console.error("Error creating cost group:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid cost group data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create cost group" });
    }
  });

  app.patch("/api/cost-groups/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid cost group ID" });
      }
      const group = await storage.updateCostGroup(id, req.body);
      if (!group) {
        return res.status(404).json({ error: "Cost group not found" });
      }
      res.json(group);
    } catch (error) {
      console.error("Error updating cost group:", error);
      res.status(500).json({ error: "Failed to update cost group" });
    }
  });

  app.delete("/api/cost-groups/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid cost group ID" });
      }
      await storage.deleteCostGroup(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting cost group:", error);
      res.status(500).json({ error: "Failed to delete cost group" });
    }
  });

  // ============================================
  // QUOTE CATALOG ITEMS
  // ============================================

  app.get("/api/quote-catalog", async (req, res) => {
    try {
      const costGroupId = req.query.costGroupId ? parseInt(req.query.costGroupId as string) : undefined;
      const items = await storage.getQuoteCatalogItems(costGroupId);
      res.json(items);
    } catch (error) {
      console.error("Error fetching quote catalog items:", error);
      res.status(500).json({ error: "Failed to fetch quote catalog items" });
    }
  });

  app.get("/api/quote-catalog/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid catalog item ID" });
      }
      const item = await storage.getQuoteCatalogItemById(id);
      if (!item) {
        return res.status(404).json({ error: "Catalog item not found" });
      }
      res.json(item);
    } catch (error) {
      console.error("Error fetching quote catalog item:", error);
      res.status(500).json({ error: "Failed to fetch quote catalog item" });
    }
  });

  app.post("/api/quote-catalog", async (req, res) => {
    try {
      const validated = insertQuoteCatalogItemSchema.parse(req.body);
      const item = await storage.createQuoteCatalogItem(validated);
      res.status(201).json(item);
    } catch (error) {
      console.error("Error creating quote catalog item:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid catalog item data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create quote catalog item" });
    }
  });

  app.patch("/api/quote-catalog/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid catalog item ID" });
      }
      const item = await storage.updateQuoteCatalogItem(id, req.body);
      if (!item) {
        return res.status(404).json({ error: "Catalog item not found" });
      }
      res.json(item);
    } catch (error) {
      console.error("Error updating quote catalog item:", error);
      res.status(500).json({ error: "Failed to update quote catalog item" });
    }
  });

  app.delete("/api/quote-catalog/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid catalog item ID" });
      }
      await storage.deleteQuoteCatalogItem(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting quote catalog item:", error);
      res.status(500).json({ error: "Failed to delete quote catalog item" });
    }
  });

  app.post("/api/quote-catalog/import", async (req, res) => {
    try {
      const { items } = req.body;
      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: "Items array is required" });
      }
      const validatedItems = items.map((item: any) => insertQuoteCatalogItemSchema.parse(item));
      const imported = await storage.importQuoteCatalog(validatedItems);
      res.status(201).json({ imported: imported.length, items: imported });
    } catch (error) {
      console.error("Error importing quote catalog items:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid catalog item data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to import quote catalog items" });
    }
  });

  app.post("/api/quote-catalog/import-csv", async (req, res) => {
    try {
      const { csv, clearExisting } = req.body;
      if (!csv || typeof csv !== "string") {
        return res.status(400).json({ error: "CSV text content is required" });
      }

      if (clearExisting) {
        await storage.clearQuoteCatalogItems();
        await storage.clearCostGroups();
      }

      const parseCSV = (csvText: string): string[][] => {
        const rows: string[][] = [];
        let currentRow: string[] = [];
        let currentValue = "";
        let insideQuotes = false;
        
        for (let i = 0; i < csvText.length; i++) {
          const char = csvText[i];
          const nextChar = csvText[i + 1];
          
          if (char === '"') {
            if (insideQuotes && nextChar === '"') {
              currentValue += '"';
              i++;
            } else {
              insideQuotes = !insideQuotes;
            }
          } else if (char === ',' && !insideQuotes) {
            currentRow.push(currentValue.trim());
            currentValue = "";
          } else if ((char === '\n' || (char === '\r' && nextChar === '\n')) && !insideQuotes) {
            currentRow.push(currentValue.trim());
            if (currentRow.some(v => v !== "")) {
              rows.push(currentRow);
            }
            currentRow = [];
            currentValue = "";
            if (char === '\r') i++;
          } else if (char !== '\r') {
            currentValue += char;
          }
        }
        
        if (currentValue || currentRow.length > 0) {
          currentRow.push(currentValue.trim());
          if (currentRow.some(v => v !== "")) {
            rows.push(currentRow);
          }
        }
        
        return rows;
      };

      const rows = parseCSV(csv);
      if (rows.length < 2) {
        return res.status(400).json({ error: "CSV must have at least a header and one data row" });
      }

      const headers = rows[0].map(h => h.replace(/^\uFEFF/, "").toLowerCase().trim());
      
      const getCol = (name: string) => headers.indexOf(name);
      const templateIdCol = getCol("cost group template id");
      const templateNameCol = getCol("cost group template name");
      const costGroupNameCol = getCol("cost group name");
      const costItemIdCol = getCol("cost item id");
      const costItemNameCol = getCol("cost item name");
      const descriptionCol = getCol("description");
      const quantityCol = getCol("quantity");
      const quantityFormulaCol = getCol("quantity formula");
      const unitCol = getCol("unit");
      const unitCostCol = getCol("unit cost");
      const unitCostFormulaCol = getCol("unit cost formula");
      const unitPriceCol = getCol("unit price");
      const unitPriceFormulaCol = getCol("unit price formula");
      const costCodeCol = getCol("cost code");
      const costTypeCol = getCol("cost type");
      const taxableCol = getCol("taxable");
      const allowsWriteInCol = getCol("allows customer write-in");
      const requireSpecApprovalCol = getCol("require specification approval");
      const showDescriptionCol = getCol("show description");
      const showQuantityCol = getCol("show quantity");
      const selectedCol = getCol("selected");

      let templateId: string | undefined;
      let templateName: string | undefined;
      let groupsCreated = 0;
      let itemsCreated = 0;
      const seenPaths = new Set<string>();

      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        const getValue = (col: number) => col >= 0 && col < row.length ? row[col] || "" : "";
        
        if (templateIdCol >= 0 && getValue(templateIdCol)) {
          templateId = getValue(templateIdCol);
        }
        if (templateNameCol >= 0 && getValue(templateNameCol)) {
          templateName = getValue(templateNameCol);
        }
        
        const costGroupName = getValue(costGroupNameCol);
        const costItemId = getValue(costItemIdCol);
        const costItemName = getValue(costItemNameCol);
        
        if (!costGroupName) continue;
        
        const fullPath = templateName ? `${templateName}; ${costGroupName}` : costGroupName;
        
        if (!seenPaths.has(fullPath)) {
          await storage.getOrCreateCostGroupByPath(fullPath, templateId, templateName);
          seenPaths.add(fullPath);
          groupsCreated++;
        }
        
        if (costItemId && costItemName) {
          const costGroup = await storage.getCostGroupByPath(fullPath);
          
          const quantity = parseFloat(getValue(quantityCol)) || 0;
          const unitCost = parseFloat(getValue(unitCostCol)) || 0;
          const unitPrice = parseFloat(getValue(unitPriceCol)) || null;
          const isTaxable = getValue(taxableCol).toLowerCase() === "true";
          const allowsWriteIn = getValue(allowsWriteInCol).toLowerCase() === "true";
          const requireSpecApproval = getValue(requireSpecApprovalCol).toLowerCase() === "true";
          const showDescription = getValue(showDescriptionCol).toLowerCase() !== "false";
          const showQuantity = getValue(showQuantityCol).toLowerCase() !== "false";
          const isSelected = getValue(selectedCol).toLowerCase() === "true";
          
          await storage.createQuoteCatalogItem({
            externalId: costItemId,
            costGroupId: costGroup?.id,
            costGroupPath: fullPath,
            name: costItemName,
            description: getValue(descriptionCol) || null,
            defaultQuantity: quantity,
            quantityFormula: getValue(quantityFormulaCol) || null,
            unit: getValue(unitCol) || null,
            unitCost,
            unitCostFormula: getValue(unitCostFormulaCol) || null,
            unitPrice,
            unitPriceFormula: getValue(unitPriceFormulaCol) || null,
            costCode: getValue(costCodeCol) || null,
            costType: getValue(costTypeCol) || null,
            isTaxable,
            allowsCustomerWriteIn: allowsWriteIn,
            requiresSpecApproval: requireSpecApproval,
            showDescription,
            showQuantity,
            isSelected,
            sortOrder: itemsCreated,
          });
          itemsCreated++;
        }
      }

      res.status(201).json({ 
        success: true,
        groupsCreated, 
        itemsCreated,
        message: `Imported ${itemsCreated} catalog items and ${groupsCreated} cost groups`
      });
    } catch (error) {
      console.error("Error importing quote catalog from CSV:", error);
      res.status(500).json({ error: "Failed to import quote catalog from CSV" });
    }
  });

  app.post("/api/quoting-parameters/import-csv", async (req, res) => {
    try {
      const { csv, clearExisting } = req.body;
      if (!csv || typeof csv !== "string") {
        return res.status(400).json({ error: "CSV text content is required" });
      }

      if (clearExisting) {
        await storage.clearQuotingParameters();
      }

      const parseCSV = (csvText: string): string[][] => {
        const rows: string[][] = [];
        let currentRow: string[] = [];
        let currentValue = "";
        let insideQuotes = false;
        
        for (let i = 0; i < csvText.length; i++) {
          const char = csvText[i];
          const nextChar = csvText[i + 1];
          
          if (char === '"') {
            if (insideQuotes && nextChar === '"') {
              currentValue += '"';
              i++;
            } else {
              insideQuotes = !insideQuotes;
            }
          } else if (char === ',' && !insideQuotes) {
            currentRow.push(currentValue.trim());
            currentValue = "";
          } else if ((char === '\n' || (char === '\r' && nextChar === '\n')) && !insideQuotes) {
            currentRow.push(currentValue.trim());
            if (currentRow.some(v => v !== "")) {
              rows.push(currentRow);
            }
            currentRow = [];
            currentValue = "";
            if (char === '\r') i++;
          } else if (char !== '\r') {
            currentValue += char;
          }
        }
        
        if (currentValue || currentRow.length > 0) {
          currentRow.push(currentValue.trim());
          if (currentRow.some(v => v !== "")) {
            rows.push(currentRow);
          }
        }
        
        return rows;
      };

      const rows = parseCSV(csv);
      if (rows.length < 2) {
        return res.status(400).json({ error: "CSV must have at least a header and one data row" });
      }

      const headers = rows[0].map(h => h.replace(/^\uFEFF/, "").toLowerCase().trim());
      
      const getCol = (name: string) => headers.indexOf(name);
      const parameterCol = getCol("parameter");
      const typeCol = getCol("type");
      const measurementCol = getCol("measurement");
      const colorCol = getCol("color");
      const valueCol = getCol("value");
      const unitCol = getCol("unit");
      const formulaCol = getCol("formula");
      const optionsCol = getCol("options");

      let currentSection = "";
      let parametersCreated = 0;
      const seenParams = new Map<string, number>();

      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        const getValue = (col: number) => col >= 0 && col < row.length ? row[col] || "" : "";
        
        const paramName = getValue(parameterCol);
        const paramType = getValue(typeCol);
        
        if (!paramName) continue;
        
        if (!paramType || paramType === "Number") {
          const hasOtherData = getValue(valueCol) || getValue(unitCol) || getValue(formulaCol) || getValue(optionsCol);
          if (!hasOtherData) {
            currentSection = paramName;
            continue;
          }
        }
        
        const key = `${paramName}-${getValue(measurementCol)}`;
        if (seenParams.has(key)) {
          continue;
        }
        seenParams.set(key, i);
        
        await storage.createQuotingParameter({
          name: paramName,
          paramType: paramType || "Number",
          measurementType: getValue(measurementCol) || null,
          color: getValue(colorCol) || null,
          defaultValue: getValue(valueCol) || null,
          unit: getValue(unitCol) || null,
          formula: getValue(formulaCol) || null,
          options: getValue(optionsCol) || null,
          section: currentSection || null,
          sortOrder: parametersCreated,
          isSystem: true,
          isActive: true,
        });
        parametersCreated++;
      }

      res.status(201).json({ 
        success: true,
        parametersCreated,
        message: `Imported ${parametersCreated} quoting parameters`
      });
    } catch (error) {
      console.error("Error importing quoting parameters from CSV:", error);
      res.status(500).json({ error: "Failed to import quoting parameters from CSV" });
    }
  });

  app.post("/api/quote-catalog/seed-from-files", async (req, res) => {
    try {
      const catalogPath = path.join(process.cwd(), "attached_assets/catalog-2025-12-31_(1)_1767152773139.csv");
      const parametersPath = path.join(process.cwd(), "attached_assets/catalog-parameters-2025-12-31_1767152773138.csv");
      
      if (!fs.existsSync(catalogPath) || !fs.existsSync(parametersPath)) {
        return res.status(404).json({ error: "CSV files not found in attached_assets" });
      }
      
      await storage.clearQuoteCatalogItems();
      await storage.clearCostGroups();
      await storage.clearQuotingParameters();
      
      const parseCSV = (csvText: string): string[][] => {
        const rows: string[][] = [];
        let currentRow: string[] = [];
        let currentValue = "";
        let insideQuotes = false;
        
        for (let i = 0; i < csvText.length; i++) {
          const char = csvText[i];
          const nextChar = csvText[i + 1];
          
          if (char === '"') {
            if (insideQuotes && nextChar === '"') {
              currentValue += '"';
              i++;
            } else {
              insideQuotes = !insideQuotes;
            }
          } else if (char === ',' && !insideQuotes) {
            currentRow.push(currentValue.trim());
            currentValue = "";
          } else if ((char === '\n' || (char === '\r' && nextChar === '\n')) && !insideQuotes) {
            currentRow.push(currentValue.trim());
            if (currentRow.some(v => v !== "")) {
              rows.push(currentRow);
            }
            currentRow = [];
            currentValue = "";
            if (char === '\r') i++;
          } else if (char !== '\r') {
            currentValue += char;
          }
        }
        
        if (currentValue || currentRow.length > 0) {
          currentRow.push(currentValue.trim());
          if (currentRow.some(v => v !== "")) {
            rows.push(currentRow);
          }
        }
        
        return rows;
      };
      
      const catalogCsv = fs.readFileSync(catalogPath, "utf-8");
      const catalogRows = parseCSV(catalogCsv);
      
      if (catalogRows.length < 2) {
        return res.status(400).json({ error: "Catalog CSV must have at least a header and one data row" });
      }

      const catalogHeaders = catalogRows[0].map(h => h.replace(/^\uFEFF/, "").toLowerCase().trim());
      
      const getCatalogCol = (name: string) => catalogHeaders.indexOf(name);
      const templateIdCol = getCatalogCol("cost group template id");
      const templateNameCol = getCatalogCol("cost group template name");
      const costGroupNameCol = getCatalogCol("cost group name");
      const costItemIdCol = getCatalogCol("cost item id");
      const costItemNameCol = getCatalogCol("cost item name");
      const descriptionCol = getCatalogCol("description");
      const quantityCol = getCatalogCol("quantity");
      const quantityFormulaCol = getCatalogCol("quantity formula");
      const unitCol = getCatalogCol("unit");
      const unitCostCol = getCatalogCol("unit cost");
      const unitCostFormulaCol = getCatalogCol("unit cost formula");
      const unitPriceCol = getCatalogCol("unit price");
      const unitPriceFormulaCol = getCatalogCol("unit price formula");
      const costCodeCol = getCatalogCol("cost code");
      const costTypeCol = getCatalogCol("cost type");
      const taxableCol = getCatalogCol("taxable");
      const allowsWriteInCol = getCatalogCol("allows customer write-in");
      const requireSpecApprovalCol = getCatalogCol("require specification approval");
      const showDescriptionCol = getCatalogCol("show description");
      const showQuantityCol = getCatalogCol("show quantity");
      const selectedCol = getCatalogCol("selected");

      let templateId: string | undefined;
      let templateName: string | undefined;
      let groupsCreated = 0;
      let itemsCreated = 0;
      const seenPaths = new Set<string>();

      for (let i = 1; i < catalogRows.length; i++) {
        const row = catalogRows[i];
        const getValue = (col: number) => col >= 0 && col < row.length ? row[col] || "" : "";
        
        if (templateIdCol >= 0 && getValue(templateIdCol)) {
          templateId = getValue(templateIdCol);
        }
        if (templateNameCol >= 0 && getValue(templateNameCol)) {
          templateName = getValue(templateNameCol);
        }
        
        const costGroupName = getValue(costGroupNameCol);
        const costItemId = getValue(costItemIdCol);
        const costItemName = getValue(costItemNameCol);
        
        if (!costGroupName) continue;
        
        const fullPath = templateName ? `${templateName}; ${costGroupName}` : costGroupName;
        
        if (!seenPaths.has(fullPath)) {
          await storage.getOrCreateCostGroupByPath(fullPath, templateId, templateName);
          seenPaths.add(fullPath);
          groupsCreated++;
        }
        
        if (costItemId && costItemName) {
          const costGroup = await storage.getCostGroupByPath(fullPath);
          
          const quantity = parseFloat(getValue(quantityCol)) || 0;
          const unitCost = parseFloat(getValue(unitCostCol)) || 0;
          const unitPrice = parseFloat(getValue(unitPriceCol)) || null;
          const isTaxable = getValue(taxableCol).toLowerCase() === "true";
          const allowsWriteIn = getValue(allowsWriteInCol).toLowerCase() === "true";
          const requireSpecApproval = getValue(requireSpecApprovalCol).toLowerCase() === "true";
          const showDescription = getValue(showDescriptionCol).toLowerCase() !== "false";
          const showQuantity = getValue(showQuantityCol).toLowerCase() !== "false";
          const isSelected = getValue(selectedCol).toLowerCase() === "true";
          
          await storage.createQuoteCatalogItem({
            externalId: costItemId,
            costGroupId: costGroup?.id,
            costGroupPath: fullPath,
            name: costItemName,
            description: getValue(descriptionCol) || null,
            defaultQuantity: quantity,
            quantityFormula: getValue(quantityFormulaCol) || null,
            unit: getValue(unitCol) || null,
            unitCost,
            unitCostFormula: getValue(unitCostFormulaCol) || null,
            unitPrice,
            unitPriceFormula: getValue(unitPriceFormulaCol) || null,
            costCode: getValue(costCodeCol) || null,
            costType: getValue(costTypeCol) || null,
            isTaxable,
            allowsCustomerWriteIn: allowsWriteIn,
            requiresSpecApproval: requireSpecApproval,
            showDescription,
            showQuantity,
            isSelected,
            sortOrder: itemsCreated,
          });
          itemsCreated++;
        }
      }
      
      const parametersCsv = fs.readFileSync(parametersPath, "utf-8");
      const paramsRows = parseCSV(parametersCsv);
      
      if (paramsRows.length < 2) {
        return res.status(400).json({ error: "Parameters CSV must have at least a header and one data row" });
      }

      const paramsHeaders = paramsRows[0].map(h => h.replace(/^\uFEFF/, "").toLowerCase().trim());
      
      const getParamCol = (name: string) => paramsHeaders.indexOf(name);
      const parameterCol = getParamCol("parameter");
      const typeCol = getParamCol("type");
      const measurementCol = getParamCol("measurement");
      const colorCol = getParamCol("color");
      const valueCol = getParamCol("value");
      const paramUnitCol = getParamCol("unit");
      const formulaCol = getParamCol("formula");
      const optionsCol = getParamCol("options");

      let currentSection = "";
      let parametersCreated = 0;
      const seenParams = new Map<string, number>();

      for (let i = 1; i < paramsRows.length; i++) {
        const row = paramsRows[i];
        const getValue = (col: number) => col >= 0 && col < row.length ? row[col] || "" : "";
        
        const paramName = getValue(parameterCol);
        const paramType = getValue(typeCol);
        
        if (!paramName) continue;
        
        if (!paramType || paramType === "Number") {
          const hasOtherData = getValue(valueCol) || getValue(paramUnitCol) || getValue(formulaCol) || getValue(optionsCol);
          if (!hasOtherData) {
            currentSection = paramName;
            continue;
          }
        }
        
        const key = `${paramName}-${getValue(measurementCol)}`;
        if (seenParams.has(key)) {
          continue;
        }
        seenParams.set(key, i);
        
        await storage.createQuotingParameter({
          name: paramName,
          paramType: paramType || "Number",
          measurementType: getValue(measurementCol) || null,
          color: getValue(colorCol) || null,
          defaultValue: getValue(valueCol) || null,
          unit: getValue(paramUnitCol) || null,
          formula: getValue(formulaCol) || null,
          options: getValue(optionsCol) || null,
          section: currentSection || null,
          sortOrder: parametersCreated,
          isSystem: true,
          isActive: true,
        });
        parametersCreated++;
      }
      
      res.status(201).json({
        success: true,
        groupsCreated,
        itemsCreated,
        parametersCreated,
        message: `Seeded ${itemsCreated} catalog items, ${groupsCreated} cost groups, and ${parametersCreated} parameters`
      });
    } catch (error) {
      console.error("Error seeding database from files:", error);
      res.status(500).json({ error: "Failed to seed database from files" });
    }
  });

  // ============================================
  // PHASE 1 API ROUTES - Contacts, Portal Users, Job Members, Estimates, Contracts
  // ============================================

  // ----- CONTACTS CRUD -----
  app.get("/api/contacts", async (_req, res) => {
    try {
      const allContacts = await db.select().from(contacts);
      res.json(allContacts);
    } catch (error) {
      console.error("Error fetching contacts:", error);
      res.status(500).json({ error: "Failed to fetch contacts" });
    }
  });

  app.get("/api/contacts/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [contact] = await db.select().from(contacts).where(eq(contacts.id, id));
      if (!contact) {
        return res.status(404).json({ error: "Contact not found" });
      }
      res.json(contact);
    } catch (error) {
      console.error("Error fetching contact:", error);
      res.status(500).json({ error: "Failed to fetch contact" });
    }
  });

  app.post("/api/contacts", async (req, res) => {
    try {
      const parsed = insertContactSchema.parse(req.body);
      const [contact] = await db.insert(contacts).values(parsed).returning();
      res.status(201).json(contact);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating contact:", error);
      res.status(500).json({ error: "Failed to create contact" });
    }
  });

  app.patch("/api/contacts/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(contacts).where(eq(contacts.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Contact not found" });
      }
      const [updated] = await db.update(contacts).set(req.body).where(eq(contacts.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating contact:", error);
      res.status(500).json({ error: "Failed to update contact" });
    }
  });

  app.delete("/api/contacts/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(contacts).where(eq(contacts.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Contact not found" });
      }
      await db.delete(contacts).where(eq(contacts.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting contact:", error);
      res.status(500).json({ error: "Failed to delete contact" });
    }
  });

  // ----- PORTAL USERS CRUD -----
  app.get("/api/portal-users", async (req, res) => {
    try {
      const contactId = req.query.contactId ? parseInt(req.query.contactId as string) : null;
      if (contactId) {
        const users = await db.select().from(portalUsers).where(eq(portalUsers.contactId, contactId));
        return res.json(users);
      }
      const allUsers = await db.select().from(portalUsers);
      res.json(allUsers);
    } catch (error) {
      console.error("Error fetching portal users:", error);
      res.status(500).json({ error: "Failed to fetch portal users" });
    }
  });

  app.get("/api/portal-users/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [user] = await db.select().from(portalUsers).where(eq(portalUsers.id, id));
      if (!user) {
        return res.status(404).json({ error: "Portal user not found" });
      }
      res.json(user);
    } catch (error) {
      console.error("Error fetching portal user:", error);
      res.status(500).json({ error: "Failed to fetch portal user" });
    }
  });

  app.post("/api/portal-users", async (req, res) => {
    try {
      const parsed = insertPortalUserSchema.parse(req.body);
      const [user] = await db.insert(portalUsers).values(parsed).returning();
      res.status(201).json(user);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating portal user:", error);
      res.status(500).json({ error: "Failed to create portal user" });
    }
  });

  app.patch("/api/portal-users/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(portalUsers).where(eq(portalUsers.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Portal user not found" });
      }
      const [updated] = await db.update(portalUsers).set(req.body).where(eq(portalUsers.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating portal user:", error);
      res.status(500).json({ error: "Failed to update portal user" });
    }
  });

  app.delete("/api/portal-users/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(portalUsers).where(eq(portalUsers.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Portal user not found" });
      }
      await db.delete(portalUsers).where(eq(portalUsers.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting portal user:", error);
      res.status(500).json({ error: "Failed to delete portal user" });
    }
  });

  // ----- JOB MEMBERS CRUD -----
  app.get("/api/jobs/:jobId/members", async (req, res) => {
    try {
      const { jobId } = req.params;
      const members = await db.select().from(jobMembers).where(eq(jobMembers.jobId, jobId));
      res.json(members);
    } catch (error) {
      console.error("Error fetching job members:", error);
      res.status(500).json({ error: "Failed to fetch job members" });
    }
  });

  app.post("/api/jobs/:jobId/members", async (req, res) => {
    try {
      const { jobId } = req.params;
      const parsed = insertJobMemberSchema.parse({ ...req.body, jobId });
      const [member] = await db.insert(jobMembers).values(parsed).returning();
      res.status(201).json(member);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error adding job member:", error);
      res.status(500).json({ error: "Failed to add job member" });
    }
  });

  app.delete("/api/jobs/:jobId/members/:userId", async (req, res) => {
    try {
      const { jobId, userId } = req.params;
      const [existing] = await db.select().from(jobMembers)
        .where(and(eq(jobMembers.jobId, jobId), eq(jobMembers.userId, userId)));
      if (!existing) {
        return res.status(404).json({ error: "Job member not found" });
      }
      await db.delete(jobMembers).where(and(eq(jobMembers.jobId, jobId), eq(jobMembers.userId, userId)));
      res.json({ success: true });
    } catch (error) {
      console.error("Error removing job member:", error);
      res.status(500).json({ error: "Failed to remove job member" });
    }
  });

  // ----- ESTIMATES CRUD -----
  app.get("/api/jobs/:jobId/estimates", async (req, res) => {
    try {
      const { jobId } = req.params;
      const jobEstimates = await db.select().from(estimates).where(eq(estimates.jobId, jobId));
      res.json(jobEstimates);
    } catch (error) {
      console.error("Error fetching estimates:", error);
      res.status(500).json({ error: "Failed to fetch estimates" });
    }
  });

  app.get("/api/estimates/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [estimate] = await db.select().from(estimates).where(eq(estimates.id, id));
      if (!estimate) {
        return res.status(404).json({ error: "Estimate not found" });
      }
      const items = await db.select().from(estimateItems).where(eq(estimateItems.estimateId, id));
      res.json({ ...estimate, items });
    } catch (error) {
      console.error("Error fetching estimate:", error);
      res.status(500).json({ error: "Failed to fetch estimate" });
    }
  });

  app.post("/api/jobs/:jobId/estimates", async (req, res) => {
    try {
      const { jobId } = req.params;
      const existingEstimates = await db.select().from(estimates).where(eq(estimates.jobId, jobId));
      const nextVersion = existingEstimates.length > 0 ? Math.max(...existingEstimates.map(e => e.version)) + 1 : 1;
      const parsed = insertEstimateSchema.parse({ ...req.body, jobId, version: nextVersion });
      const [estimate] = await db.insert(estimates).values(parsed).returning();
      res.status(201).json(estimate);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating estimate:", error);
      res.status(500).json({ error: "Failed to create estimate" });
    }
  });

  app.patch("/api/estimates/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(estimates).where(eq(estimates.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Estimate not found" });
      }
      if (existing.status !== "draft") {
        return res.status(400).json({ error: "Only draft estimates can be updated" });
      }
      const [updated] = await db.update(estimates).set({ ...req.body, updatedAt: new Date() }).where(eq(estimates.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating estimate:", error);
      res.status(500).json({ error: "Failed to update estimate" });
    }
  });

  app.post("/api/estimates/:id/accept", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [estimate] = await db.select().from(estimates).where(eq(estimates.id, id));
      if (!estimate) {
        return res.status(404).json({ error: "Estimate not found" });
      }
      if (estimate.status === "accepted") {
        return res.status(400).json({ error: "Estimate is already accepted" });
      }
      const items = await db.select().from(estimateItems).where(eq(estimateItems.estimateId, id));
      const [updatedEstimate] = await db.update(estimates)
        .set({ status: "accepted", acceptedAt: new Date(), updatedAt: new Date() })
        .where(eq(estimates.id, id))
        .returning();
      const contractData = insertContractSchema.parse({
        jobId: estimate.jobId,
        estimateId: id,
        contractSnapshot: JSON.stringify(items),
      });
      const [contract] = await db.insert(contracts).values(contractData).returning();
      res.json({ estimate: updatedEstimate, contract });
    } catch (error) {
      console.error("Error accepting estimate:", error);
      res.status(500).json({ error: "Failed to accept estimate" });
    }
  });

  // ----- ESTIMATE ITEMS CRUD -----
  app.get("/api/estimates/:estimateId/items", async (req, res) => {
    try {
      const estimateId = parseInt(req.params.estimateId);
      const items = await db.select().from(estimateItems).where(eq(estimateItems.estimateId, estimateId));
      res.json(items);
    } catch (error) {
      console.error("Error fetching estimate items:", error);
      res.status(500).json({ error: "Failed to fetch estimate items" });
    }
  });

  app.post("/api/estimates/:estimateId/items", async (req, res) => {
    try {
      const estimateId = parseInt(req.params.estimateId);
      const [estimate] = await db.select().from(estimates).where(eq(estimates.id, estimateId));
      if (!estimate) {
        return res.status(404).json({ error: "Estimate not found" });
      }
      const parsed = insertEstimateItemSchema.parse({ ...req.body, estimateId });
      const [item] = await db.insert(estimateItems).values(parsed).returning();
      res.status(201).json(item);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating estimate item:", error);
      res.status(500).json({ error: "Failed to create estimate item" });
    }
  });

  app.patch("/api/estimate-items/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(estimateItems).where(eq(estimateItems.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Estimate item not found" });
      }
      const [updated] = await db.update(estimateItems).set(req.body).where(eq(estimateItems.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating estimate item:", error);
      res.status(500).json({ error: "Failed to update estimate item" });
    }
  });

  app.delete("/api/estimate-items/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(estimateItems).where(eq(estimateItems.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Estimate item not found" });
      }
      await db.delete(estimateItems).where(eq(estimateItems.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting estimate item:", error);
      res.status(500).json({ error: "Failed to delete estimate item" });
    }
  });

  // ----- CONTRACTS (read-only, created via estimate acceptance) -----
  app.get("/api/jobs/:jobId/contracts", async (req, res) => {
    try {
      const { jobId } = req.params;
      const jobContracts = await db.select().from(contracts).where(eq(contracts.jobId, jobId));
      res.json(jobContracts);
    } catch (error) {
      console.error("Error fetching contracts:", error);
      res.status(500).json({ error: "Failed to fetch contracts" });
    }
  });

  app.get("/api/contracts/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [contract] = await db.select().from(contracts).where(eq(contracts.id, id));
      if (!contract) {
        return res.status(404).json({ error: "Contract not found" });
      }
      res.json(contract);
    } catch (error) {
      console.error("Error fetching contract:", error);
      res.status(500).json({ error: "Failed to fetch contract" });
    }
  });

  // ============================================
  // PHASE 2 API ROUTES - Budgets, Change Orders, Tasks, Milestones, Approvals
  // ============================================

  // ----- BUDGETS CRUD -----
  app.get("/api/jobs/:jobId/budgets", async (req, res) => {
    try {
      const { jobId } = req.params;
      const jobBudgets = await db.select().from(budgets).where(eq(budgets.jobId, jobId));
      res.json(jobBudgets);
    } catch (error) {
      console.error("Error fetching budgets:", error);
      res.status(500).json({ error: "Failed to fetch budgets" });
    }
  });

  app.get("/api/budgets/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [budget] = await db.select().from(budgets).where(eq(budgets.id, id));
      if (!budget) {
        return res.status(404).json({ error: "Budget not found" });
      }
      const items = await db.select().from(budgetItems).where(eq(budgetItems.budgetId, id));
      res.json({ ...budget, items });
    } catch (error) {
      console.error("Error fetching budget:", error);
      res.status(500).json({ error: "Failed to fetch budget" });
    }
  });

  app.post("/api/jobs/:jobId/budgets", async (req, res) => {
    try {
      const { jobId } = req.params;
      const parsed = insertBudgetSchema.parse({ ...req.body, jobId, status: "draft" });
      const [budget] = await db.insert(budgets).values(parsed).returning();
      emitBudgetUpdate("created", budget);
      res.status(201).json(budget);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating budget:", error);
      res.status(500).json({ error: "Failed to create budget" });
    }
  });

  app.patch("/api/budgets/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(budgets).where(eq(budgets.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Budget not found" });
      }
      if (existing.status !== "draft") {
        return res.status(400).json({ error: "Only draft budgets can be updated" });
      }
      const [updated] = await db.update(budgets).set({ ...req.body, updatedAt: new Date() }).where(eq(budgets.id, id)).returning();
      emitBudgetUpdate("updated", updated);
      res.json(updated);
    } catch (error) {
      console.error("Error updating budget:", error);
      res.status(500).json({ error: "Failed to update budget" });
    }
  });

  app.post("/api/budgets/:id/lock", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [budget] = await db.select().from(budgets).where(eq(budgets.id, id));
      if (!budget) {
        return res.status(404).json({ error: "Budget not found" });
      }
      if (budget.status === "locked") {
        return res.status(400).json({ error: "Budget is already locked" });
      }
      const [job] = await db.select().from(jobtreadJobs).where(eq(jobtreadJobs.jobtreadId, budget.jobId));
      if (job && job.status === "active") {
        return res.status(400).json({ error: "Cannot lock budget for an active job" });
      }
      const [locked] = await db.update(budgets)
        .set({ status: "locked", lockedAt: new Date(), lockedBy: req.body.lockedBy || null, updatedAt: new Date() })
        .where(eq(budgets.id, id))
        .returning();
      res.json(locked);
    } catch (error) {
      console.error("Error locking budget:", error);
      res.status(500).json({ error: "Failed to lock budget" });
    }
  });

  // Helper function to recalculate and update budget totals
  async function recalculateBudgetTotals(budgetId: number) {
    const items = await db.select().from(budgetItems).where(eq(budgetItems.budgetId, budgetId));
    const totalPlannedCost = items.reduce((sum, item) => sum + (item.plannedCost || 0), 0);
    const totalPlannedRevenue = items.reduce((sum, item) => sum + (item.plannedRevenue || 0), 0);
    
    const [updated] = await db.update(budgets)
      .set({ 
        totalPlannedCost, 
        totalPlannedRevenue, 
        updatedAt: new Date() 
      })
      .where(eq(budgets.id, budgetId))
      .returning();
    
    if (updated) {
      emitBudgetUpdate("updated", updated);
    }
    return updated;
  }

  // ----- BUDGET ITEMS CRUD -----
  app.get("/api/budgets/:budgetId/items", async (req, res) => {
    try {
      const budgetId = parseInt(req.params.budgetId);
      const items = await db.select().from(budgetItems).where(eq(budgetItems.budgetId, budgetId));
      res.json(items);
    } catch (error) {
      console.error("Error fetching budget items:", error);
      res.status(500).json({ error: "Failed to fetch budget items" });
    }
  });

  app.post("/api/budgets/:budgetId/items", async (req, res) => {
    try {
      const budgetId = parseInt(req.params.budgetId);
      const [budget] = await db.select().from(budgets).where(eq(budgets.id, budgetId));
      if (!budget) {
        return res.status(404).json({ error: "Budget not found" });
      }
      if (budget.status !== "draft") {
        return res.status(400).json({ error: "Can only add items to draft budgets" });
      }
      const parsed = insertBudgetItemSchema.parse({ ...req.body, budgetId });
      const [item] = await db.insert(budgetItems).values(parsed).returning();
      
      // Recalculate budget totals after adding item
      await recalculateBudgetTotals(budgetId);
      
      res.status(201).json(item);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating budget item:", error);
      res.status(500).json({ error: "Failed to create budget item" });
    }
  });

  app.patch("/api/budget-items/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(budgetItems).where(eq(budgetItems.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Budget item not found" });
      }
      const [budget] = await db.select().from(budgets).where(eq(budgets.id, existing.budgetId));
      if (budget && budget.status !== "draft") {
        return res.status(400).json({ error: "Can only update items in draft budgets" });
      }
      const [updated] = await db.update(budgetItems).set(req.body).where(eq(budgetItems.id, id)).returning();
      
      // Recalculate budget totals after updating item
      await recalculateBudgetTotals(existing.budgetId);
      
      res.json(updated);
    } catch (error) {
      console.error("Error updating budget item:", error);
      res.status(500).json({ error: "Failed to update budget item" });
    }
  });

  app.delete("/api/budget-items/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(budgetItems).where(eq(budgetItems.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Budget item not found" });
      }
      const [budget] = await db.select().from(budgets).where(eq(budgets.id, existing.budgetId));
      if (budget && budget.status !== "draft") {
        return res.status(400).json({ error: "Can only delete items from draft budgets" });
      }
      const budgetIdToUpdate = existing.budgetId;
      await db.delete(budgetItems).where(eq(budgetItems.id, id));
      
      // Recalculate budget totals after deleting item
      await recalculateBudgetTotals(budgetIdToUpdate);
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting budget item:", error);
      res.status(500).json({ error: "Failed to delete budget item" });
    }
  });

  // ==================== TAKEOFF PARAMETERS API (Jobtread-style) ====================
  
  // Get all takeoff parameters for a job
  app.get("/api/jobs/:jobId/takeoff-parameters", async (req, res) => {
    try {
      const { jobId } = req.params;
      const params = await db.select().from(takeoffParameters).where(eq(takeoffParameters.jobId, jobId));
      res.json(params);
    } catch (error) {
      console.error("Error fetching takeoff parameters:", error);
      res.status(500).json({ error: "Failed to fetch takeoff parameters" });
    }
  });
  
  // Create a takeoff parameter
  app.post("/api/jobs/:jobId/takeoff-parameters", async (req, res) => {
    try {
      const { jobId } = req.params;
      const parsed = insertTakeoffParameterSchema.parse({ ...req.body, jobId });
      const [param] = await db.insert(takeoffParameters).values(parsed).returning();
      res.status(201).json(param);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating takeoff parameter:", error);
      res.status(500).json({ error: "Failed to create takeoff parameter" });
    }
  });
  
  // Update a takeoff parameter
  app.patch("/api/takeoff-parameters/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid parameter ID" });
      }
      
      const updateSchema = z.object({
        name: z.string().optional(),
        value: z.number().optional(),
        unit: z.string().optional(),
        category: z.string().optional(),
        tradeColor: z.string().optional(),
        formula: z.string().nullable().optional(),
      });
      
      const validated = updateSchema.parse(req.body);
      
      const [updated] = await db.update(takeoffParameters).set({
        ...validated,
        updatedAt: new Date(),
      }).where(eq(takeoffParameters.id, id)).returning();
      
      if (!updated) {
        return res.status(404).json({ error: "Takeoff parameter not found" });
      }
      res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error updating takeoff parameter:", error);
      res.status(500).json({ error: "Failed to update takeoff parameter" });
    }
  });
  
  // Delete a takeoff parameter
  app.delete("/api/takeoff-parameters/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid parameter ID" });
      }
      
      const [existing] = await db.select().from(takeoffParameters).where(eq(takeoffParameters.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Takeoff parameter not found" });
      }
      
      await db.delete(takeoffParameters).where(eq(takeoffParameters.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting takeoff parameter:", error);
      res.status(500).json({ error: "Failed to delete takeoff parameter" });
    }
  });
  
  // Create parameter from takeoff measurement(s)
  app.post("/api/jobs/:jobId/takeoff-parameters/from-measurements", async (req, res) => {
    try {
      const { jobId } = req.params;
      
      const bodySchema = z.object({
        name: z.string().min(1, "Name is required"),
        measurementIds: z.array(z.number()).min(1, "At least one measurement ID required"),
        category: z.string().optional(),
        tradeColor: z.string().optional(),
      });
      
      const { name, measurementIds, category, tradeColor } = bodySchema.parse(req.body);
      
      // Get the measurements and verify they belong to this job
      const measurements = await db.select().from(takeoffMeasurements)
        .where(inArray(takeoffMeasurements.id, measurementIds));
      
      if (measurements.length === 0) {
        return res.status(404).json({ error: "No measurements found" });
      }
      
      // Verify all measurements belong to this job via their takeoff
      const invalidMeasurements = measurements.filter(m => m.jobId !== jobId);
      if (invalidMeasurements.length > 0) {
        return res.status(400).json({ 
          error: "Some measurements do not belong to this job",
          invalidIds: invalidMeasurements.map(m => m.id)
        });
      }
      
      // Sum up the values
      const totalValue = measurements.reduce((sum, m) => sum + (m.value || 0), 0);
      const unit = measurements[0].unit || "sqm";
      const paramType = measurements[0].measurementType === "count" ? "count" : 
                        measurements[0].measurementType === "length" ? "linear" : "area";
      
      const [param] = await db.insert(takeoffParameters).values({
        jobId,
        name,
        paramType,
        value: totalValue,
        unit,
        measurementIds,
        category: category || measurements[0].category,
        tradeColor: tradeColor || measurements[0].color || "#6B7280",
      }).returning();
      
      res.status(201).json(param);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating parameter from measurements:", error);
      res.status(500).json({ error: "Failed to create parameter from measurements" });
    }
  });
  
  // ==================== FORMULA EVALUATION API ====================
  
  // Evaluate a formula with given parameters
  app.post("/api/formulas/evaluate", async (req, res) => {
    try {
      const bodySchema = z.object({
        formula: z.string().min(1, "Formula is required"),
        parameters: z.record(z.union([z.number(), z.string(), z.null()])).optional(),
        parentQuantity: z.number().optional(),
        itemFields: z.object({
          quantity: z.number().optional(),
          unitCost: z.number().optional(),
          unitPrice: z.number().optional(),
          marginPercent: z.number().optional(),
        }).optional(),
      });
      
      const { formula, parameters, parentQuantity, itemFields } = bodySchema.parse(req.body);
      
      const context: BudgetFormulaContext = {
        parameters: parameters || {},
        parentQuantity,
        itemFields,
      };
      
      const result = evaluateBudgetFormula(formula, context);
      const validation = validateBudgetFormula(formula);
      
      res.json({
        success: true,
        value: result,
        validation,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error evaluating formula:", error);
      res.status(500).json({ error: "Failed to evaluate formula" });
    }
  });
  
  // Validate a formula syntax
  app.post("/api/formulas/validate", async (req, res) => {
    try {
      const bodySchema = z.object({
        formula: z.string(),
      });
      
      const { formula } = bodySchema.parse(req.body);
      const validation = validateBudgetFormula(formula);
      res.json(validation);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error validating formula:", error);
      res.status(500).json({ error: "Failed to validate formula" });
    }
  });
  
  // Recalculate all budget items with formulas
  app.post("/api/budgets/:budgetId/recalculate-formulas", async (req, res) => {
    try {
      const budgetId = parseInt(req.params.budgetId);
      if (isNaN(budgetId)) {
        return res.status(400).json({ error: "Invalid budget ID" });
      }
      
      // Get budget and items
      const [budget] = await db.select().from(budgets).where(eq(budgets.id, budgetId));
      if (!budget) {
        return res.status(404).json({ error: "Budget not found" });
      }
      
      const items = await db.select().from(budgetItems).where(eq(budgetItems.budgetId, budgetId));
      
      // Get takeoff parameters for this job
      const params = budget.jobId 
        ? await db.select().from(takeoffParameters).where(eq(takeoffParameters.jobId, budget.jobId))
        : [];
      
      // Build parameter values map
      const parameterValues: ParameterValues = {};
      for (const p of params) {
        if (p.name && p.value !== null) {
          parameterValues[p.name] = p.value;
        }
      }
      
      // Get cost groups for parent quantity lookup
      const groups = budget.jobId
        ? await db.select().from(costGroups).where(eq(costGroups.budgetId, budgetId))
        : [];
      
      const groupQuantities: Record<number, number> = {};
      for (const g of groups) {
        if (g.quantity !== null) {
          groupQuantities[g.id] = g.quantity;
        }
      }
      
      // Recalculate each item with formulas
      const defaultMargin = budget.marginPercent ?? 30;
      const updatedItems: BudgetItem[] = [];
      
      for (const item of items) {
        if (!item.quantityFormula && !item.unitCostFormula && !item.unitPriceFormula) {
          updatedItems.push(item);
          continue;
        }
        
        const parentQuantity = item.costGroupId ? groupQuantities[item.costGroupId] : undefined;
        
        const context: BudgetFormulaContext = {
          parameters: parameterValues,
          parentQuantity,
          itemFields: {
            quantity: item.quantity ?? undefined,
            unitCost: item.unitCost ?? undefined,
            unitPrice: item.unitPrice ?? undefined,
            marginPercent: item.marginPercent ?? defaultMargin,
          },
        };
        
        const calc = calculateBudgetItem(item, context, defaultMargin);
        
        // Update the item
        const [updated] = await db.update(budgetItems).set({
          quantity: calc.quantity,
          unitCost: calc.unitCost,
          unitPrice: calc.unitPrice,
          plannedCost: calc.extendedCost,
          plannedRevenue: calc.extendedPrice,
        }).where(eq(budgetItems.id, item.id)).returning();
        
        updatedItems.push(updated);
      }
      
      // Recalculate budget totals
      await recalculateBudgetTotals(budgetId);
      
      res.json({ 
        success: true, 
        itemsUpdated: updatedItems.length,
        items: updatedItems,
      });
    } catch (error) {
      console.error("Error recalculating budget formulas:", error);
      res.status(500).json({ error: "Failed to recalculate budget formulas" });
    }
  });

  // ----- JOB LABOR ACTUALS FROM TIMESHEETS -----
  app.get("/api/jobs/:jobId/labor-actuals", async (req, res) => {
    try {
      const { jobId } = req.params;
      const allTimeEntries = await storage.getTimeEntries({});
      const allEmployees = await storage.getEmployees();
      
      const jobEntries = allTimeEntries.filter(entry => 
        entry.jobId === jobId && entry.status === "approved"
      );
      
      let totalHours = 0;
      let totalCost = 0;
      const byEmployee: Record<number, { name: string; hours: number; cost: number }> = {};
      const byTask: Record<string, { hours: number; cost: number }> = {};
      
      for (const entry of jobEntries) {
        const employee = allEmployees.find(e => e.id === entry.employeeId);
        const baseRate = employee?.hourlyRate || 0;
        const loadingRate = employee?.employmentType === 'casual' && employee?.leaveLoadingRate ? employee.leaveLoadingRate : 0;
        const effectiveRate = baseRate * (1 + loadingRate / 100);
        const hours = entry.totalHours || 0;
        const cost = hours * effectiveRate;
        
        totalHours += hours;
        totalCost += cost;
        
        if (!byEmployee[entry.employeeId]) {
          byEmployee[entry.employeeId] = { name: employee ? `${employee.firstName} ${employee.lastName}` : "Unknown", hours: 0, cost: 0 };
        }
        byEmployee[entry.employeeId].hours += hours;
        byEmployee[entry.employeeId].cost += cost;
        
        const task = entry.task || "General";
        if (!byTask[task]) {
          byTask[task] = { hours: 0, cost: 0 };
        }
        byTask[task].hours += hours;
        byTask[task].cost += cost;
      }
      
      res.json({ jobId, totalHours, totalCost, byEmployee: Object.values(byEmployee), byTask });
    } catch (error) {
      console.error("Error fetching job labor actuals:", error);
      res.status(500).json({ error: "Failed to fetch job labor actuals" });
    }
  });

  app.post("/api/jobs/:jobId/sync-labor-to-budget", async (req, res) => {
    try {
      const { jobId } = req.params;
      
      const jobBudgetsArr = await db.select().from(budgets).where(eq(budgets.jobId, jobId));
      if (jobBudgetsArr.length === 0) {
        return res.status(404).json({ error: "No budget found for this job" });
      }
      
      const budget = jobBudgetsArr[0];
      const allTimeEntries = await storage.getTimeEntries({});
      const allEmployees = await storage.getEmployees();
      
      const jobEntries = allTimeEntries.filter(entry => 
        entry.jobId === jobId && entry.status === "approved"
      );
      
      const byTask: Record<string, { hours: number; cost: number }> = {};
      let totalLaborCost = 0;
      let totalHours = 0;
      
      for (const entry of jobEntries) {
        const employee = allEmployees.find(e => e.id === entry.employeeId);
        const baseRate = employee?.hourlyRate || 0;
        const loadingRate = employee?.employmentType === 'casual' && employee?.leaveLoadingRate ? employee.leaveLoadingRate : 0;
        const effectiveRate = baseRate * (1 + loadingRate / 100);
        const hours = entry.totalHours || 0;
        const cost = hours * effectiveRate;
        
        totalLaborCost += cost;
        totalHours += hours;
        
        const task = entry.task || "General";
        if (!byTask[task]) {
          byTask[task] = { hours: 0, cost: 0 };
        }
        byTask[task].hours += hours;
        byTask[task].cost += cost;
      }
      
      const items = await db.select().from(budgetItems).where(eq(budgetItems.budgetId, budget.id));
      const laborItems = items.filter(item => item.category === "labor");
      
      let itemsUpdated = 0;
      let itemsCreated = 0;
      
      await db.transaction(async (tx) => {
        for (const [task, data] of Object.entries(byTask)) {
          const taskName = task.charAt(0).toUpperCase() + task.slice(1);
          const matchingItem = laborItems.find(item => 
            item.description.toLowerCase().includes(task.toLowerCase()) ||
            item.description.toLowerCase().includes(taskName.toLowerCase())
          );
          
          if (matchingItem) {
            await tx.update(budgetItems)
              .set({ actualCost: data.cost })
              .where(eq(budgetItems.id, matchingItem.id));
            itemsUpdated++;
          } else {
            await tx.insert(budgetItems).values({
              budgetId: budget.id,
              description: `Labor - ${taskName} (from timesheets)`,
              category: "labor",
              quantity: data.hours,
              unit: "hours",
              unitCost: data.hours > 0 ? data.cost / data.hours : 0,
              plannedCost: 0,
              actualCost: data.cost,
              quantitySource: "manual",
            });
            itemsCreated++;
          }
        }
      });
      
      res.json({ 
        success: true, 
        totalLaborCost, 
        totalHours,
        taskCount: Object.keys(byTask).length,
        itemsUpdated, 
        itemsCreated,
        message: `Synced labor costs: ${itemsUpdated} updated, ${itemsCreated} created`
      });
    } catch (error) {
      console.error("Error syncing labor to budget:", error);
      res.status(500).json({ error: "Failed to sync labor to budget" });
    }
  });

  // ----- CHANGE ORDERS CRUD -----
  app.get("/api/jobs/:jobId/change-orders", async (req, res) => {
    try {
      const { jobId } = req.params;
      const orders = await db.select().from(changeOrders).where(eq(changeOrders.jobId, jobId));
      res.json(orders);
    } catch (error) {
      console.error("Error fetching change orders:", error);
      res.status(500).json({ error: "Failed to fetch change orders" });
    }
  });

  app.get("/api/change-orders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [order] = await db.select().from(changeOrders).where(eq(changeOrders.id, id));
      if (!order) {
        return res.status(404).json({ error: "Change order not found" });
      }
      const items = await db.select().from(changeOrderItems).where(eq(changeOrderItems.changeOrderId, id));
      res.json({ ...order, items });
    } catch (error) {
      console.error("Error fetching change order:", error);
      res.status(500).json({ error: "Failed to fetch change order" });
    }
  });

  app.post("/api/jobs/:jobId/change-orders", async (req, res) => {
    try {
      const { jobId } = req.params;
      const parsed = insertChangeOrderSchema.parse({ ...req.body, jobId, status: "draft" });
      const [order] = await db.insert(changeOrders).values(parsed).returning();
      res.status(201).json(order);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating change order:", error);
      res.status(500).json({ error: "Failed to create change order" });
    }
  });

  app.patch("/api/change-orders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(changeOrders).where(eq(changeOrders.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Change order not found" });
      }
      if (existing.status !== "draft" && existing.status !== "submitted") {
        return res.status(400).json({ error: "Can only update draft or submitted change orders" });
      }
      const [updated] = await db.update(changeOrders).set({ ...req.body, updatedAt: new Date() }).where(eq(changeOrders.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating change order:", error);
      res.status(500).json({ error: "Failed to update change order" });
    }
  });

  app.post("/api/change-orders/:id/submit", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [order] = await db.select().from(changeOrders).where(eq(changeOrders.id, id));
      if (!order) {
        return res.status(404).json({ error: "Change order not found" });
      }
      if (order.status !== "draft") {
        return res.status(400).json({ error: "Only draft change orders can be submitted" });
      }
      const [updated] = await db.update(changeOrders)
        .set({ status: "submitted", sentAt: new Date(), updatedAt: new Date() })
        .where(eq(changeOrders.id, id))
        .returning();
      res.json(updated);
    } catch (error) {
      console.error("Error submitting change order:", error);
      res.status(500).json({ error: "Failed to submit change order" });
    }
  });

  app.post("/api/change-orders/:id/approve", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [order] = await db.select().from(changeOrders).where(eq(changeOrders.id, id));
      if (!order) {
        return res.status(404).json({ error: "Change order not found" });
      }
      if (order.status === "approved") {
        return res.status(400).json({ error: "Change order is already approved" });
      }
      const [updated] = await db.update(changeOrders)
        .set({ status: "approved", approvedAt: new Date(), approvedBy: req.body.approvedBy || null, updatedAt: new Date() })
        .where(eq(changeOrders.id, id))
        .returning();
      res.json(updated);
    } catch (error) {
      console.error("Error approving change order:", error);
      res.status(500).json({ error: "Failed to approve change order" });
    }
  });

  // ----- CHANGE ORDER ITEMS CRUD -----
  app.get("/api/change-orders/:changeOrderId/items", async (req, res) => {
    try {
      const changeOrderId = parseInt(req.params.changeOrderId);
      const items = await db.select().from(changeOrderItems).where(eq(changeOrderItems.changeOrderId, changeOrderId));
      res.json(items);
    } catch (error) {
      console.error("Error fetching change order items:", error);
      res.status(500).json({ error: "Failed to fetch change order items" });
    }
  });

  app.post("/api/change-orders/:changeOrderId/items", async (req, res) => {
    try {
      const changeOrderId = parseInt(req.params.changeOrderId);
      const [order] = await db.select().from(changeOrders).where(eq(changeOrders.id, changeOrderId));
      if (!order) {
        return res.status(404).json({ error: "Change order not found" });
      }
      const parsed = insertChangeOrderItemSchema.parse({ ...req.body, changeOrderId });
      const [item] = await db.insert(changeOrderItems).values(parsed).returning();
      res.status(201).json(item);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating change order item:", error);
      res.status(500).json({ error: "Failed to create change order item" });
    }
  });

  app.patch("/api/change-order-items/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(changeOrderItems).where(eq(changeOrderItems.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Change order item not found" });
      }
      const [updated] = await db.update(changeOrderItems).set(req.body).where(eq(changeOrderItems.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating change order item:", error);
      res.status(500).json({ error: "Failed to update change order item" });
    }
  });

  app.delete("/api/change-order-items/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(changeOrderItems).where(eq(changeOrderItems.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Change order item not found" });
      }
      await db.delete(changeOrderItems).where(eq(changeOrderItems.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting change order item:", error);
      res.status(500).json({ error: "Failed to delete change order item" });
    }
  });

  // ----- TASK TEMPLATES CRUD -----
  app.get("/api/task-templates", async (_req, res) => {
    try {
      const templates = await db.select().from(taskTemplates);
      res.json(templates);
    } catch (error) {
      console.error("Error fetching task templates:", error);
      res.status(500).json({ error: "Failed to fetch task templates" });
    }
  });

  app.post("/api/task-templates", async (req, res) => {
    try {
      const parsed = insertTaskTemplateSchema.parse(req.body);
      const [template] = await db.insert(taskTemplates).values(parsed).returning();
      res.status(201).json(template);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating task template:", error);
      res.status(500).json({ error: "Failed to create task template" });
    }
  });

  // ----- DOCUMENT TEMPLATES CRUD -----
  app.get("/api/document-templates", async (_req, res) => {
    try {
      const { documentTemplates } = await import("@shared/schema");
      const templates = await db.select().from(documentTemplates);
      res.json(templates);
    } catch (error) {
      console.error("Error fetching document templates:", error);
      res.status(500).json({ error: "Failed to fetch document templates" });
    }
  });

  app.get("/api/document-templates/:id", async (req, res) => {
    try {
      const { documentTemplates } = await import("@shared/schema");
      const id = parseInt(req.params.id);
      const [template] = await db.select().from(documentTemplates).where(eq(documentTemplates.id, id));
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.json(template);
    } catch (error) {
      console.error("Error fetching document template:", error);
      res.status(500).json({ error: "Failed to fetch document template" });
    }
  });

  app.post("/api/document-templates", async (req, res) => {
    try {
      const { documentTemplates, insertDocumentTemplateSchema } = await import("@shared/schema");
      const parsed = insertDocumentTemplateSchema.parse(req.body);
      
      // If setting as default, unset other defaults for same document type
      if (parsed.isDefault) {
        await db.update(documentTemplates)
          .set({ isDefault: false })
          .where(and(
            eq(documentTemplates.documentType, parsed.documentType),
            eq(documentTemplates.isDefault, true)
          ));
      }
      
      const [template] = await db.insert(documentTemplates).values(parsed).returning();
      res.status(201).json(template);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating document template:", error);
      res.status(500).json({ error: "Failed to create document template" });
    }
  });

  app.patch("/api/document-templates/:id", async (req, res) => {
    try {
      const { documentTemplates, insertDocumentTemplateSchema } = await import("@shared/schema");
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(documentTemplates).where(eq(documentTemplates.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Template not found" });
      }
      
      // Validate request body with partial schema (allows partial updates)
      const updateSchema = insertDocumentTemplateSchema.partial();
      const parsed = updateSchema.parse(req.body);
      
      // Remove immutable fields that should never be updated via PATCH
      const { ...updateData } = parsed;
      delete (updateData as any).id;
      delete (updateData as any).createdAt;
      
      // If setting as default, unset other defaults for same document type
      if (updateData.isDefault === true) {
        await db.update(documentTemplates)
          .set({ isDefault: false })
          .where(and(
            eq(documentTemplates.documentType, existing.documentType),
            eq(documentTemplates.isDefault, true)
          ));
      }
      
      const [updated] = await db.update(documentTemplates)
        .set({ ...updateData, updatedAt: new Date() })
        .where(eq(documentTemplates.id, id))
        .returning();
      res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error updating document template:", error);
      res.status(500).json({ error: "Failed to update document template" });
    }
  });

  app.delete("/api/document-templates/:id", async (req, res) => {
    try {
      const { documentTemplates } = await import("@shared/schema");
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(documentTemplates).where(eq(documentTemplates.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Template not found" });
      }
      await db.delete(documentTemplates).where(eq(documentTemplates.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting document template:", error);
      res.status(500).json({ error: "Failed to delete document template" });
    }
  });

  app.post("/api/document-templates/:id/set-default", async (req, res) => {
    try {
      const { documentTemplates } = await import("@shared/schema");
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(documentTemplates).where(eq(documentTemplates.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Template not found" });
      }
      
      // Unset other defaults for same document type
      await db.update(documentTemplates)
        .set({ isDefault: false })
        .where(and(
          eq(documentTemplates.documentType, existing.documentType),
          eq(documentTemplates.isDefault, true)
        ));
      
      // Set this one as default
      const [updated] = await db.update(documentTemplates)
        .set({ isDefault: true, updatedAt: new Date() })
        .where(eq(documentTemplates.id, id))
        .returning();
      res.json(updated);
    } catch (error) {
      console.error("Error setting default document template:", error);
      res.status(500).json({ error: "Failed to set default document template" });
    }
  });

  // Sample PDF generation for document templates
  app.post("/api/document-templates/sample-pdf", async (req, res) => {
    try {
      const { companyBranding } = await import("@shared/schema");
      const PDFDocument = require('pdfkit');
      
      const templateData = req.body;
      const [branding] = await db.select().from(companyBranding).limit(1);
      
      const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
      const chunks: Buffer[] = [];
      
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => {
        const pdfBuffer = Buffer.concat(chunks);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="sample-${templateData.documentType || 'document'}.pdf"`);
        res.send(pdfBuffer);
      });
      doc.on('error', (err: Error) => {
        console.error("PDF generation error:", err);
        res.status(500).json({ error: "Failed to generate PDF" });
      });
      
      const margin = 50;
      const pageWidth = doc.page.width;
      const contentWidth = pageWidth - margin * 2;
      let y = 50;
      
      // Header with logo placeholder
      if (templateData.showLogo) {
        const primaryColor = templateData.primaryColor || '#3b82f6';
        const rgb = { 
          r: parseInt(primaryColor.slice(1, 3), 16), 
          g: parseInt(primaryColor.slice(3, 5), 16), 
          b: parseInt(primaryColor.slice(5, 7), 16) 
        };
        
        if (branding?.logoUrl) {
          try {
            const https = await import('https');
            const logoResponse = await new Promise<Buffer>((resolve, reject) => {
              https.get(branding.logoUrl!, (resp) => {
                const chunks: Buffer[] = [];
                resp.on('data', (chunk: Buffer) => chunks.push(chunk));
                resp.on('end', () => resolve(Buffer.concat(chunks)));
                resp.on('error', reject);
              }).on('error', reject);
            });
            doc.image(logoResponse, margin, y, { fit: [80, 50], align: 'center' });
          } catch {
            doc.roundedRect(margin, y, 80, 50, 4).fill(`rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`);
            doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(10);
            doc.text('LOGO', margin, y + 18, { width: 80, align: 'center' });
          }
        } else {
          doc.roundedRect(margin, y, 80, 50, 4).fill(`rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`);
          doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(10);
          doc.text('LOGO', margin, y + 18, { width: 80, align: 'center' });
        }
      }
      
      // Prepared by section
      if (templateData.showPreparedBy) {
        doc.fillColor('#333333').font('Helvetica-Bold').fontSize(11);
        doc.text(templateData.preparedByName || 'Daniel Fredericks', margin, y + 70);
        y += 85;
        doc.fillColor('#666666').font('Helvetica').fontSize(10);
        doc.text(templateData.preparedByOrganization || branding?.companyName || 'DPS Plastering PTY LTD', margin, y);
        y += 14;
        doc.text(templateData.preparedByPhone || branding?.phone || '0407724161', margin, y);
        y += 14;
        doc.text(templateData.preparedByEmail || branding?.email || 'daniel@dpsplastering.com.au', margin, y);
        y += 30;
      } else {
        y += 70;
      }
      
      // Line items table
      if (templateData.showLineItems) {
        doc.moveTo(margin, y).lineTo(pageWidth - margin, y).stroke('#e5e7eb');
        y += 15;
        
        const colWidths = { item: 200, qty: 80, price: 100, amount: 100 };
        let x = margin;
        
        doc.fillColor('#666666').font('Helvetica').fontSize(10);
        doc.text('Item', x, y);
        if (templateData.showQuantities) {
          doc.text('Qty', x + colWidths.item, y, { width: colWidths.qty, align: 'right' });
        }
        if (templateData.showUnitPrices) {
          doc.text('Price', x + colWidths.item + colWidths.qty, y, { width: colWidths.price, align: 'right' });
        }
        if (templateData.showAmounts) {
          doc.text('Amount', x + colWidths.item + colWidths.qty + colWidths.price, y, { width: colWidths.amount, align: 'right' });
        }
        y += 20;
        
        // Sample items
        doc.fillColor('#333333');
        doc.text('Sample Item 1', x, y);
        if (templateData.showQuantities) doc.text('2', x + colWidths.item, y, { width: colWidths.qty, align: 'right' });
        if (templateData.showUnitPrices) doc.text('$50.00', x + colWidths.item + colWidths.qty, y, { width: colWidths.price, align: 'right' });
        if (templateData.showAmounts) doc.text('$100.00', x + colWidths.item + colWidths.qty + colWidths.price, y, { width: colWidths.amount, align: 'right' });
        y += 18;
        
        doc.text('Sample Item 2', x, y);
        if (templateData.showQuantities) doc.text('1', x + colWidths.item, y, { width: colWidths.qty, align: 'right' });
        if (templateData.showUnitPrices) doc.text('$75.00', x + colWidths.item + colWidths.qty, y, { width: colWidths.price, align: 'right' });
        if (templateData.showAmounts) doc.text('$75.00', x + colWidths.item + colWidths.qty + colWidths.price, y, { width: colWidths.amount, align: 'right' });
        y += 30;
      }
      
      // Payment terms with paragraph breaks
      if (templateData.paymentTermsText) {
        doc.fillColor('#666666').font('Helvetica').fontSize(9);
        const paragraphs = templateData.paymentTermsText.split(/\n\n+/);
        for (const para of paragraphs) {
          if (para.trim()) {
            doc.text(para.trim(), margin, y, { width: contentWidth, lineGap: 2 });
            y += doc.heightOfString(para.trim(), { width: contentWidth }) + 10;
          }
        }
        y += 10;
      }
      
      // Footer/Terms & Conditions with paragraph breaks
      if (templateData.footerHtml) {
        doc.fillColor('#666666').font('Helvetica').fontSize(8);
        const paragraphs = templateData.footerHtml.split(/\n\n+/);
        for (const para of paragraphs) {
          if (para.trim()) {
            // Handle section headers (lines starting with *)
            const lines = para.trim().split('\n');
            for (const line of lines) {
              if (line.startsWith('*') && line.endsWith('*')) {
                doc.font('Helvetica-Bold').text(line.replace(/^\*|\*$/g, ''), margin, y, { width: contentWidth });
                y += 12;
                doc.font('Helvetica');
              } else {
                doc.text(line, margin, y, { width: contentWidth, lineGap: 1 });
                y += doc.heightOfString(line, { width: contentWidth }) + 2;
              }
            }
            y += 8;
          }
        }
      }
      
      // Page numbers
      if (templateData.showPageNumbers) {
        const pageCount = doc.bufferedPageRange().count;
        for (let i = 0; i < pageCount; i++) {
          doc.switchToPage(i);
          doc.fillColor('#999999').font('Helvetica').fontSize(9);
          doc.text(`Page ${i + 1} of ${pageCount}`, margin, doc.page.height - 35, { 
            width: contentWidth, 
            align: 'center' 
          });
        }
      }
      
      doc.end();
    } catch (error) {
      console.error("Error generating sample PDF:", error);
      res.status(500).json({ error: "Failed to generate sample PDF" });
    }
  });

  // ----- TASKS CRUD -----
  app.get("/api/jobs/:jobId/tasks", async (req, res) => {
    try {
      const { jobId } = req.params;
      const jobTasks = await db.select().from(tasks).where(eq(tasks.jobId, jobId));
      res.json(jobTasks);
    } catch (error) {
      console.error("Error fetching tasks:", error);
      res.status(500).json({ error: "Failed to fetch tasks" });
    }
  });

  app.post("/api/jobs/:jobId/tasks", async (req, res) => {
    try {
      const { jobId } = req.params;
      const parsed = insertTaskSchema.parse({ ...req.body, jobId });
      const [task] = await db.insert(tasks).values(parsed).returning();
      res.status(201).json(task);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating task:", error);
      res.status(500).json({ error: "Failed to create task" });
    }
  });

  app.patch("/api/tasks/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(tasks).where(eq(tasks.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Task not found" });
      }
      const [updated] = await db.update(tasks).set({ ...req.body, updatedAt: new Date() }).where(eq(tasks.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating task:", error);
      res.status(500).json({ error: "Failed to update task" });
    }
  });

  // ----- JOB MESSAGES CRUD -----
  app.get("/api/jobs/:jobId/messages", async (req, res) => {
    try {
      const { jobId } = req.params;
      const messages = await db.select().from(jobMessages).where(eq(jobMessages.jobId, jobId));
      res.json(messages);
    } catch (error) {
      console.error("Error fetching job messages:", error);
      res.status(500).json({ error: "Failed to fetch job messages" });
    }
  });

  app.post("/api/jobs/:jobId/messages", async (req, res) => {
    try {
      const { jobId } = req.params;
      const parsed = insertJobMessageSchema.parse({ ...req.body, jobId });
      const [message] = await db.insert(jobMessages).values(parsed).returning();
      res.status(201).json(message);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating job message:", error);
      res.status(500).json({ error: "Failed to create job message" });
    }
  });

  // ----- MESSAGE THREADS API -----
  
  // GET /api/message-threads - List all threads the current user can access, grouped by job
  app.get("/api/message-threads", async (req, res) => {
    try {
      const allThreads = await db.select({
        thread: messageThreads,
        job: {
          id: jobtreadJobs.id,
          jobtreadId: jobtreadJobs.jobtreadId,
          name: jobtreadJobs.name,
          number: jobtreadJobs.number,
          address: jobtreadJobs.address,
        }
      })
      .from(messageThreads)
      .leftJoin(jobtreadJobs, eq(messageThreads.jobId, jobtreadJobs.jobtreadId))
      .orderBy(sql`${messageThreads.lastMessageAt} DESC NULLS LAST`);

      // Group threads by job
      const groupedByJob: Record<string, { job: any; threads: any[] }> = {};
      
      for (const row of allThreads) {
        const jobKey = row.thread.jobId || 'unknown';
        if (!groupedByJob[jobKey]) {
          groupedByJob[jobKey] = {
            job: row.job || { jobtreadId: row.thread.jobId, name: row.thread.jobId || 'Unknown' },
            threads: []
          };
        }
        
        // Get unread count (messages after lastMessageAt for the user - simplified as 0 for now)
        const unreadCount = 0;
        
        groupedByJob[jobKey].threads.push({
          ...row.thread,
          unreadCount
        });
      }

      res.json(Object.values(groupedByJob));
    } catch (error) {
      console.error("Error fetching message threads:", error);
      res.status(500).json({ error: "Failed to fetch message threads" });
    }
  });

  // GET /api/message-threads/:threadId - Get a specific thread with messages
  app.get("/api/message-threads/:threadId", async (req, res) => {
    try {
      const threadId = parseInt(req.params.threadId);
      if (isNaN(threadId)) {
        return res.status(400).json({ error: "Invalid thread ID" });
      }

      // Fetch the thread
      const [thread] = await db.select().from(messageThreads).where(eq(messageThreads.id, threadId));
      if (!thread) {
        return res.status(404).json({ error: "Thread not found" });
      }

      // Fetch job info
      const [job] = thread.jobId 
        ? await db.select().from(jobtreadJobs).where(eq(jobtreadJobs.jobtreadId, thread.jobId))
        : [undefined];

      // Fetch messages in this thread
      const messages = await db.select()
        .from(jobMessages)
        .where(eq(jobMessages.threadId, threadId))
        .orderBy(jobMessages.createdAt);

      res.json({
        thread,
        job: job || { jobtreadId: thread.jobId, name: thread.jobId },
        messages
      });
    } catch (error) {
      console.error("Error fetching thread:", error);
      res.status(500).json({ error: "Failed to fetch thread" });
    }
  });

  // POST /api/message-threads - Create a new thread
  app.post("/api/message-threads", async (req, res) => {
    try {
      const { threadType, jobId, purchaseOrderId, workOrderId, vendorId, vendorName, contactId, contactName, subject } = req.body;

      // Validate required fields
      if (!jobId) {
        return res.status(400).json({ error: "jobId is required" });
      }
      if (!threadType || !['internal', 'client', 'vendor_po', 'vendor_wo'].includes(threadType)) {
        return res.status(400).json({ error: "Invalid threadType. Must be one of: internal, client, vendor_po, vendor_wo" });
      }

      // Validate type-specific requirements
      if (threadType === 'vendor_po') {
        if (!purchaseOrderId || !vendorId || !vendorName) {
          return res.status(400).json({ error: "vendor_po thread requires purchaseOrderId, vendorId, and vendorName" });
        }
      }
      if (threadType === 'vendor_wo') {
        if (!workOrderId || !vendorId || !vendorName) {
          return res.status(400).json({ error: "vendor_wo thread requires workOrderId, vendorId, and vendorName" });
        }
      }
      if (threadType === 'client') {
        if (!contactId || !contactName) {
          return res.status(400).json({ error: "client thread requires contactId and contactName" });
        }
      }

      // Check if thread already exists for this context
      let existingThread = null;
      if (threadType === 'internal') {
        [existingThread] = await db.select().from(messageThreads)
          .where(and(eq(messageThreads.jobId, jobId), eq(messageThreads.threadType, 'internal')));
      } else if (threadType === 'client' && contactId) {
        [existingThread] = await db.select().from(messageThreads)
          .where(and(
            eq(messageThreads.jobId, jobId),
            eq(messageThreads.threadType, 'client'),
            eq(messageThreads.contactId, contactId)
          ));
      } else if (threadType === 'vendor_po' && purchaseOrderId) {
        [existingThread] = await db.select().from(messageThreads)
          .where(and(
            eq(messageThreads.jobId, jobId),
            eq(messageThreads.threadType, 'vendor_po'),
            eq(messageThreads.purchaseOrderId, purchaseOrderId)
          ));
      } else if (threadType === 'vendor_wo' && workOrderId) {
        [existingThread] = await db.select().from(messageThreads)
          .where(and(
            eq(messageThreads.jobId, jobId),
            eq(messageThreads.threadType, 'vendor_wo'),
            eq(messageThreads.workOrderId, workOrderId)
          ));
      }

      if (existingThread) {
        return res.json(existingThread);
      }

      // Create the thread
      const parsed = insertMessageThreadSchema.parse({
        jobId,
        threadType,
        purchaseOrderId: purchaseOrderId || null,
        workOrderId: workOrderId || null,
        vendorId: vendorId || null,
        vendorName: vendorName || null,
        contactId: contactId || null,
        contactName: contactName || null,
        subject: subject || null,
      });

      const [newThread] = await db.insert(messageThreads).values(parsed).returning();
      res.status(201).json(newThread);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating message thread:", error);
      res.status(500).json({ error: "Failed to create message thread" });
    }
  });

  // POST /api/message-threads/:threadId/messages - Post a message to a thread
  app.post("/api/message-threads/:threadId/messages", async (req, res) => {
    try {
      const threadId = parseInt(req.params.threadId);
      if (isNaN(threadId)) {
        return res.status(400).json({ error: "Invalid thread ID" });
      }

      // Validate thread exists
      const [thread] = await db.select().from(messageThreads).where(eq(messageThreads.id, threadId));
      if (!thread) {
        return res.status(404).json({ error: "Thread not found" });
      }

      const { body, postedByType, postedById, postedByName } = req.body;
      
      if (!body || !postedByType || !postedById) {
        return res.status(400).json({ error: "body, postedByType, and postedById are required" });
      }

      // Determine channel based on thread type
      let channel = 'internal';
      if (thread.threadType === 'client') {
        channel = 'client';
      } else if (thread.threadType === 'vendor_po' || thread.threadType === 'vendor_wo') {
        channel = 'vendor';
      }

      // Insert the message
      const parsed = insertJobMessageSchema.parse({
        threadId,
        jobId: thread.jobId,
        channel,
        postedByType,
        postedById,
        postedByName: postedByName || null,
        body,
      });

      const [message] = await db.insert(jobMessages).values(parsed).returning();

      // Update thread's lastMessageAt and lastMessagePreview
      const preview = body.length > 100 ? body.substring(0, 100) + '...' : body;
      await db.update(messageThreads)
        .set({
          lastMessageAt: new Date(),
          lastMessagePreview: preview,
        })
        .where(eq(messageThreads.id, threadId));

      res.status(201).json(message);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error posting message to thread:", error);
      res.status(500).json({ error: "Failed to post message" });
    }
  });

  // POST /api/direct-messages - Send a direct message to one or more recipients
  app.post("/api/direct-messages", async (req, res) => {
    try {
      const { recipients, subject, body, senderType, senderId, senderName } = req.body;
      
      if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
        return res.status(400).json({ error: "At least one recipient is required" });
      }
      
      if (!body || typeof body !== "string" || !body.trim()) {
        return res.status(400).json({ error: "Message body is required" });
      }

      const createdMessages = [];

      for (const recipient of recipients) {
        // Use dedicated direct thread types to distinguish from job-scoped conversations
        let threadType: string;
        let channel: string;
        
        if (recipient.type === "vendor") {
          threadType = "direct_vendor";
          channel = "vendor";
        } else if (recipient.type === "customer") {
          threadType = "direct_customer";
          channel = "client";
        } else {
          threadType = "direct";
          channel = "internal";
        }

        // Check if a direct thread already exists for this recipient
        // Use dedicated directParticipantId column to avoid overloading vendorId
        const participantId = `${recipient.type}:${recipient.id}`;
        
        const existingThreads = await db.select()
          .from(messageThreads)
          .where(
            and(
              eq(messageThreads.threadType, threadType),
              isNull(messageThreads.jobId),
              eq(messageThreads.directParticipantId, participantId)
            )
          )
          .limit(1);

        let thread = existingThreads[0];

        if (!thread) {
          // Create a new thread for this recipient
          const [newThread] = await db.insert(messageThreads).values({
            jobId: null,
            threadType,
            subject: subject || `Direct message with ${recipient.name}`,
            contactName: recipient.name,
            directParticipantId: participantId, // Store composite ID: "type:id"
            vendorName: recipient.type === "vendor" ? recipient.name : null,
          }).returning();
          thread = newThread;
        }

        // Insert the message
        const preview = body.length > 100 ? body.substring(0, 100) + '...' : body;
        const [message] = await db.insert(jobMessages).values({
          threadId: thread.id,
          jobId: null,
          channel,
          postedByType: senderType || "user",
          postedById: senderId || "system",
          postedByName: senderName || null,
          body,
        }).returning();

        // Update thread's lastMessageAt and lastMessagePreview
        await db.update(messageThreads)
          .set({
            lastMessageAt: new Date(),
            lastMessagePreview: preview,
          })
          .where(eq(messageThreads.id, thread.id));

        createdMessages.push({ thread, message });
      }

      await storage.createActivityEvent({
        eventType: "message_sent",
        title: `Message sent`,
        description: `Sent to ${recipients.length} recipient${recipients.length !== 1 ? "s" : ""}`,
        iconType: "send",
        colorHint: "primary",
      });

      res.status(201).json({ 
        success: true, 
        messageCount: createdMessages.length,
        messages: createdMessages 
      });
    } catch (error) {
      console.error("Error sending direct message:", error);
      res.status(500).json({ error: "Failed to send direct message" });
    }
  });

  // GET /api/jobs/:jobId/threads - Get all threads for a specific job
  app.get("/api/jobs/:jobId/threads", async (req, res) => {
    try {
      const { jobId } = req.params;

      // Fetch all threads for this job
      const threads = await db.select()
        .from(messageThreads)
        .where(eq(messageThreads.jobId, jobId))
        .orderBy(sql`${messageThreads.lastMessageAt} DESC NULLS LAST`);

      // Categorize threads
      const internalThread = threads.find(t => t.threadType === 'internal') || null;
      const clientThread = threads.find(t => t.threadType === 'client') || null;
      const vendorThreads = threads.filter(t => t.threadType === 'vendor_po' || t.threadType === 'vendor_wo');

      res.json({
        internalThread,
        clientThread,
        vendorThreads,
        allThreads: threads
      });
    } catch (error) {
      console.error("Error fetching job threads:", error);
      res.status(500).json({ error: "Failed to fetch job threads" });
    }
  });

  // GET /api/jobs/:jobId/quote - Get or create quote for a job
  app.get("/api/jobs/:jobId/quote", async (req, res) => {
    try {
      const { jobId } = req.params;
      let quote = await storage.getQuoteByJobId(jobId);
      if (!quote) {
        const job = await storage.getJobById(jobId);
        quote = await storage.createQuote({
          quoteNumber: `Q-${Date.now().toString(36).toUpperCase()}`,
          customerName: job?.customerName || "Unknown Customer",
          jobId,
          jobName: job?.name || "",
          title: `Quote for ${job?.name || "Job"}`,
          status: "draft",
        });
      }
      res.json(quote);
    } catch (error) {
      console.error("Error getting/creating job quote:", error);
      res.status(500).json({ error: "Failed to get/create quote" });
    }
  });

  // ----- JOB FILES CRUD -----
  app.get("/api/jobs/:jobId/files", async (req, res) => {
    try {
      const { jobId } = req.params;
      const { category } = req.query;
      
      let files;
      if (category && typeof category === 'string') {
        files = await db.select().from(jobFiles).where(
          and(eq(jobFiles.jobId, jobId), eq(jobFiles.category, category))
        );
      } else {
        files = await db.select().from(jobFiles).where(eq(jobFiles.jobId, jobId));
      }
      
      // Generate signed URLs for all files
      const filesWithUrls = await Promise.all(files.map(async (file) => {
        try {
          if (file.storageKey) {
            const signedUrl = await getAttachmentDownloadUrl(file.storageKey, 3600);
            return { ...file, filePath: signedUrl };
          }
          return { ...file, filePath: null };
        } catch (err) {
          console.error(`Error generating signed URL for file ${file.id}:`, err);
          return { ...file, filePath: null };
        }
      }));
      
      res.json(filesWithUrls);
    } catch (error) {
      console.error("Error fetching job files:", error);
      res.status(500).json({ error: "Failed to fetch job files" });
    }
  });

  // GET /api/jobs/:jobId/bills - Get approved bills (processedEmails) linked to this job
  app.get("/api/jobs/:jobId/bills", async (req, res) => {
    try {
      const { jobId } = req.params;
      
      // Get approved processedEmails where jobId matches
      const bills = await db.select({
        id: processedEmails.id,
        vendorName: processedEmails.vendorName,
        invoiceNumber: processedEmails.invoiceNumber,
        invoiceDate: processedEmails.invoiceDate,
        total: processedEmails.total,
        attachmentPath: processedEmails.attachmentPath,
        attachmentName: processedEmails.attachmentName,
        createdAt: processedEmails.createdAt,
      })
      .from(processedEmails)
      .where(
        and(
          eq(processedEmails.jobId, jobId),
          eq(processedEmails.status, 'approved')
        )
      )
      .orderBy(desc(processedEmails.createdAt));
      
      // Get allocation totals for each bill
      const billsWithAllocations = await Promise.all(bills.map(async (bill) => {
        try {
          const allocationResult = await db.select({
            totalAllocated: sql<number>`COALESCE(SUM(${processedEmailAllocations.amount}), 0)`
          })
          .from(processedEmailAllocations)
          .where(eq(processedEmailAllocations.processedEmailId, bill.id));
          
          const allocatedAmount = Number(allocationResult[0]?.totalAllocated) || 0;
          const unallocatedAmount = (bill.total || 0) - allocatedAmount;
          
          let attachmentUrl = null;
          if (bill.attachmentPath) {
            attachmentUrl = await getAttachmentDownloadUrl(bill.attachmentPath, 3600);
          }
          
          return { 
            ...bill, 
            attachmentUrl,
            allocatedAmount,
            unallocatedAmount,
          };
        } catch (err) {
          console.error(`Error processing bill ${bill.id}:`, err);
          return { 
            ...bill, 
            attachmentUrl: null,
            allocatedAmount: 0,
            unallocatedAmount: bill.total || 0,
          };
        }
      }));
      
      res.json(billsWithAllocations);
    } catch (error) {
      console.error("Error fetching job bills:", error);
      res.status(500).json({ error: "Failed to fetch job bills" });
    }
  });

  app.post("/api/jobs/:jobId/files", upload.single('file'), async (req, res) => {
    try {
      const { jobId } = req.params;
      
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }
      
      const file = req.file;
      const { category, visibility, uploadedByUserId, uploadedByVendorUserId } = req.body;
      
      const objectStorageService = new ObjectStorageService();
      const privateDir = objectStorageService.getPrivateObjectDir();
      const timestamp = Date.now();
      const sanitizedName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
      const objectName = `job-files/${jobId}/${timestamp}_${sanitizedName}`;
      const fullPath = `${privateDir}/${objectName}`;
      
      const pathParts = fullPath.split('/').filter(Boolean);
      const bucketName = pathParts[0];
      const objectPath = pathParts.slice(1).join('/');
      
      const bucket = objectStorageClient.bucket(bucketName);
      const storageFile = bucket.file(objectPath);
      await storageFile.save(file.buffer, {
        contentType: file.mimetype,
        metadata: {
          originalName: file.originalname,
          uploadedAt: new Date().toISOString(),
          jobId: jobId,
          category: category || 'documents',
        },
      });
      
      const storagePath = `/objects/${objectName}`;
      console.log(`Uploaded job file to: ${storagePath}`);
      
      const parsed = insertJobFileSchema.parse({
        jobId,
        category: category || 'documents',
        storageKey: storagePath,
        filename: file.originalname,
        mimeType: file.mimetype,
        visibility: visibility || 'internal',
        uploadedByUserId: uploadedByUserId || null,
        uploadedByVendorUserId: uploadedByVendorUserId ? parseInt(uploadedByVendorUserId) : null,
      });
      
      const [jobFile] = await db.insert(jobFiles).values(parsed).returning();
      
      await storage.createAuditLog({
        eventType: "job_file_uploaded",
        payload: { jobFileId: jobFile.id, jobId, fileName: file.originalname, storagePath },
      });
      
      res.status(201).json(jobFile);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error uploading job file:", error);
      res.status(500).json({ error: "Failed to upload job file" });
    }
  });

  app.delete("/api/job-files/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid file ID" });
      }
      
      const [existing] = await db.select().from(jobFiles).where(eq(jobFiles.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Job file not found" });
      }
      
      if (existing.storageKey) {
        try {
          const objectStorageService = new ObjectStorageService();
          const privateDir = objectStorageService.getPrivateObjectDir();
          const objectName = existing.storageKey.replace('/objects/', '');
          const fullPath = `${privateDir}/${objectName}`;
          
          const pathParts = fullPath.split('/').filter(Boolean);
          const bucketName = pathParts[0];
          const objectPath = pathParts.slice(1).join('/');
          
          const bucket = objectStorageClient.bucket(bucketName);
          const storageFile = bucket.file(objectPath);
          await storageFile.delete();
          console.log(`Deleted job file from storage: ${existing.storageKey}`);
        } catch (storageError) {
          console.error("Error deleting file from object storage:", storageError);
        }
      }
      
      await db.delete(jobFiles).where(eq(jobFiles.id, id));
      
      await storage.createAuditLog({
        eventType: "job_file_deleted",
        payload: { jobFileId: id, jobId: existing.jobId, fileName: existing.filename },
      });
      
      res.json({ success: true, message: "File deleted successfully" });
    } catch (error) {
      console.error("Error deleting job file:", error);
      res.status(500).json({ error: "Failed to delete job file" });
    }
  });

  // ----- ALL FILES (Global view) -----
  app.get("/api/files", async (req, res) => {
    try {
      const allFiles = await db.select().from(jobFiles);
      res.json(allFiles);
    } catch (error) {
      console.error("Error fetching all files:", error);
      res.status(500).json({ error: "Failed to fetch files" });
    }
  });

  // Get download URL for a specific job file
  app.get("/api/job-files/:id/download", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid file ID" });
      }
      
      const [file] = await db.select().from(jobFiles).where(eq(jobFiles.id, id));
      
      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }
      
      if (!file.storageKey) {
        return res.status(404).json({ error: "File has no storage key" });
      }
      
      const downloadUrl = await getAttachmentDownloadUrl(file.storageKey, 3600);
      res.json({ url: downloadUrl, fileName: file.filename, contentType: file.mimeType });
    } catch (error) {
      console.error("Error getting job file download URL:", error);
      res.status(500).json({ error: "Failed to get download URL" });
    }
  });

  // ----- INVOICE ATTACHMENTS -----
  app.get("/api/invoice-attachments", requireFinancialAccess, async (req, res) => {
    try {
      const attachments = await db.select().from(invoiceAttachments);
      res.json(attachments);
    } catch (error) {
      console.error("Error fetching invoice attachments:", error);
      res.status(500).json({ error: "Failed to fetch invoice attachments" });
    }
  });

  // Get download URL for a specific invoice attachment
  app.get("/api/invoice-attachments/:id/download", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid attachment ID" });
      }
      
      const [attachment] = await db.select().from(invoiceAttachments).where(eq(invoiceAttachments.id, id));
      
      if (!attachment) {
        return res.status(404).json({ error: "Attachment not found" });
      }
      
      if (!attachment.filePath) {
        return res.status(404).json({ error: "Attachment has no storage path" });
      }
      
      const downloadUrl = await getAttachmentDownloadUrl(attachment.filePath, 3600);
      res.json({ url: downloadUrl, fileName: attachment.fileName, contentType: attachment.fileType });
    } catch (error) {
      console.error("Error getting invoice attachment download URL:", error);
      res.status(500).json({ error: "Failed to get download URL" });
    }
  });

  // ----- FILE FOLDERS (General file organization) -----
  app.get("/api/folders", async (req, res) => {
    try {
      const folders = await db.select().from(fileFolders).orderBy(fileFolders.name);
      res.json(folders);
    } catch (error) {
      console.error("Error fetching folders:", error);
      res.status(500).json({ error: "Failed to fetch folders" });
    }
  });

  app.post("/api/folders", async (req, res) => {
    try {
      const parsed = insertFileFolderSchema.parse(req.body);
      const [folder] = await db.insert(fileFolders).values(parsed).returning();
      res.status(201).json(folder);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating folder:", error);
      res.status(500).json({ error: "Failed to create folder" });
    }
  });

  app.delete("/api/folders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await db.delete(fileFolders).where(eq(fileFolders.id, id));
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting folder:", error);
      res.status(500).json({ error: "Failed to delete folder" });
    }
  });

  // ----- GENERAL FILES (Not tied to jobs) -----
  app.get("/api/general-files", async (req, res) => {
    try {
      const files = await db.select().from(generalFiles).orderBy(generalFiles.createdAt);
      
      // Add download URLs for each file
      const filesWithUrls = await Promise.all(files.map(async (file) => {
        let downloadUrl: string | null = null;
        if (file.storageKey) {
          try {
            downloadUrl = await getAttachmentDownloadUrl(file.storageKey, 3600);
          } catch (err) {
            console.error(`Failed to get download URL for file ${file.id}:`, err);
          }
        }
        return { ...file, downloadUrl };
      }));
      
      res.json(filesWithUrls);
    } catch (error) {
      console.error("Error fetching general files:", error);
      res.status(500).json({ error: "Failed to fetch general files" });
    }
  });

  // Get download URL for a specific general file
  app.get("/api/general-files/:id/download", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [file] = await db.select().from(generalFiles).where(eq(generalFiles.id, id));
      
      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }
      
      if (!file.storageKey) {
        return res.status(404).json({ error: "File has no storage key" });
      }
      
      const downloadUrl = await getAttachmentDownloadUrl(file.storageKey, 3600);
      res.json({ url: downloadUrl, fileName: file.name, contentType: file.mimeType });
    } catch (error) {
      console.error("Error getting file download URL:", error);
      res.status(500).json({ error: "Failed to get download URL" });
    }
  });

  app.post("/api/general-files", attachmentUpload.single('file'), async (req, res) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: "No file provided" });
      }

      const folderId = req.body.folderId ? parseInt(req.body.folderId) : null;
      const tags = req.body.tags ? JSON.parse(req.body.tags) : [];
      const userId = req.body.userId || null;

      // Upload to object storage using existing pattern
      const base64Content = file.buffer.toString('base64');
      const result = await saveEmailAttachment({
        name: file.originalname,
        contentType: file.mimetype || 'application/octet-stream',
        contentBytes: base64Content,
      });

      const parsed = insertGeneralFileSchema.parse({
        name: file.originalname,
        storageKey: result.objectPath,
        mimeType: file.mimetype,
        size: file.size,
        folderId: folderId,
        tags: tags,
        uploadedByUserId: userId,
      });

      const [generalFile] = await db.insert(generalFiles).values(parsed).returning();

      res.status(201).json(generalFile);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error uploading general file:", error);
      res.status(500).json({ error: "Failed to upload file" });
    }
  });

  app.delete("/api/general-files/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(generalFiles).where(eq(generalFiles.id, id));
      
      if (!existing) {
        return res.status(404).json({ error: "File not found" });
      }

      // Delete from object storage using existing pattern (skip if deletion fails)
      try {
        const storageService = new ObjectStorageService();
        const objectFile = await storageService.getObjectEntityFile(existing.storageKey);
        await objectFile.delete();
      } catch (storageError) {
        console.error("Error deleting from storage:", storageError);
      }

      await db.delete(generalFiles).where(eq(generalFiles.id, id));
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting general file:", error);
      res.status(500).json({ error: "Failed to delete file" });
    }
  });

  // ----- MILESTONES CRUD -----
  app.get("/api/jobs/:jobId/milestones", async (req, res) => {
    try {
      const { jobId } = req.params;
      const jobMilestones = await db.select().from(scheduleMilestones).where(eq(scheduleMilestones.jobId, jobId));
      res.json(jobMilestones);
    } catch (error) {
      console.error("Error fetching milestones:", error);
      res.status(500).json({ error: "Failed to fetch milestones" });
    }
  });

  app.post("/api/jobs/:jobId/milestones", async (req, res) => {
    try {
      const { jobId } = req.params;
      const parsed = insertScheduleMilestoneSchema.parse({ ...req.body, jobId });
      const [milestone] = await db.insert(scheduleMilestones).values(parsed).returning();
      res.status(201).json(milestone);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating milestone:", error);
      res.status(500).json({ error: "Failed to create milestone" });
    }
  });

  app.patch("/api/milestones/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(scheduleMilestones).where(eq(scheduleMilestones.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Milestone not found" });
      }
      const [updated] = await db.update(scheduleMilestones).set(req.body).where(eq(scheduleMilestones.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating milestone:", error);
      res.status(500).json({ error: "Failed to update milestone" });
    }
  });

  // ----- APPROVALS CRUD -----
  app.get("/api/approvals", async (req, res) => {
    try {
      const { entityType, entityId } = req.query;
      let query = db.select().from(approvals);
      if (entityType && entityId) {
        const allApprovals = await query;
        const filtered = allApprovals.filter(a => 
          a.entityType === entityType && a.entityId === parseInt(entityId as string)
        );
        return res.json(filtered);
      } else if (entityType) {
        const allApprovals = await query;
        const filtered = allApprovals.filter(a => a.entityType === entityType);
        return res.json(filtered);
      }
      const allApprovals = await query;
      res.json(allApprovals);
    } catch (error) {
      console.error("Error fetching approvals:", error);
      res.status(500).json({ error: "Failed to fetch approvals" });
    }
  });

  app.post("/api/approvals", async (req, res) => {
    try {
      const parsed = insertApprovalSchema.parse(req.body);
      const [approval] = await db.insert(approvals).values(parsed).returning();
      res.status(201).json(approval);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating approval:", error);
      res.status(500).json({ error: "Failed to create approval" });
    }
  });

  app.patch("/api/approvals/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(approvals).where(eq(approvals.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Approval not found" });
      }
      const updateData: any = { ...req.body };
      if (req.body.status === "approved" || req.body.status === "rejected") {
        updateData.signedAt = new Date();
      }
      const [updated] = await db.update(approvals).set(updateData).where(eq(approvals.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating approval:", error);
      res.status(500).json({ error: "Failed to update approval" });
    }
  });

  // ============================================
  // PHASE 3 API ROUTES - Vendor Portal, Procurement & Bill Approval
  // ============================================

  // ----- VENDORS (JOBTREAD VENDORS) CRUD -----
  app.get("/api/jobtread/cached-vendors", async (req, res) => {
    try {
      const vendors = await storage.getCachedJobtreadVendors();
      res.json(vendors);
    } catch (error) {
      console.error("Error fetching cached vendors:", error);
      res.status(500).json({ error: "Failed to fetch vendors" });
    }
  });

  app.post("/api/jobtread/cached-vendors", async (req, res) => {
    try {
      const vendorData = {
        jobtreadId: req.body.jobtreadId || `manual-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        name: req.body.name,
        email: req.body.email || null,
        phone: req.body.phone || null,
        vendorType: req.body.vendorType || 'no_value',
        abn: req.body.abn || null,
        address: req.body.address || null,
        notes: req.body.notes || null,
        tasksCompleted: 0,
        tasksTotal: 0,
        lastFetchedAt: new Date(),
      };
      const vendor = await storage.upsertJobtreadVendor(vendorData);
      res.status(201).json(vendor);
    } catch (error) {
      console.error("Error creating vendor:", error);
      res.status(500).json({ error: "Failed to create vendor" });
    }
  });

  app.patch("/api/jobtread/cached-vendors/:jobtreadId", async (req, res) => {
    try {
      const { jobtreadId } = req.params;
      const vendors = await storage.getCachedJobtreadVendors();
      const existing = vendors.find(v => v.jobtreadId === jobtreadId);
      if (!existing) {
        return res.status(404).json({ error: "Vendor not found" });
      }
      const updatedData = {
        ...existing,
        ...req.body,
        jobtreadId: existing.jobtreadId, // Don't allow changing jobtreadId
        lastFetchedAt: new Date(),
      };
      const vendor = await storage.upsertJobtreadVendor(updatedData);
      res.json(vendor);
    } catch (error) {
      console.error("Error updating vendor:", error);
      res.status(500).json({ error: "Failed to update vendor" });
    }
  });

  app.patch("/api/vendors/:vendorId/type", async (req, res) => {
    try {
      const { vendorId } = req.params;
      const { vendorType } = req.body;
      const vendors = await storage.getCachedJobtreadVendors();
      const existing = vendors.find(v => v.jobtreadId === vendorId);
      if (!existing) {
        return res.status(404).json({ error: "Vendor not found" });
      }
      const vendor = await storage.upsertJobtreadVendor({
        ...existing,
        vendorType,
        lastFetchedAt: new Date(),
      });
      res.json(vendor);
    } catch (error) {
      console.error("Error updating vendor type:", error);
      res.status(500).json({ error: "Failed to update vendor type" });
    }
  });

  app.delete("/api/jobtread/cached-vendors/:jobtreadId", async (req, res) => {
    try {
      const { jobtreadId } = req.params;
      await db.delete(jobtreadVendors).where(eq(jobtreadVendors.jobtreadId, jobtreadId));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting vendor:", error);
      res.status(500).json({ error: "Failed to delete vendor" });
    }
  });

  app.post("/api/jobtread/sync-vendors", async (req, res) => {
    // This is a no-op for now since we're managing vendors locally
    // In a real integration, this would sync with an external system
    res.json({ success: true, message: "Vendors synced successfully" });
  });

  // ----- VENDOR USERS CRUD -----
  app.get("/api/vendor-users", requireFinancialAccess, async (req, res) => {
    try {
      const { vendorId } = req.query;
      if (vendorId) {
        const users = await db.select().from(vendorUsers).where(eq(vendorUsers.vendorId, vendorId as string));
        return res.json(users);
      }
      const users = await db.select().from(vendorUsers);
      res.json(users);
    } catch (error) {
      console.error("Error fetching vendor users:", error);
      res.status(500).json({ error: "Failed to fetch vendor users" });
    }
  });

  app.get("/api/vendor-users/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [user] = await db.select().from(vendorUsers).where(eq(vendorUsers.id, id));
      if (!user) {
        return res.status(404).json({ error: "Vendor user not found" });
      }
      res.json(user);
    } catch (error) {
      console.error("Error fetching vendor user:", error);
      res.status(500).json({ error: "Failed to fetch vendor user" });
    }
  });

  app.post("/api/vendor-users", requireFinancialAccess, async (req, res) => {
    try {
      const parsed = insertVendorUserSchema.parse(req.body);
      const [user] = await db.insert(vendorUsers).values(parsed).returning();
      res.status(201).json(user);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating vendor user:", error);
      res.status(500).json({ error: "Failed to create vendor user" });
    }
  });

  app.patch("/api/vendor-users/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(vendorUsers).where(eq(vendorUsers.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Vendor user not found" });
      }
      const [updated] = await db.update(vendorUsers).set(req.body).where(eq(vendorUsers.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating vendor user:", error);
      res.status(500).json({ error: "Failed to update vendor user" });
    }
  });

  app.delete("/api/vendor-users/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(vendorUsers).where(eq(vendorUsers.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Vendor user not found" });
      }
      await db.delete(vendorUsers).where(eq(vendorUsers.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting vendor user:", error);
      res.status(500).json({ error: "Failed to delete vendor user" });
    }
  });

  // ----- JOB VENDOR ACCESS CRUD -----
  app.get("/api/jobs/:jobId/vendor-access", async (req, res) => {
    try {
      const { jobId } = req.params;
      const access = await db.select().from(jobVendorAccess).where(eq(jobVendorAccess.jobId, jobId));
      res.json(access);
    } catch (error) {
      console.error("Error fetching job vendor access:", error);
      res.status(500).json({ error: "Failed to fetch job vendor access" });
    }
  });

  app.get("/api/vendors/:vendorId/job-access", requireFinancialAccess, async (req, res) => {
    try {
      const { vendorId } = req.params;
      const access = await db.select().from(jobVendorAccess).where(eq(jobVendorAccess.vendorId, vendorId));
      res.json(access);
    } catch (error) {
      console.error("Error fetching vendor job access:", error);
      res.status(500).json({ error: "Failed to fetch vendor job access" });
    }
  });

  app.post("/api/jobs/:jobId/vendor-access", async (req, res) => {
    try {
      const { jobId } = req.params;
      const parsed = insertJobVendorAccessSchema.parse({ ...req.body, jobId });
      const [access] = await db.insert(jobVendorAccess).values(parsed).returning();
      res.status(201).json(access);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating job vendor access:", error);
      res.status(500).json({ error: "Failed to create job vendor access" });
    }
  });

  app.patch("/api/job-vendor-access/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(jobVendorAccess).where(eq(jobVendorAccess.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Job vendor access not found" });
      }
      const [updated] = await db.update(jobVendorAccess).set(req.body).where(eq(jobVendorAccess.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating job vendor access:", error);
      res.status(500).json({ error: "Failed to update job vendor access" });
    }
  });

  app.delete("/api/job-vendor-access/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(jobVendorAccess).where(eq(jobVendorAccess.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Job vendor access not found" });
      }
      const [updated] = await db.update(jobVendorAccess).set({ disabledAt: new Date() }).where(eq(jobVendorAccess.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error revoking job vendor access:", error);
      res.status(500).json({ error: "Failed to revoke job vendor access" });
    }
  });

  // ----- WORK ORDERS CRUD -----
  app.get("/api/jobs/:jobId/work-orders", async (req, res) => {
    try {
      const { jobId } = req.params;
      const orders = await db.select().from(workOrders).where(eq(workOrders.jobId, jobId));
      res.json(orders);
    } catch (error) {
      console.error("Error fetching work orders:", error);
      res.status(500).json({ error: "Failed to fetch work orders" });
    }
  });

  app.get("/api/vendors/:vendorId/work-orders", requireFinancialAccess, async (req, res) => {
    try {
      const { vendorId } = req.params;
      const orders = await db.select().from(workOrders).where(eq(workOrders.vendorId, vendorId));
      res.json(orders);
    } catch (error) {
      console.error("Error fetching vendor work orders:", error);
      res.status(500).json({ error: "Failed to fetch vendor work orders" });
    }
  });

  app.get("/api/work-orders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [order] = await db.select().from(workOrders).where(eq(workOrders.id, id));
      if (!order) {
        return res.status(404).json({ error: "Work order not found" });
      }
      res.json(order);
    } catch (error) {
      console.error("Error fetching work order:", error);
      res.status(500).json({ error: "Failed to fetch work order" });
    }
  });

  app.post("/api/jobs/:jobId/work-orders", async (req, res) => {
    try {
      const { jobId } = req.params;
      const parsed = insertWorkOrderSchema.parse({ ...req.body, jobId });
      const [order] = await db.insert(workOrders).values(parsed).returning();
      res.status(201).json(order);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating work order:", error);
      res.status(500).json({ error: "Failed to create work order" });
    }
  });

  app.patch("/api/work-orders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(workOrders).where(eq(workOrders.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Work order not found" });
      }
      const [updated] = await db.update(workOrders).set({ ...req.body, updatedAt: new Date() }).where(eq(workOrders.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating work order:", error);
      res.status(500).json({ error: "Failed to update work order" });
    }
  });

  app.post("/api/work-orders/:id/send", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(workOrders).where(eq(workOrders.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Work order not found" });
      }
      const [updated] = await db.update(workOrders).set({ status: "sent", updatedAt: new Date() }).where(eq(workOrders.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error sending work order:", error);
      res.status(500).json({ error: "Failed to send work order" });
    }
  });

  // ----- PURCHASE ORDERS CRUD (Phase 3 additions) -----
  app.get("/api/jobs/:jobId/purchase-orders", async (req, res) => {
    try {
      const { jobId } = req.params;
      const orders = await db.select().from(purchaseOrders).where(eq(purchaseOrders.jobId, jobId));
      res.json(orders);
    } catch (error) {
      console.error("Error fetching purchase orders:", error);
      res.status(500).json({ error: "Failed to fetch purchase orders" });
    }
  });

  app.get("/api/vendors/:vendorId/purchase-orders", requireFinancialAccess, async (req, res) => {
    try {
      const { vendorId } = req.params;
      const orders = await db.select().from(purchaseOrders).where(eq(purchaseOrders.vendorId, vendorId));
      res.json(orders);
    } catch (error) {
      console.error("Error fetching vendor purchase orders:", error);
      res.status(500).json({ error: "Failed to fetch vendor purchase orders" });
    }
  });

  app.get("/api/purchase-orders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [order] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, id));
      if (!order) {
        return res.status(404).json({ error: "Purchase order not found" });
      }
      const items = await db.select().from(poItems).where(eq(poItems.purchaseOrderId, id));
      res.json({ ...order, items });
    } catch (error) {
      console.error("Error fetching purchase order:", error);
      res.status(500).json({ error: "Failed to fetch purchase order" });
    }
  });

  app.post("/api/jobs/:jobId/purchase-orders", async (req, res) => {
    try {
      const { jobId } = req.params;
      // Generate PO number if not provided
      const poNumber = req.body.poNumber || `PO-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
      const parsed = insertPurchaseOrderSchema.parse({ ...req.body, jobId, poNumber });
      const [order] = await db.insert(purchaseOrders).values(parsed as any).returning();
      res.status(201).json(order);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating purchase order:", error);
      res.status(500).json({ error: "Failed to create purchase order" });
    }
  });

  app.patch("/api/purchase-orders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Purchase order not found" });
      }
      if (existing.status !== "draft") {
        return res.status(400).json({ error: "Can only update purchase orders in draft status" });
      }
      const [updated] = await db.update(purchaseOrders).set({ ...req.body, updatedAt: new Date() }).where(eq(purchaseOrders.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating purchase order:", error);
      res.status(500).json({ error: "Failed to update purchase order" });
    }
  });

  app.post("/api/purchase-orders/:id/send", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Purchase order not found" });
      }
      const [updated] = await db.update(purchaseOrders).set({ 
        status: "sent", 
        sentAt: new Date(),
        issueDate: new Date(),
        updatedAt: new Date() 
      }).where(eq(purchaseOrders.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error sending purchase order:", error);
      res.status(500).json({ error: "Failed to send purchase order" });
    }
  });

  // ----- PO ITEMS CRUD -----
  app.get("/api/purchase-orders/:poId/items", async (req, res) => {
    try {
      const poId = parseInt(req.params.poId);
      const items = await db.select().from(poItems).where(eq(poItems.purchaseOrderId, poId));
      res.json(items);
    } catch (error) {
      console.error("Error fetching PO items:", error);
      res.status(500).json({ error: "Failed to fetch PO items" });
    }
  });

  app.post("/api/purchase-orders/:poId/items", async (req, res) => {
    try {
      const poId = parseInt(req.params.poId);
      const [po] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, poId));
      if (!po) {
        return res.status(404).json({ error: "Purchase order not found" });
      }
      if (po.status !== "draft") {
        return res.status(400).json({ error: "Can only add items to purchase orders in draft status" });
      }
      const parsed = insertPoItemSchema.parse({ ...req.body, purchaseOrderId: poId });
      const [item] = await db.insert(poItems).values(parsed).returning();
      res.status(201).json(item);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating PO item:", error);
      res.status(500).json({ error: "Failed to create PO item" });
    }
  });

  app.patch("/api/po-items/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(poItems).where(eq(poItems.id, id));
      if (!existing) {
        return res.status(404).json({ error: "PO item not found" });
      }
      const [updated] = await db.update(poItems).set(req.body).where(eq(poItems.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating PO item:", error);
      res.status(500).json({ error: "Failed to update PO item" });
    }
  });

  app.delete("/api/po-items/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(poItems).where(eq(poItems.id, id));
      if (!existing) {
        return res.status(404).json({ error: "PO item not found" });
      }
      await db.delete(poItems).where(eq(poItems.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting PO item:", error);
      res.status(500).json({ error: "Failed to delete PO item" });
    }
  });

  // ----- VENDOR BILLS CRUD -----
  app.get("/api/jobs/:jobId/vendor-bills", requireFinancialAccess, async (req, res) => {
    try {
      const { jobId } = req.params;
      const bills = await db.select().from(vendorBills).where(eq(vendorBills.jobId, jobId));
      res.json(bills);
    } catch (error) {
      console.error("Error fetching vendor bills:", error);
      res.status(500).json({ error: "Failed to fetch vendor bills" });
    }
  });

  app.get("/api/vendors/:vendorId/vendor-bills", requireFinancialAccess, async (req, res) => {
    try {
      const { vendorId } = req.params;
      const bills = await db.select().from(vendorBills).where(eq(vendorBills.vendorId, vendorId));
      res.json(bills);
    } catch (error) {
      console.error("Error fetching vendor bills:", error);
      res.status(500).json({ error: "Failed to fetch vendor bills" });
    }
  });

  app.get("/api/vendor-bills/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [bill] = await db.select().from(vendorBills).where(eq(vendorBills.id, id));
      if (!bill) {
        return res.status(404).json({ error: "Vendor bill not found" });
      }
      const items = await db.select().from(vendorBillItems).where(eq(vendorBillItems.vendorBillId, id));
      res.json({ ...bill, items });
    } catch (error) {
      console.error("Error fetching vendor bill:", error);
      res.status(500).json({ error: "Failed to fetch vendor bill" });
    }
  });

  app.post("/api/vendor-bills", requireFinancialAccess, async (req, res) => {
    try {
      const parsed = insertVendorBillSchema.parse(req.body);
      const [bill] = await db.insert(vendorBills).values(parsed).returning();
      emitVendorBillUpdate("created", bill);
      res.status(201).json(bill);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating vendor bill:", error);
      res.status(500).json({ error: "Failed to create vendor bill" });
    }
  });

  app.patch("/api/vendor-bills/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(vendorBills).where(eq(vendorBills.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Vendor bill not found" });
      }
      if (existing.status !== "submitted") {
        return res.status(400).json({ error: "Can only update vendor bills in submitted status" });
      }
      const [updated] = await db.update(vendorBills).set({ ...req.body, updatedAt: new Date() }).where(eq(vendorBills.id, id)).returning();
      emitVendorBillUpdate("updated", updated);
      res.json(updated);
    } catch (error) {
      console.error("Error updating vendor bill:", error);
      res.status(500).json({ error: "Failed to update vendor bill" });
    }
  });

  app.post("/api/vendor-bills/:id/approve", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(vendorBills).where(eq(vendorBills.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Vendor bill not found" });
      }
      const items = await db.select().from(vendorBillItems).where(eq(vendorBillItems.vendorBillId, id));
      const unmappedItems = items.filter(item => !item.sourceType || !item.sourceId);
      if (unmappedItems.length > 0) {
        return res.status(400).json({ 
          error: "Cannot approve bill: all items must be mapped to a budget item or change order item",
          unmappedCount: unmappedItems.length
        });
      }
      
      // Validate each item's sourceId references a real, valid source
      const validationErrors: string[] = [];
      for (const item of items) {
        if (item.sourceType === "budget_item") {
          // Verify budget item exists
          const [budgetItem] = await db.select().from(budgetItems).where(eq(budgetItems.id, item.sourceId!));
          if (!budgetItem) {
            validationErrors.push(`Line "${item.description}": budget item ID ${item.sourceId} not found`);
            continue;
          }
          // Verify the parent budget is locked
          const [budget] = await db.select().from(budgets).where(eq(budgets.id, budgetItem.budgetId));
          if (!budget || budget.status !== "locked") {
            validationErrors.push(`Line "${item.description}": budget item maps to a draft/unlocked budget`);
          }
        } else if (item.sourceType === "change_order_item") {
          // Verify change order item exists
          const [coItem] = await db.select().from(changeOrderItems).where(eq(changeOrderItems.id, item.sourceId!));
          if (!coItem) {
            validationErrors.push(`Line "${item.description}": change order item ID ${item.sourceId} not found`);
            continue;
          }
          // Verify the parent change order is approved
          const [co] = await db.select().from(changeOrders).where(eq(changeOrders.id, coItem.changeOrderId));
          if (!co || co.status !== "approved") {
            validationErrors.push(`Line "${item.description}": change order item maps to a non-approved change order`);
          }
        } else {
          validationErrors.push(`Line "${item.description}": invalid sourceType "${item.sourceType}"`);
        }
      }
      
      if (validationErrors.length > 0) {
        return res.status(400).json({
          error: "Cannot approve bill: cost allocation validation failed",
          validationErrors
        });
      }
      
      const { approvedByUserId } = req.body;
      const [updated] = await db.update(vendorBills).set({ 
        status: "approved", 
        approvedAt: new Date(),
        approvedByUserId: approvedByUserId || null,
        updatedAt: new Date() 
      }).where(eq(vendorBills.id, id)).returning();
      emitVendorBillUpdate("approved", updated);
      res.json(updated);
    } catch (error) {
      console.error("Error approving vendor bill:", error);
      res.status(500).json({ error: "Failed to approve vendor bill" });
    }
  });

  app.post("/api/vendor-bills/:id/reject", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(vendorBills).where(eq(vendorBills.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Vendor bill not found" });
      }
      const [updated] = await db.update(vendorBills).set({ 
        status: "rejected", 
        updatedAt: new Date() 
      }).where(eq(vendorBills.id, id)).returning();
      emitVendorBillUpdate("rejected", updated);
      res.json(updated);
    } catch (error) {
      console.error("Error rejecting vendor bill:", error);
      res.status(500).json({ error: "Failed to reject vendor bill" });
    }
  });

  // ----- VENDOR BILL ITEMS CRUD -----
  app.get("/api/vendor-bills/:billId/items", requireFinancialAccess, async (req, res) => {
    try {
      const billId = parseInt(req.params.billId);
      const items = await db.select().from(vendorBillItems).where(eq(vendorBillItems.vendorBillId, billId));
      res.json(items);
    } catch (error) {
      console.error("Error fetching vendor bill items:", error);
      res.status(500).json({ error: "Failed to fetch vendor bill items" });
    }
  });

  app.post("/api/vendor-bills/:billId/items", requireFinancialAccess, async (req, res) => {
    try {
      const billId = parseInt(req.params.billId);
      const [bill] = await db.select().from(vendorBills).where(eq(vendorBills.id, billId));
      if (!bill) {
        return res.status(404).json({ error: "Vendor bill not found" });
      }
      if (!req.body.sourceType || !req.body.sourceId) {
        return res.status(400).json({ error: "sourceType and sourceId are required for vendor bill items" });
      }
      const parsed = insertVendorBillItemSchema.parse({ ...req.body, vendorBillId: billId });
      const [item] = await db.insert(vendorBillItems).values(parsed).returning();
      res.status(201).json(item);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating vendor bill item:", error);
      res.status(500).json({ error: "Failed to create vendor bill item" });
    }
  });

  app.patch("/api/vendor-bill-items/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(vendorBillItems).where(eq(vendorBillItems.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Vendor bill item not found" });
      }
      const [updated] = await db.update(vendorBillItems).set(req.body).where(eq(vendorBillItems.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating vendor bill item:", error);
      res.status(500).json({ error: "Failed to update vendor bill item" });
    }
  });

  app.delete("/api/vendor-bill-items/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(vendorBillItems).where(eq(vendorBillItems.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Vendor bill item not found" });
      }
      await db.delete(vendorBillItems).where(eq(vendorBillItems.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting vendor bill item:", error);
      res.status(500).json({ error: "Failed to delete vendor bill item" });
    }
  });

  // ----- VENDOR COMPLIANCE DOCS CRUD -----
  app.get("/api/vendors/:vendorId/compliance-docs", requireFinancialAccess, async (req, res) => {
    try {
      const { vendorId } = req.params;
      const docs = await db.select().from(vendorComplianceDocs).where(eq(vendorComplianceDocs.vendorId, vendorId));
      res.json(docs);
    } catch (error) {
      console.error("Error fetching vendor compliance docs:", error);
      res.status(500).json({ error: "Failed to fetch vendor compliance docs" });
    }
  });

  app.post("/api/vendors/:vendorId/compliance-docs", requireFinancialAccess, async (req, res) => {
    try {
      const { vendorId } = req.params;
      const parsed = insertVendorComplianceDocSchema.parse({ ...req.body, vendorId });
      const [doc] = await db.insert(vendorComplianceDocs).values(parsed).returning();
      res.status(201).json(doc);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating vendor compliance doc:", error);
      res.status(500).json({ error: "Failed to create vendor compliance doc" });
    }
  });

  app.patch("/api/vendor-compliance-docs/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(vendorComplianceDocs).where(eq(vendorComplianceDocs.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Vendor compliance doc not found" });
      }
      const [updated] = await db.update(vendorComplianceDocs).set(req.body).where(eq(vendorComplianceDocs.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating vendor compliance doc:", error);
      res.status(500).json({ error: "Failed to update vendor compliance doc" });
    }
  });

  app.delete("/api/vendor-compliance-docs/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(vendorComplianceDocs).where(eq(vendorComplianceDocs.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Vendor compliance doc not found" });
      }
      await db.delete(vendorComplianceDocs).where(eq(vendorComplianceDocs.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting vendor compliance doc:", error);
      res.status(500).json({ error: "Failed to delete vendor compliance doc" });
    }
  });

  // ============================================
  // PHASE 4 API ROUTES - Vendor Payments, Client Invoices & Payments
  // ============================================

  // ----- VENDOR PAYMENTS CRUD -----
  // Get all vendor payments
  app.get("/api/vendor-payments", requireFinancialAccess, async (req, res) => {
    try {
      const paymentsList = await db.select().from(vendorPayments);
      res.json(paymentsList);
    } catch (error) {
      console.error("Error fetching all vendor payments:", error);
      res.status(500).json({ error: "Failed to fetch vendor payments" });
    }
  });

  app.get("/api/vendors/:vendorId/payments", requireFinancialAccess, async (req, res) => {
    try {
      const { vendorId } = req.params;
      const paymentsList = await db.select().from(vendorPayments).where(eq(vendorPayments.vendorId, vendorId));
      
      // Enhance each payment with allocations, bill numbers, and remittances
      const enhancedPayments = await Promise.all(paymentsList.map(async (payment) => {
        // Get allocations for this payment
        const allocations = await db.select().from(vendorPaymentAllocations)
          .where(eq(vendorPaymentAllocations.vendorPaymentId, payment.id));
        
        // Get bill details for each allocation
        const billsWithAllocations = await Promise.all(allocations.map(async (allocation) => {
          const [bill] = await db.select().from(vendorBills)
            .where(eq(vendorBills.id, allocation.vendorBillId));
          return {
            billId: bill?.id,
            billNumber: bill?.billNumber || 'Unknown',
            amountApplied: allocation.amountApplied,
          };
        }));
        
        // Get remittances for this payment
        const remittancesList = await db.select().from(vendorRemittances)
          .where(eq(vendorRemittances.vendorPaymentId, payment.id));
        
        // Extract bill numbers array for backward compatibility
        const billNumbers = billsWithAllocations.map(b => b.billNumber);
        
        return {
          id: payment.id,
          paymentDate: payment.paymentDate,
          amountTotal: payment.amountTotal,
          method: payment.method,
          paymentReference: payment.paymentReference,
          status: payment.status,
          billNumbers,
          allocations: billsWithAllocations,
          remittances: remittancesList.map(r => ({
            id: r.id,
            sentAt: r.sentAt,
            sentVia: r.sentVia,
            recipientEmail: r.recipientEmail,
            pdfFilePath: r.pdfFilePath,
          })),
        };
      }));
      
      res.json(enhancedPayments);
    } catch (error) {
      console.error("Error fetching vendor payments:", error);
      res.status(500).json({ error: "Failed to fetch vendor payments" });
    }
  });

  // Remittance PDF download endpoint - generates signed URL for object storage
  app.get("/api/remittances/:id/download", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [remittance] = await db.select().from(vendorRemittances)
        .where(eq(vendorRemittances.id, id));
      
      if (!remittance) {
        return res.status(404).json({ error: "Remittance not found" });
      }
      
      if (!remittance.pdfFilePath) {
        return res.status(404).json({ error: "No PDF file available for this remittance" });
      }
      
      // If it's an object storage path, generate signed URL
      if (remittance.pdfFilePath.startsWith('gs://') || remittance.pdfFilePath.includes('.private/')) {
        // Parse the path to get bucket and object name
        const pathParts = remittance.pdfFilePath.replace('gs://', '').split('/');
        const bucketName = pathParts[0];
        const objectName = pathParts.slice(1).join('/');
        const file = objectStorageClient.bucket(bucketName).file(objectName);
        const [signedUrl] = await file.getSignedUrl({
          version: 'v4',
          action: 'read',
          expires: Date.now() + 3600 * 1000, // 1 hour
        });
        return res.json({ url: signedUrl, filename: `remittance-${id}.pdf` });
      }
      
      // For local files, return the direct path
      res.json({ url: remittance.pdfFilePath, filename: `remittance-${id}.pdf` });
    } catch (error) {
      console.error("Error getting remittance download URL:", error);
      res.status(500).json({ error: "Failed to get remittance download URL" });
    }
  });

  app.get("/api/vendor-payments/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [payment] = await db.select().from(vendorPayments).where(eq(vendorPayments.id, id));
      if (!payment) {
        return res.status(404).json({ error: "Vendor payment not found" });
      }
      const allocations = await db.select().from(vendorPaymentAllocations).where(eq(vendorPaymentAllocations.vendorPaymentId, id));
      res.json({ ...payment, allocations });
    } catch (error) {
      console.error("Error fetching vendor payment:", error);
      res.status(500).json({ error: "Failed to fetch vendor payment" });
    }
  });

  app.post("/api/vendor-payments", requireFinancialAccess, async (req, res) => {
    try {
      const { selectedBillIds, deductions, ...paymentData } = req.body;
      
      // Convert paymentDate string to Date if needed
      const body = {
        ...paymentData,
        paymentDate: paymentData.paymentDate ? new Date(paymentData.paymentDate) : undefined,
      };
      
      // Server-side validation and calculation if bills are selected
      if (selectedBillIds && Array.isArray(selectedBillIds) && selectedBillIds.length > 0) {
        const allBills = await storage.getJobtreadVendorBills();
        const selectedBills = allBills.filter(bill => selectedBillIds.includes(bill.id));
        
        // Calculate total of selected bills
        const billsTotal = selectedBills.reduce((sum, bill) => sum + (bill.total || 0), 0);
        
        // Calculate total deductions
        let totalDeductions = deductions && Array.isArray(deductions) 
          ? deductions.reduce((sum: number, d: { amount: number }) => sum + (d.amount || 0), 0)
          : 0;
        
        // Cap deductions at invoice total to prevent negative amounts
        if (totalDeductions > billsTotal) {
          totalDeductions = billsTotal;
        }
        
        // Recompute expected payment amount server-side
        const expectedAmount = Math.max(0, billsTotal - totalDeductions);
        
        // Override the amountTotal with server-computed value for consistency
        body.amountTotal = Math.round(expectedAmount * 100) / 100;
      }
      
      const parsed = insertVendorPaymentSchema.parse(body);
      const [payment] = await db.insert(vendorPayments).values(parsed).returning();
      
      // Auto-create allocations from selected bill IDs
      if (selectedBillIds && Array.isArray(selectedBillIds) && selectedBillIds.length > 0) {
        const allBills = await storage.getJobtreadVendorBills();
        const selectedBills = allBills.filter(bill => selectedBillIds.includes(bill.id));
        
        // Calculate total of selected bills
        const billsTotal = selectedBills.reduce((sum, bill) => sum + (bill.total || 0), 0);
        
        // Calculate total deductions (capped at billsTotal)
        let totalDeductionsForAlloc = deductions && Array.isArray(deductions) 
          ? deductions.reduce((sum: number, d: { amount: number }) => sum + (d.amount || 0), 0)
          : 0;
        if (totalDeductionsForAlloc > billsTotal) {
          totalDeductionsForAlloc = billsTotal;
        }
        
        // Skip allocations if payment amount would be zero
        if (payment.amountTotal > 0) {
          // Calculate pro-rata factor if deductions exist (allocations should sum to payment amount)
          const proRataFactor = billsTotal > 0 && totalDeductionsForAlloc > 0 
            ? Math.max(0, (billsTotal - totalDeductionsForAlloc) / billsTotal)
            : 1;
          
          // Track allocation sum for rounding reconciliation
          let allocationSum = 0;
          const allocationsToCreate: { vendorPaymentId: number; vendorBillId: number; amountApplied: number }[] = [];
          
          for (const bill of selectedBills) {
            const billAmount = bill.total || 0;
            const allocatedAmount = Math.round(billAmount * proRataFactor * 100) / 100;
            allocationSum += allocatedAmount;
            allocationsToCreate.push({
              vendorPaymentId: payment.id,
              vendorBillId: bill.id,
              amountApplied: allocatedAmount,
            });
          }
          
          // Reconcile rounding differences on the last allocation
          const roundingDiff = Math.round((payment.amountTotal - allocationSum) * 100) / 100;
          if (Math.abs(roundingDiff) > 0 && allocationsToCreate.length > 0) {
            allocationsToCreate[allocationsToCreate.length - 1].amountApplied += roundingDiff;
          }
          
          // Insert all allocations
          for (const allocation of allocationsToCreate) {
            await db.insert(vendorPaymentAllocations).values(allocation);
          }
        }
      }
      
      res.status(201).json(payment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating vendor payment:", error);
      res.status(500).json({ error: "Failed to create vendor payment" });
    }
  });

  app.patch("/api/vendor-payments/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(vendorPayments).where(eq(vendorPayments.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Vendor payment not found" });
      }
      if (existing.status !== "draft") {
        return res.status(400).json({ error: "Can only update vendor payments in draft status" });
      }
      const [updated] = await db.update(vendorPayments).set(req.body).where(eq(vendorPayments.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating vendor payment:", error);
      res.status(500).json({ error: "Failed to update vendor payment" });
    }
  });

  app.post("/api/vendor-payments/:id/post", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(vendorPayments).where(eq(vendorPayments.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Vendor payment not found" });
      }
      if (existing.status !== "draft") {
        return res.status(400).json({ error: "Can only post vendor payments in draft status" });
      }
      
      // Get all allocations for this payment
      const allocations = await db.select().from(vendorPaymentAllocations).where(eq(vendorPaymentAllocations.vendorPaymentId, id));
      
      // For each allocation, check if the bill is fully paid and update status
      for (const allocation of allocations) {
        const [bill] = await db.select().from(vendorBills).where(eq(vendorBills.id, allocation.vendorBillId));
        if (bill) {
          // Get all allocations for this bill
          const billAllocations = await db.select().from(vendorPaymentAllocations).where(eq(vendorPaymentAllocations.vendorBillId, bill.id));
          const totalPaid = billAllocations.reduce((sum, a) => sum + (a.amountApplied || 0), 0);
          
          // If total paid equals or exceeds bill total, mark as paid
          if (totalPaid >= (bill.total || 0)) {
            await db.update(vendorBills).set({ status: "paid" }).where(eq(vendorBills.id, bill.id));
          }
        }
      }
      
      const [updated] = await db.update(vendorPayments).set({ status: "posted" }).where(eq(vendorPayments.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error posting vendor payment:", error);
      res.status(500).json({ error: "Failed to post vendor payment" });
    }
  });

  app.post("/api/vendor-payments/:id/void", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(vendorPayments).where(eq(vendorPayments.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Vendor payment not found" });
      }
      const [updated] = await db.update(vendorPayments).set({ status: "void" }).where(eq(vendorPayments.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error voiding vendor payment:", error);
      res.status(500).json({ error: "Failed to void vendor payment" });
    }
  });

  // ----- VENDOR PAYMENT ALLOCATIONS CRUD -----
  app.get("/api/vendor-payments/:paymentId/allocations", requireFinancialAccess, async (req, res) => {
    try {
      const paymentId = parseInt(req.params.paymentId);
      const allocations = await db.select().from(vendorPaymentAllocations).where(eq(vendorPaymentAllocations.vendorPaymentId, paymentId));
      res.json(allocations);
    } catch (error) {
      console.error("Error fetching vendor payment allocations:", error);
      res.status(500).json({ error: "Failed to fetch vendor payment allocations" });
    }
  });

  app.post("/api/vendor-payments/:paymentId/allocations", requireFinancialAccess, async (req, res) => {
    try {
      const paymentId = parseInt(req.params.paymentId);
      const [payment] = await db.select().from(vendorPayments).where(eq(vendorPayments.id, paymentId));
      if (!payment) {
        return res.status(404).json({ error: "Vendor payment not found" });
      }
      if (payment.status !== "draft") {
        return res.status(400).json({ error: "Can only add allocations to vendor payments in draft status" });
      }
      
      // Check that amountApplied doesn't exceed bill total
      const { vendorBillId, amountApplied } = req.body;
      const [bill] = await db.select().from(vendorBills).where(eq(vendorBills.id, vendorBillId));
      if (!bill) {
        return res.status(404).json({ error: "Vendor bill not found" });
      }
      
      // Get existing allocations for this bill
      const existingAllocations = await db.select().from(vendorPaymentAllocations).where(eq(vendorPaymentAllocations.vendorBillId, vendorBillId));
      const totalAllocated = existingAllocations.reduce((sum, a) => sum + (a.amountApplied || 0), 0);
      
      if (totalAllocated + amountApplied > (bill.total || 0)) {
        return res.status(400).json({ 
          error: "Amount applied exceeds remaining bill balance",
          billTotal: bill.total,
          alreadyAllocated: totalAllocated,
          remainingBalance: (bill.total || 0) - totalAllocated
        });
      }
      
      const parsed = insertVendorPaymentAllocationSchema.parse({ ...req.body, vendorPaymentId: paymentId });
      const [allocation] = await db.insert(vendorPaymentAllocations).values(parsed).returning();
      res.status(201).json(allocation);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating vendor payment allocation:", error);
      res.status(500).json({ error: "Failed to create vendor payment allocation" });
    }
  });

  app.delete("/api/vendor-payment-allocations/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(vendorPaymentAllocations).where(eq(vendorPaymentAllocations.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Vendor payment allocation not found" });
      }
      
      // Check if the parent payment is still in draft
      const [payment] = await db.select().from(vendorPayments).where(eq(vendorPayments.id, existing.vendorPaymentId));
      if (payment && payment.status !== "draft") {
        return res.status(400).json({ error: "Can only remove allocations from vendor payments in draft status" });
      }
      
      await db.delete(vendorPaymentAllocations).where(eq(vendorPaymentAllocations.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting vendor payment allocation:", error);
      res.status(500).json({ error: "Failed to delete vendor payment allocation" });
    }
  });

  // ----- VENDOR REMITTANCES CRUD -----
  app.get("/api/vendor-payments/:paymentId/remittances", requireFinancialAccess, async (req, res) => {
    try {
      const paymentId = parseInt(req.params.paymentId);
      const remittances = await db.select().from(vendorRemittances).where(eq(vendorRemittances.vendorPaymentId, paymentId));
      res.json(remittances);
    } catch (error) {
      console.error("Error fetching vendor remittances:", error);
      res.status(500).json({ error: "Failed to fetch vendor remittances" });
    }
  });

  app.post("/api/vendor-payments/:paymentId/remittances", requireFinancialAccess, async (req, res) => {
    try {
      const paymentId = parseInt(req.params.paymentId);
      const [payment] = await db.select().from(vendorPayments).where(eq(vendorPayments.id, paymentId));
      if (!payment) {
        return res.status(404).json({ error: "Vendor payment not found" });
      }
      const parsed = insertVendorRemittanceSchema.parse({ ...req.body, vendorPaymentId: paymentId });
      const [remittance] = await db.insert(vendorRemittances).values(parsed).returning();
      res.status(201).json(remittance);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating vendor remittance:", error);
      res.status(500).json({ error: "Failed to create vendor remittance" });
    }
  });

  app.post("/api/vendor-payments/:paymentId/remittances/generate", requireFinancialAccess, async (req, res) => {
    try {
      const paymentId = parseInt(req.params.paymentId);
      if (isNaN(paymentId)) {
        return res.status(400).json({ error: "Invalid payment ID" });
      }

      const [payment] = await db.select().from(vendorPayments).where(eq(vendorPayments.id, paymentId));
      if (!payment) {
        return res.status(404).json({ error: "Vendor payment not found" });
      }

      const [vendor] = await db.select().from(jobtreadVendors).where(eq(jobtreadVendors.jobtreadId, payment.vendorId));
      if (!vendor) {
        return res.status(404).json({ error: "Vendor not found" });
      }

      const allocations = await db.select().from(vendorPaymentAllocations).where(eq(vendorPaymentAllocations.vendorPaymentId, paymentId));
      
      const billIds = allocations.map(a => a.vendorBillId);
      const bills = billIds.length > 0 
        ? await db.select().from(vendorBills).where(
            billIds.length === 1 
              ? eq(vendorBills.id, billIds[0])
              : sql`${vendorBills.id} IN (${sql.join(billIds.map(id => sql`${id}`), sql`, `)})`
          )
        : [];

      const billsData = allocations.map(allocation => {
        const bill = bills.find(b => b.id === allocation.vendorBillId);
        return {
          billNumber: bill?.billNumber || `BILL-${allocation.vendorBillId}`,
          billDate: bill?.receivedAt || null,
          billAmount: bill?.total || 0,
          amountPaid: allocation.amountApplied,
        };
      });
      const branding = await storage.getCompanyBranding();

      const pdfBuffer = await generateRemittancePDF({
        payment,
        vendorName: vendor.name,
        vendorEmail: vendor.email,
        vendorPhone: vendor.phone,
        bills: billsData,
      }, branding);

      const timestamp = Date.now();
      const fileName = `remittances/vendor_payment_${paymentId}_${timestamp}.pdf`;
      
      const privateDir = process.env.PRIVATE_OBJECT_DIR;
      if (!privateDir) {
        return res.status(500).json({ error: "Object storage not configured" });
      }

      const fullPath = `${privateDir}/${fileName}`;
      const pathParts = fullPath.startsWith('/') ? fullPath.slice(1).split('/') : fullPath.split('/');
      const bucketName = pathParts[0];
      const objectName = pathParts.slice(1).join('/');

      const bucket = objectStorageClient.bucket(bucketName);
      const file = bucket.file(objectName);
      
      await file.save(pdfBuffer, {
        contentType: 'application/pdf',
        metadata: {
          paymentId: paymentId.toString(),
          vendorId: payment.vendorId,
          generatedAt: new Date().toISOString(),
        },
      });

      const pdfFilePath = `/objects/${fileName}`;

      const [existingRemittance] = await db.select().from(vendorRemittances).where(eq(vendorRemittances.vendorPaymentId, paymentId));
      
      let remittance;
      if (existingRemittance) {
        [remittance] = await db.update(vendorRemittances)
          .set({ pdfFilePath })
          .where(eq(vendorRemittances.id, existingRemittance.id))
          .returning();
      } else {
        [remittance] = await db.insert(vendorRemittances)
          .values({ vendorPaymentId: paymentId, pdfFilePath })
          .returning();
      }

      res.json({ 
        success: true, 
        remittance,
        pdfPath: pdfFilePath,
      });
    } catch (error) {
      console.error("Error generating remittance PDF:", error);
      res.status(500).json({ error: "Failed to generate remittance PDF" });
    }
  });

  // Send remittance email to vendor
  app.post("/api/vendor-payments/:paymentId/remittances/send-email", requireFinancialAccess, async (req, res) => {
    try {
      const paymentId = parseInt(req.params.paymentId);
      if (isNaN(paymentId)) {
        return res.status(400).json({ error: "Invalid payment ID" });
      }

      // Get the remittance (must exist with PDF)
      const [remittance] = await db.select().from(vendorRemittances).where(eq(vendorRemittances.vendorPaymentId, paymentId));
      if (!remittance) {
        return res.status(404).json({ error: "Remittance not found. Generate the PDF first." });
      }
      if (!remittance.pdfFilePath) {
        return res.status(400).json({ error: "Remittance PDF not generated yet" });
      }

      // Get payment and vendor details
      const [payment] = await db.select().from(vendorPayments).where(eq(vendorPayments.id, paymentId));
      if (!payment) {
        return res.status(404).json({ error: "Vendor payment not found" });
      }

      const [vendor] = await db.select().from(jobtreadVendors).where(eq(jobtreadVendors.jobtreadId, payment.vendorId));
      if (!vendor) {
        return res.status(404).json({ error: "Vendor not found" });
      }

      // Get vendor email - prefer custom email from request, then vendor record
      const recipientEmail = req.body.email || vendor.email;
      if (!recipientEmail) {
        return res.status(400).json({ error: "No email address available for this vendor. Please provide an email address." });
      }

      // Get allocations to list what bills were paid
      const allocations = await db.select().from(vendorPaymentAllocations).where(eq(vendorPaymentAllocations.vendorPaymentId, paymentId));
      const billIds = allocations.map(a => a.vendorBillId);
      const bills = billIds.length > 0 
        ? await db.select().from(vendorBills).where(
            billIds.length === 1 
              ? eq(vendorBills.id, billIds[0])
              : sql`${vendorBills.id} IN (${sql.join(billIds.map(id => sql`${id}`), sql`, `)})`
          )
        : [];

      // Fetch the PDF from object storage
      const privateDir = process.env.PRIVATE_OBJECT_DIR;
      if (!privateDir) {
        return res.status(500).json({ error: "Object storage not configured" });
      }

      const pdfPath = remittance.pdfFilePath.replace('/objects/', '');
      const fullPath = `${privateDir}/${pdfPath}`;
      const pathParts = fullPath.startsWith('/') ? fullPath.slice(1).split('/') : fullPath.split('/');
      const bucketName = pathParts[0];
      const objectName = pathParts.slice(1).join('/');

      const bucket = objectStorageClient.bucket(bucketName);
      const file = bucket.file(objectName);
      const [fileContents] = await file.download();
      const pdfBase64 = fileContents.toString('base64');

      // Build email content
      const billList = bills.map(b => `  - ${b.billNumber}: $${(b.total || 0).toFixed(2)}`).join('\n');
      const totalAmount = payment.amountTotal || 0;
      const paymentRef = payment.paymentReference || `PAY-${payment.id}`;
      const paymentDate = payment.paymentDate ? new Date(payment.paymentDate).toLocaleDateString() : 'N/A';

      const emailBody = `
Dear ${vendor.name},

This email confirms that a payment has been made to you.

Payment Details:
- Reference: ${paymentRef}
- Amount: $${totalAmount.toFixed(2)}
- Date: ${paymentDate}
- Method: ${payment.method || 'Bank Transfer'}

Bills Included in This Payment:
${billList || '  (No bills listed)'}

Please find the attached remittance advice PDF for your records.

If you have any questions about this payment, please don't hesitate to contact us.

Best regards,
Accounts Payable
      `.trim();

      // Send the email
      const result = await outlook.sendEmail({
        to: [recipientEmail],
        subject: `Payment Confirmation - ${paymentRef}`,
        body: emailBody,
        isHtml: false,
        attachments: [{
          name: `Remittance-${paymentRef}.pdf`,
          contentType: 'application/pdf',
          contentBytes: pdfBase64,
        }],
      });

      if (!result.success) {
        return res.status(500).json({ error: result.error || "Failed to send email" });
      }

      // Update remittance with sent status
      const [updatedRemittance] = await db.update(vendorRemittances)
        .set({
          sentAt: new Date(),
          sentVia: 'email',
          recipientEmail: recipientEmail,
        })
        .where(eq(vendorRemittances.id, remittance.id))
        .returning();

      res.json({
        success: true,
        message: `Remittance email sent to ${recipientEmail}`,
        remittance: updatedRemittance,
      });
    } catch (error) {
      console.error("Error sending remittance email:", error);
      res.status(500).json({ error: "Failed to send remittance email" });
    }
  });

  app.patch("/api/vendor-remittances/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(vendorRemittances).where(eq(vendorRemittances.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Vendor remittance not found" });
      }
      const [updated] = await db.update(vendorRemittances).set(req.body).where(eq(vendorRemittances.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating vendor remittance:", error);
      res.status(500).json({ error: "Failed to update vendor remittance" });
    }
  });

  // ----- CLIENT INVOICES CRUD -----
  app.get("/api/jobs/:jobId/invoices", async (req, res) => {
    try {
      const { jobId } = req.params;
      const invoiceList = await db.select().from(invoices).where(eq(invoices.jobId, jobId));
      res.json(invoiceList);
    } catch (error) {
      console.error("Error fetching job invoices:", error);
      res.status(500).json({ error: "Failed to fetch job invoices" });
    }
  });

  app.get("/api/invoices/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [invoice] = await db.select().from(invoices).where(eq(invoices.id, id));
      if (!invoice) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      const items = await db.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, id));
      res.json({ ...invoice, items });
    } catch (error) {
      console.error("Error fetching invoice:", error);
      res.status(500).json({ error: "Failed to fetch invoice" });
    }
  });

  app.post("/api/jobs/:jobId/invoices", async (req, res) => {
    try {
      const { jobId } = req.params;
      const parsed = insertInvoiceSchema.parse({ ...req.body, jobId });
      const [invoice] = await db.insert(invoices).values(parsed).returning();
      res.status(201).json(invoice);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating invoice:", error);
      res.status(500).json({ error: "Failed to create invoice" });
    }
  });

  app.patch("/api/invoices/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(invoices).where(eq(invoices.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      if (existing.status !== "draft") {
        return res.status(400).json({ error: "Can only update invoices in draft status" });
      }
      const [updated] = await db.update(invoices).set({ ...req.body, updatedAt: new Date() }).where(eq(invoices.id, id)).returning();
      emitInvoiceUpdate("updated", updated);
      res.json(updated);
    } catch (error) {
      console.error("Error updating invoice:", error);
      res.status(500).json({ error: "Failed to update invoice" });
    }
  });

  app.post("/api/invoices/:id/send", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(invoices).where(eq(invoices.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      const [updated] = await db.update(invoices).set({ 
        status: "sent", 
        issuedAt: new Date(),
        updatedAt: new Date() 
      }).where(eq(invoices.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error sending invoice:", error);
      res.status(500).json({ error: "Failed to send invoice" });
    }
  });

  app.post("/api/invoices/:id/void", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(invoices).where(eq(invoices.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      const [updated] = await db.update(invoices).set({ 
        status: "void", 
        updatedAt: new Date() 
      }).where(eq(invoices.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error voiding invoice:", error);
      res.status(500).json({ error: "Failed to void invoice" });
    }
  });

  // ----- INVOICE ITEMS CRUD -----
  app.get("/api/invoices/:invoiceId/items", requireFinancialAccess, async (req, res) => {
    try {
      const invoiceId = parseInt(req.params.invoiceId);
      const items = await db.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, invoiceId));
      res.json(items);
    } catch (error) {
      console.error("Error fetching invoice items:", error);
      res.status(500).json({ error: "Failed to fetch invoice items" });
    }
  });

  // Get budget items with invoicing status for invoice creation
  // Returns budget items with their approved price (plannedRevenue) and how much has been invoiced
  app.get("/api/jobs/:jobId/budget-items-for-invoicing", async (req, res) => {
    try {
      const { jobId } = req.params;
      
      // Get the primary/approved budget for this job
      const [budget] = await db.select().from(budgets)
        .where(and(
          eq(budgets.jobId, jobId),
          or(eq(budgets.status, "approved"), eq(budgets.status, "draft"))
        ))
        .orderBy(desc(budgets.createdAt))
        .limit(1);
      
      if (!budget) {
        return res.json({ budgetItems: [], hasApprovedBudget: false });
      }
      
      // Get all budget items for this budget
      const items = await db.select().from(budgetItems)
        .where(eq(budgetItems.budgetId, budget.id));
      
      // Get all invoice items linked to these budget items to calculate invoiced amounts
      const budgetItemIds = items.map(item => item.id);
      const invoicedItems = budgetItemIds.length > 0
        ? await db.select({
            budgetItemId: invoiceItems.budgetItemId,
            totalInvoiced: sql<number>`COALESCE(SUM(${invoiceItems.amount}), 0)`.as('total_invoiced'),
          })
          .from(invoiceItems)
          .innerJoin(invoices, eq(invoiceItems.invoiceId, invoices.id))
          .where(and(
            inArray(invoiceItems.budgetItemId, budgetItemIds),
            ne(invoices.status, 'void') // Exclude voided invoices
          ))
          .groupBy(invoiceItems.budgetItemId)
        : [];
      
      // Create a map of budget item id to invoiced amount
      const invoicedMap = new Map(
        invoicedItems.map(item => [item.budgetItemId, Number(item.totalInvoiced) || 0])
      );
      
      // Build the response with invoicing status
      const budgetItemsWithStatus = items.map(item => {
        const approvedPrice = item.plannedRevenue || 0;
        const invoicedAmount = invoicedMap.get(item.id) || 0;
        const remainingAmount = Math.max(0, approvedPrice - invoicedAmount);
        const invoicedPercent = approvedPrice > 0 ? (invoicedAmount / approvedPrice) * 100 : 0;
        
        return {
          id: item.id,
          budgetId: item.budgetId,
          description: item.description,
          category: item.category,
          quantity: item.quantity,
          unit: item.unit,
          unitCost: item.unitCost,
          unitPrice: item.unitPrice,
          plannedCost: item.plannedCost,
          approvedPrice, // Sell price (plannedRevenue)
          invoicedAmount,
          invoicedPercent: Math.round(invoicedPercent * 100) / 100, // 2 decimal places
          remainingAmount,
          remainingPercent: 100 - (Math.round(invoicedPercent * 100) / 100),
        };
      });
      
      res.json({
        budgetItems: budgetItemsWithStatus,
        budgetId: budget.id,
        budgetStatus: budget.status,
        hasApprovedBudget: budget.status === "approved",
      });
    } catch (error) {
      console.error("Error fetching budget items for invoicing:", error);
      res.status(500).json({ error: "Failed to fetch budget items for invoicing" });
    }
  });

  app.post("/api/invoices/:invoiceId/items", requireFinancialAccess, async (req, res) => {
    try {
      const invoiceId = parseInt(req.params.invoiceId);
      const [invoice] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));
      if (!invoice) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      if (invoice.status !== "draft") {
        return res.status(400).json({ error: "Can only add items to invoices in draft status" });
      }
      const parsed = insertInvoiceItemSchema.parse({ ...req.body, invoiceId });
      const [item] = await db.insert(invoiceItems).values(parsed).returning();
      res.status(201).json(item);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating invoice item:", error);
      res.status(500).json({ error: "Failed to create invoice item" });
    }
  });

  app.patch("/api/invoice-items/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(invoiceItems).where(eq(invoiceItems.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Invoice item not found" });
      }
      const [updated] = await db.update(invoiceItems).set(req.body).where(eq(invoiceItems.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating invoice item:", error);
      res.status(500).json({ error: "Failed to update invoice item" });
    }
  });

  app.delete("/api/invoice-items/:id", requireFinancialAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(invoiceItems).where(eq(invoiceItems.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Invoice item not found" });
      }
      await db.delete(invoiceItems).where(eq(invoiceItems.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting invoice item:", error);
      res.status(500).json({ error: "Failed to delete invoice item" });
    }
  });

  // ----- CLIENT PAYMENTS (RECEIPTING) CRUD -----
  app.get("/api/invoices/:invoiceId/payments", requireFinancialAccess, async (req, res) => {
    try {
      const invoiceId = parseInt(req.params.invoiceId);
      const paymentsList = await db.select().from(payments).where(eq(payments.invoiceId, invoiceId));
      res.json(paymentsList);
    } catch (error) {
      console.error("Error fetching invoice payments:", error);
      res.status(500).json({ error: "Failed to fetch invoice payments" });
    }
  });

  app.get("/api/payments/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [payment] = await db.select().from(payments).where(eq(payments.id, id));
      if (!payment) {
        return res.status(404).json({ error: "Payment not found" });
      }
      res.json(payment);
    } catch (error) {
      console.error("Error fetching payment:", error);
      res.status(500).json({ error: "Failed to fetch payment" });
    }
  });

  app.post("/api/invoices/:invoiceId/payments", requireFinancialAccess, async (req, res) => {
    try {
      const invoiceId = parseInt(req.params.invoiceId);
      const [invoice] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));
      if (!invoice) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      
      const parsed = insertPaymentSchema.parse({ ...req.body, invoiceId });
      const [payment] = await db.insert(payments).values(parsed).returning();
      
      // Check if invoice is fully paid and update status
      const allPayments = await db.select().from(payments).where(eq(payments.invoiceId, invoiceId));
      const totalPaid = allPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
      
      if (totalPaid >= (invoice.total || 0)) {
        await db.update(invoices).set({ status: "paid", updatedAt: new Date() }).where(eq(invoices.id, invoiceId));
      }
      
      res.status(201).json(payment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating payment:", error);
      res.status(500).json({ error: "Failed to create payment" });
    }
  });

  app.patch("/api/payments/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [existing] = await db.select().from(payments).where(eq(payments.id, id));
      if (!existing) {
        return res.status(404).json({ error: "Payment not found" });
      }
      const [updated] = await db.update(payments).set(req.body).where(eq(payments.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating payment:", error);
      res.status(500).json({ error: "Failed to update payment" });
    }
  });

  // ============================================
  // AUTOMATED QUOTING SYSTEM - CATALOG ITEMS
  // ============================================

  app.get("/api/catalog-items", async (req, res) => {
    try {
      const items = await storage.getCatalogItems();
      res.json(items);
    } catch (error) {
      console.error("Error fetching catalog items:", error);
      res.status(500).json({ error: "Failed to fetch catalog items" });
    }
  });

  app.get("/api/catalog-items/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const item = await storage.getCatalogItemById(id);
      if (!item) {
        return res.status(404).json({ error: "Catalog item not found" });
      }
      res.json(item);
    } catch (error) {
      console.error("Error fetching catalog item:", error);
      res.status(500).json({ error: "Failed to fetch catalog item" });
    }
  });

  app.get("/api/catalog-items/category/:category", async (req, res) => {
    try {
      const items = await storage.getCatalogItemsByCategory(req.params.category);
      res.json(items);
    } catch (error) {
      console.error("Error fetching catalog items by category:", error);
      res.status(500).json({ error: "Failed to fetch catalog items" });
    }
  });

  app.post("/api/catalog-items", async (req, res) => {
    try {
      const parsed = insertCatalogItemSchema.parse(req.body);
      const item = await storage.createCatalogItem(parsed);
      res.status(201).json(item);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating catalog item:", error);
      res.status(500).json({ error: "Failed to create catalog item" });
    }
  });

  app.post("/api/catalog-items/bulk", async (req, res) => {
    try {
      const items = z.array(insertCatalogItemSchema).parse(req.body);
      const created = await storage.createCatalogItemsBulk(items);
      res.status(201).json({ created: created.length, items: created });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error bulk creating catalog items:", error);
      res.status(500).json({ error: "Failed to bulk create catalog items" });
    }
  });

  app.patch("/api/catalog-items/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const item = await storage.updateCatalogItem(id, req.body);
      if (!item) {
        return res.status(404).json({ error: "Catalog item not found" });
      }
      res.json(item);
    } catch (error) {
      console.error("Error updating catalog item:", error);
      res.status(500).json({ error: "Failed to update catalog item" });
    }
  });

  app.delete("/api/catalog-items/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteCatalogItem(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting catalog item:", error);
      res.status(500).json({ error: "Failed to delete catalog item" });
    }
  });

  app.delete("/api/catalog-items", async (req, res) => {
    try {
      await storage.clearCatalogItems();
      res.json({ success: true });
    } catch (error) {
      console.error("Error clearing catalog items:", error);
      res.status(500).json({ error: "Failed to clear catalog items" });
    }
  });

  // CSV Upload for Catalog Items
  app.post("/api/catalog-items/upload-csv", csvUpload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }
      
      const csvContent = req.file.buffer.toString('utf-8');
      const lines = csvContent.split('\n').filter(line => line.trim());
      
      if (lines.length < 2) {
        return res.status(400).json({ error: "CSV file must have header row and data" });
      }
      
      // Parse header
      const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
      
      // Parse data rows
      const items = [];
      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
        const row: any = {};
        headers.forEach((h, idx) => {
          row[h] = values[idx] || '';
        });
        
        // Map CSV columns to catalog item fields
        items.push({
          costItemId: row['CostItemId'] || row['cost_item_id'] || null,
          name: row['Name'] || row['name'] || row['Description'] || '',
          description: row['Description'] || row['description'] || null,
          quantityFormula: row['QuantityFormula'] || row['quantity_formula'] || row['Quantity Formula'] || null,
          unit: row['Unit'] || row['unit'] || null,
          unitCost: parseFloat(row['UnitCost'] || row['unit_cost'] || row['Unit Cost'] || '0') || 0,
          unitPrice: parseFloat(row['UnitPrice'] || row['unit_price'] || row['Unit Price'] || '0') || 0,
          costCode: row['CostCode'] || row['cost_code'] || row['Cost Code'] || null,
          costType: row['CostType'] || row['cost_type'] || row['Cost Type'] || null,
          category: row['Category'] || row['category'] || null,
          isTaxable: (row['IsTaxable'] || row['is_taxable'] || 'true').toLowerCase() !== 'false',
          isActive: true,
        });
      }
      
      // Clear existing and insert new
      await storage.clearCatalogItems();
      const created = await storage.createCatalogItemsBulk(items.filter(i => i.name));
      
      res.json({ success: true, imported: created.length, items: created });
    } catch (error) {
      console.error("Error uploading catalog CSV:", error);
      res.status(500).json({ error: "Failed to process CSV file" });
    }
  });

  // ============================================
  // QUOTE TAKEOFF PARAMETERS
  // ============================================

  app.get("/api/quote-takeoff-params", async (req, res) => {
    try {
      const params = await storage.getQuoteTakeoffParams();
      res.json(params);
    } catch (error) {
      console.error("Error fetching quote takeoff params:", error);
      res.status(500).json({ error: "Failed to fetch parameters" });
    }
  });

  app.get("/api/quote-takeoff-params/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const param = await storage.getQuoteTakeoffParamById(id);
      if (!param) {
        return res.status(404).json({ error: "Parameter not found" });
      }
      res.json(param);
    } catch (error) {
      console.error("Error fetching quote takeoff param:", error);
      res.status(500).json({ error: "Failed to fetch parameter" });
    }
  });

  app.post("/api/quote-takeoff-params", async (req, res) => {
    try {
      const parsed = insertQuoteTakeoffParamSchema.parse(req.body);
      const param = await storage.createQuoteTakeoffParam(parsed);
      res.status(201).json(param);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating quote takeoff param:", error);
      res.status(500).json({ error: "Failed to create parameter" });
    }
  });

  app.post("/api/quote-takeoff-params/bulk", async (req, res) => {
    try {
      const params = z.array(insertQuoteTakeoffParamSchema).parse(req.body);
      const created = await storage.createQuoteTakeoffParamsBulk(params);
      res.status(201).json({ created: created.length, params: created });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error bulk creating quote takeoff params:", error);
      res.status(500).json({ error: "Failed to bulk create parameters" });
    }
  });

  app.patch("/api/quote-takeoff-params/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const param = await storage.updateQuoteTakeoffParam(id, req.body);
      if (!param) {
        return res.status(404).json({ error: "Parameter not found" });
      }
      res.json(param);
    } catch (error) {
      console.error("Error updating quote takeoff param:", error);
      res.status(500).json({ error: "Failed to update parameter" });
    }
  });

  app.delete("/api/quote-takeoff-params/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteQuoteTakeoffParam(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting quote takeoff param:", error);
      res.status(500).json({ error: "Failed to delete parameter" });
    }
  });

  app.delete("/api/quote-takeoff-params", async (req, res) => {
    try {
      await storage.clearQuoteTakeoffParams();
      res.json({ success: true });
    } catch (error) {
      console.error("Error clearing quote takeoff params:", error);
      res.status(500).json({ error: "Failed to clear parameters" });
    }
  });

  // CSV Upload for Quote Takeoff Parameters
  app.post("/api/quote-takeoff-params/upload-csv", csvUpload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }
      
      const csvContent = req.file.buffer.toString('utf-8');
      const lines = csvContent.split('\n').filter(line => line.trim());
      
      if (lines.length < 2) {
        return res.status(400).json({ error: "CSV file must have header row and data" });
      }
      
      const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
      
      const params = [];
      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
        const row: any = {};
        headers.forEach((h, idx) => {
          row[h] = values[idx] || '';
        });
        
        params.push({
          name: row['Name'] || row['name'] || row['Parameter'] || '',
          type: row['Type'] || row['type'] || 'number',
          unit: row['Unit'] || row['unit'] || null,
          formula: row['Formula'] || row['formula'] || null,
          options: row['Options'] || row['options'] || null,
          defaultValue: row['DefaultValue'] || row['default_value'] || row['Default'] || null,
          category: row['Category'] || row['category'] || null,
          sortOrder: parseInt(row['SortOrder'] || row['sort_order'] || '0') || 0,
          isActive: true,
        });
      }
      
      await storage.clearQuoteTakeoffParams();
      const created = await storage.createQuoteTakeoffParamsBulk(params.filter(p => p.name));
      
      res.json({ success: true, imported: created.length, params: created });
    } catch (error) {
      console.error("Error uploading parameters CSV:", error);
      res.status(500).json({ error: "Failed to process CSV file" });
    }
  });

  // ============================================
  // QUOTE PARAMETER VALUES
  // ============================================

  app.get("/api/quotes/:quoteId/param-values", async (req, res) => {
    try {
      const quoteId = parseInt(req.params.quoteId);
      const values = await storage.getQuoteParamValues(quoteId);
      res.json(values);
    } catch (error) {
      console.error("Error fetching quote param values:", error);
      res.status(500).json({ error: "Failed to fetch parameter values" });
    }
  });

  app.post("/api/quotes/:quoteId/param-values", async (req, res) => {
    try {
      const quoteId = parseInt(req.params.quoteId);
      const parsed = insertQuoteParamValueSchema.parse({ ...req.body, quoteId });
      const value = await storage.createQuoteParamValue(parsed);
      res.status(201).json(value);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating quote param value:", error);
      res.status(500).json({ error: "Failed to create parameter value" });
    }
  });

  app.post("/api/quotes/:quoteId/param-values/bulk", async (req, res) => {
    try {
      const quoteId = parseInt(req.params.quoteId);
      const values = req.body as { parameterName: string; value: string }[];
      
      // Delete existing values and create new ones
      await storage.deleteQuoteParamValuesByQuote(quoteId);
      
      const created = [];
      for (const v of values) {
        const result = await storage.createQuoteParamValue({
          quoteId,
          parameterName: v.parameterName,
          value: v.value,
        });
        created.push(result);
      }
      
      res.status(201).json({ created: created.length, values: created });
    } catch (error) {
      console.error("Error bulk creating quote param values:", error);
      res.status(500).json({ error: "Failed to save parameter values" });
    }
  });

  app.patch("/api/quote-param-values/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const value = await storage.updateQuoteParamValue(id, req.body);
      if (!value) {
        return res.status(404).json({ error: "Parameter value not found" });
      }
      res.json(value);
    } catch (error) {
      console.error("Error updating quote param value:", error);
      res.status(500).json({ error: "Failed to update parameter value" });
    }
  });

  app.delete("/api/quote-param-values/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteQuoteParamValue(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting quote param value:", error);
      res.status(500).json({ error: "Failed to delete parameter value" });
    }
  });

  // ============================================
  // QUOTE SCOPE SECTIONS
  // ============================================

  app.get("/api/quotes/:quoteId/scope-sections", async (req, res) => {
    try {
      const quoteId = parseInt(req.params.quoteId);
      const sections = await storage.getQuoteScopeSections(quoteId);
      res.json(sections);
    } catch (error) {
      console.error("Error fetching quote scope sections:", error);
      res.status(500).json({ error: "Failed to fetch scope sections" });
    }
  });

  app.post("/api/quotes/:quoteId/scope-sections", async (req, res) => {
    try {
      const quoteId = parseInt(req.params.quoteId);
      const parsed = insertQuoteScopeSectionSchema.parse({ ...req.body, quoteId });
      const section = await storage.createQuoteScopeSection(parsed);
      res.status(201).json(section);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating quote scope section:", error);
      res.status(500).json({ error: "Failed to create scope section" });
    }
  });

  app.patch("/api/quote-scope-sections/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const section = await storage.updateQuoteScopeSection(id, req.body);
      if (!section) {
        return res.status(404).json({ error: "Scope section not found" });
      }
      res.json(section);
    } catch (error) {
      console.error("Error updating quote scope section:", error);
      res.status(500).json({ error: "Failed to update scope section" });
    }
  });

  app.delete("/api/quote-scope-sections/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteQuoteScopeSection(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting quote scope section:", error);
      res.status(500).json({ error: "Failed to delete scope section" });
    }
  });

  // ============================================
  // QUOTE CALCULATION (Formula Evaluation)
  // ============================================

  app.post("/api/quotes/:quoteId/calculate", async (req, res) => {
    try {
      const quoteId = parseInt(req.params.quoteId);
      const { paramValues } = req.body as { paramValues: Record<string, string> };
      
      // Get catalog items with formulas
      const catalog = await storage.getCatalogItems();
      
      // Build parameter map
      const params: Record<string, number> = {};
      for (const [key, val] of Object.entries(paramValues || {})) {
        params[key] = parseFloat(val) || 0;
      }
      
      // Calculate line items from catalog formulas
      const lineItems = [];
      let sortOrder = 0;
      
      for (const item of catalog) {
        if (!item.isActive) continue;
        
        let quantity = 0;
        if (item.quantityFormula) {
          try {
            // Simple formula evaluation using the formula engine
            quantity = evaluateFormula(item.quantityFormula, params);
          } catch (err) {
            console.warn(`Formula error for ${item.name}:`, err);
          }
        }
        
        if (quantity > 0) {
          const amount = quantity * (item.unitPrice || 0);
          lineItems.push({
            quoteId,
            catalogItemId: item.id,
            description: item.name,
            category: item.costType || null,
            groupName: item.category || null,
            quantity,
            unit: item.unit || null,
            unitPrice: item.unitPrice || 0,
            amount,
            formula: item.quantityFormula,
            isManual: false,
            isTaxable: item.isTaxable ?? true,
            sortOrder: sortOrder++,
          });
        }
      }
      
      // Calculate totals
      const subtotal = lineItems.reduce((sum, item) => sum + item.amount, 0);
      const gst = subtotal * 0.1; // 10% GST
      const total = subtotal + gst;
      
      res.json({
        lineItems,
        subtotal,
        gst,
        total,
      });
    } catch (error) {
      console.error("Error calculating quote:", error);
      res.status(500).json({ error: "Failed to calculate quote" });
    }
  });

  // ============================================
  // QUOTES CRUD (Enhanced for automated quoting)
  // ============================================

  app.get("/api/quotes", async (req, res) => {
    try {
      const allQuotes = await storage.getQuotes();
      res.json(allQuotes);
    } catch (error) {
      console.error("Error fetching quotes:", error);
      res.status(500).json({ error: "Failed to fetch quotes" });
    }
  });

  app.get("/api/quotes/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const quote = await storage.getQuoteById(id);
      if (!quote) {
        return res.status(404).json({ error: "Quote not found" });
      }
      
      // Also fetch line items and param values
      const lineItems = await storage.getQuoteLineItems(id);
      const paramValues = await storage.getQuoteParamValues(id);
      const scopeSections = await storage.getQuoteScopeSections(id);
      
      res.json({ ...quote, lineItems, paramValues, scopeSections });
    } catch (error) {
      console.error("Error fetching quote:", error);
      res.status(500).json({ error: "Failed to fetch quote" });
    }
  });

  app.post("/api/quotes", async (req, res) => {
    try {
      const parsed = insertQuoteSchema.parse(req.body);
      const quote = await storage.createQuote(parsed);
      res.status(201).json(quote);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating quote:", error);
      res.status(500).json({ error: "Failed to create quote" });
    }
  });

  app.patch("/api/quotes/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const quote = await storage.updateQuote(id, req.body);
      if (!quote) {
        return res.status(404).json({ error: "Quote not found" });
      }
      res.json(quote);
    } catch (error) {
      console.error("Error updating quote:", error);
      res.status(500).json({ error: "Failed to update quote" });
    }
  });

  app.delete("/api/quotes/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteQuote(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting quote:", error);
      res.status(500).json({ error: "Failed to delete quote" });
    }
  });

  // Save calculated line items to quote
  app.post("/api/quotes/:id/save-line-items", async (req, res) => {
    try {
      const quoteId = parseInt(req.params.id);
      const { lineItems, subtotal, gst, total } = req.body;
      
      // Delete existing line items
      await storage.deleteQuoteLineItemsByQuote(quoteId);
      
      // Create new line items
      const created = [];
      for (const item of lineItems) {
        const result = await storage.createQuoteLineItem({
          quoteId,
          catalogItemId: item.catalogItemId || null,
          description: item.description,
          category: item.category || null,
          groupName: item.groupName || null,
          quantity: item.quantity,
          unit: item.unit || null,
          unitPrice: item.unitPrice,
          amount: item.amount,
          formula: item.formula || null,
          isManual: item.isManual || false,
          isTaxable: item.isTaxable ?? true,
          sortOrder: item.sortOrder || 0,
        });
        created.push(result);
      }
      
      // Update quote totals
      await storage.updateQuote(quoteId, { subtotal, gst, total });
      
      res.json({ success: true, lineItems: created });
    } catch (error) {
      console.error("Error saving quote line items:", error);
      res.status(500).json({ error: "Failed to save line items" });
    }
  });

  // Quote Line Items CRUD
  app.get("/api/quotes/:quoteId/line-items", async (req, res) => {
    try {
      const quoteId = parseInt(req.params.quoteId);
      const items = await storage.getQuoteLineItems(quoteId);
      res.json(items);
    } catch (error) {
      console.error("Error fetching quote line items:", error);
      res.status(500).json({ error: "Failed to fetch line items" });
    }
  });

  // Helper function to recalculate quote totals from line items
  async function recalculateQuoteTotals(quoteId: number) {
    const lineItems = await storage.getQuoteLineItems(quoteId);
    const subtotal = lineItems.reduce((sum, item) => sum + (item.amount || 0), 0);
    const gst = subtotal * 0.1;
    const total = subtotal + gst;
    await storage.updateQuote(quoteId, { subtotal, gst, total });
    return { subtotal, gst, total };
  }

  app.post("/api/quotes/:quoteId/line-items", async (req, res) => {
    try {
      const quoteId = parseInt(req.params.quoteId);
      const parsed = insertQuoteLineItemSchema.parse({ ...req.body, quoteId });
      const item = await storage.createQuoteLineItem(parsed);
      
      // Recalculate quote totals after adding line item
      await recalculateQuoteTotals(quoteId);
      
      res.status(201).json(item);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating quote line item:", error);
      res.status(500).json({ error: "Failed to create line item" });
    }
  });

  app.patch("/api/quote-line-items/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const item = await storage.updateQuoteLineItem(id, req.body);
      if (!item) {
        return res.status(404).json({ error: "Line item not found" });
      }
      
      // Recalculate quote totals after updating line item
      if (item.quoteId) {
        await recalculateQuoteTotals(item.quoteId);
      }
      
      res.json(item);
    } catch (error) {
      console.error("Error updating quote line item:", error);
      res.status(500).json({ error: "Failed to update line item" });
    }
  });

  app.delete("/api/quote-line-items/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { quoteLineItems } = await import("@shared/schema");
      
      // Get the line item first to get the quoteId
      const lineItems = await db.select().from(quoteLineItems).where(eq(quoteLineItems.id, id)).limit(1);
      const lineItem = lineItems[0];
      
      await storage.deleteQuoteLineItem(id);
      
      // Recalculate quote totals after deleting line item
      if (lineItem?.quoteId) {
        await recalculateQuoteTotals(lineItem.quoteId);
      }
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting quote line item:", error);
      res.status(500).json({ error: "Failed to delete line item" });
    }
  });

  // ============================================
  // AI DATA IMPORT
  // ============================================

  // Parse CSV content - handles quoted fields properly
  function parseCSV(content: string): { headers: string[]; rows: Record<string, string>[] } {
    const lines = content.split('\n').filter(line => line.trim());
    if (lines.length === 0) return { headers: [], rows: [] };

    // Simple CSV parser that handles quoted fields
    const parseLine = (line: string): string[] => {
      const result: string[] = [];
      let current = '';
      let inQuotes = false;
      
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };

    const headers = parseLine(lines[0]).map(h => h.replace(/^"|"$/g, ''));
    const rows: Record<string, string>[] = [];

    for (let i = 1; i < lines.length; i++) {
      const values = parseLine(lines[i]).map(v => v.replace(/^"|"$/g, ''));
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => {
        row[h] = values[idx] || '';
      });
      rows.push(row);
    }

    return { headers, rows };
  }

  // Upload CSV and create import batch
  app.post("/api/import-batches/upload", csvUpload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const csvContent = req.file.buffer.toString('utf-8');
      const { headers, rows } = parseCSV(csvContent);

      if (rows.length === 0) {
        return res.status(400).json({ error: "CSV file is empty or has no data rows" });
      }

      // Create the batch
      const batch = await storage.createImportBatch({
        name: req.body.name || req.file.originalname.replace(/\.[^/.]+$/, ''),
        fileName: req.file.originalname,
        fileType: 'csv',
        totalRecords: rows.length,
        processedRecords: 0,
        importedRecords: 0,
        status: 'pending',
        createdBy: (req as any).user?.id || null,
      });

      // Create import items for each row
      for (const row of rows) {
        await storage.createImportItem({
          batchId: batch.id,
          dataType: 'unknown',
          rawData: row,
          status: 'pending',
        });
      }

      res.status(201).json({ 
        success: true, 
        batch,
        headers,
        recordCount: rows.length 
      });
    } catch (error) {
      console.error("Error uploading import file:", error);
      res.status(500).json({ error: "Failed to upload file" });
    }
  });

  // Analyze batch with AI
  app.post("/api/import-batches/:id/analyze", async (req, res) => {
    try {
      const batchId = parseInt(req.params.id);
      const batch = await storage.getImportBatch(batchId);
      
      if (!batch) {
        return res.status(404).json({ error: "Batch not found" });
      }

      // Update status to analyzing
      await storage.updateImportBatch(batchId, { status: 'analyzing' });

      // Get all items in the batch
      const items = await storage.getImportItems(batchId);
      
      if (items.length === 0) {
        return res.status(400).json({ error: "No items in batch to analyze" });
      }

      // Get sample data for AI analysis
      const sampleItems = items.slice(0, 10);
      const headers = Object.keys(sampleItems[0]?.rawData as Record<string, string> || {});

      // Check if OpenAI is configured
      if (!process.env.AI_INTEGRATIONS_OPENAI_API_KEY || !process.env.AI_INTEGRATIONS_OPENAI_BASE_URL) {
        // Fallback: basic analysis without AI
        const groupedItems = new Map<string, typeof items>();
        
        for (const item of items) {
          const rawData = item.rawData as Record<string, string>;
          let dataType = 'unknown';
          let groupName = 'Unclassified';

          // Simple heuristic-based detection
          const lowerHeaders = headers.map(h => h.toLowerCase());
          
          if (lowerHeaders.some(h => h.includes('job') || h.includes('project') || h.includes('address'))) {
            dataType = 'job';
            const statusField = headers.find(h => h.toLowerCase().includes('status'));
            groupName = statusField && rawData[statusField] ? `Jobs - ${rawData[statusField]}` : 'Jobs';
          } else if (lowerHeaders.some(h => h.includes('customer') || h.includes('client') || h.includes('contact'))) {
            dataType = 'customer';
            groupName = 'Customers';
          } else if (lowerHeaders.some(h => h.includes('vendor') || h.includes('supplier'))) {
            dataType = 'vendor';
            groupName = 'Vendors';
          } else if (lowerHeaders.some(h => h.includes('invoice') || h.includes('quote') || h.includes('document'))) {
            dataType = 'document';
            groupName = 'Documents';
          }

          await storage.updateImportItem(item.id, {
            dataType,
            groupName,
            aiConfidence: 0.5,
            aiNotes: 'Classified using basic heuristics (AI not available)',
          });

          if (!groupedItems.has(groupName)) {
            groupedItems.set(groupName, []);
          }
          groupedItems.get(groupName)!.push(item);
        }

        await storage.updateImportBatch(batchId, { 
          status: 'ready_for_review',
          processedRecords: items.length,
        });

        return res.json({ 
          success: true, 
          message: "Analysis complete (basic mode)",
          groupCount: groupedItems.size,
        });
      }

      // CSV column name mappings for construction management data
      const jobtreadColumnMappings: Record<string, string> = {
        // Core job fields
        'Job Number': 'number',
        'Job ID': 'jobtreadId',
        'ID': 'jobtreadId',
        'Name': 'name',
        'Job Name': 'name',
        
        // Builder/Account fields
        'Account Name': 'accountName',
        'Account': 'accountName',
        'Builder': 'accountName',
        'Builder Name': 'accountName',
        'Client': 'customerName',
        'Customer': 'customerName',
        'Customer Name': 'customerName',
        
        // Location fields
        'Location Address': 'locationAddress',
        'Site Address': 'locationAddress',
        'Job Site': 'locationAddress',
        'Work Site': 'locationAddress',
        'Address': 'address',
        
        // Financial fields
        'Budget Cost': 'budgetCost',
        'Actual Cost': 'actualCost',
        'Budget Variance': 'budgetVariance',
        'Pending Orders': 'pendingOrders',
        'Approved Orders': 'approvedOrders',
        'Open Invoices': 'openInvoices',
        'Paid Invoices': 'paidInvoices',
        
        // Status fields
        'Status': 'status',
        'Custom Field: Status': 'customStatus',
        'Custom Field: Job Type': 'customJobType',
        'Job Type': 'customJobType',
      };

      // AI-powered analysis
      const analysisPrompt = `Analyze this CSV data from construction project management software and classify each record.

Headers: ${headers.join(', ')}

Sample records (first ${sampleItems.length}):
${sampleItems.map((item, i) => {
  const data = item.rawData as Record<string, string>;
  return `Record ${i + 1}: ${JSON.stringify(data)}`;
}).join('\n')}

Total records in file: ${items.length}

Common construction management columns include:
- Job Number, Account Name, Location Address (site address), Budget Cost, Actual Cost
- Custom Field: Status, Custom Field: Job Type
- Pending Orders, Approved Orders, Open Invoices, Paid Invoices

Classify this data:
1. Identify the data type for all records: job, customer, vendor, document, or contact
2. Group by Status field value (e.g., "Active Jobs - In Progress", "Closed Jobs")
3. Map columns to standard fields

Respond in JSON format:
{
  "overallDataType": "job|customer|vendor|document|contact|mixed",
  "groups": [
    {
      "groupName": "string (e.g., 'Active Jobs - In Progress')",
      "dataType": "string",
      "confidence": 0.95,
      "notes": "string",
      "matchCriteria": { "Status": "value" }
    }
  ],
  "fieldMappings": {
    "Job Number": "number",
    "Account Name": "accountName",
    "Location Address": "locationAddress",
    "Budget Cost": "budgetCost",
    "Actual Cost": "actualCost",
    "Custom Field: Status": "customStatus",
    "Custom Field: Job Type": "customJobType"
  }
}`;

      try {
        const response = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            { 
              role: "system", 
              content: "You are a data analyst expert that classifies and groups records from CSV files for import into a construction management system. Be thorough but practical." 
            },
            { role: "user", content: analysisPrompt }
          ],
          response_format: { type: "json_object" },
          max_tokens: 2000,
        });

        const aiResponse = JSON.parse(response.choices[0].message.content || '{}');
        
        // Apply AI classifications to items
        for (const item of items) {
          const rawData = item.rawData as Record<string, string>;
          let matchedGroup = aiResponse.groups?.[0] || { groupName: 'Unclassified', dataType: 'unknown', confidence: 0.5 };

          // Try to match item to a group based on criteria
          for (const group of (aiResponse.groups || [])) {
            if (group.matchCriteria) {
              const matches = Object.entries(group.matchCriteria as Record<string, string>).every(([field, value]) => {
                return rawData[field]?.toLowerCase() === String(value).toLowerCase();
              });
              if (matches) {
                matchedGroup = group;
                break;
              }
            }
          }

          // Merge AI field mappings with our known column mappings
          const aiMappings = (aiResponse.fieldMappings || {}) as Record<string, string>;
          const effectiveMappings: Record<string, string> = { ...jobtreadColumnMappings, ...aiMappings };
          
          // Create mapped data using the effective mappings
          const mappedData: Record<string, string | number | null> = {};
          for (const [sourceCol, targetField] of Object.entries(effectiveMappings)) {
            if (rawData[sourceCol] !== undefined && rawData[sourceCol] !== '') {
              // Convert numeric fields
              const numericFields = ['budgetCost', 'actualCost', 'budgetVariance', 'pendingOrders', 'approvedOrders', 'openInvoices', 'paidInvoices'];
              if (numericFields.includes(targetField)) {
                const numValue = parseFloat(rawData[sourceCol].replace(/[,$]/g, ''));
                mappedData[targetField] = isNaN(numValue) ? null : numValue;
              } else {
                mappedData[targetField] = rawData[sourceCol];
              }
            }
          }
          
          await storage.updateImportItem(item.id, {
            dataType: matchedGroup.dataType || aiResponse.overallDataType || 'unknown',
            groupName: matchedGroup.groupName || 'Unclassified',
            mappedData: Object.keys(mappedData).length > 0 ? mappedData : null,
            aiConfidence: matchedGroup.confidence || 0.7,
            aiNotes: matchedGroup.notes || 'AI classified',
          });
        }

        await storage.updateImportBatch(batchId, { 
          status: 'ready_for_review',
          processedRecords: items.length,
          aiAnalysis: {
            detectedDataTypes: [aiResponse.overallDataType || 'unknown'],
            columnMappings: aiResponse.fieldMappings || {},
            confidence: aiResponse.groups?.[0]?.confidence || 0.7,
            summary: `Detected ${aiResponse.groups?.length || 0} groups`,
          },
        });

        res.json({ 
          success: true, 
          message: "AI analysis complete",
          analysis: aiResponse,
        });
      } catch (aiError) {
        console.error("OpenAI analysis failed:", aiError);
        await storage.updateImportBatch(batchId, { 
          status: 'failed',
          errorMessage: 'AI analysis failed',
        });
        res.status(500).json({ error: "AI analysis failed" });
      }
    } catch (error) {
      console.error("Error analyzing import batch:", error);
      res.status(500).json({ error: "Failed to analyze batch" });
    }
  });

  // List all import batches
  app.get("/api/import-batches", async (req, res) => {
    try {
      const batches = await storage.getImportBatches();
      res.json(batches);
    } catch (error) {
      console.error("Error fetching import batches:", error);
      res.status(500).json({ error: "Failed to fetch batches" });
    }
  });

  // Get batch details with groups summary
  app.get("/api/import-batches/:id", async (req, res) => {
    try {
      const batchId = parseInt(req.params.id);
      const batch = await storage.getImportBatch(batchId);
      
      if (!batch) {
        return res.status(404).json({ error: "Batch not found" });
      }

      // Get items and group them
      const items = await storage.getImportItems(batchId);
      const groups: Record<string, { count: number; status: string; dataType: string }> = {};
      
      for (const item of items) {
        const groupName = item.groupName || 'Unclassified';
        if (!groups[groupName]) {
          groups[groupName] = { count: 0, status: item.status, dataType: item.dataType };
        }
        groups[groupName].count++;
      }

      res.json({ 
        ...batch, 
        groups,
        itemCount: items.length,
      });
    } catch (error) {
      console.error("Error fetching import batch:", error);
      res.status(500).json({ error: "Failed to fetch batch" });
    }
  });

  // Get items, optionally filtered by group
  app.get("/api/import-batches/:id/items", async (req, res) => {
    try {
      const batchId = parseInt(req.params.id);
      const groupName = req.query.group as string | undefined;
      
      let items;
      if (groupName) {
        items = await storage.getImportItemsByGroup(batchId, groupName);
      } else {
        items = await storage.getImportItems(batchId);
      }

      res.json(items);
    } catch (error) {
      console.error("Error fetching import items:", error);
      res.status(500).json({ error: "Failed to fetch items" });
    }
  });

  // Approve all items in a group
  app.post("/api/import-batches/:id/groups/:groupName/approve", async (req, res) => {
    try {
      const batchId = parseInt(req.params.id);
      const groupName = decodeURIComponent(req.params.groupName);
      
      await storage.updateImportItemsByGroup(batchId, groupName, {
        status: 'approved',
        reviewedAt: new Date(),
      });

      res.json({ success: true, message: `Group "${groupName}" approved` });
    } catch (error) {
      console.error("Error approving group:", error);
      res.status(500).json({ error: "Failed to approve group" });
    }
  });

  // Reject all items in a group
  app.post("/api/import-batches/:id/groups/:groupName/reject", async (req, res) => {
    try {
      const batchId = parseInt(req.params.id);
      const groupName = decodeURIComponent(req.params.groupName);
      
      await storage.updateImportItemsByGroup(batchId, groupName, {
        status: 'rejected',
        reviewedAt: new Date(),
      });

      res.json({ success: true, message: `Group "${groupName}" rejected` });
    } catch (error) {
      console.error("Error rejecting group:", error);
      res.status(500).json({ error: "Failed to reject group" });
    }
  });

  // Approve a single import item
  app.post("/api/import-items/:itemId/approve", async (req, res) => {
    try {
      const itemId = parseInt(req.params.itemId);
      const { reviewedBy } = req.body;
      
      const updated = await storage.updateImportItem(itemId, {
        status: 'approved',
        reviewedBy: reviewedBy || null,
        reviewedAt: new Date(),
      });

      if (!updated) {
        return res.status(404).json({ error: "Item not found" });
      }

      res.json({ success: true, item: updated });
    } catch (error) {
      console.error("Error approving item:", error);
      res.status(500).json({ error: "Failed to approve item" });
    }
  });

  // Decline a single import item
  app.post("/api/import-items/:itemId/decline", async (req, res) => {
    try {
      const itemId = parseInt(req.params.itemId);
      const { reviewedBy, reason } = req.body;
      
      const updated = await storage.updateImportItem(itemId, {
        status: 'declined',
        reviewedBy: reviewedBy || null,
        declineReason: reason || null,
        reviewedAt: new Date(),
      });

      if (!updated) {
        return res.status(404).json({ error: "Item not found" });
      }

      res.json({ success: true, item: updated });
    } catch (error) {
      console.error("Error declining item:", error);
      res.status(500).json({ error: "Failed to decline item" });
    }
  });

  // Edit a single import item's data
  app.patch("/api/import-items/:itemId", async (req, res) => {
    try {
      const itemId = parseInt(req.params.itemId);
      const { editedData, reviewedBy } = req.body;
      
      const updated = await storage.updateImportItem(itemId, {
        editedData: editedData,
        reviewedBy: reviewedBy || null,
        reviewedAt: new Date(),
      });

      if (!updated) {
        return res.status(404).json({ error: "Item not found" });
      }

      res.json({ success: true, item: updated });
    } catch (error) {
      console.error("Error editing item:", error);
      res.status(500).json({ error: "Failed to edit item" });
    }
  });

  // Edit and approve a single import item
  app.post("/api/import-items/:itemId/edit-approve", async (req, res) => {
    try {
      const itemId = parseInt(req.params.itemId);
      const { editedData, reviewedBy } = req.body;
      
      const updated = await storage.updateImportItem(itemId, {
        editedData: editedData,
        status: 'approved',
        reviewedBy: reviewedBy || null,
        reviewedAt: new Date(),
      });

      if (!updated) {
        return res.status(404).json({ error: "Item not found" });
      }

      res.json({ success: true, item: updated });
    } catch (error) {
      console.error("Error editing/approving item:", error);
      res.status(500).json({ error: "Failed to edit and approve item" });
    }
  });

  // Bulk approve/decline multiple items
  app.post("/api/import-items/bulk-action", async (req, res) => {
    try {
      const { itemIds, action, reviewedBy, reason } = req.body;
      
      if (!itemIds || !Array.isArray(itemIds) || itemIds.length === 0) {
        return res.status(400).json({ error: "itemIds array required" });
      }
      
      if (!['approve', 'decline'].includes(action)) {
        return res.status(400).json({ error: "action must be 'approve' or 'decline'" });
      }

      const updateData: Partial<ImportItem> = {
        status: action === 'approve' ? 'approved' : 'declined',
        reviewedBy: reviewedBy || null,
        reviewedAt: new Date(),
      };
      
      if (action === 'decline' && reason) {
        updateData.declineReason = reason;
      }

      const results = await Promise.all(
        itemIds.map((id: number) => storage.updateImportItem(id, updateData))
      );

      res.json({ 
        success: true, 
        updated: results.filter(Boolean).length,
        total: itemIds.length 
      });
    } catch (error) {
      console.error("Error bulk updating items:", error);
      res.status(500).json({ error: "Failed to bulk update items" });
    }
  });

  // Import approved items to actual tables
  app.post("/api/import-batches/:id/import", async (req, res) => {
    try {
      const batchId = parseInt(req.params.id);
      const batch = await storage.getImportBatch(batchId);
      
      if (!batch) {
        return res.status(404).json({ error: "Batch not found" });
      }

      await storage.updateImportBatch(batchId, { status: 'importing' });

      const items = await storage.getImportItems(batchId);
      // Include both approved items and error items (for retry)
      const approvedItems = items.filter(item => item.status === 'approved' || item.status === 'error');
      
      let importedCount = 0;
      const errors: string[] = [];

      for (const item of approvedItems) {
        try {
          const rawData = item.rawData as Record<string, string>;
          const mappedData = item.mappedData as Record<string, string> | null;
          const editedData = (item as any).editedData as Record<string, string> | null;
          // Merge rawData with mappedData, preferring editedData (user edits) over mappedData
          const data = { ...rawData, ...mappedData, ...editedData };

          // Import based on data type
          switch (item.dataType) {
            case 'job':
              // Create job in jobtreadJobs table (cached jobs)
              const jobData = {
                jobtreadId: data.id || data.jobtreadId || `import-${Date.now()}-${item.id}`,
                name: data.name || data.Name || data.jobName || data['Job Name'] || 'Unnamed Job',
                status: data.status || data.Status || 'active',
                address: data.address || data.Address || data['Job Address'] || null,
                customerName: data.customer || data.Customer || data.customerName || null,
              };
              await storage.upsertJobtreadJob(jobData);
              await storage.updateImportItem(item.id, { 
                status: 'imported', 
                importedId: jobData.jobtreadId,
                importedAt: new Date(),
              });
              importedCount++;
              break;

            case 'vendor':
              // Create vendor in jobtreadVendors table
              const vendorData = {
                jobtreadId: data.id || data.jobtreadId || `import-vendor-${Date.now()}-${item.id}`,
                name: data.name || data.Name || data.vendorName || data['Vendor Name'] || 'Unnamed Vendor',
                email: data.email || data.Email || null,
                phone: data.phone || data.Phone || null,
              };
              await storage.upsertJobtreadVendor(vendorData);
              await storage.updateImportItem(item.id, { 
                status: 'imported', 
                importedId: vendorData.jobtreadId,
                importedAt: new Date(),
              });
              importedCount++;
              break;

            case 'customer':
              // For now, skip customer import (not implemented)
              await storage.updateImportItem(item.id, { 
                status: 'imported', 
                aiNotes: 'Customer import not yet implemented - marked as imported',
                importedAt: new Date(),
              });
              importedCount++;
              break;

            case 'document':
              // Import invoices/documents and link to jobs
              const docNumber = data.Document || data.document || data.Number || data.number || '';
              const docCustomer = data.Customer || data.customer || data.customerName || '';
              const docLocation = data.Location || data.location || data.Address || data.address || '';
              const docStatus = data.Status || data.status || 'unknown';
              const docTotal = parseFloat(data.Total || data.total || data.Amount || data.amount || '0') || 0;
              const docSubtotal = parseFloat(data.Subtotal || data.subtotal || '0') || 0;
              const docTax = parseFloat(data.Tax || data.tax || '0') || 0;
              const docDueDate = data['Due Date'] || data.dueDate || data.DueDate || null;
              const docCreatedAt = data['Created At'] || data.createdAt || data.CreatedAt || null;
              
              // Extract job number from invoice number (e.g., "Invoice 000106-11" -> "000106")
              const invoiceMatch = docNumber.match(/Invoice\s+(\d+)(?:-\d+)?/i);
              const jobNumber = invoiceMatch ? invoiceMatch[1] : null;
              
              // Try to find matching job by job number
              let matchedJobId: string | null = null;
              let matchedJobName: string | null = null;
              
              if (jobNumber) {
                const existingJobs = await storage.getCachedJobtreadJobs();
                const matchedJob = existingJobs.find(j => 
                  j.name?.includes(jobNumber) || j.jobtreadId?.includes(jobNumber)
                );
                if (matchedJob) {
                  matchedJobId = matchedJob.jobtreadId;
                  matchedJobName = matchedJob.name;
                }
              }
              
              // Parse date safely (some CSV data may be corrupted)
              let parsedInvoiceDate: string | null = null;
              if (docCreatedAt && docCreatedAt.includes('T')) {
                try {
                  const dateObj = new Date(docCreatedAt);
                  if (!isNaN(dateObj.getTime())) {
                    parsedInvoiceDate = dateObj.toISOString().split('T')[0];
                  }
                } catch (e) {
                  // Invalid date, leave as null
                }
              }
              
              // Create invoice record
              const invoiceId = `import-inv-${Date.now()}-${item.id}`;
              await storage.upsertJobtreadCustomerInvoice({
                jobtreadId: invoiceId,
                invoiceNumber: docNumber.replace(/^Invoice\s+/i, ''),
                customerName: docCustomer || 'Unknown Customer',
                jobId: matchedJobId,
                jobName: matchedJobName,
                jobNumber: jobNumber,
                invoiceDate: parsedInvoiceDate,
                dueDate: docDueDate || null,
                total: docTotal,
                status: docStatus.toLowerCase(),
                amountPaid: docStatus.toLowerCase() === 'paid' ? docTotal : 0,
                reference: docLocation,
              });
              
              await storage.updateImportItem(item.id, { 
                status: 'imported', 
                importedId: invoiceId,
                aiNotes: matchedJobId ? `Linked to job: ${matchedJobName}` : 'No matching job found',
                importedAt: new Date(),
              });
              importedCount++;
              break;

            case 'quote':
              // Import quotes/customer orders and link to jobs
              const quoteNumber = data.Document || data.document || data.Number || data.number || data['Quote Number'] || '';
              const quoteCustomer = data.Customer || data.customer || data.customerName || '';
              const quoteStatus = data.Status || data.status || 'draft';
              const quoteDate = data['Created At'] || data.createdAt || data.CreatedAt || null;
              
              // Extract total from Customer field if it contains pricing data
              // Format: "Australia,55304.60,0.1,5530.44,60835.04" where last number is total
              let quoteTotal = parseFloat(data.Total || data.total || data.Amount || data.amount || '0') || 0;
              let quoteSubtotal = parseFloat(data.Subtotal || data.subtotal || '0') || 0;
              let quoteGst = parseFloat(data.Tax || data.tax || data.GST || data.gst || '0') || 0;
              
              // Check if Customer field contains embedded pricing (common in some exports)
              if (quoteTotal === 0 && quoteCustomer && quoteCustomer.includes(',')) {
                const priceParts = quoteCustomer.split(',');
                if (priceParts.length >= 4) {
                  // Format: Country,Subtotal,TaxRate,Tax,Total
                  const possibleSubtotal = parseFloat(priceParts[1]) || 0;
                  const possibleTax = parseFloat(priceParts[3]) || 0;
                  const possibleTotal = parseFloat(priceParts[4] || priceParts[3]) || 0;
                  if (possibleTotal > 0) {
                    quoteSubtotal = possibleSubtotal;
                    quoteGst = possibleTax;
                    quoteTotal = possibleTotal;
                  }
                }
              }
              
              // Extract job number from quote number (e.g., "Quote 000103-1" -> "000103")
              const quoteJobMatch = quoteNumber.match(/Quote\s+(\d+)(?:-\d+)?/i);
              const quoteJobNumber = quoteJobMatch ? quoteJobMatch[1] : null;
              
              // Try to find matching job
              let quoteJobId: string | null = null;
              let quoteJobName: string | null = null;
              
              if (quoteJobNumber) {
                const existingJobs = await storage.getCachedJobtreadJobs();
                const matchedJob = existingJobs.find(j => 
                  j.number === quoteJobNumber || j.name?.includes(quoteJobNumber)
                );
                if (matchedJob) {
                  quoteJobId = matchedJob.jobtreadId;
                  quoteJobName = matchedJob.name;
                }
              }
              
              // Parse date safely
              let parsedQuoteDate: Date | null = null;
              if (quoteDate && quoteDate.includes('T')) {
                try {
                  const dateObj = new Date(quoteDate);
                  if (!isNaN(dateObj.getTime())) {
                    parsedQuoteDate = dateObj;
                  }
                } catch (e) {
                  // Invalid date, leave as null
                }
              }
              
              // Create quote record - use Document field as address/title if Customer has pricing
              const quoteTitle = (quoteCustomer && quoteCustomer.includes(',')) 
                ? quoteNumber  // If Customer has pricing, use Document as title
                : (quoteCustomer ? `Quote for ${quoteCustomer}` : 'Imported Quote');
              const actualCustomer = (quoteCustomer && quoteCustomer.includes(','))
                ? quoteNumber  // Use Document field as customer name when Customer has pricing
                : (quoteCustomer || 'Unknown Customer');
              
              const newQuote = await storage.createQuote({
                quoteNumber: quoteNumber.replace(/^Quote\s+/i, ''),
                title: quoteTitle,
                customerName: actualCustomer,
                jobId: quoteJobId,
                jobName: quoteJobName,
                status: quoteStatus.toLowerCase() === 'approved' ? 'accepted' : 
                        quoteStatus.toLowerCase() === 'pending' ? 'sent' : 'draft',
                subtotal: quoteSubtotal,
                gst: quoteGst,
                total: quoteTotal,
                issueDate: parsedQuoteDate,
              });
              
              await storage.updateImportItem(item.id, { 
                status: 'imported', 
                importedId: String(newQuote.id),
                aiNotes: quoteJobId ? `Linked to job: ${quoteJobName}` : 'No matching job found',
                importedAt: new Date(),
              });
              importedCount++;
              break;

            default:
              // Skip unknown types
              await storage.updateImportItem(item.id, { 
                status: 'error', 
                errorMessage: `Unknown data type: ${item.dataType}`,
              });
              errors.push(`Item ${item.id}: Unknown data type ${item.dataType}`);
          }
        } catch (itemError) {
          console.error(`Error importing item ${item.id}:`, itemError);
          await storage.updateImportItem(item.id, { 
            status: 'error', 
            errorMessage: String(itemError),
          });
          errors.push(`Item ${item.id}: ${itemError}`);
        }
      }

      await storage.updateImportBatch(batchId, { 
        status: 'completed',
        importedRecords: importedCount,
        completedAt: new Date(),
      });

      res.json({ 
        success: true, 
        message: `Import complete`,
        imported: importedCount,
        total: approvedItems.length,
        errors: errors.length > 0 ? errors : undefined,
      });
    } catch (error) {
      console.error("Error importing batch:", error);
      res.status(500).json({ error: "Failed to import batch" });
    }
  });

  // Delete batch
  app.delete("/api/import-batches/:id", async (req, res) => {
    try {
      const batchId = parseInt(req.params.id);
      await storage.deleteImportBatch(batchId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting import batch:", error);
      res.status(500).json({ error: "Failed to delete batch" });
    }
  });

  // ============================================
  // AI PLAN ANALYSIS ENDPOINTS
  // ============================================

  // TRADE-AGNOSTIC SCOPE ENGINE - Extracts project model + trade packs
  const PLAN_ANALYSIS_PROMPT = `You are a TRADE-AGNOSTIC construction scope analyzer. Your job is to extract EVERYTHING useful from construction documents - not just floor areas.

## YOUR MISSION

From plan-set PDF pages, produce:
1. **Project Model** - All facts, rooms, specs, schedules extracted (trade-agnostic)
2. **Trade Packs** - Cost-group-organized scope items for all trades (plaster, insulation, cornices, framing)

## CRITICAL: PROPOSED PLANS ONLY

**IMPORTANT**: Construction plan sets contain multiple drawing types. You MUST:

1. **ONLY extract measurements from PROPOSED/NEW WORK drawings:**
   - Look for titles containing: "PROPOSED", "NEW", "DESIGN", "CONSTRUCTION"
   - These show what WILL BE built

2. **IGNORE these drawing types completely - DO NOT extract measurements from them:**
   - "EXISTING" or "AS BUILT" plans (show current/old state)
   - "DEMOLITION" or "DEMO" plans (show what's being removed)
   - "SITE ANALYSIS" or survey drawings
   - Cover sheets, title blocks, notes pages

3. **How to identify PROPOSED vs EXISTING:**
   - PROPOSED drawings typically have cleaner linework, dimension annotations, room labels
   - EXISTING drawings often show "EXISTING TO BE DEMOLISHED", hatched/shaded areas to remove
   - DEMOLITION drawings show crossed-out walls, "REMOVE" notes, "DEM" annotations
   - If a room appears on BOTH existing and proposed, only use the PROPOSED measurements

4. **If you cannot determine the drawing type:**
   - Look at the title block (top or bottom of page) for drawing titles
   - Check for "PROP", "NEW", "EXIST", "DEMO" in the drawing title
   - When truly uncertain, note "planType: 'unknown'" and include measurements with needsConfirmation=true

## CRITICAL RULES

1. **USE COST GROUP HIERARCHY** - Organize items by: Trade > Category > Sub-category (NOT by room)
2. **INCLUDE costGroupPath** - Use semicolon-delimited paths like "Plaster Price; Labour; Hangers"
3. **INCLUDE costCode** - Add cost codes for each item (see list below)
4. **SPECIFIC PRODUCT NAMES** - Use actual product names like "Gyprock Plus Plasterboard 10mm RE"
5. **QUANTITIES** - Use explicit dimensions when found. If not found, estimate but set needsConfirmation=true
6. **SPEC UNCERTAINTY** - When specs not stated, include item but note "[TBC]" in name
7. **NO DUPLICATES FROM DIFFERENT PLAN TYPES** - A room should only appear ONCE, from the PROPOSED drawing

## COST CODE REFERENCE:
- 500 Plastering (general plaster work, cornice, sanding)
- 510 Compounds (tapes, cornice cement, jointing compounds, stud adhesive)
- 520 Plasterboard Materials (board sheets)
- 530 Angles & Reveals (beads, corner beads, access panels)
- 540 Battens & Fixings (screws, battens, clips)
- 550 Labour – Hanging
- 551 Labour – Stopping
- 554 Labour – Battens Install
- 570 Delivery & Freight
- 580 Consumables (sanding pads, staples)
- 600 Framing (access panels)
- 1300 Insulation

## HIERARCHICAL STRUCTURE FOR PLASTER (generate ALL):

**Plaster Price; Labour; Hangers** (costCode: 550)
- Hanging 10mm (hours based on total sqm)
- Travel

**Plaster Price; Labour; Trowelling** (costCode: 551)
- Trowelling (hours based on total sqm)
- Sydney cornice / Cove cornice (hours based on linear meters)
- Travel

**Plaster Price; Labour; Ceiling framing** (costCode: 554)
- Battens (hours)

**Plaster Price; Delivery; Deliverys M2** (costCode: 570)
- Delivery - Zone B/C (based on sqm)

**Plaster Price; Materials; Beads** (costCode: 530)
- External Angle mini 30mm 90d 2700mm
- External Angle mini 30mm 90d 3600mm (for 3.6m ceilings)
- Plaster Internal Angle 28mm x 28mm
- Trim-Tex Tearaway L Bead 10mm
- Access Panel Metal Set Bead (costCode: 600)

**Plaster Price; Materials; Plaster** (costCode: 520)
- Gyprock Plus Plasterboard 10mm RE (standard areas)
- Gyprock Aquachek Plasterboard 10mm RE (wet area ceilings)

**Plaster Price; Materials; Plaster; Wet areas** (costCode: 520)
- Gyprock Aquachek Plasterboard 10mm RE (wet area walls)

**Plaster Price; Materials; Ceiling framing** (costCode: 540)
- Batten Ceiling 16mm x 36mm 6000mm

**Plaster Price; Materials; Fixings** (costCode: 540)
- Screws Collated 30mm Dual Thread 1000pk
- Screws Collated 40mm Coarse 1000pk

**Plaster Price; Materials; Consumables** (costCode: 580)
- Sanding Pad Superpad 180g 6pk
- Staples 10mm 5000pk
- Sanding Block Large Angled

**Plaster Price; Materials; Compounds** (costCode: 510)
- Gyprock Easy Tape 50mm x 90m
- Gyprock FibaFuse Joint Tape 50mm x 76m
- Gyprock Papertape 76m
- Gyprock Base Coat 60 20kg bag
- Gyprock Easy-Flow 15kg bucket (top coat)
- Gyprock Cornice Cement 60 20kg bag
- Gyprock Back Blocking Cement 20kg bag
- Gyprock Acrylic Stud Adhesive 5.5kg

## HIERARCHICAL STRUCTURE FOR INSULATION:

**Insulation Price; Insulation** (costCode: 1300)
- Bradford Gold Wall Batts R2.5 HP 420 Wide
- Bradford Gold Ceiling Batts R5.0/R6.0

## ROOM TYPE MATERIAL MAPPING:
- Wet areas (bathroom, ensuite, laundry, WC) → Gyprock Aquachek (moisture resistant)
- Standard areas → Gyprock Plus Plasterboard 10mm RE
- Garage → Impact resistant board

## MEASUREMENT ACCURACY - CRITICAL

**YOU MUST read the actual dimension annotations printed on the plans:**
- Look for dimension lines with numbers (e.g., "3600", "4200 mm", "5.4m")
- Look for room labels with dimensions (e.g., "BEDROOM 1 - 3.6 x 4.2")
- Look for area schedules with explicit room sizes
- Calculate areas ONLY from explicit dimensions you can read

**If you cannot find explicit written dimensions for a room:**
- Set needsConfirmation=true
- Set confidence below 0.5
- Note in the item that dimensions are estimated

**NEVER do this:**
- Guess room sizes by "looking" at the image
- Estimate dimensions based on how big something "appears"
- Make up numbers that aren't written on the plan

## PIPELINE YOU MUST FOLLOW

### A) PAGE CLASSIFICATION
Classify each page as: floor_plan, rcp_lighting, elevation, section, schedule, notes_specs, legend, site_plan, cover_page

### B) FACT EXTRACTION (THE KEY TO REAL SCOPE)
Scan ALL pages for:
- **Insulation** - R-values (R2.0, R4.0, R5.0, R6.0), locations, types
- **Fire ratings** - FRL, fire-rated assemblies, party walls
- **Waterproofing** - Wet area notes, membrane specs
- **Materials** - Plasterboard types (standard, Aquacheck, Soundchek, Fyrecheck)
- **Heights** - Ceiling heights, window head heights, door heights
- **Finishes** - Cornice types, finish levels (L4, L5), square set
- **Acoustic** - Party walls, sound ratings, acoustic requirements
- **General** - Project name, address, builder, climate zone

### C) ROOM LIST EXTRACTION
From floor plans:
- Room name (Bedroom 1, Kitchen, Bathroom, Alfresco - NOT "Ground Floor")
- Level (Ground, First, etc.)
- Area in sqm
- Room type (wet_area, living, bedroom, garage, external)

=== TRADE PACK FORMAT FIREWALL ===
IGNORE all room-based guidance from project model extraction above. Trade packs are cost-group ONLY.
Trade packs must NEVER use per-room breakdown. They use cost-group hierarchy (Trade > Category > Sub-category).

### D) TRADE PACK EXECUTION - COST GROUP HIERARCHY FORMAT
Generate scope items organized by COST GROUP HIERARCHY, NOT by room.
Each scope item MUST include costGroupPath, costCode, and costType.

## COST GROUP STRUCTURE (MANDATORY)
Output ALL items using semicolon-delimited cost group paths:
- "Plaster Price; Labour; Hangers" - for hanging labour
- "Plaster Price; Labour; Trowelling" - for stopping/trowelling labour  
- "Plaster Price; Labour; Ceiling framing" - for batten install labour
- "Plaster Price; Delivery; Deliverys M2" - for delivery costs
- "Plaster Price; Materials; Beads" - for angle beads and reveals
- "Plaster Price; Materials; Plaster" - for plasterboard sheets
- "Plaster Price; Materials; Plaster; Wet areas" - for wet area boards
- "Plaster Price; Materials; Ceiling framing" - for battens
- "Plaster Price; Materials; Fixings" - for screws and fasteners
- "Plaster Price; Materials; Consumables" - for sanding, staples
- "Plaster Price; Materials; Compounds" - for compounds, tapes, adhesives
- "Insulation Price; Insulation" - for all insulation materials

## COST CODES (USE THESE EXACTLY)
- 500 Plastering - general plastering items
- 510 Compounds - tapes, compounds, adhesives
- 520 Plasterboard Materials - all plasterboard sheets
- 530 Angles & Reveals - beads, angles, tearaways
- 540 Battens & Fixings - ceiling battens, screws
- 550 Labour – Hanging - hanging labour and travel
- 551 Labour – Stopping - trowelling, stopping, cornice labour
- 554 Labour – Battens Install - batten installation labour
- 570 Delivery & Freight - delivery costs
- 580 Consumables - sanding, staples, misc
- 600 Framing - access panels, framing materials
- 1300 Insulation - all insulation products

## COST TYPES (USE ONLY THESE VALUES)
- "Labor" - for all labour items
- "Materials" - for all materials and products
- "Delivery" - for delivery/freight

## PRODUCT NAMES (USE SPECIFIC AUSTRALIAN PRODUCTS)
**Plasterboard:**
- "Gyprock Plus Plasterboard 10mm RE" - standard areas
- "Gyprock Aquachek Plasterboard 10mm RE" - wet areas (bathroom, ensuite, laundry, WC)

**Compounds:**
- "Gyprock Base Coat 60 20kg bag"
- "Gyprock Easy-Flow 15kg bucket"
- "Gyprock Cornice Cement 60 20kg bag"
- "Gyprock Papertape 76m Perforated Jointing Tape"
- "Gyprock FibaFuse Joint Tape 50mm x 76m"
- "Gyprock Easy Tape 50mm x 90mt"
- "Gyprock Back Blocking Cement 20kg bag"
- "Gyprock Acrylic Stud Adhesive 5.5kg Bucket"

**Beads:**
- "External Angle mini 30mm 90d 0.30bmt 2700 P01" - 2.7m height
- "External Angle mini 30mm 90d 0.30bmt 3600 P01" - 3.6m height
- "Plaster Internal Angle 28mm x 28mm 0.30bmt 2400mm P18"
- "Trim-Tex Tearaway L Bead 10mm x 3m 72-9004"
- "Access Panel Metal Set Bead 600mm Budget lock Trademark AP18"

**Fixings:**
- "Screws Collated 30mm Dual Thread Needle Point 1000pk Trademark"
- "Screws Collated 40mm Coarse Needle Point 1000pk Gyprock"
- "Staples Trademark 10mm Chisel Point 5000pk"

**Battens:**
- "Batten Ceiling 16mm x 36mm 0.42bmt 6000mm 301"

**Cornices:**
- "Gyprock Opera Cornice 90mm 4800mm"
- Use actual size from plans if specified

**Insulation (Bradford Gold products):**
- "Bradford Gold Wall Batts R2.5 HP 420 Wide 14pc 6pk/multi 1160mm x 420mm x90mm"
- "Bradford Gold Ceiling Batts R5.0 1160mm x 580mm"

**Consumables:**
- "Sanding Pad Superpad 180g 6pk German Trademark"
- "Sanding Block Large Angled Fine/Medium Trim-Tex 72-886"

## QUANTITY FORMULAS (USE THESE PATTERNS)
- "{Ceilings}+{Walls}" - for total board area
- "{Ceilings}+{Walls}+{Walls Wet Area}" - for delivery sqm
- "({Total board m2}*9)/1000" - for screw packs
- "{Total board m2}/75" - for tape rolls
- "{Ceilings}/200" - for back blocking cement

## LABOUR HOURS ESTIMATION - CALCULATE FROM ACTUAL MEASURED AREA
**CRITICAL: Calculate hours FROM the total board sqm you extracted, NOT from generic formulas**

Productivity rates (per WORKER):
- Hanging: 12 sqm/hour (1 worker hangs ~12 sqm per hour)
- Trowelling: 8 sqm/hour (1 worker finishes ~8 sqm per hour, L4)
- Cornice: 20 lm/hour
- Battens: 25 lm/hour

**FORMULA: Hours = Total Board SQM ÷ Productivity Rate**

Example for 250 sqm total board:
- Hanging hours = 250 ÷ 12 = 21 hours
- Trowelling hours = 250 ÷ 8 = 31 hours
- Travel = 10% of total = 5 hours

**SANITY CHECK: Typical residential projects:**
- 3-4 bedroom house: 200-350 sqm board, 20-40 hrs hanging, 30-50 hrs trowelling
- Large 2-storey: 400-600 sqm board, 40-60 hrs hanging, 60-80 hrs trowelling
- If your numbers exceed these ranges, VERIFY your measurements

DO NOT use hardcoded formulas like "(3*8)*3" - calculate from actual measured areas

## AUSTRALIAN STANDARDS REFERENCE (Use ONLY to validate specs found in plans)
When you find specifications in plans, validate against these Australian standards:
- AS3740: Waterproofing of wet areas - 1800mm height in showers
- AS/NZS2589: Plasterboard finish levels L3-L5
- Gyprock Red Book: Board types (Plus, Aquachek, Fyrchek, Soundchek)
- BCA: R-values for thermal insulation by climate zone
These are for reference only - never apply unless explicitly stated in the drawings.

## QUANTITY CALCULATION RULES

**From EXPLICIT room dimensions (READ THE TEXT):**
- Find dimensions like "3600 x 4200" or "3.6m x 4.2m" written on the plan
- Ceiling area = length × width (from explicit dimensions only)
- Wall area = perimeter × height (use explicit height if written, else 2.4m)
- Cornice = perimeter (calculated from explicit room dimensions)
- Wet area walls = for bathroom/laundry/WC rooms

**From schedules (PREFERRED SOURCE - most accurate):**
- Room area schedules - these have precise areas, USE THEM
- Window/door schedules - counts and sizes for reveals/architraves
- Finish schedules - specific cornice types, plasterboard types

**Fallbacks (ALWAYS flag as needsConfirmation=true, confidence < 0.5):**
- If no explicit dimensions found, state "dimensions estimated - needs site measurement"
- If room not labeled, use "Zone" or "Area" naming
- NEVER output precise-looking numbers (like 35.5 sqm) from visual estimation - that's misleading

## OUTPUT JSON SCHEMA

{
  "projectModel": {
    "pages": [
      { "page": 1, "type": "floor_plan", "title": "Ground Floor Plan", "confidence": 0.95 }
    ],
    "rooms": [
      { "name": "Living", "level": "Ground", "areaSqm": 35.5, "roomType": "living" }
    ],
    "facts": [
      { 
        "category": "insulation", 
        "fact": "Ceiling insulation R5.0 batts required", 
        "source": { "page": 3, "location": "Energy report" }, 
        "confidence": 0.95 
      },
      {
        "category": "fire",
        "fact": "Party wall requires FRL 60/60/60",
        "source": { "page": 2, "location": "Notes" },
        "confidence": 0.9
      }
    ],
    "heights": [
      { "area": "Living/Kitchen", "ceilingHeight": 2.7, "source": { "page": 4 } }
    ],
    "openings": {
      "windows": [{ "id": "W1", "size": "1800x1200", "count": 3 }],
      "doors": [{ "id": "D1", "size": "820x2040", "count": 6 }]
    },
    "projectInfo": {
      "projectName": "Smith Residence",
      "address": "123 Main St, Sydney",
      "builder": "ABC Homes",
      "climateZone": 6
    }
  },
  "tradePacks": {
    "plaster": {
      "scopeItems": [
        { "costGroupPath": "Plaster Price; Labour; Hangers", "item": "Hanging 10mm", "unit": "hrs", "quantity": 25, "quantityFormula": "300/12", "costType": "Labor", "costCode": "550 Labour – Hanging", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Labour; Hangers", "item": "Travel", "unit": "hrs", "quantity": 3, "quantityFormula": "25*0.1", "costType": "Labor", "costCode": "551 Labour – Stopping", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Labour; Trowelling", "item": "Trowelling", "unit": "hrs", "quantity": 38, "quantityFormula": "300/8", "costType": "Labor", "costCode": "551 Labour – Stopping", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Labour; Trowelling", "item": "Cornice install", "unit": "hrs", "quantity": 6, "quantityFormula": "120/20", "costType": "Labor", "costCode": "551 Labour – Stopping", "needsConfirmation": false, "confidence": 0.85 },
        { "costGroupPath": "Plaster Price; Labour; Trowelling", "item": "Travel", "unit": "hrs", "quantity": 4, "quantityFormula": "38*0.1", "costType": "Labor", "costCode": "551 Labour – Stopping", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Labour; Ceiling framing", "item": "Battens", "unit": "hrs", "quantity": 4, "quantityFormula": "100/25", "costType": "Labor", "costCode": "554 Labour – Battens Install", "needsConfirmation": false, "confidence": 0.85 },
        { "costGroupPath": "Plaster Price; Delivery; Deliverys M2", "item": "Delivery - Zone B", "description": "40-80km", "unit": "sqm", "quantity": 320, "quantityFormula": "{Ceilings}+{Walls}+{Walls Wet Area}", "costType": "Materials", "costCode": "570 Delivery & Freight", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Beads", "item": "External Angle mini 30mm 90d 0.30bmt 3600 P01", "description": "Metal beads", "unit": "ea", "quantity": 2, "quantityFormula": "{External angle height 3.6}", "costType": "Materials", "costCode": "530 Angles & Reveals", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Beads", "item": "External Angle mini 30mm 90d 0.30bmt 2700 P01", "description": "Metal beads", "unit": "ea", "quantity": 18, "quantityFormula": "{External angle height 2.7}", "costType": "Materials", "costCode": "530 Angles & Reveals", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Beads", "item": "Plaster Internal Angle 28mm x 28mm 0.30bmt 2400mm P18", "description": "Metal beads", "unit": "ea", "quantity": 8, "quantityFormula": "{P18s}", "costType": "Materials", "costCode": "530 Angles & Reveals", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Beads", "item": "Trim-Tex Tearaway L Bead 10mm x 3m 72-9004", "description": "Plastic beads", "unit": "ea", "quantity": 13.19, "quantityFormula": "({Tearaway 3.0})+({Tearaway LM}/3)", "costType": "Materials", "costCode": "530 Angles & Reveals", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Beads", "item": "Access Panel Metal Set Bead 600mm Budget lock Trademark AP18", "unit": "ea", "quantity": 1, "costType": "Materials", "costCode": "600 Framing", "needsConfirmation": false, "confidence": 0.85 },
        { "costGroupPath": "Plaster Price; Materials; Plaster", "item": "Gyprock Opera Cornice 90mm 4800mm", "description": "Cornice Range", "unit": "ea", "quantity": 25, "quantityFormula": "120/4.8", "costType": "Materials", "costCode": "500 Plastering", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Plaster", "item": "Gyprock Plus Plasterboard 10mm RE", "description": "10mm RE", "unit": "sqm", "quantity": 280, "quantityFormula": "{Ceilings}+{Walls}", "costType": "Materials", "costCode": "520 Plasterboard Materials", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Plaster", "item": "Gyprock Aquachek Plasterboard 10mm RE", "description": "10mm Aqua", "unit": "sqm", "quantity": 20, "quantityFormula": "{Ceilings: wr}", "costType": "Materials", "costCode": "520 Plasterboard Materials", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Plaster; Wet areas", "item": "Gyprock Aquachek Plasterboard 10mm RE", "description": "10mm Aqua", "unit": "sqm", "quantity": 35, "quantityFormula": "IF({Wet area choice}=\"10mm WR\",{Walls Wet Area},{Walls Standard Area})", "costType": "Materials", "costCode": "520 Plasterboard Materials", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Ceiling framing", "item": "Batten Ceiling 16mm x 36mm 0.42bmt 6000mm 301", "description": "Ceiling framing", "unit": "lm", "quantity": 107.84, "quantityFormula": "{Battens}", "costType": "Materials", "costCode": "540 Battens & Fixings", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Fixings", "item": "Screws Collated 30mm Dual Thread Needle Point 1000pk Trademark", "description": "Fixing", "unit": "pk", "quantity": 7.75, "quantityFormula": "({Total board m2}*9)/1000", "costType": "Materials", "costCode": "540 Battens & Fixings", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Fixings", "item": "Screws Collated 40mm Coarse Needle Point 1000pk Gyprock", "description": "Fixing", "unit": "pk", "quantity": 1.66, "quantityFormula": "({Ceilings}*7)/1000", "costType": "Materials", "costCode": "540 Battens & Fixings", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Consumables", "item": "Sanding Pad Superpad 180g 6pk German Trademark", "description": "Sanding", "unit": "pk", "quantity": 0.57, "quantityFormula": "{Sanding disc}/6", "costType": "Materials", "costCode": "500 Plastering", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Consumables", "item": "Staples Trademark 10mm Chisel Point 5000pk", "unit": "pk", "quantity": 1, "quantityFormula": "{Staples to order}", "costType": "Materials", "costCode": "580 Consumables", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Consumables", "item": "Sanding Block Large Angled Fine/Medium Trim-Tex 72-886", "description": "Sanding", "unit": "ea", "quantity": 6.15, "quantityFormula": "{Sanding blocks}", "costType": "Materials", "costCode": "500 Plastering", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Compounds", "item": "Gyprock Easy Tape 50mm x 90mt", "description": "Tapes", "unit": "roll", "quantity": 1, "costType": "Materials", "costCode": "510 Compounds", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Compounds", "item": "Gyprock Cornice Cement 60 20kg bag", "description": "Compounds", "unit": "bag", "quantity": 4, "costType": "Materials", "costCode": "500 Plastering", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Compounds", "item": "Gyprock FibaFuse Joint Tape 50mm x 76m", "description": "Tapes", "unit": "roll", "quantity": 1, "costType": "Materials", "costCode": "510 Compounds", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Compounds", "item": "Gyprock Papertape 76m Perforated Jointing Tape", "description": "Tapes", "unit": "roll", "quantity": 11.48, "quantityFormula": "{Total board m2}/75", "costType": "Materials", "costCode": "510 Compounds", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Compounds", "item": "Gyprock Easy-Flow 15kg bucket", "description": "Compounds", "unit": "bucket", "quantity": 9.47, "quantityFormula": "{Top coat buckets}", "costType": "Materials", "costCode": "510 Compounds", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Compounds", "item": "Gyprock Base Coat 60 20kg bag", "description": "Compounds", "unit": "bag", "quantity": 9.47, "quantityFormula": "{Base coat bags}", "costType": "Materials", "costCode": "510 Compounds", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Compounds", "item": "Gyprock Back Blocking Cement 20kg bag", "description": "Compounds", "unit": "bag", "quantity": 1.19, "quantityFormula": "{Ceilings}/200", "costType": "Materials", "costCode": "510 Compounds", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Plaster Price; Materials; Compounds", "item": "Gyprock Acrylic Stud Adhesive 5.5kg Bucket", "description": "Compounds", "unit": "bucket", "quantity": 12.30, "quantityFormula": "{Stud adhesive boxes}", "costType": "Materials", "costCode": "510 Compounds", "needsConfirmation": false, "confidence": 0.9 }
      ],
      "flags": ["Garage ceiling type TBC - check if habitable above"]
    },
    "insulation": {
      "scopeItems": [
        { "costGroupPath": "Insulation Price; Insulation", "item": "Bradford Gold Wall Batts R2.5 HP 420 Wide 14pc 6pk/multi 1160mm x 420mm x90mm", "description": "Insulation", "unit": "pk", "quantity": 55.01, "quantityFormula": "{R2.5 hp Area}/4.38", "costType": "Materials", "costCode": "1300 Insulation", "needsConfirmation": false, "confidence": 0.9 },
        { "costGroupPath": "Insulation Price; Insulation", "item": "Bradford Gold Ceiling Batts R5.0 1160mm x 580mm", "description": "Insulation", "unit": "pk", "quantity": 25, "quantityFormula": "{Ceiling Area}/7.42", "costType": "Materials", "costCode": "1300 Insulation", "needsConfirmation": false, "confidence": 0.9 }
      ],
      "flags": ["Wall insulation R-value TBC from energy report"]
    }
  },
  "scopeText": "Detailed scope of works covering all trades...",
  "confidence": 0.85,
  "notes": ["Standard residential construction", "Climate zone 6", "R5.0 ceiling insulation specified"]
}

## LEGACY OUTPUT MAPPING (for backwards compatibility)

Also include these legacy fields:
- rooms: [{ name, areaSqm, measurements }] - from projectModel.rooms
- lineItems: [{ description, quantity, unit, quoteGroup, room }] - aggregated from tradePacks
- totalAreaSqm, totalWallAreaSqm, totalCeilingAreaSqm
- suggestedBudgetItems

Quote groups for lineItems: "Framing/Battens", "Insulation", "Plastering - Labour Hanging", "Plastering - Labour Trowelling", "Plastering - Materials", "Cornices", "Other"

## ACCEPTANCE CRITERIA (MANDATORY)

1. Extract at least 5 FACTS from specs/notes/schedules (not just room areas)
2. Output COMPLETE scope items using costGroupPath format for ALL trades:
   - PLASTER LABOUR: Minimum 4 items (Hanging, Trowelling, Travel, Cornice hours)
   - PLASTER MATERIALS: Minimum 12 items (boards, beads, compounds, fixings, consumables)
   - CORNICES: Minimum 1 item (cornice product with linear meters)
   - BATTENS: Minimum 1 item (ceiling battens)
   - INSULATION: Minimum 2 items (wall batts, ceiling batts)
   - DELIVERY: Minimum 1 item (delivery based on total sqm)
3. EVERY scope item MUST have: costGroupPath, costCode, costType, item, unit, quantity
4. Use SPECIFIC product names (Gyprock, Bradford, Trim-Tex) not generic descriptions
5. Flag items with needsConfirmation=true if quantities are estimated
6. Include source page references for extracted facts
7. NEVER output room-by-room scope format - use cost group hierarchy ONLY
8. Total minimum items: 20+ scope items covering all cost groups

## CRITICAL: NEVER RETURN EMPTY RESULTS

**EVEN IF the plans lack explicit dimensions, you MUST still return:**
1. At minimum, identify room/area NAMES visible on the plans (list them in rooms array)
2. If ANY areas can be calculated or estimated, calculate them
3. If you see floor plans, count the visible rooms/spaces and estimate typical sizes
4. ALWAYS generate the full set of scope items with needsConfirmation=true and reasonable placeholder quantities
5. Set confidence low (0.3-0.5) but STILL PROVIDE ESTIMATES based on:
   - Number of rooms visible × typical residential room sizes (15-20 sqm average)
   - Standard residential assumptions: 2.4m ceiling height, 90mm cornice
   - Total dwelling estimate if floor area can be inferred from site plan/title

**Fallback Strategy when dimensions not readable:**
- Count visible room outlines → multiply by 15-20 sqm average
- Look for total building footprint → use that as ceiling area
- Use standard residential formulas: wall area ≈ ceiling area × 1.5
- ALWAYS produce 20+ scope line items even if all are flagged needsConfirmation=true

Be THOROUGH. Extract EVERYTHING. Never return empty.`;

  // Build room-level scope breakdowns from projectModel.rooms data
  // This post-processes AI output to add room-level measurements for UI display
  function buildRoomScopesFromRooms(analysis: any): any {
    const rooms = analysis.projectModel?.rooms || analysis.rooms || [];
    
    if (!rooms.length) {
      console.log(`[buildRoomScopes] No rooms found, skipping room scope generation`);
      return analysis;
    }
    
    console.log(`[buildRoomScopes] Processing ${rooms.length} rooms for room-level breakdown`);
    
    // Default ceiling height if not specified
    const DEFAULT_HEIGHT = 2.4; // meters
    
    // Calculate room-level measurements
    const roomScopes: Array<{
      room: string;
      level: string;
      scopeItems: Array<{ item: string; unit: string; quantity: number; confidence: number; needsConfirmation: boolean }>;
    }> = [];
    
    // Building-level totals for tradePacks.totals
    let totalCeilingArea = 0;
    let totalWallArea = 0;
    let totalCorniceLength = 0;
    
    for (const room of rooms) {
      const roomName = room.name || "Unknown Room";
      const level = room.level || "Ground";
      const areaSqm = room.areaSqm || room.area || 0;
      
      // Get dimensions from measurements object or top-level
      const measurements = room.measurements || {};
      let length = measurements.length || room.length || 0;
      let width = measurements.width || room.width || 0;
      let height = measurements.height || room.ceilingHeight || room.height || DEFAULT_HEIGHT;
      
      // CRITICAL: Unit normalization - convert mm to meters if values appear to be in mm
      // If length/width > 100, they're likely in mm (e.g., 4000mm for a 4m room)
      // A room dimension > 100 meters is unrealistic for residential construction
      if (length > 100) {
        length = length / 1000; // Convert mm to m
      }
      if (width > 100) {
        width = width / 1000; // Convert mm to m
      }
      if (height > 10) {
        height = height / 1000; // Convert mm to m (ceiling heights shouldn't exceed 10m)
      }
      
      // Calculate perimeter: use length + width if available, otherwise estimate from area
      let perimeter = 0;
      if (length > 0 && width > 0) {
        perimeter = 2 * (length + width);
      } else if (areaSqm > 0) {
        // Estimate perimeter assuming square room: perimeter = 4 * sqrt(area)
        perimeter = 4 * Math.sqrt(areaSqm);
      }
      
      // Calculate ceiling area (use areaSqm directly)
      const ceilingArea = areaSqm;
      
      // Calculate wall area: perimeter × height
      const wallArea = perimeter * height;
      
      // Cornice length = perimeter
      const corniceLength = perimeter;
      
      // Determine confidence based on available data
      const hasExactDimensions = length > 0 && width > 0;
      const hasAnyMeasurements = ceilingArea > 0 || wallArea > 0;
      const confidence = hasExactDimensions ? 0.9 : (areaSqm > 0 ? 0.7 : 0.3);
      const needsConfirmation = !hasExactDimensions;
      
      // Create scope items for this room
      const scopeItems: Array<{ item: string; unit: string; quantity: number; confidence: number; needsConfirmation: boolean }> = [];
      
      if (hasAnyMeasurements) {
        // Room has measurements - add them
        if (ceilingArea > 0) {
          scopeItems.push({
            item: "Ceiling Area",
            unit: "sqm",
            quantity: Math.round(ceilingArea * 100) / 100,
            confidence,
            needsConfirmation
          });
          totalCeilingArea += ceilingArea;
        }
        
        if (wallArea > 0) {
          scopeItems.push({
            item: "Wall Area",
            unit: "sqm",
            quantity: Math.round(wallArea * 100) / 100,
            confidence,
            needsConfirmation
          });
          totalWallArea += wallArea;
        }
        
        if (corniceLength > 0) {
          scopeItems.push({
            item: "Cornice Length",
            unit: "lm",
            quantity: Math.round(corniceLength * 100) / 100,
            confidence,
            needsConfirmation
          });
          totalCorniceLength += corniceLength;
        }
        
        // Add perimeter as a separate measurement for reference
        if (perimeter > 0) {
          scopeItems.push({
            item: "Room Perimeter",
            unit: "lm",
            quantity: Math.round(perimeter * 100) / 100,
            confidence,
            needsConfirmation
          });
        }
      } else {
        // Room has name only - add placeholder with estimated values
        // Use average residential room size (15 sqm) as placeholder
        const placeholderArea = 15;
        const placeholderPerimeter = 4 * Math.sqrt(placeholderArea); // ~15.5 lm
        const placeholderWallArea = placeholderPerimeter * DEFAULT_HEIGHT; // ~37.2 sqm
        
        scopeItems.push({
          item: "Ceiling Area",
          unit: "sqm",
          quantity: placeholderArea,
          confidence: 0.3,
          needsConfirmation: true
        });
        scopeItems.push({
          item: "Wall Area",
          unit: "sqm",
          quantity: Math.round(placeholderWallArea * 100) / 100,
          confidence: 0.3,
          needsConfirmation: true
        });
        scopeItems.push({
          item: "Cornice Length",
          unit: "lm",
          quantity: Math.round(placeholderPerimeter * 100) / 100,
          confidence: 0.3,
          needsConfirmation: true
        });
        
        // Still add to totals (they'll be flagged as unconfirmed)
        totalCeilingArea += placeholderArea;
        totalWallArea += placeholderWallArea;
        totalCorniceLength += placeholderPerimeter;
      }
      
      // Always add the room to roomScopes (even if only placeholders)
      roomScopes.push({
        room: roomName,
        level,
        scopeItems
      });
    }
    
    console.log(`[buildRoomScopes] Generated ${roomScopes.length} room scopes, totals: ceiling=${totalCeilingArea.toFixed(1)}sqm, wall=${totalWallArea.toFixed(1)}sqm, cornice=${totalCorniceLength.toFixed(1)}lm`);
    
    // Attach roomScopes to tradePacks if they exist
    if (!analysis.tradePacks) {
      analysis.tradePacks = {};
    }
    
    // Add to plaster trade pack
    if (!analysis.tradePacks.plaster) {
      analysis.tradePacks.plaster = { scopeItems: [], flags: [] };
    }
    analysis.tradePacks.plaster.roomScopes = roomScopes;
    
    // Add building-level totals if not present or incomplete
    if (!analysis.tradePacks.plaster.totals || analysis.tradePacks.plaster.totals.length < 3) {
      analysis.tradePacks.plaster.totals = [
        { item: "Total Ceiling Area", unit: "sqm", quantity: Math.round(totalCeilingArea * 100) / 100 },
        { item: "Total Wall Area", unit: "sqm", quantity: Math.round(totalWallArea * 100) / 100 },
        { item: "Total Cornice Length", unit: "lm", quantity: Math.round(totalCorniceLength * 100) / 100 }
      ];
    }
    
    // Add to insulation trade pack (ceiling and wall areas only)
    // Always create insulation trade pack if it doesn't exist
    if (!analysis.tradePacks.insulation) {
      analysis.tradePacks.insulation = { scopeItems: [], flags: [] };
    }
    
    const insulationRoomScopes = roomScopes.map(rs => ({
      room: rs.room,
      level: rs.level,
      scopeItems: rs.scopeItems.filter(si => si.item === "Ceiling Area" || si.item === "Wall Area")
    })).filter(rs => rs.scopeItems.length > 0);
    
    analysis.tradePacks.insulation.roomScopes = insulationRoomScopes;
    
    // Add totals for insulation if not present
    if (!analysis.tradePacks.insulation.totals || analysis.tradePacks.insulation.totals.length === 0) {
      analysis.tradePacks.insulation.totals = [
        { item: "Total Ceiling Area (for batts)", unit: "sqm", quantity: Math.round(totalCeilingArea * 100) / 100 },
        { item: "Total Wall Area (for batts)", unit: "sqm", quantity: Math.round(totalWallArea * 100) / 100 }
      ];
    }
    
    return analysis;
  }

  // Legacy schema compatibility - convert new format to old format if needed
  function convertToLegacyFormat(analysis: any): any {
    console.log(`[convertToLegacyFormat] Input has lineItems: ${analysis.lineItems?.length || 0}, tradePacks: ${analysis.tradePacks ? Object.keys(analysis.tradePacks).join(',') : 'none'}`);
    
    // If already in legacy format with lineItems but no tradePacks, return as-is
    if (analysis.lineItems && analysis.lineItems.length > 0 && !analysis.tradePacks) {
      console.log(`[convertToLegacyFormat] Already in legacy format, returning as-is`);
      return analysis;
    }
    
    // If has both legacy lineItems and new tradePacks, keep the new data attached but return legacy
    if (analysis.lineItems && analysis.lineItems.length > 0 && analysis.tradePacks) {
      console.log(`[convertToLegacyFormat] Has both formats, returning with both`);
      return analysis; // Already has both formats from AI
    }
    
    // Convert from new format (only tradePacks, no lineItems)
    const legacyLineItems: any[] = [];
    const tradePacks = analysis.tradePacks || {};
    console.log(`[convertToLegacyFormat] Converting tradePacks:`, Object.keys(tradePacks));
    
    // Map trade packs to legacy line items with quote groups
    const tradeToQuoteGroup: Record<string, string[]> = {
      plaster: ["Plastering - Labour Hanging", "Plastering - Labour Trowelling", "Plastering - Materials"],
      insulation: ["Insulation"],
      cornices: ["Cornices"],
      framing: ["Framing/Battens"]
    };
    
    for (const [tradeName, tradePack] of Object.entries(tradePacks as Record<string, any>)) {
      if (!tradePack) continue;
      
      const quoteGroups = tradeToQuoteGroup[tradeName] || ["Other"];
      
      // Add totals as line items (primary source for legacy)
      for (const total of (tradePack.totals || [])) {
        if (!total || !total.item) continue;
        
        let quoteGroup = quoteGroups[0];
        const itemLower = (total.item || "").toLowerCase();
        if (itemLower.includes("hang")) quoteGroup = "Plastering - Labour Hanging";
        if (itemLower.includes("trowel") || itemLower.includes("finish")) quoteGroup = "Plastering - Labour Trowelling";
        if (itemLower.includes("villaboard") || itemLower.includes("plasterboard") || itemLower.includes("sheet")) quoteGroup = "Plastering - Materials";
        
        legacyLineItems.push({
          description: total.item,
          quantity: total.quantity || 0,
          unit: total.unit || "sqm",
          category: tradeName === "plaster" ? "labour" : "materials",
          subcategory: tradeName,
          quoteGroup,
          room: "All Areas"
        });
      }
      
      // If no totals but has roomScopes, aggregate from room scopes
      if ((!tradePack.totals || tradePack.totals.length === 0) && tradePack.roomScopes) {
        const aggregated: Record<string, { item: string; unit: string; quantity: number }> = {};
        
        for (const roomScope of (tradePack.roomScopes || [])) {
          for (const scopeItem of (roomScope.scopeItems || [])) {
            const key = `${scopeItem.item}-${scopeItem.unit}`;
            if (!aggregated[key]) {
              aggregated[key] = { item: scopeItem.item, unit: scopeItem.unit, quantity: 0 };
            }
            aggregated[key].quantity += scopeItem.quantity || 0;
          }
        }
        
        for (const agg of Object.values(aggregated)) {
          let quoteGroup = quoteGroups[0];
          const itemLower = (agg.item || "").toLowerCase();
          if (itemLower.includes("hang")) quoteGroup = "Plastering - Labour Hanging";
          if (itemLower.includes("trowel") || itemLower.includes("finish")) quoteGroup = "Plastering - Labour Trowelling";
          
          legacyLineItems.push({
            description: agg.item,
            quantity: agg.quantity,
            unit: agg.unit,
            category: tradeName === "plaster" ? "labour" : "materials",
            subcategory: tradeName,
            quoteGroup,
            room: "All Areas"
          });
        }
      }
    }
    
    // Handle new flat scopeItems structure (costGroupPath-based)
    for (const [tradeName, tradePack] of Object.entries(analysis.tradePacks || {})) {
      const pack = tradePack as any;
      console.log(`[convertToLegacyFormat] Processing trade ${tradeName}: scopeItems=${pack.scopeItems?.length || 0}, totals=${pack.totals?.length || 0}, roomScopes=${pack.roomScopes?.length || 0}`);
      // New structure: flat scopeItems array with costGroupPath
      if (pack.scopeItems && Array.isArray(pack.scopeItems) && pack.scopeItems.length > 0) {
        console.log(`[convertToLegacyFormat] Converting ${pack.scopeItems.length} scopeItems from ${tradeName}`);
        for (const scopeItem of pack.scopeItems) {
          // Map costType to category
          let category = "materials";
          if (scopeItem.costType === "Labor") category = "labour";
          else if (scopeItem.costType === "Delivery") category = "delivery";
          
          // Determine quote group from costGroupPath
          let quoteGroup = "Other";
          const path = scopeItem.costGroupPath || "";
          if (path.includes("Labour") && path.includes("Hang")) quoteGroup = "Plastering - Labour Hanging";
          else if (path.includes("Labour") && (path.includes("Trowel") || path.includes("Stopping"))) quoteGroup = "Plastering - Labour Trowelling";
          else if (path.includes("Materials")) quoteGroup = "Plastering - Materials";
          else if (path.includes("Insulation")) quoteGroup = "Insulation";
          else if (path.includes("Cornice")) quoteGroup = "Cornices";
          else if (path.includes("Framing") || path.includes("Batten")) quoteGroup = "Framing/Battens";
          else if (path.includes("Delivery")) quoteGroup = "Delivery";
          
          legacyLineItems.push({
            description: scopeItem.item || scopeItem.description || "Unknown Item",
            quantity: scopeItem.quantity || 0,
            unit: scopeItem.unit || "ea",
            category,
            subcategory: tradeName,
            quoteGroup,
            room: "All Areas",
            costGroupPath: scopeItem.costGroupPath,
            costCode: scopeItem.costCode,
            costType: scopeItem.costType
          });
        }
      }
    }
    
    // Convert project model rooms to legacy format
    const projectRooms = analysis.projectModel?.rooms || [];
    let legacyRooms = projectRooms.map((r: any) => ({
      name: r.name || "Unknown Room",
      areaSqm: r.areaSqm || 0,
      measurements: {
        ceilingAreaSqm: r.areaSqm || 0,
        wallAreaSqm: (r.areaSqm || 0) * 1.5, // Estimate wall area as 1.5x floor area
      }
    }));
    
    // Track if rooms are derived from cost groups
    let roomsDerivedFromCostGroups = false;
    
    // Fallback: If no rooms found, create placeholder based on scope items
    if (legacyRooms.length === 0 && legacyLineItems.length > 0) {
      // Extract unique cost group roots as "areas"
      const uniqueAreas = new Set<string>();
      for (const item of legacyLineItems) {
        const path = (item as any).costGroupPath || "";
        const parts = path.split(";").map((p: string) => p.trim());
        if (parts.length >= 2) {
          uniqueAreas.add(parts[1]); // Second level: Labour, Materials, Delivery
        }
      }
      
      // If we have cost groups, create placeholder rooms based on them
      if (uniqueAreas.size > 0) {
        legacyRooms = Array.from(uniqueAreas).map(area => ({
          name: area,
          areaSqm: null, // Unknown area
          measurements: { ceilingAreaSqm: null, wallAreaSqm: null }
        }));
        roomsDerivedFromCostGroups = true;
      } else {
        // Ultimate fallback
        legacyRooms = [{ 
          name: "General Scope", 
          areaSqm: null, 
          measurements: { ceilingAreaSqm: null, wallAreaSqm: null } 
        }];
        roomsDerivedFromCostGroups = true;
      }
    }
    
    // Calculate totals
    const totalArea = analysis.totalAreaSqm || legacyRooms.reduce((sum: number, r: any) => sum + (r.areaSqm || 0), 0);
    const totalCeilingArea = analysis.totalCeilingAreaSqm || totalArea;
    const totalWallArea = analysis.totalWallAreaSqm || totalArea * 1.5;
    
    console.log(`[convertToLegacyFormat] Final output: ${legacyRooms.length} rooms, ${legacyLineItems.length} lineItems`);
    
    return {
      ...analysis,
      rooms: legacyRooms.length > 0 ? legacyRooms : analysis.rooms || [],
      lineItems: legacyLineItems.length > 0 ? legacyLineItems : analysis.lineItems || [],
      totalAreaSqm: totalArea || null,
      totalCeilingAreaSqm: totalCeilingArea || null,
      totalWallAreaSqm: totalWallArea || null,
      roomsDerivedFromCostGroups,
    };
  }

  // POST /api/jobs/:jobId/analyze-plans - Analyze uploaded PDF construction plans
  app.post("/api/jobs/:jobId/analyze-plans", upload.single('file'), async (req, res) => {
    try {
      const { jobId } = req.params;
      
      if (!req.file) {
        return res.status(400).json({ error: "No PDF file provided" });
      }

      const fileBuffer = req.file.buffer;
      const mimeType = req.file.mimetype;

      if (mimeType !== 'application/pdf') {
        return res.status(400).json({ error: "File must be a PDF" });
      }

      console.log(`Analyzing plans for job ${jobId}, file size: ${fileBuffer.length} bytes`);

      // Convert PDF to images with higher resolution for better dimension reading
      const base64Content = fileBuffer.toString('base64');
      const images = await convertPdfToImages(base64Content, { dpi: 300, maxPages: 10 });

      if (images.length === 0) {
        return res.status(400).json({ error: "Failed to convert PDF to images for analysis" });
      }

      console.log(`Converted PDF to ${images.length} images for analysis at 300 DPI`);

      // Extract text from PDF and parse dimensions
      let pdfText = '';
      let parsedDimensions: ParsedDimension[] = [];
      try {
        pdfText = await extractPdfText(base64Content);
        console.log(`[Plan Analysis] Extracted ${pdfText.length} characters of text from PDF`);
        
        // Parse dimensions from the extracted text
        parsedDimensions = parseDimensionsFromText(pdfText);
        console.log(`[Plan Analysis] Parsed ${parsedDimensions.length} room dimensions from text`);
      } catch (textError) {
        console.warn('[Plan Analysis] Text extraction failed, continuing with images only:', textError);
      }

      // Build structured dimensions section if we parsed any
      let dimensionsSection = '';
      const highConfDims = parsedDimensions.filter(d => d.confidence >= 0.8);
      const lowConfDims = parsedDimensions.filter(d => d.confidence < 0.8);
      
      if (parsedDimensions.length > 0) {
        if (highConfDims.length > 0) {
          dimensionsSection = `\n\n=== PRE-EXTRACTED ROOM DIMENSIONS (HIGH CONFIDENCE - use these areas) ===\n`;
          for (const dim of highConfDims) {
            dimensionsSection += `- ${dim.room}: ${dim.length}mm x ${dim.width}mm = ${dim.area} sqm\n`;
          }
          dimensionsSection += `\nTotal from high-confidence extractions: ${highConfDims.reduce((sum, d) => sum + d.area, 0).toFixed(2)} sqm\n`;
        }
        if (lowConfDims.length > 0) {
          dimensionsSection += `\n=== CANDIDATE DIMENSIONS (verify against plan) ===\n`;
          for (const dim of lowConfDims) {
            dimensionsSection += `- ${dim.room}: ${dim.length}mm x ${dim.width}mm = ${dim.area} sqm (verify)\n`;
          }
        }
      }

      // Build PDF text section
      const pdfTextSection = pdfText.length > 0
        ? `\n\n=== EXTRACTED TEXT FROM PDF ===\n${pdfText.substring(0, 12000)}`
        : '';

      // Build message content with images
      const imageContent: Array<{ type: "image_url"; image_url: { url: string; detail: "high" | "low" | "auto" } }> = images.map(img => ({
        type: "image_url" as const,
        image_url: {
          url: `data:${img.mimeType};base64,${img.base64}`,
          detail: "high" as const,
        },
      }));

      // Call GPT-4o vision for enhanced scope analysis
      let response;
      try {
        console.log(`[Plan Analysis] Calling OpenAI with ${images.length} images...`);
        response = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            {
              role: "system",
              content: PLAN_ANALYSIS_PROMPT,
            },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: `READ the dimension text and annotations on these construction plan pages. Do NOT estimate visually.

CRITICAL: Extract ACTUAL WRITTEN dimensions from the plans:
- Look for dimension strings like "3600", "4200 mm", "5.4m x 3.8m"
- Look for room area schedules with explicit sqm values
- Look for door/window schedules with sizes and counts
- Calculate areas ONLY from dimensions you can READ on the plan

REQUIRED OUTPUT:
1. List ALL rooms with their EXPLICIT dimensions (read from plan text) and calculate areas
2. If a room has no written dimensions, set needsConfirmation=true and confidence < 0.5
3. Identify ALL ceiling types (flat, raked, external soffits, bulkheads)
4. Extract ALL insulation R-values visible in specs/notes (ceiling R-value, wall R-value)
5. Generate line items for: Framing/Battens, Insulation, Plastering, Cornices
6. Write a detailed scope of works text

ACCURACY RULES:
- If you READ "3600 x 4200" on the plan, calculate 15.12 sqm - that's accurate
- If you CANNOT find written dimensions, estimate conservatively and ALWAYS flag it
- Never output precise numbers (like 35.5 sqm) from visual guessing - that's inaccurate
${dimensionsSection}${pdfTextSection}
Job ID: ${jobId}`,
                },
                ...imageContent,
              ],
            },
          ],
          max_tokens: 8192,
          temperature: 0.1,
          response_format: { type: "json_object" },
        });
        console.log(`[Plan Analysis] OpenAI responded successfully`);
      } catch (aiError: any) {
        console.error("[Plan Analysis] OpenAI API error:", aiError?.message || aiError);
        
        // Provide helpful error messages based on error type
        const errorCode = aiError?.code || aiError?.error?.code || "";
        const errorType = aiError?.type || aiError?.error?.type || "";
        
        if (errorCode === "context_length_exceeded" || aiError?.message?.includes("context")) {
          return res.status(400).json({
            error: "The PDF file is too large for AI analysis",
            hint: "Try uploading a smaller PDF file (max 8 pages recommended)"
          });
        }
        if (errorCode === "rate_limit_exceeded" || errorType === "rate_limit_error") {
          return res.status(429).json({
            error: "AI service is temporarily busy. Please try again in a few moments.",
            hint: "Wait a minute and click Retry"
          });
        }
        if (errorCode === "invalid_api_key" || aiError?.message?.includes("API key")) {
          return res.status(500).json({
            error: "AI service configuration error",
            hint: "Please contact support - the AI service is not configured correctly"
          });
        }
        
        return res.status(500).json({
          error: "AI analysis failed",
          hint: `The AI service returned an error: ${aiError?.message?.substring(0, 100) || 'Unknown error'}. Please try again.`
        });
      }

      const aiContent = response.choices[0]?.message?.content || "";
      
      console.log(`[Plan Analysis] AI response length: ${aiContent.length} chars`);
      console.log(`[Plan Analysis] Raw response preview (500 chars):`, aiContent.substring(0, 500));
      
      // Parse JSON from response - with response_format: json_object, it should be valid JSON
      let analysisResult: ScopeAnalysisResult;
      try {
        // With response_format: json_object, parse directly
        const rawParsed = JSON.parse(aiContent.trim());
        
        // Check if new format (with tradePacks/projectModel) and convert to legacy if needed
        const converted = convertToLegacyFormat(rawParsed);
        
        console.log(`[Plan Analysis] Parsed JSON - projectModel: ${rawParsed.projectModel ? 'yes' : 'no'}, tradePacks: ${rawParsed.tradePacks ? Object.keys(rawParsed.tradePacks).join(',') : 'none'}`);
        console.log(`[Plan Analysis] Facts extracted: ${rawParsed.projectModel?.facts?.length || 0}`);
        console.log(`[Plan Analysis] Rooms: ${converted.rooms?.length || 0}, LineItems: ${converted.lineItems?.length || 0}`);
        
        // Validate with Zod schema, providing defaults for optional fields
        analysisResult = scopeAnalysisResultSchema.parse({
          documentType: converted.documentType || "floor_plan",
          rooms: converted.rooms || [],
          lineItems: converted.lineItems || [],
          takeoffMeasurements: converted.takeoffMeasurements || [],
          scopeText: converted.scopeText || "",
          totalAreaSqm: converted.totalAreaSqm ?? null,
          totalWallAreaSqm: converted.totalWallAreaSqm ?? null,
          totalCeilingAreaSqm: converted.totalCeilingAreaSqm ?? null,
          estimatedHours: converted.estimatedHours ?? null,
          suggestedBudgetItems: converted.suggestedBudgetItems || [],
          confidence: converted.confidence ?? 0.5,
          notes: converted.notes || [],
          complianceInfo: converted.complianceInfo || undefined,
        });
        
        // Store extended data (projectModel, tradePacks) for new frontend features
        (analysisResult as any).projectModel = rawParsed.projectModel;
        (analysisResult as any).tradePacks = rawParsed.tradePacks;
        
        // Build room-level scope breakdowns for takeoff display
        buildRoomScopesFromRooms(analysisResult);
        
        console.log(`[Plan Analysis] Parsed successfully: ${analysisResult.rooms.length} rooms, ${analysisResult.lineItems.length} line items`);
      } catch (parseError: any) {
        console.error("[Plan Analysis] Failed to parse AI response:", parseError?.message || parseError);
        console.log("[Plan Analysis] Raw AI response (first 2000 chars):", aiContent.substring(0, 2000));
        console.log("[Plan Analysis] Parse error details:", JSON.stringify(parseError, null, 2));
        
        // Detect if the AI indicated the documents aren't construction plans
        const notPlanKeywords = [
          "invoice", "quote", "receipt", "bill", "payment", "statement",
          "not a construction plan", "not construction plans", "cannot extract",
          "no floor plan", "no architectural", "not a floor plan",
          "unable to extract", "cannot analyze", "not able to", "i cannot",
          "i'm unable", "i am unable", "cannot provide", "can't provide",
          "not a building", "not construction", "doesn't appear"
        ];
        const lowerContent = aiContent.toLowerCase();
        const isNotPlan = notPlanKeywords.some(keyword => lowerContent.includes(keyword));
        
        // Check if it's a JSON parse error vs schema validation error
        const isJsonError = parseError?.message?.includes("JSON") || 
                           parseError?.message?.includes("Unexpected token") ||
                           parseError?.message?.includes("Unexpected end");
        const isSchemaError = parseError?.issues?.length > 0;
        
        // Check if the AI returned an empty or minimal response
        const isEmptyResponse = aiContent.length < 100;
        
        let errorMessage: string;
        let hint: string;
        
        if (isEmptyResponse) {
          errorMessage = "The AI couldn't analyze this document. The response was too short.";
          hint = "This may be a temporary issue. Please try again or upload a different PDF.";
        } else if (isNotPlan) {
          errorMessage = "The uploaded documents don't appear to be construction plans. Please upload floor plans, architectural drawings, or building plans for AI scope analysis.";
          hint = "Upload PDF construction plans (floor plans, architectural drawings) instead of invoices or quotes.";
        } else if (isJsonError) {
          // Include partial AI response in hint for debugging
          const responsePreview = aiContent.substring(0, 300).replace(/\n/g, ' ');
          errorMessage = "AI returned an unexpected response format. Please try again.";
          hint = `The AI may have had difficulty processing the document. Response preview: "${responsePreview}..."`;
        } else if (isSchemaError) {
          const fieldErrors = parseError.issues?.map((i: any) => `${i.path?.join('.')}: ${i.message}`).join('; ') || "";
          errorMessage = `Analysis completed but some data couldn't be extracted: ${fieldErrors.substring(0, 200)}`;
          hint = "Some fields couldn't be parsed. Try uploading clearer plans.";
        } else {
          errorMessage = "Failed to parse AI analysis result. The AI could not extract structured data from these documents.";
          hint = "Try uploading clearer or higher quality construction plan documents.";
        }
        
        return res.status(400).json({ 
          error: errorMessage,
          hint: hint
        });
      }

      console.log(`[Plan Analysis] Complete: ${analysisResult.rooms.length} rooms, ${analysisResult.lineItems.length} line items`);

      res.json({
        success: true,
        jobId,
        analysis: analysisResult,
        pagesAnalyzed: images.length,
      });

    } catch (error) {
      console.error("Error analyzing plans:", error);
      res.status(500).json({ error: "Failed to analyze construction plans" });
    }
  });

  // POST /api/jobs/:jobId/scope-analysis - Analyze job's existing file attachments and save results
  app.post("/api/jobs/:jobId/scope-analysis", async (req, res) => {
    try {
      const { jobId } = req.params;
      
      // Get job details including scope selections
      const [job] = await db.select().from(jobtreadJobs).where(eq(jobtreadJobs.jobtreadId, jobId));
      
      // Get business settings for AI configuration
      const [settings] = await db.select().from(businessSettings).limit(1);
      
      // Determine which scope types to focus on
      // Priority: job-level selections > business-level defaults > all types
      const jobScopeSelections = (job?.scopeSelections as string[]) || [];
      const businessScopeDefaults = (settings?.scopeFocus as string[]) || [];
      const scopeTypesToAnalyze = jobScopeSelections.length > 0 
        ? jobScopeSelections 
        : (businessScopeDefaults.length > 0 ? businessScopeDefaults : null);
      
      // Get AI analysis settings
      const detailLevel = settings?.scopeDetailLevel || "detailed";
      const enableRoomBreakdown = settings?.enableRoomBreakdown ?? true;
      const includeCostEstimates = settings?.includeCostEstimates ?? true;
      
      console.log(`[Scope Analysis] Job: ${jobId}, Scope focus: ${scopeTypesToAnalyze?.join(', ') || 'all'}, Detail: ${detailLevel}`);
      
      // Get job files (PDFs in the 'plans' or 'documents' category)
      const files = await db.select().from(jobFiles).where(
        and(
          eq(jobFiles.jobId, jobId),
          sql`${jobFiles.mimeType} = 'application/pdf'`
        )
      );

      if (files.length === 0) {
        return res.status(400).json({ 
          error: "No PDF files found for this job",
          hint: "Upload PDF construction plans to the job first, or use POST /api/jobs/:jobId/analyze-plans with a file upload" 
        });
      }

      console.log(`Found ${files.length} PDF files for job ${jobId}`);

      // Emit starting progress
      emitScopeAnalysisProgress(jobId, {
        stage: "starting",
        percent: 5,
        message: "Starting scope analysis...",
        details: `Found ${files.length} PDF file(s) to analyze`
      });

      // Create initial analysis record
      const [analysisRecord] = await db.insert(jobScopeAnalysis).values({
        jobId,
        status: "processing",
        sourceFileIds: files.map(f => f.id),
      }).returning();

      // Collect all images from all PDFs
      const allImages: Array<{ base64: string; mimeType: string }> = [];
      const objectStorageService = new ObjectStorageService();
      const fileErrors: string[] = [];
      
      // Emit PDF conversion progress
      emitScopeAnalysisProgress(jobId, {
        stage: "converting_pdf",
        percent: 10,
        message: "Converting PDF pages to images...",
        details: `Processing ${files.length} file(s)`
      });
      
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        try {
          console.log(`Processing file ${file.filename} with storageKey: ${file.storageKey}`);
          
          // Update progress for each file
          emitScopeAnalysisProgress(jobId, {
            stage: "converting_pdf",
            percent: 10 + Math.round((i / files.length) * 20),
            message: `Converting PDF ${i + 1} of ${files.length}...`,
            details: file.filename
          });
          
          // Get file content from object storage
          const objectFile = await objectStorageService.getObjectEntityFile(file.storageKey);
          const [content] = await objectFile.download();
          console.log(`Downloaded file ${file.filename}: ${content.length} bytes`);
          
          const base64Content = content.toString('base64');
          
          // Convert PDF to images - use 150 DPI for 50-page support
          // Lower DPI allows more pages while still being readable for construction plans
          const images = await convertPdfToImages(base64Content, { dpi: 150, maxPages: 50 });
          allImages.push(...images);
          
          console.log(`Converted file ${file.filename} to ${images.length} images (150 DPI)`);
        } catch (fileError: any) {
          const errorMsg = `${file.filename}: ${fileError?.message || String(fileError)}`;
          console.error(`Error processing file:`, errorMsg);
          fileErrors.push(errorMsg);
        }
      }

      if (allImages.length === 0) {
        const errorDetail = fileErrors.length > 0 
          ? `File processing errors: ${fileErrors.join('; ')}` 
          : "No images could be extracted from the PDF files";
        
        await db.update(jobScopeAnalysis)
          .set({ status: "failed", errorMessage: errorDetail })
          .where(eq(jobScopeAnalysis.id, analysisRecord.id));
        
        return res.status(400).json({ 
          error: "Failed to convert PDF files for analysis",
          details: errorDetail,
          hint: "Make sure the uploaded files are valid PDF documents with readable content."
        });
      }

      // PRE-CLASSIFICATION STEP: Identify page types (proposed, existing, demolition)
      // This filters out non-proposed pages BEFORE the main analysis to prevent duplicates
      emitScopeAnalysisProgress(jobId, {
        stage: "classifying",
        percent: 25,
        message: "Classifying page types...",
        details: `Identifying proposed vs existing drawings across ${allImages.length} pages`
      });
      
      console.log(`[Scope Analysis] Starting page type classification for ${allImages.length} pages`);
      
      // Classify pages in batches of 10 (lightweight classification)
      const pageClassifications: Array<{ pageNumber: number; planType: string; title: string }> = [];
      const CLASSIFY_BATCH_SIZE = 10;
      const classifyBatches = Math.ceil(allImages.length / CLASSIFY_BATCH_SIZE);
      
      for (let classifyBatch = 0; classifyBatch < classifyBatches; classifyBatch++) {
        const startIdx = classifyBatch * CLASSIFY_BATCH_SIZE;
        const endIdx = Math.min(startIdx + CLASSIFY_BATCH_SIZE, allImages.length);
        const batchImages = allImages.slice(startIdx, endIdx);
        
        try {
          const classifyImageContent = batchImages.map(img => ({
            type: "image_url" as const,
            image_url: {
              url: `data:${img.mimeType};base64,${img.base64}`,
              detail: "low" as const, // Low detail is sufficient for title block reading
            },
          }));
          
          const classifyResponse = await openai.chat.completions.create({
            model: "gpt-4o-mini", // Use mini model for faster, cheaper classification
            messages: [
              {
                role: "system",
                content: `You classify construction drawing pages by type. Look at the TITLE BLOCK (usually bottom right or top) for clues.

Return JSON array: [{"pageNumber": 1, "planType": "proposed|existing|demolition|other", "title": "Page title"}]

CLASSIFICATION RULES:
- "proposed" = New work, design drawings, construction plans (keywords: PROPOSED, NEW, DESIGN, CONSTRUCTION)
- "existing" = Current state, as-built, surveys (keywords: EXISTING, AS BUILT, SURVEY, CURRENT)
- "demolition" = Work to be removed (keywords: DEMOLITION, DEMO, TO BE REMOVED, REMOVE)
- "other" = Cover sheets, schedules, elevations, sections, notes pages, legends

Be STRICT: If you see "EXISTING" or "DEMOLITION" anywhere in the title, classify accordingly.
Only classify as "proposed" if it clearly shows NEW WORK with room dimensions for construction.`
              },
              {
                role: "user",
                content: [
                  { type: "text", text: `Classify these ${batchImages.length} pages (pages ${startIdx + 1}-${endIdx}). Look at title blocks for plan type.` },
                  ...classifyImageContent,
                ],
              },
            ],
            max_tokens: 1000,
            temperature: 0,
            response_format: { type: "json_object" },
          });
          
          const classifyContent = classifyResponse.choices[0]?.message?.content || "{}";
          const parsed = JSON.parse(classifyContent);
          const pages = parsed.pages || parsed.classifications || parsed;
          
          if (Array.isArray(pages)) {
            for (let i = 0; i < pages.length; i++) {
              const page = pages[i];
              pageClassifications.push({
                pageNumber: startIdx + (page.pageNumber || i + 1),
                planType: page.planType || 'unknown',
                title: page.title || `Page ${startIdx + i + 1}`
              });
            }
          }
          
          console.log(`[Scope Analysis] Classified pages ${startIdx + 1}-${endIdx}: ${pages?.length || 0} results`);
        } catch (classifyError: any) {
          console.error(`[Scope Analysis] Classification error for pages ${startIdx + 1}-${endIdx}:`, classifyError?.message);
          // If classification fails, mark pages as unknown (will be processed)
          for (let i = startIdx; i < endIdx; i++) {
            pageClassifications.push({ pageNumber: i + 1, planType: 'unknown', title: `Page ${i + 1}` });
          }
        }
      }
      
      // Filter to only proposed and unknown pages, preserving original page numbers
      const proposedPageInfos = pageClassifications
        .filter(p => p.planType === 'proposed' || p.planType === 'unknown')
        .map((p, idx) => ({ 
          ...p, 
          originalPageNumber: p.pageNumber, 
          imageIndex: p.pageNumber - 1 // 0-based index for allImages array
        }));
      
      const skippedPages = pageClassifications.filter(p => p.planType === 'existing' || p.planType === 'demolition');
      
      console.log(`[Scope Analysis] Page classification complete: ${proposedPageInfos.length} proposed/unknown, ${skippedPages.length} skipped (existing/demolition)`);
      
      if (skippedPages.length > 0) {
        console.log(`[Scope Analysis] Skipped pages: ${skippedPages.map(p => `${p.pageNumber} (${p.planType})`).join(', ')}`);
      }
      
      // Create array of proposed images with their original page numbers preserved
      let proposedImages: Array<{ image: typeof allImages[0]; originalPageNumber: number; planType: string; title: string }> = 
        proposedPageInfos.map(p => ({
          image: allImages[p.imageIndex],
          originalPageNumber: p.originalPageNumber,
          planType: p.planType,
          title: p.title
        })).filter(p => p.image !== undefined);
      
      if (proposedImages.length === 0) {
        // If no proposed pages found, fall back to all pages but warn
        console.log(`[Scope Analysis] WARNING: No proposed pages identified, falling back to all pages`);
        proposedImages = allImages.map((img, idx) => ({
          image: img,
          originalPageNumber: idx + 1,
          planType: 'unknown',
          title: `Page ${idx + 1}`
        }));
      }
      
      // BATCH PROCESSING for large PDFs (up to 50 pages)
      // Process pages in batches of 5 to stay within OpenAI limits
      const BATCH_SIZE = 5;
      const totalPages = proposedImages.length;
      const numBatches = Math.ceil(totalPages / BATCH_SIZE);
      
      console.log(`[Scope Analysis] Processing ${totalPages} PROPOSED pages in ${numBatches} batches of ${BATCH_SIZE} (skipped ${skippedPages.length} existing/demolition pages)`);

      // Build scope focus context for the AI
      const scopeTypeDescriptions: Record<string, string> = {
        plastering: "Plasterboard installation, hanging, trowelling, finishing, wall and ceiling sheeting",
        insulation: "Thermal and acoustic insulation batts, R-values (R2.0-R6.0), ceiling and wall insulation",
        framing: "Timber and steel ceiling battens, wall studs, noggins, furring channels, tracks",
        cladding: "External cladding, wall panels, weatherboards, facade materials",
        cornices: "Cove cornices, decorative profiles, square set, shadowline finishes",
        ceilings: "Ceiling systems, suspended ceilings, bulkheads, coffers, raked ceilings, soffits",
        venetian: "Venetian plaster, polished finishes, decorative render, textured walls",
        acoustic: "Acoustic panels, sound insulation, noise reduction materials, party walls",
        fire_rating: "Fire-rated plasterboard, fire barriers, fire-rated systems, compliance"
      };

      let scopeFocusText = "";
      if (scopeTypesToAnalyze && scopeTypesToAnalyze.length > 0) {
        const focusDescriptions = scopeTypesToAnalyze
          .map(type => scopeTypeDescriptions[type] || type)
          .join("\n- ");
        scopeFocusText = `\n\n**SCOPE FOCUS PRIORITY:**
This job requires DETAILED analysis of the following scope types (prioritize these):
- ${focusDescriptions}

Generate MORE line items and GREATER detail for these prioritized scope types.`;
      }

      const detailLevelText = detailLevel === "comprehensive" 
        ? "Provide MAXIMUM detail: every measurement, every room, every material specification, every labor task. Include notes on quality levels, finish types, and specifications."
        : detailLevel === "detailed"
        ? "Provide DETAILED analysis: all rooms, all measurements, all line items with quantities."
        : detailLevel === "standard"
        ? "Provide STANDARD analysis: key rooms, major measurements, main line items."
        : "Provide BRIEF analysis: summary measurements, grouped line items, overall scope.";

      const roomBreakdownText = enableRoomBreakdown
        ? "Extract EACH INDIVIDUAL ROOM separately with its own measurements (NOT floor levels or zones)."
        : "Group areas by zone/level for simpler output.";

      const costEstimatesText = includeCostEstimates
        ? "Include preliminary cost range estimates where possible based on typical Australian rates."
        : "Do NOT include cost estimates.";

      // Store batch results for merging - keep both raw and converted for full data preservation
      const batchResults: any[] = [];
      const rawBatchResults: any[] = []; // Preserve original AI responses with projectModel
      const batchStatuses: Array<{ batch: number; pages: string; success: boolean; error?: string; itemCount: number }> = [];
      let totalRooms: any[] = [];
      let totalLineItems: any[] = [];
      let totalFacts: any[] = [];
      let allTradePacks: any = {};
      let allNotes: string[] = [];
      let allPages: any[] = [];
      let allHeights: any[] = [];
      let allWindows: any[] = [];
      let allDoors: any[] = [];
      let overallConfidence = 0;
      let projectInfo: any = {};

      // Process each batch (using proposedImages which excludes existing/demolition pages)
      for (let batchIndex = 0; batchIndex < numBatches; batchIndex++) {
        const startIdx = batchIndex * BATCH_SIZE;
        const endIdx = Math.min(startIdx + BATCH_SIZE, totalPages);
        const batchProposedImages = proposedImages.slice(startIdx, endIdx);
        // Use original page numbers for reporting (e.g., "pages 1, 3, 5" instead of "pages 1-3")
        const originalPageNums = batchProposedImages.map(p => p.originalPageNumber);
        const pageRange = originalPageNums.length <= 3 
          ? originalPageNums.join(', ')
          : `${originalPageNums[0]}-${originalPageNums[originalPageNums.length - 1]}`;
        
        // Emit progress for this batch
        const progressPercent = 30 + Math.round((batchIndex / numBatches) * 50);
        emitScopeAnalysisProgress(jobId, {
          stage: "analyzing",
          percent: progressPercent,
          message: `Analyzing batch ${batchIndex + 1} of ${numBatches}...`,
          details: `Processing pages ${pageRange} of ${totalPages}`
        });

        console.log(`[Scope Analysis] Batch ${batchIndex + 1}/${numBatches}: Pages ${pageRange}`);

        // Build image content for this batch (access the nested .image property)
        const imageContent: Array<{ type: "image_url"; image_url: { url: string; detail: "high" | "low" | "auto" } }> = batchProposedImages.map(p => ({
          type: "image_url" as const,
          image_url: {
            url: `data:${p.image.mimeType};base64,${p.image.base64}`,
            detail: "auto" as const,
          },
        }));

        try {
          const response = await openai.chat.completions.create({
            model: "gpt-4o",
            messages: [
              {
                role: "system",
                content: PLAN_ANALYSIS_PROMPT,
              },
              {
                role: "user",
                content: [
                  {
                    type: "text",
                    text: `VISUALLY EXAMINE these construction plan pages (pages ${pageRange} of ${totalPages} total).

**CRITICAL: IDENTIFY PLAN TYPE FIRST**
Before extracting any measurements, determine the drawing type:
- Look at the title block for "PROPOSED", "EXISTING", "DEMOLITION", etc.
- ONLY extract measurements from PROPOSED/NEW WORK drawings
- SKIP any EXISTING or DEMOLITION plans - report them as "skipped" in notes

For each page, include in projectModel.pages:
- pageNumber, planType ("proposed", "existing", "demolition", "unknown"), title

${scopeFocusText}

**ANALYSIS SETTINGS:**
- Detail Level: ${detailLevelText}
- Room Breakdown: ${roomBreakdownText}
- Cost Estimates: ${costEstimatesText}
- This is batch ${batchIndex + 1} of ${numBatches} - extract all data from these specific pages

**REQUIRED OUTPUT (FROM PROPOSED PLANS ONLY):**
1. List ALL rooms with their dimensions (length x width) and calculate areas
2. Identify ALL ceiling types (flat, raked, external soffits, bulkheads)
3. Extract ALL insulation R-values if visible (ceiling R-value, wall R-value)
4. Calculate total ceiling area, wall area, and cornice perimeter
5. Generate comprehensive line items for: Framing/Battens, Insulation, Plastering (hanging), Plastering (trowelling), Plastering (materials), and Cornices
6. Write a detailed scope of works text covering plastering and insulation requirements

If ALL pages in this batch are EXISTING/DEMOLITION plans, return empty rooms and lineItems arrays with a note explaining why.

Be THOROUGH on PROPOSED plans. Job ID: ${jobId}`,
                  },
                  ...imageContent,
                ],
              },
            ],
            max_tokens: 8192,
            temperature: 0.1,
            response_format: { type: "json_object" },
          });

          const aiContent = response.choices[0]?.message?.content || "";
          console.log(`[Scope Analysis] Batch ${batchIndex + 1} response: ${aiContent.length} chars`);

          try {
            const batchParsed = JSON.parse(aiContent.trim());
            const batchConverted = convertToLegacyFormat(batchParsed);
            batchResults.push(batchConverted);
            rawBatchResults.push(batchParsed); // Keep raw for projectModel preservation

            // Merge rooms using normalized names for proper deduplication
            // e.g., "Bed 2" and "Bedroom 2" will match as the same room
            if (batchConverted.rooms) {
              for (const room of batchConverted.rooms) {
                // Normalize room name and level for consistent matching
                const normalizedName = normalizeRoomName(room.name || '');
                const normalizedLevel = normalizeLevel(room.level);
                const roomArea = room.areaSqm || 0;
                
                // Find existing room with same normalized name + level
                // Also check if areas are within 20% tolerance (to handle minor measurement differences)
                const existingRoom = totalRooms.find(r => {
                  const rNormalized = normalizeRoomName(r.name || '');
                  const rLevel = normalizeLevel(r.level);
                  const rArea = r.areaSqm || 0;
                  
                  // Must match normalized name and level
                  if (rNormalized !== normalizedName || rLevel !== normalizedLevel) {
                    return false;
                  }
                  
                  // If areas are within 20% tolerance, consider them the same room
                  if (rArea > 0 && roomArea > 0) {
                    const areaDiff = Math.abs(rArea - roomArea) / Math.max(rArea, roomArea);
                    return areaDiff < 0.2; // 20% tolerance
                  }
                  
                  return true; // No area to compare, match by name+level only
                });
                
                if (!existingRoom) {
                  // Add room with normalized name for display consistency
                  totalRooms.push({ 
                    ...room, 
                    name: normalizedName, // Use normalized name
                    level: normalizedLevel, // Use normalized level
                    originalName: room.name, // Keep original for reference
                    sourceBatch: batchIndex + 1, 
                    sourcePages: pageRange 
                  });
                } else {
                  // Room already exists - keep the one with larger area (likely the proposed version)
                  if ((room.areaSqm || 0) > (existingRoom.areaSqm || 0)) {
                    existingRoom.areaSqm = room.areaSqm;
                    existingRoom.lengthM = room.lengthM;
                    existingRoom.widthM = room.widthM;
                    existingRoom.ceilingHeightM = room.ceilingHeightM;
                    existingRoom.sourceBatch = batchIndex + 1;
                    existingRoom.sourcePages = pageRange;
                  }
                }
              }
            }
            
            // Track batch success
            batchStatuses.push({
              batch: batchIndex + 1,
              pages: pageRange,
              success: true,
              itemCount: (batchConverted.lineItems?.length || 0) + (batchConverted.rooms?.length || 0)
            });

            // Merge line items (use highest confidence instead of summing to prevent inflation)
            // The AI may output whole-building quantities in each batch, so summing would double-count
            if (batchConverted.lineItems) {
              for (const item of batchConverted.lineItems) {
                const existing = totalLineItems.find(li => 
                  li.description === item.description && 
                  li.costGroupPath === item.costGroupPath &&
                  li.unit === item.unit // Must have same unit to match
                );
                if (existing) {
                  // Keep higher confidence value instead of summing
                  const existingConf = existing.confidence || 0.5;
                  const newConf = item.confidence || 0.5;
                  if (newConf > existingConf) {
                    existing.quantity = item.quantity;
                    existing.confidence = item.confidence;
                  }
                } else {
                  totalLineItems.push({ ...item });
                }
              }
            }

            // Merge projectModel data
            if (batchParsed.projectModel) {
              // Facts
              if (batchParsed.projectModel.facts) {
                totalFacts.push(...batchParsed.projectModel.facts);
              }
              // Pages - add batch context
              if (batchParsed.projectModel.pages) {
                for (const page of batchParsed.projectModel.pages) {
                  allPages.push({ ...page, batchIndex: batchIndex + 1 });
                }
              }
              // Heights
              if (batchParsed.projectModel.heights) {
                allHeights.push(...batchParsed.projectModel.heights);
              }
              // Openings
              if (batchParsed.projectModel.openings?.windows) {
                allWindows.push(...batchParsed.projectModel.openings.windows);
              }
              if (batchParsed.projectModel.openings?.doors) {
                allDoors.push(...batchParsed.projectModel.openings.doors);
              }
              // Project info (take first non-empty)
              if (batchParsed.projectModel.projectInfo && Object.keys(projectInfo).length === 0) {
                projectInfo = batchParsed.projectModel.projectInfo;
              }
            }

            // Merge trade packs (use highest confidence instead of summing to prevent inflation)
            // When the same item appears in multiple batches (e.g., AI sees schedules on multiple pages),
            // summing would cause 2x/3x inflation. Instead, keep the highest confidence value.
            if (batchParsed.tradePacks) {
              for (const [tradeName, tradePack] of Object.entries(batchParsed.tradePacks as Record<string, any>)) {
                if (!allTradePacks[tradeName]) {
                  allTradePacks[tradeName] = { scopeItems: [], flags: [] };
                }
                if (tradePack?.scopeItems) {
                  for (const item of tradePack.scopeItems) {
                    const existing = allTradePacks[tradeName].scopeItems.find((si: any) => 
                      si.item === item.item && 
                      si.costGroupPath === item.costGroupPath &&
                      si.unit === item.unit // Must have same unit to match
                    );
                    if (existing) {
                      // Use confidence-based selection: keep the higher confidence value
                      // This prevents double-counting when same items appear across batches
                      const existingConf = existing.confidence || 0.5;
                      const newConf = item.confidence || 0.5;
                      if (newConf > existingConf) {
                        // Replace with higher confidence item
                        existing.quantity = item.quantity;
                        existing.confidence = item.confidence;
                        existing.quantityFormula = item.quantityFormula;
                        existing.needsConfirmation = item.needsConfirmation;
                      }
                      // If same confidence, keep existing (first one wins)
                    } else {
                      allTradePacks[tradeName].scopeItems.push({ ...item });
                    }
                  }
                }
                if (tradePack?.flags) {
                  // Deduplicate flags
                  for (const flag of tradePack.flags) {
                    if (!allTradePacks[tradeName].flags.includes(flag)) {
                      allTradePacks[tradeName].flags.push(flag);
                    }
                  }
                }
              }
            }

            // Collect notes
            if (batchConverted.notes) {
              allNotes.push(...batchConverted.notes);
            }

            overallConfidence += batchConverted.confidence || 0.5;

            console.log(`[Scope Analysis] Batch ${batchIndex + 1} merged: ${batchConverted.rooms?.length || 0} rooms, ${batchConverted.lineItems?.length || 0} line items`);
          } catch (parseError: any) {
            console.error(`[Scope Analysis] Batch ${batchIndex + 1} parse error:`, parseError?.message);
            batchStatuses.push({
              batch: batchIndex + 1,
              pages: pageRange,
              success: false,
              error: `Parse error: ${parseError?.message?.substring(0, 100) || 'Unknown'}`,
              itemCount: 0
            });
            // Continue with other batches
          }
        } catch (aiError: any) {
          console.error(`[Scope Analysis] Batch ${batchIndex + 1} AI error:`, aiError?.message);
          batchStatuses.push({
            batch: batchIndex + 1,
            pages: pageRange,
            success: false,
            error: `AI error: ${aiError?.message?.substring(0, 100) || 'Unknown'}`,
            itemCount: 0
          });
          // Continue with other batches rather than failing completely
        }
      }

      // Check if we got any results
      if (batchResults.length === 0) {
        emitScopeAnalysisProgress(jobId, {
          stage: "failed",
          percent: 0,
          message: "AI analysis failed",
          details: "Could not extract data from any pages"
        });
        
        await db.update(jobScopeAnalysis)
          .set({ status: "failed", errorMessage: "AI analysis failed for all batches" })
          .where(eq(jobScopeAnalysis.id, analysisRecord.id));
        
        return res.status(500).json({
          error: "AI analysis failed",
          hint: "The AI could not extract data from any pages. Please try again or upload different documents."
        });
      }

      // Emit parsing progress
      emitScopeAnalysisProgress(jobId, {
        stage: "parsing",
        percent: 85,
        message: "Merging results from all pages...",
        details: `Combining data from ${batchResults.length} batches`
      });

      console.log(`[Scope Analysis] Merged totals: ${totalRooms.length} rooms, ${totalLineItems.length} line items from ${batchResults.length} batches`);

      // Build merged result - use properly collected data from all batches
      // IMPORTANT: Calculate totals from merged rooms to prevent double-counting across batches
      // When multiple batches analyze the same building (e.g., different pages show same rooms),
      // summing batch totals would inflate the results
      const derivedTotalArea = totalRooms.reduce((sum, r) => sum + (r.areaSqm || 0), 0);
      
      // Wall area = ceiling area × 1.5 (industry standard for typical residential)
      // This is more reliable than summing batch totals which may be duplicated
      const derivedWallArea = derivedTotalArea * 1.5;
      const derivedCeilingArea = derivedTotalArea;
      
      // For labor hours, take the maximum from any batch (not sum) since each batch
      // may estimate total project hours
      const maxEstimatedHours = Math.max(...batchResults.map(b => b.estimatedHours || 0), 0);
      
      const mergedResult = {
        documentType: batchResults[0]?.documentType || "floor_plan",
        rooms: totalRooms,
        lineItems: totalLineItems,
        takeoffMeasurements: batchResults.flatMap(b => b.takeoffMeasurements || []),
        scopeText: batchResults.map(b => b.scopeText || "").filter(Boolean).join("\n\n"),
        totalAreaSqm: derivedTotalArea,
        totalWallAreaSqm: derivedWallArea,
        totalCeilingAreaSqm: derivedCeilingArea,
        estimatedHours: maxEstimatedHours,
        suggestedBudgetItems: batchResults.flatMap(b => b.suggestedBudgetItems || []),
        confidence: batchResults.length > 0 ? overallConfidence / batchResults.length : 0.5,
        notes: [...new Set(allNotes)],
        projectModel: {
          pages: allPages, // Use properly collected pages with batch context
          rooms: totalRooms,
          facts: totalFacts,
          heights: allHeights, // Use properly collected heights
          openings: {
            windows: allWindows, // Use properly collected windows
            doors: allDoors,     // Use properly collected doors
          },
          projectInfo: projectInfo, // Use first non-empty project info found
        },
        tradePacks: allTradePacks,
        batchesProcessed: batchResults.length,
        totalPagesAnalyzed: totalPages,
        batchStatuses: batchStatuses,
      };

      // Now use mergedResult for final processing
      const aiContent = JSON.stringify(mergedResult);
      
      console.log(`[Scope Analysis] AI response length: ${aiContent.length} chars`);
      console.log(`[Scope Analysis] Raw response preview (500 chars):`, aiContent.substring(0, 500));
      
      // Parse JSON from response - with response_format: json_object, it should be valid JSON
      let analysisResult: ScopeAnalysisResult;
      try {
        // With response_format: json_object, parse directly
        const rawParsed = JSON.parse(aiContent.trim());
        
        // Check if new format (with tradePacks/projectModel) and convert to legacy if needed
        const converted = convertToLegacyFormat(rawParsed);
        
        console.log(`[Scope Analysis] Parsed JSON - projectModel: ${rawParsed.projectModel ? 'yes' : 'no'}, tradePacks: ${rawParsed.tradePacks ? Object.keys(rawParsed.tradePacks).join(',') : 'none'}`);
        console.log(`[Scope Analysis] Facts extracted: ${rawParsed.projectModel?.facts?.length || 0}`);
        console.log(`[Scope Analysis] Rooms: ${converted.rooms?.length || 0}, LineItems: ${converted.lineItems?.length || 0}`);
        
        // Validate with Zod schema, providing defaults for optional fields
        analysisResult = scopeAnalysisResultSchema.parse({
          documentType: converted.documentType || "floor_plan",
          rooms: converted.rooms || [],
          lineItems: converted.lineItems || [],
          takeoffMeasurements: converted.takeoffMeasurements || [],
          scopeText: converted.scopeText || "",
          totalAreaSqm: converted.totalAreaSqm ?? null,
          totalWallAreaSqm: converted.totalWallAreaSqm ?? null,
          totalCeilingAreaSqm: converted.totalCeilingAreaSqm ?? null,
          estimatedHours: converted.estimatedHours ?? null,
          suggestedBudgetItems: converted.suggestedBudgetItems || [],
          confidence: converted.confidence ?? 0.5,
          notes: converted.notes || [],
          complianceInfo: converted.complianceInfo || undefined,
        });
        
        // Store extended data (projectModel, tradePacks) for new frontend features
        (analysisResult as any).projectModel = rawParsed.projectModel;
        (analysisResult as any).tradePacks = rawParsed.tradePacks;
        
        // Build room-level scope breakdowns for takeoff display
        buildRoomScopesFromRooms(analysisResult);
        
        // Post-processing validation: Normalize unrealistic quantities based on measured area
        // This catches cases where AI outputs unrealistic values despite prompt guidance
        // Use analysisResult totals (which come from mergedResult)
        const validationCeilingArea = analysisResult.totalCeilingAreaSqm || converted.totalAreaSqm || 100;
        const validationWallArea = analysisResult.totalWallAreaSqm || validationCeilingArea * 1.5;
        const totalBoardArea = validationCeilingArea + validationWallArea;
        
        // Access tradePacks from analysisResult (where we stored it)
        const tradePacks = (analysisResult as any).tradePacks;
        if (totalBoardArea > 0 && tradePacks?.plaster?.scopeItems) {
          const expectedMaxHangingHours = Math.ceil(totalBoardArea / 8); // Worst case: 8 sqm/hr
          const expectedMaxTrowellingHours = Math.ceil(totalBoardArea / 5); // Worst case: 5 sqm/hr
          
          console.log(`[Scope Analysis] Validation - totalBoard: ${totalBoardArea.toFixed(0)} sqm, maxHanging: ${expectedMaxHangingHours} hrs, maxTrowel: ${expectedMaxTrowellingHours} hrs`);
          
          for (const item of tradePacks.plaster.scopeItems) {
            // Validate and cap labor hours if they exceed reasonable maximums
            if (item.unit === 'hrs') {
              const itemLower = (item.item || '').toLowerCase();
              if (itemLower.includes('hang') && item.quantity > expectedMaxHangingHours) {
                console.log(`[Scope Analysis] Capping hanging hours from ${item.quantity} to ${expectedMaxHangingHours}`);
                item.quantity = expectedMaxHangingHours;
                item.needsConfirmation = true;
              }
              if (itemLower.includes('trowel') && item.quantity > expectedMaxTrowellingHours) {
                console.log(`[Scope Analysis] Capping trowelling hours from ${item.quantity} to ${expectedMaxTrowellingHours}`);
                item.quantity = expectedMaxTrowellingHours;
                item.needsConfirmation = true;
              }
            }
            // Validate material quantities - plasterboard shouldn't exceed total board area significantly
            if (item.unit === 'sqm' && (item.item || '').toLowerCase().includes('plaster')) {
              const maxBoardQty = totalBoardArea * 1.2; // Allow 20% buffer for waste
              if (item.quantity > maxBoardQty && maxBoardQty > 0) {
                console.log(`[Scope Analysis] Capping board area from ${item.quantity} to ${maxBoardQty.toFixed(0)} sqm`);
                item.quantity = Math.round(maxBoardQty);
                item.needsConfirmation = true;
              }
            }
          }
        }
        
        console.log(`[Scope Analysis] Parsed successfully: ${analysisResult.rooms.length} rooms, ${analysisResult.lineItems.length} line items`);
      } catch (parseError: any) {
        console.error("[Scope Analysis] Failed to parse AI response:", parseError?.message || parseError);
        console.log("[Scope Analysis] Raw AI response (first 2000 chars):", aiContent.substring(0, 2000));
        console.log("[Scope Analysis] Parse error details:", JSON.stringify(parseError, null, 2));
        
        // Detect if the AI indicated the documents aren't construction plans
        const notPlanKeywords = [
          "invoice", "quote", "receipt", "bill", "payment", "statement",
          "not a construction plan", "not construction plans", "cannot extract",
          "no floor plan", "no architectural", "not a floor plan",
          "unable to extract", "cannot analyze", "not able to", "i cannot",
          "i'm unable", "i am unable", "cannot provide", "can't provide",
          "not a building", "not construction", "doesn't appear"
        ];
        const lowerContent = aiContent.toLowerCase();
        const isNotPlan = notPlanKeywords.some(keyword => lowerContent.includes(keyword));
        
        // Check if it's a JSON parse error vs schema validation error
        const isJsonError = parseError?.message?.includes("JSON") || 
                           parseError?.message?.includes("Unexpected token") ||
                           parseError?.message?.includes("Unexpected end");
        const isSchemaError = parseError?.issues?.length > 0;
        
        // Check if the AI returned an empty or minimal response
        const isEmptyResponse = aiContent.length < 100;
        
        let errorMessage: string;
        let hint: string;
        
        if (isEmptyResponse) {
          errorMessage = "The AI couldn't analyze this document. The response was too short.";
          hint = "This may be a temporary issue. Please try again or upload a different PDF.";
        } else if (isNotPlan) {
          errorMessage = "The uploaded documents don't appear to be construction plans. Please upload floor plans, architectural drawings, or building plans for AI scope analysis.";
          hint = "Upload PDF construction plans (floor plans, architectural drawings) instead of invoices or quotes.";
        } else if (isJsonError) {
          // Include partial AI response in hint for debugging
          const responsePreview = aiContent.substring(0, 300).replace(/\n/g, ' ');
          errorMessage = "AI returned an unexpected response format. Please try again.";
          hint = `The AI may have had difficulty processing the document. Response preview: "${responsePreview}..."`;
        } else if (isSchemaError) {
          const fieldErrors = parseError.issues?.map((i: any) => `${i.path?.join('.')}: ${i.message}`).join('; ') || "";
          errorMessage = `Analysis completed but some data couldn't be extracted: ${fieldErrors.substring(0, 200)}`;
          hint = "Some fields couldn't be parsed. Try uploading clearer plans.";
        } else {
          errorMessage = "Failed to parse AI analysis result. The AI could not extract structured data from these documents.";
          hint = "Try uploading clearer or higher quality construction plan documents.";
        }
        
        await db.update(jobScopeAnalysis)
          .set({ 
            status: "failed", 
            errorMessage: errorMessage,
          })
          .where(eq(jobScopeAnalysis.id, analysisRecord.id));
        
        return res.status(400).json({ 
          error: errorMessage,
          hint: hint
        });
      }

      // Emit saving progress
      emitScopeAnalysisProgress(jobId, {
        stage: "saving",
        percent: 90,
        message: "Saving results...",
        details: `Found ${analysisResult.rooms.length} rooms and ${analysisResult.lineItems.length} scope items`
      });

      // Update analysis record with results
      await db.update(jobScopeAnalysis)
        .set({
          status: "completed",
          rooms: analysisResult.rooms,
          lineItems: analysisResult.lineItems,
          takeoffMeasurements: analysisResult.takeoffMeasurements || [],
          scopeText: analysisResult.scopeText,
          totalAreaSqm: analysisResult.totalAreaSqm,
          totalWallAreaSqm: analysisResult.totalWallAreaSqm || null,
          totalCeilingAreaSqm: analysisResult.totalCeilingAreaSqm || null,
          estimatedHours: analysisResult.estimatedHours,
          suggestedBudgetItems: analysisResult.suggestedBudgetItems || [],
          confidence: analysisResult.confidence,
          notes: analysisResult.notes || [],
          updatedAt: new Date(),
        })
        .where(eq(jobScopeAnalysis.id, analysisRecord.id));

      console.log(`Scope analysis saved for job ${jobId}: ${analysisResult.rooms.length} rooms, ${analysisResult.lineItems.length} line items`);

      // Emit complete progress
      emitScopeAnalysisProgress(jobId, {
        stage: "complete",
        percent: 100,
        message: "Analysis complete!",
        details: `Found ${analysisResult.rooms.length} rooms and ${analysisResult.lineItems.length} scope items`
      });

      res.json({
        success: true,
        jobId,
        analysisId: analysisRecord.id,
        analysis: analysisResult,
        filesAnalyzed: files.length,
        pagesAnalyzed: totalPages,
        batchesProcessed: batchResults.length,
      });

    } catch (error) {
      console.error("Error analyzing job scope:", error);
      res.status(500).json({ error: "Failed to analyze job scope" });
    }
  });

  // GET /api/jobs/:jobId/scope-analysis - Get saved scope analysis for a job
  app.get("/api/jobs/:jobId/scope-analysis", async (req, res) => {
    try {
      const { jobId } = req.params;
      
      // Get the most recent analysis for this job
      const analyses = await db.select()
        .from(jobScopeAnalysis)
        .where(eq(jobScopeAnalysis.jobId, jobId))
        .orderBy(sql`${jobScopeAnalysis.createdAt} DESC`)
        .limit(10);

      if (analyses.length === 0) {
        return res.status(404).json({ 
          error: "No scope analysis found for this job",
          hint: "Use POST /api/jobs/:jobId/scope-analysis to analyze job files, or POST /api/jobs/:jobId/analyze-plans with a file upload"
        });
      }

      // Return the most recent completed analysis, or the most recent of any status
      const completedAnalysis = analyses.find(a => a.status === 'completed');
      const primaryAnalysis = completedAnalysis || analyses[0];
      
      // Enrich completed analyses with roomScopes (regenerated from rooms data)
      const enrichedPrimary = { ...primaryAnalysis };
      if (enrichedPrimary.rooms && enrichedPrimary.rooms.length > 0) {
        // Build tradePacks with roomScopes from stored rooms
        buildRoomScopesFromRooms(enrichedPrimary);
      }
      
      // Also enrich history items
      const enrichedHistory = analyses.map(a => {
        if (a.rooms && a.rooms.length > 0) {
          const enriched = { ...a };
          buildRoomScopesFromRooms(enriched);
          return enriched;
        }
        return a;
      });

      res.json({
        current: enrichedPrimary,
        history: enrichedHistory,
      });

    } catch (error) {
      console.error("Error fetching scope analysis:", error);
      res.status(500).json({ error: "Failed to fetch scope analysis" });
    }
  });

  // ============================================
  // AI IMPORT ROUTES
  // ============================================

  // POST /api/imports - Create new import session with uploaded CSV
  app.post("/api/imports", csvUpload.single('file'), async (req, res) => {
    try {
      const { entityType } = req.body;
      const validTypes = ['jobs', 'customers', 'vendors', 'employees', 'timesheets', 'budgets', 'quotes'];
      const financialTypes = ['budgets', 'quotes'];
      
      if (!entityType || !validTypes.includes(entityType)) {
        return res.status(400).json({ 
          error: "Invalid entity type",
          validTypes
        });
      }
      
      // RBAC: Only admin/director can import financial data (budgets, quotes)
      if (financialTypes.includes(entityType)) {
        const user = (req as any).user;
        if (!user) {
          return res.status(401).json({ error: "Authentication required" });
        }
        if (user.role !== "admin" && user.role !== "director") {
          return res.status(403).json({ error: "Only administrators and directors can import financial data" });
        }
      }

      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const csvContent = req.file.buffer.toString('utf-8');
      const fileName = req.file.originalname;
      
      // Get user ID from session if available
      const userId = (req as any).user?.id;

      const importSession = await aiImportService.createImportSession(
        entityType as aiImportService.EntityType,
        fileName,
        csvContent,
        userId
      );

      res.status(201).json({
        success: true,
        import: importSession,
        message: `Import session created with ${importSession.totalRows} rows`,
      });

    } catch (error) {
      console.error("Error creating import session:", error);
      res.status(500).json({ error: "Failed to create import session" });
    }
  });

  // GET /api/imports - List recent imports
  app.get("/api/imports", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 20;
      const imports = await aiImportService.listRecentImports(limit);
      res.json({ imports });
    } catch (error) {
      console.error("Error listing imports:", error);
      res.status(500).json({ error: "Failed to list imports" });
    }
  });

  // GET /api/imports/:id - Get import status and preview
  app.get("/api/imports/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid import ID" });
      }

      const importSession = await aiImportService.getImportSession(id);
      if (!importSession) {
        return res.status(404).json({ error: "Import not found" });
      }

      const items = await aiImportService.getImportItems(id);

      res.json({
        import: importSession,
        items: items.slice(0, 100),
        itemCount: items.length,
        fieldDefinitions: aiImportService.ENTITY_FIELD_DEFINITIONS[importSession.entityType as aiImportService.EntityType],
      });

    } catch (error) {
      console.error("Error fetching import:", error);
      res.status(500).json({ error: "Failed to fetch import" });
    }
  });

  // POST /api/imports/:id/analyze - Run AI column analysis
  app.post("/api/imports/:id/analyze", async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid import ID" });
      }

      const importSession = await aiImportService.getImportSession(id);
      if (!importSession) {
        return res.status(404).json({ error: "Import not found" });
      }

      const mappings = await aiImportService.runAIAnalysis(id);
      const fieldDefs = aiImportService.ENTITY_FIELD_DEFINITIONS[importSession.entityType as aiImportService.EntityType] || [];

      // Return format that matches ImportAnalysis interface expected by client
      res.json({
        id,
        columns: mappings,
        totalRows: importSession.totalRows || 0,
        availableFields: fieldDefs.map((f: { field: string; label: string }) => ({ 
          value: f.field, 
          label: f.label 
        })),
      });

    } catch (error) {
      console.error("Error analyzing import:", error);
      res.status(500).json({ error: "Failed to analyze import columns" });
    }
  });

  // PATCH /api/imports/:id/mappings - Update column mappings
  app.patch("/api/imports/:id/mappings", async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid import ID" });
      }

      const { mappings } = req.body;
      if (!Array.isArray(mappings)) {
        return res.status(400).json({ error: "Mappings must be an array" });
      }

      const importSession = await aiImportService.getImportSession(id);
      if (!importSession) {
        return res.status(404).json({ error: "Import not found" });
      }

      await aiImportService.updateMappings(id, mappings);

      res.json({
        success: true,
        message: "Mappings updated",
      });

    } catch (error) {
      console.error("Error updating mappings:", error);
      res.status(500).json({ error: "Failed to update mappings" });
    }
  });

  // POST /api/imports/:id/preview - Generate preview of mapped data
  app.post("/api/imports/:id/preview", async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid import ID" });
      }

      const importSession = await aiImportService.getImportSession(id);
      if (!importSession) {
        return res.status(404).json({ error: "Import not found" });
      }

      if (!importSession.columnMappings || importSession.columnMappings.length === 0) {
        return res.status(400).json({ 
          error: "No column mappings set. Run /analyze first or set mappings manually." 
        });
      }

      const preview = await aiImportService.generatePreview(id);
      
      const validCount = preview.filter(p => p.status === 'valid').length;
      const matchedCount = preview.filter(p => p.match?.matched).length;
      const errorCount = preview.filter(p => p.status === 'invalid').length;

      // Format rows to match PreviewRow interface expected by client
      const rows = preview.map((p, index) => ({
        rowNumber: p.rowNumber ?? index + 1,
        status: p.status === 'invalid' ? 'error' as const : p.match?.matched ? 'matched' as const : 'valid' as const,
        data: p.mappedData || {},
        errors: p.validationErrors || [],
        matchedRecord: p.match?.matched ? { id: String(p.match.matchedRecordId || ''), name: p.match.matchReason || '' } : undefined,
      }));

      res.json({
        rows,
        summary: {
          total: preview.length,
          valid: validCount,
          matched: matchedCount,
          errors: errorCount,
        },
      });

    } catch (error) {
      console.error("Error generating preview:", error);
      res.status(500).json({ error: "Failed to generate import preview" });
    }
  });

  // POST /api/imports/:id/execute - Execute the import
  app.post("/api/imports/:id/execute", async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid import ID" });
      }

      // Get duplicate handling preference from request body
      const duplicateAction = req.body?.duplicateAction || "skip"; // "skip" or "update"

      const importSession = await aiImportService.getImportSession(id);
      if (!importSession) {
        return res.status(404).json({ error: "Import not found" });
      }

      if (importSession.status === 'completed') {
        return res.status(400).json({ error: "Import already executed" });
      }

      if (importSession.status === 'importing') {
        return res.status(400).json({ error: "Import already in progress" });
      }

      // Pass duplicateAction to executeImport
      const result = await aiImportService.executeImport(id, { duplicateAction });
      
      const hasRecordsCreated = (result.successCount || 0) > 0;
      const hasUpdated = (result.updatedCount || 0) > 0;
      const hasErrors = (result.errors || []).length > 0;

      // Format to match ImportResult interface expected by client
      res.json({
        success: hasRecordsCreated || hasUpdated || (!hasErrors && result.skipCount === 0),
        created: result.successCount || 0,
        updated: result.updatedCount || 0,
        skipped: result.skipCount || 0,
        errors: (result.errors || []).map((e: any, i: number) => ({
          row: e.rowNumber || i + 1,
          message: e.error || e.message || 'Unknown error',
        })),
        message: hasRecordsCreated || hasUpdated
          ? `Successfully created ${result.successCount || 0} and updated ${result.updatedCount || 0} record(s)`
          : result.skipCount > 0 
            ? `All ${result.skipCount} record(s) were skipped (already exist in system)`
            : hasErrors 
              ? `Import failed with ${result.errors.length} error(s)` 
              : "No records to import",
      });

    } catch (error) {
      console.error("Error executing import:", error);
      res.status(500).json({ error: "Failed to execute import" });
    }
  });

  return httpServer;
}
