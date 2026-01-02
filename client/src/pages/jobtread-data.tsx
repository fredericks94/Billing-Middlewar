import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { RefreshCw, FileText, Receipt, Clock, AlertCircle, Users, Timer, DollarSign, FileCheck } from "lucide-react";
import type { JobtreadVendorBill, JobtreadCustomerInvoice, FinancialSyncStatus } from "@shared/schema";

interface JobTreadEmployee {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  role?: string;
  isActive?: boolean;
}

interface JobTreadTimeEntry {
  id: string;
  userId: string;
  userName?: string;
  jobId?: string;
  jobName?: string;
  jobNumber?: string;
  date: string;
  hours: number;
  description?: string;
  costCodeName?: string;
}

interface JobTreadBudget {
  id: string;
  jobId: string;
  jobName?: string;
  jobNumber?: string;
  name: string;
  estimatedCost?: number;
  actualCost?: number;
  estimatedLabor?: number;
  actualLabor?: number;
  status?: string;
}

interface JobTreadQuote {
  id: string;
  name: string;
  number?: string;
  type: string;
  status: string;
  date?: string;
  total?: number;
  jobName?: string;
  customerName?: string;
}

function formatCurrency(amount: number | null | undefined, currency = "AUD") {
  if (amount === null || amount === undefined) return "-";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency,
  }).format(amount);
}

function formatDate(dateStr: string | null | undefined) {
  if (!dateStr) return "-";
  try {
    return format(new Date(dateStr), "dd MMM yyyy");
  } catch {
    return dateStr;
  }
}

function getStatusVariant(status: string | null | undefined): "default" | "secondary" | "destructive" | "outline" {
  switch (status?.toUpperCase()) {
    case "PAID":
    case "APPROVED":
    case "COMPLETE":
    case "ACTIVE":
      return "default";
    case "PENDING":
    case "DRAFT":
      return "outline";
    case "PARTIAL":
      return "secondary";
    case "VOIDED":
    case "CANCELLED":
      return "destructive";
    default:
      return "outline";
  }
}

export default function JobTreadDataPage() {
  const [activeTab, setActiveTab] = useState<string>("employees");
  const [selectedYear, setSelectedYear] = useState<string>("2025");
  const { toast } = useToast();

  const { data: syncStatus, isLoading: syncStatusLoading } = useQuery<FinancialSyncStatus[]>({
    queryKey: ["/api/financials/sync-status"],
  });

  const { data: employees, isLoading: employeesLoading, refetch: refetchEmployees } = useQuery<JobTreadEmployee[]>({
    queryKey: ["/api/jobtread/employees"],
    queryFn: async () => {
      const res = await fetch("/api/jobtread/employees");
      if (!res.ok) throw new Error("Failed to fetch employees");
      return res.json();
    },
  });

  const { data: timeEntries, isLoading: timeEntriesLoading, refetch: refetchTimeEntries } = useQuery<JobTreadTimeEntry[]>({
    queryKey: ["/api/jobtread/time-entries", selectedYear],
    queryFn: async () => {
      const startDate = new Date(parseInt(selectedYear), 0, 1).toISOString().split('T')[0];
      const endDate = new Date(parseInt(selectedYear), 11, 31).toISOString().split('T')[0];
      const res = await fetch(`/api/jobtread/time-entries?startDate=${startDate}&endDate=${endDate}&limit=500`);
      if (!res.ok) throw new Error("Failed to fetch time entries");
      return res.json();
    },
  });

  const { data: budgets, isLoading: budgetsLoading, refetch: refetchBudgets } = useQuery<JobTreadBudget[]>({
    queryKey: ["/api/jobtread/budgets"],
    queryFn: async () => {
      const res = await fetch("/api/jobtread/budgets");
      if (!res.ok) throw new Error("Failed to fetch budgets");
      return res.json();
    },
  });

  const { data: quotes, isLoading: quotesLoading, refetch: refetchQuotes } = useQuery<JobTreadQuote[]>({
    queryKey: ["/api/jobtread/quotes"],
    queryFn: async () => {
      const res = await fetch("/api/jobtread/quotes");
      if (!res.ok) throw new Error("Failed to fetch quotes");
      return res.json();
    },
  });

  const { data: bills, isLoading: billsLoading, refetch: refetchBills } = useQuery<JobtreadVendorBill[]>({
    queryKey: ["/api/financials/jobtread-bills", selectedYear],
    queryFn: async () => {
      const res = await fetch(`/api/financials/jobtread-bills?year=${selectedYear}`);
      if (!res.ok) throw new Error("Failed to fetch bills");
      return res.json();
    },
  });

  const { data: invoices, isLoading: invoicesLoading, refetch: refetchInvoices } = useQuery<JobtreadCustomerInvoice[]>({
    queryKey: ["/api/financials/jobtread-invoices", selectedYear],
    queryFn: async () => {
      const res = await fetch(`/api/financials/jobtread-invoices?year=${selectedYear}`);
      if (!res.ok) throw new Error("Failed to fetch invoices");
      return res.json();
    },
  });

  const syncAllMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/jobtread/sync-all-data", {
        dataTypes: ["employees", "timeEntries", "budgets", "quotes", "invoices"]
      });
      return res.json();
    },
    onSuccess: async (data) => {
      await Promise.all([
        refetchEmployees(),
        refetchTimeEntries(),
        refetchBudgets(),
        refetchQuotes(),
        refetchBills(),
        refetchInvoices(),
      ]);
      toast({
        title: "Data Synced",
        description: `Successfully synced data from JobTread.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync data from JobTread.",
        variant: "destructive",
      });
    },
  });

  const timeEntriesTotal = useMemo(() => {
    if (!timeEntries) return { hours: 0, count: 0 };
    return {
      hours: timeEntries.reduce((sum, entry) => sum + (entry.hours || 0), 0),
      count: timeEntries.length,
    };
  }, [timeEntries]);

  const budgetsTotal = useMemo(() => {
    if (!budgets) return { estimated: 0, actual: 0, count: 0 };
    return {
      estimated: budgets.reduce((sum, b) => sum + (b.estimatedCost || 0), 0),
      actual: budgets.reduce((sum, b) => sum + (b.actualCost || 0), 0),
      count: budgets.length,
    };
  }, [budgets]);

  const quotesTotal = useMemo(() => {
    if (!quotes) return { total: 0, count: 0 };
    return {
      total: quotes.reduce((sum, q) => sum + (q.total || 0), 0),
      count: quotes.length,
    };
  }, [quotes]);

  const billsTotal = useMemo(() => {
    if (!bills) return { total: 0, count: 0 };
    return {
      total: bills.reduce((sum, bill) => sum + (bill.total || 0), 0),
      count: bills.length,
    };
  }, [bills]);

  const invoicesTotal = useMemo(() => {
    if (!invoices) return { total: 0, paid: 0, count: 0 };
    return {
      total: invoices.reduce((sum, inv) => sum + (inv.total || 0), 0),
      paid: invoices.reduce((sum, inv) => sum + (inv.amountPaid || 0), 0),
      count: invoices.length,
    };
  }, [invoices]);

  const isSyncing = syncAllMutation.isPending;
  const isAnyLoading = employeesLoading || timeEntriesLoading || budgetsLoading || quotesLoading || billsLoading || invoicesLoading;

  const handleRefresh = () => {
    switch (activeTab) {
      case "employees": refetchEmployees(); break;
      case "timeEntries": refetchTimeEntries(); break;
      case "budgets": refetchBudgets(); break;
      case "quotes": refetchQuotes(); break;
      case "bills": refetchBills(); break;
      case "invoices": refetchInvoices(); break;
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">JobTread Data</h1>
          <p className="text-muted-foreground text-sm mt-1">
            View and sync comprehensive data from JobTread
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Select value={selectedYear} onValueChange={setSelectedYear} data-testid="select-year">
            <SelectTrigger className="w-[120px]" data-testid="select-year-trigger">
              <SelectValue placeholder="Year" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="2024" data-testid="select-year-2024">2024</SelectItem>
              <SelectItem value="2025" data-testid="select-year-2025">2025</SelectItem>
              <SelectItem value="2026" data-testid="select-year-2026">2026</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            onClick={handleRefresh}
            disabled={isAnyLoading}
            data-testid="button-refresh"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isAnyLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            onClick={() => syncAllMutation.mutate()}
            disabled={isSyncing}
            data-testid="button-sync-jobtread"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isSyncing ? "animate-spin" : ""}`} />
            Sync All Data
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <Users className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Employees</span>
            </div>
            <div className="text-2xl font-bold" data-testid="stat-employees-count">
              {employeesLoading ? <Skeleton className="h-8 w-16" /> : employees?.length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <Timer className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Time Hours</span>
            </div>
            <div className="text-2xl font-bold" data-testid="stat-hours-count">
              {timeEntriesLoading ? <Skeleton className="h-8 w-16" /> : timeEntriesTotal.hours.toFixed(1)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <DollarSign className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Budgets</span>
            </div>
            <div className="text-2xl font-bold" data-testid="stat-budgets-count">
              {budgetsLoading ? <Skeleton className="h-8 w-16" /> : budgets?.length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <FileCheck className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Quotes</span>
            </div>
            <div className="text-2xl font-bold" data-testid="stat-quotes-count">
              {quotesLoading ? <Skeleton className="h-8 w-16" /> : quotes?.length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <Receipt className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Bills</span>
            </div>
            <div className="text-2xl font-bold" data-testid="stat-bills-count">
              {billsLoading ? <Skeleton className="h-8 w-16" /> : bills?.length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <FileText className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Invoices</span>
            </div>
            <div className="text-2xl font-bold" data-testid="stat-invoices-count">
              {invoicesLoading ? <Skeleton className="h-8 w-16" /> : invoices?.length || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="flex flex-wrap gap-1 h-auto p-1" data-testid="tabs-data-type">
          <TabsTrigger value="employees" className="flex items-center gap-2" data-testid="tab-employees">
            <Users className="h-4 w-4" />
            Employees
          </TabsTrigger>
          <TabsTrigger value="timeEntries" className="flex items-center gap-2" data-testid="tab-time-entries">
            <Timer className="h-4 w-4" />
            Time Entries
          </TabsTrigger>
          <TabsTrigger value="budgets" className="flex items-center gap-2" data-testid="tab-budgets">
            <DollarSign className="h-4 w-4" />
            Budgets
          </TabsTrigger>
          <TabsTrigger value="quotes" className="flex items-center gap-2" data-testid="tab-quotes">
            <FileCheck className="h-4 w-4" />
            Quotes
          </TabsTrigger>
          <TabsTrigger value="bills" className="flex items-center gap-2" data-testid="tab-bills">
            <Receipt className="h-4 w-4" />
            Bills
          </TabsTrigger>
          <TabsTrigger value="invoices" className="flex items-center gap-2" data-testid="tab-invoices">
            <FileText className="h-4 w-4" />
            Invoices
          </TabsTrigger>
        </TabsList>

        <TabsContent value="employees" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">JobTread Employees</CardTitle>
              <CardDescription>Team members synced from your JobTread organization</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {employeesLoading ? (
                <div className="p-6 space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : employees && employees.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {employees.map((emp) => (
                      <TableRow key={emp.id} data-testid={`row-employee-${emp.id}`}>
                        <TableCell className="font-medium">{emp.name}</TableCell>
                        <TableCell>{emp.email || "-"}</TableCell>
                        <TableCell>{emp.phone || "-"}</TableCell>
                        <TableCell>
                          <Badge variant={emp.isActive ? "default" : "secondary"}>
                            {emp.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="p-12 text-center">
                  <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No employees found</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="timeEntries" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle className="text-lg">JobTread Time Entries</CardTitle>
                <CardDescription>Time tracked in JobTread for {selectedYear}</CardDescription>
              </div>
              <Badge variant="outline" className="text-sm">
                {timeEntriesTotal.count} entries / {timeEntriesTotal.hours.toFixed(1)} hours
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              {timeEntriesLoading ? (
                <div className="p-6 space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : timeEntries && timeEntries.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Employee</TableHead>
                      <TableHead>Job</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Hours</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {timeEntries.slice(0, 50).map((entry) => (
                      <TableRow key={entry.id} data-testid={`row-time-${entry.id}`}>
                        <TableCell>{formatDate(entry.date)}</TableCell>
                        <TableCell className="font-medium">{entry.userName || "-"}</TableCell>
                        <TableCell>{entry.jobName || "-"}</TableCell>
                        <TableCell className="max-w-xs truncate">{entry.description || "-"}</TableCell>
                        <TableCell className="text-right font-mono">{entry.hours.toFixed(2)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableCell colSpan={4} className="font-semibold">
                        Total ({timeEntriesTotal.count} entries)
                      </TableCell>
                      <TableCell className="text-right font-semibold font-mono">
                        {timeEntriesTotal.hours.toFixed(2)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              ) : (
                <div className="p-12 text-center">
                  <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No time entries found for {selectedYear}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="budgets" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle className="text-lg">Job Budgets</CardTitle>
                <CardDescription>Budget tracking for jobs in JobTread</CardDescription>
              </div>
              <div className="flex gap-4 text-sm">
                <Badge variant="outline">Est: {formatCurrency(budgetsTotal.estimated)}</Badge>
                <Badge variant="outline">Actual: {formatCurrency(budgetsTotal.actual)}</Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {budgetsLoading ? (
                <div className="p-6 space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : budgets && budgets.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Job</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Estimated Cost</TableHead>
                      <TableHead className="text-right">Actual Cost</TableHead>
                      <TableHead className="text-right">Variance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {budgets.map((budget) => {
                      const variance = (budget.estimatedCost || 0) - (budget.actualCost || 0);
                      return (
                        <TableRow key={budget.id} data-testid={`row-budget-${budget.id}`}>
                          <TableCell className="font-medium">
                            <div>{budget.jobName}</div>
                            {budget.jobNumber && (
                              <div className="text-xs text-muted-foreground">{budget.jobNumber}</div>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant={getStatusVariant(budget.status)}>
                              {budget.status || "Unknown"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">{formatCurrency(budget.estimatedCost)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(budget.actualCost)}</TableCell>
                          <TableCell className={`text-right ${variance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {variance >= 0 ? '+' : ''}{formatCurrency(variance)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              ) : (
                <div className="p-12 text-center">
                  <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No budgets found</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="quotes" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle className="text-lg">JobTread Quotes</CardTitle>
                <CardDescription>Estimates and quotes sent to customers</CardDescription>
              </div>
              <Badge variant="outline">Total: {formatCurrency(quotesTotal.total)}</Badge>
            </CardHeader>
            <CardContent className="p-0">
              {quotesLoading ? (
                <div className="p-6 space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : quotes && quotes.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Quote Number</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Job</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {quotes.map((quote) => (
                      <TableRow key={quote.id} data-testid={`row-quote-${quote.id}`}>
                        <TableCell className="font-medium">{quote.number || "-"}</TableCell>
                        <TableCell>{quote.name}</TableCell>
                        <TableCell>{quote.customerName || "-"}</TableCell>
                        <TableCell>{quote.jobName || "-"}</TableCell>
                        <TableCell>{formatDate(quote.date)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(quote.total)}</TableCell>
                        <TableCell>
                          <Badge variant={getStatusVariant(quote.status)}>
                            {quote.status || "Unknown"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableCell colSpan={5} className="font-semibold">
                        Total ({quotesTotal.count} quotes)
                      </TableCell>
                      <TableCell className="text-right font-semibold">{formatCurrency(quotesTotal.total)}</TableCell>
                      <TableCell></TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              ) : (
                <div className="p-12 text-center">
                  <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No quotes found</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bills" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="text-lg">JobTread Vendor Bills</CardTitle>
              <Badge variant="outline">Total: {formatCurrency(billsTotal.total)}</Badge>
            </CardHeader>
            <CardContent className="p-0">
              {billsLoading ? (
                <div className="p-6 space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : bills && bills.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Bill Number</TableHead>
                      <TableHead>Vendor Name</TableHead>
                      <TableHead>Job Name</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bills.map((bill) => (
                      <TableRow key={bill.id} data-testid={`row-bill-${bill.id}`}>
                        <TableCell className="font-medium">{bill.billNumber || "-"}</TableCell>
                        <TableCell>{bill.vendorName}</TableCell>
                        <TableCell>{bill.jobName || "-"}</TableCell>
                        <TableCell>{formatDate(bill.billDate)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(bill.total)}</TableCell>
                        <TableCell>
                          <Badge variant={getStatusVariant(bill.status)}>
                            {bill.status || "Unknown"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableCell colSpan={4} className="font-semibold">
                        Totals ({billsTotal.count} bills)
                      </TableCell>
                      <TableCell className="text-right font-semibold">{formatCurrency(billsTotal.total)}</TableCell>
                      <TableCell></TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              ) : (
                <div className="p-12 text-center">
                  <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No vendor bills found for {selectedYear}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="invoices" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="text-lg">JobTread Customer Invoices</CardTitle>
              <div className="flex gap-2">
                <Badge variant="outline">Total: {formatCurrency(invoicesTotal.total)}</Badge>
                <Badge variant="outline">Paid: {formatCurrency(invoicesTotal.paid)}</Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {invoicesLoading ? (
                <div className="p-6 space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : invoices && invoices.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice Number</TableHead>
                      <TableHead>Customer Name</TableHead>
                      <TableHead>Job Name</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Amount Paid</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoices.map((invoice) => (
                      <TableRow key={invoice.id} data-testid={`row-invoice-${invoice.id}`}>
                        <TableCell className="font-medium">{invoice.invoiceNumber || "-"}</TableCell>
                        <TableCell>{invoice.customerName}</TableCell>
                        <TableCell>{invoice.jobName || "-"}</TableCell>
                        <TableCell>{formatDate(invoice.invoiceDate)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(invoice.total)}</TableCell>
                        <TableCell>
                          <Badge variant={getStatusVariant(invoice.status)}>
                            {invoice.status || "Unknown"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">{formatCurrency(invoice.amountPaid)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableCell colSpan={4} className="font-semibold">
                        Totals ({invoicesTotal.count} invoices)
                      </TableCell>
                      <TableCell className="text-right font-semibold">{formatCurrency(invoicesTotal.total)}</TableCell>
                      <TableCell></TableCell>
                      <TableCell className="text-right font-semibold">{formatCurrency(invoicesTotal.paid)}</TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              ) : (
                <div className="p-12 text-center">
                  <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No customer invoices found for {selectedYear}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
