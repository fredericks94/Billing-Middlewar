import OpenAI from "openai";
import { db } from "./db";
import { 
  aiImports, 
  aiImportItems, 
  jobtreadJobs, 
  jobtreadVendors, 
  employees, 
  timeEntries,
  builders,
  budgets,
  budgetItems,
  estimates,
  estimateItems,
  type AiImport,
  type AiImportItem,
  type InsertAiImport,
  type InsertAiImportItem,
} from "@shared/schema";
import { eq, ilike, or, and, desc, sql } from "drizzle-orm";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
});

export type EntityType = "jobs" | "customers" | "vendors" | "employees" | "timesheets" | "budgets" | "quotes";

export interface ColumnMapping {
  sourceColumn: string;
  targetField: string | null;
  confidence: number;
  sampleValues: string[];
}

export interface EntityFieldDefinition {
  field: string;
  label: string;
  required: boolean;
  type: "string" | "number" | "date" | "email" | "phone";
  matchField?: boolean;
}

export interface ParsedCSV {
  headers: string[];
  rows: Record<string, string>[];
  totalRows: number;
}

export interface MatchResult {
  matched: boolean;
  matchedRecordId?: string;
  matchConfidence?: number;
  matchReason?: string;
}

export interface ImportPreviewItem {
  rowNumber: number;
  rawData: Record<string, string>;
  mappedData: Record<string, unknown>;
  status: "valid" | "invalid" | "pending";
  validationErrors: Array<{ field: string; message: string }>;
  match?: MatchResult;
}

export const ENTITY_FIELD_DEFINITIONS: Record<EntityType, EntityFieldDefinition[]> = {
  jobs: [
    { field: "name", label: "Job Name", required: true, type: "string", matchField: true },
    { field: "number", label: "Job Number", required: false, type: "string", matchField: true },
    { field: "address", label: "Address", required: false, type: "string" },
    { field: "status", label: "Status", required: false, type: "string" },
    { field: "customerName", label: "Customer Name", required: false, type: "string" },
    { field: "startDate", label: "Start Date", required: false, type: "date" },
    { field: "endDate", label: "End Date", required: false, type: "date" },
  ],
  customers: [
    { field: "name", label: "Customer/Company Name", required: true, type: "string", matchField: true },
    { field: "contactName", label: "Contact Person", required: false, type: "string" },
    { field: "email", label: "Email", required: false, type: "email", matchField: true },
    { field: "phone", label: "Phone", required: false, type: "phone" },
    { field: "address", label: "Address", required: false, type: "string" },
    { field: "abn", label: "ABN", required: false, type: "string", matchField: true },
  ],
  vendors: [
    { field: "name", label: "Vendor Name", required: true, type: "string", matchField: true },
    { field: "email", label: "Email", required: false, type: "email", matchField: true },
    { field: "phone", label: "Phone", required: false, type: "phone" },
    { field: "address", label: "Address", required: false, type: "string" },
    { field: "abn", label: "ABN", required: false, type: "string", matchField: true },
    { field: "vendorType", label: "Vendor Type (supplier/subcontractor)", required: false, type: "string" },
  ],
  employees: [
    { field: "name", label: "Employee Name", required: true, type: "string", matchField: true },
    { field: "email", label: "Email", required: false, type: "email", matchField: true },
    { field: "phone", label: "Phone", required: false, type: "phone" },
    { field: "role", label: "Role/Position", required: false, type: "string" },
    { field: "hourlyRate", label: "Hourly Rate", required: false, type: "number" },
    { field: "startDate", label: "Start Date", required: false, type: "date" },
  ],
  timesheets: [
    { field: "employeeName", label: "Employee Name", required: false, type: "string", matchField: true },
    { field: "employeeId", label: "Employee ID", required: false, type: "string", matchField: true },
    { field: "jobName", label: "Job Name", required: false, type: "string", matchField: true },
    { field: "jobId", label: "Job ID", required: false, type: "string", matchField: true },
    { field: "date", label: "Date", required: true, type: "date" },
    { field: "startTime", label: "Start Time", required: false, type: "string" },
    { field: "endTime", label: "End Time", required: false, type: "string" },
    { field: "hours", label: "Hours", required: true, type: "number" },
  ],
  budgets: [
    { field: "jobName", label: "Job Name", required: true, type: "string", matchField: true },
    { field: "jobNumber", label: "Job Number", required: false, type: "string", matchField: true },
    { field: "description", label: "Description", required: true, type: "string" },
    { field: "category", label: "Category (labor/materials/equipment/subcontractor/overhead)", required: false, type: "string" },
    { field: "quantity", label: "Quantity", required: false, type: "number" },
    { field: "unit", label: "Unit (sqm/lm/each/hours)", required: false, type: "string" },
    { field: "unitCost", label: "Unit Cost", required: false, type: "number" },
    { field: "plannedCost", label: "Planned Cost / Total", required: true, type: "number" },
  ],
  quotes: [
    { field: "jobName", label: "Job Name", required: true, type: "string", matchField: true },
    { field: "jobNumber", label: "Job Number", required: false, type: "string", matchField: true },
    { field: "description", label: "Description", required: true, type: "string" },
    { field: "quantity", label: "Quantity", required: false, type: "number" },
    { field: "unit", label: "Unit", required: false, type: "string" },
    { field: "unitPrice", label: "Unit Price", required: false, type: "number" },
    { field: "totalPrice", label: "Total Price / Line Total", required: true, type: "number" },
  ],
};

function normalizeBudgetCategory(value: string | undefined): "labor" | "materials" | "equipment" | "subcontractor" | "overhead" | null {
  if (!value) return null;
  
  const normalized = value.toLowerCase().trim();
  
  const laborPatterns = ["labor", "labour", "wages", "payroll", "workforce"];
  const materialsPatterns = ["materials", "material", "supplies", "supplies", "consumables"];
  const equipmentPatterns = ["equipment", "plant", "machinery", "tools", "hire"];
  const subcontractorPatterns = ["subcontractor", "sub contractor", "sub-contractor", "subbie", "trade", "contractor"];
  const overheadPatterns = ["overhead", "admin", "administration", "indirect", "office", "general"];
  
  if (laborPatterns.some(p => normalized.includes(p))) return "labor";
  if (materialsPatterns.some(p => normalized.includes(p))) return "materials";
  if (equipmentPatterns.some(p => normalized.includes(p))) return "equipment";
  if (subcontractorPatterns.some(p => normalized.includes(p))) return "subcontractor";
  if (overheadPatterns.some(p => normalized.includes(p))) return "overhead";
  
  return null;
}

function normalizeVendorType(value: string | undefined): "supplier" | "sub_contractor" | "employee" | null {
  if (!value) return null;
  
  const normalized = value.toLowerCase().trim();
  
  const subcontractorPatterns = [
    "subcontractor", "sub contractor", "sub-contractor", "sub_contractor", 
    "subbie", "subbies", "trade", "tradesperson", "tradie", "contractor"
  ];
  
  const supplierPatterns = [
    "supplier", "supply", "materials", "material supplier", "distributor"
  ];
  
  const employeePatterns = [
    "employee", "staff", "worker", "internal"
  ];
  
  if (subcontractorPatterns.some(p => normalized.includes(p))) {
    return "sub_contractor";
  }
  
  if (supplierPatterns.some(p => normalized.includes(p))) {
    return "supplier";
  }
  
  if (employeePatterns.some(p => normalized.includes(p))) {
    return "employee";
  }
  
  return null;
}

export function parseCSV(csvContent: string): ParsedCSV {
  const lines = csvContent.split(/\r?\n/).filter(line => line.trim());
  if (lines.length === 0) {
    return { headers: [], rows: [], totalRows: 0 };
  }

  const parseCSVLine = (line: string): string[] => {
    const result: string[] = [];
    let current = "";
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  };

  const headers = parseCSVLine(lines[0]);
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    const row: Record<string, string> = {};
    
    headers.forEach((header, index) => {
      row[header] = values[index] || "";
    });
    
    rows.push(row);
  }

  return {
    headers,
    rows,
    totalRows: rows.length,
  };
}

export async function analyzeColumnsWithAI(
  entityType: EntityType,
  headers: string[],
  sampleRows: Record<string, string>[]
): Promise<ColumnMapping[]> {
  const targetFields = ENTITY_FIELD_DEFINITIONS[entityType];
  
  const sampleData: Record<string, string[]> = {};
  headers.forEach(header => {
    sampleData[header] = sampleRows.slice(0, 5).map(row => row[header] || "").filter(v => v);
  });

  const prompt = `You are an expert data mapper for a construction business management system. Analyze these CSV column headers AND their sample values to suggest the best mapping to target fields.

Entity Type: ${entityType}

Source CSV Columns and Sample Values:
${headers.map(h => `- "${h}": ${JSON.stringify(sampleData[h])}`).join("\n")}

Target Fields for ${entityType}:
${targetFields.map(f => `- ${f.field} (${f.label}): ${f.type}${f.required ? ", REQUIRED" : ""}`).join("\n")}

IMPORTANT MAPPING RULES:
1. Look at BOTH the column header AND the sample values to determine the mapping
2. Even if the header says something generic like "Type" or "Custom Field", check what values it contains
3. Common value patterns to recognize:
   - Values like "Sub Contractor", "Subbie", "Subcontractor", "Supplier", "Trade" → vendorType field
   - Values like "Active", "Inactive", "Pending" → status field
   - Values that look like Australian phone numbers (04xx, 02, 03, 07, 08) → phone field
   - Values with @ symbol → email field
   - Values with 11 digits → abn field (Australian Business Number)
   - Values like street addresses → address field
4. If column name contains "type" and sample values suggest vendor/supplier categories, map to vendorType
5. Column names with "Custom Field" prefix should be analyzed by their VALUES, not their header

For each source column, respond with a JSON array of mappings. Each mapping should have:
- sourceColumn: the original column name exactly as shown
- targetField: the best matching target field name (or null if no good match)
- confidence: a number 0-1 indicating mapping confidence (use HIGH confidence 0.85+ if sample values clearly match)

Respond with ONLY a valid JSON array, no other text:`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 2000,
      temperature: 0.1,
    });

    const content = response.choices[0]?.message?.content || "[]";
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    const mappings: Array<{ sourceColumn: string; targetField: string | null; confidence: number }> = 
      jsonMatch ? JSON.parse(jsonMatch[0]) : [];

    return headers.map(header => {
      const aiMapping = mappings.find(m => m.sourceColumn === header);
      return {
        sourceColumn: header,
        targetField: aiMapping?.targetField || null,
        confidence: aiMapping?.confidence || 0,
        sampleValues: sampleData[header] || [],
      };
    });
  } catch (error) {
    console.error("AI column analysis failed:", error);
    return headers.map(header => ({
      sourceColumn: header,
      targetField: null,
      confidence: 0,
      sampleValues: sampleData[header] || [],
    }));
  }
}

export function applyMappings(
  row: Record<string, string>,
  mappings: ColumnMapping[],
  entityType: EntityType
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  const fieldDefs = ENTITY_FIELD_DEFINITIONS[entityType];

  mappings.forEach(mapping => {
    if (!mapping.targetField) return;
    
    const value = row[mapping.sourceColumn];
    if (!value || value.trim() === "") return;

    const fieldDef = fieldDefs.find(f => f.field === mapping.targetField);
    if (!fieldDef) return;

    switch (fieldDef.type) {
      case "number":
        const num = parseFloat(value.replace(/[^0-9.-]/g, ""));
        if (!isNaN(num)) result[mapping.targetField] = num;
        break;
      case "date":
        const dateStr = value.trim();
        if (dateStr) result[mapping.targetField] = dateStr;
        break;
      default:
        result[mapping.targetField] = value.trim();
    }
  });

  // Auto-generate job name if not provided but other identifying fields exist
  if (entityType === "jobs" && !result.name) {
    if (result.customerName) {
      result.name = result.customerName;
    } else if (result.address) {
      result.name = result.address;
    } else if (result.number) {
      result.name = `Job ${result.number}`;
    }
  }

  return result;
}

export function validateMappedData(
  data: Record<string, unknown>,
  entityType: EntityType
): Array<{ field: string; message: string }> {
  const errors: Array<{ field: string; message: string }> = [];
  const fieldDefs = ENTITY_FIELD_DEFINITIONS[entityType];

  fieldDefs.forEach(fieldDef => {
    const value = data[fieldDef.field];

    if (fieldDef.required && (value === undefined || value === null || value === "")) {
      errors.push({ field: fieldDef.field, message: `${fieldDef.label} is required` });
    }

    if (value !== undefined && value !== null && value !== "") {
      switch (fieldDef.type) {
        case "email":
          if (typeof value === "string" && !value.includes("@")) {
            errors.push({ field: fieldDef.field, message: "Invalid email format" });
          }
          break;
        case "number":
          if (typeof value !== "number" || isNaN(value)) {
            errors.push({ field: fieldDef.field, message: "Must be a valid number" });
          }
          break;
      }
    }
  });

  if (entityType === "timesheets") {
    if (!data.employeeName && !data.employeeId) {
      errors.push({ field: "employeeName", message: "Either Employee Name or Employee ID is required" });
    }
    if (!data.jobName && !data.jobId) {
      errors.push({ field: "jobName", message: "Either Job Name or Job ID is required" });
    }
  }

  return errors;
}

export async function matchJobRecord(data: Record<string, unknown>): Promise<MatchResult> {
  const name = data.name as string | undefined;
  const number = data.number as string | undefined;

  if (!name && !number) return { matched: false };

  const conditions = [];
  if (name) conditions.push(ilike(jobtreadJobs.name, `%${name}%`));
  if (number) conditions.push(eq(jobtreadJobs.number, number));

  const [match] = await db.select()
    .from(jobtreadJobs)
    .where(or(...conditions))
    .limit(1);

  if (match) {
    const matchedBy = number && match.number === number ? "number" : "name";
    return {
      matched: true,
      matchedRecordId: match.jobtreadId,
      matchConfidence: matchedBy === "number" ? 1.0 : 0.8,
      matchReason: `Matched by ${matchedBy}`,
    };
  }

  return { matched: false };
}

export async function matchCustomerRecord(data: Record<string, unknown>): Promise<MatchResult> {
  const name = data.name as string | undefined;
  const email = data.email as string | undefined;
  const abn = data.abn as string | undefined;

  if (!name && !email && !abn) return { matched: false };

  const conditions = [];
  if (email) conditions.push(ilike(builders.email, email));
  if (name) conditions.push(ilike(builders.name, `%${name}%`));
  if (abn) conditions.push(eq(builders.abn, abn));

  const [match] = await db.select()
    .from(builders)
    .where(or(...conditions))
    .limit(1);

  if (match) {
    let matchedBy = "name";
    let confidence = 0.7;
    if (abn && match.abn === abn) {
      matchedBy = "ABN";
      confidence = 1.0;
    } else if (email && match.email?.toLowerCase() === email.toLowerCase()) {
      matchedBy = "email";
      confidence = 0.95;
    }
    return {
      matched: true,
      matchedRecordId: String(match.id),
      matchConfidence: confidence,
      matchReason: `Matched by ${matchedBy}`,
    };
  }

  return { matched: false };
}

export async function matchVendorRecord(data: Record<string, unknown>): Promise<MatchResult> {
  const name = data.name as string | undefined;
  const email = data.email as string | undefined;
  const abn = data.abn as string | undefined;

  if (!name && !email && !abn) return { matched: false };

  const conditions = [];
  if (abn) conditions.push(eq(jobtreadVendors.abn, abn));
  if (email) conditions.push(ilike(jobtreadVendors.email, email));
  if (name) conditions.push(ilike(jobtreadVendors.name, `%${name}%`));

  const [match] = await db.select()
    .from(jobtreadVendors)
    .where(or(...conditions))
    .limit(1);

  if (match) {
    let matchedBy = "name";
    let confidence = 0.7;
    if (abn && match.abn === abn) {
      matchedBy = "ABN";
      confidence = 1.0;
    } else if (email && match.email?.toLowerCase() === email.toLowerCase()) {
      matchedBy = "email";
      confidence = 0.95;
    }
    return {
      matched: true,
      matchedRecordId: match.jobtreadId,
      matchConfidence: confidence,
      matchReason: `Matched by ${matchedBy}`,
    };
  }

  return { matched: false };
}

export async function matchEmployeeRecord(data: Record<string, unknown>): Promise<MatchResult> {
  const name = data.name as string | undefined;
  const email = data.email as string | undefined;

  if (!name && !email) return { matched: false };

  const conditions = [];
  if (email) conditions.push(ilike(employees.email, email));
  if (name) {
    const nameParts = name.split(" ");
    if (nameParts.length >= 2) {
      conditions.push(and(
        ilike(employees.firstName, `%${nameParts[0]}%`),
        ilike(employees.lastName, `%${nameParts[nameParts.length - 1]}%`)
      ));
    } else {
      conditions.push(or(
        ilike(employees.firstName, `%${name}%`),
        ilike(employees.lastName, `%${name}%`)
      ));
    }
  }

  const [match] = await db.select()
    .from(employees)
    .where(or(...conditions))
    .limit(1);

  if (match) {
    const matchedBy = email && match.email?.toLowerCase() === email.toLowerCase() ? "email" : "name";
    return {
      matched: true,
      matchedRecordId: String(match.id),
      matchConfidence: matchedBy === "email" ? 1.0 : 0.75,
      matchReason: `Matched by ${matchedBy}`,
    };
  }

  return { matched: false };
}

export async function matchTimesheetReferences(data: Record<string, unknown>): Promise<{
  employeeMatch?: MatchResult;
  jobMatch?: MatchResult;
}> {
  const result: { employeeMatch?: MatchResult; jobMatch?: MatchResult } = {};

  const employeeName = data.employeeName as string | undefined;
  const employeeId = data.employeeId as string | undefined;

  if (employeeName || employeeId) {
    const conditions = [];
    if (employeeId) {
      const idNum = parseInt(employeeId, 10);
      if (!isNaN(idNum)) conditions.push(eq(employees.id, idNum));
    }
    if (employeeName) {
      const nameParts = employeeName.split(" ");
      if (nameParts.length >= 2) {
        conditions.push(and(
          ilike(employees.firstName, `%${nameParts[0]}%`),
          ilike(employees.lastName, `%${nameParts[nameParts.length - 1]}%`)
        ));
      } else {
        conditions.push(or(
          ilike(employees.firstName, `%${employeeName}%`),
          ilike(employees.lastName, `%${employeeName}%`)
        ));
      }
    }

    if (conditions.length > 0) {
      const [match] = await db.select()
        .from(employees)
        .where(or(...conditions))
        .limit(1);

      if (match) {
        result.employeeMatch = {
          matched: true,
          matchedRecordId: String(match.id),
          matchConfidence: employeeId ? 1.0 : 0.75,
          matchReason: employeeId ? "Matched by ID" : "Matched by name",
        };
      }
    }
  }

  const jobName = data.jobName as string | undefined;
  const jobId = data.jobId as string | undefined;

  if (jobName || jobId) {
    const conditions = [];
    if (jobId) conditions.push(eq(jobtreadJobs.jobtreadId, jobId));
    if (jobName) conditions.push(ilike(jobtreadJobs.name, `%${jobName}%`));

    if (conditions.length > 0) {
      const [match] = await db.select()
        .from(jobtreadJobs)
        .where(or(...conditions))
        .limit(1);

      if (match) {
        result.jobMatch = {
          matched: true,
          matchedRecordId: match.jobtreadId,
          matchConfidence: jobId && match.jobtreadId === jobId ? 1.0 : 0.8,
          matchReason: jobId && match.jobtreadId === jobId ? "Matched by ID" : "Matched by name",
        };
      }
    }
  }

  return result;
}

export async function matchBudgetJobRecord(data: Record<string, unknown>): Promise<MatchResult> {
  const jobName = data.jobName as string | undefined;
  const jobNumber = data.jobNumber as string | undefined;

  if (!jobName && !jobNumber) return { matched: false };

  const conditions = [];
  if (jobNumber) conditions.push(eq(jobtreadJobs.number, jobNumber));
  if (jobName) conditions.push(ilike(jobtreadJobs.name, `%${jobName}%`));

  const [match] = await db.select()
    .from(jobtreadJobs)
    .where(or(...conditions))
    .limit(1);

  if (match) {
    const matchedBy = jobNumber && match.number === jobNumber ? "job number" : "job name";
    return {
      matched: true,
      matchedRecordId: match.jobtreadId,
      matchConfidence: matchedBy === "job number" ? 1.0 : 0.8,
      matchReason: `Matched by ${matchedBy}`,
    };
  }

  return { matched: false };
}

export async function matchQuoteJobRecord(data: Record<string, unknown>): Promise<MatchResult> {
  const jobName = data.jobName as string | undefined;
  const jobNumber = data.jobNumber as string | undefined;

  if (!jobName && !jobNumber) return { matched: false };

  const conditions = [];
  if (jobNumber) conditions.push(eq(jobtreadJobs.number, jobNumber));
  if (jobName) conditions.push(ilike(jobtreadJobs.name, `%${jobName}%`));

  const [match] = await db.select()
    .from(jobtreadJobs)
    .where(or(...conditions))
    .limit(1);

  if (match) {
    const matchedBy = jobNumber && match.number === jobNumber ? "job number" : "job name";
    return {
      matched: true,
      matchedRecordId: match.jobtreadId,
      matchConfidence: matchedBy === "job number" ? 1.0 : 0.8,
      matchReason: `Matched by ${matchedBy}`,
    };
  }

  return { matched: false };
}

export async function matchRecord(
  data: Record<string, unknown>,
  entityType: EntityType
): Promise<MatchResult> {
  switch (entityType) {
    case "jobs":
      return matchJobRecord(data);
    case "customers":
      return matchCustomerRecord(data);
    case "vendors":
      return matchVendorRecord(data);
    case "employees":
      return matchEmployeeRecord(data);
    case "timesheets":
      const timesheetMatches = await matchTimesheetReferences(data);
      if (timesheetMatches.employeeMatch?.matched && timesheetMatches.jobMatch?.matched) {
        return {
          matched: true,
          matchedRecordId: `emp:${timesheetMatches.employeeMatch.matchedRecordId}|job:${timesheetMatches.jobMatch.matchedRecordId}`,
          matchConfidence: Math.min(
            timesheetMatches.employeeMatch.matchConfidence || 0,
            timesheetMatches.jobMatch.matchConfidence || 0
          ),
          matchReason: `Employee ${timesheetMatches.employeeMatch.matchReason}, Job ${timesheetMatches.jobMatch.matchReason}`,
        };
      }
      return { matched: false };
    case "budgets":
      return matchBudgetJobRecord(data);
    case "quotes":
      return matchQuoteJobRecord(data);
    default:
      return { matched: false };
  }
}

export async function createImportSession(
  entityType: EntityType,
  fileName: string,
  csvContent: string,
  userId?: string
): Promise<AiImport> {
  const parsed = parseCSV(csvContent);
  
  const previewRows = parsed.rows.slice(0, 50);

  const [importRecord] = await db.insert(aiImports)
    .values({
      entityType,
      fileName,
      status: "pending",
      previewData: previewRows,
      totalRows: parsed.totalRows,
      importedBy: userId,
    } as InsertAiImport)
    .returning();

  for (let i = 0; i < parsed.rows.length; i++) {
    await db.insert(aiImportItems).values({
      importId: importRecord.id,
      rowNumber: i + 1,
      rawData: parsed.rows[i],
      status: "pending",
    } as InsertAiImportItem);
  }

  return importRecord;
}

export async function runAIAnalysis(importId: number): Promise<ColumnMapping[]> {
  const [importRecord] = await db.select()
    .from(aiImports)
    .where(eq(aiImports.id, importId));

  if (!importRecord) {
    throw new Error("Import not found");
  }

  const previewData = importRecord.previewData as Record<string, string>[] || [];
  if (previewData.length === 0) {
    throw new Error("No data to analyze");
  }

  const headers = Object.keys(previewData[0]);
  const mappings = await analyzeColumnsWithAI(
    importRecord.entityType as EntityType,
    headers,
    previewData
  );

  await db.update(aiImports)
    .set({ 
      columnMappings: mappings,
      status: "mapping",
    })
    .where(eq(aiImports.id, importId));

  return mappings;
}

export async function updateMappings(importId: number, mappings: ColumnMapping[]): Promise<void> {
  await db.update(aiImports)
    .set({ columnMappings: mappings })
    .where(eq(aiImports.id, importId));
}

export async function generatePreview(importId: number): Promise<ImportPreviewItem[]> {
  const [importRecord] = await db.select()
    .from(aiImports)
    .where(eq(aiImports.id, importId));

  if (!importRecord) {
    throw new Error("Import not found");
  }

  const mappings = importRecord.columnMappings as ColumnMapping[] || [];
  const entityType = importRecord.entityType as EntityType;

  // Get ALL items to process, not just 100 (otherwise items beyond 100 remain "pending" and never get imported)
  const items = await db.select()
    .from(aiImportItems)
    .where(eq(aiImportItems.importId, importId))
    .orderBy(aiImportItems.rowNumber);

  const previews: ImportPreviewItem[] = [];

  for (const item of items) {
    const rawData = item.rawData as Record<string, string>;
    const mappedData = applyMappings(rawData, mappings, entityType);
    const validationErrors = validateMappedData(mappedData, entityType);
    const match = await matchRecord(mappedData, entityType);

    const status = validationErrors.length > 0 ? "invalid" : "valid";

    await db.update(aiImportItems)
      .set({
        mappedData,
        status,
        validationErrors: validationErrors.length > 0 ? validationErrors : null,
        matchedRecordId: match.matchedRecordId || null,
        matchConfidence: match.matchConfidence || null,
        matchReason: match.matchReason || null,
      })
      .where(eq(aiImportItems.id, item.id));

    previews.push({
      rowNumber: item.rowNumber,
      rawData,
      mappedData,
      status,
      validationErrors,
      match,
    });
  }

  await db.update(aiImports)
    .set({ status: "previewing" })
    .where(eq(aiImports.id, importId));

  console.log(`[Import] Preview generated for import ${importId}: ${previews.length} items, ${previews.filter(p => p.status === 'valid').length} valid`);

  // Return only first 100 for UI display, but all items have been processed
  return previews.slice(0, 100);
}

interface ExecuteImportOptions {
  duplicateAction?: "skip" | "update";
}

export async function executeImport(importId: number, options: ExecuteImportOptions = {}): Promise<{
  successCount: number;
  errorCount: number;
  skipCount: number;
  updatedCount: number;
  errors: Array<{ row: number; field?: string; message: string }>;
  createdRecordIds: string[];
}> {
  const { duplicateAction = "skip" } = options;
  
  const [importRecord] = await db.select()
    .from(aiImports)
    .where(eq(aiImports.id, importId));

  if (!importRecord) {
    throw new Error("Import not found");
  }

  await db.update(aiImports)
    .set({ status: "importing" })
    .where(eq(aiImports.id, importId));

  const entityType = importRecord.entityType as EntityType;

  // Include both valid items AND matched items if duplicateAction is "update"
  const statusesToProcess = duplicateAction === "update" 
    ? ["valid", "matched"] 
    : ["valid"];
    
  const items = await db.select()
    .from(aiImportItems)
    .where(and(
      eq(aiImportItems.importId, importId),
      sql`${aiImportItems.status} IN (${sql.join(statusesToProcess.map(s => sql`${s}`), sql`, `)})`
    ))
    .orderBy(aiImportItems.rowNumber);

  console.log(`[Import] Executing import ${importId} (${entityType}): ${items.length} items to process (duplicateAction: ${duplicateAction})`);

  let successCount = 0;
  let errorCount = 0;
  let skipCount = 0;
  let updatedCount = 0;
  const errors: Array<{ row: number; field?: string; message: string }> = [];
  const createdRecordIds: string[] = [];

  for (const item of items) {
    const mappedData = item.mappedData as Record<string, unknown>;

    // Handle matched records based on duplicateAction
    if (item.matchedRecordId) {
      if (duplicateAction === "skip") {
        skipCount++;
        await db.update(aiImportItems)
          .set({ status: "skipped" })
          .where(eq(aiImportItems.id, item.id));
        console.log(`[Import] Row ${item.rowNumber}: Skipped (matched existing record ${item.matchedRecordId})`);
        continue;
      }
      // If duplicateAction is "update", we'll try to update the existing record below
    }

    try {
      let createdId: string | null = null;

      switch (entityType) {
        case "jobs":
          const [newJob] = await db.insert(jobtreadJobs)
            .values({
              jobtreadId: `local-${Date.now()}-${item.rowNumber}`,
              name: mappedData.name as string,
              number: mappedData.number as string | undefined,
              address: mappedData.address as string | undefined,
              status: mappedData.status as string | undefined,
              customerName: mappedData.customerName as string | undefined,
              isLocal: true,
              lastFetchedAt: new Date(),
            })
            .returning();
          createdId = newJob.jobtreadId;
          break;

        case "vendors":
          const vendorTypeRaw = mappedData.vendorType as string | undefined;
          const normalizedVendorType = normalizeVendorType(vendorTypeRaw);
          
          const [newVendor] = await db.insert(jobtreadVendors)
            .values({
              jobtreadId: `local-${Date.now()}-${item.rowNumber}`,
              name: mappedData.name as string,
              email: mappedData.email as string | undefined,
              phone: mappedData.phone as string | undefined,
              address: mappedData.address as string | undefined,
              abn: mappedData.abn as string | undefined,
              vendorType: normalizedVendorType,
              lastFetchedAt: new Date(),
            })
            .returning();
          createdId = newVendor.jobtreadId;
          break;

        case "customers":
          const [newCustomer] = await db.insert(builders)
            .values({
              name: mappedData.name as string,
              contactName: mappedData.contactName as string | undefined,
              email: mappedData.email as string | undefined,
              phone: mappedData.phone as string | undefined,
              address: mappedData.address as string | undefined,
              abn: mappedData.abn as string | undefined,
              isActive: true,
            })
            .returning();
          createdId = String(newCustomer.id);
          console.log(`[Import] Created customer/builder: ${newCustomer.name} (id: ${newCustomer.id})`);
          break;

        case "employees":
          const nameParts = (mappedData.name as string).split(" ");
          const empFirstName = nameParts[0] || "";
          const empLastName = nameParts.slice(1).join(" ") || "";
          
          const [newEmployee] = await db.insert(employees)
            .values({
              firstName: empFirstName,
              lastName: empLastName,
              email: mappedData.email as string | undefined,
              phone: mappedData.phone as string | undefined,
              role: (mappedData.role as string) || "field_worker",
              hourlyRate: (mappedData.hourlyRate as number) || 0,
              status: "active",
            })
            .returning();
          createdId = String(newEmployee.id);
          break;

        case "timesheets":
          const empMatch = await matchTimesheetReferences(mappedData);
          if (!empMatch.employeeMatch?.matched || !empMatch.jobMatch?.matched) {
            throw new Error("Could not match employee or job for timesheet");
          }

          const employeeIdNum = parseInt(empMatch.employeeMatch.matchedRecordId!, 10);
          const dateStr = mappedData.date as string;
          const hoursNum = mappedData.hours as number || 0;
          
          // Construct clockIn/clockOut times from date + startTime/endTime
          const baseDate = new Date(dateStr);
          const startTimeStr = mappedData.startTime as string;
          const endTimeStr = mappedData.endTime as string;
          
          let clockInTime = baseDate;
          let clockOutTime: Date | undefined = undefined;
          
          if (startTimeStr) {
            const [hours, minutes] = startTimeStr.split(":").map(Number);
            clockInTime = new Date(baseDate);
            clockInTime.setHours(hours || 7, minutes || 0, 0, 0);
          }
          
          if (endTimeStr) {
            const [hours, minutes] = endTimeStr.split(":").map(Number);
            clockOutTime = new Date(baseDate);
            clockOutTime.setHours(hours || 15, minutes || 0, 0, 0);
          }

          const [newTimeEntry] = await db.insert(timeEntries)
            .values({
              employeeId: employeeIdNum,
              jobId: empMatch.jobMatch.matchedRecordId!,
              clockIn: clockInTime,
              clockOut: clockOutTime,
              totalHours: hoursNum,
              status: "approved",
            })
            .returning();
          createdId = String(newTimeEntry.id);
          break;

        case "budgets":
          const budgetJobMatch = await matchBudgetJobRecord(mappedData);
          if (!budgetJobMatch.matched) {
            throw new Error("Could not match job for budget import. Job must exist first.");
          }

          const jobIdForBudget = budgetJobMatch.matchedRecordId!;
          
          let [existingBudget] = await db.select()
            .from(budgets)
            .where(eq(budgets.jobId, jobIdForBudget))
            .limit(1);
          
          if (!existingBudget) {
            const [newBudget] = await db.insert(budgets)
              .values({
                jobId: jobIdForBudget,
                status: "draft",
                totalPlannedCost: 0,
                totalPlannedRevenue: 0,
              })
              .returning();
            existingBudget = newBudget;
          }
          
          const budgetCategoryRaw = mappedData.category as string | undefined;
          const normalizedBudgetCategory = normalizeBudgetCategory(budgetCategoryRaw);
          const budgetQty = (mappedData.quantity as number) || 1;
          const budgetUnitCost = (mappedData.unitCost as number) || 0;
          const budgetPlannedCost = (mappedData.plannedCost as number) || (budgetQty * budgetUnitCost);
          
          const [newBudgetItem] = await db.insert(budgetItems)
            .values({
              budgetId: existingBudget.id,
              description: mappedData.description as string,
              category: normalizedBudgetCategory,
              quantity: budgetQty,
              unit: mappedData.unit as string | undefined,
              unitCost: budgetUnitCost,
              plannedCost: budgetPlannedCost,
              quantitySource: "manual",
            })
            .returning();
          
          const currentBudgetTotal = existingBudget.totalPlannedCost || 0;
          await db.update(budgets)
            .set({ totalPlannedCost: currentBudgetTotal + budgetPlannedCost })
            .where(eq(budgets.id, existingBudget.id));
          
          createdId = String(newBudgetItem.id);
          console.log(`[Import] Created budget item for job ${jobIdForBudget}: ${mappedData.description} ($${budgetPlannedCost})`);
          break;

        case "quotes":
          const quoteJobMatch = await matchQuoteJobRecord(mappedData);
          if (!quoteJobMatch.matched) {
            throw new Error("Could not match job for quote/estimate import. Job must exist first.");
          }

          const jobIdForQuote = quoteJobMatch.matchedRecordId!;
          
          let [existingEstimate] = await db.select()
            .from(estimates)
            .where(eq(estimates.jobId, jobIdForQuote))
            .orderBy(desc(estimates.version))
            .limit(1);
          
          if (!existingEstimate) {
            const [newEstimate] = await db.insert(estimates)
              .values({
                jobId: jobIdForQuote,
                version: 1,
                status: "draft",
                subtotal: 0,
                tax: 0,
                total: 0,
              })
              .returning();
            existingEstimate = newEstimate;
          }
          
          const quoteQty = (mappedData.quantity as number) || 1;
          const quoteUnitPrice = (mappedData.unitPrice as number) || 0;
          const quoteTotalPrice = (mappedData.totalPrice as number) || (quoteQty * quoteUnitPrice);
          
          const [newEstimateItem] = await db.insert(estimateItems)
            .values({
              estimateId: existingEstimate.id,
              description: mappedData.description as string,
              qty: quoteQty,
              unit: mappedData.unit as string | undefined,
              unitPrice: quoteUnitPrice,
              total: quoteTotalPrice,
            })
            .returning();
          
          const currentEstimateSubtotal = existingEstimate.subtotal || 0;
          const newSubtotal = currentEstimateSubtotal + quoteTotalPrice;
          await db.update(estimates)
            .set({ 
              subtotal: newSubtotal,
              total: newSubtotal,
            })
            .where(eq(estimates.id, existingEstimate.id));
          
          createdId = String(newEstimateItem.id);
          console.log(`[Import] Created estimate item for job ${jobIdForQuote}: ${mappedData.description} ($${quoteTotalPrice})`);
          break;
      }

      if (createdId) {
        successCount++;
        createdRecordIds.push(createdId);
        await db.update(aiImportItems)
          .set({ 
            status: "imported",
            createdRecordId: createdId,
          })
          .where(eq(aiImportItems.id, item.id));
        console.log(`[Import] Row ${item.rowNumber}: Created ${entityType} record ${createdId}`);
      }

    } catch (err) {
      errorCount++;
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      errors.push({ row: item.rowNumber, message: errorMessage });
      console.error(`[Import] Row ${item.rowNumber}: Error creating ${entityType} - ${errorMessage}`, err);
      
      await db.update(aiImportItems)
        .set({ 
          status: "invalid",
          validationErrors: [{ field: "general", message: errorMessage }],
        })
        .where(eq(aiImportItems.id, item.id));
    }
  }

  await db.update(aiImports)
    .set({ 
      status: "completed",
      successCount: successCount + updatedCount,
      errorCount,
      skipCount,
      errors: errors.length > 0 ? errors : null,
      createdRecordIds: createdRecordIds.length > 0 ? createdRecordIds : null,
      completedAt: new Date(),
    })
    .where(eq(aiImports.id, importId));

  return { successCount, errorCount, skipCount, updatedCount, errors, createdRecordIds };
}

export async function getImportSession(importId: number): Promise<AiImport | null> {
  const [result] = await db.select()
    .from(aiImports)
    .where(eq(aiImports.id, importId));
  return result || null;
}

export async function getImportItems(importId: number): Promise<AiImportItem[]> {
  return db.select()
    .from(aiImportItems)
    .where(eq(aiImportItems.importId, importId))
    .orderBy(aiImportItems.rowNumber);
}

export async function listRecentImports(limit: number = 20): Promise<AiImport[]> {
  return db.select()
    .from(aiImports)
    .orderBy(desc(aiImports.createdAt))
    .limit(limit);
}
