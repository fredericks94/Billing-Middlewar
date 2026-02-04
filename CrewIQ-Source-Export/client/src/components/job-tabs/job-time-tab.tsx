import { useState, lazy, Suspense } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Plus, Clock, Play, User, X, Save, Loader2, Calendar } from "lucide-react";
import type { JobtreadJob, TimeEntry, Employee } from "@shared/schema";

const JobScheduleTab = lazy(() => import("./job-schedule-tab"));

interface JobTimeTabProps {
  jobId: string;
  job: JobtreadJob;
}

function formatTime(date: Date | string | null): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleTimeString("en-AU", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function formatDate(date: Date | string | null): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function formatDateTimeLocal(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export default function JobTimeTab({ jobId, job }: JobTimeTabProps) {
  const { toast } = useToast();
  const [drawerOpen, setDrawerOpen] = useState(false);
  
  const now = new Date();
  const defaultClockIn = formatDateTimeLocal(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 7, 0));
  const defaultClockOut = formatDateTimeLocal(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 15, 30));
  
  const [selectedEmployee, setSelectedEmployee] = useState<string>("");
  const [clockIn, setClockIn] = useState(defaultClockIn);
  const [clockOut, setClockOut] = useState(defaultClockOut);
  const [breakMinutes, setBreakMinutes] = useState("30");
  const [notes, setNotes] = useState("");

  // Use the numeric job.id for querying time entries (stored as job_id in database)
  // Time entries are stored with the numeric ID, not the jobtreadId from the URL
  const numericJobId = String(job.id);

  const { data: timeEntries, isLoading } = useQuery<TimeEntry[]>({
    queryKey: ["/api/time-entries", numericJobId],
    queryFn: async () => {
      const res = await fetch(`/api/time-entries?jobId=${numericJobId}`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const { data: employees = [] } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  const activeEmployees = employees.filter((emp) => emp.status === "active");

  const createMutation = useMutation({
    mutationFn: async (data: {
      employeeId: number;
      jobId: string;
      jobName: string;
      clockIn: string;
      clockOut: string;
      breakMinutes: number;
      notes?: string;
    }) => {
      const res = await apiRequest("POST", "/api/time-entries", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries", numericJobId] });
      toast({
        title: "Time Entry Added",
        description: "The time entry has been saved successfully.",
      });
      handleCloseDrawer();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error?.message || "Failed to add time entry. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleOpenDrawer = () => {
    const now = new Date();
    setClockIn(formatDateTimeLocal(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 7, 0)));
    setClockOut(formatDateTimeLocal(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 15, 30)));
    setSelectedEmployee("");
    setBreakMinutes("30");
    setNotes("");
    setDrawerOpen(true);
  };

  const handleCloseDrawer = () => {
    setDrawerOpen(false);
  };

  const handleSubmit = () => {
    if (!selectedEmployee) {
      toast({
        title: "Required Field",
        description: "Please select an employee.",
        variant: "destructive",
      });
      return;
    }

    if (!clockIn) {
      toast({
        title: "Required Field",
        description: "Please set a clock in time.",
        variant: "destructive",
      });
      return;
    }

    if (!clockOut) {
      toast({
        title: "Required Field",
        description: "Please set a clock out time.",
        variant: "destructive",
      });
      return;
    }

    const clockInDate = new Date(clockIn);
    const clockOutDate = new Date(clockOut);

    if (clockOutDate <= clockInDate) {
      toast({
        title: "Invalid Times",
        description: "Clock out time must be after clock in time.",
        variant: "destructive",
      });
      return;
    }

    createMutation.mutate({
      employeeId: parseInt(selectedEmployee),
      jobId: numericJobId,
      jobName: job.name,
      clockIn: clockInDate.toISOString(),
      clockOut: clockOutDate.toISOString(),
      breakMinutes: parseInt(breakMinutes) || 0,
      notes: notes || undefined,
    });
  };

  const totalHours = timeEntries?.reduce((sum, entry) => 
    sum + (entry.totalHours || 0), 0
  ) || 0;

  const getEmployeeName = (employeeId: number | null) => {
    if (!employeeId) return "Unknown";
    const emp = employees.find((e) => e.id === employeeId);
    if (emp) return `${emp.firstName} ${emp.lastName}`;
    return `Employee #${employeeId}`;
  };

  if (isLoading) {
    return (
      <div className="p-4">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/4"></div>
          <div className="h-32 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <Tabs defaultValue="time-entries">
        <TabsList>
          <TabsTrigger value="time-entries" data-testid="tab-time-entries">
            <Clock className="h-4 w-4 mr-2" />
            Time Entries
          </TabsTrigger>
          <TabsTrigger value="schedule" data-testid="tab-schedule">
            <Calendar className="h-4 w-4 mr-2" />
            Schedule
          </TabsTrigger>
        </TabsList>

        <TabsContent value="time-entries" className="mt-4 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">Time Tracking</h2>
              <p className="text-sm text-muted-foreground">
                {totalHours.toFixed(1)} hours logged
              </p>
            </div>
            <Button data-testid="button-log-time" onClick={handleOpenDrawer}>
              <Plus className="h-4 w-4 mr-2" />
              Log Time
            </Button>
          </div>

          {timeEntries?.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="p-4 bg-primary/10 dark:bg-primary/20 rounded-full mb-4">
              <Clock className="h-12 w-12 text-primary" />
            </div>
            <h3 className="text-lg font-medium mb-2">No Time Entries</h3>
            <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
              Time entries for this job will appear here.
            </p>
            <Button data-testid="button-add-time" onClick={handleOpenDrawer}>
              <Clock className="h-4 w-4 mr-2" />
              Add Time Entry
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {timeEntries?.map((entry) => (
            <Card key={entry.id} data-testid={`time-entry-${entry.id}`}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 dark:bg-primary/20 rounded-full">
                      <User className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">
                        {getEmployeeName(entry.employeeId)}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {formatDate(entry.clockIn)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">
                      {entry.totalHours?.toFixed(1) || "0.0"}h
                    </p>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span>{formatTime(entry.clockIn)}</span>
                      <span>-</span>
                      <span>{entry.clockOut ? formatTime(entry.clockOut) : "Active"}</span>
                    </div>
                  </div>
                </div>
                {!entry.clockOut && (
                  <Badge variant="outline" className="mt-2 text-green-600 border-green-600">
                    <Play className="h-3 w-3 mr-1" />
                    Clocked In
                  </Badge>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
        </TabsContent>

        <TabsContent value="schedule" className="mt-4">
          <Suspense fallback={
            <div className="space-y-4">
              <Skeleton className="h-8 w-1/4" />
              <Skeleton className="h-64 w-full" />
            </div>
          }>
            <JobScheduleTab jobId={jobId} job={job} />
          </Suspense>
        </TabsContent>
      </Tabs>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col">
          <SheetHeader className="p-6 pb-4 border-b shrink-0">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <SheetTitle className="text-xl" data-testid="drawer-title-add-time">
                  Add Time Entry
                </SheetTitle>
                <SheetDescription className="mt-1 truncate">
                  {job.name}
                </SheetDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={handleCloseDrawer} data-testid="button-close-drawer">
                <X className="h-5 w-5" />
              </Button>
            </div>
          </SheetHeader>

          <ScrollArea className="flex-1">
            <div className="p-6 space-y-6">
              <div className="space-y-2">
                <Label htmlFor="employee">Employee *</Label>
                <Select value={selectedEmployee} onValueChange={setSelectedEmployee}>
                  <SelectTrigger id="employee" data-testid="select-employee">
                    <SelectValue placeholder="Select employee" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeEmployees.map((emp) => (
                      <SelectItem key={emp.id} value={String(emp.id)}>
                        {emp.firstName} {emp.lastName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="clockIn">Clock In *</Label>
                <Input
                  id="clockIn"
                  type="datetime-local"
                  value={clockIn}
                  onChange={(e) => setClockIn(e.target.value)}
                  data-testid="input-clock-in"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="clockOut">Clock Out *</Label>
                <Input
                  id="clockOut"
                  type="datetime-local"
                  value={clockOut}
                  onChange={(e) => setClockOut(e.target.value)}
                  data-testid="input-clock-out"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="breakMinutes">Break (minutes)</Label>
                <Input
                  id="breakMinutes"
                  type="number"
                  min="0"
                  max="480"
                  value={breakMinutes}
                  onChange={(e) => setBreakMinutes(e.target.value)}
                  data-testid="input-break-minutes"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  placeholder="Optional notes about the work performed..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="min-h-20"
                  data-testid="textarea-notes"
                />
              </div>
            </div>
          </ScrollArea>

          <div className="p-6 border-t shrink-0">
            <Button
              onClick={handleSubmit}
              disabled={createMutation.isPending}
              className="w-full"
              data-testid="button-save-time-entry"
            >
              {createMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Save Time Entry
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
