import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Clock, CalendarIcon, CheckCircle, XCircle, Users, Briefcase, Timer, Download, Car, MapPin, Edit, Coffee, Plus, Trash2, X, Upload, Radio } from "lucide-react";
import { cn, getEffectiveHourlyRate } from "@/lib/utils";
import { ImportWizard } from "@/components/import-wizard";
import { useViewAsRole } from "@/contexts/view-as-role-context";
import { GpsMapModal } from "@/components/gps-map-modal";
import { LiveTimesheets } from "@/components/live-timesheets";
import type { TimeEntry, Employee, JobtreadJob, TravelSegment } from "@shared/schema";

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "approved":
      return "jt-badge jt-badge-success";
    case "rejected":
      return "jt-badge jt-badge-error";
    case "pending":
    case "completed":
    default:
      return "jt-badge jt-badge-warning";
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "approved":
      return "Approved";
    case "rejected":
      return "Rejected";
    case "completed":
      return "Pending";
    case "pending":
    case "in_progress":
    default:
      return "Pending";
  }
}

function formatTimeDisplay(date: Date | string | null): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleTimeString("en-AU", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function formatDateDisplay(date: Date | string | null): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTravelHours(hours: number | null): string {
  if (!hours) return "-";
  const totalMinutes = Math.round(hours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h}:${m.toString().padStart(2, "0")}`;
}

function formatDistance(km: number | null): string {
  if (!km) return "-";
  return `${km.toFixed(1)} km`;
}

type UnifiedEntry = {
  type: "work" | "travel";
  id: number;
  employeeId: number;
  jobName: string | null;
  date: Date | string;
  status: string;
  workData?: TimeEntry;
  travelData?: TravelSegment;
};

export default function TimesheetsPage() {
  const { toast } = useToast();
  const { actualRole } = useViewAsRole();
  const canDelete = ["admin", "director"].includes(actualRole);
  
  const [activeTab, setActiveTab] = useState<string>("live");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("__all__");
  const [selectedJobId, setSelectedJobId] = useState<string>("__all__");
  const [selectedStatus, setSelectedStatus] = useState<string>("__all__");
  const [selectedType, setSelectedType] = useState<string>("__all__");
  const [startDate, setStartDate] = useState<Date | undefined>();
  const [endDate, setEndDate] = useState<Date | undefined>();
  const [selectedWorkIds, setSelectedWorkIds] = useState<Set<number>>(new Set());
  const [rejectingEntry, setRejectingEntry] = useState<TimeEntry | null>(null);
  const [rejectingTravel, setRejectingTravel] = useState<TravelSegment | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [editingEntry, setEditingEntry] = useState<TimeEntry | null>(null);
  const [breakDuration, setBreakDuration] = useState(30);
  const [mapEntry, setMapEntry] = useState<TimeEntry | null>(null);
  const [showImportWizard, setShowImportWizard] = useState(false);

  const { data: employees, isLoading: isLoadingEmployees } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  const { data: jobs, isLoading: isLoadingJobs } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });

  const queryParams = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedEmployeeId && selectedEmployeeId !== "__all__") params.append("employeeId", selectedEmployeeId);
    if (selectedJobId && selectedJobId !== "__all__") params.append("jobId", selectedJobId);
    if (selectedStatus && selectedStatus !== "__all__") params.append("status", selectedStatus);
    if (startDate) params.append("startDate", startDate.toISOString());
    if (endDate) params.append("endDate", endDate.toISOString());
    return params.toString();
  }, [selectedEmployeeId, selectedJobId, selectedStatus, startDate, endDate]);

  const { data: timeEntries, isLoading: isLoadingEntries } = useQuery<TimeEntry[]>({
    queryKey: ["/api/time-entries", queryParams ? `?${queryParams}` : ""],
  });

  const { data: travelSegments, isLoading: isLoadingTravel } = useQuery<TravelSegment[]>({
    queryKey: ["/api/travel-segments", queryParams ? `?${queryParams}` : ""],
  });

  const approveMutation = useMutation({
    mutationFn: async (ids: number[]) => {
      const response = await apiRequest("POST", "/api/time-entries/approve", { ids });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      setSelectedWorkIds(new Set());
      toast({
        title: "Entries Approved",
        description: "Selected time entries have been approved.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to approve entries.",
        variant: "destructive",
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason: string }) => {
      const response = await apiRequest("POST", `/api/time-entries/${id}/reject`, { reason });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      setRejectingEntry(null);
      setRejectionReason("");
      toast({
        title: "Entry Rejected",
        description: "Time entry has been rejected.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to reject entry.",
        variant: "destructive",
      });
    },
  });

  const approveTravelMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("POST", `/api/travel-segments/${id}/approve`, {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/travel-segments"] });
      toast({
        title: "Travel Approved",
        description: "Travel segment has been approved.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to approve travel segment.",
        variant: "destructive",
      });
    },
  });

  const rejectTravelMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason: string }) => {
      const response = await apiRequest("POST", `/api/travel-segments/${id}/reject`, { reason });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/travel-segments"] });
      setRejectingTravel(null);
      setRejectionReason("");
      toast({
        title: "Travel Rejected",
        description: "Travel segment has been rejected.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to reject travel segment.",
        variant: "destructive",
      });
    },
  });

  const updateBreakMutation = useMutation({
    mutationFn: async ({ id, breakMinutes }: { id: number; breakMinutes: number }) => {
      const response = await apiRequest("PATCH", `/api/time-entries/${id}`, { breakMinutes });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      setEditingEntry(data);
      toast({
        title: "Break Updated",
        description: "Lunch break has been added to the time entry.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update break time.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("DELETE", `/api/time-entries/${id}`);
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to delete entry");
      }
      return response.json().catch(() => ({ success: true }));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      toast({
        title: "Entry Deleted",
        description: "Time entry has been deleted.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete entry.",
        variant: "destructive",
      });
    },
  });

  const employeeMap = useMemo(() => {
    if (!employees) return new Map<number, Employee>();
    return new Map(employees.map((e) => [e.id, e]));
  }, [employees]);

  const jobMap = useMemo(() => {
    if (!jobs) return new Map<string, JobtreadJob>();
    return new Map(jobs.map((j) => [j.jobtreadId, j]));
  }, [jobs]);

  const getEmployeeName = (employeeId: number): string => {
    const employee = employeeMap.get(employeeId);
    if (!employee) return `Employee #${employeeId}`;
    return `${employee.firstName} ${employee.lastName}`;
  };

  const getJobDetails = (jobId: string | null) => {
    if (!jobId) return { address: null, customer: null };
    const job = jobMap.get(jobId);
    if (!job) return { address: null, customer: null };
    return {
      address: job.locationAddress || job.address || null,
      customer: job.customerName || null,
    };
  };

  const handleSelectAllWork = (checked: boolean) => {
    if (checked && timeEntries) {
      const pendingIds = timeEntries
        .filter((e) => e.status === "pending" && e.clockOut)
        .map((e) => e.id);
      setSelectedWorkIds(new Set(pendingIds));
    } else {
      setSelectedWorkIds(new Set());
    }
  };

  const handleSelectOneWork = (id: number, checked: boolean) => {
    const newSet = new Set(selectedWorkIds);
    if (checked) {
      newSet.add(id);
    } else {
      newSet.delete(id);
    }
    setSelectedWorkIds(newSet);
  };

  const handleApproveSelectedWork = () => {
    if (selectedWorkIds.size > 0) {
      approveMutation.mutate(Array.from(selectedWorkIds));
    }
  };

  const handleRejectWork = () => {
    if (rejectingEntry && rejectionReason.trim()) {
      rejectMutation.mutate({ id: rejectingEntry.id, reason: rejectionReason.trim() });
    }
  };

  const handleRejectTravel = () => {
    if (rejectingTravel && rejectionReason.trim()) {
      rejectTravelMutation.mutate({ id: rejectingTravel.id, reason: rejectionReason.trim() });
    }
  };

  const handleApplyBreak = () => {
    if (editingEntry && breakDuration > 0) {
      const currentBreak = editingEntry.breakMinutes || 0;
      const newBreakMinutes = currentBreak + breakDuration;
      updateBreakMutation.mutate({ id: editingEntry.id, breakMinutes: newBreakMinutes });
      setBreakDuration(30);
    }
  };

  const handleRemoveBreak = () => {
    if (editingEntry) {
      updateBreakMutation.mutate({ id: editingEntry.id, breakMinutes: 0 });
    }
  };

  const handleOpenEditDialog = (entry: TimeEntry) => {
    setEditingEntry(entry);
    setBreakDuration(30);
  };

  const clearFilters = () => {
    setSelectedEmployeeId("__all__");
    setSelectedJobId("__all__");
    setSelectedStatus("__all__");
    setSelectedType("__all__");
    setStartDate(undefined);
    setEndDate(undefined);
  };

  const hasFilters = (selectedEmployeeId && selectedEmployeeId !== "__all__") || 
    (selectedJobId && selectedJobId !== "__all__") || 
    (selectedStatus && selectedStatus !== "__all__") || 
    (selectedType && selectedType !== "__all__") ||
    startDate || endDate;

  const completedWorkEntries = timeEntries?.filter((e) => e.clockOut) || [];
  const completedTravelSegments = travelSegments?.filter((t) => t.endTime && (t.status === "completed" || t.status === "approved" || t.status === "rejected")) || [];

  const pendingWorkCount = completedWorkEntries.filter((e) => e.status === "pending").length;
  const pendingTravelCount = completedTravelSegments.filter((t) => t.status === "completed").length;
  const totalWorkHours = completedWorkEntries.reduce((sum, e) => sum + (e.totalHours || 0), 0);
  const totalTravelHours = completedTravelSegments.reduce((sum, t) => sum + (t.travelHours || 0), 0);
  const totalTravelKm = completedTravelSegments.reduce((sum, t) => sum + (t.distanceKm || 0), 0);

  const filteredTravelSegments = useMemo(() => {
    let filtered = completedTravelSegments;
    
    if (selectedEmployeeId && selectedEmployeeId !== "__all__") {
      filtered = filtered.filter((t) => t.employeeId.toString() === selectedEmployeeId);
    }
    if (selectedJobId && selectedJobId !== "__all__") {
      filtered = filtered.filter((t) => t.jobId === selectedJobId);
    }
    if (selectedStatus && selectedStatus !== "__all__") {
      const statusToMatch = selectedStatus === "pending" ? "completed" : selectedStatus;
      filtered = filtered.filter((t) => t.status === statusToMatch);
    }
    if (startDate) {
      filtered = filtered.filter((t) => new Date(t.startTime) >= startDate);
    }
    if (endDate) {
      const endOfDay = new Date(endDate);
      endOfDay.setHours(23, 59, 59, 999);
      filtered = filtered.filter((t) => new Date(t.startTime) <= endOfDay);
    }
    
    return filtered;
  }, [completedTravelSegments, selectedEmployeeId, selectedJobId, selectedStatus, startDate, endDate]);

  const unifiedEntries = useMemo((): UnifiedEntry[] => {
    const entries: UnifiedEntry[] = [];

    if (selectedType === "__all__" || selectedType === "work") {
      completedWorkEntries.forEach((e) => {
        entries.push({
          type: "work",
          id: e.id,
          employeeId: e.employeeId,
          jobName: e.jobName,
          date: e.clockIn,
          status: e.status,
          workData: e,
        });
      });
    }

    if (selectedType === "__all__" || selectedType === "travel") {
      filteredTravelSegments.forEach((t) => {
        entries.push({
          type: "travel",
          id: t.id,
          employeeId: t.employeeId,
          jobName: t.jobName,
          date: t.startTime,
          status: t.status === "completed" ? "pending" : t.status,
          travelData: t,
        });
      });
    }

    entries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return entries;
  }, [completedWorkEntries, filteredTravelSegments, selectedType]);

  const handleExportPayroll = () => {
    if (!completedWorkEntries.length) {
      toast({
        title: "No Data",
        description: "There are no entries to export.",
        variant: "destructive",
      });
      return;
    }

    const csvRows: string[] = [];
    csvRows.push("Employee,Job,Date,Clock In,Clock Out,Break (mins),Hours,Hourly Rate,Total Pay,Status");
    
    completedWorkEntries.forEach((entry) => {
      const emp = employees?.find((e) => e.id === entry.employeeId);
      const empName = emp ? `${emp.firstName} ${emp.lastName}` : `Employee ${entry.employeeId}`;
      const baseRate = emp?.hourlyRate || 0;
      const rate = getEffectiveHourlyRate(baseRate, emp?.employmentType, emp?.leaveLoadingRate);
      const hours = entry.totalHours || 0;
      const totalPay = (hours * rate).toFixed(2);
      
      const row = [
        `"${empName}"`,
        `"${entry.jobName || "No Job"}"`,
        formatDateDisplay(entry.clockIn),
        formatTimeDisplay(entry.clockIn),
        formatTimeDisplay(entry.clockOut),
        entry.breakMinutes || 0,
        hours.toFixed(2),
        rate.toFixed(2),
        totalPay,
        entry.status,
      ];
      csvRows.push(row.join(","));
    });

    const csvContent = csvRows.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    const dateStr = format(new Date(), "yyyy-MM-dd");
    link.setAttribute("download", `payroll-export-${dateStr}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: "Export Complete",
      description: `Exported ${completedWorkEntries.length} entries to CSV.`,
    });
  };

  const selectableWorkEntries = completedWorkEntries.filter((e) => e.status === "pending");
  const allSelectableSelected = selectableWorkEntries.length > 0 && 
    selectableWorkEntries.every((e) => selectedWorkIds.has(e.id));

  const isLoading = isLoadingEntries || isLoadingTravel;

  return (
    <div className="jt-page">
      <div className="jt-page-header">
        <div className="flex items-center gap-4">
          <h1 className="jt-page-title" data-testid="text-page-title">Time</h1>
        </div>
        <div className="flex items-center gap-2">
          {activeTab === "entries" && selectedWorkIds.size > 0 && (
            <Button
              size="sm"
              onClick={handleApproveSelectedWork}
              disabled={approveMutation.isPending}
              data-testid="button-approve-selected"
            >
              <CheckCircle className="h-4 w-4 mr-1" />
              {approveMutation.isPending ? "Approving..." : `Approve (${selectedWorkIds.size})`}
            </Button>
          )}
          {activeTab === "entries" && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowImportWizard(true)}
                data-testid="button-import-timesheets"
              >
                <Upload className="h-4 w-4 mr-1" />
                Import with AI
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportPayroll}
                disabled={!completedWorkEntries.length}
                data-testid="button-export-payroll"
              >
                <Download className="h-4 w-4 mr-1" />
                Export
              </Button>
            </>
          )}
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="live" className="gap-1.5" data-testid="tab-live">
            <Radio className="h-3.5 w-3.5" />
            Entries
          </TabsTrigger>
          <TabsTrigger value="entries" className="gap-1.5" data-testid="tab-weekly">
            <Clock className="h-3.5 w-3.5" />
            Weekly
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="live" className="mt-0">
          <LiveTimesheets />
        </TabsContent>
        
        <TabsContent value="entries" className="mt-0">

      <div className="jt-toolbar flex-wrap">
        <div className="flex items-center gap-4 px-2 py-1 border-r border-border mr-2">
          <div className="jt-stat" data-testid="stat-total-entries">
            <span className="jt-stat-value text-lg" data-testid="text-total-entries">
              {isLoading ? "-" : completedWorkEntries.length}
            </span>
            <span className="jt-stat-label">Entries</span>
          </div>
          <div className="jt-stat" data-testid="stat-work-hours">
            <span className="jt-stat-value text-lg" data-testid="text-total-hours">
              {isLoading ? "-" : totalWorkHours.toFixed(1)}
            </span>
            <span className="jt-stat-label">Work Hrs</span>
          </div>
          <div className="jt-stat" data-testid="stat-pending">
            <span className="jt-stat-value text-lg text-amber-600 dark:text-amber-400" data-testid="text-pending-count">
              {isLoading ? "-" : (pendingWorkCount + pendingTravelCount)}
            </span>
            <span className="jt-stat-label">Pending</span>
          </div>
          <div className="jt-stat" data-testid="card-travel-hours">
            <span className="jt-stat-value text-lg" data-testid="text-travel-hours">
              {isLoading ? "-" : totalTravelHours.toFixed(1)}
            </span>
            <span className="jt-stat-label">Travel Hrs</span>
          </div>
          <div className="jt-stat" data-testid="card-travel-km">
            <span className="jt-stat-value text-lg" data-testid="text-travel-km">
              {isLoading ? "-" : totalTravelKm.toFixed(0)}
            </span>
            <span className="jt-stat-label">KM</span>
          </div>
        </div>

        <div className="jt-toolbar-divider" />

        <div className="flex items-center gap-2 flex-wrap flex-1">
          {/* Employee filter only visible to non-field workers */}
          {actualRole !== "field_worker" && (
            isLoadingEmployees ? (
              <Skeleton className="h-8 w-32" />
            ) : (
              <Select value={selectedEmployeeId} onValueChange={setSelectedEmployeeId}>
                <SelectTrigger className="h-8 w-36 text-xs" data-testid="select-filter-employee">
                  <Users className="h-3 w-3 mr-1" />
                  <SelectValue placeholder="All Employees" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All Employees</SelectItem>
                  {employees?.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id.toString()}>
                      {emp.firstName} {emp.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )
          )}

          {isLoadingJobs ? (
            <Skeleton className="h-8 w-32" />
          ) : (
            <Select value={selectedJobId} onValueChange={setSelectedJobId}>
              <SelectTrigger className="h-8 w-36 text-xs" data-testid="select-filter-job">
                <Briefcase className="h-3 w-3 mr-1" />
                <SelectValue placeholder="All Jobs" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Jobs</SelectItem>
                {jobs?.map((job) => (
                  <SelectItem key={job.jobtreadId} value={job.jobtreadId}>
                    {job.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Select value={selectedStatus} onValueChange={setSelectedStatus}>
            <SelectTrigger className="h-8 w-28 text-xs" data-testid="select-filter-status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All Status</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>

          <Select value={selectedType} onValueChange={setSelectedType}>
            <SelectTrigger className="h-8 w-28 text-xs" data-testid="select-filter-type">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All Types</SelectItem>
              <SelectItem value="work">Work</SelectItem>
              <SelectItem value="travel">Travel</SelectItem>
            </SelectContent>
          </Select>

          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className={cn(
                  "h-8 text-xs",
                  !startDate && "text-muted-foreground"
                )}
                data-testid="button-start-date"
              >
                <CalendarIcon className="h-3 w-3 mr-1" />
                {startDate ? format(startDate, "dd/MM/yy") : "From"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={startDate}
                onSelect={setStartDate}
                initialFocus
              />
            </PopoverContent>
          </Popover>

          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className={cn(
                  "h-8 text-xs",
                  !endDate && "text-muted-foreground"
                )}
                data-testid="button-end-date"
              >
                <CalendarIcon className="h-3 w-3 mr-1" />
                {endDate ? format(endDate, "dd/MM/yy") : "To"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={endDate}
                onSelect={setEndDate}
                initialFocus
              />
            </PopoverContent>
          </Popover>

          {hasFilters && (
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={clearFilters} 
              className="h-8 text-xs"
              data-testid="button-clear-filters"
            >
              <X className="h-3 w-3 mr-1" />
              Clear
            </Button>
          )}
        </div>
      </div>

      <div className="jt-page-content">
        {isLoading ? (
          <div className="p-4 space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : unifiedEntries.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="jt-table jt-table-compact">
              <thead>
                <tr>
                  <th className="w-10">
                    <Checkbox
                      checked={allSelectableSelected}
                      onCheckedChange={handleSelectAllWork}
                      disabled={selectableWorkEntries.length === 0}
                      data-testid="checkbox-select-all"
                    />
                  </th>
                  <th>Type</th>
                  <th>Employee</th>
                  <th>Job</th>
                  <th>Address</th>
                  <th>Customer</th>
                  <th>Task</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Distance</th>
                  <th>Notes</th>
                  <th>Status</th>
                  <th className="w-24">Actions</th>
                </tr>
              </thead>
              <tbody>
                {unifiedEntries.map((entry) => {
                  if (entry.type === "work" && entry.workData) {
                    const workEntry = entry.workData;
                    const jobDetails = getJobDetails(workEntry.jobId);
                    return (
                      <tr 
                        key={`work-${workEntry.id}`} 
                        className={cn(selectedWorkIds.has(workEntry.id) && "selected")}
                        data-testid={`row-time-entry-${workEntry.id}`}
                      >
                        <td>
                          <Checkbox
                            checked={selectedWorkIds.has(workEntry.id)}
                            onCheckedChange={(checked) => handleSelectOneWork(workEntry.id, checked as boolean)}
                            disabled={workEntry.status !== "pending"}
                            data-testid={`checkbox-entry-${workEntry.id}`}
                          />
                        </td>
                        <td>
                          <span className="jt-badge jt-badge-info" data-testid="badge-type-work">
                            <Clock className="h-3 w-3 mr-1" />
                            Work
                          </span>
                        </td>
                        <td>
                          <span className="font-medium" data-testid={`text-employee-${workEntry.id}`}>
                            {getEmployeeName(workEntry.employeeId)}
                          </span>
                        </td>
                        <td>
                          <span 
                            className={cn(!workEntry.jobName && "text-muted-foreground")}
                            data-testid={`text-job-${workEntry.id}`}
                          >
                            {workEntry.jobName || "No job"}
                          </span>
                        </td>
                        <td>
                          <span 
                            className={cn(!jobDetails.address && "text-muted-foreground", "text-xs max-w-[150px] truncate block")}
                            title={jobDetails.address || undefined}
                            data-testid={`text-address-${workEntry.id}`}
                          >
                            {jobDetails.address || "-"}
                          </span>
                        </td>
                        <td>
                          <span 
                            className={cn(!jobDetails.customer && "text-muted-foreground", "text-xs")}
                            data-testid={`text-customer-${workEntry.id}`}
                          >
                            {jobDetails.customer || "-"}
                          </span>
                        </td>
                        <td>
                          <span 
                            className={cn(!workEntry.task && "text-muted-foreground", "text-xs capitalize")}
                            data-testid={`text-task-${workEntry.id}`}
                          >
                            {workEntry.task || "-"}
                          </span>
                        </td>
                        <td data-testid={`text-date-${workEntry.id}`}>
                          {formatDateDisplay(workEntry.clockIn)}
                        </td>
                        <td data-testid={`text-hours-${workEntry.id}`}>
                          <div className="tabular-nums">
                            <span className="font-medium">
                              {workEntry.totalHours ? `${workEntry.totalHours.toFixed(2)}h` : "-"}
                            </span>
                            <span className="text-muted-foreground text-xs ml-1">
                              {formatTimeDisplay(workEntry.clockIn)}-{formatTimeDisplay(workEntry.clockOut)}
                            </span>
                          </div>
                        </td>
                        <td className="text-muted-foreground">-</td>
                        <td>
                          <span 
                            className={cn(!workEntry.notes && "text-muted-foreground", "text-xs max-w-[120px] truncate block")}
                            title={workEntry.notes || undefined}
                            data-testid={`text-notes-${workEntry.id}`}
                          >
                            {workEntry.notes || "-"}
                          </span>
                        </td>
                        <td>
                          <span
                            className={getStatusBadgeClass(workEntry.status)}
                            data-testid={`badge-status-${workEntry.id}`}
                          >
                            {getStatusLabel(workEntry.status)}
                          </span>
                        </td>
                        <td>
                          <div className="flex gap-0.5">
                            {(workEntry.clockInLat != null && workEntry.clockInLng != null) && (
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => setMapEntry(workEntry)}
                                data-testid={`button-map-${workEntry.id}`}
                              >
                                <MapPin className="h-4 w-4 text-blue-500" />
                              </Button>
                            )}
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => handleOpenEditDialog(workEntry)}
                              data-testid={`button-edit-${workEntry.id}`}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            {workEntry.status === "pending" && (
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => setRejectingEntry(workEntry)}
                                data-testid={`button-reject-${workEntry.id}`}
                              >
                                <XCircle className="h-4 w-4 text-destructive" />
                              </Button>
                            )}
                            {canDelete && (
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => deleteMutation.mutate(workEntry.id)}
                                data-testid={`button-delete-${workEntry.id}`}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  } else if (entry.type === "travel" && entry.travelData) {
                    const travelEntry = entry.travelData;
                    const isPending = travelEntry.status === "completed";
                    const travelJobDetails = getJobDetails(travelEntry.jobId);
                    return (
                      <tr key={`travel-${travelEntry.id}`} data-testid={`row-travel-entry-${travelEntry.id}`}>
                        <td>
                          <Checkbox
                            disabled={true}
                            data-testid={`checkbox-travel-${travelEntry.id}`}
                          />
                        </td>
                        <td>
                          <span className="jt-badge jt-badge-warning" data-testid="badge-type-travel">
                            <Car className="h-3 w-3 mr-1" />
                            Travel
                          </span>
                        </td>
                        <td>
                          <span className="font-medium" data-testid={`text-travel-employee-${travelEntry.id}`}>
                            {getEmployeeName(travelEntry.employeeId)}
                          </span>
                        </td>
                        <td>
                          <span 
                            className={cn(!travelEntry.jobName && "text-muted-foreground")}
                            data-testid={`text-travel-job-${travelEntry.id}`}
                          >
                            {travelEntry.jobName || "No destination"}
                          </span>
                        </td>
                        <td>
                          <span 
                            className={cn(!travelJobDetails.address && "text-muted-foreground", "text-xs max-w-[150px] truncate block")}
                            title={travelJobDetails.address || undefined}
                            data-testid={`text-travel-address-${travelEntry.id}`}
                          >
                            {travelJobDetails.address || "-"}
                          </span>
                        </td>
                        <td>
                          <span 
                            className={cn(!travelJobDetails.customer && "text-muted-foreground", "text-xs")}
                            data-testid={`text-travel-customer-${travelEntry.id}`}
                          >
                            {travelJobDetails.customer || "-"}
                          </span>
                        </td>
                        <td className="text-muted-foreground text-xs">-</td>
                        <td data-testid={`text-travel-date-${travelEntry.id}`}>
                          {formatDateDisplay(travelEntry.startTime)}
                        </td>
                        <td data-testid={`text-travel-time-${travelEntry.id}`}>
                          <div className="tabular-nums">
                            <span className="font-medium">
                              {formatTravelHours(travelEntry.travelHours)}
                            </span>
                            <span className="text-muted-foreground text-xs ml-1">
                              {formatTimeDisplay(travelEntry.startTime)}-{formatTimeDisplay(travelEntry.endTime)}
                            </span>
                          </div>
                        </td>
                        <td data-testid={`text-travel-distance-${travelEntry.id}`}>
                          <span className="font-medium tabular-nums">{formatDistance(travelEntry.distanceKm)}</span>
                        </td>
                        <td>
                          <span 
                            className={cn(!travelEntry.notes && "text-muted-foreground", "text-xs max-w-[120px] truncate block")}
                            title={travelEntry.notes || undefined}
                            data-testid={`text-travel-notes-${travelEntry.id}`}
                          >
                            {travelEntry.notes || "-"}
                          </span>
                        </td>
                        <td>
                          <span
                            className={getStatusBadgeClass(isPending ? "pending" : travelEntry.status)}
                            data-testid={`badge-travel-status-${travelEntry.id}`}
                          >
                            {getStatusLabel(isPending ? "pending" : travelEntry.status)}
                          </span>
                        </td>
                        <td>
                          {isPending && (
                            <div className="flex gap-0.5">
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => approveTravelMutation.mutate(travelEntry.id)}
                                disabled={approveTravelMutation.isPending}
                                data-testid={`button-approve-travel-${travelEntry.id}`}
                              >
                                <CheckCircle className="h-4 w-4 text-green-600" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => setRejectingTravel(travelEntry)}
                                data-testid={`button-reject-travel-${travelEntry.id}`}
                              >
                                <XCircle className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  }
                  return null;
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="jt-empty">
            <Clock className="jt-empty-icon" />
            <p className="jt-empty-title">No entries found</p>
            {hasFilters && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={clearFilters} 
                className="mt-2"
                data-testid="button-clear-filters-empty"
              >
                Clear filters
              </Button>
            )}
          </div>
        )}
      </div>

      <Dialog open={!!rejectingEntry} onOpenChange={() => setRejectingEntry(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Time Entry</DialogTitle>
            <DialogDescription>
              Reject time entry for {rejectingEntry && getEmployeeName(rejectingEntry.employeeId)} on{" "}
              {rejectingEntry && formatDateDisplay(rejectingEntry.clockIn)}.
              Please provide a reason for rejection.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="rejection-reason">Rejection Reason</Label>
              <Textarea
                id="rejection-reason"
                placeholder="Enter reason for rejection..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                rows={3}
                data-testid="textarea-rejection-reason"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setRejectingEntry(null);
                setRejectionReason("");
              }}
              data-testid="button-cancel-reject"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleRejectWork}
              disabled={!rejectionReason.trim() || rejectMutation.isPending}
              data-testid="button-confirm-reject"
            >
              {rejectMutation.isPending ? "Rejecting..." : "Reject Entry"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!rejectingTravel} onOpenChange={() => setRejectingTravel(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Travel Segment</DialogTitle>
            <DialogDescription>
              Reject travel segment for {rejectingTravel && getEmployeeName(rejectingTravel.employeeId)} on{" "}
              {rejectingTravel && formatDateDisplay(rejectingTravel.startTime)}.
              Please provide a reason for rejection.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="travel-rejection-reason">Rejection Reason</Label>
              <Textarea
                id="travel-rejection-reason"
                placeholder="Enter reason for rejection..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                rows={3}
                data-testid="textarea-travel-rejection-reason"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setRejectingTravel(null);
                setRejectionReason("");
              }}
              data-testid="button-cancel-travel-reject"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleRejectTravel}
              disabled={!rejectionReason.trim() || rejectTravelMutation.isPending}
              data-testid="button-confirm-travel-reject"
            >
              {rejectTravelMutation.isPending ? "Rejecting..." : "Reject Travel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingEntry} onOpenChange={() => setEditingEntry(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Time Entry Details
            </DialogTitle>
            <DialogDescription>
              {editingEntry && getEmployeeName(editingEntry.employeeId)} - {editingEntry && formatDateDisplay(editingEntry.clockIn)}
            </DialogDescription>
          </DialogHeader>
          {editingEntry && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">Job</Label>
                  <p className="font-medium" data-testid="text-dialog-job">
                    {editingEntry.jobName || "No job assigned"}
                  </p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">Date</Label>
                  <p className="font-medium" data-testid="text-dialog-date">
                    {formatDateDisplay(editingEntry.clockIn)}
                  </p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">Clock In</Label>
                  <p className="font-medium" data-testid="text-dialog-clock-in">
                    {formatTimeDisplay(editingEntry.clockIn)}
                  </p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">Clock Out</Label>
                  <p className="font-medium" data-testid="text-dialog-clock-out">
                    {formatTimeDisplay(editingEntry.clockOut)}
                  </p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">Total Hours</Label>
                  <p className="font-medium text-lg" data-testid="text-dialog-total-hours">
                    {editingEntry.totalHours?.toFixed(2) || "0.00"} hrs
                  </p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">Status</Label>
                  <div>
                    <span className={getStatusBadgeClass(editingEntry.status)} data-testid="badge-dialog-status">
                      {getStatusLabel(editingEntry.status)}
                    </span>
                  </div>
                </div>
              </div>

              {editingEntry.notes && (
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">Notes</Label>
                  <p className="text-sm" data-testid="text-dialog-notes">{editingEntry.notes}</p>
                </div>
              )}

              <div className="border-t pt-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Coffee className="h-4 w-4 text-muted-foreground" />
                    <Label className="font-medium">Break Time</Label>
                  </div>
                  {(editingEntry.breakMinutes || 0) > 0 && (
                    <Badge variant="secondary" data-testid="badge-current-break">
                      {editingEntry.breakMinutes} min break
                    </Badge>
                  )}
                </div>

                {(editingEntry.breakMinutes || 0) > 0 ? (
                  <div className="flex items-center justify-between p-3 bg-muted/50 rounded-md">
                    <div className="flex items-center gap-3">
                      <Coffee className="h-5 w-5 text-orange-500" />
                      <div>
                        <p className="font-medium">{editingEntry.breakMinutes} minute break</p>
                        <p className="text-sm text-muted-foreground">
                          Deducted from total hours
                        </p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={handleRemoveBreak}
                      disabled={updateBreakMutation.isPending}
                      data-testid="button-remove-break"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3 p-3 border rounded-md">
                    <p className="text-sm text-muted-foreground">
                      Add a lunch break to deduct time from this entry
                    </p>
                    <div className="flex flex-wrap gap-2 mb-3">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setBreakDuration(30)}
                        className={cn(breakDuration === 30 && "bg-accent")}
                        data-testid="button-30min-break"
                      >
                        30 min
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setBreakDuration(45)}
                        className={cn(breakDuration === 45 && "bg-accent")}
                        data-testid="button-45min-break"
                      >
                        45 min
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setBreakDuration(60)}
                        className={cn(breakDuration === 60 && "bg-accent")}
                        data-testid="button-60min-break"
                      >
                        60 min
                      </Button>
                    </div>
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="space-y-1 flex-1 min-w-24">
                        <Label htmlFor="break-duration" className="text-xs">Duration (minutes)</Label>
                        <Input
                          id="break-duration"
                          type="number"
                          min={1}
                          max={120}
                          value={breakDuration}
                          onChange={(e) => setBreakDuration(Number(e.target.value))}
                          data-testid="input-break-duration"
                        />
                      </div>
                      <Button
                        size="default"
                        onClick={handleApplyBreak}
                        disabled={breakDuration <= 0 || updateBreakMutation.isPending}
                        data-testid="button-apply-break"
                      >
                        {updateBreakMutation.isPending ? (
                          "Applying..."
                        ) : (
                          <>
                            <Plus className="h-4 w-4 mr-1" />
                            Apply
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditingEntry(null)}
              data-testid="button-close-edit-dialog"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {mapEntry && (
        <GpsMapModal
          open={!!mapEntry}
          onOpenChange={(open) => !open && setMapEntry(null)}
          clockInLat={mapEntry.clockInLat}
          clockInLng={mapEntry.clockInLng}
          clockInAddress={mapEntry.clockInAddress}
          jobLat={jobMap.get(mapEntry.jobId || "")?.geofenceLat || null}
          jobLng={jobMap.get(mapEntry.jobId || "")?.geofenceLng || null}
          jobId={mapEntry.jobId}
          jobName={mapEntry.jobName}
          jobAddress={jobMap.get(mapEntry.jobId || "")?.locationAddress || null}
          employeeName={getEmployeeName(mapEntry.employeeId)}
          clockInTime={formatTimeDisplay(mapEntry.clockIn)}
        />
      )}

      {showImportWizard && (
        <ImportWizard
          entityType="timesheets"
          onClose={() => setShowImportWizard(false)}
          onSuccess={() => {
            setShowImportWizard(false);
            queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
          }}
        />
      )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
