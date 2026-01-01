import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { Calendar as CalendarIcon, BarChart3, PieChart, TrendingUp, Download } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart as RechartsPieChart, Pie, Cell, Legend } from "recharts";

type ReportType = "vendor" | "job" | "month";

interface SpendingByVendor {
  vendorName: string;
  total: number;
  count: number;
}

interface SpendingByJob {
  jobName: string;
  total: number;
  count: number;
}

interface SpendingByMonth {
  month: string;
  total: number;
  count: number;
}

interface ReportResponse<T> {
  data: T[];
  total: number;
  count: number;
}

const CHART_COLORS = [
  "hsl(186, 100%, 42%)",  // cyan-500
  "hsl(168, 76%, 42%)",   // teal-500
  "hsl(160, 84%, 39%)",   // emerald-500
  "hsl(142, 71%, 45%)",   // green-500
  "hsl(84, 81%, 44%)",    // lime-500
  "hsl(48, 96%, 53%)",    // yellow-500
  "hsl(38, 92%, 50%)",    // amber-500
  "hsl(25, 95%, 53%)",    // orange-500
  "hsl(0, 84%, 60%)",     // red-500
  "hsl(350, 89%, 60%)",   // rose-500
  "hsl(330, 81%, 60%)",   // pink-500
  "hsl(292, 84%, 61%)",   // fuchsia-500
  "hsl(270, 76%, 60%)",   // purple-500
  "hsl(258, 90%, 66%)",   // violet-500
  "hsl(230, 79%, 55%)",   // indigo-500
  "hsl(217, 91%, 60%)",   // blue-500
  "hsl(199, 89%, 48%)",   // sky-500
];

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split("-");
  const date = new Date(parseInt(year), parseInt(month) - 1);
  return format(date, "MMM yyyy");
}

export default function ReportsPage() {
  const [reportType, setReportType] = useState<ReportType>("vendor");
  const [statusFilter, setStatusFilter] = useState<string>("approved");
  const [startDate, setStartDate] = useState<Date>(startOfMonth(subMonths(new Date(), 11)));
  const [endDate, setEndDate] = useState<Date>(endOfMonth(new Date()));

  const queryKey = useMemo(() => {
    const params = new URLSearchParams({
      startDate: format(startDate, "yyyy-MM-dd"),
      endDate: format(endDate, "yyyy-MM-dd"),
    });
    if (statusFilter !== "approved") {
      params.set("status", statusFilter);
    }
    return [`/api/reports/by-${reportType}?${params.toString()}`];
  }, [reportType, statusFilter, startDate, endDate]);

  const { data: reportData, isLoading } = useQuery<ReportResponse<SpendingByVendor | SpendingByJob | SpendingByMonth>>({
    queryKey,
  });

  const chartData = useMemo(() => {
    if (!reportData?.data) return [];
    
    if (reportType === "vendor") {
      return (reportData.data as SpendingByVendor[]).slice(0, 10).map((item, index) => ({
        name: item.vendorName.length > 20 ? item.vendorName.slice(0, 20) + "..." : item.vendorName,
        fullName: item.vendorName,
        value: item.total,
        count: item.count,
        fill: CHART_COLORS[index % CHART_COLORS.length],
      }));
    } else if (reportType === "job") {
      return (reportData.data as SpendingByJob[]).slice(0, 10).map((item, index) => ({
        name: item.jobName.length > 20 ? item.jobName.slice(0, 20) + "..." : item.jobName,
        fullName: item.jobName,
        value: item.total,
        count: item.count,
        fill: CHART_COLORS[index % CHART_COLORS.length],
      }));
    } else {
      return (reportData.data as SpendingByMonth[]).map((item, index) => ({
        name: formatMonthLabel(item.month),
        fullName: formatMonthLabel(item.month),
        value: item.total,
        count: item.count,
        fill: CHART_COLORS[index % CHART_COLORS.length],
      }));
    }
  }, [reportData, reportType]);

  const tableData = useMemo(() => {
    if (!reportData?.data) return [];
    
    if (reportType === "vendor") {
      return (reportData.data as SpendingByVendor[]).map(item => ({
        label: item.vendorName,
        total: item.total,
        count: item.count,
      }));
    } else if (reportType === "job") {
      return (reportData.data as SpendingByJob[]).map(item => ({
        label: item.jobName,
        total: item.total,
        count: item.count,
      }));
    } else {
      return (reportData.data as SpendingByMonth[]).map(item => ({
        label: formatMonthLabel(item.month),
        total: item.total,
        count: item.count,
      }));
    }
  }, [reportData, reportType]);

  const columnLabel = reportType === "vendor" ? "Vendor" : reportType === "job" ? "Job" : "Month";

  const handleExportCSV = () => {
    const params = new URLSearchParams({
      type: reportType,
      startDate: format(startDate, "yyyy-MM-dd"),
      endDate: format(endDate, "yyyy-MM-dd"),
    });
    if (statusFilter !== "approved") {
      params.set("status", statusFilter);
    }
    window.open(`/api/reports/export?${params.toString()}`, '_blank');
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Spending Reports</h1>
          <p className="text-sm text-muted-foreground">
            Track costs by vendor, job, or time period
          </p>
        </div>
        <Button
          variant="outline"
          onClick={handleExportCSV}
          disabled={isLoading || !reportData?.data?.length}
          data-testid="button-export-csv"
        >
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Report Filters</CardTitle>
          <CardDescription>Select report type and date range</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Report Type</label>
              <Select value={reportType} onValueChange={(value) => setReportType(value as ReportType)}>
                <SelectTrigger className="w-[180px]" data-testid="select-report-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="vendor">By Vendor</SelectItem>
                  <SelectItem value="job">By Job</SelectItem>
                  <SelectItem value="month">By Month</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Status</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[140px]" data-testid="select-status-filter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="all">All</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Start Date</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-[180px] justify-start text-left font-normal",
                      !startDate && "text-muted-foreground"
                    )}
                    data-testid="button-start-date"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {startDate ? format(startDate, "PPP") : <span>Pick a date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={startDate}
                    onSelect={(date) => date && setStartDate(date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">End Date</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-[180px] justify-start text-left font-normal",
                      !endDate && "text-muted-foreground"
                    )}
                    data-testid="button-end-date"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {endDate ? format(endDate, "PPP") : <span>Pick a date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={endDate}
                    onSelect={(date) => date && setEndDate(date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              {reportType === "month" ? (
                <BarChart3 className="h-5 w-5" />
              ) : (
                <PieChart className="h-5 w-5" />
              )}
              {reportType === "vendor" && "Spending by Vendor"}
              {reportType === "job" && "Spending by Job"}
              {reportType === "month" && "Spending Over Time"}
            </CardTitle>
            <CardDescription>
              {reportType === "month" ? "Monthly spending trend" : "Top 10 by amount"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[300px] w-full" />
            ) : chartData.length === 0 ? (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                No data available for the selected filters
              </div>
            ) : reportType === "month" ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis 
                    dataKey="name" 
                    tick={{ fontSize: 12 }}
                    angle={-45}
                    textAnchor="end"
                    height={60}
                  />
                  <YAxis 
                    tick={{ fontSize: 12 }}
                    tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                  />
                  <Tooltip 
                    formatter={(value: number) => [formatCurrency(value), "Amount"]}
                    labelFormatter={(label) => `Month: ${label}`}
                  />
                  <Bar dataKey="value" fill="hsl(197, 100%, 33%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <RechartsPieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                    label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                  >
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value: number) => [formatCurrency(value), "Amount"]}
                  />
                  <Legend />
                </RechartsPieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Summary
            </CardTitle>
            <CardDescription>
              {format(startDate, "MMM d, yyyy")} - {format(endDate, "MMM d, yyyy")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {isLoading ? (
              <>
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </>
            ) : (
              <>
                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Spending</p>
                    <p className="text-2xl font-bold font-mono" data-testid="text-total-spending">
                      {formatCurrency(reportData?.total || 0)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                  <div>
                    <p className="text-sm text-muted-foreground">Invoice Count</p>
                    <p className="text-2xl font-bold" data-testid="text-invoice-count">
                      {reportData?.count || 0}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                  <div>
                    <p className="text-sm text-muted-foreground">Average per Invoice</p>
                    <p className="text-2xl font-bold font-mono" data-testid="text-average-amount">
                      {formatCurrency(reportData?.count ? (reportData.total / reportData.count) : 0)}
                    </p>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{columnLabel} Breakdown</CardTitle>
          <CardDescription>
            Detailed spending by {columnLabel.toLowerCase()}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : tableData.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground">
              No data available for the selected filters
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{columnLabel}</TableHead>
                    <TableHead className="text-right">Invoices</TableHead>
                    <TableHead className="text-right">Total Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tableData.map((row, index) => (
                    <TableRow key={index} data-testid={`row-report-${index}`}>
                      <TableCell className="font-medium">{row.label}</TableCell>
                      <TableCell className="text-right">{row.count}</TableCell>
                      <TableCell className="text-right font-mono">{formatCurrency(row.total)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="mt-4 pt-4 border-t flex justify-between items-center">
                <span className="font-medium">Total</span>
                <span className="text-lg font-bold font-mono" data-testid="text-table-total">
                  {formatCurrency(reportData?.total || 0)}
                </span>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
