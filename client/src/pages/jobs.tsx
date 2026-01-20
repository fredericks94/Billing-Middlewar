import { useState, useMemo, useCallback, memo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  Briefcase, 
  Star,
  Search,
  MapPin,
  Building2,
  RefreshCw,
  Eye,
  EyeOff,
  Plus,
  ArrowRight,
  LayoutGrid,
  List,
  GripVertical,
  X,
  ExternalLink,
  Clock,
  DollarSign,
  FileText,
  UserPlus,
  Upload,
  Trash2,
  Loader2
} from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { JobtreadJob, FavoriteJob, Contact, BusinessSettings } from "@shared/schema";
import { SCOPE_TYPES } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";
import { ImportWizard } from "@/components/import-wizard";
import { useViewAsRole } from "@/contexts/view-as-role-context";
import { Checkbox } from "@/components/ui/checkbox";

const CONSTRUCTION_STATUSES = [
  { key: "Lead", label: "Lead", color: "red", description: "New lead/inquiry" },
  { key: "Estimating", label: "Estimating", color: "orange", description: "In estimation phase" },
  { key: "Needs Estimate", label: "Needs Estimate", color: "amber", description: "Requires pricing" },
  { key: "Quoted", label: "Quoted", color: "yellow", description: "Quote sent to customer" },
  { key: "Sold", label: "Sold", color: "green", description: "Job won, ready to schedule" },
  { key: "Complete", label: "Complete", color: "cyan", description: "Job finished" },
  { key: "Declined", label: "Declined", color: "slate", description: "Customer declined quote" },
  { key: "Did Not Win", label: "Did Not Win", color: "stone", description: "Lost to competitor" },
] as const;

// Statuses considered "closed" for filtering purposes
const CLOSED_STATUSES = ["Complete", "Declined", "Did Not Win"];

const JOB_TYPES = [
  { value: "domestic", label: "Domestic" },
  { value: "commercial", label: "Commercial" },
  { value: "maintenance", label: "Maintenance" },
  { value: "venetian_microcement", label: "Venetian / Microcement" },
] as const;

const STATUS_MAP: Record<string, string> = {
  "created": "Lead",
  "pending": "Estimating",
  "approved": "Sold",
  "closed": "Complete",
  "completed": "Complete",
  "complete": "Complete",
  "declined": "Declined",
  "lost": "Did Not Win",
  "did_not_win": "Did Not Win",
};

type StatusKey = typeof CONSTRUCTION_STATUSES[number]["key"];

function getStatusColor(status: string | null): string {
  const statusConfig = CONSTRUCTION_STATUSES.find(s => s.key.toLowerCase() === status?.toLowerCase());
  return statusConfig?.color || "gray";
}

function getStatusBorderClass(status: string | null): string {
  const color = getStatusColor(status);
  const colorMap: Record<string, string> = {
    red: "border-l-red-500",
    orange: "border-l-orange-500",
    amber: "border-l-amber-500",
    yellow: "border-l-yellow-500",
    green: "border-l-green-500",
    cyan: "border-l-cyan-500",
    gray: "border-l-gray-500",
    slate: "border-l-slate-500",
    stone: "border-l-stone-500",
  };
  return colorMap[color] || "border-l-gray-500";
}

function getStatusBadgeClass(status: string | null): string {
  const color = getStatusColor(status);
  const colorMap: Record<string, string> = {
    red: "jt-badge-error",
    orange: "jt-badge-warning",
    amber: "jt-badge-warning",
    yellow: "jt-badge-info",
    green: "jt-badge-success",
    cyan: "jt-badge-teal",
    gray: "jt-badge-neutral",
    slate: "jt-badge-neutral",
    stone: "jt-badge-neutral",
  };
  return colorMap[color] || "jt-badge-neutral";
}

function getColumnHeaderClass(color: string): string {
  const colorMap: Record<string, string> = {
    red: "bg-red-500/10 border-red-500/30",
    orange: "bg-orange-500/10 border-orange-500/30",
    amber: "bg-amber-500/10 border-amber-500/30",
    yellow: "bg-yellow-500/10 border-yellow-500/30",
    green: "bg-green-500/10 border-green-500/30",
    cyan: "bg-cyan-500/10 border-cyan-500/30",
    gray: "bg-gray-500/10 border-gray-500/30",
    slate: "bg-slate-500/10 border-slate-500/30",
    stone: "bg-stone-500/10 border-stone-500/30",
  };
  return colorMap[color] || "bg-gray-500/10 border-gray-500/30";
}

function getColumnCountClass(color: string): string {
  const colorMap: Record<string, string> = {
    red: "bg-red-500 text-white",
    orange: "bg-orange-500 text-white",
    amber: "bg-amber-500 text-white",
    yellow: "bg-yellow-500 text-black",
    green: "bg-green-500 text-white",
    cyan: "bg-cyan-500 text-white",
    gray: "bg-gray-500 text-white",
    slate: "bg-slate-500 text-white",
    stone: "bg-stone-500 text-white",
  };
  return colorMap[color] || "bg-gray-500 text-white";
}

function mapJobStatus(status: string | null): string {
  if (!status) return "Estimating";
  const lowerStatus = status.toLowerCase();
  if (STATUS_MAP[lowerStatus]) {
    return STATUS_MAP[lowerStatus];
  }
  const matchedStatus = CONSTRUCTION_STATUSES.find(
    s => s.key.toLowerCase() === lowerStatus
  );
  return matchedStatus ? matchedStatus.key : "Estimating";
}

interface JobCardProps {
  job: JobtreadJob;
  isFavorite: boolean;
  onToggleFavorite: (jobId: string) => void;
  isTogglingFavorite: boolean;
  onNavigate: (jobId: string) => void;
  onDragStart: (e: React.DragEvent, job: JobtreadJob) => void;
  index: number;
}

const JobCard = memo(function JobCard({ job, isFavorite, onToggleFavorite, isTogglingFavorite, onNavigate, onDragStart, index }: JobCardProps) {
  const { user } = useAuth();
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.3 }}
      draggable
      onDragStart={(e) => onDragStart(e as unknown as React.DragEvent, job)}
      onClick={() => onNavigate(job.jobtreadId)}
      className={`group cursor-pointer premium-card p-3 border-l-4 ${getStatusBorderClass(job.status)}`}
      data-testid={`job-card-${job.id}`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <GripVertical className="h-4 w-4 text-muted-foreground/50 flex-shrink-0 cursor-grab" />
          <span className="text-xs font-medium text-muted-foreground" data-testid={`kanban-job-number-${job.jobtreadId}`}>
            {job.number || "No #"}
          </span>
        </div>
        <Button
          size="icon"
          variant="ghost"
          className="h-6 w-6 flex-shrink-0"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(job.jobtreadId);
          }}
          disabled={isTogglingFavorite || !user}
          title={isFavorite ? "Remove from favorites" : "Add to favorites"}
          data-testid={`kanban-favorite-${job.jobtreadId}`}
        >
          <Star className={`h-3 w-3 transition-all duration-200 ${isFavorite ? 'fill-yellow-500 text-yellow-500' : 'text-muted-foreground'}`} />
        </Button>
      </div>
      
      <h4 className="font-medium text-sm mb-1 line-clamp-2" data-testid={`kanban-job-name-${job.jobtreadId}`}>
        {job.name}
      </h4>
      
      {job.customerName && (
        <p className="text-xs text-muted-foreground mb-1 truncate" data-testid={`kanban-customer-${job.jobtreadId}`}>
          {job.customerName}
        </p>
      )}
      
      {job.address && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3 w-3 flex-shrink-0" />
          <span className="truncate" data-testid={`kanban-address-${job.jobtreadId}`}>
            {job.address}
          </span>
        </div>
      )}
    </motion.div>
  );
});

interface KanbanColumnProps {
  status: typeof CONSTRUCTION_STATUSES[number];
  jobs: JobtreadJob[];
  favoriteJobIds: Set<string>;
  onToggleFavorite: (jobId: string) => void;
  isTogglingFavorite: boolean;
  onNavigate: (jobId: string) => void;
  onDragStart: (e: React.DragEvent, job: JobtreadJob) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent, status: string) => void;
  isDragOver: boolean;
}

const KanbanColumn = memo(function KanbanColumn({ 
  status, 
  jobs, 
  favoriteJobIds, 
  onToggleFavorite, 
  isTogglingFavorite, 
  onNavigate,
  onDragStart,
  onDragOver,
  onDrop,
  isDragOver
}: KanbanColumnProps) {
  return (
    <div 
      className={`flex-shrink-0 w-72 h-full flex flex-col rounded-lg border bg-muted/30 shadow-premium transition-all duration-200 ${isDragOver ? 'ring-2 ring-primary bg-primary/5' : ''}`}
      onDragOver={onDragOver}
      onDrop={(e) => onDrop(e, status.key)}
      data-testid={`kanban-column-${status.key.replace(/\s+/g, '-').toLowerCase()}`}
    >
      <div className={`p-3 rounded-t-lg border-b glass-panel flex-shrink-0 ${getColumnHeaderClass(status.color)}`}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold text-sm">{status.label}</h3>
          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${getColumnCountClass(status.color)}`} data-testid={`column-count-${status.key.replace(/\s+/g, '-').toLowerCase()}`}>
            {jobs.length}
          </span>
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">{status.description}</p>
      </div>
      
      <ScrollArea className="flex-1 min-h-0">
        <div className="space-y-2 p-2 min-h-[200px]">
          {jobs.length === 0 ? (
            <div className="flex items-center justify-center h-32 text-xs text-muted-foreground">
              No jobs in this stage
            </div>
          ) : (
            jobs.map((job, index) => (
              <JobCard
                key={job.jobtreadId}
                job={job}
                isFavorite={favoriteJobIds.has(job.jobtreadId)}
                onToggleFavorite={onToggleFavorite}
                isTogglingFavorite={isTogglingFavorite}
                onNavigate={onNavigate}
                onDragStart={onDragStart}
                index={index}
              />
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
});

export default function JobsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { viewAsRole } = useViewAsRole();
  const [, navigate] = useLocation();
  
  const canManageJobs = viewAsRole !== "field_worker";
  
  const [viewMode, setViewMode] = useState<"board" | "list">("board");
  const [searchQuery, setSearchQuery] = useState("");
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [hideClosedJobs, setHideClosedJobs] = useState(false);
  const [draggedJob, setDraggedJob] = useState<JobtreadJob | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  
  const [showAddJobDialog, setShowAddJobDialog] = useState(false);
  const [newJobName, setNewJobName] = useState("");
  const [newJobCustomer, setNewJobCustomer] = useState("");
  const [newJobCustomerId, setNewJobCustomerId] = useState<string>("");
  const [showNewCustomerInput, setShowNewCustomerInput] = useState(false);
  const [customerPopoverOpen, setCustomerPopoverOpen] = useState(false);
  const [newJobAddress, setNewJobAddress] = useState("");
  const [newJobType, setNewJobType] = useState<string>("");
  const [newJobScopeSelections, setNewJobScopeSelections] = useState<string[]>([]);
  const [previewJobId, setPreviewJobId] = useState<string | null>(null);
  const [showImportWizard, setShowImportWizard] = useState(false);
  const [deletingJob, setDeletingJob] = useState<JobtreadJob | null>(null);
  
  // Bulk selection state
  const [selectedJobs, setSelectedJobs] = useState<Set<string>>(new Set());
  const [bulkStatusDialogOpen, setBulkStatusDialogOpen] = useState(false);
  const [bulkNewStatus, setBulkNewStatus] = useState<string>("");

  // Check if user is admin or director for delete permissions
  const canDeleteJobs = viewAsRole === "admin" || viewAsRole === "director";

  const { data: jobs, isLoading: jobsLoading } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });

  const { data: favorites, isLoading: favoritesLoading } = useQuery<FavoriteJob[]>({
    queryKey: ["/api/jobs/favorites"],
    enabled: !!user,
  });

  const { data: contacts = [] } = useQuery<Contact[]>({
    queryKey: ["/api/contacts"],
  });
  
  // Sort contacts alphabetically by company/name
  const sortedContacts = useMemo(() => {
    return [...contacts].sort((a, b) => {
      const nameA = (a.company || a.name || '').toLowerCase();
      const nameB = (b.company || b.name || '').toLowerCase();
      return nameA.localeCompare(nameB);
    });
  }, [contacts]);

  const { data: businessSettings } = useQuery<BusinessSettings>({
    queryKey: ["/api/business-settings"],
  });

  // Get available scope types based on business settings (or show all if not configured)
  const availableScopeTypes = businessSettings?.scopeFocus?.length
    ? SCOPE_TYPES.filter(scope => businessSettings.scopeFocus?.includes(scope.value))
    : SCOPE_TYPES;

  const syncMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/scheduler/sync-jobtread");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-jobs"] });
      toast({
        title: "Sync Started",
        description: "Data is being synced.",
      });
    },
    onError: (error) => {
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync data.",
        variant: "destructive",
      });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ jobId, status }: { jobId: string; status: string }) => {
      const res = await apiRequest("PATCH", `/api/jobtread/jobs/${encodeURIComponent(jobId)}/status`, { status });
      return res.json();
    },
    onMutate: async ({ jobId, status }) => {
      await queryClient.cancelQueries({ queryKey: ["/api/jobtread/cached-jobs"] });
      const previousJobs = queryClient.getQueryData<JobtreadJob[]>(["/api/jobtread/cached-jobs"]);
      if (previousJobs) {
        queryClient.setQueryData<JobtreadJob[]>(
          ["/api/jobtread/cached-jobs"],
          previousJobs.map(job => 
            job.jobtreadId === jobId ? { ...job, status } : job
          )
        );
      }
      return { previousJobs };
    },
    onSuccess: (updatedJob) => {
      queryClient.setQueryData<JobtreadJob[]>(["/api/jobtread/cached-jobs"], (oldJobs) => {
        if (!oldJobs) return oldJobs;
        return oldJobs.map(job => 
          job.jobtreadId === updatedJob.jobtreadId ? { ...updatedJob } : job
        );
      });
      toast({
        title: "Status Updated",
        description: `Job moved to ${updatedJob.status}.`,
      });
    },
    onError: (error, _variables, context) => {
      if (context?.previousJobs) {
        queryClient.setQueryData(["/api/jobtread/cached-jobs"], context.previousJobs);
      }
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update job status.",
        variant: "destructive",
      });
    },
  });

  const addFavoriteMutation = useMutation({
    mutationFn: async (jobId: string) => {
      const res = await apiRequest("POST", `/api/jobs/${encodeURIComponent(jobId)}/favorite`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs/favorites"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add favorite.",
        variant: "destructive",
      });
    },
  });

  const removeFavoriteMutation = useMutation({
    mutationFn: async (jobId: string) => {
      const res = await apiRequest("DELETE", `/api/jobs/${encodeURIComponent(jobId)}/favorite`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs/favorites"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to remove favorite.",
        variant: "destructive",
      });
    },
  });

  const createJobMutation = useMutation({
    mutationFn: async (data: { name: string; customerName: string; address: string; jobType?: string; scopeSelections?: string[] }) => {
      const res = await apiRequest("POST", "/api/jobs", data);
      return res.json();
    },
    onSuccess: (newJob: JobtreadJob) => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-jobs"] });
      setShowAddJobDialog(false);
      setNewJobName("");
      setNewJobCustomer("");
      setNewJobCustomerId("");
      setNewJobType("");
      setNewJobScopeSelections([]);
      setShowNewCustomerInput(false);
      setNewJobAddress("");
      toast({
        title: "Job Created",
        description: `${newJob.name} has been created successfully.`,
      });
      navigate(`/jobs/${newJob.jobtreadId}`);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create job.",
        variant: "destructive",
      });
    },
  });

  const deleteJobMutation = useMutation({
    mutationFn: async (jobId: string) => {
      await apiRequest("DELETE", `/api/jobs/${encodeURIComponent(jobId)}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-jobs"] });
      setDeletingJob(null);
      toast({
        title: "Job Deleted",
        description: "The job has been permanently deleted.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete job.",
        variant: "destructive",
      });
    },
  });

  // Bulk status update mutation
  const bulkUpdateStatusMutation = useMutation({
    mutationFn: async ({ jobIds, status }: { jobIds: string[]; status: string }) => {
      const results = await Promise.allSettled(
        jobIds.map(jobId => 
          apiRequest("PATCH", `/api/jobtread/jobs/${encodeURIComponent(jobId)}/status`, { status })
        )
      );
      const successCount = results.filter(r => r.status === "fulfilled").length;
      return { successCount, total: jobIds.length };
    },
    onSuccess: ({ successCount, total }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-jobs"] });
      setSelectedJobs(new Set());
      setBulkStatusDialogOpen(false);
      setBulkNewStatus("");
      toast({
        title: "Status Updated",
        description: `Updated ${successCount} of ${total} jobs.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update some jobs.",
        variant: "destructive",
      });
    },
  });

  const handleCreateJob = () => {
    if (!newJobName.trim()) {
      toast({
        title: "Error",
        description: "Job name is required.",
        variant: "destructive",
      });
      return;
    }
    
    let customerName = "";
    if (showNewCustomerInput) {
      customerName = newJobCustomer.trim();
    } else if (newJobCustomerId) {
      const selectedContact = contacts.find(c => String(c.id) === newJobCustomerId);
      // Use company name if available, otherwise use contact name
      customerName = selectedContact?.company || selectedContact?.name || "";
    }
    
    createJobMutation.mutate({
      name: newJobName.trim(),
      customerName,
      address: newJobAddress.trim(),
      jobType: newJobType || undefined,
      scopeSelections: newJobScopeSelections.length > 0 ? newJobScopeSelections : undefined,
    });
  };

  const toggleScopeSelection = (value: string) => {
    setNewJobScopeSelections(prev => 
      prev.includes(value) 
        ? prev.filter(v => v !== value)
        : [...prev, value]
    );
  };
  
  const handleCustomerSelect = (value: string) => {
    if (value === "__new__") {
      setShowNewCustomerInput(true);
      setNewJobCustomerId("");
    } else {
      setShowNewCustomerInput(false);
      setNewJobCustomerId(value);
      setNewJobCustomer("");
    }
  };

  const favoriteJobIds = useMemo(() => {
    return new Set(favorites?.map(f => f.jobId) || []);
  }, [favorites]);

  const filteredJobs = useMemo(() => {
    if (!jobs) return [];
    
    let filtered = jobs;

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(job => 
        job.name.toLowerCase().includes(query) ||
        job.number?.toLowerCase().includes(query) ||
        job.customerName?.toLowerCase().includes(query) ||
        job.address?.toLowerCase().includes(query)
      );
    }

    if (showFavoritesOnly) {
      filtered = filtered.filter(job => favoriteJobIds.has(job.jobtreadId));
    }

    if (hideClosedJobs) {
      filtered = filtered.filter(job => {
        const mappedStatus = mapJobStatus(job.status);
        return !CLOSED_STATUSES.includes(mappedStatus);
      });
    }

    return filtered.sort((a, b) => {
      const aIsFavorite = favoriteJobIds.has(a.jobtreadId);
      const bIsFavorite = favoriteJobIds.has(b.jobtreadId);
      if (aIsFavorite && !bIsFavorite) return -1;
      if (!aIsFavorite && bIsFavorite) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [jobs, searchQuery, showFavoritesOnly, hideClosedJobs, favoriteJobIds]);

  // Bulk selection helpers (must come after filteredJobs is defined)
  const toggleJobSelection = useCallback((jobId: string) => {
    setSelectedJobs(prev => {
      const next = new Set(prev);
      if (next.has(jobId)) {
        next.delete(jobId);
      } else {
        next.add(jobId);
      }
      return next;
    });
  }, []);

  const selectAllJobs = useCallback(() => {
    if (!filteredJobs) return;
    setSelectedJobs(new Set(filteredJobs.map(j => j.jobtreadId)));
  }, [filteredJobs]);

  const clearSelection = useCallback(() => {
    setSelectedJobs(new Set());
  }, []);

  const isAllSelected = useMemo(() => {
    if (!filteredJobs || filteredJobs.length === 0) return false;
    return filteredJobs.every(j => selectedJobs.has(j.jobtreadId));
  }, [filteredJobs, selectedJobs]);

  const jobsByStatus = useMemo(() => {
    const statusMap: Record<string, JobtreadJob[]> = {};
    CONSTRUCTION_STATUSES.forEach(status => {
      statusMap[status.key] = [];
    });
    
    filteredJobs.forEach(job => {
      const statusKey = mapJobStatus(job.status);
      if (statusMap[statusKey]) {
        statusMap[statusKey].push(job);
      }
    });
    
    return statusMap;
  }, [filteredJobs]);

  const toggleFavorite = useCallback((jobId: string) => {
    if (favoriteJobIds.has(jobId)) {
      removeFavoriteMutation.mutate(jobId);
    } else {
      addFavoriteMutation.mutate(jobId);
    }
  }, [favoriteJobIds, addFavoriteMutation, removeFavoriteMutation]);

  const previewJob = useMemo(() => {
    if (!previewJobId || !jobs) return null;
    return jobs.find(j => j.jobtreadId === previewJobId) || null;
  }, [previewJobId, jobs]);

  const handleNavigate = useCallback((jobId: string) => {
    navigate(`/jobs/${jobId}`);
  }, [navigate]);

  const handleDragStart = useCallback((e: React.DragEvent, job: JobtreadJob) => {
    setDraggedJob(job);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", job.jobtreadId);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const handleDragEnter = useCallback((status: string) => {
    setDragOverColumn(status);
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragOverColumn(null);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent, targetStatus: string) => {
    e.preventDefault();
    setDragOverColumn(null);
    
    const currentDraggedJob = draggedJob;
    if (!currentDraggedJob) {
      return;
    }
    
    if (currentDraggedJob.status !== targetStatus) {
      updateStatusMutation.mutate({ jobId: currentDraggedJob.jobtreadId, status: targetStatus });
    }
    setDraggedJob(null);
  }, [draggedJob, updateStatusMutation]);

  const isLoading = jobsLoading || favoritesLoading;
  const isTogglingFavorite = addFavoriteMutation.isPending || removeFavoriteMutation.isPending;

  const totalJobs = jobs?.length || 0;
  const activeJobs = jobs?.filter(j => {
    const status = j.status?.toLowerCase();
    return status !== "completed" && status !== "closed";
  }).length || 0;
  const favoritesCount = favoriteJobIds.size;

  const clearFilters = () => {
    setSearchQuery("");
    setShowFavoritesOnly(false);
    setHideClosedJobs(false);
  };

  const hasFilters = searchQuery || showFavoritesOnly || hideClosedJobs;

  return (
    <div className="h-full flex flex-col bg-background overflow-hidden">
      {/* Clean header */}
      <div className="border-b bg-card/50 backdrop-blur-sm flex-shrink-0">
        <div className="flex items-center justify-between px-6 py-4">
          <div className="flex items-center gap-6">
            <h1 className="text-xl font-semibold" data-testid="text-page-title">Jobs</h1>
            <div className="flex items-center gap-1 bg-muted/50 rounded-lg p-1">
              <button
                onClick={() => setViewMode("board")}
                className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${viewMode === "board" ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                data-testid="button-view-board"
              >
                <LayoutGrid className="h-4 w-4 inline mr-1.5" />
                Board
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${viewMode === "list" ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                data-testid="button-view-list"
              >
                <List className="h-4 w-4 inline mr-1.5" />
                List
              </button>
            </div>
          </div>
          
          {canManageJobs && (
            <div className="flex items-center gap-2">
              <Button 
                variant="outline"
                size="sm"
                onClick={() => syncMutation.mutate()}
                disabled={syncMutation.isPending}
                data-testid="button-sync-data"
              >
                <RefreshCw className={`h-4 w-4 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
              </Button>
              <Button 
                variant="outline"
                size="sm"
                onClick={() => setShowImportWizard(true)}
                data-testid="button-import-jobs"
              >
                <Upload className="h-4 w-4 mr-1.5" />
                Import
              </Button>
              <Button 
                size="sm"
                onClick={() => setShowAddJobDialog(true)}
                data-testid="button-new-job"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                New Job
              </Button>
            </div>
          )}
        </div>
        
        {/* Search and filters bar */}
        <div className="flex items-center gap-4 px-6 pb-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search jobs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 bg-muted/50 border-0"
              data-testid="input-search-jobs"
            />
          </div>
          
          <button
            onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
            className={`flex items-center gap-2 px-3 py-1.5 text-sm rounded-md transition-colors ${showFavoritesOnly ? "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400" : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}
            data-testid="toggle-favorites-only"
          >
            <Star className={`h-4 w-4 ${showFavoritesOnly ? "fill-current" : ""}`} />
            Favorites
          </button>

          <button
            onClick={() => setHideClosedJobs(!hideClosedJobs)}
            className={`flex items-center gap-2 px-3 py-1.5 text-sm rounded-md transition-colors ${hideClosedJobs ? "bg-slate-500/10 text-slate-600 dark:text-slate-400" : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}
            data-testid="toggle-hide-closed"
          >
            {hideClosedJobs ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {hideClosedJobs ? "Showing Active" : "Hide Closed"}
          </button>

          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground" data-testid="button-clear-filters">
              <X className="h-4 w-4 mr-1" />
              Clear
            </Button>
          )}
          
          <div className="ml-auto flex items-center gap-4 text-sm text-muted-foreground">
            <span data-testid="text-total-jobs">{totalJobs} jobs</span>
            <span className="text-green-600 dark:text-green-400" data-testid="text-active-jobs">{activeJobs} active</span>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-hidden p-6">
        <div className="h-full">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
                <Briefcase className="h-8 w-8 text-muted-foreground" />
              </div>
              <h2 className="text-xl font-semibold mb-2" data-testid="text-empty-title">
                {hasFilters ? "No matching jobs" : "No jobs found"}
              </h2>
              <p className="text-muted-foreground max-w-md mb-4" data-testid="text-empty-description">
                {hasFilters 
                  ? "Try adjusting your search or filters." 
                  : "Click Sync to sync jobs or create a new job."
                }
              </p>
              {hasFilters && (
                <Button variant="outline" onClick={clearFilters} data-testid="button-clear-filters-empty">
                  Clear filters
                </Button>
              )}
            </div>
          ) : viewMode === "board" ? (
            <div className="h-full overflow-x-auto overflow-y-auto">
              <div 
                className="flex gap-4 h-full min-w-max pb-4"
                onDragLeave={handleDragLeave}
              >
                {CONSTRUCTION_STATUSES.map((status) => (
                  <div
                    key={status.key}
                    onDragEnter={() => handleDragEnter(status.key)}
                    className="h-full min-h-[600px]"
                  >
                    <KanbanColumn
                      status={status}
                      jobs={jobsByStatus[status.key] || []}
                      favoriteJobIds={favoriteJobIds}
                      onToggleFavorite={toggleFavorite}
                      isTogglingFavorite={isTogglingFavorite}
                      onNavigate={handleNavigate}
                      onDragStart={handleDragStart}
                      onDragOver={handleDragOver}
                      onDrop={handleDrop}
                      isDragOver={dragOverColumn === status.key}
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              {/* Bulk Actions Bar */}
              {selectedJobs.size > 0 && (
                <div className="flex items-center gap-4 p-3 bg-primary/10 border-b" data-testid="bulk-actions-bar">
                  <span className="text-sm font-medium">{selectedJobs.size} job{selectedJobs.size !== 1 ? 's' : ''} selected</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setBulkStatusDialogOpen(true)}
                    data-testid="button-bulk-status"
                  >
                    Change Status
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={clearSelection}
                    data-testid="button-clear-selection"
                  >
                    <X className="h-4 w-4 mr-1" />
                    Clear
                  </Button>
                </div>
              )}
              <Table>
                <TableHeader>
                  <TableRow className="jt-table-header">
                    <TableHead className="w-10">
                      <Checkbox
                        checked={isAllSelected && filteredJobs.length > 0}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            selectAllJobs();
                          } else {
                            clearSelection();
                          }
                        }}
                        data-testid="checkbox-select-all"
                      />
                    </TableHead>
                    <TableHead className="w-12"></TableHead>
                    <TableHead className="font-semibold">Job Number</TableHead>
                    <TableHead className="font-semibold">Job Name</TableHead>
                    <TableHead className="font-semibold">Customer</TableHead>
                    <TableHead className="font-semibold">Status</TableHead>
                    <TableHead className="font-semibold">Address</TableHead>
                    <TableHead className="w-20 font-semibold">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredJobs.map((job) => {
                    const isFavorite = favoriteJobIds.has(job.jobtreadId);
                    const isSelected = selectedJobs.has(job.jobtreadId);

                    return (
                      <TableRow 
                        key={job.jobtreadId} 
                        className={`jt-data-row group cursor-pointer hover:bg-muted/50 transition-colors ${isSelected ? 'bg-primary/5' : ''}`}
                        data-testid={`row-job-${job.jobtreadId}`}
                        onClick={() => navigate(`/jobs/${job.jobtreadId}`)}
                      >
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleJobSelection(job.jobtreadId)}
                            data-testid={`checkbox-job-${job.jobtreadId}`}
                          />
                        </TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => toggleFavorite(job.jobtreadId)}
                            disabled={isTogglingFavorite || !user}
                            className="transition-all duration-200"
                            title={isFavorite ? "Remove from favorites" : "Add to favorites"}
                            data-testid={`button-favorite-${job.jobtreadId}`}
                          >
                            <Star className={`h-4 w-4 transition-all duration-200 ${isFavorite ? 'fill-yellow-500 text-yellow-500' : 'text-muted-foreground'}`} />
                          </Button>
                        </TableCell>
                        <TableCell className="font-medium" data-testid={`text-job-number-${job.jobtreadId}`}>
                          {job.number || "-"}
                        </TableCell>
                        <TableCell data-testid={`text-job-name-${job.jobtreadId}`}>
                          <span className="text-primary font-medium">{job.name}</span>
                        </TableCell>
                        <TableCell data-testid={`text-job-customer-${job.jobtreadId}`}>
                          {job.customerName || "-"}
                        </TableCell>
                        <TableCell>
                          {job.status ? (
                            <Badge 
                              variant="outline"
                              className={getStatusBadgeClass(job.status)}
                              data-testid={`badge-status-${job.jobtreadId}`}
                            >
                              {job.status}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {job.address ? (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground max-w-xs truncate">
                              <MapPin className="h-3 w-3 flex-shrink-0" />
                              <span className="truncate" data-testid={`text-job-address-${job.jobtreadId}`}>
                                {job.address}
                              </span>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={(e) => e.stopPropagation()}
                                  asChild
                                  data-testid={`button-view-${job.jobtreadId}`}
                                >
                                  <Link href={`/jobs/${job.jobtreadId}`}>
                                    <Eye className="h-4 w-4" />
                                  </Link>
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>View Job</TooltipContent>
                            </Tooltip>
                            {canDeleteJobs && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setDeletingJob(job);
                                    }}
                                    data-testid={`button-delete-${job.jobtreadId}`}
                                  >
                                    <Trash2 className="h-4 w-4 text-destructive" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Delete Job</TooltipContent>
                              </Tooltip>
                            )}
                            <ArrowRight className="h-4 w-4 text-primary opacity-0 group-hover:opacity-100 mr-2 group-hover:mr-0 group-hover:ml-1 transition-all duration-200" />
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </div>

      <Dialog open={showAddJobDialog} onOpenChange={setShowAddJobDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Job</DialogTitle>
            <DialogDescription>
              Enter the job details to create a new project.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="job-name">Job Name *</Label>
              <Input
                id="job-name"
                placeholder="e.g., 123 Main Street Renovation"
                value={newJobName}
                onChange={(e) => setNewJobName(e.target.value)}
                data-testid="input-new-job-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="customer-name">Customer</Label>
              {showNewCustomerInput ? (
                <div className="flex gap-2">
                  <Input
                    id="customer-name"
                    placeholder="Enter new customer name"
                    value={newJobCustomer}
                    onChange={(e) => setNewJobCustomer(e.target.value)}
                    data-testid="input-new-job-customer"
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setShowNewCustomerInput(false);
                      setNewJobCustomer("");
                    }}
                    data-testid="button-cancel-new-customer"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <Popover open={customerPopoverOpen} onOpenChange={setCustomerPopoverOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={customerPopoverOpen}
                      className="w-full justify-between font-normal"
                      data-testid="select-job-customer"
                    >
                      {newJobCustomerId ? (
                        <div className="flex items-center gap-2 truncate">
                          <Building2 className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                          <span className="truncate">
                            {(() => {
                              const contact = contacts.find(c => String(c.id) === newJobCustomerId);
                              if (!contact) return "Select a customer";
                              return contact.company || contact.name;
                            })()}
                          </span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">Select a customer</span>
                      )}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                    <Command>
                      <CommandInput placeholder="Search customers..." data-testid="input-search-customer" />
                      <CommandList>
                        <CommandEmpty>No customer found.</CommandEmpty>
                        <CommandGroup>
                          {sortedContacts.map((contact) => (
                            <CommandItem
                              key={contact.id}
                              value={`${contact.company || ''} ${contact.name || ''}`}
                              onSelect={() => {
                                handleCustomerSelect(String(contact.id));
                                setCustomerPopoverOpen(false);
                              }}
                              data-testid={`option-customer-${contact.id}`}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  newJobCustomerId === String(contact.id) ? "opacity-100" : "opacity-0"
                                )}
                              />
                              <Building2 className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                              <span>
                                {contact.company || contact.name}
                                {contact.company && contact.name && (
                                  <span className="text-muted-foreground ml-1">({contact.name})</span>
                                )}
                              </span>
                            </CommandItem>
                          ))}
                          <CommandItem
                            value="add-new-customer"
                            onSelect={() => {
                              handleCustomerSelect("__new__");
                              setCustomerPopoverOpen(false);
                            }}
                            className="font-medium"
                            data-testid="option-add-new-customer"
                          >
                            <UserPlus className="h-3.5 w-3.5 mr-2 text-primary" />
                            <span className="text-primary">Add New Customer</span>
                          </CommandItem>
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-type">Job Type</Label>
              <Select value={newJobType} onValueChange={setNewJobType}>
                <SelectTrigger data-testid="select-job-type">
                  <SelectValue placeholder="Select job type" />
                </SelectTrigger>
                <SelectContent>
                  {JOB_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-address">Address</Label>
              <Input
                id="job-address"
                placeholder="e.g., 123 Main Street, Sydney NSW 2000"
                value={newJobAddress}
                onChange={(e) => setNewJobAddress(e.target.value)}
                data-testid="input-new-job-address"
              />
            </div>
            
            <div className="space-y-3">
              <Label>Scope of Works</Label>
              <p className="text-xs text-muted-foreground">Select what types of work are involved in this job. This helps AI generate more accurate scope analysis.</p>
              <div className="grid grid-cols-2 gap-2">
                {availableScopeTypes.map((scope) => (
                  <div 
                    key={scope.value}
                    className="flex items-center space-x-2 p-2 rounded-md border border-border/50 hover:bg-muted/50 transition-colors"
                  >
                    <Checkbox
                      id={`scope-${scope.value}`}
                      checked={newJobScopeSelections.includes(scope.value)}
                      onCheckedChange={() => toggleScopeSelection(scope.value)}
                      data-testid={`checkbox-scope-${scope.value}`}
                    />
                    <label
                      htmlFor={`scope-${scope.value}`}
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                    >
                      {scope.label}
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowAddJobDialog(false)}
              data-testid="button-cancel-new-job"
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateJob}
              disabled={createJobMutation.isPending || !newJobName.trim()}
              data-testid="button-create-job"
            >
              {createJobMutation.isPending ? "Creating..." : "Create Job"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Sheet open={!!previewJob} onOpenChange={(open) => !open && setPreviewJobId(null)}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto" data-testid="sheet-job-preview">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-primary" />
              <span className="truncate">{previewJob?.name || "Job Details"}</span>
            </SheetTitle>
            <SheetDescription>
              {previewJob?.number ? `#${previewJob.number}` : "Job Preview"}
            </SheetDescription>
          </SheetHeader>
          
          {previewJob && (
            <div className="mt-6 space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Badge 
                    variant="outline" 
                    className={getStatusBadgeClass(previewJob.status)}
                    data-testid="preview-job-status"
                  >
                    {previewJob.status || "No Status"}
                  </Badge>
                  {favoriteJobIds.has(previewJob.jobtreadId) && (
                    <Star className="h-4 w-4 fill-yellow-500 text-yellow-500" />
                  )}
                </div>
                
                {previewJob.customerName && (
                  <div className="flex items-start gap-3">
                    <Building2 className="h-4 w-4 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="text-sm font-medium">Customer</p>
                      <p className="text-sm text-muted-foreground">{previewJob.customerName}</p>
                    </div>
                  </div>
                )}
                
                {previewJob.address && (
                  <div className="flex items-start gap-3">
                    <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="text-sm font-medium">Address</p>
                      <p className="text-sm text-muted-foreground">{previewJob.address}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t pt-4">
                <h4 className="text-sm font-semibold mb-3">Quick Actions</h4>
                <div className="grid grid-cols-2 gap-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="justify-start gap-2"
                    onClick={() => navigate(`/jobs/${previewJob.jobtreadId}`)}
                    data-testid="button-full-details"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Full Details
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="justify-start gap-2"
                    onClick={() => navigate(`/jobs/${previewJob.jobtreadId}/time`)}
                    data-testid="button-view-time"
                  >
                    <Clock className="h-4 w-4" />
                    Time Entries
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="justify-start gap-2"
                    onClick={() => navigate(`/jobs/${previewJob.jobtreadId}/budget`)}
                    data-testid="button-view-budget"
                  >
                    <DollarSign className="h-4 w-4" />
                    Budget
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="justify-start gap-2"
                    onClick={() => navigate(`/jobs/${previewJob.jobtreadId}/takeoffs`)}
                    data-testid="button-view-takeoffs"
                  >
                    <FileText className="h-4 w-4" />
                    Takeoffs
                  </Button>
                </div>
              </div>

              <div className="border-t pt-4">
                <Button 
                  className="w-full"
                  onClick={() => navigate(`/jobs/${previewJob.jobtreadId}`)}
                  data-testid="button-open-job"
                >
                  Open Job
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {showImportWizard && (
        <ImportWizard
          entityType="jobs"
          onClose={() => setShowImportWizard(false)}
          onSuccess={() => {
            setShowImportWizard(false);
            queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-jobs"] });
          }}
        />
      )}

      <AlertDialog open={!!deletingJob} onOpenChange={() => setDeletingJob(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              Delete Job
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{deletingJob?.name}</strong>?
              This will permanently remove the job and all associated data including
              timesheets, budgets, takeoffs, and documents. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingJob && deleteJobMutation.mutate(deletingJob.jobtreadId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              {deleteJobMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete Job"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk Status Change Dialog */}
      <Dialog open={bulkStatusDialogOpen} onOpenChange={setBulkStatusDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Change Status for {selectedJobs.size} Jobs</DialogTitle>
            <DialogDescription>
              Select a new status to apply to all selected jobs.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="bulk-status">New Status</Label>
              <Select value={bulkNewStatus} onValueChange={setBulkNewStatus}>
                <SelectTrigger data-testid="select-bulk-status">
                  <SelectValue placeholder="Select status..." />
                </SelectTrigger>
                <SelectContent>
                  {CONSTRUCTION_STATUSES.map((status) => (
                    <SelectItem key={status.key} value={status.key}>
                      {status.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setBulkStatusDialogOpen(false);
                setBulkNewStatus("");
              }}
              data-testid="button-cancel-bulk-status"
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (bulkNewStatus) {
                  bulkUpdateStatusMutation.mutate({
                    jobIds: Array.from(selectedJobs),
                    status: bulkNewStatus,
                  });
                }
              }}
              disabled={!bulkNewStatus || bulkUpdateStatusMutation.isPending}
              data-testid="button-confirm-bulk-status"
            >
              {bulkUpdateStatusMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Updating...
                </>
              ) : (
                "Update Status"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
