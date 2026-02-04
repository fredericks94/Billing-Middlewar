import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Point {
  x: number;
  y: number;
}

const PRESET_SCALES = [
  { label: "1:10", ratio: 10 },
  { label: "1:20", ratio: 20 },
  { label: "1:50", ratio: 50 },
  { label: "1:100", ratio: 100 },
  { label: "1:200", ratio: 200 },
  { label: "1:500", ratio: 500 },
  { label: "1:1000", ratio: 1000 },
];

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

interface TakeoffCalibrationDialogsProps {
  calibrationDialogOpen: boolean;
  calibrationLength: string;
  pendingCalibration: { start: Point; end: Point } | null;
  wallHeightDialogOpen: boolean;
  wallHeight: string;
  scaleDialogOpen: boolean;
  selectedPresetScale: string;
  selectedPaperSize: string;
  imageSize: { width: number; height: number };
  onCalibrationDialogOpenChange: (open: boolean) => void;
  onCalibrationLengthChange: (value: string) => void;
  onCalibrationConfirm: () => void;
  onCalibrationCancel: () => void;
  onWallHeightDialogOpenChange: (open: boolean) => void;
  onWallHeightChange: (value: string) => void;
  onWallHeightConfirm: () => void;
  onWallHeightCancel: () => void;
  onScaleDialogOpenChange: (open: boolean) => void;
  onPresetScaleChange: (value: string) => void;
  onPaperSizeChange: (value: string) => void;
  onApplyScale: () => void;
  onUseCalibrationTool: () => void;
}

export default function TakeoffCalibrationDialogs({
  calibrationDialogOpen,
  calibrationLength,
  pendingCalibration,
  wallHeightDialogOpen,
  wallHeight,
  scaleDialogOpen,
  selectedPresetScale,
  selectedPaperSize,
  imageSize,
  onCalibrationDialogOpenChange,
  onCalibrationLengthChange,
  onCalibrationConfirm,
  onCalibrationCancel,
  onWallHeightDialogOpenChange,
  onWallHeightChange,
  onWallHeightConfirm,
  onWallHeightCancel,
  onScaleDialogOpenChange,
  onPresetScaleChange,
  onPaperSizeChange,
  onApplyScale,
  onUseCalibrationTool,
}: TakeoffCalibrationDialogsProps) {
  return (
    <>
      <Dialog open={calibrationDialogOpen} onOpenChange={onCalibrationDialogOpenChange}>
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
                onChange={(e) => onCalibrationLengthChange(e.target.value)}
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
              onClick={onCalibrationCancel}
            >
              Cancel
            </Button>
            <Button
              data-testid="button-confirm-calibration"
              onClick={onCalibrationConfirm}
              disabled={!calibrationLength || parseFloat(calibrationLength) <= 0}
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={wallHeightDialogOpen} onOpenChange={onWallHeightDialogOpenChange}>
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
                onChange={(e) => onWallHeightChange(e.target.value)}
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
              onClick={onWallHeightCancel}
            >
              Cancel
            </Button>
            <Button
              data-testid="button-confirm-wall-height"
              onClick={onWallHeightConfirm}
              disabled={!wallHeight || parseFloat(wallHeight) <= 0}
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={scaleDialogOpen} onOpenChange={onScaleDialogOpenChange}>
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
                onValueChange={onPaperSizeChange}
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
                onValueChange={onPresetScaleChange}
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
              onClick={onUseCalibrationTool}
            >
              Use Calibration Tool
            </Button>
            <Button
              data-testid="button-apply-scale"
              onClick={onApplyScale}
              disabled={!selectedPresetScale || !selectedPaperSize}
            >
              Apply Scale
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export type { TakeoffCalibrationDialogsProps, Point };
export { PRESET_SCALES, PAPER_SIZES };
