import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { useRealtimeEvent } from "@/hooks/use-realtime";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { fadeInUp, staggerContainer, listItemVariant, tabContentVariant } from "@/lib/motion";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  FileText,
  Sparkles,
  Loader2,
  RefreshCw,
  FileSpreadsheet,
  DollarSign,
  Ruler,
  Clock,
  AlertCircle,
  CheckCircle,
  Upload,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  ArrowLeft,
  Plus,
  Trash2,
  Eye,
  Calculator,
  Wallet,
  Check,
  Home,
  Building2,
  User,
  Files,
  ListChecks,
  Gauge,
} from "lucide-react";
import type { JobtreadJob, JobScopeAnalysis, ScopeLineItemAnalysis, TakeoffMeasurementItem, RoomAnalysis, TakeoffLine } from "@shared/client-schema";
import { TAKEOFF_ITEM_TYPES } from "@shared/client-schema";
import type { MaterialCatalogItem } from "@shared/schema";
import { ExternalLink, Zap, CheckCircle2, Link2, Layers, Square, CornerUpRight, Triangle, Box, DoorOpen, Maximize2, AlertTriangle, Minus, ArrowUpDown } from "lucide-react";
import { ScopeBuilderWizard } from "@/components/scope-builder-wizard";
import { ScopePlanViewer } from "@/components/scope-plan-viewer";
import LiveAnalysisOverlay from "@/components/live-analysis-overlay";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface EstimatingWorkspaceProps {
  jobId: string;
  job: JobtreadJob;
}

type WorkspaceStep = "plans" | "scope" | "takeoffs" | "quote" | "budget";

interface StepConfig {
  id: WorkspaceStep;
  label: string;
  icon: typeof FileText;
  description: string;
}

const STEPS: StepConfig[] = [
  { id: "plans", label: "Plans", icon: FileText, description: "Upload construction plans" },
  { id: "scope", label: "AI Scope", icon: Sparkles, description: "Extract scope of work" },
  { id: "takeoffs", label: "Takeoffs", icon: Ruler, description: "Confirm measurements" },
  { id: "quote", label: "Quote", icon: Calculator, description: "Assemble quote items" },
  { id: "budget", label: "Budget Preview", icon: Wallet, description: "Review budget allocation" },
];

interface ScopeAnalysisResponse {
  current: JobScopeAnalysis;
  history: JobScopeAnalysis[];
}

interface EditableLineItem extends ScopeLineItemAnalysis {
  id: string;
  costGroupPath?: string;
  costCode?: string;
  costType?: string;
  pricingSource?: 'catalog' | 'labor-rate' | 'costing-calculator' | 'manual' | 'none';
  matchedItemId?: number;
}

interface ChargeOutRateResponse {
  chargeOutRate: number;
  baseCostPerHour: number;
  employeeCostPerHour: number;
  overheadCostPerHour: number;
  totalCostPerHour: number;
  targetMarginPct: number;
  grossProfitPerHour: number;
}

function normalizeForMatching(text: string): string {
  return (text || '')
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getMatchScore(description: string, catalogName: string): number {
  const descWords = normalizeForMatching(description).split(' ').filter(w => w.length > 2);
  const catalogNorm = normalizeForMatching(catalogName);
  
  let matchCount = 0;
  for (const word of descWords) {
    if (catalogNorm.includes(word)) {
      matchCount++;
    }
  }
  
  return descWords.length > 0 ? matchCount / descWords.length : 0;
}

function applyPricingToLineItem(
  item: EditableLineItem,
  materials: MaterialCatalogItem[],
  chargeOutRate?: number
): EditableLineItem {
  const description = (item.description || '').toLowerCase();
  const category = (item.category || '').toLowerCase();
  const costType = (item.costType || '').toLowerCase();
  const costGroupPath = item.costGroupPath || '';
  const costCode = item.costCode || '';

  const isLabor = category === 'labour' || category === 'labor' || costType === 'labor';

  if (isLabor && chargeOutRate != null && chargeOutRate > 0) {
    return {
      ...item,
      ratePerUnit: chargeOutRate,
      pricingSource: 'costing-calculator',
      matchedItemId: undefined,
    };
  }

  const isMaterial = category === 'materials' || costType === 'materials' || costType === 'delivery';

  if (isMaterial && materials.length > 0) {
    let matchedMaterial: MaterialCatalogItem | undefined;

    // Exact or contains match
    matchedMaterial = materials.find(m => 
      description.includes((m.name || '').toLowerCase()) ||
      (m.name || '').toLowerCase().includes(description)
    );

    // Fuzzy match - find best matching catalog item based on word overlap
    if (!matchedMaterial) {
      let bestScore = 0;
      let bestMatch: MaterialCatalogItem | undefined;
      
      for (const m of materials) {
        const score = getMatchScore(description, m.name || '');
        if (score > bestScore && score >= 0.6) { // At least 60% word match
          bestScore = score;
          bestMatch = m;
        }
      }
      
      if (bestMatch) {
        matchedMaterial = bestMatch;
      }
    }

    if (!matchedMaterial && costGroupPath) {
      matchedMaterial = materials.find(m => m.costGroupPath === costGroupPath);
    }
    if (!matchedMaterial && costCode) {
      matchedMaterial = materials.find(m => m.costCode === costCode);
    }
    if (!matchedMaterial) {
      matchedMaterial = materials.find(m => 
        (m.aliases || []).some(alias => 
          description.includes(alias.toLowerCase()) ||
          alias.toLowerCase().includes(description)
        )
      );
    }

    if (matchedMaterial) {
      const unitPrice = matchedMaterial.unitPrice || matchedMaterial.unitCost || 0;
      return {
        ...item,
        ratePerUnit: unitPrice,
        pricingSource: 'catalog',
        matchedItemId: matchedMaterial.id,
      };
    }
  }

  return {
    ...item,
    pricingSource: 'none',
  };
}

function formatNumber(num: number | null | undefined): string {
  if (num == null) return "-";
  return num.toLocaleString("en-AU", { maximumFractionDigits: 2 });
}

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return "$0.00";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(amount);
}

function getCategoryColor(category: string): string {
  switch (category?.toLowerCase()) {
    case "materials":
      return "bg-cyan-500/20 text-cyan-400 border-cyan-500/30";
    case "labour":
    case "labor":
      return "bg-purple-500/20 text-purple-400 border-purple-500/30";
    case "equipment":
      return "bg-amber-500/20 text-amber-400 border-amber-500/30";
    default:
      return "bg-muted text-muted-foreground";
  }
}

function getCategoryFromItemType(itemTypeId: string): string {
  const itemType = TAKEOFF_ITEM_TYPES.find(t => t.id === itemTypeId);
  if (!itemType) return "Other";
  
  const category = itemType.category;
  switch (category?.toLowerCase()) {
    case "ceilings":
      return "Ceilings";
    case "walls":
      return "Walls";
    case "cornices":
      return "Cornices";
    case "insulation":
      return "Insulation";
    case "other":
    default:
      return "Other";
  }
}

export default function EstimatingWorkspace({ jobId, job }: EstimatingWorkspaceProps) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [currentStep, setCurrentStep] = useState<WorkspaceStep>("plans");
  const [editableLineItems, setEditableLineItems] = useState<EditableLineItem[]>([]);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [showRefreshConfirmation, setShowRefreshConfirmation] = useState(false);
  const [showScopeBuilder, setShowScopeBuilder] = useState(false);
  const [showPlanViewer, setShowPlanViewer] = useState(false);
  const [selectedPlanViewerRoom, setSelectedPlanViewerRoom] = useState<number | null>(null);
  const [scopeSelections, setScopeSelections] = useState<string[]>(job.scopeSelections || []);
  const [expandedRooms, setExpandedRooms] = useState<Set<number>>(new Set());
  const [roomToDelete, setRoomToDelete] = useState<{ index: number; name: string } | null>(null);
  const [jobMargin, setJobMargin] = useState<number>(job.targetMarginPct ?? 20);
  const [jobMarginInitialized, setJobMarginInitialized] = useState(job.targetMarginPct != null);
  const [localUserQtys, setLocalUserQtys] = useState<Record<number, number>>({});
  const [localNotes, setLocalNotes] = useState<Record<number, string>>({});
  
  const [analysisProgress, setAnalysisProgress] = useState<{
    stage: string;
    percent: number;
    message: string;
    details?: string;
  } | null>(null);
  
  const takeoffsRef = useRef<HTMLDivElement>(null);

  const handleProgressEvent = useCallback((event: any) => {
    if (event.data?.jobId === jobId) {
      setAnalysisProgress({
        stage: event.data.stage,
        percent: event.data.percent,
        message: event.data.message,
        details: event.data.details,
      });
      
      if (event.data.stage === "complete" || event.data.stage === "failed") {
        setTimeout(() => setAnalysisProgress(null), 3000);
      }
    }
  }, [jobId]);

  useRealtimeEvent("scopeAnalysisProgress", handleProgressEvent);

  const { data: jobFiles, isLoading: filesLoading } = useQuery<Array<{ id: number; filename: string; mimeType: string; category: string; filePath: string }>>({
    queryKey: ["/api/jobs", jobId, "files"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${jobId}/files`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const planFiles = useMemo(() => {
    return (jobFiles || []).filter((f) =>
      f.category === "plans" ||
      f.mimeType?.includes("pdf") ||
      f.filename?.toLowerCase().endsWith(".pdf")
    );
  }, [jobFiles]);

  const {
    data: analysisData,
    isLoading: isLoadingAnalysis,
  } = useQuery<ScopeAnalysisResponse | null>({
    queryKey: ["/api/jobs", jobId, "scope-analysis"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${jobId}/scope-analysis`);
      if (!res.ok) {
        if (res.status === 404) return null;
        throw new Error("Failed to fetch analysis");
      }
      return res.json();
    },
  });

  const analysis = analysisData?.current;

  const { data: existingTakeoffs } = useQuery<Array<{ id: number; name: string; jobId: string }>>({
    queryKey: ["/api/takeoffs", { jobId }],
    queryFn: async () => {
      const res = await fetch(`/api/takeoffs?jobId=${jobId}`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const existingTakeoff = existingTakeoffs?.[0];

  const { data: takeoffLines = [], isLoading: linesLoading } = useQuery<TakeoffLine[]>({
    queryKey: ["/api/jobs", jobId, "takeoff-lines"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${jobId}/takeoff-lines`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const acceptedLines = takeoffLines.filter(line => line.isAccepted);

  const { data: materialCatalog = [] } = useQuery<MaterialCatalogItem[]>({
    queryKey: ["/api/materials"],
  });

  const { data: costingData } = useQuery<ChargeOutRateResponse>({
    queryKey: ["/api/costing/charge-out-rate"],
  });

  const { data: jobQuote, isLoading: isLoadingQuote } = useQuery<{ id: number; quoteNumber: string }>({
    queryKey: ["/api/jobs", jobId, "quote"],
    enabled: showScopeBuilder,
  });

  const { data: existingBudgets = [] } = useQuery<Array<{ id: number; status: string }>>({
    queryKey: ["/api/jobs", jobId, "budgets"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${jobId}/budgets`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  useEffect(() => {
    if (!jobMarginInitialized && costingData?.targetMarginPct) {
      setJobMargin(costingData.targetMarginPct);
      setJobMarginInitialized(true);
    }
  }, [costingData?.targetMarginPct, jobMarginInitialized]);

  const effectiveChargeOutRate = costingData?.baseCostPerHour 
    ? costingData.baseCostPerHour / (1 - jobMargin / 100)
    : costingData?.chargeOutRate || 0;

  useEffect(() => {
    if (analysis?.lineItems && !isInitialized) {
      const initialItems = analysis.lineItems.map((item, idx) => ({
        ...item,
        id: `line-${idx}`,
      }));
      
      if (materialCatalog.length > 0 || effectiveChargeOutRate > 0) {
        const pricedItems = initialItems.map((item) => 
          applyPricingToLineItem(item, materialCatalog, effectiveChargeOutRate)
        );
        setEditableLineItems(pricedItems);
      } else {
        setEditableLineItems(initialItems);
      }
      setIsInitialized(true);
    }
  }, [analysis, isInitialized, effectiveChargeOutRate]);

  useEffect(() => {
    if ((materialCatalog.length > 0 || effectiveChargeOutRate > 0) && editableLineItems.length > 0 && isInitialized) {
      const updatedItems = editableLineItems.map((item) => {
        if (!item.pricingSource || item.pricingSource === 'none') {
          return applyPricingToLineItem(item, materialCatalog, effectiveChargeOutRate);
        }
        return item;
      });
      
      const hasChanges = updatedItems.some((item, idx) => 
        item.pricingSource !== editableLineItems[idx].pricingSource ||
        item.ratePerUnit !== editableLineItems[idx].ratePerUnit
      );
      
      if (hasChanges) {
        setEditableLineItems(updatedItems);
      }
    }
  }, [materialCatalog, effectiveChargeOutRate, isInitialized, editableLineItems.length]);

  useEffect(() => {
    // Only auto-navigate to scope when plans are uploaded but not yet analyzed
    // Do NOT auto-navigate after analysis completes - let user review results first
    if (planFiles.length > 0 && !analysis) {
      setCurrentStep("scope");
    }
    // Removed: auto-navigation to takeoffs after analysis completes
  }, [planFiles.length, analysis]);

  const analyzeMutation = useMutation({
    mutationFn: async () => {
      console.log("[Analyze] Starting scope analysis mutation for job:", jobId);
      const response = await apiRequest("POST", `/api/jobs/${jobId}/scope-analysis`);
      const data = await response.json();
      console.log("[Analyze] Response received:", data);
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "scope-analysis"] });
      setIsInitialized(false);
      
      const lineItemCount = data?.analysis?.lineItems?.length || 0;
      const roomCount = data?.analysis?.rooms?.length || 0;
      
      if (lineItemCount > 0 || roomCount > 0) {
        toast({
          title: "Analysis complete",
          description: `Found ${roomCount} rooms and ${lineItemCount} scope items from your plans.`,
        });
      } else {
        toast({
          title: "Analysis complete",
          description: "Analysis finished but no scope items were extracted. The plans may not contain readable measurements.",
          variant: "destructive",
        });
      }
    },
    onError: (error: any) => {
      let errorMessage = error.message || "Could not analyze plans";
      let hint = "";
      
      try {
        if (error.hint) hint = error.hint;
      } catch {}
      
      toast({
        title: "Analysis failed",
        description: hint || errorMessage,
        variant: "destructive",
      });
    },
  });

  const deletePlanMutation = useMutation({
    mutationFn: async (fileId: number) => {
      const response = await apiRequest("DELETE", `/api/job-files/${fileId}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "files"] });
      toast({
        title: "Plan removed",
        description: "The plan file has been deleted.",
      });
    },
    onError: (error) => {
      toast({
        title: "Delete failed",
        description: error.message || "Could not delete the plan",
        variant: "destructive",
      });
    },
  });

  const createQuoteMutation = useMutation({
    mutationFn: async () => {
      const lineItemsForQuote = editableLineItems.map((item) => ({
        description: item.description,
        category: item.category,
        quantity: item.quantity,
        unit: item.unit,
        unitPrice: item.ratePerUnit || 0,
        amount: (item.quantity || 0) * (item.ratePerUnit || 0),
      }));

      const response = await apiRequest("POST", "/api/quotes", {
        customerName: job.customerName || "Customer",
        jobId: jobId,
        jobName: job.name,
        jobAddress: job.address,
        title: `Scope Quote - ${job.name}`,
        scopeText: analysis?.scopeText,
        lineItems: lineItemsForQuote,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      toast({
        title: "Quote created",
        description: "A new quote has been generated from the scope analysis.",
      });
      setCurrentStep("budget");
    },
    onError: (error) => {
      toast({
        title: "Failed to create quote",
        description: error.message || "Could not create quote from analysis",
        variant: "destructive",
      });
    },
  });

  const numericJobId = String(job.id);
  
  const createBudgetMutation = useMutation({
    mutationFn: async () => {
      const totalCost = editableLineItems.reduce(
        (sum, i) => sum + (i.quantity || 0) * (i.ratePerUnit || 0),
        0
      );

      const response = await apiRequest("POST", `/api/jobs/${numericJobId}/budgets`, {
        status: "draft",
        totalPlannedCost: totalCost,
        totalPlannedRevenue: totalCost * 1.2,
      });
      const budget = await response.json();

      for (const item of editableLineItems) {
        await apiRequest("POST", `/api/budgets/${budget.id}/items`, {
          description: item.description,
          quantity: item.quantity || 0,
          unit: item.unit || "sqm",
          unitCost: item.ratePerUnit || 0,
          plannedCost: (item.quantity || 0) * (item.ratePerUnit || 0),
          category: item.category,
        });
      }

      return budget;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "budgets"] });
      toast({
        title: "Budget created",
        description: "A new budget has been generated from the scope analysis.",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to create budget",
        description: error.message || "Could not create budget from analysis",
        variant: "destructive",
      });
    },
  });

  const createTakeoffMutation = useMutation({
    mutationFn: async () => {
      if (!planFiles.length) throw new Error("No plan files available");
      const planFile = planFiles[0];
      const response = await apiRequest("POST", "/api/takeoffs/from-file", {
        jobId: jobId,
        fileId: planFile.id,
        name: `Takeoff - ${job.name}`,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", { jobId }] });
      toast({
        title: "Takeoff created",
        description: "Takeoff has been created successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to create takeoff",
        description: error.message || "Could not create takeoff from plan",
        variant: "destructive",
      });
    },
  });

  const syncAiQuantitiesMutation = useMutation({
    mutationFn: async () => {
      if (!analysis?.takeoffMeasurements?.length) {
        throw new Error("No AI measurements to sync");
      }

      const linesToCreate = analysis.takeoffMeasurements.map((m: TakeoffMeasurementItem) => ({
        jobId,
        takeoffId: existingTakeoff?.id || null,
        level: "Ground",
        room: m.area || "General",
        itemType: m.measurementType || "other",
        unit: m.unit || "sqm",
        aiQty: m.value,
        source: "ai",
        description: `${m.area} - ${m.measurementType}`,
      }));

      for (const line of linesToCreate) {
        await apiRequest("POST", "/api/takeoff-lines", line);
      }

      return linesToCreate.length;
    },
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "takeoff-lines"] });
      toast({
        title: "AI quantities synced",
        description: `${count} takeoff line(s) created from AI analysis.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Sync failed",
        description: error.message || "Could not sync AI quantities",
        variant: "destructive",
      });
    },
  });

  // Generate takeoff lines from analyzed rooms
  const generateFromRoomsMutation = useMutation({
    mutationFn: async () => {
      if (!analysis?.rooms?.length) {
        throw new Error("No rooms found in analysis. Run AI Scope analysis first.");
      }

      const linesToCreate: any[] = [];
      
      for (const room of analysis.rooms) {
        const roomName = room.name || "Unknown Room";
        const level = (room as any).level || "Ground";
        const areaSqm = room.areaSqm || 0;
        
        // Create ceiling line
        if (areaSqm > 0) {
          linesToCreate.push({
            jobId,
            level,
            room: roomName,
            itemType: "ceiling",
            unit: "sqm",
            aiQty: areaSqm,
            source: "ai",
            description: `${roomName} - Ceiling (${room.scopeBreakdown?.ceilings?.material || "Plasterboard"})`,
          });
        }
        
        // Create wall line (estimate perimeter * height)
        const ceilingHeight = (room as any).ceilingHeightM || 2.7;
        if (areaSqm > 0) {
          const estimatedPerimeter = Math.sqrt(areaSqm) * 4;
          const wallArea = estimatedPerimeter * ceilingHeight;
          
          linesToCreate.push({
            jobId,
            level,
            room: roomName,
            itemType: "wall",
            unit: "sqm",
            aiQty: Math.round(wallArea * 10) / 10,
            source: "ai",
            description: `${roomName} - Walls (${room.scopeBreakdown?.walls?.[0]?.material || "Plasterboard"})`,
            notes: `Estimated from ${areaSqm}sqm floor area, ${ceilingHeight}m height`,
          });
        }
        
        // Create cornice line if applicable
        if (room.scopeBreakdown?.corniceFinish?.type && room.scopeBreakdown.corniceFinish.type !== "None") {
          const estimatedPerimeter = areaSqm > 0 ? Math.sqrt(areaSqm) * 4 : 0;
          linesToCreate.push({
            jobId,
            level,
            room: roomName,
            itemType: "cornice",
            unit: "lm",
            aiQty: Math.round(estimatedPerimeter * 10) / 10,
            source: "ai",
            description: `${roomName} - Cornice (${room.scopeBreakdown.corniceFinish.type})`,
          });
        }
      }

      for (const line of linesToCreate) {
        await apiRequest("POST", "/api/takeoff-lines", line);
      }

      return linesToCreate.length;
    },
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "takeoff-lines"] });
      toast({
        title: "Takeoff lines generated",
        description: `${count} takeoff line(s) created from ${analysis?.rooms?.length || 0} rooms.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Generation failed",
        description: error.message || "Could not generate takeoff lines from rooms",
        variant: "destructive",
      });
    },
  });

  // Add a single manual takeoff line
  // Update room status mutation (confirm/reject)
  const updateRoomStatusMutation = useMutation({
    mutationFn: async ({ jobId, roomIndex, status }: { jobId: string; roomIndex: number; status: "confirmed" | "rejected" | "detected" }) => {
      const response = await apiRequest("PATCH", `/api/jobs/${jobId}/scope-analysis/rooms/${roomIndex}`, { status });
      return response;
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/jobs', jobId, 'scope-analysis'] });
      toast({
        title: data.newStatus === "confirmed" ? "Room confirmed" : "Room rejected",
        description: `${data.roomName} has been ${data.newStatus}.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update room status",
        variant: "destructive",
      });
    },
  });

  // Delete room mutation
  const deleteRoomMutation = useMutation({
    mutationFn: async ({ jobId, roomIndex }: { jobId: string; roomIndex: number }) => {
      const response = await apiRequest("DELETE", `/api/jobs/${jobId}/scope-analysis/rooms/${roomIndex}`);
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/jobs', jobId, 'scope-analysis'] });
      toast({
        title: "Room deleted",
        description: "The room has been removed from the analysis.",
      });
      setRoomToDelete(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete room",
        variant: "destructive",
      });
    },
  });

  const addManualTakeoffLineMutation = useMutation({
    mutationFn: async () => {
      const newLine = {
        jobId,
        level: "Ground",
        room: "General",
        itemType: "ceiling",
        unit: "sqm",
        userQty: 0,
        source: "manual",
        description: "New takeoff item",
      };
      
      const response = await apiRequest("POST", "/api/takeoff-lines", newLine);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "takeoff-lines"] });
      toast({
        title: "Line added",
        description: "New takeoff line added. Edit the details below.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to add line",
        description: error.message || "Could not add takeoff line",
        variant: "destructive",
      });
    },
  });


  const acceptLineMutation = useMutation({
    mutationFn: async ({ ids, qtySource, manualQty }: { ids: number[]; qtySource: "ai" | "user" | "manual"; manualQty?: number }) => {
      const response = await apiRequest("POST", "/api/takeoff-lines/accept", {
        ids,
        qtySource,
        manualQty,
      });
      return response.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "takeoff-lines"] });
      toast({
        title: variables.ids.length > 1 ? "Lines accepted" : "Line accepted",
        description: variables.ids.length > 1 
          ? `${variables.ids.length} takeoff lines have been accepted.`
          : "Takeoff line quantity has been accepted.",
      });
    },
    onError: (error) => {
      toast({
        title: "Accept failed",
        description: error.message || "Could not accept line",
        variant: "destructive",
      });
    },
  });

  const updateLineMutation = useMutation({
    mutationFn: async ({ id, userQty, notes }: { id: number; userQty?: number; notes?: string }) => {
      const response = await apiRequest("PATCH", `/api/takeoff-lines/${id}`, {
        userQty,
        notes,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "takeoff-lines"] });
    },
    onError: (error) => {
      toast({
        title: "Update failed",
        description: error.message || "Could not update line",
        variant: "destructive",
      });
    },
  });

  const deleteTakeoffLineMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("DELETE", `/api/takeoff-lines/${id}`);
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "takeoff-lines"] });
      toast({
        title: "Line deleted",
        description: "Takeoff line has been removed.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Delete failed",
        description: error.message || "Could not delete takeoff line",
        variant: "destructive",
      });
    },
  });

  const scopeSelectionsMutation = useMutation({
    mutationFn: async (newSelections: string[]) => {
      const response = await apiRequest("PATCH", `/api/jobtread/jobs/${jobId}`, {
        scopeSelections: newSelections,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      toast({
        title: "Scope focus updated",
        description: "AI will now focus on the selected scope types during analysis.",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to save",
        description: error.message || "Could not update scope selections",
        variant: "destructive",
      });
    },
  });

  const jobMarginMutation = useMutation({
    mutationFn: async (marginPct: number) => {
      const response = await apiRequest("PATCH", `/api/jobtread/jobs/${jobId}`, {
        targetMarginPct: marginPct,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
    },
    onError: (error) => {
      toast({
        title: "Failed to save margin",
        description: error.message || "Could not update job margin",
        variant: "destructive",
      });
    },
  });

  const jobChargeOutRate = costingData?.baseCostPerHour 
    ? costingData.baseCostPerHour / (1 - jobMargin / 100)
    : costingData?.chargeOutRate || 0;

  const handleJobMarginChange = (newMargin: number) => {
    setJobMargin(newMargin);
    jobMarginMutation.mutate(newMargin);
    
    if (editableLineItems.length > 0) {
      const newChargeOutRate = costingData?.baseCostPerHour 
        ? costingData.baseCostPerHour / (1 - newMargin / 100)
        : 0;
      
      const updatedItems = editableLineItems.map((item) => {
        const category = (item.category || '').toLowerCase();
        const costType = (item.costType || '').toLowerCase();
        const isLabor = category === 'labour' || category === 'labor' || costType === 'labor';
        
        if (isLabor && item.pricingSource === 'costing-calculator') {
          return {
            ...item,
            ratePerUnit: newChargeOutRate,
          };
        }
        return item;
      });
      setEditableLineItems(updatedItems);
    }
  };

  const handleScopeSelectionChange = (scopeId: string, checked: boolean) => {
    const newSelections = checked
      ? [...scopeSelections, scopeId]
      : scopeSelections.filter((s) => s !== scopeId);
    setScopeSelections(newSelections);
    scopeSelectionsMutation.mutate(newSelections);
  };

  const handlePdfUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("category", "plans");

    try {
      const response = await fetch(`/api/jobs/${jobId}/files`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) throw new Error("Upload failed");

      await queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "files"] });
      toast({ title: "Plan uploaded", description: `${file.name} uploaded successfully. Click Analyze to extract scope.` });
      setCurrentStep("scope");
    } catch (error) {
      toast({ title: "Upload failed", description: "Could not upload the file", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };

  const handleLineItemChange = (id: string, field: keyof ScopeLineItemAnalysis, value: string | number) => {
    setEditableLineItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updatedItem = { ...item, [field]: value };
        if (field === 'ratePerUnit') {
          updatedItem.pricingSource = 'manual';
          updatedItem.matchedItemId = undefined;
        }
        return updatedItem;
      })
    );
  };

  const handleDeleteLineItem = (id: string) => {
    setEditableLineItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAddLineItem = () => {
    const newItem: EditableLineItem = {
      id: `line-${Date.now()}`,
      description: "New line item",
      quantity: 0,
      unit: "sqm",
      category: "materials",
      ratePerUnit: 0,
      estimatedCost: 0,
    };
    setEditableLineItems((prev) => [...prev, newItem]);
  };

  const generateLineItemsFromTakeoffs = () => {
    const newLineItems: EditableLineItem[] = acceptedLines.map((line, idx) => {
      const itemType = TAKEOFF_ITEM_TYPES.find(t => t.id === line.itemType);
      const rate = line.rate || 0;
      const qty = line.acceptedQty || 0;
      return {
        id: `takeoff-${line.id}-${idx}`,
        description: `${line.level || "General"} - ${line.room || "N/A"} - ${itemType?.label || line.itemType}`,
        quantity: qty,
        unit: line.unit,
        category: getCategoryFromItemType(line.itemType),
        ratePerUnit: rate,
        estimatedCost: qty * rate,
      };
    });
    setEditableLineItems(newLineItems);
    toast({
      title: "Generated from takeoffs",
      description: `${newLineItems.length} line item(s) created from accepted takeoff lines.`,
    });
  };

  const handleRefreshFromTakeoffs = () => {
    generateLineItemsFromTakeoffs();
    setShowRefreshConfirmation(false);
  };

  const handleApplyPricing = () => {
    if (editableLineItems.length === 0) return;

    if (materialCatalog.length === 0) {
      toast({
        title: "Materials catalog not loaded",
        description: "Please wait for the materials catalog to load, then try again.",
        variant: "destructive",
      });
      return;
    }

    let catalogMatches = 0;
    let chargeOutRateMatches = 0;
    let unmatched = 0;

    const updatedItems = editableLineItems.map((item) => {
      const pricedItem = applyPricingToLineItem(item, materialCatalog, jobChargeOutRate);
      if (pricedItem.pricingSource === 'catalog') {
        catalogMatches++;
      } else if (pricedItem.pricingSource === 'costing-calculator') {
        chargeOutRateMatches++;
      } else {
        unmatched++;
      }
      return pricedItem;
    });

    setEditableLineItems(updatedItems);

    toast({
      title: "Pricing applied",
      description: `${catalogMatches} items matched from catalog, ${chargeOutRateMatches} items matched charge-out rate (${jobMargin}% margin), ${unmatched} items unmatched`,
    });
  };

  const handleScopeBuilderComplete = useCallback((scopeText: string, lineItems: Array<{ category: string; description: string }>) => {
    const newItems: EditableLineItem[] = lineItems.map((item, index) => ({
      id: `scope-${Date.now()}-${index}`,
      description: item.description,
      category: item.category,
      quantity: 1,
      unit: "each",
      ratePerUnit: 0,
      estimatedCost: 0,
      pricingSource: 'none' as const,
    }));
    
    setEditableLineItems(prev => [...prev, ...newItems]);
    setShowScopeBuilder(false);
    
    toast({
      title: "Scope Items Added",
      description: `Added ${newItems.length} items from Scope Builder`,
    });
  }, [toast]);

  const currentStepIndex = STEPS.findIndex(s => s.id === currentStep);

  const goToStep = (step: WorkspaceStep) => {
    setCurrentStep(step);
  };

  const goToPreviousStep = () => {
    if (currentStepIndex > 0) {
      setCurrentStep(STEPS[currentStepIndex - 1].id);
    }
  };

  const goToNextStep = () => {
    if (currentStepIndex < STEPS.length - 1) {
      setCurrentStep(STEPS[currentStepIndex + 1].id);
    }
  };

  const getStepStatus = (step: WorkspaceStep): "complete" | "current" | "pending" => {
    const stepIndex = STEPS.findIndex((s) => s.id === step);

    if (step === "plans" && planFiles.length > 0) return "complete";
    const scopeHasValidResults = analysis?.status === "completed" && 
      ((analysis?.rooms?.length ?? 0) > 0 || (analysis?.lineItems?.length ?? 0) > 0 || 
       (analysis?.scopeText && analysis.scopeText.length > 50));
    if (step === "scope" && scopeHasValidResults) return "complete";
    if (step === "takeoffs" && (acceptedLines.length > 0 || (analysis?.takeoffMeasurements?.length ?? 0) > 0)) return "complete";
    if (stepIndex < currentStepIndex) return "complete";
    if (stepIndex === currentStepIndex) return "current";
    return "pending";
  };

  const progressPercent = useMemo(() => {
    let completed = 0;
    
    // Step 1: Plans
    if (planFiles.length > 0) completed++;
    
    // Step 2: AI Scope
    const scopeHasValidResults = analysis?.status === "completed" && 
      ((analysis?.rooms?.length ?? 0) > 0 || (analysis?.lineItems?.length ?? 0) > 0 || 
       (analysis?.scopeText && analysis.scopeText.length > 50));
    if (scopeHasValidResults) completed++;
    
    // Step 3: Takeoffs
    const hasTakeoffLines = acceptedLines.length > 0 || (analysis?.takeoffMeasurements?.length ?? 0) > 0;
    if (hasTakeoffLines) completed++;
    
    // Step 4: Quote
    if (editableLineItems.length > 0) completed++;
    
    // Step 5: Budget
    if (existingBudgets.length > 0) completed++;
    
    return (completed / STEPS.length) * 100;
  }, [planFiles, analysis, editableLineItems, acceptedLines, existingBudgets]);

  const isProcessing = analysis?.status === "processing" || analysis?.status === "pending";
  const hasValidResults = (analysis?.rooms?.length ?? 0) > 0 || 
                          (analysis?.lineItems?.length ?? 0) > 0 || 
                          (analysis?.scopeText && analysis.scopeText.length > 50);
  const isCompleted = analysis?.status === "completed" && hasValidResults;
  const isFailed = analysis?.status === "failed" || (analysis?.status === "completed" && !hasValidResults);

  const totalQuoteAmount = editableLineItems.reduce(
    (sum, item) => sum + (item.quantity || 0) * (item.ratePerUnit || 0),
    0
  );

  const budgetCategories = useMemo(() => {
    const categories: Record<string, { items: number; total: number }> = {};
    editableLineItems.forEach((item) => {
      const cat = item.category || "Uncategorized";
      if (!categories[cat]) {
        categories[cat] = { items: 0, total: 0 };
      }
      categories[cat].items++;
      categories[cat].total += (item.quantity || 0) * (item.ratePerUnit || 0);
    });
    return categories;
  }, [editableLineItems]);

  const currentStepConfig = STEPS[currentStepIndex];

  const getStepActionButton = () => {
    switch (currentStep) {
      case "plans":
        if (planFiles.length > 0) {
          return { label: "Continue to AI Scope", action: goToNextStep, icon: ArrowRight };
        }
        return null;
      case "scope":
        if (!analysis && planFiles.length > 0) {
          return { 
            label: analyzeMutation.isPending ? "Analyzing..." : "Analyze Plans", 
            action: () => analyzeMutation.mutate(), 
            icon: Sparkles,
            disabled: analyzeMutation.isPending,
            loading: analyzeMutation.isPending,
          };
        }
        if (isCompleted) {
          return { label: "Continue to Takeoffs", action: goToNextStep, icon: ArrowRight };
        }
        if (isFailed) {
          return { 
            label: analyzeMutation.isPending ? "Retrying..." : "Retry Analysis", 
            action: () => analyzeMutation.mutate(), 
            icon: RefreshCw,
            disabled: analyzeMutation.isPending,
            loading: analyzeMutation.isPending,
          };
        }
        return null;
      case "takeoffs":
        return { label: "Continue to Quote", action: goToNextStep, icon: ArrowRight };
      case "quote":
        if (editableLineItems.length > 0) {
          return { 
            label: createQuoteMutation.isPending ? "Creating..." : "Create Quote", 
            action: () => createQuoteMutation.mutate(), 
            icon: Calculator,
            disabled: createQuoteMutation.isPending,
            loading: createQuoteMutation.isPending,
          };
        }
        return { label: "Continue to Budget", action: goToNextStep, icon: ArrowRight };
      case "budget":
        if (editableLineItems.length > 0) {
          return { 
            label: createBudgetMutation.isPending ? "Creating..." : "Create Budget", 
            action: () => createBudgetMutation.mutate(), 
            icon: Wallet,
            disabled: createBudgetMutation.isPending,
            loading: createBudgetMutation.isPending,
          };
        }
        return null;
      default:
        return null;
    }
  };

  if (filesLoading || isLoadingAnalysis) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const stepAction = getStepActionButton();

  return (
    <div className="flex flex-col lg:flex-row gap-6 p-4 min-h-[calc(100vh-200px)]">
      <div className="flex-1 flex flex-col">
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-semibold" data-testid="text-workspace-title">Estimating Workspace</h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                {currentStepConfig.description}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="outline" className="text-sm font-medium" data-testid="badge-progress">
                {Math.round(progressPercent)}% Complete
              </Badge>
            </div>
          </div>

          <div className="relative" data-testid="stepper-container">
            <div className="absolute top-5 left-0 right-0 h-0.5 bg-muted mx-8" />
            <div 
              className="absolute top-5 left-0 h-0.5 bg-primary mx-8 transition-all duration-300" 
              style={{ width: `calc(${(currentStepIndex / (STEPS.length - 1)) * 100}% - 4rem)` }}
            />
            
            <div className="relative flex justify-between">
              {STEPS.map((step, index) => {
                const status = getStepStatus(step.id);
                const StepIcon = step.icon;
                const isClickable = index <= currentStepIndex || status === "complete";
                
                return (
                  <button
                    key={step.id}
                    onClick={() => isClickable && goToStep(step.id)}
                    disabled={!isClickable}
                    className={`flex flex-col items-center gap-2 group ${isClickable ? 'cursor-pointer' : 'cursor-not-allowed'}`}
                    data-testid={`stepper-step-${step.id}`}
                  >
                    <div 
                      className={`
                        w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all z-10
                        ${status === "complete" 
                          ? "bg-green-500 border-green-500 text-white" 
                          : status === "current" 
                            ? "bg-primary border-primary text-primary-foreground" 
                            : "bg-background border-muted-foreground/30 text-muted-foreground"
                        }
                        ${isClickable && status !== "current" ? "group-hover:scale-110" : ""}
                      `}
                    >
                      {status === "complete" ? (
                        <Check className="h-5 w-5" />
                      ) : (
                        <span className="text-sm font-semibold">{index + 1}</span>
                      )}
                    </div>
                    <div className="text-center">
                      <p className={`text-xs font-medium ${status === "current" ? "text-foreground" : "text-muted-foreground"}`}>
                        {step.label}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <Card className="flex-1 overflow-visible">
          <CardHeader className="border-b">
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-lg ${
                currentStep === "plans" ? "bg-blue-500/10" :
                currentStep === "scope" ? "bg-purple-500/10" :
                currentStep === "takeoffs" ? "bg-cyan-500/10" :
                currentStep === "quote" ? "bg-amber-500/10" :
                "bg-green-500/10"
              }`}>
                <currentStepConfig.icon className={`h-5 w-5 ${
                  currentStep === "plans" ? "text-blue-400" :
                  currentStep === "scope" ? "text-purple-400" :
                  currentStep === "takeoffs" ? "text-cyan-400" :
                  currentStep === "quote" ? "text-amber-400" :
                  "text-green-400"
                }`} />
              </div>
              <div>
                <CardTitle className="text-lg">
                  Step {currentStepIndex + 1}: {currentStepConfig.label}
                </CardTitle>
                <p className="text-sm text-muted-foreground mt-0.5">{currentStepConfig.description}</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                {currentStep === "plans" && (
                  <div className="space-y-4">
                    {planFiles.length === 0 ? (
                      <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-12 text-center">
                        <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                        <h3 className="text-lg font-medium mb-2">Upload Construction Plans</h3>
                        <p className="text-sm text-muted-foreground mb-4 max-w-md mx-auto">
                          Drag and drop PDF files or click to browse. AI will extract rooms, measurements, and scope of work.
                        </p>
                        <label>
                          <input
                            type="file"
                            accept=".pdf"
                            onChange={handlePdfUpload}
                            className="hidden"
                            data-testid="input-upload-plan"
                          />
                          <Button variant="default" size="lg" disabled={isUploading} asChild>
                            <span className="cursor-pointer">
                              {isUploading ? (
                                <>
                                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                  Uploading...
                                </>
                              ) : (
                                <>
                                  <Upload className="h-4 w-4 mr-2" />
                                  Upload Plans
                                </>
                              )}
                            </span>
                          </Button>
                        </label>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2 p-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-sm">
                          <Link2 className="h-4 w-4 text-blue-400 shrink-0" />
                          <span className="text-muted-foreground">
                            Plans are shared across jobs - upload once, use everywhere.
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {planFiles.map((file) => (
                            <motion.div
                              key={file.id}
                              variants={listItemVariant}
                              className="bg-muted/50 border rounded-lg p-3 flex items-center gap-3"
                            >
                              <div className="p-2 bg-red-500/10 rounded-lg shrink-0">
                                <FileText className="h-5 w-5 text-red-400" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium truncate">{file.filename}</p>
                                <p className="text-xs text-muted-foreground">PDF Document</p>
                              </div>
                              <Button size="icon" variant="ghost" asChild data-testid={`button-view-plan-${file.id}`}>
                                <a href={file.filePath} target="_blank" rel="noopener noreferrer">
                                  <Eye className="h-4 w-4" />
                                </a>
                              </Button>
                              <Button 
                                size="icon" 
                                variant="ghost" 
                                onClick={() => deletePlanMutation.mutate(file.id)}
                                disabled={deletePlanMutation.isPending}
                                data-testid={`button-delete-plan-${file.id}`}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </motion.div>
                          ))}
                        </div>
                        <label>
                          <input
                            type="file"
                            accept=".pdf"
                            onChange={handlePdfUpload}
                            className="hidden"
                          />
                          <Button variant="outline" size="sm" disabled={isUploading} asChild>
                            <span className="cursor-pointer">
                              <Plus className="h-4 w-4 mr-1" />
                              Add More Plans
                            </span>
                          </Button>
                        </label>
                      </>
                    )}
                  </div>
                )}

                {currentStep === "scope" && (
                  <div className="space-y-4">
                    {planFiles.length === 0 ? (
                      <div className="text-center py-12 text-muted-foreground">
                        <AlertCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <h3 className="text-lg font-medium mb-2">No Plans Uploaded</h3>
                        <p className="text-sm max-w-md mx-auto mb-4">Upload construction plans first to enable AI analysis</p>
                        <Button variant="outline" onClick={() => setCurrentStep("plans")}>
                          <ArrowLeft className="h-4 w-4 mr-2" />
                          Go to Plans
                        </Button>
                      </div>
                    ) : isProcessing ? (
                      <div className="bg-muted rounded-lg p-12">
                        <div className="flex flex-col items-center justify-center text-center">
                          <div className="relative">
                            <div className="absolute inset-0 bg-primary/20 rounded-full animate-ping" />
                            <div className="relative p-4 bg-primary/10 rounded-full">
                              <Loader2 className="h-10 w-10 text-primary animate-spin" />
                            </div>
                          </div>
                          <h3 className="text-xl font-medium mt-6">Analyzing Construction Plans</h3>
                          <p className="text-sm text-muted-foreground mt-2 max-w-md">
                            AI is extracting rooms, measurements, and scope of work.
                            This typically takes 30-60 seconds.
                          </p>
                          {analysisProgress && (
                            <div className="mt-6 w-full max-w-md">
                              <Progress value={analysisProgress.percent} className="h-2" />
                              <p className="text-xs text-muted-foreground mt-2">
                                {analysisProgress.message} ({analysisProgress.percent}%)
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : isFailed ? (
                      <div className="border border-red-500/30 bg-red-500/5 rounded-lg p-6 flex flex-col items-center gap-4 text-center">
                        <AlertCircle className="h-12 w-12 text-red-400" />
                        <div>
                          <h3 className="font-medium text-red-400 text-lg">Analysis Failed</h3>
                          <p className="text-sm text-muted-foreground mt-2 max-w-md">
                            {analysis?.errorMessage || 
                             (analysis?.status === "completed" && !hasValidResults 
                               ? "No rooms or measurements could be extracted from the plans. The AI may need clearer floor plans with visible room labels and dimensions." 
                               : "An error occurred. Please try again.")}
                          </p>
                        </div>
                      </div>
                    ) : isCompleted && analysis ? (
                      <div className="space-y-6">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          <div className="bg-muted/50 border rounded-lg p-4">
                            <p className="text-xs text-muted-foreground uppercase tracking-wider">Total Area</p>
                            <p className="text-2xl font-bold mt-1">
                              {analysis.totalAreaSqm != null && analysis.totalAreaSqm > 0 ? (
                                <>{formatNumber(analysis.totalAreaSqm)} <span className="text-sm font-normal text-muted-foreground">sqm</span></>
                              ) : (
                                <span className="text-muted-foreground">N/A</span>
                              )}
                            </p>
                          </div>
                          <div className="bg-muted/50 border rounded-lg p-4">
                            <p className="text-xs text-muted-foreground uppercase tracking-wider">
                              {(analysis as any).roomsDerivedFromCostGroups ? "Scope Groups" : "Rooms"}
                            </p>
                            <p className="text-2xl font-bold mt-1">
                              {(() => {
                                if ((analysis as any).roomsDerivedFromCostGroups) {
                                  const costGroups = new Set(
                                    (analysis.lineItems || [])
                                      .map((item: any) => {
                                        const path = item.costGroupPath || "";
                                        const parts = path.split(";").map((p: string) => p.trim());
                                        return parts.length >= 2 ? parts[1] : null;
                                      })
                                      .filter(Boolean)
                                  );
                                  return costGroups.size > 0 ? costGroups.size : (analysis.rooms?.length || 0);
                                }
                                return analysis.rooms?.length || 0;
                              })()}
                            </p>
                          </div>
                          <div className="bg-muted/50 border rounded-lg p-4">
                            <p className="text-xs text-muted-foreground uppercase tracking-wider">Est. Hours</p>
                            <p className="text-2xl font-bold mt-1">{formatNumber(analysis.estimatedHours)}</p>
                          </div>
                          <div className="bg-muted/50 border rounded-lg p-4">
                            <p className="text-xs text-muted-foreground uppercase tracking-wider">Confidence</p>
                            <p className="text-2xl font-bold mt-1">{Math.round((analysis.confidence || 0) * 100)}%</p>
                          </div>
                        </div>
                        
                        {/* Object Counts from Multi-Page Analysis */}
                        {(analysis as any).objectCounts && (
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-4">
                              <p className="text-xs text-blue-400 uppercase tracking-wider">Total Doors</p>
                              <p className="text-2xl font-bold mt-1 text-blue-400">{(analysis as any).objectCounts.totalCounts?.doors || 0}</p>
                            </div>
                            <div className="bg-cyan-500/10 border border-cyan-500/20 rounded-lg p-4">
                              <p className="text-xs text-cyan-400 uppercase tracking-wider">Total Windows</p>
                              <p className="text-2xl font-bold mt-1 text-cyan-400">{(analysis as any).objectCounts.totalCounts?.windows || 0}</p>
                            </div>
                            <div className="bg-purple-500/10 border border-purple-500/20 rounded-lg p-4">
                              <p className="text-xs text-purple-400 uppercase tracking-wider">Fixtures</p>
                              <p className="text-2xl font-bold mt-1 text-purple-400">
                                {((analysis as any).objectCounts.totalCounts?.toilets || 0) + 
                                 ((analysis as any).objectCounts.totalCounts?.basins || 0) + 
                                 ((analysis as any).objectCounts.totalCounts?.showers || 0) + 
                                 ((analysis as any).objectCounts.totalCounts?.baths || 0)}
                              </p>
                            </div>
                            <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4">
                              <p className="text-xs text-green-400 uppercase tracking-wider">Schedules Found</p>
                              <p className="text-2xl font-bold mt-1 text-green-400">
                                {((analysis as any).schedules?.doors?.length || 0) + 
                                 ((analysis as any).schedules?.windows?.length || 0) + 
                                 ((analysis as any).schedules?.finishes?.length || 0)}
                              </p>
                            </div>
                          </div>
                        )}

                        {analysis.rooms && analysis.rooms.length > 0 && (
                          <div>
                            <div className="flex items-center justify-between mb-3">
                              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                                <Home className="h-4 w-4" />
                                {(analysis as any).roomsDerivedFromCostGroups ? "Scope Categories" : "Extracted Rooms"}
                              </p>
                              {planFiles.length > 0 && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setShowPlanViewer(true)}
                                  data-testid="button-view-on-plan"
                                >
                                  <Eye className="h-4 w-4 mr-1" />
                                  View on Plan
                                </Button>
                              )}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {analysis.rooms.map((room: RoomAnalysis, idx: number) => {
                                const isExpanded = expandedRooms.has(idx);
                                const scope = room.scopeBreakdown;
                                const hasDetails = scope && (
                                  scope.ceilings?.material || scope.ceilings?.finish ||
                                  (scope.walls && scope.walls.length > 0) ||
                                  scope.corniceFinish?.type ||
                                  scope.externalAngles?.count !== undefined ||
                                  scope.bulkheads?.description ||
                                  scope.doorFinish?.type ||
                                  scope.windowFinish?.type ||
                                  scope.skirting?.type ||
                                  scope.notes
                                );
                                
                                return (
                                  <Collapsible
                                    key={idx}
                                    open={isExpanded}
                                    onOpenChange={(open) => {
                                      setExpandedRooms(prev => {
                                        const next = new Set(prev);
                                        if (open) next.add(idx);
                                        else next.delete(idx);
                                        return next;
                                      });
                                    }}
                                  >
                                    <div className="bg-muted/50 border rounded-lg overflow-hidden group">
                                      <div className="flex items-center">
                                        <CollapsibleTrigger asChild>
                                          <button
                                            className="flex-1 p-3 flex items-center justify-between gap-2 text-left hover-elevate"
                                            data-testid={`room-card-${idx}`}
                                          >
                                            <div className="flex items-center gap-2 min-w-0">
                                              {isExpanded ? (
                                                <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                                              ) : (
                                                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                                              )}
                                              <span className="text-sm font-medium truncate">{room.name}</span>
                                              {hasDetails && (
                                                <Badge variant="secondary" className="text-xs shrink-0">Details</Badge>
                                              )}
                                            </div>
                                            {room.areaSqm != null && room.areaSqm > 0 ? (
                                              <Badge variant="outline" className="text-xs shrink-0">{formatNumber(room.areaSqm)} sqm</Badge>
                                            ) : null}
                                          </button>
                                        </CollapsibleTrigger>
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className="h-8 w-8 mr-1 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setRoomToDelete({ index: idx, name: room.name });
                                          }}
                                          data-testid={`delete-room-${idx}`}
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      </div>
                                      
                                      <CollapsibleContent>
                                        <div className="border-t px-3 py-3 space-y-2 bg-background/50">
                                          {scope?.ceilings && (scope.ceilings.material || scope.ceilings.finish) && (
                                            <div className="flex items-start gap-2 text-sm">
                                              <Layers className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                                              <span className="text-muted-foreground min-w-[100px]">Ceilings</span>
                                              <span className="flex-1">
                                                {[scope.ceilings.material, scope.ceilings.finish].filter(Boolean).join(" - ") || "Not specified"}
                                              </span>
                                            </div>
                                          )}
                                          {!scope?.ceilings?.material && !scope?.ceilings?.finish && (
                                            <div className="flex items-start gap-2 text-sm">
                                              <Layers className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                                              <span className="text-muted-foreground min-w-[100px]">Ceilings</span>
                                              <span className="flex-1 text-amber-600 dark:text-amber-400 italic">Not found in plans</span>
                                            </div>
                                          )}
                                          
                                          {/* Ceiling Height - show if available */}
                                          {((room as any).ceilingHeightM || (room as any).ceilingHeight) ? (
                                            <div className="flex items-start gap-2 text-sm">
                                              <ArrowUpDown className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                                              <span className="text-muted-foreground min-w-[100px]">Ceiling Height</span>
                                              <span className="flex-1">{((room as any).ceilingHeightM || (room as any).ceilingHeight)}m</span>
                                            </div>
                                          ) : (
                                            <div className="flex items-start gap-2 text-sm">
                                              <ArrowUpDown className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                                              <span className="text-muted-foreground min-w-[100px]">Ceiling Height</span>
                                              <span className="flex-1 text-amber-600 dark:text-amber-400 italic">Not found in plans</span>
                                            </div>
                                          )}
                                          
                                          {scope?.walls && scope.walls.length > 0 ? (
                                            <div className="flex items-start gap-2 text-sm">
                                              <Square className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                                              <span className="text-muted-foreground min-w-[100px]">Walls</span>
                                              <div className="flex-1 space-y-1">
                                                {scope.walls.map((wall, wIdx) => (
                                                  <div key={wIdx}>
                                                    {[wall.location, wall.material].filter(Boolean).join(" - ") || "Not specified"}
                                                  </div>
                                                ))}
                                              </div>
                                            </div>
                                          ) : (
                                            <div className="flex items-start gap-2 text-sm">
                                              <Square className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                                              <span className="text-muted-foreground min-w-[100px]">Walls</span>
                                              <span className="flex-1 text-amber-600 dark:text-amber-400 italic">Not found in plans</span>
                                            </div>
                                          )}
                                          
                                          <div className="flex items-start gap-2 text-sm">
                                            <CornerUpRight className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                                            <span className="text-muted-foreground min-w-[100px]">Cornice</span>
                                            <span className="flex-1">
                                              {scope?.corniceFinish?.type || <span className="text-amber-600 dark:text-amber-400 italic">Not found in plans</span>}
                                            </span>
                                          </div>
                                          
                                          <div className="flex items-start gap-2 text-sm">
                                            <Triangle className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                                            <span className="text-muted-foreground min-w-[100px]">Ext. Angles</span>
                                            <span className="flex-1">
                                              {scope?.externalAngles?.count != null ? (
                                                scope.externalAngles.count > 0 
                                                  ? `${scope.externalAngles.count}${scope.externalAngles.height ? ` at ${scope.externalAngles.height} high` : ""}`
                                                  : "None counted"
                                              ) : (
                                                <span className="text-amber-600 dark:text-amber-400 italic">Not found in plans</span>
                                              )}
                                            </span>
                                          </div>
                                          
                                          <div className="flex items-start gap-2 text-sm">
                                            <Box className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                                            <span className="text-muted-foreground min-w-[100px]">Bulkheads</span>
                                            <span className="flex-1">
                                              {scope?.bulkheads?.description || (scope?.bulkheads?.count === 0 ? "None counted" : <span className="text-amber-600 dark:text-amber-400 italic">Not found in plans</span>)}
                                            </span>
                                          </div>
                                          
                                          <div className="flex items-start gap-2 text-sm">
                                            <DoorOpen className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                                            <span className="text-muted-foreground min-w-[100px]">Doors</span>
                                            <span className="flex-1">
                                              {(room as any).doorCount > 0 ? (
                                                <span>{(room as any).doorCount} door{(room as any).doorCount !== 1 ? 's' : ''}{scope?.doorFinish?.type ? ` - ${scope.doorFinish.type}` : ''}</span>
                                              ) : scope?.doorFinish?.type ? (
                                                <span>{scope.doorFinish.type}</span>
                                              ) : (
                                                <span className="text-amber-600 dark:text-amber-400 italic">Not found in plans</span>
                                              )}
                                            </span>
                                          </div>
                                          
                                          <div className="flex items-start gap-2 text-sm">
                                            <Maximize2 className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                                            <span className="text-muted-foreground min-w-[100px]">Windows</span>
                                            <span className="flex-1">
                                              {(room as any).windowCount > 0 ? (
                                                <span>{(room as any).windowCount} window{(room as any).windowCount !== 1 ? 's' : ''}{scope?.windowFinish?.type ? ` - ${scope.windowFinish.type}` : ''}</span>
                                              ) : scope?.windowFinish?.type ? (
                                                <span>{scope.windowFinish.type}</span>
                                              ) : (
                                                <span className="text-amber-600 dark:text-amber-400 italic">Not found in plans</span>
                                              )}
                                            </span>
                                          </div>
                                          
                                          <div className="flex items-start gap-2 text-sm">
                                            <Minus className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                                            <span className="text-muted-foreground min-w-[100px]">Skirting</span>
                                            <span className="flex-1">
                                              {scope?.skirting?.type || <span className="text-amber-600 dark:text-amber-400 italic">Not found in plans</span>}
                                            </span>
                                          </div>
                                          
                                          {scope?.notes && (
                                            <div className="flex items-start gap-2 text-sm mt-2 p-2 bg-amber-500/10 border border-amber-500/20 rounded">
                                              <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                                              <span className="text-amber-600 dark:text-amber-400 text-xs">{scope.notes}</span>
                                            </div>
                                          )}
                                        </div>
                                      </CollapsibleContent>
                                    </div>
                                  </Collapsible>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {(analyzeMutation.isPending || analysisProgress) && (
                          <div className="bg-muted/50 border rounded-lg p-4" data-testid="reanalysis-progress">
                            <div className="flex items-center gap-3 mb-3">
                              {analysisProgress?.stage === "complete" ? (
                                <CheckCircle className="h-5 w-5 text-green-400" />
                              ) : analysisProgress?.stage === "failed" ? (
                                <AlertCircle className="h-5 w-5 text-red-400" />
                              ) : (
                                <Loader2 className="h-5 w-5 animate-spin text-purple-400" />
                              )}
                              <div className="text-left flex-1">
                                <p className="font-medium text-sm">
                                  {analysisProgress?.message || "Starting analysis..."}
                                </p>
                                {analysisProgress?.details && (
                                  <p className="text-xs text-muted-foreground mt-0.5">
                                    {analysisProgress.details}
                                  </p>
                                )}
                              </div>
                            </div>
                            <Progress value={analysisProgress?.percent || 5} className="h-2" />
                          </div>
                        )}

                        {/* Hide button while analysis is in progress - progress card shows status */}
                        {!analyzeMutation.isPending && !analysisProgress && (
                          <div className="flex items-center gap-3">
                            <Button
                              variant="outline"
                              onClick={() => analyzeMutation.mutate()}
                            >
                              <RefreshCw className="h-4 w-4 mr-2" />
                              Re-analyze Plans
                            </Button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="py-6">
                        {(analyzeMutation.isPending || analysisProgress) ? (
                          <div className="space-y-4">
                            {planFiles.length > 0 && (
                              <div className="border rounded-lg overflow-hidden mx-auto bg-background" style={{ maxWidth: "1200px" }}>
                                <div className="p-3 border-b bg-muted/50 flex items-center justify-between">
                                  <span className="text-sm font-medium">Analyzing: {planFiles[0].filename}</span>
                                  <Badge variant="secondary" className="animate-pulse">
                                    {analysisProgress?.stage || "starting"}
                                  </Badge>
                                </div>
                                <div className="relative" style={{ height: "600px" }}>
                                  <iframe 
                                    src={`/api/job-files/${planFiles[0].id}/pdf`}
                                    className="w-full h-full"
                                    title="Plan Preview"
                                    style={{ background: "#1a1a2e" }}
                                  />
                                  <LiveAnalysisOverlay
                                    jobId={jobId}
                                    canvasWidth={1200}
                                    canvasHeight={600}
                                    isAnalyzing={analyzeMutation.isPending || !!analysisProgress}
                                    currentPage={1}
                                    onAnalysisComplete={() => {
                                      queryClient.invalidateQueries({ queryKey: [`/api/jobs/${jobId}/scope-analysis`] });
                                    }}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="text-center py-12">
                            <Sparkles className="h-16 w-16 mx-auto text-purple-400 mb-6" />
                            <h3 className="text-xl font-medium mb-3">Ready to Analyze</h3>
                            <p className="text-sm text-muted-foreground max-w-md mx-auto mb-6">
                              AI will extract rooms, measurements, and generate a detailed scope of work from your {planFiles.length} uploaded plan{planFiles.length !== 1 ? "s" : ""}.
                            </p>
                            
                            {planFiles.length > 0 && (
                              <div className="border rounded-lg overflow-hidden max-w-3xl mx-auto mb-6">
                                <div className="p-2 border-b bg-muted/50">
                                  <span className="text-sm font-medium">{planFiles[0].filename}</span>
                                </div>
                                <div style={{ height: "300px" }}>
                                  <iframe 
                                    src={`/api/job-files/${planFiles[0].id}/pdf`}
                                    className="w-full h-full"
                                    title="Plan Preview"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {currentStep === "takeoffs" && (
                  <div className="space-y-4" ref={takeoffsRef}>
                    {(() => {
                      const pendingLines = takeoffLines.filter(l => !l.isAccepted);
                      const pendingWithAi = pendingLines.filter(l => l.aiQty != null);
                      
                      const linesGroupedByRoom = takeoffLines.reduce((acc, line) => {
                        const roomKey = line.room || "General";
                        if (!acc[roomKey]) acc[roomKey] = [];
                        acc[roomKey].push(line);
                        return acc;
                      }, {} as Record<string, TakeoffLine[]>);
                      
                      const handleAcceptAll = () => {
                        const lineIds = pendingWithAi.map(l => l.id);
                        if (lineIds.length > 0) {
                          acceptLineMutation.mutate({ ids: lineIds, qtySource: "ai" });
                        }
                      };
                      
                      const handleAcceptLine = (lineId: number, qtySource: "ai" | "user" | "manual", manualQty?: number) => {
                        acceptLineMutation.mutate({ ids: [lineId], qtySource, manualQty });
                      };
                      
                      const handleUserQtyChange = (lineId: number, value: string) => {
                        const numVal = parseFloat(value);
                        if (!isNaN(numVal)) {
                          setLocalUserQtys(prev => ({ ...prev, [lineId]: numVal }));
                        } else if (value === "") {
                          setLocalUserQtys(prev => {
                            const newState = { ...prev };
                            delete newState[lineId];
                            return newState;
                          });
                        }
                      };
                      
                      const handleNotesChange = (lineId: number, value: string) => {
                        setLocalNotes(prev => ({ ...prev, [lineId]: value }));
                      };
                      
                      const handleSaveUserQty = (lineId: number) => {
                        const userQty = localUserQtys[lineId];
                        const notes = localNotes[lineId];
                        if (userQty !== undefined || notes !== undefined) {
                          updateLineMutation.mutate({ id: lineId, userQty, notes });
                        }
                      };

                      return (
                        <>
                          {/* Open Takeoff Canvas Button */}
                          {existingTakeoffs && existingTakeoffs.length > 0 && (
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 bg-cyan-500/10 border border-cyan-500/20 rounded-lg mb-4">
                              <div className="flex items-center gap-3">
                                <Ruler className="h-5 w-5 text-cyan-400" />
                                <div>
                                  <p className="font-medium text-sm">Takeoff Canvas</p>
                                  <p className="text-xs text-muted-foreground">
                                    Open the drawing workspace to measure and annotate plans
                                  </p>
                                </div>
                              </div>
                              {existingTakeoffs.length === 1 ? (
                                <Button
                                  variant="default"
                                  size="sm"
                                  onClick={() => setLocation(`/takeoffs/${existingTakeoffs[0].id}`)}
                                  data-testid="button-open-takeoff"
                                >
                                  <ExternalLink className="h-4 w-4 mr-2" />
                                  Open Takeoff
                                </Button>
                              ) : (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="default" size="sm" data-testid="button-open-takeoff-dropdown">
                                      <ExternalLink className="h-4 w-4 mr-2" />
                                      Open Takeoff
                                      <ChevronDown className="h-4 w-4 ml-2" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    {existingTakeoffs.map((takeoff) => (
                                      <DropdownMenuItem
                                        key={takeoff.id}
                                        onClick={() => setLocation(`/takeoffs/${takeoff.id}`)}
                                        data-testid={`dropdown-item-takeoff-${takeoff.id}`}
                                      >
                                        {takeoff.name || `Takeoff #${takeoff.id}`}
                                      </DropdownMenuItem>
                                    ))}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              )}
                            </div>
                          )}

                          {analysis?.takeoffMeasurements && analysis.takeoffMeasurements.length > 0 && takeoffLines.length === 0 && (
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 bg-purple-500/10 border border-purple-500/20 rounded-lg">
                              <div className="flex items-center gap-3">
                                <Zap className="h-5 w-5 text-purple-400" />
                                <div>
                                  <p className="font-medium text-sm">AI Extracted Measurements</p>
                                  <p className="text-xs text-muted-foreground">
                                    {analysis.takeoffMeasurements.length} measurement{analysis.takeoffMeasurements.length !== 1 ? "s" : ""} ready to import
                                  </p>
                                </div>
                              </div>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => syncAiQuantitiesMutation.mutate()}
                                disabled={syncAiQuantitiesMutation.isPending}
                                data-testid="button-sync-ai-quantities"
                              >
                                {syncAiQuantitiesMutation.isPending ? (
                                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                ) : (
                                  <Layers className="h-4 w-4 mr-2" />
                                )}
                                Import AI Measurements
                              </Button>
                            </div>
                          )}

                          {takeoffLines.length > 0 && (
                            <>
                              <div className="flex items-center justify-between gap-4 flex-wrap">
                                <div className="flex items-center gap-2">
                                  <Badge variant="outline" className="text-sm">
                                    {takeoffLines.length} total lines
                                  </Badge>
                                  <Badge className="bg-green-500/20 text-green-400 border-green-500/30 text-sm">
                                    {acceptedLines.length} accepted
                                  </Badge>
                                  {pendingLines.length > 0 && (
                                    <Badge variant="outline" className="text-sm">
                                      {pendingLines.length} pending
                                    </Badge>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => addManualTakeoffLineMutation.mutate()}
                                    disabled={addManualTakeoffLineMutation.isPending}
                                    data-testid="button-add-takeoff-line"
                                  >
                                    {addManualTakeoffLineMutation.isPending ? (
                                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    ) : (
                                      <Plus className="h-4 w-4 mr-2" />
                                    )}
                                    Add Line
                                  </Button>
                                  {pendingWithAi.length > 0 && (
                                    <Button
                                      variant="default"
                                      size="sm"
                                      onClick={handleAcceptAll}
                                      disabled={acceptLineMutation.isPending}
                                      data-testid="button-accept-all-ai"
                                    >
                                      {acceptLineMutation.isPending ? (
                                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                      ) : (
                                        <CheckCircle2 className="h-4 w-4 mr-2" />
                                      )}
                                      Accept All AI ({pendingWithAi.length})
                                    </Button>
                                  )}
                                </div>
                              </div>

                              <div className="border rounded-lg overflow-hidden">
                                <Table>
                                  <TableHeader>
                                    <TableRow>
                                      <TableHead>Room/Area</TableHead>
                                      <TableHead>Item Type</TableHead>
                                      <TableHead className="text-right">AI Qty</TableHead>
                                      <TableHead className="text-right w-[120px]">Your Qty</TableHead>
                                      <TableHead className="text-center w-[100px]">Accept</TableHead>
                                      <TableHead className="w-[150px]">Notes</TableHead>
                                      <TableHead className="w-[60px]"></TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {Object.entries(linesGroupedByRoom).map(([room, lines]) => (
                                      lines.map((line, idx) => {
                                        const itemType = TAKEOFF_ITEM_TYPES.find(t => t.id === line.itemType);
                                        const localQty = localUserQtys[line.id];
                                        const localNote = localNotes[line.id];
                                        const displayUserQty = localQty !== undefined ? localQty : line.userQty;
                                        const displayNotes = localNote !== undefined ? localNote : (line.notes || "");
                                        
                                        return (
                                          <TableRow 
                                            key={line.id}
                                            className={line.isAccepted ? "bg-green-500/5" : ""}
                                          >
                                            <TableCell className="font-medium">
                                              {idx === 0 && (
                                                <div className="flex items-center gap-2">
                                                  <Home className="h-4 w-4 text-muted-foreground" />
                                                  {room}
                                                </div>
                                              )}
                                            </TableCell>
                                            <TableCell>
                                              <div className="flex items-center gap-2">
                                                {itemType?.label || line.itemType}
                                                <span className="text-xs text-muted-foreground">({line.unit})</span>
                                              </div>
                                            </TableCell>
                                            <TableCell className="text-right tabular-nums font-medium">
                                              {line.aiQty != null ? (
                                                <span className="text-purple-400">{formatNumber(line.aiQty)}</span>
                                              ) : (
                                                <span className="text-muted-foreground">—</span>
                                              )}
                                            </TableCell>
                                            <TableCell className="text-right">
                                              {line.isAccepted ? (
                                                <span className="tabular-nums text-green-400 font-medium">
                                                  {formatNumber(line.acceptedQty)}
                                                </span>
                                              ) : (
                                                <Input
                                                  type="number"
                                                  step="0.01"
                                                  placeholder={line.aiQty != null ? formatNumber(line.aiQty) : "0"}
                                                  value={displayUserQty ?? ""}
                                                  onChange={(e) => handleUserQtyChange(line.id, e.target.value)}
                                                  onBlur={() => handleSaveUserQty(line.id)}
                                                  className="h-8 text-sm text-right w-24"
                                                  data-testid={`input-user-qty-${line.id}`}
                                                />
                                              )}
                                            </TableCell>
                                            <TableCell className="text-center">
                                              {line.isAccepted ? (
                                                <div className="flex items-center justify-center">
                                                  <CheckCircle2 className="h-5 w-5 text-green-500" />
                                                </div>
                                              ) : (
                                                <div className="flex items-center justify-center gap-1">
                                                  {displayUserQty != null && displayUserQty > 0 ? (
                                                    <Button
                                                      size="sm"
                                                      variant="ghost"
                                                      onClick={() => handleAcceptLine(line.id, "manual", displayUserQty)}
                                                      disabled={acceptLineMutation.isPending}
                                                      className="h-8 px-2"
                                                      data-testid={`button-accept-user-${line.id}`}
                                                    >
                                                      <Check className="h-4 w-4 mr-1" />
                                                      Your Qty
                                                    </Button>
                                                  ) : line.aiQty != null ? (
                                                    <Button
                                                      size="sm"
                                                      variant="ghost"
                                                      onClick={() => handleAcceptLine(line.id, "ai")}
                                                      disabled={acceptLineMutation.isPending}
                                                      className="h-8 px-2"
                                                      data-testid={`button-accept-ai-${line.id}`}
                                                    >
                                                      <Check className="h-4 w-4 mr-1" />
                                                      AI
                                                    </Button>
                                                  ) : (
                                                    <span className="text-xs text-muted-foreground">Enter qty</span>
                                                  )}
                                                </div>
                                              )}
                                            </TableCell>
                                            <TableCell>
                                              {line.isAccepted ? (
                                                <span className="text-sm text-muted-foreground">{line.notes || "—"}</span>
                                              ) : (
                                                <Input
                                                  type="text"
                                                  placeholder="Notes..."
                                                  value={displayNotes}
                                                  onChange={(e) => handleNotesChange(line.id, e.target.value)}
                                                  onBlur={() => handleSaveUserQty(line.id)}
                                                  className="h-8 text-sm"
                                                  data-testid={`input-notes-${line.id}`}
                                                />
                                              )}
                                            </TableCell>
                                            <TableCell>
                                              <Button
                                                size="icon"
                                                variant="ghost"
                                                onClick={() => deleteTakeoffLineMutation.mutate(line.id)}
                                                disabled={deleteTakeoffLineMutation.isPending}
                                                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                                data-testid={`button-delete-line-${line.id}`}
                                              >
                                                <Trash2 className="h-4 w-4" />
                                              </Button>
                                            </TableCell>
                                          </TableRow>
                                        );
                                      })
                                    ))}
                                  </TableBody>
                                </Table>
                              </div>
                            </>
                          )}

                          {takeoffLines.length === 0 && (
                            <div className="text-center py-12 text-muted-foreground">
                              <Ruler className="h-12 w-12 mx-auto mb-4 opacity-50" />
                              <h3 className="text-lg font-medium mb-2">No Takeoff Data Yet</h3>
                              <p className="text-sm max-w-md mx-auto mb-4">
                                {analysis?.rooms?.length ? (
                                  <>Generate takeoff lines from your {analysis.rooms.length} analyzed rooms, or add lines manually.</>
                                ) : (
                                  <>Run AI analysis first to extract rooms, or add takeoff lines manually.</>
                                )}
                              </p>
                              <div className="flex items-center justify-center gap-2 flex-wrap">
                                {analysis?.rooms?.length ? (
                                  <Button
                                    onClick={() => generateFromRoomsMutation.mutate()}
                                    disabled={generateFromRoomsMutation.isPending}
                                    data-testid="button-generate-from-rooms"
                                  >
                                    {generateFromRoomsMutation.isPending ? (
                                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    ) : (
                                      <Zap className="h-4 w-4 mr-2" />
                                    )}
                                    Generate from {analysis.rooms.length} Rooms
                                  </Button>
                                ) : (
                                  <Button
                                    variant="outline"
                                    onClick={() => setCurrentStep("scope")}
                                  >
                                    <ArrowLeft className="h-4 w-4 mr-2" />
                                    Run AI Analysis
                                  </Button>
                                )}
                                <Button
                                  variant="outline"
                                  onClick={() => addManualTakeoffLineMutation.mutate()}
                                  disabled={addManualTakeoffLineMutation.isPending}
                                  data-testid="button-add-manual-takeoff"
                                >
                                  <Plus className="h-4 w-4 mr-2" />
                                  Add Manual Line
                                </Button>
                              </div>
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}

                {currentStep === "quote" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-4 flex-wrap">
                      <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={handleAddLineItem} data-testid="button-add-line-item">
                          <Plus className="h-4 w-4 mr-1" />
                          Add Line
                        </Button>
                        {acceptedLines.length > 0 && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setShowRefreshConfirmation(true)}
                            data-testid="button-refresh-from-takeoffs"
                          >
                            <RefreshCw className="h-4 w-4 mr-1" />
                            From Takeoffs ({acceptedLines.length})
                          </Button>
                        )}
                        <Button variant="outline" size="sm" onClick={() => setShowScopeBuilder(true)} data-testid="button-scope-builder">
                          <Layers className="h-4 w-4 mr-1" />
                          Scope Builder
                        </Button>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleApplyPricing}
                          disabled={editableLineItems.length === 0}
                          data-testid="button-apply-pricing"
                        >
                          <DollarSign className="h-4 w-4 mr-1" />
                          Apply Pricing
                        </Button>
                      </div>
                    </div>

                    {editableLineItems.length === 0 ? (
                      <div className="text-center py-12 text-muted-foreground">
                        <FileSpreadsheet className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <h3 className="text-lg font-medium mb-2">No Quote Items Yet</h3>
                        <p className="text-sm max-w-md mx-auto mb-4">
                          Add line items manually, generate from AI scope analysis, or import from accepted takeoff measurements.
                        </p>
                        <div className="flex items-center justify-center gap-2">
                          <Button variant="outline" onClick={handleAddLineItem}>
                            <Plus className="h-4 w-4 mr-2" />
                            Add Line Item
                          </Button>
                          {acceptedLines.length > 0 && (
                            <Button variant="outline" onClick={() => generateLineItemsFromTakeoffs()}>
                              <RefreshCw className="h-4 w-4 mr-2" />
                              Generate from Takeoffs
                            </Button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="border rounded-lg overflow-hidden">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-[40%]">Description</TableHead>
                              <TableHead>Category</TableHead>
                              <TableHead className="text-right">Qty</TableHead>
                              <TableHead>Unit</TableHead>
                              <TableHead className="text-right">Rate</TableHead>
                              <TableHead className="text-right">Total</TableHead>
                              <TableHead className="w-10"></TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {editableLineItems.map((item) => (
                              <TableRow key={item.id}>
                                <TableCell>
                                  <Input
                                    value={item.description}
                                    onChange={(e) => handleLineItemChange(item.id, "description", e.target.value)}
                                    className="h-8 text-sm"
                                  />
                                </TableCell>
                                <TableCell>
                                  <Badge variant="outline" className={getCategoryColor(item.category || "")}>
                                    {item.category || "—"}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-right">
                                  <Input
                                    type="number"
                                    value={item.quantity || 0}
                                    onChange={(e) => handleLineItemChange(item.id, "quantity", parseFloat(e.target.value) || 0)}
                                    className="h-8 text-sm text-right w-20 ml-auto"
                                  />
                                </TableCell>
                                <TableCell className="text-muted-foreground text-sm">{item.unit}</TableCell>
                                <TableCell className="text-right">
                                  <div className="flex items-center justify-end gap-1">
                                    <Input
                                      type="number"
                                      value={item.ratePerUnit || 0}
                                      onChange={(e) => handleLineItemChange(item.id, "ratePerUnit", parseFloat(e.target.value) || 0)}
                                      className="h-8 text-sm text-right w-24"
                                    />
                                    {item.pricingSource === 'catalog' && (
                                      <Badge variant="outline" className="text-xs bg-cyan-500/10 text-cyan-400 border-cyan-500/30">C</Badge>
                                    )}
                                    {item.pricingSource === 'costing-calculator' && (
                                      <Badge variant="outline" className="text-xs bg-purple-500/10 text-purple-400 border-purple-500/30">L</Badge>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell className="text-right font-medium tabular-nums">
                                  {formatCurrency((item.quantity || 0) * (item.ratePerUnit || 0))}
                                </TableCell>
                                <TableCell>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={() => handleDeleteLineItem(item.id)}
                                    data-testid={`button-delete-line-${item.id}`}
                                  >
                                    <Trash2 className="h-4 w-4 text-destructive" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                        <div className="p-4 bg-muted/50 border-t flex items-center justify-between">
                          <span className="text-sm text-muted-foreground">{editableLineItems.length} line item{editableLineItems.length !== 1 ? "s" : ""}</span>
                          <div className="text-right">
                            <p className="text-sm text-muted-foreground">Total</p>
                            <p className="text-xl font-bold">{formatCurrency(totalQuoteAmount)}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {currentStep === "budget" && (
                  <div className="space-y-6">
                    {editableLineItems.length === 0 ? (
                      <div className="text-center py-12 text-muted-foreground">
                        <DollarSign className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <h3 className="text-lg font-medium mb-2">No Budget Data</h3>
                        <p className="text-sm max-w-md mx-auto">Add quote line items to preview budget allocation</p>
                        <Button variant="outline" className="mt-4" onClick={() => setCurrentStep("quote")}>
                          <ArrowLeft className="h-4 w-4 mr-2" />
                          Go to Quote
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <Card className="bg-muted/50 border">
                            <CardContent className="p-4">
                              <div className="flex items-center justify-between gap-3">
                                <div>
                                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total Cost</p>
                                  <p className="text-2xl font-bold mt-1">{formatCurrency(totalQuoteAmount)}</p>
                                </div>
                                <div className="p-2.5 bg-primary/10 rounded-lg shrink-0">
                                  <DollarSign className="h-5 w-5 text-primary" />
                                </div>
                              </div>
                            </CardContent>
                          </Card>

                          <Card className="bg-muted/50 border">
                            <CardContent className="p-4">
                              <div className="flex items-center justify-between gap-3">
                                <div>
                                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Markup (20%)</p>
                                  <p className="text-2xl font-bold text-green-400 mt-1">{formatCurrency(totalQuoteAmount * 0.2)}</p>
                                </div>
                                <div className="p-2.5 bg-green-500/10 rounded-lg shrink-0">
                                  <CheckCircle className="h-5 w-5 text-green-400" />
                                </div>
                              </div>
                            </CardContent>
                          </Card>

                          <Card className="bg-muted/50 border">
                            <CardContent className="p-4">
                              <div className="flex items-center justify-between gap-3">
                                <div>
                                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Quote Total</p>
                                  <p className="text-2xl font-bold mt-1">{formatCurrency(totalQuoteAmount * 1.2)}</p>
                                </div>
                                <div className="p-2.5 bg-amber-500/10 rounded-lg shrink-0">
                                  <Calculator className="h-5 w-5 text-amber-400" />
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        </div>

                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                            Budget Category Breakdown
                          </p>
                          <div className="space-y-2">
                            {Object.entries(budgetCategories).map(([category, data]) => (
                              <div
                                key={category}
                                className="bg-muted/50 border rounded-lg p-4 flex items-center justify-between gap-4"
                              >
                                <div className="flex items-center gap-3">
                                  <Badge variant="outline" className={getCategoryColor(category)}>
                                    {category}
                                  </Badge>
                                  <span className="text-sm text-muted-foreground">
                                    {data.items} item{data.items !== 1 ? "s" : ""}
                                  </span>
                                </div>
                                <span className="text-sm font-semibold tabular-nums">
                                  {formatCurrency(data.total)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </CardContent>

          <div className="border-t p-4 flex items-center justify-between gap-4">
            <Button
              variant="outline"
              onClick={goToPreviousStep}
              disabled={currentStepIndex === 0}
              data-testid="button-previous-step"
            >
              <ChevronLeft className="h-4 w-4 mr-2" />
              Previous
            </Button>

            <div className="flex items-center gap-2">
              {stepAction && (
                <Button
                  onClick={stepAction.action}
                  disabled={stepAction.disabled}
                  data-testid="button-step-action"
                >
                  {stepAction.loading ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <stepAction.icon className="h-4 w-4 mr-2" />
                  )}
                  {stepAction.label}
                </Button>
              )}
              {currentStepIndex < STEPS.length - 1 && !stepAction && (
                <Button onClick={goToNextStep} data-testid="button-next-step">
                  Next
                  <ChevronRight className="h-4 w-4 ml-2" />
                </Button>
              )}
            </div>
          </div>
        </Card>
      </div>

      <div className="lg:w-72 xl:w-80 shrink-0">
        <Card className="sticky top-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              Job Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Job Name</p>
              <p className="font-medium text-sm truncate" data-testid="text-job-name">{job.name}</p>
            </div>
            
            {job.customerName && (
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Customer</p>
                <div className="flex items-center gap-2">
                  <User className="h-3.5 w-3.5 text-muted-foreground" />
                  <p className="text-sm truncate" data-testid="text-customer-name">{job.customerName}</p>
                </div>
              </div>
            )}

            <div className="pt-2 border-t space-y-3">
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Quick Stats</p>
              
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm">
                  <Files className="h-3.5 w-3.5 text-blue-400" />
                  <span className="text-muted-foreground">Plans</span>
                </div>
                <Badge variant="outline" className="text-xs" data-testid="stat-plans">
                  {planFiles.length}
                </Badge>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm">
                  <ListChecks className="h-3.5 w-3.5 text-purple-400" />
                  <span className="text-muted-foreground">Scope Items</span>
                </div>
                <Badge variant="outline" className="text-xs" data-testid="stat-scope-items">
                  {analysis?.lineItems?.length || editableLineItems.length || 0}
                </Badge>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm">
                  <Ruler className="h-3.5 w-3.5 text-cyan-400" />
                  <span className="text-muted-foreground">Measurements</span>
                </div>
                <Badge variant="outline" className="text-xs" data-testid="stat-measurements">
                  {analysis?.takeoffMeasurements?.length || 0}
                </Badge>
              </div>
            </div>

            <div className="pt-3 border-t">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-sm">
                  <Gauge className="h-3.5 w-3.5 text-green-400" />
                  <span className="text-muted-foreground">Progress</span>
                </div>
                <span className="text-sm font-medium" data-testid="stat-progress">{Math.round(progressPercent)}%</span>
              </div>
              <Progress value={progressPercent} className="h-2" />
            </div>

            {totalQuoteAmount > 0 && (
              <div className="pt-3 border-t">
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Quote Total</p>
                <p className="text-xl font-bold" data-testid="stat-quote-total">{formatCurrency(totalQuoteAmount)}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={showRefreshConfirmation} onOpenChange={setShowRefreshConfirmation}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Refresh from Takeoffs?</AlertDialogTitle>
            <AlertDialogDescription>
              This will replace your current {editableLineItems.length} line item{editableLineItems.length !== 1 ? 's' : ''} with {acceptedLines.length} new line{acceptedLines.length !== 1 ? 's' : ''} generated from the accepted takeoff measurements. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRefreshFromTakeoffs}
              className="bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/30"
              data-testid="button-confirm-refresh-takeoffs"
            >
              Replace Line Items
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={roomToDelete !== null} onOpenChange={(open) => !open && setRoomToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Room?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove "{roomToDelete?.name}" from the scope analysis? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (roomToDelete) {
                  deleteRoomMutation.mutate({ jobId, roomIndex: roomToDelete.index });
                }
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete-room"
            >
              {deleteRoomMutation.isPending ? "Deleting..." : "Delete Room"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={showPlanViewer} onOpenChange={setShowPlanViewer}>
        <DialogContent className="max-w-[95vw] max-h-[90vh] w-full h-[85vh] p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>Floor Plan with Detected Rooms</DialogTitle>
          </DialogHeader>
          {planFiles.length > 0 && analysis && (
            <ScopePlanViewer
              pdfUrl={`/api/job-files/${planFiles[0].id}/pdf`}
              rooms={analysis.rooms || []}
              totalPages={(analysis as any).projectModel?.pages?.length || 10}
              selectedRoomIndex={selectedPlanViewerRoom}
              onRoomSelect={setSelectedPlanViewerRoom}
              onRoomConfirm={(idx) => {
                updateRoomStatusMutation.mutate({ jobId, roomIndex: idx, status: "confirmed" });
              }}
              onRoomReject={(idx) => {
                updateRoomStatusMutation.mutate({ jobId, roomIndex: idx, status: "rejected" });
              }}
              onRoomDelete={(idx) => {
                setRoomToDelete({ index: idx, name: analysis.rooms?.[idx]?.name || "Room" });
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showScopeBuilder} onOpenChange={setShowScopeBuilder}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Build Scope from Templates</DialogTitle>
          </DialogHeader>
          {isLoadingQuote && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          )}
          {jobQuote && !isLoadingQuote && (
            <ScopeBuilderWizard
              quoteId={jobQuote.id}
              quoteContext={{
                jobName: job.name,
                address: job.address ?? undefined,
                customerName: job.customerName ?? undefined,
              }}
              onComplete={handleScopeBuilderComplete}
              aiSuggestedItems={
                analysis?.lineItems?.map((item) => ({
                  label: item.description,
                  category: item.category,
                  confidence: item.confidence,
                })) ?? []
              }
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
