import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Clock, CalendarIcon, CheckCircle, XCircle, Filter, Users, Briefcase, Timer, Download, Car, MapPin, Edit, Coffee, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TimeEntry, Employee, JobtreadJob, TravelSegment } from "@shared/schema";

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "approved":
      return "badge-gradient-success";
    case "rejected":
      return "badge-gradient-destructive";
    case "pending":
    case "completed":
    default:
      return "badge-gradient-warning";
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
  
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("__all__");
  const [selectedJobId, setSelectedJobId] = useState<string>("__all__");
  const [selectedStatus, setSelectedStatus] = useState<string>("__all__");
  const [selectedType, setSelectedType] = useState<string>("__all__");
  const [startDate, setStartDate] = useState<Date | undefined>();
  const [endDate, setEndDate] = useState<Date | undefined>();
  const [selectedWorkIds, setSelectedWorkIds] = useState<Set<number>>(new Set());
  const [selectedTravelIds, setSelectedTravelIds] = useState<Set<number>>(new Set());
  const [rejectingEntry, setRejectingEntry] = useState<TimeEntry | null>(null);
  const [rejectingTravel, setRejectingTravel] = useState<TravelSegment | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [editingEntry, setEditingEntry] = useState<TimeEntry | null>(null);
  const [breakDuration, setBreakDuration] = useState(30);

  const { data: employees, isLoading: isLoadingEmployees } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  const { data: jobs, isLoading: isLoadingJobs } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/jobs"],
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
    queryKey: ["/api/travel-segments"],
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
      setSelectedTravelIds(new Set());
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

  const employeeMap = useMemo(() => {
    if (!employees) return new Map<number, Employee>();
    return new Map(employees.map((e) => [e.id, e]));
  }, [employees]);

  const getEmployeeName = (employeeId: number): string => {
    const employee = employeeMap.get(employeeId);
    if (!employee) return `Employee #${employeeId}`;
    return `${employee.firstName} ${employee.lastName}`;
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
      const rate = emp?.hourlyRate || 0;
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
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Timesheets</h1>
          <p className="text-muted-foreground">View and manage all time entries and travel segments</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={handleExportPayroll}
            disabled={!completedWorkEntries.length}
            data-testid="button-export-payroll"
          >
            <Download className="h-4 w-4 mr-2" />
            Export Payroll
          </Button>
          {selectedWorkIds.size > 0 && (
            <Button
              onClick={handleApproveSelectedWork}
              disabled={approveMutation.isPending}
              data-testid="button-approve-selected"
            >
              <CheckCircle className="h-4 w-4 mr-2" />
              {approveMutation.isPending ? "Approving..." : `Approve Selected (${selectedWorkIds.size})`}
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 animate-fade-in">
        <Card className="stat-card stat-card-primary">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Entries</CardTitle>
            <div className="icon-gradient-primary p-2 rounded-md">
              <Clock className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="kpi-value" data-testid="text-total-entries">
              {isLoading ? <Skeleton className="h-8 w-12" /> : completedWorkEntries.length}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Completed entries</p>
          </CardContent>
        </Card>

        <Card className="stat-card stat-card-success">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Work Hours</CardTitle>
            <div className="icon-gradient-success p-2 rounded-md">
              <Timer className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="kpi-value" data-testid="text-total-hours">
              {isLoading ? <Skeleton className="h-8 w-16" /> : totalWorkHours.toFixed(1)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Total hours logged</p>
          </CardContent>
        </Card>

        <Card className="stat-card stat-card-warning">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Approval</CardTitle>
            <div className="icon-gradient-warning p-2 rounded-md">
              <Users className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="kpi-value" data-testid="text-pending-count">
              {isLoading ? <Skeleton className="h-8 w-12" /> : (pendingWorkCount + pendingTravelCount)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Awaiting review</p>
          </CardContent>
        </Card>

        <Card className="stat-card stat-card-warning" data-testid="card-travel-hours">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Travel Hours</CardTitle>
            <div className="icon-gradient-warning p-2 rounded-md">
              <Car className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="kpi-value" data-testid="text-travel-hours">
              {isLoading ? <Skeleton className="h-8 w-16" /> : totalTravelHours.toFixed(1)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Time in transit</p>
          </CardContent>
        </Card>

        <Card className="stat-card stat-card-warning" data-testid="card-travel-km">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Travel KM</CardTitle>
            <div className="icon-gradient-warning p-2 rounded-md">
              <MapPin className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="kpi-value" data-testid="text-travel-km">
              {isLoading ? <Skeleton className="h-8 w-16" /> : `${totalTravelKm.toFixed(1)}`}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Distance traveled</p>
          </CardContent>
        </Card>
      </div>

      <Card className="animate-fade-in">
        <CardHeader>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Filter className="h-5 w-5" />
                Filters
              </CardTitle>
              <CardDescription>Filter entries by employee, job, status, type, or date</CardDescription>
            </div>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} data-testid="button-clear-filters">
                Clear Filters
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                Employee
              </Label>
              {isLoadingEmployees ? (
                <Skeleton className="h-9 w-full" />
              ) : (
                <Select value={selectedEmployeeId} onValueChange={setSelectedEmployeeId}>
                  <SelectTrigger data-testid="select-filter-employee">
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
              )}
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Briefcase className="h-4 w-4" />
                Job
              </Label>
              {isLoadingJobs ? (
                <Skeleton className="h-9 w-full" />
              ) : (
                <Select value={selectedJobId} onValueChange={setSelectedJobId}>
                  <SelectTrigger data-testid="select-filter-job">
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
            </div>

            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                <SelectTrigger data-testid="select-filter-status">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All Statuses</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={selectedType} onValueChange={setSelectedType}>
                <SelectTrigger data-testid="select-filter-type">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All</SelectItem>
                  <SelectItem value="work">Work Only</SelectItem>
                  <SelectItem value="travel">Travel Only</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Start Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !startDate && "text-muted-foreground"
                    )}
                    data-testid="button-start-date"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {startDate ? format(startDate, "dd/MM/yyyy") : "Pick a date"}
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
            </div>

            <div className="space-y-2">
              <Label>End Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !endDate && "text-muted-foreground"
                    )}
                    data-testid="button-end-date"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {endDate ? format(endDate, "dd/MM/yyyy") : "Pick a date"}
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
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="animate-fade-in">
        <CardHeader>
          <CardTitle className="jt-page-title">Time Entries & Travel</CardTitle>
          <CardDescription>
            {unifiedEntries.length} {unifiedEntries.length === 1 ? "entry" : "entries"} found
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : unifiedEntries.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="jt-table-header border-b">
                    <TableHead className="w-12">
                      <Checkbox
                        checked={allSelectableSelected}
                        onCheckedChange={handleSelectAllWork}
                        disabled={selectableWorkEntries.length === 0}
                        data-testid="checkbox-select-all"
                      />
                    </TableHead>
                    <TableHead className="font-semibold">Type</TableHead>
                    <TableHead className="font-semibold">Employee</TableHead>
                    <TableHead className="font-semibold">Job</TableHead>
                    <TableHead className="font-semibold">Date</TableHead>
                    <TableHead className="font-semibold">Time/Duration</TableHead>
                    <TableHead className="font-semibold">Distance</TableHead>
                    <TableHead className="font-semibold">Status</TableHead>
                    <TableHead className="w-24 font-semibold">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {unifiedEntries.map((entry) => {
                    if (entry.type === "work" && entry.workData) {
                      const workEntry = entry.workData;
                      return (
                        <TableRow key={`work-${workEntry.id}`} className="table-row-premium" data-testid={`row-time-entry-${workEntry.id}`}>
                          <TableCell>
                            <Checkbox
                              checked={selectedWorkIds.has(workEntry.id)}
                              onCheckedChange={(checked) => handleSelectOneWork(workEntry.id, checked as boolean)}
                              disabled={workEntry.status !== "pending"}
                              data-testid={`checkbox-entry-${workEntry.id}`}
                            />
                          </TableCell>
                          <TableCell>
                            <Badge 
                              className="badge-gradient-success"
                              data-testid="badge-type-work"
                            >
                              <Clock className="h-3 w-3 mr-1" />
                              Work
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium" data-testid={`text-employee-${workEntry.id}`}>
                              {getEmployeeName(workEntry.employeeId)}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div 
                              className={cn("text-sm", !workEntry.jobName && "text-muted-foreground")}
                              data-testid={`text-job-${workEntry.id}`}
                            >
                              {workEntry.jobName || "No job assigned"}
                            </div>
                          </TableCell>
                          <TableCell data-testid={`text-date-${workEntry.id}`}>
                            {formatDateDisplay(workEntry.clockIn)}
                          </TableCell>
                          <TableCell data-testid={`text-hours-${workEntry.id}`}>
                            <span className="font-medium">
                              {workEntry.totalHours ? `${workEntry.totalHours.toFixed(2)} hrs` : "-"}
                            </span>
                            <div className="text-xs text-muted-foreground">
                              {formatTimeDisplay(workEntry.clockIn)} - {formatTimeDisplay(workEntry.clockOut)}
                            </div>
                          </TableCell>
                          <TableCell className="text-muted-foreground">-</TableCell>
                          <TableCell>
                            <Badge
                              className={getStatusBadgeClass(workEntry.status)}
                              data-testid={`badge-status-${workEntry.id}`}
                            >
                              {getStatusLabel(workEntry.status)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleOpenEditDialog(workEntry)}
                                data-testid={`button-edit-${workEntry.id}`}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              {workEntry.status === "pending" && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setRejectingEntry(workEntry)}
                                  data-testid={`button-reject-${workEntry.id}`}
                                >
                                  <XCircle className="h-4 w-4 text-destructive" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    } else if (entry.type === "travel" && entry.travelData) {
                      const travelEntry = entry.travelData;
                      const isPending = travelEntry.status === "completed";
                      return (
                        <TableRow key={`travel-${travelEntry.id}`} className="table-row-premium" data-testid={`row-travel-entry-${travelEntry.id}`}>
                          <TableCell>
                            <Checkbox
                              disabled={true}
                              data-testid={`checkbox-travel-${travelEntry.id}`}
                            />
                          </TableCell>
                          <TableCell>
                            <Badge 
                              className="badge-gradient-warning"
                              data-testid="badge-type-travel"
                            >
                              <Car className="h-3 w-3 mr-1" />
                              Travel
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium" data-testid={`text-travel-employee-${travelEntry.id}`}>
                              {getEmployeeName(travelEntry.employeeId)}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div 
                              className={cn("text-sm", !travelEntry.jobName && "text-muted-foreground")}
                              data-testid={`text-travel-job-${travelEntry.id}`}
                            >
                              {travelEntry.jobName || "No destination"}
                            </div>
                          </TableCell>
                          <TableCell data-testid={`text-travel-date-${travelEntry.id}`}>
                            {formatDateDisplay(travelEntry.startTime)}
                          </TableCell>
                          <TableCell data-testid={`text-travel-time-${travelEntry.id}`}>
                            <span className="font-medium">
                              {formatTravelHours(travelEntry.travelHours)}
                            </span>
                            <div className="text-xs text-muted-foreground">
                              {formatTimeDisplay(travelEntry.startTime)} - {formatTimeDisplay(travelEntry.endTime)}
                            </div>
                          </TableCell>
                          <TableCell data-testid={`text-travel-distance-${travelEntry.id}`}>
                            <span className="font-medium">{formatDistance(travelEntry.distanceKm)}</span>
                          </TableCell>
                          <TableCell>
                            <Badge
                              className={getStatusBadgeClass(isPending ? "pending" : travelEntry.status)}
                              data-testid={`badge-travel-status-${travelEntry.id}`}
                            >
                              {getStatusLabel(isPending ? "pending" : travelEntry.status)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {isPending && (
                              <div className="flex gap-1">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => approveTravelMutation.mutate(travelEntry.id)}
                                  disabled={approveTravelMutation.isPending}
                                  data-testid={`button-approve-travel-${travelEntry.id}`}
                                >
                                  <CheckCircle className="h-4 w-4 text-green-600" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setRejectingTravel(travelEntry)}
                                  data-testid={`button-reject-travel-${travelEntry.id}`}
                                >
                                  <XCircle className="h-4 w-4 text-destructive" />
                                </Button>
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    }
                    return null;
                  })}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No entries found</p>
              {hasFilters && (
                <Button variant="ghost" onClick={clearFilters} className="mt-2" data-testid="button-clear-filters-empty">
                  Clear filters
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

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
                    <Badge className={getStatusBadgeClass(editingEntry.status)} data-testid="badge-dialog-status">
                      {getStatusLabel(editingEntry.status)}
                    </Badge>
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
    </div>
  );
}
