import { useQuery, useMutation } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { staggerContainer, cardVariant } from "@/lib/motion";
import { 
  Clock, 
  Receipt,
  CheckCircle2,
  FileText,
  Download,
  ArrowRight,
  AlertCircle,
  Users,
} from "lucide-react";
import { Link } from "wouter";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { ProcessedEmail, TimeEntry } from "@shared/schema";

interface DashboardStats {
  totalProcessed: number;
  pendingReview: number;
  autoApproved: number;
  flagged: number;
}

interface AdminDashboardData {
  pendingTimesheetsCount: number;
  pendingTimesheets: TimeEntry[];
  pendingBillsCount: number;
  pendingBills: ProcessedEmail[];
  recentApprovals: ProcessedEmail[];
  stats: DashboardStats;
}

export default function AdminDashboard() {
  const { toast } = useToast();
  
  const { data, isLoading, error, isError } = useQuery<AdminDashboardData>({
    queryKey: ["/api/dashboard/admin"],
  });

  const exportPayrollMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/export/payroll/csv");
      if (!response.ok) throw new Error("Export failed");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `payroll-export-${format(new Date(), "yyyy-MM-dd")}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    },
    onSuccess: () => {
      toast({ title: "Export Complete", description: "Payroll data has been exported" });
    },
    onError: (error: Error) => {
      toast({ title: "Export Failed", description: error.message, variant: "destructive" });
    },
  });

  const formatCurrency = (amount: number | null) => {
    if (amount === null || amount === undefined) return "$0.00";
    return new Intl.NumberFormat("en-AU", {
      style: "currency",
      currency: "AUD",
    }).format(amount);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-semibold" data-testid="text-dashboard-title">Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground">Manage timesheets, bills, and payroll</p>
        </div>
        <Button 
          onClick={() => exportPayrollMutation.mutate()}
          disabled={exportPayrollMutation.isPending}
          data-testid="button-export-payroll"
        >
          <Download className="h-4 w-4 mr-2" />
          {exportPayrollMutation.isPending ? "Exporting..." : "Export Payroll"}
        </Button>
      </div>

      {isError ? (
        <Card className="border border-destructive/50">
          <CardContent className="p-8 text-center">
            <AlertCircle className="h-12 w-12 mx-auto text-destructive mb-4" />
            <h3 className="font-semibold mb-2">Failed to load dashboard data</h3>
            <p className="text-sm text-muted-foreground">{error?.message || "Unable to fetch admin dashboard data. Please try again later."}</p>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="border shadow-premium">
              <CardContent className="p-4">
                <Skeleton className="h-4 w-24 mb-3" />
                <Skeleton className="h-10 w-20" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <motion.div variants={staggerContainer} initial="initial" animate="animate" className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          <motion.div variants={cardVariant}>
            <Card className="border shadow-premium stat-card stat-card-warning gradient-warning-subtle">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                  Pending Timesheets
                  <div className="h-10 w-10 rounded-lg icon-gradient-warning flex items-center justify-center">
                    <Clock className="h-5 w-5 text-white" />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <span className="text-3xl font-bold text-yellow-600 dark:text-yellow-400" data-testid="text-pending-timesheets">{data?.pendingTimesheetsCount || 0}</span>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={cardVariant}>
            <Card className="border shadow-premium stat-card stat-card-primary gradient-card-primary">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                  Pending Bills
                  <div className="h-10 w-10 rounded-lg icon-gradient-primary flex items-center justify-center">
                    <Receipt className="h-5 w-5 text-white" />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <span className="text-3xl font-bold" data-testid="text-pending-bills">{data?.pendingBillsCount || 0}</span>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={cardVariant}>
            <Card className="border shadow-premium stat-card stat-card-success gradient-success-subtle">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                  Total Processed
                  <div className="h-10 w-10 rounded-lg icon-gradient-success flex items-center justify-center">
                    <CheckCircle2 className="h-5 w-5 text-white" />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <span className="text-3xl font-bold text-green-600 dark:text-green-400" data-testid="text-total-processed">{data?.stats?.totalProcessed || 0}</span>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={cardVariant}>
            <Card className="border shadow-premium stat-card stat-card-accent gradient-card-accent">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                  Flagged
                  <div className="h-10 w-10 rounded-lg icon-gradient-accent flex items-center justify-center">
                    <AlertCircle className="h-5 w-5 text-white" />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <span className="text-3xl font-bold" data-testid="text-flagged">{data?.stats?.flagged || 0}</span>
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        <Card className="border shadow-premium">
          <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">Pending Timesheets</CardTitle>
            <Link href="/time-tracking" className="jt-view-all" data-testid="link-view-timesheets">
              View All
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : data?.pendingTimesheets && data.pendingTimesheets.length > 0 ? (
              <div className="space-y-2">
                {data.pendingTimesheets.slice(0, 5).map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-3 p-2 rounded-md hover-elevate" data-testid={`timesheet-row-${entry.id}`}>
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Users className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">{entry.jobName || "No job"}</p>
                        <p className="text-xs text-muted-foreground">
                          {entry.clockIn && format(new Date(entry.clockIn), "MMM d, h:mm a")}
                        </p>
                      </div>
                    </div>
                    <Badge variant="secondary">{entry.totalHours?.toFixed(1) || 0} hrs</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <Clock className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No pending timesheets</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border shadow-premium">
          <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">Pending Bills</CardTitle>
            <Link href="/review?status=pending" className="jt-view-all" data-testid="link-view-bills">
              View All
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : data?.pendingBills && data.pendingBills.length > 0 ? (
              <div className="space-y-2">
                {data.pendingBills.slice(0, 5).map((bill) => (
                  <div key={bill.id} className="flex items-center justify-between gap-3 p-2 rounded-md hover-elevate" data-testid={`bill-row-${bill.id}`}>
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                        <FileText className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">{bill.vendorName || "Unknown Vendor"}</p>
                        <p className="text-xs text-muted-foreground">
                          {bill.invoiceNumber || "No invoice #"}
                        </p>
                      </div>
                    </div>
                    <span className="font-medium text-sm">{formatCurrency(bill.total)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <Receipt className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No pending bills</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="border-t pt-6">
        <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
          <h2 className="section-header-premium" data-testid="section-recent-approvals">RECENT APPROVALS</h2>
          <Link href="/review?status=approved" className="jt-view-all" data-testid="link-view-approvals">
            View All
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {isLoading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : data?.recentApprovals && data.recentApprovals.length > 0 ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.recentApprovals.slice(0, 6).map((invoice) => (
              <Card key={invoice.id} className="border shadow-sm" data-testid={`approval-card-${invoice.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <Badge className="bg-green-600">Approved</Badge>
                    <span className="text-sm font-medium">{formatCurrency(invoice.total)}</span>
                  </div>
                  <p className="font-medium text-sm truncate">{invoice.vendorName || "Unknown"}</p>
                  <p className="text-xs text-muted-foreground">{invoice.invoiceNumber || "No #"}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="border">
            <CardContent className="p-8 text-center">
              <CheckCircle2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No recent approvals</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
