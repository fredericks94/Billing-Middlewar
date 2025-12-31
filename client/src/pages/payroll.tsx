import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, startOfWeek, endOfWeek, addWeeks, subWeeks } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { 
  ChevronLeft, 
  ChevronRight, 
  Download, 
  Clock, 
  Car, 
  DollarSign, 
  Fuel, 
  Receipt,
  Calendar,
  ArrowUpDown,
  Users,
  Printer
} from "lucide-react";
import { cn } from "@/lib/utils";

interface PayrollSummaryRow {
  employeeId: number;
  employeeName: string;
  hoursWorked: number;
  travelHours: number;
  allowances: Record<string, number>;
  fuelTotal: number;
  reimbursementsTotal: number;
}

type SortField = "employeeName" | "hoursWorked" | "travelHours" | "fuelTotal" | "reimbursementsTotal" | "total";
type SortDirection = "asc" | "desc";

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatHours(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `${h}:${m.toString().padStart(2, "0")}`;
}

export default function PayrollPage() {
  const { toast } = useToast();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [sortField, setSortField] = useState<SortField>("employeeName");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 });

  const weekStartStr = weekStart.toISOString();
  const weekEndStr = weekEnd.toISOString();

  const { data: summaryData, isLoading, error } = useQuery<PayrollSummaryRow[]>({
    queryKey: ["/api/payroll/weekly-summary", `?weekStart=${weekStartStr}&weekEnd=${weekEndStr}`],
  });

  const handlePreviousWeek = () => {
    setCurrentDate(subWeeks(currentDate, 1));
  };

  const handleNextWeek = () => {
    setCurrentDate(addWeeks(currentDate, 1));
  };

  const handleExportCSV = async () => {
    try {
      const response = await fetch(
        `/api/payroll/weekly-summary/export?weekStart=${weekStartStr}&weekEnd=${weekEndStr}`
      );
      
      if (!response.ok) {
        throw new Error("Failed to export payroll summary");
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const dateStr = format(weekStart, "yyyy-MM-dd");
      link.download = `payroll-summary-${dateStr}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      toast({
        title: "Export Complete",
        description: "Payroll summary has been downloaded.",
      });
    } catch (err) {
      toast({
        title: "Export Failed",
        description: err instanceof Error ? err.message : "Failed to export payroll summary.",
        variant: "destructive",
      });
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const allAllowanceTypes = useMemo(() => {
    if (!summaryData) return [];
    const types = new Set<string>();
    summaryData.forEach((row) => {
      Object.keys(row.allowances || {}).forEach((key) => types.add(key));
    });
    return Array.from(types).sort();
  }, [summaryData]);

  const calculateRowTotal = (row: PayrollSummaryRow): number => {
    const allowancesTotal = Object.values(row.allowances || {}).reduce((sum, val) => sum + val, 0);
    return allowancesTotal + row.fuelTotal + row.reimbursementsTotal;
  };

  const sortedData = useMemo(() => {
    if (!summaryData) return [];
    
    return [...summaryData].sort((a, b) => {
      let aVal: number | string;
      let bVal: number | string;
      
      switch (sortField) {
        case "employeeName":
          aVal = a.employeeName || "";
          bVal = b.employeeName || "";
          break;
        case "hoursWorked":
          aVal = a.hoursWorked || 0;
          bVal = b.hoursWorked || 0;
          break;
        case "travelHours":
          aVal = a.travelHours || 0;
          bVal = b.travelHours || 0;
          break;
        case "fuelTotal":
          aVal = a.fuelTotal || 0;
          bVal = b.fuelTotal || 0;
          break;
        case "reimbursementsTotal":
          aVal = a.reimbursementsTotal || 0;
          bVal = b.reimbursementsTotal || 0;
          break;
        case "total":
          aVal = calculateRowTotal(a);
          bVal = calculateRowTotal(b);
          break;
        default:
          aVal = 0;
          bVal = 0;
      }
      
      if (typeof aVal === "string" && typeof bVal === "string") {
        return sortDirection === "asc" 
          ? aVal.localeCompare(bVal) 
          : bVal.localeCompare(aVal);
      }
      
      return sortDirection === "asc" 
        ? (aVal as number) - (bVal as number) 
        : (bVal as number) - (aVal as number);
    });
  }, [summaryData, sortField, sortDirection]);

  const totals = useMemo(() => {
    if (!summaryData) return {
      regularHours: 0,
      travelHours: 0,
      allowances: {} as Record<string, number>,
      fuelTotal: 0,
      reimbursementsTotal: 0,
      grandTotal: 0,
    };
    
    const allowances: Record<string, number> = {};
    let regularHours = 0;
    let travelHours = 0;
    let fuelTotal = 0;
    let reimbursementsTotal = 0;
    
    summaryData.forEach((row) => {
      regularHours += row.hoursWorked || 0;
      travelHours += row.travelHours || 0;
      fuelTotal += row.fuelTotal || 0;
      reimbursementsTotal += row.reimbursementsTotal || 0;
      
      Object.entries(row.allowances || {}).forEach(([key, val]) => {
        allowances[key] = (allowances[key] || 0) + val;
      });
    });
    
    const totalAllowances = Object.values(allowances).reduce((sum, val) => sum + val, 0);
    const grandTotal = totalAllowances + fuelTotal + reimbursementsTotal;
    
    return {
      regularHours,
      travelHours,
      allowances,
      fuelTotal,
      reimbursementsTotal,
      grandTotal,
    };
  }, [summaryData]);

  const totalAllowances = Object.values(totals.allowances).reduce((sum, val) => sum + val, 0);

  const SortableHeader = ({ field, children }: { field: SortField; children: React.ReactNode }) => (
    <TableHead 
      className="cursor-pointer whitespace-nowrap"
      onClick={() => handleSort(field)}
      data-testid={`th-sort-${field}`}
    >
      <div className="flex items-center gap-1">
        {children}
        <ArrowUpDown className={cn(
          "h-3 w-3",
          sortField === field ? "opacity-100" : "opacity-40"
        )} />
      </div>
    </TableHead>
  );

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in print:p-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Weekly Payroll Summary</h1>
          <p className="text-muted-foreground">View and export payroll data for the selected week</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={handlePrint}
            data-testid="button-print"
          >
            <Printer className="h-4 w-4" />
          </Button>
          <Button
            variant="default"
            onClick={handleExportCSV}
            disabled={isLoading || !summaryData?.length}
            data-testid="button-export-csv"
          >
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>

      <div className="print:block hidden">
        <h1 className="text-xl font-semibold text-center mb-2">Weekly Payroll Summary</h1>
        <p className="text-center text-sm text-muted-foreground">
          Week of {format(weekStart, "d MMM yyyy")} - {format(weekEnd, "d MMM yyyy")}
        </p>
      </div>

      <Card className="print:hidden">
        <CardContent className="py-4">
          <div className="flex items-center justify-center gap-4">
            <Button
              variant="outline"
              size="icon"
              onClick={handlePreviousWeek}
              data-testid="button-previous-week"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-2 min-w-[260px] justify-center">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium" data-testid="text-week-range">
                {format(weekStart, "d MMM yyyy")} - {format(weekEnd, "d MMM yyyy")}
              </span>
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={handleNextWeek}
              data-testid="button-next-week"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 print:grid-cols-6 print:gap-2">
        <Card className="stat-card stat-card-primary">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Regular Hours</CardTitle>
            <div className="icon-gradient-primary p-2 rounded-md print:hidden">
              <Clock className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="kpi-value" data-testid="text-total-regular-hours">
              {isLoading ? <Skeleton className="h-8 w-16" /> : formatHours(totals.regularHours)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Total hours worked</p>
          </CardContent>
        </Card>

        <Card className="stat-card stat-card-warning">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Travel Hours</CardTitle>
            <div className="icon-gradient-warning p-2 rounded-md print:hidden">
              <Car className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="kpi-value" data-testid="text-total-travel-hours">
              {isLoading ? <Skeleton className="h-8 w-16" /> : formatHours(totals.travelHours)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Time in transit</p>
          </CardContent>
        </Card>

        <Card className="stat-card stat-card-success">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Allowances</CardTitle>
            <div className="icon-gradient-success p-2 rounded-md print:hidden">
              <DollarSign className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="kpi-value" data-testid="text-total-allowances">
              {isLoading ? <Skeleton className="h-8 w-20" /> : formatCurrency(totalAllowances)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Total allowances</p>
          </CardContent>
        </Card>

        <Card className="stat-card stat-card-warning">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Fuel Expenses</CardTitle>
            <div className="icon-gradient-warning p-2 rounded-md print:hidden">
              <Fuel className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="kpi-value" data-testid="text-total-fuel">
              {isLoading ? <Skeleton className="h-8 w-20" /> : formatCurrency(totals.fuelTotal)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Fuel card usage</p>
          </CardContent>
        </Card>

        <Card className="stat-card stat-card-primary">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Reimbursements</CardTitle>
            <div className="icon-gradient-primary p-2 rounded-md print:hidden">
              <Receipt className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="kpi-value" data-testid="text-total-reimbursements">
              {isLoading ? <Skeleton className="h-8 w-20" /> : formatCurrency(totals.reimbursementsTotal)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Approved claims</p>
          </CardContent>
        </Card>

        <Card className="stat-card stat-card-success">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Grand Total</CardTitle>
            <div className="icon-gradient-success p-2 rounded-md print:hidden">
              <DollarSign className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="kpi-value" data-testid="text-grand-total">
              {isLoading ? <Skeleton className="h-8 w-24" /> : formatCurrency(totals.grandTotal)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Total payroll cost</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Employee Breakdown
              </CardTitle>
              <CardDescription>
                Detailed weekly pay breakdown by employee
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto -mx-6 px-6">
            <div className="min-w-[800px]">
              {isLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="flex gap-4">
                      <Skeleton className="h-10 w-full" />
                    </div>
                  ))}
                </div>
              ) : error ? (
                <div className="text-center py-12 text-muted-foreground" data-testid="text-error-state">
                  Failed to load payroll data. Please try again.
                </div>
              ) : !sortedData.length ? (
                <div className="text-center py-12" data-testid="text-empty-state">
                  <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-medium mb-2">No Payroll Data</h3>
                  <p className="text-muted-foreground">
                    No time entries or expenses found for this week.
                  </p>
                </div>
              ) : (
                <Table data-testid="table-payroll">
                  <TableHeader>
                    <TableRow>
                      <SortableHeader field="employeeName">Employee</SortableHeader>
                      <SortableHeader field="hoursWorked">Regular Hours</SortableHeader>
                      <SortableHeader field="travelHours">Travel Hours</SortableHeader>
                      {allAllowanceTypes.map((type) => (
                        <TableHead key={type} className="whitespace-nowrap">
                          {type}
                        </TableHead>
                      ))}
                      <SortableHeader field="fuelTotal">Fuel</SortableHeader>
                      <SortableHeader field="reimbursementsTotal">Reimbursements</SortableHeader>
                      <SortableHeader field="total">Total</SortableHeader>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedData.map((row) => {
                      const rowTotal = calculateRowTotal(row);
                      return (
                        <TableRow key={row.employeeId} data-testid={`row-employee-${row.employeeId}`}>
                          <TableCell className="font-medium">{row.employeeName}</TableCell>
                          <TableCell>{formatHours(row.hoursWorked)}</TableCell>
                          <TableCell>{formatHours(row.travelHours)}</TableCell>
                          {allAllowanceTypes.map((type) => (
                            <TableCell key={type}>
                              {row.allowances?.[type] ? formatCurrency(row.allowances[type]) : "-"}
                            </TableCell>
                          ))}
                          <TableCell>{row.fuelTotal ? formatCurrency(row.fuelTotal) : "-"}</TableCell>
                          <TableCell>{row.reimbursementsTotal ? formatCurrency(row.reimbursementsTotal) : "-"}</TableCell>
                          <TableCell className="font-semibold">{formatCurrency(rowTotal)}</TableCell>
                        </TableRow>
                      );
                    })}
                    <TableRow className="bg-muted/50 font-semibold">
                      <TableCell>Totals</TableCell>
                      <TableCell>{formatHours(totals.regularHours)}</TableCell>
                      <TableCell>{formatHours(totals.travelHours)}</TableCell>
                      {allAllowanceTypes.map((type) => (
                        <TableCell key={type}>
                          {totals.allowances[type] ? formatCurrency(totals.allowances[type]) : "-"}
                        </TableCell>
                      ))}
                      <TableCell>{formatCurrency(totals.fuelTotal)}</TableCell>
                      <TableCell>{formatCurrency(totals.reimbursementsTotal)}</TableCell>
                      <TableCell>{formatCurrency(totals.grandTotal)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .print\\:block,
          .print\\:block *,
          .print\\:grid-cols-6,
          .print\\:grid-cols-6 * {
            visibility: visible;
          }
          .print\\:hidden {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}
