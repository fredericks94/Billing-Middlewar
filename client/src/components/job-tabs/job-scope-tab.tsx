import { useState, useMemo, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { useRealtimeEvent } from "@/hooks/use-realtime";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { staggerContainer, listItemVariant, fadeInUp } from "@/lib/motion";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  FileText,
  Sparkles,
  Loader2,
  RefreshCw,
  FileSpreadsheet,
  DollarSign,
  Home,
  Ruler,
  Clock,
  AlertCircle,
  Edit2,
  Save,
  X,
  Plus,
  Trash2,
  CheckCircle,
  FolderOpen,
  Layers,
  ChevronDown,
  ChevronRight,
  Settings2,
  Flame,
  ThermometerSnowflake,
  Droplets,
  Volume2,
  Building2,
  Lightbulb,
  ArrowUpDown,
  Package,
  FileOutput,
  Copy,
  Download,
} from "lucide-react";
import type { JobtreadJob, JobScopeAnalysis, ScopeLineItemAnalysis, RoomAnalysis } from "@shared/schema";
import { QUOTE_GROUPS } from "@shared/schema";
import { Link } from "wouter";

interface JobScopeTabProps {
  jobId: string;
  job: JobtreadJob;
}

interface ScopeAnalysisResponse {
  current: JobScopeAnalysis;
  history: JobScopeAnalysis[];
}

interface EditableLineItem extends ScopeLineItemAnalysis {
  id: string;
  isEditing?: boolean;
}

// Extended types for new AI scope engine
interface ProjectFact {
  category: string;
  fact: string;
  source?: { page?: number; location?: string };
  confidence?: number;
}

interface TradeScopeItem {
  item: string;
  unit: string;
  quantity: number;
  needsConfirmation?: boolean;
  confidence?: number;
}

interface TradeRoomScope {
  room: string;
  scopeItems: TradeScopeItem[];
}

interface TradePack {
  roomScopes?: TradeRoomScope[];
  totals?: Array<{ item: string; unit: string; quantity: number }>;
  flags?: string[];
}

interface ProjectModel {
  pages?: Array<{ page: number; type: string; title?: string; confidence?: number }>;
  rooms?: Array<{ name: string; level?: string; areaSqm?: number; roomType?: string }>;
  facts?: ProjectFact[];
  heights?: Array<{ area: string; ceilingHeight?: number; source?: { page?: number } }>;
  openings?: {
    windows?: Array<{ id: string; size?: string; count?: number }>;
    doors?: Array<{ id: string; size?: string; count?: number }>;
  };
  projectInfo?: {
    projectName?: string;
    address?: string;
    builder?: string;
    climateZone?: number;
  };
}

interface ExtendedScopeAnalysis extends JobScopeAnalysis {
  projectModel?: ProjectModel;
  tradePacks?: Record<string, TradePack>;
}

function formatNumber(num: number | null | undefined): string {
  if (num == null) return "-";
  return num.toLocaleString("en-AU", { maximumFractionDigits: 2 });
}

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return "-";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(amount);
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "completed":
      return "bg-green-500/20 text-green-400 border-green-500/30";
    case "processing":
      return "bg-blue-500/20 text-blue-400 border-blue-500/30";
    case "failed":
      return "bg-red-500/20 text-red-400 border-red-500/30";
    default:
      return "bg-muted text-muted-foreground";
  }
}

function getCategoryColor(category: string): string {
  switch (category.toLowerCase()) {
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

function getQuoteGroupColor(quoteGroup: string): string {
  switch (quoteGroup) {
    case "Framing/Battens":
      return "bg-orange-500/20 text-orange-400 border-orange-500/30";
    case "Insulation":
      return "bg-pink-500/20 text-pink-400 border-pink-500/30";
    case "Plastering - Labour Hanging":
      return "bg-blue-500/20 text-blue-400 border-blue-500/30";
    case "Plastering - Labour Trowelling":
      return "bg-indigo-500/20 text-indigo-400 border-indigo-500/30";
    case "Plastering - Materials":
      return "bg-cyan-500/20 text-cyan-400 border-cyan-500/30";
    case "Cornices":
      return "bg-purple-500/20 text-purple-400 border-purple-500/30";
    case "Other":
    default:
      return "bg-muted text-muted-foreground";
  }
}

function getFactCategoryIcon(category: string) {
  switch (category.toLowerCase()) {
    case "insulation":
      return <ThermometerSnowflake className="h-3.5 w-3.5" />;
    case "fire":
    case "fire_rating":
      return <Flame className="h-3.5 w-3.5" />;
    case "waterproofing":
    case "wet_area":
      return <Droplets className="h-3.5 w-3.5" />;
    case "acoustic":
      return <Volume2 className="h-3.5 w-3.5" />;
    case "materials":
      return <Package className="h-3.5 w-3.5" />;
    case "heights":
      return <ArrowUpDown className="h-3.5 w-3.5" />;
    case "finishes":
      return <Lightbulb className="h-3.5 w-3.5" />;
    case "general":
    default:
      return <Building2 className="h-3.5 w-3.5" />;
  }
}

function getFactCategoryColor(category: string): string {
  switch (category.toLowerCase()) {
    case "insulation":
      return "bg-cyan-500/20 text-cyan-400 border-cyan-500/30";
    case "fire":
    case "fire_rating":
      return "bg-orange-500/20 text-orange-400 border-orange-500/30";
    case "waterproofing":
    case "wet_area":
      return "bg-blue-500/20 text-blue-400 border-blue-500/30";
    case "acoustic":
      return "bg-purple-500/20 text-purple-400 border-purple-500/30";
    case "materials":
      return "bg-amber-500/20 text-amber-400 border-amber-500/30";
    case "heights":
      return "bg-green-500/20 text-green-400 border-green-500/30";
    case "finishes":
      return "bg-pink-500/20 text-pink-400 border-pink-500/30";
    case "general":
    default:
      return "bg-muted text-muted-foreground";
  }
}

function getTradeDisplayName(tradeId: string): string {
  switch (tradeId) {
    case "plaster":
      return "Plastering";
    case "insulation":
      return "Insulation";
    case "cornices":
      return "Cornices";
    case "framing":
      return "Framing/Battens";
    default:
      return tradeId.charAt(0).toUpperCase() + tradeId.slice(1);
  }
}

function getTradeColor(tradeId: string): string {
  switch (tradeId) {
    case "plaster":
      return "bg-blue-500/20 text-blue-400 border-blue-500/30";
    case "insulation":
      return "bg-pink-500/20 text-pink-400 border-pink-500/30";
    case "cornices":
      return "bg-purple-500/20 text-purple-400 border-purple-500/30";
    case "framing":
      return "bg-orange-500/20 text-orange-400 border-orange-500/30";
    default:
      return "bg-muted text-muted-foreground";
  }
}


const SCOPE_TYPES = [
  { id: "walls", label: "Walls", description: "Plasterboard hanging and finishing" },
  { id: "ceilings", label: "Ceilings", description: "Ceiling systems, bulkheads, soffits" },
  { id: "cornices", label: "Cornices", description: "Cornice installation and finishing" },
  { id: "insulation", label: "Insulation", description: "Thermal and acoustic batts" },
  { id: "acoustic", label: "Acoustic", description: "Acoustic treatment and soundproofing" },
  { id: "venetian", label: "Venetian / Microcement", description: "Decorative polished finishes" },
  { id: "fire_rating", label: "Fire Rating", description: "Fire-rated systems and compliance" },
] as const;

export default function JobScopeTab({ jobId, job }: JobScopeTabProps) {
  const { toast } = useToast();
  const [editableLineItems, setEditableLineItems] = useState<EditableLineItem[]>([]);
  const [editingScopeText, setEditingScopeText] = useState(false);
  const [scopeTextDraft, setScopeTextDraft] = useState("");
  const [isInitialized, setIsInitialized] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set(QUOTE_GROUPS));
  const [scopeSelections, setScopeSelections] = useState<string[]>(job.scopeSelections || []);
  const [showScopeSettings, setShowScopeSettings] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState<{
    stage: string;
    percent: number;
    message: string;
    details?: string;
  } | null>(null);

  const handleProgressEvent = useCallback((event: any) => {
    if (event.data?.jobId === jobId) {
      setAnalysisProgress({
        stage: event.data.stage,
        percent: event.data.percent,
        message: event.data.message,
        details: event.data.details,
      });
      
      if (event.data.stage === "complete") {
        queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "scope-analysis"] });
        setIsInitialized(false);
        setTimeout(() => setAnalysisProgress(null), 3000);
      } else if (event.data.stage === "failed") {
        setTimeout(() => setAnalysisProgress(null), 5000);
      }
    }
  }, [jobId]);

  useRealtimeEvent("scopeAnalysisProgress", handleProgressEvent);

  const toggleGroup = (group: string) => {
    setExpandedGroups(prev => {
      const newSet = new Set(prev);
      if (newSet.has(group)) {
        newSet.delete(group);
      } else {
        newSet.add(group);
      }
      return newSet;
    });
  };

  const groupedLineItems = useMemo(() => {
    const groups: Record<string, EditableLineItem[]> = {};
    
    QUOTE_GROUPS.forEach(group => {
      groups[group] = [];
    });
    
    if (!groups["Other"]) {
      groups["Other"] = [];
    }
    
    editableLineItems.forEach(item => {
      const itemGroup = item.quoteGroup || "Other";
      const targetGroup = groups[itemGroup] ? itemGroup : "Other";
      groups[targetGroup].push(item);
    });
    
    return groups;
  }, [editableLineItems]);

  const { data: jobFiles } = useQuery<Array<{ id: number; filename: string; mimeType: string; category: string }>>({
    queryKey: ["/api/jobs", jobId, "files"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${jobId}/files`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  // Also check takeoffs for plans (fallback for existing data before job_files sync was added)
  const { data: takeoffs } = useQuery<Array<{ id: number; name: string; planFilePath: string | null }>>({
    queryKey: ["/api/takeoffs", jobId],
    queryFn: async () => {
      const res = await fetch(`/api/takeoffs?jobId=${jobId}`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const planFiles = useMemo(() => {
    const jobFilePlans = (jobFiles || []).filter((f) =>
      f.category === "plans" || 
      f.mimeType?.includes("pdf") || 
      f.filename?.toLowerCase().endsWith(".pdf")
    );
    return jobFilePlans;
  }, [jobFiles]);

  const takeoffPlans = useMemo(() => {
    return (takeoffs || []).filter((t) => t.planFilePath);
  }, [takeoffs]);

  const hasAnyPlans = planFiles.length > 0 || takeoffPlans.length > 0;

  const {
    data: analysisData,
    isLoading: isLoadingAnalysis,
    error: analysisError,
  } = useQuery<ScopeAnalysisResponse>({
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

  useMemo(() => {
    if (analysis?.lineItems && !isInitialized) {
      setEditableLineItems(
        analysis.lineItems.map((item, idx) => ({
          ...item,
          id: `line-${idx}`,
          isEditing: false,
        }))
      );
      setScopeTextDraft(analysis.scopeText || "");
      setIsInitialized(true);
    }
  }, [analysis, isInitialized]);

  const analyzesMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/jobs/${jobId}/scope-analysis`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "scope-analysis"] });
      setIsInitialized(false);
      toast({
        title: "Analysis started",
        description: "AI is analyzing your construction plans. This may take a minute.",
      });
    },
    onError: (error) => {
      toast({
        title: "Analysis failed",
        description: error.message || "Could not start plan analysis",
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
        unitPrice: item.unitRate || 0,
        amount: (item.quantity || 0) * (item.unitRate || 0),
      }));

      const response = await apiRequest("POST", "/api/quotes", {
        customerName: job.customerName || "Customer",
        jobId: jobId,
        jobName: job.name,
        jobAddress: job.address,
        title: `Scope Quote - ${job.name}`,
        scopeText: scopeTextDraft || analysis?.scopeText,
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
    },
    onError: (error) => {
      toast({
        title: "Failed to create quote",
        description: error.message || "Could not create quote from analysis",
        variant: "destructive",
      });
    },
  });

  const createBudgetMutation = useMutation({
    mutationFn: async () => {
      const totalCost = editableLineItems.reduce(
        (sum, i) => sum + (i.quantity || 0) * (i.unitRate || 0),
        0
      );

      const response = await apiRequest("POST", `/api/jobs/${jobId}/budgets`, {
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
          unitCost: item.unitRate || 0,
          plannedCost: (item.quantity || 0) * (item.unitRate || 0),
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

  // Scope of Works Generation
  interface ScopeOfWorksDocument {
    id: number;
    jobId: string;
    jobName: string;
    name: string;
    status: string;
    content: string;
    createdAt: string;
    aiModel?: string;
    confidence?: number;
  }

  const [showScopeOfWorks, setShowScopeOfWorks] = useState(false);
  const [generatedContent, setGeneratedContent] = useState<string | null>(null);

  const { data: scopeOfWorksDocs, isLoading: isLoadingScopeDocs } = useQuery<ScopeOfWorksDocument[]>({
    queryKey: ["/api/jobs", jobId, "scope-of-works"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${jobId}/scope-of-works`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const generateScopeOfWorksMutation = useMutation({
    mutationFn: async (options: { useAI?: boolean; includeAllStatus?: boolean }) => {
      const response = await apiRequest("POST", `/api/jobs/${jobId}/generate-scope-of-works`, options);
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "scope-of-works"] });
      setGeneratedContent(data.content);
      setShowScopeOfWorks(true);
      toast({
        title: "Scope of Works Generated",
        description: data.aiEnhanced 
          ? "Professional scope document created with AI enhancement." 
          : "Scope document created from your validated items.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Generation Failed",
        description: error.message || "Could not generate scope of works",
        variant: "destructive",
      });
    },
  });

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Copied to clipboard",
        description: "Scope of works text copied successfully.",
      });
    } catch {
      toast({
        title: "Copy failed",
        description: "Could not copy to clipboard",
        variant: "destructive",
      });
    }
  };

  const handleLineItemChange = (id: string, field: keyof ScopeLineItemAnalysis, value: string | number) => {
    setEditableLineItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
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
      isEditing: true,
    };
    setEditableLineItems((prev) => [...prev, newItem]);
  };

  const handleSaveScopeText = () => {
    setEditingScopeText(false);
    toast({
      title: "Scope text updated",
      description: "Your changes have been saved locally. Generate a quote or budget to persist.",
    });
  };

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

  const handleScopeSelectionChange = (scopeId: string, checked: boolean) => {
    const newSelections = checked
      ? [...scopeSelections, scopeId]
      : scopeSelections.filter((s) => s !== scopeId);
    setScopeSelections(newSelections);
    scopeSelectionsMutation.mutate(newSelections);
  };

  if (isLoadingAnalysis) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-8 w-1/3" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!hasAnyPlans && !analysis) {
    return (
      <div className="p-4">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="p-4 bg-primary/10 dark:bg-primary/20 rounded-full mb-4">
              <FolderOpen className="h-12 w-12 text-primary" />
            </div>
            <h3 className="text-lg font-medium mb-2">No Plans Uploaded</h3>
            <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
              Upload construction plans (PDFs) in the Estimating or Files tab to enable AI scope analysis.
            </p>
            <div className="flex gap-2">
              <Link href={`/jobs/${jobId}/estimating`}>
                <Button data-testid="button-go-to-estimating">
                  <Ruler className="h-4 w-4 mr-2" />
                  Go to Estimating
                </Button>
              </Link>
              <Link href={`/jobs/${jobId}/files`}>
                <Button variant="outline" data-testid="button-go-to-files">
                  <FileText className="h-4 w-4 mr-2" />
                  Go to Files
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isProcessing = analysis?.status === "processing" || analysis?.status === "pending";
  const isCompleted = analysis?.status === "completed";
  const isFailed = analysis?.status === "failed";

  return (
    <div className="p-4 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">
            AI Scope Analysis
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Analyze construction plans to extract scope of work
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {planFiles.length > 0 && (
            <Badge variant="outline" className="text-xs">
              <FileText className="h-3 w-3 mr-1" />
              {planFiles.length} Plan{planFiles.length !== 1 ? "s" : ""}
            </Badge>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowScopeSettings(!showScopeSettings)}
            data-testid="button-scope-settings"
          >
            <Settings2 className="h-4 w-4 mr-2" />
            Scope Focus
            {scopeSelections.length > 0 && (
              <Badge variant="secondary" className="ml-2 text-xs">
                {scopeSelections.length}
              </Badge>
            )}
          </Button>
          <Button
            onClick={() => analyzesMutation.mutate()}
            disabled={analyzesMutation.isPending || isProcessing || !!analysisProgress}
            data-testid="button-analyze-plans"
          >
            {analyzesMutation.isPending || isProcessing || analysisProgress ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Analyzing...
              </>
            ) : analysis ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2" />
                Re-analyze Plans
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                Analyze Plans with AI
              </>
            )}
          </Button>
          <Button
            variant="outline"
            onClick={() => generateScopeOfWorksMutation.mutate({ useAI: true })}
            disabled={generateScopeOfWorksMutation.isPending}
            data-testid="button-generate-scope-of-works"
          >
            {generateScopeOfWorksMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <FileOutput className="h-4 w-4 mr-2" />
                Generate Scope of Works
              </>
            )}
          </Button>
        </div>
      </div>

      {analysisProgress && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3 mb-3">
              {analysisProgress.stage === "complete" ? (
                <CheckCircle className="h-5 w-5 text-green-400" />
              ) : analysisProgress.stage === "failed" ? (
                <AlertCircle className="h-5 w-5 text-red-400" />
              ) : (
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              )}
              <div className="flex-1">
                <p className="text-sm font-medium">
                  {analysisProgress.message}
                </p>
                {analysisProgress.details && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {analysisProgress.details}
                  </p>
                )}
              </div>
            </div>
            <Progress value={analysisProgress.percent} className="h-2" />
          </CardContent>
        </Card>
      )}

      {showScopeSettings && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-primary" />
              Scope Focus Settings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Select the scope types that apply to this job. The AI will focus on these areas when analyzing plans.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {SCOPE_TYPES.map((scopeType) => (
                <div
                  key={scopeType.id}
                  className="flex items-start gap-2 p-2 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                >
                  <Checkbox
                    id={`scope-${scopeType.id}`}
                    checked={scopeSelections.includes(scopeType.id)}
                    onCheckedChange={(checked) => handleScopeSelectionChange(scopeType.id, checked === true)}
                    data-testid={`checkbox-scope-${scopeType.id}`}
                  />
                  <div className="grid gap-0.5 leading-none">
                    <Label
                      htmlFor={`scope-${scopeType.id}`}
                      className="text-sm font-medium cursor-pointer"
                    >
                      {scopeType.label}
                    </Label>
                    <span className="text-xs text-muted-foreground">
                      {scopeType.description}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            {scopeSelectionsMutation.isPending && (
              <div className="flex items-center gap-2 mt-3 text-sm text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" />
                Saving...
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Generated Scope of Works Display */}
      {(showScopeOfWorks && generatedContent) && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <FileOutput className="h-4 w-4 text-primary" />
                Generated Scope of Works
              </CardTitle>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => copyToClipboard(generatedContent)}
                  data-testid="button-copy-scope"
                >
                  <Copy className="h-3.5 w-3.5 mr-1" />
                  Copy
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowScopeOfWorks(false)}
                  data-testid="button-close-scope"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-96 border rounded-lg p-4 bg-muted/30">
              <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap font-mono text-xs">
                {generatedContent}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      {/* Saved Scope of Works Documents */}
      {scopeOfWorksDocs && scopeOfWorksDocs.length > 0 && !showScopeOfWorks && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              Saved Scope Documents ({scopeOfWorksDocs.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {scopeOfWorksDocs.slice(0, 3).map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between gap-4 p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <FileOutput className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">{doc.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(doc.createdAt).toLocaleDateString('en-AU', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                        {doc.aiModel && (
                          <Badge variant="secondary" className="ml-2 text-xs">
                            AI Enhanced
                          </Badge>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setGeneratedContent(doc.content);
                        setShowScopeOfWorks(true);
                      }}
                      data-testid={`button-view-scope-${doc.id}`}
                    >
                      View
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => copyToClipboard(doc.content)}
                      data-testid={`button-copy-scope-${doc.id}`}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {isProcessing && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-lg p-6"
        >
          <div className="flex flex-col items-center justify-center text-center">
            <div className="relative">
              <div className="absolute inset-0 bg-primary/20 rounded-full animate-ping" />
              <div className="relative p-4 bg-primary/10 rounded-full">
                <Loader2 className="h-8 w-8 text-primary animate-spin" />
              </div>
            </div>
            <h3 className="text-lg font-medium mt-4">Analyzing Construction Plans</h3>
            <p className="text-sm text-muted-foreground mt-2 max-w-md">
              AI is extracting rooms, measurements, and generating a scope of work.
              This typically takes 30-60 seconds.
            </p>
          </div>
        </motion.div>
      )}

      {isFailed && (
        <Card className="border-red-500/50 bg-red-500/5">
          <CardContent className="p-4 flex items-center gap-4">
            <AlertCircle className="h-8 w-8 text-red-400" />
            <div>
              <h3 className="font-medium text-red-400">Analysis Failed</h3>
              <p className="text-sm text-muted-foreground">
                {analysis?.errorMessage || "An error occurred during analysis. Please try again."}
              </p>
            </div>
            <Button
              variant="outline"
              className="ml-auto"
              onClick={() => analyzesMutation.mutate()}
              data-testid="button-retry-analysis"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {isCompleted && analysis && (
        <AnimatePresence mode="wait">
          <motion.div
            key="analysis-results"
            initial="initial"
            animate="animate"
            variants={staggerContainer}
            className="space-y-6"
          >
            <motion.div variants={fadeInUp} className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Total Area
                      </p>
                      <p className="text-2xl font-bold mt-1">
                        {formatNumber(analysis.totalAreaSqm)} <span className="text-sm font-normal text-muted-foreground">sqm</span>
                      </p>
                    </div>
                    <div className="p-2.5 bg-primary/10 dark:bg-primary/20 rounded-lg shrink-0">
                      <Ruler className="h-5 w-5 text-primary" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Rooms
                      </p>
                      <p className="text-2xl font-bold mt-1">
                        {analysis.rooms?.length || 0}
                      </p>
                    </div>
                    <div className="p-2.5 bg-cyan-500/10 dark:bg-cyan-500/20 rounded-lg shrink-0">
                      <Home className="h-5 w-5 text-cyan-500" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Est. Hours
                      </p>
                      <p className="text-2xl font-bold mt-1">
                        {formatNumber(analysis.estimatedHours)}
                      </p>
                    </div>
                    <div className="p-2.5 bg-purple-500/10 dark:bg-purple-500/20 rounded-lg shrink-0">
                      <Clock className="h-5 w-5 text-purple-500" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Confidence
                      </p>
                      <p className="text-2xl font-bold mt-1">
                        {Math.round((analysis.confidence || 0) * 100)}%
                      </p>
                    </div>
                    <div className="p-2.5 bg-green-500/10 dark:bg-green-500/20 rounded-lg shrink-0">
                      <CheckCircle className="h-5 w-5 text-green-500" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {analysis.rooms && analysis.rooms.length > 0 && (
              <motion.div variants={fadeInUp}>
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                      <Home className="h-4 w-4 text-primary" />
                      Extracted Rooms & Areas
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {analysis.rooms.map((room: RoomAnalysis, idx: number) => (
                        <motion.div
                          key={`room-${idx}`}
                          variants={listItemVariant}
                          className="p-3 rounded-lg"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-sm truncate">{room.name}</span>
                            <Badge variant="outline" className="text-xs shrink-0">
                              {formatNumber(room.areaSqm)} sqm
                            </Badge>
                          </div>
                          {room.measurements && (
                            <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                              {room.measurements.length && (
                                <span>L: {room.measurements.length}m</span>
                              )}
                              {room.measurements.width && (
                                <span>W: {room.measurements.width}m</span>
                              )}
                              {room.measurements.height && (
                                <span>H: {room.measurements.height}m</span>
                              )}
                            </div>
                          )}
                        </motion.div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {/* Facts Extracted from Specs/Notes/Schedules */}
            {(analysis as ExtendedScopeAnalysis).projectModel?.facts && (analysis as ExtendedScopeAnalysis).projectModel!.facts!.length > 0 && (
              <motion.div variants={fadeInUp}>
                <Card data-testid="card-specification-facts">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                      <Lightbulb className="h-4 w-4 text-amber-500" />
                      Specification Facts Extracted
                      <Badge variant="secondary" className="ml-2 text-xs" data-testid="badge-facts-count">
                        {(analysis as ExtendedScopeAnalysis).projectModel!.facts!.length} facts
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground mb-3">
                      These requirements were extracted from specifications, notes, and schedules in the plans.
                    </p>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                      {(analysis as ExtendedScopeAnalysis).projectModel!.facts!.map((fact: ProjectFact, idx: number) => (
                        <div
                          key={`fact-${idx}`}
                          className="flex items-start gap-2 p-2 rounded-lg border bg-card/50"
                          data-testid={`row-fact-${idx}`}
                        >
                          <Badge 
                            variant="outline" 
                            className={`text-xs shrink-0 ${getFactCategoryColor(fact.category)}`}
                            data-testid={`badge-fact-category-${idx}`}
                          >
                            {getFactCategoryIcon(fact.category)}
                            <span className="ml-1">{fact.category}</span>
                          </Badge>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm" data-testid={`text-fact-${idx}`}>{fact.fact}</p>
                            {fact.source && (
                              <p className="text-xs text-muted-foreground mt-1" data-testid={`text-fact-source-${idx}`}>
                                {fact.source.page && `Page ${fact.source.page}`}
                                {fact.source.location && ` - ${fact.source.location}`}
                              </p>
                            )}
                          </div>
                          {fact.confidence !== undefined && fact.confidence < 0.8 && (
                            <Badge variant="outline" className="text-xs bg-yellow-500/10 text-yellow-500 border-yellow-500/30" data-testid={`badge-fact-tbc-${idx}`}>
                              TBC
                            </Badge>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {/* Trade Packs - Per-Trade Scope Items */}
            {(analysis as ExtendedScopeAnalysis).tradePacks && Object.keys((analysis as ExtendedScopeAnalysis).tradePacks!).length > 0 && (
              <motion.div variants={fadeInUp}>
                <Card data-testid="card-trade-scope-summary">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                      <Layers className="h-4 w-4 text-cyan-500" />
                      Trade Scope Summary
                      <Badge variant="secondary" className="ml-2 text-xs" data-testid="badge-trades-count">
                        {Object.keys((analysis as ExtendedScopeAnalysis).tradePacks!).length} trades
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {Object.entries((analysis as ExtendedScopeAnalysis).tradePacks!).map(([tradeId, tradePack]) => (
                        <div key={tradeId} className="border rounded-lg" data-testid={`card-trade-${tradeId}`}>
                          <div 
                            className="flex items-center justify-between p-3 bg-muted/30 cursor-pointer rounded-t-lg"
                            onClick={() => toggleGroup(`trade-${tradeId}`)}
                            data-testid={`button-toggle-trade-${tradeId}`}
                          >
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className={`text-xs ${getTradeColor(tradeId)}`} data-testid={`badge-trade-name-${tradeId}`}>
                                {getTradeDisplayName(tradeId)}
                              </Badge>
                              {tradePack.totals && tradePack.totals.length > 0 && (
                                <span className="text-xs text-muted-foreground" data-testid={`text-trade-items-count-${tradeId}`}>
                                  {tradePack.totals.length} total items
                                </span>
                              )}
                              {tradePack.roomScopes && tradePack.roomScopes.length > 0 && (
                                <span className="text-xs text-muted-foreground" data-testid={`text-trade-rooms-count-${tradeId}`}>
                                  {tradePack.roomScopes.length} rooms
                                </span>
                              )}
                            </div>
                            {expandedGroups.has(`trade-${tradeId}`) ? (
                              <ChevronDown className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-muted-foreground" />
                            )}
                          </div>
                          
                          {expandedGroups.has(`trade-${tradeId}`) && (
                            <div className="p-3 border-t space-y-3">
                              {/* Trade Totals */}
                              {tradePack.totals && tradePack.totals.length > 0 && (
                                <div>
                                  <p className="text-xs font-medium text-muted-foreground mb-2">Totals</p>
                                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                    {tradePack.totals.map((total, idx) => (
                                      <div key={idx} className="flex items-center justify-between p-2 rounded bg-muted/30" data-testid={`row-trade-total-${tradeId}-${idx}`}>
                                        <span className="text-sm truncate" data-testid={`text-trade-total-item-${tradeId}-${idx}`}>{total.item}</span>
                                        <Badge variant="secondary" className="text-xs ml-2 shrink-0" data-testid={`badge-trade-total-qty-${tradeId}-${idx}`}>
                                          {formatNumber(total.quantity)} {total.unit}
                                        </Badge>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                              
                              {/* Room Scopes with Confidence */}
                              {tradePack.roomScopes && tradePack.roomScopes.length > 0 && (
                                <div>
                                  <p className="text-xs font-medium text-muted-foreground mb-2">Room Breakdown</p>
                                  <div className="space-y-2">
                                    {tradePack.roomScopes.slice(0, 5).map((roomScope, idx) => (
                                      <div key={idx} className="p-2 rounded bg-card/50 border" data-testid={`row-room-scope-${tradeId}-${idx}`}>
                                        <p className="text-sm font-medium" data-testid={`text-room-name-${tradeId}-${idx}`}>{roomScope.room}</p>
                                        <div className="flex flex-wrap gap-1 mt-1">
                                          {roomScope.scopeItems.slice(0, 4).map((item, itemIdx) => (
                                            <Badge 
                                              key={itemIdx} 
                                              variant="outline" 
                                              className={`text-xs ${item.needsConfirmation ? 'bg-yellow-500/10 border-yellow-500/30' : ''}`}
                                              data-testid={`badge-scope-item-${tradeId}-${idx}-${itemIdx}`}
                                            >
                                              {item.item}: {formatNumber(item.quantity)} {item.unit}
                                              {item.confidence !== undefined && item.confidence < 0.8 && ' (TBC)'}
                                            </Badge>
                                          ))}
                                          {roomScope.scopeItems.length > 4 && (
                                            <Badge variant="secondary" className="text-xs">+{roomScope.scopeItems.length - 4} more</Badge>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                    {tradePack.roomScopes.length > 5 && (
                                      <p className="text-xs text-muted-foreground">+{tradePack.roomScopes.length - 5} more rooms</p>
                                    )}
                                  </div>
                                </div>
                              )}
                              
                              {/* Trade Flags (TBC items) */}
                              {tradePack.flags && tradePack.flags.length > 0 && (
                                <div>
                                  <p className="text-xs font-medium text-muted-foreground mb-2">Items Needing Confirmation</p>
                                  <div className="space-y-1">
                                    {tradePack.flags.map((flag, idx) => (
                                      <div key={idx} className="flex items-center gap-2 p-2 rounded bg-yellow-500/10 border border-yellow-500/20" data-testid={`row-trade-flag-${tradeId}-${idx}`}>
                                        <AlertCircle className="h-3.5 w-3.5 text-yellow-500 shrink-0" />
                                        <span className="text-sm text-yellow-600 dark:text-yellow-400" data-testid={`text-trade-flag-${tradeId}-${idx}`}>{flag}</span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            <motion.div variants={fadeInUp}>
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-4">
                    <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                      <FileSpreadsheet className="h-4 w-4 text-primary" />
                      Generated Line Items by Quote Group
                    </CardTitle>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleAddLineItem}
                      data-testid="button-add-line-item"
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add Item
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="max-h-[600px]">
                    <div className="space-y-4">
                      {QUOTE_GROUPS.map((group) => {
                        const items = groupedLineItems[group] || [];
                        const isExpanded = expandedGroups.has(group);
                        const groupTotal = items.reduce(
                          (sum, item) => sum + (item.quantity || 0) * (item.unitRate || 0),
                          0
                        );
                        
                        if (items.length === 0) return null;
                        
                        return (
                          <div key={group} className="border rounded-lg overflow-hidden">
                            <button
                              onClick={() => toggleGroup(group)}
                              className="w-full flex items-center justify-between gap-3 p-3 hover-elevate bg-muted/30"
                              data-testid={`toggle-group-${group.replace(/\s+/g, '-').toLowerCase()}`}
                            >
                              <div className="flex items-center gap-3">
                                {isExpanded ? (
                                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                                ) : (
                                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                )}
                                <Layers className="h-4 w-4 text-primary" />
                                <span className="font-medium text-sm">{group}</span>
                                <Badge variant="secondary" className="text-xs">
                                  {items.length} item{items.length !== 1 ? 's' : ''}
                                </Badge>
                              </div>
                              <div className="flex items-center gap-3">
                                <Badge className={getQuoteGroupColor(group)}>
                                  {formatCurrency(groupTotal)}
                                </Badge>
                              </div>
                            </button>
                            
                            <AnimatePresence>
                              {isExpanded && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: "auto", opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.2 }}
                                >
                                  <Table>
                                    <TableHeader>
                                      <TableRow>
                                        <TableHead className="w-[35%]">Description</TableHead>
                                        <TableHead className="text-right">Qty</TableHead>
                                        <TableHead>Unit</TableHead>
                                        <TableHead>Category</TableHead>
                                        <TableHead className="text-right">Unit Rate</TableHead>
                                        <TableHead className="text-right">Total</TableHead>
                                        <TableHead className="w-12"></TableHead>
                                      </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                      {items.map((item) => (
                                        <motion.tr
                                          key={item.id}
                                          variants={listItemVariant}
                                          className="group"
                                        >
                                          <TableCell>
                                            <Input
                                              value={item.description}
                                              onChange={(e) =>
                                                handleLineItemChange(item.id, "description", e.target.value)
                                              }
                                              className="h-8 text-sm bg-transparent border-transparent hover:border-border focus:border-primary"
                                              data-testid={`input-line-description-${item.id}`}
                                            />
                                          </TableCell>
                                          <TableCell className="text-right">
                                            <Input
                                              type="number"
                                              value={item.quantity}
                                              onChange={(e) =>
                                                handleLineItemChange(item.id, "quantity", parseFloat(e.target.value) || 0)
                                              }
                                              className="h-8 w-20 text-right text-sm bg-transparent border-transparent hover:border-border focus:border-primary"
                                              data-testid={`input-line-qty-${item.id}`}
                                            />
                                          </TableCell>
                                          <TableCell>
                                            <Input
                                              value={item.unit}
                                              onChange={(e) =>
                                                handleLineItemChange(item.id, "unit", e.target.value)
                                              }
                                              className="h-8 w-16 text-sm bg-transparent border-transparent hover:border-border focus:border-primary"
                                              data-testid={`input-line-unit-${item.id}`}
                                            />
                                          </TableCell>
                                          <TableCell>
                                            <Badge className={getCategoryColor(item.category)}>
                                              {item.category}
                                            </Badge>
                                          </TableCell>
                                          <TableCell className="text-right">
                                            <Input
                                              type="number"
                                              value={item.unitRate || 0}
                                              onChange={(e) =>
                                                handleLineItemChange(item.id, "unitRate", parseFloat(e.target.value) || 0)
                                              }
                                              className="h-8 w-24 text-right text-sm bg-transparent border-transparent hover:border-border focus:border-primary"
                                              data-testid={`input-line-rate-${item.id}`}
                                            />
                                          </TableCell>
                                          <TableCell className="text-right font-medium tabular-nums">
                                            {formatCurrency((item.quantity || 0) * (item.unitRate || 0))}
                                          </TableCell>
                                          <TableCell>
                                            <Button
                                              size="icon"
                                              variant="ghost"
                                              className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                                              onClick={() => handleDeleteLineItem(item.id)}
                                              data-testid={`button-delete-line-${item.id}`}
                                            >
                                              <Trash2 className="h-4 w-4 text-destructive" />
                                            </Button>
                                          </TableCell>
                                        </motion.tr>
                                      ))}
                                    </TableBody>
                                  </Table>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </div>
                  </ScrollArea>

                  <div className="mt-4 flex items-center justify-between pt-4 border-t">
                    <div className="text-sm text-muted-foreground">
                      {editableLineItems.length} line items across {Object.values(groupedLineItems).filter(g => g.length > 0).length} groups
                    </div>
                    <div className="text-lg font-bold">
                      Total:{" "}
                      {formatCurrency(
                        editableLineItems.reduce(
                          (sum, item) => sum + (item.quantity || 0) * (item.unitRate || 0),
                          0
                        )
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div variants={fadeInUp}>
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-4">
                    <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                      <FileText className="h-4 w-4 text-primary" />
                      Scope of Work
                    </CardTitle>
                    {editingScopeText ? (
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setScopeTextDraft(analysis.scopeText || "");
                            setEditingScopeText(false);
                          }}
                        >
                          <X className="h-4 w-4 mr-1" />
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          onClick={handleSaveScopeText}
                          data-testid="button-save-scope-text"
                        >
                          <Save className="h-4 w-4 mr-1" />
                          Save
                        </Button>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingScopeText(true)}
                        data-testid="button-edit-scope-text"
                      >
                        <Edit2 className="h-4 w-4 mr-1" />
                        Edit
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="rounded-lg p-4">
                    {editingScopeText ? (
                      <Textarea
                        value={scopeTextDraft}
                        onChange={(e) => setScopeTextDraft(e.target.value)}
                        className="min-h-[200px] font-mono text-sm bg-transparent border-0 focus-visible:ring-0 resize-y"
                        placeholder="Enter scope of work..."
                        data-testid="textarea-scope-text"
                      />
                    ) : (
                      <div
                        className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap"
                        data-testid="text-scope-preview"
                      >
                        {scopeTextDraft || analysis.scopeText || "No scope text generated."}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div variants={fadeInUp} className="flex items-center justify-end gap-4 pt-4">
              <Button
                variant="outline"
                size="lg"
                onClick={() => createBudgetMutation.mutate()}
                disabled={createBudgetMutation.isPending || editableLineItems.length === 0}
                data-testid="button-generate-budget"
              >
                {createBudgetMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <DollarSign className="h-4 w-4 mr-2" />
                )}
                Generate Budget
              </Button>
              <Button
                size="lg"
                onClick={() => createQuoteMutation.mutate()}
                disabled={createQuoteMutation.isPending || editableLineItems.length === 0}
                data-testid="button-generate-quote"
              >
                {createQuoteMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <FileSpreadsheet className="h-4 w-4 mr-2" />
                )}
                Generate Quote
              </Button>
            </motion.div>
          </motion.div>
        </AnimatePresence>
      )}

      {!analysis && !isProcessing && hasAnyPlans && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="p-6 rounded-full mb-4">
              <Sparkles className="h-12 w-12 text-primary" />
            </div>
            <h3 className="text-lg font-medium mb-2">Ready to Analyze</h3>
            <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
              {planFiles.length + takeoffPlans.length} plan file{planFiles.length + takeoffPlans.length !== 1 ? "s" : ""} available.
              Click the button above to extract scope of work using AI.
            </p>
            <div className="flex flex-wrap gap-2 justify-center">
              {planFiles.slice(0, 3).map((file) => (
                <Badge key={file.id} variant="outline" className="text-xs">
                  <FileText className="h-3 w-3 mr-1" />
                  {file.filename}
                </Badge>
              ))}
              {takeoffPlans.slice(0, 3).map((t) => (
                <Badge key={`takeoff-${t.id}`} variant="outline" className="text-xs">
                  <Ruler className="h-3 w-3 mr-1" />
                  {t.name}
                </Badge>
              ))}
              {(planFiles.length + takeoffPlans.length) > 6 && (
                <Badge variant="outline" className="text-xs">
                  +{(planFiles.length + takeoffPlans.length) - 6} more
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {analysis?.status === "completed" && (
        <Badge className={getStatusBadgeClass(analysis.status)} data-testid="badge-analysis-status">
          <CheckCircle className="h-3 w-3 mr-1" />
          Analysis Complete
        </Badge>
      )}
    </div>
  );
}
