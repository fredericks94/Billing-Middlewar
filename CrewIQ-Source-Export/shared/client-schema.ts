import { z } from "zod";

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

// Room analysis schema for scope analysis
export const roomAnalysisSchema = z.object({
  name: z.string(),
  type: z.string(),
  areaSqm: z.number().nullable().optional(), // Total area
  ceilingAreaSqm: z.number().nullable(),
  wallAreaSqm: z.number().nullable(),
  perimeterM: z.number().nullable(),
  features: z.array(z.string()).optional(),
  
  // Detailed scope breakdown per room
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

// Scope line item schema - accepts strings from AI and coerces to numbers
export const scopeLineItemSchema = z.object({
  category: z.string(),
  description: z.string(),
  quantity: z.coerce.number().nullable(),
  unit: z.string(),
  ratePerUnit: z.coerce.number().nullable().optional(),
  estimatedCost: z.coerce.number().nullable(),
  confidence: z.number().optional(),
  notes: z.string().optional(),
});

// Takeoff measurement schema
export const takeoffMeasurementItemSchema = z.object({
  area: z.string(), // room or zone name
  measurementType: z.string(), // wall_area, ceiling_area, linear_metres, count
  value: z.number(),
  unit: z.string(),
  notes: z.string().optional(),
});

// Full scope analysis result schema
export const scopeAnalysisResultSchema = z.object({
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
});

// Export types inferred from schemas
export type RoomAnalysis = z.infer<typeof roomAnalysisSchema>;
export type ScopeLineItemAnalysis = z.infer<typeof scopeLineItemSchema>;
export type TakeoffMeasurementItem = z.infer<typeof takeoffMeasurementItemSchema>;
export type ScopeAnalysisResult = z.infer<typeof scopeAnalysisResultSchema>;

// TakeoffLine type for client use
export interface TakeoffLine {
  id: number;
  jobId: string;
  takeoffId: number | null;
  level: string | null;
  room: string | null;
  itemType: string;
  unit: string;
  aiQty: number | null;
  userQty: number | null;
  acceptedQty: number | null;
  source: string;
  description: string | null;
  notes: string | null;
  measurementIds: number[] | null;
  rate: number | null;
  amount: number | null;
  isAccepted: boolean | null;
  createdAt: Date;
  updatedAt: Date;
}

// TakeoffMeasurement type for client use
export interface TakeoffMeasurement {
  id: number;
  takeoffId: number;
  pageId: number | null;
  name: string;
  measurementType: string;
  category: string | null;
  level: string | null;
  room: string | null;
  itemType: string | null;
  value: number;
  unit: string;
  heightMm: number | null;
  lengthMm: number | null;
  rate: number | null;
  width: number | null;
  height: number | null;
  materialName: string | null;
  materialQuantity: number | null;
  materialUnit: string | null;
  wasteFactor: number | null;
  mmPerPx: number | null;
  coordinates: {
    type: "polygon" | "line" | "point" | "rectangle";
    points: { x: number; y: number }[];
  } | null;
  color: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// InsertTakeoffMeasurement type for client use
export interface InsertTakeoffMeasurement {
  takeoffId: number;
  pageId?: number | null;
  name: string;
  measurementType: string;
  category?: string | null;
  level?: string | null;
  room?: string | null;
  itemType?: string | null;
  value: number;
  unit: string;
  heightMm?: number | null;
  lengthMm?: number | null;
  rate?: number | null;
  width?: number | null;
  height?: number | null;
  materialName?: string | null;
  materialQuantity?: number | null;
  materialUnit?: string | null;
  wasteFactor?: number | null;
  mmPerPx?: number | null;
  coordinates?: {
    type: "polygon" | "line" | "point" | "rectangle";
    points: { x: number; y: number }[];
  } | null;
  color?: string | null;
  notes?: string | null;
}

// JobScopeAnalysis type for client use  
export interface JobScopeAnalysis {
  id: number;
  jobId: string;
  rooms: RoomAnalysis[] | null;
  lineItems: ScopeLineItemAnalysis[] | null;
  takeoffMeasurements: TakeoffMeasurementItem[] | null;
  scopeText: string | null;
  totalAreaSqm: number | null;
  totalWallAreaSqm: number | null;
  totalCeilingAreaSqm: number | null;
  estimatedHours: number | null;
  suggestedBudgetItems: Array<{
    category: string;
    description: string;
    estimatedCost: number | null;
  }> | null;
  confidence: number | null;
  notes: string[] | null;
  analyzedFiles: string[] | null;
  status: string | null;
  errorMessage: string | null; // Error message if analysis failed
  createdAt: Date;
  updatedAt: Date;
}

// JobtreadJob type for client use
export interface JobtreadJob {
  id: number;
  jobtreadId: string;
  name: string;
  number: string | null;
  status: string | null;
  jobType: string | null;
  customerName: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  address: string | null;
  isFavorite: boolean | null;
  isLocal: boolean | null;
  accountName: string | null;
  locationAddress: string | null;
  budgetCost: number | null;
  actualCost: number | null;
  budgetVariance: number | null;
  pendingOrders: number | null;
  approvedOrders: number | null;
  openInvoices: number | null;
  paidInvoices: number | null;
  targetMarginPct: number | null;
  customStatus: string | null;
  customJobType: string | null;
  customFields: Record<string, string> | null;
  travelApplies: boolean | null;
  geofenceLat: number | null;
  geofenceLng: number | null;
  geofenceRadiusMeters: number | null;
  clientContactId: number | null;
  builderId: number | null;
  scopeSelections: string[] | null;
  lastFetchedAt: Date;
  createdAt: Date;
}
