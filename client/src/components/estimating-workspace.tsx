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
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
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
  ArrowRight,
  Plus,
  Trash2,
  Eye,
  Calculator,
  Wallet,
  Check,
  Home,
} from "lucide-react";
import type { JobtreadJob, JobScopeAnalysis, ScopeLineItemAnalysis, TakeoffMeasurementItem, RoomAnalysis, TakeoffLine } from "@shared/client-schema";
import { TAKEOFF_ITEM_TYPES } from "@shared/client-schema";
import type { MaterialCatalogItem } from "@shared/schema";
import { ExternalLink, Zap, CheckCircle2, Link2, Layers } from "lucide-react";
import { ScopeBuilderWizard } from "@/components/scope-builder-wizard";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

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

  // For labor items, use the single charge-out rate from the Costing Calculator
  const isLabor = category === 'labour' || category === 'labor' || costType === 'labor';

  if (isLabor && chargeOutRate != null && chargeOutRate > 0) {
    return {
      ...item,
      ratePerUnit: chargeOutRate,
      pricingSource: 'costing-calculator',
      matchedItemId: undefined,
    };
  }

  // Only apply material pricing when costType === 'Materials' or 'Delivery' or category === 'materials'
  const isMaterial = category === 'materials' || costType === 'materials' || costType === 'delivery';

  if (isMaterial && materials.length > 0) {
    let matchedMaterial: MaterialCatalogItem | undefined;

    matchedMaterial = materials.find(m => 
      description.includes((m.name || '').toLowerCase()) ||
      (m.name || '').toLowerCase().includes(description)
    );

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

  // Return item unchanged (with pricingSource: 'none') for equipment/other categories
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
  const [expandedSteps, setExpandedSteps] = useState<Set<WorkspaceStep>>(new Set(["plans"]));
  const [editableLineItems, setEditableLineItems] = useState<EditableLineItem[]>([]);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [showRefreshConfirmation, setShowRefreshConfirmation] = useState(false);
  const [showScopeBuilder, setShowScopeBuilder] = useState(false);
  const [scopeSelections, setScopeSelections] = useState<string[]>(job.scopeSelections || []);
  const [jobMargin, setJobMargin] = useState<number>(job.targetMarginPct ?? 20);
  const [jobMarginInitialized, setJobMarginInitialized] = useState(job.targetMarginPct != null);
  
  // Progress tracking for scope analysis
  const [analysisProgress, setAnalysisProgress] = useState<{
    stage: string;
    percent: number;
    message: string;
    details?: string;
  } | null>(null);
  
  const takeoffsRef = useRef<HTMLDivElement>(null);

  // Listen for scope analysis progress events via WebSocket
  const handleProgressEvent = useCallback((event: any) => {
    if (event.data?.jobId === jobId) {
      setAnalysisProgress({
        stage: event.data.stage,
        percent: event.data.percent,
        message: event.data.message,
        details: event.data.details,
      });
      
      // Clear progress after complete/failed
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

  // Query for existing takeoff for this job
  const { data: existingTakeoffs } = useQuery<Array<{ id: number; name: string; jobId: string }>>({
    queryKey: ["/api/takeoffs", { jobId }],
    queryFn: async () => {
      const res = await fetch(`/api/takeoffs?jobId=${jobId}`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const existingTakeoff = existingTakeoffs?.[0];

  // Query for takeoff lines for this job
  const { data: takeoffLines = [], isLoading: linesLoading } = useQuery<TakeoffLine[]>({
    queryKey: ["/api/jobs", jobId, "takeoff-lines"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${jobId}/takeoff-lines`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const acceptedLines = takeoffLines.filter(line => line.isAccepted);

  // Fetch material catalog for pricing
  const { data: materialCatalog = [] } = useQuery<MaterialCatalogItem[]>({
    queryKey: ["/api/materials"],
  });

  // Fetch charge-out rate from Costing Calculator for labor pricing
  const { data: costingData } = useQuery<ChargeOutRateResponse>({
    queryKey: ["/api/costing/charge-out-rate"],
  });

  // Query to fetch/create job quote (only when scope builder is open)
  const { data: jobQuote, isLoading: isLoadingQuote } = useQuery<{ id: number; quoteNumber: string }>({
    queryKey: ["/api/jobs", jobId, "quote"],
    enabled: showScopeBuilder,
  });

  // Initialize jobMargin from global settings if job doesn't have a saved margin
  useEffect(() => {
    if (!jobMarginInitialized && costingData?.targetMarginPct) {
      setJobMargin(costingData.targetMarginPct);
      setJobMarginInitialized(true);
    }
  }, [costingData?.targetMarginPct, jobMarginInitialized]);

  // Calculate effective charge-out rate for auto-apply pricing
  const effectiveChargeOutRate = costingData?.baseCostPerHour 
    ? costingData.baseCostPerHour / (1 - jobMargin / 100)
    : costingData?.chargeOutRate || 0;

  useEffect(() => {
    if (analysis?.lineItems && !isInitialized) {
      const initialItems = analysis.lineItems.map((item, idx) => ({
        ...item,
        id: `line-${idx}`,
      }));
      
      // Auto-apply pricing if catalog data or charge-out rate is available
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

  // Auto-apply pricing when materialCatalog or costingData become available
  useEffect(() => {
    if ((materialCatalog.length > 0 || effectiveChargeOutRate > 0) && editableLineItems.length > 0 && isInitialized) {
      const updatedItems = editableLineItems.map((item) => {
        // Only apply pricing to items that have not been manually priced or don't have a pricing source
        if (!item.pricingSource || item.pricingSource === 'none') {
          return applyPricingToLineItem(item, materialCatalog, effectiveChargeOutRate);
        }
        return item;
      });
      
      // Only update if pricing was actually applied to at least one item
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
    if (planFiles.length > 0 && !analysis) {
      setCurrentStep("scope");
      setExpandedSteps(new Set(["plans", "scope"]));
    } else if (analysis?.status === "completed") {
      setCurrentStep("takeoffs");
      setExpandedSteps(new Set(["plans", "scope", "takeoffs"]));
    }
  }, [planFiles.length, analysis]);

  const analyzeMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/jobs/${jobId}/scope-analysis`);
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "scope-analysis"] });
      setIsInitialized(false);
      
      // Check if the analysis returned any results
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
      // Parse error response for more helpful messages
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
      setExpandedSteps((prev) => new Set([...prev, "budget"]));
    },
    onError: (error) => {
      toast({
        title: "Failed to create quote",
        description: error.message || "Could not create quote from analysis",
        variant: "destructive",
      });
    },
  });

  // Use numeric job.id for budget operations (database ID)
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
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", numericJobId, "budgets"] });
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

  // Create takeoff from existing plan file
  const createTakeoffMutation = useMutation({
    mutationFn: async () => {
      if (!planFiles.length) throw new Error("No plan files available");
      const planFile = planFiles[0];
      const response = await apiRequest("POST", "/api/takeoffs/from-file", {
        jobId: jobId,
        jobFileId: planFile.id,
        name: `Takeoff - ${job.name}`,
      });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", { jobId }] });
      toast({
        title: "Takeoff created",
        description: "Opening the takeoff editor...",
      });
      window.open(`/takeoffs/${data.id}`, "_blank");
    },
    onError: (error) => {
      toast({
        title: "Failed to create takeoff",
        description: error.message || "Could not create takeoff from plan",
        variant: "destructive",
      });
    },
  });

  // Sync AI measurements to takeoff lines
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

  // Accept takeoff line with chosen quantity
  const acceptLineMutation = useMutation({
    mutationFn: async ({ lineIds, source }: { lineIds: number[]; source: "ai" | "user" }) => {
      const response = await apiRequest("POST", "/api/takeoff-lines/accept", {
        lineIds,
        source,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "takeoff-lines"] });
      toast({
        title: "Line accepted",
        description: "Takeoff line quantity has been accepted.",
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

  // Calculate job-specific charge-out rate using baseCostPerHour and jobMargin
  const jobChargeOutRate = costingData?.baseCostPerHour 
    ? costingData.baseCostPerHour / (1 - jobMargin / 100)
    : costingData?.chargeOutRate || 0;

  const handleJobMarginChange = (newMargin: number) => {
    setJobMargin(newMargin);
    jobMarginMutation.mutate(newMargin);
    
    // Re-apply pricing to labor items with new margin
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
      setExpandedSteps((prev) => new Set([...prev, "scope"]));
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
        // Mark as manual if user edits the rate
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

  const toggleStep = (step: WorkspaceStep) => {
    setExpandedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(step)) {
        next.delete(step);
      } else {
        next.add(step);
      }
      return next;
    });
    setCurrentStep(step);
  };

  const getStepStatus = (step: WorkspaceStep): "complete" | "current" | "pending" => {
    const stepIndex = STEPS.findIndex((s) => s.id === step);
    const currentIndex = STEPS.findIndex((s) => s.id === currentStep);

    if (step === "plans" && planFiles.length > 0) return "complete";
    // Scope is complete if we have valid analysis results (rooms, line items, OR meaningful scope text)
    const scopeHasValidResults = analysis?.status === "completed" && 
      ((analysis?.rooms?.length ?? 0) > 0 || (analysis?.lineItems?.length ?? 0) > 0 || 
       (analysis?.scopeText && analysis.scopeText.length > 50));
    if (step === "scope" && scopeHasValidResults) return "complete";
    if (step === "takeoffs" && analysis?.takeoffMeasurements?.length) return "complete";
    if (stepIndex < currentIndex) return "complete";
    if (stepIndex === currentIndex) return "current";
    return "pending";
  };

  const progressPercent = useMemo(() => {
    let completed = 0;
    if (planFiles.length > 0) completed++;
    // Count scope as complete if we have valid results (rooms, line items, OR meaningful scope text)
    const scopeHasValidResults = analysis?.status === "completed" && 
      ((analysis?.rooms?.length ?? 0) > 0 || (analysis?.lineItems?.length ?? 0) > 0 || 
       (analysis?.scopeText && analysis.scopeText.length > 50));
    if (scopeHasValidResults) completed++;
    if (analysis?.takeoffMeasurements?.length) completed++;
    if (editableLineItems.length > 0) completed++;
    return (completed / STEPS.length) * 100;
  }, [planFiles, analysis, editableLineItems]);

  const isProcessing = analysis?.status === "processing" || analysis?.status === "pending";
  // Consider completed if we have rooms, line items, OR meaningful scope text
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

  if (filesLoading || isLoadingAnalysis) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="p-4 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-semibold">Estimating Workspace</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Follow the workflow to build your estimate
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-sm text-muted-foreground font-medium">
            {Math.round(progressPercent)}% complete
          </div>
          <Progress value={progressPercent} className="w-24 h-2" />
        </div>
      </div>
      
      {/* Full-width progress bar */}
      <div className="w-full">
        <Progress 
          value={progressPercent} 
          className="h-3 w-full bg-muted/50" 
          data-testid="progress-estimating"
        />
      </div>

      <div className="flex items-center justify-between gap-2 overflow-x-auto pb-2">
        {STEPS.map((step, index) => {
          const status = getStepStatus(step.id);
          const StepIcon = step.icon;
          return (
            <button
              key={step.id}
              onClick={() => toggleStep(step.id)}
              className={`
                flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all min-w-fit
                ${status === "current" ? "bg-primary text-primary-foreground" : ""}
                ${status === "complete" ? "bg-green-500/20 text-green-400" : ""}
                ${status === "pending" ? "bg-muted text-muted-foreground" : ""}
              `}
              data-testid={`step-${step.id}`}
            >
              {status === "complete" ? (
                <Check className="h-4 w-4" />
              ) : (
                <StepIcon className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">{step.label}</span>
              <span className="sm:hidden">{index + 1}</span>
            </button>
          );
        })}
      </div>

      <div className="space-y-4">
        <Collapsible open={expandedSteps.has("plans")} onOpenChange={() => toggleStep("plans")}>
          <Card className="premium-card overflow-visible">
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover-elevate rounded-t-lg">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    {getStepStatus("plans") === "complete" ? (
                      <div className="p-2 bg-green-500/20 rounded-lg">
                        <Check className="h-5 w-5 text-green-400" />
                      </div>
                    ) : (
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <FileText className="h-5 w-5 text-primary" />
                      </div>
                    )}
                    <div>
                      <CardTitle className="text-base font-medium">Step 1: Construction Plans</CardTitle>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        {planFiles.length > 0 ? `${planFiles.length} plan(s) uploaded` : "Upload PDF plans to begin"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {planFiles.length > 0 && (
                      <Badge variant="outline" className="bg-green-500/10 text-green-400 border-green-500/30">
                        {planFiles.length} file{planFiles.length !== 1 ? "s" : ""}
                      </Badge>
                    )}
                    {expandedSteps.has("plans") ? (
                      <ChevronDown className="h-5 w-5 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                </div>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="pt-0 pb-4">
                <AnimatePresence mode="wait">
                  <motion.div
                    key="plans-content"
                    variants={fadeInUp}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="space-y-4"
                  >
                    {planFiles.length === 0 ? (
                      <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-8 text-center">
                        <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
                        <p className="text-sm text-muted-foreground mb-3">
                          Drag and drop PDF files or click to browse
                        </p>
                        <label>
                          <input
                            type="file"
                            accept=".pdf"
                            onChange={handlePdfUpload}
                            className="hidden"
                            data-testid="input-upload-plan"
                          />
                          <Button variant="outline" disabled={isUploading} asChild>
                            <span className="cursor-pointer">
                              {isUploading ? (
                                <>
                                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                  Uploading...
                                </>
                              ) : (
                                <>
                                  <Upload className="h-4 w-4 mr-2" />
                                  Upload Plan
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
                            Plans are shared with the <button onClick={() => setLocation(`/jobs/${jobId}/takeoffs`)} className="text-blue-400 hover:underline font-medium">Takeoffs tab</button> - upload once, use everywhere.
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {planFiles.map((file) => (
                            <motion.div
                              key={file.id}
                              variants={listItemVariant}
                              className="glass-panel p-3 rounded-lg flex items-center gap-3"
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
                        <div className="flex items-center justify-between gap-4 pt-2">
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
                                Add More
                              </span>
                            </Button>
                          </label>
                          <Button
                            onClick={() => {
                              setCurrentStep("scope");
                              setExpandedSteps((prev) => new Set([...prev, "scope"]));
                            }}
                            data-testid="button-continue-to-scope"
                          >
                            Continue to AI Scope
                            <ArrowRight className="h-4 w-4 ml-2" />
                          </Button>
                        </div>
                      </>
                    )}
                  </motion.div>
                </AnimatePresence>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>

        <Collapsible open={expandedSteps.has("scope")} onOpenChange={() => toggleStep("scope")}>
          <Card className="premium-card overflow-visible">
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover-elevate rounded-t-lg">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    {getStepStatus("scope") === "complete" ? (
                      <div className="p-2 bg-green-500/20 rounded-lg">
                        <Check className="h-5 w-5 text-green-400" />
                      </div>
                    ) : isProcessing ? (
                      <div className="p-2 bg-blue-500/20 rounded-lg">
                        <Loader2 className="h-5 w-5 text-blue-400 animate-spin" />
                      </div>
                    ) : (
                      <div className="p-2 bg-purple-500/10 rounded-lg">
                        <Sparkles className="h-5 w-5 text-purple-400" />
                      </div>
                    )}
                    <div>
                      <CardTitle className="text-base font-medium">Step 2: AI Scope Analysis</CardTitle>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        {isProcessing ? "Analyzing plans..." : isCompleted ? "Scope extracted successfully" : "Extract scope from plans with AI"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isCompleted && analysis?.rooms && (
                      <Badge variant="outline" className="bg-purple-500/10 text-purple-400 border-purple-500/30">
                        {analysis.rooms.length} room{analysis.rooms.length !== 1 ? "s" : ""}
                      </Badge>
                    )}
                    {expandedSteps.has("scope") ? (
                      <ChevronDown className="h-5 w-5 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                </div>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="pt-0 pb-4">
                <AnimatePresence mode="wait">
                  <motion.div
                    key="scope-content"
                    variants={fadeInUp}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="space-y-4"
                  >
                    {planFiles.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <AlertCircle className="h-10 w-10 mx-auto mb-3 opacity-50" />
                        <p className="text-sm">Upload construction plans first to enable AI analysis</p>
                      </div>
                    ) : isProcessing ? (
                      <div className="gradient-mesh rounded-lg p-8">
                        <div className="flex flex-col items-center justify-center text-center">
                          <div className="relative">
                            <div className="absolute inset-0 bg-primary/20 rounded-full animate-ping" />
                            <div className="relative p-4 bg-primary/10 rounded-full">
                              <Loader2 className="h-8 w-8 text-primary animate-spin" />
                            </div>
                          </div>
                          <h3 className="text-lg font-medium mt-4">Analyzing Construction Plans</h3>
                          <p className="text-sm text-muted-foreground mt-2 max-w-md">
                            AI is extracting rooms, measurements, and scope of work.
                            This typically takes 30-60 seconds.
                          </p>
                        </div>
                      </div>
                    ) : isFailed ? (
                      <div className="border border-red-500/30 bg-red-500/5 rounded-lg p-4 flex items-center gap-4">
                        <AlertCircle className="h-8 w-8 text-red-400 shrink-0" />
                        <div className="flex-1">
                          <h3 className="font-medium text-red-400">Analysis Failed</h3>
                          <p className="text-sm text-muted-foreground">
                            {analysis?.errorMessage || 
                             (analysis?.status === "completed" && !hasValidResults 
                               ? "No rooms or measurements could be extracted from the plans. The AI may need clearer floor plans with visible room labels and dimensions." 
                               : "An error occurred. Please try again.")}
                          </p>
                        </div>
                        <Button variant="outline" onClick={() => analyzeMutation.mutate()} data-testid="button-retry-analysis">
                          <RefreshCw className="h-4 w-4 mr-2" />
                          Retry
                        </Button>
                      </div>
                    ) : isCompleted && analysis ? (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          <div className="glass-panel p-3 rounded-lg">
                            <p className="text-xs text-muted-foreground uppercase tracking-wider">Total Area</p>
                            <p className="text-xl font-bold mt-1">
                              {analysis.totalAreaSqm != null && analysis.totalAreaSqm > 0 ? (
                                <>{formatNumber(analysis.totalAreaSqm)} <span className="text-sm font-normal text-muted-foreground">sqm</span></>
                              ) : (
                                <span className="text-muted-foreground">N/A</span>
                              )}
                            </p>
                          </div>
                          <div className="glass-panel p-3 rounded-lg">
                            <p className="text-xs text-muted-foreground uppercase tracking-wider">
                              {/* Use server flag to determine label */}
                              {(analysis as any).roomsDerivedFromCostGroups ? "Scope Groups" : "Rooms"}
                            </p>
                            <p className="text-xl font-bold mt-1">
                              {(() => {
                                // If rooms are from cost groups, count unique cost groups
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
                                // Otherwise show room count
                                return analysis.rooms?.length || 0;
                              })()}
                            </p>
                          </div>
                          <div className="glass-panel p-3 rounded-lg">
                            <p className="text-xs text-muted-foreground uppercase tracking-wider">Est. Hours</p>
                            <p className="text-xl font-bold mt-1">{formatNumber(analysis.estimatedHours)}</p>
                          </div>
                          <div className="glass-panel p-3 rounded-lg">
                            <p className="text-xs text-muted-foreground uppercase tracking-wider">Confidence</p>
                            <p className="text-xl font-bold mt-1">{Math.round((analysis.confidence || 0) * 100)}%</p>
                          </div>
                        </div>

                        {analysis.rooms && analysis.rooms.length > 0 && (
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-2">
                              <Home className="h-4 w-4" />
                              {/* Use server flag to determine label */}
                              {(analysis as any).roomsDerivedFromCostGroups ? "Scope Categories" : "Extracted Rooms"}
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                              {analysis.rooms.map((room: RoomAnalysis, idx: number) => (
                                <div key={idx} className="glass-panel p-2.5 rounded-lg flex items-center justify-between gap-2">
                                  <span className="text-sm font-medium truncate">{room.name}</span>
                                  {room.areaSqm != null && room.areaSqm > 0 ? (
                                    <Badge variant="outline" className="text-xs">{formatNumber(room.areaSqm)} sqm</Badge>
                                  ) : null}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Progress indicator during re-analysis */}
                        {(analyzeMutation.isPending || analysisProgress) && (
                          <div className="mb-4" data-testid="reanalysis-progress">
                            <div className="glass-panel p-4 rounded-lg">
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
                              <Progress 
                                value={analysisProgress?.percent || 5} 
                                className="h-2"
                              />
                              <p className="text-xs text-muted-foreground mt-2 text-center">
                                {analysisProgress?.percent || 5}% complete
                              </p>
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-4 pt-2">
                          <Button
                            variant="outline"
                            onClick={() => analyzeMutation.mutate()}
                            disabled={analyzeMutation.isPending}
                          >
                            {analyzeMutation.isPending ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Analyzing...
                              </>
                            ) : (
                              <>
                                <RefreshCw className="h-4 w-4 mr-2" />
                                Re-analyze
                              </>
                            )}
                          </Button>
                          <Button
                            onClick={() => {
                              setCurrentStep("takeoffs");
                              setExpandedSteps((prev) => new Set([...prev, "takeoffs"]));
                              setTimeout(() => {
                                takeoffsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                              }, 100);
                            }}
                            data-testid="button-continue-to-takeoffs"
                          >
                            Continue to Takeoffs
                            <ArrowRight className="h-4 w-4 ml-2" />
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-8">
                        <Sparkles className="h-12 w-12 mx-auto text-purple-400 mb-4" />
                        <h3 className="text-lg font-medium mb-2">Ready to Analyze</h3>
                        <p className="text-sm text-muted-foreground max-w-md mx-auto mb-4">
                          AI will extract rooms, measurements, and generate a detailed scope of work from your plans.
                        </p>
                        
                        {/* Progress indicator during analysis */}
                        {(analyzeMutation.isPending || analysisProgress) && (
                          <div className="mb-6 max-w-md mx-auto" data-testid="analysis-progress">
                            <div className="glass-panel p-4 rounded-lg">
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
                              <Progress 
                                value={analysisProgress?.percent || 5} 
                                className="h-2"
                              />
                              <p className="text-xs text-muted-foreground mt-2 text-center">
                                {analysisProgress?.percent || 5}% complete
                              </p>
                            </div>
                          </div>
                        )}
                        
                        <Button
                          className="neon-glow"
                          onClick={() => analyzeMutation.mutate()}
                          disabled={analyzeMutation.isPending}
                          data-testid="button-analyze-plans"
                        >
                          {analyzeMutation.isPending ? (
                            <>
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              Analyzing...
                            </>
                          ) : (
                            <>
                              <Sparkles className="h-4 w-4 mr-2" />
                              Analyze Plans with AI
                            </>
                          )}
                        </Button>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>

        <Collapsible open={expandedSteps.has("takeoffs")} onOpenChange={() => toggleStep("takeoffs")}>
          <Card ref={takeoffsRef} className="premium-card overflow-visible">
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover-elevate rounded-t-lg">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    {getStepStatus("takeoffs") === "complete" ? (
                      <div className="p-2 bg-green-500/20 rounded-lg">
                        <Check className="h-5 w-5 text-green-400" />
                      </div>
                    ) : (
                      <div className="p-2 bg-cyan-500/10 rounded-lg">
                        <Ruler className="h-5 w-5 text-cyan-400" />
                      </div>
                    )}
                    <div>
                      <CardTitle className="text-base font-medium">Step 3: Takeoff Measurements</CardTitle>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        {analysis?.takeoffMeasurements?.length ? `${analysis.takeoffMeasurements.length} measurements detected` : "Review AI-suggested measurements"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {expandedSteps.has("takeoffs") ? (
                      <ChevronDown className="h-5 w-5 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                </div>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="pt-0 pb-4">
                <AnimatePresence mode="wait">
                  <motion.div
                    key="takeoffs-content"
                    variants={fadeInUp}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="space-y-4"
                  >
                    {!isCompleted ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <Ruler className="h-10 w-10 mx-auto mb-3 opacity-50" />
                        <p className="text-sm">Complete AI scope analysis first to see measurements</p>
                      </div>
                    ) : (
                      <>
                        {/* Action buttons row */}
                        <div className="flex items-center justify-between gap-4 flex-wrap pb-4 border-b border-muted/30">
                          <div className="flex items-center gap-2 flex-wrap">
                            {existingTakeoff ? (
                              <Button
                                variant="default"
                                onClick={() => setLocation(`/jobs/${jobId}/takeoffs`)}
                                data-testid="button-open-takeoff-editor"
                              >
                                <Ruler className="h-4 w-4 mr-2" />
                                Open Takeoffs Tab
                              </Button>
                            ) : planFiles.length > 0 ? (
                              <Button
                                variant="outline"
                                onClick={() => createTakeoffMutation.mutate()}
                                disabled={createTakeoffMutation.isPending}
                                data-testid="button-create-takeoff"
                              >
                                {createTakeoffMutation.isPending ? (
                                  <>
                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    Creating...
                                  </>
                                ) : (
                                  <>
                                    <Plus className="h-4 w-4 mr-2" />
                                    Create Takeoff
                                  </>
                                )}
                              </Button>
                            ) : null}

                            {analysis?.takeoffMeasurements && analysis.takeoffMeasurements.length > 0 && (
                              <Button
                                variant="outline"
                                onClick={() => syncAiQuantitiesMutation.mutate()}
                                disabled={syncAiQuantitiesMutation.isPending}
                                className="text-purple-400 border-purple-500/30"
                                data-testid="button-sync-ai-quantities"
                              >
                                {syncAiQuantitiesMutation.isPending ? (
                                  <>
                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    Syncing...
                                  </>
                                ) : (
                                  <>
                                    <Zap className="h-4 w-4 mr-2" />
                                    Sync AI Quantities
                                  </>
                                )}
                              </Button>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs">
                              {takeoffLines.length} line{takeoffLines.length !== 1 ? "s" : ""}
                            </Badge>
                            <Badge 
                              variant="outline" 
                              className={`text-xs ${acceptedLines.length > 0 ? "bg-green-500/20 text-green-400 border-green-500/30" : ""}`}
                            >
                              {acceptedLines.length} accepted
                            </Badge>
                          </div>
                        </div>

                        {/* Takeoff Lines Reconciliation Table */}
                        {takeoffLines.length > 0 ? (
                          <div className="overflow-x-auto">
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>Level</TableHead>
                                  <TableHead>Room</TableHead>
                                  <TableHead>Item Type</TableHead>
                                  <TableHead className="text-right">AI Qty</TableHead>
                                  <TableHead className="text-right">User Qty</TableHead>
                                  <TableHead className="text-right">Accepted</TableHead>
                                  <TableHead>Unit</TableHead>
                                  <TableHead>Status</TableHead>
                                  <TableHead className="w-[100px]">Action</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {takeoffLines.map((line) => {
                                  const itemType = TAKEOFF_ITEM_TYPES.find(t => t.id === line.itemType);
                                  const getStatusBadge = () => {
                                    if (line.isAccepted) {
                                      return <Badge className="bg-green-500/20 text-green-400 border-green-500/30 text-xs">Accepted</Badge>;
                                    }
                                    if (line.source === "ai") {
                                      return <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30 text-xs">AI</Badge>;
                                    }
                                    return <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30 text-xs">User</Badge>;
                                  };

                                  return (
                                    <TableRow key={line.id} data-testid={`row-takeoff-line-${line.id}`}>
                                      <TableCell className="text-sm">{line.level || "-"}</TableCell>
                                      <TableCell className="text-sm">{line.room || "-"}</TableCell>
                                      <TableCell className="text-sm font-medium">{itemType?.label || line.itemType}</TableCell>
                                      <TableCell className="text-right tabular-nums text-purple-400">
                                        {line.aiQty != null ? formatNumber(line.aiQty) : "-"}
                                      </TableCell>
                                      <TableCell className="text-right tabular-nums text-cyan-400">
                                        {line.userQty != null ? formatNumber(line.userQty) : "-"}
                                      </TableCell>
                                      <TableCell className="text-right tabular-nums font-medium text-green-400">
                                        {line.acceptedQty != null ? formatNumber(line.acceptedQty) : "-"}
                                      </TableCell>
                                      <TableCell className="text-sm">{line.unit}</TableCell>
                                      <TableCell>{getStatusBadge()}</TableCell>
                                      <TableCell>
                                        {!line.isAccepted && (
                                          <div className="flex items-center gap-1">
                                            {line.aiQty != null && (
                                              <Button
                                                size="sm"
                                                variant="ghost"
                                                className="h-7 px-2 text-xs text-purple-400"
                                                onClick={() => acceptLineMutation.mutate({ lineIds: [line.id], source: "ai" })}
                                                disabled={acceptLineMutation.isPending}
                                                data-testid={`button-accept-ai-${line.id}`}
                                              >
                                                <CheckCircle2 className="h-3 w-3 mr-1" />
                                                AI
                                              </Button>
                                            )}
                                            {line.userQty != null && (
                                              <Button
                                                size="sm"
                                                variant="ghost"
                                                className="h-7 px-2 text-xs text-cyan-400"
                                                onClick={() => acceptLineMutation.mutate({ lineIds: [line.id], source: "user" })}
                                                disabled={acceptLineMutation.isPending}
                                                data-testid={`button-accept-user-${line.id}`}
                                              >
                                                <CheckCircle2 className="h-3 w-3 mr-1" />
                                                User
                                              </Button>
                                            )}
                                          </div>
                                        )}
                                      </TableCell>
                                    </TableRow>
                                  );
                                })}
                              </TableBody>
                            </Table>
                          </div>
                        ) : analysis?.takeoffMeasurements && analysis.takeoffMeasurements.length > 0 ? (
                          <div className="text-center py-6 text-muted-foreground">
                            <Sparkles className="h-8 w-8 mx-auto mb-2 text-purple-400" />
                            <p className="text-sm">AI detected {analysis.takeoffMeasurements.length} measurement(s)</p>
                            <p className="text-xs mt-1">Click "Sync AI Quantities" to create takeoff lines</p>
                          </div>
                        ) : (
                          <div className="text-center py-6 text-muted-foreground">
                            <Ruler className="h-8 w-8 mx-auto mb-2 opacity-50" />
                            <p className="text-sm">No takeoff lines yet</p>
                            <p className="text-xs mt-1">Use the takeoff editor to add measurements</p>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-4 pt-4 border-t border-muted/30">
                          <div className="text-sm text-muted-foreground">
                            {acceptedLines.length > 0 ? (
                              <span className="text-green-400">
                                <CheckCircle className="h-4 w-4 inline mr-1" />
                                {acceptedLines.length} accepted line{acceptedLines.length !== 1 ? "s" : ""} ready for quote
                              </span>
                            ) : (
                              <span>Accept quantities to continue</span>
                            )}
                          </div>
                          <Button
                            onClick={() => {
                              setCurrentStep("quote");
                              setExpandedSteps((prev) => new Set([...prev, "quote"]));
                            }}
                            disabled={acceptedLines.length === 0}
                            data-testid="button-continue-to-quote"
                          >
                            Continue to Quote ({acceptedLines.length})
                            <ArrowRight className="h-4 w-4 ml-2" />
                          </Button>
                        </div>
                      </>
                    )}
                  </motion.div>
                </AnimatePresence>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>

        <Collapsible open={expandedSteps.has("quote")} onOpenChange={() => toggleStep("quote")}>
          <Card className="premium-card overflow-visible">
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover-elevate rounded-t-lg">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-amber-500/10 rounded-lg">
                      <Calculator className="h-5 w-5 text-amber-400" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-medium">Step 4: Quote Line Items</CardTitle>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        {editableLineItems.length > 0 ? `${editableLineItems.length} items - ${formatCurrency(totalQuoteAmount)}` : "Assemble quote from scope items"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {editableLineItems.length > 0 && (
                      <Badge variant="outline" className="bg-amber-500/10 text-amber-400 border-amber-500/30 tabular-nums">
                        {formatCurrency(totalQuoteAmount)}
                      </Badge>
                    )}
                    {expandedSteps.has("quote") ? (
                      <ChevronDown className="h-5 w-5 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                </div>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="pt-0 pb-4">
                <AnimatePresence mode="wait">
                  <motion.div
                    key="quote-content"
                    variants={fadeInUp}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="space-y-4"
                  >
                    {editableLineItems.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        {acceptedLines.length > 0 ? (
                          <>
                            <Sparkles className="h-10 w-10 mx-auto mb-3 text-cyan-400" />
                            <p className="text-sm font-medium text-foreground mb-4">
                              Ready to generate quote line items!
                            </p>
                            <p className="text-xs mb-4">
                              {acceptedLines.length} accepted takeoff line{acceptedLines.length !== 1 ? 's' : ''} available
                            </p>
                            <div className="flex items-center gap-2 justify-center">
                              <Button
                                onClick={generateLineItemsFromTakeoffs}
                                className="bg-cyan-500/20 text-cyan-400 border border-cyan-500/30"
                                data-testid="button-generate-from-takeoffs"
                              >
                                <Sparkles className="h-4 w-4 mr-2" />
                                Generate from Takeoffs
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={handleAddLineItem}
                              >
                                <Plus className="h-4 w-4 mr-1" />
                                Add Manually
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setShowScopeBuilder(true)}
                                data-testid="button-use-scope-builder-empty"
                              >
                                <Layers className="h-4 w-4 mr-1" />
                                Use Scope Builder
                              </Button>
                            </div>
                          </>
                        ) : (
                          <>
                            <FileSpreadsheet className="h-10 w-10 mx-auto mb-3 opacity-50" />
                            <p className="text-sm">Complete AI scope analysis to generate line items</p>
                            <Button
                              variant="outline"
                              size="sm"
                              className="mt-3"
                              onClick={handleAddLineItem}
                            >
                              <Plus className="h-4 w-4 mr-1" />
                              Add Item Manually
                            </Button>
                          </>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-4 flex-wrap pb-3 border-b border-muted/30">
                          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Editable Line Items
                          </p>
                          <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1.5">
                              <Label htmlFor="job-margin" className="text-xs text-muted-foreground whitespace-nowrap">
                                Job Margin %
                              </Label>
                              <Input
                                id="job-margin"
                                type="number"
                                value={jobMargin}
                                onChange={(e) => handleJobMarginChange(parseFloat(e.target.value) || 0)}
                                className="h-8 w-16 text-sm text-right"
                                min={0}
                                max={100}
                                step={1}
                                data-testid="input-job-margin"
                              />
                            </div>
                            {(materialCatalog.length > 0 || effectiveChargeOutRate > 0) && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={handleApplyPricing}
                                className="text-green-400 border-green-500/30"
                                data-testid="button-apply-pricing"
                              >
                                <DollarSign className="h-4 w-4 mr-1" />
                                Apply Pricing
                              </Button>
                            )}
                            {acceptedLines.length > 0 && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setShowRefreshConfirmation(true)}
                                className="text-cyan-400 border-cyan-500/30"
                                data-testid="button-refresh-from-takeoffs"
                              >
                                <RefreshCw className="h-4 w-4 mr-1" />
                                Refresh from Takeoffs
                              </Button>
                            )}
                            <Button size="sm" variant="outline" onClick={handleAddLineItem}>
                              <Plus className="h-4 w-4 mr-1" />
                              Add Item
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setShowScopeBuilder(true)}
                              data-testid="button-use-scope-builder"
                            >
                              <Layers className="h-4 w-4 mr-1" />
                              Use Scope Builder
                            </Button>
                          </div>
                        </div>
                        <div className="overflow-x-auto -mx-4 px-4">
                          <div className="w-full">
                            <Table className="min-w-[800px]">
                              <TableHeader>
                                <TableRow>
                                  <TableHead className="min-w-[180px]">Description</TableHead>
                                  <TableHead className="text-right min-w-[80px]">Qty</TableHead>
                                  <TableHead className="min-w-[60px]">Unit</TableHead>
                                  <TableHead className="min-w-[90px]">Category</TableHead>
                                  <TableHead className="text-right min-w-[90px]">Rate</TableHead>
                                  <TableHead className="min-w-[80px]">Price Source</TableHead>
                                  <TableHead className="text-right min-w-[90px]">Total</TableHead>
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
                                      data-testid={`input-description-${item.id}`}
                                    />
                                  </TableCell>
                                  <TableCell>
                                    <Input
                                      type="number"
                                      value={item.quantity || ""}
                                      onChange={(e) => handleLineItemChange(item.id, "quantity", parseFloat(e.target.value) || 0)}
                                      className="h-8 text-sm text-right w-20"
                                      data-testid={`input-quantity-${item.id}`}
                                    />
                                  </TableCell>
                                  <TableCell>
                                    <Input
                                      value={item.unit || ""}
                                      onChange={(e) => handleLineItemChange(item.id, "unit", e.target.value)}
                                      className="h-8 text-sm w-16"
                                      data-testid={`input-unit-${item.id}`}
                                    />
                                  </TableCell>
                                  <TableCell>
                                    <Badge variant="outline" className={`text-xs ${getCategoryColor(item.category || "")}`}>
                                      {item.category || "Other"}
                                    </Badge>
                                  </TableCell>
                                  <TableCell>
                                    <Input
                                      type="number"
                                      value={item.ratePerUnit || ""}
                                      onChange={(e) => handleLineItemChange(item.id, "ratePerUnit", parseFloat(e.target.value) || 0)}
                                      className="h-8 text-sm text-right w-24"
                                      data-testid={`input-rate-${item.id}`}
                                    />
                                  </TableCell>
                                  <TableCell>
                                    {item.pricingSource === 'catalog' && (
                                      <Badge className="bg-green-500/20 text-green-400 border-green-500/30 text-xs">
                                        Catalog
                                      </Badge>
                                    )}
                                    {item.pricingSource === 'costing-calculator' && (
                                      <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30 text-xs">
                                        Charge-Out Rate
                                      </Badge>
                                    )}
                                    {item.pricingSource === 'labor-rate' && (
                                      <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30 text-xs">
                                        Labor Rate
                                      </Badge>
                                    )}
                                    {item.pricingSource === 'manual' && (
                                      <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30 text-xs">
                                        Manual
                                      </Badge>
                                    )}
                                    {(!item.pricingSource || item.pricingSource === 'none') && (
                                      <Badge variant="outline" className="text-xs text-muted-foreground">
                                        None
                                      </Badge>
                                    )}
                                  </TableCell>
                                  <TableCell className="text-right tabular-nums font-medium">
                                    {formatCurrency((item.quantity || 0) * (item.ratePerUnit || 0))}
                                  </TableCell>
                                  <TableCell>
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      onClick={() => handleDeleteLineItem(item.id)}
                                      className="h-7 w-7"
                                      data-testid={`button-delete-line-${item.id}`}
                                    >
                                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                                    </Button>
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                            </Table>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-4 pt-3 border-t flex-wrap">
                          <div className="text-lg font-semibold">
                            Total: {formatCurrency(totalQuoteAmount)}
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              onClick={() => createQuoteMutation.mutate()}
                              disabled={createQuoteMutation.isPending}
                              data-testid="button-create-quote"
                            >
                              {createQuoteMutation.isPending ? (
                                <>
                                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                  Creating...
                                </>
                              ) : (
                                <>
                                  <FileSpreadsheet className="h-4 w-4 mr-2" />
                                  Create Quote
                                </>
                              )}
                            </Button>
                            <Button
                              onClick={() => {
                                setCurrentStep("budget");
                                setExpandedSteps((prev) => new Set([...prev, "budget"]));
                              }}
                              data-testid="button-continue-to-budget"
                            >
                              Continue to Budget
                              <ArrowRight className="h-4 w-4 ml-2" />
                            </Button>
                          </div>
                        </div>
                      </>
                    )}
                  </motion.div>
                </AnimatePresence>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>

        <Collapsible open={expandedSteps.has("budget")} onOpenChange={() => toggleStep("budget")}>
          <Card className="premium-card overflow-visible">
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover-elevate rounded-t-lg">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-green-500/10 rounded-lg">
                      <Wallet className="h-5 w-5 text-green-400" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-medium">Step 5: Budget Preview</CardTitle>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        Review how items will flow to budget categories
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {expandedSteps.has("budget") ? (
                      <ChevronDown className="h-5 w-5 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                </div>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="pt-0 pb-4">
                <AnimatePresence mode="wait">
                  <motion.div
                    key="budget-content"
                    variants={fadeInUp}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="space-y-4"
                  >
                    {editableLineItems.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <DollarSign className="h-10 w-10 mx-auto mb-3 opacity-50" />
                        <p className="text-sm">Add quote line items to preview budget allocation</p>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <Card className="glass-panel">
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

                          <Card className="glass-panel">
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

                          <Card className="glass-panel">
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
                                className="glass-panel p-3 rounded-lg flex items-center justify-between gap-4"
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

                        <div className="flex items-center justify-end gap-3 pt-3 border-t">
                          <Button
                            className="neon-glow"
                            onClick={() => createBudgetMutation.mutate()}
                            disabled={createBudgetMutation.isPending}
                            data-testid="button-create-budget"
                          >
                            {createBudgetMutation.isPending ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Creating Budget...
                              </>
                            ) : (
                              <>
                                <Wallet className="h-4 w-4 mr-2" />
                                Create Budget
                              </>
                            )}
                          </Button>
                        </div>
                      </>
                    )}
                  </motion.div>
                </AnimatePresence>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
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
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
