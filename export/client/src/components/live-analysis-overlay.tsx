import { useEffect, useRef, useState, useCallback } from "react";
import { realtimeClient } from "@/hooks/use-realtime";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Brain, 
  Scan, 
  Target, 
  Ruler, 
  Layers, 
  CheckCircle2,
  Loader2 
} from "lucide-react";

interface VisualAnalysisEvent {
  type: 'scan_start' | 'scan_line' | 'corner_detected' | 'wall_measured' | 'room_identified' | 'page_complete';
  pageNumber: number;
  timestamp: number;
  scanProgress?: number;
  corners?: Array<{ x: number; y: number; label?: string }>;
  wall?: { 
    start: { x: number; y: number }; 
    end: { x: number; y: number }; 
    lengthMm: number;
    label?: string;
  };
  room?: {
    name: string;
    polygon: Array<{ x: number; y: number }>;
    areaSqm: number;
    color: string;
  };
}

interface AnalysisProgress {
  stage: string;
  percent: number;
  message: string;
  details?: string;
  visualEvents?: VisualAnalysisEvent[];
}

interface DetectedItem {
  type: 'corner' | 'wall' | 'room';
  label: string;
  value?: string;
  timestamp: number;
}

interface LiveAnalysisOverlayProps {
  jobId: string;
  canvasWidth: number;
  canvasHeight: number;
  isAnalyzing: boolean;
  currentPage: number;
  onAnalysisComplete?: () => void;
}

interface AnimatedCorner {
  x: number;
  y: number;
  label?: string;
  opacity: number;
  scale: number;
  startTime: number;
}

interface AnimatedWall {
  start: { x: number; y: number };
  end: { x: number; y: number };
  progress: number;
  lengthMm: number;
  label?: string;
  startTime: number;
}

interface AnimatedRoom {
  name: string;
  polygon: Array<{ x: number; y: number }>;
  areaSqm: number;
  color: string;
  opacity: number;
  startTime: number;
}

const ROOM_COLORS = [
  '#3B82F6', '#10B981', '#8B5CF6', '#F97316', 
  '#EC4899', '#06B6D4', '#EAB308', '#EF4444'
];

export default function LiveAnalysisOverlay({
  jobId,
  canvasWidth,
  canvasHeight,
  isAnalyzing,
  currentPage,
  onAnalysisComplete,
}: LiveAnalysisOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  
  const [progress, setProgress] = useState<AnalysisProgress | null>(null);
  const [detectedItems, setDetectedItems] = useState<DetectedItem[]>([]);
  const [scanProgress, setScanProgress] = useState(0);
  const [isScanning, setIsScanning] = useState(false);
  
  const cornersRef = useRef<AnimatedCorner[]>([]);
  const wallsRef = useRef<AnimatedWall[]>([]);
  const roomsRef = useRef<AnimatedRoom[]>([]);
  const eventQueueRef = useRef<VisualAnalysisEvent[]>([]);
  const processingEventRef = useRef(false);

  const processNextEvent = useCallback(() => {
    if (processingEventRef.current || eventQueueRef.current.length === 0) return;
    
    processingEventRef.current = true;
    const event = eventQueueRef.current.shift()!;
    const now = Date.now();

    switch (event.type) {
      case 'scan_start':
        setIsScanning(true);
        setScanProgress(0);
        break;

      case 'scan_line':
        if (event.scanProgress !== undefined) {
          setScanProgress(event.scanProgress);
        }
        break;

      case 'corner_detected':
        if (event.corners) {
          const newCorners = event.corners.map(c => ({
            ...c,
            opacity: 0,
            scale: 0,
            startTime: now,
          }));
          cornersRef.current = [...cornersRef.current, ...newCorners];
          
          event.corners.forEach(c => {
            setDetectedItems(prev => [...prev, {
              type: 'corner',
              label: c.label || 'Corner',
              timestamp: now,
            }]);
          });
        }
        break;

      case 'wall_measured':
        if (event.wall) {
          wallsRef.current.push({
            ...event.wall,
            progress: 0,
            startTime: now,
          });
          
          setDetectedItems(prev => [...prev, {
            type: 'wall',
            label: event.wall?.label || 'Wall',
            value: `${(event.wall?.lengthMm || 0 / 1000).toFixed(2)}m`,
            timestamp: now,
          }]);
        }
        break;

      case 'room_identified':
        if (event.room) {
          roomsRef.current.push({
            ...event.room,
            opacity: 0,
            startTime: now,
          });
          
          setDetectedItems(prev => [...prev, {
            type: 'room',
            label: event.room?.name || 'Room',
            value: `${event.room?.areaSqm?.toFixed(1)}m²`,
            timestamp: now,
          }]);
        }
        break;

      case 'page_complete':
        setIsScanning(false);
        setScanProgress(1);
        break;
    }

    setTimeout(() => {
      processingEventRef.current = false;
      processNextEvent();
    }, 200);
  }, []);

  useEffect(() => {
    if (!isAnalyzing) return;

    const handleProgress = (event: any) => {
      if (event.data?.jobId !== jobId) return;
      
      setProgress(event.data);
      
      if (event.data.visualEvents) {
        eventQueueRef.current.push(...event.data.visualEvents);
        processNextEvent();
      }
      
      if (event.data.stage === 'complete') {
        onAnalysisComplete?.();
      }
    };

    const handleVisualEvent = (event: any) => {
      if (event.data?.jobId !== jobId) return;
      if (event.data?.event) {
        eventQueueRef.current.push(event.data.event);
        processNextEvent();
      }
    };

    realtimeClient.subscribe(`job:${jobId}`);
    realtimeClient.on('scopeAnalysisProgress', handleProgress);
    realtimeClient.on('visualAnalysisEvent', handleVisualEvent);

    return () => {
      realtimeClient.off('scopeAnalysisProgress', handleProgress);
      realtimeClient.off('visualAnalysisEvent', handleVisualEvent);
    };
  }, [jobId, isAnalyzing, processNextEvent, onAnalysisComplete]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !isAnalyzing) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const animate = () => {
      const now = Date.now();
      ctx.clearRect(0, 0, canvasWidth, canvasHeight);

      if (isScanning) {
        const scanX = scanProgress * canvasWidth;
        const gradient = ctx.createLinearGradient(scanX - 100, 0, scanX + 20, 0);
        gradient.addColorStop(0, 'rgba(59, 130, 246, 0)');
        gradient.addColorStop(0.5, 'rgba(59, 130, 246, 0.3)');
        gradient.addColorStop(1, 'rgba(59, 130, 246, 0)');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(scanX - 100, 0, 120, canvasHeight);
        
        ctx.strokeStyle = 'rgba(59, 130, 246, 0.8)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 4]);
        ctx.beginPath();
        ctx.moveTo(scanX, 0);
        ctx.lineTo(scanX, canvasHeight);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      roomsRef.current = roomsRef.current.filter(room => {
        const elapsed = now - room.startTime;
        const duration = 600;
        room.opacity = Math.min(1, elapsed / duration) * 0.4;
        
        if (room.polygon.length < 3) return elapsed < 5000;
        
        ctx.fillStyle = room.color + Math.floor(room.opacity * 255).toString(16).padStart(2, '0');
        ctx.strokeStyle = room.color;
        ctx.lineWidth = 2;
        
        ctx.beginPath();
        ctx.moveTo(room.polygon[0].x, room.polygon[0].y);
        for (let i = 1; i < room.polygon.length; i++) {
          ctx.lineTo(room.polygon[i].x, room.polygon[i].y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        
        if (room.opacity > 0.2) {
          const centerX = room.polygon.reduce((s, p) => s + p.x, 0) / room.polygon.length;
          const centerY = room.polygon.reduce((s, p) => s + p.y, 0) / room.polygon.length;
          
          ctx.fillStyle = `rgba(255, 255, 255, ${room.opacity * 2})`;
          ctx.font = 'bold 14px system-ui';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(room.name, centerX, centerY - 10);
          
          ctx.font = '12px system-ui';
          ctx.fillText(`${room.areaSqm.toFixed(1)}m²`, centerX, centerY + 10);
        }
        
        return elapsed < 5000;
      });

      wallsRef.current = wallsRef.current.filter(wall => {
        const elapsed = now - wall.startTime;
        const duration = 300;
        wall.progress = Math.min(1, elapsed / duration);
        
        const currentX = wall.start.x + (wall.end.x - wall.start.x) * wall.progress;
        const currentY = wall.start.y + (wall.end.y - wall.start.y) * wall.progress;
        
        ctx.strokeStyle = '#8B5CF6';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        
        ctx.beginPath();
        ctx.moveTo(wall.start.x, wall.start.y);
        ctx.lineTo(currentX, currentY);
        ctx.stroke();
        
        ctx.fillStyle = '#8B5CF6';
        ctx.beginPath();
        ctx.arc(wall.start.x, wall.start.y, 4, 0, Math.PI * 2);
        ctx.fill();
        
        if (wall.progress === 1) {
          ctx.beginPath();
          ctx.arc(wall.end.x, wall.end.y, 4, 0, Math.PI * 2);
          ctx.fill();
          
          const midX = (wall.start.x + wall.end.x) / 2;
          const midY = (wall.start.y + wall.end.y) / 2;
          const lengthM = wall.lengthMm / 1000;
          
          ctx.fillStyle = 'rgba(139, 92, 246, 0.9)';
          ctx.font = 'bold 11px system-ui';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          
          const label = wall.label || `${lengthM.toFixed(2)}m`;
          const padding = 4;
          const textWidth = ctx.measureText(label).width;
          
          ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
          ctx.fillRect(midX - textWidth/2 - padding, midY - 8, textWidth + padding*2, 16);
          
          ctx.fillStyle = '#fff';
          ctx.fillText(label, midX, midY);
        }
        
        return elapsed < 5000;
      });

      cornersRef.current = cornersRef.current.filter(corner => {
        const elapsed = now - corner.startTime;
        const duration = 400;
        
        corner.opacity = Math.min(1, elapsed / (duration * 0.5));
        corner.scale = Math.min(1, elapsed / duration) * 1.2 - 
                       Math.max(0, (elapsed - duration) / duration) * 0.2;
        corner.scale = Math.max(1, corner.scale);
        
        const pulse = Math.sin(elapsed / 300) * 0.1 + 1;
        const radius = 6 * corner.scale * pulse;
        
        ctx.strokeStyle = `rgba(34, 197, 94, ${corner.opacity})`;
        ctx.fillStyle = `rgba(34, 197, 94, ${corner.opacity * 0.3})`;
        ctx.lineWidth = 2;
        
        ctx.beginPath();
        ctx.arc(corner.x, corner.y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        ctx.beginPath();
        ctx.arc(corner.x, corner.y, radius + 4, 0, Math.PI * 2);
        ctx.stroke();
        
        if (corner.label && corner.opacity > 0.5) {
          ctx.fillStyle = `rgba(255, 255, 255, ${corner.opacity})`;
          ctx.font = '10px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText(corner.label, corner.x, corner.y - 15);
        }
        
        return elapsed < 5000;
      });

      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [canvasWidth, canvasHeight, isAnalyzing, isScanning, scanProgress]);

  useEffect(() => {
    if (!isAnalyzing) {
      cornersRef.current = [];
      wallsRef.current = [];
      roomsRef.current = [];
      eventQueueRef.current = [];
      setDetectedItems([]);
      setScanProgress(0);
      setIsScanning(false);
      setProgress(null);
    }
  }, [isAnalyzing]);

  if (!isAnalyzing) return null;

  const getStageIcon = (stage?: string) => {
    switch (stage) {
      case 'starting': return <Loader2 className="w-4 h-4 animate-spin" />;
      case 'converting_pdf': return <Scan className="w-4 h-4 animate-pulse" />;
      case 'classifying': return <Layers className="w-4 h-4" />;
      case 'analyzing': return <Brain className="w-4 h-4 animate-pulse" />;
      case 'parsing': return <Target className="w-4 h-4" />;
      case 'saving': return <Ruler className="w-4 h-4" />;
      case 'complete': return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      default: return <Loader2 className="w-4 h-4 animate-spin" />;
    }
  };

  return (
    <>
      <canvas
        ref={canvasRef}
        width={canvasWidth}
        height={canvasHeight}
        className="absolute top-0 left-0 pointer-events-none z-10"
        style={{ width: canvasWidth, height: canvasHeight }}
      />

      <Card className="absolute top-4 right-4 w-72 z-20 bg-background/95 backdrop-blur shadow-lg">
        <div className="p-4 space-y-4">
          <div className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-primary animate-pulse" />
            <span className="font-semibold">AI Analysis</span>
            {progress?.stage && (
              <Badge variant="secondary" className="ml-auto">
                {progress.stage}
              </Badge>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                {getStageIcon(progress?.stage)}
                <span className="text-muted-foreground">
                  {progress?.message || 'Initializing...'}
                </span>
              </div>
              <span className="font-medium">{progress?.percent || 0}%</span>
            </div>
            <Progress value={progress?.percent || 0} className="h-2" />
          </div>

          {progress?.details && (
            <p className="text-xs text-muted-foreground">{progress.details}</p>
          )}

          {detectedItems.length > 0 && (
            <div className="space-y-2">
              <div className="text-sm font-medium flex items-center gap-2">
                <Target className="w-4 h-4" />
                Detected Items ({detectedItems.length})
              </div>
              <ScrollArea className="h-32">
                <div className="space-y-1">
                  {detectedItems.slice(-10).reverse().map((item, i) => (
                    <div 
                      key={`${item.timestamp}-${i}`}
                      className="flex items-center gap-2 text-xs p-1.5 rounded bg-muted/50 animate-in fade-in slide-in-from-right-2"
                    >
                      {item.type === 'corner' && (
                        <div className="w-2 h-2 rounded-full bg-green-500" />
                      )}
                      {item.type === 'wall' && (
                        <div className="w-4 h-0.5 bg-purple-500" />
                      )}
                      {item.type === 'room' && (
                        <div className="w-2 h-2 rounded bg-blue-500" />
                      )}
                      <span className="flex-1">{item.label}</span>
                      {item.value && (
                        <span className="text-muted-foreground">{item.value}</span>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>
          )}

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-green-500" />
              Corners
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-0.5 bg-purple-500" />
              Walls
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded bg-blue-500/50" />
              Rooms
            </div>
          </div>
        </div>
      </Card>
    </>
  );
}
