import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { 
  Plus, 
  ClipboardCheck, 
  Calendar, 
  User, 
  Clock, 
  CloudSun, 
  AlertTriangle,
  CheckCircle,
  Loader2,
  Image as ImageIcon
} from "lucide-react";
import type { JobtreadJob, DailyLog } from "@shared/schema";
import { format } from "date-fns";
import { DailyLogDrawer } from "@/components/job-workflows/daily-log-drawer";

interface JobLogsTabProps {
  jobId: string;
  job: JobtreadJob;
}

function getStatusBadgeVariant(status: string): "default" | "secondary" | "outline" | "destructive" {
  switch (status.toLowerCase()) {
    case "reviewed":
      return "default";
    case "submitted":
      return "secondary";
    case "draft":
    default:
      return "outline";
  }
}

function formatLogDate(date: string | Date | null): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return format(d, "EEE, MMM d, yyyy");
}

export default function JobLogsTab({ jobId, job }: JobLogsTabProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data: logs, isLoading } = useQuery<DailyLog[]>({
    queryKey: ["/api/daily-logs", { jobId }],
    queryFn: async () => {
      const res = await fetch(`/api/daily-logs?jobId=${jobId}`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const { data: employees } = useQuery<{ id: number; firstName: string; lastName: string }[]>({
    queryKey: ["/api/employees"],
    queryFn: async () => {
      const res = await fetch("/api/employees");
      if (!res.ok) return [];
      return res.json();
    },
  });

  const getEmployeeName = (employeeId: number | null): string => {
    if (!employeeId || !employees) return "Unknown";
    const emp = employees.find((e) => e.id === employeeId);
    return emp ? `${emp.firstName} ${emp.lastName}` : "Unknown";
  };

  if (isLoading) {
    return (
      <div className="p-4">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/4"></div>
          <div className="h-32 bg-muted rounded"></div>
          <div className="h-32 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  const sortedLogs = [...(logs || [])].sort((a, b) => {
    const dateA = new Date(a.date);
    const dateB = new Date(b.date);
    return dateB.getTime() - dateA.getTime();
  });

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-primary" data-testid="logs-tab-title">Job Logs</h2>
          <p className="text-sm text-muted-foreground">
            {sortedLogs.length} log{sortedLogs.length !== 1 ? "s" : ""} recorded
          </p>
        </div>
        <Button className="neon-glow" data-testid="button-add-log" onClick={() => setDrawerOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Add Log
        </Button>
      </div>

      {sortedLogs.length === 0 ? (
        <Card className="premium-card">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="p-4 bg-primary/10 dark:bg-primary/20 rounded-full mb-4">
              <ClipboardCheck className="h-12 w-12 text-primary" />
            </div>
            <h3 className="text-lg font-medium mb-2" data-testid="logs-empty-title">No Job Logs Yet</h3>
            <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
              Daily logs help track work performed, materials used, and issues encountered on this job.
            </p>
            <Button className="neon-glow" data-testid="button-create-first-log" onClick={() => setDrawerOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create First Log
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {sortedLogs.map((log) => (
            <Card key={log.id} className="premium-card hover-glow cursor-pointer" data-testid={`log-card-${log.id}`}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-md bg-primary/10">
                      <Calendar className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-base">{formatLogDate(log.date)}</CardTitle>
                      <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-0.5">
                        <User className="h-3.5 w-3.5" />
                        {getEmployeeName(log.createdById)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {log.safetyIncidents && (
                      <Badge variant="destructive" className="gap-1">
                        <AlertTriangle className="h-3 w-3" />
                        Safety Issue
                      </Badge>
                    )}
                    <Badge variant={getStatusBadgeVariant(log.status)}>
                      {log.status === "reviewed" && <CheckCircle className="h-3 w-3 mr-1" />}
                      {log.status.charAt(0).toUpperCase() + log.status.slice(1)}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0 space-y-3">
                {log.workPerformed && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground mb-1">Work Performed</p>
                    <p className="text-sm line-clamp-2">{log.workPerformed}</p>
                  </div>
                )}
                
                <div className="flex items-center gap-4 flex-wrap text-sm text-muted-foreground">
                  {log.hoursWorked && (
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      {log.hoursWorked.toFixed(1)} hrs
                    </span>
                  )}
                  {log.totalWorkersOnSite && (
                    <span className="flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5" />
                      {log.totalWorkersOnSite} worker{log.totalWorkersOnSite !== 1 ? "s" : ""}
                    </span>
                  )}
                  {log.weatherConditions && (
                    <span className="flex items-center gap-1.5">
                      <CloudSun className="h-3.5 w-3.5" />
                      {log.weatherConditions}
                    </span>
                  )}
                  {(log.photosUploaded ?? 0) > 0 && (
                    <span className="flex items-center gap-1.5">
                      <ImageIcon className="h-3.5 w-3.5" />
                      {log.photosUploaded} photo{log.photosUploaded !== 1 ? "s" : ""}
                    </span>
                  )}
                </div>
                
                {log.issuesEncountered && (
                  <div className="p-2 rounded-md bg-amber-500/10 border border-amber-500/20">
                    <p className="text-sm font-medium text-amber-600 dark:text-amber-400 mb-0.5">Issues Noted</p>
                    <p className="text-sm text-muted-foreground line-clamp-2">{log.issuesEncountered}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <DailyLogDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        jobId={jobId}
        jobName={job.name}
        jobAddress={job.address || undefined}
      />
    </div>
  );
}
