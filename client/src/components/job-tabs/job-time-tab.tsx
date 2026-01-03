import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { Plus, Clock, Play, Square, User } from "lucide-react";
import type { JobtreadJob, TimeEntry } from "@shared/schema";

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

export default function JobTimeTab({ jobId, job }: JobTimeTabProps) {
  const { data: timeEntries, isLoading } = useQuery<TimeEntry[]>({
    queryKey: ["/api/time-entries", jobId],
    queryFn: async () => {
      const res = await fetch(`/api/time-entries?jobId=${jobId}`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const totalHours = timeEntries?.reduce((sum, entry) => 
    sum + (entry.totalHours || 0), 0
  ) || 0;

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
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Time Tracking</h2>
          <p className="text-sm text-muted-foreground">
            {totalHours.toFixed(1)} hours logged
          </p>
        </div>
        <Button data-testid="button-log-time">
          <Plus className="h-4 w-4 mr-2" />
          Log Time
        </Button>
      </div>

      {timeEntries?.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Clock className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No Time Entries</h3>
            <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
              Time entries for this job will appear here.
            </p>
            <Button variant="outline" data-testid="button-add-time">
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
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-muted rounded-full">
                      <User className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-medium">
                        {entry.employeeId ? `Employee #${entry.employeeId}` : "Unknown"}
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
    </div>
  );
}
