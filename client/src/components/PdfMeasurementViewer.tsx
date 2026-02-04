import React, { useRef, useState, useEffect, useCallback, useMemo } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { Stage, Layer, Line, Rect, Circle, Text, Group } from "react-konva";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  MousePointer,
  Ruler,
  Square,
  Hexagon,
  Hash,
  Move,
  Undo2,
  Trash2,
  BoxSelect,
  Link2,
  ArrowRightLeft,
} from "lucide-react";
import type { TakeoffMeasurement, TakeoffWorkspaceItem, TakeoffShape } from "@shared/schema";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

// Configure PDF.js worker - use unpkg CDN which is more reliable
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

export type ToolMode = "select" | "calibrate" | "line" | "rectangle" | "polygon" | "perimeter" | "count";

export interface PdfMeasurementViewerProps {
  pdfUrl: string;
  currentPage: number;
  currentPageId?: number | null;
  onPageChange: (page: number) => void;
  totalPages: number;
  onTotalPagesChange?: (pages: number) => void;
  pixelsPerUnit?: number;
  scaleUnit?: string;
  mode: ToolMode;
  measurements: TakeoffMeasurement[];
  onCalibrationComplete: (line: { startX: number; startY: number; endX: number; endY: number }) => void;
  onMeasurementComplete: (data: { type: string; coordinates: any; pixelValue: number; wallHeight?: number }) => void;
  onMeasurementSelect: (measurementId: number | null) => void;
  onMeasurementDelete?: (measurementId: number) => void;
  onPageDimensions?: (width: number, height: number) => void;
  selectedMeasurementId?: number | null;
  onPresetScaleApply?: (scaleRatio: number, paperSize: string, canvasDimensions: { width: number; height: number }) => void;
  wallHeight?: number;
  onWallHeightChange?: (height: number) => void;
  // V2 JobTread-style item-first drawing props
  takeoffV2Enabled?: boolean;
  takeoffId?: number;
  selectedItemId?: number | null;
  items?: TakeoffWorkspaceItem[];
  onItemSelect?: (itemId: number | null) => void;
  onShapesChange?: () => void;
  // Legacy measurement migration callback (V2 only)
  onMeasurementMigrated?: () => void;
}

interface Point {
  x: number;
  y: number;
}

interface DrawingState {
  isDrawing: boolean;
  startPoint: Point | null;
  currentPoint: Point | null;
  points: Point[];
}

export const MEASUREMENT_COLORS = [
  "#00B4D8", // Cyan - primary
  "#10B981", // Emerald
  "#F59E0B", // Amber
  "#EF4444", // Red
  "#8B5CF6", // Violet
  "#EC4899", // Pink
  "#06B6D4", // Teal
  "#84CC16", // Lime
];

const COLORS = {
  calibration: "#2DD4BF", // Teal-400
  line: "#00B4D8", // Cyan
  rectangle: "#10B981", // Emerald
  polygon: "#F59E0B", // Amber
  perimeter: "#EC4899", // Pink
  count: "#8B5CF6", // Violet
  selected: "#FACC15", // Yellow-400
  outline: "#FFFFFF",
};

const ZOOM_STEP = 0.25;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;

// Base scale factor for PDF rendering quality - must match the viewport scale in renderPdf
const BASE_RENDER_SCALE = 1.5;

// Preset drawing scales (scale:1 means 1 unit on drawing = X units in reality)
export const PRESET_SCALES = [
  { label: "1:10", ratio: 10, description: "Detail drawings" },
  { label: "1:20", ratio: 20, description: "Large details" },
  { label: "1:50", ratio: 50, description: "Room plans" },
  { label: "1:100", ratio: 100, description: "Floor plans" },
  { label: "1:200", ratio: 200, description: "Site plans" },
  { label: "1:500", ratio: 500, description: "Large site plans" },
];

// Standard paper sizes in mm
export const PAPER_SIZES = [
  { label: "A0", width: 1189, height: 841 },
  { label: "A1", width: 841, height: 594 },
  { label: "A2", width: 594, height: 420 },
  { label: "A3", width: 420, height: 297 },
  { label: "A4", width: 297, height: 210 },
];

function calculateDistance(p1: Point, p2: Point): number {
  return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
}

function calculatePolygonArea(points: Point[]): number {
  let area = 0;
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    area += points[i].x * points[j].y;
    area -= points[j].x * points[i].y;
  }
  return Math.abs(area) / 2;
}

function calculateRectangleArea(p1: Point, p2: Point): number {
  return Math.abs(p2.x - p1.x) * Math.abs(p2.y - p1.y);
}

function calculatePolygonPerimeter(points: Point[]): number {
  let perimeter = 0;
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    perimeter += calculateDistance(points[i], points[j]);
  }
  return perimeter;
}

function formatMeasurement(pixelValue: number, pixelsPerUnit: number | undefined, unit: string, type: "length" | "area"): string {
  if (!pixelsPerUnit) return `${pixelValue.toFixed(0)} px (calibrate first)`;
  
  // Conversion factors to convert calibration units to meters
  const metersPerUnit: Record<string, number> = {
    'mm': 0.001,
    'cm': 0.01,
    'm': 1,
    'inches': 0.0254,
    'feet': 0.3048
  };
  
  const conversionFactor = metersPerUnit[unit] || 1;
  
  if (type === "length") {
    // Convert pixels to calibration units, then to meters
    const lengthInCalibrationUnit = pixelValue / pixelsPerUnit;
    const lengthInMeters = lengthInCalibrationUnit * conversionFactor;
    return `${lengthInMeters.toFixed(2)} m`;
  } else {
    // Convert pixels² to calibration units², then to square meters
    const areaInCalibrationUnit = pixelValue / (pixelsPerUnit * pixelsPerUnit);
    const areaInSqMeters = areaInCalibrationUnit * (conversionFactor * conversionFactor);
    return `${areaInSqMeters.toFixed(2)} m²`;
  }
}

export function PdfMeasurementViewer({
  pdfUrl,
  currentPage,
  currentPageId,
  onPageChange,
  totalPages,
  onTotalPagesChange,
  pixelsPerUnit,
  scaleUnit = "mm",
  mode,
  measurements,
  onCalibrationComplete,
  onMeasurementComplete,
  onMeasurementSelect,
  onMeasurementDelete,
  onPageDimensions,
  selectedMeasurementId,
  onPresetScaleApply,
  wallHeight = 2400,
  onWallHeightChange,
  // V2 props
  takeoffV2Enabled = false,
  takeoffId,
  selectedItemId,
  items = [],
  onItemSelect,
  onShapesChange,
  onMeasurementMigrated,
}: PdfMeasurementViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [canvasDimensions, setCanvasDimensions] = useState({ width: 800, height: 600 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [isMiddleButtonPanning, setIsMiddleButtonPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const renderTaskRef = useRef<{ task: any; cancelled: boolean } | null>(null);
  const isRenderingRef = useRef(false);
  
  const [drawingState, setDrawingState] = useState<DrawingState>({
    isDrawing: false,
    startPoint: null,
    currentPoint: null,
    points: [],
  });
  
  const [scaleDialogOpen, setScaleDialogOpen] = useState(false);
  const [selectedPresetScale, setSelectedPresetScale] = useState<string>("");
  const [selectedPaperSize, setSelectedPaperSize] = useState<string>("A3");
  
  // V2: Selected shape for context menu actions
  const [selectedShapeId, setSelectedShapeId] = useState<number | null>(null);
  const [moveToDialogOpen, setMoveToDialogOpen] = useState(false);
  const [moveTargetItemId, setMoveTargetItemId] = useState<string>("");
  
  // V2: Legacy measurement migration dialog
  const [migrationDialogOpen, setMigrationDialogOpen] = useState(false);
  const [migrationTargetItemId, setMigrationTargetItemId] = useState<string>("");
  
  // V2: Shape editing state
  const [editingShapeId, setEditingShapeId] = useState<number | null>(null);
  const [draggedVertexIndex, setDraggedVertexIndex] = useState<number | null>(null);
  const [editingPoints, setEditingPoints] = useState<Point[]>([]);
  
  // V2: Fetch all shapes for the takeoff
  const { data: v2Shapes = [] } = useQuery<(TakeoffShape & { item?: TakeoffWorkspaceItem })[]>({
    queryKey: ["/api/takeoffs", takeoffId, "shapes"],
    queryFn: async () => {
      if (!takeoffId) return [];
      const res = await fetch(`/api/takeoffs/${takeoffId}/shapes`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: takeoffV2Enabled && !!takeoffId,
    staleTime: 5000,
  });
  
  // V2: Filter shapes for current page
  const pageV2Shapes = useMemo(() => {
    if (!takeoffV2Enabled) return [];
    return v2Shapes.filter(s => s.pageId === currentPageId || s.pageId === null);
  }, [v2Shapes, currentPageId, takeoffV2Enabled]);
  
  // V2: Get selected item details
  const selectedItem = useMemo(() => {
    if (!selectedItemId || !items.length) return null;
    return items.find(i => i.id === selectedItemId) || null;
  }, [selectedItemId, items]);
  
  // V2: Create shape mutation
  const createShapeMutation = useMutation({
    mutationFn: async (data: {
      itemId: number;
      shapeType: string;
      points: { x: number; y: number }[];
      pageId: number | null;
      calculatedValue: number;
      label?: string;
    }) => {
      return apiRequest("POST", `/api/takeoff-items/${data.itemId}/shapes`, {
        shapeType: data.shapeType,
        points: data.points,
        pageId: data.pageId,
        calculatedValue: data.calculatedValue,
        label: data.label,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "shapes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "items"] });
      onShapesChange?.();
    },
  });
  
  // V2: Update shape mutation (for moving between items or geometry edits)
  const updateShapeMutation = useMutation({
    mutationFn: async ({ shapeId, data }: { shapeId: number; data: { itemId?: number; coordinates?: { type: string; points: Point[] }; calculatedValue?: number; mmPerPx?: number } }) => {
      return apiRequest("PATCH", `/api/takeoff-shapes/${shapeId}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "shapes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "items"] });
      onShapesChange?.();
    },
    onError: () => {
      toast({ title: "Failed to update shape", variant: "destructive" });
    },
  });
  
  // V2: Check if selected shape's item is locked
  const isSelectedShapeLocked = useMemo(() => {
    if (!selectedShapeId) return false;
    const shape = v2Shapes.find(s => s.id === selectedShapeId);
    if (!shape) return false;
    const item = items.find(i => i.id === shape.itemId);
    return item?.isLocked === true;
  }, [selectedShapeId, v2Shapes, items]);
  
  // V2: Delete shape mutation
  const deleteShapeMutation = useMutation({
    mutationFn: async (shapeId: number) => {
      return apiRequest("DELETE", `/api/takeoff-shapes/${shapeId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "shapes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "items"] });
      setSelectedShapeId(null);
      onShapesChange?.();
      toast({ title: "Shape deleted" });
    },
  });
  
  // V2: Handle moving a shape to a different item
  const handleMoveShape = useCallback(() => {
    if (!selectedShapeId || !moveTargetItemId) return;
    
    // Check source item is not locked
    const shape = v2Shapes.find(s => s.id === selectedShapeId);
    if (!shape) return;
    const sourceItem = items.find(i => i.id === shape.itemId);
    if (sourceItem?.isLocked) {
      toast({ title: "Source item is locked", description: "Cannot move shapes from a locked item.", variant: "destructive" });
      return;
    }
    
    // Check destination item is not locked
    const destItemId = parseInt(moveTargetItemId);
    const destItem = items.find(i => i.id === destItemId);
    if (destItem?.isLocked) {
      toast({ title: "Destination item is locked", description: "Cannot move shapes to a locked item.", variant: "destructive" });
      return;
    }
    
    updateShapeMutation.mutate({
      shapeId: selectedShapeId,
      data: { itemId: destItemId },
    }, {
      onSuccess: () => {
        toast({ title: "Shape moved successfully" });
        onItemSelect?.(destItemId);
      }
    });
    setMoveToDialogOpen(false);
    setMoveTargetItemId("");
  }, [selectedShapeId, moveTargetItemId, updateShapeMutation, v2Shapes, items, toast, onItemSelect]);
  
  // V2: Migrate legacy measurement to item mutation
  const migrateMeasurementMutation = useMutation({
    mutationFn: async ({ measurementId, targetItemId }: { measurementId: number; targetItemId: number }) => {
      return apiRequest("POST", `/api/measurements/${measurementId}/migrate-to-item`, { targetItemId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "shapes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "measurements"] });
      onShapesChange?.();
      onMeasurementMigrated?.();
      onMeasurementSelect(null);
      toast({ title: "Measurement migrated", description: "Legacy measurement has been linked to the selected item." });
    },
    onError: (error: any) => {
      toast({ title: "Migration failed", description: error.message || "Could not migrate measurement.", variant: "destructive" });
    },
  });
  
  // V2: Handle migration of selected legacy measurement
  const handleMigrateMeasurement = useCallback(() => {
    if (!selectedMeasurementId || !migrationTargetItemId) return;
    
    const targetId = parseInt(migrationTargetItemId);
    const targetItem = items.find(i => i.id === targetId);
    if (targetItem?.isLocked) {
      toast({ title: "Item is locked", description: "Cannot migrate to a locked item.", variant: "destructive" });
      return;
    }
    
    migrateMeasurementMutation.mutate({
      measurementId: selectedMeasurementId,
      targetItemId: targetId,
    });
    setMigrationDialogOpen(false);
    setMigrationTargetItemId("");
  }, [selectedMeasurementId, migrationTargetItemId, items, toast, migrateMeasurementMutation]);
  
  // V2: Start editing a shape (double-click to enter edit mode)
  const handleStartEditing = useCallback((shapeId: number) => {
    if (!takeoffV2Enabled) return;
    const shape = v2Shapes.find(s => s.id === shapeId);
    if (!shape) return;
    const item = items.find(i => i.id === shape.itemId);
    if (item?.isLocked) {
      toast({ title: "Item is locked", description: "Cannot edit shapes on a locked item.", variant: "destructive" });
      return;
    }
    const coords = shape.coordinates as { type: string; points: Point[] };
    setEditingShapeId(shapeId);
    setEditingPoints(coords?.points || []);
  }, [takeoffV2Enabled, v2Shapes, items, toast]);
  
  // V2: Cancel editing
  const handleCancelEditing = useCallback(() => {
    setEditingShapeId(null);
    setDraggedVertexIndex(null);
    setEditingPoints([]);
  }, []);
  
  // V2: Finish editing and save geometry
  const handleFinishEditing = useCallback(() => {
    if (!editingShapeId || editingPoints.length === 0) return;
    const shape = v2Shapes.find(s => s.id === editingShapeId);
    if (!shape) return;
    const coords = shape.coordinates as { type: string; points: Point[] };
    
    // Recalculate value based on shape type
    let calculatedValue = 0;
    const mmPerPx = pixelsPerUnit || 1;
    if (coords.type === "line" && editingPoints.length >= 2) {
      const pixelLength = calculateDistance(editingPoints[0], editingPoints[1]);
      calculatedValue = (pixelLength / mmPerPx) / 1000; // meters
    } else if (coords.type === "rectangle" && editingPoints.length >= 2) {
      const pixelArea = calculateRectangleArea(editingPoints[0], editingPoints[1]);
      calculatedValue = pixelArea / (mmPerPx * mmPerPx) / 1000000; // sqm
    } else if (coords.type === "polygon" && editingPoints.length >= 3) {
      const pixelArea = calculatePolygonArea(editingPoints);
      calculatedValue = pixelArea / (mmPerPx * mmPerPx) / 1000000; // sqm
    } else if (coords.type === "perimeter" && editingPoints.length >= 3) {
      const pixelPerimeter = calculatePolygonPerimeter(editingPoints);
      calculatedValue = (pixelPerimeter / mmPerPx) / 1000; // meters
    } else if (coords.type === "point") {
      calculatedValue = 1;
    }
    
    updateShapeMutation.mutate({
      shapeId: editingShapeId,
      data: {
        coordinates: { type: coords.type, points: editingPoints },
        calculatedValue,
        mmPerPx,
      },
    });
    toast({ title: "Shape updated" });
    handleCancelEditing();
  }, [editingShapeId, editingPoints, v2Shapes, pixelsPerUnit, updateShapeMutation, toast, handleCancelEditing]);
  
  // V2: Handle vertex drag
  const handleVertexDragMove = useCallback((index: number, newPos: Point) => {
    setEditingPoints(prev => {
      const updated = [...prev];
      updated[index] = newPos;
      return updated;
    });
  }, []);
  
  // V2: Delete selected shape with locked check
  const handleDeleteSelectedShape = useCallback(() => {
    if (!selectedShapeId) return;
    if (isSelectedShapeLocked) {
      toast({ title: "Item is locked", description: "Cannot delete shapes on a locked item.", variant: "destructive" });
      return;
    }
    deleteShapeMutation.mutate(selectedShapeId);
  }, [selectedShapeId, isSelectedShapeLocked, deleteShapeMutation, toast]);
  
  // V2: Keyboard handler for delete
  useEffect(() => {
    if (!takeoffV2Enabled) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Delete" || e.key === "Backspace") {
        // Don't delete if editing text
        if ((e.target as HTMLElement)?.tagName === "INPUT" || (e.target as HTMLElement)?.tagName === "TEXTAREA") return;
        if (editingShapeId) {
          // Escape editing mode
          handleCancelEditing();
        } else if (selectedShapeId) {
          handleDeleteSelectedShape();
        }
      } else if (e.key === "Escape" && editingShapeId) {
        handleCancelEditing();
      } else if (e.key === "Enter" && editingShapeId) {
        handleFinishEditing();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [takeoffV2Enabled, selectedShapeId, editingShapeId, handleDeleteSelectedShape, handleCancelEditing, handleFinishEditing]);
  
  // V2: Handle drawing completion - either create legacy measurement or V2 shape
  const handleDrawingComplete = useCallback((data: {
    type: string;
    coordinates: { type: string; points: Point[] };
    pixelValue: number;
    wallHeight?: number;
  }) => {
    // In V2 mode with a selected item, create a shape
    if (takeoffV2Enabled && selectedItemId) {
      // Calculate real-world value from pixel value
      let calculatedValue = data.pixelValue;
      if (pixelsPerUnit) {
        // Convert based on measurement type
        if (data.type === "line" || data.type === "perimeter") {
          // Length: pixelValue is in pixels, convert to units
          const pixelsPerMm = pixelsPerUnit;
          calculatedValue = (data.pixelValue / pixelsPerMm) / 1000; // to meters
        } else if (data.type === "rectangle" || data.type === "polygon") {
          // Area: pixelValue is in square pixels, convert to sqm
          const pixelsPerMm = pixelsPerUnit;
          const sqMmValue = data.pixelValue / (pixelsPerMm * pixelsPerMm);
          calculatedValue = sqMmValue / 1000000; // to sqm
        } else if (data.type === "count") {
          calculatedValue = 1; // Each count is 1
        }
      }
      
      // Determine shape type from measurement type
      const shapeType = data.coordinates.type;
      
      createShapeMutation.mutate({
        itemId: selectedItemId,
        shapeType,
        points: data.coordinates.points,
        pageId: currentPageId || null,
        calculatedValue,
        label: selectedItem?.name,
      });
      
      toast({
        title: `Shape added to "${selectedItem?.name || 'item'}"`,
        description: `${calculatedValue.toFixed(2)} ${selectedItem?.unit || 'units'}`,
      });
    } else if (takeoffV2Enabled && !selectedItemId) {
      // V2 enabled but no item selected - show warning
      toast({
        title: "Select an item first",
        description: "Please select an item from the Items panel before drawing.",
        variant: "destructive",
      });
    } else {
      // Legacy mode - use the original callback
      onMeasurementComplete(data);
    }
  }, [takeoffV2Enabled, selectedItemId, selectedItem, currentPageId, pixelsPerUnit, createShapeMutation, onMeasurementComplete, toast]);
  
  // Memoize filtered measurements to prevent unnecessary re-renders
  const pageMeasurements = useMemo(() => {
    return measurements.filter(m => m.pageId === currentPageId);
  }, [measurements, currentPageId]);

  const loadPdf = useCallback(async () => {
    if (!pdfUrl) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      const loadingTask = pdfjsLib.getDocument(pdfUrl);
      const pdf = await loadingTask.promise;
      setPdfDoc(pdf);
      if (onTotalPagesChange && pdf.numPages) {
        onTotalPagesChange(pdf.numPages);
      }
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      console.error("Error loading PDF:", errorMessage);
      setError("Failed to load PDF document");
    } finally {
      setIsLoading(false);
    }
  }, [pdfUrl, onTotalPagesChange]);

  const renderPage = useCallback(async (retryAttempt = 0) => {
    if (!pdfDoc || !canvasRef.current) return;
    
    const MAX_RETRIES = 3;
    const MAX_WAIT_TIME = 10000; // 10 seconds max wait for previous render
    
    // Cancel any previous render task properly
    if (renderTaskRef.current) {
      renderTaskRef.current.cancelled = true;
      if (renderTaskRef.current.task && typeof renderTaskRef.current.task.cancel === 'function') {
        try {
          renderTaskRef.current.task.cancel();
          // Wait for the cancelled task to complete
          await renderTaskRef.current.task.promise.catch(() => {});
        } catch (e) {
          // Ignore cancel errors
        }
      }
    }
    
    // Wait for any ongoing render to complete before starting a new one
    const waitStart = Date.now();
    while (isRenderingRef.current) {
      if (Date.now() - waitStart > MAX_WAIT_TIME) {
        console.warn('Timed out waiting for previous render to complete, aborting');
        return; // Bail out instead of proceeding - user can trigger retry
      }
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    
    const thisTask = { task: null as any, cancelled: false };
    renderTaskRef.current = thisTask;
    isRenderingRef.current = true;
    
    if (retryAttempt === 0) {
      setError(null); // Clear any previous error when starting a new render
    }
    
    try {
      const page = await pdfDoc.getPage(currentPage);
      
      // Check if this render was cancelled (user switched pages)
      if (thisTask.cancelled) {
        isRenderingRef.current = false;
        return;
      }
      
      const canvas = canvasRef.current;
      if (!canvas) {
        isRenderingRef.current = false;
        return;
      }
      
      const context = canvas.getContext("2d");
      if (!context) {
        setError("Failed to get canvas context");
        isRenderingRef.current = false;
        return;
      }
      
      // Clear the canvas before rendering
      context.clearRect(0, 0, canvas.width, canvas.height);
      
      // Render PDF at a fixed base scale for quality - zoom is applied via CSS transform
      const viewport = page.getViewport({ scale: BASE_RENDER_SCALE });
      
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      
      setCanvasDimensions({ width: viewport.width, height: viewport.height });
      
      if (onPageDimensions) {
        onPageDimensions(viewport.width, viewport.height);
      }
      
      const renderContext = {
        canvasContext: context,
        viewport: viewport,
      };
      
      const renderTask = page.render(renderContext as any);
      thisTask.task = renderTask;
      
      await renderTask.promise;
      
      // Clear any retry count on successful render
      setRetryCount(0);
    } catch (err: unknown) {
      // Check if this was a cancelled render (not an actual error)
      if (thisTask.cancelled) {
        isRenderingRef.current = false;
        return;
      }
      
      const errorMessage = err instanceof Error ? err.message : String(err);
      
      // Don't show error if render was cancelled
      if (errorMessage.includes("Rendering cancelled")) {
        isRenderingRef.current = false;
        return;
      }
      
      // For canvas conflicts, wait and retry automatically
      if (errorMessage.includes("Cannot use the same canvas")) {
        isRenderingRef.current = false;
        if (retryAttempt < MAX_RETRIES) {
          console.log(`Canvas conflict, retrying render (attempt ${retryAttempt + 1}/${MAX_RETRIES})`);
          await new Promise(resolve => setTimeout(resolve, 100 * (retryAttempt + 1)));
          return renderPage(retryAttempt + 1);
        }
      }
      
      console.error("Error rendering page:", errorMessage);
      setError(`Failed to render page: ${errorMessage}`);
    } finally {
      isRenderingRef.current = false;
    }
  }, [pdfDoc, currentPage, onPageDimensions]); // zoom removed - it's applied via CSS, not PDF rendering

  useEffect(() => {
    loadPdf();
  }, [loadPdf]);

  useEffect(() => {
    if (pdfDoc) {
      renderPage();
    }
  }, [pdfDoc, renderPage]);

  // Handle wheel zoom - zoom in/out with mouse wheel, centered on cursor position
  const handleWheel = useCallback((e: WheelEvent) => {
    e.preventDefault();
    
    const container = containerRef.current;
    if (!container) return;
    
    // Get the scroll container (the element with overflow-auto)
    const scrollContainer = container.querySelector('.overflow-auto') as HTMLElement;
    if (!scrollContainer) return;
    
    // Get mouse position relative to the scroll container
    const rect = scrollContainer.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    // Calculate the position in the document before zoom
    // Account for current scroll position and zoom
    const docXBefore = (scrollContainer.scrollLeft + mouseX) / zoom;
    const docYBefore = (scrollContainer.scrollTop + mouseY) / zoom;
    
    // Calculate new zoom level
    const delta = e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP;
    const newZoom = Math.min(Math.max(zoom + delta, MIN_ZOOM), MAX_ZOOM);
    
    // Calculate new scroll position to keep mouse position over same document point
    const newScrollLeft = docXBefore * newZoom - mouseX;
    const newScrollTop = docYBefore * newZoom - mouseY;
    
    // Apply zoom
    setZoom(newZoom);
    
    // Apply new scroll position after React re-renders
    requestAnimationFrame(() => {
      scrollContainer.scrollLeft = Math.max(0, newScrollLeft);
      scrollContainer.scrollTop = Math.max(0, newScrollTop);
    });
  }, [zoom]);
  
  // Prevent default browser middle-click scroll behavior and handle mouse up outside stage
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    
    const preventMiddleClickScroll = (e: MouseEvent) => {
      if (e.button === 1) {
        e.preventDefault();
      }
    };
    
    const handleGlobalMouseUp = (e: MouseEvent) => {
      if (e.button === 1 && isMiddleButtonPanning) {
        setIsMiddleButtonPanning(false);
      }
    };
    
    // Add wheel zoom handler
    container.addEventListener("wheel", handleWheel, { passive: false });
    container.addEventListener("mousedown", preventMiddleClickScroll);
    window.addEventListener("mouseup", handleGlobalMouseUp);
    
    return () => {
      container.removeEventListener("wheel", handleWheel);
      container.removeEventListener("mousedown", preventMiddleClickScroll);
      window.removeEventListener("mouseup", handleGlobalMouseUp);
    };
  }, [isMiddleButtonPanning, handleWheel]);

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(prev + ZOOM_STEP, MAX_ZOOM));
  };

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(prev - ZOOM_STEP, MIN_ZOOM));
  };

  const handleZoomFit = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      onPageChange(currentPage - 1);
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      onPageChange(currentPage + 1);
    }
  };

  const getMousePosition = (e: any): Point => {
    const stage = e.target.getStage();
    const container = stage.container();
    const rect = container.getBoundingClientRect();
    
    // Get client coordinates
    let clientX: number, clientY: number;
    if (e.evt.touches && e.evt.touches.length > 0) {
      clientX = e.evt.touches[0].clientX;
      clientY = e.evt.touches[0].clientY;
    } else {
      clientX = e.evt.clientX;
      clientY = e.evt.clientY;
    }
    
    // Calculate position relative to the stage container, accounting for CSS zoom transform
    // The container has transform: scale(zoom), so we need to divide by zoom to get unscaled coords
    const x = (clientX - rect.left) / zoom;
    const y = (clientY - rect.top) / zoom;
    
    // Convert from Stage coordinates to PDF-native coordinates
    return {
      x: x / BASE_RENDER_SCALE,
      y: y / BASE_RENDER_SCALE,
    };
  };

  const getClientPosition = (e: any) => {
    if (e.evt.touches && e.evt.touches.length > 0) {
      return { x: e.evt.touches[0].clientX, y: e.evt.touches[0].clientY };
    }
    return { x: e.evt.clientX, y: e.evt.clientY };
  };

  const handleStageMouseDown = (e: any) => {
    const pos = getMousePosition(e);
    const clientPos = getClientPosition(e);
    
    // Middle mouse button (button === 1) enables panning regardless of tool mode
    if (e.evt.button === 1) {
      e.evt.preventDefault();
      setIsMiddleButtonPanning(true);
      setPanStart({ x: clientPos.x - pan.x, y: clientPos.y - pan.y });
      return;
    }
    
    if (mode === "select") {
      if (e.target === e.target.getStage()) {
        onMeasurementSelect(null);
        setIsPanning(true);
        setPanStart({ x: clientPos.x - pan.x, y: clientPos.y - pan.y });
      }
      return;
    }
    
    if (mode === "calibrate") {
      // Click-move-click pattern for calibration (like polygon)
      if (!drawingState.isDrawing) {
        // First click - start the line
        setDrawingState({
          isDrawing: true,
          startPoint: pos,
          currentPoint: pos,
          points: [pos],
        });
      } else {
        // Second click - complete the calibration
        if (drawingState.startPoint) {
          onCalibrationComplete({
            startX: drawingState.startPoint.x,
            startY: drawingState.startPoint.y,
            endX: pos.x,
            endY: pos.y,
          });
        }
        setDrawingState({
          isDrawing: false,
          startPoint: null,
          currentPoint: null,
          points: [],
        });
      }
    } else if (mode === "line") {
      // V2 mode: prevent drawing if no item is selected
      if (takeoffV2Enabled && !selectedItemId) {
        toast({
          title: "Select a Takeoff Item to draw",
          description: "Please select an item from the Items panel before drawing.",
          variant: "destructive",
        });
        return;
      }
      // Click-move-click pattern for line measurement
      if (!drawingState.isDrawing) {
        // First click - start the line
        setDrawingState({
          isDrawing: true,
          startPoint: pos,
          currentPoint: pos,
          points: [pos],
        });
      } else {
        // Second click - complete the line measurement
        if (drawingState.startPoint) {
          const pixelLength = calculateDistance(drawingState.startPoint, pos);
          handleDrawingComplete({
            type: "line",
            coordinates: {
              type: "line",
              points: [drawingState.startPoint, pos],
            },
            pixelValue: pixelLength,
          });
        }
        setDrawingState({
          isDrawing: false,
          startPoint: null,
          currentPoint: null,
          points: [],
        });
      }
    } else if (mode === "rectangle") {
      // V2 mode: prevent drawing if no item is selected
      if (takeoffV2Enabled && !selectedItemId) {
        toast({
          title: "Select a Takeoff Item to draw",
          description: "Please select an item from the Items panel before drawing.",
          variant: "destructive",
        });
        return;
      }
      // Click-move-click pattern for rectangle measurement
      if (!drawingState.isDrawing) {
        // First click - start the rectangle
        setDrawingState({
          isDrawing: true,
          startPoint: pos,
          currentPoint: pos,
          points: [pos],
        });
      } else {
        // Second click - complete the rectangle measurement
        if (drawingState.startPoint) {
          const pixelArea = calculateRectangleArea(drawingState.startPoint, pos);
          handleDrawingComplete({
            type: "rectangle",
            coordinates: {
              type: "rectangle",
              points: [drawingState.startPoint, pos],
            },
            pixelValue: pixelArea,
          });
        }
        setDrawingState({
          isDrawing: false,
          startPoint: null,
          currentPoint: null,
          points: [],
        });
      }
    } else if (mode === "polygon") {
      // V2 mode: prevent drawing if no item is selected
      if (takeoffV2Enabled && !selectedItemId) {
        toast({
          title: "Select a Takeoff Item to draw",
          description: "Please select an item from the Items panel before drawing.",
          variant: "destructive",
        });
        return;
      }
      if (!drawingState.isDrawing) {
        setDrawingState({
          isDrawing: true,
          startPoint: pos,
          currentPoint: pos,
          points: [pos],
        });
      } else {
        const firstPoint = drawingState.points[0];
        const distance = calculateDistance(pos, firstPoint);
        
        if (distance < 15 && drawingState.points.length >= 3) {
          const pixelArea = calculatePolygonArea(drawingState.points);
          handleDrawingComplete({
            type: "polygon",
            coordinates: {
              type: "polygon",
              points: drawingState.points,
            },
            pixelValue: pixelArea,
          });
          setDrawingState({
            isDrawing: false,
            startPoint: null,
            currentPoint: null,
            points: [],
          });
        } else {
          setDrawingState((prev) => ({
            ...prev,
            points: [...prev.points, pos],
          }));
        }
      }
    } else if (mode === "perimeter") {
      // V2 mode: prevent drawing if no item is selected
      if (takeoffV2Enabled && !selectedItemId) {
        toast({
          title: "Select a Takeoff Item to draw",
          description: "Please select an item from the Items panel before drawing.",
          variant: "destructive",
        });
        return;
      }
      if (!drawingState.isDrawing) {
        setDrawingState({
          isDrawing: true,
          startPoint: pos,
          currentPoint: pos,
          points: [pos],
        });
      } else {
        const firstPoint = drawingState.points[0];
        const distance = calculateDistance(pos, firstPoint);
        
        if (distance < 15 && drawingState.points.length >= 3) {
          const pixelPerimeter = calculatePolygonPerimeter(drawingState.points);
          handleDrawingComplete({
            type: "perimeter",
            coordinates: {
              type: "perimeter",
              points: drawingState.points,
            },
            pixelValue: pixelPerimeter,
          });
          setDrawingState({
            isDrawing: false,
            startPoint: null,
            currentPoint: null,
            points: [],
          });
        } else {
          setDrawingState((prev) => ({
            ...prev,
            points: [...prev.points, pos],
          }));
        }
      }
    } else if (mode === "count") {
      // V2 mode: prevent drawing if no item is selected
      if (takeoffV2Enabled && !selectedItemId) {
        toast({
          title: "Select a Takeoff Item to draw",
          description: "Please select an item from the Items panel before drawing.",
          variant: "destructive",
        });
        return;
      }
      handleDrawingComplete({
        type: "count",
        coordinates: {
          type: "point",
          points: [pos],
        },
        pixelValue: 1,
      });
    }
  };

  const handleStageMouseMove = (e: any) => {
    const clientPos = getClientPosition(e);
    
    // Handle middle button panning (works regardless of tool mode)
    if (isMiddleButtonPanning) {
      setPan({
        x: clientPos.x - panStart.x,
        y: clientPos.y - panStart.y,
      });
      return;
    }
    
    if (mode === "select" && isPanning) {
      setPan({
        x: clientPos.x - panStart.x,
        y: clientPos.y - panStart.y,
      });
      return;
    }
    
    // For click-move-click modes, track cursor position when drawing is active
    // This makes the shape follow the cursor between first and second click
    if ((mode === "calibrate" || mode === "line" || mode === "rectangle") && drawingState.isDrawing) {
      const pos = getMousePosition(e);
      setDrawingState((prev) => ({
        ...prev,
        currentPoint: pos,
      }));
      return;
    }
    
    // For polygon and perimeter modes, also track cursor for the preview line
    if ((mode === "polygon" || mode === "perimeter") && drawingState.isDrawing) {
      const pos = getMousePosition(e);
      setDrawingState((prev) => ({
        ...prev,
        currentPoint: pos,
      }));
      return;
    }
  };

  const handleStageMouseUp = (e: any) => {
    // Stop middle button panning
    if (isMiddleButtonPanning) {
      setIsMiddleButtonPanning(false);
      return;
    }
    
    if (mode === "select") {
      setIsPanning(false);
      return;
    }
    
    // All measurement modes use click-move-click, not drag, so skip mouse up
    // Calibrate, line, rectangle, and polygon are all handled via clicks
  };

  const handleDoubleClick = () => {
    if (mode === "polygon" && drawingState.isDrawing && drawingState.points.length >= 3) {
      const pixelArea = calculatePolygonArea(drawingState.points);
      handleDrawingComplete({
        type: "polygon",
        coordinates: {
          type: "polygon",
          points: drawingState.points,
        },
        pixelValue: pixelArea,
      });
      setDrawingState({
        isDrawing: false,
        startPoint: null,
        currentPoint: null,
        points: [],
      });
    }
    
    if (mode === "perimeter" && drawingState.isDrawing && drawingState.points.length >= 3) {
      const pixelPerimeter = calculatePolygonPerimeter(drawingState.points);
      handleDrawingComplete({
        type: "perimeter",
        coordinates: {
          type: "perimeter",
          points: drawingState.points,
        },
        pixelValue: pixelPerimeter,
      });
      setDrawingState({
        isDrawing: false,
        startPoint: null,
        currentPoint: null,
        points: [],
      });
    }
  };

  const handleUndo = useCallback(() => {
    if (drawingState.isDrawing) {
      if ((mode === "polygon" || mode === "perimeter") && drawingState.points.length > 1) {
        setDrawingState((prev) => ({
          ...prev,
          points: prev.points.slice(0, -1),
        }));
      } else {
        setDrawingState({
          isDrawing: false,
          startPoint: null,
          currentPoint: null,
          points: [],
        });
      }
    } else if (selectedMeasurementId && onMeasurementDelete) {
      onMeasurementDelete(selectedMeasurementId);
      onMeasurementSelect(null);
    }
  }, [drawingState, mode, selectedMeasurementId, onMeasurementDelete, onMeasurementSelect]);

  const handleClearDrawing = useCallback(() => {
    setDrawingState({
      isDrawing: false,
      startPoint: null,
      currentPoint: null,
      points: [],
    });
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClearDrawing();
      } else if ((e.key === "z" || e.key === "Z") && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        handleUndo();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedMeasurementId && onMeasurementDelete && !drawingState.isDrawing) {
          e.preventDefault();
          onMeasurementDelete(selectedMeasurementId);
          onMeasurementSelect(null);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleUndo, handleClearDrawing, selectedMeasurementId, onMeasurementDelete, onMeasurementSelect, drawingState.isDrawing]);

  const handleMeasurementClick = (measurement: TakeoffMeasurement) => {
    if (mode === "select") {
      onMeasurementSelect(measurement.id);
    }
  };
  
  // Handle mousedown on measurement shapes - allow middle button to pass through for panning
  const handleMeasurementMouseDown = (e: any) => {
    // Middle button (button === 1) should trigger panning, not interact with measurement
    if (e.evt.button === 1) {
      e.evt.preventDefault();
      const clientPos = { x: e.evt.clientX, y: e.evt.clientY };
      setIsMiddleButtonPanning(true);
      setPanStart({ x: clientPos.x - pan.x, y: clientPos.y - pan.y });
      // Cancel the event so it doesn't trigger any shape interaction
      e.cancelBubble = true;
    }
  };

  // Format saved measurement for display on canvas overlay
  const formatSavedMeasurement = (measurement: TakeoffMeasurement): string => {
    if (measurement.name) return measurement.name;
    // Use the stored value and unit from the database
    // Fallback to formatMeasurement if value/unit not properly set
    if (typeof measurement.value !== 'number' || measurement.value === 0 || !measurement.unit) {
      // If no calibrated value available, show "(not calibrated)"
      return "(not calibrated)";
    }
    return `${measurement.value.toFixed(2)} ${measurement.unit}`;
  };

  const renderMeasurement = (measurement: TakeoffMeasurement) => {
    const isSelected = selectedMeasurementId === measurement.id;
    const coords = measurement.coordinates as { type: string; points: Point[] } | null;
    
    if (!coords || !coords.points || coords.points.length === 0) return null;
    
    const color = isSelected ? COLORS.selected : (measurement.color || COLORS.line);
    const strokeWidth = isSelected ? 1.5 : 1;
    
    switch (coords.type) {
      case "line":
        if (coords.points.length < 2) return null;
        return (
          <Group key={measurement.id} onClick={() => handleMeasurementClick(measurement)} onMouseDown={handleMeasurementMouseDown}>
            <Line
              points={[coords.points[0].x, coords.points[0].y, coords.points[1].x, coords.points[1].y]}
              stroke={color}
              strokeWidth={strokeWidth}
              lineCap="round"
            />
            <Text
              x={(coords.points[0].x + coords.points[1].x) / 2 + 5}
              y={(coords.points[0].y + coords.points[1].y) / 2 - 10}
              text={formatSavedMeasurement(measurement)}
              fontSize={12}
              fill={color}
              fontStyle="bold"
            />
          </Group>
        );
      
      case "rectangle":
        if (coords.points.length < 2) return null;
        const rectX = Math.min(coords.points[0].x, coords.points[1].x);
        const rectY = Math.min(coords.points[0].y, coords.points[1].y);
        const rectW = Math.abs(coords.points[1].x - coords.points[0].x);
        const rectH = Math.abs(coords.points[1].y - coords.points[0].y);
        return (
          <Group key={measurement.id} onClick={() => handleMeasurementClick(measurement)} onMouseDown={handleMeasurementMouseDown}>
            <Rect
              x={rectX}
              y={rectY}
              width={rectW}
              height={rectH}
              stroke={color}
              strokeWidth={strokeWidth}
              fill={`${color}15`}
            />
            <Text
              x={rectX + rectW / 2 - 20}
              y={rectY + rectH / 2 - 6}
              text={formatSavedMeasurement(measurement)}
              fontSize={12}
              fill={color}
              fontStyle="bold"
            />
          </Group>
        );
      
      case "polygon":
        if (coords.points.length < 3) return null;
        const flatPoints = coords.points.flatMap((p) => [p.x, p.y]);
        const centroid = {
          x: coords.points.reduce((sum, p) => sum + p.x, 0) / coords.points.length,
          y: coords.points.reduce((sum, p) => sum + p.y, 0) / coords.points.length,
        };
        return (
          <Group key={measurement.id} onClick={() => handleMeasurementClick(measurement)} onMouseDown={handleMeasurementMouseDown}>
            <Line
              points={flatPoints}
              closed
              stroke={color}
              strokeWidth={strokeWidth}
              fill={`${color}15`}
            />
            <Text
              x={centroid.x - 20}
              y={centroid.y - 6}
              text={formatSavedMeasurement(measurement)}
              fontSize={12}
              fill={color}
              fontStyle="bold"
            />
          </Group>
        );
      
      case "perimeter":
        if (coords.points.length < 3) return null;
        const perimeterFlatPoints = coords.points.flatMap((p) => [p.x, p.y]);
        const perimeterCentroid = {
          x: coords.points.reduce((sum, p) => sum + p.x, 0) / coords.points.length,
          y: coords.points.reduce((sum, p) => sum + p.y, 0) / coords.points.length,
        };
        return (
          <Group key={measurement.id} onClick={() => handleMeasurementClick(measurement)} onMouseDown={handleMeasurementMouseDown}>
            <Line
              points={perimeterFlatPoints}
              closed
              stroke={color}
              strokeWidth={strokeWidth}
              dash={[6, 3]}
              fill="transparent"
            />
            <Text
              x={perimeterCentroid.x - 30}
              y={perimeterCentroid.y - 6}
              text={formatSavedMeasurement(measurement)}
              fontSize={12}
              fill={color}
              fontStyle="bold"
            />
          </Group>
        );
      
      case "point":
        return (
          <Group key={measurement.id} onClick={() => handleMeasurementClick(measurement)} onMouseDown={handleMeasurementMouseDown}>
            <Circle
              x={coords.points[0].x}
              y={coords.points[0].y}
              radius={isSelected ? 12 : 10}
              fill={color}
            />
            <Text
              x={coords.points[0].x - 4}
              y={coords.points[0].y - 5}
              text={measurement.name || "#"}
              fontSize={10}
              fill="#FFFFFF"
              fontStyle="bold"
            />
          </Group>
        );
      
      default:
        return null;
    }
  };

  const renderDrawingPreview = () => {
    if (!drawingState.isDrawing) return null;
    
    if (mode === "calibrate" && drawingState.startPoint && drawingState.currentPoint) {
      const distance = calculateDistance(drawingState.startPoint, drawingState.currentPoint);
      return (
        <Group>
          <Line
            points={[
              drawingState.startPoint.x,
              drawingState.startPoint.y,
              drawingState.currentPoint.x,
              drawingState.currentPoint.y,
            ]}
            stroke={COLORS.calibration}
            strokeWidth={1.5}
            dash={[8, 4]}
          />
          <Text
            x={(drawingState.startPoint.x + drawingState.currentPoint.x) / 2 + 5}
            y={(drawingState.startPoint.y + drawingState.currentPoint.y) / 2 - 15}
            text={`${distance.toFixed(0)} px`}
            fontSize={12}
            fill={COLORS.calibration}
            fontStyle="bold"
          />
        </Group>
      );
    }
    
    if (mode === "line" && drawingState.startPoint && drawingState.currentPoint) {
      const distance = calculateDistance(drawingState.startPoint, drawingState.currentPoint);
      return (
        <Group>
          <Line
            points={[
              drawingState.startPoint.x,
              drawingState.startPoint.y,
              drawingState.currentPoint.x,
              drawingState.currentPoint.y,
            ]}
            stroke={COLORS.line}
            strokeWidth={1}
            lineCap="round"
          />
          <Text
            x={(drawingState.startPoint.x + drawingState.currentPoint.x) / 2 + 5}
            y={(drawingState.startPoint.y + drawingState.currentPoint.y) / 2 - 15}
            text={formatMeasurement(distance, pixelsPerUnit, scaleUnit, "length")}
            fontSize={12}
            fill={COLORS.line}
            fontStyle="bold"
          />
        </Group>
      );
    }
    
    if (mode === "rectangle" && drawingState.startPoint && drawingState.currentPoint) {
      const rectX = Math.min(drawingState.startPoint.x, drawingState.currentPoint.x);
      const rectY = Math.min(drawingState.startPoint.y, drawingState.currentPoint.y);
      const rectW = Math.abs(drawingState.currentPoint.x - drawingState.startPoint.x);
      const rectH = Math.abs(drawingState.currentPoint.y - drawingState.startPoint.y);
      const area = rectW * rectH;
      return (
        <Group>
          <Rect
            x={rectX}
            y={rectY}
            width={rectW}
            height={rectH}
            stroke={COLORS.rectangle}
            strokeWidth={1}
            fill={`${COLORS.rectangle}15`}
          />
          <Text
            x={rectX + rectW / 2 - 30}
            y={rectY + rectH / 2 - 6}
            text={formatMeasurement(area, pixelsPerUnit, scaleUnit, "area")}
            fontSize={12}
            fill={COLORS.rectangle}
            fontStyle="bold"
          />
        </Group>
      );
    }
    
    if (mode === "polygon" && drawingState.points.length > 0) {
      const points = [...drawingState.points];
      if (drawingState.currentPoint) {
        points.push(drawingState.currentPoint);
      }
      const flatPoints = points.flatMap((p) => [p.x, p.y]);
      const area = points.length >= 3 ? calculatePolygonArea(points) : 0;
      const centroid = points.length >= 3 ? {
        x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
        y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
      } : null;
      
      return (
        <Group>
          <Line
            points={flatPoints}
            stroke={COLORS.polygon}
            strokeWidth={1}
            closed={points.length >= 3}
            fill={points.length >= 3 ? `${COLORS.polygon}15` : "transparent"}
          />
          {centroid && area > 0 && (
            <Text
              x={centroid.x - 30}
              y={centroid.y - 6}
              text={formatMeasurement(area, pixelsPerUnit, scaleUnit, "area")}
              fontSize={12}
              fill={COLORS.polygon}
              fontStyle="bold"
            />
          )}
        </Group>
      );
    }
    
    if (mode === "perimeter" && drawingState.points.length > 0) {
      const points = [...drawingState.points];
      if (drawingState.currentPoint) {
        points.push(drawingState.currentPoint);
      }
      const flatPoints = points.flatMap((p) => [p.x, p.y]);
      const perimeter = calculatePolygonPerimeter(points);
      const centroid = points.length >= 3 ? {
        x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
        y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
      } : null;
      
      return (
        <Group>
          <Line
            points={flatPoints}
            stroke={COLORS.perimeter}
            strokeWidth={1}
            dash={[6, 3]}
            closed={points.length >= 3}
            fill="transparent"
          />
          {centroid && (
            <Text
              x={centroid.x - 30}
              y={centroid.y - 6}
              text={formatMeasurement(perimeter, pixelsPerUnit, scaleUnit, "length")}
              fontSize={12}
              fill={COLORS.perimeter}
              fontStyle="bold"
            />
          )}
        </Group>
      );
    }
    
    return null;
  };

  const getModeIcon = () => {
    switch (mode) {
      case "select":
        return <MousePointer className="h-4 w-4" />;
      case "calibrate":
        return <Ruler className="h-4 w-4" />;
      case "line":
        return <Move className="h-4 w-4" />;
      case "rectangle":
        return <Square className="h-4 w-4" />;
      case "polygon":
        return <Hexagon className="h-4 w-4" />;
      case "perimeter":
        return <BoxSelect className="h-4 w-4" />;
      case "count":
        return <Hash className="h-4 w-4" />;
      default:
        return null;
    }
  };

  const getCursor = () => {
    // Middle button panning shows grabbing cursor regardless of mode
    if (isMiddleButtonPanning) {
      return "grabbing";
    }
    
    switch (mode) {
      case "select":
        return isPanning ? "grabbing" : "grab";
      case "calibrate":
      case "line":
      case "rectangle":
      case "polygon":
      case "perimeter":
        return "crosshair";
      case "count":
        return "cell";
      default:
        return "default";
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col h-full bg-muted/50 rounded-md overflow-hidden"
      data-testid="pdf-viewer-container"
    >
      <div className="flex items-center justify-between gap-2 p-2 bg-background/95 border-b backdrop-blur supports-[backdrop-filter]:bg-background/60 overflow-x-auto min-w-0">
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={handlePrevPage}
                disabled={currentPage <= 1}
                data-testid="btn-prev-page"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Previous page</TooltipContent>
          </Tooltip>
          <span className="text-sm font-medium px-2" data-testid="text-page-number">
            {currentPage} / {totalPages}
          </span>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleNextPage}
                disabled={currentPage >= totalPages}
                data-testid="btn-next-page"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Next page</TooltipContent>
          </Tooltip>
        </div>
        
        <div className="h-4 w-px bg-border" />
        
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="flex items-center gap-1.5 px-2.5 py-1 font-medium">
            {getModeIcon()}
            <span className="capitalize">{mode}</span>
          </Badge>
          
          <DropdownMenu>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-7 gap-1.5 text-xs" data-testid="btn-set-scale">
                    <Ruler className="h-3.5 w-3.5" />
                    {pixelsPerUnit ? (selectedPresetScale || "Calibrated") : "Set Scale"}
                    <ChevronDown className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent>Set drawing scale</TooltipContent>
            </Tooltip>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuLabel className="text-xs">Preset Scales</DropdownMenuLabel>
              {PRESET_SCALES.map((scale) => (
                <DropdownMenuItem
                  key={scale.label}
                  onClick={() => {
                    setSelectedPresetScale(scale.label);
                    setScaleDialogOpen(true);
                  }}
                  data-testid={`scale-preset-${scale.ratio}`}
                >
                  <span className="font-medium">{scale.label}</span>
                  <span className="ml-auto text-xs text-muted-foreground">{scale.description}</span>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  setSelectedPresetScale("");
                }}
                data-testid="scale-calibrate-manual"
              >
                <Ruler className="h-4 w-4 mr-2" />
                Draw to Calibrate
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          
          {pixelsPerUnit && (
            <Badge variant="outline" className="px-2.5 py-1 text-xs font-normal bg-accent/10">
              Scale: {pixelsPerUnit.toFixed(1)} px/{scaleUnit}
            </Badge>
          )}
          
          <div className="h-4 w-px bg-border" />
          
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleUndo}
                disabled={!drawingState.isDrawing && !selectedMeasurementId}
                data-testid="btn-undo"
              >
                <Undo2 className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Undo (Ctrl+Z)</TooltipContent>
          </Tooltip>
          {selectedMeasurementId && onMeasurementDelete && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    onMeasurementDelete(selectedMeasurementId);
                    onMeasurementSelect(null);
                  }}
                  data-testid="btn-delete-measurement"
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Delete selected (Delete)</TooltipContent>
            </Tooltip>
          )}
          {/* V2: Link legacy measurement to item button */}
          {takeoffV2Enabled && selectedMeasurementId && items.length > 0 && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setMigrationDialogOpen(true)}
                  data-testid="btn-link-measurement-to-item"
                >
                  <ArrowRightLeft className="h-4 w-4 text-primary" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Link to Item</TooltipContent>
            </Tooltip>
          )}
        </div>
        
        <div className="h-4 w-px bg-border" />
        
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleZoomOut}
                disabled={zoom <= MIN_ZOOM}
                data-testid="btn-zoom-out"
              >
                <ZoomOut className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Zoom out</TooltipContent>
          </Tooltip>
          <span className="text-sm font-medium w-12 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleZoomIn}
                disabled={zoom >= MAX_ZOOM}
                data-testid="btn-zoom-in"
              >
                <ZoomIn className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Zoom in</TooltipContent>
          </Tooltip>
          <DropdownMenu>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" data-testid="btn-zoom-presets">
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent>Zoom presets</TooltipContent>
            </Tooltip>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setZoom(0.5)} data-testid="zoom-50">
                50%
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setZoom(0.75)} data-testid="zoom-75">
                75%
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setZoom(1)} data-testid="zoom-100">
                100%
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setZoom(1.5)} data-testid="zoom-150">
                150%
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setZoom(2)} data-testid="zoom-200">
                200%
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleZoomFit}
                data-testid="btn-zoom-fit"
              >
                <Maximize2 className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Fit to view</TooltipContent>
          </Tooltip>
        </div>
      </div>
      
      <div className="flex-1 overflow-auto relative">
        {isLoading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/80 z-10 gap-4">
            <Skeleton className="h-8 w-48" />
            <div className="flex gap-2">
              <Skeleton className="h-3 w-3 rounded-full animate-pulse" />
              <Skeleton className="h-3 w-3 rounded-full animate-pulse" style={{ animationDelay: "150ms" }} />
              <Skeleton className="h-3 w-3 rounded-full animate-pulse" style={{ animationDelay: "300ms" }} />
            </div>
            <p className="text-sm text-muted-foreground">Loading PDF...</p>
          </div>
        )}
        
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/80 z-10 gap-3">
            <div className="text-destructive text-sm font-medium">Page Rendering Error</div>
            <div className="text-destructive/80 text-xs max-w-md text-center">{error}</div>
            <Button 
              size="sm" 
              variant="outline"
              onClick={() => {
                setError(null);
                setRetryCount(prev => prev + 1);
                renderPage();
              }}
              data-testid="button-retry-render"
            >
              Retry
            </Button>
          </div>
        )}
        
        <div
          className="relative inline-block min-w-full min-h-full"
          style={{ cursor: getCursor() }}
        >
          <canvas
            ref={canvasRef}
            data-testid="canvas-pdf"
            className="block"
            style={{
              transform: `scale(${zoom}) translate(${pan.x / zoom}px, ${pan.y / zoom}px)`,
              transformOrigin: "top left",
            }}
          />
          
          <div
            className="absolute top-0 left-0"
            style={{
              width: canvasDimensions.width,
              height: canvasDimensions.height,
              transform: `scale(${zoom}) translate(${pan.x / zoom}px, ${pan.y / zoom}px)`,
              transformOrigin: "top left",
              pointerEvents: "auto",
            }}
          >
            <Stage
              width={canvasDimensions.width}
              height={canvasDimensions.height}
              onMouseDown={handleStageMouseDown}
              onMouseMove={handleStageMouseMove}
              onMouseUp={handleStageMouseUp}
              onDblClick={handleDoubleClick}
              onTouchStart={handleStageMouseDown}
              onTouchMove={handleStageMouseMove}
              onTouchEnd={handleStageMouseUp}
              data-testid="stage-measurements"
            >
              <Layer>
                {/* Scale to convert from PDF-native coords to screen coords */}
                {/* Zoom and pan are handled by CSS transform on parent div */}
                <Group
                  scaleX={BASE_RENDER_SCALE}
                  scaleY={BASE_RENDER_SCALE}
                >
                  {pageMeasurements.map(renderMeasurement)}
                  
                  {/* V2: Render shapes linked to takeoff items */}
                  {takeoffV2Enabled && pageV2Shapes.map((shape) => {
                    const isEditing = editingShapeId === shape.id;
                    const isSelected = selectedShapeId === shape.id;
                    const isItemSelected = selectedItemId === shape.itemId;
                    const item = items.find(i => i.id === shape.itemId);
                    const color = item?.color || "#3B82F6";
                    const coords = shape.coordinates as { type: string; points: { x: number; y: number }[] };
                    const displayPoints = isEditing ? editingPoints : (coords?.points || []);
                    
                    if (!displayPoints.length) return null;
                    
                    if (coords.type === "line") {
                      return (
                        <React.Fragment key={`v2-shape-${shape.id}`}>
                          <Line
                            points={displayPoints.flatMap(p => [p.x, p.y])}
                            stroke={color}
                            strokeWidth={isSelected || isItemSelected ? 4 : 2}
                            opacity={isItemSelected ? 1 : 0.7}
                            onClick={() => {
                              setSelectedShapeId(shape.id);
                              onItemSelect?.(shape.itemId);
                            }}
                            onDblClick={() => handleStartEditing(shape.id)}
                            onContextMenu={(e) => {
                              e.evt.preventDefault();
                              setSelectedShapeId(shape.id);
                              setMoveToDialogOpen(true);
                            }}
                          />
                          {isEditing && displayPoints.map((pt, idx) => (
                            <Circle
                              key={`edit-handle-${shape.id}-${idx}`}
                              x={pt.x}
                              y={pt.y}
                              radius={6}
                              fill="#fff"
                              stroke={color}
                              strokeWidth={2}
                              draggable
                              onDragMove={(e) => {
                                const pos = e.target.position();
                                handleVertexDragMove(idx, { x: pos.x, y: pos.y });
                              }}
                              onDragEnd={handleFinishEditing}
                            />
                          ))}
                        </React.Fragment>
                      );
                    }
                    
                    if (coords.type === "rectangle" && displayPoints.length >= 2) {
                      const [p1, p2] = displayPoints;
                      const x = Math.min(p1.x, p2.x);
                      const y = Math.min(p1.y, p2.y);
                      const width = Math.abs(p2.x - p1.x);
                      const height = Math.abs(p2.y - p1.y);
                      return (
                        <React.Fragment key={`v2-shape-${shape.id}`}>
                          <Rect
                            x={x}
                            y={y}
                            width={width}
                            height={height}
                            stroke={color}
                            strokeWidth={isSelected || isItemSelected ? 3 : 2}
                            fill={`${color}33`}
                            opacity={isItemSelected ? 1 : 0.7}
                            onClick={() => {
                              setSelectedShapeId(shape.id);
                              onItemSelect?.(shape.itemId);
                            }}
                            onDblClick={() => handleStartEditing(shape.id)}
                            onContextMenu={(e) => {
                              e.evt.preventDefault();
                              setSelectedShapeId(shape.id);
                              setMoveToDialogOpen(true);
                            }}
                          />
                          {isEditing && displayPoints.map((pt, idx) => (
                            <Circle
                              key={`edit-handle-${shape.id}-${idx}`}
                              x={pt.x}
                              y={pt.y}
                              radius={6}
                              fill="#fff"
                              stroke={color}
                              strokeWidth={2}
                              draggable
                              onDragMove={(e) => {
                                const pos = e.target.position();
                                handleVertexDragMove(idx, { x: pos.x, y: pos.y });
                              }}
                              onDragEnd={handleFinishEditing}
                            />
                          ))}
                        </React.Fragment>
                      );
                    }
                    
                    if ((coords.type === "polygon" || coords.type === "perimeter") && displayPoints.length >= 3) {
                      return (
                        <React.Fragment key={`v2-shape-${shape.id}`}>
                          <Line
                            points={[...displayPoints.flatMap(p => [p.x, p.y]), displayPoints[0].x, displayPoints[0].y]}
                            stroke={color}
                            strokeWidth={isSelected || isItemSelected ? 3 : 2}
                            fill={coords.type === "polygon" ? `${color}33` : undefined}
                            closed={true}
                            opacity={isItemSelected ? 1 : 0.7}
                            onClick={() => {
                              setSelectedShapeId(shape.id);
                              onItemSelect?.(shape.itemId);
                            }}
                            onDblClick={() => handleStartEditing(shape.id)}
                            onContextMenu={(e) => {
                              e.evt.preventDefault();
                              setSelectedShapeId(shape.id);
                              setMoveToDialogOpen(true);
                            }}
                          />
                          {isEditing && displayPoints.map((pt, idx) => (
                            <Circle
                              key={`edit-handle-${shape.id}-${idx}`}
                              x={pt.x}
                              y={pt.y}
                              radius={6}
                              fill="#fff"
                              stroke={color}
                              strokeWidth={2}
                              draggable
                              onDragMove={(e) => {
                                const pos = e.target.position();
                                handleVertexDragMove(idx, { x: pos.x, y: pos.y });
                              }}
                              onDragEnd={handleFinishEditing}
                            />
                          ))}
                        </React.Fragment>
                      );
                    }
                    
                    if (coords.type === "point") {
                      const point = displayPoints[0];
                      return (
                        <Circle
                          key={`v2-shape-${shape.id}`}
                          x={point.x}
                          y={point.y}
                          radius={isSelected || isItemSelected ? 10 : 8}
                          fill={color}
                          opacity={isItemSelected ? 1 : 0.7}
                          draggable={isEditing}
                          onClick={() => {
                            setSelectedShapeId(shape.id);
                            onItemSelect?.(shape.itemId);
                          }}
                          onDblClick={() => handleStartEditing(shape.id)}
                          onDragMove={(e) => {
                            if (isEditing) {
                              const pos = e.target.position();
                              handleVertexDragMove(0, { x: pos.x, y: pos.y });
                            }
                          }}
                          onDragEnd={() => {
                            if (isEditing) handleFinishEditing();
                          }}
                          onContextMenu={(e) => {
                            e.evt.preventDefault();
                            setSelectedShapeId(shape.id);
                            setMoveToDialogOpen(true);
                          }}
                        />
                      );
                    }
                    
                    return null;
                  })}
                  
                  {renderDrawingPreview()}
                </Group>
              </Layer>
            </Stage>
          </div>
        </div>
      </div>
      
      {mode === "polygon" && drawingState.isDrawing && (
        <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-background/95 px-3 py-2 rounded-md text-xs text-muted-foreground shadow-md">
          Click to add points. Double-click or click near first point to close polygon.
        </div>
      )}
      
      {mode === "perimeter" && drawingState.isDrawing && (
        <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-background/95 px-3 py-2 rounded-md text-xs text-muted-foreground shadow-md">
          Click to add points around the room. Close near first point to measure total perimeter.
        </div>
      )}
      
      {mode === "calibrate" && !drawingState.isDrawing && (
        <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-background/95 px-3 py-2 rounded-md text-xs text-muted-foreground shadow-md">
          Draw a line along a known dimension to calibrate the scale.
        </div>
      )}
      
      <Dialog open={scaleDialogOpen} onOpenChange={setScaleDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Apply Preset Scale: {selectedPresetScale}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Paper Size</Label>
              <Select value={selectedPaperSize} onValueChange={setSelectedPaperSize}>
                <SelectTrigger data-testid="select-paper-size">
                  <SelectValue placeholder="Select paper size" />
                </SelectTrigger>
                <SelectContent>
                  {PAPER_SIZES.map((paper) => (
                    <SelectItem key={paper.label} value={paper.label} data-testid={`paper-size-${paper.label}`}>
                      {paper.label} ({paper.width} x {paper.height} mm)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Select the paper size of your drawing to calculate the correct scale factor.
              </p>
            </div>
            {selectedPresetScale && selectedPaperSize && canvasDimensions.width > 0 && (
              <div className="p-3 bg-muted rounded-md text-xs space-y-1">
                <p className="font-medium">Scale calculation preview:</p>
                <p>Drawing scale: {selectedPresetScale}</p>
                <p>Paper: {selectedPaperSize}</p>
                <p>PDF canvas: {canvasDimensions.width} x {canvasDimensions.height} px</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setScaleDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                const scale = PRESET_SCALES.find(s => s.label === selectedPresetScale);
                if (scale && onPresetScaleApply) {
                  onPresetScaleApply(scale.ratio, selectedPaperSize, canvasDimensions);
                }
                setScaleDialogOpen(false);
              }}
              disabled={!selectedPresetScale || !selectedPaperSize}
              data-testid="btn-apply-scale"
            >
              Apply Scale
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* V2: Move shape to different item dialog */}
      <Dialog open={moveToDialogOpen} onOpenChange={setMoveToDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Move Shape to Item</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Select Target Item</Label>
              <Select value={moveTargetItemId} onValueChange={setMoveTargetItemId}>
                <SelectTrigger data-testid="select-move-target-item">
                  <SelectValue placeholder="Select item..." />
                </SelectTrigger>
                <SelectContent>
                  {items.filter(i => i.id !== (v2Shapes.find(s => s.id === selectedShapeId)?.itemId) && !i.isLocked).map((item) => (
                    <SelectItem key={item.id} value={String(item.id)} data-testid={`move-target-${item.id}`}>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: item.color || "#3B82F6" }}
                        />
                        <span>{item.name}</span>
                        <span className="text-xs text-muted-foreground">({item.unit})</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="flex gap-2">
              <Button
                variant="destructive"
                size="sm"
                disabled={isSelectedShapeLocked}
                onClick={() => {
                  if (isSelectedShapeLocked) {
                    toast({ title: "Item is locked", description: "Cannot delete shapes on a locked item.", variant: "destructive" });
                    return;
                  }
                  handleDeleteSelectedShape();
                  setMoveToDialogOpen(false);
                }}
                data-testid="btn-delete-shape"
              >
                <Trash2 className="h-4 w-4 mr-1" />
                {isSelectedShapeLocked ? "Locked" : "Delete Shape"}
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMoveToDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleMoveShape}
              disabled={!moveTargetItemId || isSelectedShapeLocked}
              data-testid="btn-move-shape"
            >
              <Move className="h-4 w-4 mr-1" />
              {isSelectedShapeLocked ? "Source Locked" : "Move Shape"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* V2: Migrate legacy measurement to item dialog */}
      <Dialog open={migrationDialogOpen} onOpenChange={setMigrationDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Link Measurement to Item</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-muted-foreground">
              This will create a shape from the legacy measurement and add it to the selected item.
              The measurement will be marked as migrated.
            </p>
            <div className="space-y-2">
              <Label>Select Target Item</Label>
              <Select value={migrationTargetItemId} onValueChange={setMigrationTargetItemId}>
                <SelectTrigger data-testid="select-migration-target-item">
                  <SelectValue placeholder="Select item..." />
                </SelectTrigger>
                <SelectContent>
                  {items.filter(i => !i.isLocked).map((item) => (
                    <SelectItem key={item.id} value={String(item.id)} data-testid={`migration-target-${item.id}`}>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: item.color || "#3B82F6" }}
                        />
                        <span>{item.name}</span>
                        <span className="text-xs text-muted-foreground">({item.unit})</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMigrationDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleMigrateMeasurement}
              disabled={!migrationTargetItemId || migrateMeasurementMutation.isPending}
              data-testid="btn-migrate-measurement"
            >
              {migrateMeasurementMutation.isPending ? (
                <span className="animate-spin mr-1">...</span>
              ) : (
                <Link2 className="h-4 w-4 mr-1" />
              )}
              Link to Item
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default PdfMeasurementViewer;
