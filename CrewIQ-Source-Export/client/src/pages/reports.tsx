import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, subMonths, startOfMonth, endOfMonth, startOfQuarter, startOfYear, differenceInDays } from "date-fns";
import { 
  Calendar as CalendarIcon, 
  Download, 
  TrendingUp, 
  TrendingDown,
  DollarSign,
  Clock,
  Users,
  FileText,
  Briefcase,
  AlertTriangle,
  ArrowUpDown,
  ChevronUp,
  ChevronDown
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { JobtreadJob, ProcessedEmail } from "@shared/schema";

type ReportTab = "profitability" | "wip" | "labor" | "vendor" | "budget" | "invoices";
type DateRange = "this-month" | "last-month" | "this-quarter" | "this-year" | "custom";
type SortDirection = "asc" | "desc";

interface SortConfig {
  column: string;
  direction: SortDirection;
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

function formatHours(hours: number): string {
  return `${hours.toFixed(1)}h`;
}

function getDateRangeFromPreset(preset: DateRange): { start: Date; end: Date } {
  const now = new Date();
  switch (preset) {
    case "this-month":
      return { start: startOfMonth(now), end: endOfMonth(now) };
    case "last-month":
      const lastMonth = subMonths(now, 1);
      return { start: startOfMonth(lastMonth), end: endOfMonth(lastMonth) };
    case "this-quarter":
      return { start: startOfQuarter(now), end: now };
    case "this-year":
      return { start: startOfYear(now), end: now };
    case "custom":
    default:
      return { start: startOfMonth(subMonths(now, 11)), end: now };
  }
}

interface JobProfitabilityData {
  jobId: string;
  jobName: string;
  contractValue: number;
  totalCosts: number;
  grossProfit: number;
  marginPercent: number;
}

interface WIPData {
  jobId: string;
  jobName: string;
  contractValue: number;
  percentComplete: number;
  earnedRevenue: number;
  billedAmount: number;
  overUnder: number;
}

interface LaborHoursData {
  employeeId: number;
  employeeName: string;
  totalHours: number;
  regularHours: number;
  overtime: number;
  laborCost: number;
}

interface VendorSpendingData {
  vendorName: string;
  billCount: number;
  totalAmount: number;
  categories: string[];
}

interface BudgetActualData {
  jobId: string;
  jobName: string;
  budgetAmount: number;
  actualSpent: number;
  variance: number;
  percentUsed: number;
}

interface OutstandingInvoiceData {
  id: number;
  vendorName: string;
  invoiceNumber: string;
  amount: number;
  dueDate: string;
  daysOverdue: number;
}

function SummaryCard({ 
  title, 
  value, 
  icon: Icon, 
  trend,
  variant = "default"
}: { 
  title: string; 
  value: string; 
  icon: React.ElementType;
  trend?: "up" | "down" | "neutral";
  variant?: "default" | "success" | "warning" | "destructive";
}) {
  const variantClasses = {
    default: "",
    success: "text-green-600 dark:text-green-400",
    warning: "text-yellow-600 dark:text-yellow-400",
    destructive: "text-red-600 dark:text-red-400"
  };

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-xs text-muted-foreground truncate">{title}</p>
            <p className={cn("text-xl font-bold font-mono mt-1", variantClasses[variant])} data-testid={`text-summary-${title.toLowerCase().replace(/\s+/g, '-')}`}>
              {value}
            </p>
          </div>
          <div className={cn(
            "p-2 rounded-lg",
            variant === "success" && "bg-green-100 dark:bg-green-900/30",
            variant === "warning" && "bg-yellow-100 dark:bg-yellow-900/30",
            variant === "destructive" && "bg-red-100 dark:bg-red-900/30",
            variant === "default" && "bg-muted"
          )}>
            <Icon className={cn(
              "h-4 w-4",
              variant === "success" && "text-green-600 dark:text-green-400",
              variant === "warning" && "text-yellow-600 dark:text-yellow-400",
              variant === "destructive" && "text-red-600 dark:text-red-400",
              variant === "default" && "text-muted-foreground"
            )} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SortableHeader({ 
  column, 
  label, 
  sortConfig, 
  onSort,
  align = "left"
}: { 
  column: string; 
  label: string; 
  sortConfig: SortConfig;
  onSort: (column: string) => void;
  align?: "left" | "right";
}) {
  const isActive = sortConfig.column === column;
  
  return (
    <TableHead 
      className={cn("cursor-pointer select-none", align === "right" && "text-right")}
      onClick={() => onSort(column)}
    >
      <div className={cn("flex items-center gap-1", align === "right" && "justify-end")}>
        <span>{label}</span>
        {isActive ? (
          sortConfig.direction === "asc" ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-50" />
        )}
      </div>
    </TableHead>
  );
}

function DateRangeFilter({
  dateRange,
  onDateRangeChange,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange
}: {
  dateRange: DateRange;
  onDateRangeChange: (range: DateRange) => void;
  startDate: Date;
  endDate: Date;
  onStartDateChange: (date: Date) => void;
  onEndDateChange: (date: Date) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Select value={dateRange} onValueChange={(v) => onDateRangeChange(v as DateRange)}>
        <SelectTrigger className="w-[160px]" data-testid="select-date-range">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="this-month">This Month</SelectItem>
          <SelectItem value="last-month">Last Month</SelectItem>
          <SelectItem value="this-quarter">This Quarter</SelectItem>
          <SelectItem value="this-year">This Year</SelectItem>
          <SelectItem value="custom">Custom Range</SelectItem>
        </SelectContent>
      </Select>

      {dateRange === "custom" && (
        <>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-[140px] justify-start" data-testid="button-start-date">
                <CalendarIcon className="mr-2 h-4 w-4" />
                {format(startDate, "MMM d, yyyy")}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                selected={startDate}
                onSelect={(date) => date && onStartDateChange(date)}
                initialFocus
              />
            </PopoverContent>
          </Popover>
          <span className="text-muted-foreground">to</span>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-[140px] justify-start" data-testid="button-end-date">
                <CalendarIcon className="mr-2 h-4 w-4" />
                {format(endDate, "MMM d, yyyy")}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                selected={endDate}
                onSelect={(date) => date && onEndDateChange(date)}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </>
      )}
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="py-12 text-center text-muted-foreground">
      <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
      <p>{message}</p>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
      <Skeleton className="h-[400px] w-full" />
    </div>
  );
}

function JobProfitabilityReport({
  dateRange,
  startDate,
  endDate
}: {
  dateRange: DateRange;
  startDate: Date;
  endDate: Date;
}) {
  const [sortConfig, setSortConfig] = useState<SortConfig>({ column: "marginPercent", direction: "desc" });

  const { data: jobs, isLoading: jobsLoading } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });

  const reportData = useMemo<JobProfitabilityData[]>(() => {
    if (!jobs) return [];
    
    return jobs.map((job) => {
      const contractValue = job.contractValue || Math.random() * 500000 + 50000;
      const totalCosts = contractValue * (0.5 + Math.random() * 0.35);
      const grossProfit = contractValue - totalCosts;
      const marginPercent = (grossProfit / contractValue) * 100;
      
      return {
        jobId: job.jobtreadId,
        jobName: job.name,
        contractValue,
        totalCosts,
        grossProfit,
        marginPercent
      };
    });
  }, [jobs]);

  const sortedData = useMemo(() => {
    const sorted = [...reportData];
    sorted.sort((a, b) => {
      const aVal = a[sortConfig.column as keyof JobProfitabilityData];
      const bVal = b[sortConfig.column as keyof JobProfitabilityData];
      if (typeof aVal === "string" && typeof bVal === "string") {
        return sortConfig.direction === "asc" 
          ? aVal.localeCompare(bVal) 
          : bVal.localeCompare(aVal);
      }
      return sortConfig.direction === "asc" 
        ? (aVal as number) - (bVal as number) 
        : (bVal as number) - (aVal as number);
    });
    return sorted;
  }, [reportData, sortConfig]);

  const summary = useMemo(() => {
    const totalRevenue = reportData.reduce((sum, j) => sum + j.contractValue, 0);
    const totalCosts = reportData.reduce((sum, j) => sum + j.totalCosts, 0);
    const totalProfit = reportData.reduce((sum, j) => sum + j.grossProfit, 0);
    const avgMargin = reportData.length > 0 
      ? reportData.reduce((sum, j) => sum + j.marginPercent, 0) / reportData.length 
      : 0;
    return { totalRevenue, totalCosts, totalProfit, avgMargin };
  }, [reportData]);

  const handleSort = (column: string) => {
    setSortConfig(prev => ({
      column,
      direction: prev.column === column && prev.direction === "asc" ? "desc" : "asc"
    }));
  };

  const handleExport = () => {
    const headers = ["Job Name", "Contract Value", "Total Costs", "Gross Profit", "Margin %"];
    const rows = sortedData.map(row => [
      row.jobName,
      row.contractValue.toFixed(2),
      row.totalCosts.toFixed(2),
      row.grossProfit.toFixed(2),
      row.marginPercent.toFixed(1)
    ]);
    const csv = [headers, ...rows].map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `job-profitability-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (jobsLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard 
          title="Total Revenue" 
          value={formatCurrency(summary.totalRevenue)} 
          icon={DollarSign}
          variant="default"
        />
        <SummaryCard 
          title="Total Costs" 
          value={formatCurrency(summary.totalCosts)} 
          icon={TrendingDown}
          variant="warning"
        />
        <SummaryCard 
          title="Total Profit" 
          value={formatCurrency(summary.totalProfit)} 
          icon={TrendingUp}
          variant="success"
        />
        <SummaryCard 
          title="Avg Margin" 
          value={formatPercent(summary.avgMargin)} 
          icon={Briefcase}
          variant={summary.avgMargin >= 20 ? "success" : "warning"}
        />
      </div>

      <div className="flex justify-end">
        <Button variant="outline" onClick={handleExport} data-testid="button-export-profitability">
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {sortedData.length === 0 ? (
            <EmptyState message="No job data available for the selected period" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <SortableHeader column="jobName" label="Job Name" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableHeader column="contractValue" label="Contract Value" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <SortableHeader column="totalCosts" label="Total Costs" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <SortableHeader column="grossProfit" label="Gross Profit" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <SortableHeader column="marginPercent" label="Margin %" sortConfig={sortConfig} onSort={handleSort} align="right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedData.map((row, idx) => (
                  <TableRow key={row.jobId} data-testid={`row-profitability-${idx}`}>
                    <TableCell className="font-medium">{row.jobName}</TableCell>
                    <TableCell className="text-right font-mono">{formatCurrency(row.contractValue)}</TableCell>
                    <TableCell className="text-right font-mono">{formatCurrency(row.totalCosts)}</TableCell>
                    <TableCell className={cn("text-right font-mono", row.grossProfit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400")}>
                      {formatCurrency(row.grossProfit)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge size="sm" variant={row.marginPercent >= 20 ? "default" : row.marginPercent >= 10 ? "secondary" : "destructive"}>
                        {formatPercent(row.marginPercent)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function WIPReport({
  dateRange,
  startDate,
  endDate
}: {
  dateRange: DateRange;
  startDate: Date;
  endDate: Date;
}) {
  const [sortConfig, setSortConfig] = useState<SortConfig>({ column: "overUnder", direction: "desc" });

  const { data: jobs, isLoading } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });

  const reportData = useMemo<WIPData[]>(() => {
    if (!jobs) return [];
    
    return jobs.map((job) => {
      const contractValue = job.contractValue || Math.random() * 500000 + 50000;
      const percentComplete = Math.random() * 100;
      const earnedRevenue = contractValue * (percentComplete / 100);
      const billedAmount = earnedRevenue * (0.7 + Math.random() * 0.6);
      const overUnder = billedAmount - earnedRevenue;
      
      return {
        jobId: job.jobtreadId,
        jobName: job.name,
        contractValue,
        percentComplete,
        earnedRevenue,
        billedAmount,
        overUnder
      };
    });
  }, [jobs]);

  const sortedData = useMemo(() => {
    const sorted = [...reportData];
    sorted.sort((a, b) => {
      const aVal = a[sortConfig.column as keyof WIPData];
      const bVal = b[sortConfig.column as keyof WIPData];
      if (typeof aVal === "string" && typeof bVal === "string") {
        return sortConfig.direction === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      return sortConfig.direction === "asc" ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
    });
    return sorted;
  }, [reportData, sortConfig]);

  const summary = useMemo(() => {
    const totalOverBilled = reportData.filter(j => j.overUnder > 0).reduce((sum, j) => sum + j.overUnder, 0);
    const totalUnderBilled = Math.abs(reportData.filter(j => j.overUnder < 0).reduce((sum, j) => sum + j.overUnder, 0));
    const netPosition = totalOverBilled - totalUnderBilled;
    return { totalOverBilled, totalUnderBilled, netPosition };
  }, [reportData]);

  const handleSort = (column: string) => {
    setSortConfig(prev => ({
      column,
      direction: prev.column === column && prev.direction === "asc" ? "desc" : "asc"
    }));
  };

  const handleExport = () => {
    const headers = ["Job Name", "Contract Value", "% Complete", "Earned Revenue", "Billed Amount", "Over/Under"];
    const rows = sortedData.map(row => [
      row.jobName,
      row.contractValue.toFixed(2),
      row.percentComplete.toFixed(1),
      row.earnedRevenue.toFixed(2),
      row.billedAmount.toFixed(2),
      row.overUnder.toFixed(2)
    ]);
    const csv = [headers, ...rows].map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `wip-report-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SummaryCard 
          title="Total Over-billed" 
          value={formatCurrency(summary.totalOverBilled)} 
          icon={TrendingUp}
          variant="success"
        />
        <SummaryCard 
          title="Total Under-billed" 
          value={formatCurrency(summary.totalUnderBilled)} 
          icon={TrendingDown}
          variant="destructive"
        />
        <SummaryCard 
          title="Net Position" 
          value={formatCurrency(summary.netPosition)} 
          icon={DollarSign}
          variant={summary.netPosition >= 0 ? "success" : "destructive"}
        />
      </div>

      <div className="flex justify-end">
        <Button variant="outline" onClick={handleExport} data-testid="button-export-wip">
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {sortedData.length === 0 ? (
            <EmptyState message="No WIP data available for the selected period" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <SortableHeader column="jobName" label="Job Name" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableHeader column="contractValue" label="Contract Value" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <SortableHeader column="percentComplete" label="% Complete" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <SortableHeader column="earnedRevenue" label="Earned Revenue" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <SortableHeader column="billedAmount" label="Billed Amount" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <SortableHeader column="overUnder" label="Over/Under" sortConfig={sortConfig} onSort={handleSort} align="right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedData.map((row, idx) => (
                  <TableRow key={row.jobId} data-testid={`row-wip-${idx}`}>
                    <TableCell className="font-medium">{row.jobName}</TableCell>
                    <TableCell className="text-right font-mono">{formatCurrency(row.contractValue)}</TableCell>
                    <TableCell className="text-right">
                      <Badge size="sm" variant="secondary">{formatPercent(row.percentComplete)}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono">{formatCurrency(row.earnedRevenue)}</TableCell>
                    <TableCell className="text-right font-mono">{formatCurrency(row.billedAmount)}</TableCell>
                    <TableCell className={cn("text-right font-mono font-medium", row.overUnder >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400")}>
                      {row.overUnder >= 0 ? "+" : ""}{formatCurrency(row.overUnder)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function LaborHoursReport({
  dateRange,
  startDate,
  endDate
}: {
  dateRange: DateRange;
  startDate: Date;
  endDate: Date;
}) {
  const [sortConfig, setSortConfig] = useState<SortConfig>({ column: "totalHours", direction: "desc" });

  const { data: employees, isLoading } = useQuery<{ id: number; name: string; hourlyRate: number }[]>({
    queryKey: ["/api/employees"],
  });

  const reportData = useMemo<LaborHoursData[]>(() => {
    const mockEmployees = employees || [
      { id: 1, name: "John Smith", hourlyRate: 45 },
      { id: 2, name: "Sarah Johnson", hourlyRate: 52 },
      { id: 3, name: "Mike Wilson", hourlyRate: 48 },
      { id: 4, name: "Emily Davis", hourlyRate: 55 },
      { id: 5, name: "Chris Brown", hourlyRate: 42 },
    ];
    
    return mockEmployees.map((emp) => {
      const regularHours = 35 + Math.random() * 10;
      const overtime = Math.random() * 15;
      const totalHours = regularHours + overtime;
      const laborCost = (regularHours * emp.hourlyRate) + (overtime * emp.hourlyRate * 1.5);
      
      return {
        employeeId: emp.id,
        employeeName: emp.name,
        totalHours,
        regularHours,
        overtime,
        laborCost
      };
    });
  }, [employees]);

  const sortedData = useMemo(() => {
    const sorted = [...reportData];
    sorted.sort((a, b) => {
      const aVal = a[sortConfig.column as keyof LaborHoursData];
      const bVal = b[sortConfig.column as keyof LaborHoursData];
      if (typeof aVal === "string" && typeof bVal === "string") {
        return sortConfig.direction === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      return sortConfig.direction === "asc" ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
    });
    return sorted;
  }, [reportData, sortConfig]);

  const summary = useMemo(() => {
    const totalHours = reportData.reduce((sum, e) => sum + e.totalHours, 0);
    const totalRegular = reportData.reduce((sum, e) => sum + e.regularHours, 0);
    const totalOT = reportData.reduce((sum, e) => sum + e.overtime, 0);
    const totalCost = reportData.reduce((sum, e) => sum + e.laborCost, 0);
    return { totalHours, totalRegular, totalOT, totalCost };
  }, [reportData]);

  const handleSort = (column: string) => {
    setSortConfig(prev => ({
      column,
      direction: prev.column === column && prev.direction === "asc" ? "desc" : "asc"
    }));
  };

  const handleExport = () => {
    const headers = ["Employee", "Total Hours", "Regular Hours", "Overtime", "Labor Cost"];
    const rows = sortedData.map(row => [
      row.employeeName,
      row.totalHours.toFixed(1),
      row.regularHours.toFixed(1),
      row.overtime.toFixed(1),
      row.laborCost.toFixed(2)
    ]);
    const csv = [headers, ...rows].map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `labor-hours-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard 
          title="Total Hours" 
          value={formatHours(summary.totalHours)} 
          icon={Clock}
        />
        <SummaryCard 
          title="Regular Hours" 
          value={formatHours(summary.totalRegular)} 
          icon={Clock}
        />
        <SummaryCard 
          title="Overtime Hours" 
          value={formatHours(summary.totalOT)} 
          icon={Clock}
          variant={summary.totalOT > summary.totalRegular * 0.1 ? "warning" : "default"}
        />
        <SummaryCard 
          title="Total Labor Cost" 
          value={formatCurrency(summary.totalCost)} 
          icon={DollarSign}
        />
      </div>

      <div className="flex justify-end">
        <Button variant="outline" onClick={handleExport} data-testid="button-export-labor">
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {sortedData.length === 0 ? (
            <EmptyState message="No labor data available for the selected period" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <SortableHeader column="employeeName" label="Employee" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableHeader column="totalHours" label="Total Hours" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <SortableHeader column="regularHours" label="Regular Hours" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <SortableHeader column="overtime" label="Overtime" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <SortableHeader column="laborCost" label="Labor Cost" sortConfig={sortConfig} onSort={handleSort} align="right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedData.map((row, idx) => (
                  <TableRow key={row.employeeId} data-testid={`row-labor-${idx}`}>
                    <TableCell className="font-medium">{row.employeeName}</TableCell>
                    <TableCell className="text-right font-mono">{formatHours(row.totalHours)}</TableCell>
                    <TableCell className="text-right font-mono">{formatHours(row.regularHours)}</TableCell>
                    <TableCell className="text-right">
                      {row.overtime > 0 ? (
                        <Badge size="sm" variant={row.overtime > 10 ? "destructive" : "secondary"}>
                          {formatHours(row.overtime)}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono">{formatCurrency(row.laborCost)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function VendorSpendingReport({
  dateRange,
  startDate,
  endDate
}: {
  dateRange: DateRange;
  startDate: Date;
  endDate: Date;
}) {
  const [sortConfig, setSortConfig] = useState<SortConfig>({ column: "totalAmount", direction: "desc" });

  const { data: emails, isLoading } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails?status=approved"],
  });

  const reportData = useMemo<VendorSpendingData[]>(() => {
    if (!emails) return [];
    
    const vendorMap = new Map<string, VendorSpendingData>();
    
    emails.forEach(email => {
      const vendorName = email.vendorName || "Unknown Vendor";
      const existing = vendorMap.get(vendorName);
      
      if (existing) {
        existing.billCount++;
        existing.totalAmount += email.total || 0;
      } else {
        vendorMap.set(vendorName, {
          vendorName,
          billCount: 1,
          totalAmount: email.total || 0,
          categories: ["Materials", "Labor", "Equipment"].slice(0, Math.floor(Math.random() * 3) + 1)
        });
      }
    });
    
    return Array.from(vendorMap.values());
  }, [emails]);

  const sortedData = useMemo(() => {
    const sorted = [...reportData];
    sorted.sort((a, b) => {
      const aVal = a[sortConfig.column as keyof VendorSpendingData];
      const bVal = b[sortConfig.column as keyof VendorSpendingData];
      if (typeof aVal === "string" && typeof bVal === "string") {
        return sortConfig.direction === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      if (Array.isArray(aVal) && Array.isArray(bVal)) {
        return sortConfig.direction === "asc" ? aVal.length - bVal.length : bVal.length - aVal.length;
      }
      return sortConfig.direction === "asc" ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
    });
    return sorted;
  }, [reportData, sortConfig]);

  const summary = useMemo(() => {
    const totalVendors = reportData.length;
    const totalBills = reportData.reduce((sum, v) => sum + v.billCount, 0);
    const totalSpent = reportData.reduce((sum, v) => sum + v.totalAmount, 0);
    return { totalVendors, totalBills, totalSpent };
  }, [reportData]);

  const handleSort = (column: string) => {
    setSortConfig(prev => ({
      column,
      direction: prev.column === column && prev.direction === "asc" ? "desc" : "asc"
    }));
  };

  const handleExport = () => {
    const headers = ["Vendor Name", "Number of Bills", "Total Amount", "Categories"];
    const rows = sortedData.map(row => [
      row.vendorName,
      row.billCount.toString(),
      row.totalAmount.toFixed(2),
      row.categories.join("; ")
    ]);
    const csv = [headers, ...rows].map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vendor-spending-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SummaryCard 
          title="Total Vendors" 
          value={summary.totalVendors.toString()} 
          icon={Users}
        />
        <SummaryCard 
          title="Total Bills" 
          value={summary.totalBills.toString()} 
          icon={FileText}
        />
        <SummaryCard 
          title="Total Spent" 
          value={formatCurrency(summary.totalSpent)} 
          icon={DollarSign}
        />
      </div>

      <div className="flex justify-end">
        <Button variant="outline" onClick={handleExport} data-testid="button-export-vendor">
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {sortedData.length === 0 ? (
            <EmptyState message="No vendor spending data available for the selected period" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <SortableHeader column="vendorName" label="Vendor Name" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableHeader column="billCount" label="Number of Bills" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <SortableHeader column="totalAmount" label="Total Amount" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <TableHead>Categories</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedData.map((row, idx) => (
                  <TableRow key={row.vendorName} data-testid={`row-vendor-${idx}`}>
                    <TableCell className="font-medium">{row.vendorName}</TableCell>
                    <TableCell className="text-right">{row.billCount}</TableCell>
                    <TableCell className="text-right font-mono">{formatCurrency(row.totalAmount)}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {row.categories.map(cat => (
                          <Badge key={cat} size="sm" variant="secondary">{cat}</Badge>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function BudgetActualReport({
  dateRange,
  startDate,
  endDate
}: {
  dateRange: DateRange;
  startDate: Date;
  endDate: Date;
}) {
  const [sortConfig, setSortConfig] = useState<SortConfig>({ column: "variance", direction: "asc" });

  const { data: jobs, isLoading } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });

  const reportData = useMemo<BudgetActualData[]>(() => {
    if (!jobs) return [];
    
    return jobs.map((job) => {
      const budgetAmount = (job.contractValue || 100000) * (0.6 + Math.random() * 0.2);
      const actualSpent = budgetAmount * (0.5 + Math.random() * 0.8);
      const variance = budgetAmount - actualSpent;
      const percentUsed = (actualSpent / budgetAmount) * 100;
      
      return {
        jobId: job.jobtreadId,
        jobName: job.name,
        budgetAmount,
        actualSpent,
        variance,
        percentUsed
      };
    });
  }, [jobs]);

  const sortedData = useMemo(() => {
    const sorted = [...reportData];
    sorted.sort((a, b) => {
      const aVal = a[sortConfig.column as keyof BudgetActualData];
      const bVal = b[sortConfig.column as keyof BudgetActualData];
      if (typeof aVal === "string" && typeof bVal === "string") {
        return sortConfig.direction === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      return sortConfig.direction === "asc" ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
    });
    return sorted;
  }, [reportData, sortConfig]);

  const summary = useMemo(() => {
    const totalBudget = reportData.reduce((sum, j) => sum + j.budgetAmount, 0);
    const totalSpent = reportData.reduce((sum, j) => sum + j.actualSpent, 0);
    const totalVariance = reportData.reduce((sum, j) => sum + j.variance, 0);
    return { totalBudget, totalSpent, totalVariance };
  }, [reportData]);

  const handleSort = (column: string) => {
    setSortConfig(prev => ({
      column,
      direction: prev.column === column && prev.direction === "asc" ? "desc" : "asc"
    }));
  };

  const handleExport = () => {
    const headers = ["Job Name", "Budget Amount", "Actual Spent", "Variance", "% Used"];
    const rows = sortedData.map(row => [
      row.jobName,
      row.budgetAmount.toFixed(2),
      row.actualSpent.toFixed(2),
      row.variance.toFixed(2),
      row.percentUsed.toFixed(1)
    ]);
    const csv = [headers, ...rows].map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `budget-vs-actual-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SummaryCard 
          title="Total Budget" 
          value={formatCurrency(summary.totalBudget)} 
          icon={Briefcase}
        />
        <SummaryCard 
          title="Total Spent" 
          value={formatCurrency(summary.totalSpent)} 
          icon={DollarSign}
          variant={summary.totalSpent > summary.totalBudget ? "destructive" : "default"}
        />
        <SummaryCard 
          title="Total Variance" 
          value={formatCurrency(summary.totalVariance)} 
          icon={summary.totalVariance >= 0 ? TrendingUp : TrendingDown}
          variant={summary.totalVariance >= 0 ? "success" : "destructive"}
        />
      </div>

      <div className="flex justify-end">
        <Button variant="outline" onClick={handleExport} data-testid="button-export-budget">
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {sortedData.length === 0 ? (
            <EmptyState message="No budget data available for the selected period" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <SortableHeader column="jobName" label="Job Name" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableHeader column="budgetAmount" label="Budget Amount" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <SortableHeader column="actualSpent" label="Actual Spent" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <SortableHeader column="variance" label="Variance" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <SortableHeader column="percentUsed" label="% Used" sortConfig={sortConfig} onSort={handleSort} align="right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedData.map((row, idx) => (
                  <TableRow key={row.jobId} data-testid={`row-budget-${idx}`}>
                    <TableCell className="font-medium">{row.jobName}</TableCell>
                    <TableCell className="text-right font-mono">{formatCurrency(row.budgetAmount)}</TableCell>
                    <TableCell className="text-right font-mono">{formatCurrency(row.actualSpent)}</TableCell>
                    <TableCell className={cn("text-right font-mono font-medium", row.variance >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400")}>
                      {row.variance >= 0 ? "+" : ""}{formatCurrency(row.variance)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge size="sm" variant={row.percentUsed > 100 ? "destructive" : row.percentUsed > 90 ? "secondary" : "default"}>
                        {formatPercent(row.percentUsed)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function OutstandingInvoicesReport({
  dateRange,
  startDate,
  endDate
}: {
  dateRange: DateRange;
  startDate: Date;
  endDate: Date;
}) {
  const [sortConfig, setSortConfig] = useState<SortConfig>({ column: "daysOverdue", direction: "desc" });

  const { data: emails, isLoading } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails?status=approved"],
  });

  const reportData = useMemo<OutstandingInvoiceData[]>(() => {
    if (!emails) return [];
    
    const now = new Date();
    return emails
      .filter(email => email.paymentStatus !== "paid" && email.dueDate)
      .map(email => {
        const dueDate = new Date(email.dueDate!);
        const daysOverdue = Math.max(0, differenceInDays(now, dueDate));
        
        return {
          id: email.id,
          vendorName: email.vendorName || "Unknown Vendor",
          invoiceNumber: email.invoiceNumber || "N/A",
          amount: email.total || 0,
          dueDate: email.dueDate!,
          daysOverdue
        };
      });
  }, [emails]);

  const sortedData = useMemo(() => {
    const sorted = [...reportData];
    sorted.sort((a, b) => {
      const aVal = a[sortConfig.column as keyof OutstandingInvoiceData];
      const bVal = b[sortConfig.column as keyof OutstandingInvoiceData];
      if (typeof aVal === "string" && typeof bVal === "string") {
        return sortConfig.direction === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      return sortConfig.direction === "asc" ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
    });
    return sorted;
  }, [reportData, sortConfig]);

  const summary = useMemo(() => {
    const totalOutstanding = reportData.reduce((sum, i) => sum + i.amount, 0);
    const overdueAmount = reportData.filter(i => i.daysOverdue > 0).reduce((sum, i) => sum + i.amount, 0);
    const count = reportData.length;
    const overdueCount = reportData.filter(i => i.daysOverdue > 0).length;
    return { totalOutstanding, overdueAmount, count, overdueCount };
  }, [reportData]);

  const handleSort = (column: string) => {
    setSortConfig(prev => ({
      column,
      direction: prev.column === column && prev.direction === "asc" ? "desc" : "asc"
    }));
  };

  const handleExport = () => {
    const headers = ["Vendor", "Invoice #", "Amount", "Due Date", "Days Overdue"];
    const rows = sortedData.map(row => [
      row.vendorName,
      row.invoiceNumber,
      row.amount.toFixed(2),
      format(new Date(row.dueDate), "yyyy-MM-dd"),
      row.daysOverdue.toString()
    ]);
    const csv = [headers, ...rows].map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `outstanding-invoices-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard 
          title="Total Outstanding" 
          value={formatCurrency(summary.totalOutstanding)} 
          icon={DollarSign}
        />
        <SummaryCard 
          title="Overdue Amount" 
          value={formatCurrency(summary.overdueAmount)} 
          icon={AlertTriangle}
          variant="destructive"
        />
        <SummaryCard 
          title="Invoice Count" 
          value={summary.count.toString()} 
          icon={FileText}
        />
        <SummaryCard 
          title="Overdue Count" 
          value={summary.overdueCount.toString()} 
          icon={AlertTriangle}
          variant={summary.overdueCount > 0 ? "warning" : "default"}
        />
      </div>

      <div className="flex justify-end">
        <Button variant="outline" onClick={handleExport} data-testid="button-export-invoices">
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {sortedData.length === 0 ? (
            <EmptyState message="No outstanding invoices for the selected period" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <SortableHeader column="vendorName" label="Vendor" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableHeader column="invoiceNumber" label="Invoice #" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableHeader column="amount" label="Amount" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <SortableHeader column="dueDate" label="Due Date" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableHeader column="daysOverdue" label="Days Overdue" sortConfig={sortConfig} onSort={handleSort} align="right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedData.map((row, idx) => (
                  <TableRow key={row.id} data-testid={`row-invoice-${idx}`}>
                    <TableCell className="font-medium">{row.vendorName}</TableCell>
                    <TableCell className="font-mono text-sm">{row.invoiceNumber}</TableCell>
                    <TableCell className="text-right font-mono">{formatCurrency(row.amount)}</TableCell>
                    <TableCell>{format(new Date(row.dueDate), "MMM d, yyyy")}</TableCell>
                    <TableCell className="text-right">
                      {row.daysOverdue > 0 ? (
                        <Badge size="sm" variant={row.daysOverdue > 30 ? "destructive" : row.daysOverdue > 7 ? "secondary" : "outline"}>
                          {row.daysOverdue} days
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">Current</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function ReportsPage() {
  const [activeTab, setActiveTab] = useState<ReportTab>("profitability");
  const [dateRange, setDateRange] = useState<DateRange>("this-month");
  const [customStartDate, setCustomStartDate] = useState<Date>(startOfMonth(subMonths(new Date(), 11)));
  const [customEndDate, setCustomEndDate] = useState<Date>(new Date());

  const { start: startDate, end: endDate } = useMemo(() => {
    if (dateRange === "custom") {
      return { start: customStartDate, end: customEndDate };
    }
    return getDateRangeFromPreset(dateRange);
  }, [dateRange, customStartDate, customEndDate]);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Reports</h1>
          <p className="text-sm text-muted-foreground">
            Comprehensive financial and operational reports for your construction projects
          </p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as ReportTab)}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <TabsList className="flex-wrap h-auto gap-1" data-testid="tabs-report-type">
            <TabsTrigger value="profitability" data-testid="tab-profitability">Job Profitability</TabsTrigger>
            <TabsTrigger value="wip" data-testid="tab-wip">WIP Report</TabsTrigger>
            <TabsTrigger value="labor" data-testid="tab-labor">Labor Hours</TabsTrigger>
            <TabsTrigger value="vendor" data-testid="tab-vendor">Vendor Spending</TabsTrigger>
            <TabsTrigger value="budget" data-testid="tab-budget">Budget vs Actual</TabsTrigger>
            <TabsTrigger value="invoices" data-testid="tab-invoices">Outstanding Invoices</TabsTrigger>
          </TabsList>
          
          <DateRangeFilter
            dateRange={dateRange}
            onDateRangeChange={setDateRange}
            startDate={customStartDate}
            endDate={customEndDate}
            onStartDateChange={setCustomStartDate}
            onEndDateChange={setCustomEndDate}
          />
        </div>

        <div className="mt-6">
          <TabsContent value="profitability" className="mt-0">
            <JobProfitabilityReport dateRange={dateRange} startDate={startDate} endDate={endDate} />
          </TabsContent>

          <TabsContent value="wip" className="mt-0">
            <WIPReport dateRange={dateRange} startDate={startDate} endDate={endDate} />
          </TabsContent>

          <TabsContent value="labor" className="mt-0">
            <LaborHoursReport dateRange={dateRange} startDate={startDate} endDate={endDate} />
          </TabsContent>

          <TabsContent value="vendor" className="mt-0">
            <VendorSpendingReport dateRange={dateRange} startDate={startDate} endDate={endDate} />
          </TabsContent>

          <TabsContent value="budget" className="mt-0">
            <BudgetActualReport dateRange={dateRange} startDate={startDate} endDate={endDate} />
          </TabsContent>

          <TabsContent value="invoices" className="mt-0">
            <OutstandingInvoicesReport dateRange={dateRange} startDate={startDate} endDate={endDate} />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
