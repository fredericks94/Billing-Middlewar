import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, Clock, CalendarClock, CheckCircle2, ArrowLeft } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface InvoiceWithAging {
  id: number;
  vendorName: string | null;
  invoiceNumber: string | null;
  total: number | null;
  dueDate: string | null;
  status: string;
  jobName: string | null;
  daysUntilDue: number | null;
  agingBucket: 'overdue' | 'due_this_week' | 'due_this_month' | 'current';
}

interface InvoiceAgingResult {
  overdue: InvoiceWithAging[];
  due_this_week: InvoiceWithAging[];
  due_this_month: InvoiceWithAging[];
  current: InvoiceWithAging[];
  summary: {
    overdueTotal: number;
    overdueCount: number;
    dueThisWeekTotal: number;
    dueThisWeekCount: number;
    dueThisMonthTotal: number;
    dueThisMonthCount: number;
    currentTotal: number;
    currentCount: number;
  };
}

function formatCurrency(amount: number | null): string {
  if (amount === null) return "$0.00";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(amount);
}

function formatDate(dateString: string | null): string {
  if (!dateString) return "-";
  return new Date(dateString).toLocaleDateString("en-AU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getDaysLabel(days: number | null): string {
  if (days === null) return "No due date";
  if (days < 0) return `${Math.abs(days)} days overdue`;
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `${days} days until due`;
}

function SummaryCard({ 
  title, 
  amount, 
  count, 
  icon: Icon, 
  variant 
}: { 
  title: string; 
  amount: number; 
  count: number; 
  icon: typeof AlertTriangle; 
  variant: 'overdue' | 'warning' | 'current' | 'default';
}) {
  const variantClasses = {
    overdue: "text-red-600 dark:text-red-400",
    warning: "text-yellow-600 dark:text-yellow-400",
    current: "text-green-600 dark:text-green-400",
    default: "text-muted-foreground",
  };

  return (
    <Card data-testid={`card-aging-${variant}`}>
      <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className={cn("h-5 w-5", variantClasses[variant])} />
      </CardHeader>
      <CardContent>
        <div className={cn("text-2xl font-bold font-mono", variantClasses[variant])}>
          {formatCurrency(amount)}
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          {count} {count === 1 ? "invoice" : "invoices"}
        </p>
      </CardContent>
    </Card>
  );
}

function AgingBadge({ bucket, days }: { bucket: string; days: number | null }) {
  const config = {
    overdue: { 
      className: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800", 
      label: getDaysLabel(days) 
    },
    due_this_week: { 
      className: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400 border-yellow-200 dark:border-yellow-800", 
      label: getDaysLabel(days) 
    },
    due_this_month: { 
      className: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200 dark:border-blue-800", 
      label: getDaysLabel(days) 
    },
    current: { 
      className: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 border-green-200 dark:border-green-800", 
      label: getDaysLabel(days) 
    },
  };

  const { className, label } = config[bucket as keyof typeof config] || config.current;
  
  return (
    <Badge variant="outline" className={cn("no-default-hover-elevate no-default-active-elevate", className)}>
      {label}
    </Badge>
  );
}

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { className: string; label: string }> = {
    pending: { className: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400", label: "Pending" },
    approved: { className: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400", label: "Approved" },
    draft: { className: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400", label: "Draft" },
    rejected: { className: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400", label: "Rejected" },
  };

  const { className, label } = config[status] || { className: "", label: status };
  
  return (
    <Badge variant="secondary" className={cn("no-default-hover-elevate no-default-active-elevate", className)}>
      {label}
    </Badge>
  );
}

export default function InvoiceAgingPage() {
  const [statusFilter, setStatusFilter] = useState<string>("pending");

  const { data, isLoading, error } = useQuery<InvoiceAgingResult>({
    queryKey: ["/api/invoices/aging", statusFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (statusFilter && statusFilter !== "all") {
        params.set("status", statusFilter);
      }
      const response = await fetch(`/api/invoices/aging?${params.toString()}`);
      if (!response.ok) throw new Error("Failed to fetch aging data");
      return response.json();
    },
  });

  const allInvoices = data 
    ? [...data.overdue, ...data.due_this_week, ...data.due_this_month, ...data.current]
        .sort((a, b) => (a.daysUntilDue ?? Infinity) - (b.daysUntilDue ?? Infinity))
    : [];

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/financial">
            <Button variant="ghost" size="icon" data-testid="button-back-to-financial">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-semibold">Invoice Aging</h1>
            <p className="text-sm text-muted-foreground">
              Track overdue and upcoming payment deadlines
            </p>
          </div>
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]" data-testid="select-status-filter">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Invoices</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <Skeleton className="h-4 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-32 mb-2" />
                <Skeleton className="h-3 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : error ? (
        <Card>
          <CardContent className="p-6">
            <p className="text-destructive">Failed to load aging data</p>
          </CardContent>
        </Card>
      ) : data ? (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <SummaryCard
              title="Total Overdue"
              amount={data.summary.overdueTotal}
              count={data.summary.overdueCount}
              icon={AlertTriangle}
              variant="overdue"
            />
            <SummaryCard
              title="Due This Week"
              amount={data.summary.dueThisWeekTotal}
              count={data.summary.dueThisWeekCount}
              icon={Clock}
              variant="warning"
            />
            <SummaryCard
              title="Due This Month"
              amount={data.summary.dueThisMonthTotal}
              count={data.summary.dueThisMonthCount}
              icon={CalendarClock}
              variant="default"
            />
            <SummaryCard
              title="Current"
              amount={data.summary.currentTotal}
              count={data.summary.currentCount}
              icon={CheckCircle2}
              variant="current"
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg font-medium">All Invoices by Due Date</CardTitle>
            </CardHeader>
            <CardContent>
              {allInvoices.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">
                  No invoices found for the selected filter
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Vendor</TableHead>
                        <TableHead>Invoice #</TableHead>
                        <TableHead>Job</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead>Due Date</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Aging</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {allInvoices.map((invoice) => (
                        <TableRow 
                          key={invoice.id}
                          data-testid={`row-invoice-${invoice.id}`}
                          className={cn(
                            invoice.agingBucket === 'overdue' && "bg-red-50/50 dark:bg-red-950/20",
                            invoice.agingBucket === 'due_this_week' && "bg-yellow-50/50 dark:bg-yellow-950/20"
                          )}
                        >
                          <TableCell className="font-medium">
                            {invoice.vendorName || "Unknown Vendor"}
                          </TableCell>
                          <TableCell className="font-mono text-sm">
                            {invoice.invoiceNumber || "-"}
                          </TableCell>
                          <TableCell className="max-w-[200px] truncate">
                            {invoice.jobName || "-"}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {formatCurrency(invoice.total)}
                          </TableCell>
                          <TableCell>
                            {formatDate(invoice.dueDate)}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={invoice.status} />
                          </TableCell>
                          <TableCell>
                            <AgingBadge bucket={invoice.agingBucket} days={invoice.daysUntilDue} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
