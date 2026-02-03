import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { Stage, Layer, Image as KonvaImage, Line, Circle, Group, Text, Rect } from "react-konva";
import Konva from "konva";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { PlanChat } from "@/components/plan-chat";
import { RepeatingGroups } from "@/components/repeating-groups";
import LiveAnalysisOverlay from "@/components/live-analysis-overlay";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  MousePointer2,
  Ruler,
  Square,
  Hexagon,
  Plus,
  Minus,
  ChevronLeft,
  ChevronRight,
  Target,
  Trash2,
  RotateCcw,
  Hash,
  Maximize2,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronsUpDown,
  PlusCircle,
  Sliders,
  ChevronDown,
  ChevronUp,
  Loader2,
  Brain,
  Layers,
  Link,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Sparkles,
  Eye,
  EyeOff,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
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
import type { TakeoffMeasurement, InsertTakeoffMeasurement } from "@shared/client-schema";
import { TAKEOFF_ITEM_TYPES, TAKEOFF_CATEGORIES } from "@shared/client-schema";

type MeasurementTool = "select" | "calibrate" | "length" | "area" | "wall_area" | "count";

interface Point {
  x: number;
  y: number;
}

interface CalibrationLine {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  realLength: number;
}

interface TakeoffPdfViewerProps {
  takeoffId: number;
  jobId: string;
  pdfUrl: string;
  pageCount: number;
  initialPage?: number;
  measurements?: TakeoffMeasurement[];
  onMeasurementCreate: (measurement: InsertTakeoffMeasurement) => Promise<void>;
  onMeasurementUpdate: (id: number, data: Partial<TakeoffMeasurement>) => Promise<void>;
  onMeasurementDelete: (id: number) => Promise<void>;
  onCalibrationSave: (pageId: number, mmPerPx: number, calibrationLine: CalibrationLine) => Promise<void>;
}

const LEVEL_OPTIONS = ["Ground", "First", "Second", "Third", "Roof", "Basement"];

// Common architectural drawing scales (scale:1 means 1mm on drawing = X mm in reality)
const PRESET_SCALES = [
  { label: "1:10", ratio: 10 },
  { label: "1:20", ratio: 20 },
  { label: "1:50", ratio: 50 },
  { label: "1:100", ratio: 100 },
  { label: "1:200", ratio: 200 },
  { label: "1:500", ratio: 500 },
  { label: "1:1000", ratio: 1000 },
];

// Standard paper sizes in mm (longEdge x shortEdge for consistent calculations)
// We store the larger dimension as longEdge and smaller as shortEdge
const PAPER_SIZES = [
  { label: "A0", longEdge: 1189, shortEdge: 841 },
  { label: "A1", longEdge: 841, shortEdge: 594 },
  { label: "A2", longEdge: 594, shortEdge: 420 },
  { label: "A3", longEdge: 420, shortEdge: 297 },
  { label: "A4", longEdge: 297, shortEdge: 210 },
  { label: "ARCH A", longEdge: 305, shortEdge: 229 },
  { label: "ARCH B", longEdge: 457, shortEdge: 305 },
  { label: "ARCH C", longEdge: 610, shortEdge: 457 },
  { label: "ARCH D", longEdge: 914, shortEdge: 610 },
  { label: "ARCH E", longEdge: 1219, shortEdge: 914 },
];

const TOOL_CONFIG: Record<MeasurementTool, { label: string; icon: typeof MousePointer2; color: string }> = {
  select: { label: "Select", icon: MousePointer2, color: "#6B7280" },
  calibrate: { label: "Calibrate", icon: Target, color: "#F59E0B" },
  length: { label: "Length", icon: Ruler, color: "#00B4D8" },
  area: { label: "Area", icon: Hexagon, color: "#10B981" },
  wall_area: { label: "Wall Area", icon: Square, color: "#8B5CF6" },
  count: { label: "Count", icon: Hash, color: "#EC4899" },
};

type MeasurementTypeFilter = "all" | "walls" | "ceilings" | "areas" | "lengths" | "counts";

interface MeasurementGroup {
  id: string;
  label: string;
  color: string;
  icon: typeof MousePointer2;
  measurements: TakeoffMeasurement[];
  total: number;
  unit: string;
}

interface TakeoffParameter {
  id: number;
  jobId: string;
  name: string;
  paramType: string;
  value: number;
  unit: string;
  category?: string;
  tradeColor?: string;
  measurementIds?: number[];
}

interface ScopeItem {
  id: number;
  jobId: string;
  parentId?: number | null;
  sortOrder?: number;
  code?: string | null;
  name: string;
  trade?: string | null;
  category?: string | null;
  tradeColor?: string | null;
  unit?: string | null;
  aiQuantity?: number | null;
  aiConfidence?: number | null;
  validatedQuantity?: number | null;
  finalQuantity?: number | null;
  scopeDescription?: string | null;
  scopeNotes?: string | null;
  defaultUnitCost?: number | null;
  defaultMarginPercent?: number | null;
  status: "proposed" | "in_takeoff" | "validated" | "budgeted" | "locked";
  isFromAi?: boolean;
  isManuallyAdded?: boolean;
  isDeleted?: boolean;
  createdAt: string;
  updatedAt: string;
}

const SCOPE_STATUS_CONFIG: Record<string, { label: string; color: string; icon: typeof CheckCircle2 }> = {
  proposed: { label: "Proposed", color: "#6B7280", icon: Brain },
  in_takeoff: { label: "In Takeoff", color: "#F59E0B", icon: Ruler },
  validated: { label: "Validated", color: "#10B981", icon: CheckCircle2 },
  budgeted: { label: "Budgeted", color: "#3B82F6", icon: CheckCircle2 },
  locked: { label: "Locked", color: "#8B5CF6", icon: Lock },
};

const TRADE_COLORS = [
  { label: "Blue", value: "#3B82F6" },
  { label: "Green", value: "#10B981" },
  { label: "Purple", value: "#8B5CF6" },
  { label: "Orange", value: "#F97316" },
  { label: "Pink", value: "#EC4899" },
  { label: "Cyan", value: "#06B6D4" },
  { label: "Red", value: "#EF4444" },
  { label: "Yellow", value: "#EAB308" },
];

const MEASUREMENT_TYPE_CONFIG: Record<string, { id: MeasurementTypeFilter; label: string; color: string; icon: typeof MousePointer2; unit: string }> = {
  walls: { id: "walls", label: "WALLS", color: "#8B5CF6", icon: Square, unit: "sqm" },
  ceilings: { id: "ceilings", label: "CEILINGS", color: "#10B981", icon: Hexagon, unit: "sqm" },
  areas: { id: "areas", label: "AREAS", color: "#22C55E", icon: Hexagon, unit: "sqm" },
  lengths: { id: "lengths", label: "LENGTHS", color: "#00B4D8", icon: Ruler, unit: "lm" },
  counts: { id: "counts", label: "COUNTS", color: "#EC4899", icon: Hash, unit: "each" },
};

function calculateDistance(p1: Point, p2: Point): number {
  return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
}

function calculatePolylineLength(points: Point[]): number {
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    total += calculateDistance(points[i], points[i + 1]);
  }
  return total;
}

function calculatePolygonArea(points: Point[]): number {
  if (points.length < 3) return 0;
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    area += points[i].x * points[j].y;
    area -= points[j].x * points[i].y;
  }
  return Math.abs(area / 2);
}

function formatMeasurement(value: number, unit: string): string {
  if (unit === "sqm") {
    return `${value.toFixed(2)} m²`;
  } else if (unit === "lm") {
    if (value >= 1000) {
      return `${(value / 1000).toFixed(2)} m`;
    }
    return `${value.toFixed(0)} mm`;
  } else if (unit === "each") {
    return `${value} items`;
  }
  return `${value.toFixed(2)} ${unit}`;
}

export default function TakeoffPdfViewer({
  takeoffId,
  jobId,
  pdfUrl,
  pageCount,
  initialPage = 1,
  measurements = [],
  onMeasurementCreate,
  onMeasurementUpdate,
  onMeasurementDelete,
  onCalibrationSave,
}: TakeoffPdfViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [activeTool, setActiveTool] = useState<MeasurementTool>("select");
  const [selectedMeasurementId, setSelectedMeasurementId] = useState<number | null>(null);
  
  const [stageSize, setStageSize] = useState({ width: 800, height: 600 });
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [imageError, setImageError] = useState<string | null>(null);
  const [isLoadingImage, setIsLoadingImage] = useState(false);
  
  const [mmPerPx, setMmPerPx] = useState<number | null>(null);
  const [calibrationLine, setCalibrationLine] = useState<CalibrationLine | null>(null);
  
  const [drawingPoints, setDrawingPoints] = useState<Point[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [cursorPosition, setCursorPosition] = useState<Point | null>(null);
  
  const [calibrationDialogOpen, setCalibrationDialogOpen] = useState(false);
  const [calibrationLength, setCalibrationLength] = useState("");
  const [pendingCalibration, setPendingCalibration] = useState<{ start: Point; end: Point } | null>(null);
  
  const [wallHeightDialogOpen, setWallHeightDialogOpen] = useState(false);
  const [wallHeight, setWallHeight] = useState("2400");
  const [toolbarWallHeight, setToolbarWallHeight] = useState("2400");
  const [pendingWallMeasurement, setPendingWallMeasurement] = useState<Point[] | null>(null);
  const [selectedPresetScale, setSelectedPresetScale] = useState<string>("");
  const [selectedPaperSize, setSelectedPaperSize] = useState<string>("A3");
  const [scaleDialogOpen, setScaleDialogOpen] = useState(false);
  
  const [editName, setEditName] = useState("");
  const [editLevel, setEditLevel] = useState("");
  const [editRoom, setEditRoom] = useState("");
  const [editItemType, setEditItemType] = useState("");
  const [editNotes, setEditNotes] = useState("");
  
  const [pageDropdownOpen, setPageDropdownOpen] = useState(false);
  const [measurementsPanelCollapsed, setMeasurementsPanelCollapsed] = useState(false);
  const [typeFilter, setTypeFilter] = useState<MeasurementTypeFilter>("all");
  const [editMeasurementDialogOpen, setEditMeasurementDialogOpen] = useState(false);
  
  const [addMeasurementDialogOpen, setAddMeasurementDialogOpen] = useState(false);
  const [manualMeasurementName, setManualMeasurementName] = useState("");
  const [manualMeasurementType, setManualMeasurementType] = useState<"length" | "area" | "wall_area" | "count">("length");
  const [manualMeasurementValue, setManualMeasurementValue] = useState("");
  const [manualMeasurementRoom, setManualMeasurementRoom] = useState("");
  const [manualMeasurementLevel, setManualMeasurementLevel] = useState("");
  const [manualMeasurementWallHeight, setManualMeasurementWallHeight] = useState("2400");
  
  const [editMeasurementValue, setEditMeasurementValue] = useState("");
  const [editMeasurementWallHeight, setEditMeasurementWallHeight] = useState("");

  const [parametersPanelExpanded, setParametersPanelExpanded] = useState(true);
  const [createParameterDialogOpen, setCreateParameterDialogOpen] = useState(false);
  const [newParameterName, setNewParameterName] = useState("");
  const [newParameterCategory, setNewParameterCategory] = useState("");
  const [newParameterTradeColor, setNewParameterTradeColor] = useState("#3B82F6");
  const [selectedMeasurementIdsForParam, setSelectedMeasurementIdsForParam] = useState<number[]>([]);

  const [scopeItemsPanelExpanded, setScopeItemsPanelExpanded] = useState(true);
  const [repeatGroupsPanelExpanded, setRepeatGroupsPanelExpanded] = useState(false);
  const [isAnalyzingPlans, setIsAnalyzingPlans] = useState(false);
  const [finishTakeoffDialogOpen, setFinishTakeoffDialogOpen] = useState(false);
  const [linkMeasurementDialogOpen, setLinkMeasurementDialogOpen] = useState(false);
  const [selectedScopeItemForLink, setSelectedScopeItemForLink] = useState<number | null>(null);
  const [measurementToLink, setMeasurementToLink] = useState<TakeoffMeasurement | null>(null);

  const [showRoomOverlays, setShowRoomOverlays] = useState(true);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [hoveredRoomId, setHoveredRoomId] = useState<number | null>(null);

  const { toast } = useToast();

  const { data: takeoffParameters = [], isLoading: isLoadingParameters } = useQuery<TakeoffParameter[]>({
    queryKey: ['/api/jobs', jobId, 'takeoff-parameters'],
  });

  const { data: scopeItems = [], isLoading: isLoadingScopeItems, refetch: refetchScopeItems } = useQuery<ScopeItem[]>({
    queryKey: ['/api/jobs', jobId, 'scope-items'],
  });

  const analyzePlansMutation = useMutation({
    mutationFn: async () => {
      setIsAnalyzingPlans(true);
      const res = await apiRequest("POST", `/api/jobs/${jobId}/analyze-plans`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/jobs', jobId, 'scope-items'] });
      toast({
        title: "Analysis Complete",
        description: "AI has analyzed the plans and generated scope items.",
      });
      setIsAnalyzingPlans(false);
      setShowRoomOverlays(true);
    },
    onError: (error: Error) => {
      toast({
        title: "Analysis Failed",
        description: error.message || "Failed to analyze plans. Please try again.",
        variant: "destructive",
      });
      setIsAnalyzingPlans(false);
    },
  });

  const linkMeasurementsMutation = useMutation({
    mutationFn: async ({ scopeItemId, measurementIds }: { scopeItemId: number; measurementIds: number[] }) => {
      const res = await apiRequest("POST", `/api/jobs/${jobId}/scope-items/${scopeItemId}/link-measurements`, {
        measurementIds,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/jobs', jobId, 'scope-items'] });
      setLinkMeasurementDialogOpen(false);
      setSelectedScopeItemForLink(null);
      setMeasurementToLink(null);
      toast({
        title: "Measurement Linked",
        description: "The measurement has been linked to the scope item.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Link Failed",
        description: error.message || "Failed to link measurement.",
        variant: "destructive",
      });
    },
  });

  const validateScopeItemMutation = useMutation({
    mutationFn: async ({ scopeItemId, quantity }: { scopeItemId: number; quantity: number }) => {
      const res = await apiRequest("POST", `/api/jobs/${jobId}/scope-items/${scopeItemId}/validate`, {
        validatedQuantity: quantity,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/jobs', jobId, 'scope-items'] });
    },
    onError: (error: Error) => {
      toast({
        title: "Validation Failed",
        description: error.message || "Failed to validate scope item.",
        variant: "destructive",
      });
    },
  });

  const handleAnalyzePlans = useCallback(() => {
    analyzePlansMutation.mutate();
  }, [analyzePlansMutation]);

  const handleLinkMeasurement = useCallback((measurement: TakeoffMeasurement) => {
    setMeasurementToLink(measurement);
    setLinkMeasurementDialogOpen(true);
  }, []);

  const handleConfirmLinkMeasurement = useCallback(() => {
    if (!selectedScopeItemForLink || !measurementToLink) return;
    linkMeasurementsMutation.mutate({
      scopeItemId: selectedScopeItemForLink,
      measurementIds: [measurementToLink.id],
    });
  }, [selectedScopeItemForLink, measurementToLink, linkMeasurementsMutation]);

  const handleFinishTakeoff = useCallback(async () => {
    const itemsToValidate = scopeItems.filter(
      (item) => item.status !== "validated" && item.status !== "locked" && !item.isDeleted
    );
    
    for (const item of itemsToValidate) {
      const quantity = item.validatedQuantity ?? item.aiQuantity ?? 0;
      await validateScopeItemMutation.mutateAsync({
        scopeItemId: item.id,
        quantity,
      });
    }

    setFinishTakeoffDialogOpen(false);
    toast({
      title: "Takeoff Complete",
      description: `${itemsToValidate.length} scope items have been validated.`,
    });
  }, [scopeItems, validateScopeItemMutation, toast]);

  const calculateVariance = useCallback((aiQty: number | null | undefined, validatedQty: number | null | undefined): { value: number; percent: number } | null => {
    if (aiQty == null || validatedQty == null) return null;
    const diff = validatedQty - aiQty;
    const percent = aiQty !== 0 ? (diff / aiQty) * 100 : 0;
    return { value: diff, percent };
  }, []);

  const createParameterMutation = useMutation({
    mutationFn: async (data: { name: string; category?: string; tradeColor?: string; measurementIds: number[] }) => {
      const res = await apiRequest("POST", `/api/jobs/${jobId}/takeoff-parameters/from-measurements`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/jobs', jobId, 'takeoff-parameters'] });
      setCreateParameterDialogOpen(false);
      setNewParameterName("");
      setNewParameterCategory("");
      setNewParameterTradeColor("#3B82F6");
      setSelectedMeasurementIdsForParam([]);
    },
  });

  const deleteParameterMutation = useMutation({
    mutationFn: async (parameterId: number) => {
      await apiRequest("DELETE", `/api/takeoff-parameters/${parameterId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/jobs', jobId, 'takeoff-parameters'] });
    },
  });

  const handleCreateParameter = useCallback(() => {
    if (!newParameterName.trim() || selectedMeasurementIdsForParam.length === 0) return;
    createParameterMutation.mutate({
      name: newParameterName.trim(),
      category: newParameterCategory || undefined,
      tradeColor: newParameterTradeColor,
      measurementIds: selectedMeasurementIdsForParam,
    });
  }, [newParameterName, newParameterCategory, newParameterTradeColor, selectedMeasurementIdsForParam, createParameterMutation]);

  const handleDeleteParameter = useCallback((parameterId: number) => {
    deleteParameterMutation.mutate(parameterId);
  }, [deleteParameterMutation]);

  const currentPageMeasurements = useMemo(() => {
    return measurements.filter((m) => m.pageId === currentPage);
  }, [measurements, currentPage]);

  const selectedMeasurement = useMemo(() => {
    return measurements.find((m) => m.id === selectedMeasurementId);
  }, [measurements, selectedMeasurementId]);

  const groupedMeasurements = useMemo((): MeasurementGroup[] => {
    const walls = currentPageMeasurements.filter((m) => m.measurementType === "wall_area");
    const ceilings = currentPageMeasurements.filter((m) => 
      m.measurementType === "area" && 
      (m.category === "ceilings" || m.itemType?.toLowerCase().includes("ceiling"))
    );
    const otherAreas = currentPageMeasurements.filter((m) => 
      m.measurementType === "area" && 
      m.category !== "ceilings" && 
      !m.itemType?.toLowerCase().includes("ceiling")
    );
    const lengths = currentPageMeasurements.filter((m) => m.measurementType === "length");
    const counts = currentPageMeasurements.filter((m) => m.measurementType === "count");

    const groups: MeasurementGroup[] = [
      {
        id: "walls",
        label: "WALLS",
        color: MEASUREMENT_TYPE_CONFIG.walls.color,
        icon: MEASUREMENT_TYPE_CONFIG.walls.icon,
        measurements: walls,
        total: walls.reduce((sum, m) => sum + (m.value || 0), 0),
        unit: "sqm",
      },
      {
        id: "ceilings",
        label: "CEILINGS",
        color: MEASUREMENT_TYPE_CONFIG.ceilings.color,
        icon: MEASUREMENT_TYPE_CONFIG.ceilings.icon,
        measurements: ceilings,
        total: ceilings.reduce((sum, m) => sum + (m.value || 0), 0),
        unit: "sqm",
      },
      {
        id: "areas",
        label: "AREAS",
        color: MEASUREMENT_TYPE_CONFIG.areas.color,
        icon: MEASUREMENT_TYPE_CONFIG.areas.icon,
        measurements: otherAreas,
        total: otherAreas.reduce((sum, m) => sum + (m.value || 0), 0),
        unit: "sqm",
      },
      {
        id: "lengths",
        label: "LENGTHS",
        color: MEASUREMENT_TYPE_CONFIG.lengths.color,
        icon: MEASUREMENT_TYPE_CONFIG.lengths.icon,
        measurements: lengths,
        total: lengths.reduce((sum, m) => sum + (m.value || 0), 0),
        unit: "lm",
      },
      {
        id: "counts",
        label: "COUNTS",
        color: MEASUREMENT_TYPE_CONFIG.counts.color,
        icon: MEASUREMENT_TYPE_CONFIG.counts.icon,
        measurements: counts,
        total: counts.reduce((sum, m) => sum + (m.value || 0), 0),
        unit: "each",
      },
    ];

    return groups;
  }, [currentPageMeasurements]);

  const filteredGroups = useMemo(() => {
    if (typeFilter === "all") return groupedMeasurements;
    return groupedMeasurements.filter((g) => g.id === typeFilter);
  }, [groupedMeasurements, typeFilter]);

  useEffect(() => {
    if (selectedMeasurement) {
      setEditName(selectedMeasurement.name || "");
      setEditLevel(selectedMeasurement.level || "");
      setEditRoom(selectedMeasurement.room || "");
      setEditItemType(selectedMeasurement.itemType || "");
      setEditNotes(selectedMeasurement.notes || "");
      setEditMeasurementValue(String(selectedMeasurement.value || ""));
      setEditMeasurementWallHeight(String(selectedMeasurement.heightMm || ""));
    }
  }, [selectedMeasurement]);

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setStageSize({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  useEffect(() => {
    const pageUrl = `${pdfUrl}?page=${currentPage}`;
    setIsLoadingImage(true);
    setImageError(null);
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      setIsLoadingImage(false);
      setImageError(null);
      setImage(img);
      setImageSize({ width: img.width, height: img.height });
      const scaleX = stageSize.width / img.width;
      const scaleY = stageSize.height / img.height;
      const newScale = Math.min(scaleX, scaleY, 1) * 0.9;
      setScale(newScale);
      setPosition({
        x: (stageSize.width - img.width * newScale) / 2,
        y: (stageSize.height - img.height * newScale) / 2,
      });
    };
    img.onerror = () => {
      setIsLoadingImage(false);
      setImageError(`Failed to load page ${currentPage}. The PDF may be corrupted or the page doesn't exist.`);
      setImage(null);
      console.error("Failed to load PDF image for page", currentPage);
    };
    img.src = pageUrl;
  }, [pdfUrl, currentPage, stageSize.width, stageSize.height]);

  const retryLoadPage = useCallback(() => {
    const pageUrl = `${pdfUrl}?page=${currentPage}&retry=${Date.now()}`;
    setIsLoadingImage(true);
    setImageError(null);
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      setIsLoadingImage(false);
      setImageError(null);
      setImage(img);
      setImageSize({ width: img.width, height: img.height });
    };
    img.onerror = () => {
      setIsLoadingImage(false);
      setImageError(`Failed to load page ${currentPage}. Please check the PDF file and try again.`);
      setImage(null);
    };
    img.src = pageUrl;
  }, [pdfUrl, currentPage]);

  const handleWheel = useCallback((e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;

    const oldScale = stage.scaleX();
    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const stageX = stage.x();
    const stageY = stage.y();

    const mousePointTo = {
      x: (pointer.x - stageX) / oldScale,
      y: (pointer.y - stageY) / oldScale,
    };

    const direction = e.evt.deltaY > 0 ? -1 : 1;
    const scaleBy = 1.1;
    const newScale = direction > 0 ? oldScale * scaleBy : oldScale / scaleBy;
    const clampedScale = Math.max(0.1, Math.min(10, newScale));

    const newPos = {
      x: pointer.x - mousePointTo.x * clampedScale,
      y: pointer.y - mousePointTo.y * clampedScale,
    };

    setScale(clampedScale);
    setPosition(newPos);
  }, []);

  const getRelativePointerPosition = useCallback((): Point | null => {
    const stage = stageRef.current;
    if (!stage) return null;
    const pointer = stage.getPointerPosition();
    if (!pointer) return null;
    return {
      x: (pointer.x - position.x) / scale,
      y: (pointer.y - position.y) / scale,
    };
  }, [position, scale]);

  // Auto-create wall measurement using toolbar wall height when double-clicking
  const handleWallMeasurementAutoCreate = useCallback(async (wallPoints: Point[]) => {
    if (!mmPerPx) return;

    const heightMm = parseFloat(toolbarWallHeight);
    if (isNaN(heightMm) || heightMm <= 0) {
      // Fall back to dialog if toolbar height is invalid
      setPendingWallMeasurement(wallPoints);
      setWallHeightDialogOpen(true);
      return;
    }

    const lengthPx = calculatePolylineLength(wallPoints);
    const lengthMm = lengthPx * mmPerPx;
    const areaSqm = (lengthMm * heightMm) / 1000000;

    const newMeasurement: InsertTakeoffMeasurement = {
      takeoffId,
      pageId: currentPage,
      name: `Wall ${currentPageMeasurements.filter((m) => m.measurementType === "wall_area").length + 1}`,
      measurementType: "wall_area",
      category: "walls",
      value: areaSqm,
      unit: "sqm",
      heightMm,
      lengthMm,
      mmPerPx,
      coordinates: {
        type: "line",
        points: wallPoints,
      },
      color: TOOL_CONFIG.wall_area.color,
    };
    
    await onMeasurementCreate(newMeasurement);

    setDrawingPoints([]);
    setIsDrawing(false);
  }, [toolbarWallHeight, mmPerPx, takeoffId, currentPage, onMeasurementCreate, currentPageMeasurements]);

  const handleStageClick = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    if (e.evt.button !== 0) return;
    
    const clickedOnEmpty = e.target === e.target.getStage() || e.target.name() === "background";
    
    if (activeTool === "select") {
      if (clickedOnEmpty) {
        setSelectedMeasurementId(null);
      }
      return;
    }

    const point = getRelativePointerPosition();
    if (!point) return;

    if (activeTool === "calibrate") {
      if (drawingPoints.length === 0) {
        setDrawingPoints([point]);
        setIsDrawing(true);
      } else if (drawingPoints.length === 1) {
        setPendingCalibration({ start: drawingPoints[0], end: point });
        setCalibrationDialogOpen(true);
        setDrawingPoints([]);
        setIsDrawing(false);
      }
      return;
    }

    if (activeTool === "count") {
      if (!mmPerPx) {
        alert("Please calibrate the scale first");
        return;
      }
      const existingCount = currentPageMeasurements.filter(
        (m) => m.measurementType === "count"
      ).length;
      
      const newMeasurement: InsertTakeoffMeasurement = {
        takeoffId,
        pageId: currentPage,
        name: `Count ${existingCount + 1}`,
        measurementType: "count",
        category: "other",
        value: 1,
        unit: "each",
        mmPerPx,
        coordinates: {
          type: "point",
          points: [{ x: point.x, y: point.y }],
        },
        color: TOOL_CONFIG.count.color,
      };
      onMeasurementCreate(newMeasurement);
      return;
    }

    if (activeTool === "length" || activeTool === "area" || activeTool === "wall_area") {
      if (!mmPerPx) {
        alert("Please calibrate the scale first");
        return;
      }
      setDrawingPoints((prev) => [...prev, point]);
      setIsDrawing(true);
    }
  }, [activeTool, drawingPoints, getRelativePointerPosition, mmPerPx, currentPage, takeoffId, onMeasurementCreate, currentPageMeasurements]);

  const handleStageDoubleClick = useCallback(() => {
    if (!isDrawing || drawingPoints.length < 2) return;
    if (!mmPerPx) return;

    if (activeTool === "length") {
      const lengthPx = calculatePolylineLength(drawingPoints);
      const lengthMm = lengthPx * mmPerPx;
      
      const newMeasurement: InsertTakeoffMeasurement = {
        takeoffId,
        pageId: currentPage,
        name: `Length ${currentPageMeasurements.filter((m) => m.measurementType === "length").length + 1}`,
        measurementType: "length",
        category: "other",
        value: lengthMm,
        unit: "lm",
        lengthMm,
        mmPerPx,
        coordinates: {
          type: "line",
          points: drawingPoints,
        },
        color: TOOL_CONFIG.length.color,
      };
      onMeasurementCreate(newMeasurement);
    } else if (activeTool === "area" && drawingPoints.length >= 3) {
      const areaPx = calculatePolygonArea(drawingPoints);
      const areaMm2 = areaPx * mmPerPx * mmPerPx;
      const areaSqm = areaMm2 / 1000000;
      
      const newMeasurement: InsertTakeoffMeasurement = {
        takeoffId,
        pageId: currentPage,
        name: `Area ${currentPageMeasurements.filter((m) => m.measurementType === "area").length + 1}`,
        measurementType: "area",
        category: "ceilings",
        value: areaSqm,
        unit: "sqm",
        mmPerPx,
        coordinates: {
          type: "polygon",
          points: drawingPoints,
        },
        color: TOOL_CONFIG.area.color,
      };
      onMeasurementCreate(newMeasurement);
    } else if (activeTool === "wall_area" && drawingPoints.length >= 2) {
      // Use toolbar wall height directly without dialog
      handleWallMeasurementAutoCreate([...drawingPoints]);
      return;
    }

    setDrawingPoints([]);
    setIsDrawing(false);
  }, [isDrawing, drawingPoints, activeTool, mmPerPx, takeoffId, currentPage, onMeasurementCreate, currentPageMeasurements, handleWallMeasurementAutoCreate]);

  const handleRightClick = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    e.evt.preventDefault();
    handleStageDoubleClick();
  }, [handleStageDoubleClick]);

  const handleStageMouseMove = useCallback(() => {
    const point = getRelativePointerPosition();
    if (point) {
      setCursorPosition(point);
    }
  }, [getRelativePointerPosition]);

  const handleCalibrationConfirm = useCallback(async () => {
    if (!pendingCalibration || !calibrationLength) return;
    
    const realLengthMm = parseFloat(calibrationLength);
    if (isNaN(realLengthMm) || realLengthMm <= 0) return;

    const pixelDistance = calculateDistance(pendingCalibration.start, pendingCalibration.end);
    const calculatedMmPerPx = realLengthMm / pixelDistance;

    const calibLine: CalibrationLine = {
      startX: pendingCalibration.start.x,
      startY: pendingCalibration.start.y,
      endX: pendingCalibration.end.x,
      endY: pendingCalibration.end.y,
      realLength: realLengthMm,
    };

    setMmPerPx(calculatedMmPerPx);
    setCalibrationLine(calibLine);
    await onCalibrationSave(currentPage, calculatedMmPerPx, calibLine);

    setCalibrationDialogOpen(false);
    setCalibrationLength("");
    setPendingCalibration(null);
    setActiveTool("select");
  }, [pendingCalibration, calibrationLength, currentPage, onCalibrationSave]);

  const applyPresetScale = useCallback(async () => {
    const preset = PRESET_SCALES.find(s => s.label === selectedPresetScale);
    const paper = PAPER_SIZES.find(p => p.label === selectedPaperSize);
    if (!preset || !paper || !imageSize.width || !imageSize.height) return;
    
    // Match the image's longer edge to the paper's longer edge
    // This works regardless of orientation (landscape or portrait)
    const imageLongerEdge = Math.max(imageSize.width, imageSize.height);
    
    // The paper's long edge corresponds to the image's longer edge in pixels
    // So: paperLongEdgeMm / imageLongerEdgePx = mm per pixel on the drawing
    const mmPerPxOnPaper = paper.longEdge / imageLongerEdge;
    
    // Apply the scale ratio: 1mm on drawing = scaleRatio mm in reality
    // So 1 pixel = mmPerPxOnPaper * scaleRatio mm in reality
    const calculatedMmPerPx = mmPerPxOnPaper * preset.ratio;
    
    setMmPerPx(calculatedMmPerPx);
    setCalibrationLine(null); // Clear any manual calibration line
    setScaleDialogOpen(false);
    
    // Save the preset scale calibration
    await onCalibrationSave(currentPage, calculatedMmPerPx, {
      startX: 0,
      startY: 0, 
      endX: 0,
      endY: 0,
      realLength: preset.ratio, // Store the scale ratio for reference
    });
  }, [selectedPresetScale, selectedPaperSize, imageSize, currentPage, onCalibrationSave]);

  const handleWallMeasurementConfirm = useCallback(async () => {
    if (!pendingWallMeasurement || !wallHeight || !mmPerPx) return;

    const heightMm = parseFloat(wallHeight);
    if (isNaN(heightMm) || heightMm <= 0) return;

    const lengthPx = calculatePolylineLength(pendingWallMeasurement);
    const lengthMm = lengthPx * mmPerPx;
    const areaSqm = (lengthMm * heightMm) / 1000000;

    const newMeasurement: InsertTakeoffMeasurement = {
      takeoffId,
      pageId: currentPage,
      name: `Wall ${currentPageMeasurements.filter((m) => m.measurementType === "wall_area").length + 1}`,
      measurementType: "wall_area",
      category: "walls",
      value: areaSqm,
      unit: "sqm",
      heightMm,
      lengthMm,
      mmPerPx,
      coordinates: {
        type: "line",
        points: pendingWallMeasurement,
      },
      color: TOOL_CONFIG.wall_area.color,
    };
    
    await onMeasurementCreate(newMeasurement);

    setWallHeightDialogOpen(false);
    setWallHeight("2400");
    setPendingWallMeasurement(null);
    setDrawingPoints([]);
    setIsDrawing(false);
  }, [pendingWallMeasurement, wallHeight, mmPerPx, takeoffId, currentPage, onMeasurementCreate, currentPageMeasurements]);

  const handleMeasurementClick = useCallback((measurementId: number) => {
    setSelectedMeasurementId(measurementId);
    setActiveTool("select");
    setEditMeasurementDialogOpen(true);
  }, []);

  const handlePropertyUpdate = useCallback(async () => {
    if (!selectedMeasurementId) return;
    
    await onMeasurementUpdate(selectedMeasurementId, {
      name: editName,
      level: editLevel || null,
      room: editRoom || null,
      itemType: editItemType || null,
      notes: editNotes || null,
    });
  }, [selectedMeasurementId, editName, editLevel, editRoom, editItemType, editNotes, onMeasurementUpdate]);

  const handleValueUpdate = useCallback(async () => {
    if (!selectedMeasurementId || !editMeasurementValue) return;
    
    const newValue = parseFloat(editMeasurementValue);
    if (isNaN(newValue) || newValue < 0) return;
    
    await onMeasurementUpdate(selectedMeasurementId, {
      value: newValue,
    });
  }, [selectedMeasurementId, editMeasurementValue, onMeasurementUpdate]);

  const handleWallHeightUpdate = useCallback(async () => {
    if (!selectedMeasurementId || !editMeasurementWallHeight) return;
    
    const newHeight = parseFloat(editMeasurementWallHeight);
    if (isNaN(newHeight) || newHeight <= 0) return;
    
    const measurement = measurements.find(m => m.id === selectedMeasurementId);
    if (!measurement || measurement.measurementType !== "wall_area") return;

    const lengthMm = measurement.lengthMm || 0;
    const areaSqm = (lengthMm * newHeight) / 1000000;

    await onMeasurementUpdate(selectedMeasurementId, {
      heightMm: newHeight,
      value: areaSqm,
    });
  }, [selectedMeasurementId, editMeasurementWallHeight, measurements, onMeasurementUpdate]);

  const handleManualMeasurementCreate = useCallback(async () => {
    if (!manualMeasurementName || !manualMeasurementValue) return;
    
    const value = parseFloat(manualMeasurementValue);
    if (isNaN(value) || value < 0) return;

    let unit = "lm";
    let category = "other";
    let heightMm: number | undefined;
    let lengthMm: number | undefined;

    if (manualMeasurementType === "length") {
      unit = "lm";
      lengthMm = value;
    } else if (manualMeasurementType === "area") {
      unit = "sqm";
      category = "ceilings";
    } else if (manualMeasurementType === "wall_area") {
      unit = "sqm";
      category = "walls";
      heightMm = parseFloat(manualMeasurementWallHeight);
      if (isNaN(heightMm) || heightMm <= 0) heightMm = 2400;
    } else if (manualMeasurementType === "count") {
      unit = "each";
    }

    const newMeasurement: InsertTakeoffMeasurement = {
      takeoffId,
      pageId: currentPage,
      name: manualMeasurementName,
      measurementType: manualMeasurementType,
      category,
      value,
      unit,
      heightMm,
      lengthMm,
      mmPerPx: mmPerPx || undefined,
      color: TOOL_CONFIG[manualMeasurementType]?.color || "#6B7280",
      room: manualMeasurementRoom || null,
      level: manualMeasurementLevel || null,
    };
    
    await onMeasurementCreate(newMeasurement);
    
    setAddMeasurementDialogOpen(false);
    setManualMeasurementName("");
    setManualMeasurementType("length");
    setManualMeasurementValue("");
    setManualMeasurementRoom("");
    setManualMeasurementLevel("");
    setManualMeasurementWallHeight("2400");
  }, [
    manualMeasurementName,
    manualMeasurementType,
    manualMeasurementValue,
    manualMeasurementRoom,
    manualMeasurementLevel,
    manualMeasurementWallHeight,
    takeoffId,
    currentPage,
    mmPerPx,
    onMeasurementCreate,
  ]);

  const handleDeleteMeasurement = useCallback(async () => {
    if (!selectedMeasurementId) return;
    await onMeasurementDelete(selectedMeasurementId);
    setSelectedMeasurementId(null);
  }, [selectedMeasurementId, onMeasurementDelete]);

  const cancelDrawing = useCallback(() => {
    setDrawingPoints([]);
    setIsDrawing(false);
    setCursorPosition(null);
  }, []);

  const zoomIn = useCallback(() => {
    setScale((prev) => Math.min(prev * 1.2, 10));
  }, []);

  const zoomOut = useCallback(() => {
    setScale((prev) => Math.max(prev / 1.2, 0.1));
  }, []);

  const resetView = useCallback(() => {
    if (!image) return;
    const scaleX = stageSize.width / image.width;
    const scaleY = stageSize.height / image.height;
    const newScale = Math.min(scaleX, scaleY, 1) * 0.9;
    setScale(newScale);
    setPosition({
      x: (stageSize.width - image.width * newScale) / 2,
      y: (stageSize.height - image.height * newScale) / 2,
    });
  }, [image, stageSize]);

  const getCategoryColor = useCallback((category: string) => {
    const cat = TAKEOFF_CATEGORIES.find((c) => c.id === category);
    return cat?.color || "#6B7280";
  }, []);

  const renderMeasurement = (measurement: TakeoffMeasurement) => {
    const coords = measurement.coordinates as { type: string; points: Point[] } | null;
    if (!coords) return null;

    const isSelected = measurement.id === selectedMeasurementId;
    const color = measurement.color || getCategoryColor(measurement.category || "other");
    const strokeWidth = isSelected ? 2 : 1;
    const opacity = isSelected ? 1 : 0.8;

    if (coords.type === "point") {
      return (
        <Group
          key={measurement.id}
          onClick={() => handleMeasurementClick(measurement.id)}
        >
          <Circle
            x={coords.points[0].x}
            y={coords.points[0].y}
            radius={12}
            fill={color}
            stroke={isSelected ? "#FFFFFF" : color}
            strokeWidth={strokeWidth}
            opacity={opacity}
          />
          <Text
            x={coords.points[0].x + 16}
            y={coords.points[0].y - 8}
            text={measurement.name}
            fontSize={12}
            fill={color}
          />
        </Group>
      );
    }

    if (coords.type === "line") {
      const flatPoints = coords.points.flatMap((p) => [p.x, p.y]);
      return (
        <Group
          key={measurement.id}
          onClick={() => handleMeasurementClick(measurement.id)}
        >
          <Line
            points={flatPoints}
            stroke={color}
            strokeWidth={strokeWidth}
            opacity={opacity}
            lineCap="round"
            lineJoin="round"
          />
          {coords.points.map((p, i) => (
            <Circle
              key={i}
              x={p.x}
              y={p.y}
              radius={4}
              fill={color}
              stroke={isSelected ? "#FFFFFF" : undefined}
              strokeWidth={isSelected ? 1 : 0}
            />
          ))}
          <Text
            x={coords.points[0].x + 8}
            y={coords.points[0].y - 20}
            text={`${measurement.name}: ${formatMeasurement(measurement.value, measurement.unit)}`}
            fontSize={11}
            fill={color}
            fontStyle="bold"
          />
        </Group>
      );
    }

    if (coords.type === "polygon") {
      const flatPoints = coords.points.flatMap((p) => [p.x, p.y]);
      const centroid = {
        x: coords.points.reduce((sum, p) => sum + p.x, 0) / coords.points.length,
        y: coords.points.reduce((sum, p) => sum + p.y, 0) / coords.points.length,
      };
      return (
        <Group
          key={measurement.id}
          onClick={() => handleMeasurementClick(measurement.id)}
        >
          <Line
            points={flatPoints}
            stroke={color}
            strokeWidth={strokeWidth}
            opacity={opacity}
            closed
            fill={`${color}20`}
          />
          {coords.points.map((p, i) => (
            <Circle
              key={i}
              x={p.x}
              y={p.y}
              radius={4}
              fill={color}
              stroke={isSelected ? "#FFFFFF" : undefined}
              strokeWidth={isSelected ? 1 : 0}
            />
          ))}
          <Text
            x={centroid.x - 40}
            y={centroid.y - 8}
            text={`${formatMeasurement(measurement.value, measurement.unit)}`}
            fontSize={12}
            fill={color}
            fontStyle="bold"
          />
        </Group>
      );
    }

    return null;
  };

  const renderDrawingPreview = () => {
    if (!isDrawing || drawingPoints.length === 0) return null;

    const color = TOOL_CONFIG[activeTool]?.color || "#6B7280";
    const allPoints = cursorPosition ? [...drawingPoints, cursorPosition] : drawingPoints;
    const flatPoints = allPoints.flatMap((p) => [p.x, p.y]);

    return (
      <Group>
        <Line
          points={flatPoints}
          stroke={color}
          strokeWidth={1}
          dash={[5, 5]}
          closed={activeTool === "area"}
          fill={activeTool === "area" ? `${color}20` : undefined}
        />
        {drawingPoints.map((p, i) => (
          <Circle key={i} x={p.x} y={p.y} radius={5} fill={color} />
        ))}
        {cursorPosition && (
          <Circle x={cursorPosition.x} y={cursorPosition.y} radius={4} fill={color} opacity={0.5} />
        )}
      </Group>
    );
  };

  const renderCalibrationLine = () => {
    if (!calibrationLine) return null;
    return (
      <Group>
        <Line
          points={[
            calibrationLine.startX,
            calibrationLine.startY,
            calibrationLine.endX,
            calibrationLine.endY,
          ]}
          stroke="#F59E0B"
          strokeWidth={1}
          dash={[10, 5]}
        />
        <Circle x={calibrationLine.startX} y={calibrationLine.startY} radius={6} fill="#F59E0B" />
        <Circle x={calibrationLine.endX} y={calibrationLine.endY} radius={6} fill="#F59E0B" />
        <Text
          x={(calibrationLine.startX + calibrationLine.endX) / 2 - 30}
          y={(calibrationLine.startY + calibrationLine.endY) / 2 - 20}
          text={`${calibrationLine.realLength}mm`}
          fontSize={12}
          fill="#F59E0B"
          fontStyle="bold"
        />
      </Group>
    );
  };

  const renderRoomOverlays = () => {
    if (!showRoomOverlays || scopeItems.length === 0) return null;
    
    const visibleItems = scopeItems.filter(item => !item.isDeleted);
    if (visibleItems.length === 0) return null;

    const gridCols = Math.ceil(Math.sqrt(visibleItems.length));
    const gridRows = Math.ceil(visibleItems.length / gridCols);
    
    const canvasWidth = imageSize.width || stageSize.width;
    const canvasHeight = imageSize.height || stageSize.height;
    
    const cellWidth = canvasWidth / gridCols;
    const cellHeight = canvasHeight / gridRows;
    const padding = 20;

    return (
      <Group>
        {visibleItems.map((item, index) => {
          const col = index % gridCols;
          const row = Math.floor(index / gridCols);
          
          const x = col * cellWidth + padding;
          const y = row * cellHeight + padding;
          const width = cellWidth - padding * 2;
          const height = cellHeight - padding * 2;
          
          const baseColor = item.tradeColor || TRADE_COLORS[index % TRADE_COLORS.length].value;
          const isSelected = selectedRoomId === item.id;
          const isHovered = hoveredRoomId === item.id;
          
          const fillOpacity = isSelected ? 0.4 : isHovered ? 0.3 : 0.2;
          const strokeWidth = isSelected ? 3 : isHovered ? 2 : 1;
          
          const hexToRgba = (hex: string, alpha: number) => {
            const r = parseInt(hex.slice(1, 3), 16);
            const g = parseInt(hex.slice(3, 5), 16);
            const b = parseInt(hex.slice(5, 7), 16);
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
          };

          const areaSqm = item.aiQuantity || item.validatedQuantity || 0;
          const displayLabel = `${item.name}${areaSqm > 0 ? `\n${areaSqm.toFixed(1)} m²` : ''}`;

          return (
            <Group
              key={item.id}
              onClick={() => setSelectedRoomId(isSelected ? null : item.id)}
              onMouseEnter={() => setHoveredRoomId(item.id)}
              onMouseLeave={() => setHoveredRoomId(null)}
            >
              <Rect
                x={x}
                y={y}
                width={width}
                height={height}
                fill={hexToRgba(baseColor, fillOpacity)}
                stroke={baseColor}
                strokeWidth={strokeWidth}
                cornerRadius={4}
              />
              <Text
                x={x + 8}
                y={y + 8}
                text={displayLabel}
                fontSize={12}
                fontStyle="bold"
                fill={baseColor}
                width={width - 16}
                align="left"
              />
              {item.aiConfidence != null && (
                <Text
                  x={x + width - 40}
                  y={y + 8}
                  text={`${Math.round(item.aiConfidence * 100)}%`}
                  fontSize={10}
                  fill={baseColor}
                />
              )}
            </Group>
          );
        })}
      </Group>
    );
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="flex items-center justify-between gap-2 p-2 border-b bg-card">
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                data-testid="button-ai-takeoff"
                size="default"
                onClick={() => handleAnalyzePlans()}
                disabled={isAnalyzingPlans}
                className={`gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-4 ${
                  isAnalyzingPlans ? 'animate-pulse' : ''
                }`}
              >
                {isAnalyzingPlans ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    AI Takeoff
                  </>
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Run AI analysis to detect rooms and generate scope items</TooltipContent>
          </Tooltip>

          <Separator orientation="vertical" className="h-6 mx-1" />

          {(Object.keys(TOOL_CONFIG) as MeasurementTool[]).map((tool) => {
            const config = TOOL_CONFIG[tool];
            const Icon = config.icon;
            return (
              <Tooltip key={tool}>
                <TooltipTrigger asChild>
                  <Button
                    data-testid={`button-tool-${tool}`}
                    size="icon"
                    variant={activeTool === tool ? "default" : "ghost"}
                    onClick={() => {
                      setActiveTool(tool);
                      if (tool !== "select") {
                        setSelectedMeasurementId(null);
                      }
                    }}
                    style={{
                      backgroundColor: activeTool === tool ? config.color : undefined,
                    }}
                  >
                    <Icon className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{config.label}</TooltipContent>
              </Tooltip>
            );
          })}
          
          <Separator orientation="vertical" className="h-6 mx-1" />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                data-testid="button-toggle-room-overlays"
                size="icon"
                variant={showRoomOverlays ? "default" : "ghost"}
                onClick={() => setShowRoomOverlays(!showRoomOverlays)}
                className={showRoomOverlays ? "bg-blue-600 hover:bg-blue-700" : ""}
              >
                {showRoomOverlays ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{showRoomOverlays ? "Hide room overlays" : "Show room overlays"}</TooltipContent>
          </Tooltip>
          
          <Separator orientation="vertical" className="h-6 mx-1" />
          
          {isDrawing && (
            <Button
              data-testid="button-cancel-drawing"
              size="sm"
              variant="ghost"
              onClick={cancelDrawing}
              className="text-destructive"
            >
              Cancel
            </Button>
          )}
          
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                data-testid="button-add-measurement"
                size="sm"
                variant="outline"
                onClick={() => setAddMeasurementDialogOpen(true)}
                className="gap-1"
              >
                <PlusCircle className="h-4 w-4" />
                Add Measurement
              </Button>
            </TooltipTrigger>
            <TooltipContent>Add a manual measurement entry</TooltipContent>
          </Tooltip>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1">
            <Label className="text-xs text-muted-foreground whitespace-nowrap">Scale:</Label>
            <Button
              data-testid="button-set-scale"
              size="sm"
              variant="outline"
              onClick={() => setScaleDialogOpen(true)}
              className="h-8 text-xs"
            >
              {selectedPresetScale || (mmPerPx ? "Calibrated" : "Set Scale")}
            </Button>
            {mmPerPx && (
              <Badge variant="secondary" className="text-xs">
                {selectedPresetScale ? `${selectedPresetScale} (${selectedPaperSize})` : "Calibrated"}
              </Badge>
            )}
          </div>
          
          <Separator orientation="vertical" className="h-6" />
          
          <div className="flex items-center gap-1">
            <Label className="text-xs text-muted-foreground whitespace-nowrap">Wall Height:</Label>
            <Input
              data-testid="input-toolbar-wall-height"
              type="number"
              value={toolbarWallHeight}
              onChange={(e) => setToolbarWallHeight(e.target.value)}
              className="h-8 w-20 text-xs"
              placeholder="2400"
            />
            <span className="text-xs text-muted-foreground">mm</span>
          </div>
          
          <Separator orientation="vertical" className="h-6" />
          
          <div className="flex items-center gap-1">
            <Button
              data-testid="button-zoom-out"
              size="icon"
              variant="ghost"
              onClick={zoomOut}
            >
              <Minus className="h-4 w-4" />
            </Button>
            <span className="text-xs w-12 text-center">{Math.round(scale * 100)}%</span>
            <Button
              data-testid="button-zoom-in"
              size="icon"
              variant="ghost"
              onClick={zoomIn}
            >
              <Plus className="h-4 w-4" />
            </Button>
            <Button
              data-testid="button-reset-view"
              size="icon"
              variant="ghost"
              onClick={resetView}
            >
              <Maximize2 className="h-4 w-4" />
            </Button>
          </div>

          <Separator orientation="vertical" className="h-6" />

          <div className="flex items-center gap-1">
            <Button
              data-testid="button-prev-page"
              size="icon"
              variant="ghost"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Popover open={pageDropdownOpen} onOpenChange={setPageDropdownOpen}>
              <PopoverTrigger asChild>
                <Button
                  data-testid="button-page-dropdown"
                  variant="outline"
                  size="sm"
                  className="h-8 w-24 justify-between text-xs"
                >
                  {currentPage} / {pageCount}
                  <ChevronsUpDown className="ml-1 h-3 w-3 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-48 p-0" align="center">
                <Command>
                  <CommandInput placeholder="Go to page..." data-testid="input-page-search" />
                  <CommandList>
                    <CommandEmpty>No page found.</CommandEmpty>
                    <CommandGroup>
                      {Array.from({ length: pageCount }, (_, i) => i + 1).map((page) => (
                        <CommandItem
                          key={page}
                          value={`Page ${page}`}
                          onSelect={() => {
                            setCurrentPage(page);
                            setPageDropdownOpen(false);
                          }}
                          data-testid={`page-option-${page}`}
                        >
                          Page {page}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            <Button
              data-testid="button-next-page"
              size="icon"
              variant="ghost"
              onClick={() => setCurrentPage((p) => Math.min(pageCount, p + 1))}
              disabled={currentPage >= pageCount}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-1 min-h-0">
        <Card className={`${measurementsPanelCollapsed ? 'w-10' : 'w-72'} border-r rounded-none flex flex-col transition-all duration-200`}>
          <CardHeader className="p-2 pb-0">
            <div className="flex items-center justify-between gap-1">
              <Button
                data-testid="button-toggle-measurements-panel"
                size="icon"
                variant="ghost"
                onClick={() => setMeasurementsPanelCollapsed(!measurementsPanelCollapsed)}
                className="h-7 w-7"
              >
                {measurementsPanelCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </Button>
              {!measurementsPanelCollapsed && (
                <CardTitle className="text-sm font-semibold flex-1">Measurements</CardTitle>
              )}
            </div>
          </CardHeader>
          {!measurementsPanelCollapsed && (
            <>
              <div className="px-2 py-2">
                <div className="flex flex-wrap gap-1">
                  <Button
                    data-testid="button-filter-all"
                    size="sm"
                    variant={typeFilter === "all" ? "default" : "outline"}
                    onClick={() => setTypeFilter("all")}
                    className="h-7 text-xs px-2"
                  >
                    All
                  </Button>
                  {(Object.keys(MEASUREMENT_TYPE_CONFIG) as Array<keyof typeof MEASUREMENT_TYPE_CONFIG>).map((key) => {
                    const config = MEASUREMENT_TYPE_CONFIG[key];
                    return (
                      <Button
                        key={key}
                        data-testid={`button-filter-${key}`}
                        size="sm"
                        variant={typeFilter === key ? "default" : "outline"}
                        onClick={() => setTypeFilter(key as MeasurementTypeFilter)}
                        className="h-7 text-xs px-2 gap-1"
                        style={{
                          backgroundColor: typeFilter === key ? config.color : undefined,
                          borderColor: typeFilter !== key ? config.color : undefined,
                          color: typeFilter === key ? "#FFFFFF" : config.color,
                        }}
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: config.color }}
                        />
                        {config.label}
                      </Button>
                    );
                  })}
                </div>
              </div>
              <Separator />
              <ScrollArea className="flex-1">
                <div className="p-2">
                  {filteredGroups.length === 0 || filteredGroups.every(g => g.measurements.length === 0) ? (
                    <div className="text-center py-8 text-muted-foreground text-sm">
                      No measurements on this page.
                      <br />
                      <span className="text-xs">
                        Use the tools above to add measurements.
                      </span>
                    </div>
                  ) : (
                    <Accordion type="multiple" defaultValue={["walls", "ceilings", "areas", "lengths", "counts"]} className="w-full">
                      {filteredGroups.map((group) => {
                        if (group.measurements.length === 0) return null;
                        const GroupIcon = group.icon;
                        return (
                          <AccordionItem key={group.id} value={group.id} className="border-b-0">
                            <AccordionTrigger
                              data-testid={`accordion-trigger-${group.id}`}
                              className="py-2 px-1 hover:no-underline hover-elevate rounded-md"
                            >
                              <div className="flex items-center gap-2 flex-1 min-w-0">
                                <span
                                  className="w-3 h-3 rounded-full flex-shrink-0"
                                  style={{ backgroundColor: group.color }}
                                />
                                <GroupIcon className="h-4 w-4 flex-shrink-0" style={{ color: group.color }} />
                                <span className="font-semibold text-xs truncate">{group.label}</span>
                                <Badge variant="secondary" className="ml-auto text-xs">
                                  {group.measurements.length}
                                </Badge>
                                <span className="text-xs font-medium whitespace-nowrap" style={{ color: group.color }}>
                                  {formatMeasurement(group.total, group.unit)}
                                </span>
                              </div>
                            </AccordionTrigger>
                            <AccordionContent className="pb-2 pt-0">
                              <div className="space-y-1 pl-2">
                                {group.measurements.map((m) => (
                                  <div
                                    key={m.id}
                                    data-testid={`measurement-item-${m.id}`}
                                    onClick={() => handleMeasurementClick(m.id)}
                                    className={`flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer transition-colors group ${
                                      selectedMeasurementId === m.id
                                        ? "bg-primary/10 ring-1 ring-primary"
                                        : "hover-elevate"
                                    }`}
                                  >
                                    <span
                                      className="w-2 h-2 rounded-full flex-shrink-0"
                                      style={{ backgroundColor: m.color || group.color }}
                                    />
                                    <span className="text-sm truncate flex-1">{m.name}</span>
                                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                                      {formatMeasurement(m.value, m.unit)}
                                    </span>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Button
                                          data-testid={`button-link-measurement-${m.id}`}
                                          size="icon"
                                          variant="ghost"
                                          className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleLinkMeasurement(m);
                                          }}
                                        >
                                          <Link className="h-3 w-3" />
                                        </Button>
                                      </TooltipTrigger>
                                      <TooltipContent>Link to scope item</TooltipContent>
                                    </Tooltip>
                                  </div>
                                ))}
                              </div>
                            </AccordionContent>
                          </AccordionItem>
                        );
                      })}
                    </Accordion>
                  )}
                </div>
              </ScrollArea>
              
              <Separator />
              
              <div className="p-2">
                <div
                  className="flex items-center justify-between cursor-pointer py-1"
                  onClick={() => setParametersPanelExpanded(!parametersPanelExpanded)}
                  data-testid="button-toggle-parameters-panel"
                >
                  <div className="flex items-center gap-2">
                    <Sliders className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-semibold">Parameters</span>
                    <Badge variant="secondary" className="text-xs">
                      {takeoffParameters.length}
                    </Badge>
                  </div>
                  {parametersPanelExpanded ? (
                    <ChevronUp className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
                
                {parametersPanelExpanded && (
                  <div className="mt-2 space-y-2">
                    <Button
                      data-testid="button-create-parameter"
                      size="sm"
                      variant="outline"
                      onClick={() => setCreateParameterDialogOpen(true)}
                      className="w-full gap-1"
                      disabled={measurements.length === 0}
                    >
                      <PlusCircle className="h-4 w-4" />
                      Create Parameter
                    </Button>
                    
                    {isLoadingParameters ? (
                      <div className="flex items-center justify-center py-4">
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      </div>
                    ) : takeoffParameters.length === 0 ? (
                      <div className="text-center py-4 text-muted-foreground text-xs">
                        No parameters created yet.
                        <br />
                        <span className="text-xs">
                          Create parameters from measurements to use in quotes.
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-1 max-h-48 overflow-y-auto">
                        {takeoffParameters.map((param) => (
                          <div
                            key={param.id}
                            data-testid={`parameter-item-${param.id}`}
                            className="flex items-center gap-2 px-2 py-1.5 rounded-md hover-elevate group"
                          >
                            <span
                              className="w-2 h-2 rounded-full flex-shrink-0"
                              style={{ backgroundColor: param.tradeColor || "#6B7280" }}
                            />
                            <span className="text-sm truncate flex-1" data-testid={`parameter-name-${param.id}`}>
                              {param.name}
                            </span>
                            <span className="text-xs text-muted-foreground whitespace-nowrap" data-testid={`parameter-value-${param.id}`}>
                              {param.value.toFixed(2)} {param.unit}
                            </span>
                            <Button
                              data-testid={`button-delete-parameter-${param.id}`}
                              size="icon"
                              variant="ghost"
                              className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteParameter(param.id);
                              }}
                              disabled={deleteParameterMutation.isPending}
                            >
                              <Trash2 className="h-3 w-3 text-destructive" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
              
              <Separator />
              
              <div className="p-2" data-testid="scope-items-panel">
                <div
                  className="flex items-center justify-between cursor-pointer py-1"
                  onClick={() => setScopeItemsPanelExpanded(!scopeItemsPanelExpanded)}
                  data-testid="button-toggle-scope-items-panel"
                >
                  <div className="flex items-center gap-2">
                    <Brain className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-semibold">Scope Items</span>
                    <Badge variant="secondary" className="text-xs">
                      {scopeItems.filter(s => !s.isDeleted).length}
                    </Badge>
                  </div>
                  {scopeItemsPanelExpanded ? (
                    <ChevronUp className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
                
                {scopeItemsPanelExpanded && (
                  <div className="mt-2 space-y-2">
                    <div className="flex gap-1">
                      <Button
                        data-testid="button-analyze-plans"
                        size="sm"
                        variant="outline"
                        onClick={handleAnalyzePlans}
                        className="flex-1 gap-1"
                        disabled={isAnalyzingPlans || analyzePlansMutation.isPending}
                      >
                        {isAnalyzingPlans ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Analyzing...
                          </>
                        ) : (
                          <>
                            <Brain className="h-4 w-4" />
                            Analyze Plans
                          </>
                        )}
                      </Button>
                      <Button
                        data-testid="button-finish-takeoff"
                        size="sm"
                        variant="default"
                        onClick={() => setFinishTakeoffDialogOpen(true)}
                        className="gap-1"
                        disabled={scopeItems.filter(s => !s.isDeleted).length === 0}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Finish
                      </Button>
                    </div>
                    
                    {isLoadingScopeItems ? (
                      <div className="flex items-center justify-center py-4">
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      </div>
                    ) : scopeItems.filter(s => !s.isDeleted).length === 0 ? (
                      <div className="text-center py-4 text-muted-foreground text-xs">
                        No scope items yet.
                        <br />
                        <span className="text-xs">
                          Click "AI Takeoff" to generate scope items from AI.
                        </span>
                      </div>
                    ) : (
                      <>
                        <ScrollArea className="max-h-52">
                          <div className="space-y-1">
                            {scopeItems
                              .filter(item => !item.isDeleted)
                              .map((item, index) => {
                                const statusConfig = SCOPE_STATUS_CONFIG[item.status] || SCOPE_STATUS_CONFIG.proposed;
                                const StatusIcon = statusConfig.icon;
                                const variance = calculateVariance(item.aiQuantity, item.validatedQuantity);
                                const itemColor = item.tradeColor || TRADE_COLORS[index % TRADE_COLORS.length].value;
                                const isSelected = selectedRoomId === item.id;
                                const isHovered = hoveredRoomId === item.id;
                                
                                return (
                                  <div
                                    key={item.id}
                                    data-testid={`scope-item-${item.id}`}
                                    onClick={() => setSelectedRoomId(isSelected ? null : item.id)}
                                    onMouseEnter={() => setHoveredRoomId(item.id)}
                                    onMouseLeave={() => setHoveredRoomId(null)}
                                    className={`rounded-md cursor-pointer transition-all border ${
                                      isSelected 
                                        ? 'ring-2 ring-primary bg-primary/10 border-primary/50' 
                                        : isHovered 
                                          ? 'bg-muted/50 border-border' 
                                          : 'border-border/50 hover-elevate'
                                    }`}
                                    style={{
                                      borderLeftWidth: '4px',
                                      borderLeftColor: itemColor,
                                    }}
                                  >
                                    <div className="px-3 py-2">
                                      <div className="flex items-center gap-2 mb-1">
                                        <span className="text-sm font-semibold truncate flex-1">
                                          {item.name}
                                        </span>
                                        <Badge
                                          variant="secondary"
                                          className="text-xs gap-1 shrink-0"
                                          style={{ color: statusConfig.color }}
                                        >
                                          <StatusIcon className="h-3 w-3" />
                                          {statusConfig.label}
                                        </Badge>
                                      </div>
                                      
                                      <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                                        {item.category && (
                                          <span className="capitalize">{item.category}</span>
                                        )}
                                        {item.trade && (
                                          <>
                                            <span>•</span>
                                            <span>{item.trade}</span>
                                          </>
                                        )}
                                      </div>
                                      
                                      <div className="flex items-center justify-between gap-2 text-xs">
                                        <div className="flex items-center gap-2">
                                          <div className="flex items-center gap-1 bg-muted/50 px-2 py-0.5 rounded">
                                            <Brain className="h-3 w-3 text-muted-foreground" />
                                            <span className="font-medium">
                                              {item.aiQuantity != null ? `${item.aiQuantity.toFixed(1)} ${item.unit || 'sqm'}` : '—'}
                                            </span>
                                          </div>
                                          {item.validatedQuantity != null && (
                                            <div className="flex items-center gap-1 bg-green-500/10 px-2 py-0.5 rounded text-green-600 dark:text-green-400">
                                              <CheckCircle2 className="h-3 w-3" />
                                              <span className="font-medium">
                                                {item.validatedQuantity.toFixed(1)} {item.unit || 'sqm'}
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                        {item.aiConfidence != null && (
                                          <span className="text-muted-foreground">
                                            {Math.round(item.aiConfidence * 100)}% conf.
                                          </span>
                                        )}
                                      </div>
                                      
                                      {variance && (
                                        <div
                                          data-testid={`variance-${item.id}`}
                                          className={`flex items-center gap-1 mt-1.5 text-xs ${
                                            variance.value > 0 ? 'text-amber-500' : variance.value < 0 ? 'text-red-500' : 'text-green-500'
                                          }`}
                                        >
                                          {variance.value > 0 ? (
                                            <TrendingUp className="h-3 w-3" />
                                          ) : variance.value < 0 ? (
                                            <TrendingDown className="h-3 w-3" />
                                          ) : (
                                            <CheckCircle2 className="h-3 w-3" />
                                          )}
                                          <span>
                                            {variance.value > 0 ? '+' : ''}{variance.value.toFixed(1)} ({variance.percent > 0 ? '+' : ''}{variance.percent.toFixed(0)}%)
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                          </div>
                        </ScrollArea>
                        
                        <div className="mt-3 pt-3 border-t border-border/50" data-testid="ai-comparison-summary">
                          <div className="text-xs font-semibold mb-2 text-muted-foreground">AI vs Validated Summary</div>
                          {(() => {
                            const visibleItems = scopeItems.filter(s => !s.isDeleted);
                            const totalAiQty = visibleItems.reduce((sum, item) => sum + (item.aiQuantity || 0), 0);
                            const totalValidatedQty = visibleItems.reduce((sum, item) => sum + (item.validatedQuantity || 0), 0);
                            const validatedCount = visibleItems.filter(item => item.validatedQuantity != null).length;
                            const completionPercent = visibleItems.length > 0 ? (validatedCount / visibleItems.length) * 100 : 0;
                            const totalVariance = totalAiQty > 0 ? ((totalValidatedQty - totalAiQty) / totalAiQty) * 100 : 0;

                            return (
                              <div className="space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                  <div className="flex items-center gap-1">
                                    <Brain className="h-3 w-3 text-blue-500" />
                                    <span>AI Total:</span>
                                    <span className="font-semibold">{totalAiQty.toFixed(1)} sqm</span>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <CheckCircle2 className="h-3 w-3 text-green-500" />
                                    <span>Validated:</span>
                                    <span className="font-semibold">{totalValidatedQty.toFixed(1)} sqm</span>
                                  </div>
                                </div>
                                
                                {totalVariance !== 0 && (
                                  <div className={`flex items-center gap-1 text-xs ${totalVariance > 0 ? 'text-amber-500' : 'text-red-500'}`}>
                                    {totalVariance > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                                    <span>Overall variance: {totalVariance > 0 ? '+' : ''}{totalVariance.toFixed(1)}%</span>
                                  </div>
                                )}
                                
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="text-muted-foreground">Validation progress</span>
                                    <span className="font-medium">{validatedCount} / {visibleItems.length} items</span>
                                  </div>
                                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-gradient-to-r from-green-500 to-emerald-500 transition-all duration-300"
                                      style={{ width: `${completionPercent}%` }}
                                      data-testid="validation-progress-bar"
                                    />
                                  </div>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
              
              <Separator />
              
              <div className="p-2" data-testid="repeat-groups-panel">
                <div
                  className="flex items-center justify-between cursor-pointer py-1"
                  onClick={() => setRepeatGroupsPanelExpanded(!repeatGroupsPanelExpanded)}
                  data-testid="button-toggle-repeat-groups-panel"
                >
                  <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-semibold">Repeating Groups</span>
                  </div>
                  {repeatGroupsPanelExpanded ? (
                    <ChevronUp className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
                
                {repeatGroupsPanelExpanded && (
                  <div className="mt-2 h-48">
                    <RepeatingGroups
                      jobId={jobId}
                      scopeItems={scopeItems}
                      onGroupCreated={() => refetchScopeItems()}
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </Card>

        <div
          ref={containerRef}
          className="flex-1 bg-slate-900 cursor-crosshair relative"
          style={{
            cursor: activeTool === "select" ? "default" : "crosshair",
          }}
        >
          {isLoadingImage && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80 z-10">
              <div className="flex flex-col items-center gap-3">
                <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
                <span className="text-sm text-slate-400">Loading page {currentPage}...</span>
              </div>
            </div>
          )}
          {imageError && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-900/90 z-10">
              <div className="flex flex-col items-center gap-4 max-w-sm text-center p-4">
                <div className="h-12 w-12 rounded-full bg-destructive/20 flex items-center justify-center">
                  <RotateCcw className="h-6 w-6 text-destructive" />
                </div>
                <div>
                  <h3 className="text-sm font-medium text-white mb-1">Page Load Failed</h3>
                  <p className="text-xs text-slate-400">{imageError}</p>
                </div>
                <Button
                  data-testid="button-retry-load"
                  size="sm"
                  onClick={retryLoadPage}
                  className="gap-2"
                >
                  <RotateCcw className="h-4 w-4" />
                  Retry
                </Button>
              </div>
            </div>
          )}
          <Stage
            ref={stageRef}
            width={stageSize.width}
            height={stageSize.height}
            onWheel={handleWheel}
            onClick={handleStageClick}
            onDblClick={handleStageDoubleClick}
            onContextMenu={handleRightClick}
            onMouseMove={handleStageMouseMove}
            draggable={activeTool === "select" && !selectedMeasurementId}
            onDragStart={() => setIsDragging(true)}
            onDragEnd={(e) => {
              setIsDragging(false);
              setPosition({ x: e.target.x(), y: e.target.y() });
            }}
            x={position.x}
            y={position.y}
            scaleX={scale}
            scaleY={scale}
          >
            <Layer>
              {image && (
                <KonvaImage
                  name="background"
                  image={image}
                  width={imageSize.width}
                  height={imageSize.height}
                />
              )}
              
              {renderRoomOverlays()}
              
              {renderCalibrationLine()}
              
              {currentPageMeasurements.map(renderMeasurement)}
              
              {renderDrawingPreview()}
            </Layer>
          </Stage>
          
          <LiveAnalysisOverlay
            jobId={jobId}
            canvasWidth={stageSize.width}
            canvasHeight={stageSize.height}
            isAnalyzing={isAnalyzingPlans}
            currentPage={currentPage}
            onAnalysisComplete={() => {
              queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "scope-items"] });
            }}
          />
        </div>

        <PlanChat
          jobId={jobId}
          scopeItems={scopeItems}
          scopeAnalysis={null}
          onHighlightRoom={(roomName) => {
            const item = scopeItems.find(s => 
              s.name.toLowerCase().includes(roomName.toLowerCase()) ||
              roomName.toLowerCase().includes(s.name.toLowerCase())
            );
            if (item) {
              setSelectedRoomId(item.id);
            }
          }}
          className="w-80 border-l"
        />
      </div>

      <Dialog open={editMeasurementDialogOpen} onOpenChange={(open) => {
        setEditMeasurementDialogOpen(open);
        if (!open) {
          handlePropertyUpdate();
        }
      }}>
        <DialogContent data-testid="dialog-edit-measurement">
          <DialogHeader>
            <DialogTitle>Edit Measurement</DialogTitle>
            <DialogDescription>
              {selectedMeasurement && `${selectedMeasurement.measurementType} - ${formatMeasurement(selectedMeasurement.value, selectedMeasurement.unit)}`}
            </DialogDescription>
          </DialogHeader>
          {selectedMeasurement && (
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input
                  data-testid="input-measurement-name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="h-9"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Level</Label>
                  <Select
                    value={editLevel}
                    onValueChange={(value) => setEditLevel(value)}
                  >
                    <SelectTrigger data-testid="select-level" className="h-9">
                      <SelectValue placeholder="Select level" />
                    </SelectTrigger>
                    <SelectContent>
                      {LEVEL_OPTIONS.map((level) => (
                        <SelectItem key={level} value={level}>
                          {level}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Room</Label>
                  <Input
                    data-testid="input-room"
                    value={editRoom}
                    onChange={(e) => setEditRoom(e.target.value)}
                    placeholder="e.g., Bed 1, Kitchen"
                    className="h-9"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Item Type</Label>
                <Select
                  value={editItemType}
                  onValueChange={(value) => setEditItemType(value)}
                >
                  <SelectTrigger data-testid="select-item-type" className="h-9">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {TAKEOFF_ITEM_TYPES.map((type) => (
                      <SelectItem key={type.id} value={type.id}>
                        {type.label} ({type.unit})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label>Value ({selectedMeasurement.unit === "sqm" ? "m²" : selectedMeasurement.unit === "lm" ? "mm" : "each"})</Label>
                <Input
                  data-testid="input-measurement-value"
                  type="number"
                  step="0.01"
                  value={editMeasurementValue}
                  onChange={(e) => setEditMeasurementValue(e.target.value)}
                  className="h-9"
                />
              </div>
              
              {selectedMeasurement.measurementType === "wall_area" && (
                <div className="space-y-2">
                  <Label>Wall Height (mm)</Label>
                  <Input
                    data-testid="input-edit-wall-height"
                    type="number"
                    value={editMeasurementWallHeight}
                    onChange={(e) => setEditMeasurementWallHeight(e.target.value)}
                    placeholder="2400"
                    className="h-9"
                  />
                  {selectedMeasurement.lengthMm && (
                    <p className="text-xs text-muted-foreground">
                      Wall length: {(selectedMeasurement.lengthMm / 1000).toFixed(2)}m
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea
                  data-testid="textarea-notes"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Add notes..."
                  className="min-h-[60px]"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              data-testid="button-delete-measurement"
              variant="destructive"
              onClick={() => {
                handleDeleteMeasurement();
                setEditMeasurementDialogOpen(false);
              }}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </Button>
            <Button
              data-testid="button-save-measurement-edit"
              onClick={() => {
                handlePropertyUpdate();
                handleValueUpdate();
                if (selectedMeasurement?.measurementType === "wall_area") {
                  handleWallHeightUpdate();
                }
                setEditMeasurementDialogOpen(false);
              }}
            >
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={calibrationDialogOpen} onOpenChange={setCalibrationDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set Calibration Length</DialogTitle>
            <DialogDescription>
              Enter the real-world length of the line you just drew. This will be used to calculate measurements on this page.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Length in millimeters</Label>
              <Input
                data-testid="input-calibration-length"
                type="number"
                value={calibrationLength}
                onChange={(e) => setCalibrationLength(e.target.value)}
                placeholder="e.g., 5000"
                autoFocus
              />
              <p className="text-xs text-muted-foreground">
                Common values: 1000mm = 1m, 5000mm = 5m, 10000mm = 10m
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              data-testid="button-cancel-calibration"
              variant="outline"
              onClick={() => {
                setCalibrationDialogOpen(false);
                setPendingCalibration(null);
                setCalibrationLength("");
              }}
            >
              Cancel
            </Button>
            <Button
              data-testid="button-confirm-calibration"
              onClick={handleCalibrationConfirm}
              disabled={!calibrationLength || parseFloat(calibrationLength) <= 0}
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={wallHeightDialogOpen} onOpenChange={setWallHeightDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set Wall Height</DialogTitle>
            <DialogDescription>
              Enter the height of the wall in millimeters. The area will be calculated as length × height.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Wall height in millimeters</Label>
              <Input
                data-testid="input-wall-height"
                type="number"
                value={wallHeight}
                onChange={(e) => setWallHeight(e.target.value)}
                placeholder="e.g., 2400"
                autoFocus
              />
              <p className="text-xs text-muted-foreground">
                Standard wall heights: 2400mm, 2700mm, 3000mm
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              data-testid="button-cancel-wall-height"
              variant="outline"
              onClick={() => {
                setWallHeightDialogOpen(false);
                setPendingWallMeasurement(null);
                setDrawingPoints([]);
                setIsDrawing(false);
              }}
            >
              Cancel
            </Button>
            <Button
              data-testid="button-confirm-wall-height"
              onClick={handleWallMeasurementConfirm}
              disabled={!wallHeight || parseFloat(wallHeight) <= 0}
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={scaleDialogOpen} onOpenChange={setScaleDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set Drawing Scale</DialogTitle>
            <DialogDescription>
              Select the paper size and drawing scale to calculate measurements. This is based on the original printed drawing dimensions.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Paper Size</Label>
              <Select
                value={selectedPaperSize}
                onValueChange={setSelectedPaperSize}
              >
                <SelectTrigger data-testid="select-paper-size">
                  <SelectValue placeholder="Select paper size" />
                </SelectTrigger>
                <SelectContent>
                  {PAPER_SIZES.map((p) => (
                    <SelectItem key={p.label} value={p.label}>
                      {p.label} ({p.longEdge}mm × {p.shortEdge}mm)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Drawing Scale</Label>
              <Select
                value={selectedPresetScale}
                onValueChange={setSelectedPresetScale}
              >
                <SelectTrigger data-testid="select-drawing-scale">
                  <SelectValue placeholder="Select scale" />
                </SelectTrigger>
                <SelectContent>
                  {PRESET_SCALES.map((s) => (
                    <SelectItem key={s.label} value={s.label}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="bg-muted/50 p-3 rounded-md space-y-1">
              <p className="text-sm font-medium">Preview</p>
              {selectedPresetScale && selectedPaperSize && imageSize.width > 0 && (
                (() => {
                  const paper = PAPER_SIZES.find(p => p.label === selectedPaperSize);
                  const scalePreset = PRESET_SCALES.find(s => s.label === selectedPresetScale);
                  if (!paper || !scalePreset) return null;
                  return (
                    <>
                      <p className="text-xs text-muted-foreground">
                        Paper: {selectedPaperSize} ({paper.longEdge} × {paper.shortEdge} mm)
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Scale: {selectedPresetScale}
                      </p>
                    </>
                  );
                })()
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Tip: For highest accuracy, use the Calibrate tool to draw a line of known length on the drawing.
            </p>
          </div>
          <DialogFooter>
            <Button
              data-testid="button-use-calibration"
              variant="outline"
              onClick={() => {
                setScaleDialogOpen(false);
                setActiveTool("calibrate");
              }}
            >
              Use Calibration Tool
            </Button>
            <Button
              data-testid="button-apply-scale"
              onClick={applyPresetScale}
              disabled={!selectedPresetScale || !selectedPaperSize}
            >
              Apply Scale
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={addMeasurementDialogOpen} onOpenChange={setAddMeasurementDialogOpen}>
        <DialogContent data-testid="dialog-add-measurement">
          <DialogHeader>
            <DialogTitle>Add Manual Measurement</DialogTitle>
            <DialogDescription>
              Enter measurement details manually. This will be added to the current page.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input
                data-testid="input-manual-name"
                value={manualMeasurementName}
                onChange={(e) => setManualMeasurementName(e.target.value)}
                placeholder="e.g., Bedroom 1 Ceiling"
                autoFocus
              />
            </div>
            
            <div className="space-y-2">
              <Label>Type</Label>
              <Select
                value={manualMeasurementType}
                onValueChange={(value: "length" | "area" | "wall_area" | "count") => setManualMeasurementType(value)}
              >
                <SelectTrigger data-testid="select-manual-type">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="length">Length (lm)</SelectItem>
                  <SelectItem value="area">Area (m²)</SelectItem>
                  <SelectItem value="wall_area">Wall Area (m²)</SelectItem>
                  <SelectItem value="count">Count (each)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label>
                Value ({manualMeasurementType === "length" ? "linear mm" : manualMeasurementType === "count" ? "items" : "m²"})
              </Label>
              <Input
                data-testid="input-manual-value"
                type="number"
                step="0.01"
                value={manualMeasurementValue}
                onChange={(e) => setManualMeasurementValue(e.target.value)}
                placeholder={manualMeasurementType === "count" ? "e.g., 5" : "e.g., 10.5"}
              />
              <p className="text-xs text-muted-foreground">
                {manualMeasurementType === "length" && "Enter length in millimeters (e.g., 5000 = 5m)"}
                {manualMeasurementType === "area" && "Enter area in square meters (e.g., 12.5 m²)"}
                {manualMeasurementType === "wall_area" && "Enter wall area in square meters (e.g., 8.5 m²)"}
                {manualMeasurementType === "count" && "Enter the number of items"}
              </p>
            </div>
            
            {manualMeasurementType === "wall_area" && (
              <div className="space-y-2">
                <Label>Wall Height (mm)</Label>
                <Input
                  data-testid="input-manual-wall-height"
                  type="number"
                  value={manualMeasurementWallHeight}
                  onChange={(e) => setManualMeasurementWallHeight(e.target.value)}
                  placeholder="e.g., 2400"
                />
                <p className="text-xs text-muted-foreground">
                  Standard heights: 2400mm, 2700mm, 3000mm
                </p>
              </div>
            )}
            
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Room (optional)</Label>
                <Input
                  data-testid="input-manual-room"
                  value={manualMeasurementRoom}
                  onChange={(e) => setManualMeasurementRoom(e.target.value)}
                  placeholder="e.g., Kitchen"
                />
              </div>
              
              <div className="space-y-2">
                <Label>Level (optional)</Label>
                <Select
                  value={manualMeasurementLevel}
                  onValueChange={setManualMeasurementLevel}
                >
                  <SelectTrigger data-testid="select-manual-level">
                    <SelectValue placeholder="Select level" />
                  </SelectTrigger>
                  <SelectContent>
                    {LEVEL_OPTIONS.map((level) => (
                      <SelectItem key={level} value={level}>
                        {level}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              data-testid="button-cancel-add-measurement"
              variant="outline"
              onClick={() => {
                setAddMeasurementDialogOpen(false);
                setManualMeasurementName("");
                setManualMeasurementType("length");
                setManualMeasurementValue("");
                setManualMeasurementRoom("");
                setManualMeasurementLevel("");
                setManualMeasurementWallHeight("2400");
              }}
            >
              Cancel
            </Button>
            <Button
              data-testid="button-save-measurement"
              onClick={handleManualMeasurementCreate}
              disabled={!manualMeasurementName || !manualMeasurementValue || parseFloat(manualMeasurementValue) < 0}
            >
              Save Measurement
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createParameterDialogOpen} onOpenChange={setCreateParameterDialogOpen}>
        <DialogContent data-testid="dialog-create-parameter">
          <DialogHeader>
            <DialogTitle>Create Parameter</DialogTitle>
            <DialogDescription>
              Create a new parameter from selected measurements. This parameter can be used in quotes and estimates.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Parameter Name</Label>
              <Input
                data-testid="input-parameter-name"
                value={newParameterName}
                onChange={(e) => setNewParameterName(e.target.value)}
                placeholder="e.g., Total Wall Area, Ground Floor Ceilings"
                autoFocus
              />
            </div>
            
            <div className="space-y-2">
              <Label>Select Measurements</Label>
              <ScrollArea className="h-48 border rounded-md p-2">
                {measurements.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground text-sm">
                    No measurements available.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {measurements.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center gap-2 py-1"
                      >
                        <Checkbox
                          id={`measurement-checkbox-${m.id}`}
                          data-testid={`checkbox-measurement-${m.id}`}
                          checked={selectedMeasurementIdsForParam.includes(m.id)}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setSelectedMeasurementIdsForParam(prev => [...prev, m.id]);
                            } else {
                              setSelectedMeasurementIdsForParam(prev => prev.filter(id => id !== m.id));
                            }
                          }}
                        />
                        <label
                          htmlFor={`measurement-checkbox-${m.id}`}
                          className="flex-1 flex items-center gap-2 cursor-pointer text-sm"
                        >
                          <span
                            className="w-2 h-2 rounded-full flex-shrink-0"
                            style={{ backgroundColor: m.color || "#6B7280" }}
                          />
                          <span className="truncate">{m.name}</span>
                          <span className="text-xs text-muted-foreground ml-auto">
                            {formatMeasurement(m.value, m.unit)}
                          </span>
                        </label>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
              {selectedMeasurementIdsForParam.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  {selectedMeasurementIdsForParam.length} measurement(s) selected
                </p>
              )}
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Category (optional)</Label>
                <Input
                  data-testid="input-parameter-category"
                  value={newParameterCategory}
                  onChange={(e) => setNewParameterCategory(e.target.value)}
                  placeholder="e.g., Walls, Ceilings"
                />
              </div>
              
              <div className="space-y-2">
                <Label>Trade Color</Label>
                <Select
                  value={newParameterTradeColor}
                  onValueChange={setNewParameterTradeColor}
                >
                  <SelectTrigger data-testid="select-parameter-trade-color">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: newParameterTradeColor }}
                      />
                      <SelectValue placeholder="Select color" />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    {TRADE_COLORS.map((color) => (
                      <SelectItem key={color.value} value={color.value}>
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: color.value }}
                          />
                          {color.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              data-testid="button-cancel-create-parameter"
              variant="outline"
              onClick={() => {
                setCreateParameterDialogOpen(false);
                setNewParameterName("");
                setNewParameterCategory("");
                setNewParameterTradeColor("#3B82F6");
                setSelectedMeasurementIdsForParam([]);
              }}
            >
              Cancel
            </Button>
            <Button
              data-testid="button-submit-create-parameter"
              onClick={handleCreateParameter}
              disabled={!newParameterName.trim() || selectedMeasurementIdsForParam.length === 0 || createParameterMutation.isPending}
            >
              {createParameterMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Parameter"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={linkMeasurementDialogOpen} onOpenChange={setLinkMeasurementDialogOpen}>
        <DialogContent data-testid="dialog-link-measurement">
          <DialogHeader>
            <DialogTitle>Link Measurement to Scope Item</DialogTitle>
            <DialogDescription>
              Select a scope item to link this measurement to. The measurement value will be added to the scope item's validated quantity.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {measurementToLink && (
              <div className="p-3 bg-muted rounded-md">
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: measurementToLink.color || "#6B7280" }}
                  />
                  <span className="font-medium">{measurementToLink.name}</span>
                </div>
                <div className="text-sm text-muted-foreground mt-1">
                  Value: {formatMeasurement(measurementToLink.value, measurementToLink.unit)}
                </div>
              </div>
            )}
            
            <div className="space-y-2">
              <Label>Select Scope Item</Label>
              <Select
                value={selectedScopeItemForLink?.toString() || ""}
                onValueChange={(val) => setSelectedScopeItemForLink(parseInt(val))}
              >
                <SelectTrigger data-testid="select-scope-item-for-link">
                  <SelectValue placeholder="Choose a scope item..." />
                </SelectTrigger>
                <SelectContent>
                  {scopeItems
                    .filter(item => !item.isDeleted && item.status !== "locked")
                    .map((item) => (
                      <SelectItem key={item.id} value={item.id.toString()}>
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: item.tradeColor || "#6B7280" }}
                          />
                          <span>{item.name}</span>
                          {item.trade && (
                            <span className="text-xs text-muted-foreground">({item.trade})</span>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              data-testid="button-cancel-link-measurement"
              variant="outline"
              onClick={() => {
                setLinkMeasurementDialogOpen(false);
                setSelectedScopeItemForLink(null);
                setMeasurementToLink(null);
              }}
            >
              Cancel
            </Button>
            <Button
              data-testid="button-confirm-link-measurement"
              onClick={handleConfirmLinkMeasurement}
              disabled={!selectedScopeItemForLink || linkMeasurementsMutation.isPending}
            >
              {linkMeasurementsMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Linking...
                </>
              ) : (
                <>
                  <Link className="h-4 w-4 mr-2" />
                  Link Measurement
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={finishTakeoffDialogOpen} onOpenChange={setFinishTakeoffDialogOpen}>
        <AlertDialogContent data-testid="dialog-finish-takeoff">
          <AlertDialogHeader>
            <AlertDialogTitle>Finish Takeoff?</AlertDialogTitle>
            <AlertDialogDescription>
              This will validate all scope items with their current quantities. 
              {scopeItems.filter(s => !s.isDeleted && s.status !== "validated" && s.status !== "locked").length} items will be marked as validated.
              <br /><br />
              Items without validated quantities will use their AI quantities. You can still edit quantities after validation.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-finish-takeoff">Cancel</AlertDialogCancel>
            <AlertDialogAction
              data-testid="button-confirm-finish-takeoff"
              onClick={handleFinishTakeoff}
              disabled={validateScopeItemMutation.isPending}
            >
              {validateScopeItemMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Validating...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Finish Takeoff
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {!mmPerPx && activeTool !== "calibrate" && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-amber-500/90 text-amber-950 px-4 py-2 rounded-md text-sm font-medium">
          Please calibrate the scale before measuring. Select the Calibrate tool and draw a line of known length, or use Set Scale.
        </div>
      )}
    </div>
  );
}
