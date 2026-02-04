import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  MousePointer2,
  Ruler,
  Square,
  Hexagon,
  Plus,
  Minus,
  Target,
  Hash,
  Maximize2,
  PlusCircle,
  Loader2,
  Sparkles,
  Eye,
  EyeOff,
} from "lucide-react";

type MeasurementTool = "select" | "calibrate" | "length" | "area" | "wall_area" | "count";

interface TakeoffToolbarProps {
  activeTool: MeasurementTool;
  isDrawing: boolean;
  isAnalyzingPlans: boolean;
  showRoomOverlays: boolean;
  toolbarWallHeight: string;
  selectedPresetScale: string;
  mmPerPx: number | null;
  selectedPaperSize: string;
  scale: number;
  onToolChange: (tool: MeasurementTool) => void;
  onCancelDrawing: () => void;
  onAnalyzePlans: () => void;
  onToggleRoomOverlays: () => void;
  onAddMeasurement: () => void;
  onSetScale: () => void;
  onWallHeightChange: (value: string) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
}

const TOOL_CONFIG: Record<MeasurementTool, { label: string; icon: typeof MousePointer2; color: string }> = {
  select: { label: "Select", icon: MousePointer2, color: "#6B7280" },
  calibrate: { label: "Calibrate", icon: Target, color: "#F59E0B" },
  length: { label: "Length", icon: Ruler, color: "#00B4D8" },
  area: { label: "Area", icon: Hexagon, color: "#10B981" },
  wall_area: { label: "Wall Area", icon: Square, color: "#8B5CF6" },
  count: { label: "Count", icon: Hash, color: "#EC4899" },
};

export default function TakeoffToolbar({
  activeTool,
  isDrawing,
  isAnalyzingPlans,
  showRoomOverlays,
  toolbarWallHeight,
  selectedPresetScale,
  mmPerPx,
  selectedPaperSize,
  scale,
  onToolChange,
  onCancelDrawing,
  onAnalyzePlans,
  onToggleRoomOverlays,
  onAddMeasurement,
  onSetScale,
  onWallHeightChange,
  onZoomIn,
  onZoomOut,
  onResetView,
}: TakeoffToolbarProps) {
  return (
    <div className="flex items-center justify-between gap-2 p-2 border-b bg-card">
      <div className="flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              data-testid="button-ai-takeoff"
              size="default"
              onClick={onAnalyzePlans}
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
                  onClick={() => onToolChange(tool)}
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
              onClick={onToggleRoomOverlays}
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
            onClick={onCancelDrawing}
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
              onClick={onAddMeasurement}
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
            onClick={onSetScale}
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
            onChange={(e) => onWallHeightChange(e.target.value)}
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
            onClick={onZoomOut}
          >
            <Minus className="h-4 w-4" />
          </Button>
          <span className="text-xs w-12 text-center">{Math.round(scale * 100)}%</span>
          <Button
            data-testid="button-zoom-in"
            size="icon"
            variant="ghost"
            onClick={onZoomIn}
          >
            <Plus className="h-4 w-4" />
          </Button>
          <Button
            data-testid="button-reset-view"
            size="icon"
            variant="ghost"
            onClick={onResetView}
          >
            <Maximize2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export type { MeasurementTool, TakeoffToolbarProps };
