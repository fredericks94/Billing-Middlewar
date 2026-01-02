import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format, startOfWeek, startOfMonth, endOfMonth, addDays, addWeeks, subWeeks, addMonths, subMonths, isSameDay, isSameMonth, parseISO, eachDayOfInterval, endOfWeek } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronLeft, ChevronRight, Calendar, Plus, GripVertical, X, User, ChevronDown, ChevronUp, Truck, Building, LayoutGrid, List, ClipboardList, Briefcase } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Employee, ScheduleAssignment, JobTask } from "@shared/schema";

type ViewMode = "week" | "month";

interface JobtreadJob {
  id: number;
  jobtreadId: string;
  name: string;
  number: string | null;
  customerName: string | null;
  address: string | null;
  status: string | null;
}

interface Vendor {
  id: number;
  name: string;
  email?: string;
}

const TASK_TYPES = ["Battens", "Hanging", "Trowelling", "Cornices", "Insulation", "General"];

const TASK_COLORS: Record<string, string> = {
  "Battens": "bg-blue-100 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700",
  "Hanging": "bg-green-100 dark:bg-green-900/30 border-green-300 dark:border-green-700",
  "Trowelling": "bg-orange-100 dark:bg-orange-900/30 border-orange-300 dark:border-orange-700",
  "Cornices": "bg-purple-100 dark:bg-purple-900/30 border-purple-300 dark:border-purple-700",
  "Insulation": "bg-pink-100 dark:bg-pink-900/30 border-pink-300 dark:border-pink-700",
  "General": "bg-gray-100 dark:bg-gray-800/30 border-gray-300 dark:border-gray-600",
};

export default function Schedule() {
  const { toast } = useToast();
  const [viewMode, setViewMode] = useState<ViewMode>("week");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [currentWeekStart, setCurrentWeekStart] = useState(() => 
    startOfWeek(new Date(), { weekStartsOn: 1 })
  );
  const [draggedAssignment, setDraggedAssignment] = useState<ScheduleAssignment | null>(null);
  const [draggedTask, setDraggedTask] = useState<JobTask | null>(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [newAssignment, setNewAssignment] = useState({ 
    jobId: "", 
    taskType: "", 
    jobTaskId: "",
    assigneeType: "employee" as "employee" | "vendor",
    vendorId: "",
    vendorName: ""
  });
  const [isUnscheduledPanelOpen, setIsUnscheduledPanelOpen] = useState(true);
  const [selectedJobFilter, setSelectedJobFilter] = useState<string>("__all__");

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDays(currentWeekStart, i));
  }, [currentWeekStart]);

  const monthDays = useMemo(() => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: calStart, end: calEnd });
  }, [currentDate]);

  const dateRange = useMemo(() => {
    if (viewMode === "week") {
      return {
        start: format(weekDays[0], "yyyy-MM-dd"),
        end: format(weekDays[6], "yyyy-MM-dd"),
      };
    } else {
      return {
        start: format(monthDays[0], "yyyy-MM-dd"),
        end: format(monthDays[monthDays.length - 1], "yyyy-MM-dd"),
      };
    }
  }, [viewMode, weekDays, monthDays]);

  const startDate = dateRange.start;
  const endDate = dateRange.end;

  const { data: employees = [], isLoading: loadingEmployees } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  const { data: jobs = [] } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/jobs"],
  });

  const { data: assignments = [], isLoading: loadingAssignments } = useQuery<ScheduleAssignment[]>({
    queryKey: ["/api/schedule-assignments", startDate, endDate],
    queryFn: async () => {
      const res = await fetch(`/api/schedule-assignments?startDate=${startDate}&endDate=${endDate}`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const { data: unscheduledTasks = [] } = useQuery<JobTask[]>({
    queryKey: ["/api/job-tasks", { unscheduled: true }],
  });

  const { data: jobTasks = [] } = useQuery<JobTask[]>({
    queryKey: ["/api/job-tasks", { jobId: newAssignment.jobId }],
    enabled: !!newAssignment.jobId,
  });

  const createMutation = useMutation({
    mutationFn: async (data: { 
      employeeId?: number; 
      jobId: string; 
      assignedDate: string; 
      taskType: string;
      jobTaskId?: number;
      assigneeType?: string;
      vendorId?: number;
      vendorName?: string;
    }) => {
      return apiRequest("POST", "/api/schedule-assignments", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule-assignments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/job-tasks"] });
      setIsAddDialogOpen(false);
      setNewAssignment({ jobId: "", taskType: "", jobTaskId: "", assigneeType: "employee", vendorId: "", vendorName: "" });
      toast({ title: "Assignment created" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<ScheduleAssignment> }) => {
      return apiRequest("PATCH", `/api/schedule-assignments/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule-assignments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/job-tasks"] });
      toast({ title: "Assignment moved" });
    },
    onError: (error) => {
      toast({ title: "Failed to move assignment", variant: "destructive" });
      console.error("Update error:", error);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/schedule-assignments/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule-assignments"] });
      toast({ title: "Assignment removed" });
    },
  });

  const scheduleTaskMutation = useMutation({
    mutationFn: async ({ taskId, employeeId, date }: { taskId: number; employeeId: number; date: string }) => {
      await apiRequest("PATCH", `/api/job-tasks/${taskId}`, {
        scheduledStartDate: date,
        assignedEmployeeId: employeeId,
        status: "scheduled",
      });
      const task = unscheduledTasks.find(t => t.id === taskId);
      if (task) {
        return apiRequest("POST", "/api/schedule-assignments", {
          employeeId,
          jobId: task.jobId,
          assignedDate: date,
          taskType: task.taskType,
          jobTaskId: taskId,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule-assignments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/job-tasks"] });
      toast({ title: "Task scheduled" });
    },
    onError: (error) => {
      toast({ title: "Failed to schedule task", variant: "destructive" });
      console.error("Schedule error:", error);
    },
  });

  const activeEmployees = useMemo(() => 
    employees.filter(e => e.status === "active"),
    [employees]
  );

  const getJobInfo = (jobId: string) => {
    const job = jobs.find(j => j.jobtreadId === jobId);
    return job || null;
  };

  const filteredAssignments = useMemo(() => {
    if (selectedJobFilter === "__all__") return assignments;
    return assignments.filter(a => a.jobId === selectedJobFilter);
  }, [assignments, selectedJobFilter]);

  const getAssignmentsForCell = (employeeId: number, date: Date) => {
    const dateStr = format(date, "yyyy-MM-dd");
    return filteredAssignments.filter(
      a => a.employeeId === employeeId && a.assignedDate === dateStr
    );
  };

  const groupedUnscheduledTasks = useMemo(() => {
    const grouped: Record<string, { job: JobtreadJob | null; tasks: JobTask[] }> = {};
    unscheduledTasks.forEach(task => {
      if (!grouped[task.jobId]) {
        grouped[task.jobId] = { job: getJobInfo(task.jobId), tasks: [] };
      }
      grouped[task.jobId].tasks.push(task);
    });
    return grouped;
  }, [unscheduledTasks, jobs]);

  const handleDragStart = (e: React.DragEvent, assignment: ScheduleAssignment) => {
    setDraggedAssignment(assignment);
    setDraggedTask(null);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleTaskDragStart = (e: React.DragEvent, task: JobTask) => {
    setDraggedTask(task);
    setDraggedAssignment(null);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e: React.DragEvent, employeeId: number, date: Date) => {
    e.preventDefault();
    const newDateStr = format(date, "yyyy-MM-dd");

    if (draggedTask) {
      scheduleTaskMutation.mutate({
        taskId: draggedTask.id,
        employeeId,
        date: newDateStr,
      });
      setDraggedTask(null);
      return;
    }

    if (!draggedAssignment) return;
    
    if (draggedAssignment.employeeId !== employeeId || draggedAssignment.assignedDate !== newDateStr) {
      updateMutation.mutate({
        id: draggedAssignment.id,
        data: {
          employeeId,
          assignedDate: newDateStr,
        },
      });
    }
    setDraggedAssignment(null);
  };

  const handleAddClick = (employeeId: number, date: Date) => {
    setSelectedEmployee(employeeId);
    setSelectedDate(format(date, "yyyy-MM-dd"));
    setNewAssignment({ jobId: "", taskType: "", jobTaskId: "", assigneeType: "employee", vendorId: "", vendorName: "" });
    setIsAddDialogOpen(true);
  };

  const handleCreateAssignment = () => {
    if (!selectedDate || !newAssignment.jobId) return;
    
    if (newAssignment.assigneeType === "employee" && !selectedEmployee) return;
    
    const data: any = {
      jobId: newAssignment.jobId,
      assignedDate: selectedDate,
      taskType: newAssignment.taskType || "General",
      assigneeType: newAssignment.assigneeType,
    };

    if (newAssignment.assigneeType === "employee" && selectedEmployee) {
      data.employeeId = selectedEmployee;
    } else if (newAssignment.assigneeType === "vendor" && newAssignment.vendorName) {
      data.vendorName = newAssignment.vendorName;
    }

    if (newAssignment.jobTaskId) {
      data.jobTaskId = parseInt(newAssignment.jobTaskId);
    }
    
    createMutation.mutate(data);
  };

  const isLoading = loadingEmployees || loadingAssignments;

  const [isMobileTasksOpen, setIsMobileTasksOpen] = useState(false);

  const UnscheduledTasksContent = () => (
    <div className="p-3 space-y-3">
      {Object.keys(groupedUnscheduledTasks).length === 0 ? (
        <div className="text-center py-4 text-sm text-muted-foreground">
          No unscheduled tasks
        </div>
      ) : (
        Object.entries(groupedUnscheduledTasks).map(([jobId, { job, tasks }]) => (
          <Card key={jobId} className="p-3">
            <div className="font-medium text-sm mb-2 flex items-center gap-2">
              <Building className="h-3 w-3" />
              <span className="truncate">{job?.name || jobId}</span>
              {job?.number && (
                <span className="text-xs text-muted-foreground">#{job.number}</span>
              )}
            </div>
            <div className="space-y-1">
              {tasks.map((task) => {
                const taskColor = TASK_COLORS[task.taskType] || TASK_COLORS.General;
                return (
                  <div
                    key={task.id}
                    draggable
                    onDragStart={(e) => handleTaskDragStart(e, task)}
                    className={`group rounded-md border p-2 cursor-grab active:cursor-grabbing ${taskColor} transition-all hover:shadow-md`}
                    data-testid={`unscheduled-task-${task.id}`}
                  >
                    <div className="flex items-center gap-2">
                      <GripVertical className="h-3 w-3 text-muted-foreground opacity-50 group-hover:opacity-100" />
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-xs truncate">
                          {task.name}
                        </div>
                        <div className="flex items-center gap-1 mt-1 flex-wrap">
                          <Badge variant="secondary" className="text-[10px] px-1 py-0">
                            {task.taskType}
                          </Badge>
                          {task.estimatedDays && (
                            <span className="text-[10px] text-muted-foreground">
                              {task.estimatedDays}d
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        ))
      )}
    </div>
  );

  return (
    <div className="flex h-full flex-col md:flex-row">
      <div className="flex flex-col flex-1 min-w-0">
        <div className="flex flex-col gap-3 p-3 md:p-4 border-b bg-background sticky top-0 z-10">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Calendar className="h-5 w-5 text-muted-foreground flex-shrink-0" />
              <h1 className="text-lg md:text-xl font-semibold truncate" data-testid="text-schedule-title">Schedule</h1>
            </div>
            
            <div className="flex items-center gap-2">
              <Sheet open={isMobileTasksOpen} onOpenChange={setIsMobileTasksOpen}>
                <SheetTrigger asChild>
                  <Button variant="outline" size="icon" className="md:hidden" data-testid="button-mobile-tasks">
                    <ClipboardList className="h-4 w-4" />
                    {unscheduledTasks.length > 0 && (
                      <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-primary text-[10px] text-primary-foreground flex items-center justify-center">
                        {unscheduledTasks.length}
                      </span>
                    )}
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-[300px] sm:w-[350px] p-0">
                  <SheetHeader className="p-4 border-b">
                    <SheetTitle className="flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      Unscheduled Tasks
                      <Badge variant="secondary">{unscheduledTasks.length}</Badge>
                    </SheetTitle>
                  </SheetHeader>
                  <ScrollArea className="h-[calc(100vh-80px)]">
                    <UnscheduledTasksContent />
                  </ScrollArea>
                </SheetContent>
              </Sheet>
              
              <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as ViewMode)}>
                <TabsList className="h-8 md:h-9">
                  <TabsTrigger value="week" className="text-xs md:text-sm px-2 md:px-3" data-testid="tab-week">
                    <List className="h-3 w-3 md:h-4 md:w-4 mr-1 md:mr-2" />
                    <span className="hidden sm:inline">Week</span>
                  </TabsTrigger>
                  <TabsTrigger value="month" className="text-xs md:text-sm px-2 md:px-3" data-testid="tab-month">
                    <LayoutGrid className="h-3 w-3 md:h-4 md:w-4 mr-1 md:mr-2" />
                    <span className="hidden sm:inline">Month</span>
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Select value={selectedJobFilter} onValueChange={setSelectedJobFilter}>
              <SelectTrigger className="h-8 w-36 md:w-44 text-xs" data-testid="select-job-filter">
                <Briefcase className="h-3 w-3 mr-1" />
                <SelectValue placeholder="All Jobs" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Jobs</SelectItem>
                {jobs.map((job) => (
                  <SelectItem key={job.jobtreadId} value={job.jobtreadId}>
                    {job.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-center gap-1 md:gap-2">
            <Button 
              variant="outline" 
              size="icon"
              className="h-8 w-8 md:h-9 md:w-9"
              onClick={() => {
                if (viewMode === "week") {
                  setCurrentWeekStart(subWeeks(currentWeekStart, 1));
                } else {
                  setCurrentDate(subMonths(currentDate, 1));
                }
              }}
              data-testid="button-prev"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              className="h-8 md:h-9 text-xs md:text-sm px-2 md:px-3"
              onClick={() => {
                setCurrentWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }));
                setCurrentDate(new Date());
              }}
              data-testid="button-today"
            >
              Today
            </Button>
            
            <span className="min-w-[120px] md:min-w-[200px] text-center font-medium text-xs md:text-sm">
              {viewMode === "week" 
                ? `${format(weekDays[0], "MMM d")} - ${format(weekDays[6], "MMM d, yyyy")}`
                : format(currentDate, "MMMM yyyy")
              }
            </span>
            
            <Button 
              variant="outline" 
              size="icon"
              className="h-8 w-8 md:h-9 md:w-9"
              onClick={() => {
                if (viewMode === "week") {
                  setCurrentWeekStart(addWeeks(currentWeekStart, 1));
                } else {
                  setCurrentDate(addMonths(currentDate, 1));
                }
              }}
              data-testid="button-next"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-x-auto">
          {viewMode === "week" ? (
          <div className="min-w-[700px] md:min-w-[900px]">
            <div className="grid grid-cols-[100px_repeat(7,1fr)] md:grid-cols-[160px_repeat(7,1fr)] gap-px bg-border sticky top-0 z-10">
              <div className="bg-muted p-2 md:p-3 font-medium text-muted-foreground text-xs md:text-sm">
                Employee
              </div>
              {weekDays.map((day, i) => {
                const isToday = isSameDay(day, new Date());
                return (
                  <div 
                    key={i}
                    className={`p-1.5 md:p-3 text-center font-medium ${
                      isToday 
                        ? "bg-primary/10 text-primary" 
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    <div className="text-[10px] md:text-sm">{format(day, "EEE")}</div>
                    <div className={`text-sm md:text-lg ${isToday ? "font-bold" : ""}`}>
                      {format(day, "d")}
                    </div>
                  </div>
                );
              })}
            </div>

            {isLoading ? (
              <div className="p-4 space-y-2">
                {[1, 2, 3, 4, 5].map(i => (
                  <Skeleton key={i} className="h-24 w-full" />
                ))}
              </div>
            ) : activeEmployees.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                No active employees found. Add employees first to schedule work.
              </div>
            ) : (
              activeEmployees.map((employee) => (
                <div 
                  key={employee.id}
                  className="grid grid-cols-[100px_repeat(7,1fr)] md:grid-cols-[160px_repeat(7,1fr)] gap-px bg-border"
                >
                  <div className="bg-card p-2 md:p-3 flex items-start gap-1.5 md:gap-2">
                    <div className="w-6 h-6 md:w-8 md:h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <User className="h-3 w-3 md:h-4 md:w-4 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-medium text-xs md:text-sm truncate">
                        {employee.firstName} {employee.lastName}
                      </div>
                      <div className="text-[10px] md:text-xs text-muted-foreground capitalize hidden md:block">
                        {employee.role?.replace("_", " ")}
                      </div>
                    </div>
                  </div>

                  {weekDays.map((day, dayIndex) => {
                    const cellAssignments = getAssignmentsForCell(employee.id, day);
                    const isToday = isSameDay(day, new Date());
                    
                    return (
                      <div
                        key={dayIndex}
                        className={`bg-card p-1 md:p-2 min-h-[80px] md:min-h-[100px] transition-colors ${
                          isToday ? "bg-primary/5" : ""
                        } ${(draggedTask || draggedAssignment) ? "hover:bg-primary/10" : ""}`}
                        onDragOver={handleDragOver}
                        onDrop={(e) => handleDrop(e, employee.id, day)}
                        data-testid={`cell-${employee.id}-${format(day, "yyyy-MM-dd")}`}
                      >
                        <div className="space-y-1">
                          {cellAssignments.map((assignment) => {
                            const job = getJobInfo(assignment.jobId);
                            const taskColor = TASK_COLORS[assignment.taskType || "General"] || TASK_COLORS.General;
                            
                            return (
                              <div
                                key={assignment.id}
                                draggable
                                onDragStart={(e) => handleDragStart(e, assignment)}
                                className={`group relative rounded border p-1 md:p-2 cursor-grab active:cursor-grabbing ${taskColor} transition-all hover:shadow-md`}
                                data-testid={`assignment-${assignment.id}`}
                              >
                                <div className="flex items-start gap-0.5 md:gap-1">
                                  <GripVertical className="h-3 w-3 text-muted-foreground flex-shrink-0 mt-0.5 opacity-50 group-hover:opacity-100 hidden md:block" />
                                  <div className="flex-1 min-w-0">
                                    <div className="font-medium text-[10px] md:text-xs truncate">
                                      {job?.name || assignment.jobId}
                                    </div>
                                    {job?.number && (
                                      <div className="text-[9px] md:text-[10px] text-muted-foreground hidden md:block">
                                        #{job.number}
                                      </div>
                                    )}
                                    {assignment.taskType && (
                                      <Badge variant="secondary" className="mt-0.5 md:mt-1 text-[9px] md:text-[10px] px-1 py-0">
                                        {assignment.taskType}
                                      </Badge>
                                    )}
                                  </div>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-4 w-4 md:h-5 md:w-5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                                    onClick={() => deleteMutation.mutate(assignment.id)}
                                    data-testid={`button-delete-assignment-${assignment.id}`}
                                  >
                                    <X className="h-2.5 w-2.5 md:h-3 md:w-3" />
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                          
                          <Button
                            variant="ghost"
                            size="sm"
                            className="w-full h-5 md:h-6 text-[10px] md:text-xs opacity-0 hover:opacity-100 focus:opacity-100 transition-opacity"
                            onClick={() => handleAddClick(employee.id, day)}
                            data-testid={`button-add-${employee.id}-${format(day, "yyyy-MM-dd")}`}
                          >
                            <Plus className="h-2.5 w-2.5 md:h-3 md:w-3 mr-0.5 md:mr-1" />
                            <span className="hidden md:inline">Add</span>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))
            )}
          </div>
          ) : (
          <div className="p-2 md:p-4" data-testid="month-view">
            <div className="grid grid-cols-7 gap-0.5 md:gap-1 mb-1">
              {["M", "T", "W", "T", "F", "S", "S"].map((day, idx) => (
                <div key={idx} className="p-1 md:p-2 text-center text-[10px] md:text-sm font-medium text-muted-foreground">
                  <span className="md:hidden">{day}</span>
                  <span className="hidden md:inline">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][idx]}</span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-0.5 md:gap-1">
              {monthDays.map((day) => {
                const dayAssignments = filteredAssignments.filter(
                  a => a.assignedDate === format(day, "yyyy-MM-dd")
                );
                const isCurrentMonth = isSameMonth(day, currentDate);
                const isToday = isSameDay(day, new Date());

                return (
                  <div
                    key={day.toISOString()}
                    className={`min-h-[60px] md:min-h-[100px] p-1 md:p-2 rounded border md:rounded-md cursor-pointer hover-elevate ${
                      isCurrentMonth ? "bg-card" : "bg-muted/30"
                    } ${isToday ? "border-primary border-2" : "border-border/50"}`}
                    onClick={() => {
                      setCurrentWeekStart(startOfWeek(day, { weekStartsOn: 1 }));
                      setViewMode("week");
                    }}
                    data-testid={`calendar-day-${format(day, "yyyy-MM-dd")}`}
                  >
                    <div className="flex items-center justify-between mb-0.5 md:mb-1">
                      <span
                        className={`text-[10px] md:text-sm font-medium ${
                          isToday ? "bg-primary text-primary-foreground rounded-full w-5 h-5 md:w-6 md:h-6 flex items-center justify-center text-[9px] md:text-sm" : ""
                        } ${!isCurrentMonth ? "text-muted-foreground" : ""}`}
                      >
                        {format(day, "d")}
                      </span>
                    </div>
                    <div className="space-y-0.5 overflow-hidden">
                      {dayAssignments.slice(0, 2).map((assignment) => {
                        const job = getJobInfo(assignment.jobId);
                        const taskColor = TASK_COLORS[assignment.taskType || "General"] || TASK_COLORS.General;
                        const employee = activeEmployees.find(e => e.id === assignment.employeeId);
                        return (
                          <div
                            key={assignment.id}
                            className={`text-[9px] md:text-xs p-0.5 md:p-1 rounded truncate ${taskColor}`}
                            data-testid={`month-event-${assignment.id}`}
                          >
                            <span className="font-medium">{employee?.firstName?.charAt(0) || "?"}</span>
                            <span className="hidden md:inline">
                              {" - "}
                              {job?.name || assignment.jobId}
                            </span>
                          </div>
                        );
                      })}
                      {dayAssignments.length > 2 && (
                        <div className="text-[9px] md:text-xs text-muted-foreground">
                          +{dayAssignments.length - 2} more
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          )}
        </div>
      </div>

      <div className="hidden md:flex w-72 lg:w-80 border-l bg-card flex-col">
        <Collapsible open={isUnscheduledPanelOpen} onOpenChange={setIsUnscheduledPanelOpen}>
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              className="w-full justify-between p-4 rounded-none border-b"
              data-testid="button-toggle-unscheduled-panel"
            >
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                <span className="font-medium">Unscheduled Tasks</span>
                <Badge variant="secondary" className="ml-1">
                  {unscheduledTasks.length}
                </Badge>
              </div>
              {isUnscheduledPanelOpen ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ScrollArea className="flex-1 max-h-[calc(100vh-200px)]">
              <UnscheduledTasksContent />
            </ScrollArea>
          </CollapsibleContent>
        </Collapsible>
      </div>

      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Job Assignment</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label>Assignee Type</Label>
              <div className="flex gap-2">
                <Button
                  variant={newAssignment.assigneeType === "employee" ? "default" : "outline"}
                  size="sm"
                  className="flex-1"
                  onClick={() => setNewAssignment(prev => ({ ...prev, assigneeType: "employee" }))}
                  data-testid="button-assignee-employee"
                >
                  <User className="h-4 w-4 mr-2" />
                  Employee
                </Button>
                <Button
                  variant={newAssignment.assigneeType === "vendor" ? "default" : "outline"}
                  size="sm"
                  className="flex-1"
                  onClick={() => setNewAssignment(prev => ({ ...prev, assigneeType: "vendor" }))}
                  data-testid="button-assignee-vendor"
                >
                  <Truck className="h-4 w-4 mr-2" />
                  Vendor
                </Button>
              </div>
            </div>

            {newAssignment.assigneeType === "employee" && (
              <div className="space-y-2">
                <Label>Employee</Label>
                <div className="text-sm text-muted-foreground">
                  {selectedEmployee && activeEmployees.find(e => e.id === selectedEmployee)
                    ? `${activeEmployees.find(e => e.id === selectedEmployee)?.firstName} ${activeEmployees.find(e => e.id === selectedEmployee)?.lastName}`
                    : ""}
                </div>
              </div>
            )}

            {newAssignment.assigneeType === "vendor" && (
              <div className="space-y-2">
                <Label htmlFor="vendorName">Vendor/Subbie Name</Label>
                <Select
                  value={newAssignment.vendorName}
                  onValueChange={(value) => setNewAssignment(prev => ({ ...prev, vendorName: value }))}
                >
                  <SelectTrigger data-testid="select-vendor">
                    <SelectValue placeholder="Enter vendor name" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Smith Plastering">Smith Plastering</SelectItem>
                    <SelectItem value="ABC Contractors">ABC Contractors</SelectItem>
                    <SelectItem value="Jones Drywall">Jones Drywall</SelectItem>
                    <SelectItem value="Custom Vendor">Other (Custom)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            
            <div className="space-y-2">
              <Label>Date</Label>
              <div className="text-sm text-muted-foreground">
                {selectedDate ? format(parseISO(selectedDate), "EEEE, MMMM d, yyyy") : ""}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="job">Job</Label>
              <Select
                value={newAssignment.jobId}
                onValueChange={(value) => setNewAssignment(prev => ({ ...prev, jobId: value, jobTaskId: "" }))}
              >
                <SelectTrigger data-testid="select-job">
                  <SelectValue placeholder="Select a job" />
                </SelectTrigger>
                <SelectContent>
                  {jobs.map((job) => (
                    <SelectItem key={job.jobtreadId} value={job.jobtreadId}>
                      {job.name} {job.number && `(#${job.number})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {newAssignment.jobId && jobTasks.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="jobTask">Job Task (Optional)</Label>
                <Select
                  value={newAssignment.jobTaskId}
                  onValueChange={(value) => {
                    const task = jobTasks.find(t => t.id.toString() === value);
                    setNewAssignment(prev => ({ 
                      ...prev, 
                      jobTaskId: value,
                      taskType: task?.taskType || prev.taskType
                    }));
                  }}
                >
                  <SelectTrigger data-testid="select-job-task">
                    <SelectValue placeholder="Select a task" />
                  </SelectTrigger>
                  <SelectContent>
                    {jobTasks.map((task) => (
                      <SelectItem key={task.id} value={task.id.toString()}>
                        {task.name} ({task.taskType})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="taskType">Task Type</Label>
              <Select
                value={newAssignment.taskType}
                onValueChange={(value) => setNewAssignment(prev => ({ ...prev, taskType: value }))}
              >
                <SelectTrigger data-testid="select-task-type">
                  <SelectValue placeholder="Select task type" />
                </SelectTrigger>
                <SelectContent>
                  {TASK_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleCreateAssignment}
                disabled={!newAssignment.jobId || createMutation.isPending || 
                  (newAssignment.assigneeType === "vendor" && !newAssignment.vendorName)}
                data-testid="button-save-assignment"
              >
                {createMutation.isPending ? "Saving..." : "Add Assignment"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
