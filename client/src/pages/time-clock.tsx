import { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Clock, MapPin, Loader2, Play, Square, Coffee, FileText, Briefcase, AlertCircle, Car } from "lucide-react";
import type { TimeEntry, JobtreadJob, TravelSegment } from "@shared/schema";

const EMPLOYEE_ID = 1;

interface GPSPosition {
  lat: number;
  lng: number;
  address?: string;
}

interface GPSState {
  loading: boolean;
  position: GPSPosition | null;
  error: string | null;
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString("en-AU", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function formatDuration(startTime: Date): string {
  const now = new Date();
  const diff = now.getTime() - startTime.getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);
  
  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`;
  }
  return `${minutes}m ${seconds}s`;
}

function useCurrentTime() {
  const [time, setTime] = useState(new Date());
  
  useEffect(() => {
    const interval = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);
  
  return time;
}

function useGPS() {
  const [state, setState] = useState<GPSState>({
    loading: false,
    position: null,
    error: null,
  });

  const getPosition = useCallback((): Promise<GPSPosition> => {
    return new Promise((resolve, reject) => {
      setState({ loading: true, position: null, error: null });
      
      if (!navigator.geolocation) {
        setState({ loading: false, position: null, error: "Geolocation not supported" });
        reject(new Error("Geolocation not supported"));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const position: GPSPosition = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          };
          
          try {
            const response = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${position.lat}&lon=${position.lng}`
            );
            if (response.ok) {
              const data = await response.json();
              position.address = data.display_name;
            }
          } catch {
          }
          
          setState({ loading: false, position, error: null });
          resolve(position);
        },
        (error) => {
          let errorMessage = "Unable to get location";
          switch (error.code) {
            case error.PERMISSION_DENIED:
              errorMessage = "Location permission denied";
              break;
            case error.POSITION_UNAVAILABLE:
              errorMessage = "Location unavailable";
              break;
            case error.TIMEOUT:
              errorMessage = "Location request timed out";
              break;
          }
          setState({ loading: false, position: null, error: errorMessage });
          reject(new Error(errorMessage));
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        }
      );
    });
  }, []);

  return { ...state, getPosition };
}

export default function TimeClockPage() {
  const { toast } = useToast();
  const currentTime = useCurrentTime();
  const gps = useGPS();
  
  const [selectedJobId, setSelectedJobId] = useState<string>("");
  const [breakMinutes, setBreakMinutes] = useState<string>("");
  const [notes, setNotes] = useState<string>("");

  const { data: activeEntry, isLoading: isLoadingActive } = useQuery<TimeEntry | null>({
    queryKey: ["/api/time-entries/active", EMPLOYEE_ID],
    refetchInterval: 5000,
  });

  const { data: activeTravel, isLoading: isLoadingTravel } = useQuery<TravelSegment | null>({
    queryKey: ["/api/travel-segments/active", EMPLOYEE_ID],
    refetchInterval: 5000,
  });

  const { data: jobs, isLoading: isLoadingJobs } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/jobs"],
  });

  const clockInMutation = useMutation({
    mutationFn: async (position: GPSPosition | null) => {
      const selectedJob = jobs?.find((j) => j.jobtreadId === selectedJobId);
      const body: Record<string, unknown> = {
        employeeId: EMPLOYEE_ID,
      };
      
      if (selectedJobId && selectedJobId !== "__none__") {
        body.jobId = selectedJobId;
        body.jobName = selectedJob?.name || "";
      }
      
      if (position) {
        body.clockInLat = position.lat;
        body.clockInLng = position.lng;
        body.clockInAddress = position.address || null;
      }
      
      const response = await apiRequest("POST", "/api/time-entries/clock-in", body);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries/active", EMPLOYEE_ID] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      setSelectedJobId("");
      toast({
        title: "Clocked In",
        description: "You have successfully clocked in.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to clock in.",
        variant: "destructive",
      });
    },
  });

  const clockOutMutation = useMutation({
    mutationFn: async ({ id, position }: { id: number; position: GPSPosition | null }) => {
      const body: Record<string, unknown> = {};
      
      if (position) {
        body.clockOutLat = position.lat;
        body.clockOutLng = position.lng;
        body.clockOutAddress = position.address || null;
      }
      
      if (breakMinutes) {
        body.breakMinutes = parseInt(breakMinutes, 10) || 0;
      }
      
      if (notes.trim()) {
        body.notes = notes.trim();
      }
      
      const response = await apiRequest("POST", `/api/time-entries/clock-out/${id}`, body);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries/active", EMPLOYEE_ID] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      setBreakMinutes("");
      setNotes("");
      toast({
        title: "Clocked Out",
        description: "You have successfully clocked out.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to clock out.",
        variant: "destructive",
      });
    },
  });

  const startTravelMutation = useMutation({
    mutationFn: async (position: GPSPosition | null) => {
      const selectedJob = jobs?.find((j) => j.jobtreadId === selectedJobId);
      const body: Record<string, unknown> = {
        employeeId: EMPLOYEE_ID,
        jobId: selectedJobId,
        jobName: selectedJob?.name || "",
      };
      
      if (position) {
        body.startLat = position.lat;
        body.startLng = position.lng;
        body.startAddress = position.address || null;
      }
      
      const response = await apiRequest("POST", "/api/travel-segments/start", body);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/travel-segments/active", EMPLOYEE_ID] });
      setSelectedJobId("");
      toast({
        title: "Travel Started",
        description: "Your travel time is now being tracked.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to start travel.",
        variant: "destructive",
      });
    },
  });

  const completeAndClockInMutation = useMutation({
    mutationFn: async ({ id, position }: { id: number; position: GPSPosition | null }) => {
      const body: Record<string, unknown> = {};
      
      if (position) {
        body.endLat = position.lat;
        body.endLng = position.lng;
        body.endAddress = position.address || null;
      }
      
      const response = await apiRequest("POST", `/api/travel-segments/${id}/complete-and-clock-in`, body);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/travel-segments/active", EMPLOYEE_ID] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries/active", EMPLOYEE_ID] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      toast({
        title: "Arrived & Clocked In",
        description: "Travel completed and you are now clocked in for work.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to complete travel and clock in.",
        variant: "destructive",
      });
    },
  });

  const endTravelMutation = useMutation({
    mutationFn: async ({ id, position }: { id: number; position: GPSPosition | null }) => {
      const body: Record<string, unknown> = {};
      
      if (position) {
        body.endLat = position.lat;
        body.endLng = position.lng;
        body.endAddress = position.address || null;
      }
      
      const response = await apiRequest("POST", `/api/travel-segments/${id}/complete`, body);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/travel-segments/active", EMPLOYEE_ID] });
      toast({
        title: "Travel Ended",
        description: "Your travel has been recorded.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to end travel.",
        variant: "destructive",
      });
    },
  });

  const handleClockIn = async () => {
    let position: GPSPosition | null = null;
    try {
      position = await gps.getPosition();
    } catch {
    }
    clockInMutation.mutate(position);
  };

  const handleClockOut = async () => {
    if (!activeEntry) return;
    
    let position: GPSPosition | null = null;
    try {
      position = await gps.getPosition();
    } catch {
    }
    clockOutMutation.mutate({ id: activeEntry.id, position });
  };

  const handleStartTravel = async () => {
    let position: GPSPosition | null = null;
    try {
      position = await gps.getPosition();
    } catch {
    }
    startTravelMutation.mutate(position);
  };

  const handleArrivedStartWork = async () => {
    if (!activeTravel) return;
    
    let position: GPSPosition | null = null;
    try {
      position = await gps.getPosition();
    } catch {
    }
    completeAndClockInMutation.mutate({ id: activeTravel.id, position });
  };

  const handleEndTravel = async () => {
    if (!activeTravel) return;
    
    let position: GPSPosition | null = null;
    try {
      position = await gps.getPosition();
    } catch {
    }
    endTravelMutation.mutate({ id: activeTravel.id, position });
  };

  const isClockedIn = !!activeEntry;
  const isTraveling = !!activeTravel;
  const isLoading = clockInMutation.isPending || clockOutMutation.isPending || startTravelMutation.isPending || completeAndClockInMutation.isPending || endTravelMutation.isPending;
  const isLoadingWithGps = isLoading || gps.loading;
  const isJobSelected = selectedJobId && selectedJobId !== "__none__";

  return (
    <div className="p-4 md:p-6 max-w-lg mx-auto space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-semibold" data-testid="text-page-title">Time Clock</h1>
        <p className="text-muted-foreground">Clock in and out for work</p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="text-center space-y-2">
            <div className="text-5xl font-mono font-bold" data-testid="text-current-time">
              {formatTime(currentTime)}
            </div>
            <div className="text-muted-foreground" data-testid="text-current-date">
              {currentTime.toLocaleDateString("en-AU", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {isLoadingActive || isLoadingTravel ? (
        <Card>
          <CardContent className="pt-6">
            <Skeleton className="h-32 w-full" />
          </CardContent>
        </Card>
      ) : isClockedIn && activeEntry ? (
        <Card className="border-green-500 dark:border-green-600">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <Clock className="h-5 w-5 text-green-500" />
                Currently Clocked In
              </CardTitle>
              <Badge variant="outline" className="bg-green-500/10 text-green-600 dark:text-green-400 border-green-500">
                Active
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeEntry.jobName && (
              <div className="flex items-center gap-2 text-sm">
                <Briefcase className="h-4 w-4 text-muted-foreground" />
                <span data-testid="text-active-job">{activeEntry.jobName}</span>
              </div>
            )}
            
            <div className="text-center py-4">
              <div className="text-3xl font-mono font-bold text-green-600 dark:text-green-400" data-testid="text-elapsed-time">
                {formatDuration(new Date(activeEntry.clockIn))}
              </div>
              <div className="text-sm text-muted-foreground">
                Started at {new Date(activeEntry.clockIn).toLocaleTimeString("en-AU", {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true,
                })}
              </div>
            </div>

            {activeEntry.clockInAddress && (
              <div className="flex items-start gap-2 text-sm text-muted-foreground">
                <MapPin className="h-4 w-4 mt-0.5 shrink-0" />
                <span className="line-clamp-2" data-testid="text-clock-in-address">{activeEntry.clockInAddress}</span>
              </div>
            )}

            <div className="space-y-4 pt-4 border-t">
              <div className="space-y-2">
                <Label htmlFor="break-minutes" className="flex items-center gap-2">
                  <Coffee className="h-4 w-4" />
                  Break Time (minutes)
                </Label>
                <Input
                  id="break-minutes"
                  type="number"
                  min="0"
                  placeholder="0"
                  value={breakMinutes}
                  onChange={(e) => setBreakMinutes(e.target.value)}
                  className="text-lg"
                  data-testid="input-break-minutes"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes" className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Notes (optional)
                </Label>
                <Textarea
                  id="notes"
                  placeholder="Add any notes about this shift..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  data-testid="input-notes"
                />
              </div>
            </div>

            <Button
              size="lg"
              variant="destructive"
              className="w-full h-16 text-xl"
              onClick={handleClockOut}
              disabled={isLoading}
              data-testid="button-clock-out"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-6 w-6 mr-2 animate-spin" />
                  {gps.loading ? "Getting Location..." : "Clocking Out..."}
                </>
              ) : (
                <>
                  <Square className="h-6 w-6 mr-2" />
                  Clock Out
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      ) : isTraveling && activeTravel ? (
        <Card className="border-amber-500 dark:border-amber-600" data-testid="status-traveling">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <Car className="h-5 w-5 text-amber-500" />
                Traveling
              </CardTitle>
              <Badge variant="outline" className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500">
                Traveling
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeTravel.jobName && (
              <div className="flex items-center gap-2 text-sm">
                <Briefcase className="h-4 w-4 text-muted-foreground" />
                <span>Destination: </span>
                <span className="font-medium" data-testid="text-travel-destination">{activeTravel.jobName}</span>
              </div>
            )}
            
            <div className="text-center py-4">
              <div className="text-3xl font-mono font-bold text-amber-600 dark:text-amber-400" data-testid="text-travel-duration">
                {formatDuration(new Date(activeTravel.startTime))}
              </div>
              <div className="text-sm text-muted-foreground">
                Started at {new Date(activeTravel.startTime).toLocaleTimeString("en-AU", {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true,
                })}
              </div>
            </div>

            {activeTravel.startAddress && (
              <div className="flex items-start gap-2 text-sm text-muted-foreground">
                <MapPin className="h-4 w-4 mt-0.5 shrink-0" />
                <span className="line-clamp-2">From: {activeTravel.startAddress}</span>
              </div>
            )}

            <div className="flex gap-3 pt-4">
              <Button
                size="lg"
                className="flex-1 h-14 text-base bg-green-600 hover:bg-green-700 dark:bg-green-600 dark:hover:bg-green-700"
                onClick={handleArrivedStartWork}
                disabled={isLoading}
                data-testid="button-arrived-start-work"
              >
                {isLoading && completeAndClockInMutation.isPending ? (
                  <>
                    <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                    {gps.loading ? "Getting Location..." : "Processing..."}
                  </>
                ) : (
                  <>
                    <Play className="h-5 w-5 mr-2" />
                    Arrived - Start Work
                  </>
                )}
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="flex-1 h-14 text-base"
                onClick={handleEndTravel}
                disabled={isLoading}
                data-testid="button-end-travel"
              >
                {isLoading && endTravelMutation.isPending ? (
                  <>
                    <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                    Ending...
                  </>
                ) : (
                  <>
                    <Square className="h-5 w-5 mr-2" />
                    End Travel
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Start Your Shift</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="job-select" className="flex items-center gap-2">
                <Briefcase className="h-4 w-4" />
                Select Job
              </Label>
              {isLoadingJobs ? (
                <Skeleton className="h-10 w-full" />
              ) : (
                <Select value={selectedJobId} onValueChange={setSelectedJobId}>
                  <SelectTrigger id="job-select" className="text-base" data-testid="select-job">
                    <SelectValue placeholder="Select a job to begin" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">No job selected</SelectItem>
                    {jobs?.map((job) => (
                      <SelectItem key={job.jobtreadId} value={job.jobtreadId}>
                        {job.name}
                        {job.number && ` (${job.number})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="flex gap-3">
              <Button
                size="lg"
                variant="outline"
                className="flex-1 h-14 text-base"
                onClick={handleStartTravel}
                disabled={isLoading || !isJobSelected}
                data-testid="button-start-travel"
              >
                {isLoading && startTravelMutation.isPending ? (
                  <>
                    <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                    {gps.loading ? "Getting Location..." : "Starting..."}
                  </>
                ) : (
                  <>
                    <Car className="h-5 w-5 mr-2" />
                    Travel
                  </>
                )}
              </Button>
              <Button
                size="lg"
                className="flex-1 h-14 text-base bg-green-600 hover:bg-green-700 dark:bg-green-600 dark:hover:bg-green-700"
                onClick={handleClockIn}
                disabled={isLoading || !isJobSelected}
                data-testid="button-start-work"
              >
                {isLoading && clockInMutation.isPending ? (
                  <>
                    <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                    {gps.loading ? "Getting Location..." : "Starting..."}
                  </>
                ) : (
                  <>
                    <Play className="h-5 w-5 mr-2" />
                    Start Work
                  </>
                )}
              </Button>
            </div>

            {!isJobSelected && (
              <p className="text-sm text-muted-foreground text-center">
                Select a job to start travel or work
              </p>
            )}

            {gps.error && (
              <div className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400">
                <AlertCircle className="h-4 w-4" />
                <span data-testid="text-gps-error">{gps.error}</span>
              </div>
            )}

            {gps.position && (
              <div className="flex items-start gap-2 text-sm text-muted-foreground">
                <MapPin className="h-4 w-4 mt-0.5 shrink-0" />
                <span className="line-clamp-2" data-testid="text-gps-address">
                  {gps.position.address || `${gps.position.lat.toFixed(6)}, ${gps.position.lng.toFixed(6)}`}
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="text-center text-xs text-muted-foreground">
        <p>Location is captured automatically when you clock in/out</p>
      </div>
    </div>
  );
}
