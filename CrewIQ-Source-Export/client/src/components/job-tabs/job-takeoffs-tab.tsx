import { useState, useEffect, useMemo, useRef } from "react";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  Plus, Ruler, FileText, Upload, Trash2, ChevronRight, ChevronDown,
  MoreVertical, Eye, Brain, Loader2, PanelLeftClose, PanelLeft, ArrowUpDown,
  MousePointer, Square, Hash, Pentagon, DollarSign, BoxSelect, Link2, Check, FolderOpen, Sparkles
} from "lucide-react";
import type { JobtreadJob, TakeoffMeasurement } from "@shared/client-schema";
import { TAKEOFF_CATEGORIES } from "@shared/client-schema";
// TakeoffDrawer replaced with inline dialog
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from "@/components/ui/resizable";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PdfMeasurementViewer, ToolMode } from "@/components/PdfMeasurementViewer";

// Helper to get category color
function getCategoryColor(categoryId: string): string {
  const category = TAKEOFF_CATEGORIES.find(c => c.id === categoryId);
  return category?.color || "#6B7280";
}

// Helper to get category label
function getCategoryLabel(categoryId: string): string {
  const category = TAKEOFF_CATEGORIES.find(c => c.id === categoryId);
  return category?.label || "Other";
}

interface JobTakeoffsTabProps {
  jobId: string;
  job: JobtreadJob;
}

interface Takeoff {
  id: number;
  name: string;
  description: string | null;
  planFilePath: string | null;
  createdAt: string;
  aiAnalysisStatus: string | null;
  aiDetectedScale: string | null;
}

interface TakeoffPage {
  id: number;
  pageNumber: number;
  pixelsPerUnit: number | null;
  scaleUnit: string;
}

interface JobFile {
  id: number;
  filename: string;
  storageKey: string;
  category: string | null;
  mimeType: string | null;
  createdAt: string;
}

export default function JobTakeoffsTab({ jobId, job }: JobTakeoffsTabProps) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [newTakeoffName, setNewTakeoffName] = useState("");
  const [selectedTakeoffId, setSelectedTakeoffId] = useState<number | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [takeoffToDelete, setTakeoffToDelete] = useState<Takeoff | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [creatingFromFile, setCreatingFromFile] = useState<number | null>(null);
  
  // Viewer state
  const [currentTool, setCurrentTool] = useState<ToolMode>("select");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedMeasurementId, setSelectedMeasurementId] = useState<number | null>(null);
  
  // Calibration dialog state
  const [calibrationDialogOpen, setCalibrationDialogOpen] = useState(false);
  const [pendingCalibrationLine, setPendingCalibrationLine] = useState<{ startX: number; startY: number; endX: number; endY: number } | null>(null);
  const [calibrationDistance, setCalibrationDistance] = useState("1000");
  const [calibrationUnit, setCalibrationUnit] = useState("mm");
  
  // Category and measurement state
  const [selectedCategory, setSelectedCategory] = useState<string>("walls");
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set());
  const [editingRateId, setEditingRateId] = useState<number | null>(null);
  const [tempRate, setTempRate] = useState<string>("");
  
  // Wall height state for area calculations
  const [wallHeight, setWallHeight] = useState<number>(2400);
  
  // Left sidebar visibility state
  const [leftPanelVisible, setLeftPanelVisible] = useState(true);
  
  // Link to Quote dialog state
  const [linkToQuoteOpen, setLinkToQuoteOpen] = useState(false);
  const [selectedCategoriesForQuote, setSelectedCategoriesForQuote] = useState<Set<string>>(new Set());
  
  // Select Plan dialog state
  const [selectPlanDialogOpen, setSelectPlanDialogOpen] = useState(false);
  
  // Track page creation to prevent duplicate requests
  const creatingPagesRef = useRef<Set<string>>(new Set());
  
  const { data: takeoffs, isLoading } = useQuery<Takeoff[]>({
    queryKey: ["/api/takeoffs", jobId],
    queryFn: async () => {
      const res = await fetch(`/api/takeoffs?jobId=${jobId}`);
      if (!res.ok) return [];
      return res.json();
    },
    staleTime: 1000 * 60 * 5, // 5 minutes - takeoffs don't change frequently
  });

  // Fetch existing job files (plans) that can be used for takeoffs
  const { data: jobFiles } = useQuery<JobFile[]>({
    queryKey: ["/api/jobs", jobId, "files"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${jobId}/files`);
      if (!res.ok) return [];
      return res.json();
    },
    staleTime: 1000 * 60 * 5, // 5 minutes - files don't change frequently
  });

  // Filter to PDF plans that don't already have a takeoff
  const availablePlans = jobFiles?.filter(f => 
    f.mimeType === "application/pdf" && 
    (f.category === "plans" || f.category === null) &&
    !takeoffs?.some(t => t.planFilePath?.includes(f.storageKey))
  ) || [];

  // Create takeoff from existing file
  const createFromFileMutation = useMutation({
    mutationFn: async ({ fileId, filename }: { fileId: number; filename: string }) => {
      const response = await apiRequest("POST", "/api/takeoffs/from-file", {
        jobId,
        fileId,
        name: filename.replace(/\.pdf$/i, ""),
      });
      return response.json();
    },
    onSuccess: (newTakeoff: Takeoff) => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", jobId] });
      setSelectedTakeoffId(newTakeoff.id);
      toast({ title: "Takeoff created", description: "You can now start measuring on your plan." });
      setCreatingFromFile(null);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      setCreatingFromFile(null);
    },
  });

  const handleStartTakeoffFromFile = (file: JobFile) => {
    setCreatingFromFile(file.id);
    createFromFileMutation.mutate({ fileId: file.id, filename: file.filename });
  };

  // Attach plan to existing takeoff
  const attachPlanMutation = useMutation({
    mutationFn: async ({ takeoffId, fileId }: { takeoffId: number; fileId: number }) => {
      const response = await apiRequest("POST", `/api/takeoffs/${takeoffId}/attach-plan`, { fileId });
      return response.json();
    },
    onSuccess: async (_data, variables) => {
      // Invalidate all takeoff-related queries to ensure UI updates
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", jobId] }),
        queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", variables.takeoffId] }),
        queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", variables.takeoffId, "pages"] }),
        queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "files"] }),
      ]);
      toast({ title: "Plan attached", description: "You can now start measuring." });
      setSelectPlanDialogOpen(false);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  // Auto-select first takeoff when list loads
  useEffect(() => {
    if (takeoffs && takeoffs.length > 0 && !selectedTakeoffId) {
      setSelectedTakeoffId(takeoffs[0].id);
    }
  }, [takeoffs, selectedTakeoffId]);

  const selectedTakeoff = takeoffs?.find(t => t.id === selectedTakeoffId);

  // Fetch selected takeoff details
  const { data: takeoffDetails } = useQuery({
    queryKey: ["/api/takeoffs", selectedTakeoffId],
    queryFn: async () => {
      const res = await fetch(`/api/takeoffs/${selectedTakeoffId}`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!selectedTakeoffId,
    staleTime: 1000 * 60 * 2, // 2 minutes - may update during AI analysis
  });

  // Fetch pages for selected takeoff
  const { data: pages } = useQuery<TakeoffPage[]>({
    queryKey: ["/api/takeoffs", selectedTakeoffId, "pages"],
    queryFn: async () => {
      const res = await fetch(`/api/takeoffs/${selectedTakeoffId}/pages`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedTakeoffId,
    staleTime: 1000 * 30, // 30 seconds - pages created during sync
  });

  // Fetch signed URL for PDF plan - required for PDF.js to load the document
  const { data: planUrlData } = useQuery<{ url: string }>({
    queryKey: ["/api/takeoffs", selectedTakeoffId, "plan-url"],
    enabled: !!selectedTakeoffId && !!selectedTakeoff?.planFilePath,
    staleTime: 1000 * 60 * 30, // Cache for 30 minutes
    refetchOnWindowFocus: false,
  });

  // Get the actual signed URL (not the file path)
  const pdfUrl = planUrlData?.url || null;

  const currentPageData = pages?.find(p => p.pageNumber === currentPage);

  // Track if PDF has reported its page count (not the initial default of 1)
  const [pdfPagesReported, setPdfPagesReported] = useState(false);
  
  // Handler to track when PDF viewer reports actual page count
  const handleTotalPagesChange = (numPages: number) => {
    setTotalPages(numPages);
    if (numPages > 0) {
      setPdfPagesReported(true);
    }
  };
  
  // Reset page tracking state when takeoff or plan file changes
  // This ensures we wait for the new PDF to report its page count before creating pages
  const currentPlanPath = selectedTakeoff?.planFilePath;
  useEffect(() => {
    setPdfPagesReported(false);
    setTotalPages(1); // Reset to default
    // Clear the creation tracking ref for this takeoff
    creatingPagesRef.current.clear();
  }, [selectedTakeoffId, currentPlanPath]);
  
  // Track if page sync is in progress to prevent concurrent runs
  const [pageSyncInProgress, setPageSyncInProgress] = useState(false);
  
  // Auto-sync pages in database when PDF loads and reports its page count
  // This ensures takeoff_pages records exist before measurements can be saved
  // Also handles cleanup when a new plan has fewer pages than the old one
  useEffect(() => {
    const syncPagesWithPdf = async () => {
      // Wait until PDF has actually reported its page count (not just the default)
      // Note: pages can be [] (empty array) when no pages exist yet - that's valid
      // Only skip if pages is undefined (still loading the query)
      if (!selectedTakeoffId || !selectedTakeoff?.planFilePath || !pdfPagesReported || totalPages < 1 || pages === undefined) {
        return;
      }
      
      // Prevent concurrent runs
      if (pageSyncInProgress) return;
      
      // Create a sync key based on takeoff and expected total pages
      const syncKey = `sync-${selectedTakeoffId}-${totalPages}`;
      if (creatingPagesRef.current.has(syncKey)) return;
      
      // Find pages to create and pages to delete
      const existingPageNumbers = new Set(pages.map(p => p.pageNumber));
      const missingPages: number[] = [];
      const excessPages: TakeoffPage[] = [];
      
      for (let i = 1; i <= totalPages; i++) {
        if (!existingPageNumbers.has(i)) {
          missingPages.push(i);
        }
      }
      
      for (const page of pages) {
        if (page.pageNumber > totalPages) {
          excessPages.push(page);
        }
      }
      
      // Nothing to do if pages are already in sync
      if (missingPages.length === 0 && excessPages.length === 0) return;
      
      // Mark as syncing to prevent concurrent operations
      creatingPagesRef.current.add(syncKey);
      setPageSyncInProgress(true);
      
      console.log(`[Takeoff] Syncing pages for takeoff ${selectedTakeoffId}: creating ${missingPages.length}, deleting ${excessPages.length}`);
      
      try {
        // First, delete excess pages (if plan was replaced with fewer pages)
        for (const page of excessPages) {
          try {
            await apiRequest("DELETE", `/api/takeoff-pages/${page.id}`);
            console.log(`[Takeoff] Deleted excess page ${page.pageNumber} (id: ${page.id})`);
          } catch (err) {
            console.error(`[Takeoff] Failed to delete page ${page.pageNumber}:`, err);
          }
        }
        
        // Then, create missing pages
        for (const pageNum of missingPages) {
          await apiRequest("POST", `/api/takeoffs/${selectedTakeoffId}/pages`, {
            takeoffId: selectedTakeoffId,
            pageNumber: pageNum,
            scaleUnit: "mm",
          });
        }
        
        // Refresh pages query after syncing
        queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", selectedTakeoffId, "pages"] });
      } catch (error) {
        console.error("[Takeoff] Failed to sync pages:", error);
        // Remove the key so retry is possible
        creatingPagesRef.current.delete(syncKey);
      } finally {
        setPageSyncInProgress(false);
      }
    };
    
    syncPagesWithPdf();
  }, [selectedTakeoffId, selectedTakeoff?.planFilePath, pdfPagesReported, totalPages, pages, pageSyncInProgress]);

  // Fetch measurements
  const { data: measurements, isLoading: measurementsLoading } = useQuery<TakeoffMeasurement[]>({
    queryKey: ["/api/takeoffs", selectedTakeoffId, "measurements"],
    queryFn: async () => {
      const res = await fetch(`/api/takeoffs/${selectedTakeoffId}/measurements`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedTakeoffId,
    staleTime: 1000 * 30, // 30 seconds - measurements update during drawing
  });

  const deleteTakeoffMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/takeoffs/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", jobId] });
      toast({ title: "Takeoff deleted" });
      if (selectedTakeoffId === takeoffToDelete?.id) {
        setSelectedTakeoffId(null);
      }
      setDeleteConfirmOpen(false);
      setTakeoffToDelete(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete takeoff", variant: "destructive" });
    },
  });

  const deleteMeasurementMutation = useMutation({
    mutationFn: async (id: number) => {
      if (!selectedTakeoffId) throw new Error("No takeoff selected");
      await apiRequest("DELETE", `/api/takeoffs/${selectedTakeoffId}/measurements/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", selectedTakeoffId, "measurements"] });
      setSelectedMeasurementId(null);
    },
  });

  const handlePdfUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !selectedTakeoffId) return;
    
    if (file.type !== 'application/pdf') {
      toast({ title: "Invalid file", description: "Please upload a PDF file", variant: "destructive" });
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const res = await fetch(`/api/takeoffs/${selectedTakeoffId}/upload-plan`, {
        method: 'POST',
        body: formData,
      });
      
      if (!res.ok) throw new Error('Upload failed');
      
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", selectedTakeoffId] });
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", jobId] });
      toast({ title: "Plan uploaded successfully" });
    } catch {
      toast({ title: "Upload failed", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };

  const handleCalibrationComplete = (line: { startX: number; startY: number; endX: number; endY: number }) => {
    // Store the line and open calibration dialog
    setPendingCalibrationLine(line);
    setCalibrationDialogOpen(true);
  };
  
  // Handle preset scale application from Set Scale dropdown
  const handlePresetScaleApply = async (scaleRatio: number, paperSize: string) => {
    if (!selectedTakeoffId || !currentPageData) {
      toast({ title: "No page selected", description: "Please select a takeoff with a PDF first.", variant: "destructive" });
      return;
    }
    
    // Calculate pixels per mm based on paper size and scale ratio
    // Standard paper widths in mm
    const PAPER_WIDTHS: Record<string, number> = {
      A0: 841,
      A1: 594,
      A2: 420,
      A3: 297,
      A4: 210,
    };
    const paperWidth = PAPER_WIDTHS[paperSize] || 297; // Default to A3
    const realWorldWidth = paperWidth * scaleRatio; // in mm
    
    // Assume the PDF page is rendered at approximately 150 DPI (common for PDFs)
    // This is an approximation - proper calibration via drawing a line is more accurate
    const approxPdfDpi = 150;
    const paperWidthInches = paperWidth / 25.4;
    const approxPixelWidth = paperWidthInches * approxPdfDpi;
    const pixelsPerMm = approxPixelWidth / realWorldWidth;
    
    try {
      await apiRequest("PATCH", `/api/takeoff-pages/${currentPageData.id}`, {
        pixelsPerUnit: pixelsPerMm,
        scaleUnit: "mm",
        scalePreset: `${paperSize} @ 1:${scaleRatio}`,
      });
      
      await queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", selectedTakeoffId, "pages"] });
      toast({ 
        title: "Scale applied", 
        description: `Set to ${paperSize} at 1:${scaleRatio}. For best accuracy, use calibrate tool to draw a known dimension.` 
      });
    } catch (error) {
      toast({ title: "Error", description: "Failed to apply scale", variant: "destructive" });
    }
  };

  const saveCalibration = async () => {
    if (!selectedTakeoffId || !currentPageData || !pendingCalibrationLine) return;
    
    const distance = parseFloat(calibrationDistance);
    if (isNaN(distance) || distance <= 0) {
      toast({ title: "Invalid distance", description: "Please enter a valid positive number", variant: "destructive" });
      return;
    }
    
    // Calculate pixel distance
    const pixelDistance = Math.sqrt(
      Math.pow(pendingCalibrationLine.endX - pendingCalibrationLine.startX, 2) + 
      Math.pow(pendingCalibrationLine.endY - pendingCalibrationLine.startY, 2)
    );
    
    // Normalize to mm for consistent internal calculations
    const unitToMm: Record<string, number> = {
      mm: 1,
      cm: 10,
      m: 1000,
      in: 25.4,
      ft: 304.8,
    };
    const distanceInMm = distance * (unitToMm[calibrationUnit] || 1);
    const pixelsPerMm = pixelDistance / distanceInMm;
    
    try {
      await apiRequest("PATCH", `/api/takeoff-pages/${currentPageData.id}`, {
        pixelsPerUnit: pixelsPerMm,
        scaleUnit: "mm", // Always store in mm for consistency
      });
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", selectedTakeoffId, "pages"] });
      setCurrentTool("select");
      setCalibrationDialogOpen(false);
      setPendingCalibrationLine(null);
      toast({ title: "Scale calibrated", description: `Line = ${distance} ${calibrationUnit}` });
    } catch {
      toast({ title: "Error", description: "Failed to save calibration", variant: "destructive" });
    }
  };

  const handleMeasurementComplete = async (data: { type: string; coordinates: unknown; pixelValue: number }) => {
    console.log("[Takeoff] handleMeasurementComplete called with:", data);
    console.log("[Takeoff] selectedTakeoffId:", selectedTakeoffId, "currentPageData:", currentPageData, "pages:", pages);
    
    if (!selectedTakeoffId) {
      console.error("[Takeoff] No takeoff selected");
      toast({ title: "Error", description: "Please select a takeoff first", variant: "destructive" });
      return;
    }
    
    if (!currentPageData) {
      console.error("[Takeoff] Page data not ready - pages may still be loading");
      toast({ title: "Please wait", description: "PDF page is still loading. Please try again in a moment.", variant: "destructive" });
      return;
    }
    
    const ppu = currentPageData.pixelsPerUnit;
    console.log("[Takeoff] pixelsPerUnit:", ppu);
    if (!ppu) {
      toast({ title: "Not calibrated", description: "Please calibrate the scale first", variant: "destructive" });
      setCurrentTool("calibrate");
      return;
    }
    
    // Map viewer types to storage types
    // line -> length, rectangle -> area, count -> count, polygon -> area, perimeter -> perimeter
    const typeMapping: Record<string, string> = {
      line: "length",
      rectangle: "area",
      polygon: "area",
      perimeter: "perimeter",
      count: "count",
    };
    const measurementType = typeMapping[data.type] || data.type;
    
    // Convert pixel value to real units based on calibration
    // ppu is always pixels per mm (normalized during calibration)
    let finalValue: number;
    let unit: string;
    
    if (measurementType === "count") {
      // Count is just the raw count value, stored as integer
      finalValue = Math.round(data.pixelValue);
      unit = "units";
    } else if (measurementType === "area") {
      // Area: pixelValue is in pixels², convert to mm² then to m²
      const mmSquared = data.pixelValue / (ppu * ppu);
      finalValue = mmSquared / 1000000; // Convert mm² to m²
      unit = "m²";
    } else if (measurementType === "perimeter") {
      // Perimeter: pixelValue is in pixels (total length), convert to mm then to m
      const mm = data.pixelValue / ppu;
      finalValue = mm / 1000; // Convert mm to m
      unit = "m";
    } else {
      // Length: pixelValue is in pixels, convert to mm then to m
      const mm = data.pixelValue / ppu;
      finalValue = mm / 1000; // Convert mm to m
      unit = "m";
    }
    
    const categoryLabel = getCategoryLabel(selectedCategory);
    const existingCount = measurements?.filter(m => m.category === selectedCategory).length || 0;
    const categoryColor = getCategoryColor(selectedCategory);
    
    try {
      await apiRequest("POST", `/api/takeoffs/${selectedTakeoffId}/measurements`, {
        pageId: currentPageData.id,
        name: `${categoryLabel} ${existingCount + 1}`,
        measurementType,
        category: selectedCategory,
        color: categoryColor,
        value: finalValue,
        unit,
        coordinates: data.coordinates,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", selectedTakeoffId, "measurements"] });
      toast({ title: "Measurement saved", description: `${categoryLabel}: ${finalValue.toFixed(2)} ${unit}` });
    } catch {
      toast({ title: "Error", description: "Failed to save measurement", variant: "destructive" });
    }
  };
  
  // Rate update mutation
  const updateRateMutation = useMutation({
    mutationFn: async ({ measurementId, rate }: { measurementId: number; rate: number }) => {
      await apiRequest("PATCH", `/api/takeoffs/${selectedTakeoffId}/measurements/${measurementId}`, { rate });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", selectedTakeoffId, "measurements"] });
      setEditingRateId(null);
      setTempRate("");
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update rate", variant: "destructive" });
    },
  });
  
  // Link to Quote mutation
  const linkToQuoteMutation = useMutation({
    mutationFn: async ({ categories }: { categories: string[] }) => {
      if (!selectedTakeoffId) throw new Error("No takeoff selected");
      const response = await apiRequest("POST", `/api/takeoffs/${selectedTakeoffId}/link-to-quote`, {
        jobId,
        jobName: job.name,
        categories,
      });
      return response.json();
    },
    onSuccess: (data) => {
      setLinkToQuoteOpen(false);
      setSelectedCategoriesForQuote(new Set());
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      toast({ 
        title: "Quote items created", 
        description: `Added ${data.itemsCreated} items to quote` 
      });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });
  
  // Open Link to Quote dialog with all categories pre-selected
  const openLinkToQuoteDialog = () => {
    const categoriesWithMeasurements = Object.keys(measurementsByCategory);
    setSelectedCategoriesForQuote(new Set(categoriesWithMeasurements));
    setLinkToQuoteOpen(true);
  };
  
  // Toggle category selection for quote
  const toggleCategoryForQuote = (categoryId: string) => {
    setSelectedCategoriesForQuote(prev => {
      const next = new Set(prev);
      if (next.has(categoryId)) {
        next.delete(categoryId);
      } else {
        next.add(categoryId);
      }
      return next;
    });
  };
  
  // Handle create quote items
  const handleCreateQuoteItems = () => {
    if (selectedCategoriesForQuote.size === 0) {
      toast({ title: "No categories selected", description: "Please select at least one category", variant: "destructive" });
      return;
    }
    linkToQuoteMutation.mutate({ categories: Array.from(selectedCategoriesForQuote) });
  };
  
  // Group measurements by category
  const measurementsByCategory = useMemo(() => {
    if (!measurements) return {};
    const grouped: Record<string, TakeoffMeasurement[]> = {};
    for (const m of measurements) {
      const cat = m.category || "other";
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(m);
    }
    return grouped;
  }, [measurements]);
  
  // Calculate category totals
  const categoryTotals = useMemo(() => {
    const totals: Record<string, { area: number; length: number; perimeter: number; count: number; totalCost: number }> = {};
    for (const [cat, items] of Object.entries(measurementsByCategory)) {
      totals[cat] = {
        area: items.filter(m => m.measurementType === "area").reduce((sum, m) => sum + m.value, 0),
        length: items.filter(m => m.measurementType === "length").reduce((sum, m) => sum + m.value, 0),
        perimeter: items.filter(m => m.measurementType === "perimeter").reduce((sum, m) => sum + m.value, 0),
        count: items.filter(m => m.measurementType === "count").reduce((sum, m) => sum + m.value, 0),
        totalCost: items.reduce((sum, m) => sum + (m.value * (m.rate || 0)), 0),
      };
    }
    return totals;
  }, [measurementsByCategory]);
  
  // Grand total for all measurements
  const grandTotal = useMemo(() => {
    return measurements?.reduce((sum, m) => sum + (m.value * (m.rate || 0)), 0) || 0;
  }, [measurements]);
  
  // Toggle category collapse
  const toggleCategory = (categoryId: string) => {
    setCollapsedCategories(prev => {
      const next = new Set(prev);
      if (next.has(categoryId)) {
        next.delete(categoryId);
      } else {
        next.add(categoryId);
      }
      return next;
    });
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    setSelectedMeasurementId(null);
  };

  // Calculate summary totals
  const summaryTotals = {
    totalArea: measurements?.filter(m => m.measurementType === "area").reduce((sum, m) => sum + m.value, 0) || 0,
    totalLength: measurements?.filter(m => m.measurementType === "length").reduce((sum, m) => sum + m.value, 0) || 0,
    totalPerimeter: measurements?.filter(m => m.measurementType === "perimeter").reduce((sum, m) => sum + m.value, 0) || 0,
    totalCount: measurements?.filter(m => m.measurementType === "count").reduce((sum, m) => sum + m.value, 0) || 0,
  };

  const formatNumber = (num: number, decimals = 2) => {
    return new Intl.NumberFormat('en-AU', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(num);
  };

  const getMeasurementTypeBadgeVariant = (type: string) => {
    switch (type) {
      case "area": return "default";
      case "length": return "secondary";
      case "perimeter": return "secondary";
      case "count": return "outline";
      default: return "outline";
    }
  };

  if (isLoading) {
    return (
      <div className="h-full flex">
        <div className="w-64 border-r p-3 space-y-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
        <div className="flex-1 p-4">
          <Skeleton className="h-full w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex items-center gap-2 p-2 m-2 rounded-lg bg-purple-500/10 border border-purple-500/20 text-sm flex-shrink-0">
        <Link2 className="h-4 w-4 text-purple-400 shrink-0" />
        <span className="text-muted-foreground">
          Takeoffs are linked to the <button onClick={() => setLocation(`/jobs/${jobId}/estimating`)} className="text-purple-400 hover:underline font-medium"><Sparkles className="h-3 w-3 inline mr-1" />Estimating workflow</button> - measurements flow into quotes automatically.
        </span>
      </div>
      <ResizablePanelGroup direction="horizontal" className="flex-1">
        {/* Left Panel - Takeoff List (Collapsible) */}
        {leftPanelVisible && (
          <>
          <ResizablePanel defaultSize={18} minSize={15} maxSize={25}>
            <div className="h-full flex flex-col border-r bg-muted/30">
              <div className="flex-shrink-0 p-3 border-b flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-primary">Takeoffs</h3>
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" onClick={() => { setNewTakeoffName(""); setCreateDialogOpen(true); }} data-testid="button-new-takeoff">
                    <Plus className="h-4 w-4" />
                  </Button>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    onClick={() => setLeftPanelVisible(false)} 
                    title="Hide panel"
                    data-testid="button-hide-takeoffs-panel"
                  >
                    <PanelLeftClose className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            
            <ScrollArea className="flex-1">
              <div className="p-2 space-y-1">
                {/* Show available plans that can be used for takeoffs - clicking opens them directly */}
                {availablePlans.length > 0 && (
                  <div className="mb-3">
                    <p className="text-xs font-medium text-muted-foreground px-1 mb-2 uppercase">Available Plans</p>
                    {availablePlans.map((file) => (
                      <div
                        key={file.id}
                        className="group p-2 rounded-md cursor-pointer hover:bg-primary/10 hover:border-primary/30 border border-transparent transition-all flex items-center gap-2"
                        onClick={() => handleStartTakeoffFromFile(file)}
                        data-testid={`available-plan-${file.id}`}
                      >
                        <div className="p-1.5 rounded bg-emerald-500/20">
                          <FileText className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{file.filename}</p>
                          <p className="text-xs text-muted-foreground">Click to open takeoff</p>
                        </div>
                        {creatingFromFile === file.id && (
                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Existing takeoffs */}
                {takeoffs && takeoffs.length > 0 && (
                  <p className="text-xs font-medium text-muted-foreground px-1 mb-2 uppercase">Takeoffs</p>
                )}
                {!takeoffs || takeoffs.length === 0 ? (
                  availablePlans.length === 0 && (
                    <div className="text-center py-8 px-2">
                      <Ruler className="h-8 w-8 text-muted-foreground mx-auto mb-2 opacity-50" />
                      <p className="text-xs text-muted-foreground mb-3">No plans uploaded yet</p>
                      <p className="text-xs text-muted-foreground mb-3">Upload plans in the Files tab first</p>
                    </div>
                  )
                ) : (
                  takeoffs.map((takeoff) => (
                    <div
                      key={takeoff.id}
                      className={`group p-2 rounded-md cursor-pointer transition-all flex items-center gap-2 ${
                        selectedTakeoffId === takeoff.id
                          ? "bg-primary/10 border border-primary/30"
                          : "hover:bg-muted"
                      }`}
                      onClick={() => setSelectedTakeoffId(takeoff.id)}
                      data-testid={`takeoff-item-${takeoff.id}`}
                    >
                      <div className={`p-1.5 rounded ${selectedTakeoffId === takeoff.id ? "bg-primary/20" : "bg-muted"}`}>
                        <FileText className="h-3.5 w-3.5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{takeoff.name}</p>
                        {takeoff.aiAnalysisStatus === "completed" && (
                          <Badge variant="outline" className="text-xs mt-0.5">
                            <Brain className="h-2.5 w-2.5 mr-1" />AI
                          </Badge>
                        )}
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100">
                            <MoreVertical className="h-3 w-3" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setSelectedTakeoffId(takeoff.id); }}>
                            <Eye className="h-4 w-4 mr-2" />View
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            className="text-destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              setTakeoffToDelete(takeoff); 
                              setTimeout(() => setDeleteConfirmOpen(true), 0);
                            }}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
            </div>
          </ResizablePanel>
          <ResizableHandle withHandle />
          </>
        )}

        {/* Center Panel - PDF Viewer */}
        <ResizablePanel defaultSize={leftPanelVisible ? 55 : 73} minSize={40}>
          <div className="h-full flex flex-col bg-background">
            {/* Toolbar */}
            <div className="flex-shrink-0 p-2 border-b flex items-center justify-between gap-2 bg-muted/30">
              <div className="flex items-center gap-2">
                {/* Toggle left panel button */}
                {!leftPanelVisible && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setLeftPanelVisible(true)}
                    title="Show takeoffs panel"
                    data-testid="button-show-takeoffs-panel"
                  >
                    <PanelLeft className="h-4 w-4" />
                  </Button>
                )}
                
                <div className="flex items-center gap-1">
                  {[
                    { tool: "select" as ToolMode, icon: MousePointer, label: "Select" },
                    { tool: "calibrate" as ToolMode, icon: Ruler, label: "Calibrate" },
                    { tool: "line" as ToolMode, icon: ChevronRight, label: "Line" },
                    { tool: "rectangle" as ToolMode, icon: Square, label: "Rectangle" },
                    { tool: "polygon" as ToolMode, icon: Pentagon, label: "Polygon" },
                    { tool: "perimeter" as ToolMode, icon: BoxSelect, label: "Perimeter" },
                    { tool: "count" as ToolMode, icon: Hash, label: "Count" },
                  ].map(({ tool, icon: Icon, label }) => (
                    <Button
                      key={tool}
                      size="sm"
                      variant={currentTool === tool ? "default" : "ghost"}
                      onClick={() => setCurrentTool(tool)}
                      disabled={!selectedTakeoff?.planFilePath}
                      title={label}
                      data-testid={`tool-${tool}`}
                    >
                      <Icon className="h-4 w-4" />
                    </Button>
                  ))}
                </div>
                
                {/* Category Selector */}
                {selectedTakeoff?.planFilePath && currentTool !== "select" && currentTool !== "calibrate" && (
                  <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                    <SelectTrigger className="w-36 h-8" data-testid="select-category">
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-3 h-3 rounded-full flex-shrink-0" 
                          style={{ backgroundColor: getCategoryColor(selectedCategory) }}
                        />
                        <SelectValue />
                      </div>
                    </SelectTrigger>
                    <SelectContent>
                      {TAKEOFF_CATEGORIES.map(cat => (
                        <SelectItem key={cat.id} value={cat.id}>
                          <div className="flex items-center gap-2">
                            <div 
                              className="w-3 h-3 rounded-full" 
                              style={{ backgroundColor: cat.color }}
                            />
                            {cat.label}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                
                {/* Wall Height Input */}
                {selectedTakeoff?.planFilePath && (selectedCategory === "walls" || currentTool === "line") && (
                  <div className="flex items-center gap-1.5 ml-2">
                    <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" />
                    <Label htmlFor="wall-height" className="text-xs text-muted-foreground whitespace-nowrap">
                      Wall Height:
                    </Label>
                    <Input
                      id="wall-height"
                      type="number"
                      value={wallHeight}
                      onChange={(e) => setWallHeight(Number(e.target.value) || 2400)}
                      className="w-20 text-xs"
                      min={100}
                      max={10000}
                      step={100}
                      data-testid="input-wall-height"
                    />
                    <span className="text-xs text-muted-foreground" data-testid="text-wall-height-unit">mm</span>
                  </div>
                )}
              </div>
              
              <div className="flex items-center gap-2">
                {selectedTakeoff && !selectedTakeoff.planFilePath && (
                  <div className="relative">
                    <input 
                      type="file" 
                      accept="application/pdf" 
                      onChange={handlePdfUpload} 
                      className="absolute inset-0 opacity-0 cursor-pointer" 
                      disabled={isUploading}
                      data-testid="input-upload-plan"
                    />
                    <Button size="sm" disabled={isUploading}>
                      {isUploading ? (
                        <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Uploading...</>
                      ) : (
                        <><Upload className="h-4 w-4 mr-2" />Upload Plan</>
                      )}
                    </Button>
                  </div>
                )}

                {currentPageData?.pixelsPerUnit && (
                  <Badge variant="outline" className="text-xs">
                    Scale: {currentPageData.scaleUnit}
                  </Badge>
                )}
              </div>
            </div>

            {/* PDF Viewer Area */}
            <div className="flex-1 overflow-hidden">
              {!selectedTakeoff ? (
                <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
                  <Ruler className="h-12 w-12 mb-4 opacity-30" />
                  <p className="text-sm">Select a takeoff from the list</p>
                  <p className="text-xs text-muted-foreground mt-1">or create a new one</p>
                </div>
              ) : !selectedTakeoff.planFilePath ? (
                <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
                  <FileText className="h-12 w-12 mb-4 opacity-30" />
                  <p className="text-sm mb-4">No PDF plan attached to this takeoff</p>
                  <div className="flex flex-col gap-3 items-center">
                    {availablePlans.length > 0 && (
                      <Button 
                        variant="default" 
                        onClick={() => setSelectPlanDialogOpen(true)}
                        data-testid="button-select-from-plans"
                      >
                        <FolderOpen className="h-4 w-4 mr-2" />
                        Select from Job Plans ({availablePlans.length})
                      </Button>
                    )}
                    <div className="relative">
                      <input 
                        type="file" 
                        accept="application/pdf" 
                        onChange={handlePdfUpload} 
                        className="absolute inset-0 opacity-0 cursor-pointer" 
                        disabled={isUploading}
                      />
                      <Button variant="outline" disabled={isUploading}>
                        {isUploading ? (
                          <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Uploading...</>
                        ) : (
                          <><Upload className="h-4 w-4 mr-2" />Upload New PDF Plan</>
                        )}
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      Upload plans in the Files tab first, or upload a new one here
                    </p>
                  </div>
                </div>
              ) : (
                <PdfMeasurementViewer
                  pdfUrl={pdfUrl || ""}
                  currentPage={currentPage}
                  currentPageId={currentPageData?.id || null}
                  onPageChange={handlePageChange}
                  totalPages={totalPages}
                  onTotalPagesChange={handleTotalPagesChange}
                  pixelsPerUnit={currentPageData?.pixelsPerUnit || undefined}
                  scaleUnit={currentPageData?.scaleUnit || "mm"}
                  mode={currentTool}
                  measurements={measurements || []}
                  onCalibrationComplete={handleCalibrationComplete}
                  onMeasurementComplete={handleMeasurementComplete}
                  onMeasurementSelect={setSelectedMeasurementId}
                  onMeasurementDelete={(id) => deleteMeasurementMutation.mutate(id)}
                  selectedMeasurementId={selectedMeasurementId}
                  onPresetScaleApply={handlePresetScaleApply}
                  wallHeight={wallHeight}
                  onWallHeightChange={setWallHeight}
                />
              )}
            </div>
          </div>
        </ResizablePanel>

        <ResizableHandle withHandle />

        {/* Right Panel - Measurements */}
        <ResizablePanel defaultSize={27} minSize={20} maxSize={35}>
          <div className="h-full flex flex-col border-l bg-background">
            <div className="flex-shrink-0 p-3 border-b flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-primary">Measurements</h3>
              <div className="flex items-center gap-2">
                {grandTotal > 0 && (
                  <Badge variant="default" className="text-xs">
                    <DollarSign className="h-3 w-3 mr-1" />
                    {formatNumber(grandTotal)}
                  </Badge>
                )}
                {measurements && measurements.length > 0 && (
                  <Button 
                    size="sm" 
                    variant="outline" 
                    onClick={openLinkToQuoteDialog}
                    className="h-7 text-xs"
                    data-testid="button-link-to-quote"
                  >
                    <Link2 className="h-3.5 w-3.5 mr-1" />
                    Link to Quote
                  </Button>
                )}
              </div>
            </div>
            
            {/* Summary Stats */}
            <div className="flex-shrink-0 grid grid-cols-4 gap-2 p-3 border-b text-center bg-muted/30">
              <div>
                <p className="text-xs text-muted-foreground">Area</p>
                <p className="text-sm font-bold">{formatNumber(summaryTotals.totalArea)} m²</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Length</p>
                <p className="text-sm font-bold">{formatNumber(summaryTotals.totalLength)} m</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Perimeter</p>
                <p className="text-sm font-bold">{formatNumber(summaryTotals.totalPerimeter)} m</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Count</p>
                <p className="text-sm font-bold">{formatNumber(summaryTotals.totalCount, 0)}</p>
              </div>
            </div>

            {/* Measurements List - Grouped by Category */}
            <ScrollArea className="flex-1">
              <div className="p-2 space-y-1">
                {measurementsLoading ? (
                  <div className="space-y-2 p-1">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : !measurements || measurements.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Ruler className="h-8 w-8 mx-auto mb-2 opacity-30" />
                    <p className="text-xs">No measurements yet</p>
                    <p className="text-xs mt-1">Select a tool and draw on the plan</p>
                  </div>
                ) : (
                  TAKEOFF_CATEGORIES.map(cat => {
                    const items = measurementsByCategory[cat.id];
                    if (!items || items.length === 0) return null;
                    const totals = categoryTotals[cat.id];
                    const isCollapsed = collapsedCategories.has(cat.id);
                    
                    return (
                      <Collapsible key={cat.id} open={!isCollapsed} onOpenChange={() => toggleCategory(cat.id)}>
                        <CollapsibleTrigger asChild>
                          <div 
                            className="flex items-center gap-2 p-2 rounded-md cursor-pointer hover-elevate"
                            data-testid={`category-${cat.id}`}
                          >
                            <div 
                              className="w-3 h-3 rounded-full flex-shrink-0" 
                              style={{ backgroundColor: cat.color }}
                            />
                            <span className="text-xs font-semibold uppercase flex-1">{cat.label}</span>
                            <span className="text-xs text-muted-foreground">
                              {items.length}
                            </span>
                            {totals.totalCost > 0 && (
                              <span className="text-xs font-medium text-primary">
                                ${formatNumber(totals.totalCost)}
                              </span>
                            )}
                            {isCollapsed ? (
                              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                            )}
                          </div>
                        </CollapsibleTrigger>
                        
                        <CollapsibleContent>
                          {/* Category Subtotals */}
                          <div className="flex gap-3 px-5 py-1.5 text-xs text-muted-foreground border-l-2 ml-1.5" style={{ borderColor: cat.color + '40' }}>
                            {totals.area > 0 && <span>{formatNumber(totals.area)} m²</span>}
                            {totals.length > 0 && <span>{formatNumber(totals.length)} m</span>}
                            {totals.perimeter > 0 && <span>Perim: {formatNumber(totals.perimeter)} m</span>}
                            {totals.count > 0 && <span>{formatNumber(totals.count, 0)} ea</span>}
                          </div>
                          
                          {/* Individual Measurements */}
                          <div className="space-y-1 py-1">
                            {items.map((measurement) => (
                              <div
                                key={measurement.id}
                                className={`ml-3 p-2 rounded-md border-l-2 cursor-pointer transition-all ${
                                  selectedMeasurementId === measurement.id
                                    ? "bg-primary/10"
                                    : "hover:bg-muted/50"
                                }`}
                                style={{ borderColor: cat.color }}
                                onClick={() => setSelectedMeasurementId(measurement.id)}
                                data-testid={`measurement-item-${measurement.id}`}
                              >
                                <div className="flex items-center gap-2">
                                  <div className="flex-1 min-w-0">
                                    <p className="text-xs font-medium truncate">{measurement.name}</p>
                                    <div className="flex items-center gap-2 mt-0.5">
                                      <span className="text-xs text-muted-foreground">{measurement.measurementType}</span>
                                      <span className="text-xs font-medium">
                                        {formatNumber(measurement.value)} {measurement.unit}
                                      </span>
                                    </div>
                                  </div>
                                  
                                  {/* Rate Input */}
                                  <div className="flex items-center gap-1">
                                    {editingRateId === measurement.id ? (
                                      <Input
                                        type="number"
                                        value={tempRate}
                                        onChange={(e) => setTempRate(e.target.value)}
                                        onBlur={() => {
                                          const rate = parseFloat(tempRate);
                                          if (!isNaN(rate) && rate >= 0) {
                                            updateRateMutation.mutate({ measurementId: measurement.id, rate });
                                          } else {
                                            setEditingRateId(null);
                                            setTempRate("");
                                          }
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter") {
                                            const rate = parseFloat(tempRate);
                                            if (!isNaN(rate) && rate >= 0) {
                                              updateRateMutation.mutate({ measurementId: measurement.id, rate });
                                            }
                                          } else if (e.key === "Escape") {
                                            setEditingRateId(null);
                                            setTempRate("");
                                          }
                                        }}
                                        className="w-16 h-6 text-xs px-1"
                                        placeholder="Rate"
                                        autoFocus
                                        onClick={(e) => e.stopPropagation()}
                                        data-testid={`input-rate-${measurement.id}`}
                                      />
                                    ) : (
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 px-1.5 text-xs"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setEditingRateId(measurement.id);
                                          setTempRate(measurement.rate?.toString() || "");
                                        }}
                                        data-testid={`button-edit-rate-${measurement.id}`}
                                      >
                                        {measurement.rate ? (
                                          <span className="text-primary">${measurement.rate}</span>
                                        ) : (
                                          <span className="text-muted-foreground">+ Rate</span>
                                        )}
                                      </Button>
                                    )}
                                    
                                    {measurement.rate && measurement.rate > 0 && (
                                      <span className="text-xs font-medium text-primary whitespace-nowrap">
                                        = ${formatNumber(measurement.value * measurement.rate)}
                                      </span>
                                    )}
                                  </div>
                                  
                                  <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-5 w-5 opacity-50 hover:opacity-100 flex-shrink-0"
                                    onClick={(e) => { e.stopPropagation(); deleteMeasurementMutation.mutate(measurement.id); }}
                                    data-testid={`button-delete-${measurement.id}`}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    );
                  })
                )}
              </div>
            </ScrollArea>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>

      {/* Dialogs */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Takeoff</DialogTitle>
            <DialogDescription>
              Create a new takeoff to measure plans for this job.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="takeoff-name">Name</Label>
            <Input
              id="takeoff-name"
              value={newTakeoffName}
              onChange={(e) => setNewTakeoffName(e.target.value)}
              placeholder="Enter takeoff name"
              className="mt-2"
              data-testid="input-new-takeoff-name"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={async () => {
                if (!newTakeoffName.trim()) {
                  toast({ title: "Error", description: "Please enter a name", variant: "destructive" });
                  return;
                }
                try {
                  const response = await apiRequest("POST", "/api/takeoffs", {
                    jobId,
                    name: newTakeoffName.trim(),
                  });
                  const newTakeoff = await response.json();
                  queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", jobId] });
                  setSelectedTakeoffId(newTakeoff.id);
                  setCreateDialogOpen(false);
                  toast({ title: "Takeoff created", description: "You can now upload a plan or start measuring." });
                } catch (error: any) {
                  toast({ title: "Error", description: error.message || "Failed to create takeoff", variant: "destructive" });
                }
              }}
              data-testid="button-create-takeoff"
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Takeoff</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{takeoffToDelete?.name}"? This will also delete all measurements.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => takeoffToDelete && deleteTakeoffMutation.mutate(takeoffToDelete.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={calibrationDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setCalibrationDialogOpen(false);
          setPendingCalibrationLine(null);
        }
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Calibrate Scale</AlertDialogTitle>
            <AlertDialogDescription>
              Enter the real-world distance of the line you just drew.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <label htmlFor="distance" className="text-right text-sm font-medium">Distance</label>
              <input
                id="distance"
                type="number"
                value={calibrationDistance}
                onChange={(e) => setCalibrationDistance(e.target.value)}
                className="col-span-2 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                placeholder="1000"
                data-testid="input-calibration-distance"
              />
              <select
                value={calibrationUnit}
                onChange={(e) => setCalibrationUnit(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                data-testid="select-calibration-unit"
              >
                <option value="mm">mm</option>
                <option value="cm">cm</option>
                <option value="m">m</option>
                <option value="in">in</option>
                <option value="ft">ft</option>
              </select>
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={saveCalibration} data-testid="button-save-calibration">
              Save Calibration
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Link to Quote Dialog */}
      <Dialog open={linkToQuoteOpen} onOpenChange={setLinkToQuoteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Link to Quote</DialogTitle>
            <DialogDescription>
              Select measurement categories to add as quote line items.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-3 py-4 max-h-80 overflow-y-auto">
            {TAKEOFF_CATEGORIES.map(cat => {
              const items = measurementsByCategory[cat.id];
              if (!items || items.length === 0) return null;
              const totals = categoryTotals[cat.id];
              const isSelected = selectedCategoriesForQuote.has(cat.id);
              
              return (
                <div 
                  key={cat.id}
                  className={`flex items-start gap-3 p-3 rounded-md border cursor-pointer transition-colors ${
                    isSelected ? "bg-primary/10 border-primary/30" : "hover:bg-muted/50"
                  }`}
                  onClick={() => toggleCategoryForQuote(cat.id)}
                  data-testid={`quote-category-${cat.id}`}
                >
                  <Checkbox 
                    checked={isSelected}
                    onCheckedChange={() => toggleCategoryForQuote(cat.id)}
                    className="mt-0.5"
                    data-testid={`checkbox-${cat.id}`}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-3 h-3 rounded-full flex-shrink-0" 
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="text-sm font-medium">{cat.label}</span>
                      <Badge variant="outline" className="text-xs">
                        {items.length} items
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-1.5 text-xs text-muted-foreground">
                      {totals.area > 0 && <span>{formatNumber(totals.area)} m²</span>}
                      {totals.length > 0 && <span>{formatNumber(totals.length)} m</span>}
                      {totals.perimeter > 0 && <span>Perim: {formatNumber(totals.perimeter)} m</span>}
                      {totals.count > 0 && <span>{formatNumber(totals.count, 0)} ea</span>}
                    </div>
                    {totals.totalCost > 0 && (
                      <div className="mt-1 text-sm font-medium text-primary">
                        ${formatNumber(totals.totalCost)}
                      </div>
                    )}
                  </div>
                  {isSelected && (
                    <Check className="h-4 w-4 text-primary flex-shrink-0" />
                  )}
                </div>
              );
            })}
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setLinkToQuoteOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleCreateQuoteItems}
              disabled={selectedCategoriesForQuote.size === 0 || linkToQuoteMutation.isPending}
              data-testid="button-create-quote-items"
            >
              {linkToQuoteMutation.isPending ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Creating...</>
              ) : (
                <>Create Quote Items</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Select Plan Dialog */}
      <Dialog open={selectPlanDialogOpen} onOpenChange={setSelectPlanDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Select a Plan</DialogTitle>
            <DialogDescription>
              Choose a plan from your job files to use for this takeoff.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-60 overflow-y-auto space-y-2 py-4">
            {availablePlans.map((file) => (
              <div
                key={file.id}
                className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted/50 cursor-pointer transition-colors"
                onClick={() => {
                  if (selectedTakeoffId) {
                    attachPlanMutation.mutate({ takeoffId: selectedTakeoffId, fileId: file.id });
                  }
                }}
                data-testid={`select-plan-${file.id}`}
              >
                <div className="p-2 rounded-md bg-primary/10">
                  <FileText className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{file.filename}</p>
                  <p className="text-xs text-muted-foreground">
                    Uploaded {new Date(file.createdAt).toLocaleDateString()}
                  </p>
                </div>
                {attachPlanMutation.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectPlanDialogOpen(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
