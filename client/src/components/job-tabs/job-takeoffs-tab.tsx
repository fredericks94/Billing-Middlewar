import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  Plus, Ruler, FileText, Upload, Trash2, ChevronRight, 
  MoreVertical, Eye, Brain, Loader2,
  MousePointer, Square, Hash, Pentagon
} from "lucide-react";
import type { JobtreadJob, TakeoffMeasurement } from "@shared/schema";
import { TakeoffDrawer } from "@/components/job-workflows/takeoff-drawer";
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
import { PdfMeasurementViewer, ToolMode } from "@/components/PdfMeasurementViewer";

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
  const [drawerOpen, setDrawerOpen] = useState(false);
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
  
  const { data: takeoffs, isLoading } = useQuery<Takeoff[]>({
    queryKey: ["/api/takeoffs", jobId],
    queryFn: async () => {
      const res = await fetch(`/api/takeoffs?jobId=${jobId}`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  // Fetch existing job files (plans) that can be used for takeoffs
  const { data: jobFiles } = useQuery<JobFile[]>({
    queryKey: ["/api/jobs", jobId, "files"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${jobId}/files`);
      if (!res.ok) return [];
      return res.json();
    },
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
  });

  const currentPageData = pages?.find(p => p.pageNumber === currentPage);

  // Fetch measurements
  const { data: measurements, isLoading: measurementsLoading } = useQuery<TakeoffMeasurement[]>({
    queryKey: ["/api/takeoffs", selectedTakeoffId, "measurements"],
    queryFn: async () => {
      const res = await fetch(`/api/takeoffs/${selectedTakeoffId}/measurements`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedTakeoffId,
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
    if (!selectedTakeoffId || !currentPageData) return;
    
    const ppu = currentPageData.pixelsPerUnit;
    if (!ppu) {
      toast({ title: "Not calibrated", description: "Please calibrate the scale first", variant: "destructive" });
      setCurrentTool("calibrate");
      return;
    }
    
    // Map viewer types to storage types
    // line -> length, rectangle -> area, count -> count, polygon -> area
    const typeMapping: Record<string, string> = {
      line: "length",
      rectangle: "area",
      polygon: "area",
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
    } else {
      // Length: pixelValue is in pixels, convert to mm then to m
      const mm = data.pixelValue / ppu;
      finalValue = mm / 1000; // Convert mm to m
      unit = "m";
    }
    
    const typeName = measurementType.charAt(0).toUpperCase() + measurementType.slice(1);
    const existingCount = measurements?.filter(m => m.measurementType === measurementType).length || 0;
    
    try {
      await apiRequest("POST", `/api/takeoffs/${selectedTakeoffId}/measurements`, {
        pageId: currentPageData.id,
        name: `${typeName} ${existingCount + 1}`,
        measurementType,
        value: finalValue,
        unit,
        coordinates: data.coordinates,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", selectedTakeoffId, "measurements"] });
      toast({ title: "Measurement saved", description: `${finalValue.toFixed(2)} ${unit}` });
    } catch {
      toast({ title: "Error", description: "Failed to save measurement", variant: "destructive" });
    }
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    setSelectedMeasurementId(null);
  };

  // Calculate summary totals
  const summaryTotals = {
    totalArea: measurements?.filter(m => m.measurementType === "area").reduce((sum, m) => sum + m.value, 0) || 0,
    totalLength: measurements?.filter(m => m.measurementType === "length").reduce((sum, m) => sum + m.value, 0) || 0,
    totalCount: measurements?.filter(m => m.measurementType === "count").reduce((sum, m) => sum + m.value, 0) || 0,
  };

  const formatNumber = (num: number, decimals = 2) => {
    return new Intl.NumberFormat('en-AU', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(num);
  };

  const getMeasurementTypeBadgeVariant = (type: string) => {
    switch (type) {
      case "area": return "default";
      case "length": return "secondary";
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
      <ResizablePanelGroup direction="horizontal" className="flex-1">
        {/* Left Panel - Takeoff List */}
        <ResizablePanel defaultSize={18} minSize={15} maxSize={25}>
          <div className="h-full flex flex-col border-r bg-muted/30">
            <div className="flex-shrink-0 p-3 border-b flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-primary">Takeoffs</h3>
              <Button size="sm" variant="ghost" onClick={() => setDrawerOpen(true)} data-testid="button-new-takeoff">
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            
            <ScrollArea className="flex-1">
              <div className="p-2 space-y-1">
                {/* Show available plans that can be used for takeoffs */}
                {availablePlans.length > 0 && (
                  <div className="mb-3">
                    <p className="text-xs font-medium text-muted-foreground px-1 mb-2 uppercase">Available Plans</p>
                    {availablePlans.map((file) => (
                      <div
                        key={file.id}
                        className="group p-2 rounded-md hover:bg-muted/50 flex items-center gap-2"
                        data-testid={`available-plan-${file.id}`}
                      >
                        <div className="p-1.5 rounded bg-accent/50">
                          <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs truncate">{file.filename}</p>
                        </div>
                        <Button 
                          size="sm" 
                          variant="default"
                          className="h-6 text-xs"
                          onClick={() => handleStartTakeoffFromFile(file)}
                          disabled={creatingFromFile === file.id}
                          data-testid={`button-start-takeoff-${file.id}`}
                        >
                          {creatingFromFile === file.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <><Ruler className="h-3 w-3 mr-1" />Start</>
                          )}
                        </Button>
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

        {/* Center Panel - PDF Viewer */}
        <ResizablePanel defaultSize={55} minSize={40}>
          <div className="h-full flex flex-col bg-background">
            {/* Toolbar */}
            <div className="flex-shrink-0 p-2 border-b flex items-center justify-between gap-2 bg-muted/30">
              <div className="flex items-center gap-1">
                {[
                  { tool: "select" as ToolMode, icon: MousePointer, label: "Select" },
                  { tool: "calibrate" as ToolMode, icon: Ruler, label: "Calibrate" },
                  { tool: "line" as ToolMode, icon: ChevronRight, label: "Line" },
                  { tool: "rectangle" as ToolMode, icon: Square, label: "Rectangle" },
                  { tool: "polygon" as ToolMode, icon: Pentagon, label: "Polygon" },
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
                  <p className="text-sm mb-2">No plan uploaded</p>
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
                        <><Upload className="h-4 w-4 mr-2" />Upload PDF Plan</>
                      )}
                    </Button>
                  </div>
                </div>
              ) : (
                <PdfMeasurementViewer
                  pdfUrl={selectedTakeoff.planFilePath}
                  currentPage={currentPage}
                  onPageChange={handlePageChange}
                  totalPages={totalPages}
                  onTotalPagesChange={setTotalPages}
                  pixelsPerUnit={currentPageData?.pixelsPerUnit || undefined}
                  scaleUnit={currentPageData?.scaleUnit || "mm"}
                  mode={currentTool}
                  measurements={measurements || []}
                  onCalibrationComplete={handleCalibrationComplete}
                  onMeasurementComplete={handleMeasurementComplete}
                  onMeasurementSelect={setSelectedMeasurementId}
                  onMeasurementDelete={(id) => deleteMeasurementMutation.mutate(id)}
                  selectedMeasurementId={selectedMeasurementId}
                />
              )}
            </div>
          </div>
        </ResizablePanel>

        <ResizableHandle withHandle />

        {/* Right Panel - Measurements */}
        <ResizablePanel defaultSize={27} minSize={20} maxSize={35}>
          <div className="h-full flex flex-col border-l bg-background">
            <div className="flex-shrink-0 p-3 border-b">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-primary">Measurements</h3>
            </div>
            
            {/* Summary Stats */}
            <div className="flex-shrink-0 grid grid-cols-3 gap-2 p-3 border-b text-center bg-muted/30">
              <div>
                <p className="text-xs text-muted-foreground">Area</p>
                <p className="text-sm font-bold">{formatNumber(summaryTotals.totalArea)} m²</p>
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

            {/* Measurements List */}
            <ScrollArea className="flex-1">
              <div className="p-3 space-y-2">
                {measurementsLoading ? (
                  <div className="space-y-2">
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                  </div>
                ) : !measurements || measurements.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Ruler className="h-8 w-8 mx-auto mb-2 opacity-30" />
                    <p className="text-xs">No measurements yet</p>
                    <p className="text-xs mt-1">Use the tools above to measure</p>
                  </div>
                ) : (
                  measurements.map((measurement) => (
                    <div
                      key={measurement.id}
                      className={`p-2.5 rounded-md border cursor-pointer transition-all ${
                        selectedMeasurementId === measurement.id
                          ? "border-primary bg-primary/5"
                          : "hover:bg-muted/50"
                      }`}
                      onClick={() => setSelectedMeasurementId(measurement.id)}
                      data-testid={`measurement-item-${measurement.id}`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <p className="font-medium text-sm truncate">{measurement.name}</p>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-6 w-6 opacity-50 hover:opacity-100"
                          onClick={(e) => { e.stopPropagation(); deleteMeasurementMutation.mutate(measurement.id); }}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={getMeasurementTypeBadgeVariant(measurement.measurementType)} className="text-xs">
                          {measurement.measurementType}
                        </Badge>
                        <span className="text-sm font-medium">
                          {formatNumber(measurement.value)} {measurement.unit}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>

      {/* Dialogs */}
      <TakeoffDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        jobId={job.id}
        jobName={job.name}
        jobtreadId={job.jobtreadId || undefined}
      />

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
    </div>
  );
}
