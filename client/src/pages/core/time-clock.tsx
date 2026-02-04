import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { 
  Clock, 
  ArrowLeft,
  MapPin,
  Calendar,
  Timer,
  CheckCircle2,
  XCircle,
  Loader2
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CoreTimeEntry, CoreEmployee } from "@shared/schema";

export default function CoreTimeClock() {
  const { data: timeEntries, isLoading } = useQuery<CoreTimeEntry[]>({
    queryKey: ["/api/core/time-entries"],
  });

  const { data: employees } = useQuery<CoreEmployee[]>({
    queryKey: ["/api/core/employees"],
  });

  const employeeMap = new Map(employees?.map(e => [e.id, e]) ?? []);

  const formatDate = (date: string | Date | null) => {
    if (!date) return "-";
    return new Date(date).toLocaleDateString("en-AU", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const formatTime = (date: string | Date | null) => {
    if (!date) return "-";
    return new Date(date).toLocaleTimeString("en-AU", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const calculateDuration = (clockIn: string | Date, clockOut: string | Date | null) => {
    if (!clockOut) return "In progress";
    const start = new Date(clockIn).getTime();
    const end = new Date(clockOut).getTime();
    const hours = (end - start) / (1000 * 60 * 60);
    return `${hours.toFixed(1)}h`;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <Badge variant="default" className="bg-green-500 gap-1"><CheckCircle2 className="h-3 w-3" />Approved</Badge>;
      case "rejected":
        return <Badge variant="destructive" className="gap-1"><XCircle className="h-3 w-3" />Rejected</Badge>;
      default:
        return <Badge variant="secondary" className="gap-1"><Loader2 className="h-3 w-3" />Pending</Badge>;
    }
  };

  const clockedIn = timeEntries?.filter(t => !t.clockOut) ?? [];

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/core/dashboard">
            <Button variant="ghost" size="icon" data-testid="button-back">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold" data-testid="text-page-title">Core Time Clock</h1>
            <p className="text-muted-foreground">Track employee time with GPS</p>
          </div>
        </div>
        {clockedIn.length > 0 && (
          <Badge variant="default" className="bg-green-500">
            {clockedIn.length} currently clocked in
          </Badge>
        )}
      </div>

      <Card data-testid="card-time-entries">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Time Entries
          </CardTitle>
          <CardDescription>
            {timeEntries?.length ?? 0} time entries in Core system
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : !timeEntries || timeEntries.length === 0 ? (
            <div className="text-center py-12" data-testid="empty-state">
              <Clock className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
              <h3 className="text-lg font-medium mb-2">No time entries yet</h3>
              <p className="text-muted-foreground mb-4">
                Time entries will appear here when employees clock in.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Clock In</TableHead>
                    <TableHead>Clock Out</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>GPS</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {timeEntries.map((entry) => {
                    const employee = employeeMap.get(entry.employeeId);
                    return (
                      <TableRow key={entry.id} data-testid={`row-entry-${entry.id}`}>
                        <TableCell className="font-medium">
                          {employee ? `${employee.firstName} ${employee.lastName}` : `Employee #${entry.employeeId}`}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <Calendar className="h-3 w-3" />
                            {formatDate(entry.clockIn)}
                          </div>
                        </TableCell>
                        <TableCell>{formatTime(entry.clockIn)}</TableCell>
                        <TableCell>{formatTime(entry.clockOut)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Timer className="h-3 w-3 text-muted-foreground" />
                            {calculateDuration(entry.clockIn, entry.clockOut)}
                          </div>
                        </TableCell>
                        <TableCell>
                          {entry.clockInLatitude && entry.clockInLongitude ? (
                            <Badge variant="outline" className="gap-1">
                              <MapPin className="h-3 w-3" />
                              Captured
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>{getStatusBadge(entry.status)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
