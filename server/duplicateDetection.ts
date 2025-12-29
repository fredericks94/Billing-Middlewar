import { createHash } from "crypto";
import { storage } from "./storage";
import type { ProcessedEmail, DuplicateGroup } from "@shared/schema";

export interface DuplicateDetectionResult {
  duplicateHash: string;
  isDuplicate: boolean;
  duplicateGroupId?: number;
  existingDuplicates: ProcessedEmail[];
}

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
