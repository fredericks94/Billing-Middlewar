import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { 
  FileText, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  Activity,
  ArrowRight,
  DollarSign,
  Mail,
  TrendingUp,
  Briefcase,
  Receipt,
  ArrowUpRight,
  ArrowDownRight,
  XCircle,
  CircleDot
} from "lucide-react";
import { SiXero } from "react-icons/si";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import type { ProcessedEmail, AuditLog } from "@shared/schema";
import { cn } from "@/lib/utils";

interface DashboardStats {
  totalProcessed: number;
  pendingReview: number;
  autoApproved: number;
  flagged: number;
}

interface JobTreadStatus {
  configured: boolean;
  connected: boolean;
  organizationName: string | null;
}

interface XeroStatus {
  connected: boolean;
  tenantName: string | null;
}

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/stats"],
  });

  const { data: pendingEmails, isLoading: emailsLoading } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails?status=pending"],
  });

  const { data: approvedEmails, isLoading: approvedLoading } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails?status=approved"],
  });

  const { data: rejectedEmails } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails?status=rejected"],
  });

  const { data: recentLogs, isLoading: logsLoading } = useQuery<AuditLog[]>({
    queryKey: ["/api/audit-logs?limit=10"],
  });

  const { data: jobtreadStatus } = useQuery<JobTreadStatus>({
    queryKey: ["/api/jobtread/status"],
  });

  const { data: xeroStatus } = useQuery<XeroStatus>({
    queryKey: ["/api/xero/status"],
  });

  const formatTimeAgo = (date: Date | string) => {
    const d = typeof date === "string" ? new Date(date) : date;
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
  };

  const formatCurrency = (amount: number | null) => {
    if (amount === null || amount === undefined) return "$0.00";
    return new Intl.NumberFormat("en-AU", {
      style: "currency",
      currency: "AUD",
    }).format(amount);
  };

  const totalPendingValue = pendingEmails?.reduce((sum, e) => sum + (e.total || 0), 0) || 0;
  const totalApprovedValue = approvedEmails?.reduce((sum, e) => sum + (e.total || 0), 0) || 0;

  const recentApprovals: Array<ProcessedEmail & { approvalStatus: "approved" | "rejected" }> = [
    ...(approvedEmails || []).map(e => ({ ...e, approvalStatus: "approved" as const })),
    ...(rejectedEmails || []).map(e => ({ ...e, approvalStatus: "rejected" as const })),
  ]
    .sort((a, b) => {
      const dateA = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
      const dateB = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
      return dateB - dateA;
    })
    .slice(0, 8);

  const eventTypeConfig: Record<string, { color: string }> = {
    email_received: { color: "bg-blue-500/10 text-blue-700 dark:text-blue-400" },
    email_processed: { color: "bg-green-500/10 text-green-700 dark:text-green-400" },
    ai_validation_error: { color: "bg-red-500/10 text-red-700 dark:text-red-400" },
    fatal_error: { color: "bg-red-500/10 text-red-700 dark:text-red-400" },
    bill_approved: { color: "bg-green-500/10 text-green-700 dark:text-green-400" },
    bill_rejected: { color: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400" },
  };

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto overflow-hidden">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Welcome back to DPS Plastering
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1.5 px-3 py-1">
            <Activity className="h-3 w-3" />
            <span className="text-xs">Live</span>
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statsLoading ? (
          <>
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-8 w-8 rounded-md" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-8 w-16" />
                  <Skeleton className="h-3 w-32 mt-2" />
                </CardContent>
              </Card>
            ))}
          </>
        ) : (
          <>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Pending Review</CardTitle>
                <Clock className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.pendingReview || 0}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  {formatCurrency(totalPendingValue)} total value
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Approved This Week</CardTitle>
                <CheckCircle2 className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                  {approvedEmails?.length || 0}
                </div>
                <div className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400 mt-1">
                  <ArrowUpRight className="h-3 w-3" />
                  <span>{formatCurrency(totalApprovedValue)}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Flagged Items</CardTitle>
                <AlertTriangle className="h-4 w-4 text-yellow-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
                  {stats?.flagged || 0}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Need attention</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Processed</CardTitle>
                <Receipt className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.totalProcessed || 0}</div>
                <p className="text-xs text-muted-foreground mt-1">All time invoices</p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
            <div>
              <CardTitle className="text-lg font-semibold">Bills Pending Review</CardTitle>
              <CardDescription>Review and approve vendor invoices</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild data-testid="link-view-all-pending">
              <Link href="/review">
                View All
                <ArrowRight className="h-4 w-4 ml-1" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {emailsLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-4 p-3 border rounded-lg">
                    <Skeleton className="h-10 w-10 rounded-md" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-48" />
                    </div>
                    <Skeleton className="h-8 w-20" />
                  </div>
                ))}
              </div>
            ) : pendingEmails && pendingEmails.length > 0 ? (
              <div className="space-y-2">
                {pendingEmails.slice(0, 5).map((email) => (
                  <div
                    key={email.id}
                    className="flex items-center gap-4 p-3 border rounded-lg hover-elevate"
                    data-testid={`pending-bill-${email.id}`}
                  >
                    <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Receipt className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{email.vendorName || "Unknown Vendor"}</p>
                      <p className="text-sm text-muted-foreground truncate">
                        {email.invoiceNumber ? `#${email.invoiceNumber}` : email.subject}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="font-semibold">{formatCurrency(email.total)}</p>
                      <div className="flex items-center gap-1">
                        {email.riskFlags && email.riskFlags.length > 0 && (
                          <Badge variant="outline" className="text-[10px] bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20">
                            {email.riskFlags.length} flag{email.riskFlags.length > 1 ? "s" : ""}
                          </Badge>
                        )}
                        <Badge variant="secondary" className="text-[10px]">
                          {Math.round((email.overallConfidence || 0) * 100)}%
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <CheckCircle2 className="h-12 w-12 text-muted-foreground/30 mb-3" />
                <p className="text-muted-foreground font-medium">All caught up!</p>
                <p className="text-sm text-muted-foreground/70">No pending reviews</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-semibold">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button variant="outline" className="w-full justify-start gap-3" asChild data-testid="button-quick-inbox">
              <Link href="/inbox">
                <Mail className="h-4 w-4" />
                Check Email Inbox
              </Link>
            </Button>
            <Button variant="outline" className="w-full justify-start gap-3" asChild data-testid="button-quick-review">
              <Link href="/review">
                <FileText className="h-4 w-4" />
                Review Bills
              </Link>
            </Button>
            <Button variant="outline" className="w-full justify-start gap-3" asChild data-testid="button-quick-xero">
              <Link href="/xero">
                <SiXero className="h-4 w-4" />
                Xero Sync Status
              </Link>
            </Button>
            <Button variant="outline" className="w-full justify-start gap-3" asChild data-testid="button-quick-chat">
              <Link href="/chat">
                <Activity className="h-4 w-4" />
                Ask AI Assistant
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
          <div>
            <CardTitle className="text-lg font-semibold">Recent Invoice Approvals</CardTitle>
            <CardDescription>Status of recently processed invoices</CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild data-testid="link-view-all-approvals">
            <Link href="/review">
              View All
              <ArrowRight className="h-4 w-4 ml-1" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {approvedLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center gap-3 p-3 border rounded-lg">
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                  <Skeleton className="h-6 w-20" />
                </div>
              ))}
            </div>
          ) : recentApprovals.length > 0 ? (
            <div className="space-y-2">
              {recentApprovals.map((invoice) => (
                <div
                  key={invoice.id}
                  className="flex items-center gap-3 p-3 border rounded-lg hover-elevate"
                  data-testid={`approval-status-${invoice.id}`}
                >
                  <div className={cn(
                    "h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0",
                    invoice.approvalStatus === "approved" 
                      ? "bg-green-500/10" 
                      : "bg-red-500/10"
                  )}>
                    {invoice.approvalStatus === "approved" ? (
                      <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{invoice.vendorName || "Unknown Vendor"}</p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span>{invoice.invoiceNumber ? `#${invoice.invoiceNumber}` : "No invoice #"}</span>
                      <CircleDot className="h-2 w-2" />
                      <span>{invoice.updatedAt ? formatTimeAgo(invoice.updatedAt) : "Recently"}</span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    <span className="font-semibold text-sm">{formatCurrency(invoice.total)}</span>
                    <Badge 
                      variant="outline" 
                      className={cn(
                        "text-[10px]",
                        invoice.approvalStatus === "approved"
                          ? "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20"
                          : "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20"
                      )}
                    >
                      {invoice.approvalStatus === "approved" ? "Approved" : "Rejected"}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <CircleDot className="h-12 w-12 text-muted-foreground/30 mb-3" />
              <p className="text-muted-foreground font-medium">No recent approvals</p>
              <p className="text-sm text-muted-foreground/70">Approved invoices will appear here</p>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
            <div>
              <CardTitle className="text-lg font-semibold">Recent Activity</CardTitle>
              <CardDescription>Latest system events</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild data-testid="link-view-all-logs">
              <Link href="/audit">
                View All
                <ArrowRight className="h-4 w-4 ml-1" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[280px]">
              {logsLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="flex items-center gap-3 p-2">
                      <Skeleton className="h-2 w-2 rounded-full" />
                      <div className="flex-1 space-y-1">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-3 w-32" />
                      </div>
                      <Skeleton className="h-3 w-12" />
                    </div>
                  ))}
                </div>
              ) : recentLogs && recentLogs.length > 0 ? (
                <div className="space-y-1">
                  {recentLogs.map((log) => {
                    const config = eventTypeConfig[log.eventType] || { color: "bg-muted" };
                    return (
                      <div
                        key={log.id}
                        className="flex items-center gap-3 p-2 rounded-md hover-elevate"
                        data-testid={`activity-${log.id}`}
                      >
                        <div className={cn("h-2 w-2 rounded-full", config.color.split(" ")[0].replace("/10", ""))} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">
                            {log.eventType.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {typeof log.payload === "object" && log.payload !== null
                              ? (log.payload as Record<string, unknown>).subject as string || "Processing..."
                              : "Processing..."}
                          </p>
                        </div>
                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatTimeAgo(log.createdAt)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <Activity className="h-12 w-12 text-muted-foreground/30 mb-3" />
                  <p className="text-muted-foreground">No recent activity</p>
                  <p className="text-sm text-muted-foreground/70">Activity will appear here</p>
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-semibold">Integration Status</CardTitle>
            <CardDescription>Connected services</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 border rounded-lg" data-testid="status-outlook">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-md bg-blue-500/10 flex items-center justify-center">
                  <Mail className="h-5 w-5 text-blue-500" />
                </div>
                <div>
                  <p className="font-medium">Outlook Email</p>
                  <p className="text-xs text-muted-foreground">Auto-fetch invoices</p>
                </div>
              </div>
              <Badge variant="outline" className="gap-1 bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20" data-testid="badge-outlook-status">
                <CheckCircle2 className="h-3 w-3" />
                Connected
              </Badge>
            </div>

            <div className="flex items-center justify-between p-3 border rounded-lg" data-testid="status-xero">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-md bg-[#13B5EA]/10 flex items-center justify-center">
                  <SiXero className="h-5 w-5 text-[#13B5EA]" />
                </div>
                <div>
                  <p className="font-medium">Xero</p>
                  <p className="text-xs text-muted-foreground">
                    {xeroStatus?.connected ? xeroStatus.tenantName || "Connected" : "Accounting sync"}
                  </p>
                </div>
              </div>
              <Badge 
                variant="outline" 
                className={cn(
                  "gap-1",
                  xeroStatus?.connected 
                    ? "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20"
                    : "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20"
                )}
                data-testid="badge-xero-status"
              >
                {xeroStatus?.connected ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" />
                    Connected
                  </>
                ) : (
                  <>
                    <Clock className="h-3 w-3" />
                    Setup Required
                  </>
                )}
              </Badge>
            </div>

            <div className="flex items-center justify-between p-3 border rounded-lg" data-testid="status-jobtread">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-md bg-purple-500/10 flex items-center justify-center">
                  <Briefcase className="h-5 w-5 text-purple-500" />
                </div>
                <div>
                  <p className="font-medium">JobTread</p>
                  <p className="text-xs text-muted-foreground">
                    {jobtreadStatus?.connected ? jobtreadStatus.organizationName || "Connected" : "Project management"}
                  </p>
                </div>
              </div>
              <Badge 
                variant="outline" 
                className={cn(
                  "gap-1",
                  jobtreadStatus?.connected 
                    ? "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20"
                    : jobtreadStatus?.configured
                    ? "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20"
                    : "bg-muted text-muted-foreground"
                )}
                data-testid="badge-jobtread-status"
              >
                {jobtreadStatus?.connected ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" />
                    Connected
                  </>
                ) : jobtreadStatus?.configured ? (
                  <>
                    <Clock className="h-3 w-3" />
                    Setup Required
                  </>
                ) : (
                  <>
                    <Clock className="h-3 w-3" />
                    Not Configured
                  </>
                )}
              </Badge>
            </div>

            <div className="flex items-center justify-between p-3 border rounded-lg" data-testid="status-ai">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-md bg-green-500/10 flex items-center justify-center">
                  <Activity className="h-5 w-5 text-green-500" />
                </div>
                <div>
                  <p className="font-medium">AI Processing</p>
                  <p className="text-xs text-muted-foreground">Invoice extraction</p>
                </div>
              </div>
              <Badge variant="outline" className="gap-1 bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20" data-testid="badge-ai-status">
                <CheckCircle2 className="h-3 w-3" />
                Active
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
