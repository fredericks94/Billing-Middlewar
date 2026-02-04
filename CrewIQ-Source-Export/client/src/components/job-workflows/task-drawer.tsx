import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  ListTodo,
  Plus,
  Clock,
  CheckCircle2,
  X,
  Calendar,
} from "lucide-react";
import type { Task } from "@shared/schema";

interface TaskDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: number;
  jobName: string;
}

const taskFormSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  dueDate: z.string().optional(),
});

type TaskFormData = z.infer<typeof taskFormSchema>;

function getStatusBadgeVariant(status: string): "default" | "secondary" | "outline" {
  switch (status) {
    case "done":
      return "default";
    case "doing":
      return "secondary";
    default:
      return "outline";
  }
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

export function TaskDrawer({
  open,
  onOpenChange,
  jobId,
  jobName,
}: TaskDrawerProps) {
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);

  const { data: tasks, isLoading } = useQuery<Task[]>({
    queryKey: ["/api/jobs", jobId, "tasks"],
    enabled: open,
  });

  const form = useForm<TaskFormData>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: "",
      description: "",
      dueDate: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: TaskFormData) => {
      const response = await apiRequest("POST", `/api/jobs/${jobId}/tasks`, {
        title: data.title,
        description: data.description || undefined,
        dueDate: data.dueDate ? new Date(data.dueDate).toISOString() : null,
        status: "todo",
        visibility: "internal",
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "tasks"] });
      setShowForm(false);
      form.reset();
      toast({
        title: "Task Created",
        description: "New task has been added to this job.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create task.",
        variant: "destructive",
      });
    },
  });

  const toggleTaskMutation = useMutation({
    mutationFn: async ({ taskId, completed }: { taskId: number; completed: boolean }) => {
      const response = await apiRequest("PATCH", `/api/tasks/${taskId}`, {
        status: completed ? "done" : "todo",
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "tasks"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update task.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (data: TaskFormData) => {
    createMutation.mutate(data);
  };

  const handleClose = () => {
    setShowForm(false);
    form.reset();
    onOpenChange(false);
  };

  const pendingTasks = tasks?.filter(t => t.status !== "done") || [];
  const completedTasks = tasks?.filter(t => t.status === "done") || [];

  return (
    <Sheet open={open} onOpenChange={handleClose}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="pb-4 border-b">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
              <ListTodo className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1">
              <SheetTitle className="text-left">Tasks & To-Dos</SheetTitle>
              <p className="text-sm text-muted-foreground text-left">{jobName}</p>
            </div>
          </div>
        </SheetHeader>

        <div className="py-6 space-y-6">
          {!showForm ? (
            <>
              <div className="flex items-center justify-between">
                <h3 className="font-medium">Job Tasks</h3>
                <Button
                  size="sm"
                  onClick={() => setShowForm(true)}
                  data-testid="button-new-task"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  New Task
                </Button>
              </div>

              {isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              ) : tasks && tasks.length > 0 ? (
                <div className="space-y-6">
                  {pendingTasks.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-medium text-muted-foreground">
                        To Do ({pendingTasks.length})
                      </h4>
                      <div className="space-y-2">
                        {pendingTasks.map((task) => (
                          <Card key={task.id} className="hover-elevate" data-testid={`card-task-${task.id}`}>
                            <CardContent className="p-3">
                              <div className="flex items-start gap-3">
                                <Checkbox
                                  checked={task.status === "done"}
                                  onCheckedChange={(checked) => 
                                    toggleTaskMutation.mutate({ taskId: task.id, completed: !!checked })
                                  }
                                  data-testid={`checkbox-task-${task.id}`}
                                />
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-sm" data-testid={`text-task-title-${task.id}`}>
                                    {task.title}
                                  </p>
                                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                                    <Badge variant={getStatusBadgeVariant(task.status)} className="text-xs">
                                      {task.status === "doing" && <Clock className="h-3 w-3 mr-1" />}
                                      {task.status || "Todo"}
                                    </Badge>
                                    {task.dueDate && (
                                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                                        <Calendar className="h-3 w-3" />
                                        {formatDate(task.dueDate)}
                                      </span>
                                    )}
                                  </div>
                                  {task.description && (
                                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                      {task.description}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>
                  )}

                  {completedTasks.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-medium text-muted-foreground">
                        Completed ({completedTasks.length})
                      </h4>
                      <div className="space-y-2">
                        {completedTasks.map((task) => (
                          <Card key={task.id} className="opacity-60" data-testid={`card-task-completed-${task.id}`}>
                            <CardContent className="p-3">
                              <div className="flex items-start gap-3">
                                <Checkbox
                                  checked={true}
                                  onCheckedChange={(checked) => 
                                    toggleTaskMutation.mutate({ taskId: task.id, completed: !!checked })
                                  }
                                  data-testid={`checkbox-task-${task.id}`}
                                />
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-sm line-through">
                                    {task.title}
                                  </p>
                                  <span className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                                    <CheckCircle2 className="h-3 w-3" />
                                    Completed
                                  </span>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
                      <ListTodo className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <h3 className="font-medium mb-2">No Tasks Yet</h3>
                    <p className="text-sm text-muted-foreground max-w-xs mb-4">
                      Add tasks to track work items for this job.
                    </p>
                    <Button onClick={() => setShowForm(true)} data-testid="button-create-first-task">
                      <Plus className="h-4 w-4 mr-2" />
                      Add Task
                    </Button>
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">New Task</h3>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    setShowForm(false);
                    form.reset();
                  }}
                  data-testid="button-cancel-form"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Task Title</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., Order materials"
                            {...field}
                            data-testid="input-task-title"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description (Optional)</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Add details about this task..."
                            rows={3}
                            {...field}
                            data-testid="input-task-description"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="priority"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Priority</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-priority">
                                <SelectValue placeholder="Select priority" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="low">Low</SelectItem>
                              <SelectItem value="medium">Medium</SelectItem>
                              <SelectItem value="high">High</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="dueDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Due Date</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} data-testid="input-task-due-date" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        setShowForm(false);
                        form.reset();
                      }}
                      data-testid="button-cancel-task"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      className="flex-1"
                      disabled={createMutation.isPending}
                      data-testid="button-submit-task"
                    >
                      {createMutation.isPending ? "Adding..." : "Add Task"}
                    </Button>
                  </div>
                </form>
              </Form>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
