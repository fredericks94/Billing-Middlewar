import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { ToolMode } from "@/components/PdfMeasurementViewer";
import PdfMeasurementViewer, { MEASUREMENT_COLORS, PAPER_SIZES, PRESET_SCALES } from "@/components/PdfMeasurementViewer";
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  Check,
  Ruler,
  FileText,
  Scale,
  MousePointer,
  Minus,
  Square,
  Hexagon,
  Hash,
  Upload,
  Sparkles,
  Copy,
  Download,
  Loader2,
  Eye,
  Link2,
  PanelLeft,
  Brain,
  Wand2,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Fence,
  Settings2
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import type { Takeoff, TakeoffMeasurement, InsertTakeoffMeasurement, TakeoffPage, ScopeOfWorks } from "@shared/schema";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const measurementFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  measurementType: z.enum(["area", "length", "count"]),
  value: z.coerce.number().min(0, "Value must be positive"),
  unit: z.string().min(1, "Unit is required"),
  materialName: z.string().optional(),
  color: z.string().optional(),
  wasteFactor: z.coerce.number().min(1, "Waste factor must be at least 1"),
  heightMm: z.coerce.number().min(0).optional(),
});

type MeasurementFormData = z.infer<typeof measurementFormSchema>;

const MEASUREMENT_TYPES = [
  { value: "area", label: "Area" },
  { value: "length", label: "Length" },
  { value: "count", label: "Count" },
];

const UNITS = [
  { value: "sqm", label: "sqm" },
  { value: "m²", label: "m²" },
  { value: "lm", label: "lm" },
  { value: "m", label: "m" },
  { value: "each", label: "each" },
];

const SCALE_UNITS = [
  { value: "mm", label: "mm" },
  { value: "m", label: "m" },
  { value: "inches", label: "inches" },
];

function getMeasurementTypeBadgeVariant(type: string): "default" | "secondary" | "outline" {
  switch (type) {
    case "area": return "default";
    case "length": return "secondary";
    case "count": return "outline";
    default: return "outline";
  }
}

function getMeasurementTypeLabel(type: string): string {
  switch (type) {
    case "area": return "Area";
    case "length": return "Length";
    case "count": return "Count";
    default: return type;
  }
}

function formatNumber(value: number | null | undefined, decimals: number = 2): string {
  if (value == null) return "-";
  return value.toFixed(decimals);
}

function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "-";
  const d = new Date(date);
  return d.toLocaleDateString("en-AU", { day: "2-digit", month: "short", year: "numeric" });
}

interface TakeoffWithMeasurements extends Takeoff {
  measurements?: TakeoffMeasurement[];
}

interface TakeoffAiJob {
  id: number;
  takeoffId: number;
  jobType: "scale-extraction" | "material-detection" | "scope-synthesis";
  status: "pending" | "processing" | "completed" | "failed";
  progress: number;
  error: string | null;
  inputData: Record<string, unknown> | null;
  outputData: Record<string, unknown> | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

interface EmbeddedTakeoffViewerProps {
  takeoffId: number;
  jobId: string;
  onBack: () => void;
}

export function EmbeddedTakeoffViewer({ takeoffId, jobId, onBack }: EmbeddedTakeoffViewerProps) {
  const { toast } = useToast();

  const [isMeasurementDialogOpen, setIsMeasurementDialogOpen] = useState(false);
  const [editingMeasurement, setEditingMeasurement] = useState<TakeoffMeasurement | null>(null);
  const [deletingMeasurement, setDeletingMeasurement] = useState<TakeoffMeasurement | null>(null);

  const [currentTool, setCurrentTool] = useState<ToolMode>("select");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedMeasurementId, setSelectedMeasurementId] = useState<number | null>(null);
  const [isCalibrationDialogOpen, setIsCalibrationDialogOpen] = useState(false);
  const [calibrationLine, setCalibrationLine] = useState<{ startX: number; startY: number; endX: number; endY: number } | null>(null);
  const [calibrationInputValue, setCalibrationInputValue] = useState("");
  const [calibrationUnit, setCalibrationUnit] = useState("mm");
  const [calibrationMode, setCalibrationMode] = useState<"line" | "ratio">("line");
  const [scaleRatioInput, setScaleRatioInput] = useState("");
  
  const [perimeterMode, setPerimeterMode] = useState<"linear" | "wall-area">("linear");
  const [ceilingHeight, setCeilingHeight] = useState("2.4");
  const [isPerimeterSettingsOpen, setIsPerimeterSettingsOpen] = useState(false);

  const [isScopeDialogOpen, setIsScopeDialogOpen] = useState(false);
  const [selectedScope, setSelectedScope] = useState<ScopeOfWorks | null>(null);
  const [editedScopeContent, setEditedScopeContent] = useState("");
  const [isEditingScope, setIsEditingScope] = useState(false);

  const [isUploading, setIsUploading] = useState(false);
  const [isPlanSidebarOpen, setIsPlanSidebarOpen] = useState(true);
  const [showMeasurementsPanel, setShowMeasurementsPanel] = useState(true);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [selectedColor, setSelectedColor] = useState(MEASUREMENT_COLORS[0]);

  const { data: takeoff, isLoading: takeoffLoading } = useQuery<TakeoffWithMeasurements>({
    queryKey: ["/api/takeoffs", takeoffId],
    enabled: takeoffId !== null && !isNaN(takeoffId),
  });

  const { data: measurements, isLoading: measurementsLoading } = useQuery<TakeoffMeasurement[]>({
    queryKey: ["/api/takeoffs", takeoffId, "measurements"],
    enabled: takeoffId !== null && !isNaN(takeoffId),
  });

  const { data: takeoffPages, isLoading: pagesLoading } = useQuery<TakeoffPage[]>({
    queryKey: ["/api/takeoffs", takeoffId, "pages"],
    enabled: takeoffId !== null && !isNaN(takeoffId),
  });

  const { data: scopes, isLoading: scopesLoading } = useQuery<ScopeOfWorks[]>({
    queryKey: ["/api/takeoffs", takeoffId, "scopes"],
    enabled: takeoffId !== null && !isNaN(takeoffId),
  });

  const { data: planUrlData, isLoading: planUrlLoading } = useQuery<{ url: string }>({
    queryKey: ["/api/takeoffs", takeoffId, "plan-url"],
    enabled: takeoffId !== null && !isNaN(takeoffId) && !!takeoff?.planFilePath,
    staleTime: 1000 * 60 * 30,
    refetchOnWindowFocus: false,
  });

  const { data: aiJobs, isLoading: aiJobsLoading } = useQuery<TakeoffAiJob[]>({
    queryKey: ["/api/takeoffs", takeoffId, "ai-jobs"],
    enabled: takeoffId !== null && !isNaN(takeoffId),
    refetchInterval: (data) => {
      const jobs = data?.state.data;
      if (jobs?.some((job: TakeoffAiJob) => job.status === "pending" || job.status === "processing")) {
        return 3000;
      }
      return false;
    },
  });

  const currentPageData = useMemo(() => {
    if (!takeoffPages || takeoffPages.length === 0) return null;
    return takeoffPages.find(p => p.pageNumber === currentPage) || null;
  }, [takeoffPages, currentPage]);

  const pdfUrl = planUrlData?.url || null;

  const [pdfPagesReported, setPdfPagesReported] = useState(false);
  const [pageSyncInProgress, setPageSyncInProgress] = useState(false);
  const creatingPagesRef = useRef<Set<string>>(new Set());

  const handleTotalPagesChange = (numPages: number) => {
    setTotalPages(numPages);
    if (numPages > 0) {
      setPdfPagesReported(true);
    }
  };

  const currentPlanPath = takeoff?.planFilePath;
  useEffect(() => {
    setPdfPagesReported(false);
    setTotalPages(1);
    creatingPagesRef.current.clear();
  }, [takeoffId, currentPlanPath]);

  useEffect(() => {
    const syncPagesWithPdf = async () => {
      if (!takeoffId || !takeoff?.planFilePath || !pdfPagesReported || totalPages < 1 || takeoffPages === undefined) {
        return;
      }
      if (pageSyncInProgress) return;
      
      const syncKey = `sync-${takeoffId}-${totalPages}`;
      if (creatingPagesRef.current.has(syncKey)) return;
      
      const existingPageNumbers = new Set(takeoffPages.map(p => p.pageNumber));
      const missingPages: number[] = [];
      const excessPages: TakeoffPage[] = [];
      
      for (let i = 1; i <= totalPages; i++) {
        if (!existingPageNumbers.has(i)) {
          missingPages.push(i);
        }
      }
      
      for (const page of takeoffPages) {
        if (page.pageNumber > totalPages) {
          excessPages.push(page);
        }
      }
      
      if (missingPages.length === 0 && excessPages.length === 0) return;
      
      creatingPagesRef.current.add(syncKey);
      setPageSyncInProgress(true);
      
      console.log(`[EmbeddedTakeoff] Syncing pages: creating ${missingPages.length}, deleting ${excessPages.length}`);
      
      try {
        for (const page of excessPages) {
          try {
            await apiRequest("DELETE", `/api/takeoff-pages/${page.id}`);
          } catch (err) {
            console.error(`[EmbeddedTakeoff] Failed to delete page ${page.pageNumber}:`, err);
          }
        }
        
        for (const pageNum of missingPages) {
          await apiRequest("POST", `/api/takeoffs/${takeoffId}/pages`, {
            takeoffId,
            pageNumber: pageNum,
            scaleUnit: "mm",
          });
        }
        
        queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "pages"] });
      } catch (error) {
        console.error("[EmbeddedTakeoff] Failed to sync pages:", error);
        creatingPagesRef.current.delete(syncKey);
      } finally {
        setPageSyncInProgress(false);
      }
    };
    
    syncPagesWithPdf();
  }, [takeoffId, takeoff?.planFilePath, pdfPagesReported, totalPages, takeoffPages, pageSyncInProgress]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      switch (e.key.toLowerCase()) {
        case 'v': setCurrentTool("select"); break;
        case 'c': setCurrentTool("calibrate"); break;
        case 'l': setCurrentTool("line"); break;
        case 'r': setCurrentTool("rectangle"); break;
        case 'p': setCurrentTool("polygon"); break;
        case 'n': setCurrentTool("count"); break;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const measurementForm = useForm<MeasurementFormData>({
    resolver: zodResolver(measurementFormSchema),
    defaultValues: {
      name: "",
      measurementType: "area",
      value: 0,
      unit: "sqm",
      materialName: "",
      color: "#00B4D8",
      wasteFactor: 1.1,
      heightMm: 0,
    },
  });

  const summaryTotals = useMemo(() => {
    if (!measurements || measurements.length === 0) {
      return { totalArea: 0, totalLength: 0, totalCount: 0 };
    }
    const totalArea = measurements.filter(m => m.measurementType === "area").reduce((sum, m) => sum + (m.value || 0), 0);
    const totalLength = measurements.filter(m => m.measurementType === "length").reduce((sum, m) => sum + (m.value || 0), 0);
    const totalCount = measurements.filter(m => m.measurementType === "count").reduce((sum, m) => sum + (m.value || 0), 0);
    return { totalArea, totalLength, totalCount };
  }, [measurements]);

  const addMeasurementMutation = useMutation({
    mutationFn: async (data: Partial<InsertTakeoffMeasurement>) => {
      const response = await apiRequest("POST", `/api/takeoffs/${takeoffId}/measurements`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "measurements"] });
      setIsMeasurementDialogOpen(false);
      measurementForm.reset();
      toast({ title: "Measurement added", description: "Measurement has been added to the takeoff." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to add measurement.", variant: "destructive" });
    },
  });

  const updateMeasurementMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<InsertTakeoffMeasurement> }) => {
      const response = await apiRequest("PATCH", `/api/takeoffs/${takeoffId}/measurements/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "measurements"] });
      setIsMeasurementDialogOpen(false);
      setEditingMeasurement(null);
      measurementForm.reset();
      toast({ title: "Measurement updated", description: "Measurement has been updated." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to update measurement.", variant: "destructive" });
    },
  });

  const deleteMeasurementMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/takeoffs/${takeoffId}/measurements/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "measurements"] });
      setDeletingMeasurement(null);
      toast({ title: "Measurement deleted", description: "Measurement has been removed." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to delete measurement.", variant: "destructive" });
    },
  });

  const calibratePageMutation = useMutation({
    mutationFn: async (params: { 
      pageId: number; 
      realLength?: number; 
      unit: string;
      calibrationLine?: { startX: number; startY: number; endX: number; endY: number };
      scaleRatio?: number;
      paperSize?: { label: string; width: number; height: number };
      canvasDimensions?: { width: number; height: number };
    }) => {
      const { pageId, realLength, unit, calibrationLine, scaleRatio, paperSize, canvasDimensions } = params;
      const body = scaleRatio !== undefined 
        ? { scaleRatio, unit, paperSize, canvasDimensions }
        : { realLength, unit, calibrationLine };
      const response = await apiRequest("POST", `/api/takeoff-pages/${pageId}/calibrate`, body);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "pages"] });
      setIsCalibrationDialogOpen(false);
      setCalibrationLine(null);
      setCalibrationInputValue("");
      setScaleRatioInput("");
      setCurrentTool("select");
      toast({ title: "Calibration saved", description: "Page scale has been calibrated." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to calibrate page.", variant: "destructive" });
    },
  });

  const createPageMutation = useMutation({
    mutationFn: async (data: { pageNumber: number }) => {
      const response = await apiRequest("POST", `/api/takeoffs/${takeoffId}/pages`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "pages"] });
    },
    onError: (error) => {
      console.error("Failed to create page:", error);
    },
  });

  const addMeasurementFromViewerMutation = useMutation({
    mutationFn: async (data: {
      name: string;
      measurementType: string;
      value: number;
      unit: string;
      coordinates: any;
      pageId?: number;
      color?: string;
    }) => {
      const response = await apiRequest("POST", `/api/takeoffs/${takeoffId}/measurements`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "measurements"] });
      toast({ title: "Measurement added", description: "Measurement has been saved." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to add measurement.", variant: "destructive" });
    },
  });

  const generateScopeMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/takeoffs/${takeoffId}/generate-scope`);
      return response.json();
    },
    onSuccess: (data: ScopeOfWorks) => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "scopes"] });
      setSelectedScope(data);
      setEditedScopeContent(data.content || "");
      setIsScopeDialogOpen(true);
      toast({ title: "Scope generated", description: "AI has analyzed the plans and generated a scope of works." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to generate scope of works.", variant: "destructive" });
    },
  });

  const updateScopeMutation = useMutation({
    mutationFn: async ({ id, content }: { id: number; content: string }) => {
      const response = await apiRequest("PATCH", `/api/scope-of-works/${id}`, { content });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "scopes"] });
      setIsEditingScope(false);
      toast({ title: "Scope saved", description: "Your changes have been saved." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to save changes.", variant: "destructive" });
    },
  });

  const triggerAiAnalysisMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/takeoffs/${takeoffId}/ai-analysis`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "ai-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId] });
      toast({ title: "AI Analysis Started", description: "Analyzing the plan for scale and materials..." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to start AI analysis.", variant: "destructive" });
    },
  });

  const triggerScopeSynthesisMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/takeoffs/${takeoffId}/ai-scope`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "ai-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "scopes"] });
      toast({ title: "Scope Synthesis Started", description: "Generating scope of works from measurements..." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to start scope synthesis.", variant: "destructive" });
    },
  });

  const handlePdfUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !takeoffId) return;
    
    if (file.type !== 'application/pdf') {
      toast({ title: "Invalid file type", description: "Please upload a PDF file.", variant: "destructive" });
      return;
    }
    
    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const response = await fetch(`/api/takeoffs/${takeoffId}/upload-plan`, { method: 'POST', body: formData });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Upload failed');
      }
      
      toast({ title: "PDF uploaded", description: "Plan has been attached to this takeoff." });
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId] });
    } catch (error: any) {
      toast({ title: "Upload failed", description: error.message || "Failed to upload PDF.", variant: "destructive" });
    } finally {
      setIsUploading(false);
      event.target.value = '';
    }
  };

  const handleGenerateScope = () => {
    if (!takeoff?.planFilePath) {
      toast({ title: "No PDF attached", description: "Please upload a PDF plan before generating a scope.", variant: "destructive" });
      return;
    }
    generateScopeMutation.mutate();
  };

  const handleViewScope = (scope: ScopeOfWorks) => {
    setSelectedScope(scope);
    setEditedScopeContent(scope.content || "");
    setIsEditingScope(false);
    setIsScopeDialogOpen(true);
  };

  const handleSaveScope = () => {
    if (selectedScope && editedScopeContent) {
      updateScopeMutation.mutate({ id: selectedScope.id, content: editedScopeContent });
    }
  };

  const handleCopyScope = () => {
    const content = selectedScope?.content || "";
    navigator.clipboard.writeText(content);
    toast({ title: "Copied", description: "Scope of works copied to clipboard." });
  };

  const handleDownloadScope = () => {
    if (!selectedScope) return;
    const content = selectedScope.content || "";
    const blob = new Blob([content], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selectedScope.name || "scope-of-works"}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleOpenMeasurementDialog = (measurement?: TakeoffMeasurement) => {
    if (measurement) {
      setEditingMeasurement(measurement);
      measurementForm.reset({
        name: measurement.name,
        measurementType: measurement.measurementType as "area" | "length" | "count",
        value: measurement.value,
        unit: measurement.unit,
        materialName: measurement.materialName || "",
        color: measurement.color || "#00B4D8",
        wasteFactor: measurement.wasteFactor || 1.1,
        heightMm: measurement.heightMm || 0,
      });
    } else {
      setEditingMeasurement(null);
      measurementForm.reset({
        name: "",
        measurementType: "area",
        value: 0,
        unit: "sqm",
        materialName: "",
        color: "#00B4D8",
        wasteFactor: 1.1,
        heightMm: 2400, // Default wall height 2.4m
      });
    }
    setIsMeasurementDialogOpen(true);
  };

  const handleSubmitMeasurement = (data: MeasurementFormData) => {
    const payload: Partial<InsertTakeoffMeasurement> = {
      name: data.name,
      measurementType: data.measurementType,
      value: data.value,
      unit: data.unit,
      materialName: data.materialName || null,
      color: data.color || "#00B4D8",
      wasteFactor: data.wasteFactor,
      materialQuantity: data.value * data.wasteFactor,
      heightMm: data.heightMm || null,
    };

    if (editingMeasurement) {
      updateMeasurementMutation.mutate({ id: editingMeasurement.id, data: payload });
    } else {
      addMeasurementMutation.mutate(payload);
    }
  };

  const handleCalibrationComplete = (line: { startX: number; startY: number; endX: number; endY: number }) => {
    setCalibrationLine(line);
    setIsCalibrationDialogOpen(true);
  };

  const handlePresetScaleApply = async (scaleRatio: number, paperSizeLabel: string, canvasDimensions: { width: number; height: number }) => {
    const paperSize = PAPER_SIZES.find(p => p.label === paperSizeLabel);
    if (!paperSize) {
      toast({ title: "Error", description: "Invalid paper size selected.", variant: "destructive" });
      return;
    }

    const pageId = currentPageData?.id;
    const calibrationPayload = {
      scaleRatio,
      unit: "mm" as const,
      paperSize: { label: paperSize.label, width: paperSize.width, height: paperSize.height },
      canvasDimensions,
    };
    
    if (!pageId && takeoffId) {
      createPageMutation.mutate({ pageNumber: currentPage }, {
        onSuccess: (newPage: TakeoffPage) => {
          calibratePageMutation.mutate({
            pageId: newPage.id,
            ...calibrationPayload,
          });
        },
      });
      return;
    }
    
    if (!pageId) {
      toast({ title: "Error", description: "Page not found.", variant: "destructive" });
      return;
    }

    calibratePageMutation.mutate({
      pageId,
      ...calibrationPayload,
    });
    
    toast({ title: "Scale Applied", description: `Applied 1:${scaleRatio} scale for ${paperSizeLabel} paper.` });
  };

  const handleSaveCalibration = () => {
    if (calibrationMode === "ratio") {
      const match = scaleRatioInput.match(/^1\s*[:=]\s*(\d+(?:\.\d+)?)$/);
      if (!match) {
        toast({ title: "Invalid Format", description: "Please enter a valid scale ratio (e.g., 1:100)", variant: "destructive" });
        return;
      }
      const scaleValue = parseFloat(match[1]);
      if (scaleValue <= 0) {
        toast({ title: "Invalid Scale", description: "Scale value must be greater than zero.", variant: "destructive" });
        return;
      }
      
      const pageId = currentPageData?.id;
      if (!pageId && takeoffId) {
        createPageMutation.mutate({ pageNumber: currentPage }, {
          onSuccess: (newPage: TakeoffPage) => {
            calibratePageMutation.mutate({
              pageId: newPage.id,
              scaleRatio: scaleValue,
              unit: "mm",
            });
          },
        });
        return;
      }
      if (!pageId) {
        toast({ title: "Error", description: "Page not found.", variant: "destructive" });
        return;
      }
      calibratePageMutation.mutate({
        pageId,
        scaleRatio: scaleValue,
        unit: "mm",
      });
      return;
    }
    
    if (!calibrationLine || !calibrationInputValue || !currentPageData?.id) {
      if (!currentPageData && takeoffId) {
        createPageMutation.mutate({ pageNumber: currentPage }, {
          onSuccess: (newPage: TakeoffPage) => {
            calibratePageMutation.mutate({
              pageId: newPage.id,
              realLength: parseFloat(calibrationInputValue),
              unit: calibrationUnit,
              calibrationLine: calibrationLine!,
            });
          },
        });
        return;
      }
      toast({ title: "Error", description: "Please enter a valid length and ensure page is created.", variant: "destructive" });
      return;
    }

    calibratePageMutation.mutate({
      pageId: currentPageData.id,
      realLength: parseFloat(calibrationInputValue),
      unit: calibrationUnit,
      calibrationLine,
    });
  };

  const handleMeasurementComplete = (data: { type: string; coordinates: any; pixelValue: number }) => {
    const pixelsPerUnit = currentPageData?.pixelsPerUnit;
    const unit = currentPageData?.scaleUnit || "mm";
    
    let measurementType: "area" | "length" | "count" = "area";
    let value = data.pixelValue;
    let measurementUnit = "sqm";
    
    const metersPerUnit: Record<string, number> = {
      'mm': 0.001, 'cm': 0.01, 'm': 1, 'inches': 0.0254, 'feet': 0.3048
    };
    
    if (data.type === "line") {
      measurementType = "length";
      measurementUnit = "m";
      if (pixelsPerUnit) {
        const lengthInCalibrationUnit = data.pixelValue / pixelsPerUnit;
        value = lengthInCalibrationUnit * (metersPerUnit[unit] || 1);
      }
    } else if (data.type === "rectangle" || data.type === "polygon") {
      measurementType = "area";
      measurementUnit = "sqm";
      if (pixelsPerUnit) {
        const areaInCalibrationUnit = data.pixelValue / (pixelsPerUnit * pixelsPerUnit);
        const conversionFactor = metersPerUnit[unit] || 1;
        value = areaInCalibrationUnit * (conversionFactor * conversionFactor);
      }
    } else if (data.type === "perimeter") {
      // Perimeter can be linear meters or wall area based on perimeterMode
      if (perimeterMode === "wall-area") {
        measurementType = "area";
        measurementUnit = "sqm";
        if (pixelsPerUnit) {
          const perimeterInCalibrationUnit = data.pixelValue / pixelsPerUnit;
          const perimeterInMeters = perimeterInCalibrationUnit * (metersPerUnit[unit] || 1);
          const height = parseFloat(ceilingHeight) || 2.4;
          value = perimeterInMeters * height; // Wall area = perimeter × ceiling height
        }
      } else {
        measurementType = "length";
        measurementUnit = "lm";
        if (pixelsPerUnit) {
          const perimeterInCalibrationUnit = data.pixelValue / pixelsPerUnit;
          value = perimeterInCalibrationUnit * (metersPerUnit[unit] || 1);
        }
      }
    } else if (data.type === "count") {
      measurementType = "count";
      measurementUnit = "each";
      value = 1;
    }

    const measurementCount = (measurements?.length || 0) + 1;
    const typeName = data.type === "perimeter" 
      ? (perimeterMode === "wall-area" ? "Wall Area" : "Perimeter")
      : (measurementType === "area" ? "Area" : measurementType === "length" ? "Length" : "Count");
    const defaultName = `${typeName} ${measurementCount}`;

    addMeasurementFromViewerMutation.mutate({
      name: defaultName,
      measurementType,
      value: Math.round(value * 100) / 100,
      unit: measurementUnit,
      coordinates: data.coordinates,
      pageId: currentPageData?.id,
      color: selectedColor,
    });
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    if (takeoffPages && !takeoffPages.find(p => p.pageNumber === page)) {
      createPageMutation.mutate({ pageNumber: page });
    }
  };

  const handleMeasurementSelect = (measurementId: number | null) => {
    setSelectedMeasurementId(measurementId);
  };

  if (takeoffLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!takeoff) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Takeoff not found</p>
        <Button variant="outline" onClick={onBack} data-testid="button-back-to-takeoffs">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Takeoffs
        </Button>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex-shrink-0 flex items-center justify-between gap-4 px-4 py-3 border-b bg-background/95 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={onBack} data-testid="button-back-to-takeoffs">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h2 className="text-lg font-semibold" data-testid="text-takeoff-name">{takeoff.name}</h2>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {currentPageData?.pixelsPerUnit ? (
                <Badge variant="default" className="text-xs">
                  Calibrated: {currentPageData.pixelsPerUnit.toFixed(1)} px/{currentPageData.scaleUnit || "mm"}
                </Badge>
              ) : (
                <Badge variant="outline" className="text-xs">Not Calibrated</Badge>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={handleGenerateScope}
            disabled={generateScopeMutation.isPending || !takeoff.planFilePath}
            data-testid="button-generate-scope"
          >
            {generateScopeMutation.isPending ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Analyzing...</>
            ) : (
              <><Sparkles className="h-4 w-4 mr-2" />Generate Scope</>
            )}
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={showAiPanel ? "default" : "ghost"}
                size="icon"
                onClick={() => setShowAiPanel(!showAiPanel)}
                data-testid="button-toggle-ai-panel"
              >
                <Brain className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>AI Analysis</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={showMeasurementsPanel ? "default" : "ghost"}
                size="icon"
                onClick={() => setShowMeasurementsPanel(!showMeasurementsPanel)}
                data-testid="button-toggle-measurements"
              >
                <Ruler className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Measurements Panel</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 flex flex-col overflow-hidden p-4 gap-4">
          <div className="flex items-center gap-1 flex-wrap flex-shrink-0">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="icon" variant={currentTool === "select" ? "default" : "ghost"} onClick={() => setCurrentTool("select")} data-testid="btn-tool-select">
                  <MousePointer className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Select & Pan (V)</TooltipContent>
            </Tooltip>

            <div className="h-4 w-px bg-border mx-1" />

            <Popover>
              <Tooltip>
                <TooltipTrigger asChild>
                  <PopoverTrigger asChild>
                    <Button 
                      size="icon" 
                      variant={currentTool === "calibrate" ? "default" : "ghost"} 
                      onClick={() => {
                        if (currentTool !== "calibrate") {
                          setCurrentTool("calibrate");
                        }
                      }}
                      data-testid="btn-tool-calibrate"
                    >
                      <Ruler className="h-4 w-4" />
                    </Button>
                  </PopoverTrigger>
                </TooltipTrigger>
                <TooltipContent>Scale Calibration (C)</TooltipContent>
              </Tooltip>
              <PopoverContent className="w-52 p-2" align="start">
                <div className="space-y-2">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="w-full justify-start"
                    onClick={() => {
                      setCurrentTool("calibrate");
                    }}
                    data-testid="btn-draw-calibration-line"
                  >
                    <Ruler className="h-4 w-4 mr-2" />
                    Draw calibration line
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="w-full justify-start"
                    onClick={() => {
                      setCalibrationMode("ratio");
                      setIsCalibrationDialogOpen(true);
                    }}
                    data-testid="btn-enter-scale-ratio"
                  >
                    <Scale className="h-4 w-4 mr-2" />
                    Enter scale (1:100)
                  </Button>
                </div>
              </PopoverContent>
            </Popover>

            <div className="h-4 w-px bg-border mx-1" />

            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="icon" variant={currentTool === "line" ? "default" : "ghost"} onClick={() => setCurrentTool("line")} data-testid="btn-tool-line">
                  <Minus className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Line / Length (L)</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="icon" variant={currentTool === "rectangle" ? "default" : "ghost"} onClick={() => setCurrentTool("rectangle")} data-testid="btn-tool-rectangle">
                  <Square className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Rectangle Area (R)</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="icon" variant={currentTool === "polygon" ? "default" : "ghost"} onClick={() => setCurrentTool("polygon")} data-testid="btn-tool-polygon">
                  <Hexagon className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Polygon Area (P)</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="icon" variant={currentTool === "count" ? "default" : "ghost"} onClick={() => setCurrentTool("count")} data-testid="btn-tool-count">
                  <Hash className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Point Count (N)</TooltipContent>
            </Tooltip>

            <Popover open={isPerimeterSettingsOpen} onOpenChange={setIsPerimeterSettingsOpen}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <PopoverTrigger asChild>
                    <Button 
                      size="icon" 
                      variant={currentTool === "perimeter" ? "default" : "ghost"} 
                      onClick={() => {
                        if (currentTool !== "perimeter") {
                          setCurrentTool("perimeter");
                        } else {
                          setIsPerimeterSettingsOpen(true);
                        }
                      }}
                      data-testid="btn-tool-perimeter"
                    >
                      <Fence className="h-4 w-4" />
                    </Button>
                  </PopoverTrigger>
                </TooltipTrigger>
                <TooltipContent>Perimeter / Wall Area (E)</TooltipContent>
              </Tooltip>
              <PopoverContent className="w-64 p-3" align="start">
                <div className="space-y-3">
                  <p className="text-sm font-medium">Perimeter Settings</p>
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">Measurement Output</Label>
                    <Select value={perimeterMode} onValueChange={(v: "linear" | "wall-area") => setPerimeterMode(v)}>
                      <SelectTrigger className="h-8" data-testid="select-perimeter-mode">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="linear">Linear Meters (lm)</SelectItem>
                        <SelectItem value="wall-area">Wall Area (m²)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {perimeterMode === "wall-area" && (
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">Ceiling Height (m)</Label>
                      <Input
                        type="number"
                        step="0.1"
                        value={ceilingHeight}
                        onChange={(e) => setCeilingHeight(e.target.value)}
                        className="h-8"
                        placeholder="e.g., 2.4"
                        data-testid="input-ceiling-height"
                      />
                      <p className="text-xs text-muted-foreground">
                        Wall area = perimeter × height
                      </p>
                    </div>
                  )}
                </div>
              </PopoverContent>
            </Popover>

            <div className="h-4 w-px bg-border mx-1" />

            <Popover>
              <Tooltip>
                <TooltipTrigger asChild>
                  <PopoverTrigger asChild>
                    <Button size="icon" variant="ghost" className="relative" data-testid="btn-color-picker">
                      <div 
                        className="h-5 w-5 rounded-sm border border-border" 
                        style={{ backgroundColor: selectedColor }}
                      />
                    </Button>
                  </PopoverTrigger>
                </TooltipTrigger>
                <TooltipContent>Measurement Color</TooltipContent>
              </Tooltip>
              <PopoverContent className="w-auto p-2" align="start">
                <div className="grid grid-cols-4 gap-1">
                  {MEASUREMENT_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`h-7 w-7 rounded-md border-2 transition-all hover:scale-110 ${selectedColor === color ? "border-foreground ring-2 ring-offset-2 ring-offset-background ring-foreground" : "border-transparent"}`}
                      style={{ backgroundColor: color }}
                      data-testid={`btn-select-color-${color}`}
                    />
                  ))}
                </div>
              </PopoverContent>
            </Popover>

            <div className="ml-4 px-3 py-1 bg-muted rounded-md text-xs text-muted-foreground">
              <span className="font-medium capitalize">{currentTool}</span>
              <span className="ml-2 opacity-70">
                {currentTool === "select" && "Click and drag to pan"}
                {currentTool === "calibrate" && "Draw a known dimension or enter scale ratio"}
                {currentTool === "line" && "Click and drag to measure length"}
                {currentTool === "rectangle" && "Click and drag for area"}
                {currentTool === "polygon" && "Click to add points, double-click to close"}
                {currentTool === "perimeter" && `Click to add points, double-click to finish`}
                {currentTool === "count" && "Click to add count points"}
              </span>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <Button variant="ghost" size="icon" onClick={() => setIsPlanSidebarOpen(!isPlanSidebarOpen)} data-testid="btn-toggle-plan-sidebar">
                <PanelLeft className="h-4 w-4" />
              </Button>
              {!pdfUrl && (
                <div className="relative">
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={handlePdfUpload}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                    disabled={isUploading}
                    data-testid="input-upload-pdf"
                  />
                  <Button variant="outline" size="sm" disabled={isUploading}>
                    {isUploading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Uploading...</> : <><Upload className="h-4 w-4 mr-2" />Upload PDF</>}
                  </Button>
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 flex gap-4 overflow-hidden">
            {isPlanSidebarOpen && (
              <div className="flex-shrink-0 w-40 overflow-hidden">
                <div className="border rounded-md p-2 bg-muted/30 h-full overflow-y-auto space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground px-2 py-1 uppercase tracking-wide">
                    Pages ({totalPages})
                  </p>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                    <div
                      key={pageNum}
                      onClick={() => handlePageChange(pageNum)}
                      className={`p-2 rounded-md cursor-pointer transition-all ${
                        currentPage === pageNum
                          ? "bg-primary/10 border border-primary/30"
                          : "bg-background border border-border hover:bg-muted/50"
                      }`}
                      data-testid={`btn-page-thumbnail-${pageNum}`}
                    >
                      <div className="aspect-[3/4] bg-muted flex items-center justify-center rounded-sm mb-2 text-xl font-bold text-muted-foreground">
                        {pageNum}
                      </div>
                      <p className="text-xs text-center font-medium">Page {pageNum}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex-1 border rounded-md overflow-hidden">
              {pdfUrl ? (
                <PdfMeasurementViewer
                  pdfUrl={pdfUrl}
                  currentPage={currentPage}
                  onPageChange={handlePageChange}
                  totalPages={totalPages}
                  onTotalPagesChange={handleTotalPagesChange}
                  pixelsPerUnit={currentPageData?.pixelsPerUnit || undefined}
                  scaleUnit={currentPageData?.scaleUnit || "mm"}
                  mode={currentTool}
                  measurements={measurements?.filter(m => m.pageId == null || m.pageId === currentPageData?.id) || []}
                  onCalibrationComplete={handleCalibrationComplete}
                  onMeasurementComplete={handleMeasurementComplete}
                  onMeasurementSelect={handleMeasurementSelect}
                  onMeasurementDelete={(id) => deleteMeasurementMutation.mutate(id)}
                  selectedMeasurementId={selectedMeasurementId}
                  onPresetScaleApply={handlePresetScaleApply}
                />
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
                  <FileText className="h-12 w-12 mb-4 opacity-50" />
                  <p className="text-sm mb-4">No PDF plan attached to this takeoff.</p>
                  <div className="relative">
                    <input type="file" accept="application/pdf" onChange={handlePdfUpload} className="absolute inset-0 opacity-0 cursor-pointer" disabled={isUploading} data-testid="input-upload-pdf-empty" />
                    <Button disabled={isUploading}>
                      {isUploading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Uploading...</> : <><Upload className="h-4 w-4 mr-2" />Upload PDF Plan</>}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {showAiPanel && (
          <div className="w-80 border-l flex flex-col overflow-hidden bg-background">
            <div className="flex-shrink-0 p-3 border-b flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-primary">AI Analysis</h3>
            </div>
            
            <ScrollArea className="flex-1">
              <div className="p-3 space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Plan Analysis</p>
                  <div className="p-3 rounded-md border bg-muted/30">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-sm font-medium">AI Status</span>
                      {takeoff?.aiAnalysisStatus === "completed" ? (
                        <Badge variant="default" className="text-xs"><CheckCircle2 className="h-3 w-3 mr-1" />Complete</Badge>
                      ) : takeoff?.aiAnalysisStatus === "processing" ? (
                        <Badge variant="secondary" className="text-xs"><Loader2 className="h-3 w-3 mr-1 animate-spin" />Processing</Badge>
                      ) : takeoff?.aiAnalysisStatus === "failed" ? (
                        <Badge variant="destructive" className="text-xs"><AlertCircle className="h-3 w-3 mr-1" />Failed</Badge>
                      ) : (
                        <Badge variant="outline" className="text-xs">Not Started</Badge>
                      )}
                    </div>
                    
                    {takeoff?.aiDetectedScale && (
                      <div className="text-sm mb-2">
                        <span className="text-muted-foreground">Detected Scale:</span>
                        <span className="ml-2 font-medium">{takeoff.aiDetectedScale}</span>
                      </div>
                    )}
                    
                    <Button
                      size="sm"
                      className="w-full"
                      onClick={() => triggerAiAnalysisMutation.mutate()}
                      disabled={triggerAiAnalysisMutation.isPending || !takeoff?.planFilePath || takeoff?.aiAnalysisStatus === "processing"}
                      data-testid="button-run-ai-analysis"
                    >
                      {triggerAiAnalysisMutation.isPending || takeoff?.aiAnalysisStatus === "processing" ? (
                        <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Analyzing...</>
                      ) : takeoff?.aiAnalysisStatus === "completed" ? (
                        <><RefreshCw className="h-4 w-4 mr-2" />Re-analyze</>
                      ) : (
                        <><Wand2 className="h-4 w-4 mr-2" />Analyze Plan</>
                      )}
                    </Button>
                  </div>
                </div>

                {takeoff?.aiMaterialList && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Detected Materials</p>
                    <div className="p-3 rounded-md border bg-muted/30">
                      <ul className="text-sm space-y-1">
                        {(takeoff.aiMaterialList as Array<{ category: string; itemType: string; description: string; estimatedArea?: number; confidence: number }>).map((material, idx) => (
                          <li key={idx} className="flex items-center gap-2">
                            <Check className="h-3 w-3 text-primary flex-shrink-0" />
                            <span>{material.description || `${material.category}: ${material.itemType}`}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Scope Generation</p>
                  <div className="p-3 rounded-md border bg-muted/30">
                    <p className="text-xs text-muted-foreground mb-2">
                      Generate a comprehensive scope of works from your measurements and detected materials.
                    </p>
                    <Button
                      size="sm"
                      className="w-full"
                      onClick={() => triggerScopeSynthesisMutation.mutate()}
                      disabled={triggerScopeSynthesisMutation.isPending || !measurements || measurements.length === 0}
                      data-testid="button-generate-ai-scope"
                    >
                      {triggerScopeSynthesisMutation.isPending ? (
                        <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Generating...</>
                      ) : (
                        <><Sparkles className="h-4 w-4 mr-2" />Generate Scope</>
                      )}
                    </Button>
                  </div>
                </div>

                {aiJobs && aiJobs.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Recent AI Jobs</p>
                    <div className="space-y-2">
                      {aiJobs.slice(0, 5).map((job) => (
                        <div key={job.id} className="p-2 rounded-md border bg-muted/20">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-xs font-medium capitalize">{job.jobType.replace("-", " ")}</span>
                            {job.status === "completed" ? (
                              <Badge variant="default" className="text-xs"><CheckCircle2 className="h-2.5 w-2.5 mr-1" />Done</Badge>
                            ) : job.status === "processing" ? (
                              <Badge variant="secondary" className="text-xs"><Loader2 className="h-2.5 w-2.5 mr-1 animate-spin" />{job.progress}%</Badge>
                            ) : job.status === "failed" ? (
                              <Badge variant="destructive" className="text-xs"><AlertCircle className="h-2.5 w-2.5 mr-1" />Failed</Badge>
                            ) : (
                              <Badge variant="outline" className="text-xs">Pending</Badge>
                            )}
                          </div>
                          {job.error && (
                            <p className="text-xs text-destructive truncate">{job.error}</p>
                          )}
                          <p className="text-xs text-muted-foreground">{formatDate(job.createdAt)}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        )}

        {showMeasurementsPanel && (
          <div className="w-80 border-l flex flex-col overflow-hidden bg-background">
            <div className="flex-shrink-0 p-3 border-b flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-primary">Measurements</h3>
              <Button size="sm" onClick={() => handleOpenMeasurementDialog()} data-testid="button-add-measurement">
                <Plus className="h-4 w-4 mr-1" />Add
              </Button>
            </div>
            
            <div className="flex-shrink-0 grid grid-cols-3 gap-2 p-3 border-b text-center">
              <div>
                <p className="text-xs text-muted-foreground">Area</p>
                <p className="text-sm font-bold">{formatNumber(summaryTotals.totalArea)} sqm</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Length</p>
                <p className="text-sm font-bold">{formatNumber(summaryTotals.totalLength)} m</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Count</p>
                <p className="text-sm font-bold">{formatNumber(summaryTotals.totalCount, 0)}</p>
              </div>
            </div>

            <ScrollArea className="flex-1">
              <div className="p-3 space-y-2">
                {measurementsLoading ? (
                  <div className="space-y-2">
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                  </div>
                ) : !measurements || measurements.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground text-sm">
                    No measurements yet. Use the tools above to add measurements from the PDF.
                  </div>
                ) : (
                  measurements.map((measurement) => (
                    <div
                      key={measurement.id}
                      className={`rounded-md border cursor-pointer transition-all ${
                        selectedMeasurementId === measurement.id
                          ? "border-primary bg-primary/5"
                          : "hover:bg-muted/50"
                      }`}
                      onClick={() => handleMeasurementSelect(measurement.id)}
                      data-testid={`measurement-item-${measurement.id}`}
                    >
                      <div className="p-3">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <p className="font-medium text-sm truncate">{measurement.name}</p>
                          <div className="flex items-center gap-1">
                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); handleOpenMeasurementDialog(measurement); }}>
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); setDeletingMeasurement(measurement); }}>
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1">
                            <Badge variant={getMeasurementTypeBadgeVariant(measurement.measurementType)} className="text-xs">
                              {getMeasurementTypeLabel(measurement.measurementType)}
                            </Badge>
                            {measurement.heightMm && measurement.heightMm > 0 && (
                              <Badge variant="outline" className="text-xs">
                                H: {(measurement.heightMm / 1000).toFixed(1)}m
                              </Badge>
                            )}
                          </div>
                          <span className="text-sm font-medium">
                            {formatNumber(measurement.value)} {measurement.unit}
                          </span>
                        </div>
                      </div>
                      
                      {selectedMeasurementId === measurement.id && (
                        <div 
                          className="px-3 pb-3 pt-2 border-t border-primary/20 space-y-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">Name</Label>
                            <Input
                              type="text"
                              defaultValue={measurement.name}
                              onBlur={(e) => {
                                const newName = e.target.value.trim();
                                if (newName && newName !== measurement.name) {
                                  updateMeasurementMutation.mutate({
                                    id: measurement.id,
                                    data: { name: newName }
                                  });
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  (e.target as HTMLInputElement).blur();
                                }
                              }}
                              className="h-8 text-sm"
                              data-testid={`input-measurement-name-${measurement.id}`}
                            />
                          </div>
                          {(measurement.measurementType === "length" || measurement.measurementType === "perimeter") && (
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <Label className="text-xs text-muted-foreground">Height</Label>
                                <Input
                                  type="number"
                                  step="0.1"
                                  placeholder="2.4"
                                  defaultValue={measurement.heightMm ? (measurement.heightMm / 1000).toFixed(2) : ""}
                                  onBlur={(e) => {
                                    const newHeightM = e.target.value ? parseFloat(e.target.value) : null;
                                    const newHeightMm = newHeightM ? Math.round(newHeightM * 1000) : null;
                                    if (newHeightMm !== measurement.heightMm) {
                                      updateMeasurementMutation.mutate({
                                        id: measurement.id,
                                        data: { heightMm: newHeightMm }
                                      });
                                    }
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      (e.target as HTMLInputElement).blur();
                                    }
                                  }}
                                  className="h-8 w-20 text-sm"
                                  data-testid={`input-wall-height-${measurement.id}`}
                                />
                                <span className="text-xs text-muted-foreground">m</span>
                              </div>
                              {measurement.heightMm && measurement.heightMm > 0 && (
                                <p className="text-xs text-muted-foreground">
                                  Wall Area: {formatNumber(measurement.value * (measurement.heightMm / 1000))} m²
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>

            {scopes && scopes.length > 0 && (
              <div className="flex-shrink-0 p-3 border-t">
                <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">Scope Documents</p>
                <div className="space-y-2">
                  {scopes.map((scope) => (
                    <div
                      key={scope.id}
                      className="p-2 border rounded-md hover-elevate cursor-pointer flex items-center gap-2"
                      onClick={() => handleViewScope(scope)}
                      data-testid={`scope-item-${scope.id}`}
                    >
                      <FileText className="h-4 w-4 text-muted-foreground" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium truncate">{scope.name}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(scope.generatedAt)}</p>
                      </div>
                      <Eye className="h-3 w-3 text-muted-foreground" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <Dialog open={isMeasurementDialogOpen} onOpenChange={setIsMeasurementDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingMeasurement ? "Edit Measurement" : "Add Measurement"}</DialogTitle>
          </DialogHeader>
          <Form {...measurementForm}>
            <form onSubmit={measurementForm.handleSubmit(handleSubmitMeasurement)} className="space-y-4">
              <FormField control={measurementForm.control} name="name" render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl><Input placeholder="e.g., Living Room Ceiling" {...field} data-testid="input-measurement-name" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <div className="grid grid-cols-2 gap-4">
                <FormField control={measurementForm.control} name="measurementType" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {MEASUREMENT_TYPES.map((type) => (<SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={measurementForm.control} name="unit" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unit</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select unit" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {UNITS.map((unit) => (<SelectItem key={unit.value} value={unit.value}>{unit.label}</SelectItem>))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <FormField control={measurementForm.control} name="value" render={({ field }) => (
                <FormItem>
                  <FormLabel>Value</FormLabel>
                  <FormControl><Input type="number" step="0.01" placeholder="0.00" {...field} data-testid="input-measurement-value" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={measurementForm.control} name="materialName" render={({ field }) => (
                <FormItem>
                  <FormLabel>Material Name (optional)</FormLabel>
                  <FormControl><Input placeholder="e.g., 13mm Standard Plasterboard" {...field} data-testid="input-measurement-material" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={measurementForm.control} name="color" render={({ field }) => (
                <FormItem>
                  <FormLabel>Measurement Color</FormLabel>
                  <FormControl>
                    <div className="flex items-center gap-2 flex-wrap">
                      {MEASUREMENT_COLORS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => field.onChange(color)}
                          className={`h-8 w-8 rounded-md border-2 transition-all ${field.value === color ? "border-foreground scale-110" : "border-transparent"}`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={measurementForm.control} name="wasteFactor" render={({ field }) => (
                <FormItem>
                  <FormLabel>Waste Factor (1.1 = 10% waste)</FormLabel>
                  <FormControl><Input type="number" step="0.05" placeholder="1.1" {...field} data-testid="input-measurement-waste" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              {(measurementForm.watch("measurementType") === "length" || measurementForm.watch("unit") === "lm") && (
                <FormField control={measurementForm.control} name="heightMm" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Wall Height (mm) - for perimeter measurements</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        step="100" 
                        placeholder="2400" 
                        {...field} 
                        data-testid="input-measurement-wall-height" 
                      />
                    </FormControl>
                    <p className="text-xs text-muted-foreground">
                      Enter wall height in mm to calculate wall area (perimeter × height)
                    </p>
                    <FormMessage />
                  </FormItem>
                )} />
              )}

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsMeasurementDialogOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={addMeasurementMutation.isPending || updateMeasurementMutation.isPending}>
                  {(addMeasurementMutation.isPending || updateMeasurementMutation.isPending) && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {editingMeasurement ? "Update" : "Add"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingMeasurement} onOpenChange={() => setDeletingMeasurement(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Measurement</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingMeasurement?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deletingMeasurement && deleteMeasurementMutation.mutate(deletingMeasurement.id)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={isCalibrationDialogOpen} onOpenChange={setIsCalibrationDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Calibrate Scale</DialogTitle>
            <DialogDescription>
              Set the scale for accurate measurements on this page.
            </DialogDescription>
          </DialogHeader>
          <Tabs value={calibrationMode} onValueChange={(v) => setCalibrationMode(v as "line" | "ratio")} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="line" data-testid="tab-calibration-line">Draw Line</TabsTrigger>
              <TabsTrigger value="ratio" data-testid="tab-calibration-ratio">Enter Scale</TabsTrigger>
            </TabsList>
            <TabsContent value="line" className="space-y-4 mt-4">
              {calibrationLine ? (
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Label>Length of drawn line</Label>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="e.g., 1000"
                      value={calibrationInputValue}
                      onChange={(e) => setCalibrationInputValue(e.target.value)}
                      data-testid="input-calibration-length"
                    />
                  </div>
                  <div className="w-24">
                    <Label>Unit</Label>
                    <Select value={calibrationUnit} onValueChange={setCalibrationUnit}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {SCALE_UNITS.map((unit) => (<SelectItem key={unit.value} value={unit.value}>{unit.label}</SelectItem>))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              ) : (
                <div className="text-center py-4 text-muted-foreground">
                  <Ruler className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">Use the calibration tool to draw a line on a known dimension first.</p>
                </div>
              )}
            </TabsContent>
            <TabsContent value="ratio" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Scale Ratio</Label>
                <Input
                  type="text"
                  placeholder="e.g., 1:100, 1:50, 1:200"
                  value={scaleRatioInput}
                  onChange={(e) => setScaleRatioInput(e.target.value)}
                  data-testid="input-scale-ratio"
                />
              </div>
              <div className="grid grid-cols-4 gap-2">
                {["1:50", "1:100", "1:200", "1:500"].map((ratio) => (
                  <Button
                    key={ratio}
                    variant={scaleRatioInput === ratio ? "default" : "outline"}
                    size="sm"
                    onClick={() => setScaleRatioInput(ratio)}
                    data-testid={`btn-scale-${ratio.replace(":", "-")}`}
                  >
                    {ratio}
                  </Button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground bg-muted/50 p-2 rounded">
                For best accuracy, draw a calibration line on a known dimension. Scale ratio uses standard PDF rendering assumptions.
              </p>
            </TabsContent>
          </Tabs>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setIsCalibrationDialogOpen(false); setCalibrationLine(null); setScaleRatioInput(""); }}>Cancel</Button>
            <Button 
              onClick={handleSaveCalibration} 
              disabled={(calibrationMode === "line" && (!calibrationInputValue || !calibrationLine)) || (calibrationMode === "ratio" && !scaleRatioInput) || calibratePageMutation.isPending}
              data-testid="btn-save-calibration"
            >
              {calibratePageMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save Calibration
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isScopeDialogOpen} onOpenChange={setIsScopeDialogOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <div className="flex items-center justify-between gap-4">
              <DialogTitle>{selectedScope?.name || "Scope of Works"}</DialogTitle>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="icon" onClick={handleCopyScope}><Copy className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" onClick={handleDownloadScope}><Download className="h-4 w-4" /></Button>
                {!isEditingScope && (
                  <Button variant="ghost" size="icon" onClick={() => setIsEditingScope(true)}><Pencil className="h-4 w-4" /></Button>
                )}
              </div>
            </div>
          </DialogHeader>
          <ScrollArea className="flex-1 mt-4">
            {isEditingScope ? (
              <Textarea
                value={editedScopeContent}
                onChange={(e) => setEditedScopeContent(e.target.value)}
                className="min-h-[400px] font-mono text-sm"
              />
            ) : (
              <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap">
                {selectedScope?.content || "No content"}
              </div>
            )}
          </ScrollArea>
          {isEditingScope && (
            <DialogFooter className="mt-4">
              <Button variant="outline" onClick={() => { setIsEditingScope(false); setEditedScopeContent(selectedScope?.content || ""); }}>Cancel</Button>
              <Button onClick={handleSaveScope} disabled={updateScopeMutation.isPending}>
                {updateScopeMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Save Changes
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
