import { createHash } from "crypto";
import { storage } from "./storage";
import type { ProcessedEmail, DuplicateGroup } from "@shared/schema";

export interface DuplicateDetectionResult {
  duplicateHash: string;
  isDuplicate: boolean;
  duplicateGroupId?: number;
  existingDuplicates: ProcessedEmail[];
}

export interface DuplicateCheckResult {
  duplicateCheckHash: string;
  isDuplicate: boolean;
  duplicateOfId: number | null;
  originalInvoice: ProcessedEmail | null;
}

// Original hash: vendor + total + date (for backward compatibility)
export function generateDuplicateHash(
  vendorName: string | null,
  total: number | null,
  invoiceDate: string | null
): string {
  const normalizedVendor = (vendorName || "").toLowerCase().trim();
  const roundedTotal = total !== null ? Math.round(total * 100) / 100 : 0;
  const normalizedDate = (invoiceDate || "").trim();
  
  const hashInput = `${normalizedVendor}|${roundedTotal.toFixed(2)}|${normalizedDate}`;
  
  return createHash("sha256").update(hashInput).digest("hex").substring(0, 32);
}

// New improved hash: vendor + invoice number + total (more accurate for duplicate detection)
export function generateDuplicateCheckHash(
  vendorName: string | null,
  invoiceNumber: string | null,
  total: number | null
): string {
  // Normalize vendor name: lowercase, trim, remove common suffixes
  const normalizedVendor = normalizeVendorName(vendorName || "");
  // Normalize invoice number: remove spaces, uppercase
  const normalizedInvoiceNumber = (invoiceNumber || "").replace(/\s+/g, "").toUpperCase().trim();
  // Round total to 2 decimal places
  const roundedTotal = total !== null ? Math.round(total * 100) / 100 : 0;
  
  const hashInput = `${normalizedVendor}|${normalizedInvoiceNumber}|${roundedTotal.toFixed(2)}`;
  
  return createHash("sha256").update(hashInput).digest("hex").substring(0, 32);
}

// Normalize vendor name for consistent matching
function normalizeVendorName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    // Remove common suffixes
    .replace(/\b(pty\.?\s*ltd\.?|ltd\.?|inc\.?|llc\.?|corp\.?|corporation)\b/gi, "")
    // Remove special characters except alphanumeric
    .replace(/[^a-z0-9\s]/g, "")
    // Collapse multiple spaces
    .replace(/\s+/g, " ")
    .trim();
}

// Check for duplicates using the new hash (vendor + invoice number + total)
export async function checkForDuplicate(
  vendorName: string | null,
  invoiceNumber: string | null,
  total: number | null,
  excludeEmailId?: number
): Promise<DuplicateCheckResult> {
  const duplicateCheckHash = generateDuplicateCheckHash(vendorName, invoiceNumber, total);
  
  const existingWithSameHash = await storage.findDuplicatesByCheckHash(duplicateCheckHash);
  
  // Filter out the current invoice if we're checking for an existing one
  const potentialDuplicates = excludeEmailId
    ? existingWithSameHash.filter(e => e.id !== excludeEmailId)
    : existingWithSameHash;
  
  if (potentialDuplicates.length > 0) {
    // Get the oldest one as the "original"
    const original = potentialDuplicates.reduce((oldest, current) => 
      new Date(oldest.receivedAt) < new Date(current.receivedAt) ? oldest : current
    );
    
    return {
      duplicateCheckHash,
      isDuplicate: true,
      duplicateOfId: original.id,
      originalInvoice: original,
    };
  }
  
  return {
    duplicateCheckHash,
    isDuplicate: false,
    duplicateOfId: null,
    originalInvoice: null,
  };
}

// Apply duplicate detection to a new invoice and update the database
export async function applyDuplicateDetection(
  emailId: number,
  vendorName: string | null,
  invoiceNumber: string | null,
  total: number | null
): Promise<DuplicateCheckResult> {
  const result = await checkForDuplicate(vendorName, invoiceNumber, total, emailId);
  
  // Update the email with duplicate info
  await storage.updateEmailDuplicateStatus(
    emailId,
    result.isDuplicate,
    result.duplicateOfId,
    result.duplicateCheckHash
  );
  
  return result;
}

export async function detectDuplicates(
  vendorName: string | null,
  total: number | null,
  invoiceDate: string | null,
  excludeEmailId?: number
): Promise<DuplicateDetectionResult> {
  const duplicateHash = generateDuplicateHash(vendorName, total, invoiceDate);
  
  const existingDuplicates = await storage.findDuplicatesByHash(duplicateHash);
  
  const filteredDuplicates = excludeEmailId
    ? existingDuplicates.filter(e => e.id !== excludeEmailId)
    : existingDuplicates;
  
  const isDuplicate = filteredDuplicates.length > 0;
  
  let duplicateGroupId: number | undefined;
  
  if (isDuplicate) {
    const existingWithGroup = filteredDuplicates.find(e => e.duplicateGroupId);
    if (existingWithGroup?.duplicateGroupId) {
      duplicateGroupId = existingWithGroup.duplicateGroupId;
    } else {
      const group = await storage.createDuplicateGroup(duplicateHash);
      duplicateGroupId = group.id;
      
      for (const duplicate of filteredDuplicates) {
        await storage.updateEmailDuplicateInfo(duplicate.id, duplicateHash, group.id);
      }
    }
  }
  
  return {
    duplicateHash,
    isDuplicate,
    duplicateGroupId,
    existingDuplicates: filteredDuplicates,
  };
}

export async function markEmailAsDuplicate(
  emailId: number,
  duplicateHash: string,
  duplicateGroupId?: number
): Promise<void> {
  await storage.updateEmailDuplicateInfo(emailId, duplicateHash, duplicateGroupId);
}
