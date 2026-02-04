import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAuth } from "@/hooks/use-auth";
import { useOfflineSync } from "@/hooks/use-offline-sync";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { saveOfflineEntry, updateOfflineEntry, type OfflineTimeEntry } from "@/lib/offline-storage";
import { cn } from "@/lib/utils";
import { Clock, MapPin, Loader2, Play, Square, Coffee, FileText, Briefcase, AlertCircle, Car, User, MessageSquare, Send, X, Navigation, UserX, ChevronDown, Wrench, WifiOff } from "lucide-react";
import { SwmsSigningDialog } from "@/components/swms-signing-dialog";
import { OfflineBanner } from "@/components/offline-indicator";
import type { TimeEntry, TravelSegment, Employee } from "@shared/schema";

// Job type for API response from /api/jobtread/cached-jobs
interface JobApiResponse {
  id: number; // Database serial ID
  jobtreadId: string; // External job ID - use this for selection/lookup
  name: string;
  number?: string;
  address?: string;
  locationAddress?: string;
  status?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  geofenceLat?: number;
  geofenceLng?: number;
  geofenceRadiusMeters?: number;
  travelApplies?: boolean;
}

interface PendingSwmsSignature {
  templateId: number;
  templateName: string;
  taskType: string;
  jobSwmsId?: number;
}

const WORK_TASKS = [
  { value: "battens", label: "Battens" },
  { value: "hanging", label: "Hanging" },
  { value: "trowelling", label: "Trowelling" },
];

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

function calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371e3;
  const phi1 = lat1 * Math.PI / 180;
  const phi2 = lat2 * Math.PI / 180;
  const deltaPhi = (lat2 - lat1) * Math.PI / 180;
  const deltaLambda = (lng2 - lng1) * Math.PI / 180;

  const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
            Math.cos(phi1) * Math.cos(phi2) *
            Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

interface GeofenceStatus {
  isWithinGeofence: boolean | null;
  distanceFromGeofence: number | null;
  geofenceConfigured: boolean;
  travelApplies: boolean;
}

function formatDuration(startTime: Date): string {
  const now = new Date();
  const diff = now.getTime() - startTime.getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);
  
  const pad = (n: number) => n.toString().padStart(2, '0');
  
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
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

  const lastReverseRef = useRef<{ key: string; address: string; ts: number } | null>(null);
  const inFlightRef = useRef<AbortController | null>(null);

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

          // Reverse geocode server-side to avoid browser CORS / User-Agent limitations
          try {
            const key = `${position.lat.toFixed(5)},${position.lng.toFixed(5)}`;
            const now = Date.now();
            const cached = lastReverseRef.current;

            if (cached && cached.key === key && now - cached.ts < 5 * 60 * 1000) {
              position.address = cached.address;
            } else {
              // Cancel any previous in-flight lookup
              if (inFlightRef.current) inFlightRef.current.abort();
              const controller = new AbortController();
              inFlightRef.current = controller;

              const response = await fetch(
                `/api/geocode/reverse?lat=${encodeURIComponent(position.lat)}&lng=${encodeURIComponent(position.lng)}`,
                { signal: controller.signal }
              );
              if (response.ok) {
                const data = await response.json();
                if (typeof data.address === "string" && data.address.trim()) {
                  position.address = data.address;
                  lastReverseRef.current = { key, address: data.address, ts: now };
                }
              }
            }
          } catch {
            // Non-blocking enhancement only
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

function GPSStatusIndicator({ loading, hasPosition, error }: { loading: boolean; hasPosition: boolean; error: string | null }) {
  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground animate-fade-in">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Getting location...</span>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400 animate-fade-in">
        <span className="gps-indicator inactive" />
        <span data-testid="text-gps-error">{error}</span>
      </div>
    );
  }
  
  if (hasPosition) {
    return (
      <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400 animate-fade-in">
        <span className="gps-indicator" />
        <span>GPS active</span>
      </div>
    );
  }
  
  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground">
      <MapPin className="h-4 w-4" />
      <span>Location ready</span>
    </div>
  );
}

export default function TimeClockPage() {
  const { toast } = useToast();
  const currentTime = useCurrentTime();
  const gps = useGPS();
  const isMobile = useIsMobile();
  const { user, isLoading: isLoadingAuth } = useAuth();
  const { isOnline, pendingEntriesCount, refreshPendingCount } = useOfflineSync();
  
  const [offlineEntryId, setOfflineEntryId] = useState<number | null>(null);
  const [offlineEntryData, setOfflineEntryData] = useState<{ clockIn: string; jobName?: string; task?: string } | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<string>("");
  const [selectedTask, setSelectedTask] = useState<string>("");
  const [breakMinutes, setBreakMinutes] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [jobPickerOpen, setJobPickerOpen] = useState(false);
  const [jobSearchTerm, setJobSearchTerm] = useState("");
  const [userPosition, setUserPosition] = useState<GPSPosition | null>(null);
  const [geofenceOverride, setGeofenceOverride] = useState<{
    pending: boolean;
    position: GPSPosition | null;
    geofence: GeofenceStatus | null;
    distanceKm: string;
  } | null>(null);

  const [clockOutDialog, setClockOutDialog] = useState<{
    open: boolean;
    position: GPSPosition | null;
    geofence: GeofenceStatus | null;
  }>({ open: false, position: null, geofence: null });

  const [dailyLogForm, setDailyLogForm] = useState({
    workPerformed: '',
    materialsUsed: '',
    issues: '',
    safetyIncidents: false,
    safetyNotes: '',
    weather: '',
    photoCount: 0,
  });

  const [clientNotifyDialog, setClientNotifyDialog] = useState<{
    open: boolean;
    job: JobApiResponse | null;
    employeePosition: GPSPosition | null;
    estimatedMinutes: number | null;
  }>({
    open: false,
    job: null,
    employeePosition: null,
    estimatedMinutes: null,
  });

  const [swmsDialog, setSwmsDialog] = useState<{
    open: boolean;
    position: GPSPosition | null;
    geofence: GeofenceStatus | null;
    pendingSignatures: PendingSwmsSignature[];
  }>({
    open: false,
    position: null,
    geofence: null,
    pendingSignatures: [],
  });

  const [jobCompletionDialog, setJobCompletionDialog] = useState<{
    open: boolean;
    jobId: string;
    jobName: string;
    timeEntryId: number | null;
  }>({
    open: false,
    jobId: "",
    jobName: "",
    timeEntryId: null,
  });

  const { data: currentEmployee, isLoading: isLoadingEmployee, error: employeeError } = useQuery<Employee>({
    queryKey: ["/api/employees/me"],
    enabled: !!user,
    retry: false,
  });

  const employeeId = currentEmployee?.id;
  const isSupervisor = currentEmployee && ['project_manager', 'admin', 'director'].includes(currentEmployee.role);

  const { data: activeEntry, isLoading: isLoadingActive } = useQuery<TimeEntry | null>({
    queryKey: ["/api/time-entries/active", employeeId],
    refetchInterval: 5000,
    enabled: !!employeeId,
  });

  const { data: activeTravel, isLoading: isLoadingTravel } = useQuery<TravelSegment | null>({
    queryKey: ["/api/travel-segments/active", employeeId],
    refetchInterval: 5000,
    enabled: !!employeeId,
  });

  const { data: jobs, isLoading: isLoadingJobs } = useQuery<JobApiResponse[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });

  const { data: employees } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  // Get today's schedule assignments for the current employee
  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  const { data: todaySchedule } = useQuery<{ id: number; jobId: string; taskType?: string }[]>({
    queryKey: ["/api/schedule-assignments", { employeeId, date: today }],
    enabled: !!employeeId,
  });

  // Auto-select scheduled job when jobs and schedule load (only if no job selected yet)
  const hasAutoSelected = useRef(false);
  useEffect(() => {
    if (hasAutoSelected.current) return;
    if (!jobs || !todaySchedule || todaySchedule.length === 0) return;
    if (selectedJobId) return; // Don't override if user already selected
    if (activeEntry) return; // Don't auto-select if already clocked in
    
    // Find the first scheduled job that exists in our jobs list
    const scheduledJob = todaySchedule.find(assignment => 
      jobs.some(job => job.jobtreadId === assignment.jobId)
    );
    
    if (scheduledJob) {
      setSelectedJobId(scheduledJob.jobId);
      // Also pre-select the task type if available
      if (scheduledJob.taskType) {
        const taskValue = scheduledJob.taskType.toLowerCase().replace(/\s+/g, '_');
        setSelectedTask(taskValue);
      }
      hasAutoSelected.current = true;
    }
  }, [jobs, todaySchedule, selectedJobId, activeEntry]);

  // Get user's GPS position on mount for distance calculations (silent background fetch)
  const [isBackgroundGpsFetch, setIsBackgroundGpsFetch] = useState(false);
  useEffect(() => {
    if (!userPosition) {
      setIsBackgroundGpsFetch(true);
      gps.getPosition()
        .then(setUserPosition)
        .catch(() => {})
        .finally(() => setIsBackgroundGpsFetch(false));
    }
  }, []);

  // Calculate jobs with distances and sort by proximity
  const jobsWithDistance = useMemo(() => {
    if (!jobs) return [];
    
    return jobs
      .filter((job) => job.jobtreadId)
      .map((job) => {
        let distanceKm: number | null = null;
        
        if (userPosition && job.geofenceLat && job.geofenceLng) {
          const distanceMeters = calculateDistance(
            userPosition.lat,
            userPosition.lng,
            Number(job.geofenceLat),
            Number(job.geofenceLng)
          );
          distanceKm = distanceMeters / 1000;
        }
        
        return {
          ...job,
          distanceKm,
        };
      })
      .sort((a, b) => {
        // Jobs with distance come first, sorted by proximity
        if (a.distanceKm !== null && b.distanceKm !== null) {
          return a.distanceKm - b.distanceKm;
        }
        if (a.distanceKm !== null) return -1;
        if (b.distanceKm !== null) return 1;
        // Then sort alphabetically by name
        return (a.name || '').localeCompare(b.name || '');
      });
  }, [jobs, userPosition]);

  // Get selected job details for display
  const selectedJob = useMemo(() => {
    return jobsWithDistance.find((j) => j.jobtreadId === selectedJobId);
  }, [jobsWithDistance, selectedJobId]);

  const clockInMutation = useMutation({
    mutationFn: async ({ position, geofence }: { position: GPSPosition | null; geofence: GeofenceStatus }) => {
      const selectedJob = jobs?.find((j) => j.jobtreadId === selectedJobId);
      
      if (!navigator.onLine) {
        const offlineEntry: Omit<OfflineTimeEntry, 'id' | 'createdAt' | 'updatedAt'> = {
          employeeId: employeeId!,
          jobId: selectedJobId && selectedJobId !== "__none__" ? selectedJobId : undefined,
          jobName: selectedJob?.name || undefined,
          task: selectedTask || undefined,
          clockInTime: new Date().toISOString(),
          gpsLocation: position ? {
            clockInLat: position.lat,
            clockInLng: position.lng,
            clockInAddress: position.address,
          } : undefined,
          geofenceData: geofence.geofenceConfigured ? {
            geofenceStatusIn: geofence.isWithinGeofence === null 
              ? "unknown" 
              : geofence.isWithinGeofence ? "inside" : "outside",
            geofenceDistanceInMeters: geofence.distanceFromGeofence || undefined,
          } : undefined,
          syncStatus: 'pending',
        };
        
        const id = await saveOfflineEntry(offlineEntry);
        return { offline: true, id, clockIn: offlineEntry.clockInTime, jobName: offlineEntry.jobName, task: offlineEntry.task };
      }
      
      const body: Record<string, unknown> = {
        employeeId,
      };
      
      if (selectedJobId && selectedJobId !== "__none__") {
        body.jobId = selectedJobId;
        body.jobName = selectedJob?.name || "";
      }

      if (selectedTask) {
        body.task = selectedTask;
      }
      
      if (position) {
        body.clockInLat = position.lat;
        body.clockInLng = position.lng;
        body.clockInAddress = position.address || null;
      }

      if (geofence.geofenceConfigured) {
        body.geofenceStatusIn = geofence.isWithinGeofence === null 
          ? "unknown" 
          : geofence.isWithinGeofence ? "inside" : "outside";
        body.geofenceDistanceInMeters = geofence.distanceFromGeofence;
      }
      
      const response = await apiRequest("POST", "/api/time-entries/clock-in", body);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.offline) {
        setOfflineEntryId(data.id);
        setOfflineEntryData({
          clockIn: data.clockIn,
          jobName: data.jobName,
          task: data.task,
        });
        refreshPendingCount();
        setSelectedJobId("");
        setSelectedTask("");
        toast({
          title: "Clocked In (Offline)",
          description: "Entry saved locally. Will sync when back online.",
        });
        return;
      }
      
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries/active", employeeId] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      setSelectedJobId("");
      setSelectedTask("");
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
    mutationFn: async ({ id, position, geofence, jobId, jobName, isOfflineEntry }: { id: number; position: GPSPosition | null; geofence?: GeofenceStatus; jobId?: string; jobName?: string; isOfflineEntry?: boolean }) => {
      if (isOfflineEntry && offlineEntryId) {
        const updates: Partial<OfflineTimeEntry> = {
          clockOutTime: new Date().toISOString(),
          breakMinutes: breakMinutes ? parseInt(breakMinutes, 10) || 0 : undefined,
          notes: notes.trim() || undefined,
        };
        
        if (position) {
          updates.gpsLocation = {
            clockOutLat: position.lat,
            clockOutLng: position.lng,
            clockOutAddress: position.address,
          };
        }
        
        if (geofence?.geofenceConfigured) {
          updates.geofenceData = {
            ...(updates.geofenceData || {}),
            geofenceStatusOut: geofence.isWithinGeofence === null 
              ? "unknown" 
              : geofence.isWithinGeofence ? "inside" : "outside",
            geofenceDistanceOutMeters: geofence.distanceFromGeofence || undefined,
          };
        }
        
        await updateOfflineEntry(offlineEntryId, updates);
        return { offline: true, timeEntryId: offlineEntryId, jobId, jobName };
      }
      
      if (!navigator.onLine) {
        toast({
          title: "Offline",
          description: "Cannot clock out from a server entry while offline. Please wait for connection.",
          variant: "destructive",
        });
        throw new Error("Cannot clock out while offline");
      }
      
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

      if (geofence?.geofenceConfigured) {
        body.geofenceStatusOut = geofence.isWithinGeofence === null 
          ? "unknown" 
          : geofence.isWithinGeofence ? "inside" : "outside";
        body.geofenceDistanceOutMeters = geofence.distanceFromGeofence;
      }
      
      const response = await apiRequest("POST", `/api/time-entries/clock-out/${id}`, body);
      const result = await response.json();
      return { ...result, timeEntryId: id, jobId, jobName };
    },
    onSuccess: async (data) => {
      if (data.offline) {
        setOfflineEntryId(null);
        setOfflineEntryData(null);
        refreshPendingCount();
        setBreakMinutes("");
        setNotes("");
        toast({
          title: "Clocked Out (Offline)",
          description: "Entry updated locally. Will sync when back online.",
        });
        return;
      }
      
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries/active", employeeId] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      setBreakMinutes("");
      setNotes("");
      toast({
        title: "Clocked Out",
        description: "You have successfully clocked out.",
      });
      
      if (data.jobId) {
        try {
          const response = await fetch(`/api/schedule/assignments/is-last-day?jobId=${encodeURIComponent(data.jobId)}`);
          if (response.ok) {
            const { isLastDay } = await response.json();
            if (isLastDay) {
              setJobCompletionDialog({
                open: true,
                jobId: data.jobId,
                jobName: data.jobName || "",
                timeEntryId: data.timeEntryId,
              });
            }
          }
        } catch (error) {
          console.error("Error checking if last scheduled day:", error);
        }
      }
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
    mutationFn: async (params: { position: GPSPosition | null; targetJob: JobApiResponse | null }) => {
      const { position, targetJob } = params;
      const body: Record<string, unknown> = {
        employeeId,
        jobId: targetJob?.jobtreadId || selectedJobId,
        jobName: targetJob?.name || "",
      };
      
      if (position) {
        body.startLat = position.lat;
        body.startLng = position.lng;
        body.startAddress = position.address || null;
      }
      
      const response = await apiRequest("POST", "/api/travel-segments/start", body);
      return { result: await response.json(), position, targetJob };
    },
    onSuccess: ({ position, targetJob }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/travel-segments/active", employeeId] });
      setSelectedJobId("");
      toast({
        title: "Travel Started",
        description: "Your travel time is now being tracked.",
      });
      
      if (targetJob && (targetJob.customerEmail || targetJob.customerPhone)) {
        let estimatedMinutes: number | null = null;
        
        if (position && targetJob.geofenceLat && targetJob.geofenceLng) {
          const distanceMeters = calculateDistance(
            position.lat,
            position.lng,
            Number(targetJob.geofenceLat),
            Number(targetJob.geofenceLng)
          );
          const averageSpeedKmh = 40;
          estimatedMinutes = Math.ceil((distanceMeters / 1000) / averageSpeedKmh * 60);
        }
        
        setClientNotifyDialog({
          open: true,
          job: targetJob,
          employeePosition: position,
          estimatedMinutes,
        });
      }
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to start travel.",
        variant: "destructive",
      });
    },
  });
  
  const sendClientNotificationMutation = useMutation({
    mutationFn: async (params: {
      jobId: string;
      customerEmail?: string | null;
      customerPhone?: string | null;
      customerName?: string | null;
      employeeName: string;
      destinationAddress?: string | null;
      estimatedMinutes?: number | null;
      startingLocation?: string | null;
    }) => {
      const response = await apiRequest("POST", "/api/notifications/on-my-way", params);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Message Sent",
        description: "The client has been notified that you're on your way.",
      });
      setClientNotifyDialog({ open: false, job: null, employeePosition: null, estimatedMinutes: null });
    },
    onError: (error) => {
      toast({
        title: "Failed to Send",
        description: error.message || "Could not send the notification.",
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
      queryClient.invalidateQueries({ queryKey: ["/api/travel-segments/active", employeeId] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries/active", employeeId] });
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
      queryClient.invalidateQueries({ queryKey: ["/api/travel-segments/active", employeeId] });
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

  const createDailyLogMutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const response = await apiRequest("POST", "/api/daily-logs", data);
      return response.json();
    },
  });

  const jobCompletionConfirmMutation = useMutation({
    mutationFn: async (data: { employeeId: number; jobId: string; timeEntryId: number | null; isCompleted: boolean; notes?: string }) => {
      const response = await apiRequest("POST", "/api/job-completion-confirmations", data);
      return response.json();
    },
    onSuccess: () => {
      setJobCompletionDialog({ open: false, jobId: "", jobName: "", timeEntryId: null });
      toast({
        title: "Confirmation Recorded",
        description: "Your response has been saved.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to save confirmation.",
        variant: "destructive",
      });
    },
  });

  const checkGeofence = (position: GPSPosition | null, job: JobApiResponse | undefined): GeofenceStatus => {
    if (!job || !job.geofenceLat || !job.geofenceLng || !job.geofenceRadiusMeters) {
      return {
        isWithinGeofence: null,
        distanceFromGeofence: null,
        geofenceConfigured: false,
        travelApplies: job?.travelApplies ?? false,
      };
    }

    if (!position) {
      return {
        isWithinGeofence: null,
        distanceFromGeofence: null,
        geofenceConfigured: true,
        travelApplies: job.travelApplies ?? false,
      };
    }

    const distance = calculateDistance(
      position.lat,
      position.lng,
      Number(job.geofenceLat),
      Number(job.geofenceLng)
    );
    const isWithin = distance <= job.geofenceRadiusMeters;

    return {
      isWithinGeofence: isWithin,
      distanceFromGeofence: Math.round(distance),
      geofenceConfigured: true,
      travelApplies: job.travelApplies ?? false,
    };
  };

  const checkSwmsAndClockIn = async (position: GPSPosition | null, geofence: GeofenceStatus) => {
    if (!selectedJobId || selectedJobId === "__none__") {
      clockInMutation.mutate({ position, geofence });
      return;
    }

    // If we don't have a valid employeeId, we cannot check SWMS - block clock-in
    if (!employeeId || employeeId === 0) {
      console.error("Cannot check SWMS: No valid employee ID");
      toast({
        title: "Error",
        description: "Unable to verify employee. Please try again or contact support.",
        variant: "destructive",
      });
      return;
    }

    try {
      console.log(`[SWMS Check] Checking for job=${selectedJobId}, employee=${employeeId}`);
      const response = await apiRequest("GET", `/api/job-swms/check-signed/${selectedJobId}/${employeeId}`);
      const data = await response.json();
      console.log(`[SWMS Check] Response:`, data);
      
      if (!data.allSigned && data.pendingSignatures && data.pendingSignatures.length > 0) {
        console.log(`[SWMS Check] Opening SWMS dialog with ${data.pendingSignatures.length} pending signatures`);
        setSwmsDialog({
          open: true,
          position,
          geofence,
          pendingSignatures: data.pendingSignatures,
        });
        return;
      }
      
      console.log(`[SWMS Check] All signed, proceeding with clock-in`);
      clockInMutation.mutate({ position, geofence });
    } catch (error) {
      console.error("Error checking SWMS status:", error);
      // Don't proceed with clock-in on error - require SWMS check to succeed
      toast({
        title: "SWMS Check Failed",
        description: "Unable to verify SWMS signatures. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleSwmsComplete = () => {
    setSwmsDialog({ open: false, position: null, geofence: null, pendingSignatures: [] });
    if (swmsDialog.position !== null || swmsDialog.geofence !== null) {
      clockInMutation.mutate({ 
        position: swmsDialog.position, 
        geofence: swmsDialog.geofence || { isWithinGeofence: null, distanceFromGeofence: null, geofenceConfigured: false, travelApplies: false }
      });
    }
  };

  const handleSwmsCancel = () => {
    setSwmsDialog({ open: false, position: null, geofence: null, pendingSignatures: [] });
    toast({
      title: "SWMS Required",
      description: "You must sign the safety document before clocking in.",
      variant: "destructive",
    });
  };

  const handleClockIn = async () => {
    let position: GPSPosition | null = null;
    try {
      position = await gps.getPosition();
    } catch {
    }

    const selectedJob = jobs?.find((j) => j.jobtreadId === selectedJobId);
    const geofence = checkGeofence(position, selectedJob);

    if (geofence.geofenceConfigured && geofence.isWithinGeofence === false) {
      const distanceKm = (geofence.distanceFromGeofence! / 1000).toFixed(2);
      
      if (geofence.travelApplies) {
        setGeofenceOverride({ pending: true, position, geofence, distanceKm });
        return;
      } else {
        toast({
          title: "Outside Job Site",
          description: `You are ${distanceKm}km from the job site. Clock-in blocked by geofence.`,
          variant: "destructive",
        });
        return;
      }
    }

    await checkSwmsAndClockIn(position, geofence);
  };

  const handleClockInAnyway = async () => {
    if (!geofenceOverride) return;
    setGeofenceOverride(null);
    await checkSwmsAndClockIn(geofenceOverride.position, geofenceOverride.geofence!);
  };

  const cancelGeofenceOverride = () => {
    setGeofenceOverride(null);
  };

  const handleClockOut = async () => {
    if (offlineEntryId) {
      let position: GPSPosition | null = null;
      try {
        position = await gps.getPosition();
      } catch {
      }
      
      clockOutMutation.mutate({
        id: offlineEntryId,
        position,
        isOfflineEntry: true,
        jobId: offlineEntryData?.jobName,
        jobName: offlineEntryData?.jobName,
      });
      return;
    }
    
    if (!activeEntry) return;
    
    let position: GPSPosition | null = null;
    try {
      position = await gps.getPosition();
    } catch {
    }

    const selectedJob = jobs?.find((j) => j.jobtreadId === activeEntry.jobId);
    const geofence = checkGeofence(position, selectedJob);
    
    setClockOutDialog({ open: true, position, geofence });
  };

  const completeClockOut = async () => {
    if (!activeEntry) return;
    
    const isSupervisor = currentEmployee && ['project_manager', 'admin', 'director'].includes(currentEmployee.role);
    
    if (isSupervisor) {
      if (!dailyLogForm.workPerformed.trim()) {
        toast({ title: "Required", description: "Work performed is required", variant: "destructive" });
        return;
      }
      if (dailyLogForm.photoCount < 1) {
        toast({ title: "Required", description: "At least 1 photo is required", variant: "destructive" });
        return;
      }
      
      await createDailyLogMutation.mutateAsync({
        jobId: activeEntry.jobId,
        timeEntryId: activeEntry.id,
        supervisorId: employeeId,
        createdById: employeeId,
        date: new Date().toISOString(),
        workPerformed: dailyLogForm.workPerformed,
        materialsUsed: dailyLogForm.materialsUsed || null,
        issues: dailyLogForm.issues || null,
        safetyIncidents: dailyLogForm.safetyIncidents,
        safetyNotes: dailyLogForm.safetyNotes || null,
        weatherConditions: dailyLogForm.weather || null,
        photosRequired: 1,
        photosUploaded: dailyLogForm.photoCount,
        status: 'submitted',
      });
    }
    
    clockOutMutation.mutate({
      id: activeEntry.id,
      position: clockOutDialog.position,
      geofence: clockOutDialog.geofence || undefined,
      jobId: activeEntry.jobId || undefined,
      jobName: activeEntry.jobName || undefined,
    });
    
    setClockOutDialog({ open: false, position: null, geofence: null });
    setDailyLogForm({ workPerformed: '', materialsUsed: '', issues: '', safetyIncidents: false, safetyNotes: '', weather: '', photoCount: 0 });
  };

  const handleStartTravel = async () => {
    let position: GPSPosition | null = null;
    try {
      position = await gps.getPosition();
    } catch {
    }
    const targetJob = jobs?.find((j) => j.jobtreadId === selectedJobId) || null;
    startTravelMutation.mutate({ position, targetJob });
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

  const isClockedIn = !!activeEntry || !!offlineEntryId;
  const isTraveling = !!activeTravel;
  const isLoading = clockInMutation.isPending || clockOutMutation.isPending || startTravelMutation.isPending || completeAndClockInMutation.isPending || endTravelMutation.isPending;
  // Only show GPS loading when performing an action (not during background fetch for distance calculations)
  const isLoadingWithGps = isLoading || (gps.loading && !isBackgroundGpsFetch);
  const isJobSelected = selectedJobId && selectedJobId !== "__none__";
  const isTaskSelected = selectedTask !== "";
  const isReadyToClockIn = isJobSelected && isTaskSelected;

  const currentStatus = isClockedIn ? "working" : isTraveling ? "traveling" : "idle";

  if (isLoadingAuth || isLoadingEmployee) {
    return (
      <div className="min-h-[100dvh] px-4 py-4 pb-safe max-w-lg mx-auto space-y-4 overflow-y-auto">
        <div className="text-center space-y-1 pt-safe animate-fade-in">
          <h1 className="text-xl font-semibold" data-testid="text-page-title">Time Clock</h1>
        </div>
        <Card className="animate-fade-in">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center justify-center py-8 space-y-4">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Loading your profile...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[100dvh] px-4 py-4 pb-safe max-w-lg mx-auto space-y-4 overflow-y-auto">
        <div className="text-center space-y-1 pt-safe animate-fade-in">
          <h1 className="text-xl font-semibold" data-testid="text-page-title">Time Clock</h1>
        </div>
        <Card className="animate-fade-in">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center justify-center py-8 space-y-4 text-center">
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                <User className="h-6 w-6 text-muted-foreground" />
              </div>
              <div className="space-y-2">
                <h2 className="font-semibold text-lg">Sign In Required</h2>
                <p className="text-sm text-muted-foreground max-w-xs">
                  Please sign in to access the time clock.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (employeeError || !currentEmployee) {
    return (
      <div className="min-h-[100dvh] px-4 py-4 pb-safe max-w-lg mx-auto space-y-4 overflow-y-auto">
        <div className="text-center space-y-1 pt-safe animate-fade-in">
          <h1 className="text-xl font-semibold" data-testid="text-page-title">Time Clock</h1>
        </div>
        <Card className="animate-fade-in">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center justify-center py-8 space-y-4 text-center">
              <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                <UserX className="h-6 w-6 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="space-y-2">
                <h2 className="font-semibold text-lg">Employee Profile Not Found</h2>
                <p className="text-sm text-muted-foreground max-w-xs">
                  Your user account is not linked to an employee profile. Please contact your administrator to set up your employee profile.
                </p>
              </div>
              <div className="pt-2">
                <Badge variant="outline" className="text-xs">
                  Logged in as: {user.email || user.firstName || 'User'}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="jt-page">
      <div className="jt-page-header">
        <div className="flex items-center gap-4">
          <h1 className="jt-page-title" data-testid="text-page-title">Time Clock</h1>
          <span className="text-sm text-muted-foreground">
            {currentEmployee.firstName} {currentEmployee.lastName}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs">
            {isSupervisor ? "Supervisor" : "Field Worker"}
          </Badge>
        </div>
      </div>

      <div className="jt-page-content px-4 pb-safe max-w-lg mx-auto space-y-4 overflow-y-auto">

      {!isOnline && <OfflineBanner className="rounded-md" />}

      <Card className="premium-card-elevated animate-fade-in dark:glass-card">
        <CardContent className={cn("pt-6 pb-4", isMobile && "pt-8 pb-6")}>
          <div className="text-center space-y-1">
            <div className={cn("text-4xl font-mono font-bold neon-text", isMobile && "text-5xl")} data-testid="text-current-time">
              {formatTime(currentTime)}
            </div>
            <div className={cn("text-sm text-muted-foreground", isMobile && "text-base")} data-testid="text-current-date">
              {currentTime.toLocaleDateString("en-AU", {
                weekday: "long",
                month: "short",
                day: "numeric",
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className={cn("flex justify-center", isMobile && "py-2")}>
        <div className={cn(isMobile && "bg-muted/50 px-4 py-2 rounded-full")}>
          <GPSStatusIndicator 
            loading={gps.loading && !isBackgroundGpsFetch} 
            hasPosition={!!gps.position || !!userPosition} 
            error={gps.error} 
          />
        </div>
      </div>

      {isLoadingActive || isLoadingTravel ? (
        <Card className="animate-fade-in">
          <CardContent className="pt-6">
            <Skeleton className="h-40 w-full" />
          </CardContent>
        </Card>
      ) : isClockedIn && (activeEntry || offlineEntryData) ? (
        <Card className="premium-card-elevated animate-fade-in dark:glass-card" data-testid="status-working">
          <CardContent className="pt-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <div className={cn(
                  "w-10 h-10 rounded-md flex items-center justify-center neon-glow-sm",
                  offlineEntryId ? "icon-gradient-warning" : "icon-gradient-success"
                )}>
                  {offlineEntryId ? <WifiOff className="h-5 w-5" /> : <Clock className="h-5 w-5" />}
                </div>
                <div>
                  <div className="font-medium">Working</div>
                  <div className="text-xs text-muted-foreground">
                    {offlineEntryId ? "Saved offline" : "On the clock"}
                  </div>
                </div>
              </div>
              <Badge className={offlineEntryId ? "badge-gradient-warning" : "badge-gradient-success"}>
                {offlineEntryId ? "Offline" : "Active"}
              </Badge>
            </div>

            {(activeEntry?.jobName || offlineEntryData?.jobName) && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-muted/50">
                <Briefcase className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-sm font-medium truncate" data-testid="text-active-job">
                  {activeEntry?.jobName || offlineEntryData?.jobName}
                </span>
              </div>
            )}

            {(activeEntry?.task || offlineEntryData?.task) && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-muted/50">
                <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-sm font-medium" data-testid="text-active-task">
                  Task: {WORK_TASKS.find(t => t.value === (activeEntry?.task || offlineEntryData?.task))?.label || activeEntry?.task || offlineEntryData?.task}
                </span>
              </div>
            )}
            
            <div className="text-center py-6">
              <div className="text-5xl font-mono font-bold neon-text" data-testid="text-elapsed-time">
                {formatDuration(new Date(activeEntry?.clockIn || offlineEntryData?.clockIn || new Date()))}
              </div>
              <div className="text-sm text-muted-foreground mt-2">
                Started at {new Date(activeEntry?.clockIn || offlineEntryData?.clockIn || new Date()).toLocaleTimeString("en-AU", {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true,
                })}
              </div>
            </div>

            {activeEntry?.clockInAddress && (
              <div className="flex items-start gap-2 text-sm text-muted-foreground px-3 py-2 rounded-md bg-muted/30">
                <MapPin className="h-4 w-4 mt-0.5 shrink-0" />
                <span className="line-clamp-2" data-testid="text-clock-in-address">{activeEntry.clockInAddress}</span>
              </div>
            )}

            <div className="space-y-4 pt-4 border-t">
              <div className="space-y-2">
                <Label htmlFor="break-minutes" className="flex items-center gap-2 text-sm">
                  <Coffee className="h-4 w-4" />
                  Break Time (minutes)
                </Label>
                <Input
                  id="break-minutes"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="0"
                  value={breakMinutes}
                  onChange={(e) => setBreakMinutes(e.target.value)}
                  className="text-lg h-12"
                  data-testid="input-break-minutes"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes" className="flex items-center gap-2 text-sm">
                  <FileText className="h-4 w-4" />
                  Notes (optional)
                </Label>
                <Textarea
                  id="notes"
                  placeholder="Add any notes about this shift..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  data-testid="input-notes"
                />
              </div>
            </div>

            <Button
              size="lg"
              variant="destructive"
              className={cn("w-full min-h-[56px] text-lg touch-highlight", isMobile && "min-h-16 text-xl")}
              onClick={handleClockOut}
              disabled={isLoadingWithGps}
              data-testid="button-clock-out"
            >
              {isLoadingWithGps ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  {gps.loading ? "Getting Location..." : "Clocking Out..."}
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Square className="h-5 w-5" />
                  Clock Out
                </span>
              )}
            </Button>
          </CardContent>
        </Card>
      ) : isTraveling && activeTravel ? (
        <Card className="premium-card-elevated animate-fade-in dark:glass-card" data-testid="status-traveling">
          <CardContent className="pt-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-md flex items-center justify-center icon-gradient-warning neon-glow-sm">
                  <Car className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-medium">Traveling</div>
                  <div className="text-xs text-muted-foreground">En route to job</div>
                </div>
              </div>
              <Badge className="badge-gradient-warning">
                In Transit
              </Badge>
            </div>

            {activeTravel.jobName && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-amber-500/10 dark:bg-amber-500/5">
                <Briefcase className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="text-sm">
                  <span className="text-muted-foreground">To: </span>
                  <span className="font-medium" data-testid="text-travel-destination">{activeTravel.jobName}</span>
                </span>
              </div>
            )}
            
            <div className="text-center py-6">
              <div className="text-5xl font-mono font-bold kpi-value text-amber-600 dark:text-amber-400" data-testid="text-travel-duration">
                {formatDuration(new Date(activeTravel.startTime))}
              </div>
              <div className="text-sm text-muted-foreground mt-2">
                Left at {new Date(activeTravel.startTime).toLocaleTimeString("en-AU", {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true,
                })}
              </div>
            </div>

            {activeTravel.startAddress && (
              <div className="flex items-start gap-2 text-sm text-muted-foreground px-3 py-2 rounded-md bg-muted/30">
                <MapPin className="h-4 w-4 mt-0.5 shrink-0" />
                <span className="line-clamp-2">From: {activeTravel.startAddress}</span>
              </div>
            )}

            <div className="space-y-3 pt-2">
              <Button
                size="lg"
                className={cn("w-full min-h-[56px] text-lg bg-green-600 hover:bg-green-700 dark:bg-green-600 dark:hover:bg-green-700 touch-highlight", isMobile && "min-h-16 text-xl")}
                onClick={handleArrivedStartWork}
                disabled={isLoadingWithGps}
                data-testid="button-arrived-start-work"
              >
                {isLoadingWithGps && completeAndClockInMutation.isPending ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    {gps.loading ? "Getting Location..." : "Processing..."}
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Play className="h-5 w-5" />
                    Arrived - Start Work
                  </span>
                )}
              </Button>
              <Button
                size="lg"
                variant="outline"
                className={cn("w-full min-h-[56px] text-lg touch-highlight", isMobile && "min-h-16 text-xl")}
                onClick={handleEndTravel}
                disabled={isLoadingWithGps}
                data-testid="button-end-travel"
              >
                {isLoadingWithGps && endTravelMutation.isPending ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Ending...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Square className="h-5 w-5" />
                    End Travel Only
                  </span>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="premium-card-elevated animate-fade-in dark:glass-card">
          <CardContent className="pt-6 space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-md flex items-center justify-center icon-gradient-muted neon-glow-sm">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <div className="font-medium">Ready to Start</div>
                <div className="text-xs text-muted-foreground">Select a job and task to begin</div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="job-select" className={cn("flex items-center gap-2 text-sm", isMobile && "text-base")}>
                <Briefcase className="h-4 w-4" />
                Job
              </Label>
              {isLoadingJobs ? (
                <Skeleton className="h-12 w-full" />
              ) : isMobile ? (
                /* Mobile: Full-screen sheet for job selection */
                <>
                  <Button
                    variant="outline"
                    onClick={() => setJobPickerOpen(true)}
                    className={cn(
                      "w-full justify-between text-left font-normal min-h-14",
                      !selectedJobId && "text-muted-foreground"
                    )}
                    data-testid="select-job"
                  >
                    {selectedJob ? (
                      <div className="flex items-center justify-between w-full gap-2 overflow-hidden">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <Wrench className="h-4 w-4 text-primary shrink-0" />
                            <span className="font-medium truncate">
                              {selectedJob.number ? `Job ${selectedJob.number}` : selectedJob.name}
                            </span>
                          </div>
                          {selectedJob.customerName && (
                            <div className="text-xs text-muted-foreground truncate ml-6">
                              {selectedJob.customerName}
                            </div>
                          )}
                        </div>
                        {selectedJob.distanceKm !== null && (
                          <span className="text-sm text-muted-foreground shrink-0">
                            {selectedJob.distanceKm < 1 
                              ? `${Math.round(selectedJob.distanceKm * 1000)} m`
                              : `${selectedJob.distanceKm.toFixed(1)} km`}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span>Select a job...</span>
                    )}
                    <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                  <Sheet open={jobPickerOpen} onOpenChange={(open) => {
                    setJobPickerOpen(open);
                    if (!open) setJobSearchTerm("");
                  }}>
                    <SheetContent side="bottom" className="h-[85vh] p-0">
                      <div className="flex flex-col h-full">
                        <div className="p-4 border-b">
                          <SheetHeader>
                            <SheetTitle>Select Job</SheetTitle>
                            <SheetDescription>Choose a job to clock in to</SheetDescription>
                          </SheetHeader>
                          <div className="mt-4">
                            <Input
                              placeholder="Search jobs by name, builder, or address..."
                              className="w-full"
                              value={jobSearchTerm}
                              onChange={(e) => setJobSearchTerm(e.target.value)}
                              data-testid="input-job-search-mobile"
                            />
                          </div>
                        </div>
                        <ScrollArea className="flex-1">
                          <div className="p-2">
                            {(() => {
                              const filteredJobs = jobsWithDistance.filter((job) => {
                                if (!jobSearchTerm.trim()) return true;
                                const search = jobSearchTerm.toLowerCase();
                                return (
                                  (job.name || '').toLowerCase().includes(search) ||
                                  (job.number || '').toLowerCase().includes(search) ||
                                  (job.customerName || '').toLowerCase().includes(search) ||
                                  (job.address || '').toLowerCase().includes(search)
                                );
                              });
                              
                              if (filteredJobs.length === 0) {
                                return (
                                  <div className="text-center py-8 text-muted-foreground">
                                    No jobs found matching "{jobSearchTerm}"
                                  </div>
                                );
                              }
                              
                              return filteredJobs.map((job) => (
                              <div
                                key={job.jobtreadId}
                                onClick={() => {
                                  setSelectedJobId(job.jobtreadId);
                                  setJobPickerOpen(false);
                                  setJobSearchTerm("");
                                }}
                                className={cn(
                                  "flex items-start justify-between gap-2 p-4 rounded-lg cursor-pointer hover-elevate mb-2 border",
                                  selectedJobId === job.jobtreadId && "bg-primary/10 border-primary"
                                )}
                                data-testid={`job-option-${job.jobtreadId}`}
                              >
                                <div className="flex items-start gap-3 min-w-0 flex-1">
                                  <Wrench className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                                  <div className="min-w-0 flex-1">
                                    <div className="font-medium text-base">
                                      {job.number ? `Job ${job.number}` : job.name}
                                    </div>
                                    {job.customerName && (
                                      <div className="text-sm text-muted-foreground">{job.customerName}</div>
                                    )}
                                    {job.address && (
                                      <div className="text-xs text-muted-foreground mt-1 truncate">
                                        {job.address}
                                      </div>
                                    )}
                                  </div>
                                </div>
                                {job.distanceKm !== null && (
                                  <span className="text-sm text-muted-foreground shrink-0 mt-0.5">
                                    {job.distanceKm < 1 
                                      ? `${Math.round(job.distanceKm * 1000)} m`
                                      : `${job.distanceKm.toFixed(1)} km`}
                                  </span>
                                )}
                              </div>
                              ));
                            })()}
                          </div>
                        </ScrollArea>
                      </div>
                    </SheetContent>
                  </Sheet>
                </>
              ) : (
                /* Desktop: Popover with viewport-relative height */
                <Popover open={jobPickerOpen} onOpenChange={setJobPickerOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={jobPickerOpen}
                      className={cn(
                        "w-full justify-between text-left font-normal min-h-12",
                        !selectedJobId && "text-muted-foreground"
                      )}
                      data-testid="select-job"
                    >
                      {selectedJob ? (
                        <div className="flex items-center justify-between w-full gap-2 overflow-hidden">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <Wrench className="h-4 w-4 text-primary shrink-0" />
                              <span className="font-medium truncate">
                                {selectedJob.number ? `Job ${selectedJob.number}` : selectedJob.name}
                              </span>
                              {selectedJob.customerName && (
                                <span className="text-muted-foreground truncate">{selectedJob.customerName}</span>
                              )}
                            </div>
                            {selectedJob.address && (
                              <div className="text-xs text-muted-foreground truncate ml-6">
                                {selectedJob.address}
                              </div>
                            )}
                          </div>
                          {selectedJob.distanceKm !== null && (
                            <span className="text-sm text-muted-foreground shrink-0">
                              {selectedJob.distanceKm < 1 
                                ? `${Math.round(selectedJob.distanceKm * 1000)} m`
                                : `${selectedJob.distanceKm.toFixed(1)} km`}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span>Select a job...</span>
                      )}
                      <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                    <Command>
                      <CommandInput placeholder="Search jobs..." />
                      <CommandList className="max-h-[60vh]">
                        <CommandEmpty>No jobs found.</CommandEmpty>
                        <CommandGroup>
                          {jobsWithDistance.map((job) => (
                            <CommandItem
                              key={job.jobtreadId}
                              value={`${job.number || ''} ${job.name} ${job.customerName || ''} ${job.address || ''}`}
                              onSelect={() => {
                                setSelectedJobId(job.jobtreadId);
                                setJobPickerOpen(false);
                              }}
                              className="flex items-start justify-between gap-2 py-3 cursor-pointer"
                              data-testid={`job-option-${job.jobtreadId}`}
                            >
                              <div className="flex items-start gap-2 min-w-0 flex-1">
                                <Wrench className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-medium">
                                      {job.number ? `Job ${job.number}` : job.name}
                                    </span>
                                    {job.customerName && (
                                      <span className="text-foreground">{job.customerName}</span>
                                    )}
                                  </div>
                                  {job.address && (
                                    <div className="text-xs text-muted-foreground truncate">
                                      {job.address}
                                    </div>
                                  )}
                                </div>
                              </div>
                              {job.distanceKm !== null && (
                                <span className="text-sm text-muted-foreground shrink-0 mt-0.5">
                                  {job.distanceKm < 1 
                                    ? `${Math.round(job.distanceKm * 1000)} m`
                                    : `${job.distanceKm.toFixed(1)} km`}
                                </span>
                              )}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="task-select" className={cn("flex items-center gap-2 text-sm", isMobile && "text-base")}>
                <FileText className="h-4 w-4" />
                Select Task
              </Label>
              <Select 
                value={selectedTask} 
                onValueChange={(value) => {
                  setSelectedTask(value);
                }}
              >
                <SelectTrigger id="task-select" className={cn("h-12 text-base", isMobile && "min-h-14 text-lg")} data-testid="select-task">
                  <SelectValue placeholder="Choose a task..." />
                </SelectTrigger>
                <SelectContent position="popper" className="max-h-[300px]">
                  {WORK_TASKS.map((task) => (
                    <SelectItem key={task.value} value={task.value}>
                      {task.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {(!isReadyToClockIn) && !geofenceOverride && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground justify-center py-2">
                <AlertCircle className="h-4 w-4" />
                <span>Select a job and task to enable actions</span>
              </div>
            )}

            {geofenceOverride && (
              <div className="p-4 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-4 animate-fade-in">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-md flex items-center justify-center bg-amber-100 dark:bg-amber-900/50 shrink-0">
                    <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div>
                    <div className="font-medium text-amber-800 dark:text-amber-300">Outside Job Site</div>
                    <div className="text-sm text-amber-700 dark:text-amber-400">
                      You are {geofenceOverride.distanceKm}km from the job location
                    </div>
                  </div>
                </div>
                <div className="space-y-3">
                  <Button
                    size="lg"
                    className={cn("w-full min-h-[56px] text-base bg-amber-500 hover:bg-amber-600 dark:bg-amber-500 dark:hover:bg-amber-600 text-white touch-highlight", isMobile && "min-h-16 text-lg")}
                    onClick={() => {
                      cancelGeofenceOverride();
                      handleStartTravel();
                    }}
                    disabled={isLoadingWithGps}
                    data-testid="button-start-travel-override"
                  >
                    <Car className="h-5 w-5 mr-2" />
                    Start Travel Instead
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className={cn("w-full min-h-[56px] text-base touch-highlight", isMobile && "min-h-16 text-lg")}
                    onClick={handleClockInAnyway}
                    disabled={clockInMutation.isPending}
                    data-testid="button-clock-in-anyway"
                  >
                    {clockInMutation.isPending ? (
                      <Loader2 className="h-5 w-5 animate-spin mr-2" />
                    ) : (
                      <Play className="h-5 w-5 mr-2" />
                    )}
                    Clock In Anyway
                  </Button>
                  <Button
                    variant="ghost"
                    className={cn("w-full min-h-[44px] touch-highlight", isMobile && "min-h-12 text-base")}
                    onClick={cancelGeofenceOverride}
                    data-testid="button-cancel-override"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-3 pt-2" style={{ display: geofenceOverride ? 'none' : undefined }}>
              <Button
                size="lg"
                className={cn("w-full min-h-[56px] text-lg bg-amber-500 hover:bg-amber-600 dark:bg-amber-500 dark:hover:bg-amber-600 text-white touch-highlight", isMobile && "min-h-16 text-xl")}
                onClick={handleStartTravel}
                disabled={isLoadingWithGps || !isJobSelected}
                data-testid="button-start-travel"
              >
                {isLoadingWithGps && startTravelMutation.isPending ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    {gps.loading ? "Getting Location..." : "Starting..."}
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Car className="h-5 w-5" />
                    Start Travel
                  </span>
                )}
              </Button>
              <Button
                size="lg"
                className={cn(
                  "w-full min-h-[56px] text-lg touch-highlight button-emerald-glow",
                  "bg-gradient-to-r from-green-600 to-emerald-500",
                  "hover:from-green-700 hover:to-emerald-600",
                  "dark:from-green-600 dark:to-emerald-500",
                  "dark:hover:from-green-700 dark:hover:to-emerald-600",
                  isReadyToClockIn && "pulse-glow-effect",
                  isMobile && "min-h-16 text-xl"
                )}
                onClick={handleClockIn}
                disabled={isLoadingWithGps || !isReadyToClockIn}
                data-testid="button-start-work"
              >
                {isLoadingWithGps && clockInMutation.isPending ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    {gps.loading ? "Getting Location..." : "Starting..."}
                  </span>
                ) : !isOnline ? (
                  <span className="flex items-center gap-2">
                    <WifiOff className="h-5 w-5" />
                    Start Work (Offline)
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Play className="h-5 w-5" />
                    Start Work
                  </span>
                )}
              </Button>
            </div>

            {gps.position && (
              <div className="flex items-start gap-2 text-sm text-muted-foreground px-3 py-2 rounded-md bg-muted/30 animate-fade-in">
                <MapPin className="h-4 w-4 mt-0.5 shrink-0" />
                <span className="line-clamp-2" data-testid="text-gps-address">
                  {gps.position.address || `${gps.position.lat.toFixed(6)}, ${gps.position.lng.toFixed(6)}`}
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="text-center text-xs text-muted-foreground pt-2">
        <p>Location is captured automatically on each action</p>
      </div>

      <Dialog 
        open={clientNotifyDialog.open} 
        onOpenChange={(open) => {
          if (!open) {
            setClientNotifyDialog({ open: false, job: null, employeePosition: null, estimatedMinutes: null });
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Navigation className="h-5 w-5 text-primary" />
              Notify Client?
            </DialogTitle>
            <DialogDescription>
              Would you like to let the client know you're on your way?
            </DialogDescription>
          </DialogHeader>
          
          {clientNotifyDialog.job && (
            <div className="space-y-4 py-4">
              <div className="p-4 rounded-lg bg-muted/50 space-y-3">
                <div className="flex items-start gap-3">
                  <Briefcase className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="font-medium">{clientNotifyDialog.job.name}</p>
                    <p className="text-sm text-muted-foreground">{clientNotifyDialog.job.customerName || "Customer"}</p>
                  </div>
                </div>
                
                {clientNotifyDialog.job.address && (
                  <div className="flex items-start gap-3">
                    <MapPin className="h-5 w-5 text-muted-foreground mt-0.5" />
                    <p className="text-sm">{clientNotifyDialog.job.address}</p>
                  </div>
                )}
                
                {clientNotifyDialog.estimatedMinutes && (
                  <div className="flex items-center gap-3">
                    <Clock className="h-5 w-5 text-muted-foreground" />
                    <p className="text-sm">
                      Estimated arrival: <span className="font-medium">{clientNotifyDialog.estimatedMinutes} min</span>
                    </p>
                  </div>
                )}
              </div>
              
              <div className="p-4 rounded-lg border bg-card">
                <p className="text-sm text-muted-foreground mb-2">Preview message:</p>
                <p className="text-sm italic">
                  "Hi, this is {currentEmployee ? `${currentEmployee.firstName} ${currentEmployee.lastName}` : "a team member"} from DPS Plastering. I'm now on my way to you
                  {clientNotifyDialog.employeePosition?.address && (
                    <>, leaving from {clientNotifyDialog.employeePosition.address.split(',')[0]}</>
                  )}
                  {clientNotifyDialog.estimatedMinutes && (
                    <>. I should arrive in approximately {clientNotifyDialog.estimatedMinutes} minutes</>
                  )}
                  . See you soon!"
                </p>
              </div>
            </div>
          )}
          
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button
              variant="outline"
              onClick={() => setClientNotifyDialog({ open: false, job: null, employeePosition: null, estimatedMinutes: null })}
              className="w-full sm:w-auto"
              data-testid="button-skip-notify"
            >
              <X className="h-4 w-4 mr-2" />
              Skip
            </Button>
            <Button
              onClick={() => {
                if (clientNotifyDialog.job) {
                  sendClientNotificationMutation.mutate({
                    jobId: clientNotifyDialog.job.jobtreadId,
                    customerEmail: clientNotifyDialog.job.customerEmail,
                    customerPhone: clientNotifyDialog.job.customerPhone,
                    customerName: clientNotifyDialog.job.customerName,
                    employeeName: currentEmployee ? `${currentEmployee.firstName} ${currentEmployee.lastName}` : "Team Member",
                    destinationAddress: clientNotifyDialog.job.address,
                    estimatedMinutes: clientNotifyDialog.estimatedMinutes,
                    startingLocation: clientNotifyDialog.employeePosition?.address?.split(',')[0] || null,
                  });
                }
              }}
              disabled={sendClientNotificationMutation.isPending}
              className="w-full sm:w-auto"
              data-testid="button-send-notify"
            >
              {sendClientNotificationMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Send className="h-4 w-4 mr-2" />
              )}
              Send Message
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={clockOutDialog.open} onOpenChange={(open) => !open && setClockOutDialog({ open: false, position: null, geofence: null })}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Square className="h-5 w-5" />
              Complete Clock Out
            </DialogTitle>
            <DialogDescription>
              {currentEmployee && ['project_manager', 'admin', 'director'].includes(currentEmployee.role)
                ? "Complete your job log before clocking out"
                : "Select your supervisor for this shift"
              }
            </DialogDescription>
          </DialogHeader>

          {currentEmployee && ['project_manager', 'admin', 'director'].includes(currentEmployee.role) ? (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Work Performed *
                </Label>
                <Textarea
                  placeholder="Describe work completed today..."
                  value={dailyLogForm.workPerformed}
                  onChange={(e) => setDailyLogForm(prev => ({ ...prev, workPerformed: e.target.value }))}
                  rows={3}
                  data-testid="input-work-performed"
                />
              </div>
              
              <div className="space-y-2">
                <Label>Materials Used</Label>
                <Textarea
                  placeholder="List materials used..."
                  value={dailyLogForm.materialsUsed}
                  onChange={(e) => setDailyLogForm(prev => ({ ...prev, materialsUsed: e.target.value }))}
                  rows={2}
                  data-testid="input-materials-used"
                />
              </div>
              
              <div className="space-y-2">
                <Label>Issues/Problems</Label>
                <Textarea
                  placeholder="Any issues encountered..."
                  value={dailyLogForm.issues}
                  onChange={(e) => setDailyLogForm(prev => ({ ...prev, issues: e.target.value }))}
                  rows={2}
                  data-testid="input-issues"
                />
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="safety-incidents"
                    checked={dailyLogForm.safetyIncidents}
                    onCheckedChange={(checked) => setDailyLogForm(prev => ({ ...prev, safetyIncidents: checked === true }))}
                    data-testid="checkbox-safety-incidents"
                  />
                  <Label htmlFor="safety-incidents">Any safety incidents?</Label>
                </div>
                {dailyLogForm.safetyIncidents && (
                  <Textarea
                    placeholder="Describe the safety incident..."
                    value={dailyLogForm.safetyNotes}
                    onChange={(e) => setDailyLogForm(prev => ({ ...prev, safetyNotes: e.target.value }))}
                    rows={2}
                    data-testid="input-safety-notes"
                  />
                )}
              </div>
              
              <div className="space-y-2">
                <Label>Weather Conditions</Label>
                <Select 
                  value={dailyLogForm.weather} 
                  onValueChange={(v) => setDailyLogForm(prev => ({ ...prev, weather: v }))}
                >
                  <SelectTrigger data-testid="select-weather">
                    <SelectValue placeholder="Select weather" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sunny">Sunny</SelectItem>
                    <SelectItem value="cloudy">Cloudy</SelectItem>
                    <SelectItem value="rainy">Rainy</SelectItem>
                    <SelectItem value="stormy">Stormy</SelectItem>
                    <SelectItem value="windy">Windy</SelectItem>
                    <SelectItem value="hot">Hot</SelectItem>
                    <SelectItem value="cold">Cold</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  Site Photos * ({dailyLogForm.photoCount} uploaded)
                </Label>
                <Input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    const files = e.target.files;
                    if (files) {
                      setDailyLogForm(prev => ({ ...prev, photoCount: prev.photoCount + files.length }));
                    }
                  }}
                  data-testid="input-photos"
                />
                {dailyLogForm.photoCount < 1 && (
                  <p className="text-sm text-amber-600 dark:text-amber-400 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" /> At least 1 photo required
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="py-4">
              <p className="text-sm text-muted-foreground">
                Your hours will be submitted for approval in Timesheets.
              </p>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setClockOutDialog({ open: false, position: null, geofence: null })} data-testid="button-cancel-clockout">
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={completeClockOut}
              disabled={
                clockOutMutation.isPending || createDailyLogMutation.isPending ||
                (currentEmployee && ['project_manager', 'admin', 'director'].includes(currentEmployee.role)
                  ? !dailyLogForm.workPerformed.trim() || dailyLogForm.photoCount < 1
                  : false
                )
              }
              data-testid="button-confirm-clockout"
            >
              {clockOutMutation.isPending || createDailyLogMutation.isPending ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Processing...
                </span>
              ) : (
                "Complete Clock Out"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={jobCompletionDialog.open} onOpenChange={(open) => !open && setJobCompletionDialog({ open: false, jobId: "", jobName: "", timeEntryId: null })}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Briefcase className="h-5 w-5" />
              Job Completion Confirmation
            </DialogTitle>
            <DialogDescription>
              {jobCompletionDialog.jobName ? `Job: ${jobCompletionDialog.jobName}` : "This job was scheduled to end today."}
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4 space-y-4">
            <p className="text-sm">
              This job was scheduled to be finished today. Can you confirm that this job is 100% completed?
            </p>
          </div>

          <DialogFooter className="gap-2 flex-col sm:flex-row">
            <Button 
              variant="outline" 
              onClick={() => {
                if (employeeId && jobCompletionDialog.jobId) {
                  jobCompletionConfirmMutation.mutate({
                    employeeId,
                    jobId: jobCompletionDialog.jobId,
                    timeEntryId: jobCompletionDialog.timeEntryId,
                    isCompleted: false,
                  });
                }
              }}
              disabled={jobCompletionConfirmMutation.isPending}
              className="w-full sm:w-auto"
              data-testid="button-job-not-complete"
            >
              {jobCompletionConfirmMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "No"
              )}
            </Button>
            <Button 
              onClick={() => {
                if (employeeId && jobCompletionDialog.jobId) {
                  jobCompletionConfirmMutation.mutate({
                    employeeId,
                    jobId: jobCompletionDialog.jobId,
                    timeEntryId: jobCompletionDialog.timeEntryId,
                    isCompleted: true,
                  });
                }
              }}
              disabled={jobCompletionConfirmMutation.isPending}
              className="w-full sm:w-auto"
              data-testid="button-job-complete"
            >
              {jobCompletionConfirmMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Yes"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SwmsSigningDialog
        open={swmsDialog.open}
        onOpenChange={(open) => {
          if (!open) {
            handleSwmsCancel();
          }
        }}
        jobId={selectedJobId}
        jobName={jobs?.find((j) => j.jobtreadId === selectedJobId)?.name || ""}
        jobAddress={jobs?.find((j) => j.jobtreadId === selectedJobId)?.address || undefined}
        employeeId={employeeId || 0}
        employeeName={currentEmployee ? `${currentEmployee.firstName} ${currentEmployee.lastName}` : "Employee"}
        gpsLatitude={swmsDialog.position?.lat}
        gpsLongitude={swmsDialog.position?.lng}
        pendingSignatures={swmsDialog.pendingSignatures}
        onComplete={handleSwmsComplete}
        onCancel={handleSwmsCancel}
      />
            </div>
          </div>
          );
}
