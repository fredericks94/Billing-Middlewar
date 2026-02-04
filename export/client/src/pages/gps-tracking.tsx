import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { 
  MapPin, 
  Clock, 
  User, 
  Briefcase, 
  Navigation,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  RefreshCw
} from "lucide-react";
import { cn } from "@/lib/utils";

interface GpsEntry {
  id: number;
  employeeId: number;
  employeeName: string;
  employeeRole: string;
  jobId: string;
  jobName: string | null;
  task: string | null;
  clockIn: string;
  clockOut: string | null;
  clockInLat: number;
  clockInLng: number;
  clockInAddress: string | null;
  clockOutLat: number | null;
  clockOutLng: number | null;
  clockOutAddress: string | null;
  geofenceStatus: string | null;
  geofenceDistanceMeters: number | null;
  isActive: boolean;
}

const WORK_TASKS: Record<string, string> = {
  battens: "Battens",
  hanging: "Hanging",
  trowelling: "Trowelling",
  cornices: "Cornices",
  insulation: "Insulation",
  general: "General",
  travel: "Travel",
  admin: "Admin",
};

export default function GpsTrackingPage() {
  const [activeOnly, setActiveOnly] = useState(true);
  const [selectedEntry, setSelectedEntry] = useState<GpsEntry | null>(null);
  
  const { data: entries, isLoading, refetch, isFetching } = useQuery<GpsEntry[]>({
    queryKey: ["/api/time-entries/gps-tracking", activeOnly ? "active" : "all"],
    queryFn: async () => {
      const res = await fetch(`/api/time-entries/gps-tracking?activeOnly=${activeOnly}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch GPS entries");
      return res.json();
    },
    refetchInterval: 30000,
  });

  const openInMaps = (lat: number, lng: number) => {
    window.open(`https://www.google.com/maps?q=${lat},${lng}`, "_blank");
  };

  const getGeofenceStatusBadge = (status: string | null, distance: number | null) => {
    if (!status) return null;
    
    if (status === "inside") {
      return (
        <Badge variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
          <CheckCircle2 className="h-3 w-3 mr-1" />
          Inside geofence
        </Badge>
      );
    }
    
    const distanceDisplay = distance ? `${(distance / 1000).toFixed(1)}km away` : "Outside";
    return (
      <Badge variant="secondary" className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400">
        <AlertTriangle className="h-3 w-3 mr-1" />
        {distanceDisplay}
      </Badge>
    );
  };

  return (
    <div className="jt-page">
      <div className="jt-page-header">
        <div>
          <h1 className="jt-page-title" data-testid="text-page-title">GPS Tracking</h1>
          <p className="text-sm text-muted-foreground">
            View where workers have clocked in
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Switch 
              id="active-only" 
              checked={activeOnly} 
              onCheckedChange={setActiveOnly}
              data-testid="switch-active-only"
            />
            <Label htmlFor="active-only" className="text-sm">Active only</Label>
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => refetch()}
            disabled={isFetching}
            data-testid="button-refresh"
          >
            <RefreshCw className={cn("h-4 w-4 mr-2", isFetching && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="jt-page-content p-4 space-y-4">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <CardContent className="pt-4">
                  <Skeleton className="h-16 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : !entries || entries.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center">
              <MapPin className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">
                {activeOnly 
                  ? "No workers are currently clocked in with GPS data" 
                  : "No GPS clock-in data found for the last 24 hours"
                }
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {entries.map((entry) => (
              <Card 
                key={entry.id} 
                className="hover-elevate cursor-pointer"
                onClick={() => setSelectedEntry(entry)}
                data-testid={`card-gps-entry-${entry.id}`}
              >
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center shrink-0",
                        entry.isActive 
                          ? "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400" 
                          : "bg-muted text-muted-foreground"
                      )}>
                        <User className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium" data-testid={`text-employee-name-${entry.id}`}>
                            {entry.employeeName}
                          </span>
                          {entry.isActive && (
                            <Badge variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                              Active
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                          <Briefcase className="h-3.5 w-3.5" />
                          <span className="truncate">{entry.jobName || entry.jobId}</span>
                          {entry.task && (
                            <>
                              <span className="text-muted-foreground/50">|</span>
                              <span>{WORK_TASKS[entry.task] || entry.task}</span>
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                          <Clock className="h-3.5 w-3.5" />
                          <span>
                            {format(new Date(entry.clockIn), "h:mm a")}
                            {entry.clockOut && ` - ${format(new Date(entry.clockOut), "h:mm a")}`}
                          </span>
                        </div>
                        {entry.clockInAddress && (
                          <div className="flex items-start gap-2 text-sm text-muted-foreground mt-1">
                            <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                            <span className="line-clamp-1">{entry.clockInAddress}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      {getGeofenceStatusBadge(entry.geofenceStatus, entry.geofenceDistanceMeters)}
                      <Button 
                        variant="ghost" 
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          openInMaps(entry.clockInLat, entry.clockInLng);
                        }}
                        data-testid={`button-open-map-${entry.id}`}
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!selectedEntry} onOpenChange={() => setSelectedEntry(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clock-in Location Details</DialogTitle>
          </DialogHeader>
          {selectedEntry && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className={cn(
                  "w-12 h-12 rounded-full flex items-center justify-center",
                  selectedEntry.isActive 
                    ? "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400" 
                    : "bg-muted text-muted-foreground"
                )}>
                  <User className="h-6 w-6" />
                </div>
                <div>
                  <div className="font-medium text-lg">{selectedEntry.employeeName}</div>
                  <div className="text-sm text-muted-foreground capitalize">{selectedEntry.employeeRole.replace("_", " ")}</div>
                </div>
              </div>

              <div className="space-y-3 p-4 rounded-lg bg-muted/50">
                <div className="flex items-start gap-3">
                  <Briefcase className="h-4 w-4 mt-0.5 text-muted-foreground" />
                  <div>
                    <div className="text-sm text-muted-foreground">Job</div>
                    <div className="font-medium">{selectedEntry.jobName || selectedEntry.jobId}</div>
                  </div>
                </div>
                
                {selectedEntry.task && (
                  <div className="flex items-start gap-3">
                    <Clock className="h-4 w-4 mt-0.5 text-muted-foreground" />
                    <div>
                      <div className="text-sm text-muted-foreground">Task</div>
                      <div className="font-medium">{WORK_TASKS[selectedEntry.task] || selectedEntry.task}</div>
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-3">
                  <Clock className="h-4 w-4 mt-0.5 text-muted-foreground" />
                  <div>
                    <div className="text-sm text-muted-foreground">Clock In</div>
                    <div className="font-medium">
                      {format(new Date(selectedEntry.clockIn), "PPp")}
                    </div>
                  </div>
                </div>

                {selectedEntry.clockOut && (
                  <div className="flex items-start gap-3">
                    <Clock className="h-4 w-4 mt-0.5 text-muted-foreground" />
                    <div>
                      <div className="text-sm text-muted-foreground">Clock Out</div>
                      <div className="font-medium">
                        {format(new Date(selectedEntry.clockOut), "PPp")}
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-3">
                  <Navigation className="h-4 w-4 mt-0.5 text-muted-foreground" />
                  <div>
                    <div className="text-sm text-muted-foreground">GPS Coordinates</div>
                    <div className="font-mono text-sm">
                      {selectedEntry.clockInLat.toFixed(6)}, {selectedEntry.clockInLng.toFixed(6)}
                    </div>
                  </div>
                </div>

                {selectedEntry.clockInAddress && (
                  <div className="flex items-start gap-3">
                    <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground" />
                    <div>
                      <div className="text-sm text-muted-foreground">Address</div>
                      <div>{selectedEntry.clockInAddress}</div>
                    </div>
                  </div>
                )}

                {selectedEntry.geofenceStatus && (
                  <div className="pt-2">
                    {getGeofenceStatusBadge(selectedEntry.geofenceStatus, selectedEntry.geofenceDistanceMeters)}
                  </div>
                )}
              </div>

              <Button 
                className="w-full" 
                onClick={() => openInMaps(selectedEntry.clockInLat, selectedEntry.clockInLng)}
                data-testid="button-open-google-maps"
              >
                <ExternalLink className="h-4 w-4 mr-2" />
                Open in Google Maps
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
