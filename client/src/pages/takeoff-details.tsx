import { useState, useMemo } from "react";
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
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import PdfMeasurementViewer, { ToolMode } from "@/components/PdfMeasurementViewer";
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
  Upload
} from "lucide-react";
import type { Takeoff, TakeoffMeasurement, InsertTakeoffMeasurement, Quote, TakeoffPage } from "@shared/schema";

const measurementFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  measurementType: z.enum(["area", "length", "count"]),
  value: z.coerce.number().min(0, "Value must be positive"),
  unit: z.string().min(1, "Unit is required"),
  materialName: z.string().optional(),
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

  // PDF Viewer state
  const [currentTool, setCurrentTool] = useState<ToolMode>("select");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedMeasurementId, setSelectedMeasurementId] = useState<number | null>(null);
  const [isCalibrationDialogOpen, setIsCalibrationDialogOpen] = useState(false);
  const [calibrationLine, setCalibrationLine] = useState<{ startX: number; startY: number; endX: number; endY: number } | null>(null);
  const [calibrationInputValue, setCalibrationInputValue] = useState("");
  const [calibrationUnit, setCalibrationUnit] = useState("mm");

  const { data: takeoff, isLoading: takeoffLoading } = useQuery<TakeoffWithMeasurements>({
    queryKey: ["/api/takeoffs", takeoffId],
    enabled: takeoffId !== null && !isNaN(takeoffId),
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

  // Current page data
  const currentPageData = useMemo(() => {
    if (!takeoffPages || takeoffPages.length === 0) return null;
    return takeoffPages.find(p => p.pageNumber === currentPage) || null;
  }, [takeoffPages, currentPage]);

  // Get PDF URL from takeoff
  const pdfUrl = takeoff?.planFilePath || null;

  const measurementForm = useForm<MeasurementFormData>({
    resolver: zodResolver(measurementFormSchema),
    defaultValues: {
      name: "",
      measurementType: "area",
      value: 0,
      unit: "sqm",
      materialName: "",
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

  const handleOpenMeasurementDialog = (measurement?: TakeoffMeasurement) => {
    if (measurement) {
      setEditingMeasurement(measurement);
      measurementForm.reset({
        name: measurement.name,
        measurementType: measurement.measurementType as "area" | "length" | "count",
        value: measurement.value,
        unit: measurement.unit,
        materialName: measurement.materialName || "",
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
              {formatNumber(summaryTotals.totalArea)} sqm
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
              {formatNumber(summaryTotals.totalLength)} lm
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
          {!pdfUrl && (
            <Button variant="outline" data-testid="btn-upload-pdf">
              <Upload className="h-4 w-4 mr-2" />
              Upload PDF
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {pdfUrl ? (
            <div className="space-y-4">
              <div className="flex items-center gap-1 flex-wrap">
                <Button
                  size="icon"
                  variant={currentTool === "select" ? "default" : "ghost"}
                  onClick={() => setCurrentTool("select")}
                  data-testid="btn-tool-select"
                  className="toggle-elevate"
                >
                  <MousePointer className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant={currentTool === "calibrate" ? "default" : "ghost"}
                  onClick={() => setCurrentTool("calibrate")}
                  data-testid="btn-tool-calibrate"
                  className="toggle-elevate"
                >
                  <Ruler className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant={currentTool === "line" ? "default" : "ghost"}
                  onClick={() => setCurrentTool("line")}
                  data-testid="btn-tool-line"
                  className="toggle-elevate"
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant={currentTool === "rectangle" ? "default" : "ghost"}
                  onClick={() => setCurrentTool("rectangle")}
                  data-testid="btn-tool-rectangle"
                  className="toggle-elevate"
                >
                  <Square className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant={currentTool === "polygon" ? "default" : "ghost"}
                  onClick={() => setCurrentTool("polygon")}
                  data-testid="btn-tool-polygon"
                  className="toggle-elevate"
                >
                  <Hexagon className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant={currentTool === "count" ? "default" : "ghost"}
                  onClick={() => setCurrentTool("count")}
                  data-testid="btn-tool-count"
                  className="toggle-elevate"
                >
                  <Hash className="h-4 w-4" />
                </Button>
              </div>
              <div className="h-[600px] border rounded-md overflow-hidden">
                <PdfMeasurementViewer
                  pdfUrl={pdfUrl}
                  currentPage={currentPage}
                  onPageChange={handlePageChange}
                  totalPages={totalPages}
                  pixelsPerUnit={currentPageData?.pixelsPerUnit || undefined}
                  scaleUnit={currentPageData?.scaleUnit || "mm"}
                  mode={currentTool}
                  measurements={measurements?.filter(m => !m.pageId || m.pageId === currentPageData?.id) || []}
                  onCalibrationComplete={handleCalibrationComplete}
                  onMeasurementComplete={handleMeasurementComplete}
                  onMeasurementSelect={handleMeasurementSelect}
                  selectedMeasurementId={selectedMeasurementId}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <FileText className="h-12 w-12 mb-4 opacity-50" />
              <p className="text-sm mb-4">No PDF plan attached to this takeoff.</p>
              <p className="text-xs text-muted-foreground">Upload a PDF to start taking measurements from plans.</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card data-testid="card-measurements">
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">
            Measurements
          </CardTitle>
          <Button onClick={() => handleOpenMeasurementDialog()} data-testid="button-add-measurement">
            <Plus className="h-4 w-4 mr-2" />
            Add Measurement
          </Button>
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
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {measurements.map((measurement) => (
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
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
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
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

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

      <Dialog 
        open={isCalibrationDialogOpen} 
        onOpenChange={(open) => {
          if (!open) {
            setIsCalibrationDialogOpen(false);
            setCalibrationLine(null);
            setCalibrationInputValue("");
          }
        }}
      >
        <DialogContent className="sm:max-w-[400px]" data-testid="dialog-calibration">
          <DialogHeader>
            <DialogTitle>Calibrate Scale</DialogTitle>
            <DialogDescription>
              Enter the real-world length of the line you drew to calibrate the scale.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Length</label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="e.g., 1000"
                  value={calibrationInputValue}
                  onChange={(e) => setCalibrationInputValue(e.target.value)}
                  data-testid="input-calibration-length"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Unit</label>
                <Select value={calibrationUnit} onValueChange={setCalibrationUnit}>
                  <SelectTrigger data-testid="select-calibration-unit">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mm">mm</SelectItem>
                    <SelectItem value="cm">cm</SelectItem>
                    <SelectItem value="m">m</SelectItem>
                    <SelectItem value="inches">inches</SelectItem>
                    <SelectItem value="feet">feet</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {calibrationLine && (
              <div className="p-3 bg-muted rounded-md text-xs text-muted-foreground">
                <p>Line drawn: {Math.round(Math.sqrt(
                  Math.pow(calibrationLine.endX - calibrationLine.startX, 2) + 
                  Math.pow(calibrationLine.endY - calibrationLine.startY, 2)
                ))} pixels</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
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
              type="button"
              onClick={handleSaveCalibration}
              disabled={!calibrationInputValue || calibratePageMutation.isPending}
              data-testid="btn-save-calibration"
            >
              {calibratePageMutation.isPending ? "Saving..." : "Save Calibration"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
