import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Calendar as CalendarIcon, Clock, ChevronRight } from "lucide-react";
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
import { format, parse } from "date-fns";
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
}

const addPhaseFormSchema = z.object({
  name: z.string().min(1, "Phase name is required"),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  status: z.string().optional(),
});

type AddPhaseFormValues = z.infer<typeof addPhaseFormSchema>;

function formatDate(date: Date | string | null): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getProgressColor(progress: number): string {
  if (progress >= 100) return "bg-green-500";
  if (progress >= 50) return "bg-primary";
  if (progress > 0) return "bg-amber-500";
  return "bg-muted";
}

function getStatusBadgeVariant(status?: string): "default" | "secondary" | "outline" | "destructive" {
  if (!status) return "outline";
  const s = status.toLowerCase();
  if (s === "completed" || s === "done") return "default";
  if (s === "in progress" || s === "active" || s === "in_progress") return "secondary";
  return "outline";
}

function calculateDaysBetween(start: string | null, end: string | null): number {
  if (!start || !end) return 0;
  const startDate = new Date(start);
  const endDate = new Date(end);
  const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

function formatStatusDisplay(status?: string): string {
  if (!status) return "";
  return status.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

export default function JobScheduleTab({ jobId, job }: JobScheduleTabProps) {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<JobTask | null>(null);
  const { toast } = useToast();

  const form = useForm<AddPhaseFormValues>({
    resolver: zodResolver(addPhaseFormSchema),
    defaultValues: {
      name: "",
      startDate: "",
      endDate: "",
      status: "not_started",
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
    mutationFn: async (data: AddPhaseFormValues) => {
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
      toast({
        title: "Phase created",
        description: "The new phase has been added to the schedule.",
      });
      setIsAddDialogOpen(false);
      form.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create phase",
        variant: "destructive",
      });
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: async (data: AddPhaseFormValues & { id: string }) => {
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
      toast({
        title: "Phase updated",
        description: "The phase has been updated successfully.",
      });
      setIsAddDialogOpen(false);
      setEditingTask(null);
      form.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update phase",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: AddPhaseFormValues) => {
    if (editingTask) {
      updateTaskMutation.mutate({ ...data, id: editingTask.id });
    } else {
      createTaskMutation.mutate(data);
    }
  };

  const tasks = tasksData || [];

  const { minDate, maxDate, totalDays } = useMemo((): { minDate: Date | null; maxDate: Date | null; totalDays: number } => {
    if (tasks.length === 0) return { minDate: null, maxDate: null, totalDays: 0 };
    
    const dates: Date[] = [];
    
    tasks.forEach((task) => {
      if (task.startDate) dates.push(new Date(task.startDate));
      if (task.endDate) dates.push(new Date(task.endDate));
    });
    
    if (dates.length === 0) return { minDate: null, maxDate: null, totalDays: 0 };
    
    const minD = new Date(Math.min(...dates.map(d => d.getTime())));
    const maxD = new Date(Math.max(...dates.map(d => d.getTime())));
    
    const diffTime = maxD.getTime() - minD.getTime();
    const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    
    return { minDate: minD, maxDate: maxD, totalDays: Math.max(days, 1) };
  }, [tasks]);

  const getBarPosition = (task: JobTask) => {
    if (!minDate || !task.startDate) return { left: 0, width: 0 };
    
    const taskStart = new Date(task.startDate);
    const taskEnd = task.endDate ? new Date(task.endDate) : taskStart;
    
    const startOffset = (taskStart.getTime() - minDate.getTime()) / (1000 * 60 * 60 * 24);
    const duration = Math.max((taskEnd.getTime() - taskStart.getTime()) / (1000 * 60 * 60 * 24), 1);
    
    const left = (startOffset / totalDays) * 100;
    const width = (duration / totalDays) * 100;
    
    return { left: Math.max(0, left), width: Math.max(5, Math.min(width, 100 - left)) };
  };

  const handleOpenAddDialog = () => {
    setEditingTask(null);
    form.reset({
      name: "",
      startDate: "",
      endDate: "",
      status: "not_started",
    });
    setIsAddDialogOpen(true);
  };

  const handleEditTask = (task: JobTask) => {
    setEditingTask(task);
    form.reset({
      name: task.name,
      startDate: task.startDate ? task.startDate.split("T")[0] : "",
      endDate: task.endDate ? task.endDate.split("T")[0] : "",
      status: task.status || "not_started",
    });
    setIsAddDialogOpen(true);
  };

  if (isLoading) {
    return (
      <div className="p-4">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/4"></div>
          <div className="h-48 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-primary" data-testid="schedule-tab-title">Schedule</h2>
          <p className="text-sm text-muted-foreground">
            {tasks.length} phase{tasks.length !== 1 ? "s" : ""} scheduled
          </p>
        </div>
        <Button className="neon-glow" data-testid="button-add-phase" onClick={handleOpenAddDialog}>
          <Plus className="h-4 w-4 mr-2" />
          Add Phase
        </Button>
      </div>

      {tasks.length === 0 ? (
        <Card className="premium-card">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="p-4 bg-primary/10 dark:bg-primary/20 rounded-full mb-4">
              <CalendarIcon className="h-12 w-12 text-primary" />
            </div>
            <h3 className="text-lg font-medium mb-2" data-testid="schedule-empty-title">No Schedule Data</h3>
            <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
              Job phases and tasks will appear here as a timeline once scheduled.
            </p>
            <Button className="neon-glow" data-testid="button-create-schedule" onClick={handleOpenAddDialog}>
              <CalendarIcon className="h-4 w-4 mr-2" />
              Create Schedule
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="premium-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 text-primary" />
              Project Timeline
            </CardTitle>
            {minDate && maxDate && (
              <p className="text-xs text-muted-foreground">
                {formatDate(minDate)} - {formatDate(maxDate)} ({totalDays} days)
              </p>
            )}
          </CardHeader>
          <CardContent className="space-y-2">
            {tasks.map((task) => {
              const { left, width } = getBarPosition(task);
              const durationDays = task.duration || calculateDaysBetween(task.startDate, task.endDate);
              return (
                <div
                  key={task.id}
                  className="group"
                  data-testid={`schedule-task-${task.id}`}
                >
                  {/* Phase row with name, timeline bar, and progress */}
                  <div className="flex items-center gap-4">
                    {/* Phase name column - fixed width */}
                    <div className="w-32 shrink-0">
                      <div className="flex flex-col">
                        <span className="font-medium text-sm truncate" data-testid={`schedule-task-name-${task.id}`}>
                          {task.name}
                        </span>
                        {task.status && (
                          <Badge 
                            variant={getStatusBadgeVariant(task.status)} 
                            className="text-[10px] w-fit mt-1"
                            data-testid={`schedule-task-status-${task.id}`}
                          >
                            {formatStatusDisplay(task.status)}
                          </Badge>
                        )}
                      </div>
                    </div>
                    
                    {/* Dates column - fixed width */}
                    <div className="w-32 shrink-0 text-xs text-muted-foreground">
                      <div>{task.startDate ? formatDate(task.startDate) : "-"}</div>
                      <div>{task.endDate ? formatDate(task.endDate) : "-"}</div>
                    </div>
                    
                    {/* Timeline bar column - flexible */}
                    <div className="flex-1 min-w-0">
                      <div className="relative h-8 bg-muted/30 rounded overflow-hidden">
                        <div
                          className={`absolute top-1 bottom-1 rounded ${getProgressColor(task.progress)} transition-all flex items-center justify-center`}
                          style={{
                            left: `${left}%`,
                            width: `${Math.max(width, 8)}%`,
                          }}
                          data-testid={`schedule-task-bar-${task.id}`}
                        >
                          <span className="text-[10px] text-white font-medium px-1 truncate">
                            {durationDays}d
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    {/* Progress column - fixed width */}
                    <div className="w-24 shrink-0 flex items-center gap-2">
                      <Progress value={task.progress} className="h-2 flex-1" />
                      <span className="text-xs text-muted-foreground w-8 text-right">{task.progress}%</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {tasks.length > 0 && (
        <Card className="premium-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Phase Details</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/30 hover-elevate cursor-pointer"
                  data-testid={`schedule-phase-detail-${task.id}`}
                  onClick={() => handleEditTask(task)}
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div
                      className={`w-2 h-2 rounded-full shrink-0 ${getProgressColor(task.progress)}`}
                    />
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{task.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(task.startDate)} - {formatDate(task.endDate)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-24">
                      <Progress value={task.progress} className="h-2" />
                    </div>
                    <span className="text-sm font-medium w-10 text-right">{task.progress}%</span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
        setIsAddDialogOpen(open);
        if (!open) setEditingTask(null);
      }}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{editingTask ? "Edit Phase" : "Add New Phase"}</DialogTitle>
            <DialogDescription>
              {editingTask 
                ? "Update the phase details below."
                : "Create a new phase or milestone for this job schedule."}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phase Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., Framing, Insulation, Finishing"
                        data-testid="input-phase-name"
                        {...field}
                      />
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
                    <FormItem className="flex flex-col">
                      <FormLabel>Start Date</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              data-testid="input-phase-start-date"
                              className={cn(
                                "w-full pl-3 text-left font-normal",
                                !field.value && "text-muted-foreground"
                              )}
                            >
                              {field.value ? (
                                format(parse(field.value, "yyyy-MM-dd", new Date()), "dd/MM/yyyy")
                              ) : (
                                <span>Pick a date</span>
                              )}
                              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={field.value ? parse(field.value, "yyyy-MM-dd", new Date()) : undefined}
                            onSelect={(date) => {
                              field.onChange(date ? format(date, "yyyy-MM-dd") : "");
                            }}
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
                  name="endDate"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>End Date</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              data-testid="input-phase-end-date"
                              className={cn(
                                "w-full pl-3 text-left font-normal",
                                !field.value && "text-muted-foreground"
                              )}
                            >
                              {field.value ? (
                                format(parse(field.value, "yyyy-MM-dd", new Date()), "dd/MM/yyyy")
                              ) : (
                                <span>Pick a date</span>
                              )}
                              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={field.value ? parse(field.value, "yyyy-MM-dd", new Date()) : undefined}
                            onSelect={(date) => {
                              field.onChange(date ? format(date, "yyyy-MM-dd") : "");
                            }}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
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
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-phase-status">
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="not_started">Not Started</SelectItem>
                        <SelectItem value="scheduled">Scheduled</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsAddDialogOpen(false)}
                  data-testid="button-cancel-phase"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createTaskMutation.isPending || updateTaskMutation.isPending}
                  data-testid="button-save-phase"
                >
                  {(createTaskMutation.isPending || updateTaskMutation.isPending) 
                    ? (editingTask ? "Updating..." : "Creating...") 
                    : (editingTask ? "Update Phase" : "Create Phase")}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
