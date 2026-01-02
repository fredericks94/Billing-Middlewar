import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarPicker } from "@/components/ui/calendar";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { format, isToday, startOfDay } from "date-fns";
import { cn } from "@/lib/utils";
import {
  FileText,
  Search,
  CalendarIcon,
  Building2,
  User,
  Camera,
  Cloud,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ChevronDown,
  ChevronRight,
  Eye,
  Wrench,
  Shield,
  Package,
  Users,
  ClipboardList,
  X
} from "lucide-react";
import type { DailyLog, DailyLogPhoto, Employee } from "@shared/schema";

const STATUS_CONFIG = {
  draft: { label: "Draft", badgeClass: "", icon: ClipboardList },
  submitted: { label: "Pending Review", badgeClass: "badge-gradient-warning", icon: Clock },
  reviewed: { label: "Reviewed", badgeClass: "badge-gradient-success", icon: CheckCircle2 },
};

const PHOTO_TYPE_CONFIG = {
  progress: { label: "Progress", badgeClass: "badge-gradient-primary" },
  completion: { label: "Completion", badgeClass: "badge-gradient-success" },
  issue: { label: "Issue", badgeClass: "badge-gradient-destructive" },
  safety: { label: "Safety", badgeClass: "badge-gradient-warning" },
  materials: { label: "Materials", badgeClass: "badge-gradient-accent" },
};

const createDailyLogSchema = z.object({
  jobId: z.string().min(1, "Please select a job"),
  date: z.date({ required_error: "Please select a date" }),
  workPerformed: z.string().min(1, "Work performed is required"),
  materialsUsed: z.string().optional(),
  issuesEncountered: z.string().optional(),
  weatherConditions: z.string().optional(),
  hoursWorked: z.coerce.number().min(0).max(24).optional(),
  totalWorkersOnSite: z.coerce.number().min(1).max(100).optional(),
});

type CreateDailyLogFormValues = z.infer<typeof createDailyLogSchema>;

function getStatusBadge(status: string, logId?: number) {
  const config = STATUS_CONFIG[status as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.draft;
  const Icon = config.icon;
  return (
    <Badge variant="outline" className={config.badgeClass} data-testid={logId ? `text-log-status-${logId}` : undefined}>
      {Icon && <Icon className="h-3 w-3 mr-1" />}
      {config.label}
    </Badge>
  );
}

function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "-";
  const d = new Date(date);
  return d.toLocaleDateString("en-AU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateShort(date: string | Date | null | undefined): string {
  if (!date) return "-";
  const d = new Date(date);
  if (isToday(d)) return "Today";
  return d.toLocaleDateString("en-AU", {
    day: "2-digit",
    month: "short",
  });
}

interface DailyLogWithPhotos extends DailyLog {
  photos?: DailyLogPhoto[];
}

function PhotoGallery({ photos }: { photos: DailyLogPhoto[] }) {
  const photosByType = useMemo(() => {
    return {
      progress: photos.filter(p => p.photoType === "progress"),
      completion: photos.filter(p => p.photoType === "completion"),
      issue: photos.filter(p => p.photoType === "issue"),
      safety: photos.filter(p => p.photoType === "safety"),
      materials: photos.filter(p => p.photoType === "materials"),
    };
  }, [photos]);
  
  if (photos.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Camera className="h-8 w-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">No photos attached</p>
      </div>
    );
  }
  
  return (
    <div className="space-y-4">
      {(["progress", "completion", "issue", "safety", "materials"] as const).map(type => {
        const typePhotos = photosByType[type];
        if (typePhotos.length === 0) return null;
        const config = PHOTO_TYPE_CONFIG[type];
        
        return (
          <div key={type}>
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="outline" className={config.badgeClass}>
                {config.label}
              </Badge>
              <span className="text-xs text-muted-foreground">({typePhotos.length} photos)</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {typePhotos.map(photo => (
                <div key={photo.id} className="relative group aspect-square rounded-md overflow-hidden border bg-muted">
                  <img 
                    src={photo.photoPath} 
                    alt={photo.caption || "Daily log photo"} 
                    className="w-full h-full object-cover"
                  />
                  {photo.caption && (
                    <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs p-1 truncate">
                      {photo.caption}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DailyLogCard({ 
  log, 
  employees, 
  isExpanded, 
  onToggle 
}: { 
  log: DailyLogWithPhotos; 
  employees: Employee[];
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const supervisor = employees.find(e => e.id === log.supervisorId);
  const photoCount = log.photosUploaded || log.photos?.length || 0;
  
  return (
    <Card className="overflow-hidden">
      <div 
        className="cursor-pointer hover-elevate"
        onClick={onToggle}
        data-testid={`card-daily-log-${log.id}`}
      >
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span 
                  className="font-medium text-sm"
                  data-testid={`text-log-date-${log.id}`}
                >
                  {formatDateShort(log.date)}
                </span>
                {getStatusBadge(log.status, log.id)}
              </div>
              <p 
                className="text-sm text-muted-foreground line-clamp-2 mb-2"
                data-testid={`text-work-performed-${log.id}`}
              >
                {log.workPerformed}
              </p>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                {log.jobName && (
                  <div className="flex items-center gap-1">
                    <Building2 className="h-3 w-3" />
                    <span className="truncate max-w-[150px]">{log.jobName}</span>
                  </div>
                )}
                {supervisor && (
                  <div className="flex items-center gap-1">
                    <User className="h-3 w-3" />
                    <span>{supervisor.firstName} {supervisor.lastName}</span>
                  </div>
                )}
                {log.totalWorkersOnSite && log.totalWorkersOnSite > 0 && (
                  <div className="flex items-center gap-1">
                    <Users className="h-3 w-3" />
                    <span>{log.totalWorkersOnSite} workers</span>
                  </div>
                )}
                {log.hoursWorked && (
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>{log.hoursWorked}h</span>
                  </div>
                )}
                <div className="flex items-center gap-1" data-testid={`text-photo-count-${log.id}`}>
                  <Camera className="h-3 w-3" />
                  <span>{photoCount} photos</span>
                </div>
                {log.safetyIncidents && (
                  <div className="flex items-center gap-1 text-destructive">
                    <AlertTriangle className="h-3 w-3" />
                    <span>Safety incident</span>
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center">
              <Button 
                variant="ghost" 
                size="icon"
                data-testid={`button-expand-log-${log.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggle();
                }}
              >
                {isExpanded ? (
                  <ChevronDown className="h-5 w-5 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-5 w-5 text-muted-foreground" />
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </div>
    </Card>
  );
}

function DailyLogDetailPanel({ 
  log, 
  employees, 
  onClose,
  onReview
}: { 
  log: DailyLogWithPhotos; 
  employees: Employee[];
  onClose: () => void;
  onReview: (notes: string) => void;
}) {
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [reviewNotes, setReviewNotes] = useState("");
  
  const supervisor = employees.find(e => e.id === log.supervisorId);
  const createdBy = employees.find(e => e.id === log.createdById);
  
  const handleReviewSubmit = () => {
    onReview(reviewNotes);
    setReviewDialogOpen(false);
    setReviewNotes("");
  };
  
  return (
    <Card className="mt-2 border-primary/20">
      <CardContent className="p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-medium">Daily Log Details</h4>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        
        <div className="flex items-center gap-2 text-sm">
          <CalendarIcon className="h-4 w-4 text-muted-foreground" />
          <span>{formatDate(log.date)}</span>
          {getStatusBadge(log.status, log.id)}
        </div>
        
        <Separator />
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <div>
              <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                <Wrench className="h-3 w-3" />
                Work Performed
              </div>
              <p className="text-sm">{log.workPerformed}</p>
            </div>
            
            {log.materialsUsed && (
              <div>
                <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                  <Package className="h-3 w-3" />
                  Materials Used
                </div>
                <p className="text-sm">{log.materialsUsed}</p>
              </div>
            )}
            
            {log.issuesEncountered && (
              <div>
                <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3" />
                  Issues Encountered
                </div>
                <p className="text-sm">{log.issuesEncountered}</p>
              </div>
            )}
            
            {log.nextDayPlan && (
              <div>
                <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                  <ClipboardList className="h-3 w-3" />
                  Next Day Plan
                </div>
                <p className="text-sm">{log.nextDayPlan}</p>
              </div>
            )}
          </div>
          
          <div className="space-y-3">
            {log.weatherConditions && (
              <div>
                <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                  <Cloud className="h-3 w-3" />
                  Weather Conditions
                </div>
                <p className="text-sm">{log.weatherConditions}</p>
              </div>
            )}
            
            {log.safetyIncidents && (
              <div>
                <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1 text-destructive">
                  <Shield className="h-3 w-3" />
                  Safety Incident
                </div>
                <p className="text-sm">{log.safetyNotes || "Safety incident reported"}</p>
              </div>
            )}
            
            <div>
              <div className="text-xs text-muted-foreground mb-1">Details</div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Job</span>
                  <span>{log.jobName || "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Supervisor</span>
                  <span>{supervisor ? `${supervisor.firstName} ${supervisor.lastName}` : "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Created By</span>
                  <span>{createdBy ? `${createdBy.firstName} ${createdBy.lastName}` : "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Workers on Site</span>
                  <span>{log.totalWorkersOnSite || 1}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Hours Worked</span>
                  <span>{log.hoursWorked ? `${log.hoursWorked}h` : "-"}</span>
                </div>
              </div>
            </div>
            
            {log.reviewedAt && (
              <div>
                <div className="text-xs text-muted-foreground mb-1">Review</div>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Reviewed By</span>
                    <span>{log.reviewedBy || "-"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Reviewed At</span>
                    <span>{formatDate(log.reviewedAt)}</span>
                  </div>
                  {log.reviewNotes && (
                    <div className="pt-1">
                      <span className="text-muted-foreground">Notes: </span>
                      <span>{log.reviewNotes}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        
        <Separator />
        
        <div>
          <div className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
            <Camera className="h-3 w-3" />
            Photos ({log.photos?.length || 0})
          </div>
          <PhotoGallery photos={log.photos || []} />
        </div>
        
        {log.status === "submitted" && (
          <>
            <Separator />
            <div className="flex justify-end">
              <Button 
                onClick={() => setReviewDialogOpen(true)}
                data-testid={`button-review-log-${log.id}`}
              >
                <Eye className="h-4 w-4 mr-2" />
                Review Log
              </Button>
            </div>
          </>
        )}
        
        <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Review Daily Log</DialogTitle>
              <DialogDescription>
                Mark this daily log as reviewed and add any notes.
              </DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <label className="text-sm font-medium mb-2 block">Review Notes (optional)</label>
              <Textarea
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Add any notes about this daily log..."
                className="resize-none"
                rows={3}
                data-testid="input-review-notes"
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setReviewDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleReviewSubmit} data-testid="button-confirm-review">
                <CheckCircle2 className="h-4 w-4 mr-2" />
                Mark as Reviewed
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

export default function DailyLogsPage() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("__all__");
  const [jobFilter, setJobFilter] = useState<string>("__all__");
  const [expandedLogId, setExpandedLogId] = useState<number | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  
  const form = useForm<CreateDailyLogFormValues>({
    resolver: zodResolver(createDailyLogSchema),
    defaultValues: {
      jobId: "",
      date: new Date(),
      workPerformed: "",
      materialsUsed: "",
      issuesEncountered: "",
      weatherConditions: "",
      hoursWorked: undefined,
      totalWorkersOnSite: 1,
    },
  });
  
  const { data: dailyLogs, isLoading } = useQuery<DailyLogWithPhotos[]>({
    queryKey: ["/api/daily-logs"],
  });
  
  const { data: jobs, isLoading: isLoadingJobs } = useQuery<{ id: string; name: string; number?: string; address?: string; status?: string }[]>({
    queryKey: ["/api/jobtread/jobs"],
  });
  
  const { data: employees } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });
  
  const createMutation = useMutation({
    mutationFn: async (data: CreateDailyLogFormValues) => {
      const selectedJob = jobs?.find(j => j.id === data.jobId);
      const payload = {
        jobId: data.jobId,
        jobName: selectedJob?.name || "",
        date: data.date.toISOString(),
        workPerformed: data.workPerformed,
        materialsUsed: data.materialsUsed || null,
        issuesEncountered: data.issuesEncountered || null,
        weatherConditions: data.weatherConditions || null,
        hoursWorked: data.hoursWorked || null,
        totalWorkersOnSite: data.totalWorkersOnSite || 1,
        supervisorId: 1,
        createdById: 1,
        status: "draft",
      };
      const response = await apiRequest("POST", "/api/daily-logs", payload);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/daily-logs"] });
      toast({
        title: "Log created",
        description: "Your daily log has been created successfully.",
      });
      setCreateDialogOpen(false);
      form.reset();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create daily log.",
        variant: "destructive",
      });
    },
  });
  
  const onSubmitCreate = (data: CreateDailyLogFormValues) => {
    createMutation.mutate(data);
  };
  
  const reviewMutation = useMutation({
    mutationFn: async ({ id, notes }: { id: number; notes: string }) => {
      const response = await apiRequest("POST", `/api/daily-logs/${id}/review`, { reviewNotes: notes });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/daily-logs"] });
      toast({
        title: "Log reviewed",
        description: "The daily log has been marked as reviewed.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to review log.",
        variant: "destructive",
      });
    },
  });
  
  const handleReview = (logId: number, notes: string) => {
    reviewMutation.mutate({ id: logId, notes });
  };
  
  const filteredLogs = useMemo(() => {
    if (!dailyLogs) return [];
    
    return dailyLogs.filter(log => {
      if (statusFilter !== "__all__" && log.status !== statusFilter) return false;
      if (jobFilter !== "__all__" && log.jobId !== jobFilter) return false;
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const matchesWork = log.workPerformed?.toLowerCase().includes(query);
        const matchesJob = log.jobName?.toLowerCase().includes(query);
        const matchesMaterials = log.materialsUsed?.toLowerCase().includes(query);
        if (!matchesWork && !matchesJob && !matchesMaterials) return false;
      }
      return true;
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [dailyLogs, statusFilter, jobFilter, searchQuery]);
  
  const stats = useMemo(() => {
    if (!dailyLogs) return { total: 0, pendingReview: 0, today: 0 };
    
    const todayStart = startOfDay(new Date());
    
    return {
      total: dailyLogs.length,
      pendingReview: dailyLogs.filter(d => d.status === "submitted").length,
      today: dailyLogs.filter(d => {
        const logDate = startOfDay(new Date(d.date));
        return logDate.getTime() === todayStart.getTime();
      }).length,
    };
  }, [dailyLogs]);
  
  const uniqueJobs = useMemo(() => {
    if (!dailyLogs) return [];
    const jobMap = new Map<string, string>();
    dailyLogs.forEach(d => {
      if (d.jobId && d.jobName) {
        jobMap.set(d.jobId, d.jobName);
      }
    });
    return Array.from(jobMap.entries()).map(([id, name]) => ({ id, name }));
  }, [dailyLogs]);
  
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Daily Logs</h1>
          <p className="text-muted-foreground">View and review daily work logs</p>
        </div>
        <Button data-testid="button-create-log" onClick={() => setCreateDialogOpen(true)}>
          <FileText className="h-4 w-4 mr-2" />
          Create Log
        </Button>
      </div>
      
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">Total Logs</p>
                <p className="text-2xl font-semibold" data-testid="stat-total">{stats.total}</p>
              </div>
              <FileText className="h-5 w-5 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">Pending Review</p>
                <p className="text-2xl font-semibold text-amber-600 dark:text-amber-500" data-testid="stat-pending">{stats.pendingReview}</p>
              </div>
              <Clock className="h-5 w-5 text-amber-600 dark:text-amber-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">Logs Today</p>
                <p className="text-2xl font-semibold" data-testid="stat-today">{stats.today}</p>
              </div>
              <CalendarIcon className="h-5 w-5 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
      </div>
      
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search logs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-search-logs"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-[160px]" data-testid="select-status-filter">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Status</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="submitted">Pending Review</SelectItem>
                <SelectItem value="reviewed">Reviewed</SelectItem>
              </SelectContent>
            </Select>
            <Select value={jobFilter} onValueChange={setJobFilter}>
              <SelectTrigger className="w-full sm:w-[200px]" data-testid="select-job-filter">
                <SelectValue placeholder="All Jobs" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Jobs</SelectItem>
                {uniqueJobs.map(job => (
                  <SelectItem key={job.id} value={job.id}>
                    {job.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>
      
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="space-y-3">
                  <Skeleton className="h-5 w-1/3" />
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredLogs.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <h3 className="font-medium mb-2">No daily logs found</h3>
            <p className="text-sm text-muted-foreground mb-4">
              {searchQuery || statusFilter !== "__all__" || jobFilter !== "__all__"
                ? "No logs match your filters."
                : "No daily logs have been created yet."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredLogs.map(log => (
            <div key={log.id}>
              <DailyLogCard
                log={log}
                employees={employees || []}
                isExpanded={expandedLogId === log.id}
                onToggle={() => setExpandedLogId(expandedLogId === log.id ? null : log.id)}
              />
              {expandedLogId === log.id && (
                <DailyLogDetailPanel
                  log={log}
                  employees={employees || []}
                  onClose={() => setExpandedLogId(null)}
                  onReview={(notes) => handleReview(log.id, notes)}
                />
              )}
            </div>
          ))}
        </div>
      )}
      
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Daily Log</DialogTitle>
            <DialogDescription>
              Record the work performed today for a job site.
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmitCreate)} className="space-y-4">
              <FormField
                control={form.control}
                name="jobId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Job</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-job">
                          <SelectValue placeholder="Select a job" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {isLoadingJobs ? (
                          <div className="p-2 text-sm text-muted-foreground text-center">Loading jobs...</div>
                        ) : !jobs || jobs.length === 0 ? (
                          <div className="p-2 text-sm text-muted-foreground text-center">No jobs available</div>
                        ) : (
                          jobs.map(job => (
                            <SelectItem key={job.id} value={job.id} data-testid={`select-job-option-${job.id}`}>
                              {job.name}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Date</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full pl-3 text-left font-normal",
                              !field.value && "text-muted-foreground"
                            )}
                            data-testid="input-date"
                          >
                            {field.value ? (
                              format(field.value, "PPP")
                            ) : (
                              <span>Pick a date</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <CalendarPicker
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                          disabled={(date) =>
                            date > new Date() || date < new Date("1900-01-01")
                          }
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="workPerformed"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Work Performed</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Describe the work performed today..."
                        className="resize-none"
                        rows={3}
                        {...field}
                        data-testid="input-work-performed"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="materialsUsed"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Materials Used (Optional)</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="List materials used..."
                          className="resize-none"
                          rows={2}
                          {...field}
                          data-testid="input-materials-used"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="issuesEncountered"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Issues Encountered (Optional)</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Any issues or problems..."
                          className="resize-none"
                          rows={2}
                          {...field}
                          data-testid="input-issues-encountered"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="weatherConditions"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Weather (Optional)</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || ""}>
                        <FormControl>
                          <SelectTrigger data-testid="select-weather">
                            <SelectValue placeholder="Select weather" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="sunny">Sunny</SelectItem>
                          <SelectItem value="cloudy">Cloudy</SelectItem>
                          <SelectItem value="overcast">Overcast</SelectItem>
                          <SelectItem value="light_rain">Light Rain</SelectItem>
                          <SelectItem value="heavy_rain">Heavy Rain</SelectItem>
                          <SelectItem value="windy">Windy</SelectItem>
                          <SelectItem value="hot">Hot</SelectItem>
                          <SelectItem value="cold">Cold</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="hoursWorked"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Hours Worked</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.5"
                          min="0"
                          max="24"
                          placeholder="8"
                          {...field}
                          value={field.value ?? ""}
                          data-testid="input-hours-worked"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="totalWorkersOnSite"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Workers on Site</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min="1"
                          max="100"
                          placeholder="1"
                          {...field}
                          value={field.value ?? 1}
                          data-testid="input-workers-on-site"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <div className="border rounded-md p-4 bg-muted/30">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Camera className="h-4 w-4" />
                  <span>Photos can be added after creating the log</span>
                </div>
              </div>
              
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setCreateDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending} data-testid="button-submit-log">
                  {createMutation.isPending ? (
                    <>
                      <Clock className="h-4 w-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4 mr-2" />
                      Create Log
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
