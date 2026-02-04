import { useState, memo } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ChevronDown, ChevronRight, Download, RefreshCw } from "lucide-react";
import type { AuditLog } from "@shared/schema";
import { cn } from "@/lib/utils";

interface AuditLogTableProps {
  logs: AuditLog[];
  isLoading?: boolean;
  onRefresh?: () => void;
}

const eventTypeConfig: Record<string, { color: string; label: string }> = {
  email_received: {
    color: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20",
    label: "Email Received",
  },
  email_processed: {
    color: "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20",
    label: "Email Processed",
  },
  ai_validation_error: {
    color: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20",
    label: "AI Error",
  },
  fatal_error: {
    color: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20",
    label: "Fatal Error",
  },
  bill_approved: {
    color: "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20",
    label: "Bill Approved",
  },
  bill_rejected: {
    color: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20",
    label: "Bill Rejected",
  },
};

const ExpandableRow = memo(function ExpandableRow({ log }: { log: AuditLog }) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  const config = eventTypeConfig[log.eventType] || {
    color: "bg-muted text-muted-foreground border-muted",
    label: log.eventType.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()),
  };

  const formatDate = (date: Date | string) => {
    const d = typeof date === "string" ? new Date(date) : date;
    return d.toLocaleString("en-AU", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  return (
    <>
      <TableRow 
        className="cursor-pointer hover-elevate"
        onClick={() => setIsExpanded(!isExpanded)}
        data-testid={`audit-row-${log.id}`}
      >
        <TableCell className="w-12">
          <Button variant="ghost" size="icon" className="h-6 w-6">
            {isExpanded ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </Button>
        </TableCell>
        <TableCell className="font-mono text-xs w-48" data-testid="text-timestamp">
          {formatDate(log.createdAt)}
        </TableCell>
        <TableCell className="w-40">
          <Badge 
            variant="outline" 
            className={cn("text-xs font-medium border", config.color)}
            data-testid={`badge-event-${log.eventType}`}
          >
            {config.label}
          </Badge>
        </TableCell>
        <TableCell className="text-sm text-muted-foreground truncate max-w-md">
          {typeof log.payload === "object" 
            ? JSON.stringify(log.payload).slice(0, 100) + "..."
            : String(log.payload).slice(0, 100)}
        </TableCell>
      </TableRow>
      {isExpanded && (
        <TableRow>
          <TableCell colSpan={4} className="bg-muted/30 p-4">
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Full Payload</p>
              <ScrollArea className="h-48">
                <pre className="text-xs font-mono bg-background rounded-md p-4 overflow-x-auto whitespace-pre-wrap">
                  {JSON.stringify(log.payload, null, 2)}
                </pre>
              </ScrollArea>
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
});

export const AuditLogTable = memo(function AuditLogTable({ logs, isLoading, onRefresh }: AuditLogTableProps) {
  return (
    <Card className="shadow-premium">
      <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
        <CardTitle className="text-lg font-semibold">Audit Log</CardTitle>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={isLoading}
            data-testid="button-refresh-logs"
          >
            <RefreshCw className={cn("h-4 w-4 mr-1.5", isLoading && "animate-spin")} />
            Refresh
          </Button>
          <Button variant="outline" size="sm" data-testid="button-export-logs">
            <Download className="h-4 w-4 mr-1.5" />
            Export
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-12" />
                <TableHead className="text-xs font-semibold uppercase w-48">Timestamp</TableHead>
                <TableHead className="text-xs font-semibold uppercase w-40">Event Type</TableHead>
                <TableHead className="text-xs font-semibold uppercase">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                    No audit logs found
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((log) => <ExpandableRow key={log.id} log={log} />)
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
});
