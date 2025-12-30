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
import { Clock, CalendarIcon, CheckCircle, XCircle, Filter, Users, Briefcase, Timer, Download } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TimeEntry, Employee, JobtreadJob } from "@shared/schema";

function getStatusBadgeVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "approved":
      return "default";
    case "rejected":
      return "destructive";
    case "pending":
    default:
      return "outline";
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "approved":
      return "Approved";
    case "rejected":
      return "Rejected";
    case "pending":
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

export default function TimesheetsPage() {
  const { toast } = useToast();
  
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("__all__");
  const [selectedJobId, setSelectedJobId] = useState<string>("__all__");
  const [selectedStatus, setSelectedStatus] = useState<string>("__all__");
  const [startDate, setStartDate] = useState<Date | undefined>();
  const [endDate, setEndDate] = useState<Date | undefined>();
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [rejectingEntry, setRejectingEntry] = useState<TimeEntry | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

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

  const approveMutation = useMutation({
    mutationFn: async (ids: number[]) => {
      const response = await apiRequest("POST", "/api/time-entries/approve", { ids });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      setSelectedIds(new Set());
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

  const employeeMap = useMemo(() => {
    if (!employees) return new Map<number, Employee>();
    return new Map(employees.map((e) => [e.id, e]));
  }, [employees]);

  const getEmployeeName = (employeeId: number): string => {
    const employee = employeeMap.get(employeeId);
    if (!employee) return `Employee #${employeeId}`;
    return `${employee.firstName} ${employee.lastName}`;
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked && timeEntries) {
      const pendingIds = timeEntries
        .filter((e) => e.status === "pending" && e.clockOut)
        .map((e) => e.id);
      setSelectedIds(new Set(pendingIds));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectOne = (id: number, checked: boolean) => {
    const newSet = new Set(selectedIds);
    if (checked) {
      newSet.add(id);
    } else {
      newSet.delete(id);
    }
    setSelectedIds(newSet);
  };

  const handleApproveSelected = () => {
    if (selectedIds.size > 0) {
      approveMutation.mutate(Array.from(selectedIds));
    }
  };

  const handleReject = () => {
    if (rejectingEntry && rejectionReason.trim()) {
      rejectMutation.mutate({ id: rejectingEntry.id, reason: rejectionReason.trim() });
    }
  };

  const clearFilters = () => {
    setSelectedEmployeeId("__all__");
    setSelectedJobId("__all__");
    setSelectedStatus("__all__");
    setStartDate(undefined);
    setEndDate(undefined);
  };

  const hasFilters = (selectedEmployeeId && selectedEmployeeId !== "__all__") || 
    (selectedJobId && selectedJobId !== "__all__") || 
    (selectedStatus && selectedStatus !== "__all__") || 
    startDate || endDate;

  const completedEntries = timeEntries?.filter((e) => e.clockOut) || [];
  const pendingApprovalCount = completedEntries.filter((e) => e.status === "pending").length;
  const totalHours = completedEntries.reduce((sum, e) => sum + (e.totalHours || 0), 0);

  const handleExportPayroll = () => {
    if (!completedEntries.length) {
      toast({
        title: "No Data",
        description: "There are no entries to export.",
        variant: "destructive",
      });
      return;
    }

    const csvRows: string[] = [];
    csvRows.push("Employee,Job,Date,Clock In,Clock Out,Break (mins),Hours,Hourly Rate,Total Pay,Status");
    
    completedEntries.forEach((entry) => {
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
      description: `Exported ${completedEntries.length} entries to CSV.`,
    });
  };

  const selectableEntries = completedEntries.filter((e) => e.status === "pending");
  const allSelectableSelected = selectableEntries.length > 0 && 
    selectableEntries.every((e) => selectedIds.has(e.id));

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Timesheets</h1>
          <p className="text-muted-foreground">View and manage all time entries</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={handleExportPayroll}
            disabled={!completedEntries.length}
            data-testid="button-export-payroll"
          >
            <Download className="h-4 w-4 mr-2" />
            Export Payroll
          </Button>
          {selectedIds.size > 0 && (
            <Button
              onClick={handleApproveSelected}
              disabled={approveMutation.isPending}
              data-testid="button-approve-selected"
            >
              <CheckCircle className="h-4 w-4 mr-2" />
              {approveMutation.isPending ? "Approving..." : `Approve Selected (${selectedIds.size})`}
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Entries</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-entries">
              {isLoadingEntries ? <Skeleton className="h-8 w-12" /> : completedEntries.length}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Hours</CardTitle>
            <Timer className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-hours">
              {isLoadingEntries ? <Skeleton className="h-8 w-16" /> : totalHours.toFixed(1)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Approval</CardTitle>
            <Users className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-pending-count">
              {isLoadingEntries ? <Skeleton className="h-8 w-12" /> : pendingApprovalCount}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Filter className="h-5 w-5" />
                Filters
              </CardTitle>
              <CardDescription>Filter time entries by employee, job, status, or date</CardDescription>
            </div>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} data-testid="button-clear-filters">
                Clear Filters
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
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

      <Card>
        <CardHeader>
          <CardTitle>Time Entries</CardTitle>
          <CardDescription>
            {completedEntries.length} {completedEntries.length === 1 ? "entry" : "entries"} found
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingEntries ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : completedEntries.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">
                      <Checkbox
                        checked={allSelectableSelected}
                        onCheckedChange={handleSelectAll}
                        disabled={selectableEntries.length === 0}
                        data-testid="checkbox-select-all"
                      />
                    </TableHead>
                    <TableHead>Employee</TableHead>
                    <TableHead>Job</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Clock In</TableHead>
                    <TableHead>Clock Out</TableHead>
                    <TableHead>Break</TableHead>
                    <TableHead>Total Hours</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-24">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {completedEntries.map((entry) => (
                    <TableRow key={entry.id} data-testid={`row-time-entry-${entry.id}`}>
                      <TableCell>
                        <Checkbox
                          checked={selectedIds.has(entry.id)}
                          onCheckedChange={(checked) => handleSelectOne(entry.id, checked as boolean)}
                          disabled={entry.status !== "pending"}
                          data-testid={`checkbox-entry-${entry.id}`}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="font-medium" data-testid={`text-employee-${entry.id}`}>
                          {getEmployeeName(entry.employeeId)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div 
                          className={cn("text-sm", !entry.jobName && "text-muted-foreground")}
                          data-testid={`text-job-${entry.id}`}
                        >
                          {entry.jobName || "No job assigned"}
                        </div>
                      </TableCell>
                      <TableCell data-testid={`text-date-${entry.id}`}>
                        {formatDateDisplay(entry.clockIn)}
                      </TableCell>
                      <TableCell data-testid={`text-clock-in-${entry.id}`}>
                        {formatTimeDisplay(entry.clockIn)}
                      </TableCell>
                      <TableCell data-testid={`text-clock-out-${entry.id}`}>
                        {formatTimeDisplay(entry.clockOut)}
                      </TableCell>
                      <TableCell data-testid={`text-break-${entry.id}`}>
                        {entry.breakMinutes || 0} min
                      </TableCell>
                      <TableCell data-testid={`text-hours-${entry.id}`}>
                        <span className="font-medium">
                          {entry.totalHours ? entry.totalHours.toFixed(2) : "-"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={getStatusBadgeVariant(entry.status)}
                          data-testid={`badge-status-${entry.id}`}
                        >
                          {getStatusLabel(entry.status)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {entry.status === "pending" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setRejectingEntry(entry)}
                            data-testid={`button-reject-${entry.id}`}
                          >
                            <XCircle className="h-4 w-4 text-destructive" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No time entries found</p>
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
              onClick={handleReject}
              disabled={!rejectionReason.trim() || rejectMutation.isPending}
              data-testid="button-confirm-reject"
            >
              {rejectMutation.isPending ? "Rejecting..." : "Reject Entry"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
