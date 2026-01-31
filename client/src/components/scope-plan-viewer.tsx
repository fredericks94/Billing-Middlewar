import { useState, useRef, useCallback, useEffect } from "react";
import { Stage, Layer, Rect, Text, Group, Line, Image as KonvaImage } from "react-konva";
import Konva from "konva";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Eye,
  EyeOff,
  Check,
  X,
  Trash2,
  Layers,
  Loader2,
  AlertCircle,
} from "lucide-react";
import type { RoomAnalysis } from "@shared/client-schema";

interface ScopePlanViewerProps {
  pdfUrl: string;
  rooms: RoomAnalysis[];
  totalPages?: number;
  onRoomConfirm?: (roomIndex: number) => void;
  onRoomReject?: (roomIndex: number) => void;
  onRoomDelete?: (roomIndex: number) => void;
  selectedRoomIndex?: number | null;
  onRoomSelect?: (roomIndex: number | null) => void;
}

const ROOM_COLORS: Record<string, string> = {
  living: "#22c55e",
  bedroom: "#3b82f6",
  wet_area: "#06b6d4",
  kitchen: "#f59e0b",
  garage: "#6b7280",
  circulation: "#a855f7",
  storage: "#78716c",
  external: "#84cc16",
  other: "#ec4899",
};

const STATUS_COLORS = {
  detected: "rgba(59, 130, 246, 0.25)",
  confirmed: "rgba(34, 197, 94, 0.25)",
  rejected: "rgba(239, 68, 68, 0.25)",
};

const STATUS_BORDER_COLORS = {
  detected: "#3b82f6",
  confirmed: "#22c55e",
  rejected: "#ef4444",
};

export function ScopePlanViewer({
  pdfUrl,
  rooms,
  totalPages = 1,
  onRoomConfirm,
  onRoomReject,
  onRoomDelete,
  selectedRoomIndex,
  onRoomSelect,
}: ScopePlanViewerProps) {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [scale, setScale] = useState<number>(1);
  const [showOverlay, setShowOverlay] = useState<boolean>(true);
  const [hoveredRoom, setHoveredRoom] = useState<number | null>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [imageLoading, setImageLoading] = useState<boolean>(true);
  const [imageError, setImageError] = useState<string | null>(null);
  const [stageSize, setStageSize] = useState({ width: 800, height: 600 });
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const observer = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;
      setStageSize({ width: Math.max(400, width - 20), height: Math.max(300, height - 20) });
    });

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const pageUrl = `${pdfUrl}?page=${currentPage}`;
    setImageLoading(true);
    setImageError(null);

    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const aspectRatio = img.width / img.height;
      const maxWidth = stageSize.width;
      const maxHeight = stageSize.height;

      let newWidth = maxWidth;
      let newHeight = maxWidth / aspectRatio;

      if (newHeight > maxHeight) {
        newHeight = maxHeight;
        newWidth = maxHeight * aspectRatio;
      }

      img.width = newWidth;
      img.height = newHeight;
      setImage(img);
      setImageLoading(false);
    };
    img.onerror = () => {
      setImageError(`Failed to load page ${currentPage}`);
      setImageLoading(false);
    };
    img.src = pageUrl;
  }, [pdfUrl, currentPage, stageSize.width, stageSize.height]);

  const roomsOnCurrentPage = rooms.filter((room) => {
    const pageNum = (room as any).pageNumber;
    return pageNum === currentPage || pageNum === undefined;
  });

  const handleZoomIn = () => setScale((s) => Math.min(s + 0.25, 3));
  const handleZoomOut = () => setScale((s) => Math.max(s - 0.25, 0.5));
  const handleFitToScreen = () => setScale(1);

  const handleRoomClick = (index: number) => {
    onRoomSelect?.(selectedRoomIndex === index ? null : index);
  };

  const renderRoomOverlay = (room: RoomAnalysis, globalIndex: number) => {
    const roomAny = room as any;
    const bbox = roomAny.boundingBox;
    const polygon = roomAny.polygon;
    const center = roomAny.centerPoint;
    const status = roomAny.status || "detected";
    const roomType = roomAny.roomType || "other";

    const isSelected = selectedRoomIndex === globalIndex;
    const isHovered = hoveredRoom === globalIndex;

    const fillColor = STATUS_COLORS[status as keyof typeof STATUS_COLORS] || STATUS_COLORS.detected;
    const strokeColor = STATUS_BORDER_COLORS[status as keyof typeof STATUS_BORDER_COLORS] || STATUS_BORDER_COLORS.detected;
    const roomColor = ROOM_COLORS[roomType] || ROOM_COLORS.other;

    if (!image) return null;

    const imgWidth = image.width * scale;
    const imgHeight = image.height * scale;

    if (polygon && polygon.length >= 3) {
      const points = polygon.flatMap((p: { x: number; y: number }) => [
        (p.x / 100) * imgWidth,
        (p.y / 100) * imgHeight,
      ]);

      const avgX = polygon.reduce((sum: number, p: { x: number }) => sum + p.x, 0) / polygon.length;
      const avgY = polygon.reduce((sum: number, p: { y: number }) => sum + p.y, 0) / polygon.length;
      const centerX = center ? (center.x / 100) * imgWidth : (avgX / 100) * imgWidth;
      const centerY = center ? (center.y / 100) * imgHeight : (avgY / 100) * imgHeight;

      return (
        <Group
          key={globalIndex}
          onMouseEnter={() => setHoveredRoom(globalIndex)}
          onMouseLeave={() => setHoveredRoom(null)}
          onClick={() => handleRoomClick(globalIndex)}
        >
          <Line
            points={points}
            closed
            fill={isSelected || isHovered ? `${roomColor}50` : fillColor}
            stroke={isSelected ? roomColor : strokeColor}
            strokeWidth={isSelected || isHovered ? 3 : 2}
            dash={status === "detected" ? [8, 4] : undefined}
          />
          <Text
            x={centerX - 60}
            y={centerY - 12}
            width={120}
            text={room.name}
            fontSize={14}
            fontStyle="bold"
            fill="#ffffff"
            align="center"
            shadowColor="#000000"
            shadowBlur={4}
            shadowOpacity={0.9}
          />
          {room.areaSqm && (
            <Text
              x={centerX - 50}
              y={centerY + 6}
              width={100}
              text={`${room.areaSqm} sqm`}
              fontSize={11}
              fill="#ffffff"
              align="center"
              shadowColor="#000000"
              shadowBlur={3}
              shadowOpacity={0.7}
            />
          )}
        </Group>
      );
    }

    if (bbox) {
      const x = (bbox.x / 100) * imgWidth;
      const y = (bbox.y / 100) * imgHeight;
      const width = (bbox.width / 100) * imgWidth;
      const height = (bbox.height / 100) * imgHeight;

      return (
        <Group
          key={globalIndex}
          onMouseEnter={() => setHoveredRoom(globalIndex)}
          onMouseLeave={() => setHoveredRoom(null)}
          onClick={() => handleRoomClick(globalIndex)}
        >
          <Rect
            x={x}
            y={y}
            width={width}
            height={height}
            fill={isSelected || isHovered ? `${roomColor}50` : fillColor}
            stroke={isSelected ? roomColor : strokeColor}
            strokeWidth={isSelected || isHovered ? 3 : 2}
            dash={status === "detected" ? [8, 4] : undefined}
            cornerRadius={4}
          />
          <Text
            x={x}
            y={y + height / 2 - 12}
            width={width}
            text={room.name}
            fontSize={14}
            fontStyle="bold"
            fill="#ffffff"
            align="center"
            shadowColor="#000000"
            shadowBlur={4}
            shadowOpacity={0.9}
          />
          {room.areaSqm && (
            <Text
              x={x}
              y={y + height / 2 + 6}
              width={width}
              text={`${room.areaSqm} sqm`}
              fontSize={11}
              fill="#ffffff"
              align="center"
              shadowColor="#000000"
              shadowBlur={3}
              shadowOpacity={0.7}
            />
          )}
        </Group>
      );
    }

    return null;
  };

  const selectedRoom = selectedRoomIndex !== null && selectedRoomIndex !== undefined ? rooms[selectedRoomIndex] : null;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between p-2 border-b bg-muted/30 gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage <= 1}
            data-testid="button-prev-page"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm text-muted-foreground whitespace-nowrap">
            Page {currentPage} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage >= totalPages}
            data-testid="button-next-page"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={showOverlay ? "default" : "outline"}
            size="sm"
            onClick={() => setShowOverlay(!showOverlay)}
            data-testid="button-toggle-overlay"
          >
            {showOverlay ? <Eye className="h-4 w-4 mr-1" /> : <EyeOff className="h-4 w-4 mr-1" />}
            Rooms
          </Button>
          <Button variant="outline" size="icon" onClick={handleZoomOut} data-testid="button-zoom-out">
            <ZoomOut className="h-4 w-4" />
          </Button>
          <span className="text-sm w-12 text-center">{Math.round(scale * 100)}%</span>
          <Button variant="outline" size="icon" onClick={handleZoomIn} data-testid="button-zoom-in">
            <ZoomIn className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={handleFitToScreen} data-testid="button-fit-screen">
            <Maximize2 className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs whitespace-nowrap">
            <Layers className="h-3 w-3 mr-1" />
            {roomsOnCurrentPage.length} rooms on page
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 overflow-auto bg-muted/20" ref={containerRef}>
          {imageLoading && (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          )}
          {imageError && (
            <div className="flex flex-col items-center justify-center h-full gap-2 text-muted-foreground">
              <AlertCircle className="h-8 w-8" />
              <p className="text-sm">{imageError}</p>
            </div>
          )}
          {image && !imageLoading && !imageError && (
            <div className="p-4">
              <Stage
                ref={stageRef}
                width={image.width * scale}
                height={image.height * scale}
                style={{ cursor: "crosshair" }}
              >
                <Layer>
                  <KonvaImage
                    image={image}
                    width={image.width * scale}
                    height={image.height * scale}
                  />
                  {showOverlay &&
                    roomsOnCurrentPage.map((room) => {
                      const globalIndex = rooms.indexOf(room);
                      return renderRoomOverlay(room, globalIndex);
                    })}
                </Layer>
              </Stage>
            </div>
          )}
        </div>

        <div className="w-64 border-l bg-background overflow-hidden flex flex-col shrink-0">
          <div className="p-3 border-b">
            <h3 className="font-semibold text-sm">Detected Rooms</h3>
            <p className="text-xs text-muted-foreground mt-1">
              Click to select, then confirm or reject
            </p>
          </div>

          <ScrollArea className="flex-1">
            <div className="p-2 space-y-1">
              {rooms.map((room, index) => {
                const roomAny = room as any;
                const status = roomAny.status || "detected";
                const roomType = roomAny.roomType || "other";
                const isSelected = selectedRoomIndex === index;
                const pageNum = roomAny.pageNumber || "?";

                return (
                  <button
                    key={index}
                    className={`w-full p-2 rounded-md text-left transition-colors ${
                      isSelected
                        ? "bg-primary/20 border border-primary"
                        : "hover-elevate border border-transparent"
                    } ${status === "rejected" ? "opacity-50 line-through" : ""}`}
                    onClick={() => {
                      onRoomSelect?.(isSelected ? null : index);
                      if (roomAny.pageNumber && roomAny.pageNumber !== currentPage) {
                        setCurrentPage(roomAny.pageNumber);
                      }
                    }}
                    data-testid={`room-list-item-${index}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: ROOM_COLORS[roomType] || ROOM_COLORS.other }}
                        />
                        <span className="text-sm font-medium truncate">{room.name}</span>
                      </div>
                      <Badge
                        variant={status === "confirmed" ? "default" : status === "rejected" ? "destructive" : "secondary"}
                        className="text-xs px-1 shrink-0"
                      >
                        {status === "confirmed" ? (
                          <Check className="h-3 w-3" />
                        ) : status === "rejected" ? (
                          <X className="h-3 w-3" />
                        ) : (
                          `P${pageNum}`
                        )}
                      </Badge>
                    </div>
                    {room.areaSqm && (
                      <div className="text-xs text-muted-foreground mt-1">{room.areaSqm} sqm</div>
                    )}
                  </button>
                );
              })}
              {rooms.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No rooms detected yet
                </p>
              )}
            </div>
          </ScrollArea>

          {selectedRoom && (
            <div className="p-3 border-t bg-muted/30 space-y-2">
              <div className="text-sm font-medium">{selectedRoom.name}</div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="default"
                  className="flex-1"
                  onClick={() => onRoomConfirm?.(selectedRoomIndex!)}
                  data-testid="button-confirm-room"
                >
                  <Check className="h-4 w-4 mr-1" />
                  Confirm
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  onClick={() => onRoomReject?.(selectedRoomIndex!)}
                  data-testid="button-reject-room"
                >
                  <X className="h-4 w-4 mr-1" />
                  Reject
                </Button>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-destructive shrink-0"
                      onClick={() => onRoomDelete?.(selectedRoomIndex!)}
                      data-testid="button-delete-room-panel"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Delete room</TooltipContent>
                </Tooltip>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
