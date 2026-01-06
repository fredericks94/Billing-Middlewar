import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useQuery } from "@tanstack/react-query";
import { Plus, Calendar, Clock, ChevronRight } from "lucide-react";
import type { JobtreadJob } from "@shared/schema";
import { useMemo } from "react";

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
  if (s === "in progress" || s === "active") return "secondary";
  return "outline";
}

function calculateDaysBetween(start: string | null, end: string | null): number {
  if (!start || !end) return 0;
  const startDate = new Date(start);
  const endDate = new Date(end);
  const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

export default function JobScheduleTab({ jobId, job }: JobScheduleTabProps) {
  const { data: tasksData, isLoading } = useQuery<JobTask[]>({
    queryKey: ["/api/job-tasks", jobId],
    queryFn: async () => {
      const res = await fetch(`/api/job-tasks/${jobId}`);
      if (!res.ok) return [];
      return res.json();
    },
  });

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
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold" data-testid="schedule-tab-title">Schedule</h2>
          <p className="text-sm text-muted-foreground">
            {tasks.length} phase{tasks.length !== 1 ? "s" : ""} scheduled
          </p>
        </div>
        <Button data-testid="button-add-phase">
          <Plus className="h-4 w-4 mr-2" />
          Add Phase
        </Button>
      </div>

      {tasks.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Calendar className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2" data-testid="schedule-empty-title">No Schedule Data</h3>
            <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
              Job phases and tasks will appear here as a timeline once scheduled.
            </p>
            <Button variant="outline" data-testid="button-create-schedule">
              <Calendar className="h-4 w-4 mr-2" />
              Create Schedule
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Calendar className="h-4 w-4 text-primary" />
              Project Timeline
            </CardTitle>
            {minDate && maxDate && (
              <p className="text-xs text-muted-foreground">
                {formatDate(minDate)} - {formatDate(maxDate)} ({totalDays} days)
              </p>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {tasks.map((task) => {
              const { left, width } = getBarPosition(task);
              return (
                <div
                  key={task.id}
                  className="relative group"
                  data-testid={`schedule-task-${task.id}`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <span className="font-medium text-sm truncate" data-testid={`schedule-task-name-${task.id}`}>
                        {task.name}
                      </span>
                      {task.status && (
                        <Badge 
                          variant={getStatusBadgeVariant(task.status)} 
                          className="text-xs"
                          data-testid={`schedule-task-status-${task.id}`}
                        >
                          {task.status}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground shrink-0">
                      <span className="flex items-center gap-1" data-testid={`schedule-task-dates-${task.id}`}>
                        <Clock className="h-3 w-3" />
                        {task.duration || calculateDaysBetween(task.startDate, task.endDate)} days
                      </span>
                      <span data-testid={`schedule-task-progress-${task.id}`}>
                        {task.progress}%
                      </span>
                    </div>
                  </div>
                  <div className="relative h-6 bg-muted/50 rounded-md overflow-hidden">
                    <div
                      className={`absolute top-0 h-full rounded-md ${getProgressColor(task.progress)} transition-all`}
                      style={{
                        left: `${left}%`,
                        width: `${width}%`,
                      }}
                      data-testid={`schedule-task-bar-${task.id}`}
                    >
                      <div
                        className="h-full bg-black/20 rounded-l-md"
                        style={{ width: `${task.progress}%` }}
                      />
                    </div>
                    <div className="absolute inset-0 flex items-center justify-between px-2 text-[10px] text-muted-foreground">
                      <span>{task.startDate ? formatDate(task.startDate) : ""}</span>
                      <span>{task.endDate ? formatDate(task.endDate) : ""}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {tasks.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Phase Details</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/30 hover-elevate cursor-pointer"
                  data-testid={`schedule-phase-detail-${task.id}`}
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
    </div>
  );
}
