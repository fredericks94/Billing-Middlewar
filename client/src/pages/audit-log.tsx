import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AuditLogTable } from "@/components/audit-log-table";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Search, CalendarIcon, Filter } from "lucide-react";
import { format } from "date-fns";
import type { AuditLog } from "@shared/schema";
import { cn } from "@/lib/utils";

export default function AuditLogPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [eventTypeFilter, setEventTypeFilter] = useState<string>("all");
  const [dateRange, setDateRange] = useState<Date | undefined>(undefined);

  const { data: logs, isLoading, refetch } = useQuery<AuditLog[]>({
    queryKey: ["/api/audit-logs"],
  });

  const filteredLogs = logs?.filter((log) => {
    const matchesSearch =
      !searchQuery ||
      log.eventType.toLowerCase().includes(searchQuery.toLowerCase()) ||
      JSON.stringify(log.payload).toLowerCase().includes(searchQuery.toLowerCase());

    const matchesEventType =
      eventTypeFilter === "all" || log.eventType === eventTypeFilter;

    const matchesDate =
      !dateRange ||
      new Date(log.createdAt).toDateString() === dateRange.toDateString();

    return matchesSearch && matchesEventType && matchesDate;
  });

  const eventTypes = [
    { value: "all", label: "All Events" },
    { value: "email_received", label: "Email Received" },
    { value: "email_processed", label: "Email Processed" },
    { value: "bill_approved", label: "Bill Approved" },
    { value: "bill_rejected", label: "Bill Rejected" },
    { value: "ai_validation_error", label: "AI Error" },
    { value: "fatal_error", label: "Fatal Error" },
  ];

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto overflow-hidden">
      <div>
        <h1 className="text-2xl font-semibold">Audit Log</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Complete audit trail of all system events
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search logs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search-logs"
          />
        </div>

        <Select value={eventTypeFilter} onValueChange={setEventTypeFilter}>
          <SelectTrigger className="w-[180px]" data-testid="select-event-type">
            <Filter className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Event type" />
          </SelectTrigger>
          <SelectContent>
            {eventTypes.map((type) => (
              <SelectItem key={type.value} value={type.value}>
                {type.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className={cn(
                "w-[200px] justify-start text-left font-normal",
                !dateRange && "text-muted-foreground"
              )}
              data-testid="button-date-filter"
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {dateRange ? format(dateRange, "PPP") : "Filter by date"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={dateRange}
              onSelect={setDateRange}
              initialFocus
            />
          </PopoverContent>
        </Popover>

        {dateRange && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDateRange(undefined)}
            data-testid="button-clear-date"
          >
            Clear date
          </Button>
        )}
      </div>

      <AuditLogTable
        logs={filteredLogs || []}
        isLoading={isLoading}
        onRefresh={() => refetch()}
      />
    </div>
  );
}
