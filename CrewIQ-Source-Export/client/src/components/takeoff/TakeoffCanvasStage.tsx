import { forwardRef } from "react";
import { Stage, Layer, Image as KonvaImage, Line, Circle, Group, Text, Rect } from "react-konva";
import Konva from "konva";
import type { TakeoffMeasurement } from "@shared/client-schema";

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

interface ScopeItem {
  id: number;
  name: string;
  aiQuantity?: number | null;
  validatedQuantity?: number | null;
  aiConfidence?: number | null;
  tradeColor?: string | null;
  isDeleted?: boolean | null;
}

interface TakeoffCanvasStageProps {
  stageSize: { width: number; height: number };
  scale: number;
  position: { x: number; y: number };
  image: HTMLImageElement | null;
  imageSize: { width: number; height: number };
  activeTool: string;
  selectedMeasurementId: number | null;
  currentPageMeasurements: TakeoffMeasurement[];
  calibrationLine: CalibrationLine | null;
  drawingPoints: Point[];
  isDrawing: boolean;
  cursorPosition: Point | null;
  showRoomOverlays: boolean;
  scopeItems: ScopeItem[];
  selectedRoomId: number | null;
  hoveredRoomId: number | null;
  onWheel: (e: Konva.KonvaEventObject<WheelEvent>) => void;
  onClick: (e: Konva.KonvaEventObject<MouseEvent>) => void;
  onDblClick: () => void;
  onContextMenu: (e: Konva.KonvaEventObject<MouseEvent>) => void;
  onMouseMove: () => void;
  onDragStart: () => void;
  onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onMeasurementClick: (id: number) => void;
  onRoomSelect: (id: number | null) => void;
  onRoomHover: (id: number | null) => void;
}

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

const TOOL_CONFIG: Record<string, { color: string }> = {
  select: { color: "#6B7280" },
  calibrate: { color: "#F59E0B" },
  length: { color: "#00B4D8" },
  area: { color: "#10B981" },
  wall_area: { color: "#8B5CF6" },
  count: { color: "#EC4899" },
};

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

const TakeoffCanvasStage = forwardRef<Konva.Stage, TakeoffCanvasStageProps>(({
  stageSize,
  scale,
  position,
  image,
  imageSize,
  activeTool,
  selectedMeasurementId,
  currentPageMeasurements,
  calibrationLine,
  drawingPoints,
  isDrawing,
  cursorPosition,
  showRoomOverlays,
  scopeItems,
  selectedRoomId,
  hoveredRoomId,
  onWheel,
  onClick,
  onDblClick,
  onContextMenu,
  onMouseMove,
  onDragStart,
  onDragEnd,
  onMeasurementClick,
  onRoomSelect,
  onRoomHover,
}, ref) => {

  const renderMeasurement = (measurement: TakeoffMeasurement) => {
    const coords = measurement.coordinates as { type: string; points: Point[] } | null;
    if (!coords) return null;

    const isSelected = measurement.id === selectedMeasurementId;
    const color = measurement.color || "#6B7280";
    const strokeWidth = isSelected ? 2 : 1;
    const opacity = isSelected ? 1 : 0.8;

    if (coords.type === "point") {
      return (
        <Group
          key={measurement.id}
          onClick={() => onMeasurementClick(measurement.id)}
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
          onClick={() => onMeasurementClick(measurement.id)}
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
          onClick={() => onMeasurementClick(measurement.id)}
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
              onClick={() => onRoomSelect(isSelected ? null : item.id)}
              onMouseEnter={() => onRoomHover(item.id)}
              onMouseLeave={() => onRoomHover(null)}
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
    <Stage
      ref={ref}
      width={stageSize.width}
      height={stageSize.height}
      onWheel={onWheel}
      onClick={onClick}
      onDblClick={onDblClick}
      onContextMenu={onContextMenu}
      onMouseMove={onMouseMove}
      draggable={activeTool === "select" && !selectedMeasurementId}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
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
  );
});

TakeoffCanvasStage.displayName = "TakeoffCanvasStage";

export default TakeoffCanvasStage;
export type { Point, CalibrationLine, ScopeItem, TakeoffCanvasStageProps };
