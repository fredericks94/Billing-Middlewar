import { useState, useMemo, useRef, useCallback, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format, startOfWeek, startOfMonth, endOfMonth, addDays, addWeeks, subWeeks, addMonths, subMonths, isSameDay, isSameMonth, parseISO, eachDayOfInterval, endOfWeek, differenceInDays } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar, 
  Plus, 
  GripVertical, 
  X, 
  User, 
  ChevronDown, 
  ChevronUp, 
  Truck, 
  Building, 
  LayoutGrid, 
  List, 
  ClipboardList, 
  Briefcase,
  CalendarDays,
  Filter,
  ArrowRight,
  GripHorizontal
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Employee, ScheduleAssignment, JobTask } from "@shared/schema";

type ViewMode = "week" | "2weeks" | "month";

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

const TASK_COLORS: Record<string, { bg: string; border: string; text: string; dot: string }> = {
  "Battens": { 
    bg: "bg-blue-500/15 dark:bg-blue-500/20", 
    border: "border-blue-400/50 dark:border-blue-400/40",
    text: "text-blue-700 dark:text-blue-300",
    dot: "bg-blue-500"
  },
  "Hanging": { 
    bg: "bg-emerald-500/15 dark:bg-emerald-500/20", 
    border: "border-emerald-400/50 dark:border-emerald-400/40",
    text: "text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500"
  },
  "Trowelling": { 
    bg: "bg-orange-500/15 dark:bg-orange-500/20", 
    border: "border-orange-400/50 dark:border-orange-400/40",
    text: "text-orange-700 dark:text-orange-300",
    dot: "bg-orange-500"
  },
  "Cornices": { 
    bg: "bg-purple-500/15 dark:bg-purple-500/20", 
    border: "border-purple-400/50 dark:border-purple-400/40",
    text: "text-purple-700 dark:text-purple-300",
    dot: "bg-purple-500"
  },
  "Insulation": { 
    bg: "bg-pink-500/15 dark:bg-pink-500/20", 
    border: "border-pink-400/50 dark:border-pink-400/40",
    text: "text-pink-700 dark:text-pink-300",
    dot: "bg-pink-500"
  },
  "General": { 
    bg: "bg-slate-500/15 dark:bg-slate-500/20", 
    border: "border-slate-400/50 dark:border-slate-400/40",
    text: "text-slate-700 dark:text-slate-300",
    dot: "bg-slate-500"
  },
};

interface ScheduleProps {
  initialView?: "company" | "jobs" | "crew";
}

// Interface for Jobs Gantt view data
interface JobScheduleData {
  id: string;
  name: string;
  address: string;
  customerName: string | null;
  status: string | null;
  baselineStart: string | null;
  baselineEnd: string | null;
  percentComplete: number;
  scheduledTaskCount: number;
  unscheduledTaskCount: number;
  tasks: {
    id: number;
    name: string;
    taskType: string;
    status: string;
    scheduledStartDate: string | null;
    scheduledEndDate: string | null;
    estimatedDays: number | null;
    percentComplete: number;
    sortOrder: number;
  }[];
}

type ScheduleTabType = "company" | "jobs";

export default function Schedule({ initialView = "company" }: ScheduleProps) {
  const { toast } = useToast();
  const [viewMode, setViewMode] = useState<ViewMode>("week");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [currentWeekStart, setCurrentWeekStart] = useState(() => 
    startOfWeek(new Date(), { weekStartsOn: 1 })
  );
  const [scheduleTab, setScheduleTab] = useState<ScheduleTabType>(initialView === "jobs" ? "jobs" : "company");
  const [expandedJobs, setExpandedJobs] = useState<Set<string>>(new Set());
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
    vendorName: "",
    endDate: "" // End date for multi-day assignments
  });
  const [isUnscheduledPanelOpen, setIsUnscheduledPanelOpen] = useState(true);
  const [selectedJobFilter, setSelectedJobFilter] = useState<string>("__all__");
  
  // Edit dialog state
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<ScheduleAssignment | null>(null);
  const [editFormData, setEditFormData] = useState({
    jobId: "",
    taskType: "",
    assignedDate: "",
    endDate: "",
    notes: ""
  });
  
  // Resize state for multi-day assignments
  const [resizingAssignment, setResizingAssignment] = useState<ScheduleAssignment | null>(null);
  const [resizeTargetDate, setResizeTargetDate] = useState<Date | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDays(currentWeekStart, i));
  }, [currentWeekStart]);

  // 2-week view: 14 days starting from currentWeekStart
  const twoWeekDays = useMemo(() => {
    return Array.from({ length: 14 }, (_, i) => addDays(currentWeekStart, i));
  }, [currentWeekStart]);

  const monthDays = useMemo(() => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: calStart, end: calEnd });
  }, [currentDate]);

  // Get the correct days array based on view mode
  const displayDays = useMemo(() => {
    if (viewMode === "2weeks") return twoWeekDays;
    if (viewMode === "month") return monthDays;
    return weekDays;
  }, [viewMode, weekDays, twoWeekDays, monthDays]);

  const dateRange = useMemo(() => {
    if (viewMode === "week") {
      return {
        start: format(weekDays[0], "yyyy-MM-dd"),
        end: format(weekDays[6], "yyyy-MM-dd"),
      };
    } else if (viewMode === "2weeks") {
      return {
        start: format(twoWeekDays[0], "yyyy-MM-dd"),
        end: format(twoWeekDays[13], "yyyy-MM-dd"),
      };
    } else {
      return {
        start: format(monthDays[0], "yyyy-MM-dd"),
        end: format(monthDays[monthDays.length - 1], "yyyy-MM-dd"),
      };
    }
  }, [viewMode, weekDays, twoWeekDays, monthDays]);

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

  // Jobs Schedule Gantt data
  const { data: jobsScheduleData = [], isLoading: loadingJobsSchedule } = useQuery<JobScheduleData[]>({
    queryKey: ["/api/schedule/jobs"],
    enabled: scheduleTab === "jobs",
  });

  // Toggle job expansion in Gantt view
  const toggleJobExpand = useCallback((jobId: string) => {
    setExpandedJobs(prev => {
      const next = new Set(prev);
      if (next.has(jobId)) {
        next.delete(jobId);
      } else {
        next.add(jobId);
      }
      return next;
    });
  }, []);

  // Calculate Gantt bar position and width for a task
  const calculateGanttBar = useCallback((task: JobScheduleData['tasks'][0]) => {
    if (!task.scheduledStartDate) return null;
    
    const rangeStart = parseISO(dateRange.start);
    const rangeEnd = parseISO(dateRange.end);
    const taskStart = parseISO(task.scheduledStartDate);
    const taskEnd = task.scheduledEndDate ? parseISO(task.scheduledEndDate) : taskStart;
    
    // Check if task overlaps with current view range
    if (taskEnd < rangeStart || taskStart > rangeEnd) return null;
    
    // Calculate position and width
    const totalDays = differenceInDays(rangeEnd, rangeStart) + 1;
    const startOffset = Math.max(0, differenceInDays(taskStart, rangeStart));
    const endOffset = Math.min(totalDays - 1, differenceInDays(taskEnd, rangeStart));
    const duration = endOffset - startOffset + 1;
    
    // Calculate percentages
    const leftPct = (startOffset / totalDays) * 100;
    const widthPct = (duration / totalDays) * 100;
    
    return {
      left: `${leftPct}%`,
      width: `${widthPct}%`,
      isPartialStart: taskStart < rangeStart,
      isPartialEnd: taskEnd > rangeEnd,
    };
  }, [dateRange]);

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
      const response = await apiRequest("POST", "/api/schedule-assignments", data);
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule-assignments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/job-tasks"] });
      setIsAddDialogOpen(false);
      setNewAssignment({ jobId: "", taskType: "", jobTaskId: "", assigneeType: "employee", vendorId: "", vendorName: "", endDate: "" });
      toast({ title: "Assignment created successfully" });
    },
    onError: (error: Error) => {
      console.error("Failed to create assignment:", error);
      toast({ 
        title: "Failed to create assignment", 
        description: error.message || "Please try again",
        variant: "destructive" 
      });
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
    if (!jobId) return null;
    
    // Note: API returns jobs where `id` field IS the jobtreadId string
    // Try to match by id field (API format) or jobtreadId field (database format)
    let job = jobs.find(j => 
      (j as any).id === jobId || 
      j.jobtreadId === jobId
    );
    if (job) return job;
    
    // If jobId starts with "job-", extract the ID portion and try multiple matches
    if (jobId.startsWith("job-")) {
      const idPart = jobId.slice(4); // Remove "job-" prefix
      
      // Try as jobtreadId/id (most common case - e.g., "job-22PPiVn64Qna" -> "22PPiVn64Qna")
      job = jobs.find(j => 
        (j as any).id === idPart || 
        j.jobtreadId === idPart
      );
      if (job) return job;
      
      // Try as numeric local database id (e.g., "job-123" -> 123)
      const numericId = parseInt(idPart, 10);
      if (!isNaN(numericId)) {
        job = jobs.find(j => j.id === numericId);
        if (job) return job;
      }
    }
    
    return null;
  };

  const filteredAssignments = useMemo(() => {
    if (selectedJobFilter === "__all__") return assignments;
    return assignments.filter(a => a.jobId === selectedJobFilter);
  }, [assignments, selectedJobFilter]);

  // Get assignments for a specific cell, including multi-day assignments that span this date
  const getAssignmentsForCell = (employeeId: number, date: Date) => {
    const dateStr = format(date, "yyyy-MM-dd");
    return filteredAssignments.filter(a => {
      if (a.employeeId !== employeeId) return false;
      // Check if this date falls within the assignment's date range
      const startDate = a.assignedDate;
      const endDate = a.endDate || a.assignedDate;
      return dateStr >= startDate && dateStr <= endDate;
    });
  };

  // Check if an assignment starts on this specific date (for rendering the main card)
  const isAssignmentStart = (assignment: ScheduleAssignment, date: Date) => {
    return assignment.assignedDate === format(date, "yyyy-MM-dd");
  };

  // Get the number of days an assignment spans (for visual display)
  const getAssignmentDuration = (assignment: ScheduleAssignment) => {
    if (!assignment.endDate) return 1;
    const start = parseISO(assignment.assignedDate);
    const end = parseISO(assignment.endDate);
    return differenceInDays(end, start) + 1;
  };

  // Handle resize start (mousedown on resize handle)
  const handleResizeStart = (e: React.MouseEvent, assignment: ScheduleAssignment) => {
    e.preventDefault();
    e.stopPropagation();
    setResizingAssignment(assignment);
  };

  // Handle resize during mousemove
  const handleResizeMove = useCallback((e: React.MouseEvent, date: Date) => {
    if (resizingAssignment) {
      const startDate = parseISO(resizingAssignment.assignedDate);
      // Only allow extending to the right (future dates)
      if (date >= startDate) {
        setResizeTargetDate(date);
      }
    }
  }, [resizingAssignment]);

  // Handle resize end (mouseup)
  const handleResizeEnd = useCallback(() => {
    if (resizingAssignment && resizeTargetDate) {
      const newEndDate = format(resizeTargetDate, "yyyy-MM-dd");
      
      // Only update if the end date is different from start date or current end date
      if (newEndDate !== resizingAssignment.assignedDate) {
        updateMutation.mutate({
          id: resizingAssignment.id,
          data: { endDate: newEndDate }
        });
      } else if (resizingAssignment.endDate && newEndDate === resizingAssignment.assignedDate) {
        // Reset to single day if dragged back to start
        updateMutation.mutate({
          id: resizingAssignment.id,
          data: { endDate: null }
        });
      }
    }
    setResizingAssignment(null);
    setResizeTargetDate(null);
  }, [resizingAssignment, resizeTargetDate, updateMutation]);

  // Global mouse event handler for resize (track which day cell the mouse is over)
  const handleGlobalMouseMove = useCallback((e: MouseEvent) => {
    if (!resizingAssignment || !gridRef.current) return;
    
    // Find which day cell the mouse is over by checking all cells
    const cells = gridRef.current.querySelectorAll('[data-day-index]');
    for (const cell of cells) {
      const rect = cell.getBoundingClientRect();
      if (e.clientX >= rect.left && e.clientX <= rect.right && 
          e.clientY >= rect.top && e.clientY <= rect.bottom) {
        const dayIndex = parseInt(cell.getAttribute('data-day-index') || '0');
        // Use displayDays instead of weekDays for multi-view support
        const targetDate = displayDays[dayIndex];
        const startDate = parseISO(resizingAssignment.assignedDate);
        if (targetDate && targetDate >= startDate) {
          setResizeTargetDate(targetDate);
        }
        break;
      }
    }
  }, [resizingAssignment, displayDays]);

  const handleGlobalMouseUp = useCallback(() => {
    handleResizeEnd();
  }, [handleResizeEnd]);

  // Attach/detach global listeners when resizing
  useEffect(() => {
    if (resizingAssignment) {
      window.addEventListener('mousemove', handleGlobalMouseMove);
      window.addEventListener('mouseup', handleGlobalMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleGlobalMouseMove);
        window.removeEventListener('mouseup', handleGlobalMouseUp);
      };
    }
  }, [resizingAssignment, handleGlobalMouseMove, handleGlobalMouseUp]);

  // Get the column index (0-6) for a given date within the current week
  const getColumnIndexForDate = (dateStr: string) => {
    for (let i = 0; i < displayDays.length; i++) {
      if (format(displayDays[i], "yyyy-MM-dd") === dateStr) {
        return i;
      }
    }
    return -1; // Not in current view
  };

  // Get unique assignments that START in this employee's row for the current week
  const getRowAssignments = (employeeId: number) => {
    return filteredAssignments.filter(a => a.employeeId === employeeId);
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

    if (draggedTask && draggedTask.id != null) {
      scheduleTaskMutation.mutate({
        taskId: draggedTask.id,
        employeeId,
        date: newDateStr,
      });
      setDraggedTask(null);
      return;
    }

    if (!draggedAssignment || draggedAssignment.id == null) {
      setDraggedAssignment(null);
      setDraggedTask(null);
      return;
    }
    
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
    setNewAssignment({ jobId: "", taskType: "", jobTaskId: "", assigneeType: "employee", vendorId: "", vendorName: "", endDate: "" });
    setIsAddDialogOpen(true);
  };

  const handleQuickAdd = () => {
    setSelectedEmployee(activeEmployees[0]?.id || null);
    setSelectedDate(format(weekDays[0], "yyyy-MM-dd"));
    setNewAssignment({ jobId: "", taskType: "", jobTaskId: "", assigneeType: "employee", vendorId: "", vendorName: "", endDate: "" });
    setIsAddDialogOpen(true);
  };

  const handleCreateAssignment = () => {
    console.log("handleCreateAssignment called", { selectedDate, newAssignment, selectedEmployee });
    
    if (!selectedDate || !newAssignment.jobId) {
      console.log("Early return: missing date or jobId", { selectedDate, jobId: newAssignment.jobId });
      return;
    }
    
    if (newAssignment.assigneeType === "employee" && !selectedEmployee) {
      console.log("Early return: employee type but no selected employee");
      return;
    }
    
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
    
    // Add endDate if specified (for multi-day assignments)
    if (newAssignment.endDate && newAssignment.endDate > selectedDate) {
      data.endDate = newAssignment.endDate;
    }
    
    console.log("Creating assignment with data:", data);
    createMutation.mutate(data);
  };

  // Handle clicking on an assignment to edit it
  const handleAssignmentClick = (e: React.MouseEvent, assignment: ScheduleAssignment) => {
    e.stopPropagation();
    setEditingAssignment(assignment);
    setEditFormData({
      jobId: assignment.jobId,
      taskType: assignment.taskType || "General",
      assignedDate: assignment.assignedDate,
      endDate: assignment.endDate || "",
      notes: assignment.notes || ""
    });
    setIsEditDialogOpen(true);
  };

  // Save edited assignment
  const handleSaveEdit = () => {
    if (!editingAssignment) return;
    
    updateMutation.mutate({
      id: editingAssignment.id,
      data: {
        jobId: editFormData.jobId,
        taskType: editFormData.taskType,
        assignedDate: editFormData.assignedDate,
        endDate: editFormData.endDate || null,
        notes: editFormData.notes || null
      }
    });
    setIsEditDialogOpen(false);
    setEditingAssignment(null);
  };

  const isLoading = loadingEmployees || loadingAssignments;

  const [isMobileTasksOpen, setIsMobileTasksOpen] = useState(false);

  const getTaskColor = (taskType: string) => {
    return TASK_COLORS[taskType] || TASK_COLORS.General;
  };

  const UnscheduledTasksContent = () => (
    <div className="p-4 space-y-4">
      {Object.keys(groupedUnscheduledTasks).length === 0 ? (
        <div className="text-center py-8 text-sm text-muted-foreground">
          <ClipboardList className="h-8 w-8 mx-auto mb-2 opacity-40" />
          No unscheduled tasks
        </div>
      ) : (
        Object.entries(groupedUnscheduledTasks).map(([jobId, { job, tasks }]) => (
          <div key={jobId} className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">
              <Building className="h-3 w-3" />
              <span className="truncate">{(job as any)?.locationAddress || job?.address || job?.name || jobId}</span>
              {job?.number && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                  #{job.number}
                </Badge>
              )}
            </div>
            <div className="space-y-1.5">
              {tasks.map((task) => {
                const colors = getTaskColor(task.taskType);
                return (
                  <div
                    key={task.id}
                    draggable
                    onDragStart={(e) => handleTaskDragStart(e, task)}
                    className={`group rounded-md border p-2.5 cursor-grab active:cursor-grabbing transition-all duration-200 hover:shadow-md ${colors.bg} ${colors.border}`}
                    data-testid={`unscheduled-task-${task.id}`}
                  >
                    <div className="flex items-center gap-2">
                      <GripVertical className="h-3.5 w-3.5 text-muted-foreground opacity-40 group-hover:opacity-100 transition-opacity" />
                      <div className="flex-1 min-w-0">
                        <div className={`font-medium text-xs truncate ${colors.text}`}>
                          {task.name}
                        </div>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <div className="flex items-center gap-1">
                            <div className={`w-1.5 h-1.5 rounded-full ${colors.dot}`} />
                            <span className="text-[10px] text-muted-foreground">
                              {task.taskType}
                            </span>
                          </div>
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
          </div>
        ))
      )}
    </div>
  );

  return (
    <div className="flex h-full flex-col md:flex-row">
      <div className="flex flex-col flex-1 min-w-0">
        {/* Clockify-style Header Toolbar */}
        <div className="glass-panel border-b sticky top-0 z-20">
          <div className="flex flex-col gap-3 p-3 md:p-4">
            {/* Top row - Title and Quick Actions */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 rounded-lg bg-primary/10 dark:bg-primary/20">
                  <CalendarDays className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h1 className="text-lg font-semibold" data-testid="text-schedule-title">Schedule</h1>
                  <p className="text-xs text-muted-foreground hidden sm:block">
                    {scheduleTab === "jobs" ? "Jobs Gantt view" : "Manage crew assignments"}
                  </p>
                </div>
                
                {/* Schedule Tab Toggle - Company vs Jobs */}
                <div className="flex items-center bg-muted/50 rounded-lg p-0.5 ml-2">
                  <Button
                    variant={scheduleTab === "company" ? "secondary" : "ghost"}
                    size="sm"
                    className="h-7 px-2.5 text-xs gap-1.5"
                    onClick={() => setScheduleTab("company")}
                    data-testid="button-tab-company"
                  >
                    <User className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Company</span>
                  </Button>
                  <Button
                    variant={scheduleTab === "jobs" ? "secondary" : "ghost"}
                    size="sm"
                    className="h-7 px-2.5 text-xs gap-1.5"
                    onClick={() => setScheduleTab("jobs")}
                    data-testid="button-tab-jobs"
                  >
                    <Briefcase className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Jobs</span>
                  </Button>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                {/* Mobile Tasks Button */}
                <Sheet open={isMobileTasksOpen} onOpenChange={setIsMobileTasksOpen}>
                  <SheetTrigger asChild>
                    <Button variant="outline" size="icon" className="md:hidden relative" data-testid="button-mobile-tasks">
                      <ClipboardList className="h-4 w-4" />
                      {unscheduledTasks.length > 0 && (
                        <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-primary text-[10px] text-primary-foreground flex items-center justify-center font-medium">
                          {unscheduledTasks.length}
                        </span>
                      )}
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="right" className="w-[320px] p-0">
                    <SheetHeader className="p-4 border-b bg-muted/30">
                      <SheetTitle className="flex items-center gap-2">
                        <ClipboardList className="h-4 w-4 text-primary" />
                        Unscheduled Tasks
                        <Badge variant="secondary" className="ml-auto">{unscheduledTasks.length}</Badge>
                      </SheetTitle>
                    </SheetHeader>
                    <ScrollArea className="h-[calc(100vh-80px)]">
                      <UnscheduledTasksContent />
                    </ScrollArea>
                  </SheetContent>
                </Sheet>
                
                {/* Add Assignment Button */}
                <Button 
                  size="sm" 
                  className="neon-glow gap-1.5"
                  onClick={handleQuickAdd}
                  data-testid="button-add-assignment"
                >
                  <Plus className="h-4 w-4" />
                  <span className="hidden sm:inline">Add Assignment</span>
                </Button>
              </div>
            </div>

            {/* Navigation and Filters Row */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              {/* Week Navigation */}
              <div className="flex items-center gap-1 bg-muted/50 rounded-lg p-1">
                <Button 
                  variant="ghost" 
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => {
                    if (viewMode === "week") {
                      setCurrentWeekStart(subWeeks(currentWeekStart, 1));
                    } else if (viewMode === "2weeks") {
                      setCurrentWeekStart(subWeeks(currentWeekStart, 2));
                    } else {
                      setCurrentDate(subMonths(currentDate, 1));
                    }
                  }}
                  data-testid="button-prev-week"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-3 text-xs font-medium"
                  onClick={() => {
                    setCurrentWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }));
                    setCurrentDate(new Date());
                  }}
                  data-testid="button-today"
                >
                  Today
                </Button>
                
                <Button 
                  variant="ghost" 
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => {
                    if (viewMode === "week") {
                      setCurrentWeekStart(addWeeks(currentWeekStart, 1));
                    } else if (viewMode === "2weeks") {
                      setCurrentWeekStart(addWeeks(currentWeekStart, 2));
                    } else {
                      setCurrentDate(addMonths(currentDate, 1));
                    }
                  }}
                  data-testid="button-next-week"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
                
                <div className="px-3 py-1.5 text-sm font-semibold whitespace-nowrap">
                  {viewMode === "week" 
                    ? `${format(weekDays[0], "MMM d")} - ${format(weekDays[6], "MMM d, yyyy")}`
                    : viewMode === "2weeks"
                      ? `${format(twoWeekDays[0], "MMM d")} - ${format(twoWeekDays[13], "MMM d, yyyy")}`
                      : format(currentDate, "MMMM yyyy")
                  }
                </div>
              </div>

              {/* Right side controls */}
              <div className="flex items-center gap-2 flex-wrap">
                {/* Job Filter */}
                <Select value={selectedJobFilter} onValueChange={setSelectedJobFilter}>
                  <SelectTrigger className="h-8 w-40 md:w-48 text-xs" data-testid="select-job-filter">
                    <Filter className="h-3 w-3 mr-1.5 text-muted-foreground" />
                    <SelectValue placeholder="All Jobs" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All Jobs</SelectItem>
                    {jobs.map((job) => (
                      <SelectItem key={job.jobtreadId} value={job.jobtreadId}>
                        {(job as any).locationAddress || job.address || job.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* View Mode Toggle */}
                <div className="flex items-center bg-muted/50 rounded-lg p-0.5">
                  <Button
                    variant={viewMode === "week" ? "secondary" : "ghost"}
                    size="sm"
                    className="h-7 px-2.5 text-xs gap-1.5"
                    onClick={() => setViewMode("week")}
                    data-testid="button-view-week"
                  >
                    <List className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Week</span>
                  </Button>
                  <Button
                    variant={viewMode === "2weeks" ? "secondary" : "ghost"}
                    size="sm"
                    className="h-7 px-2.5 text-xs gap-1.5"
                    onClick={() => setViewMode("2weeks")}
                    data-testid="button-view-2weeks"
                  >
                    <CalendarDays className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">2 Weeks</span>
                  </Button>
                  <Button
                    variant={viewMode === "month" ? "secondary" : "ghost"}
                    size="sm"
                    className="h-7 px-2.5 text-xs gap-1.5"
                    onClick={() => setViewMode("month")}
                    data-testid="button-view-month"
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Month</span>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Calendar Content */}
        <div className="flex-1 overflow-auto">
          {/* Jobs Gantt View */}
          {scheduleTab === "jobs" ? (
            <div className="min-w-[800px]">
              {/* Gantt Timeline Header */}
              <div 
                className="sticky top-0 z-10 bg-muted/80 backdrop-blur-sm border-b"
                style={{ 
                  display: 'grid', 
                  gridTemplateColumns: `280px 1fr`
                }}
              >
                <div className="p-3 font-medium text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-2 border-r">
                  <Briefcase className="h-3.5 w-3.5" />
                  <span>Jobs / Tasks</span>
                </div>
                <div 
                  className="grid"
                  style={{ gridTemplateColumns: `repeat(${displayDays.length}, 1fr)` }}
                >
                  {displayDays.map((day, i) => {
                    const isToday = isSameDay(day, new Date());
                    const dayOfWeek = day.getDay();
                    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
                    const isMonday = dayOfWeek === 1;
                    return (
                      <div 
                        key={i}
                        className={`p-2 text-center transition-colors border-r border-border/30 ${
                          isToday 
                            ? "bg-primary/10" 
                            : isWeekend 
                              ? "bg-muted/50" 
                              : ""
                        } ${isMonday && i > 0 ? "border-l border-primary/30" : ""}`}
                      >
                        <div className="text-[10px] uppercase tracking-wider font-medium text-muted-foreground">
                          {format(day, "EEE")}
                        </div>
                        <div className={`text-sm font-semibold mt-0.5 ${
                          isToday 
                            ? "bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center mx-auto text-xs" 
                            : ""
                        }`}>
                          {format(day, "d")}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Jobs Rows */}
              {loadingJobsSchedule ? (
                <div className="p-4 space-y-2">
                  {[1, 2, 3, 4, 5].map(i => (
                    <Skeleton key={i} className="h-16 w-full rounded-lg" />
                  ))}
                </div>
              ) : jobsScheduleData.length === 0 ? (
                <div className="p-12 text-center">
                  <Briefcase className="h-12 w-12 mx-auto mb-3 text-muted-foreground/40" />
                  <p className="text-muted-foreground">No jobs with tasks found</p>
                  <p className="text-xs text-muted-foreground mt-1">Create job tasks to see them in the Gantt view</p>
                </div>
              ) : (
                jobsScheduleData.map((job) => {
                  const isExpanded = expandedJobs.has(job.id);
                  const scheduledTasks = job.tasks.filter(t => t.scheduledStartDate);
                  const hasScheduledTasks = scheduledTasks.length > 0;
                  
                  return (
                    <Collapsible 
                      key={job.id} 
                      open={isExpanded} 
                      onOpenChange={() => toggleJobExpand(job.id)}
                    >
                      {/* Job Row (collapsed header) */}
                      <div 
                        className="border-b border-border/50 hover:bg-muted/20 transition-colors"
                        style={{ 
                          display: 'grid', 
                          gridTemplateColumns: `280px 1fr`
                        }}
                      >
                        {/* Job Info Cell */}
                        <CollapsibleTrigger asChild>
                          <div className="p-3 flex items-center gap-2 border-r cursor-pointer hover:bg-muted/30 transition-colors">
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                            )}
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center flex-shrink-0 ring-1 ring-background">
                              <Building className="h-4 w-4 text-primary" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="font-medium text-sm truncate" data-testid={`job-name-${job.id}`}>
                                {job.address || job.name}
                              </div>
                              <div className="flex items-center gap-2 mt-0.5">
                                {job.percentComplete > 0 && (
                                  <div className="flex items-center gap-1">
                                    <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                                      <div 
                                        className="h-full bg-primary rounded-full transition-all"
                                        style={{ width: `${job.percentComplete}%` }}
                                      />
                                    </div>
                                    <span className="text-[10px] text-muted-foreground">{job.percentComplete}%</span>
                                  </div>
                                )}
                                {job.unscheduledTaskCount > 0 && (
                                  <Badge variant="secondary" className="text-[9px] px-1.5 py-0">
                                    {job.unscheduledTaskCount} unscheduled
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        </CollapsibleTrigger>
                        
                        {/* Gantt Timeline Cell (collapsed - show job baseline) */}
                        <div className="relative min-h-[56px]">
                          <div 
                            className="grid h-full"
                            style={{ gridTemplateColumns: `repeat(${displayDays.length}, 1fr)` }}
                          >
                            {displayDays.map((day, i) => {
                              const isToday = isSameDay(day, new Date());
                              const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                              return (
                                <div 
                                  key={i} 
                                  className={`border-r border-border/20 ${
                                    isToday ? "bg-primary/5" : isWeekend ? "bg-muted/20" : ""
                                  }`}
                                />
                              );
                            })}
                          </div>
                          
                          {/* Job baseline bar (when collapsed) */}
                          {!isExpanded && job.baselineStart && job.baselineEnd && (
                            (() => {
                              const barStyle = calculateGanttBar({
                                id: 0,
                                name: job.name,
                                taskType: "General",
                                status: job.status || "",
                                scheduledStartDate: job.baselineStart,
                                scheduledEndDate: job.baselineEnd,
                                estimatedDays: null,
                                percentComplete: job.percentComplete,
                                sortOrder: 0,
                              });
                              
                              if (!barStyle) return null;
                              
                              return (
                                <div 
                                  className="absolute top-1/2 -translate-y-1/2 h-6 bg-primary/20 border border-primary/40 rounded-md flex items-center px-2 overflow-hidden"
                                  style={{ 
                                    left: barStyle.left, 
                                    width: barStyle.width,
                                    minWidth: "20px"
                                  }}
                                  data-testid={`job-baseline-${job.id}`}
                                >
                                  <span className="text-[10px] font-medium text-primary truncate">
                                    {job.scheduledTaskCount} task{job.scheduledTaskCount !== 1 ? 's' : ''}
                                  </span>
                                  {job.percentComplete > 0 && (
                                    <div 
                                      className="absolute left-0 top-0 bottom-0 bg-primary/30 rounded-l-md"
                                      style={{ width: `${job.percentComplete}%` }}
                                    />
                                  )}
                                </div>
                              );
                            })()
                          )}
                        </div>
                      </div>
                      
                      {/* Expanded Task Rows */}
                      <CollapsibleContent>
                        {job.tasks.map((task) => {
                          const colors = getTaskColor(task.taskType || "General");
                          const barStyle = calculateGanttBar(task);
                          
                          return (
                            <div 
                              key={task.id}
                              className="border-b border-border/30 hover:bg-muted/10 transition-colors"
                              style={{ 
                                display: 'grid', 
                                gridTemplateColumns: `280px 1fr`
                              }}
                            >
                              {/* Task Info Cell */}
                              <div className="p-2 pl-10 flex items-center gap-2 border-r bg-card/30">
                                <div className={`w-2 h-2 rounded-full ${colors.dot} flex-shrink-0`} />
                                <div className="min-w-0 flex-1">
                                  <div className={`text-xs font-medium truncate ${colors.text}`}>
                                    {task.name}
                                  </div>
                                  <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-[10px] text-muted-foreground">
                                      {task.taskType}
                                    </span>
                                    {task.percentComplete > 0 && (
                                      <div className="flex items-center gap-1">
                                        <div className="w-10 h-1 bg-muted rounded-full overflow-hidden">
                                          <div 
                                            className={`h-full rounded-full ${colors.dot}`}
                                            style={{ width: `${task.percentComplete}%` }}
                                          />
                                        </div>
                                        <span className="text-[9px] text-muted-foreground">{task.percentComplete}%</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                              
                              {/* Gantt Timeline Cell for Task */}
                              <div className="relative min-h-[44px]">
                                <div 
                                  className="grid h-full"
                                  style={{ gridTemplateColumns: `repeat(${displayDays.length}, 1fr)` }}
                                >
                                  {displayDays.map((day, i) => {
                                    const isToday = isSameDay(day, new Date());
                                    const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                                    return (
                                      <div 
                                        key={i} 
                                        className={`border-r border-border/10 ${
                                          isToday ? "bg-primary/5" : isWeekend ? "bg-muted/10" : ""
                                        }`}
                                      />
                                    );
                                  })}
                                </div>
                                
                                {/* Task Gantt Bar */}
                                {barStyle && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <div 
                                        className={`absolute top-1/2 -translate-y-1/2 h-5 ${colors.bg} border ${colors.border} rounded flex items-center px-1.5 overflow-hidden cursor-pointer hover:shadow-md transition-shadow`}
                                        style={{ 
                                          left: barStyle.left, 
                                          width: barStyle.width,
                                          minWidth: "16px"
                                        }}
                                        data-testid={`task-bar-${task.id}`}
                                      >
                                        {task.percentComplete > 0 && (
                                          <div 
                                            className={`absolute left-0 top-0 bottom-0 ${colors.dot} opacity-30 rounded-l`}
                                            style={{ width: `${task.percentComplete}%` }}
                                          />
                                        )}
                                        <span className={`text-[9px] font-medium truncate relative z-10 ${colors.text}`}>
                                          {task.name}
                                        </span>
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="max-w-xs">
                                      <div className="space-y-1">
                                        <div className="font-medium">{task.name}</div>
                                        <div className="flex items-center gap-1">
                                          <div className={`w-2 h-2 rounded-full ${colors.dot}`} />
                                          <span className="text-xs">{task.taskType}</span>
                                        </div>
                                        {task.scheduledStartDate && (
                                          <div className="text-xs text-muted-foreground">
                                            {format(parseISO(task.scheduledStartDate), "MMM d")}
                                            {task.scheduledEndDate && task.scheduledEndDate !== task.scheduledStartDate && (
                                              <> - {format(parseISO(task.scheduledEndDate), "MMM d")}</>
                                            )}
                                          </div>
                                        )}
                                        {task.percentComplete > 0 && (
                                          <div className="text-xs text-muted-foreground">
                                            {task.percentComplete}% complete
                                          </div>
                                        )}
                                      </div>
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                                
                                {/* Show indicator for unscheduled tasks */}
                                {!task.scheduledStartDate && (
                                  <div className="absolute left-2 top-1/2 -translate-y-1/2">
                                    <Badge variant="outline" className="text-[9px] px-1.5 py-0 bg-background">
                                      Not scheduled
                                    </Badge>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </CollapsibleContent>
                    </Collapsible>
                  );
                })
              )}
            </div>
          ) : (viewMode === "week" || viewMode === "2weeks") ? (
            <div ref={gridRef} className={viewMode === "2weeks" ? "min-w-[1600px]" : "min-w-[800px]"}>
              {/* Week/4-Week Header */}
              <div 
                className="sticky top-0 z-10 bg-muted/80 backdrop-blur-sm border-b"
                style={{ 
                  display: 'grid', 
                  gridTemplateColumns: viewMode === "2weeks" 
                    ? `120px repeat(${displayDays.length}, 1fr)` 
                    : `180px repeat(${displayDays.length}, 1fr)` 
                }}
              >
                <div className={`${viewMode === "2weeks" ? "p-2" : "p-3"} font-medium text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-2`}>
                  <User className="h-3.5 w-3.5" />
                  <span className={viewMode === "2weeks" ? "hidden lg:inline" : ""}>Crew</span>
                </div>
                {displayDays.map((day, i) => {
                  const isToday = isSameDay(day, new Date());
                  const dayOfWeek = day.getDay();
                  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
                  const isMonday = dayOfWeek === 1;
                  return (
                    <div 
                      key={i}
                      className={`${viewMode === "2weeks" ? "p-1" : "p-3"} text-center transition-colors ${
                        isToday 
                          ? "bg-primary/10" 
                          : isWeekend 
                            ? "bg-muted/50" 
                            : ""
                      } ${viewMode === "2weeks" && isMonday && i > 0 ? "border-l-2 border-primary/30" : ""}`}
                    >
                      <div className={`${viewMode === "2weeks" ? "text-[8px]" : "text-[10px]"} uppercase tracking-wider font-medium ${
                        isToday ? "text-primary" : "text-muted-foreground"
                      }`}>
                        {viewMode === "2weeks" ? format(day, "E").charAt(0) : format(day, "EEE")}
                      </div>
                      <div className={`${viewMode === "2weeks" ? "text-xs" : "text-lg"} font-semibold mt-0.5 ${
                        isToday 
                          ? viewMode === "2weeks"
                            ? "bg-primary text-primary-foreground rounded-full w-5 h-5 text-[10px] flex items-center justify-center mx-auto"
                            : "bg-primary text-primary-foreground rounded-full w-8 h-8 flex items-center justify-center mx-auto" 
                          : ""
                      }`}>
                        {format(day, "d")}
                      </div>
                      {viewMode === "2weeks" && isMonday && (
                        <div className="text-[7px] text-muted-foreground mt-0.5">{format(day, "MMM")}</div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Employee Rows */}
              {isLoading ? (
                <div className="p-4 space-y-2">
                  {[1, 2, 3, 4, 5].map(i => (
                    <Skeleton key={i} className="h-28 w-full rounded-lg" />
                  ))}
                </div>
              ) : activeEmployees.length === 0 ? (
                <div className="p-12 text-center">
                  <User className="h-12 w-12 mx-auto mb-3 text-muted-foreground/40" />
                  <p className="text-muted-foreground">No active employees found</p>
                  <p className="text-xs text-muted-foreground mt-1">Add employees to start scheduling work</p>
                </div>
              ) : (
                activeEmployees.map((employee) => (
                  <div 
                    key={employee.id}
                    className="border-b border-border/50 group/row hover:bg-muted/20 transition-colors"
                    style={{ 
                      display: 'grid', 
                      gridTemplateColumns: viewMode === "2weeks" 
                        ? `120px repeat(${displayDays.length}, 1fr)` 
                        : `180px repeat(${displayDays.length}, 1fr)` 
                    }}
                  >
                    {/* Employee Info Cell */}
                    <div className={`${viewMode === "2weeks" ? "p-2" : "p-3"} flex items-start gap-2 bg-card/50 border-r border-border/30`}>
                      <div className={`${viewMode === "2weeks" ? "w-6 h-6" : "w-9 h-9"} rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center flex-shrink-0 ring-2 ring-background`}>
                        <User className={`${viewMode === "2weeks" ? "h-3 w-3" : "h-4 w-4"} text-primary`} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className={`font-medium ${viewMode === "2weeks" ? "text-xs" : "text-sm"} truncate`}>
                          {viewMode === "2weeks" ? employee.firstName : `${employee.firstName} ${employee.lastName}`}
                        </div>
                        {viewMode !== "2weeks" && (
                          <div className="text-xs text-muted-foreground capitalize mt-0.5">
                            {employee.role?.replace("_", " ")}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Day Cells */}
                    {displayDays.map((day, dayIndex) => {
                      const cellAssignments = getAssignmentsForCell(employee.id, day);
                      const isToday = isSameDay(day, new Date());
                      const dayOfWeek = day.getDay();
                      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
                      const isMonday = dayOfWeek === 1;
                      const isDragging = draggedTask || draggedAssignment;
                      const isResizeTarget = resizingAssignment && resizeTargetDate && isSameDay(resizeTargetDate, day);
                      
                      return (
                        <div
                          key={dayIndex}
                          data-day-index={dayIndex}
                          className={`relative ${viewMode === "2weeks" ? "p-0.5 min-h-[60px]" : "p-2 min-h-[110px]"} transition-all duration-200 border-r border-border/20 overflow-visible ${
                            isToday 
                              ? "bg-primary/5 dark:bg-primary/10" 
                              : isWeekend 
                                ? "bg-muted/30" 
                                : "bg-card/30"
                          } ${isDragging ? "hover:bg-primary/10 hover:ring-2 hover:ring-primary/30 hover:ring-inset" : ""}
                          ${isResizeTarget ? "ring-2 ring-primary/50 ring-inset bg-primary/10" : ""}
                          ${viewMode === "2weeks" && isMonday && dayIndex > 0 ? "border-l-2 border-primary/30" : ""}`}
                          onDragOver={handleDragOver}
                          onDrop={(e) => handleDrop(e, employee.id, day)}
                          data-testid={`cell-${employee.id}-${format(day, "yyyy-MM-dd")}`}
                        >
                          <div className="space-y-0.5 overflow-visible">
                            {cellAssignments.map((assignment) => {
                              const job = getJobInfo(assignment.jobId);
                              const colors = getTaskColor(assignment.taskType || "General");
                              const isStart = isAssignmentStart(assignment, day);
                              const duration = getAssignmentDuration(assignment);
                              const isMultiDay = duration > 1;
                              const isBeingResized = resizingAssignment?.id === assignment.id;
                              
                              // Calculate how many days this assignment spans within the visible view
                              const startColIndex = getColumnIndexForDate(assignment.assignedDate);
                              const endColIndex = assignment.endDate ? getColumnIndexForDate(assignment.endDate) : startColIndex;
                              const visibleDuration = isMultiDay 
                                ? Math.min(endColIndex - startColIndex + 1, displayDays.length - dayIndex) 
                                : 1;
                              
                              // Skip rendering on non-start days for multi-day assignments (GANTT style)
                              if (!isStart && isMultiDay) {
                                return null; // The spanning card from start day covers this
                              }
                              
                              // Calculate width percentage for GANTT-style spanning
                              // Each cell is 1fr, so spanning N days = N * 100% with gap adjustments
                              const cellGap = viewMode === "2weeks" ? 2 : 8;
                              const spanWidth = isMultiDay && visibleDuration > 1
                                ? `calc(${visibleDuration * 100}% + ${(visibleDuration - 1) * cellGap}px)`
                                : "100%";
                              
                              // Compact view for 2-weeks mode
                              if (viewMode === "2weeks") {
                                return (
                                  <div 
                                    key={assignment.id}
                                    className={`relative ${isMultiDay && visibleDuration > 1 ? "overflow-visible z-10" : "overflow-hidden"}`}
                                    style={isMultiDay && visibleDuration > 1 ? { width: spanWidth } : { width: '100%', maxWidth: '100%' }}
                                  >
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <div
                                        draggable={!isBeingResized}
                                        onDragStart={(e) => !isBeingResized && handleDragStart(e, assignment)}
                                        onClick={(e) => handleAssignmentClick(e, assignment)}
                                        className={`group relative rounded border px-1 py-0.5 cursor-pointer transition-all duration-200 hover:shadow-sm ${colors.bg} ${colors.border} ${isBeingResized ? "ring-1 ring-primary" : ""}`}
                                        data-testid={`assignment-card-${assignment.id}`}
                                      >
                                        <div className="flex items-center gap-0.5">
                                          <div className={`w-1 h-3 rounded-full ${colors.dot} flex-shrink-0`} />
                                          <div className={`font-medium text-[8px] truncate ${colors.text}`}>
                                            {((job as any)?.locationAddress || job?.address || job?.name || assignment.jobId).split(/[,\s]/)[0]}
                                          </div>
                                          {isMultiDay && (
                                            <span className="text-[7px] text-muted-foreground ml-auto">{duration}d</span>
                                          )}
                                        </div>
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="max-w-xs">
                                      <div className="space-y-1">
                                        <div className="font-medium">{(job as any)?.locationAddress || job?.address || job?.name || assignment.jobId}</div>
                                        <div className="flex items-center gap-1">
                                          <div className={`w-2 h-2 rounded-full ${colors.dot}`} />
                                          <span className="text-xs">{assignment.taskType || "General"}</span>
                                        </div>
                                        {isMultiDay && (
                                          <div className="text-xs text-muted-foreground">
                                            {format(parseISO(assignment.assignedDate), "MMM d")} - {format(parseISO(assignment.endDate!), "MMM d")} ({duration}d)
                                          </div>
                                        )}
                                      </div>
                                    </TooltipContent>
                                  </Tooltip>
                                  </div>
                                );
                              }
                              
                              // Week view - wrap in container for overflow control
                              return (
                                <div 
                                  key={assignment.id}
                                  className={`relative ${isMultiDay && visibleDuration > 1 ? "overflow-visible z-10" : "overflow-hidden"}`}
                                  style={isMultiDay && visibleDuration > 1 ? { width: spanWidth } : { width: '100%', maxWidth: '100%' }}
                                >
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <div
                                      draggable={!isBeingResized}
                                      onDragStart={(e) => !isBeingResized && handleDragStart(e, assignment)}
                                      onClick={(e) => handleAssignmentClick(e, assignment)}
                                      className={`group relative rounded-md border p-2 cursor-pointer active:cursor-grabbing transition-all duration-200 hover:shadow-md ${colors.bg} ${colors.border} ${isBeingResized ? "ring-2 ring-primary" : ""}`}
                                      data-testid={`assignment-card-${assignment.id}`}
                                    >
                                      <div className="flex items-start gap-1.5">
                                        <div className={`w-1 h-full min-h-[28px] rounded-full ${colors.dot} flex-shrink-0`} />
                                        <div className="flex-1 min-w-0">
                                          <div className={`font-medium text-xs truncate ${colors.text}`}>
                                            {(job as any)?.locationAddress || job?.address || job?.name || assignment.jobId}
                                          </div>
                                          {job?.customerName && (
                                            <div className="text-[10px] text-muted-foreground truncate mt-0.5">
                                              {job.customerName}
                                            </div>
                                          )}
                                          <div className="flex items-center gap-1 mt-1 flex-wrap">
                                            <div className={`w-1.5 h-1.5 rounded-full ${colors.dot}`} />
                                            <span className="text-[10px] text-muted-foreground">
                                              {assignment.taskType || "General"}
                                            </span>
                                            {isMultiDay && (
                                              <Badge variant="secondary" className="text-[9px] px-1 py-0 h-4">
                                                {duration}d
                                              </Badge>
                                            )}
                                          </div>
                                        </div>
                                        <div className="flex flex-col items-center gap-0.5 flex-shrink-0">
                                          <Button
                                            size="icon"
                                            variant="ghost"
                                            className="h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive/20 hover:text-destructive"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              deleteMutation.mutate(assignment.id);
                                            }}
                                            data-testid={`button-delete-assignment-${assignment.id}`}
                                          >
                                            <X className="h-3 w-3" />
                                          </Button>
                                        </div>
                                      </div>
                                    </div>
                                  </TooltipTrigger>
                                  <TooltipContent side="top" className="max-w-xs">
                                    <div className="space-y-1">
                                      <div className="font-medium">{(job as any)?.locationAddress || job?.address || job?.name || assignment.jobId}</div>
                                      {job?.customerName && (
                                        <div className="text-xs text-muted-foreground">{job.customerName}</div>
                                      )}
                                      {job?.address && !((job as any)?.locationAddress) && (
                                        <div className="text-xs text-muted-foreground">{job.address}</div>
                                      )}
                                      <div className="flex items-center gap-1 pt-1">
                                        <div className={`w-2 h-2 rounded-full ${colors.dot}`} />
                                        <span className="text-xs">{assignment.taskType || "General"}</span>
                                      </div>
                                      {isMultiDay && (
                                        <div className="text-xs text-muted-foreground">
                                          {format(parseISO(assignment.assignedDate), "MMM d")} - {format(parseISO(assignment.endDate!), "MMM d")}
                                        </div>
                                      )}
                                    </div>
                                  </TooltipContent>
                                </Tooltip>
                                </div>
                              );
                            })}
                          </div>
                          
                          {/* Add button - visible on hover */}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="absolute bottom-1 left-1 right-1 h-6 text-[10px] opacity-0 group-hover/row:opacity-100 hover:opacity-100 focus:opacity-100 transition-opacity bg-background/80 backdrop-blur-sm"
                            onClick={() => handleAddClick(employee.id, day)}
                            data-testid={`button-add-${employee.id}-${format(day, "yyyy-MM-dd")}`}
                          >
                            <Plus className="h-3 w-3 mr-1" />
                            Add
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          ) : (
            /* Month View */
            <div className="p-4" data-testid="month-view">
              <div className="grid grid-cols-7 gap-1 mb-2">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, idx) => (
                  <div key={idx} className="p-2 text-center text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    {day}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {monthDays.map((day) => {
                  const dayAssignments = filteredAssignments.filter(
                    a => a.assignedDate === format(day, "yyyy-MM-dd")
                  );
                  const isCurrentMonth = isSameMonth(day, currentDate);
                  const isToday = isSameDay(day, new Date());

                  return (
                    <div
                      key={day.toISOString()}
                      className={`min-h-[100px] p-2 rounded-lg border cursor-pointer transition-all duration-200 hover:shadow-md ${
                        isCurrentMonth 
                          ? "bg-card hover:bg-card/80" 
                          : "bg-muted/20 opacity-60"
                      } ${isToday ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : "border-border/50"}`}
                      onClick={() => {
                        setCurrentWeekStart(startOfWeek(day, { weekStartsOn: 1 }));
                        setViewMode("week");
                      }}
                      data-testid={`calendar-day-${format(day, "yyyy-MM-dd")}`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span
                          className={`text-sm font-medium ${
                            isToday 
                              ? "bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center" 
                              : !isCurrentMonth 
                                ? "text-muted-foreground" 
                                : ""
                          }`}
                        >
                          {format(day, "d")}
                        </span>
                        {dayAssignments.length > 0 && (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                            {dayAssignments.length}
                          </Badge>
                        )}
                      </div>
                      <div className="space-y-1 overflow-hidden">
                        {dayAssignments.slice(0, 3).map((assignment) => {
                          const job = getJobInfo(assignment.jobId);
                          const colors = getTaskColor(assignment.taskType || "General");
                          const employee = activeEmployees.find(e => e.id === assignment.employeeId);
                          return (
                            <div
                              key={assignment.id}
                              className={`text-[10px] p-1 rounded flex items-center gap-1 truncate ${colors.bg}`}
                              data-testid={`month-event-${assignment.id}`}
                            >
                              <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${colors.dot}`} />
                              <span className="font-medium truncate">
                                {employee?.firstName?.charAt(0)}{employee?.lastName?.charAt(0)}
                              </span>
                              <span className="text-muted-foreground truncate">
                                {(job as any)?.locationAddress || job?.address || job?.name || assignment.jobId}
                              </span>
                            </div>
                          );
                        })}
                        {dayAssignments.length > 3 && (
                          <div className="text-[10px] text-muted-foreground pl-1">
                            +{dayAssignments.length - 3} more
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

      {/* Desktop Right Panel - Unscheduled Tasks */}
      <div className="hidden md:flex w-80 border-l bg-card/50 flex-col">
        <Collapsible open={isUnscheduledPanelOpen} onOpenChange={setIsUnscheduledPanelOpen} className="flex flex-col h-full">
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              className="w-full justify-between p-4 rounded-none border-b h-auto"
              data-testid="button-toggle-unscheduled-panel"
            >
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-md bg-primary/10">
                  <ClipboardList className="h-4 w-4 text-primary" />
                </div>
                <span className="font-medium text-sm">Unscheduled Tasks</span>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">
                  {unscheduledTasks.length}
                </Badge>
                {isUnscheduledPanelOpen ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="flex-1 overflow-hidden">
            <ScrollArea className="h-[calc(100vh-180px)]">
              <UnscheduledTasksContent />
            </ScrollArea>
          </CollapsibleContent>
        </Collapsible>
      </div>

      {/* Add Assignment Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-primary" />
              Add Job Assignment
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground uppercase tracking-wide">Assignee Type</Label>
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
                <Label className="text-xs text-muted-foreground uppercase tracking-wide">Employee</Label>
                <Select
                  value={selectedEmployee?.toString() || ""}
                  onValueChange={(value) => setSelectedEmployee(parseInt(value))}
                >
                  <SelectTrigger data-testid="select-employee">
                    <SelectValue placeholder="Select employee" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeEmployees.map((emp) => (
                      <SelectItem key={emp.id} value={emp.id.toString()}>
                        {emp.firstName} {emp.lastName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {newAssignment.assigneeType === "vendor" && (
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground uppercase tracking-wide">Vendor/Subbie</Label>
                <Select
                  value={newAssignment.vendorName}
                  onValueChange={(value) => setNewAssignment(prev => ({ ...prev, vendorName: value }))}
                >
                  <SelectTrigger data-testid="select-vendor">
                    <SelectValue placeholder="Select vendor" />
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
            
            {/* Date fields - Start and End */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground uppercase tracking-wide">Start Date</Label>
                <Input
                  type="date"
                  value={selectedDate || ""}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  data-testid="input-start-date"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground uppercase tracking-wide">End Date</Label>
                <Input
                  type="date"
                  value={newAssignment.endDate}
                  onChange={(e) => setNewAssignment(prev => ({ ...prev, endDate: e.target.value }))}
                  min={selectedDate || undefined}
                  placeholder="Single day"
                  data-testid="input-end-date"
                />
                <p className="text-[10px] text-muted-foreground">Leave empty for single-day assignment</p>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground uppercase tracking-wide">Job</Label>
              <Select
                value={newAssignment.jobId || ""}
                onValueChange={(value) => setNewAssignment(prev => ({ ...prev, jobId: value, jobTaskId: "" }))}
              >
                <SelectTrigger data-testid="select-job">
                  <SelectValue placeholder="Select a job" />
                </SelectTrigger>
                <SelectContent>
                  {jobs.map((job) => {
                    const displayText = (job as any).locationAddress || job.address || job.name || "Unknown Job";
                    const numberSuffix = job.number ? ` (#${job.number})` : "";
                    return (
                      <SelectItem key={job.jobtreadId || job.id} value={job.jobtreadId || `job-${job.id}`}>
                        {displayText}{numberSuffix}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            {newAssignment.jobId && jobTasks.length > 0 && (
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground uppercase tracking-wide">Job Task (Optional)</Label>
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
              <Label className="text-xs text-muted-foreground uppercase tracking-wide">Task Type</Label>
              <Select
                value={newAssignment.taskType}
                onValueChange={(value) => setNewAssignment(prev => ({ ...prev, taskType: value }))}
              >
                <SelectTrigger data-testid="select-task-type">
                  <SelectValue placeholder="Select task type" />
                </SelectTrigger>
                <SelectContent>
                  {TASK_TYPES.map((type) => {
                    const colors = getTaskColor(type);
                    return (
                      <SelectItem key={type} value={type}>
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${colors.dot}`} />
                          {type}
                        </div>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button variant="outline" onClick={() => setIsAddDialogOpen(false)} data-testid="button-cancel-dialog">
                Cancel
              </Button>
              <Button 
                onClick={handleCreateAssignment}
                disabled={!newAssignment.jobId || createMutation.isPending || 
                  (newAssignment.assigneeType === "vendor" && !newAssignment.vendorName) ||
                  (newAssignment.assigneeType === "employee" && !selectedEmployee)}
                className="neon-glow"
                data-testid="button-save-assignment"
              >
                {createMutation.isPending ? "Saving..." : "Add Assignment"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Assignment Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              Edit Assignment
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground uppercase tracking-wide">Job</Label>
              <Select
                value={editFormData.jobId}
                onValueChange={(value) => setEditFormData(prev => ({ ...prev, jobId: value }))}
              >
                <SelectTrigger data-testid="edit-select-job">
                  <SelectValue placeholder="Select a job" />
                </SelectTrigger>
                <SelectContent>
                  {jobs.map((job) => {
                    const displayText = (job as any).locationAddress || job.address || job.name || "Unknown Job";
                    const numberSuffix = job.number ? ` (#${job.number})` : "";
                    return (
                      <SelectItem key={job.jobtreadId || job.id} value={job.jobtreadId || `job-${job.id}`}>
                        {displayText}{numberSuffix}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground uppercase tracking-wide">Task Type</Label>
              <Select
                value={editFormData.taskType}
                onValueChange={(value) => setEditFormData(prev => ({ ...prev, taskType: value }))}
              >
                <SelectTrigger data-testid="edit-select-task-type">
                  <SelectValue placeholder="Select task type" />
                </SelectTrigger>
                <SelectContent>
                  {TASK_TYPES.map((type) => {
                    const colors = getTaskColor(type);
                    return (
                      <SelectItem key={type} value={type}>
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${colors.dot}`} />
                          {type}
                        </div>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground uppercase tracking-wide">Start Date</Label>
                <Input
                  type="date"
                  value={editFormData.assignedDate}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, assignedDate: e.target.value }))}
                  data-testid="edit-input-start-date"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground uppercase tracking-wide">End Date</Label>
                <Input
                  type="date"
                  value={editFormData.endDate}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, endDate: e.target.value }))}
                  min={editFormData.assignedDate}
                  data-testid="edit-input-end-date"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground uppercase tracking-wide">Notes</Label>
              <Textarea
                value={editFormData.notes}
                onChange={(e) => setEditFormData(prev => ({ ...prev, notes: e.target.value }))}
                placeholder="Add notes about this assignment..."
                rows={3}
                data-testid="edit-textarea-notes"
              />
            </div>

            <div className="flex justify-between gap-2 pt-4 border-t">
              <Button 
                variant="destructive" 
                onClick={() => {
                  if (editingAssignment) {
                    deleteMutation.mutate(editingAssignment.id);
                    setIsEditDialogOpen(false);
                    setEditingAssignment(null);
                  }
                }}
                data-testid="button-delete-assignment"
              >
                Delete
              </Button>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setIsEditDialogOpen(false)} data-testid="button-cancel-edit">
                  Cancel
                </Button>
                <Button 
                  onClick={handleSaveEdit}
                  disabled={!editFormData.jobId || updateMutation.isPending}
                  className="neon-glow"
                  data-testid="button-save-edit"
                >
                  {updateMutation.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
