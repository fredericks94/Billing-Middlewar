import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Calendar as CalendarIcon, ChevronDown, ChevronRight, GripVertical, Trash2, Edit2 } from "lucide-react";
import type { JobtreadJob, InsertJobTask } from "@shared/schema";
import { useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { format, differenceInDays, addDays, startOfWeek, endOfWeek, eachDayOfInterval, isWeekend } from "date-fns";
import { cn } from "@/lib/utils";

interface JobScheduleTabProps {
  jobId: string;
  job: JobtreadJob;
}

interface JobTask {
  id: string;
  name: string;
  startDate: string | null;
  endDate: string | null;
  duration: number;
  progress: number;
  status?: string;
  priority?: string;
  resource?: string;
  parentId?: string | null;
  wbs?: string;
  isMilestone?: boolean;
}

const taskFormSchema = z.object({
  name: z.string().min(1, "Task name is required"),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  status: z.string().optional(),
  priority: z.string().optional(),
  resource: z.string().optional(),
  parentId: z.string().optional(),
});

type TaskFormValues = z.infer<typeof taskFormSchema>;

const statusColors: Record<string, string> = {
  completed: "bg-green-500",
  in_progress: "bg-blue-500",
  not_started: "bg-gray-400",
  on_hold: "bg-amber-500",
  delayed: "bg-red-500",
};

const priorityColors: Record<string, string> = {
  high: "bg-red-500 text-white",
  normal: "bg-blue-500 text-white",
  low: "bg-gray-400 text-white",
};

function formatDateShort(date: Date | string | null): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return format(d, "dd MMM");
}

function getStatusColor(status?: string): string {
  if (!status) return statusColors.not_started;
  return statusColors[status] || statusColors.not_started;
}

function calculateDuration(start: string | null, end: string | null): number {
  if (!start || !end) return 0;
  return Math.max(1, differenceInDays(new Date(end), new Date(start)) + 1);
}

export default function JobScheduleTab({ jobId, job }: JobScheduleTabProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<JobTask | null>(null);
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  const { toast } = useToast();

  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      name: "",
      startDate: "",
      endDate: "",
      status: "not_started",
      priority: "normal",
      resource: "",
      parentId: "",
    },
  });

  const { data: tasksData, isLoading } = useQuery<JobTask[]>({
    queryKey: ["/api/job-tasks", jobId],
    queryFn: async () => {
      const res = await fetch(`/api/job-tasks?jobId=${jobId}`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const createTaskMutation = useMutation({
    mutationFn: async (data: TaskFormValues) => {
      const payload: Partial<InsertJobTask> = {
        jobId,
        jobName: job.name,
        name: data.name,
        taskType: "General",
        status: data.status || "not_started",
        scheduledStartDate: data.startDate || null,
        scheduledEndDate: data.endDate || null,
        percentComplete: 0,
      };
      return apiRequest("POST", "/api/job-tasks", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/job-tasks", jobId] });
      toast({ title: "Task created", description: "The new task has been added." });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: async (data: TaskFormValues & { id: string }) => {
      const payload: Partial<InsertJobTask> = {
        name: data.name,
        status: data.status || "not_started",
        scheduledStartDate: data.startDate || null,
        scheduledEndDate: data.endDate || null,
      };
      return apiRequest("PATCH", `/api/job-tasks/${data.id}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/job-tasks", jobId] });
      toast({ title: "Task updated", description: "The task has been updated." });
      setIsDialogOpen(false);
      setEditingTask(null);
      form.reset();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      return apiRequest("DELETE", `/api/job-tasks/${taskId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/job-tasks", jobId] });
      toast({ title: "Task deleted", description: "The task has been removed." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const onSubmit = (data: TaskFormValues) => {
    if (editingTask) {
      updateTaskMutation.mutate({ ...data, id: editingTask.id });
    } else {
      createTaskMutation.mutate(data);
    }
  };

  const tasks = tasksData || [];

  // Calculate timeline range
  const { timelineStart, timelineEnd, weeks } = useMemo(() => {
    if (tasks.length === 0) {
      const now = new Date();
      const start = startOfWeek(now, { weekStartsOn: 1 });
      const end = addDays(start, 42); // 6 weeks
      return { timelineStart: start, timelineEnd: end, weeks: [] };
    }

    const dates: Date[] = [];
    tasks.forEach((task) => {
      if (task.startDate) dates.push(new Date(task.startDate));
      if (task.endDate) dates.push(new Date(task.endDate));
    });

    if (dates.length === 0) {
      const now = new Date();
      const start = startOfWeek(now, { weekStartsOn: 1 });
      const end = addDays(start, 42);
      return { timelineStart: start, timelineEnd: end, weeks: [] };
    }

    const minDate = new Date(Math.min(...dates.map(d => d.getTime())));
    const maxDate = new Date(Math.max(...dates.map(d => d.getTime())));
    
    // Pad timeline by 1 week on each side
    const start = startOfWeek(addDays(minDate, -7), { weekStartsOn: 1 });
    const end = endOfWeek(addDays(maxDate, 7), { weekStartsOn: 1 });

    // Generate week labels
    const weekList: { start: Date; label: string }[] = [];
    let current = start;
    while (current < end) {
      weekList.push({
        start: current,
        label: format(current, "d MMM"),
      });
      current = addDays(current, 7);
    }

    return { timelineStart: start, timelineEnd: end, weeks: weekList };
  }, [tasks]);

  const totalDays = differenceInDays(timelineEnd, timelineStart) + 1;

  const getBarStyle = (task: JobTask) => {
    if (!task.startDate) return { left: "0%", width: "0%", display: "none" };
    
    const taskStart = new Date(task.startDate);
    const taskEnd = task.endDate ? new Date(task.endDate) : taskStart;
    
    const startOffset = differenceInDays(taskStart, timelineStart);
    const duration = differenceInDays(taskEnd, taskStart) + 1;
    
    const left = (startOffset / totalDays) * 100;
    const width = (duration / totalDays) * 100;
    
    return {
      left: `${Math.max(0, left)}%`,
      width: `${Math.max(2, Math.min(width, 100 - Math.max(0, left)))}%`,
    };
  };

  const handleOpenDialog = (task?: JobTask) => {
    if (task) {
      setEditingTask(task);
      form.reset({
        name: task.name,
        startDate: task.startDate ? task.startDate.split("T")[0] : "",
        endDate: task.endDate ? task.endDate.split("T")[0] : "",
        status: task.status || "not_started",
        priority: task.priority || "normal",
        resource: task.resource || "",
      });
    } else {
      setEditingTask(null);
      form.reset({
        name: "",
        startDate: "",
        endDate: "",
        status: "not_started",
        priority: "normal",
        resource: "",
      });
    }
    setIsDialogOpen(true);
  };

  if (isLoading) {
    return (
      <div className="p-4">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/4"></div>
          <div className="h-64 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Schedule</h2>
          <p className="text-sm text-muted-foreground">
            {tasks.length} task{tasks.length !== 1 ? "s" : ""} scheduled
          </p>
        </div>
        <Button onClick={() => handleOpenDialog()} data-testid="button-add-task">
          <Plus className="h-4 w-4 mr-2" />
          Add Task
        </Button>
      </div>

      {tasks.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <CalendarIcon className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No Schedule</h3>
            <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
              Add tasks and milestones to create your project schedule.
            </p>
            <Button onClick={() => handleOpenDialog()} data-testid="button-create-schedule">
              <CalendarIcon className="h-4 w-4 mr-2" />
              Create Schedule
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <div className="min-w-[1000px]">
              {/* Header */}
              <div className="flex border-b bg-muted/50">
                <div className="flex-shrink-0 w-[400px] flex">
                  <div className="w-12 px-2 py-2 text-xs font-medium text-muted-foreground border-r">#</div>
                  <div className="flex-1 px-3 py-2 text-xs font-medium text-muted-foreground border-r">Task Name</div>
                  <div className="w-20 px-2 py-2 text-xs font-medium text-muted-foreground border-r text-center">Status</div>
                  <div className="w-24 px-2 py-2 text-xs font-medium text-muted-foreground border-r text-center">Start</div>
                  <div className="w-24 px-2 py-2 text-xs font-medium text-muted-foreground border-r text-center">End</div>
                  <div className="w-16 px-2 py-2 text-xs font-medium text-muted-foreground border-r text-center">Days</div>
                  <div className="w-16 px-2 py-2 text-xs font-medium text-muted-foreground border-r text-center">%</div>
                </div>
                {/* Timeline header */}
                <div className="flex-1 relative">
                  <div className="flex">
                    {weeks.map((week, i) => (
                      <div 
                        key={i} 
                        className="flex-1 min-w-[80px] px-2 py-2 text-xs font-medium text-muted-foreground border-r text-center"
                      >
                        {week.label}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Task rows */}
              {tasks.map((task, index) => (
                <div 
                  key={task.id} 
                  className="flex border-b hover:bg-muted/30 group"
                  data-testid={`task-row-${task.id}`}
                >
                  <div className="flex-shrink-0 w-[400px] flex items-center">
                    <div className="w-12 px-2 py-3 text-sm text-muted-foreground border-r flex items-center justify-center">
                      {index + 1}
                    </div>
                    <div className="flex-1 px-3 py-3 border-r flex items-center gap-2">
                      <span className="text-sm font-medium truncate">{task.name}</span>
                      <div className="opacity-0 group-hover:opacity-100 flex gap-1 ml-auto">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6"
                          onClick={() => handleOpenDialog(task)}
                          data-testid={`button-edit-task-${task.id}`}
                        >
                          <Edit2 className="h-3 w-3" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6 text-destructive"
                          onClick={() => deleteTaskMutation.mutate(task.id)}
                          data-testid={`button-delete-task-${task.id}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                    <div className="w-20 px-2 py-3 border-r flex items-center justify-center">
                      <div 
                        className={cn("w-3 h-3 rounded-full", getStatusColor(task.status))}
                        title={task.status?.replace(/_/g, " ")}
                      />
                    </div>
                    <div className="w-24 px-2 py-3 text-xs text-center border-r">
                      {formatDateShort(task.startDate)}
                    </div>
                    <div className="w-24 px-2 py-3 text-xs text-center border-r">
                      {formatDateShort(task.endDate)}
                    </div>
                    <div className="w-16 px-2 py-3 text-xs text-center border-r">
                      {calculateDuration(task.startDate, task.endDate)}
                    </div>
                    <div className="w-16 px-2 py-3 text-xs text-center border-r font-medium">
                      {task.progress || 0}%
                    </div>
                  </div>
                  {/* Gantt bar area */}
                  <div className="flex-1 relative py-2 px-1">
                    <div className="h-6 relative">
                      {task.startDate && (
                        <div
                          className={cn(
                            "absolute top-0 h-full rounded transition-all",
                            getStatusColor(task.status)
                          )}
                          style={getBarStyle(task)}
                          data-testid={`gantt-bar-${task.id}`}
                        >
                          {/* Progress overlay */}
                          {task.progress > 0 && task.progress < 100 && (
                            <div 
                              className="absolute left-0 top-0 h-full bg-black/20 rounded-l"
                              style={{ width: `${task.progress}%` }}
                            />
                          )}
                          <span className="absolute inset-0 flex items-center justify-center text-[10px] text-white font-medium truncate px-1">
                            {task.name}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Task Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingTask ? "Edit Task" : "Add Task"}</DialogTitle>
            <DialogDescription>
              {editingTask ? "Update the task details." : "Create a new task for this job."}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Task Name</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Enter task name" data-testid="input-task-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="startDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Start Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} data-testid="input-start-date" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="endDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>End Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} data-testid="input-end-date" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-task-status">
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="not_started">Not Started</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                        <SelectItem value="on_hold">On Hold</SelectItem>
                        <SelectItem value="delayed">Delayed</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={createTaskMutation.isPending || updateTaskMutation.isPending}
                  data-testid="button-submit-task"
                >
                  {createTaskMutation.isPending || updateTaskMutation.isPending ? "Saving..." : editingTask ? "Update" : "Create"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
