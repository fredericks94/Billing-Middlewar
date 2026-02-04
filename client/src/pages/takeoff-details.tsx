import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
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
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { ToolMode } from "@/components/PdfMeasurementViewer";
import PdfMeasurementViewer, { MEASUREMENT_COLORS } from "@/components/PdfMeasurementViewer";
import { TakeoffItemTree } from "@/components/TakeoffItemTree";
import { Switch } from "@/components/ui/switch";
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  Check,
  Ruler,
  Briefcase,
  FileText,
  Calendar,
  Scale,
  Package,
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
  Undo2,
  CheckCircle2,
  AlertCircle,
  XCircle,
  EyeOff
} from "lucide-react";
import type { Takeoff, TakeoffMeasurement, InsertTakeoffMeasurement, Quote, TakeoffPage, ScopeOfWorks, TakeoffWorkspaceItem } from "@shared/schema";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
});

type MeasurementFormData = z.infer<typeof measurementFormSchema>;

const editTakeoffFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  notes: z.string().optional(),
  scaleRatio: z.coerce.number().optional(),
  scaleUnit: z.string().optional(),
});

type EditTakeoffFormData = z.infer<typeof editTakeoffFormSchema>;

function getStatusBadgeVariant(status: string): "default" | "secondary" | "outline" {
  switch (status) {
    case "completed":
      return "default";
    case "in_progress":
      return "secondary";
    default:
      return "outline";
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "in_progress":
      return "In Progress";
    case "completed":
      return "Completed";
    default:
      return status;
  }
}

function getMeasurementTypeBadgeVariant(type: string): "default" | "secondary" | "outline" {
  switch (type) {
    case "area":
      return "default";
    case "length":
      return "secondary";
    case "count":
      return "outline";
    default:
      return "outline";
  }
}

function getMeasurementTypeLabel(type: string): string {
  switch (type) {
    case "area":
      return "Area";
    case "length":
      return "Length";
    case "count":
      return "Count";
    default:
      return type;
  }
}

function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "-";
  const d = new Date(date);
  return d.toLocaleDateString("en-AU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatNumber(value: number | null | undefined, decimals: number = 2): string {
  if (value == null) return "-";
  return value.toFixed(decimals);
}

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

interface TakeoffWithMeasurements extends Takeoff {
  measurements?: TakeoffMeasurement[];
}

export default function TakeoffDetailsPage() {
  const { toast } = useToast();
  const params = useParams<{ id: string }>();
  const takeoffId = params.id ? parseInt(params.id) : null;

  const [isMeasurementDialogOpen, setIsMeasurementDialogOpen] = useState(false);
  const [editingMeasurement, setEditingMeasurement] = useState<TakeoffMeasurement | null>(null);
  const [deletingMeasurement, setDeletingMeasurement] = useState<TakeoffMeasurement | null>(null);
  const [isEditTakeoffDialogOpen, setIsEditTakeoffDialogOpen] = useState(false);
  const [linkingMeasurement, setLinkingMeasurement] = useState<TakeoffMeasurement | null>(null);

  // PDF Viewer state
  const [currentTool, setCurrentTool] = useState<ToolMode>("select");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedMeasurementId, setSelectedMeasurementId] = useState<number | null>(null);
  const [isCalibrationDialogOpen, setIsCalibrationDialogOpen] = useState(false);
  const [calibrationLine, setCalibrationLine] = useState<{ startX: number; startY: number; endX: number; endY: number } | null>(null);
  const [calibrationInputValue, setCalibrationInputValue] = useState("");
  const [calibrationUnit, setCalibrationUnit] = useState("mm");
  const [wallHeight, setWallHeight] = useState(2400);

  // Scope of Works state
  const [isScopeDialogOpen, setIsScopeDialogOpen] = useState(false);
  const [selectedScope, setSelectedScope] = useState<ScopeOfWorks | null>(null);
  const [editedScopeContent, setEditedScopeContent] = useState("");
  const [isEditingScope, setIsEditingScope] = useState(false);

  // PDF Upload state
  const [isUploading, setIsUploading] = useState(false);

  // Plan sidebar state
  const [isPlanSidebarOpen, setIsPlanSidebarOpen] = useState(true);
  // JobTread Items panel (Beta)
  const [isJobTreadPanelOpen, setIsJobTreadPanelOpen] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("jobtread-panel-open") === "true";
    }
    return false;
  });
  const [selectedTakeoffItemId, setSelectedTakeoffItemId] = useState<number | null>(null);

  // Persist JobTread panel toggle to localStorage
  useEffect(() => {
    localStorage.setItem("jobtread-panel-open", String(isJobTreadPanelOpen));
  }, [isJobTreadPanelOpen]);

  // Auto-link state
  const [showLinkedLegacy, setShowLinkedLegacy] = useState(false);
  const [lastAutoLinkBatchId, setLastAutoLinkBatchId] = useState<string | null>(null);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [autoLinkNeedsReview, setAutoLinkNeedsReview] = useState<any[]>([]);
  const [reviewSelections, setReviewSelections] = useState<Record<number, number>>({});

  const { data: takeoff, isLoading: takeoffLoading } = useQuery<TakeoffWithMeasurements>({
    queryKey: ["/api/takeoffs", takeoffId],
    enabled: takeoffId !== null && !isNaN(takeoffId),
  });

  // V2: Fetch takeoff items for the items panel and PDF viewer
  const { data: takeoffItems = [] } = useQuery<TakeoffWorkspaceItem[]>({
    queryKey: ["/api/takeoffs", takeoffId, "items"],
    queryFn: async () => {
      const res = await fetch(`/api/takeoffs/${takeoffId}/items`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: isJobTreadPanelOpen && takeoffId !== null && !isNaN(takeoffId),
  });

  const { data: measurements, isLoading: measurementsLoading } = useQuery<TakeoffMeasurement[]>({
    queryKey: ["/api/takeoffs", takeoffId, "measurements"],
    enabled: takeoffId !== null && !isNaN(takeoffId),
  });

  const { data: linkedQuote } = useQuery<Quote>({
    queryKey: ["/api/quotes", takeoff?.quoteId],
    enabled: !!takeoff?.quoteId,
  });

  // Fetch takeoff pages for PDF
  const { data: takeoffPages, isLoading: pagesLoading } = useQuery<TakeoffPage[]>({
    queryKey: ["/api/takeoffs", takeoffId, "pages"],
    enabled: takeoffId !== null && !isNaN(takeoffId),
  });

  // Fetch scope of works for takeoff
  const { data: scopes, isLoading: scopesLoading } = useQuery<ScopeOfWorks[]>({
    queryKey: ["/api/takeoffs", takeoffId, "scopes"],
    enabled: takeoffId !== null && !isNaN(takeoffId),
  });

  // Fetch signed URL for PDF plan
  const { data: planUrlData, isLoading: planUrlLoading } = useQuery<{ url: string }>({
    queryKey: ["/api/takeoffs", takeoffId, "plan-url"],
    enabled: takeoffId !== null && !isNaN(takeoffId) && !!takeoff?.planFilePath,
    staleTime: 1000 * 60 * 30, // Cache for 30 minutes (URL expires in 1 hour)
    refetchOnWindowFocus: false,
  });

  // Auto-link: Fetch measurement links
  interface MeasurementLink {
    id: number;
    takeoffId: number;
    takeoffMeasurementId: number;
    takeoffItemId: number;
    takeoffShapeId: number | null;
    confidence: string;
    matchReason: string;
    batchId: string;
    createdAt: string;
  }
  const { data: measurementLinks = [] } = useQuery<MeasurementLink[]>({
    queryKey: ["/api/takeoffs", takeoffId, "measurement-links"],
    enabled: takeoffId !== null && !isNaN(takeoffId) && isJobTreadPanelOpen,
  });

  // Map of measurementId -> link status
  const measurementLinkMap = useMemo(() => {
    const map = new Map<number, MeasurementLink>();
    for (const link of measurementLinks) {
      map.set(link.takeoffMeasurementId, link);
    }
    return map;
  }, [measurementLinks]);

  // Filter measurements based on showLinkedLegacy toggle
  const displayedMeasurements = useMemo(() => {
    if (!measurements) return [];
    if (showLinkedLegacy) return measurements;
    return measurements.filter(m => !measurementLinkMap.has(m.id));
  }, [measurements, measurementLinkMap, showLinkedLegacy]);

  // Current page data
  const currentPageData = useMemo(() => {
    if (!takeoffPages || takeoffPages.length === 0) return null;
    return takeoffPages.find(p => p.pageNumber === currentPage) || null;
  }, [takeoffPages, currentPage]);

  // Get PDF URL from signed URL response
  const pdfUrl = planUrlData?.url || null;

  // Keyboard shortcuts for tool selection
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
    },
  });

  const editTakeoffForm = useForm<EditTakeoffFormData>({
    resolver: zodResolver(editTakeoffFormSchema),
    defaultValues: {
      name: "",
      notes: "",
      scaleRatio: undefined,
      scaleUnit: "mm",
    },
  });

  const watchedValue = measurementForm.watch("value");
  const watchedWasteFactor = measurementForm.watch("wasteFactor");
  const calculatedMaterialQuantity = useMemo(() => {
    return (watchedValue || 0) * (watchedWasteFactor || 1);
  }, [watchedValue, watchedWasteFactor]);

  const summaryTotals = useMemo(() => {
    if (!measurements || measurements.length === 0) {
      return { totalArea: 0, totalLength: 0, totalCount: 0 };
    }
    const totalArea = measurements
      .filter(m => m.measurementType === "area")
      .reduce((sum, m) => sum + (m.value || 0), 0);
    const totalLength = measurements
      .filter(m => m.measurementType === "length")
      .reduce((sum, m) => sum + (m.value || 0), 0);
    const totalCount = measurements
      .filter(m => m.measurementType === "count")
      .reduce((sum, m) => sum + (m.value || 0), 0);
    return { totalArea, totalLength, totalCount };
  }, [measurements]);

  const markAsCompleteMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("PATCH", `/api/takeoffs/${takeoffId}`, { status: "completed" });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId] });
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs"] });
      toast({ title: "Takeoff completed", description: "Takeoff has been marked as complete." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to update takeoff.", variant: "destructive" });
    },
  });

  const updateTakeoffMutation = useMutation({
    mutationFn: async (data: Partial<EditTakeoffFormData>) => {
      const response = await apiRequest("PATCH", `/api/takeoffs/${takeoffId}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId] });
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs"] });
      setIsEditTakeoffDialogOpen(false);
      toast({ title: "Takeoff updated", description: "Takeoff information has been updated." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to update takeoff.", variant: "destructive" });
    },
  });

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

  // Calibrate page mutation
  const calibratePageMutation = useMutation({
    mutationFn: async ({ pageId, realLength, unit, calibrationLine }: { 
      pageId: number; 
      realLength: number; 
      unit: string;
      calibrationLine: { startX: number; startY: number; endX: number; endY: number };
    }) => {
      const response = await apiRequest("POST", `/api/takeoff-pages/${pageId}/calibrate`, {
        realLength,
        unit,
        calibrationLine,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "pages"] });
      setIsCalibrationDialogOpen(false);
      setCalibrationLine(null);
      setCalibrationInputValue("");
      setCurrentTool("select");
      toast({ title: "Calibration saved", description: "Page scale has been calibrated." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to calibrate page.", variant: "destructive" });
    },
  });

  // Create page mutation (for PDF pages)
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

  // Add measurement from PDF viewer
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

  // Generate Scope of Works mutation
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

  // Update Scope of Works mutation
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

  // Import scope items to quote mutation
  const importToQuoteMutation = useMutation({
    mutationFn: async ({ scopeId, quoteId }: { scopeId: number; quoteId: number }) => {
      const response = await apiRequest("POST", `/api/scope-of-works/${scopeId}/generate-quote-items`, { quoteId });
      return response.json();
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes", variables.quoteId] });
      queryClient.invalidateQueries({ queryKey: ["/api/quotes", variables.quoteId, "items"] });
      toast({ title: "Items imported", description: data.message || "Scope items added to quote." });
      setIsScopeDialogOpen(false);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to import items.", variant: "destructive" });
    },
  });

  // Create draft PO from scope mutation
  const createDraftPOMutation = useMutation({
    mutationFn: async ({ scopeId, jobId }: { scopeId: number; jobId: string }) => {
      const response = await apiRequest("POST", `/api/scope-of-works/${scopeId}/create-draft-po`, { jobId });
      return response.json();
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/purchase-orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/purchase-orders", "job", variables.jobId] });
      toast({ title: "PO created", description: data.message || "Draft purchase order created." });
      setIsScopeDialogOpen(false);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to create draft PO.", variant: "destructive" });
    },
  });

  // Auto-link mutations
  const autoLinkMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/takeoffs/${takeoffId}/auto-link`);
      return response.json();
    },
    onSuccess: (data) => {
      setLastAutoLinkBatchId(data.batchId);
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "measurement-links"] });
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "items"] });
      if (data.needsReviewItems && data.needsReviewItems.length > 0) {
        setAutoLinkNeedsReview(data.needsReviewItems);
        setReviewDialogOpen(true);
      }
      toast({ 
        title: "Auto-link complete", 
        description: `Linked ${data.highConfidenceLinked} measurements. ${data.needsReview} need review.` 
      });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to auto-link.", variant: "destructive" });
    },
  });

  const manualLinkMutation = useMutation({
    mutationFn: async (links: { measurementId: number; itemId: number }[]) => {
      const response = await apiRequest("POST", `/api/takeoffs/${takeoffId}/link-measurements`, { links });
      return response.json();
    },
    onSuccess: (data) => {
      setLastAutoLinkBatchId(data.batchId);
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "measurement-links"] });
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "items"] });
      setReviewDialogOpen(false);
      setReviewSelections({});
      const successCount = data.results.filter((r: any) => r.success).length;
      toast({ title: "Linked", description: `Successfully linked ${successCount} measurements.` });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to link.", variant: "destructive" });
    },
  });

  const undoAutoLinkMutation = useMutation({
    mutationFn: async (batchId: string) => {
      const response = await apiRequest("POST", `/api/takeoffs/${takeoffId}/undo-auto-link`, { batchId });
      return response.json();
    },
    onSuccess: (data) => {
      setLastAutoLinkBatchId(null);
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "measurement-links"] });
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "items"] });
      toast({ title: "Undo complete", description: `Removed ${data.removedLinks} links and ${data.removedShapes} shapes.` });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to undo.", variant: "destructive" });
    },
  });

  const handleReviewAndLink = () => {
    const links = Object.entries(reviewSelections)
      .filter(([_, itemId]) => itemId > 0)
      .map(([measurementId, itemId]) => ({ measurementId: parseInt(measurementId), itemId }));
    if (links.length > 0) {
      manualLinkMutation.mutate(links);
    } else {
      setReviewDialogOpen(false);
    }
  };

  // Handler for PDF upload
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
      const response = await fetch(`/api/takeoffs/${takeoffId}/upload-plan`, {
        method: 'POST',
        body: formData,
      });
      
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

  // Handlers for scope of works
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

  const handleLinkMeasurement = (measurement: TakeoffMeasurement) => {
    setLinkingMeasurement(measurement);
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
      });
    }
    setIsMeasurementDialogOpen(true);
  };

  const handleOpenEditTakeoffDialog = () => {
    if (takeoff) {
      editTakeoffForm.reset({
        name: takeoff.name,
        notes: takeoff.notes || "",
        scaleRatio: takeoff.scaleRatio || undefined,
        scaleUnit: takeoff.scaleUnit || "mm",
      });
    }
    setIsEditTakeoffDialogOpen(true);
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
    };

    if (editingMeasurement) {
      updateMeasurementMutation.mutate({ id: editingMeasurement.id, data: payload });
    } else {
      addMeasurementMutation.mutate(payload);
    }
  };

  const handleSubmitEditTakeoff = (data: EditTakeoffFormData) => {
    updateTakeoffMutation.mutate(data);
  };

  // PDF Viewer handlers
  const handleCalibrationComplete = (line: { startX: number; startY: number; endX: number; endY: number }) => {
    setCalibrationLine(line);
    setIsCalibrationDialogOpen(true);
  };

  const handlePresetScaleApply = async (scaleRatio: number, paperSize: string) => {
    const paper = { A0: { w: 1189, h: 841 }, A1: { w: 841, h: 594 }, A2: { w: 594, h: 420 }, A3: { w: 420, h: 297 }, A4: { w: 297, h: 210 } }[paperSize];
    if (!paper || !currentPageData?.id) {
      toast({ title: "Error", description: "Cannot apply preset scale without a page", variant: "destructive" });
      return;
    }
    const pixelsPerUnit = 1 / scaleRatio;
    try {
      await apiRequest("POST", `/api/takeoffs/${takeoffId}/pages/${currentPageData.id}/calibrate-preset`, {
        pixelsPerUnit,
        scaleUnit: "mm",
        scaleRatio,
        paperSize,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "pages"] });
      toast({ title: "Scale Applied", description: `Applied ${scaleRatio}:1 scale on ${paperSize} paper` });
    } catch {
      toast({ title: "Error", description: "Failed to apply preset scale", variant: "destructive" });
    }
  };

  const handleSaveCalibration = () => {
    if (!calibrationLine || !calibrationInputValue || !currentPageData?.id) {
      // If no page exists yet, create one first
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
    
    // Conversion factors to convert calibration units to meters (for length) and sqm (for area)
    const metersPerUnit: Record<string, number> = {
      'mm': 0.001,
      'cm': 0.01,
      'm': 1,
      'inches': 0.0254,
      'feet': 0.3048
    };
    
    if (data.type === "line") {
      measurementType = "length";
      measurementUnit = "m";
      if (pixelsPerUnit) {
        // pixelValue / pixelsPerUnit = length in calibration unit
        const lengthInCalibrationUnit = data.pixelValue / pixelsPerUnit;
        // Convert to meters for storage
        value = lengthInCalibrationUnit * (metersPerUnit[unit] || 1);
      }
    } else if (data.type === "rectangle" || data.type === "polygon") {
      measurementType = "area";
      measurementUnit = "sqm";
      if (pixelsPerUnit) {
        // pixelValue / pixelsPerUnit² = area in calibration unit squared
        const areaInCalibrationUnit = data.pixelValue / (pixelsPerUnit * pixelsPerUnit);
        // Convert to square meters for storage
        const conversionFactor = metersPerUnit[unit] || 1;
        value = areaInCalibrationUnit * (conversionFactor * conversionFactor);
      }
    } else if (data.type === "count") {
      measurementType = "count";
      measurementUnit = "each";
      value = 1;
    }

    // Generate a default name based on count of measurements
    const measurementCount = (measurements?.length || 0) + 1;
    const defaultName = `${measurementType === "area" ? "Area" : measurementType === "length" ? "Length" : "Count"} ${measurementCount}`;

    addMeasurementFromViewerMutation.mutate({
      name: defaultName,
      measurementType,
      value: Math.round(value * 100) / 100, // Round to 2 decimal places
      unit: measurementUnit,
      coordinates: data.coordinates,
      pageId: currentPageData?.id,
      color: MEASUREMENT_COLORS[0],
    });
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    // Ensure page exists in database
    if (takeoffPages && !takeoffPages.find(p => p.pageNumber === page)) {
      createPageMutation.mutate({ pageNumber: page });
    }
  };

  const handleMeasurementSelect = (measurementId: number | null) => {
    setSelectedMeasurementId(measurementId);
  };

  if (takeoffLoading) {
    return (
      <div className="p-6 max-w-7xl mx-auto space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!takeoff) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="text-center py-12">
          <p className="text-muted-foreground">Takeoff not found</p>
          <Link href="/takeoffs">
            <Button variant="outline" className="mt-4" data-testid="link-back-to-takeoffs">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Takeoffs
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/takeoffs">
            <Button variant="ghost" size="icon" data-testid="button-back">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-semibold" data-testid="text-takeoff-name">{takeoff.name}</h1>
            <Badge 
              variant={getStatusBadgeVariant(takeoff.status)} 
              className="mt-1"
              data-testid="badge-status"
            >
              {getStatusLabel(takeoff.status)}
            </Badge>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            onClick={handleGenerateScope}
            disabled={generateScopeMutation.isPending || !takeoff.planFilePath}
            data-testid="button-generate-scope"
          >
            {generateScopeMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Analyzing plans with AI...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                Generate Scope of Works
              </>
            )}
          </Button>
          {takeoff.status === "in_progress" && (
            <Button
              onClick={() => markAsCompleteMutation.mutate()}
              disabled={markAsCompleteMutation.isPending}
              data-testid="button-mark-complete"
            >
              <Check className="h-4 w-4 mr-2" />
              Mark as Complete
            </Button>
          )}
          <Button
            variant="outline"
            onClick={handleOpenEditTakeoffDialog}
            data-testid="button-edit-info"
          >
            <Pencil className="h-4 w-4 mr-2" />
            Edit Info
          </Button>
        </div>
      </div>

      <Card data-testid="card-takeoff-info">
        <CardHeader>
          <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">
            Takeoff Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="flex items-start gap-3">
              <Ruler className="h-4 w-4 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-xs text-muted-foreground">Name</p>
                <p className="text-sm font-medium" data-testid="text-info-name">{takeoff.name}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Briefcase className="h-4 w-4 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-xs text-muted-foreground">Linked Job</p>
                <p className="text-sm font-medium" data-testid="text-info-job">
                  {takeoff.jobName || takeoff.jobId || "-"}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <FileText className="h-4 w-4 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-xs text-muted-foreground">Linked Quote</p>
                <p className="text-sm font-medium" data-testid="text-info-quote">
                  {linkedQuote?.title || linkedQuote?.quoteNumber || (takeoff.quoteId ? `Quote #${takeoff.quoteId}` : "-")}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Calendar className="h-4 w-4 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-xs text-muted-foreground">Created Date</p>
                <p className="text-sm font-medium" data-testid="text-info-created">{formatDate(takeoff.createdAt)}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Scale className="h-4 w-4 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-xs text-muted-foreground">Scale Settings</p>
                <p className="text-sm font-medium" data-testid="text-info-scale">
                  {takeoff.scaleRatio ? `1:${takeoff.scaleRatio} (${takeoff.scaleUnit || "mm"})` : "-"}
                </p>
              </div>
            </div>
          </div>

          {takeoff.notes && (
            <div className="pt-2 border-t">
              <p className="text-xs text-muted-foreground mb-1">Notes</p>
              <p className="text-sm" data-testid="text-info-notes">{takeoff.notes}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card data-testid="card-summary-area">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Area</CardTitle>
            <Ruler className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-area">
              {formatNumber(summaryTotals.totalArea)} m²
            </div>
          </CardContent>
        </Card>

        <Card data-testid="card-summary-length">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Length</CardTitle>
            <Ruler className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-length">
              {formatNumber(summaryTotals.totalLength)} m
            </div>
          </CardContent>
        </Card>

        <Card data-testid="card-summary-count">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Count</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-count">
              {formatNumber(summaryTotals.totalCount, 0)}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card data-testid="card-plan-viewer">
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">
              Plan Viewer
            </CardTitle>
            {currentPageData?.pixelsPerUnit ? (
              <Badge variant="default" data-testid="badge-calibration-status">
                Calibrated: {currentPageData.pixelsPerUnit.toFixed(1)} px/{currentPageData.scaleUnit || "mm"}
              </Badge>
            ) : (
              <Badge variant="outline" data-testid="badge-calibration-status">
                Not Calibrated
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsPlanSidebarOpen(!isPlanSidebarOpen)}
              data-testid="btn-toggle-plan-sidebar"
            >
              <PanelLeft className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-2 ml-2 border-l pl-2">
              <Switch
                id="jobtread-mode"
                checked={isJobTreadPanelOpen}
                onCheckedChange={setIsJobTreadPanelOpen}
                data-testid="switch-jobtread-mode"
              />
              <Label htmlFor="jobtread-mode" className="text-xs cursor-pointer">
                JobTread Items (Beta)
              </Label>
            </div>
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
                <Button variant="outline" disabled={isUploading} data-testid="btn-upload-pdf">
                  {isUploading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4 mr-2" />
                      Upload PDF
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {pdfUrl ? (
            <div className="flex gap-4">
              {/* Plan sidebar with page thumbnails */}
              <div 
                className={`flex-shrink-0 transition-all duration-200 overflow-hidden ${
                  isPlanSidebarOpen ? "w-48" : "w-0"
                }`}
              >
                <div className="border rounded-md p-2 bg-muted/30 h-[600px] overflow-y-auto space-y-2 w-48">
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
                      <div className="aspect-[3/4] bg-muted flex items-center justify-center rounded-sm mb-2 text-2xl font-bold text-muted-foreground">
                        {pageNum}
                      </div>
                      <p className="text-xs text-center font-medium">
                        Page {pageNum}
                      </p>
                      {(() => {
                        const pageData = takeoffPages?.find((p: any) => p.pageNumber === pageNum);
                        const pageMeasurements = measurements?.filter((m: any) => m.pageId === pageData?.id).length || 0;
                        return pageMeasurements > 0 && (
                          <p className="text-xs text-center text-muted-foreground">
                            {pageMeasurements} measurement{pageMeasurements !== 1 ? "s" : ""}
                          </p>
                        );
                      })()}
                    </div>
                  ))}
                </div>
              </div>

              {/* JobTread Items Panel (Beta) - LEFT SIDE */}
              {isJobTreadPanelOpen && takeoffId && (
                <div className="w-80 flex-shrink-0 border rounded-md h-[600px] bg-card">
                  <TakeoffItemTree
                    takeoffId={takeoffId}
                    selectedItemId={selectedTakeoffItemId}
                    onSelectItem={setSelectedTakeoffItemId}
                  />
                </div>
              )}

              {/* Main viewer area */}
              <div className="flex-1 min-w-0 space-y-4">
                <div className="flex items-center gap-1 flex-wrap">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        size="icon"
                        variant={currentTool === "select" ? "default" : "ghost"}
                        onClick={() => setCurrentTool("select")}
                        data-testid="btn-tool-select"
                      >
                        <MousePointer className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Select & Pan (V)</TooltipContent>
                  </Tooltip>

                  <div className="h-4 w-px bg-border mx-1" />

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        size="icon"
                        variant={currentTool === "calibrate" ? "default" : "ghost"}
                        onClick={() => setCurrentTool("calibrate")}
                        data-testid="btn-tool-calibrate"
                      >
                        <Ruler className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Scale Calibration (C)</TooltipContent>
                  </Tooltip>

                  <div className="h-4 w-px bg-border mx-1" />

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        size="icon"
                        variant={currentTool === "line" ? "default" : "ghost"}
                        onClick={() => setCurrentTool("line")}
                        data-testid="btn-tool-line"
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Line / Length (L)</TooltipContent>
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        size="icon"
                        variant={currentTool === "rectangle" ? "default" : "ghost"}
                        onClick={() => setCurrentTool("rectangle")}
                        data-testid="btn-tool-rectangle"
                      >
                        <Square className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Rectangle Area (R)</TooltipContent>
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        size="icon"
                        variant={currentTool === "polygon" ? "default" : "ghost"}
                        onClick={() => setCurrentTool("polygon")}
                        data-testid="btn-tool-polygon"
                      >
                        <Hexagon className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Polygon Area (P)</TooltipContent>
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        size="icon"
                        variant={currentTool === "count" ? "default" : "ghost"}
                        onClick={() => setCurrentTool("count")}
                        data-testid="btn-tool-count"
                      >
                        <Hash className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Point Count (N)</TooltipContent>
                  </Tooltip>

                  <div className="ml-4 px-3 py-1 bg-muted rounded-md text-xs text-muted-foreground">
                    <span className="font-medium capitalize">{currentTool}</span>
                    <span className="ml-2 opacity-70">
                      {currentTool === "select" && "Click and drag to pan"}
                      {currentTool === "calibrate" && "Draw a known dimension"}
                      {currentTool === "line" && "Click and drag to measure length"}
                      {currentTool === "rectangle" && "Click and drag for area"}
                      {currentTool === "polygon" && "Click to add points, double-click to close"}
                      {currentTool === "count" && "Click to add count points"}
                    </span>
                  </div>
                </div>
                <div className="h-[600px] border rounded-md overflow-hidden">
                  <PdfMeasurementViewer
                    pdfUrl={pdfUrl}
                    currentPage={currentPage}
                    currentPageId={currentPageData?.id}
                    onPageChange={handlePageChange}
                    totalPages={totalPages}
                    onTotalPagesChange={setTotalPages}
                    pixelsPerUnit={currentPageData?.pixelsPerUnit || undefined}
                    scaleUnit={currentPageData?.scaleUnit || "mm"}
                    mode={currentTool}
                    measurements={measurements?.filter(m => !m.pageId || m.pageId === currentPageData?.id) || []}
                    onCalibrationComplete={handleCalibrationComplete}
                    onMeasurementComplete={handleMeasurementComplete}
                    onMeasurementSelect={handleMeasurementSelect}
                    onMeasurementDelete={(id) => deleteMeasurementMutation.mutate(id)}
                    selectedMeasurementId={selectedMeasurementId}
                    onPresetScaleApply={handlePresetScaleApply}
                    wallHeight={wallHeight}
                    onWallHeightChange={setWallHeight}
                    // V2 JobTread-style item-first drawing
                    takeoffV2Enabled={isJobTreadPanelOpen}
                    takeoffId={takeoffId || undefined}
                    selectedItemId={selectedTakeoffItemId}
                    items={takeoffItems}
                    onItemSelect={setSelectedTakeoffItemId}
                    onShapesChange={() => {
                      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "items"] });
                    }}
                  />
                </div>
              </div>
              
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <FileText className="h-12 w-12 mb-4 opacity-50" />
              <p className="text-sm mb-4">No PDF plan attached to this takeoff.</p>
              <p className="text-xs text-muted-foreground mb-4">Upload a PDF to start taking measurements from plans.</p>
              <div className="relative">
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handlePdfUpload}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  disabled={isUploading}
                  data-testid="input-upload-pdf-empty"
                />
                <Button disabled={isUploading} data-testid="btn-upload-pdf-empty">
                  {isUploading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4 mr-2" />
                      Upload PDF Plan
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card data-testid="card-measurements">
        <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap">
          <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">
            Measurements {measurementLinks.length > 0 && `(${measurementLinks.length} linked)`}
          </CardTitle>
          <div className="flex items-center gap-2 flex-wrap">
            {isJobTreadPanelOpen && takeoffItems.length > 0 && measurements && measurements.length > 0 && (
              <>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => autoLinkMutation.mutate()}
                  disabled={autoLinkMutation.isPending}
                  data-testid="button-auto-link"
                >
                  {autoLinkMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Link2 className="h-4 w-4 mr-2" />
                  )}
                  Auto Link
                </Button>
                {lastAutoLinkBatchId && (
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => undoAutoLinkMutation.mutate(lastAutoLinkBatchId)}
                    disabled={undoAutoLinkMutation.isPending}
                    data-testid="button-undo-auto-link"
                  >
                    {undoAutoLinkMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Undo2 className="h-4 w-4 mr-2" />
                    )}
                    Undo
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowLinkedLegacy(!showLinkedLegacy)}
                  data-testid="button-toggle-linked"
                >
                  {showLinkedLegacy ? (
                    <EyeOff className="h-4 w-4 mr-2" />
                  ) : (
                    <Eye className="h-4 w-4 mr-2" />
                  )}
                  {showLinkedLegacy ? "Hide Linked" : "Show Linked"}
                </Button>
              </>
            )}
            <Button onClick={() => handleOpenMeasurementDialog()} data-testid="button-add-measurement">
              <Plus className="h-4 w-4 mr-2" />
              Add Measurement
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {measurementsLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : !measurements || measurements.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground" data-testid="text-no-measurements">
              No measurements yet. Click "Add Measurement" to get started.
            </div>
          ) : displayedMeasurements.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground" data-testid="text-all-linked">
              All measurements are linked. Click "Show Linked" to view them.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Value</TableHead>
                    <TableHead>Material</TableHead>
                    <TableHead>Waste Factor</TableHead>
                    <TableHead>Material Qty</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayedMeasurements.map((measurement) => {
                    const link = measurementLinkMap.get(measurement.id);
                    const linkedItem = link ? takeoffItems.find(i => i.id === link.takeoffItemId) : null;
                    return (
                      <TableRow key={measurement.id} data-testid={`row-measurement-${measurement.id}`}>
                        <TableCell className="font-medium" data-testid={`text-measurement-name-${measurement.id}`}>
                          {measurement.name}
                        </TableCell>
                        <TableCell>
                          <Badge 
                            variant={getMeasurementTypeBadgeVariant(measurement.measurementType)}
                            data-testid={`badge-measurement-type-${measurement.id}`}
                          >
                            {getMeasurementTypeLabel(measurement.measurementType)}
                          </Badge>
                        </TableCell>
                        <TableCell data-testid={`text-measurement-value-${measurement.id}`}>
                          {formatNumber(measurement.value)} {measurement.unit}
                        </TableCell>
                        <TableCell data-testid={`text-measurement-material-${measurement.id}`}>
                          {measurement.materialName || "-"}
                        </TableCell>
                        <TableCell data-testid={`text-measurement-waste-${measurement.id}`}>
                          {measurement.wasteFactor ? `${((measurement.wasteFactor - 1) * 100).toFixed(0)}%` : "-"}
                        </TableCell>
                        <TableCell data-testid={`text-measurement-qty-${measurement.id}`}>
                          {measurement.materialQuantity ? formatNumber(measurement.materialQuantity) : "-"}
                        </TableCell>
                        <TableCell data-testid={`text-measurement-status-${measurement.id}`}>
                          {link ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Badge variant="default" className="text-xs gap-1">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Linked
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent>
                                Linked to: {linkedItem?.name || `Item #${link.takeoffItemId}`}
                              </TooltipContent>
                            </Tooltip>
                          ) : (
                            <Badge variant="outline" className="text-xs text-muted-foreground">
                              Available
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleLinkMeasurement(measurement)}
                                  data-testid={`button-link-measurement-${measurement.id}`}
                                >
                                  <Link2 className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Link to Quote</TooltipContent>
                            </Tooltip>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleOpenMeasurementDialog(measurement)}
                              data-testid={`button-edit-measurement-${measurement.id}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeletingMeasurement(measurement)}
                              data-testid={`button-delete-measurement-${measurement.id}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {scopes && scopes.length > 0 && (
        <Card data-testid="card-existing-scopes">
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">
              Generated Scope Documents
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {scopes.map((scope) => (
                <div
                  key={scope.id}
                  className="flex items-center justify-between p-3 border rounded-md hover-elevate cursor-pointer"
                  onClick={() => handleViewScope(scope)}
                  data-testid={`row-scope-${scope.id}`}
                >
                  <div className="flex items-center gap-3">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">{scope.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Generated {formatDate(scope.generatedAt)} | {scope.pagesAnalyzed || 0} pages analyzed
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={scope.status === "finalized" ? "default" : "secondary"}>
                      {scope.status}
                    </Badge>
                    <Button variant="ghost" size="icon" data-testid={`button-view-scope-${scope.id}`}>
                      <Eye className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={isMeasurementDialogOpen} onOpenChange={setIsMeasurementDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle data-testid="text-measurement-dialog-title">
              {editingMeasurement ? "Edit Measurement" : "Add Measurement"}
            </DialogTitle>
          </DialogHeader>
          <Form {...measurementForm}>
            <form onSubmit={measurementForm.handleSubmit(handleSubmitMeasurement)} className="space-y-4">
              <FormField
                control={measurementForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="e.g., Living Room Ceiling" 
                        {...field} 
                        data-testid="input-measurement-name"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={measurementForm.control}
                  name="measurementType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Type</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-measurement-type">
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {MEASUREMENT_TYPES.map((type) => (
                            <SelectItem key={type.value} value={type.value}>
                              {type.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={measurementForm.control}
                  name="unit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Unit</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-measurement-unit">
                            <SelectValue placeholder="Select unit" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {UNITS.map((unit) => (
                            <SelectItem key={unit.value} value={unit.value}>
                              {unit.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={measurementForm.control}
                name="value"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Value</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        step="0.01"
                        placeholder="0.00" 
                        {...field} 
                        data-testid="input-measurement-value"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={measurementForm.control}
                name="materialName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Material Name (optional)</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="e.g., 13mm Standard Plasterboard" 
                        {...field} 
                        data-testid="input-measurement-material"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={measurementForm.control}
                name="color"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Measurement Color</FormLabel>
                    <FormControl>
                      <div className="flex items-center gap-2 flex-wrap">
                        {MEASUREMENT_COLORS.map((color) => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => field.onChange(color)}
                            className={`h-8 w-8 rounded-md border-2 transition-all ${
                              field.value === color 
                                ? "border-foreground scale-110" 
                                : "border-transparent"
                            }`}
                            style={{ backgroundColor: color }}
                            data-testid={`btn-color-${color.replace('#', '')}`}
                          />
                        ))}
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={measurementForm.control}
                name="wasteFactor"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Waste Factor (1.1 = 10% waste)</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        step="0.01"
                        placeholder="1.10" 
                        {...field} 
                        data-testid="input-measurement-waste"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="p-3 bg-muted rounded-md">
                <p className="text-xs text-muted-foreground">Calculated Material Quantity</p>
                <p className="text-lg font-semibold" data-testid="text-calculated-qty">
                  {formatNumber(calculatedMaterialQuantity)} {measurementForm.watch("unit")}
                </p>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsMeasurementDialogOpen(false);
                    setEditingMeasurement(null);
                  }}
                  data-testid="button-cancel-measurement"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={addMeasurementMutation.isPending || updateMeasurementMutation.isPending}
                  data-testid="button-save-measurement"
                >
                  {editingMeasurement ? "Update" : "Add"} Measurement
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditTakeoffDialogOpen} onOpenChange={setIsEditTakeoffDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle data-testid="text-edit-takeoff-dialog-title">Edit Takeoff</DialogTitle>
          </DialogHeader>
          <Form {...editTakeoffForm}>
            <form onSubmit={editTakeoffForm.handleSubmit(handleSubmitEditTakeoff)} className="space-y-4">
              <FormField
                control={editTakeoffForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Takeoff name" 
                        {...field} 
                        data-testid="input-edit-name"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={editTakeoffForm.control}
                  name="scaleRatio"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Scale Ratio (1:X)</FormLabel>
                      <FormControl>
                        <Input 
                          type="number" 
                          placeholder="e.g., 100" 
                          {...field} 
                          data-testid="input-edit-scale-ratio"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={editTakeoffForm.control}
                  name="scaleUnit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Scale Unit</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-edit-scale-unit">
                            <SelectValue placeholder="Select unit" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {SCALE_UNITS.map((unit) => (
                            <SelectItem key={unit.value} value={unit.value}>
                              {unit.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={editTakeoffForm.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Add any notes about this takeoff..." 
                        {...field} 
                        data-testid="input-edit-notes"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditTakeoffDialogOpen(false)}
                  data-testid="button-cancel-edit-takeoff"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={updateTakeoffMutation.isPending}
                  data-testid="button-save-takeoff"
                >
                  Save Changes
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
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingMeasurement && deleteMeasurementMutation.mutate(deletingMeasurement.id)}
              data-testid="button-confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Review & Link Dialog for auto-link needs review items */}
      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto" data-testid="dialog-review-link">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-amber-500" />
              Review & Link Measurements
            </DialogTitle>
            <DialogDescription>
              These measurements need manual review. Select which item to link each measurement to, or skip to leave unlinked.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {autoLinkNeedsReview.map((item) => (
              <div key={item.measurementId} className="border rounded-md p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{item.measurement?.name || `Measurement #${item.measurementId}`}</p>
                    <p className="text-sm text-muted-foreground">
                      {item.measurement?.level && `Level: ${item.measurement.level}`}
                      {item.measurement?.room && ` | Room: ${item.measurement.room}`}
                      {item.measurement?.category && ` | Category: ${item.measurement.category}`}
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Value: {item.measurement?.value} {item.measurement?.unit}
                    </p>
                  </div>
                  <Badge variant={item.confidence === "no_match" ? "destructive" : "secondary"}>
                    {item.confidence === "no_match" ? (
                      <><XCircle className="h-3 w-3 mr-1" /> No Match</>
                    ) : (
                      <><AlertCircle className="h-3 w-3 mr-1" /> Review</>
                    )}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{item.matchReason}</p>
                <div className="space-y-2">
                  <Label>Link to Item</Label>
                  <Select 
                    value={String(reviewSelections[item.measurementId] || "")} 
                    onValueChange={(val) => setReviewSelections(prev => ({ ...prev, [item.measurementId]: parseInt(val) }))}
                  >
                    <SelectTrigger data-testid={`select-review-item-${item.measurementId}`}>
                      <SelectValue placeholder="Select an item or skip..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">Skip (don't link)</SelectItem>
                      {takeoffItems.filter(i => !i.isLocked).map((ti) => (
                        <SelectItem key={ti.id} value={String(ti.id)}>
                          <div className="flex items-center gap-2">
                            <div 
                              className="w-3 h-3 rounded-full" 
                              style={{ backgroundColor: ti.color || "#3B82F6" }} 
                            />
                            <span>{ti.name}</span>
                            <span className="text-xs text-muted-foreground">({ti.unit})</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleReviewAndLink}
              disabled={manualLinkMutation.isPending}
              data-testid="button-confirm-review-link"
            >
              {manualLinkMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Link2 className="h-4 w-4 mr-2" />
              )}
              Link Selected
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isCalibrationDialogOpen} onOpenChange={setIsCalibrationDialogOpen}>
        <DialogContent className="sm:max-w-md" data-testid="dialog-calibration">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Ruler className="h-5 w-5 text-primary" />
              Scale Calibration
            </DialogTitle>
            <DialogDescription>
              You've drawn a calibration line of {calibrationLine ? Math.round(Math.sqrt(Math.pow(calibrationLine.endX - calibrationLine.startX, 2) + Math.pow(calibrationLine.endY - calibrationLine.startY, 2))) : 0} pixels. Enter the real-world length this represents.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="bg-muted/50 rounded-md p-4 flex items-center justify-center">
              <div className="flex items-center gap-2">
                <div className="h-1 w-24 bg-primary rounded" />
                <span className="text-sm font-medium text-primary">= ?</span>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="cal-value">Known Length</Label>
                <Input
                  id="cal-value"
                  type="number"
                  step="any"
                  min="0.01"
                  placeholder="e.g., 1000"
                  value={calibrationInputValue}
                  onChange={(e) => setCalibrationInputValue(e.target.value)}
                  autoFocus
                  data-testid="input-calibration-value"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cal-unit">Unit</Label>
                <Select value={calibrationUnit} onValueChange={setCalibrationUnit}>
                  <SelectTrigger id="cal-unit" data-testid="select-calibration-unit">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mm">Millimeters (mm)</SelectItem>
                    <SelectItem value="m">Meters (m)</SelectItem>
                    <SelectItem value="inches">Inches</SelectItem>
                    <SelectItem value="ft">Feet</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            {calibrationInputValue && parseFloat(calibrationInputValue) > 0 && calibrationLine && (
              <Card className="bg-accent/10 border-accent/20">
                <CardContent className="p-4 space-y-2">
                  <p className="text-sm font-medium">Calculated Scale:</p>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-primary">
                      {(Math.sqrt(Math.pow(calibrationLine.endX - calibrationLine.startX, 2) + Math.pow(calibrationLine.endY - calibrationLine.startY, 2)) / parseFloat(calibrationInputValue)).toFixed(2)}
                    </span>
                    <span className="text-sm text-muted-foreground">pixels per {calibrationUnit}</span>
                  </div>
                </CardContent>
              </Card>
            )}
            
            <p className="text-xs text-muted-foreground">
              Tip: For best accuracy, draw the calibration line along the longest known dimension on the plan, such as an overall wall length or a scale bar.
            </p>
          </div>
          
          <DialogFooter className="flex gap-2 sm:gap-0">
            <Button 
              variant="outline" 
              onClick={() => {
                setIsCalibrationDialogOpen(false);
                setCalibrationLine(null);
                setCalibrationInputValue("");
              }}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleSaveCalibration}
              disabled={!calibrationInputValue || parseFloat(calibrationInputValue) <= 0 || calibratePageMutation.isPending}
              data-testid="btn-confirm-calibration"
            >
              {calibratePageMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Applying...
                </>
              ) : (
                <>
                  <Check className="h-4 w-4 mr-2" />
                  Apply Scale
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isScopeDialogOpen} onOpenChange={setIsScopeDialogOpen}>
        <DialogContent className="sm:max-w-[900px] max-h-[90vh]" data-testid="dialog-scope">
          <DialogHeader>
            <DialogTitle data-testid="text-scope-title">
              {selectedScope?.name || "Scope of Works"}
            </DialogTitle>
            <DialogDescription>
              {selectedScope?.projectSummary || "AI-generated scope of works from construction plans"}
            </DialogDescription>
          </DialogHeader>
          <Tabs defaultValue="content" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="content" data-testid="tab-scope-content">Document</TabsTrigger>
              <TabsTrigger value="items" data-testid="tab-scope-items">Scope Items</TabsTrigger>
            </TabsList>
            <TabsContent value="content" className="mt-4">
              <div className="flex items-center gap-2 mb-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopyScope}
                  data-testid="button-copy-scope"
                >
                  <Copy className="h-4 w-4 mr-2" />
                  Copy
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadScope}
                  data-testid="button-download-scope"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </Button>
                <Button
                  variant={isEditingScope ? "default" : "outline"}
                  size="sm"
                  onClick={() => setIsEditingScope(!isEditingScope)}
                  data-testid="button-toggle-edit-scope"
                >
                  <Pencil className="h-4 w-4 mr-2" />
                  {isEditingScope ? "Preview" : "Edit"}
                </Button>
              </div>
              <ScrollArea className="h-[400px] border rounded-md p-4">
                {isEditingScope ? (
                  <Textarea
                    value={editedScopeContent}
                    onChange={(e) => setEditedScopeContent(e.target.value)}
                    className="min-h-[380px] font-mono text-sm resize-none border-0"
                    data-testid="textarea-scope-content"
                  />
                ) : (
                  <div className="prose prose-sm dark:prose-invert max-w-none" data-testid="text-scope-content">
                    <pre className="whitespace-pre-wrap text-sm">{selectedScope?.content || "No content generated yet."}</pre>
                  </div>
                )}
              </ScrollArea>
            </TabsContent>
            <TabsContent value="items" className="mt-4">
              <ScrollArea className="h-[400px]">
                {selectedScope?.scopeItems && selectedScope.scopeItems.length > 0 ? (
                  <div className="space-y-3">
                    {selectedScope.scopeItems.map((item, index) => (
                      <Card key={index} className="p-3" data-testid={`card-scope-item-${index}`}>
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <Badge variant="secondary">{item.category}</Badge>
                              {item.area && <span className="text-xs text-muted-foreground">{item.area}</span>}
                            </div>
                            <p className="text-sm">{item.description}</p>
                            {item.specifications && item.specifications.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-2">
                                {item.specifications.map((spec, i) => (
                                  <Badge key={i} variant="outline">{spec}</Badge>
                                ))}
                              </div>
                            )}
                            {item.notes && <p className="text-xs text-muted-foreground mt-2">{item.notes}</p>}
                          </div>
                          {item.estimatedQuantity && (
                            <div className="text-right">
                              <p className="text-sm font-medium">{item.estimatedQuantity}</p>
                            </div>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    No structured scope items available.
                  </div>
                )}
              </ScrollArea>
            </TabsContent>
          </Tabs>
          <DialogFooter className="mt-4">
            <div className="flex items-center justify-between w-full gap-2 flex-wrap">
              <div className="text-xs text-muted-foreground">
                {selectedScope && (
                  <>
                    Generated: {formatDate(selectedScope.generatedAt)} |
                    Pages analyzed: {selectedScope.pagesAnalyzed || 0} |
                    Confidence: {((selectedScope.confidence || 0) * 100).toFixed(0)}%
                  </>
                )}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {selectedScope && takeoff?.quoteId && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => importToQuoteMutation.mutate({ scopeId: selectedScope.id, quoteId: takeoff.quoteId! })}
                    disabled={importToQuoteMutation.isPending}
                    data-testid="button-import-to-quote"
                  >
                    {importToQuoteMutation.isPending ? "Importing..." : "Import to Quote"}
                  </Button>
                )}
                {selectedScope && takeoff?.jobId && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => createDraftPOMutation.mutate({ scopeId: selectedScope.id, jobId: takeoff.jobId! })}
                    disabled={createDraftPOMutation.isPending}
                    data-testid="button-create-draft-po"
                  >
                    {createDraftPOMutation.isPending ? "Creating..." : "Create Draft PO"}
                  </Button>
                )}
                <Button variant="outline" onClick={() => setIsScopeDialogOpen(false)} data-testid="button-close-scope">
                  Close
                </Button>
                {isEditingScope && (
                  <Button
                    onClick={handleSaveScope}
                    disabled={updateScopeMutation.isPending}
                    data-testid="button-save-scope"
                  >
                    {updateScopeMutation.isPending ? "Saving..." : "Save Changes"}
                  </Button>
                )}
              </div>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!linkingMeasurement} onOpenChange={(open) => !open && setLinkingMeasurement(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Link2 className="h-5 w-5 text-primary" />
              Link Measurement to Quote
            </DialogTitle>
            <DialogDescription>
              Link "{linkingMeasurement?.name}" to a quote line item to track costs.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground">
              Quote line item linking is available when this takeoff is connected to a quote. This allows you to automatically populate quantities in your estimates from your takeoff measurements.
            </p>
            {takeoff.quoteId ? (
              <div className="mt-4 p-4 bg-muted/50 rounded-md">
                <p className="text-sm font-medium">Linked Quote: #{takeoff.quoteId}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Select a line item from the quote to link this measurement to.
                </p>
              </div>
            ) : (
              <div className="mt-4 p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-md">
                <p className="text-sm font-medium text-yellow-700 dark:text-yellow-400">
                  No Quote Linked
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Link a quote to this takeoff first to enable measurement linking.
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLinkingMeasurement(null)} data-testid="button-close-link-dialog">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
