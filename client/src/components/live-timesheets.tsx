import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Clock, MapPin, FileText, Play, Wifi, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRealtime, useRealtimeTimesheets } from "@/hooks/use-realtime";

type LiveEntry = {
  id: number;
  employeeId: number;
  employeeName: string;
  jobId: string | null;
  jobName: string | null;
  jobNumber: string | null;
  location: string | null;
  task: string;
  clockIn: string | null;
  clockOut: string | null;
  startTime: string | null;
  endTime: string | null;
  hours: string;
  hoursDecimal: number;
  rate: string;
  status: string;
  isActive: boolean;
  notes: string | null;
  date: string | null;
};

type LiveTimesheetsData = {
  entries: Record<string, LiveEntry[]>;
  summary: {
    totalEntries: number;
    totalHours: string;
    activeCount: number;
  };
};

function getInitials(name: string): string {
  const parts = name.split(" ");
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function getAvatarColor(name: string): string {
  const colors = [
    "bg-blue-600",
    "bg-green-600",
    "bg-purple-600",
    "bg-orange-600",
    "bg-pink-600",
    "bg-teal-600",
    "bg-indigo-600",
    "bg-cyan-600",
  ];
  const index = name.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0) % colors.length;
  return colors[index];
}

export function LiveTimesheets() {
  const { connected } = useRealtime();
  useRealtimeTimesheets();
  
  const { data, isLoading, error } = useQuery<LiveTimesheetsData>({
    queryKey: ["/api/timesheets/live"],
    refetchInterval: connected ? 60000 : 30000,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-4 px-4 py-3 bg-muted/50 rounded-lg">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-6 w-24" />
        </div>
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p>Failed to load live timesheets</p>
      </div>
    );
  }

  if (!data || Object.keys(data.entries).length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
        <p>No time entries found in the last 7 days</p>
      </div>
    );
  }

  const dateOrder = ["Today", "Yesterday"];
  const sortedDateKeys = Object.keys(data.entries).sort((a, b) => {
    const aIdx = dateOrder.indexOf(a);
    const bIdx = dateOrder.indexOf(b);
    if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
    if (aIdx !== -1) return -1;
    if (bIdx !== -1) return 1;
    return new Date(b).getTime() - new Date(a).getTime();
  });

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-6 px-4 py-3 bg-muted/30 rounded-lg border">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">{data.summary.totalEntries}</span>
            <span className="text-sm text-muted-foreground">entries</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">{data.summary.totalHours}</span>
            <span className="text-sm text-muted-foreground">total hours</span>
          </div>
          {data.summary.activeCount > 0 && (
            <div className="flex items-center gap-2">
              <Play className="h-4 w-4 text-green-600 fill-green-600" />
              <span className="text-sm font-medium text-green-600">{data.summary.activeCount}</span>
              <span className="text-sm text-muted-foreground">clocked in</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-1.5" title={connected ? "Live sync active" : "Polling mode"}>
          {connected ? (
            <Wifi className="h-4 w-4 text-green-600" />
          ) : (
            <WifiOff className="h-4 w-4 text-muted-foreground" />
          )}
          <span className="text-xs text-muted-foreground">{connected ? "Live" : "Polling"}</span>
        </div>
      </div>

      <div className="border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b">
              <tr>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground w-20">Date</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground min-w-[160px]">User</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground w-20">Start</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground w-20">End</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground w-20">Hours</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground w-24">Rate</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground min-w-[160px]">Job</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground min-w-[180px]">Location</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground w-24">Job #</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground w-28">Item</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground w-16">Notes</th>
              </tr>
            </thead>
            <tbody>
              {sortedDateKeys.map((dateLabel) => {
                const entries = data.entries[dateLabel] || [];
                return entries.map((entry, idx) => (
                  <tr
                    key={entry.id}
                    className={cn(
                      "border-b last:border-b-0 hover-elevate",
                      entry.isActive && "bg-green-50/50 dark:bg-green-950/20"
                    )}
                    data-testid={`row-timeentry-${entry.id}`}
                  >
                    <td className="px-3 py-2">
                      <span className={cn(
                        "text-xs",
                        dateLabel === "Today" && "font-medium text-foreground",
                        dateLabel === "Yesterday" && "text-muted-foreground",
                        dateLabel !== "Today" && dateLabel !== "Yesterday" && "text-muted-foreground"
                      )}>
                        {idx === 0 || entries[idx - 1]?.date !== entry.date ? dateLabel : ""}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <Avatar className="h-7 w-7">
                          <AvatarFallback className={cn("text-xs text-white", getAvatarColor(entry.employeeName))}>
                            {getInitials(entry.employeeName)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="font-medium truncate max-w-[120px]" data-testid={`text-employee-${entry.id}`}>
                          {entry.employeeName}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2 font-mono text-xs">
                      <span className={entry.isActive ? "text-green-600 dark:text-green-400" : ""}>
                        {entry.startTime || "-"}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-xs">
                      {entry.isActive ? (
                        <Badge variant="outline" className="text-xs bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-300 border-green-300 dark:border-green-700">
                          <Play className="h-3 w-3 mr-1 fill-current" />
                          Active
                        </Badge>
                      ) : (
                        entry.endTime || "-"
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs font-medium">
                      {entry.hours}
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">
                      {entry.rate}
                    </td>
                    <td className="px-3 py-2">
                      <span className="text-xs truncate block max-w-[150px]" title={entry.jobName || undefined}>
                        {entry.jobName || "-"}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      {entry.location ? (
                        <div className="flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                          <span className="text-xs truncate max-w-[160px]" title={entry.location}>
                            {entry.location}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">
                      {entry.jobNumber || "-"}
                    </td>
                    <td className="px-3 py-2">
                      <Badge variant="secondary" className="text-xs font-normal">
                        {entry.task}
                      </Badge>
                    </td>
                    <td className="px-3 py-2">
                      {entry.notes ? (
                        <span title={entry.notes}>
                          <FileText className="h-4 w-4 text-muted-foreground cursor-help" />
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ));
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}